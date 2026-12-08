/* =====================================================================
   Tests Kleiderspind: Innenausstattung und Sonderausführung je Abteil (betriebseinrichtung/gemeinsam/spind-innen.js)
   Fachböden nur in den 13 Einhängeschlitzen aus dem CAD, Kleiderstange unter einem Boden oder dem Deckel,
   Trennwand hängt an der Kleiderstange, kein Schuhboden.
   Inhalt
     1. Standard und Bereinigen  2. Bearbeiten (Boden versetzen, Stange an- und abhängen)  3. Trennwand
     4. Kurzform mit Extras  5. Hinweise und Klartext
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { INNEN, RASTER, standardInnen, innenBereinigen, innenKurz, innenAusKurz, innenHinweise, innenText, istStandard,
  trennwandBereich, sonderAktiv, einteilungEigen, bodenSetzen, stangeUmschalten, freieSchlitze, tuerenWechseln } from '../betriebseinrichtung/gemeinsam/spind-innen.js';

/* 1. Standard und Bereinigen */
test('Innenleben: Standard entspricht der Fachhöhe, bereinigt bleibt es gleich', () => {
  for (const fach of ['durchgehend', 'halb']) {
    const s = innenBereinigen(standardInnen(3, fach), 3);
    assert.equal(s.abteile.length, 3);
    assert.ok(istStandard(s, fach)); assert.ok(!istStandard(s, fach === 'halb' ? 'durchgehend' : 'halb'));
    assert.deepEqual(innenBereinigen(s, 3), s);
  }
  assert.deepEqual(innenBereinigen(standardInnen(1, 'durchgehend'), 1).abteile[0].teile, [{ art: 'stange', h: 1302 }, { art: 'boden', h: 1369 }], 'Hutboden mit Stange darunter wie im CAD');
  const halb = innenBereinigen(standardInnen(2, 'halb'), 2).abteile[0];
  assert.equal(halb.tuer, 'zwei');
  assert.deepEqual(halb.teile, [{ art: 'stange', h: 746 }, { art: 'boden', h: INNEN.trenn, fest: true }, { art: 'stange', h: 1602 }]);
});
test('Innenleben: Böden nur in den Schlitzen, unbekannte Teile fallen weg, fehlende Abteile übernehmen das letzte', () => {
  assert.equal(RASTER.length, 13);
  const roh = { abteile: [{ tuer: 'zwei', teile: [{ art: 'stange', h: 1622 }, { art: 'boden', h: 5 }, { art: 'boden', h: 1000 }, { art: 'x', h: 500 }, { art: 'boden', h: 'abc' }, { art: 'schuhboden', h: 250 }, { art: 'boden', h: 813, fest: true }] }] };
  const b = innenBereinigen(roh, 3);
  assert.equal(b.abteile.length, 3);
  assert.deepEqual(b.abteile[0].teile, [{ art: 'boden', h: 197 }, { art: 'boden', h: INNEN.trenn, fest: true }, { art: 'boden', h: 978 }, { art: 'stange', h: 1602 }]);
  for (const t of b.abteile[0].teile.filter(x => x.art === 'boden' && !x.fest)) assert.ok(RASTER.includes(t.h), `${t.h} ist ein Schlitz`);
  assert.deepEqual(b.abteile[2], b.abteile[0]);
  assert.equal(innenBereinigen(null, 2).abteile.length, 2);
  // Wechsel auf eine Tür: der feste Trennboden fällt weg
  assert.equal(innenBereinigen({ abteile: [{ ...b.abteile[0], tuer: 'eine' }] }, 1).abteile[0].teile.some(t => t.fest), false);
  // Stange ohne Boden darüber wandert unter den nächsten Boden oder den Deckel
  const s = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'boden', h: 1090 }, { art: 'stange', h: 1000 }] }] }, 1).abteile[0];
  assert.deepEqual(s.teile, [{ art: 'stange', h: 1090 - INNEN.stangeUnter }, { art: 'boden', h: 1090 }]);
});
test('Innenleben: Türzahl wechseln setzt die übliche Einteilung, eigene bleibt', () => {
  const a = innenBereinigen(standardInnen(1, 'durchgehend'), 1).abteile[0];
  assert.deepEqual(innenBereinigen({ abteile: [tuerenWechseln(structuredClone(a), 'zwei')] }, 1).abteile[0].teile.map(t => t.h), [746, 813, 1602]);
  const eigen = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'boden', h: 532 }, { art: 'boden', h: 1229 }] }] }, 1).abteile[0];
  assert.deepEqual(tuerenWechseln(structuredClone(eigen), 'zwei').teile.map(t => t.h), [532, 1229]);
});

/* 2. Bearbeiten */
test('Innenleben: Boden versetzen springt in den nächsten freien Schlitz, die Stange zieht mit', () => {
  const a = innenBereinigen(standardInnen(1, 'durchgehend'), 1).abteile[0];
  bodenSetzen(a, 1, 1200);
  assert.deepEqual(a.teile, [{ art: 'stange', h: 1162 }, { art: 'boden', h: 1229 }]);
  assert.ok(!freieSchlitze(a).includes(1229), 'belegter Schlitz ist nicht frei');
  stangeUmschalten(a, null); assert.ok(a.teile.some(t => t.art === 'stange' && t.h === INNEN.stangeOben), 'Stange unter dem Deckel');
  stangeUmschalten(a, 1229); assert.ok(!a.teile.some(t => t.h === 1162), 'Stange unter dem Boden abgehängt');
  const fest = innenBereinigen(standardInnen(1, 'halb'), 1).abteile[0];
  assert.equal(bodenSetzen(fest, 1, 500).teile[1].h, INNEN.trenn, 'Trennboden bleibt fest');
});

/* 3. Trennwand */
test('Innenleben: Trennwand hängt 1210 mm an der obersten Kleiderstange, sonst gibt es keine', () => {
  assert.deepEqual(trennwandBereich({ teile: [{ art: 'stange', h: 1302 }, { art: 'boden', h: 1369 }] }), { von: 92, bis: 1302 });
  assert.equal(trennwandBereich({ teile: [{ art: 'boden', h: 1369 }] }), null, 'ohne Stange keine Trennwand');
  assert.equal(trennwandBereich({ teile: [{ art: 'boden', h: 532 }, { art: 'stange', h: 1302 }, { art: 'boden', h: 1369 }] }), null, 'Boden darunter im Weg');
  const s = standardInnen(1, 'durchgehend'); s.abteile[0].wand = { von: 0, bis: 1 };
  assert.deepEqual(innenBereinigen(s, 1).abteile[0].wand, { von: 92, bis: 1302 }, 'Lage wird aus der Stange berechnet');
  assert.equal(innenBereinigen(standardInnen(1, 'halb'), 1).abteile[0].wand, null);
});

/* 4. Kurzform */
test('Innenleben: Kurzform hin und zurück mit Extras, fremde Eingaben werden abgewiesen', () => {
  const i = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 1302 }, { art: 'boden', h: 1369 }], wand: true }, { tuer: 'zwei', teile: [{ art: 'boden', h: 392 }] }] }, 2);
  assert.equal(innenKurz(i), 'e-s1302-b1369-w92.1302_z-b392');
  const x = innenBereinigen({ ...i, abteile: [{ ...i.abteile[0], farben: ['5010'], breite: 400 }, { ...i.abteile[1], farben: ['', '3020'] }], dach: true, sockel: '9005', korpus: '7016', tuerfarbe: 'xyz', schloss: 'zahlen', wunsch: 'Namensschild!' }, 2);
  assert.equal(innenKurz(x), 'e-a400-s1302-b1369-w92.1302-f5010_z-b392-f0.3020!d!s9005!k7016!lc!nNamensschild%21');
  assert.deepEqual(innenAusKurz(innenKurz(x), 2), x);
  assert.equal(x.tuerfarbe, '', 'unbekannte Farbe fällt weg');
  assert.deepEqual(innenBereinigen({ abteile: [{ tuer: 'zwei', teile: [], farben: ['1023'] }] }, 1).abteile[0].farben, ['1023', '1023'], 'eine Farbe gilt für beide Türen');
  assert.deepEqual(innenAusKurz('e-u250-s1302-b1369', 1).abteile[0].teile, [{ art: 'stange', h: 1302 }, { art: 'boden', h: 1369 }], 'alter Schuhboden wird ignoriert');
  assert.equal(innenAusKurz(innenKurz(i), 3).abteile.length, 3);
  for (const s of ['', 'x', 'e-b', 'e-b1300;alert(1)', 'e_e_e_e_e_e_e_e_e', 'q-b100', 'e!x', 'e-w100', 'e!s12']) assert.equal(innenAusKurz(s, 2), null, s);
  assert.equal(innenKurz(null), '');
});
test('Innenleben: Einteilung und Sonderausführung getrennt erkennen', () => {
  const std = standardInnen(3, 'durchgehend');
  assert.equal(einteilungEigen(std, 'durchgehend'), false); assert.equal(sonderAktiv(std), false);
  assert.equal(einteilungEigen({ ...std, dach: true }, 'durchgehend'), false); assert.equal(sonderAktiv({ ...std, dach: true }), true);
  const farbig = structuredClone(std); farbig.abteile[1].farben = ['3020'];
  assert.equal(einteilungEigen(farbig, 'durchgehend'), false, 'Türfarbe ist keine Einteilung'); assert.equal(sonderAktiv(farbig), true);
  const wand = structuredClone(std); wand.abteile[0].wand = { von: 92, bis: 1302 };
  assert.equal(einteilungEigen(wand, 'durchgehend'), true); assert.equal(sonderAktiv(wand), false);
});

/* 5. Hinweise und Klartext */
test('Innenleben: Hinweise bei wenig Platz unter der Stange, Klartext für den Vertrieb', () => {
  const eng = innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'boden', h: 532 }, { art: 'stange', h: 465 }] }] }, 1);
  assert.match(innenHinweise(eng).map(x => x.text).join(' '), /600 mm/);
  assert.deepEqual(innenHinweise(innenBereinigen(standardInnen(2, 'durchgehend'), 2)), [], 'Standard ohne Hinweise');
  assert.deepEqual(innenHinweise(innenBereinigen(standardInnen(2, 'halb'), 2)), [], 'Standard mit zwei Türen ohne Hinweise');
  const t = innenText(innenBereinigen(standardInnen(3, 'halb'), 3));
  assert.match(t, /^Sonderwunsch – Einteilung und Ausführung \(Höhen/);
  assert.match(t, /3 Abteile à 300 mm, Korpusbreite 900 mm/);
  assert.match(t, /Alle 3 Abteile: Zwei Türen – Kleiderstange 1602 mm, Trennboden 813 mm, Kleiderstange 746 mm/);
  assert.match(innenText(innenBereinigen({ abteile: [{ tuer: 'eine', teile: [] }, { tuer: 'zwei', teile: [] }] }, 2)), /Abteil 1: Eine Tür – ohne Einbauten\nAbteil 2: Zwei Türen – Trennboden 813 mm/);
  const ex = innenText(innenBereinigen({ abteile: [{ tuer: 'eine', teile: [{ art: 'stange', h: 1302 }, { art: 'boden', h: 1369 }], wand: true, farben: ['3020'] }], dach: true, sockel: '9005' }, 1));
  assert.match(ex, /Trennwand transluzent an der Kleiderstange \(92–1302 mm\)/); assert.match(ex, /Türfarbe Verkehrsrot \(RAL 3020\)/);
  assert.match(ex, /Extras: Schrägdach aufgesetzt; Sockel\/Unterbau in Tiefschwarz \(RAL 9005\)/);
});
