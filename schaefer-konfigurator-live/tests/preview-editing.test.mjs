/* =====================================================================
   Produktvorschau und Texturzuordnung – Regression
   Inhalt
     1. CAD-Flächen ohne UV, eigene Texturausrichtung und geteilte Quelldaten
     2. Klickauswahl, Materialflächen, Baugruppen und gezogene Gesten
     3. Mehrere Bauteile in einer Sichtbarkeitsregel samt Altformat
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { hasUsableUv, projectSurfaceUv, applySurfaceMapping } from '../public/assets/js/builders/model-surfaces.js';
import { selectionIdentity, pickPreview, bindPreviewPicking } from '../public/assets/js/preview-selection.js';
import { nodeRuleNames, mergeNodeNames } from '../shared/model-selection.js';
import { modelIssues } from '../shared/model-contract.js';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('CAD-Geometrie ohne UV erhält unterschiedliche Koordinaten auf jeder Würfelfläche', () => {
  const source = new THREE.BoxGeometry(1,2,3); source.deleteAttribute('uv'); source.userData.shared = true;
  const mesh = new THREE.Mesh(source,new THREE.MeshStandardMaterial());
  projectSurfaceUv(THREE,mesh); assert.ok(hasUsableUv(mesh.geometry)); assert.equal(source.getAttribute('uv'),undefined); assert.equal(mesh.userData.ownGeometry,true);
  const uv = mesh.geometry.getAttribute('uv');
  for (let i=0;i<uv.count;i+=3) {
    const area=(uv.getX(i+1)-uv.getX(i))*(uv.getY(i+2)-uv.getY(i))-(uv.getY(i+1)-uv.getY(i))*(uv.getX(i+2)-uv.getX(i)); assert.ok(Math.abs(area)>.1);
  }
});
test('Vorhandene UV bleiben erhalten; degenerierte UV werden ersetzt und Projektion ist wählbar', () => {
  const g=new THREE.BoxGeometry(1,2,3), m=new THREE.Mesh(g); projectSurfaceUv(THREE,m); assert.equal(m.geometry,g);
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2)); projectSurfaceUv(THREE,m); assert.notEqual(m.geometry,g); assert.ok(hasUsableUv(m.geometry));
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,4)); projectSurfaceUv(THREE,plane,'xy'); assert.ok(hasUsableUv(plane.geometry));
});
test('Drehung, Kachelung und Versatz gehören zur Zuordnung; Originaltextur bleibt unverändert', () => {
  const source=new THREE.Texture(); source.repeat.set(2,3);
  const material=new THREE.MeshStandardMaterial({map:source,bumpMap:source}), mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);
  applySurfaceMapping(THREE,mesh,material,{rotation:90,repeatX:4,repeatY:2,offsetX:.2,offsetY:-.3});
  assert.notEqual(material.map,source); near(material.map.rotation,Math.PI/2); assert.deepEqual(material.map.repeat.toArray(),[8,6]); assert.deepEqual(material.map.offset.toArray(),[.2,-.3]); assert.deepEqual(source.repeat.toArray(),[2,3]); near(source.rotation,0); assert.equal(material.userData.surfaceTextures.length,2);
});
test('Klick trifft nur sichtbare Flächen und liefert Originalnamen, Material und GLB-Zuordnung', () => {
  const root=new THREE.Group(); root.userData.modelPath='model';
  const component=new THREE.Group(); component.userData.modelPath='model.components.0.model'; root.add(component);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),Array.from({length:6},(_,i)=>new THREE.MeshBasicMaterial({name:`Farbe${i}`}))); mesh.userData.sourceNodeName='Tuer'; component.add(mesh);
  const camera=new THREE.PerspectiveCamera(30,1,.01,100); camera.position.set(0,0,5); camera.lookAt(0,0,0);
  const hit=pickPreview(THREE,root,camera,{left:0,top:0,width:100,height:100},50,50); assert.equal(hit.name,'Tuer'); assert.equal(hit.material,'Farbe4'); assert.equal(hit.path,'model.components.0.model');
  mesh.visible=false; assert.equal(pickPreview(THREE,root,camera,{left:0,top:0,width:100,height:100},50,50),null);
  assert.equal(selectionIdentity(mesh,2).material,'Farbe2');
});
test('Drehen und Mehrfingergesten erzeugen keine Auswahl; Abbau entfernt alle Handler', () => {
  const el=new EventTarget(); let picks=0; const dispose=bindPreviewPicking(el,()=>picks++);
  const event=(name,x,y,id=1)=>{const e=new Event(name); Object.assign(e,{button:0,clientX:x,clientY:y,pointerId:id}); el.dispatchEvent(e);};
  event('pointerdown',0,0); event('pointermove',20,0); event('pointermove',0,0); event('pointerup',0,0); assert.equal(picks,0);
  event('pointerdown',0,0); event('pointerdown',0,0,2); event('pointerup',0,0); assert.equal(picks,0);
  event('pointerdown',0,0); event('pointerup',2,1); assert.equal(picks,1); dispose(); event('pointerdown',0,0); event('pointerup',0,0); assert.equal(picks,1);
});
test('Gemeinsame Bauteilregel behält Bedingung und prüft alle Namen gegen die Datei', () => {
  const rule=mergeNodeNames({name:'Korpus',showIf:[{c:'farbe',in:['rot']}]},['Tuer','Korpus']); assert.deepEqual(nodeRuleNames(rule),['Korpus','Tuer']); assert.deepEqual(rule.showIf,[{c:'farbe',in:['rot']}]);
  const model={type:'glb',url:'/media/test/web',nodes:[rule],materials:[{name:'Lack',texture:{rotation:90,projection:'xy',repeatX:2}}]};
  const meta={nodes:[{name:'Korpus'},{name:'Tuer'}],materials:[{name:'Lack'}],animations:[]}; assert.deepEqual(modelIssues(model,meta),[]);
  assert.ok(modelIssues({...model,nodes:[{names:['Korpus','Fehlt']}]},meta).some(i=>i.message.includes('Fehlt')));
  assert.ok(modelIssues({...model,materials:[{name:'Lack',texture:{repeatX:0}}]},meta).length);
});
