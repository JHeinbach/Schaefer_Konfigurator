/* =====================================================================
   Bodenlinie – Regression
   Inhalt
     1. Schwebendes und versunkenes Modell landen genau auf y = 0
     2. Ausgeblendete Teile zählen nicht (z. B. abgewählter Sockel)
     3. Maße aus sichtbaren Teilen, leere Modelle bleiben unverändert
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { groundModel, visibleBounds } from '../public/assets/js/builders/model-ground.js';
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
function box(w, h, d, y) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.y = y + h / 2; return m; }

test('Schwebendes Modell wird abgesenkt, versunkenes angehoben', () => {
  for (const start of [0.25, -0.4]) {
    const root = new THREE.Group(); root.add(box(0.8, 1.8, 0.5, start));
    groundModel(THREE, root);
    near(visibleBounds(THREE, root).min.y, 0);
  }
});
test('Ausgeblendeter Sockel zählt nicht: Korpus steht danach auf dem Boden', () => {
  const root = new THREE.Group(), sockel = box(0.8, 0.1, 0.5, 0), korpus = box(0.8, 1.7, 0.5, 0.1);
  root.add(sockel, korpus); sockel.visible = false;
  const shift = groundModel(THREE, root, { dims: true });
  near(shift, -0.1); near(visibleBounds(THREE, root).min.y, 0);
  assert.deepEqual(root.userData.dims, { w: 800, h: 1700, d: 500 });
});
test('Ausgeblendete Elterngruppe blendet auch Kinder aus; leeres Modell bleibt, wie es ist', () => {
  const root = new THREE.Group(), hidden = new THREE.Group(); hidden.visible = false; hidden.add(box(1, 1, 1, -2)); root.add(hidden, box(1, 1, 1, 0.5));
  groundModel(THREE, root); near(visibleBounds(THREE, root).min.y, 0);
  const empty = new THREE.Group(); assert.equal(groundModel(THREE, empty), 0); assert.equal(empty.position.y, 0);
});
test('Korrekt stehendes Modell und Baukasten-Maße bleiben unverändert', () => {
  const root = new THREE.Group(); root.add(box(1, 2, 1, 0)); root.userData.dims = { w: 1000, h: 2000, d: 1000, extra: [] };
  groundModel(THREE, root); assert.equal(root.position.y, 0); assert.deepEqual(root.userData.dims, { w: 1000, h: 2000, d: 1000, extra: [] });
});
