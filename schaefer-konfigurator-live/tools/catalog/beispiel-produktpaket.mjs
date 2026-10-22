/* =====================================================================
   Herstellerneutrales Demopaket erzeugen
   Inhalt
     1. Kleiner Schrank mit echten getrennten Bauteilen, Scharnier und Griff
     2. Produktdefinition für Breite, Farbe, Innenaufteilung und Fachbodenraster
     3. Tatsächliche GLB-Datei und SHA-256 für Import- und Darstellungstests
   ===================================================================== */
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { Document, NodeIO } from '@gltf-transform/core';
const root = new URL('../../data/ki-import/produktpaket/', import.meta.url);
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene('Demoprodukt');
const body = doc.createMaterial('Korpuslack').setBaseColorFactor([.7,.72,.74,1]).setMetallicFactor(.15).setRoughnessFactor(.45);
const door = doc.createMaterial('Tuerlack').setBaseColorFactor([.04,.22,.5,1]).setMetallicFactor(.15).setRoughnessFactor(.4);
const metal = doc.createMaterial('Griffmetall').setBaseColorFactor([.15,.16,.17,1]).setMetallicFactor(.8).setRoughnessFactor(.3);
const cabinet = doc.createNode('Schrank'); scene.addChild(cabinet);
function box(name, size, position, material, parent = cabinet, offset = [0,0,0]) {
  const P=[], N=[], I=[];
  for (const [n,u,v] of [[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,1,0],[0,0,-1]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[0,0,-1],[1,0,0]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]]) {
    const base=P.length/3;
    for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) { P.push(...[0,1,2].map(k=>(n[k]+u[k]*a+v[k]*b)*size[k]/2+offset[k])); N.push(...n); }
    I.push(base,base+1,base+2,base,base+2,base+3);
  }
  const primitive=doc.createPrimitive().setMaterial(material)
    .setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buffer))
    .setAttribute('NORMAL',doc.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(I)).setBuffer(buffer));
  const node=doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)).setTranslation(position); parent.addChild(node); return node;
}
box('Seite_links',[.02,1.8,.5],[-.39,.9,0],body);
box('Seite_rechts',[.02,1.8,.5],[.39,.9,0],body);
box('Boden',[.76,.02,.5],[0,.01,0],body);
box('Deckel',[.76,.02,.5],[0,1.79,0],body);
box('Rueckwand',[.76,1.76,.02],[0,.9,-.24],body);
box('Fachboden',[.74,.02,.44],[0,.4,0],body);
box('Trennwand',[.02,1.76,.44],[0,.9,0],body);
const hinge=doc.createNode('Scharnier').setTranslation([-.378,.9,.24]); cabinet.addChild(hinge);
box('Tuerblatt',[.756,1.756,.02],[0,0,0],door,hinge,[.378,0,0]);
box('Griff',[.012,.12,.04],[.718,0,.03],metal,hinge);
doc.getRoot().setDefaultScene(scene);
const bytes=Buffer.from(await new NodeIO().writeBinary(doc));
const defaults={breite:'800',farbe:'blau',aufteilung:'offen',boeden:2,tuer:'ja'};
const produkt={schema:1,id:'demo-parametrik',name:'Parametrischer Demoschrank',brand:'Herstellerneutrale Demonstration',family:'betrieb',category:'Demos',
  tagline:'Beispiel für vollständige KI-Produktpakete',description:'Technisches Beispiel ohne Herstellerfreigabe. Maße und Artikelnummern sind bewusst fiktive Demodaten; keine Preis- oder Bestellzusage.',images:[],facts:[{label:'Hinweis',value:'Fiktives Demoprodukt'}],sources:[{title:'Programmgenerierte Demonstration, keine Herstellerdaten',date:'2026-10-22'}],
  groups:[{id:'ausfuehrung',name:'Ausführung'}],
  characteristics:[
    {id:'breite',name:'Breite',group:'ausfuehrung',type:'choice',default:'800',values:[{id:'800',name:'800 mm',mm:800},{id:'1000',name:'1.000 mm',mm:1000},{id:'1200',name:'1.200 mm',mm:1200}]},
    {id:'farbe',name:'Türfarbe',group:'ausfuehrung',type:'choice',display:'swatches',default:'blau',values:[{id:'blau',name:'Blau',hex:'#1459a3'},{id:'gruen',name:'Grün',hex:'#2c775c'},{id:'rot',name:'Rot',hex:'#ac3437'}]},
    {id:'aufteilung',name:'Innenaufteilung',group:'ausfuehrung',type:'choice',default:'offen',values:[{id:'offen',name:'Fachböden'},{id:'geteilt',name:'Senkrecht geteilt'}]},
    {id:'boeden',name:'Fachböden',group:'ausfuehrung',type:'quantity',min:0,max:3,step:1,default:2,showIf:[{c:'aufteilung',in:['offen']}]},
    {id:'tuer',name:'Tür',group:'ausfuehrung',type:'choice',default:'ja',values:[{id:'ja',name:'Mit Tür'},{id:'nein',name:'Ohne Tür'}]}
  ],rules:[],positions:[{id:'hauptartikel',role:'main',name:'Demoschrank',qty:1,keys:['breite'],rows:[800,1000,1200].map(w=>({v:{breite:String(w)},shop:`DEMO-${w}`,text:`Fiktiver Demoschrank ${w} mm`,price:null}))}],
  pricing:{currency:'EUR',vat:.19,source:'Keine Preise für Demonstration'},numbering:{prefix:'DEMO',typeKeyOrder:['breite','aufteilung','tuer']},
  model:{type:'glb',file:'modelle/schrank.glb',scale:1,upAxis:'y',
    transforms:[{name:'Seite_links',position:['-({breite.mm}-800)/2',0,0]},{name:'Seite_rechts',position:['({breite.mm}-800)/2',0,0]},
      ...['Boden','Deckel','Rueckwand'].map(name=>({name,scale:['({breite.mm}-40)/760',1,1]})),
      {name:'Fachboden',scale:['({breite.mm}-60)/740',1,1]},{name:'Scharnier',position:['-({breite.mm}-800)/2',0,0]},
      {name:'Tuerblatt',scale:['({breite.mm}-44)/756',1,1]},{name:'Griff',position:['{breite.mm}-800',0,0]}],
    repetitions:[{name:'Fachboden',count:'{boeden}',step:400,axis:'y'}],
    nodes:[{name:'Scharnier',showIf:[{c:'tuer',in:['ja']}]},{name:'Trennwand',showIf:[{c:'aufteilung',in:['geteilt']}]},{name:'Fachboden',showIf:[{c:'aufteilung',in:['offen']}]}],
    materials:[{name:'Tuerlack',colorFrom:'{farbe.hex}'}],movements:[{id:'tuer',label:'Tür öffnen',kind:'door',name:'Scharnier',type:'rotate',axis:'y',from:0,to:-110,pivot:[0,0,0]}]},
  presets:[{id:'standard',name:'Standard',values:defaults},{id:'breit',name:'Breit und geteilt',values:{...defaults,breite:'1200',aufteilung:'geteilt',farbe:'gruen'}}]
};
const pack={format:'konfigurator-produktpaket',version:1,produkt,dateien:[{pfad:'modelle/schrank.glb',sha256:crypto.createHash('sha256').update(bytes).digest('hex')}],blocker:[],offeneFragen:[],
  prueffaelle:[{name:'Standard',values:defaults},{name:'Breit / geteilt / grün',values:{...defaults,breite:'1200',aufteilung:'geteilt',farbe:'gruen'}},{name:'Mittel / offen / rot / ohne Tür',values:{...defaults,breite:'1000',boeden:3,farbe:'rot',tuer:'nein'}},{name:'Keine Fachböden',values:{...defaults,boeden:0}},{name:'Ein Fachboden',values:{...defaults,boeden:1}}]};
await fs.mkdir(new URL('modelle/',root),{recursive:true});
await fs.writeFile(new URL('modelle/schrank.glb',root),bytes);
await fs.writeFile(new URL('produkt.json',root),JSON.stringify(pack,null,2)+'\n');
console.log(`Demopaket erzeugt: ${root.pathname} (${bytes.length} GLB-Bytes)`);
