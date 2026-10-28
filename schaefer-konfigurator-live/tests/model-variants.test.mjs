/* =====================================================================
   Varianten-Übersicht – Regression
   Inhalt
     1. Nur Merkmale, die das Modell verändern (Maße, Anzahl, Bedingungen) – Farben nicht
     2. Alle Kombinationen, Regeln angewendet, Doppelte entfallen, Beschriftung
     3. Viele Kombinationen: begrenzt, jede Ausprägung mindestens einmal
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { geometryChars, variantCandidates } from '../shared/model-variants.js';

const base = () => ({
  id: 't', name: 'T', groups: [{ id: 'g', name: 'G' }],
  characteristics: [
    { id: 'breite', name: 'Breite', type: 'choice', group: 'g', default: 'b950', values: [{ id: 'b800', name: '800 mm', mm: 800 }, { id: 'b950', name: '950 mm', mm: 950 }, { id: 'b1200', name: '1.200 mm', mm: 1200 }] },
    { id: 'farbe', name: 'Farbe', type: 'choice', group: 'g', default: 'grau', values: [{ id: 'grau', name: 'Grau', korpus: '7035' }, { id: 'weiss', name: 'Weiß', korpus: '9016' }] },
    { id: 'boeden', name: 'Fachböden', type: 'quantity', group: 'g', min: 0, max: 4, step: 1, default: 2 },
    { id: 'lade', name: 'Schublade', type: 'choice', group: 'g', default: 'nein', values: [{ id: 'nein', name: 'ohne' }, { id: 'ja', name: 'mit' }] }
  ],
  rules: [{ when: [{ c: 'breite', in: ['b1200'] }], then: { c: 'lade', not: ['ja'] }, message: 'Zu breit.', enabled: true }],
  positions: [{ id: 'grundartikel', role: 'main', name: 'Grundartikel', qty: 1, keys: [], rows: [], sap: 'X', price: 1 }],
  model: { type: 'glb', url: '/m.glb', stretch: [{ axis: 'x', merkmal: 'breite', attr: 'mm', base: 950, zone: [0, 1] }],
    materials: [{ name: 'Korpus', colorFrom: '{farbe.korpus}' }],
    inserts: [{ id: 'fb', form: 'fachboden', count: '{boeden}', color: '{farbe.korpus}' }, { id: 's', form: 'schublade', when: [{ c: 'lade', in: ['ja'] }] }] }
});

test('Nur Merkmale, die die Geometrie verändern', () => {
  assert.deepEqual(geometryChars(base()).map(c => c.id), ['breite', 'boeden', 'lade']);
});
test('Alle Kombinationen mit angewendeten Regeln, ohne Doppelte', () => {
  const list = variantCandidates(base());
  // 3 Breiten × 3 Anzahlen (0, 2, 4) × 2 Schubladen = 18, bei 1200 nur „ohne“ → 15
  assert.equal(list.length, 15);
  assert.ok(list.every(v => !(v.values.breite === 'b1200' && v.values.lade === 'ja')));
  assert.ok(list.some(v => v.adjusted === false));
  assert.equal(list[0].label, 'Breite 800 mm · Fachböden 0 · Schublade ohne');
});
test('Viele Kombinationen: begrenzt, jede Ausprägung kommt vor', () => {
  const def = base();
  def.characteristics.push({ id: 'hoehe', name: 'Höhe', type: 'choice', group: 'g', default: 'h1', values: Array.from({ length: 9 }, (_, i) => ({ id: 'h' + i, name: `${1000 + i * 100} mm`, mm: 1000 + i * 100 })) });
  def.model.stretch.push({ axis: 'y', merkmal: 'hoehe', attr: 'mm', base: 1000, zone: [0, 1] });
  const list = variantCandidates(def, 24);
  assert.ok(list.length <= 24 && list.length >= 9);
  for (let i = 0; i < 9; i++) assert.ok(list.some(v => v.values.hoehe === 'h' + i), 'h' + i);
  for (const b of ['b800', 'b950', 'b1200']) assert.ok(list.some(v => v.values.breite === b));
});
