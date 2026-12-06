// Prüft Regeln, Code, Stückliste: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { pruefen, sperren, grenzen, codeAus, codeLesen, stueckliste, autoAnordnung, haltertListe, summe } from '../js/regeln.js';
import { VORLAGEN } from '../js/daten.js';

test('EL: nur 9006, keine Seitenblenden, kein Ablageboden', () => {
  const s = pruefen({ antrieb: 'el', gestell: '7035', seitenblende: 'beide', ablage: 'MP' });
  assert.equal(s.gestell, '9006'); assert.equal(s.seitenblende, 'keine'); assert.equal(s.ablage, 'kein');
  assert.ok(sperren(s)['gestell:7035']);
});
test('Aufbau ohne: keine Böden, Lochwände, Laufschienen, Monitorhalter', () => {
  const s = pruefen({ aufbau: 'ohne', lochwaende: 2, boeden: 3, laufschienen: 2, halter: { monitor: 1, becherZu: 2 } });
  assert.deepEqual([s.lochwaende, s.boeden, s.laufschienen, s.halter.monitor, s.halter.becherZu], [0, 0, 0, 0, 2]);
});
test('Aufbau niedrig: max 2 Lochwände; 2 Lochwände -> keine Böden; 0/1 -> max 2', () => {
  assert.equal(pruefen({ aufbau: 'niedrig', lochwaende: 3 }).lochwaende, 2);
  assert.equal(pruefen({ aufbau: 'niedrig', lochwaende: 2, boeden: 2 }).boeden, 0);
  assert.equal(pruefen({ aufbau: 'niedrig', lochwaende: 1, boeden: 4 }).boeden, 2);
  assert.equal(pruefen({ aufbau: 'niedrig', laufschienen: 2 }).laufschienen, 0);
});
test('Aufbau hoch: 0/1 Lochwand -> 4 Böden, 2 -> 2, 3 -> 0; Laufschienen max 2', () => {
  assert.equal(pruefen({ aufbau: 'hoch', lochwaende: 1, boeden: 4 }).boeden, 4);
  assert.equal(pruefen({ aufbau: 'hoch', lochwaende: 2, boeden: 4 }).boeden, 2);
  assert.equal(pruefen({ aufbau: 'hoch', lochwaende: 3, boeden: 4 }).boeden, 0);
  assert.equal(pruefen({ aufbau: 'hoch', laufschienen: 5 }).laufschienen, 2);
});
test('Schubladenblock bei 750 nicht beidseitig', () => {
  assert.equal(pruefen({ breite: 750, block: 'beide' }).block, 'rechts');
  assert.equal(pruefen({ breite: 1500, block: 'beide' }).block, 'beide');
});
test('Höhe bleibt im Bereich des Antriebs', () => {
  assert.equal(pruefen({ antrieb: 'el', hoehe: 600 }).hoehe, 725);
  assert.equal(pruefen({ antrieb: 'el', platte: 'MP', hoehe: 2000 }).hoehe, 1155);
  assert.equal(pruefen({ hoehe: 1100 }).hoehe, 1030);
});
test('Code: hin und zurück für alle Vorlagen und Zufall', () => {
  for (const v of VORLAGEN) { const s = pruefen(v.s); assert.deepEqual(codeLesen(codeAus(s)), s, v.id); }
  for (let i = 0; i < 300; i++) {
    const r = a => a[Math.floor(Math.random() * a.length)];
    const s = pruefen({ antrieb: r(['manuell', 'el']), breite: r([750, 1500, 2000]), platte: r(['D11', 'MP']), gestell: r(['7035', '9006']), aufbau: r(['ohne', 'niedrig', 'hoch']),
      lochwaende: r([0, 1, 2, 3]), boeden: r([0, 1, 2, 3, 4]), laufschienen: r([0, 1, 2]), energie: r([true, false]), lightbar: r([true, false]), block: r(['kein', 'links', 'beide']),
      blockFarbe: r(['020', '211']), einsatz: r([0, 2, 4]), ablage: r(['kein', 'MP']), rollwagen: r(['kein', 'links']), seitenblende: r(['keine', 'beide']), blendeFarbe: r(['5010', '7016']),
      halter: { monitor: r([0, 1, 2]), becherZu: r([0, 3]) }, hoehe: 700 + Math.random() * 500, menge: r([1, 7, 99]), spreiz: r([0, 9]) });
    const c = codeAus(s);
    assert.match(c, /^AST31-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    assert.deepEqual(codeLesen(c), s);
  }
});
test('Code mit freier Anordnung und Halterorten', () => {
  const s = pruefen({ aufbau: 'hoch', lochwaende: 1, boeden: 2, anordnung: { lw: [380], boden: [{ y: 1000, vor: 50, neig: 20 }, { y: 1300, vor: 0, neig: 0 }] }, halter: { monitor: 1 }, orte: { 'monitor-0': 'saeule-l' } });
  const z = codeLesen(codeAus(s));
  assert.deepEqual(z, s);
  assert.equal(haltertListe(z)[0].ort, 'saeule-l');
});
test('Anordnung: Lochwände ohne Überlappung, Böden im Portal', () => {
  const s = pruefen({ aufbau: 'hoch', lochwaende: 2, boeden: 2, anordnung: { lw: [400, 400], boden: [{ y: 5000 }, { y: -10 }] } });
  assert.ok(s.anordnung.lw[1] >= s.anordnung.lw[0] + 380);
  for (const b of s.anordnung.boden) assert.ok(b.y > 0 && b.y < 1615);
  const a = autoAnordnung(pruefen({ aufbau: 'hoch', boeden: 4 }));
  assert.equal(a.boden.length, 4);
});
test('Stückliste: Beispielkonfiguration 1 (Q3)', () => {
  const s = pruefen(VORLAGEN[0].s);
  const l = stueckliste(s);
  assert.equal(l[0].sas, '403881');
  assert.ok(l.some(r => r.web === '403824' && r.menge === 2));
  assert.ok(l.some(r => r.sas === '403908'));
  assert.ok(l.some(r => r.web === '402978' && r.menge === 2));
  assert.ok(l.some(r => r.web === '402965' && r.menge === 2));
  assert.ok(summe(s).netto > 0);
});
