/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Typen des Kleiderspinds KL26 (Nummernsystem)
   ---------------------------------------------------------------------
   Grundlage: Typenübersicht von SCHÄFER („KL-Typen_Übersicht.xlsx“, 16 Grundtypen) und die Tabelle der Möglichkeiten von
   Detlef Schilling (Produktgruppe, Abteile, Höhen, Breite je Abteil, Türausführung, Schloss, Bodenausführung, Gehäuse-
   und Frontoptik). Zwei Schreibfehler der Excel-Liste sind hier berichtigt: Zeile 13 „KL26-SW 4/1 300 SW K …“ (doppeltes
   „SW“) und Zeile 15 „KL26-4FB 4/1 …“ (statt KL26-W4FB, Beschreibung wie W4FB).
   Inhalt
     1. Jeder Typ der Excel-Liste ergibt genau seinen Typenschlüssel
     2. Jede Stelle des Schlüssels hat die Codes aus der Tabelle von Detlef Schilling, in seiner Reihenfolge
     3. Regeln: G → zwei Türen übereinander, Doppel-Abteile nur 300 mm und 2 oder 4 Abteile, 400 mm höchstens 3 Abteile
     4. Eindeutigkeit: alle erlaubten Kombinationen haben verschiedene Typenschlüssel und Konfigurationscodes
     5. Einteilung je Produktgruppe (Fachböden in CAD-Schlitzen, Doppel-Abteile gegenläufig)
     6. Ältere Stände ohne Produktgruppe (defaultWhen am Merkmal)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluate } from '../shared/engine.js';
import { standardInnen, istStandard, einteilungEigen, abteilArt, bandSeite, istDoppel, RASTER, VIER_FACHBOEDEN, INNEN } from '../betriebseinrichtung/gemeinsam/spind-innen.js';

const def = JSON.parse(fs.readFileSync(new URL('../data/seed/products/11-kleiderspind-ba26.json', import.meta.url), 'utf8'));
const GRUPPE = { KL26: 'kl26', 'KL26-G': 'kl26-g', 'KL26-SW': 'kl26-sw', 'KL26-W4FB': 'kl26-w4fb', 'KL26-W8FB': 'kl26-w8fb' };

/** Excel-Liste (Spalte „name“), Schreibfehler berichtigt */
const EXCEL = [
  'KL26 2/1 300 K DV 0 G7035 T7035', 'KL26 3/1 300 K DV 0 G7035 T7035', 'KL26 4/1 300 K DV 0 G7035 T7035',
  'KL26-G 2/2 300 K DV 0 G7035 T7035', 'KL26-G 3/2 300 K DV 0 G7035 T7035', 'KL26-G 4/2 300 K DV 0 G7035 T7035',
  'KL26 2/1 400 K DV 0 G7035 T7035', 'KL26 3/1 400 K DV 0 G7035 T7035',
  'KL26-G 2/2 400 K DV 0 G7035 T7035', 'KL26-G 3/2 400 K DV 0 G7035 T7035',
  'KL26-SW 2/1 300 K DV 0 G7035 T7035', 'KL26-SW 4/1 300 K DV 0 G7035 T7035',
  'KL26-W4FB 2/1 300 K DV 0 G7035 T7035', 'KL26-W4FB 4/1 300 K DV 0 G7035 T7035',
  'KL26-W8FB 2/1 300 K DV 0 G7035 T7035', 'KL26-W8FB 4/1 300 K DV 0 G7035 T7035',
];

/* 1. Excel-Liste */
test('Jeder Grundtyp der Excel-Liste ergibt genau seinen Typenschlüssel', () => {
  for (const name of EXCEL) {
    const [gruppe, ah, breite] = name.split(' '), [abteile] = ah.split('/');
    const ev = evaluate(def, { produktgruppe: GRUPPE[gruppe], 'anzahl-abteile': abteile, abteilbreite: breite, fachhoehe: gruppe === 'KL26-G' ? 'halb' : 'durchgehend' });
    assert.equal(ev.adjustments.length, 0, `${name}: Auswahl wurde angepasst (${JSON.stringify(ev.adjustments)})`);
    assert.equal(ev.numbers.typeKey, name);
  }
  // Grundeinstellung = erster Typ der Liste bis auf die Anzahl (Startwert 2 Abteile)
  assert.equal(evaluate(def, {}).numbers.typeKey, 'KL26 2/1 300 K DV 0 G7035 T7035');
});

/* 2. Codes je Stelle */
test('Jede Stelle hat die Codes aus der Tabelle von Detlef Schilling, in seiner Reihenfolge', () => {
  const codes = id => def.characteristics.find(c => c.id === id).values.map(v => v.code);
  assert.deepEqual(def.characteristics.map(c => c.id), ['produktgruppe', 'anzahl-abteile', 'fachhoehe', 'abteilbreite', 'tuermuster', 'schloss', 'unterbau', 'gehaeusefarbe', 'tuerfarbe']);
  assert.deepEqual(codes('produktgruppe'), ['KL26', 'KL26-G', 'KL26-SW', 'KL26-W4FB', 'KL26-W8FB']);
  assert.deepEqual(codes('fachhoehe'), ['1', '2']);
  assert.deepEqual(codes('abteilbreite'), ['300', '400']);
  assert.deepEqual(codes('tuermuster'), ['K', 'S', 'L']);
  assert.deepEqual(codes('schloss'), ['DV', 'ZS']);
  assert.deepEqual(codes('unterbau'), ['0', 'F', 'S', 'SBU']);
  assert.deepEqual(codes('gehaeusefarbe'), ['G7035', 'G9006', 'G7021', 'G9016', 'G7016']);
  assert.deepEqual(codes('tuerfarbe'), ['T7035', 'T7016', 'T9006', 'T7021', 'T9016', 'T3020', 'T1023', 'T6027', 'T5010']);
  const ev = evaluate(def, { produktgruppe: 'kl26-g', 'anzahl-abteile': '3', abteilbreite: '400', tuermuster: 'lochung', schloss: 'zs', unterbau: 'sitzbank', gehaeusefarbe: '7016', tuerfarbe: '5010' });
  assert.equal(ev.numbers.typeKey, 'KL26-G 3/2 400 L ZS SBU G7016 T5010');
  assert.match(ev.numbers.configuredNumber, /^KL26-[0-9A-Z]{8}-[0-9A-Z]$/);
});

/* 3. Regeln */
test('Regeln: G hat zwei Türen übereinander, Doppel-Abteile 300 mm mit 2 oder 4 Abteilen, 400 mm höchstens 3 Abteile', () => {
  assert.equal(evaluate(def, { produktgruppe: 'kl26-g', fachhoehe: 'durchgehend' }).values.fachhoehe, 'halb');
  assert.equal(evaluate(def, { produktgruppe: 'kl26', fachhoehe: 'halb' }).values.fachhoehe, 'durchgehend');
  for (const g of ['kl26-sw', 'kl26-w4fb', 'kl26-w8fb']) {
    const ev = evaluate(def, { produktgruppe: g, abteilbreite: '400', 'anzahl-abteile': '3' }, { pinned: ['produktgruppe'] });
    assert.equal(ev.values.produktgruppe, g);
    assert.equal(ev.values.abteilbreite, '300');
    assert.ok(['2', '4'].includes(ev.values['anzahl-abteile']));
    assert.deepEqual([...ev.state['anzahl-abteile'].allowed].sort(), ['2', '4']);
    assert.deepEqual([...ev.state.abteilbreite.allowed], ['300']);
  }
  const ev = evaluate(def, { abteilbreite: '400', 'anzahl-abteile': '4' }, { pinned: ['abteilbreite'] });
  assert.equal(ev.values.abteilbreite, '400'); assert.notEqual(ev.values['anzahl-abteile'], '4');
});

/* 4. Eindeutigkeit */
test('Alle erlaubten Kombinationen haben verschiedene Typenschlüssel und Konfigurationscodes', () => {
  const liste = id => def.characteristics.find(c => c.id === id).values.map(v => v.id);
  const schluessel = new Map(), codes = new Set();
  let n = 0;
  for (const produktgruppe of liste('produktgruppe')) for (const anzahl of liste('anzahl-abteile')) for (const abteilbreite of liste('abteilbreite'))
    for (const tuermuster of liste('tuermuster')) for (const schloss of liste('schloss')) for (const unterbau of liste('unterbau'))
      for (const gehaeusefarbe of liste('gehaeusefarbe')) for (const tuerfarbe of liste('tuerfarbe')) {
        const w = { produktgruppe, 'anzahl-abteile': anzahl, abteilbreite, tuermuster, schloss, unterbau, gehaeusefarbe, tuerfarbe, fachhoehe: produktgruppe === 'kl26-g' ? 'halb' : 'durchgehend' };
        const ev = evaluate(def, w);
        if (ev.adjustments.length) continue;   // nicht erlaubt
        n++;
        const k = ev.numbers.typeKey;
        assert.ok(!schluessel.has(k), `${k} doppelt`); schluessel.set(k, w);
        codes.add(ev.numbers.configuredNumber);
      }
  // KL26 und KL26-G: 300 mm × 2–4 + 400 mm × 2–3 = 5 Größen; Doppel-Abteile: 2 Größen (2 oder 4 Abteile à 300 mm)
  assert.equal(n, (2 * 5 + 3 * 2) * 3 * 2 * 4 * 5 * 9);
  assert.equal(codes.size, n);
});

/* 5. Einteilung je Produktgruppe */
test('Einteilung je Produktgruppe: Fachböden in CAD-Schlitzen, Doppel-Abteile gegenläufig, Standard bleibt Standard', () => {
  for (const h of VIER_FACHBOEDEN) assert.ok(RASTER.includes(h), `Fachboden ${h} mm liegt in keinem Einhängeschlitz`);
  // der oberste Fachboden fluchtet mit dem Hutboden (Select, Skizze der Typenübersicht); fünf Fächer 296/310/310/366/246 mm
  assert.equal(VIER_FACHBOEDEN.at(-1), INNEN.hutboden);
  const grenzen = [0, ...VIER_FACHBOEDEN.flatMap(h => [h - INNEN.dicke / 2, h + INNEN.dicke / 2]), INNEN.hoehe];
  const faecher = []; for (let k = 0; k < grenzen.length; k += 2) faecher.push(Math.round(grenzen[k + 1] - grenzen[k]));
  assert.deepEqual(faecher, [296, 310, 310, 366, 246]);
  assert.deepEqual([0, 1, 2, 3].map(i => abteilArt('kl26-w4fb', i)), ['garderobe', 'faecher', 'garderobe', 'faecher']);
  assert.deepEqual([0, 1].map(i => abteilArt('kl26-w8fb', i)), ['faecher', 'faecher']);
  assert.deepEqual([0, 1].map(i => abteilArt('kl26-sw', i)), ['garderobe', 'garderobe']);
  assert.deepEqual([0, 1, 2, 3].map(i => bandSeite('kl26-sw', i)), ['links', 'rechts', 'links', 'rechts']);
  assert.equal(bandSeite('kl26', 0), null); assert.equal(istDoppel('kl26-g'), false); assert.equal(istDoppel('__proto__'), false);
  const w4 = standardInnen(4, 'durchgehend', 'kl26-w4fb');
  assert.deepEqual(w4.abteile[1].teile.map(t => [t.art, t.h]), VIER_FACHBOEDEN.map(h => ['boden', h]));
  assert.ok(istStandard(w4, 'durchgehend', 4, 'kl26-w4fb'), 'Standard der Gruppe gilt nicht als Sonderausführung');
  assert.equal(einteilungEigen(w4, 'durchgehend', 'kl26-w4fb'), false);
  assert.ok(!istStandard(w4, 'durchgehend', 4, 'kl26'), 'dieselbe Einteilung ist bei KL26 eine eigene Einteilung');
});

/* 6. Ältere Stände */
test('Ältere Stände ohne Produktgruppe: „Fachhöhe halb“ wird KL26-G, eine gewählte Gruppe hat Vorrang', () => {
  assert.equal(evaluate(def, { fachhoehe: 'halb', 'anzahl-abteile': '3', abteilbreite: '400' }).numbers.typeKey, 'KL26-G 3/2 400 K DV 0 G7035 T7035');
  assert.equal(evaluate(def, { fachhoehe: 'durchgehend' }).values.produktgruppe, 'kl26');
  assert.equal(evaluate(def, { produktgruppe: 'kl26-sw', fachhoehe: 'halb' }).values.produktgruppe, 'kl26-sw');
  assert.equal(evaluate(def, { produktgruppe: '<b>', fachhoehe: 'halb' }).values.produktgruppe, 'kl26-g');
});
