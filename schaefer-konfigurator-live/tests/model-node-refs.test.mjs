/* =====================================================================
   Individuelle CAD-Auswahl trotz gleicher Namen
   Inhalt
     1. Hierarchische Kennungen statt Namen und glTF-Arrayindizes
     2. Einzelteile, Baugruppen und Materialbereiche in der Vorschau
     3. Optimierung erhält Kennungen in Web und Ultra; Prüfung erkennt ungültige Ziele
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { glbNodeCatalog, bindGlbNodeRefs, ruleNodeRefs, withRuleNodeRefs, refContains } from '../shared/model-node-refs.js';
import { selectionIdentity } from '../public/assets/js/preview-selection.js';
import { inspectGlb } from '../server/lib/glb-inspect.js';
import { optimizeGlb } from '../server/lib/glb-optimize.js';
import { modelIssues } from '../shared/model-contract.js';
import { makeDuplicateNamesGlb } from './fixtures.mjs';
const duplicateJson = {nodes:[{name:'Baugruppe',children:[2,1]},{name:'Volumenkörper 1',mesh:0},{name:'Volumenkörper 1',mesh:0}],scenes:[{nodes:[0]}]};
test('Gleiche Namen erhalten unterschiedliche, lesbar beschriftete Positionen',()=>{
  const catalog=glbNodeCatalog(duplicateJson); assert.equal(catalog[2].ref,'node:0/0'); assert.equal(catalog[1].ref,'node:0/1'); assert.notEqual(catalog[1].label,catalog[2].label); assert.equal(catalog[0].kind,'group');
  const reordered={nodes:[duplicateJson.nodes[1],{name:'Baugruppe',children:[2,0]},duplicateJson.nodes[2]],scenes:[{nodes:[1]}]};
  assert.equal(glbNodeCatalog(reordered)[0].ref,catalog[1].ref); assert.equal(glbNodeCatalog(reordered)[2].ref,catalog[2].ref);
});
test('Neue Einzelauswahl ersetzt bewusst alte Namenszuordnung ohne doppelte Teile zu übernehmen',()=>{
  const catalog=glbNodeCatalog(duplicateJson), old={names:['Volumenkörper 1'],showIf:[{c:'wahl',in:['ja']}]};
  assert.deepEqual(ruleNodeRefs(old,catalog),['node:0/1','node:0/0']);
  const single=withRuleNodeRefs(old,['node:0/1']); assert.deepEqual(ruleNodeRefs(single,catalog),['node:0/1']); assert.equal(single.names,undefined); assert.deepEqual(single.showIf,old.showIf);
});
test('Klickidentität trennt gleich benannte Körper und enthält auswählbare Baugruppen',()=>{
  const root=new THREE.Group(); root.userData.modelPath='model';
  const assembly=new THREE.Group(); Object.assign(assembly.userData,{sourceNodeRef:'node:0',sourceNodeName:'Baugruppe',sourceNodeLabel:'Baugruppe [1]',sourceNodeKind:'group'}); root.add(assembly);
  const parts=[0,1].map(i=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({name:'Lack'})); Object.assign(mesh.userData,{sourceNodeRef:`node:0/${i}`,sourceNodeName:'Volumenkörper 1',sourceNodeLabel:`Baugruppe › Volumenkörper 1 [1.${i+1}]`,sourceNodeKind:'part'});assembly.add(mesh);return mesh;});
  const a=selectionIdentity(parts[0]),b=selectionIdentity(parts[1]); assert.equal(a.name,b.name); assert.notEqual(a.ref,b.ref); assert.equal(a.ancestors.filter(n=>n.kind==='group')[0].ref,'node:0');
  assert.equal(refContains(a.ref,b.ref),false); assert.equal(refContains('node:0',a.ref),true); assert.equal(refContains('node:0/1','node:0/10'),false);
});
test('Web und Ultra erhalten alle eindeutigen Referenzen und die CAD-Hierarchie',async()=>{
  const source=await makeDuplicateNamesGlb(), original=inspectGlb(source), optimized=await optimizeGlb(source);
  const refs = nodes=>nodes.filter(n=>n.ref).map(({ref,name,label,kind})=>({ref,name,label,kind})).sort((a,b)=>a.ref.localeCompare(b.ref));
  assert.equal(original.nodes.filter(n=>n.name==='Volumenkörper 1').length,4);
  for (const variant of Object.values(optimized.variants)) assert.deepEqual(refs(inspectGlb(variant.bytes,{allowCompressed:true}).nodes),refs(original.nodes));
  assert.deepEqual(refs(optimized.report.bauteilMetadaten),refs(original.nodes));
  const meta={nodes:original.nodes,materials:[{name:'Lack'}],animations:[]};
  const model={type:'glb',url:'/media/test/web',nodes:[{refs:['node:0/1'],showIf:[]}],materials:[{name:'Lack',nodeRef:'node:0/1'}]};
  assert.deepEqual(modelIssues(model,meta),[]);
  assert.ok(modelIssues({...model,nodes:[{refs:['node:9']}]},meta).some(i=>i.message.includes('fehlt')));
  assert.ok(modelIssues({...model,materials:[{name:'Lack',nodeRef:'name:abc'}]},meta).length);
});

test('Geteilte Loader-associations beeinflussen die Identität einzelner Mesh-Instanzen nicht',async()=>{
  const catalog=glbNodeCatalog(duplicateJson), objects=catalog.map(()=>new THREE.Group());
  const sameMapping={nodes:1}, parser={getDependency:async(type,index)=>objects[index],associations:new Map(objects.map(o=>[o,sameMapping]))};
  await bindGlbNodeRefs(parser,catalog);assert.equal(objects[2].userData.sourceNodeRef,'node:0/0');assert.equal(objects[1].userData.sourceNodeRef,'node:0/1');assert.notEqual(selectionIdentity(objects[1]).ref,selectionIdentity(objects[2]).ref);
});
