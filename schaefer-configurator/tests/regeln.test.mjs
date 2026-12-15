/* Inhalt: Regeln im Paket, Prüfung vor der Freigabe und 3D-Aufbau mit wiederholten Teilen.
   Die Browsermodule laufen mit der mitgelieferten Three.js-Version und dem echten Beispielpaket. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { ordner, ROOT } from './hilfen.mjs';
import { paketPruefen, glbLesen } from '../gemeinsam/paket.js';
import { evaluate } from '../gemeinsam/engine.js';

const pfad = 'modelle/schrank.glb';
const dateien = ordner(ROOT + '/beispiele/materialschrank'), bytes = dateien.get(pfad);
const fach = glbLesen(bytes).baum.find(t => t.name === 'Fachboden');
const regel = { pfad, nr: fach.nr, name: fach.name, when: [{ c: 'breite', in: ['1200'] }], skalierung: [90, 100, 100],
  versatz: [0, 15, 0], drehung: [0, 0, 5], oberflaeche: { merkmal: 'tuerfarbe' } };
function pruefen(aendern = () => {}) {
  const d = JSON.parse(dateien.get('produkt.json'));
  d.teilregeln = [structuredClone(regel)];
  aendern(d.teilregeln[0], d);
  return paketPruefen(new Map(dateien).set('produkt.json', Buffer.from(JSON.stringify(d))));
}

const app = new URL('../app/', import.meta.url);
const hooks = registerHooks({ resolve(s, c, weiter) {
  if (s === 'three') return weiter(new URL('vendor/three/build/three.module.js', app).href, c);
  if (s.startsWith('three/addons/')) return weiter(new URL(s.replace('three/addons/', 'vendor/three/examples/jsm/'), app).href, c);
  if (s.startsWith('/app/') || s.startsWith('/gemeinsam/')) return weiter(new URL('..' + s, app).href, c);
  return weiter(s, c);
} });
test.after(() => hooks.deregister());
const T = await import('three');
const { GLTFLoader, markieren } = await import('../app/konfigurator/modell-lader.js');
const { mitTeileregeln, anwenden } = await import('../app/konfigurator/teilregeln.js');
const { createBaukasten } = await import('../app/konfigurator/baukasten.js');
const { default: aufbau } = await import('../beispiele/materialschrank/aufbau.js');

test('Prüfung erkennt ungültige Bedingungen, fehlende Ziele, Materialien, Bilder und Achsenwerte', () => {
  for (const [aendern, muster] of [
    [r => r.nr = 99, /Teil.*fehlt/],
    [r => r.name = 'Falsches Teil', /Falsches Teil/],
    [r => r.pfad = 'fehlt.glb', /Modell/],
    [r => r.versatz[1] = '15', /Versatz/],
    [r => r.drehung.pop(), /Drehung/],
    [r => r.skalierung[0] = 0, /Skalierung/],
    [r => r.when[0].in = [], /Werte/],
    [r => r.when[0].c = 'falsch', /unbekanntes Merkmal/],
    [r => r.oberflaeche.merkmal = 'breite', /Farbmerkmal/],
    [r => r.oberflaeche.material = 'Lack_Tuer', /Material/],
    [r => r.oberflaeche = { bild: 'bilder/fehlt.webp' }, /Texturbild/],
    [(_, d) => d.rules[0].message = ' ', /Begründung/],
    [(_, d) => d.rules[0].then.not = [], /Werte/],
    [(_, d) => d.characteristics[0].showIf = [{ c: 'weg', in: ['ja'] }], /Sichtbarkeit/],
  ]) assert.match(pruefen(aendern).befunde.filter(b => b.art === 'fehler').map(b => b.text).join(' '), muster);
});

test('Widersprüchliche Regeln ohne erlaubten Wert werden abgelehnt', () => {
  const { befunde } = pruefen((_, d) => {
    for (const set of ['7016', '5010']) d.rules.push({ when: [], then: { c: 'tuerfarbe', set }, message: 'Vorgabe' });
  });
  assert.ok(befunde.some(x => x.art === 'fehler' && /kein zulässiger Wert/.test(x.text)));
});

test('Mehrere Wirkungen, Wenn-nicht, Sichtbarkeit und inaktive Regeln bleiben auswertbar', () => {
  const { produkt, befunde } = pruefen((r, d) => {
    d.start = {}; d.startseite = [];
    d.rules.push({ when: [{ c: 'breite', notIn: ['1200'] }], then: [{ c: 'boeden', only: ['3'] }, { c: 'tuerfarbe', set: '7016' }], message: 'Test' });
    d.rules.push({ when: [], then: { c: 'boeden', hide: true }, message: 'Aus', enabled: false });
    d.characteristics.find(c => c.id === 'korpusfarbe').showIf = [{ c: 'breite', in: ['1200'] }];
  });
  assert.deepEqual(befunde.filter(b => b.art === 'fehler'), []);
  const e = evaluate(produkt, { breite: '1000', tuerfarbe: '5010', boeden: '2' });
  assert.equal(e.values.boeden, '3');
  assert.equal(e.state.boeden.hidden, false);
  assert.equal(e.values.tuerfarbe, '7016');
  assert.equal(e.state.korpusfarbe.hidden, true);
});

test('Gleiche Namen, geteilte Geometrie und Baugruppen – nur die gewählte Instanz erhält die Textur', () => {
  const root = new T.Group(), g = new T.Group(), a = new T.Mesh(new T.BoxGeometry()), b = a.clone();
  a.name = b.name = 'Platte';
  a.geometry.deleteAttribute('uv');
  g.add(a); root.add(g, b);
  markieren({ scene: root, parser: { associations: new Map([[g, { nodes: 0 }], [a, { nodes: 1 }], [b, { nodes: 2 }]]),
    json: { nodes: [{}, { name: a.name }, { name: b.name }] } } }, pfad, new Map());
  const holz = new T.MeshStandardMaterial({ map: new T.Texture() });
  anwenden(root, [{ pfad, nr: 0, oberflaeche: { bild: 'holz.png' } }, { pfad, nr: 2, versatz: [10, 0, 0], enabled: false },
    { pfad: 'andere.glb', nr: 2, versatz: [20, 0, 0] }], {}, new Map(), new Map([['holz.png', holz]]));
  assert.equal(a.material, holz);
  assert.ok(a.geometry.attributes.uv);
  assert.notEqual(b.material, holz);
  assert.equal(b.geometry.attributes.uv, undefined);
  assert.equal(b.position.x, 0);
});

test('3D-Regeln greifen an allen Fachböden nur bei passender Breite und lassen Folgebauten unverändert', async t => {
  const { produkt, befunde } = pruefen();
  assert.deepEqual(befunde.filter(x => x.art === 'fehler'), []);
  const def = { ...produkt, basis: '/pakete/test/abc/' };
  const loader = (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader;
  const orig = loader.prototype.load;
  globalThis.location = new URL('http://localhost/');
  t.after(() => { delete globalThis.location; loader.prototype.load = orig; });
  loader.prototype.load = function (url, fertig, _, fehler) {
    assert.ok(this instanceof GLTFLoader);
    this.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', fertig, fehler);
  };
  const p = mitTeileregeln(def, aufbau(createBaukasten(def))), kit = await p.laden();
  for (const breite of ['1000', '1200', '1000']) {
    const w = evaluate(def, { breite, boeden: '3', tuerfarbe: '5010' }).values;
    const root = p.aufbauen(kit, w, {}), boeden = root.children.filter(x => x.name === 'Fachboden');
    assert.equal(boeden.length, 3);
    for (const g of boeden) {
      const o = g.children[0], passt = breite === '1200';
      assert.ok(Math.abs(o.scale.x - (passt ? .9 : 1)) < .00001);
      assert.ok(Math.abs(o.rotation.z - (passt ? 5 * Math.PI / 180 : 0)) < .00001);
      assert.equal(o.material.name.includes('5010'), passt);
      const mitte = o.geometry.boundingBox.getCenter(new T.Vector3());
      o.updateMatrix();
      assert.ok(Math.abs(mitte.clone().applyMatrix4(o.matrix).y - mitte.y - (passt ? .015 : 0)) < .00001);
    }
    assert.equal(root.getObjectByName('Korpus').children[0].scale.x, 1);
    root.userData.anims.links.set(1);
    assert.notEqual(root.getObjectByName('Tür links').rotation.y, 0);
  }
});
