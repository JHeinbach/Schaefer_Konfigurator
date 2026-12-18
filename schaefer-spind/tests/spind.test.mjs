/* =====================================================================
   Spind-Konfigurator – gesamter Ablauf über den echten Server
   Inhalt: 1. Ordner produkt/ ist gültig  2. Seiten und Dateien  3. SCHÄFER-Code  4. Anfrage  5. Kein Admin-Bereich, Herkunftsschutz
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Vor dem ersten Import des Servers: keine .env, eigener leerer DATEN-Ordner, kein Versand
const DATEN = fs.mkdtempSync(path.join(os.tmpdir(), 'spind-test-'));
Object.assign(process.env, { OHNE_ENV: '1', DATEN, SMTP_HOST: '', ADRESSE: '', VERTRIEB_MAIL: 'vertrieb@example.org' });
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { paketPruefen } = await import('../gemeinsam/paket.js');
const { starten } = await import('../server/start.js');
// Ordner als Map Pfad → Buffer
const ordner = (o, rel = '') => new Map(fs.readdirSync(path.join(o, rel), { withFileTypes: true }).flatMap(e => { const p = rel ? `${rel}/${e.name}` : e.name; return e.isDirectory() ? [...ordner(o, p)] : [[p, fs.readFileSync(path.join(o, p))]]; }));

const s = await starten({ port: 0 }), basis = `http://localhost:${s.port}`;
test.after(async () => { await s.ende(); fs.rmSync(DATEN, { recursive: true, force: true }); });
const holen = (p, o = {}) => fetch(basis + p, { redirect: 'manual', ...o });
const senden = (p, body, kopf = { 'X-SKP': '1' }) => holen(p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...kopf }, body: JSON.stringify(body) });

test('produkt/ ist gültig: produkt.json, Regeln, Code und 3D-Modelle ohne Fehler', () => {
  const r = paketPruefen(ordner(path.join(ROOT, 'produkt')));
  assert.deepEqual(r.befunde.filter(b => b.art === 'fehler'), []);
  assert.equal(r.produkt.id, 'kl26');
});

test('Seiten: Auswahl, Spind (Groß/Klein egal), alte Adressen, sonst 404', async () => {
  for (const p of ['/', '/produkte', '/kl26', '/KL26']) { const r = await holen(p); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/); }
  assert.match((await holen('/kl26')).headers.get('content-security-policy'), /'sha256-/);   // Importmap des Konfigurators erlaubt
  assert.equal((await holen('/kleiderspind?code=X')).headers.get('location'), '/kl26?code=X');
  for (const p of ['/admin', '/zugang', '/irgendwas']) assert.equal((await holen(p)).status, 404, p);
});

test('Katalog und Produkt: ein Spind, ohne Preise, Dateien unter der Adresse mit Prüfsumme', async () => {
  const k = await (await holen('/api/katalog')).json();
  assert.equal(k.produkte.length, 1); assert.equal(k.produkte[0].adresse, 'kl26'); assert.ok(k.telefon);
  const { produkt } = await (await holen('/api/produkt/kl26')).json();
  assert.match(produkt.basis, /^\/pakete\/kl26\/[a-f0-9]{32}\/$/);
  assert.ok(produkt.positions.every(p => p.price == null && (p.rows || []).every(r => r.price == null)));
  const a = await holen(produkt.basis + 'aufbau.js'); assert.equal(a.status, 200); assert.match(a.headers.get('cache-control'), /immutable/);
  assert.equal((await holen(produkt.basis + 'modelle/bausatz.glb')).headers.get('content-type'), 'model/gltf-binary');
  for (const p of ['/pakete/kl26/' + '0'.repeat(32) + '/aufbau.js', produkt.basis + '../produkt.json', produkt.basis + 'fehlt.js']) assert.equal((await holen(p)).status, 404, p);
  assert.equal((await holen('/api/produkt/anderes')).status, 404);
});

test('SCHÄFER-Code: gleiche Auswahl gleicher Code, Code-Suche findet die Auswahl wieder', async () => {
  const werte = { 'anzahl-abteile': '4', unterbau: 'sockel' };
  const a = await (await senden('/api/nummer', { produkt: 'kl26', werte })).json(), b = await (await senden('/api/nummer', { produkt: 'kl26', werte })).json();
  assert.ok(a.nummer); assert.equal(a.nummer, b.nummer);
  const r = await (await holen('/api/nummer/' + a.nummer)).json();
  assert.equal(r.adresse, 'kl26'); assert.equal(r.werte['anzahl-abteile'], '4'); assert.equal(r.werte.unterbau, 'sockel');
  assert.equal((await holen('/api/nummer/KL26-NICHTDA')).status, 404);
  assert.ok(JSON.parse(fs.readFileSync(path.join(DATEN, 'codes.json'), 'utf8'))[a.nummer]);
});

test('Anfrage: Kopie in DATEN/anfragen, Mails an Kunde und Vertrieb mit PDF', async () => {
  const body = { kontakt: { name: 'Test Kunde', email: 'kunde@example.org', unternehmen: 'Firma' }, einwilligung: true, anfrageId: 'test-anfrage-1', positionen: [{ produkt: 'kl26', werte: { 'anzahl-abteile': '3' }, menge: 2, titel: 'Umkleide' }] };
  const r = await senden('/api/anfrage', body), j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j)); assert.match(j.vorgang, /^A\d{2}-\d{4}-[A-Z2-9]{4}$/); assert.equal(j.bestaetigung, true);
  assert.deepEqual(await (await senden('/api/anfrage', body)).json(), j);   // doppelt gesendet → gleiche Antwort, keine zweite Anfrage
  const kopie = JSON.parse(fs.readFileSync(path.join(DATEN, 'anfragen', j.vorgang + '.json'), 'utf8'));
  assert.equal(kopie.positionen[0].menge, 2); assert.equal(kopie.kontakt.email, 'kunde@example.org');
  const mails = fs.readdirSync(path.join(DATEN, 'postausgang')).map(f => fs.readFileSync(path.join(DATEN, 'postausgang', f), 'utf8'));
  assert.equal(mails.length, 2);
  assert.ok(mails.some(m => /^To: kunde@example\.org/m.test(m))); assert.ok(mails.some(m => /^To: vertrieb@example\.org/m.test(m)));
  assert.ok(mails.every(m => /application\/pdf/.test(m)));
  assert.equal((await senden('/api/anfrage', { ...body, anfrageId: 'test-anfrage-2', einwilligung: false })).status, 400);
});

test('Kein Admin-Bereich; ändernde Aufrufe nur von der eigenen Seite', async () => {
  for (const p of ['/api/admin/ich', '/api/admin/produkte', '/api/warenkorb/oeffnen', '/api/zugang']) assert.equal((await holen(p)).status, 404, p);
  assert.equal((await senden('/api/nummer', { produkt: 'kl26', werte: {} }, {})).status, 403);
  assert.equal((await holen('/app/admin.html')).status, 404);
});
