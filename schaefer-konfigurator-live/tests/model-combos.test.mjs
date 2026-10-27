/* =====================================================================
   Gesamtanimationen – Regression
   Inhalt
     1. Tür schwenkt mit Schloss, Schloss dreht sich gleichzeitig selbst; Rückweg exakt in Ruhelage
     2. Nacheinander-Ablauf und Rückwärtslauf beim Schließen
     3. Prüfung: fehlende/doppelte Bewegungen, Kennungen, Zeiträume; Buttons auf Gesamtanimationen
     4. Menü, KI-Abschnitt, KI-Prompt und Testen in der Kundenansicht
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { buildGroups, buildModelButtons, movementPresentation } from '../public/assets/js/builders/model-groups.js';
import { attachJoint } from '../public/assets/js/builders/model-bindings.js';
import { finishAssembly } from '../public/assets/js/builders/model-assembly.js';
import { combineAnimations, comboIssues, stepProgress, arrangeSteps, comboMode, timingLabel } from '../shared/model-combos.js';
import { modelIssues } from '../shared/model-contract.js';
import { animationSections } from '../shared/animation-menu.js';
import { exportModelSection, replaceModelSection } from '../shared/model-rule-sections.js';
import { connectEditorPreview, serveEditorPreview } from '../public/assets/js/editor-preview.js';
import { buildPrompt } from '../shared/ai-import.js';

const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const vecNear = (a, b) => near(a.distanceTo(b), 0);
const model = () => ({ type: 'glb', url: '/tuer.glb', assetId: 'tuerasset01', scale: 1,
  assemblies: [{ id: 'tuer', label: 'Tür', refs: ['node:0/0'] }, { id: 'schloss', label: 'Schloss', parent: 'tuer', refs: ['node:0/1'] }],
  movements: [
    { id: 'tuer-schwenken', label: 'Tür schwenken', assembly: 'tuer', kind: 'door', type: 'rotate', axis: 'y', from: 0, to: 90, pivot: [0, 0, 0] },
    { id: 'schloss-drehen', label: 'Schloss drehen', assembly: 'schloss', kind: 'custom', type: 'rotate', axis: 'z', from: 0, to: 90, pivot: [700, 900, 0] },
  ],
  combos: [{ id: 'tuer-komplett', label: 'Tür', kind: 'door', steps: [{ animation: 'tuer-schwenken' }, { animation: 'schloss-drehen' }] }],
  buttons: [{ id: 'tuerbutton', label: 'Tür', assembly: 'tuer', animation: 'tuer-komplett' }],
});
const metadata = { nodes: [0, 1].map(i => ({ ref: `node:0/${i}`, name: 'Volumenkörper' })), materials: [], animations: [] };
function scene(m = model()) {
  const root = new THREE.Group();
  const parts = [[.35, .9, 0, [.7, .8, .02]], [.7, .9, .02, [.04, .04, .03]]].map(([x, y, z, size], i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); mesh.position.set(x, y, z);
    Object.assign(mesh.userData, { sourceNodeRef: `node:0/${i}`, sourceNodeName: 'Volumenkörper' }); root.add(mesh); return mesh;
  });
  const groups = buildGroups(THREE, root, m.assemblies), anims = {};
  for (const motion of m.movements) anims[motion.id] = { ...attachJoint(groups.get(motion.assembly), motion, THREE), ...movementPresentation(m, motion, metadata.nodes) };
  combineAnimations(anims, m);
  return { root, parts, groups, anims, buttons: buildModelButtons(THREE, root, m, groups) };
}

test('Ein Button: Tür schwenkt mit Schloss, Schloss dreht sich gleichzeitig; Schließen kehrt exakt zurück', () => {
  const { root, parts, anims, buttons } = scene();
  root.updateMatrixWorld(true);
  const rest = parts.map(p => p.matrixWorld.clone()), anchor = buttons[0].obj.localToWorld(buttons[0].at.clone());
  assert.equal(buttons[0].anim, 'tuer-komplett');
  anims['tuer-komplett'].set(.5); root.updateMatrixWorld(true);
  // Halbe Dauer: beide Teilbewegungen stehen gleichzeitig auf halbem Weg.
  near(anims['tuer-schwenken'].value, .5); near(anims['schloss-drehen'].value, .5);
  anims['tuer-komplett'].set(1); root.updateMatrixWorld(true);
  const door = parts[0].getWorldQuaternion(new THREE.Quaternion()), lock = parts[1].getWorldQuaternion(new THREE.Quaternion());
  near(door.angleTo(new THREE.Quaternion()), Math.PI / 2);
  near(lock.angleTo(door), Math.PI / 2);
  // Das Schloss sitzt weiterhin an derselben Stelle der Tür (dreht um seine Mitte, wandert mit der Tür).
  vecNear(parts[1].getWorldPosition(new THREE.Vector3()), new THREE.Vector3(.7, .9, .02).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
  vecNear(buttons[0].obj.localToWorld(buttons[0].at.clone()), anchor.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
  anims['tuer-komplett'].set(0); root.updateMatrixWorld(true);
  parts.forEach((p, i) => p.matrixWorld.elements.forEach((v, j) => near(v, rest[i].elements[j])));
  vecNear(buttons[0].obj.localToWorld(buttons[0].at.clone()), anchor);
});

test('Teilbewegungen erscheinen nicht einzeln; Gesamtanimation steht unter ihrer Baugruppe und öffnet als Tür', () => {
  const { anims } = scene();
  assert.deepEqual(Object.keys(anims), ['tuer-schwenken', 'schloss-drehen', 'tuer-komplett']);
  for (const id of ['tuer-schwenken', 'schloss-drehen']) { assert.equal(anims[id].menu, false); assert.equal(anims[id].door, false); assert.equal(anims[id].openWithView, false); assert.equal(anims[id].partOf, 'tuer-komplett'); }
  assert.equal(anims['tuer-komplett'].door, true); assert.equal(anims['tuer-komplett'].assembly, 'tuer');
  const sections = animationSections(Object.entries(anims).map(([id, a]) => ({ ...a, id })));
  assert.deepEqual(sections.map(s => [s.label, s.items.map(x => x.id)]), [['Tür', ['tuer-komplett']]]);
  // Montage mehrerer Dateien: Präfix bleibt, die Gesamtanimation steuert weiter ihre Teile.
  const assembly = new THREE.Group(), item = new THREE.Group(); item.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())); assembly.add(item);
  item.userData.anims = anims; finishAssembly(THREE, assembly, [['zubehoer', item, 'Zubehör']]);
  assembly.userData.anims['zubehoer:tuer-komplett'].set(1); near(anims['schloss-drehen'].value, 1);
});

test('Nacheinander: zuerst Schloss, dann Tür; beim Schließen umgekehrt', () => {
  const m = model(); m.combos[0].steps = arrangeSteps([{ animation: 'schloss-drehen' }, { animation: 'tuer-schwenken' }], 'sequence');
  assert.deepEqual(m.combos[0].steps, [{ animation: 'schloss-drehen', start: 0, end: 50 }, { animation: 'tuer-schwenken', start: 50, end: 100 }]);
  assert.equal(comboMode(m.combos[0]), 'custom'); assert.equal(timingLabel(m.combos[0].steps[0]), 'zu Beginn (bis 50 %)');
  assert.deepEqual(modelIssues(m, metadata), []);
  const { anims } = scene(m);
  anims['tuer-komplett'].set(.25); near(anims['schloss-drehen'].value, .5); near(anims['tuer-schwenken'].value, 0);
  anims['tuer-komplett'].set(.75); near(anims['schloss-drehen'].value, 1); near(anims['tuer-schwenken'].value, .5);
  anims['tuer-komplett'].set(.4); near(anims['tuer-schwenken'].value, 0); near(anims['schloss-drehen'].value, .8);
  assert.deepEqual(arrangeSteps(m.combos[0].steps, 'together'), [{ animation: 'schloss-drehen' }, { animation: 'tuer-schwenken' }]);
  for (const [v, p] of [[-1, 0], [NaN, 0], [2, 1]]) assert.equal(stepProgress({ start: 0, end: 100 }, v), p);
});

test('Prüfung: gültige Gesamtanimation ohne Befund, Fehler bei kaputten Verweisen und Zeiträumen', () => {
  assert.deepEqual(modelIssues(model(), metadata), []);
  assert.deepEqual(comboIssues({ movements: [] }), []);
  for (const mutate of [
    m => m.combos[0].steps[1].animation = 'fehlt', m => m.combos[0].id = 'tuer-schwenken', m => m.combos[0].steps = [],
    m => m.combos[0].steps.push({ animation: 'tuer-schwenken' }), m => m.combos[0].steps[0].start = 100, m => m.combos[0].steps[0].end = 120,
    m => m.combos.push({ id: 'zweite', label: 'Zweite', steps: [{ animation: 'schloss-drehen' }] }), m => m.combos[0].label = '',
    m => m.combos[0].kind = 'rakete', m => m.combos[0].menu = 'nein', m => m.combos = 'code', m => m.combos = [null],
    m => m.combos.push({ id: 'tuer-komplett', label: 'Doppelt', steps: [{ animation: 'tuer-schwenken' }] }),
    m => m.buttons[0].animation = 'fehlt',
  ]) { const bad = model(); mutate(bad); assert.ok(modelIssues(bad, metadata).some(i => i.level === 'fehler'), JSON.stringify(bad.combos)); }
  // Bestehende Produkte ohne Gesamtanimation bleiben unverändert gültig.
  const old = model(); delete old.combos; old.buttons[0].animation = 'tuer-schwenken'; assert.deepEqual(modelIssues(old, metadata), []);
  const anims = { a: { set() {} } }; combineAnimations(anims, old); assert.deepEqual(Object.keys(anims), ['a']);
});

test('KI-Abschnitt „Animationen & Buttons“ tauscht Gesamtanimationen mit aus; Prompt erklärt das Format', () => {
  const def = { id: 'spind', name: 'Spind', characteristics: [], model: model() };
  const patch = exportModelSection(def, 'base', 'animationen'); assert.ok(patch.data.combos);
  patch.data.combos[0].steps[1] = { animation: 'schloss-drehen', start: 0, end: 40 };
  assert.deepEqual(replaceModelSection(def, patch, metadata).model.combos[0].steps[1], { animation: 'schloss-drehen', start: 0, end: 40 });
  const bad = structuredClone(patch); bad.data.combos[0].steps[0].animation = 'fehlt'; assert.throws(() => replaceModelSection(def, bad, metadata));
  assert.match(buildPrompt({}), /model\.combos/);
});

test('„Testen“ im Assistenten schaltet die Bewegung in der echten Kundenansicht um', () => {
  const endpoint = () => { const listeners = new Set(), sent = []; return { location: { origin: 'https://konfig.example' }, sent, addEventListener: (n, fn) => n === 'message' && listeners.add(fn), removeEventListener: (n, fn) => listeners.delete(fn), dispatch: (n, e) => n === 'message' && listeners.forEach(fn => fn(e)), postMessage: data => sent.push(data) }; };
  const win = endpoint(), frame = endpoint(); frame.contentWindow = endpoint();
  const bridge = connectEditorPreview({ win, frame, read: () => ({}) });
  assert.equal(bridge.play('tuer-komplett'), false);
  win.dispatch('message', { source: frame.contentWindow, origin: win.location.origin, data: { type: 'schaefer:editor-preview:ready' } });
  assert.equal(bridge.play('tuer-komplett'), true); assert.deepEqual(frame.contentWindow.sent.at(-1), { type: 'schaefer:editor-preview:animate', id: 'tuer-komplett' });
  const child = endpoint(); child.parent = endpoint(); const played = [];
  serveEditorPreview({ win: child, productId: 'spind', apply() {}, animate: id => played.push(id) });
  for (const [source, origin, id] of [[{}, child.location.origin, 'fremd'], [child.parent, 'https://fremd.example', 'fremd'], [child.parent, child.location.origin, 42], [child.parent, child.location.origin, 'tuer-komplett']]) child.dispatch('message', { source, origin, data: { type: 'schaefer:editor-preview:animate', id } });
  assert.deepEqual(played, ['tuer-komplett']);
});
