import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
function mul(m, p) { return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]; }
for (const n of doc.getRoot().listNodes()) {
  if (!new RegExp(process.argv[3]).test(n.getName())) continue;
  const pts = []; n.traverse(c => { const mesh = c.getMesh(); if (!mesh) return; const W = c.getWorldMatrix(); for (const pr of mesh.listPrimitives()) { const a = pr.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) pts.push(mul(W, a.getElement(i, []))); } });
  if (!pts.length) continue;
  const mn = [0,1,2].map(k => Math.min(...pts.map(p => p[k]))), mx = [0,1,2].map(k => Math.max(...pts.map(p => p[k])));
  console.log(n.getName().slice(0, 50).padEnd(50), 'x', (mn[0]*1000).toFixed(1), (mx[0]*1000).toFixed(1), 'y', (mn[1]*1000).toFixed(1), (mx[1]*1000).toFixed(1), 'z', (mn[2]*1000).toFixed(1), (mx[2]*1000).toFixed(1));
}
