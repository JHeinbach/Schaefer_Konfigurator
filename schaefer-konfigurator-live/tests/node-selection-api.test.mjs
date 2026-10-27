/* =====================================================================
   Speicherung eindeutiger CAD-Zuordnungen
   Inhalt
     1. Doppelte Namen blockieren einzeln referenzierte Teile und Materialbereiche nicht
     2. Bereits vorhandene Uploads ohne Referenzen im Bericht bleiben nutzbar
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, TEST_ADMIN, strongPw, registerStaff } from './helpers.mjs';
import { makeDuplicateNamesGlb } from './fixtures.mjs';
import { q } from '../server/lib/db.js';
const srv=await startServer(); test.after(()=>srv.close());
const admin=await unlocked(srv.base),pw=strongPw(); await registerStaff(admin,{name:'Admin',email:TEST_ADMIN,passwort:pw}); await admin.post('/api/auth/mitarbeiter',{email:TEST_ADMIN,passwort:pw});
let asset, id, definition;
test('Individuelle Regel und Materialbereich trotz doppelter CAD-Namen speichern und laden',async()=>{
  const upload=await admin.post('/api/intern/medien?name=duplikate.glb',await makeDuplicateNamesGlb()); assert.equal(upload.status,200);asset=upload.j.item;
  const created=await admin.post('/api/intern/produkte',{name:'Einzelne CAD-Teile',vorlage:'spind'});id=created.j.id;
  const before=(await admin.get(`/api/intern/produkte/${id}`)).j;definition=before.definition;
  definition.model={type:'glb',url:asset.url,assetId:asset.id,nodes:[{refs:['node:0/1'],showIf:[]}],materials:[{name:'Lack',nodeRef:'node:0/1',colorFrom:'3000'}]};
  const r=await admin.put(`/api/intern/produkte/${id}`,{definition,expectedRevision:before.revision});assert.equal(r.status,200,r.text);assert.equal(r.j.issues.filter(i=>i.area==='Darstellung'&&i.level==='fehler').length,0);
  assert.deepEqual((await admin.get(`/api/intern/produkte/${id}`)).j.definition.model.nodes[0].refs,['node:0/1']);
});
test('Älterer Upload ohne Referenzen im Bericht wird anhand seiner vorhandenen Web-Datei geprüft',async()=>{
  const legacy=structuredClone(asset.report);legacy.bauteilMetadaten=legacy.bauteilMetadaten.map(({ref,label,kind,parentRef,...node})=>node);
  await q.run('UPDATE assets SET report=$1 WHERE id=$2',JSON.stringify(legacy),asset.id);
  const r=await admin.get(`/api/intern/produkte/${id}`);assert.equal(r.status,200,r.text);assert.equal(r.j.issues.filter(i=>i.area==='Darstellung'&&i.level==='fehler').length,0);
  const bad=structuredClone(r.j.definition);bad.model.nodes[0].refs=['node:999'];
  const saved=await admin.put(`/api/intern/produkte/${id}`,{definition:bad,expectedRevision:r.j.revision}); assert.equal(saved.status,200); assert.ok(saved.j.issues.some(i=>i.message.includes('node:999')&&i.message.includes('fehlt')));
});

test('Baugruppen und Buttons werden ohne Speicherung geprüft und als Entwurf unverändert wieder geladen', async () => {
  const before = (await admin.get(`/api/intern/produkte/${id}`)).j;
  const def = structuredClone(definition);
  def.model.assemblies = [{ id: 'tuer', label: 'Tür mit Schloss', refs: ['node:0/1'] }];
  def.model.movements = [{ id: 'oeffnen', label: 'Tür öffnen', assembly: 'tuer', kind: 'door', type: 'rotate', axis: 'y', to: 90, pivot: [0, 0, 0] }];
  def.model.buttons = [{ id: 'tuerbutton', label: 'Tür', assembly: 'tuer', animation: 'oeffnen' }];
  const checked = await admin.post(`/api/intern/produkte/${id}/testen`, { definition: def });
  assert.equal(checked.status, 200, checked.text); assert.equal(checked.j.modellBefunde.filter(i => i.level === 'fehler').length, 0);
  assert.equal((await admin.get(`/api/intern/produkte/${id}`)).j.revision, before.revision, 'Prüfen darf keinen Entwurf speichern');
  const invalid = structuredClone(def); invalid.model.assemblies[0].refs = ['node:999'];
  const bad = await admin.post(`/api/intern/produkte/${id}/testen`, { definition: invalid });
  assert.ok(bad.j.modellBefunde.some(i => i.message.includes('node:999')));
  const saved = await admin.put(`/api/intern/produkte/${id}`, { definition: def, expectedRevision: before.revision });
  assert.equal(saved.status, 200, saved.text); assert.equal(saved.j.issues.filter(i => i.area === 'Darstellung' && i.level === 'fehler').length, 0);
  const loaded = (await admin.get(`/api/intern/produkte/${id}`)).j.definition;
  for (const key of ['assemblies', 'buttons', 'movements', 'materials', 'nodes']) assert.deepEqual(loaded.model[key], def.model[key]);
});
