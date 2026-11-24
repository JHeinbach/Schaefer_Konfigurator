import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'node:fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const n = doc.getRoot().listNodes()[Number(process.argv[3])];
const [ax, ay, depthAxis] = process.argv[5].split('').map(c => 'xyz'.indexOf(c));
const prim = n.getMesh().listPrimitives()[0]; const p = prim.getAttribute('POSITION').getArray(); const idx = prim.getIndices().getArray();
let minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9; for(let i=0;i<p.length;i+=3){minx=Math.min(minx,p[i+ax]);maxx=Math.max(maxx,p[i+ax]);miny=Math.min(miny,p[i+ay]);maxy=Math.max(maxy,p[i+ay]);}
const sc = 1200/Math.max(maxx-minx,maxy-miny); const W=(maxx-minx)*sc+20, H=(maxy-miny)*sc+20;
let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" style="background:#fff"><g stroke="#000" stroke-width="0.4" fill="none">`;
const X=i=>((p[i*3+ax]-minx)*sc+10).toFixed(1), Y=i=>(H-((p[i*3+ay]-miny)*sc+10)).toFixed(1);
const lim = process.argv[6] ? Number(process.argv[6]) : Infinity;
for(let t=0;t<idx.length;t+=3){const a=idx[t],b=idx[t+1],c=idx[t+2]; if (p[a*3+depthAxis] > lim) continue; out+=`<path d="M${X(a)} ${Y(a)}L${X(b)} ${Y(b)}L${X(c)} ${Y(c)}Z"/>`;}
fs.writeFileSync(process.argv[4], out+'</g></svg>');
console.log('ok', W.toFixed(0), H.toFixed(0));
