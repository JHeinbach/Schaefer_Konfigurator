/* =====================================================================
   Tests für den automatischen Ansichtswechsel
   Inhalt: 1. Auswahl und Regelanpassung 2. Vorlagen 3. Nichtvisuelle Änderungen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { configurationView } from '../shared/configuration-view.js';
const chars = [{ id: 'width', group: 'size' }, { id: 'base', group: 'base' }, { id: 'lock', group: 'lock' }, { id: 'color', group: 'color' }, { id: 'note', type: 'text' }, { id: 'internal', internal: true }, { id: 'height', liveAnim: 'lift' }];
const views = { size: 'hero', base: 'side', lock: 'front', color: 'hero' };
const from = { width: 600, base: 'feet', lock: 'key', color: 'blue', note: '', internal: 1, height: 700 };
const choose = (patch, opts) => configurationView(chars, views, from, { ...from, ...patch }, opts);
test('Unterbau, Verschluss und Farbe zeigen ihre jeweilige Ansicht', () => {
  assert.equal(choose({ base: 'bench' }), 'side');
  assert.equal(choose({ lock: 'code' }), 'front');
  assert.equal(choose({ color: 'grey' }), 'hero');
});
test('Bewusste Auswahl hat Vorrang vor automatisch angepassten Maßen', () => {
  assert.equal(choose({ width: 900, base: 'bench' }, { pinned: ['base'] }), 'side');
});
test('Vorlagen zeigen die Gesamtansicht auch ohne Wertänderung', () => {
  assert.equal(choose({}, { preferred: 'hero' }), 'hero');
});
test('Text, interne Werte und Live-Bewegungen bewegen die Kamera nicht', () => {
  assert.equal(choose({ note: 'Projekt A', internal: 2, height: 900 }), null);
  assert.equal(choose({}), null);
});
test('Neue oder nicht zugeordnete Gruppen verwenden die Gesamtansicht', () => {
  assert.equal(configurationView([{ id: 'new', group: 'new' }], views, { new: 1 }, { new: 2 }), 'hero');
});
test('Beim ersten Laden wird keine Änderungsansicht erzwungen', () => {
  assert.equal(configurationView(chars, views, null, from), null);
});
