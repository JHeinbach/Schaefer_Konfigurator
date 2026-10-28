/* =====================================================================
   Lochraster-Erkennung – Regression
   Inhalt
     1. Blech mit Stärke und quadratischen Löchern 9 × 9, Raster 25 mm (Durchgangslöcher)
     2. Lochwand ohne Stärke, Raster 38 mm (Randkanten-Schleifen)
     3. 19"-Schiene: Teilung 15,875 / 15,875 / 12,7 → 44,45 mm je HE
     4. Ungelochte Platte liefert nichts; Erkennung nach Optimierung (Meshopt) mit Knoten-Referenzen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, NodeIO } from '@gltf-transform/core';
import { detectRaster, pitchOf } from '../server/lib/glb-raster.js';
import { optimizeGlb, glbTools } from '../server/lib/glb-optimize.js';

/** Netz aus Vierecken (je 4 Punkte) als Primitive, Maße in mm */
function quadsNode(doc, buffer, name, quads, translation = [0, 0, 0]) {
  const P = [], I = [];
  for (const q of quads) { const b = P.length / 3; for (const p of q) P.push(...p); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const prim = doc.createPrimitive().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buffer)).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buffer));
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setTranslation(translation);
}
/** Senkrechte Platte in der y-z-Ebene (dünn in x) mit Durchgangslöchern an (y, z) */
function solidPanel(doc, buffer, name, { h, d, t, holes, hole }) {
  const quads = [
    [[0, 0, 0], [0, h, 0], [0, h, d], [0, 0, d]], [[t, 0, 0], [t, 0, d], [t, h, d], [t, h, 0]],
    [[0, 0, 0], [0, 0, d], [t, 0, d], [t, 0, 0]], [[0, h, 0], [t, h, 0], [t, h, d], [0, h, d]],
    [[0, 0, 0], [t, 0, 0], [t, h, 0], [0, h, 0]], [[0, 0, d], [0, h, d], [t, h, d], [t, 0, d]]
  ];
  for (const [y, z] of holes) {
    const [a, b] = [y - hole / 2, y + hole / 2], [c, e] = [z - hole / 2, z + hole / 2];
    quads.push([[0, a, c], [t, a, c], [t, a, e], [0, a, e]], [[0, b, c], [0, b, e], [t, b, e], [t, b, c]], [[0, a, c], [0, b, c], [t, b, c], [t, a, c]], [[0, a, e], [t, a, e], [t, b, e], [0, b, e]]);
  }
  return quadsNode(doc, buffer, name, quads);
}
/** Lochwand ohne Stärke in der x-y-Ebene: je Zelle ein Ring um ein Loch */
function sheetPanel(doc, buffer, name, { cols, rows, pitch, hole, margin }) {
  const quads = [], z = 0;
  const W = cols * pitch + 2 * margin, H = rows * pitch + 2 * margin;
  // Rand
  quads.push([[0, 0, z], [W, 0, z], [W, margin, z], [0, margin, z]], [[0, H - margin, z], [W, H - margin, z], [W, H, z], [0, H, z]], [[0, margin, z], [margin, margin, z], [margin, H - margin, z], [0, H - margin, z]], [[W - margin, margin, z], [W, margin, z], [W, H - margin, z], [W - margin, H - margin, z]]);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x0 = margin + i * pitch, y0 = margin + j * pitch, x1 = x0 + pitch, y1 = y0 + pitch, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = hole / 2;
    const o = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], n = [[cx - a, cy - a], [cx + a, cy - a], [cx + a, cy + a], [cx - a, cy + a]];
    for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; quads.push([[...o[k], z], [...o[l], z], [...n[l], z], [...n[k], z]]); }
  }
  return quadsNode(doc, buffer, name, quads, [0, 0, 300]);
}
function cabinetDoc() {
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene('Schrank');
  const holes25 = []; for (let i = 0; i < 40; i++) for (const z of [30, 370]) holes25.push([140 + i * 25, z]);
  scene.addChild(solidPanel(doc, buffer, 'Seitenwand links', { h: 1200, d: 400, t: 1.25, holes: holes25, hole: 9 }));
  scene.addChild(solidPanel(doc, buffer, 'Seitenwand rechts', { h: 1200, d: 400, t: 1.25, holes: [], hole: 9 }).setTranslation([900, 0, 0]));
  // Dicke Wand (20 mm) mit Löchern nah am Rand: Lochgröße muss trotzdem stimmen
  const near = []; for (let i = 0; i < 20; i++) for (const z of [12, 388]) near.push([150 + i * 32, z]);
  scene.addChild(solidPanel(doc, buffer, 'Dicke Wand', { h: 900, d: 400, t: 20, holes: near, hole: 9 }).setTranslation([1200, 0, 0]));
  scene.addChild(sheetPanel(doc, buffer, 'Lochwand', { cols: 20, rows: 8, pitch: 38, hole: 10, margin: 23 }));
  const rail = []; for (let u = 0; u < 12; u++) for (const o of [6.35, 22.225, 38.1]) rail.push([100 + u * 44.45 + o, 10]);
  scene.addChild(solidPanel(doc, buffer, '19 Zoll Schiene', { h: 800, d: 20, t: 2, holes: rail, hole: 9.5 }).setTranslation([450, 0, 0]));
  doc.getRoot().setDefaultScene(scene);
  return doc;
}
const find = (list, name, achse) => list.find(r => r.name === name && r.achse === achse);

test('Abstand: Reihen bündeln, fehlende Reihen und bekannte Raster', () => {
  assert.equal(pitchOf([0, 25, 50, 100, 125], 9).raster, 25);
  assert.equal(pitchOf([3, 29.4, 56.1, 82.6], 9).raster, 26.5);
  assert.equal(pitchOf([0, 0.1, 25, 25.05], 9), null);
  const he = pitchOf([6.35, 22.225, 38.1, 50.8, 66.675, 82.55], 9.5); assert.equal(he.raster, 44.45); assert.ok(he.he); assert.ok(Math.abs(he.versatz) < 0.01);
});

test('Gelochte Seitenwand, Lochwand und 19"-Schiene werden erkannt, ungelochte Wand nicht', () => {
  const found = detectRaster(cabinetDoc());
  const side = find(found, 'Seitenwand links', 'y');
  assert.ok(side, JSON.stringify(found)); assert.equal(side.raster, 25); assert.deepEqual(side.loch, [9, 9]); assert.equal(side.versatz, 140); assert.equal(side.anzahl, 80); assert.equal(side.sicherheit, 'hoch');
  assert.ok(!found.some(r => r.name === 'Seitenwand rechts'));
  const thick = find(found, 'Dicke Wand', 'y'); assert.equal(thick.raster, 32); assert.deepEqual(thick.loch, [9, 9]);
  const wall = find(found, 'Lochwand', 'y'); assert.equal(wall.raster, 38); assert.equal(find(found, 'Lochwand', 'x').raster, 38); assert.equal(wall.versatz, 23 + 19);
  const rail = find(found, '19 Zoll Schiene', 'y'); assert.equal(rail.raster, 44.45); assert.ok(rail.he); assert.ok(Math.abs(rail.versatz - 100) < 0.01);
});

test('Nach der Optimierung (Meshopt) gleiche Ergebnisse mit Knoten-Referenzen', async () => {
  const bytes = Buffer.from(await new NodeIO().writeBinary(cabinetDoc()));
  const { variants } = await optimizeGlb(bytes, { name: 'schrank.glb' });
  const found = detectRaster(await (await glbTools()).io.readBinary(new Uint8Array(variants.web.bytes)));
  const side = find(found, 'Seitenwand links', 'y'); assert.equal(side.ref, 'node:0'); assert.equal(side.raster, 25); assert.deepEqual(side.loch, [9, 9]);
  assert.equal(find(found, '19 Zoll Schiene', 'y').ref, 'node:4');
});
