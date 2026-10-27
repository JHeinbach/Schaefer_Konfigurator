/* =====================================================================
   PRODUKTSTEUERUNG – Regression echter Eingabeverläufe
   Inhalt
     1. Cursorpunkt bleibt bei Zoom und anschließendem Orbit am gleichen Bildpunkt
     2. Eingaberate, Richtungswechsel, Zeigerverlust und kurzer Nachlauf
     3. Getrennter Blickpunkt, Pan und Vorschau-Wiederherstellung
     4. Weiches Ende beim Herauszoomen: stetig, monoton, nie über die Höchstweite, nie Sprung nach innen
     5. Touch-Weiche: Übernahme durch das Fenster ohne Drehung; sonst dreht der ganze Weg ab dem Startpunkt
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { createProductControls } from '../public/assets/js/product-controls.js';
class Surface extends EventTarget {
  style = {}; clientHeight = 600; clientWidth = 900;
  setPointerCapture() {} releasePointerCapture() {}
}
function fixture() {
  const camera = new THREE.PerspectiveCamera(28, 1.5, .01, 100); camera.position.set(0, 1, 5);
  const surface = new Surface(), controls = createProductControls(THREE, camera, surface);
  controls.target.set(0, 1, 0); controls.sync();
  return { camera, surface, controls };
}
function pointer(surface, type, x, y, extra = {}) {
  const e = new Event(type, { cancelable: true }); Object.assign(e, { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0, ...extra }); surface.dispatchEvent(e);
}
const near = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const settle = controls => { for (let i = 0; i < 100; i++) controls.update(1 / 120); };
test('Cursorzoom ändert die Bildposition des angepeilten Punkts nicht; Orbit behält diesen Drehpunkt', () => {
  const { camera, controls } = fixture(), focus = new THREE.Vector3(.6, 1.5, .25);
  const before = focus.clone().project(camera); controls.dolly(.45, focus);
  const after = focus.clone().project(camera); near(after.x, before.x); near(after.y, before.y);
  controls.rotateBy(.7, -.25); settle(controls);
  const rotated = focus.clone().project(camera); near(rotated.x, before.x); near(rotated.y, before.y);
  near(controls.pivot.distanceTo(focus), 0);
});
test('Ein minimales Zoomen löst keine unabhängige Seitwärtsfahrt aus', () => {
  const { camera, controls } = fixture(), before = camera.position.clone(), focus = new THREE.Vector3(.8, 1.6, 0);
  controls.dolly(.999, focus); const shifted = camera.position.clone();
  assert.ok(camera.position.distanceTo(before) < .006);
  settle(controls); near(camera.position.distanceTo(shifted), 0);
});
test('Gleiche Ziehbewegung bei 60 und 240 Zeigerereignissen erreicht dieselbe Ansicht', () => {
  const end = rate => {
    const { camera, controls, surface } = fixture(); pointer(surface, 'pointerdown', 0, 0);
    for (let i = 1; i <= rate; i++) { pointer(surface, 'pointermove', 300 * i / rate, 0); if (i % (rate / 60) === 0) controls.update(1 / 60); }
    pointer(surface, 'pointerup', 300, 0); settle(controls); return camera.position;
  };
  near(end(60).distanceTo(end(240)), 0, 1e-7);
});
test('Nach dem Loslassen klingt eine fortlaufende Geste schnell aus, ohne weiterzutreiben', () => {
  const { camera, controls, surface } = fixture(); pointer(surface, 'pointerdown', 0, 0);
  for (let i = 1; i <= 60; i++) { pointer(surface, 'pointermove', i * 3, 0); controls.update(1 / 120); }
  pointer(surface, 'pointerup', 180, 0); for (let i = 0; i < 24; i++) controls.update(1 / 120);
  const rested = camera.position.clone(); settle(controls);
  assert.ok(camera.position.distanceTo(rested) < .001); assert.equal(controls.interacting, false);
});
test('Zeigerverlust und Abbruch lassen keine alte Bewegung in die nächste Geste laufen', () => {
  const { camera, controls, surface } = fixture(); pointer(surface, 'pointerdown', 0, 0); pointer(surface, 'pointermove', 180, 0); controls.update(.016);
  controls.cancelInteraction(); const pos = camera.position.clone(); settle(controls);
  near(pos.distanceTo(camera.position), 0); assert.deepEqual(controls._pointers, []);
  pointer(surface, 'pointerdown', 0, 0); pointer(surface, 'pointermove', -20, 0); pointer(surface, 'pointerup', -20, 0); settle(controls);
  assert.ok(camera.position.distanceTo(pos) > .01);
});
test('Vorschau-Orientierung verändert weder den Drehpunkt noch wartende Eingaben', () => {
  const { camera, controls } = fixture(), focus = new THREE.Vector3(.5, 1.4, .2);
  controls.dolly(.7, focus); controls.rotateBy(.2, 0);
  const pos = camera.position.clone(), target = controls.target.clone();
  camera.position.set(2, 4, -2); controls.target.set(0, 2, 0); controls.orient();
  camera.position.copy(pos); controls.target.copy(target); controls.orient();
  near(controls.pivot.distanceTo(focus), 0); assert.equal(controls.interacting, true);
  settle(controls); assert.ok(camera.position.distanceTo(pos) > .01);
});
test('Schieben erhält die Ausrichtung und verschiebt Kamera, Blickpunkt und Drehpunkt gemeinsam', () => {
  const { camera, controls } = fixture(), direction = camera.getWorldDirection(new THREE.Vector3()), offset = camera.position.clone().sub(controls.target);
  controls.panBy(80, 40); settle(controls);
  near(direction.distanceTo(camera.getWorldDirection(new THREE.Vector3())), 0);
  near(offset.distanceTo(camera.position.clone().sub(controls.target)), 0);
  near(controls.target.distanceTo(controls.pivot), 0);
});
test('Senkrechtes Touch-Wischen dreht nicht das Produkt, horizontales Wischen schon', () => {
  const { camera, controls, surface } = fixture(), initial = camera.position.clone();
  pointer(surface, 'pointerdown', 0, 0, { pointerType: 'touch' }); pointer(surface, 'pointermove', 2, 70, { pointerType: 'touch' }); controls.update(.05); pointer(surface, 'pointerup', 2, 70, { pointerType: 'touch' });
  near(initial.distanceTo(camera.position), 0);
  pointer(surface, 'pointerdown', 0, 0, { pointerType: 'touch' }); pointer(surface, 'pointermove', 70, 2, { pointerType: 'touch' }); pointer(surface, 'pointerup', 70, 2, { pointerType: 'touch' }); settle(controls);
  assert.ok(camera.position.distanceTo(initial) > .1);
});
test('Dieselbe zeitliche Dämpfung erreicht bei 30, 60 und 144 Bildern dieselbe Pose', () => {
  const positions = [30, 60, 144].map(hz => { const { camera, controls } = fixture(); controls.rotateBy(.7, -.3); for (let i = 0; i < hz; i++) controls.update(1 / hz); return camera.position.clone(); });
  near(positions[0].distanceTo(positions[1]), 0); near(positions[1].distanceTo(positions[2]), 0);
});
test('Ein vorübergehend spätes Bild holt Eingaben zeitlich nach statt lange hinterherzulaufen', () => {
  const { camera, controls } = fixture(); controls.rotateBy(.5, 0); controls.update(.25); const pos = camera.position.clone(); settle(controls); assert.ok(camera.position.distanceTo(pos) < .00001);
});
test('Herauszoomen läuft vor der Höchstweite weich aus, ohne Anschlag und ohne Sprung nach innen', () => {
  const { camera, controls } = fixture(); controls.maxDistance = 12;
  const steps = [];
  for (let i = 0; i < 200; i++) { controls.dolly(1.08); steps.push(camera.position.distanceTo(controls.target)); }
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] >= steps[i - 1] - 1e-9, 'Abstand wächst monoton');
  assert.ok(steps.at(-1) <= 12 + 1e-9, 'nie über die Höchstweite');
  const late = steps.slice(-20).map((d, i, a) => (i ? d - a[i - 1] : 0)).slice(1);
  assert.ok(Math.max(...late) < .01, 'kurz vor dem Ende nur noch kleinste Schritte');
  camera.position.set(0, 1, 30); controls.sync();
  controls.dolly(.95); near(camera.position.distanceTo(controls.target), 30 * .95, 1e-6);
});
test('Touch: senkrechtes Wischen scrollt angedockt die Seite, im schwebenden Fenster dreht es das Modell', () => {
  const touch = { pointerType: 'touch' };
  const docked = fixture(), y0 = docked.camera.position.y;
  pointer(docked.surface, 'pointerdown', 300, 300, touch);
  for (let i = 1; i <= 6; i++) pointer(docked.surface, 'pointermove', 300, 300 + i * 12, touch);
  pointer(docked.surface, 'pointerup', 300, 372, touch); settle(docked.controls);
  near(docked.camera.position.y, y0);
  const floating = fixture(); floating.controls.touchScroll = false;
  pointer(floating.surface, 'pointerdown', 300, 300, touch);
  for (let i = 1; i <= 6; i++) pointer(floating.surface, 'pointermove', 300, 300 + i * 12, touch);
  pointer(floating.surface, 'pointerup', 300, 372, touch); settle(floating.controls);
  assert.ok(Math.abs(floating.camera.position.y - y0) > .05, 'Kamera hat sich nicht geneigt');
});

test('Touch-Weiche: übernommener Zug dreht nicht, abgelehnter dreht ab dem Startpunkt ohne Verlust', () => {
  const touch = { pointerType: 'touch' };
  const run = (gate, path) => {
    const { camera, surface, controls } = fixture(); controls.touchScroll = false; controls.touchSlop = 9; controls.touchGate = gate;
    const before = camera.position.clone(); let t = 0;
    // timeStamp ist bei echten Ereignissen nur lesbar: hier gezielt vorgeben (8 ms je Bewegung)
    const at = (type, x, y, ms) => { const e = new Event(type, { cancelable: true }); Object.assign(e, { clientX: x, clientY: y, pointerId: 1, button: 0, ...touch }); Object.defineProperty(e, 'timeStamp', { value: ms }); surface.dispatchEvent(e); };
    at('pointerdown', 100, 100, t);
    for (const [x, y] of path) at('pointermove', x, y, t += 8);
    pointer(surface, 'pointerup', path.at(-1)[0], path.at(-1)[1], touch);
    settle(controls); return { moved: camera.position.distanceTo(before), controls };
  };
  const seen = [];
  const claimed = run(info => { seen.push(info); return 'claim'; }, [[104, 100], [110, 100], [140, 100]]);
  near(claimed.moved, 0);
  assert.equal(seen.length, 1);
  assert.deepEqual([seen[0].startX, seen[0].startY, seen[0].x, seen[0].y, seen[0].dt], [100, 100, 110, 100, 16]);
  assert.equal(claimed.controls.interacting, false);
  // Abgelehnt: gleiche Drehung wie ganz ohne Weiche (der Weg bis zur Entscheidung zählt mit)
  const rejected = run(() => null, [[104, 100], [110, 100], [140, 100]]);
  const plain = run(null, [[104, 100], [110, 100], [140, 100]]);
  assert.ok(rejected.moved > 0.01);
  near(rejected.moved, plain.moved, 1e-9);
});
