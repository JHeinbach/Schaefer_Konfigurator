/* A dimensioned training model for CMS testing. Not a SCHÄFER manufacturing model. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
export function modelFixture() {
  const points=[], normals=[];
  const faces=[[[1,0,0],[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]]],[[-1,0,0],[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]]],[[0,1,0],[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]]],[[0,-1,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]]],[[0,0,1],[[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[-.5,-.5,.5]]],[[0,0,-1],[[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,-.5,-.5]]]];
  for(const [n,v] of faces) for(const i of [0,1,2,0,2,3]) {points.push(...v[i]);normals.push(...n);}
  const binary=Buffer.concat([Buffer.from(new Float32Array(points).buffer),Buffer.from(new Float32Array(normals).buffer)]);
  const materials=[{name:'Korpus',pbrMetallicRoughness:{baseColorFactor:[.65,.68,.7,1],metallicFactor:.5,roughnessFactor:.4}},{name:'Front',pbrMetallicRoughness:{baseColorFactor:[.05,.12,.25,1],metallicFactor:.4,roughnessFactor:.32}},{name:'Griff',pbrMetallicRoughness:{baseColorFactor:[.2,.2,.2,1],roughnessFactor:.6}}];
  const nodes=[{name:'Schrank',children:[]}];
  const box=(name,position,scale,material=0,parent=0)=>{const i=nodes.length;nodes.push({name,mesh:material,translation:position,scale});(nodes[parent].children ||= []).push(i);return i;};
  box('Seite_links',[-.448, .9,0],[.004,1.8,.5]);box('Seite_rechts',[.448,.9,0],[.004,1.8,.5]);box('Rueckwand',[0,.9,-.248],[.9,1.8,.004]);box('Boden',[0,.003,0],[.9,.006,.5]);box('Deckel',[0,1.797,0],[.9,.006,.5]);
  for (const y of [.6,1.2]) box('Fachboden_'+y,[0,y,0],[.89,.005,.49]);
  for(const [name,x,direction] of [['Tuer_links',-.447,1],['Tuer_rechts',.447,-1]]){
    const i=nodes.length;nodes.push({name,translation:[x,0,.26],children:[]});nodes[0].children.push(i);
    box(name+'_Blech',[direction*.222,.9,0],[.44,1.79,.012],1,i);box(name+'_Griff',[direction*.41,.9,.021],[.014,.12,.018],2,i);
    for(const y of [.2,.9,1.6])box(name+'_Scharnier_'+y,[0,y,-.004],[.012,.05,.022],2,i);
  }
  const json={asset:{version:'2.0',generator:'SCHÄFER CMS training fixture — no manufacturing approval'},scene:0,scenes:[{nodes:[0]}],nodes,materials,meshes:materials.map((m,i)=>({primitives:[{attributes:{POSITION:0,NORMAL:1},material:i}]})),buffers:[{byteLength:binary.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:points.length*4,target:34962},{buffer:0,byteOffset:points.length*4,byteLength:normals.length*4,target:34962}],accessors:[{bufferView:0,componentType:5126,count:36,type:'VEC3',min:[-.5,-.5,-.5],max:[.5,.5,.5]},{bufferView:1,componentType:5126,count:36,type:'VEC3'}]};
  const text=Buffer.from(JSON.stringify(json)),padded=Buffer.alloc(Math.ceil(text.length/4)*4,32);text.copy(padded);
  const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+padded.length+binary.length,8);header.writeUInt32LE(padded.length,12);header.writeUInt32LE(0x4e4f534a,16);
  const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(binary.length);binHeader.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,padded,binHeader,binary]);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {fs.mkdirSync('public/assets/beispiele',{recursive:true});fs.writeFileSync('public/assets/beispiele/cms-schrank.glb',modelFixture());console.log('CMS-Schulungsmodell erzeugt (900 × 1.800 × 500 mm, zwei Türgelenke; kein Produktionsmodell).');}
