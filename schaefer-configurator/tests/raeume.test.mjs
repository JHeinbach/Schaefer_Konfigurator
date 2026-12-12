/* Inhalt: echte Raumdateien und Einrichtung ohne WebGL laden, Positionen, Blickwechsel und Größenwechsel prüfen.
   Nur Bilddekodierung und Zeichenfläche sind Ersatzobjekte. Geometrie, Materialien und Kamera kommen aus der Anwendung. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';

const app = new URL('../app/', import.meta.url);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === 'three') return next(new URL('vendor/three/build/three.module.js', app).href, context);
    if (name.startsWith('three/addons/')) return next(new URL(name.replace('three/addons/', 'vendor/three/examples/jsm/'), app).href, context);
    return next(name, context);
  },
});
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { createSzenen } = await import('../app/konfigurator/szenen.js');
const { pose } = await import('../app/konfigurator/rahmen.js');
const kontext = {
  save() {}, restore() {}, rotate() {}, scale() {}, translate() {}, transform() {}, fillRect() {}, fillText() {},
  arc() {}, beginPath() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, fill() {}, stroke() {}, drawImage() {},
  createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
};
globalThis.document = { createElement: () => ({ getContext: () => kontext }) };
globalThis.Image = class { height = 1; set src(_) { queueMicrotask(() => this.onload()); } };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
globalThis.self = globalThis;
const laden = GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync = async function (url) {
  const b = await readFile(new URL(url.replace('/app/', ''), app));
  return this.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
};
test.after(() => {
  hooks.deregister();
  GLTFLoader.prototype.loadAsync = laden;
  for (const k of ['document', 'Image', 'createImageBitmap', 'self']) delete globalThis[k];
});

const namen = {
  umkleide: ['Garderobe mit Handtuchfach', 'Lichtwand', 'sessel'],
  werkstatt: ['Materiallager', 'Werkzeugtafel', 'Montageplatz'],
  buero: ['Kaffeebar', 'Pflanzbank', 'Frühstückstisch'],
  beton: ['Fensterbank', 'Galerie', 'Konsole'],
};

for (const [name, [links, rechts, vorne]] of Object.entries(namen)) {
  test(name + ': Möblierung, Stellfläche und freie Seitenansicht', async () => {
    let breite = 0.9;
    const container = new THREE.Group(), fabrik = createSzenen({ produktBreite: () => breite });
    const szene = fabrik({ container, maxAnisotropy: () => 1, onChange() {} });
    fabrik.freigeben();
    szene.set(name);
    const r = await fabrik.bereit(name);
    assert.ok(r?.g.visible);
    const teil = k => r.g.getObjectByName(k);
    const grenzen = k => new THREE.Box3().setFromObject(teil(k));
    assert.ok(teil('boden').material.lightMap);
    assert.ok(teil('rueckwand').material.aoMap);
    const kamera = new THREE.PerspectiveCamera(28, 1.27, 0.03, 200);
    let linksAbstand, rechtsAbstand;
    for (breite of [0.9, 0.6, 1.2, 0.9]) {
      const box = new THREE.Box3(new THREE.Vector3(-breite / 2, 0, -0.252), new THREE.Vector3(breite / 2, 1.86, 0.252));
      szene.fit(box);
      const l = box.min.x - grenzen(links).max.x, r = grenzen(rechts).min.x - box.max.x;
      assert.ok(l > 0.12 && r > 0.12);
      linksAbstand ??= l; rechtsAbstand ??= r;
      assert.ok(Math.abs(l - linksAbstand) < 1e-5 && Math.abs(r - rechtsAbstand) < 1e-5);
      const punkte = [];
      for (const x of [box.min.x, box.max.x]) for (const y of [0, box.max.y]) for (const z of [box.min.z, box.max.z]) punkte.push(new THREE.Vector3(x, y, z));
      function blick(x, y, z) {
        const { position, target } = pose(punkte, new THREE.Vector3(x, y, z), { fov: kamera.fov, aspect: kamera.aspect });
        kamera.position.copy(position); kamera.lookAt(target);
        szene.blick(kamera, Infinity);
      }
      blick(0.72, 0.23, 1.4);
      for (const k of [links, rechts, vorne]) assert.ok(teil(k).visible, k + ' fehlt in der Perspektive');
      blick(1, 0.1, 0.34);
      assert.equal(teil(vorne).visible, false, vorne + ' versperrt die Seite');
      blick(0, 0.1, -1);
      assert.equal(teil(name === 'umkleide' ? links : name === 'buero' ? 'Wandregal' : rechts).visible, false);
    }
    szene.set('studio');
    assert.equal(r.g.visible, false);
    assert.equal(container.getObjectByName('Bodenkontakt').visible, false);
    szene.set(name);
    assert.equal(await fabrik.bereit(name), r);
  });
}
