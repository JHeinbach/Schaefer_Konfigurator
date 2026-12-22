/* Vorschauschutz mit Entwicklerpasswort. Inhalt: geschlossen · falsches Passwort · offen · gefälschtes Cookie */
import test from 'node:test';
import assert from 'node:assert/strict';
import { server, browser } from './hilfen.mjs';
process.env.ZUGANG_PASSWORT = 'nur-fuer-tests';
const s = await server(); test.after(() => s.ende());

test('Ohne Passwort nur die Zugangsseite, mit Passwort alles', async () => {
  const b = browser(s.basis);
  for (const p of ['/', '/kl26', '/admin', '/gibt-es-nicht']) { const r = await b.get(p); assert.equal(r.status, 401, p); assert.match(r.buf.toString(), /Entwicklerpasswort/); assert.equal(r.kopf.get('www-authenticate'), null); assert.match(r.kopf.get('cache-control'), /no-/); }
  for (const p of ['/api/katalog', '/api/produkt/kl26', '/api/admin/ich', '/gemeinsam/engine.js']) assert.equal((await b.get(p)).j?.code, 'zugang', p);
  for (const p of ['/app/zugang/zugang.js', '/app/zugang/zugang.css', '/app/bilder/sortiment.webp', '/api/status']) assert.equal((await b.get(p)).status, 200, p);
  assert.equal((await b.post('/api/zugang', { passwort: 'falsch' })).status, 401); assert.equal((await b.get('/')).status, 401);
  const r = await b.post('/api/zugang', { passwort: 'nur-fuer-tests' }); assert.equal(r.status, 200); assert.match(r.kopf.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  for (const p of ['/', '/kl26', '/admin', '/api/katalog']) assert.equal((await b.get(p)).status, 200, p);
  const f = browser(s.basis); for (const c of ['zugang=9999999999999.x', 'zugang=', 'zugang=9999999999999']) assert.equal((await f.get('/', { cookie: c })).status, 401, c);
});
test('Durchprobieren wird gebremst', async () => { const b = browser(s.basis); let r; for (let i = 0; i < 22; i++) r = await b.post('/api/zugang', { passwort: 'x' + i }); assert.equal(r.status, 429); });
