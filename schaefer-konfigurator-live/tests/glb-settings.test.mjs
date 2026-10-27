/* =====================================================================
   GLB-Einstellungen und Archiv – Regressionen
   Inhalt
     1. Modellwechsel mit Neuladen erhält Upload und sämtliche Zuordnungen
     2. Archiv-Schreibschutz lässt ausschließlich die berechtigte Rückholung zu
     3. Raster, Farben, Außenmaße und Bewegungen an vervielfältigten Bauteilen
     4. Zahlenbindungen und ungültige Modellzuordnungen blockieren die Freigabe
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { switchModel, editorActionAllowed } from '../shared/model-editor.js';
import { glbColor, repeatGlbNodes, sizeGlb } from '../public/assets/js/builders/glb-options.js';
import { orientGlb } from '../public/assets/js/builders/model-orientation.js';
import { attachJoint } from '../public/assets/js/builders/model-bindings.js';
import { modelIssues } from '../shared/model-contract.js';
import { renderTemplate } from '../shared/engine.js';
import { RAL_COLORS } from '../shared/builders-meta.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);

test('GLB → Baukasten → Bilder → Neuladen → GLB erhält Upload und Anpassungen', () => {
  const glb = { type: 'glb', url: '/media/modell/web', urlUltra: '/media/modell/ultra', assetId: 'modell', scale: .001, upAxis: 'z', rotateX: 20, rotateY: 90, rotateZ: -15,
    dimensions: { width: '{breite.mm}' }, materials: [{ name: 'Korpus', colorFrom: '{farbe}' }], nodes: [{ name: 'Boden', showIf: [{ c: 'boden', in: ['ja'] }] }],
    movements: [{ id: 'tuer', name: 'Tür', to: 90 }], repetitions: [{ name: 'Boden', count: '{anzahl}', step: 300, axis: 'y' }], animations: [{ id: 'clip', clip: 'Öffnen' }] };
  let def = { model: structuredClone(glb) };
  assert.equal(switchModel(def, 'builder'), true); def.model.params.width = 950;
  switchModel(def, 'images'); def = JSON.parse(JSON.stringify(def));
  assert.equal(switchModel(def, 'glb'), false); assert.deepEqual(def.model, glb);
  def.model.rotateY = 180; switchModel(def, 'builder'); assert.equal(def.model.params.width, 950);
  switchModel(def, 'glb'); assert.equal(def.model.rotateY, 180); assert.equal(glb.rotateY, 90);
  const snapshot = structuredClone(def); switchModel(def, 'glb'); switchModel(def, '__proto__'); assert.deepEqual(def, snapshot);
});
test('Archiviertes Produkt darf zurückgeholt, aber weder bearbeitet noch veröffentlicht werden', () => {
  const rights = { canEdit: false, canPublish: true, archived: true };
  assert.equal(editorActionAllowed('setStatus', rights, 'entwurf'), true);
  for (const action of ['publish', 'modelType', 'addMovement', 'restore']) assert.equal(editorActionAllowed(action, rights), false);
  assert.equal(editorActionAllowed('setStatus', rights, 'live'), false);
  assert.equal(editorActionAllowed('setStatus', { ...rights, canPublish: false }, 'entwurf'), false);
  assert.equal(editorActionAllowed('goStep', rights), true);
});
function sceneFixture(scale = 1) {
  const scene = new THREE.Group(); scene.scale.setScalar(scale);
  const cabinet = new THREE.Group(); cabinet.name = 'Korpus'; scene.add(cabinet);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(.6 / scale, .02 / scale, .5 / scale), new THREE.MeshStandardMaterial()); shelf.name = 'Boden'; shelf.position.y = .2 / scale; cabinet.add(shelf);
  return { scene, shelf, cabinet };
}
test('Merkmalabhängige Fachböden: Anzahl enthält Original, Abstand bleibt in mm bei Meter-/Millimeter-GLB', () => {
  const def = { characteristics: [{ id: 'anzahl', type: 'quantity', min: 0, max: 5, default: 3 }, { id: 'raster', values: [{ id: 'standard', mm: 250 }], default: 'standard' }] };
  const resolve = value => typeof value === 'string' ? renderTemplate(value, def, { anzahl: 3, raster: 'standard' }) : value;
  for (const scale of [1, .001]) {
    const { scene, cabinet } = sceneFixture(scale);
    repeatGlbNodes(THREE, scene, [{ name: 'Boden', count: '{anzahl}', step: '{raster.mm}', axis: 'y' }], resolve);
    assert.equal(cabinet.children.length, 3);
    cabinet.children.forEach((shelf, i) => near(shelf.getWorldPosition(new THREE.Vector3()).y, .2 + i * .25));
    assert.notEqual(cabinet.children[0], cabinet.children[1]);
    assert.equal(cabinet.children[0].geometry, cabinet.children[1].geometry);
    const { wrap } = orientGlb(THREE, scene, { upAxis: 'y' });
    const size = sizeGlb(THREE, wrap, { width: 900, height: 1000, depth: 400 }, v => v);
    near(size.x, .9); near(size.y, 1); near(size.z, .4);
    const box = new THREE.Box3().setFromObject(wrap); near(box.min.y, 0);
  }
});
test('Anzahl 0 blendet aus, Anzahl 1 erzeugt keine Kopie; ungültige Anzahl wird nicht gerundet', () => {
  for (const count of [0, 1]) {
    const { scene, shelf, cabinet } = sceneFixture(); repeatGlbNodes(THREE, scene, [{ name: 'Boden', count, axis: 'x', step: 300 }], v => v);
    assert.equal(cabinet.children.length, 1); assert.equal(shelf.visible, count === 1);
  }
  for (const count of [-1, 1.5, 101, Infinity, 'falsch']) {
    const { scene } = sceneFixture(); assert.throws(() => repeatGlbNodes(THREE, scene, [{ name: 'Boden', count, step: 300, axis: 'x' }], v => v));
  }
  const { scene } = sceneFixture();
  assert.throws(() => repeatGlbNodes(THREE, scene, [{ name: 'Korpus', count: 2 }, { name: 'Boden', count: 2 }], v => v), /übergeordneten/);
});
test('Kopierte Tür lässt sich mit derselben Bewegung öffnen; Quelle und Außenmaße bleiben stabil', () => {
  const { scene, cabinet } = sceneFixture();
  repeatGlbNodes(THREE, scene, [{ name: 'Boden', count: 2, axis: 'x', step: 700 }], v => v);
  const spec = { id: 'offen', label: 'Tür', name: 'Boden', type: 'rotate', axis: 'y', from: 0, to: 90, pivot: [0, 0, 0] };
  const joints = [...cabinet.children].map(node => attachJoint(node, spec, THREE));
  for (const joint of joints) joint.set(1);
  for (const joint of cabinet.children.filter(node => node.userData.dynamic)) near(joint.rotation.y, Math.PI / 2);
  assert.equal(joints.length, 2);
});
test('RAL- und Hex-Farben funktionieren fest und über Wertattribute', () => {
  assert.equal(glbColor('RAL 7035', RAL_COLORS), RAL_COLORS['7035'].hex);
  assert.equal(glbColor('#aabbcc', RAL_COLORS), '#aabbcc'); assert.equal(glbColor('aabbcc', RAL_COLORS), '#aabbcc');
  assert.equal(glbColor('', RAL_COLORS), null); assert.equal(glbColor('kein-farbwert', RAL_COLORS), null);
});
test('Freigabeprüfung erkennt fehlende Bauteile und ungültige Maß-/Anzahlbindungen', () => {
  const definition = { characteristics: [{ id: 'boeden', type: 'quantity', min: 0, max: 10, default: 3 }, { id: 'breite', values: [{ id: 'schmal', mm: 600 }, { id: 'breit', mm: 900 }] }] };
  const model = { type: 'glb', url: '/modell.glb', dimensions: { width: '{breite.mm}' }, repetitions: [{ name: 'Boden', count: '{boeden}', axis: 'y', step: 250 }] };
  const meta = { nodes: [{ name: 'Boden' }], materials: [], animations: [] };
  assert.deepEqual(modelIssues(model, meta, definition), []);
  for (const bad of [{ dimensions: { width: '{unbekannt}' } }, { dimensions: { width: -1 } }, { repetitions: [{ name: 'Fehlt', count: 2, axis: 'y', step: 20 }] }, { repetitions: [{ name: 'Boden', count: '{breite}', axis: 'y', step: 20 }] }, { repetitions: [{ name: 'Boden', count: .5, axis: 'y', step: 20 }] }]) assert.ok(modelIssues({ ...model, ...bad }, meta, definition).length);
});

test('Freigabeprüfung verhindert verschachtelte Raster und Skelettkopien bereits auf dem Server', () => {
  const model = { type: 'glb', url: '/modell.glb', repetitions: [{ name: 'Korpus', count: 2, axis: 'x', step: 900 }, { name: 'Tür', count: 2, axis: 'x', step: 450 }] };
  const meta = { nodes: [{ index: 0, name: 'Korpus', children: [1] }, { index: 1, name: 'Tür', children: [] }], materials: [], animations: [] };
  assert.ok(modelIssues(model, meta).some(i => /übergeordneten/.test(i.message)));
  model.repetitions.splice(0, 1); assert.deepEqual(modelIssues(model, meta), []);
  meta.nodes[1].skin = 0; assert.ok(modelIssues(model, meta).some(i => /Skelettanimation/.test(i.message)));
});
