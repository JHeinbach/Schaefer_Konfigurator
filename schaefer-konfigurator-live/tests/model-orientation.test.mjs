/* =====================================================================
   Ausrichtung importierter Modelle – Regression
   Inhalt
     1. Hochachsen, zusätzliche Drehungen, Boden und Abmessungen
     2. Bestehende Y-Drehung und Prüfung gespeicherter Einstellungen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { orientGlb } from '../public/assets/js/builders/model-orientation.js';
import { modelIssues } from '../shared/model-contract.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
function fixture(model) {
  const scene = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(.6, .516, 1.853)); mesh.position.set(2, 3, 4); scene.add(mesh);
  const result = orientGlb(THREE, scene, model); result.wrap.updateMatrixWorld(true);
  return { ...result, scene, mesh };
}
test('Alle sechs Hochachsen zeigen nach oben; Quelle bleibt unverändert', () => {
  for (const [upAxis, vector] of Object.entries({ x: [1,0,0], y: [0,1,0], z: [0,0,1], '-x': [-1,0,0], '-y': [0,-1,0], '-z': [0,0,-1] })) {
    const { scene, wrap, mesh } = fixture({ upAxis });
    const up = new THREE.Vector3(...vector).transformDirection(scene.matrixWorld); near(up.x, 0); near(up.y, 1); near(up.z, 0);
    const box = new THREE.Box3().setFromObject(wrap), center = box.getCenter(new THREE.Vector3()); near(box.min.y, 0); near(center.x, 0); near(center.z, 0);
    assert.deepEqual(mesh.position.toArray(), [2,3,4]); assert.deepEqual(scene.rotation.toArray().slice(0,3), [0,0,0]);
  }
});
test('Z-Hochachse richtet das Beispiel auf und vertauscht Höhe und Tiefe', () => {
  const { size } = fixture({ upAxis: 'z' }); near(size.x, .6); near(size.y, 1.853); near(size.z, .516);
});
test('Zusätzliche Drehungen erfolgen nach Hochachse in Welt-X, -Y, -Z', () => {
  const model = { upAxis: 'z', rotateX: 25, rotateY: -40, rotateZ: 70 }, { scene } = fixture(model);
  const v = new THREE.Vector3(.2,.3,.4), expected = v.clone().applyAxisAngle(new THREE.Vector3(1,0,0), -Math.PI/2);
  for (const [axis, degrees] of [[new THREE.Vector3(1,0,0),25], [new THREE.Vector3(0,1,0),-40], [new THREE.Vector3(0,0,1),70]]) expected.applyAxisAngle(axis, degrees*Math.PI/180);
  const actual = v.clone().applyQuaternion(scene.getWorldQuaternion(new THREE.Quaternion())); near(actual.distanceTo(expected), 0);
});
test('Bestehende Modelle behalten Y-Drehung ohne neue Pflichtfelder', () => {
  assert.deepEqual(modelIssues({ type: 'glb', url: '/modell.glb', rotateY: 90 }), []);
  const { size } = fixture({ rotateY: 90 }); near(size.x, 1.853); near(size.y, .516); near(size.z, .6);
  for (const model of [{ upAxis: 'q' }, { rotateX: 'abc' }, { rotateY: Infinity }, { rotateZ: NaN }]) assert.ok(modelIssues({ type: 'glb', url: '/modell.glb', ...model }).length);
});
