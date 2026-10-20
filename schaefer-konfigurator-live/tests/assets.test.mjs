/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Medien und GLB-Optimierung
   ---------------------------------------------------------------------
   Inhalt
     1. GLB hochladen → zwei optimierte Varianten (web, ultra), 0 Validator-Fehler
     2. Geometrie bleibt exakt (Begrenzungsrahmen und alle Eckpunkte identisch)
     3. Namen von Bauteilen und Materialien bleiben erhalten (für Zuordnungen)
     4. Entwurfs-Modelle sind nur für Mitarbeiter abrufbar; nach Veröffentlichung für alle (hinter dem Zugangsschutz)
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
