import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
const muster = new RegExp(process.argv[3]);
function mul(m, p) { return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]; }
const n = doc.getRoot().listNodes().find(x => muster.test(x.getName()));
const pts = [];
n.traverse(c => { const mesh = c.getMesh(); if (!mesh) return; const W = c.getWorldMatrix();
  for (const pr of mesh.listPrimitives()) { const a = pr.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) pts.push(mul(W, a.getElement(i, []))); } });
const mn = [0,1,2].map(k => Math.min(...pts.map(p => p[k]))), mx = [0,1,2].map(k => Math.max(...pts.map(p => p[k])));
// Punkte auf der Blechfläche (x am Minimum, ±1 mm), in mm (y = Tiefe, z = Höhe)
const P = pts.filter(p => Math.abs(p[0] - mn[0]) < 0.0012).map(p => [Math.round((p[1]-mn[1])*1000), Math.round((p[2]-mn[2])*1000)]);
const key = (a,b) => a+','+b, set = new Map(); for (const p of P) set.set(key(...p), p);
const seen = new Set(), cl = [];
for (const [k, p] of set) { if (seen.has(k)) continue; const st = [p], c = []; seen.add(k);
  while (st.length) { const q = st.pop(); c.push(q); for (let dy=-3; dy<=3; dy++) for (let dz=-3; dz<=3; dz++) { const kk = key(q[0]+dy, q[1]+dz); if (set.has(kk) && !seen.has(kk)) { seen.add(kk); st.push(set.get(kk)); } } }
  const y0=Math.min(...c.map(q=>q[0])), y1=Math.max(...c.map(q=>q[0])), z0=Math.min(...c.map(q=>q[1])), z1=Math.max(...c.map(q=>q[1]));
  cl.push({ y0, y1, z0, z1, n: c.length }); }
const klein = cl.filter(c => c.y1-c.y0 < 40 && c.z1-c.z0 < 40 && c.n >= 4);
const byY = new Map(); for (const c of klein) { const k = `y${c.y0}-${c.y1} w${c.z1-c.z0}`; (byY.get(k) || byY.set(k, []).get(k)).push(Math.round((c.z0+c.z1)/2)); }
console.log('Tiefe', mx[1]-mn[1], 'Höhe', (mx[2]-mn[2]).toFixed(4), 'Flächenpunkte', P.length, 'Cluster', cl.length, 'klein', klein.length);
for (const [k, zs] of [...byY].sort((a,b)=>b[1].length-a[1].length).slice(0, 12)) { zs.sort((a,b)=>a-b); console.log(k, zs.length, 'z:', zs.join(' ')); }
