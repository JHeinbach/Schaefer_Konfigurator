/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Bereich (/rack)
   ---------------------------------------------------------------------
   Inhalt
     1. Ohne Entwicklerpasswort: weder Seite noch Dateien
     2. Mit Entwicklerpasswort, aber ohne Konto: Anmeldeseite ohne Konfigurator, Dateien → 401
     3. Konten gelten für beide Bereiche: Mitarbeiter und Kunden öffnen /rack (noindex, kein Zwischenspeichern),
        Bilder nur „private“; /rack/intern ist der Mitarbeiterbereich mit Bereichskennung
     4. Kein Ausbruch aus rack/assets, keine ändernden Methoden
     5. Seite: alle Bausteine als ein gültiges Modul, nur eigene Adressen, keine fremden Server
     6. Vercel: Umleitung auf die Funktion, Dateien im Funktionspaket, nichts unter public/
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer, client, unlocked, strongPw, TEST_ADMIN, registerStaff, registerCustomer } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

const staff = await unlocked(B);
const pw = strongPw();
assert.equal((await registerStaff(staff, { name: 'Rack Verwaltung', email: TEST_ADMIN, passwort: pw })).status, 200);
assert.equal((await staff.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
const IMG = '/rack/assets/thumbs/cut-model-is1server.webp';
/** Seitenaufruf wie ein Browser, aber ohne der Weiterleitung zu folgen */
const page = (c, p) => fetch(B + p, { redirect: 'manual', headers: { accept: 'text/html', cookie: [...c.jar].map(([k, v]) => `${k}=${v}`).join('; ') } });

/* 1. Zugangsschutz */
test('Ohne Entwicklerpasswort: Rack-Seite und -Dateien gesperrt', async () => {
  const c = client(B);
  for (const p of ['/rack', IMG, '/rack/assets/views/manifest.json']) assert.equal((await c.get(p)).status, 401, p);
});

/* 2. Ohne Konto */
test('Ohne Konto: Anmeldeseite ohne Konfigurator-Code, Dateien und Rack-Katalog 401', async () => {
  const c = await unlocked(B);
  const r = await page(c, '/rack');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
  const html = await r.text();
  assert.match(html, /Rack-Konfigurator/); assert.match(html, /Als Mitarbeiter anmelden/);
  assert.doesNotMatch(html, /installProducts|RackModel/, 'ohne Anmeldung kein Konfigurator-Code');
  const img = await c.get(IMG);
  assert.equal(img.status, 401); assert.equal(img.j.code, 'nicht_angemeldet');
  assert.equal((await c.get('/api/katalog?bereich=rack')).status, 401);
});
test('Kundenkonto öffnet den Rack-Konfigurator (dieselben Konten wie im Konfigurator Betriebseinrichtung)', async () => {
  const k = await unlocked(B);
  assert.equal((await registerCustomer(k, { firma: 'Rack Kunde GmbH', name: 'Kim Kunde', email: 'rack-kunde@kunde.example', passwort: strongPw(), einwilligung: true })).status, 200);
  const r = await page(k, '/rack');
  assert.equal(r.status, 200); assert.match(await r.text(), /installProducts/);
  assert.equal((await k.get(IMG)).status, 200);
});
test('/rack/intern: Mitarbeiterbereich mit Bereichskennung (Anmeldung erledigt die Anwendung)', async () => {
  const r = await page(await unlocked(B), '/rack/intern/produkte');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /data-bereich="rack"/); assert.match(html, /\/assets\/js\/intern\/app\.js/);
});

/* 3. Angemeldete Mitarbeiter */
test('Mitarbeiter: Seite ohne Zwischenspeicher und noindex, Bilder nur privat zwischengespeichert', async () => {
  const r = await staff.get('/rack', { raw: true });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.ok(r.headers.get('content-security-policy'));
  const html = await r.text();
  assert.match(html, /Rack-Konfigurator – SCHÄFER IT-Systems/); assert.match(html, /data-bereich="rack"/);
  const img = await staff.get(IMG, { raw: true });
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/webp');
  assert.match(img.headers.get('cache-control'), /^private/);
  const man = await staff.get('/rack/assets/views/manifest.json');
  assert.equal(man.status, 200); assert.ok(man.j.entries);
});

/* 4. Pfade und Methoden */
test('Kein Ausbruch aus rack/assets, unbekannte Dateien 404, keine ändernden Methoden', async () => {
  for (const p of ['/rack/assets/..%2F..%2Fserver%2Flib%2Fconfig.js', '/rack/assets/%2e%2e/src/10-catalog.js', '/rack/src/10-catalog.js', '/rack/assets/gibt-es-nicht.webp', '/rack/intern/app.js']) {
    assert.equal((await staff.get(p)).status, 404, p);
  }
  assert.equal((await staff.post('/rack', {})).status, 405);
});

/* 5. Seite */
test('Seite: Bausteine ergeben ein gültiges Modul, nur eigene Adressen', async () => {
  const html = (await staff.get('/rack')).text;
  const m = /<script type="module"[^>]*>([\s\S]*)<\/script><\/body><\/html>\s*$/.exec(html);
  assert.ok(m, 'eingebettetes App-Modul fehlt');
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skl-rack-')), 'rack.mjs');
  fs.writeFileSync(tmp, m[1]);
  try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); } finally { fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); }
  // keine Skripte, Stile oder Bilder von fremden Servern (CSP erlaubt ohnehin nur 'self')
  assert.doesNotMatch(html, /(src|href)="https?:\/\/(?!www\.schaefer-it-systems\.de)/);
  assert.doesNotMatch(html, /cdn\.jsdelivr|unpkg\.com|googleapis/);
  // relative Bildpfade würden auf /assets des Kundenkonfigurators zeigen
  assert.doesNotMatch(html, /["'`]assets\//);
  assert.match(html, /"three": "\/vendor\/three\/build\/three\.module\.js"/);
});

/* 6. Vercel */
test('Vercel: /rack geht über die Funktion, Dateien liegen im Paket und nicht unter public/', () => {
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(v.rewrites.some(r => r.source === '/rack' && r.destination === '/api?__pfad=rack'));
  assert.ok(v.rewrites.some(r => r.source === '/rack/:pfad*' && r.destination === '/api?__pfad=rack/:pfad*'));
  assert.match(v.functions['api/index.js'].includeFiles, /rack\/\*\*/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'public', 'rack')), 'public/rack würde vom CDN ohne Anmeldung ausgeliefert');
  const mw = fs.readFileSync(path.join(ROOT, 'middleware.js'), 'utf8');
  assert.doesNotMatch(/matcher: \[([^\]]*)\]/.exec(mw)[1], /rack/, 'Middleware darf /rack nicht vom Zugangsschutz ausnehmen');
});

/* 7. Gemeinsamer 3D-Editor */
test('Rack-Modul für den Produkteditor ist geschützt und wird nur aus vorhandenen Quellen erzeugt', async () => {
  const guest = await unlocked(B);
  assert.equal((await guest.get('/rack/model-runtime.js')).status, 401);
  const r = await staff.get('/rack/model-runtime.js');
  assert.equal(r.status, 200); assert.match(r.text, /export function buildRackModel/);
  const code = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skl-rack-runtime-')), 'runtime.mjs');
  fs.writeFileSync(code, r.text);
  try { execFileSync(process.execPath, ['--check', code], { stdio: 'pipe' }); }
  finally { fs.rmSync(path.dirname(code), { recursive: true, force: true }); }
});
