/* =====================================================================
   Baugruppen, Unterbewegungen und KI-Abschnitte – Regression
   Inhalt
     1. Ruhelage trotz verschiedener CAD-Eltern, Rotation und Skalierung erhalten
     2. Tür, Schloss und Klinke gemeinsam und unabhängig bewegen; Anker folgen
     3. Falsche Gruppen, Buttonziele und abschnittsfremde Änderungen abweisen
     4. Dateimontage, CAD-Auswahl und vorhandene Menüsteuerung erhalten
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { buildGroups, buildModelButtons, movementPresentation, anchorPart } from '../public/assets/js/builders/model-groups.js';
import { attachJoint } from '../public/assets/js/builders/model-bindings.js';
import { finishAssembly, assemblyNode } from '../public/assets/js/builders/model-assembly.js';
import { selectionIdentity } from '../public/assets/js/preview-selection.js';
import { visibleAnchor } from '../public/assets/js/model-buttons.js';
import { modelIssues } from '../shared/model-contract.js';
import { animationSections } from '../shared/animation-menu.js';
import { exportModelSection, replaceModelSection } from '../shared/model-rule-sections.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
const vecNear = (a, b) => near(a.distanceTo(b), 0);
const base = () => ({ type: 'glb', url: '/test.glb', assetId: 'testasset01', scale: 1,
  assemblies: [{ id: 'tuer', label: 'Tür', refs: ['node:0/0', 'node:0/1'] }, { id: 'klinke', label: 'Klinke', parent: 'tuer', refs: ['node:0/2'] }],
  movements: [{ id: 'oeffnen', label: 'Tür öffnen', assembly: 'tuer', kind: 'door', type: 'rotate', axis: 'y', from: 0, to: 90, pivot: [0, 0, 0] }, { id: 'druecken', label: 'Klinke drücken', assembly: 'klinke', kind: 'custom', type: 'rotate', axis: 'z', from: 0, to: -30, pivot: [700, 900, 0], menu: false }],
  buttons: [{ id: 'tuerbutton', label: 'Tür', assembly: 'tuer', animation: 'oeffnen', position: [700, 900, 10] }, { id: 'klinkenbutton', label: 'Klinke', assembly: 'klinke', animation: 'druecken' }],
});
const metadata = { nodes: [0, 1, 2].map(i => ({ ref: `node:0/${i}`, name: 'Gleicher CAD-Name' })), materials: [], animations: [] };
function scene() {
  const root = new THREE.Group(); root.userData.modelPath = 'model';
  const parts = [0, 1, 2].map(i => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .03), new THREE.MeshBasicMaterial());
    mesh.position.set(.1 + i * .3, .9, 0); mesh.name = 'Gleicher CAD-Name';
    Object.assign(mesh.userData, { sourceNodeRef: `node:0/${i}`, sourceNodeName: mesh.name }); root.add(mesh); return mesh;
  });
  return { root, parts };
}
test('Gruppierung bewahrt Weltmatrizen und lokale CAD-Achsen auch mit gescherten Eltern', () => {
  const { root, parts } = scene(), parent = new THREE.Group(); parent.position.set(.4, 1, -.2); parent.scale.set(2, 3, .5); parent.rotation.y = .4; root.add(parent); parent.add(parts[0]); parts[0].rotation.z = .7;
  root.updateMatrixWorld(true); const before = parts.map(p => p.matrixWorld.clone()), locals = parts.map(p => p.matrix.clone());
  buildGroups(THREE, root, base().assemblies); root.updateMatrixWorld(true);
  parts.forEach((p, i) => { p.matrixWorld.elements.forEach((v, j) => near(v, before[i].elements[j])); assert.deepEqual(p.matrix.elements, locals[i].elements); });
});
test('Tür nimmt Schloss und Klinke mit; Klinke und ihr Button behalten ihre eigene Bewegung', () => {
  const model = base(), { root, parts } = scene(), before = parts.map(p => p.getWorldPosition(new THREE.Vector3()));
  const groups = buildGroups(THREE, root, model.assemblies);
  // Umgekehrte Reihenfolge der Bewegungsdefinitionen darf die Mechanik nicht ändern.
  const handle = attachJoint(groups.get('klinke'), model.movements[1], THREE), door = attachJoint(groups.get('tuer'), model.movements[0], THREE);
  const buttons = buildModelButtons(THREE, root, model, groups), button = buttons[0];
  root.updateMatrixWorld(true); vecNear(button.obj.localToWorld(button.at.clone()), new THREE.Vector3(.7, .9, .01));
  door.set(1); root.updateMatrixWorld(true);
  parts.forEach((p, i) => vecNear(p.getWorldPosition(new THREE.Vector3()), before[i].clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)));
  vecNear(button.obj.localToWorld(button.at.clone()), new THREE.Vector3(.01, .9, -.7));
  const lock = parts[1].matrixWorld.clone(); handle.set(1); root.updateMatrixWorld(true); assert.deepEqual(parts[1].matrixWorld.elements, lock.elements);
  near(parts[2].getWorldQuaternion(new THREE.Quaternion()).angleTo(parts[1].getWorldQuaternion(new THREE.Quaternion())), Math.PI / 6);
  door.set(0); root.updateMatrixWorld(true); vecNear(parts[0].getWorldPosition(new THREE.Vector3()), before[0]);
  const identity = selectionIdentity(parts[2]); assert.equal(identity.ref, 'node:0/2'); assert.deepEqual(identity.assemblies.map(g => g.id), ['klinke', 'tuer']);
  groups.get('tuer').visible = false; assert.equal(visibleAnchor(button.obj), false);
});
test('Tür-Knopf: eigene Bewegungen öffnen mit, Höhenverstellung nicht', () => {
  const { root } = scene(), groups = buildGroups(THREE, root, base().assemblies);
  const custom = attachJoint(groups.get('klinke'), { id: 'eigen', kind: 'custom', type: 'rotate', axis: 'z', from: 0, to: 30, pivot: [0, 0, 0] }, THREE);
  const height = attachJoint(groups.get('tuer'), { id: 'hoehe', kind: 'height', type: 'move', axis: 'y', from: 0, to: 100, pivot: [0, 0, 0] }, THREE);
  assert.equal(custom.door, false); assert.equal(custom.opens, true);
  assert.equal(height.opens, false);
});
test('Gruppierung erhält geerbte Sichtbarkeit; Baugruppennamen stören CAD-Montagepunkte nicht', () => {
  const { root, parts } = scene(), hidden = new THREE.Group(); hidden.visible = false; root.add(hidden); hidden.add(parts[0]);
  const groups = buildGroups(THREE, root, base().assemblies); assert.equal(visibleAnchor(parts[0]), false);
  parts[1].name = 'Tür'; parts[1].userData.sourceNodeName = 'Tür'; assert.equal(groups.get('tuer').name, 'Tür'); assert.equal(assemblyNode(root, 'Tür'), parts[1]);
});
test('Ursprüngliche CAD-Eltern bleiben nach logischer Gruppierung in der Vorschau auswählbar', () => {
  const { root, parts } = scene(), cad = new THREE.Group(); root.add(cad); parts.forEach(p => cad.add(p));
  Object.assign(cad.userData, { sourceNodeRef: 'node:0', sourceNodeKind: 'group', sourceNodeName: 'CAD-Baugruppe' });
  root.userData.nodeCatalog = [{ ref: 'node:0', name: 'CAD-Baugruppe', kind: 'group' }, ...metadata.nodes.map(n => ({ ...n, parentRef: 'node:0', kind: 'part' }))];
  buildGroups(THREE, root, base().assemblies);
  const id = selectionIdentity(parts[2]); assert.ok(id.ancestors.some(n => n.ref === 'node:0' && n.kind === 'group')); assert.deepEqual(id.assemblies.map(g => g.id), ['klinke', 'tuer']);
});
test('Scharnier als Bezug folgt Maßänderungen; Bewegungen und Buttonpositionen bleiben in physischen Millimetern', () => {
  for (const scale of [1, .001]) {
    const root = new THREE.Group(); root.scale.setScalar(scale);
    const hinge = new THREE.Group(); hinge.userData.sourceNodeRef = 'node:0'; hinge.position.set(-.6 / scale, .9 / scale, .25 / scale); root.add(hinge);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(.5 / scale, .8 / scale, .02 / scale), new THREE.MeshBasicMaterial()); panel.userData.sourceNodeRef = 'node:1'; panel.position.set(-.35 / scale, .9 / scale, .25 / scale); root.add(panel);
    const model = { assemblies: [{ id: 'tuer', label: 'Tür', originRef: 'node:0', refs: ['node:1'] }], buttons: [{ id: 'b', label: 'Tür', animation: 'auf', assembly: 'tuer', position: [500, 0, 20] }] };
    const groups = buildGroups(THREE, root, model.assemblies);
    const motion = attachJoint(groups.get('tuer'), { id: 'auf', type: 'rotate', axis: 'y', from: 0, to: 90, pivot: [0, 0, 0] }, THREE, 1 / scale);
    const [button] = buildModelButtons(THREE, root, model, groups, 1 / scale);
    root.updateMatrixWorld(true); vecNear(panel.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(-.35, .9, .25));
    motion.set(1); root.updateMatrixWorld(true); vecNear(panel.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(-.6, .9, 0));
    vecNear(button.obj.localToWorld(button.at.clone()), new THREE.Vector3(-.58, .9, -.25));
    panel.visible = false; assert.deepEqual(buildModelButtons(THREE, root, model, groups, 1 / scale), []);
  }
});
test('Baugruppenprüfung verhindert Kreise, Doppelbelegung, ungültige Richtungen und tote Buttons', () => {
  const model = base(); assert.deepEqual(modelIssues(model, metadata), []);
  for (const mutate of [
    m => m.assemblies[0].parent = 'klinke', m => m.assemblies[1].parent = 'fehlt',
    m => m.assemblies[1].refs = ['node:0/0'], m => m.assemblies[0].refs = ['node:999'],
    m => m.buttons[0].animation = 'fehlt', m => m.buttons[0].assembly = 'fehlt',
    m => m.buttons[0].normal = [0, 0, 0], m => m.buttons[0].position = [NaN, 1, 2],
    m => m.movements[0].ref = 'node:0/0', m => m.assemblies = [null], m => m.buttons = 'code',
    m => m.movements[0].menu = 'false',
  ]) { const bad = structuredClone(model); mutate(bad); assert.ok(modelIssues(bad, metadata).length, JSON.stringify(bad)); }
  const nested = structuredClone(model); nested.assemblies[0].refs = ['node:0']; assert.deepEqual(modelIssues(nested, { ...metadata, nodes: [...metadata.nodes, { ref: 'node:0' }] }), []);
  delete nested.assemblies[1].parent; assert.ok(modelIssues(nested, metadata).length);
});
test('Menü zeigt benannte Baugruppe; ausgeblendete Klinkenbewegung bleibt separat steuerbar', () => {
  const model = base(), entries = model.movements.map(m => ({ id: m.id, ...movementPresentation(model, m, metadata.nodes) }));
  const sections = animationSections(entries); assert.equal(sections.length, 1); assert.equal(sections[0].label, 'Tür'); assert.deepEqual(sections[0].items.map(x => x.id), ['oeffnen']);
  const old = { id: 'alt', label: 'Bestehende Funktion' }; assert.equal(animationSections([old])[0].items[0], old);
  const assembly = new THREE.Group(), item = new THREE.Group(); item.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())); assembly.add(item);
  item.userData.anims = { oeffnen: { assembly: 'tuer', assemblyLabel: 'Tür' } }; item.userData.hotspots = [{ anim: 'oeffnen', obj: item }];
  finishAssembly(THREE, assembly, [['zubehoer', item, 'Zubehör']]); assert.equal(assembly.userData.anims['zubehoer:oeffnen'].assembly, 'zubehoer:tuer'); assert.equal(assembly.userData.hotspots[0].anim, 'zubehoer:oeffnen'); assert.equal(assembly.userData.hotspots[0].obj, item);
});
test('KI ersetzt nur den freigegebenen Abschnitt atomar und erkennt veraltete GLB-Zuordnungen', () => {
  const def = { id: 'testprodukt', name: 'Original', characteristics: [], positions: [{ sap: '123', price: 123.45 }], model: base() }, before = structuredClone(def);
  const patch = exportModelSection(def, 'base', 'animationen'); patch.data.movements[0].to = 110;
  const next = replaceModelSection(def, patch, metadata); assert.equal(next.model.movements[0].to, 110); assert.deepEqual(next.positions, def.positions); assert.deepEqual(next.model.assemblies, def.model.assemblies); assert.deepEqual(def, before);
  for (const change of [p => p.produktId = 'fremd', p => p.modelSource = 'anderes-glb', p => p.data.url = '/boese.glb', p => p.data.buttons[0].animation = 'fehlt', p => p.data.movements = [null], p => p.data = { __proto__: null, constructor: [] }]) { const bad = structuredClone(patch); change(bad); assert.throws(() => replaceModelSection(def, bad, metadata)); assert.deepEqual(def, before); }
  const multi = structuredClone(def); multi.model.components = [{ id: 'teil', model: base() }]; const component = exportModelSection(multi, 'teil', 'animationen'); component.data.movements[0].to = 45;
  assert.equal(replaceModelSection(multi, component, metadata).model.components[0].model.movements[0].to, 45); assert.equal(multi.model.movements[0].to, 90);
});

test('Einzelteil und Baugruppe bewegen sich gleich, auch bei CAD-skaliertem Knoten', () => {
  const make = () => {
    const root = new THREE.Group(), part = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    part.userData.sourceNodeRef = 'node:0'; part.position.set(.2, .3, 0); part.scale.setScalar(.5); root.add(part); root.updateMatrixWorld(true);
    return { root, part };
  };
  const motion = { id: 'schub', kind: 'slide', type: 'translate', axis: 'z', from: 0, to: 400, pivot: [0, 0, 0] };
  const a = make(), b = make();
  const asPart = attachJoint(anchorPart(THREE, a.root, a.part), motion, THREE);
  const asGroup = attachJoint(buildGroups(THREE, b.root, [{ id: 'g', label: 'G', refs: ['node:0'], originRef: 'node:0' }]).get('g'), motion, THREE);
  const at = (x, joint) => { joint.set(1); x.root.updateMatrixWorld(true); return x.part.getWorldPosition(new THREE.Vector3()); };
  const p = at(a, asPart), g = at(b, asGroup);
  assert.ok(p.distanceTo(g) < 1e-9, `gleiche Endlage: ${p.toArray()} / ${g.toArray()}`);
  assert.ok(Math.abs(p.z - .4) < 1e-9, '400 mm physisch, unabhängig von der Knotenskalierung');
});
