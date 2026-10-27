import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { modelIssues, motionValue } from '../shared/model-contract.js';
import { attachJoint } from '../public/assets/js/builders/model-bindings.js';
test('Named geometry bindings must exist and be unambiguous',()=>{
  const m={type:'glb',url:'/media/test',nodes:[{name:'Tuer'}]};
  assert.equal(modelIssues(m,{nodes:[{name:'Tuer'}],materials:[],animations:[]}).length,0);
  assert.equal(modelIssues(m,{nodes:[],materials:[],animations:[]}).length,1);
  assert.equal(modelIssues(m,{nodes:[{name:'Tuer'},{name:'Tuer'}],materials:[],animations:[]}).length,1);
});
test('Motion limits and units are clamped',()=>{
  const m={from:0,to:110};assert.equal(motionValue(m,-1),0);assert.equal(motionValue(m,1.5),110);assert.equal(motionValue(m,0.5),55);
});
test('Joint preserves rest geometry, rotates around real pivot and travels on local axis',()=>{
  const root=new THREE.Group(), n=new THREE.Group();n.position.set(2,3,4);n.rotation.y=0.5;root.add(n);
  const child=new THREE.Object3D();child.position.set(0.3,0.2,0.1);n.add(child);root.updateMatrixWorld(true);
  const before=child.getWorldPosition(new THREE.Vector3());
  const j=attachJoint(n,{id:'door',label:'Tür',type:'rotate',axis:'y',from:0,to:110,pivot:[100,0,0]},THREE);j.set(0);root.updateMatrixWorld(true);
  assert.ok(before.distanceTo(child.getWorldPosition(new THREE.Vector3()))<1e-10);
  j.set(1);root.updateMatrixWorld(true);assert.ok(before.distanceTo(child.getWorldPosition(new THREE.Vector3()))>0.05);
  const slideRoot=new THREE.Group(),slide=new THREE.Group();slideRoot.add(slide);
  const s=attachJoint(slide,{id:'slide',type:'translate',axis:'z',from:0,to:450,pivot:[0,0,0]},THREE);s.set(1);slideRoot.updateMatrixWorld(true);
  assert.equal(slide.getWorldPosition(new THREE.Vector3()).z,0.45);
});
test('Millimetre GLB scale preserves 450 mm slide travel',()=>{
 const root=new THREE.Group(),node=new THREE.Group();root.scale.setScalar(.001);root.add(node);
 const joint=attachJoint(node,{id:'hub',kind:'height',type:'translate',axis:'y',from:0,to:450,pivot:[0,0,0]},THREE,1000);joint.set(1);root.updateMatrixWorld(true);
 assert.ok(Math.abs(node.getWorldPosition(new THREE.Vector3()).y-.45)<1e-10);
 assert.equal(joint.door,false);assert.equal(joint.openWithView,false);
});
