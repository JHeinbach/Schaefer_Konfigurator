/* =====================================================================
   Inhalt: Kompakte KI-Nacharbeiten ohne Datenverlust oder fremden Kontext
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildModelSectionPrompt } from '../shared/model-section-prompt.js';
import { exportModelSection, replaceModelSection, MODEL_SECTIONS } from '../shared/model-rule-sections.js';

const model = () => ({ type: 'glb', assetId: 'modell-1', url: '/modell.glb', scale: 1,
  assemblies: [{ id: 'tuer', label: 'Tür mit Klinke', refs: ['node:0/1', 'node:0/2'], originRef: 'node:0/0' }],
  movements: [{ id: 'oeffnen', label: 'Tür öffnen', assembly: 'tuer', type: 'rotate', axis: 'y', from: 0, to: 110, pivot: [0, 0, 0] }],
  buttons: [{ id: 'tuerbutton', label: 'Tür', animation: 'oeffnen', assembly: 'tuer' }],
  materials: [{ name: 'Lack', colorFrom: '{farbe.hex}' }],
  dimensions: { width: '{breite.mm}', height: 1800, depth: 500 },
  transforms: [{ ref: 'node:0/1', position: ['{breite.mm}/2', 0, 0] }], repetitions: [],
});
const product = () => ({ id: 'schrank', name: 'Schrank', model: model(),
  positions: [{ sap: 'nicht-fuer-den-prompt', price: 12345 }],
  characteristics: [{ id: 'breite', name: 'Breite', default: '800', values: [{ id: '800', name: '800 mm', mm: 800, price: 999 }] },
    { id: 'farbe', name: 'Farbe', values: [{ id: 'blau', name: 'Blau', hex: '#009fe3', description: 'Unnötiger langer Erklärungstext' }] },
    { id: 'unbeteiligt', name: 'Nicht beteiligt', values: [{ id: 'ja', name: 'Unwichtiger Optionsname' }] }],
});
const context = prompt => JSON.parse(prompt.split('Aktueller Stand (Daten):\n')[1]);
const nodes = Array.from({ length: 1500 }, (_, i) => ({ ref: 'node:0/' + i, name: 'Bauteil ' + i, index: i, transform: { matrix: Array(16).fill(123.456) }, primitives: [{ bounds: { min: [-1, -2, -3], max: [1, 2, 3] } }] }));

test('Standardprompt enthält alle aktuellen Regeln genau einmal und wächst nicht mit fremden Modellmetadaten', () => {
  const def = product(), before = structuredClone(def);
  const prompt = buildModelSectionPrompt(def, 'base', 'animationen', { nodes, task: 'Tür nur um 90 Grad öffnen.' }), data = context(prompt);
  assert.deepEqual(data.abschnitt, exportModelSection(def, 'base', 'animationen'));
  assert.deepEqual(data.baugruppen, [{ id: 'tuer', label: 'Tür mit Klinke', originRef: 'node:0/0' }]);
  assert.deepEqual(Object.keys(data), ['abschnitt', 'koordinaten', 'baugruppen']);
  assert.deepEqual(data.koordinaten, { scale: 1 });
  assert.match(prompt, /Tür nur um 90 Grad öffnen/);
  assert.doesNotMatch(prompt, /nicht-fuer-den-prompt|Unwichtiger Optionsname|Bauteil 1499|matrix|primitives|transform/);
  assert.equal(prompt.match(/"id":"oeffnen"/g).length, 1);
  assert.equal(prompt, buildModelSectionPrompt(def, 'base', 'animationen', { task: 'Tür nur um 90 Grad öffnen.' }));
  assert.ok(prompt.length < 2500, prompt.length);
  assert.ok(prompt.length < JSON.stringify({ nodes, characteristics: def.characteristics }).length / 50);
  assert.deepEqual(def, before);
});

test('Optionale Bauteilliste erhält eindeutige Referenzen bei gleichen CAD-Namen, ohne Exportmetadaten', () => {
  const list = [{ ...nodes[0], name: 'Gleich' }, { ...nodes[1], name: 'Gleich' }, { name: 'Nicht im aktiven Baum' }];
  const data = context(buildModelSectionPrompt(product(), 'base', 'baugruppen', { nodes: list, includeNodes: true }));
  assert.deepEqual(data.bauteile, [{ ref: 'node:0/0', name: 'Gleich' }, { ref: 'node:0/1', name: 'Gleich' }]);
  assert.deepEqual(data.bewegungsziele, [{ id: 'oeffnen', label: 'Tür öffnen', assembly: 'tuer' }]);
  assert.deepEqual(data.buttonziele, [{ id: 'tuerbutton', animation: 'oeffnen', assembly: 'tuer' }]);
});

test('Nur im Abschnitt verwendete Merkmale und tatsächlich benötigte Wertattribute werden übertragen', () => {
  const def = product();
  const geometry = context(buildModelSectionPrompt(def, 'base', 'geometrie'));
  assert.deepEqual(geometry.verwendeteMerkmale, [{ id: 'breite', name: 'Breite', default: '800', values: [{ id: '800', name: '800 mm', mm: 800 }] }]);
  const surfaces = context(buildModelSectionPrompt(def, 'base', 'oberflaechen'));
  assert.deepEqual(surfaces.verwendeteMerkmale, [{ id: 'farbe', name: 'Farbe', values: [{ id: 'blau', name: 'Blau', hex: '#009fe3' }] }]);
  assert.equal(surfaces.baugruppen, undefined);
});

test('Jeder Kurzprompt liefert einen unverändert importierbaren Abschnitt; Komponenten bleiben getrennt', () => {
  const def = product(); def.model.components = [{ id: 'zusatz', model: { ...model(), assetId: 'modell-2', url: '/zusatz.glb', assemblies: [], movements: [], buttons: [] } }];
  for (const section of Object.keys(MODEL_SECTIONS)) {
    const data = context(buildModelSectionPrompt(def, 'base', section));
    const next = replaceModelSection(def, data.abschnitt);
    assert.deepEqual(next, def);
  }
  const part = context(buildModelSectionPrompt(def, 'zusatz', 'animationen'));
  assert.equal(part.abschnitt.modelId, 'zusatz'); assert.equal(part.abschnitt.modelSource, 'modell-2');
  assert.equal(part.baugruppen, undefined);
  assert.throws(() => buildModelSectionPrompt(def, 'fehlt', 'animationen'));
  assert.throws(() => buildModelSectionPrompt(def, 'base', 'constructor'));
});
