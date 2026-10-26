/* =====================================================================
   SCHÄFER Konfigurator Live – Härtung gegen Angriffe und Ausfälle
   ---------------------------------------------------------------------
   Inhalt
     1. Drossel hält auch vielen gleichzeitigen Versuchen stand (Anmeldung, Zugangsschutz)
     2. Eigene Limits je Schlüssel, Rückgabe erfolgreicher Versuche
     3. Ohne gültigen Zugang: kein Datenbankzugriff nötig; Status ohne Datenbank
     4. CSRF ohne Origin-Kopfzeile: Sec-Fetch-Site „cross-site“ wird abgelehnt
     5. Sicherheits-Kopfzeilen auf jeder Schnittstellen-Antwort
     6. Datenbank-Ausfälle werden als 503 erkannt (nicht als 500)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, unlocked } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

/* 1. Gleichzeitige Versuche */
test('20 gleichzeitige falsche Anmeldungen: höchstens 6 werden geprüft, der Rest gedrosselt', async () => {
  const c = await unlocked(B);
  const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => c.post('/api/auth/mitarbeiter', { email: 'angriff@example.org', passwort: 'Falsch-Passwort-' + i })));
  const checked = rs.filter(r => r.status === 401).length, blocked = rs.filter(r => r.status === 429).length;
  assert.equal(checked + blocked, 20);
  assert.ok(checked <= 6, `${checked} Versuche wurden geprüft (erlaubt: 6)`);
  assert.ok(blocked >= 14);
});
test('20 gleichzeitige falsche Entwicklerpasswörter: höchstens 6 werden geprüft', async () => {
  const { securityService } = await services();
  await securityService.clearFailures('zugang:127.0.0.1');
  const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => client(B).post('/api/zugang', { passwort: 'falsch-' + i })));
  assert.ok(rs.filter(r => r.status === 401).length <= 6);
  assert.ok(rs.filter(r => r.status === 429).length >= 14);
  await securityService.clearFailures('zugang:127.0.0.1');
});

/* 2. Limits je Schlüssel */
test('Eigenes Limit je Schlüssel; erfolgreiche Versuche werden zurückgegeben', async () => {
  const { securityService } = await services();
  const k = { key: 'test:limit', max: 3 };
  const res = await Promise.all(Array.from({ length: 10 }, () => securityService.takeAttempt([k])));
  assert.equal(res.filter(r => r === null).length, 3, 'genau 3 Versuche erlaubt');
  assert.ok(await securityService.lockedUntil([k]), 'danach gesperrt');
  // Rückgabe: viele erfolgreiche Anmeldungen aus einem Netz führen nicht zur Sperre
  const ok = { key: 'test:firmennetz', max: 2 };
  for (let i = 0; i < 10; i++) { assert.equal(await securityService.takeAttempt([ok]), null); await securityService.giveBack([ok]); }
  // Globale Obergrenze zählt nur Fehlversuche
  const g = { key: 'test:global', max: 4 };
  for (let i = 0; i < 4; i++) await securityService.noteFailure([g]);
  assert.ok(await securityService.lockedUntil([g]));
});

/* 3. Zugang vor Datenbank */
test('Status antwortet ohne Zugang und ohne Datenbank; gefälschtes Cookie wird abgewiesen und gelöscht', async () => {
  const s = await client(B).get('/api/status');
  assert.equal(s.status, 200); assert.equal(s.j.ok, true);
  const r = await fetch(B + '/api/katalog', { headers: { cookie: 'skl_zugang=v1.9999999999.' + 'A'.repeat(43) } });
  assert.equal(r.status, 401);
  assert.match(r.headers.getSetCookie().join(';'), /skl_zugang=;.*Max-Age=0/);
});

/* 4. CSRF ohne Origin */
test('Ändernde Anfrage von fremder Seite ohne Origin (Sec-Fetch-Site: cross-site) wird abgelehnt', async () => {
  const c = await unlocked(B);
  const r = await c.post('/api/auth/abmelden', {}, { headers: { 'Sec-Fetch-Site': 'cross-site' } });
  assert.equal(r.status, 403); assert.equal(r.j.code, 'herkunft');
  const same = await c.post('/api/auth/abmelden', {}, { headers: { 'Sec-Fetch-Site': 'same-origin' } });
  assert.equal(same.status, 200);
});

/* 5. Kopfzeilen */
test('Schnittstellen senden Schutz-Kopfzeilen', async () => {
  const r = await fetch(B + '/api/status');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(r.headers.get('x-permitted-cross-domain-policies'), 'none');
  assert.equal(r.headers.get('cache-control'), 'no-store');
});

/* 6. Ausfälle */
test('Datenbank nicht erreichbar → als vorübergehend erkannt (503), Programmfehler nicht', async () => {
  const { dbUnavailable } = await import('../server/lib/db.js');
  assert.ok(dbUnavailable(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' })));
  assert.ok(dbUnavailable(new Error('timeout exceeded when trying to connect')));
  assert.ok(dbUnavailable(Object.assign(new Error('too many clients'), { code: '53300' })));
  assert.ok(dbUnavailable(Object.assign(new Error('terminating connection due to administrator command'), { code: '57P01' })));
  assert.ok(!dbUnavailable(new TypeError('x is undefined')));
  assert.ok(!dbUnavailable(Object.assign(new Error('syntax error'), { code: '42601' })));
});

async function services() {
  return { securityService: await import('../server/lib/data/securityService.js') };
}
