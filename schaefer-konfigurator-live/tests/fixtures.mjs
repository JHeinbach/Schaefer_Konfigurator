/* =====================================================================
   SCHÄFER Konfigurator Live – Testdaten
   ---------------------------------------------------------------------
   Inhalt
     1. makeTestGlb(): kleiner, gültiger Schrank als GLB (800 × 1800 × 500 mm)
        mit benannten Bauteilen (Korpus, Tuer_links) und Materialien (Lack_Korpus, Lack_Tuer)
   ===================================================================== */
import { Document, NodeIO } from '@gltf-transform/core';

/* Würfel mit 24 Eckpunkten (eigene Normalen je Fläche), Maße in Metern */
function box(doc, buffer, name, [w, h, d], [x, y, z], material) {
  const P = [], N = [], I = [];
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  for (const [n, u, v] of faces) {
    const base = P.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 1, 2].map(k => (n[k] + u[k] * a + v[k] * b) * [w, h, d][k] / 2 + [x, y, z][k]);
      P.push(...p); N.push(...n);
    }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(I)).setBuffer(buffer))
    .setMaterial(material);
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
}

/* 1. Testschrank */
export async function makeTestGlb() {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const korpus = doc.createMaterial('Lack_Korpus').setBaseColorFactor([0.8, 0.81, 0.8, 1]).setRoughnessFactor(0.6);
  const tuer = doc.createMaterial('Lack_Tuer').setBaseColorFactor([0.05, 0.3, 0.57, 1]).setRoughnessFactor(0.5);
  const scene = doc.createScene('Schrank');
  scene.addChild(box(doc, buffer, 'Korpus', [0.8, 1.8, 0.48], [0, 0.9, 0], korpus));
  scene.addChild(box(doc, buffer, 'Tuer_links', [0.4, 1.76, 0.02], [-0.2, 0.9, 0.25], tuer));
  doc.getRoot().setDefaultScene(scene);
  return Buffer.from(await new NodeIO().writeBinary(doc));
}

/* Gleich benannte Baugruppen und Körper: Zuordnung darf sich nicht auf CAD-Namen stützen. */
export async function makeDuplicateNamesGlb() {
  const doc = new Document(), buffer = doc.createBuffer(), material = doc.createMaterial('Lack').setBaseColorFactor([.6,.6,.6,1]);
  const scene = doc.createScene('CAD'), prototype = box(doc,buffer,'Volumenkörper 1',[.3,.6,.3],[0,0,0],material);
  for (let g=0;g<2;g++) {
    const group = doc.createNode('Baugruppe'); scene.addChild(group);
    for (let i=0;i<2;i++) { const part = g === 0 && i === 0 ? prototype : doc.createNode('Volumenkörper 1').setMesh(prototype.getMesh()); part.setTranslation([(g*2+i)*.45-.675,.3,0]); group.addChild(part); }
  }
  doc.getRoot().setDefaultScene(scene); return Buffer.from(await new NodeIO().writeBinary(doc));
}
