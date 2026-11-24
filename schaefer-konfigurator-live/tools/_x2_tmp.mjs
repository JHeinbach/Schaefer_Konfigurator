import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const n = doc.getRoot().listNodes()[Number(process.argv[3])]; const p = n.getMesh().listPrimitives()[0].getAttribute('POSITION').getArray();
const ax = 'xyz'.indexOf(process.argv[4]);
const xs = new Map(); for(let i=0;i<p.length;i+=3){const k=p[i+ax].toFixed(2); xs.set(k,(xs.get(k)||0)+1);}
const keys=[...xs.keys()].map(Number).sort((a,b)=>a-b);
// largest gaps between consecutive distinct coordinates
const gaps=[]; for(let i=1;i<keys.length;i++) gaps.push([keys[i]-keys[i-1], keys[i-1], keys[i]]);
gaps.sort((a,b)=>b[0]-a[0]); console.log('gaps', gaps.slice(0,12).map(g=>`${g[1]}→${g[2]} (${g[0].toFixed(2)})`).join(' | '));
