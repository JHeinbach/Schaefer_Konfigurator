/* =====================================================================
   SCHÄFER Konfigurator Live – Titelbild der Produktübersicht (Migration 0010)
   ---------------------------------------------------------------------
   Inhalt
     1. Setzen: hochgeladenes Bild wird sofort Bild der Kachel im Kundenkatalog, ohne neue Version
     2. Herkunft: automatisch gerendert oder gewählt – sichtbar für den Mitarbeiterbereich
     3. Schutz: nur Medienadressen, nur mit Recht „produkte“, Gäste ohne Zugriff
     4. Rack-Bereich: Titelbild gilt ebenso für Rack-Produkte
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

const staff = await unlocked(B);
const pw = strongPw();
assert.equal((await registerStaff(staff, { name: 'Titelbild Verwaltung', email: TEST_ADMIN, passwort: pw })).status, 200);
assert.equal((await staff.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
// Titelbild-Tests nutzen die generierten Beispielprodukte (Schalter „Datenquelle“)
assert.equal((await staff.put('/api/intern/kundensicht', { datenquelle: 'generiert' })).status, 200);

// Kleinstes gültiges PNG (1 × 1 Pixel, transparent)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
async function uploadImage(name) {
  const r = await staff.post(`/api/intern/medien?name=${name}`, PNG, { headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(r.status, 200, r.text);
  return r.j.item.url;
}

/* 1. und 2. */
test('Titelbild gilt sofort im Katalog, ohne neue Version; Herkunft wird gemeldet', async () => {
  const before = (await staff.get('/api/intern/produkte/spind')).j;
  const url = await uploadImage('titel-spind.png');
  assert.match(url, /^\/media\/[A-Za-z0-9_-]+\/bild$/);
  const r = await staff.put('/api/intern/produkte/spind/titelbild', { url, auto: true, v: 2 });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.j.cover, { url, auto: true, v: 2 });
  const kunde = await unlocked(B);
  const item = (await kunde.get('/api/katalog')).j.items.find(i => i.id === 'spind');
  // Ein automatisches 3D-Bild verdrängt kein echtes Produktbild (shared/produktfotos.js): der Spind hat eigene Produktbilder
  assert.equal(item.image, '/assets/produkte/spind.jpg');
  assert.equal(item.imageArt, 'produktbild');
  const after = (await staff.get('/api/intern/produkte/spind')).j;
  assert.deepEqual(after.product.cover, { url, auto: true, v: 2 }, 'Fassung des automatischen Bildes bleibt erhalten (ältere werden neu erstellt)');
  assert.equal(after.product.publishedVersion, before.product.publishedVersion);
  assert.equal(after.revision, before.revision);
  // Gewählte Ansicht ersetzt das automatische Bild
  const chosen = await uploadImage('titel-spind-wahl.png');
  assert.equal((await staff.put('/api/intern/produkte/spind/titelbild', { url: chosen })).j.cover.auto, false);
  assert.equal((await kunde.get('/api/katalog')).j.items.find(i => i.id === 'spind').image, chosen);
});

/* 3. */
test('Nur Medienadressen und nur für Mitarbeitende mit Produktrecht', async () => {
  for (const url of ['https://example.com/x.png', '/media/../../etc/bild', 'javascript:alert(1)', 42]) {
    const r = await staff.put('/api/intern/produkte/spind/titelbild', { url });
    assert.equal(r.status, 400, String(url));
    assert.equal(r.j.code, 'titelbild_ungueltig');
  }
  assert.equal((await staff.put('/api/intern/produkte/gibt-es-nicht/titelbild', { url: null })).status, 404);
  const gast = await unlocked(B);
  assert.equal((await gast.put('/api/intern/produkte/spind/titelbild', { url: null })).status, 401);
  const fremd = client(B);
  assert.notEqual((await fremd.put('/api/intern/produkte/spind/titelbild', { url: null })).status, 200);
});

/* 4. */
test('Rack-Produkte bekommen ihr Titelbild ebenso', async () => {
  const url = await uploadImage('titel-rack.png');
  const r = await staff.put('/api/intern/produkte/rack-nt/titelbild', { url, auto: true }, { headers: { 'X-Bereich': 'rack' } });
  assert.equal(r.status, 200, r.text);
  const item = (await staff.get('/api/katalog', { headers: { 'X-Bereich': 'rack' } })).j.items.find(i => i.id === 'rack-nt');
  // Automatisches Bild: das echte Studiofoto des Grundmodells bleibt sichtbar
  assert.equal(item.image, '/assets/img/fotos/rack-nt.webp');
  assert.equal(item.imageArt, 'foto');
  // Bewusst gewählte Ansicht ersetzt auch das Foto
  const gewaehlt = await uploadImage('titel-rack-wahl.png');
  assert.equal((await staff.put('/api/intern/produkte/rack-nt/titelbild', { url: gewaehlt }, { headers: { 'X-Bereich': 'rack' } })).status, 200);
  assert.equal((await staff.get('/api/katalog', { headers: { 'X-Bereich': 'rack' } })).j.items.find(i => i.id === 'rack-nt').image, gewaehlt);
});
