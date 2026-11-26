/* =====================================================================
   Tests Kleiderspind: frei eingeteiltes Innenleben (shared/spind-innen.js) und Spind per KI (server/lib/spind-ki.js)
   Inhalt
     1. Standard, Bereinigen, Trennboden bei zwei Türen  2. Kurzform für Adresse und Merkliste  3. Hinweise und Klartext
     4. Server: Antwortschema aus der Produktdefinition, Abbildung auf das Grundmodell (Nachbau der Gemini-Schnittstelle)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { INNEN, standardInnen, innenBereinigen, innenKurz, innenAusKurz, innenHinweise, innenText, istStandard } from '../shared/spind-innen.js';

const DEF = JSON.parse(fs.readFileSync(new URL('../data/seed/products/11-kleiderspind-ba26.json', import.meta.url), 'utf8'));

/* 1. Bereinigen */
test('Innenleben: Standard entspricht der Fachhöhe, bereinigt bleibt es gleich', () => {
  for (const fach of ['durchgehend', 'halb']) {
    const s = innenBereinigen(standardInnen(3, fach), 3);
    assert.equal(s.abteile.length, 3);
    assert.ok(istStandard(s, fach)); assert.ok(!istStandard(s, fach === 'halb' ? 'durchgehend' : 'halb'));
    assert.deepEqual(innenBereinigen(s, 3), s);
  }
  const halb = innenBereinigen(standardInnen(2, 'halb'), 2).abteile[0];
  assert.equal(halb.tuer, 'zwei'); assert.deepEqual(halb.teile.filter(t => t.fest), [{ art: 'boden', h: INNEN.trenn, fest: true }]);
});
test('Innenleben: Grenzen, Raster, Reihenfolge, Trennboden, Anzahl der Abteile', () => {
  const roh = { abteile: [{ tuer: 'zwei', teile: [{ art: 'stange', h: 1622 }, { art: 'boden', h: 5 }, { art: 'boden', h: 820 }, { art: 'x', h: 500 }, { art: 'boden', h: 'abc' }, { art: 'boden', h: 813, fest: true }] }] };
  const b = innenBereinigen(roh, 3);
  assert.equal(b.abteile.length, 3, 'fehlende Abteile übernehmen das letzte');
  assert.deepEqual(b.abteile[0].teile, [{ art: 'boden', h: INNEN.min }, { art: 'boden', h: INNEN.trenn, fest: true }, { art: 'stange', h: INNEN.max }]);
  assert.deepEqual(b.abteile[2], b.abteile[0]);
  assert.equal(innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'boden', h: 1003 }] }] }, 2).abteile[0].teile[0].h, 1005, 'auf 5 mm gerundet');
  assert.equal(innenBereinigen(null, 2).abteile.length, 2);
  // Wechsel auf eine Tür: der feste Trennboden fällt weg
  assert.equal(innenBereinigen({ abteile: [{ ...b.abteile[0], tuer: 'eine' }] }, 1).abteile[0].teile.some(t => t.fest), false);
});

/* 2. Kurzform */
test('Innenleben: Kurzform hin und zurück, fremde Eingaben werden abgewiesen', () => {
  const i = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 1300 }] }, { tuer: 'zwei', teile: [{ art: 'boden', h: 325 }, { art: 'stange', h: 1600 }] }] }, 2);
  const k = innenKurz(i);
  assert.equal(k, 'e-s1300_z-b325-s1600');
  assert.deepEqual(innenAusKurz(k, 2), i);
  assert.equal(innenAusKurz(k, 3).abteile.length, 3);
  for (const x of ['', 'x', 'e-b', 'e-b1300;alert(1)', 'e_e_e_e_e_e_e_e_e', 'q-b100']) assert.equal(innenAusKurz(x, 2), null, x);
  assert.equal(innenKurz(null), '');
});

/* 3. Hinweise und Klartext */
test('Innenleben: Hinweise bei engen Abständen, Klartext für den Vertrieb', () => {
  const eng = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 500 }, { art: 'boden', h: 520 }] }] }, 1);
  const h = innenHinweise(eng).map(x => x.text).join(' ');
  assert.match(h, /sehr dicht/); assert.match(h, /Bügelhaken/); assert.match(h, /600 mm/);
  assert.deepEqual(innenHinweise(innenBereinigen(standardInnen(2, 'durchgehend'), 2)), [], 'Standard ohne Hinweise');
  const t = innenText(innenBereinigen(standardInnen(3, 'halb'), 3));
  assert.match(t, /^Sonderausführung Innenleben/); assert.match(t, /Alle 3 Abteile: Zwei Türen – Kleiderstange 1600 mm, Trennboden 813 mm, Kleiderstange 745 mm/);
  assert.match(innenText(innenBereinigen({ abteile: [{ tuer: 'eine', teile: [] }, { tuer: 'zwei', teile: [] }] }, 2)), /Abteil 1: Eine Tür – ohne Einbauten\nAbteil 2: Zwei Türen – Trennboden 813 mm/);
});

/* 4. Server */
test('Server: Spind per KI – Werte nur aus dem Produkt, Innenleben bereinigt, Schlüssel nie in Meldungen', async () => {
  const anfragen = []; let antwort;
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', c => { b += c; }); req.on('end', () => { anfragen.push({ url: req.url, key: req.headers['x-goog-api-key'], body: JSON.parse(b) }); const a = antwort(); res.writeHead(a.status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(a.body)); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  Object.assign(process.env, { GEMINI_API_KEY: 'test-schluessel', RAUM_KI_URL: `http://127.0.0.1:${srv.address().port}` });
  const ki = a => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(a) }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } } });
  try {
    const { spindAuswerten, spindSchema } = await import('../server/lib/spind-ki.js');
    const schema = spindSchema(DEF);
    assert.deepEqual(schema.properties.tuerfarbe.enum.at(-1), 'offen'); assert.ok(schema.properties.tuerfarbe.enum.includes('5010'));
    assert.deepEqual(schema.properties.anzahl_abteile.enum, ['2', '3', '4', 'offen']);
    antwort = () => ki({ erkannt: true, abteilbreite: '400', anzahl_abteile: '3', unterbau: 'offen', fachhoehe: 'offen', gehaeusefarbe: 'lila', tuerfarbe: '5010',
      innenleben_angegeben: true, gleiche_abteile: true, abteile: [{ tueren: 'eine', teile: [{ art: 'fachboden', hoehe_mm: 1350 }, { art: 'kleiderstange', hoehe_mm: 1011 }, { art: 'fachboden', hoehe_mm: 9000 }] }],
      zusammenfassung: '3 Abteile, blaue Türen', hinweise: ['Höhen geschätzt', ''] });
    const r = await spindAuswerten({ text: '3 Abteile à 400 mm, blau', werte: { 'anzahl-abteile': '2', tuerfarbe: '7035' } }, DEF);
    assert.deepEqual(r.werte, { abteilbreite: '400', 'anzahl-abteile': '3', tuerfarbe: '5010' }, '„offen“ und unbekannte Werte fallen weg');
    assert.equal(r.innen.abteile.length, 3);
    assert.deepEqual(r.innen.abteile[2].teile, [{ art: 'stange', h: 1010 }, { art: 'boden', h: 1350 }, { art: 'boden', h: INNEN.max }]);
    assert.deepEqual(r.hinweise, ['Höhen geschätzt']);
    const a0 = anfragen[0];
    assert.match(a0.url, /^\/models\/gemini-4-hydrogen:generateContent$/); assert.equal(a0.key, 'test-schluessel');
    assert.match(a0.body.contents[0].parts[0].text, /Jetzt gewählt: 7035/); assert.match(a0.body.contents[0].parts.at(-1).text, /3 Abteile à 400 mm, blau/);
    assert.equal(a0.body.generationConfig.thinkingConfig.thinkingLevel, 'LOW');
    // Ohne Innenleben bleibt es beim Standard; Bild wird mitgeschickt
    antwort = () => ki({ erkannt: true, abteilbreite: 'offen', anzahl_abteile: 'offen', unterbau: 'sitzbank', fachhoehe: 'offen', gehaeusefarbe: 'offen', tuerfarbe: 'offen', innenleben_angegeben: false, gleiche_abteile: false, abteile: [], zusammenfassung: '', hinweise: [] });
    const r2 = await spindAuswerten({ bild: 'data:image/png;base64,iVBORw0KGgo=' }, DEF);
    assert.deepEqual(r2, { werte: { unterbau: 'sitzbank' }, innen: null, zusammenfassung: '', hinweise: [] });
    assert.equal(anfragen.at(-1).body.contents[0].parts[1].inlineData.mimeType, 'image/png');
    // Fehler: nichts erkannt, ungültige Eingaben, Zugang – ohne Schlüssel im Text
    antwort = () => ki({ erkannt: false });
    await assert.rejects(spindAuswerten({ text: 'Wetter morgen?' }, DEF), f => f.code === 'ki_kein_spind');
    await assert.rejects(spindAuswerten({}, DEF), f => f.code === 'eingabe_fehlt');
    await assert.rejects(spindAuswerten({ bild: 'data:text/html;base64,AAAA' }, DEF), f => f.code === 'bild_ungueltig');
    antwort = () => ({ status: 403, body: { error: { message: 'API key not valid. key=test-schluessel' } } });
    await assert.rejects(spindAuswerten({ text: 'Spind' }, DEF), f => f.code === 'ki_zugang' && !String(f.message + f.hinweis).includes('test-schluessel'));
  } finally { srv.close(); }
});
