/* =====================================================================
   Einbauten in Fächern – Regression
   Inhalt
     1. Platzierung: Breite/Tiefe füllen, gleichmäßig verteilt, Lochraster, gestapelt, oben
     2. Passt nicht: Grenzen, zu viele Exemplare → Befund statt stillem Weglassen
     3. Laufzeit: Fachböden wachsen mit der Schrankbreite und bleiben im Fach; Anzahl aus Merkmal
     4. Prüfung der Einstellungen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { placeInsert, insertCount, insertIssues, zonesOf } from '../shared/model-inserts.js';
import { placeInserts } from '../public/assets/js/builders/model-inserts.js';
import { stretchNodes } from '../public/assets/js/builders/model-stretch-scene.js';
import { compileStretch } from '../shared/model-stretch.js';
import { definition, build } from './model-fixtures.mjs';
const near = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const zone = { id: 'fach:1.1', name: 'Fach 1', min: [0, 100, 0], max: [900, 1100, 400] };

test('Fachböden füllen Breite und Tiefe und verteilen sich gleichmäßig', () => {
  const { boxes, issues } = placeInsert(zone, { id: 'fb', form: 'fachboden' }, { count: 3 });
  assert.deepEqual(issues, []); assert.equal(boxes.length, 3);
  for (const b of boxes) { near(b.max[0] - b.min[0], 898); near(b.max[2] - b.min[2], 398); near(b.max[1] - b.min[1], 25); }
  near(boxes[1].min[1] + 12.5, 600);
});
test('Lochraster: Positionen und Einrasten ab Fachboden', () => {
  const raster = { pitch: 25, offset: 25 };
  const fixed = placeInsert(zone, { id: 'fb', form: 'fachboden', height: { mode: 'raster', positions: [4, 20] } }, { count: 2, raster });
  assert.deepEqual(fixed.boxes.map(b => b.min[1]), [100 + 25 + 75, 100 + 25 + 475]);
  const snapped = placeInsert(zone, { id: 'fb', form: 'fachboden' }, { count: 3, raster });
  for (const b of snapped.boxes) assert.equal((b.min[1] - 100 - 25) % 25, 0);
});
test('Schubladen von unten gestapelt, Kleiderstange oben, Ausrichtung links/hinten', () => {
  const drawers = placeInsert(zone, { id: 's', form: 'schublade', size: [null, 200, null], height: { gap: 5 } }, { count: 3 });
  assert.deepEqual(drawers.boxes.map(b => b.min[1]), [105, 310, 515]);
  const rod = placeInsert(zone, { id: 'k', form: 'kleiderstange' }, { count: 1 }).boxes[0];
  near(rod.max[1], 1098); near(rod.max[2] - rod.min[2], 25); near((rod.min[2] + rod.max[2]) / 2, 200);
  const box = placeInsert(zone, { id: 'b', model: { url: '/x.glb' }, fit: { x: 'left', z: 'back' }, height: { mode: 'unten' } }, { count: 1, natural: [300, 200, 250] }).boxes[0];
  assert.deepEqual([box.min[0], box.max[0], box.min[2], box.max[2], box.min[1]], [1, 301, 1, 251, 100]);
});
test('Passt nicht: Grenzen und zu viele Exemplare werden gemeldet', () => {
  const tooWide = placeInsert(zone, { id: 's', label: 'Schublade', form: 'schublade', limits: { maxWidth: 800 } }, { count: 2 });
  assert.equal(tooWide.boxes.length, 0); assert.match(tooWide.issues[0].message, /Schublade passt nicht in Fach 1: Fachbreite 900 mm/);
  const many = placeInsert(zone, { id: 's', label: 'Schublade', form: 'schublade', size: [null, 300, null] }, { count: 5 });
  assert.equal(many.boxes.length, 3); assert.match(many.issues[0].message, /nur 3 von 5/);
});
test('Anzahl aus Merkmal, Fächer wählen, Prüfung der Einstellungen', () => {
  assert.equal(insertCount({ count: '{fachboeden}+1' }, v => v.replace('{fachboeden}', '2')), 3);
  assert.equal(insertCount({}), 1);
  const zones = [{ id: 'fach:1.1' }, { id: 'fach:1.2' }, { id: 'fach:2.1' }];
  assert.deepEqual(zonesOf({ zone: 'fach:1' }, zones).map(z => z.id), ['fach:1.1', 'fach:1.2']);
  assert.equal(zonesOf({}, zones).length, 3);
  assert.deepEqual(insertIssues({ inserts: [{ id: 'a', form: 'fachboden', count: '{fachboeden}' }] }, definition), []);
  const bad = insertIssues({ inserts: [{ id: 'a', count: '{gibtsnicht}' }, { id: 'a', form: 'fachboden', height: { mode: 'x' }, when: [{ c: 'nix', in: ['1'] }] }] }, definition).map(i => i.message).join('\n');
  for (const re of [/Grundform wählen/, /Anzahl/, /doppelt/, /Höhenlage/, /unbekanntes Merkmal/]) assert.match(bad, re);
});

test('Laufzeit: Fachböden sitzen im Fach und wachsen mit der Breite', async () => {
  const values = breite => ({ breite, sockel: '100', fachboeden: 2 });
  const base = stretchNodes(THREE, build([], values('b950'), { shelf: false }));
  const { transforms } = compileStretch([{ axis: 'x', merkmal: 'breite', attr: 'mm', base: 950, zone: [-455, 455] }], base);
  const def = { characteristics: definition.characteristics, model: { type: 'glb', inserts: [{ id: 'fb', form: 'fachboden', count: '{fachboeden}', color: '7035' }, { id: 'nie', form: 'schublade', when: [{ c: 'breite', in: ['b800'] }] }] } };
  for (const [id, mm] of [['b950', 950], ['b1200', 1200]]) {
    const root = build(transforms, values(id), { shelf: false });
    await placeInserts(THREE, root, def, values(id), { loadPart: async () => null, color: () => '#cccccc', resolve: v => String(v).replace('{fachboeden}', '2'), condsHold: (c, v) => c.every(x => x.in.includes(v[x.c])) });
    assert.deepEqual(root.userData.insertIssues, []);
    const shelves = root.getObjectByName('Einbauten').children;
    assert.equal(shelves.length, 2);
    for (const s of shelves) {
      const b = new THREE.Box3().setFromObject(s);
      near((b.max.x - b.min.x) * 1000, mm - 40 - 2);       // Innenmaß zwischen den Seitenwänden, 1 mm Luft je Seite
      assert.ok(b.min.y * 1000 > 120 && b.max.y * 1000 < 1205);
    }
    assert.equal(root.userData.zones.length, 1);
  }
});

test('Verteilte Fachböden lassen den Platz gestapelter Schubladen frei und bleiben im Raster', async () => {
  const values = { breite: 'b950', sockel: '100', fachboeden: 6 };
  const root = build([], values, { shelf: false });
  const def = { characteristics: definition.characteristics, model: { type: 'glb', raster: { pitch: 25, offset: 25 }, inserts: [{ id: 'fb', form: 'fachboden', count: '{fachboeden}' }, { id: 's', form: 'schublade', count: 2 }] } };
  await placeInserts(THREE, root, def, values, { loadPart: async () => null, color: () => '#cccccc', resolve: v => String(v).replace('{fachboeden}', '6'), condsHold: () => true });
  assert.deepEqual(root.userData.insertIssues, []);
  const boxes = root.getObjectByName('Einbauten').children.map(o => ({ name: o.name, box: new THREE.Box3().setFromObject(o) }));
  const drawers = boxes.filter(b => b.name === 'Schublade'), shelves = boxes.filter(b => b.name === 'Fachboden');
  assert.equal(drawers.length, 2); assert.equal(shelves.length, 6);
  const drawerTop = Math.max(...drawers.map(d => d.box.max.y));
  for (const s of shelves) {
    assert.ok(s.box.min.y > drawerTop, 'Fachboden über den Schubladen');
    const k = (s.box.min.y * 1000 - 120 - 25) / 25; near(k, Math.round(k), 0.001);   // auf einem Loch ab Fachboden
  }
});
