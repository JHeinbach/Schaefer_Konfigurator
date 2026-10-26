/* =====================================================================
   GLB-Baugruppen – Regressionen
   Inhalt
     1. Varianten, Zubehör und Abhängigkeiten anhand der Auswahl bestimmen
     2. Montagezyklen, unklare Varianten und veraltete Verbindungspunkte verhindern
     3. Montagepunkte bei Millimeterdateien, Rotation, Skalierung und Bewegung verbinden
     4. Variantenersatz, Animationskennungen und sichtbare Gesamtmaße
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { activeComponents, assemblyIssues } from '../shared/model-assembly.js';
import { modelIssues } from '../shared/model-contract.js';
import { mountComponent, assemblyNode, finishAssembly } from '../public/assets/js/builders/model-assembly.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const part = (id, extra = {}) => ({ id, label: id, when: [], model: { type: 'glb', url: `/${id}.glb` }, mount: { parent: '' }, ...extra });
const definition = { characteristics: [{ id: 'lochung', values: [{ id: 'rund' }, { id: 'eckig' }] }, { id: 'zubehoer', values: [{ id: 'ja' }, { id: 'nein' }] }], positions: [{ id: 'haken' }] };

test('Türen wechseln exklusiv, Zubehör kommt zusätzlich; inaktive Eltern unterdrücken ihre Kinder', () => {
  const model = { type: 'glb', url: '/basis.glb', components: [part('rund', { slot: 'Tür', when: [{ c: 'lochung', in: ['rund'] }] }), part('eckig', { slot: 'Tür', when: [{ c: 'lochung', in: ['eckig'] }] }), part('haken', { positionId: 'haken', when: [{ c: 'zubehoer', in: ['ja'] }] }), part('schild', { mount: { parent: 'rund' } })] };
  assert.deepEqual(activeComponents(model, { lochung: 'rund', zubehoer: 'ja' }).map(p => p.id), ['rund', 'haken', 'schild']);
  assert.deepEqual(activeComponents(model, { lochung: 'eckig', zubehoer: 'nein' }).map(p => p.id), ['eckig']);
  assert.deepEqual(activeComponents(model, { lochung: 'rund', zubehoer: 'ja' }, () => false).map(p => p.id), ['rund', 'schild']);
  assert.deepEqual(modelIssues(model, undefined, definition), []);
  assert.deepEqual(modelIssues({ type: 'glb', components: [part('gehaeuse')] }, undefined, definition), []);
});
test('Mehrdeutige Varianten, Zyklen, fehlende Quellen und ungültige Bedingungen blockieren Freigabe', () => {
  const variants = { type: 'glb', components: [part('a', { slot: 'Tür' }), part('b', { slot: 'Tür' })] };
  assert.ok(assemblyIssues(variants, definition).some(i => /gleichzeitig/.test(i.message)));
  assert.throws(() => activeComponents(variants, {}), /gleichzeitig/);
  for (const component of [part('base'), part('a', { model: { type: 'glb' } }), part('a', { mount: { parent: 'fehlt' } }), part('a', { when: [{ c: 'lochung', in: ['fehlt'] }] }), part('a', { mount: { position: [null, 0, 0] } })]) assert.ok(modelIssues({ type: 'glb', components: [component] }, undefined, definition).length);
  const cycle = { type: 'glb', components: [part('a', { mount: { parent: 'b' } }), part('b', { mount: { parent: 'a' } })] };
  assert.ok(assemblyIssues(cycle).some(i => /Kreis/.test(i.message))); assert.throws(() => activeComponents(cycle, {}), /Kreis/);
  for (const bad of [{ components: [null] }, { components: 'falsch' }, { components: [part('x', { when: [{ c: 'lochung', in: 'rund' }] })] }, { components: [part('x', { when: [null] })] }]) assert.ok(modelIssues({ type: 'glb', ...bad }, undefined, definition).length);
});
test('Metadatenprüfung erkennt fehlende/eingeschlossene Montagepunkte', () => {
  const model = { type: 'glb', url: '/basis.glb', components: [part('tuer', { mount: { parent: 'base', targetNode: 'Anschluss', sourceNode: 'Scharnier', replaceNode: 'Alt' } })] };
  const metadata = new Map([['base', { nodes: [{ index: 0, name: 'Anschluss', children: [] }, { index: 1, name: 'Alt', children: [] }] }], ['tuer', { nodes: [{ name: 'Scharnier' }] }]]);
  assert.deepEqual(assemblyIssues(model, definition, metadata), []);
  model.repetitions = [{ name: 'Anschluss', count: 2 }]; assert.ok(assemblyIssues(model, definition, metadata).some(i => /vervielfältigt/.test(i.message))); delete model.repetitions;
  metadata.get('base').nodes[1].children = [0]; assert.ok(assemblyIssues(model, definition, metadata).some(i => /ausgeblendeten/.test(i.message)));
  model.components[0].mount.sourceNode = 'fehlt'; assert.ok(assemblyIssues(model, definition, metadata).some(i => /fehlt/.test(i.message)));
});
function fixture() {
  const assembly = new THREE.Group(), base = new THREE.Group(); assembly.add(base); base.scale.setScalar(.001);
  const anchor = new THREE.Group(); anchor.name = 'Anschluss'; anchor.position.set(400, 900, 250); anchor.rotation.y = Math.PI / 2; base.add(anchor);
  const component = new THREE.Group(), source = new THREE.Group(); component.add(source); source.scale.setScalar(.001);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(200, 600, 20), new THREE.MeshBasicMaterial()); source.add(mesh);
  const pivot = new THREE.Group(); pivot.name = 'Scharnier'; pivot.position.set(-100, 0, 0); source.add(pivot);
  return { assembly, base, anchor, component, pivot, mesh };
}
test('Montage verbindet benannte Punkte mit Versatz in mm und erhält die Größe einer Millimeterdatei', () => {
  const { assembly, base, anchor, component, pivot, mesh } = fixture();
  const spec = part('tuer', { mount: { parent: 'base', targetNode: 'Anschluss', sourceNode: 'Scharnier', position: [100, 0, 0], rotation: [0, 0, 0], scale: 1 } });
  mountComponent(THREE, assembly, base, spec, component); assembly.updateMatrixWorld(true);
  const actual = pivot.getWorldPosition(new THREE.Vector3()), expected = anchor.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, -.1));
  near(actual.distanceTo(expected), 0);
  const box = new THREE.Box3().setFromObject(mesh), size = box.getSize(new THREE.Vector3()); near(size.x, .02); near(size.y, .6); near(size.z, .2);
  anchor.rotation.y += Math.PI / 2; assembly.updateMatrixWorld(true);
  const moved = pivot.getWorldPosition(new THREE.Vector3()); near(moved.x, .3); near(moved.y, .9); near(moved.z, .25);
});
test('Fremde Bauteile mit gleichen Knotennamen stören das Montageziel nicht; ersetzte Geometrie zählt nicht zu den Maßen', () => {
  const { assembly, base, component } = fixture();
  const old = new THREE.Mesh(new THREE.BoxGeometry(5000, 2000, 1000), new THREE.MeshBasicMaterial()); old.name = 'Alt'; base.add(old);
  const spec = part('tuer', { mount: { parent: 'base', targetNode: 'Anschluss', replaceNode: 'Alt' } });
  const duplicate = new THREE.Group(); duplicate.name = 'Anschluss'; component.add(duplicate);
  mountComponent(THREE, assembly, base, spec, component);
  assert.equal(assemblyNode(base, 'Anschluss').name, 'Anschluss'); assert.equal(old.visible, false);
  base.userData.anims = { offen: { label: 'Grundtür' } }; component.userData.anims = { offen: { label: 'Zubehör' } };
  const result = finishAssembly(THREE, assembly, [['base', base, 'Grundmodell'], ['tuer', component, 'Tür']]);
  assert.deepEqual(Object.keys(result.userData.anims), ['offen', 'tuer:offen']); assert.ok(result.userData.dims.w < 5000);
  near(result.userData.assemblyBounds.min[1], 0);
  near(result.userData.assemblyBounds.min[0] + result.userData.assemblyBounds.max[0], 0);
});
