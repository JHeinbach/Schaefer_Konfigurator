import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const n = doc.getRoot().listNodes()[71]; const p = n.getMesh().listPrimitives()[0].getAttribute('POSITION').getArray();
const xsBand=new Map(), xsOther=new Map(), zsMid=new Map();
for(let i=0;i<p.length;i+=3){const x=p[i].toFixed(2), z=p[i+2]; if (Math.abs(z)>60 && Math.abs(z)<80) xsBand.set(x,(xsBand.get(x)||0)+1); else if (Math.abs(z)<=60) { xsOther.set(x,(xsOther.get(x)||0)+1); zsMid.set(z.toFixed(2),(zsMid.get(z.toFixed(2))||0)+1);} }
const s=m=>[...m.entries()].sort((a,b)=>a[0]-b[0]).map(([k,v])=>k+':'+v).join(' ');
console.log('BAND x', s(xsBand).slice(0,3000));
console.log('MID x', s(xsOther));
console.log('MID z', s(zsMid));
const zs=new Map(); for(let i=0;i<p.length;i+=3){ if(p[i+2]>50) zs.set(p[i+2].toFixed(2),(zs.get(p[i+2].toFixed(2))||0)+1);} console.log('TOP z', s(zs));
