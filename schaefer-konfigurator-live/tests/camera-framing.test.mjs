/* =====================================================================
   TESTS – zentrierter Orbit bei frei gewähltem Detailzoom
   Inhalt: Rückführung unabhängig vom Mauszeiger, Blickrichtung und echte Zeit.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomReturnWeight, recenteredPose, elapsedProgress, dampedStep, createWheelMotion } from '../public/assets/js/camera-framing.js';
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

test('Zoomfeder folgt derselben Zeitkurve bei 30, 60 und 144 Hz',()=>{
  const direct=dampedStep(0,0,120,.3);
  for(const hz of [30,60,144]){let p=0,v=0,t=0;while(t<.3-1e-10){const dt=Math.min(1/hz,.3-t);({position:p,velocity:v}=dampedStep(p,v,120,dt));t+=dt;}near(p,direct.position);near(v,direct.velocity);}
});
test('Ein Radimpuls läuft weich an, bleibt monoton und erreicht exakt seinen Gesamtweg',()=>{
  const m=createWheelMotion();m.push(120,0);let total=0,largest=0;
  for(let t=1000/60;t<1200;t+=1000/60){const d=m.sample(t);assert.ok(d>=-1e-9);if(t<17)assert.ok(d<120*.15);largest=Math.max(largest,d);total+=d;}
  near(total,120);assert.ok(largest<120*.2);assert.equal(m.active,false);
});
test('Kleine Trackpad-Impulse werden gesammelt; ein neuer Richtungswunsch stoppt den alten Nachlauf',()=>{
  const m=createWheelMotion();for(let t=0;t<80;t+=8){m.push(2,t);m.sample(t);}
  m.sample(80);m.push(-20,80);assert.ok(m.sample(96)<0);m.reset();assert.equal(m.active,false);assert.equal(m.sample(100),0);
});
test('Reduzierte Bewegung übernimmt den vollständigen Zoom ohne Nachlauf',()=>{
  const m=createWheelMotion();m.push(-120,0);assert.equal(m.sample(16,true),-120);assert.equal(m.active,false);
});
