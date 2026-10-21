/* =====================================================================
   Farben und Texturen – Schnittstellenregression
   Inhalt
     1. Ausgangsbestand, Rechte, RGB-Änderung und neue Oberflächen
     2. Ungültige Eingaben, konkurrierende Änderungen, Löschen und Reaktivieren
     3. Texturbilder über geprüften Medienupload, Protokoll und Laufzeitbestand
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { startServer, unlocked, client, TEST_ADMIN, strongPw, registerStaff } from './helpers.mjs';
import { applySurfaceLibrary, COLORS, TEXTURES, DEFAULT_TEXTURES, surfaceOptions } from '../shared/surface-library.js';
const srv = await startServer();
test.after(() => srv.close());
let admin, viewer;
const path = (kind,id) => `/api/intern/oberflaechen/${kind}/${id}`;
const color = { name: 'Testfarbe', rgb: [12,34,56], metallic: false, expectedRevision: 0, isNew: true };
const wood = { ...DEFAULT_TEXTURES.buche, name: 'Nussbaum Test', early: [150,100,50], expectedRevision: 0, isNew: true };
test('Bekannte Farben und Hölzer; nur Verwaltung darf sie pflegen', async () => {
  assert.equal((await client(srv.base).get('/api/oberflaechen')).status,401);
  admin = await unlocked(srv.base); const pw = strongPw();
  await registerStaff(admin, { name: 'Admin Test', email: TEST_ADMIN, passwort: pw });
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status,200);
  viewer = await unlocked(srv.base);
  const r = await viewer.get('/api/oberflaechen'); assert.equal(r.status,200); assert.equal(r.j.colors['7035'].hex,'#CDCFCC'); assert.equal(r.j.textures.eiche.type,'wood');
  assert.equal((await viewer.get('/api/intern/oberflaechen')).status,401);
  const pp = strongPw(), email = 'produkt@oberflaechen.example'; const product = await unlocked(srv.base);
  await registerStaff(product, { name: 'Produkt Test', email, passwort: pp });
  const user = (await admin.get('/api/intern/team')).j.items.find(x => x.email === email);
  await admin.put(`/api/intern/team/${user.id}`,{ status: 'aktiv', role: 'produkt' });
  await product.post('/api/auth/mitarbeiter',{ email, passwort: pp });
  assert.equal((await product.put(path('colors','test'),color)).status,403);
  assert.equal((await product.get('/api/intern/oberflaechen')).status,403);
});
test('RGB speichern, neue Farbe anlegen, dieselbe Kennung nicht überschreiben', async () => {
  const r = await admin.put(path('colors','7035'),{ ...color, isNew: false }); assert.equal(r.status,200); assert.equal(r.j.item.hex,'#0C2238');
  assert.equal((await admin.put(path('colors','sonderfarbe'),color)).status,200);
  assert.equal((await admin.put(path('colors','sonderfarbe'),color)).status,409);
  const pub = (await viewer.get('/api/oberflaechen')).j; assert.deepEqual(pub.colors.sonderfarbe.rgb,[12,34,56]);
});
test('Ungültige RGB-Werte, Kennungen und Texturen werden abgewiesen', async () => {
  for (const rgb of [[-1,0,0],[0,0,256],[1.5,2,3],['1',2,3],[1,2]]) assert.equal((await admin.put(path('colors','ungueltig'),{ ...color,rgb })).status,400);
  assert.equal((await admin.put(path('colors','constructor'),color)).status,400);
  assert.equal((await admin.put(path('textures','buche'),{ ...wood, isNew: false, ring: 0 })).status,400);
  assert.equal((await admin.put(path('textures','sonderfarbe'),wood)).status,409);
});
test('Paralleles Speichern überschreibt keine Änderungen', async () => {
  const body = { ...color, isNew: false, expectedRevision: 1 };
  const results = await Promise.all([admin.put(path('colors','sonderfarbe'),{ ...body, rgb: [1,2,3] }),admin.put(path('colors','sonderfarbe'),{ ...body, rgb: [4,5,6] })]);
  assert.deepEqual(results.map(r => r.status).sort(),[200,409]);
});
test('Holz editieren, löschen und wieder aktivieren; bestehende Darstellungen bleiben erhalten', async () => {
  let r = await admin.put(path('textures','nussbaum'),wood); assert.equal(r.status,200);
  r = await admin.put(path('textures','nussbaum'),{ ...r.j.item, active: false, expectedRevision: 1 }); assert.equal(r.status,200);
  let lib = (await viewer.get('/api/oberflaechen')).j; applySurfaceLibrary(lib);
  assert.deepEqual(TEXTURES.nussbaum.early,[150,100,50]); assert.equal(surfaceOptions().some(([id]) => id === 'nussbaum'),false);
  assert.equal(COLORS['7035'].hex,'#0C2238');
  r = await admin.put(path('textures','nussbaum'),{ ...r.j.item, active: true, expectedRevision: 2 }); assert.equal(r.status,200);
  lib = (await viewer.get('/api/oberflaechen')).j; applySurfaceLibrary(lib); assert.equal(surfaceOptions().some(([id]) => id === 'nussbaum'),true);
});
test('Eigene Texturbilder werden geprüft und sind abrufbar; Änderungen sind protokolliert', async () => {
  const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#886633' } }).png().toBuffer();
  const upload = await admin.post('/api/intern/medien?name=textur.png',png,{ headers: { 'Content-Type': 'image/png' } }); assert.equal(upload.status,200);
  const image = { name: 'Holzfoto', type: 'image', imageUrl: upload.j.item.url, repeat: 2, roughness: .5, expectedRevision: 0, isNew: true };
  const r = await admin.put(path('textures','holzfoto'),image); assert.equal(r.status,200,r.text);
  assert.equal((await viewer.get(image.imageUrl,{ raw: true })).status,200);
  for (const imageUrl of ['https://fremd.example/a.png','/media/../secret','/media/fehlt/bild']) assert.equal((await admin.put(path('textures','falsch'),{ ...image,imageUrl })).status,400);
  const logs = (await admin.get('/api/intern/protokoll')).j.items; assert.ok(logs.some(x => x.action === 'oberflaeche-geloescht'));
});
