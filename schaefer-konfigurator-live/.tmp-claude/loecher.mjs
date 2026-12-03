import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
const muster = new RegExp(process.argv[3]);
function mul(m, p) { return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]; }
for (const n of doc.getRoot().listNodes()) {
  if (!muster.test(n.getName())) continue;
  const pts = [];
  n.traverse(c => { const mesh = c.getMesh(); if (!mesh) return; const W = c.getWorldMatrix();
    for (const pr of mesh.listPrimitives()) { const a = pr.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) pts.push(mul(W, a.getElement(i, []))); } });
  if (!pts.length) continue;
  const mn = [0,1,2].map(k => Math.min(...pts.map(p => p[k]))), mx = [0,1,2].map(k => Math.max(...pts.map(p => p[k])));
  console.log(n.getName(), 'min', mn.map(v => v.toFixed(4)), 'max', mx.map(v => v.toFixed(4)), 'n', pts.length);
  // y-Histogramm (mm) der Punkte, die nicht auf der Außenkontur liegen
  const h = new Map();
  for (const p of pts) { if (Math.abs(p[2]-mn[2]) < 0.002 || Math.abs(p[2]-mx[2]) < 0.002) continue; const y = Math.round((p[2]-mn[2])*1000); h.set(y, (h.get(y)||0)+1); }
  const ys = [...h].sort((a,b)=>a[0]-b[0]);
  // Gruppen zusammenhängender y
  const gr = []; for (const [y,c] of ys) { const g = gr.at(-1); if (g && y - g.bis <= 2) { g.bis = y; g.n += c; } else gr.push({ von: y, bis: y, n: c }); }
  console.log(gr.length, 'Gruppen:', gr.map(g => `${g.von}-${g.bis}(${g.n})`).join(' '));
}
