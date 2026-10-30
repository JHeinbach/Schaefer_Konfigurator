/* Inhalt: Grundrissvertrag, gezielte Produktübergabe, private Autosaves und Geräteanmeldungen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { grundrissLesen, GRUNDRISS_BEISPIEL, grundrissPrompt } from '../shared/grundriss-import.js';
import { produktKonfiguration, produktUebernehmen } from '../shared/raum-produkte.js';
import { createGateToken, readGateToken } from '../shared/gate-token.js';
import { typMasse, zusammenfassung, reihen } from '../shared/raumplan.js';
import { startServer, client, unlocked, registerCustomer, registerStaff, strongPw, TEST_ADMIN, TEST_GATE_PASSWORD } from './helpers.mjs';
const copy = o => structuredClone(o);

test('Grundriss: JSON-Vertrag erhält Kontur, Öffnungen, Pfeiler und Druckformat', () => {
  const r = grundrissLesen('```json\n'+JSON.stringify(GRUNDRISS_BEISPIEL)+'\n```');
  assert.equal(r.punkte.length,4); assert.equal(r.oeffnungen[1].bruestung,900);
  assert.equal(r.oeffnungen[0].richtung,'innen'); assert.equal(r.pfeiler[0].t,600);
  assert.deepEqual(r.plan,{papier:'A3',ausrichtung:'quer',massstab:100});
  assert.match(grundrissPrompt(),/keine Maße erfinden/);
  const gebogen=copy(GRUNDRISS_BEISPIEL); gebogen.raum.punkte[1].b=500;
  assert.equal(grundrissLesen(gebogen).punkte[1].b,500);
});
test('Grundriss: falsche Einheiten, Überschneidungen, ungültige Öffnungen und Pfeiler werden abgelehnt', () => {
  const cases=[
    d=>d.einheit='m', d=>d.raum.punkte[1].x='8000',
    d=>d.raum.punkte=[{x:0,y:0},{x:8000,y:6000},{x:8000,y:0},{x:0,y:6000}],
    d=>d.raum.oeffnungen[0].pos=2,
    d=>d.raum.oeffnungen.push({...d.raum.oeffnungen[0],id:'t2'}),
    d=>d.raum.oeffnungen[1].hoehe=2900,
    d=>d.raum.pfeiler[0].x=20000,
    d=>{d.raum.pfeiler[0].form='rund';},
  ];
  for(const change of cases){const d=copy(GRUNDRISS_BEISPIEL);change(d);assert.throws(()=>grundrissLesen(d));}
  assert.throws(()=>grundrissLesen('(()=>alert(1))()'));
});
const rack = (breite=600) => ({produktId:'rack-is1server',bereich:'rack',produktVersion:1,name:'Serverrack',werte:{product:'rack-is1server',model:'is1server',width:breite,he:42},masse:{breite,hoehe:2200,tiefe:1200}});
test('Produktübergabe: nur gewählte Exemplare ändern, Reihe bleibt geschlossen und Original erhalten', () => {
  const type={id:'a',...produktKonfiguration(rack())}, v={typen:[type],elemente:[{id:'eins',typ:'a',x:300,y:0,rot:0},{id:'zwei',typ:'a',x:900,y:0,rot:0},{id:'drei',typ:'a',x:1500,y:0,rot:0}]};
  const neu=produktUebernehmen(v,rack(800),['zwei']);
  assert.deepEqual(v.elemente.map(e=>e.typ),['a',neu.id,'a']);
  assert.deepEqual(v.elemente.map(e=>e.x),[300,1000,1700]);
  assert.equal(type.werte.width,600);assert.equal(typMasse(neu).tiefe,1200);
  assert.equal(reihen(v.elemente,v.typen).length,1);
  const z=zusammenfassung(v.elemente,v.typen);assert.equal(z.spinde,3);assert.equal(z.abteile,0);assert.equal(z.je[1].produktId,'rack-is1server');
  const before=copy(v);assert.throws(()=>produktUebernehmen(v,rack(900),['fehlt']));assert.deepEqual(v,before);
  produktUebernehmen(v,rack(700),v.elemente.map(e=>e.id));assert.equal(new Set(v.elemente.map(e=>e.typ)).size,1);
});
test('Entwicklerzugänge im selben Zeitfenster haben unterschiedliche signierte Kennungen', async () => {
  const a=await createGateToken('test-secret',3),b=await createGateToken('test-secret',3);
  assert.notEqual(a,b);assert.equal((await readGateToken('test-secret',a,3)).abgelaufen,false);
  assert.equal(await readGateToken('wrong',a),null);
});

const srv=await startServer(),B=srv.base;test.after(()=>srv.close());
let alice,bob,admin;
test('Autosaves: Einrichtung zweier Kunden und Verwaltung',async()=>{
  alice=await unlocked(B);bob=await unlocked(B);admin=await unlocked(B);
  for(const [c,name] of [[alice,'Alice'],[bob,'Bob']])assert.equal((await registerCustomer(c,{name,firma:name+' Test',email:name.toLowerCase()+'@draft.example',passwort:strongPw(),einwilligung:true})).status,200);
  const pw=strongPw();await registerStaff(admin,{name:'Draft Admin',email:TEST_ADMIN,passwort:pw});assert.equal((await admin.post('/api/auth/mitarbeiter',{email:TEST_ADMIN,passwort:pw})).status,200);
});
test('Autosaves: Eigentümer, Versionen, unveränderte Vorgangsliste und getrennte fertige Ablage',async()=>{
  const id=randomUUID(),b={productId:'rack-is1server',name:'Rack angefangen',daten:{values:{width:600},quantity:2}};
  assert.equal((await (await unlocked(B)).put('/api/meine/entwuerfe/'+id,b)).status,401);
  let r=await alice.put('/api/meine/entwuerfe/'+id,b);assert.equal(r.status,200,r.text);assert.equal(r.j.item.version,1);
  assert.equal((await bob.get('/api/meine/entwuerfe/'+id)).status,404);
  assert.equal((await bob.put('/api/meine/entwuerfe/'+id,b)).status,404);
  assert.equal((await alice.get('/api/meine/konfigurationen')).j.items.length,0,'Autosave erzeugt keinen Angebotsvorgang');
  r=await alice.put('/api/meine/entwuerfe/'+id,{...b,version:1,daten:{values:{width:800},quantity:3}});assert.equal(r.j.item.version,2);
  assert.equal((await alice.put('/api/meine/entwuerfe/'+id,{...b,version:1})).status,409);
  assert.equal((await alice.get('/api/meine/entwuerfe/'+id)).j.item.daten.values.width,800);
  assert.equal((await alice.get('/api/meine/entwuerfe')).j.items.length,1);
  r=await alice.put('/api/meine/entwuerfe/'+id,{...b,version:2,fertig:true});assert.equal(r.status,200,r.text);
  assert.equal((await alice.get('/api/meine/entwuerfe')).j.items.length,0);
  assert.equal((await alice.put('/api/meine/entwuerfe/'+id,{...b,version:3})).status,409,'Fertige Stände werden nicht wiederbelebt');
  const {q}=await import('../server/lib/db.js');assert.equal((await q.one("SELECT relrowsecurity FROM pg_class WHERE relname='configuration_drafts'")).relrowsecurity,true);
});
test('Raumkonto erhält vollständige Rack-Konfiguration sowie Grundrissmetadaten',async()=>{
  const r=grundrissLesen(GRUNDRISS_BEISPIEL),k=produktKonfiguration(rack());
  const daten={ablage:'angefangen',raum:r,varianten:[{id:'v1',name:'Gemischt',typen:[{id:'rack1',...k}],elemente:[{id:'e1',typ:'rack1',x:2000,y:3000,rot:90}],gang:1200}],aktiv:'v1'};
  const result=await alice.post('/api/raum/projekte',{name:'Rack-Raum',daten});assert.equal(result.status,200,result.text);
  const loaded=(await alice.get('/api/raum/projekte/'+result.j.item.id)).j.item;
  assert.deepEqual(loaded.daten.varianten[0].typen[0].werte,k.werte);
  assert.equal(loaded.daten.varianten[0].typen[0].masse.tiefe,1200);
  assert.equal(loaded.daten.raum.oeffnungen[1].bruestung,900);assert.equal(loaded.daten.raum.plan.papier,'A3');assert.equal(loaded.daten.ablage,'angefangen');
});
test('Gerätelog: Passwortzugang und Kontoanmeldung enthalten Browser, aber keine Zugangsdaten',async()=>{
  const c=client(B),ua='Konfigurationslandschaft-Test/1';
  assert.equal((await c.post('/api/zugang',{passwort:TEST_GATE_PASSWORD},{headers:{'user-agent':ua}})).status,200);
  const events=(await admin.get('/api/intern/protokoll')).j.items;
  const gate=events.find(x=>x.action==='zugang-erteilt'&&x.details.geraet===ua);assert.ok(gate);assert.ok(gate.details.zugang);
  assert.ok(events.some(x=>x.action==='sitzung-gestartet'&&x.object==='Kundenkonto'&&x.details.geraet));
  const serialized=JSON.stringify(events);assert.ok(!serialized.includes(TEST_GATE_PASSWORD));for(const token of c.jar.values())assert.ok(!serialized.includes(token));
});
