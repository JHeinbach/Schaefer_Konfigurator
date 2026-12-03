/* =====================================================================
   Tests Kleiderspind: Sonderausführung (betriebseinrichtung/gemeinsam/spind-innen.js) – Datenform; die KI ist ausgebaut (01.12.2026)
   Inhalt
     1. Standard, Bereinigen, Trennboden bei zwei Türen  2. Kurzform mit Extras (Trennwand, Türfarben, Schrägdach, Sonderfarben)
     3. Hinweise und Klartext  4. KI: Spind-Code und Änderungen anwenden (neu / ändern)  5. Server mit Nachbau der Gemini-Schnittstelle
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { INNEN, standardInnen, innenBereinigen, innenKurz, innenAusKurz, innenHinweise, innenText, istStandard, trennwandBereich, sonderAktiv, einteilungEigen, SCHUHBODEN_H } from '../betriebseinrichtung/gemeinsam/spind-innen.js';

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

/* 2. Kurzform */
test('Innenleben: Kurzform hin und zurück, fremde Eingaben werden abgewiesen', () => {
  const i = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 1300 }] }, { tuer: 'zwei', teile: [{ art: 'boden', h: 325 }, { art: 'stange', h: 1600 }] }] }, 2);
  const k = innenKurz(i);
  assert.equal(k, 'e-s1300_z-b325-s1600');
  // Extras: Trennwand, Türfarben (unten.oben, 0 = Standard), Schrägdach, Sockel-, Korpus-, Türfarbe
  const x = innenBereinigen({ ...i, abteile: [{ ...i.abteile[0], wand: { von: 0, bis: 1250 }, farben: ['5010'] }, { ...i.abteile[1], farben: ['', '3020'] }], dach: true, sockel: '9005', korpus: '7016', tuerfarbe: 'xyz' }, 2);
  assert.equal(innenKurz(x), 'e-s1300-w0.1250-f5010_z-b325-s1600-f0.3020!d!s9005!k7016');
  assert.deepEqual(innenAusKurz(innenKurz(x), 2), x);
  assert.equal(x.tuerfarbe, '', 'unbekannte Farbe fällt weg');
  assert.equal(innenBereinigen({ abteile: [{ tuer: 'eine', teile: [], wand: { von: 500, bis: 540 } }] }, 1).abteile[0].wand, null, 'Trennwand unter 100 mm fällt weg');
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
  assert.match(t, /^Innenausstattung und Sonderausführung \(Höhen/); assert.match(t, /Alle 3 Abteile: Zwei Türen – Kleiderstange 1600 mm, Trennboden 813 mm, Kleiderstange 745 mm/);
  assert.match(innenText(innenBereinigen({ abteile: [{ tuer: 'eine', teile: [] }, { tuer: 'zwei', teile: [] }] }, 2)), /Abteil 1: Eine Tür – ohne Einbauten\nAbteil 2: Zwei Türen – Trennboden 813 mm/);
  const ex = innenText(innenBereinigen({ abteile: [{ tuer: 'zwei', teile: [], wand: { von: 0, bis: 800 }, farben: ['3020', '1023'] }], dach: true, sockel: '9005' }, 1));
  assert.match(ex, /Trennwand transluzent mittig 0–800 mm/); assert.match(ex, /unten Verkehrsrot \(RAL 3020\), oben Verkehrsgelb \(RAL 1023\)/); assert.match(ex, /Extras: Schrägdach aufgesetzt; Sockel\/Unterbau in Tiefschwarz \(RAL 9005\)/);
});

test('Innenleben: Schuhboden (höchstens einer je Abteil) und Trennwand unter dem Hutboden', () => {
  const a = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'schuhboden', h: SCHUHBODEN_H }, { art: 'schuhboden', h: 400 }, { art: 'stange', h: 1300 }, { art: 'boden', h: 1370 }] }] }, 1);
  assert.deepEqual(a.abteile[0].teile.map(t => t.art), ['schuhboden', 'stange', 'boden'], 'zweiter Schuhboden fällt weg');
  const kurz = innenKurz(a);
  assert.equal(kurz, 'e-u250-s1300-b1370');
  assert.deepEqual(innenAusKurz(kurz, 1), a);
  // Trennwand: 1210 mm unter dem Hutboden, endet auf einem Schuhboden darunter
  assert.deepEqual(trennwandBereich({ teile: [{ art: 'stange', h: 1300 }, { art: 'boden', h: 1370 }] }), { von: 145, bis: 1355 });
  assert.deepEqual(trennwandBereich(a.abteile[0]), { von: 265, bis: 1355 });
  // Einteilung und Sonderausführung getrennt erkennen
  const std = standardInnen(3, 'durchgehend');
  assert.equal(einteilungEigen(std, 'durchgehend'), false); assert.equal(sonderAktiv(std), false);
  assert.equal(einteilungEigen({ ...std, dach: true }, 'durchgehend'), false); assert.equal(sonderAktiv({ ...std, dach: true }), true);
  const farbig = structuredClone(std); farbig.abteile[1].farben = ['3020'];
  assert.equal(einteilungEigen(farbig, 'durchgehend'), false, 'Türfarbe ist keine Einteilung'); assert.equal(sonderAktiv(farbig), true);
  const wand = structuredClone(std); wand.abteile[0].wand = { von: 145, bis: 1355 };
  assert.equal(einteilungEigen(wand, 'durchgehend'), true); assert.equal(sonderAktiv(wand), false);
});

/* 4. KI: Spind-Code und Änderungen (ohne Netz) */
