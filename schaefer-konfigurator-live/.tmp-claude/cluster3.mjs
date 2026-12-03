import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
const n = doc.getRoot().listNodes().find(x => new RegExp(process.argv[3]).test(x.getName()));
function mul(m, p) { return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]; }
const pts = [];
n.traverse(c => { const mesh = c.getMesh(); if (!mesh) return; const W = c.getWorldMatrix();
  for (const pr of mesh.listPrimitives()) { const a = pr.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) pts.push(mul(W, a.getElement(i, []))); } });
const mn = [0,1,2].map(k => Math.min(...pts.map(p => p[k])));
const P = pts.map(p => p.map((v,k) => Math.round((v - mn[k]) * 2000)));   // 0,5 mm
const key = p => p.join(','), set = new Map(); for (const p of P) set.set(key(p), p);
const seen = new Set(), cl = [], R = 4;
for (const [k, p] of set) { if (seen.has(k)) continue; const st = [p], c = []; seen.add(k);
  while (st.length) { const q = st.pop(); c.push(q); for (let a=-R; a<=R; a++) for (let b=-R; b<=R; b++) for (let d=-R; d<=R; d++) { const kk = key([q[0]+a, q[1]+b, q[2]+d]); if (set.has(kk) && !seen.has(kk)) { seen.add(kk); st.push(set.get(kk)); } } }
  const r = k2 => [Math.min(...c.map(q=>q[k2]))/2, Math.max(...c.map(q=>q[k2]))/2];
  cl.push({ x: r(0), y: r(1), z: r(2), n: c.length }); }
const klein = cl.filter(c => c.z[1]-c.z[0] < 30 && c.y[1]-c.y[0] < 30 && c.x[1]-c.x[0] < 30);
console.log('Cluster', cl.length, 'klein', klein.length);
const g = new Map(); for (const c of klein) { const k = `x${Math.round(c.x[0])} y${Math.round(c.y[0])}-${Math.round(c.y[1])} h${Math.round(c.z[1]-c.z[0])}`; (g.get(k) || g.set(k, []).get(k)).push(Math.round((c.z[0]+c.z[1])/2)); }
for (const [k, zs] of [...g].sort((a,b)=>b[1].length-a[1].length).slice(0, 15)) { zs.sort((a,b)=>a-b); console.log(k, zs.length, ':', zs.join(' ')); }
