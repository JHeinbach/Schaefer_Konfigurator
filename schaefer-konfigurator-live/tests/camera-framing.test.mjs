/* =====================================================================
   TESTS – freier Blickpunkt, zentrierter Zoom und unterbrechbare Fahrten
   Inhalt: Blickrichtung, Zentrierung, Anschlussgeschwindigkeit und echte Zeit.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { recenteredPose, elapsedProgress, dampedStep, createWheelMotion, sampleCameraPath, nearestAngle } from '../public/assets/js/camera-framing.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('Zentrierung erreicht in beiden Zoomrichtungen denselben Produktmittelpunkt',()=>{
  const center=[0,1,0],target=[.8,1.6,.3],position=[2.5,2.2,1];
  for(const scale of [.5,2]){
    const p=position.map((v,i)=>target[i]+(v-target[i])*scale);
    const pose=recenteredPose(p,target,center,1);
    pose.target.forEach((v,i)=>near(v,center[i]));
    pose.position.forEach((v,i)=>near(v-pose.target[i],(position[i]-target[i])*scale));
  }
});
test('Eine begonnene Zentrierung endet ohne abhängig von der Bildrate oder Radschrittweite zu driften',()=>{
  for(const hz of [30,60,144]){
    let pose={position:[2.5,2.2,1],target:[.8,1.6,.3]},prev=0;
    for(let i=1;i<=hz;i++){const t=i/hz,k=t*t*(3-2*t);pose=recenteredPose(pose.position,pose.target,[0,1,0],(k-prev)/Math.max(1e-6,1-prev));prev=k;}
    pose.target.forEach((v,i)=>near(v,[0,1,0][i]));
  }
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

test('Kamerafahrt startet und endet ohne Geschwindigkeit; ruhiger Flug bleibt monoton',()=>{
  const a=[0,1,Math.log(5),0,1,0],b=[1,1.2,Math.log(2),.3,.8,0];
  assert.deepEqual(sampleCameraPath(a,b,[],0,.8).position,a);
  const end=sampleCameraPath(a,b,[],1,.8);end.position.forEach((v,i)=>near(v,b[i]));end.velocity.forEach(v=>near(v,0));
  let prev=a;for(let i=1;i<=100;i++){const p=sampleCameraPath(a,b,[],i/100,.8).position;p.forEach((v,j)=>assert.ok((v-prev[j])*(b[j]-a[j])>=-1e-12));prev=p;}
});
test('Schnelle neue Auswahl übernimmt Position und Geschwindigkeit einer laufenden Kamerafahrt',()=>{
  const a=[0,1,1.6,0,1,0],b=[1,1.3,.7,.3,.8,0],c=[-.4,.8,1.4,0,1,0];
  const mid=sampleCameraPath(a,b,[],.4,.8),next=sampleCameraPath(mid.position,c,mid.velocity,0,.7);
  next.position.forEach((v,i)=>near(v,mid.position[i]));next.velocity.forEach((v,i)=>near(v,mid.velocity[i]));
  const e=1e-7,after=sampleCameraPath(mid.position,c,mid.velocity,e,.7);
  after.position.forEach((v,i)=>assert.ok(Math.abs((v-mid.position[i])/(e*.7)-mid.velocity[i])<1e-5));
  sampleCameraPath(mid.position,c,mid.velocity,1,.7).position.forEach((v,i)=>near(v,c[i]));
});
test('Seitenwechsel an der Winkelgrenze nimmt den kurzen Weg, ohne durch das Modell zu fahren',()=>{
  const rad=d=>d*Math.PI/180,from=rad(179),to=nearestAngle(from,rad(-179));near(to-from,rad(2));
  for(const t of [0,.25,.5,.75,1]){const pose=sampleCameraPath([from,1,Math.log(4)],[to,1,Math.log(2)],[],t,1).position;assert.ok(Math.exp(pose[2])>=2-1e-9);assert.ok(Math.exp(pose[2])<=4+1e-9);}
});
