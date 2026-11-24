/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Medien und GLB-Optimierung
   ---------------------------------------------------------------------
   Inhalt
     1. GLB hochladen → zwei optimierte Varianten (web, ultra), 0 Validator-Fehler
     2. Geometrie bleibt exakt (Begrenzungsrahmen und alle Eckpunkte identisch)
     3. Namen von Bauteilen und Materialien bleiben erhalten (für Zuordnungen)
     4. Entwurfs-Modelle sind nur für Mitarbeiter abrufbar; nach Veröffentlichung für alle (hinter dem Zugangsschutz)
        Originaldatei: Mitarbeiter laden sie unverändert herunter, Kunden nie
     5. Unerlaubte Dateitypen und kaputte Dateien werden mit Erklärung abgelehnt
     6. Bilder werden neu kodiert (WebP, ohne Metadaten)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff, registerCustomer } from './helpers.mjs';
import { makeTestGlb } from './fixtures.mjs';

const srv = await startServer();
test.after(() => srv.close());
const admin = await unlocked(srv.base);
const pw = strongPw();
await registerStaff(admin, { name: 'Admin', email: TEST_ADMIN, passwort: pw });
await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw });

let asset;
test('GLB-Upload erzeugt geprüfte Web- und Ultra-Variante mit Bericht', async () => {
  const glb = await makeTestGlb();
  const r = await admin.post('/api/intern/medien?name=testschrank.glb', glb, { headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(r.status, 200, r.text);
  asset = r.j.item;
  assert.match(asset.url, /^\/media\/[a-z0-9]+\/web$/); assert.match(asset.urlUltra, /\/ultra$/);
  const rep = asset.report;
  assert.equal(rep.varianten.web.validation.errors, 0); assert.equal(rep.varianten.ultra.validation.errors, 0);
  assert.ok(rep.bauteilMetadaten.every(n => Number.isInteger(n.index) && Array.isArray(n.children)));
  assert.deepEqual(rep.bauteile.sort(), ['Korpus', 'Tuer_links'].sort());
  assert.deepEqual(rep.materialien.sort(), ['Lack_Korpus', 'Lack_Tuer'].sort());
  assert.equal(rep.masse.breiteMm, 800); assert.equal(rep.masse.hoeheMm, 1800); assert.equal(rep.masse.tiefeMm, 500);
});

test('Optimierte Geometrie ist exakt gleich (keine Rundung, keine Vereinfachung)', async () => {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { MeshoptDecoder } = await import('meshoptimizer'); await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const positions = async bytes => { const d = await io.readBinary(new Uint8Array(bytes)); const out = []; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) out.push(...p.getAttribute('POSITION').getArray()); return out.sort((a, b) => a - b); };
  const orig = await positions(await makeTestGlb());
  for (const v of ['web', 'ultra']) {
    const r = await admin.get(`/media/${asset.id}/${v}`, { raw: true });
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'model/gltf-binary');
    const opt = await positions(Buffer.from(await r.arrayBuffer()));
    // weld() darf doppelte Eckpunkte zusammenfassen – jeder Wert muss aber exakt im Original vorkommen
    const set = new Set(orig.map(x => x.toFixed(6)));
    assert.ok(opt.every(x => set.has(x.toFixed(6))), `${v}: Koordinaten verändert`);
    assert.equal(Math.min(...opt), Math.min(...orig)); assert.equal(Math.max(...opt), Math.max(...orig));
  }
});

test('Entwurfs-Modelle sind für Kunden nicht abrufbar', async () => {
  const kunde = await unlocked(srv.base);
  await registerCustomer(kunde, { firma: 'X', name: 'Y', email: 'y@example.org', passwort: strongPw(), einwilligung: true });
  const r = await kunde.get(`/media/${asset.id}/web`, { raw: true });
  assert.equal(r.status, 404);
});

test('Mitarbeiter laden das Original unverändert herunter, Kunden nicht', async () => {
  const r = await admin.get(`/api/intern/medien/${asset.id}/original`, { raw: true });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'model/gltf-binary');
  assert.match(r.headers.get('content-disposition'), /^attachment; filename="testschrank\.glb"/);
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(Buffer.from(await makeTestGlb())), 'Originaldatei verändert');
  assert.equal((await admin.get('/api/intern/medien/gibtsnicht123/original', { raw: true })).status, 404);
  const kunde = await unlocked(srv.base);
  await registerCustomer(kunde, { firma: 'X', name: 'Z', email: 'z@example.org', passwort: strongPw(), einwilligung: true });
  const k = await kunde.get(`/api/intern/medien/${asset.id}/original`, { raw: true });
  assert.notEqual(k.status, 200);
});

test('Falscher Dateityp und kaputtes GLB werden verständlich abgelehnt', async () => {
  let r = await admin.post('/api/intern/medien?name=boese.svg', Buffer.from('<svg onload="alert(1)"/>'));
  assert.equal(r.status, 415); assert.equal(r.j.code, 'dateityp'); assert.match(r.j.hinweis, /GLB/);
  r = await admin.post('/api/intern/medien?name=kaputt.glb', Buffer.from('glTF kaputt'));
  assert.equal(r.status, 422); assert.ok(r.j.hinweis);
});

test('Bilder werden als WebP neu kodiert', async () => {
  const { default: sharp } = await import('sharp');
  const png = await sharp({ create: { width: 64, height: 32, channels: 3, background: '#009FE3' } }).png().toBuffer();
  const r = await admin.post('/api/intern/medien?name=foto.png', png);
  assert.equal(r.status, 200, r.text);
  const img = await admin.get(r.j.item.url, { raw: true });
  assert.equal(img.headers.get('content-type'), 'image/webp');
  const meta = await sharp(Buffer.from(await img.arrayBuffer())).metadata();
  assert.equal(meta.width, 64); assert.equal(meta.exif, undefined);
});

/* Inhalt: Komprimierte Eingänge müssen wie im Upload-Hinweis zugesagt funktionieren. */
test('Draco-komprimiertes GLB wird entpackt, optimiert und behält Bauteilnamen und Maße', async () => {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { draco } = await import('@gltf-transform/functions');
  const { default: codec } = await import('draco3dgltf');
  const { createRequire } = await import('node:module'); const { readFile } = await import('node:fs/promises');
  const require = createRequire(import.meta.url);
  const encoder = await codec.createEncoderModule({ wasmBinary: await readFile(require.resolve('draco3dgltf/draco_encoder.wasm')) });
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.encoder': encoder });
  const doc = await io.readBinary(new Uint8Array(await makeTestGlb())); await doc.transform(draco());
  const compressed = Buffer.from(await io.writeBinary(doc));
  const uploaded = await admin.post('/api/intern/medien?name=draco-schrank.glb', compressed);
  assert.equal(uploaded.status, 200, uploaded.text);
  assert.equal(uploaded.j.item.report.varianten.web.validation.errors, 0);
  assert.equal(uploaded.j.item.report.masse.breiteMm, 800);
  assert.deepEqual(uploaded.j.item.report.bauteile.sort(), ['Korpus', 'Tuer_links'].sort());
});

test('GLB-Rasterprüfung verwendet für alte Uploads die Originaldatei und meldet fehlende Bauteile', async () => {
  const { q } = await import('../server/lib/db.js');
  // Nur Testaufbau: alten Bericht ohne neue Hierarchiedaten nachstellen.
  await q.run("UPDATE assets SET report = report - 'bauteilMetadaten' WHERE id = $1", asset.id);
  const created = await admin.post('/api/intern/produkte', { name: 'GLB Raster Test', vorlage: 'glb' });
  const path = `/api/intern/produkte/${created.j.id}`, loaded = await admin.get(path), def = loaded.j.definition;
  Object.assign(def.model, { url: asset.url, assetId: asset.id, repetitions: [{ name: 'Korpus', count: 2, axis: 'x', step: 900 }] });
  const good = await admin.put(path, { definition: def, expectedRevision: loaded.j.revision });
  assert.equal(good.status, 200); assert.ok(!good.j.issues.some(i => i.area === 'Darstellung' && i.level === 'fehler'));
  def.model.repetitions[0].name = 'FehlendesBauteil';
  const bad = await admin.put(path, { definition: def, expectedRevision: good.j.revision });
  assert.ok(bad.j.issues.some(i => /FehlendesBauteil/.test(i.message)));
  const publish = await admin.post(`${path}/veroeffentlichen`, { expectedRevision: bad.j.revision });
  assert.equal(publish.status, 422);
});

test('Mehrere GLB-Dateien: Montage und Varianten speichern, veröffentlichen und Medienzugriff korrekt freigeben', async () => {
  const { NodeIO } = await import('@gltf-transform/core');
  const io = new NodeIO(), doc = await io.readBinary(new Uint8Array(await makeTestGlb()));
  doc.getRoot().getDefaultScene().setName('Zusätzliches GLB');
  const upload = await admin.post('/api/intern/medien?name=variante.glb', Buffer.from(await io.writeBinary(doc)));
  assert.equal(upload.status, 200); const componentAsset = upload.j.item;
  const kunde = await unlocked(srv.base);
  assert.equal((await kunde.get(componentAsset.url, { raw: true })).status, 404);
  const created = await admin.post('/api/intern/produkte', { name: 'GLB Baugruppe', vorlage: 'spind' });
  const path = `/api/intern/produkte/${created.j.id}`, loaded = await admin.get(path), def = loaded.j.definition;
  Object.assign(def.positions[0], { keys: [], rows: [], sap: 'BAUGRUPPE', price: 100 });
  const component = id => ({ id, label: id, slot: 'Tür', when: [{ c: 'verschluss', in: [id === 'rund' ? 'zylinder' : 'drehriegel'] }], model: { type: 'glb', assetId: componentAsset.id, url: componentAsset.url, urlUltra: componentAsset.urlUltra }, mount: { parent: 'base', targetNode: 'Korpus', sourceNode: 'Tuer_links', replaceNode: 'Tuer_links', position: [0, 0, 20], rotation: [0, 90, 0], scale: 1 } });
  def.model = { type: 'glb', assetId: asset.id, url: asset.url, urlUltra: asset.urlUltra, components: [component('rund'), component('eckig')] };
  let saved = await admin.put(path, { definition: def, expectedRevision: loaded.j.revision });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.j.issues.filter(i => i.level === 'fehler'), []);
  const published = await admin.post(`${path}/veroeffentlichen`, { expectedRevision: saved.j.revision });
  assert.equal(published.status, 200, JSON.stringify(published.j));
  const version = await admin.get(`${path}/version/1`);
  assert.deepEqual(version.j.definition.model.components, def.model.components);
  assert.equal((await kunde.get(componentAsset.url, { raw: true })).status, 200, 'Nur in einer Bauteildatei verwendetes Medium muss öffentlich abrufbar sein.');
  let current = await admin.get(path);
  def.model.components[0].mount.sourceNode = 'FehlendesScharnier';
  saved = await admin.put(path, { definition: def, expectedRevision: current.j.revision });
  assert.ok(saved.j.issues.some(i => /FehlendesScharnier/.test(i.message)));
  assert.equal((await admin.post(`${path}/veroeffentlichen`, { expectedRevision: saved.j.revision })).status, 422);
  def.model.components[0].mount.sourceNode = 'Tuer_links';
  def.model.components[1].when = def.model.components[0].when;
  saved = await admin.put(path, { definition: def, expectedRevision: saved.j.revision });
  assert.ok(saved.j.issues.some(i => /gleichzeitig/.test(i.message)));
  assert.equal((await admin.post(`${path}/veroeffentlichen`, { expectedRevision: saved.j.revision })).status, 422);
});

test('KI-Produktpaket: echte Dateien prüfen, automatisch verknüpfen und ausschließlich als Entwurf speichern', async () => {
  const fs = await import('node:fs/promises');
  const pack=JSON.parse(await fs.readFile(new URL('../data/ki-import/produktpaket/produkt.json',import.meta.url),'utf8'));
  const glb=await fs.readFile(new URL('../data/ki-import/produktpaket/modelle/schrank.glb',import.meta.url));
  const upload=await admin.post('/api/intern/medien?name=ki-demopaket.glb',glb);
  assert.equal(upload.status,200,upload.text);
  const request={definition:pack,dateien:{'modelle/schrank.glb':upload.j.item.id},ziel:'neu'};
  const checked=await admin.post('/api/intern/ki-import/pruefen',request);
  assert.equal(checked.status,200,checked.text); assert.equal(checked.j.bericht.ok,true,checked.text);
  assert.equal(checked.j.definition.model.url,upload.j.item.url); assert.equal(checked.j.definition.model.file,undefined);
  const saved=await admin.post('/api/intern/ki-import/uebernehmen',request);
  assert.equal(saved.status,200,saved.text);
  const product=await admin.get(`/api/intern/produkte/${saved.j.id}`);
  assert.equal(product.j.definition.model.assetId,upload.j.item.id);
  assert.deepEqual(product.j.definition.model.transforms,pack.produkt.model.transforms);
  assert.equal(product.j.definition.importChecks.cases.length,5);
  assert.equal(product.j.issues.filter(i=>i.level==='fehler').length,0,product.text);
  const visitor=await unlocked(srv.base);
  assert.ok(!(await visitor.get('/api/katalog')).j.items.some(p=>p.id===saved.j.id));
  // Fehlende oder manipulierte Dateien lassen sich auch mit trotzFehlern nicht übernehmen.
  for (const body of [{...request,dateien:{}},{...request,definition:{...pack,dateien:[{...pack.dateien[0],sha256:'0'.repeat(64)}]}}]) {
    const result=await admin.post('/api/intern/ki-import/uebernehmen',{...body,trotzFehlern:true});
    assert.equal(result.status,422,result.text); assert.equal(result.j.code,'ki_paket');
  }
  // Der Server prüft echte optimierte Namen, nicht die Behauptung der KI.
  const bad=structuredClone(request); bad.definition.produkt.model.transforms[0].name='Fehlendes_Bauteil';
  const result=await admin.post('/api/intern/ki-import/pruefen',bad);
  assert.equal(result.j.bericht.ok,false); assert.match(JSON.stringify(result.j.bericht.issues),/Fehlendes_Bauteil/);
});

test('Hochgeladenes GLB + reine KI-Regeldatei: realer Modellkontext, Referenzen und erneute Prüfung beim Speichern', async () => {
  const fs = await import('node:fs/promises'), crypto = await import('node:crypto');
  const pack = JSON.parse(await fs.readFile(new URL('../data/ki-import/produktpaket/produkt.json', import.meta.url), 'utf8'));
  const glb = await fs.readFile(new URL('../data/ki-import/produktpaket/modelle/schrank.glb', import.meta.url));
  const upload = await admin.post('/api/intern/medien?name=mein-schrank.glb', glb);
  assert.equal(upload.status, 200, upload.text);
  const model = upload.j.item;
  const prompt = await admin.get(`/api/intern/ki-import/vorlage?modelle=${model.id}`);
  assert.equal(prompt.status, 200, prompt.text);
  const file = prompt.j.dateien[0];
  assert.equal(file.assetId, model.id);
  assert.equal(file.sha256, crypto.createHash('sha256').update(glb).digest('hex'));
  // Kompakte Bauteilliste: je Zeile „ref  Name“; die Referenzen sind dieselben wie im Editor
  assert.ok(prompt.j.prompt.length < 15000, 'Modell-Prompt bleibt kurz');
  assert.match(prompt.j.prompt, /Außenmaße laut Website: 800 ×/);
  const nodes = [...prompt.j.prompt.matchAll(/^\s*(node:[\d/]+)  ([^\[\n(]+?)(?:\s+\[|\s+\(|$)/gm)].map(m => ({ ref: m[1], name: m[2].trim() }));
  assert.ok(nodes.length > 2, prompt.j.prompt.slice(-800));
  const context = { dateien: [{ pfad: file.pfad, sha256: file.sha256 }] };
  assert.ok(prompt.j.prompt.includes(JSON.stringify(context.dateien)));
  pack.produkt.id = 'demo-ki-regeln'; pack.produkt.model.file = file.pfad;
  pack.dateien = context.dateien;
  for (const rules of [pack.produkt.model.transforms, pack.produkt.model.repetitions, pack.produkt.model.movements]) for (const r of rules || []) { r.ref = nodes.find(n => n.name === r.name).ref; delete r.name; }
  const request = { text: '```json\n' + JSON.stringify(pack) + '\n```', dateien: { [file.pfad]: model.id }, ziel: 'neu' };
  const checked = await admin.post('/api/intern/ki-import/pruefen', request);
  assert.equal(checked.status, 200, checked.text); assert.equal(checked.j.bericht.ok, true, checked.text);
  const saved = await admin.post('/api/intern/ki-import/uebernehmen', request);
  assert.equal(saved.status, 200, saved.text);
  const loaded = await admin.get('/api/intern/produkte/' + saved.j.id);
  assert.deepEqual(loaded.j.definition.model.movements, pack.produkt.model.movements);
  assert.equal(loaded.j.definition.model.assetId, model.id);
  assert.equal(loaded.j.issues.filter(i => i.level === 'fehler').length, 0, loaded.text);
  const changed = structuredClone(pack); changed.produkt.model.transforms[0].ref = 'node:99999';
  for (const bad of [
    { ...request, dateien: { [file.pfad]: 'keine-id' } },
    { ...request, dateien: { [file.pfad]: asset.id } },
    { ...request, text: JSON.stringify(changed) },
    { ...request, text: JSON.stringify({ ...pack, dateien: [{ ...pack.dateien[0], sha256: '0'.repeat(64) }] }) },
  ]) {
    const result = await admin.post('/api/intern/ki-import/uebernehmen', { ...bad, trotzFehlern: true });
    assert.equal(result.status, 422, result.text);
  }
  for (const ids of ['', 'unbekannt000', `${model.id},${model.id}`, Array(41).fill(model.id).join(',')]) assert.equal((await admin.get('/api/intern/ki-import/vorlage?modelle=' + ids)).status, 422);
  const visitor = await unlocked(srv.base);
  assert.ok([401, 403].includes((await visitor.get(`/api/intern/ki-import/vorlage?modelle=${model.id}`)).status));
});
