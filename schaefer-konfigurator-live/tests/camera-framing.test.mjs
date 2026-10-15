/* =====================================================================
   TESTS – zentrierter Orbit bei frei gewähltem Detailzoom
   Inhalt: Rückführung unabhängig vom Mauszeiger, Blickrichtung und echte Zeit.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomReturnWeight, recenteredPose, elapsedProgress } from '../public/assets/js/camera-framing.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('Herauszoomen aus einem versetzten Detailblick erreicht den Produktmittelpunkt exakt',()=>{
  let pose={position:[2.5,2.2,1],target:[.8,1.6,.3]};const center=[0,1,0];let before=1;
  for(const after of [1.2,1.5,2,2.8,3.5,4]){pose=recenteredPose(pose.position,pose.target,center,zoomReturnWeight(before,after,4));before=after;}
  pose.target.forEach((v,i)=>near(v,center[i]));
});
test('Rückführung ist bei großen und kleinen Radschritten gleich und beim Hineinzoomen aus',()=>{
  const p=[3,2,4],t=[1,1,.5],a=[0,1,0];
  let steps=recenteredPose(p,t,a,zoomReturnWeight(1,2,4));steps=recenteredPose(steps.position,steps.target,a,zoomReturnWeight(2,3,4));
  const once=recenteredPose(p,t,a,zoomReturnWeight(1,3,4));steps.target.forEach((v,i)=>near(v,once.target[i]));
  assert.equal(zoomReturnWeight(2,1,4),0);assert.equal(zoomReturnWeight(5,5.5,4),1);
});
test('Rezentrieren verändert weder Blickrichtung noch Zoomabstand und springt nicht über den Mittelpunkt',()=>{
  const p=[2,3,5],t=[.4,1.5,.2],a=[0,1,0];
  for(const w of [0,.2,.7,1,5]){const n=recenteredPose(p,t,a,w);n.position.forEach((v,i)=>near(v-n.target[i],p[i]-t[i]));}
});
test('Eine lange Bildschirmunterbrechung verlängert die Kamerafahrt nicht',()=>{
  assert.equal(elapsedProgress(100,450,700),.5);assert.equal(elapsedProgress(100,900,700),1);assert.equal(elapsedProgress(100,80,700),0);assert.equal(elapsedProgress(100,100,0),1);
});
