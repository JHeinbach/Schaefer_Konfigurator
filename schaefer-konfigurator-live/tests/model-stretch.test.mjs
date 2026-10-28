/* =====================================================================
   Grundprodukt: Rollen, Fächer und Dehnzonen – Regression
   Inhalt
     1. Schrank-CAD (Seitenwände, Boden, Deckel, Rückwand, zwei Türen, Scharnierpunkt) erkennen
     2. Breite 950 → 1200 / 800: Wandstärke bleibt, Boden wächst um Δ, Türen je Δ/2, Punkte folgen
     3. Gedrehtes CAD (Z-Hochachse, gedrehte Baugruppe) und Sockel-Zone in der Höhe
     4. Starre Baugruppen als eine Regel, eigene Regeln bleiben, Prüfung der erzeugten Rechnungen
     5. Fächer: Spalten zwischen Wänden, Ebenen an festen Fachböden, wachsen mit
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { transformGlbNodes } from '../public/assets/js/builders/model-transforms.js';
import { orientGlb } from '../public/assets/js/builders/model-orientation.js';
import { stretchNodes, partBoxes } from '../public/assets/js/builders/model-stretch-scene.js';
import { recognizeRoles } from '../shared/model-roles.js';
import { zonesFor } from '../shared/model-zones.js';
import { compileStretch, applyStretch, suggestStretch, stretchIssues, stretchedAt } from '../shared/model-stretch.js';
import { transformIssues } from '../shared/model-expressions.js';
const near = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const definition = { characteristics: [
  { id: 'breite', name: 'Breite', type: 'choice', values: [{ id: 'b800', mm: 800 }, { id: 'b950', mm: 950 }, { id: 'b1200', mm: 1200 }] },
  { id: 'sockel', name: 'Sockelhöhe', type: 'choice', values: [{ id: '60' }, { id: '100' }, { id: '150' }] }
] };

/** Schrank in mm wie aus einem CAD-Export: Knoten tragen ihre Referenz wie nach bindGlbNodeRefs */
function cabinetScene({ zUp = false } = {}) {
  const g = new THREE.Group();
  let n = 0;
  const node = (parent, name, kind) => { const o = kind === 'part' ? new THREE.Group() : new THREE.Group(); o.userData = { sourceNodeRef: `node:${n++}`, sourceNodeName: name, sourceNodeKind: kind }; o.name = name; parent.add(o); return o; };
  const panel = (parent, name, x0, x1, y0, y1, z0, z1) => {
    const o = node(parent, name, 'part');
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)); o.add(m);
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return o;
  };
  const body = node(g, 'Schrank', 'group');
  if (zUp) body.rotation.x = Math.PI / 2; // CAD mit Z nach oben: Inhalt wird mit upAxis 'z' wieder aufgerichtet
  const inner = new THREE.Group(); body.add(inner);
  if (zUp) inner.rotation.x = -Math.PI; // zusätzlich gedrehte Baugruppe im CAD
  const H = 1225, W = 950, D = 400, t = 20, s = 100;
  panel(inner, 'Sockel', 0, W, 0, s, 30, D - 30);
  panel(inner, 'Seitenwand links', 0, t, s, H, 0, D);
  panel(inner, 'Seitenwand rechts', W - t, W, s, H, 0, D);
  panel(inner, 'Boden', t, W - t, s, s + t, 0, D - 25);
  panel(inner, 'Deckel', t, W - t, H - t, H, 0, D);
  panel(inner, 'Rückwand', t, W - t, s + t, H - t, 0, 2);
  panel(inner, 'Fachboden fest', t, W - t, 700, 720, 2, D - 25);
  panel(inner, 'Tür links', t, W / 2 - 1, s + t, H - t, D - 20, D);
  panel(inner, 'Tür rechts', W / 2 + 1, W - t, s + t, H - t, D - 20, D);
  const hinge = node(inner, 'Scharnierpunkt rechts', 'point'); hinge.position.set(W - t, 600, D);
  const screws = node(inner, 'Schrauben rechts', 'group');
  for (let i = 0; i < 4; i++) panel(screws, 'Schraube ' + i, W - 15, W - 5, 200 + i * 200, 210 + i * 200, 100, 110);
  return g;
}
const model = { zUp: false };
function build(transforms, values, { zUp = false } = {}) {
  const g = cabinetScene({ zUp }); g.scale.setScalar(0.001);
  const resolve = v => typeof v === 'string' ? v.replace(/\{breite\.mm\}/g, String(definition.characteristics[0].values.find(x => x.id === values.breite).mm)).replace(/\{sockel\}/g, String(values.sockel)) : v;
  transformGlbNodes(THREE, g, transforms, resolve);
  return orientGlb(THREE, g, { upAxis: zUp ? 'z' : 'y' }).wrap;
}
const byName = (nodes, name) => nodes.find(n => n.name === name);
const width = n => n.max[0] - n.min[0], height = n => n.max[1] - n.min[1];

test('Bauteile werden am Namen und an der Form erkannt', () => {
  const nodes = stretchNodes(THREE, build([], { breite: 'b950', sockel: '100' }));
  const roles = Object.fromEntries(recognizeRoles(partBoxes(nodes)).map(r => [nodes.find(n => n.ref === r.ref).name, r.role]));
  assert.equal(roles['Seitenwand links'], 'seitenwand'); assert.equal(roles['Boden'], 'boden'); assert.equal(roles['Deckel'], 'deckel');
  assert.equal(roles['Rückwand'], 'rueckwand'); assert.equal(roles['Tür links'], 'tuer'); assert.equal(roles['Sockel'], 'sockel'); assert.equal(roles['Fachboden fest'], 'fachboden');
  // Ohne Namen: allein an der Form
  const unnamed = partBoxes(nodes).map(p => ({ ...p, name: '' }));
  const shape = Object.fromEntries(recognizeRoles(unnamed).map(r => [nodes.find(n => n.ref === r.ref).name, r.role]));
  assert.equal(shape['Seitenwand rechts'], 'seitenwand'); assert.equal(shape['Boden'], 'boden'); assert.equal(shape['Deckel'], 'deckel'); assert.equal(shape['Rückwand'], 'rueckwand'); assert.equal(shape['Tür rechts'], 'tuer');
});

for (const zUp of [false, true]) test(`Breite 950 → 1200/800: Wände bleiben, Boden und Türen wachsen, Punkte folgen${zUp ? ' (Z-Hochachse, gedrehte Baugruppe)' : ''}`, () => {
  const base = stretchNodes(THREE, build([], { breite: 'b950', sockel: '100' }, { zUp }));
  const parts = recognizeRoles(partBoxes(base)).map(r => ({ ...r, ...base.find(n => n.ref === r.ref) }));
  const stretch = suggestStretch(parts, { x: { merkmal: 'breite', attr: 'mm', base: 950 } });
  assert.equal(stretch.length, 1); near(stretch[0].zone[1] - stretch[0].zone[0], 910);
  const { transforms, issues } = compileStretch(stretch, base);
  assert.deepEqual(issues, []);
  assert.deepEqual(transformIssues({ transforms }, definition), []);
  // Starre Schraubengruppe = eine Regel, keine Einzelregeln je Schraube
  assert.ok(transforms.some(t => t.ref === byName(base, 'Schrauben rechts').ref));
  assert.ok(!transforms.some(t => t.ref === byName(base, 'Schraube 0').ref));
  for (const [id, mm] of [['b1200', 1200], ['b800', 800]]) {
    const d = mm - 950, after = stretchNodes(THREE, build(transforms, { breite: id, sockel: '100' }, { zUp }));
    const n = name => byName(after, name), b = name => byName(base, name);
    near(width(n('Seitenwand links')), 20); near(width(n('Seitenwand rechts')), 20);
    near(width(n('Boden')), 910 + d); near(width(n('Deckel')), 910 + d); near(width(n('Fachboden fest')), 910 + d);
    // Zweiflügelig: jede Tür wächst um ihren Anteil an der Zone (≈ Δ/2), die Mittelfuge bleibt in der Mitte
    const grow = name => stretchedAt(stretch, 'x', b(name).max[0], [d]) - stretchedAt(stretch, 'x', b(name).min[0], [d]);
    near(width(n('Tür links')), grow('Tür links')); near(width(n('Tür rechts')), grow('Tür rechts')); near(width(n('Tür links')), width(b('Tür links')) + d / 2, 1);
    near(n('Seitenwand rechts').min[0] - n('Seitenwand links').max[0], 910 + d);
    near(n('Scharnierpunkt rechts').origin[0] - n('Seitenwand links').min[0], 930 + d);
    near(n('Schraube 3').min[0] - n('Seitenwand rechts').min[0], 5);
    near(height(n('Seitenwand links')), 1125); near(n('Rückwand').max[2] - n('Rückwand').min[2], 2);
  }
});

test('Sockel-Zone in der Höhe: Korpus rückt nach oben, Sockel wird höher, Stärken bleiben', () => {
  const base = stretchNodes(THREE, build([], { breite: 'b950', sockel: '100' }));
  const stretch = [{ axis: 'y', merkmal: 'sockel', base: 100, zone: [10, 90], label: 'Sockel' }];
  assert.deepEqual(stretchIssues({ stretch }, definition), []);
  const { transforms } = compileStretch(stretch, base);
  const after = stretchNodes(THREE, build(transforms, { breite: 'b950', sockel: '150' }));
  near(height(byName(after, 'Sockel')), 150); near(height(byName(after, 'Boden')), 20); near(height(byName(after, 'Seitenwand links')), 1125);
  near(byName(after, 'Boden').min[1] - byName(after, 'Sockel').min[1], 150);
  near(stretchedAt(stretch, 'y', 700, [50]), 750);
});

test('Eigene Regeln anderer Bauteile bleiben, an gleichen Bauteilen gewinnt die eigene', () => {
  const base = stretchNodes(THREE, build([], { breite: 'b950', sockel: '100' }));
  const door = byName(base, 'Tür rechts').ref;
  const own = { ref: door, rotation: ['0', '5', '0'] }, other = { name: 'Etwas', scale: ['1', '1', '1'] };
  const stretch = [{ axis: 'x', merkmal: 'breite', attr: 'mm', base: 950, zone: [-455, 455] }];
  const first = applyStretch({ transforms: [own, other], stretch }, base);
  assert.ok(first.model.transforms.includes(own) && first.model.transforms.includes(other));
  assert.ok(!first.model.stretchRefs.includes(door)); assert.ok(first.issues.some(i => i.ref === door));
  // Erneut anwenden ersetzt nur die eigenen erzeugten Regeln, ohne Dopplungen
  const second = applyStretch(first.model, base);
  assert.equal(second.model.transforms.length, first.model.transforms.length);
  assert.deepEqual(applyStretch({ ...second.model, stretch: [] }, base).model.transforms, [own, other]);
});

test('Prüfung: fehlendes Merkmal, Werte ohne Zahl, ungültiger Bereich', () => {
  const issues = stretchIssues({ stretch: [{ axis: 'x', merkmal: 'fehlt', base: 1, zone: [0, 1] }, { axis: 'x', merkmal: 'breite', attr: 'cm', base: 950, zone: [5, 5] }] }, definition);
  assert.ok(issues.some(i => /gibt es nicht/.test(i.message))); assert.ok(issues.some(i => /cm/.test(i.message))); assert.ok(issues.some(i => /ungültig/.test(i.message)));
  assert.deepEqual(stretchIssues({}, definition), []);
});

test('Fächer: Spalten zwischen Wänden, Ebenen am festen Fachboden, wachsen mit der Breite', () => {
  const zonesAt = (transforms, breite) => {
    const nodes = stretchNodes(THREE, build(transforms, { breite, sockel: '100' }));
    return zonesFor(recognizeRoles(partBoxes(nodes)).map(r => ({ ...r, ...nodes.find(n => n.ref === r.ref) })));
  };
  const zones = zonesAt([], 'b950');
  assert.deepEqual(zones.map(z => z.name), ['Fach 1 · unten', 'Fach 1 · oben']);
  near(zones[0].max[0] - zones[0].min[0], 910); near(zones[0].max[1] - zones[0].min[1], 700 - 120); near(zones[1].max[1] - zones[1].min[1], 1205 - 720);
  near(zones[0].max[2] - zones[0].min[2], 400 - 2 - 20); // vor der Rückwand bis hinter die Türen
  const base = stretchNodes(THREE, build([], { breite: 'b950', sockel: '100' }));
  const { transforms } = compileStretch([{ axis: 'x', merkmal: 'breite', attr: 'mm', base: 950, zone: [-455, 455] }], base);
  near(zonesAt(transforms, 'b1200')[0].max[0] - zonesAt(transforms, 'b1200')[0].min[0], 1160);
  // Trennwand teilt in zwei Spalten
  const two = zonesFor([
    { ref: 'a', role: 'seitenwand', min: [0, 0, 0], max: [20, 1000, 400] }, { ref: 'b', role: 'seitenwand', min: [980, 0, 0], max: [1000, 1000, 400] },
    { ref: 'c', role: 'trennwand', min: [490, 20, 0], max: [510, 980, 400] }, { ref: 'd', role: 'boden', min: [20, 0, 0], max: [980, 20, 400] }, { ref: 'e', role: 'deckel', min: [20, 980, 0], max: [980, 1000, 400] }
  ]);
  assert.deepEqual(two.map(z => [z.name, z.min[0], z.max[0]]), [['Fach 1', 20, 490], ['Fach 2', 510, 980]]);
});
