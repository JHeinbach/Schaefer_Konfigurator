/* =====================================================================
   Tests Grundriss-Erkennung (shared/grundriss-ki.js, shared/raum-raeume.js, server/lib/raum-ki.js)
   Inhalt
     1. Testplan mit bekannten Maßen, künstlich ungenau und schräg gemacht  2. Umrechnung trifft die Maße
     3. Öffnungen, Räume, Einbauten  4. Ohne Maße, unbrauchbare Antworten  5. Server: Gemini-Anfrage mit Nachbau
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { raumAusErkennung, erkennungBereinigen } from '../shared/grundriss-ki.js';
import { raumGeometrie } from '../shared/raumplan.js';
import { raeumeErkennen } from '../shared/raum-raeume.js';

/* 1. 12,00 × 8,00 m innen; Längswand bei x = 7,00 m (Achse, 115 mm), Querwand rechts bei y = 3,50 m */
const BILD = { breite: 1600, hoehe: 1200 }, MM_PX = 10, OX = 2000, OY = 2000;
function testplan({ rauschen = 0, drehen = 0 } = {}) {
  let z = 7; const zufall = () => { z = (z * 16807) % 2147483647; return (z / 2147483647 - 0.5) * 2 * rauschen; };
  const r = drehen * Math.PI / 180, K = (x, y) => {
    let px = (x + OX) / MM_PX, py = (y + OY) / MM_PX; const dx = px - 800, dy = py - 600; px = 800 + dx * Math.cos(r) - dy * Math.sin(r); py = 600 + dx * Math.sin(r) + dy * Math.cos(r);
    return [px / BILD.breite * 1000 + zufall(), py / BILD.hoehe * 1000 + zufall()];
  };
  const S = (x1, y1, x2, y2, m = {}) => { const [a, b] = K(x1, y1), [c, d] = K(x2, y2); return { x1: a, y1: b, x2: c, y2: d, ...m }; };
  const Pt = (x, y, m = {}) => { const [a, b] = K(x, y); return { x: a, y: b, ...m }; };
  const [bx, by] = K(9000, 3500), [sx, sy] = K(9000, 4385);
  return { erkannt: true, raumhoehe_mm: 2800, aussenwand_mm: 300,
    aussenkontur: [Pt(0, 0), Pt(12000, 0), Pt(12000, 8000), Pt(0, 8000)],
    innenwaende: [S(7000, 60, 7000, 7930, { dicke_mm: 115, art: 'wand' }), S(7080, 3500, 11950, 3500, { dicke_mm: 115, art: 'leicht' })],
    oeffnungen: [S(3000, -150, 4010, -150, { art: 'tuer', breite_mm: 1010 }), S(9000, 3500, 9885, 3500, { art: 'tuer', band_x: bx, band_y: by, schwenk_x: sx, schwenk_y: sy }), S(12150, 5000, 12150, 6500, { art: 'fenster', breite_mm: 1500 }), S(2000, 8150, 5500, 8150, { art: 'tor', breite_mm: 3500 })],
    pfeiler: [S(3800, 3800, 4200, 4200, { rund: false })], einbauten: [S(11500, 600, 11990, 1200, { art: 'waschtisch' })],
    raeume: [Pt(3500, 4000, { name: 'Umkleide', flaeche_m2: 55.54 }), Pt(9500, 1700, { name: 'Büro' }), Pt(9500, 6000, { name: 'Lager' })],
    masse: [S(0, -900, 12000, -900, { mm: 12000 }), S(-900, 0, -900, 8000, { mm: 8000 }), S(0, 9000, 6942, 9000, { mm: 6942.5 }), S(7057, 9000, 12000, 9000, { mm: 4942.5 }), S(12900, 0, 12900, 3442, { mm: 3442.5 }), S(0, -1300, 12000, -1300, { mm: 15000 })],
    hinweise: [] };
}

/* 2. */
for (const [name, o] of [['genau', {}], ['mit Ungenauigkeit', { rauschen: 2.2 }], ['schräg fotografiert', { rauschen: 1.2, drehen: 3.5 }]]) {
  test(`Grundriss ${name}: Wände treffen die gelesenen Maße`, () => {
    const { raum, bericht } = raumAusErkennung(testplan(o), BILD), g = raumGeometrie(raum);
    assert.equal(raum.punkte.length, 4);
    assert.deepEqual(g.wande.map(w => Math.round(w.laenge / 10) * 10), [12000, 8000, 12000, 8000]);
    assert.equal(bericht.massstab, 'masse');
    const [a, b] = raum.innenwaende;
    assert.ok(Math.abs(a.a.x - 7000) <= 6 && a.a.x === a.b.x, `Längswand ${a.a.x}`);
    assert.ok(Math.abs(b.a.y - 3500) <= 6 && b.a.y === b.b.y, `Querwand ${b.a.y}`);
    assert.ok(a.a.y === 0 && a.b.y === raum.punkte[2].y, 'Längswand schließt an beide Außenwände an');
    assert.ok(b.a.x === a.a.x && b.b.x === raum.punkte[1].x, 'Querwand schließt an Längswand und Außenwand an');
    assert.equal(raeumeErkennen(raum).length, 3);
    assert.ok(Math.abs(bericht.drehung - (o.drehen || 0)) < 0.5);
  });
}

/* 3. */
test('Öffnungen, Räume und Einbauten landen richtig', () => {
  const { raum, bericht } = raumAusErkennung(testplan({ rauschen: 1.5 }), BILD);
  const t = raum.oeffnungen; assert.equal(t.length, 4);
  assert.equal(t[0].wand, 0); assert.ok(Math.abs(t[0].pos - 3505) < 60); assert.equal(t[0].breite, 1010);
  assert.equal(t[1].wand, 'iw2'); assert.equal(t[1].breite, 885); assert.equal(t[1].anschlag, 'links'); assert.equal(t[1].richtung, 'innen');
  assert.equal(t[2].art, 'fenster'); assert.equal(t[2].wand, 1);
  assert.equal(t[3].typ, 'tor'); assert.equal(t[3].wand, 2);
  assert.equal(raum.hoehe, 2800); assert.equal(raum.pfeiler.length, 1); assert.equal(raum.objekte[0].art, 'waschtisch');
  const r = raeumeErkennen(raum); assert.deepEqual(r.map(x => x.name).sort(), ['Büro', 'Lager', 'Umkleide']);
  assert.ok(Math.abs(r.find(x => x.name === 'Umkleide').flaeche / 1e6 - 6.9425 * 8) < 0.1);
  assert.ok(bericht.masseGenutzt >= 4, 'das falsch gelesene Maß (15 m) fällt heraus');
});

/* 4. */
test('Ohne Maßketten zählen Raumflächen, sonst Türbreiten; unbrauchbare Antworten werden abgelehnt', () => {
  const p = testplan(); p.masse = [];
  const f = raumAusErkennung(p, BILD); assert.equal(f.bericht.massstab, 'flaechen'); assert.ok(Math.abs(raumGeometrie(f.raum).wande[0].laenge - 12000) < 150);
  p.raeume.forEach(r => { delete r.flaeche_m2; });
  assert.equal(raumAusErkennung(p, BILD).bericht.massstab, 'tueren');
  const fest = raumAusErkennung(p, { ...BILD, mmProPx: 10 }); assert.ok(Math.abs(raumGeometrie(fest.raum).wande[0].laenge - 12000) < 5);
  assert.throws(() => raumAusErkennung({ erkannt: false, aussenkontur: [] }, BILD), /kein Grundriss/);
  for (const x of [null, 1, 'x', [], { aussenkontur: 'x', innenwaende: [null, {}], oeffnungen: [{ x1: 'a' }] }]) assert.equal(erkennungBereinigen(x).erkannt, false);
});

/* 5. Server gegen einen Nachbau der Gemini-Schnittstelle */
test('Server: Anfrage, Ersatzmodell, Fehler – der Schlüssel steht nur im Kopf', async () => {
  const anfragen = []; let antwort = () => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: 'Gedanke', thought: true }, { text: '```json\n' + JSON.stringify(testplan()) + '\n```' }] } }] } });
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', c => { b += c; }); req.on('end', () => { anfragen.push({ url: req.url, key: req.headers['x-goog-api-key'], body: JSON.parse(b) }); const a = antwort(anfragen.length); res.writeHead(a.status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(a.body)); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, { GEMINI_API_KEY: 'test-schluessel', RAUM_KI_URL: `http://127.0.0.1:${srv.address().port}` });
  try {
    const { grundrissAuswerten } = await import('../server/lib/raum-ki.js');
    const bild = 'data:image/png;base64,iVBORw0KGgo=';
    const e = await grundrissAuswerten({ bild });
    assert.equal(e.innenwaende.length, 2); assert.equal(raumAusErkennung(e, BILD).raum.oeffnungen.length, 4);
    assert.match(anfragen[0].url, /^\/models\/gemini-3.8-flash:generateContent$/); assert.equal(anfragen[0].key, 'test-schluessel');
    assert.equal(anfragen[0].body.contents[0].parts[1].inlineData.mimeType, 'image/png'); assert.ok(anfragen[0].body.generationConfig.responseJsonSchema);
    // Kosten begrenzt: wenig Denken, Obergrenze für die Ausgabe
    assert.equal(anfragen[0].body.generationConfig.thinkingConfig.thinkingLevel, 'LOW'); assert.ok(anfragen[0].body.generationConfig.maxOutputTokens <= 12000);
    // Modell unbekannt → Ersatz; Schema abgelehnt → ohne Schema; Korrekturhinweis wird mitgeschickt
    const gut = antwort; anfragen.length = 0;
    antwort = n => (n === 1 ? { status: 404, body: {} } : n === 2 ? { status: 400, body: { error: { message: 'schema' } } } : gut());
    await grundrissAuswerten({ bild, korrektur: 'Im Flur fehlt eine Wand', vorher: e });
    assert.deepEqual(anfragen.map(a => /models\/([^:]+)/.exec(a.url)[1]), ['gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-4-hydrogen']);
    assert.equal(anfragen[2].body.generationConfig.responseJsonSchema, undefined); assert.equal(anfragen[2].body.generationConfig.thinkingConfig, undefined); assert.match(anfragen[2].body.contents[0].parts[2].text, /Flur fehlt eine Wand/);
    for (const [status, body, code] of [[403, {}, 'ki_zugang'], [429, {}, 'ki_ausgelastet'], [500, {}, 'ki_fehler'], [200, { candidates: [{ content: { parts: [{ text: 'kein json' }] } }] }, 'ki_antwort'], [200, { candidates: [{ content: { parts: [{ text: '{"erkannt":false}' }] } }] }, 'ki_kein_raum']]) {
      antwort = () => ({ status, body });
      await assert.rejects(grundrissAuswerten({ bild }), f => f.code === code && !String(f.message + f.hinweis).includes('test-schluessel'), String(status));
    }
    await assert.rejects(grundrissAuswerten({ bild: 'data:text/html;base64,AAAA' }), f => f.code === 'bild_ungueltig');
  } finally { srv.close(); }
});

/* Speichern: ein erkannter Grundriss übersteht die Bereinigung des Servers unverändert */
test('Erkannter Grundriss bleibt beim Speichern im Konto vollständig', async () => {
  const { bereinigen } = await import('../server/lib/data/roomService.js');
  const { raum } = raumAusErkennung(testplan(), BILD);
  Object.assign(raum, { boden: 'estrich', wandfarbe: 'sand' }); raum.raeume[0].boden = 'holz'; raum.innenwaende[0].art = 'halbhoch'; raum.innenwaende[0].hoehe = 1100;
  const d = bereinigen({ raum, varianten: [{ id: 'v1', name: 'A', typen: [], elemente: [] }], aktiv: 'v1' }).raum;
  for (const k of ['punkte', 'innenwaende', 'oeffnungen', 'pfeiler', 'objekte', 'raeume', 'boden', 'wandfarbe', 'hoehe', 'wandstaerke']) assert.deepEqual(d[k], raum[k], k);
});
