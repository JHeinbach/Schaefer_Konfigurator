/* =====================================================================
   Tests Kleiderspind: Sonderausführung (betriebseinrichtung/gemeinsam/spind-innen.js) und Spind per KI (betriebseinrichtung/server/ki.js)
   Inhalt
     1. Standard, Bereinigen, Trennboden bei zwei Türen, Muster fortsetzen, verknüpfte Abteile  2. Kurzform mit Extras (Trennwand, Türfarben, Schrägdach, Sonderfarben)
     3. Hinweise und Klartext  4. KI: Spind-Code und Änderungen anwenden (neu / ändern)  5. Server mit Nachbau der Gemini-Schnittstelle
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { INNEN, standardInnen, standardAbteil, innenBereinigen, innenKurz, innenAusKurz, innenHinweise, innenText, istStandard, musterNaechstes, gruppeAngleichen } from '../betriebseinrichtung/gemeinsam/spind-innen.js';

// Nachbau der Gemini-Schnittstelle auf festem Port – vor jedem Import setzen, sonst läse config.js den echten Schlüssel aus .env.local
const PORT = 59871;
Object.assign(process.env, { GEMINI_API_KEY: 'test-schluessel', RAUM_KI_URL: `http://127.0.0.1:${PORT}` });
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

test('Innenleben: neue Abteile setzen ein begonnenes Muster fort (Jakob, 26.11.2026)', () => {
  const A = standardAbteil('halb'), B = standardAbteil();
  const reihe = (abteile, n) => innenBereinigen({ abteile }, n).abteile.map(a => (a.tuer === 'zwei' ? 'A' : 'B')).join('');
  assert.equal(reihe([A, B], 6), 'ABABAB', 'zwei verschiedene Abteile: im Wechsel');
  assert.equal(reihe([A, B, A], 5), 'ABABA');
  assert.equal(reihe([A, A, B, A, A], 6), 'AABAAB', 'Muster aus drei Abteilen');
  assert.equal(reihe([A], 3), 'AAA');
  assert.equal(reihe([A, A, B], 4), 'AABB', 'ohne erkennbares Muster: wie das letzte');
  assert.equal(musterNaechstes([]).tuer, 'eine');
});
test('Innenleben: verknüpfte Abteile bleiben gleich, Gruppen in der Kurzform, nicht im Code', () => {
  const A = standardAbteil('halb'), B = standardAbteil();
  const g = innenBereinigen({ abteile: [{ ...A, gruppe: 4 }, B, { ...B, gruppe: 4 }, { ...B, gruppe: 2 }] }, 4);
  assert.deepEqual(g.abteile.map(a => a.gruppe), [1, 0, 1, 0], 'nach erstem Auftreten nummeriert, Einzelne fallen weg');
  assert.deepEqual({ ...g.abteile[2] }, { ...g.abteile[0] }, 'alle Mitglieder wie das erste');
  assert.equal(innenKurz(g), 'z-s745-s1600-g1_e-s1300-b1370_z-s745-s1600-g1_e-s1300-b1370');
  assert.equal(innenKurz(g, { gruppen: false }), 'z-s745-s1600_e-s1300-b1370_z-s745-s1600_e-s1300-b1370');
  assert.deepEqual(innenAusKurz(innenKurz(g)), g);
  // Änderung an einem Mitglied gilt für alle
  const x = structuredClone(g); x.abteile[2].teile.push({ art: 'boden', h: 300 });
  const y = innenBereinigen(gruppeAngleichen(x, 2), 4);
  assert.ok(y.abteile[0].teile.some(t => t.h === 300) && y.abteile[2].teile.some(t => t.h === 300));
  // das Muster nimmt die Gruppe mit
  assert.deepEqual(innenBereinigen(g, 6).abteile.map(a => a.gruppe), [1, 0, 1, 0, 1, 0]);
  // Standard bleibt Standard, auch wenn Abteile verknüpft sind
  const s = innenBereinigen(standardInnen(3, 'durchgehend'), 3); s.abteile.forEach(a => { a.gruppe = 1; });
  assert.ok(istStandard(innenBereinigen(s), 'durchgehend', 3));
  // Klartext fasst gleiche Abteile zusammen
  assert.match(innenText(g, 300), /Abteile 1, 3: Zwei Türen/);
  assert.match(innenText(g, 300), /Abteile 2, 4: Eine Tür/);
});

/* 2. Kurzform */
test('Innenleben: Kurzform hin und zurück, fremde Eingaben werden abgewiesen', () => {
  const i = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 1300 }] }, { tuer: 'zwei', teile: [{ art: 'boden', h: 325 }, { art: 'stange', h: 1600 }] }] }, 2);
  const k = innenKurz(i);
  assert.equal(k, 'e-s1300_z-b325-s1600');
  // Extras: Trennwand, Türfarben (unten.oben, 0 = Standard), Schrägdach, Sockel-, Korpus-, Türfarbe
  const x = innenBereinigen({ ...i, abteile: [{ ...i.abteile[0], wand: { von: 0, bis: 1250 }, farben: ['5010'] }, { ...i.abteile[1], farben: ['', '3020'] }], dach: true, sockel: '9005', korpus: '7016', tuerfarbe: 'xyz' }, 2);
  assert.equal(innenKurz(x), 'e-s1300-w0.1627-f5010_z-b325-s1600-f0.3020!d!s9005!k7016', 'ohne Fachboden: Trennwand über die ganze Höhe');
  assert.deepEqual(innenAusKurz(innenKurz(x), 2), x);
  assert.equal(x.tuerfarbe, '', 'unbekannte Farbe fällt weg');
  // Trennwand füllt immer genau ein Fach – nie durch einen Fachboden (Jakob, 26.11.2026)
  const fach = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'boden', h: 400 }, { art: 'boden', h: 1370 }], wand: { von: 600, bis: 1600 } }] }, 1).abteile[0].wand;
  assert.deepEqual(fach, { von: 413, bis: 1357 }, 'vom Boden darunter bis unter den Boden darüber');
  assert.deepEqual(innenBereinigen({ abteile: [{ tuer: 'zwei', teile: [], wand: { von: 900, bis: 950 } }] }, 1).abteile[0].wand, { von: 826, bis: 1627 }, 'bei zwei Türen: Fach über dem Trennboden');
  assert.deepEqual(innenBereinigen({ abteile: [{ tuer: 'zwei', teile: [], farben: ['1023'] }] }, 1).abteile[0].farben, ['1023', '1023'], 'eine Farbe gilt für beide Türen');
  assert.deepEqual(innenAusKurz(k, 2), i);
  assert.equal(innenAusKurz(k, 3).abteile.length, 3);
  for (const x of ['', 'x', 'e-b', 'e-b1300;alert(1)', 'e_e_e_e_e_e_e_e_e', 'q-b100', 'e!x', 'e-w100', 'e!s12']) assert.equal(innenAusKurz(x, 2), null, x);
  assert.equal(innenKurz(null), '');
});

/* 3. Hinweise und Klartext */
test('Innenleben: Hinweise bei engen Abständen, Klartext für den Vertrieb', () => {
  const eng = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 500 }, { art: 'boden', h: 520 }] }] }, 1);
  const h = innenHinweise(eng).map(x => x.text).join(' ');
  assert.match(h, /sehr dicht/); assert.match(h, /Bügelhaken/); assert.match(h, /600 mm/);
  assert.deepEqual(innenHinweise(innenBereinigen(standardInnen(2, 'durchgehend'), 2)), [], 'Standard ohne Hinweise');
  assert.deepEqual(innenHinweise(innenBereinigen(standardInnen(2, 'halb'), 2)), [], 'Standard mit zwei Türen ohne Hinweise');
  const t = innenText(innenBereinigen(standardInnen(3, 'halb'), 3));
  assert.match(t, /^Sonderausführung \(Höhen/); assert.match(t, /Alle 3 Abteile: Zwei Türen – Kleiderstange 1600 mm, Trennboden 813 mm, Kleiderstange 745 mm/);
  assert.match(innenText(innenBereinigen({ abteile: [{ tuer: 'eine', teile: [] }, { tuer: 'zwei', teile: [] }] }, 2)), /Abteil 1: Eine Tür – ohne Einbauten\nAbteil 2: Zwei Türen – Trennboden 813 mm/);
  const ex = innenText(innenBereinigen({ abteile: [{ tuer: 'zwei', teile: [], wand: { von: 0, bis: 800 }, farben: ['3020', '1023'] }], dach: true, sockel: '9005' }, 1));
  assert.match(ex, /Trennwand mittig 0–800 mm/); assert.match(ex, /unten Verkehrsrot \(RAL 3020\), oben Verkehrsgelb \(RAL 1023\)/); assert.match(ex, /Extras: Schrägdach aufgesetzt; Sockel\/Unterbau in Tiefschwarz \(RAL 9005\)/);
});

/* 4. KI: Spind-Code und Änderungen (ohne Netz) */
test('KI: Spind-Code ist knapp; Änderungen gelten nur für Genanntes, Farben außerhalb der Liste werden Sonderfarben', async () => {
  const { spindCode, aenderungenAnwenden } = await import('../betriebseinrichtung/server/ki.js');
  const werte = { abteilbreite: '300', 'anzahl-abteile': '3', unterbau: 'sockel', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '7035' };
  const innen = innenBereinigen({ ...standardInnen(3, 'durchgehend'), abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 1300 }, { art: 'boden', h: 1370 }], wand: { von: 0, bis: 1250 } }, standardInnen(1, 'halb').abteile[0], { tuer: 'eine', teile: [] }] }, 3);
  const code = spindCode(werte, innen);
  assert.equal(code, 'breite=300 anzahl=3 unterbau=sockel korpus=7035 tuer=7035 sockel=- dach=nein\nA1: T1 | S1300 B1370 | W0-1357\nA2: T2 | S745 B813* S1600\nA3: T1 | leer');
  assert.ok(code.length < 160, 'wenige Tokens');
  // Ändern: nur Abteil 2 und das Dach; Rest bleibt
  const r = aenderungenAnwenden({ ok: true, dach: true, abteile: [{ nr: 2, farben: '3020,1023' }], info: '', offen: [] }, { werte, innen }, DEF);
  assert.deepEqual(r.werte, werte);
  assert.equal(r.innen.dach, true); assert.deepEqual(r.innen.abteile[1].farben, ['3020', '1023']);
  assert.deepEqual(r.innen.abteile[0], innen.abteile[0]); assert.deepEqual(r.innen.abteile[2], innen.abteile[2]);
  // Farben: Produktfarbe → Merkmal, andere RAL → Sonderfarbe, Unbekanntes → offen
  const f = aenderungenAnwenden({ ok: true, korpus: '9005', tuer: 'RAL 5010', sockel: '1234', abteile: [{ nr: 7, tueren: 'zwei' }], offen: [] }, { werte, innen }, DEF);
  assert.equal(f.werte.tuerfarbe, '5010'); assert.equal(f.innen.korpus, '9005'); assert.equal(f.innen.sockel, '');
  assert.match(f.offen.join(' '), /Abteil 7 gibt es bei 3 Abteilen nicht/);
  // Neu ab Grundmodell: einbau ersetzt, nr 0 = alle, gleiche Türen → Fachhöhe. 4 × 400 mm gibt es nur auf Anfrage:
  // das Merkmal bleibt bei 3 (Regel), der Spind selbst behält 4 Abteile als Sonderausführung – kein Hinweis „geht nicht“
  const basis = { werte: { ...werte, unterbau: 'bodenstehend' }, innen: innenBereinigen(standardInnen(3, 'durchgehend'), 3) };
  const n = aenderungenAnwenden({ ok: true, breite: '400', anzahl: '4', abteile: [{ nr: 0, tueren: 'zwei', einbau: 'S1600 B325' }], offen: [] }, basis, DEF);
  assert.equal(n.werte.abteilbreite, '400'); assert.equal(n.werte['anzahl-abteile'], '3'); assert.equal(n.werte.fachhoehe, 'halb');
  assert.deepEqual(n.offen, []);
  assert.equal(n.innen.abteile.length, 4); assert.deepEqual(n.innen.abteile[3].teile.map(t => t.h), [325, 813, 1600]);
  assert.ok(n.innen.abteile.every(a => a.breite === 0), 'Breite wie Merkmal');
  // Nichts Besonderes übrig → keine Sonderausführung
  assert.equal(aenderungenAnwenden({ ok: true, unterbau: 'sitzbank', offen: [] }, basis, DEF).innen, null);
});

test('Auf Anfrage: mehr Abteile, Breite je Abteil, Schloss und freie Wünsche – in Kurzform, Klartext und per KI', async () => {
  // Datenform: 5 Abteile, eines 400 mm, Pfandschloss, Wunsch mit Sonderzeichen; Kurzform hin und zurück ohne Anzahl
  const i = innenBereinigen({ ...standardInnen(5, 'durchgehend'), schloss: 'pfand', wunsch: 'Schubladen unten! & Spiegel_innen-links' }, 5);
  i.abteile[0].breite = 400;
  const k = innenKurz(i);
  assert.match(k, /^e-a400-/); assert.match(k, /!lp!nSchubladen%20unten%21/);
  assert.deepEqual(innenAusKurz(k), i);
  assert.equal(innenBereinigen(standardInnen(9, 'durchgehend')).abteile.length, INNEN.abteileMax, 'höchstens 6 Abteile');
  assert.ok(istStandard(standardInnen(3, 'durchgehend'), 'durchgehend', 3));
  assert.ok(!istStandard(standardInnen(5, 'durchgehend'), 'durchgehend', 4), 'andere Anzahl als das Merkmal = Sonderausführung');
  const t = innenText(i, 300);
  assert.match(t, /5 Abteile, Korpusbreite 1\.600 mm/); assert.match(t, /Abteil 1: Eine Tür, 400 mm breit/);
  assert.match(t, /Münzpfandschloss/); assert.match(t, /Weitere Wünsche: Schubladen unten! & Spiegel_innen-links/);
  // KI: ein Abteil mehr, rechts 400 mm, Schloss und Wunsch – nichts davon wird abgelehnt
  const { aenderungenAnwenden, spindCode } = await import('../betriebseinrichtung/server/ki.js');
  const werte = { abteilbreite: '300', 'anzahl-abteile': '4', unterbau: 'sitzbank', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '7035' };
  const aus = { werte, innen: innenBereinigen(standardInnen(4, 'durchgehend'), 4) };
  const r = aenderungenAnwenden({ ok: true, anzahl: 5, schloss: 'zylinder', wunsch: 'Schublade unten im rechten Abteil', abteile: [{ nr: 5, breite: '400' }], info: '', offen: [] }, aus, DEF);
  assert.equal(r.werte['anzahl-abteile'], '4', 'Merkmal bleibt beim größten erlaubten Wert');
  assert.equal(r.innen.abteile.length, 5); assert.equal(r.innen.abteile[4].breite, 400); assert.equal(r.innen.abteile[0].breite, 0);
  assert.deepEqual(aenderungenAnwenden({ ok: true, abteile: [{ nr: 1, tueren: 'zwei' }], offen: [] }, aus, DEF).innen.abteile[0].teile.map(t => t.h), [745, 813, 1600], 'zwei Türen ohne Angabe: übliche Einteilung');
  assert.equal(r.innen.schloss, 'zylinder'); assert.equal(r.innen.wunsch, 'Schublade unten im rechten Abteil'); assert.deepEqual(r.offen, []);
  assert.match(spindCode(r.werte, r.innen), /anzahl=5 .*schloss=zylinder\nwunsch=Schublade.*\n.*A5: T1 N400/s);
  // Mehr als 6: auf 6 begrenzt, mit Hinweis
  assert.match(aenderungenAnwenden({ ok: true, anzahl: 9, offen: [] }, aus, DEF).offen.join(' '), /Mehr als 6 Abteile/);
  // Zurück auf eine Anzahl, die das Merkmal kann: Merkmal folgt, ohne Weiteres keine Sonderausführung
  const z = aenderungenAnwenden({ ok: true, anzahl: 2, offen: [] }, aus, DEF);
  assert.equal(z.werte['anzahl-abteile'], '2'); assert.equal(z.innen, null);
});

test('Türzahl wechseln: übliche Einteilung folgt, eigene bleibt; Kürzel werden Klartext', async () => {
  const { tuerenWechseln } = await import('../betriebseinrichtung/gemeinsam/spind-innen.js');
  const ein = innenBereinigen(standardInnen(1, 'durchgehend'), 1).abteile[0];
  assert.deepEqual(innenBereinigen({ abteile: [tuerenWechseln(structuredClone(ein), 'zwei')] }, 1).abteile[0].teile.map(t => t.h), [745, 813, 1600]);
  const zwei = innenBereinigen(standardInnen(1, 'halb'), 1).abteile[0];
  assert.deepEqual(innenBereinigen({ abteile: [tuerenWechseln(structuredClone(zwei), 'eine')] }, 1).abteile[0].teile.map(t => t.h), [1300, 1370]);
  const eigen = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'boden', h: 400 }, { art: 'stange', h: 1500 }] }] }, 1).abteile[0];
  assert.deepEqual(innenBereinigen({ abteile: [tuerenWechseln(structuredClone(eigen), 'zwei')] }, 1).abteile[0].teile.map(t => t.h), [400, 813, 1500], 'eigene Einteilung bleibt');
  const { klartext, aenderungenAnwenden } = await import('../betriebseinrichtung/server/ki.js');
  assert.equal(klartext('Spiegel in A1 und A6, Papier DIN A4'), 'Spiegel in Abteil 1 und Abteil 6, Papier DIN A4');
  const werte = { abteilbreite: '300', 'anzahl-abteile': '3', unterbau: 'sockel', fachhoehe: 'durchgehend', gehaeusefarbe: '7035', tuerfarbe: '7035' };
  const r = aenderungenAnwenden({ ok: true, wunsch: 'Spiegel in A1', offen: ['A3 geschätzt'] }, { werte, innen: innenBereinigen(standardInnen(3, 'durchgehend'), 3) }, DEF);
  assert.equal(r.innen.wunsch, 'Spiegel in Abteil 1'); assert.deepEqual(r.offen, ['Abteil 3 geschätzt']);
});

/* 5. Server */
test('Server: Spind per KI – Ausgangsstand neu oder aktuell, Antwort nur Änderungen, Schlüssel nie in Meldungen', async () => {
  const anfragen = []; let antwort;
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', c => { b += c; }); req.on('end', () => { anfragen.push({ url: req.url, key: req.headers['x-goog-api-key'], body: JSON.parse(b) }); const a = antwort(); res.writeHead(a.status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(a.body)); }); });
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  const ki = a => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(a) }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } } });
  try {
    const { spindAuswerten, spindSchema } = await import('../betriebseinrichtung/server/ki.js');
    const schema = spindSchema(DEF);
    assert.deepEqual(schema.required, ['ok', 'info', 'offen'], 'alles andere optional');
    assert.equal(schema.properties.anzahl.type, 'integer');
    // Ändern: der aktuelle Stand geht als Spind-Code mit, die Antwort ändert nur das Dach
    antwort = () => ki({ ok: true, dach: true, info: 'Schrägdach ergänzt', offen: [] });
    const jetzt = { abteilbreite: '400', 'anzahl-abteile': '2', unterbau: 'sitzbank', fachhoehe: 'durchgehend', gehaeusefarbe: '7016', tuerfarbe: '5010' };
    const r = await spindAuswerten({ modus: 'aendern', text: 'Schrägdach drauf', werte: jetzt, innen: 'e-s1300-b1370-w0.1250_e-s1300-b1370' }, DEF);
    assert.deepEqual(r.werte, jetzt); assert.equal(r.innen.dach, true); assert.deepEqual(r.innen.abteile[0].wand, { von: 0, bis: 1357 });
    assert.equal(r.zusammenfassung, 'Schrägdach ergänzt');
    const a0 = anfragen[0], prompt = a0.body.contents[0].parts[0].text;
    assert.match(prompt, /AUSGANGSSTAND \(aktueller Spind/); assert.match(prompt, /breite=400 anzahl=2 unterbau=sitzbank korpus=7016 tuer=5010/); assert.match(prompt, /A1: T1 \| S1300 B1370 \| W0-1357/);
    assert.match(a0.url, /^\/models\/gemini-4-hydrogen:generateContent$/); assert.equal(a0.key, 'test-schluessel');
    assert.equal(a0.body.generationConfig.thinkingConfig.thinkingLevel, 'LOW');
    // Neu: Ausgangsstand ist das Grundmodell, der aktuelle Stand wird nicht mitgeschickt
    antwort = () => ki({ ok: true, unterbau: 'sitzbank', info: '', offen: [] });
    const n = await spindAuswerten({ modus: 'neu', bild: 'data:image/png;base64,iVBORw0KGgo=', werte: jetzt, innen: 'e-b500' }, DEF);
    assert.equal(n.werte.abteilbreite, '300'); assert.equal(n.werte.unterbau, 'sitzbank'); assert.equal(n.innen, null);
    assert.match(anfragen.at(-1).body.contents[0].parts[0].text, /AUSGANGSSTAND \(Grundmodell/);
    assert.equal(anfragen.at(-1).body.contents[0].parts[1].inlineData.mimeType, 'image/png');
    // Fehler: nichts erkannt, ungültige Eingaben, Zugang – ohne Schlüssel im Text
    antwort = () => ki({ ok: false, info: '', offen: [] });
    await assert.rejects(spindAuswerten({ text: 'Wetter morgen?' }, DEF), f => f.code === 'ki_kein_spind');
    await assert.rejects(spindAuswerten({}, DEF), f => f.code === 'eingabe_fehlt');
    await assert.rejects(spindAuswerten({ bild: 'data:text/html;base64,AAAA' }, DEF), f => f.code === 'bild_ungueltig');
    antwort = () => ({ status: 403, body: { error: { message: 'API key not valid. key=test-schluessel' } } });
    await assert.rejects(spindAuswerten({ text: 'Spind' }, DEF), f => f.code === 'ki_zugang' && !String(f.message + f.hinweis).includes('test-schluessel'));
  } finally { srv.close(); }
});
