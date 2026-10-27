/* =====================================================================
   Gemeinsamer Rack-/Spind-Editor – Modell und Fachprüfung
   Inhalt: echte Rack-Geometrie, Türpunkte, Katalogregeln und Rundlauf der Darstellung.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import vm from 'node:vm';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { rackModelModule } from '../server/lib/rack.js';
import { rackDefinitions, rackCatalogInfo, checkRackDefinition, evaluateRack } from '../server/lib/rack-engine.js';
import { checkRackProductData } from '../shared/rack-product-check.js';
import { createRackDoors } from '../public/assets/js/rack-doors.js';
import { restoreRackDoors } from '../public/assets/js/rack-presentation.js';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { rackSectionKey, rackFeatureView } from '../public/assets/js/view-guidance.js';
const ROOT=fileURLToPath(new URL('../',import.meta.url)), catalog=rackCatalogInfo(), defs=rackDefinitions();

test('Alle sechs Rack-Startprodukte bestehen dieselbe Prüfung im Editor und auf dem Server',()=>{
  for(const def of defs) {
    assert.deepEqual(checkRackProductData(def,catalog), checkRackDefinition(def));
    assert.equal(checkRackDefinition(def).filter(i=>i.level==='fehler').length,0,def.id);
    const broken=structuredClone(def);broken.rack.prices.TEST123=-1;
    assert.ok(checkRackProductData(broken,catalog).some(i=>i.step==='preise'&&i.level==='fehler'));
  }
});
test('Unmögliche Katalogkombination und ungültige Punktposition blockieren die Freigabe',()=>{
  const def=structuredClone(defs[0]);def.rack.allowed.widths=[777];
  assert.ok(checkRackDefinition(def).some(i=>i.step==='ausfuehrungen'&&i.level==='fehler'));
  def.rack.allowed.widths=[];def.model.rackButtons={front:{offset:[0,null,0]}};
  assert.ok(checkRackDefinition(def).some(i=>i.step==='darstellung'&&i.level==='fehler'));
});
test('Anzeigename und Auswahlfeld bezeichnen denselben Rack-Arbeitsbereich',()=>{
  assert.equal(rackSectionKey('Schließsystem'),'lock');assert.equal(rackFeatureView(rackSectionKey('Schließsystem')),'handle');
  assert.equal(rackFeatureView(rackSectionKey('Dach')),'top');
  assert.equal(rackSectionKey('Aufstellung'),'base');
});

// Nur die Zeichenflächen sind Attrappen. Baukasten, Three.js und Kinematik sind die echten Module.
let runtime;
async function modelRuntime(){
  if(runtime)return runtime;
  const out=await build({stdin:{contents:rackModelModule(),resolveDir:ROOT},bundle:true,write:false,format:'cjs',platform:'node',plugins:[{name:'local-modules',setup(b){b.onResolve({filter:/.*/},a=>{
    if(a.path==='three')return {path:path.join(ROOT,'public/vendor/three/build/three.module.js')};
    if(a.path.startsWith('three/addons/'))return {path:path.join(ROOT,'public/vendor/three/examples/jsm',a.path.slice(13))};
    if(a.path.startsWith('/shared/'))return {path:path.join(ROOT,a.path.slice(1))};
    if(a.path.startsWith('/assets/'))return {path:path.join(ROOT,'public',a.path.slice(1))};
  });}}]});
  const gradient={addColorStop(){}};
  const context=new Proxy({measureText:t=>({width:String(t).length*8}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>k in o?o[k]:()=>{}});
  const sandbox={exports:{},module:{exports:{}},console,window:{},location:{search:'',protocol:'https:',hostname:'test.example'},document:{createElement:()=>({width:0,height:0,getContext:()=>context})},URLSearchParams,Intl,Date,Math,JSON,Uint8Array,Float32Array,Uint8ClampedArray,performance,TextEncoder};
  vm.runInNewContext(out.outputFiles[0].text,sandbox,{timeout:30000});runtime=sandbox.module.exports;return runtime;
}
test('Editor baut alle Rack-Modelle aus denselben Quellen; Punkte folgen den bewegten Türen',async()=>{
  const r=await modelRuntime();
  for(const def of defs){
    const g=r.buildRackModel(def,{}), points=g.userData.hotspots;
    assert.ok(g.children.length,def.id);assert.ok(points.length,def.id);
    const h=points[0],a=g.userData.anims[h.anim];assert.ok(a.door);
    g.updateMatrixWorld(true);const before=h.obj.localToWorld(h.at.clone());
    a.set(1);g.updateMatrixWorld(true);const after=h.obj.localToWorld(h.at.clone());
    assert.ok(before.distanceTo(after)>.05,def.id+' Punkt bewegt sich mit der Tür');
    const customized=structuredClone(def);customized.model.rackButtons={front:{label:'Prüftür',offset:[0,.1,.02]},rear:{enabled:false}};
    const custom=r.buildRackModel(customized,{});
    assert.ok(custom.userData.hotspots.every(h=>h.label==='Prüftür'));
    assert.equal(evaluateRack(customized,{}).ev.bom.netCents,evaluateRack(def,{}).ev.bom.netCents);
  }
});
test('Türpunkte: außen immer, innen nur bei offener Tür; Korpus verdeckt Punkte dahinter',async()=>{
  const r=await modelRuntime();
  for(const def of defs){
    const g=r.buildRackModel(def,{}), points=g.userData.hotspots;
    const inner=points.filter(h=>h.whenOpen), outer=points.filter(h=>!h.whenOpen);
    assert.equal(inner.length,outer.length,def.id+' je Tür ein Innen- und ein Außenpunkt');
    assert.ok(outer.every(h=>!h.twoSided&&h.n.z===1)&&inner.every(h=>h.n.z===-1),def.id);
  }
});
test('Beispielbestückung: Kundengeräte lassen sich ausblenden, Zubehör mit Artikelnummer und Systemteile bleiben',()=>{
  const src=fs.readFileSync(path.join(ROOT,'rack/src/10-catalog.js'),'utf8'), shell=fs.readFileSync(path.join(ROOT,'rack/src/73-ui-shell.js'),'utf8');
  assert.match(src,/const isExampleDevice = type => !!DEVICES\[type\] && !DEVICES\[type\]\.art && !DEVICES\[type\]\.system;/);
  assert.match(fs.readFileSync(path.join(ROOT,'rack/src/32-rack.js'),'utf8'),/if \(!example\) s = \{ \.\.\.s, devices:/);
  assert.match(shell,/spExample/);assert.match(shell,/ex: App\.ui\.example/,'Galeriebilder unterscheiden mit/ohne Beispielbestückung');
});
test('Beide Bereiche verwenden dieselbe Produktliste und denselben Assistenten',()=>{
  const app=fs.readFileSync(path.join(ROOT,'public/assets/js/intern/app.js'),'utf8');
  assert.doesNotMatch(app,/mod: '\.\/rack-produkt\.js'/);
  assert.match(app,/mod: '\.\/assistent\.js'/);
});

test('Geöffnete Rack-Tür behält beim Austausch des Schlosses ihren relativen Öffnungsstand', () => {
  const parent = new THREE.Group(), pivot = new THREE.Group(); parent.add(pivot);
  const doors = createRackDoors(THREE);
  const old = doors.register(pivot, { rackId: 'A1', side: 'front', w: .5, t: .02, leafDir: 1, specMax: 180 });
  doors.finalize(); old.ang = old.max * .5; old.target = old.max;
  const newPivot = new THREE.Group(); parent.add(newPivot); doors.reset();
  const next = doors.register(newPivot, { rackId: 'A1', side: 'front', w: .5, t: .02, leafDir: 1, specMax: 90 }); doors.finalize();
  restoreRackDoors([old], [next]);
  assert.ok(Math.abs(next.ang - Math.PI / 4) < 1e-9); assert.equal(next.target, next.max);
  assert.equal(newPivot.rotation.y, -next.ang);
});
