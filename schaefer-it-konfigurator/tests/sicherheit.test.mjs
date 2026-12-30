/* =====================================================================
   Sicherheit (docs/SICHERHEIT.md): jede Schutzmaßnahme mit einem Test
   Inhalt: 1. Admin: jede Route geschützt, Admin-Schlüssel je Tab, Zwei-Faktor-Drossel, Sitzungsablauf, Seitenschutz, Cookies über https
           2. Daten: Entwürfe nur angemeldet  3. Spam: Drossel je Netz, Tagesgrenzen, Kopfzeilen  4. Warenkorb  5. Produktcode
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { server, browser, ordner, hochladen, adminAnlegen, totp, ROOT, DATEN } from './hilfen.mjs';

// Kleine Tagesgrenzen, damit der Test sie erreicht (gelesen beim ersten Import des Servers)
Object.assign(process.env, { MAILS_PRO_TAG: '12', ANFRAGEN_PRO_TAG: '40' });
const s = await server(); test.after(() => s.ende());
const { ersterZugang } = await import('../server/konten.js'), { q } = await import('../server/db.js'), { netzSchluessel } = await import('../server/vorfilter.js');
const admin = browser(s.basis), gast = browser(s.basis);
const geheimnis = await adminAnlegen(admin, (await ersterZugang()).split('einladung=')[1]);
// Alle Drosseln zurücksetzen (zwischen den Fällen)
const drosselLeeren = () => q.tun('DELETE FROM drossel');
// Anfrage als Gast mit dieser E-Mail-Adresse senden
const anfrage = (email, extra = {}) => gast.post('/api/anfrage', { einwilligung: true, kontakt: { name: 'Eva', email }, positionen: [{ produkt: 'kl26', werte: {}, menge: 1 }], ...extra });
// Inhalte aller Mails im Postausgang
const post = () => (fs.existsSync(path.join(DATEN, 'postausgang')) ? fs.readdirSync(path.join(DATEN, 'postausgang')).sort().map(f => fs.readFileSync(path.join(DATEN, 'postausgang', f), 'utf8')) : []);

/* ---------- 1. Admin ---------- */
test('Jede Admin-Schnittstelle verlangt eine Anmeldung', async () => {
  const quelle = fs.readFileSync(path.join(ROOT, 'server', 'api.js'), 'utf8'), routen = [...quelle.matchAll(/^(?:admin|produkt|anfrage|team)\('(\w+)', '([^']+)'/gm)].map(m => [m[1], '/api/admin' + m[2].replace(/:\w+/g, 'x')]);
  assert.ok(routen.length > 25, 'Routen gefunden');
  for (const [m, p] of routen) assert.equal((await gast[m](p, ...(m === 'get' ? [] : [{}]))).status, 401, `${m} ${p}`);
});

test('Admin-Schlüssel je Tab: Cookie allein reicht nicht (Schutz vor Code aus Produktpaketen)', async () => {
  const b = browser(s.basis);
  await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: 'nur-fuer-tests-123', code: totp(geheimnis, 1) });
  assert.equal((await b.get('/api/admin/anfragen')).status, 200);
  b.ohneSchluessel();
  for (const p of ['/api/admin/anfragen', '/api/admin/anfragen/tabelle', '/api/admin/team', '/api/admin/ki-anleitung']) assert.equal((await b.get(p)).status, 401, p);
  assert.equal((await b.post('/api/admin/team', { email: 'boese@example.org' })).status, 401, 'keine Einladung ohne Schlüssel');
  assert.equal((await b.get('/api/produkt/kl26?entwurf=1')).status, 200, 'Entwürfe ansehen geht weiter mit dem Cookie');
  assert.equal((await b.get('/api/admin/anfragen', { 'X-Admin': 'geraten' })).status, 401);
});

test('Rolle „Planung“: nur der IT-Planer, keine Produkte, Anfragen, Entwürfe und fremden Konten', async () => {
  const { link } = (await admin.post('/api/admin/team', { name: 'Paula', email: 'paula@example.org', rolle: 'planung' })).j;
  const paula = browser(s.basis);
  await adminAnlegen(paula, link.split('einladung=')[1], { name: 'Paula', email: 'paula@example.org' });
  const ich = (await paula.get('/api/admin/ich')).j.konto;
  assert.deepEqual([ich.rolle, ich.rechte], ['planung', ['planung']]);
  const quelle = fs.readFileSync(path.join(ROOT, 'server', 'api.js'), 'utf8');
  const routen = [...quelle.matchAll(/^(produkt|anfrage|team)\('(\w+)', '([^']+)'/gm)].map(m => [m[2], '/api/admin' + m[3].replace(/:\w+/g, 'x')]);
  assert.ok(routen.length > 15, 'Routen gefunden');
  for (const [methode, pfad] of routen) {
    const r = await (methode === 'get' || methode === 'del' ? paula[methode](pfad) : paula[methode](pfad, {}));
    assert.equal(r.status, 403, `${methode} ${pfad}`);
  }
  const { team } = (await paula.get('/api/admin/team')).j;
  assert.deepEqual(team.map(k => k.email), ['paula@example.org'], 'nur das eigene Konto');
  assert.equal((await paula.get('/api/planer/projekte')).status, 200);
  assert.equal((await gast.get('/api/planer/projekte')).status, 401);
  // Bestehende Rollen dürfen den Planer ebenfalls benutzen
  assert.equal((await admin.get('/api/planer/projekte')).status, 200);
  await drosselLeeren();
});

test('Zwei-Faktor-Codes lassen sich nicht durchprobieren', async () => {
  await drosselLeeren(); const b = browser(s.basis), daten = { email: 'admin@example.org', passwort: 'nur-fuer-tests-123' };
  const falsch = totp(geheimnis) === '123456' ? '654321' : '123456';
  for (let i = 0; i < 5; i++) assert.equal((await b.post('/api/admin/anmelden', { ...daten, code: falsch })).status, 401);
  assert.equal((await b.post('/api/admin/anmelden', { ...daten, code: falsch })).status, 429);
  assert.equal((await b.post('/api/admin/anmelden', { ...daten, code: totp(geheimnis, 1) })).status, 429, 'auch der richtige Code wartet die Sperre ab');
  await drosselLeeren();
});

test('Sitzungen enden nach Leerlauf und spätestens nach sieben Tagen', async () => {
  const b = browser(s.basis); await q.tun('UPDATE konten SET totp_schritt = 0');
  await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: 'nur-fuer-tests-123', code: totp(geheimnis) });
  assert.equal((await b.get('/api/admin/ich')).status, 200);
  const neueste = "(SELECT hash FROM sitzungen ORDER BY angelegt DESC LIMIT 1)";
  await q.tun(`UPDATE sitzungen SET angelegt = now() - interval '8 days' WHERE hash = ${neueste}`);
  assert.equal((await b.get('/api/admin/ich')).status, 401, 'zu alt');
  await q.tun('UPDATE konten SET totp_schritt = 0'); await drosselLeeren();
  await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: 'nur-fuer-tests-123', code: totp(geheimnis) });
  await q.tun(`UPDATE sitzungen SET bis = now() - interval '1 minute' WHERE hash = ${neueste}`);
  assert.equal((await b.get('/api/admin/ich')).status, 401, 'Leerlauf');
  const cookie = (await gast.post('/api/admin/abmelden', {})).kopf.get('set-cookie');
  assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Strict/); assert.match(cookie, /Path=\//); assert.doesNotMatch(cookie, /Domain=/i);
});

test('Admin-Seite: nie im Rahmen, ohne Verbindung zum öffnenden Fenster; kein CORS', async () => {
  const a = await gast.get('/admin');
  assert.match(a.kopf.get('content-security-policy'), /frame-ancestors 'none'/); assert.equal(a.kopf.get('x-frame-options'), 'DENY');
  assert.equal(a.kopf.get('cross-origin-opener-policy'), 'noopener-allow-popups');
  const k = await gast.get('/kl26'); assert.match(k.kopf.get('content-security-policy'), /frame-ancestors 'self'/); assert.equal(k.kopf.get('cross-origin-opener-policy'), 'same-origin');
  for (const p of ['/api/katalog', '/api/admin/ich', '/kl26']) assert.equal((await gast.get(p, { origin: 'https://boese.example' })).kopf.get('access-control-allow-origin'), null, p);
});

test('Über https: Cookies nur für diese Adresse (__Host-), Secure, HSTS', () => {
  const daten = fs.mkdtempSync(path.join(os.tmpdir(), 'konfig-https-'));
  const skript = `
    const { starten } = await import(${JSON.stringify(path.join(ROOT, 'server', 'start.js'))});
    const { ersterZugang } = await import(${JSON.stringify(path.join(ROOT, 'server', 'konten.js'))});
    const s = await starten({ port: 0, produkte: false }), basis = 'http://localhost:' + s.port, token = (await ersterZugang()).split('einladung=')[1];
    const r = await fetch(basis + '/api/admin/einladung', { method: 'POST', headers: { 'X-SKP': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ token, name: 'T', email: 't@example.org', passwort: 'nur-fuer-tests-123' }) });
    const a = await fetch(basis + '/admin');
    console.log(JSON.stringify({ cookie: r.headers.get('set-cookie'), hsts: a.headers.get('strict-transport-security') }));
    await s.ende();`;
  const aus = execFileSync(process.execPath, ['--input-type=module', '-e', skript], { env: { ...process.env, ADRESSE: 'https://configurator.example.org', DATEN: daten, OHNE_ENV: '1', DATEN_IM_SPEICHER: '1' }, encoding: 'utf8' });
  fs.rmSync(daten, { recursive: true, force: true });
  const { cookie, hsts } = JSON.parse(aus.trim().split('\n').at(-1));
  assert.match(cookie, /^__Host-admin=/); assert.match(cookie, /; Secure/); assert.match(cookie, /Path=\//); assert.doesNotMatch(cookie, /Domain=/i);
  assert.match(hsts, /max-age=31536000/);
});

/* ---------- 2. Daten ---------- */
test('Entwürfe: Paketdateien nur für Angemeldete und nie in gemeinsamen Zwischenspeichern', async () => {
  const { uebernehmen } = await hochladen(admin, ordner(path.join(ROOT, 'beispiele', 'materialschrank')));
  assert.equal((await uebernehmen({})).status, 200);
  const { basis } = (await admin.get('/api/admin/produkte/materialschrank/dateien')).j;
  for (const d of ['aufbau.js', 'produkt.json', 'modelle/schrank.glb']) assert.equal((await gast.get(basis + d)).status, 404, d);
  const a = await admin.get(basis + 'aufbau.js'); assert.equal(a.status, 200); assert.equal(a.kopf.get('cache-control'), 'private, no-store');
  await admin.post('/api/admin/produkte/materialschrank/veroeffentlichen', { version: 1 });
  const g = await gast.get(basis + 'aufbau.js'); assert.equal(g.status, 200); assert.match(g.kopf.get('cache-control'), /public/);
  await admin.post('/api/admin/produkte/materialschrank/sichtbar', { an: false });
  assert.equal((await gast.get(basis + 'aufbau.js')).status, 404, 'ausgeblendet = nicht öffentlich');
  await admin.del('/api/admin/produkte/materialschrank');
});

/* ---------- 3. Spam ---------- */
test('IPv6: Drosseln zählen das ganze /64-Netz', () => {
  assert.equal(netzSchluessel('2001:db8:1:2:3:4:5:6'), netzSchluessel('2001:0db8:0001:0002:ffff::1'));
  assert.notEqual(netzSchluessel('2001:db8:1:2::1'), netzSchluessel('2001:db8:1:3::1'));
  assert.equal(netzSchluessel('::ffff:192.0.2.7'), '192.0.2.7');
});

test('Anfrage: Drossel je Netz, Falle für Roboter, Kopfzeilen ohne Einschleusung', async () => {
  await drosselLeeren();
  assert.equal((await anfrage('robot@example.org', { website: 'http://spam.example' })).j.vorgang, 'A00-00000', 'Falle: nichts gespeichert');
  const vorher = post().length;
  const r = await anfrage('eva@example.org', { kontakt: { name: 'Eva\r\nBcc: boese@example.org', email: 'eva@example.org', unternehmen: 'X\r\nBcc: boese@example.org' } });
  assert.equal(r.status, 200); const mails = post().slice(vorher);
  assert.ok(mails.length > 0); for (const m of mails) { assert.doesNotMatch(m.split('\r\n\r\n')[0], /^Bcc:/mi, 'Kopf'); assert.doesNotMatch(m, /Eva\r?\nBcc/, 'Name einzeilig'); }
  for (let i = 0; i < 4; i++) assert.equal((await anfrage(`e${i}@example.org`)).status, 200);
  assert.equal((await anfrage('noch@example.org')).status, 429, 'höchstens 6 je 15 Minuten und Netz');
  await drosselLeeren();
});

test('E-Mails: höchstens wenige Bestätigungen je Empfänger, harte Tagesgrenze insgesamt', async () => {
  await drosselLeeren(); let n = 0;
  const senden = async email => { if (++n % 5 === 0) await q.tun("DELETE FROM drossel WHERE schluessel LIKE 'anfrage%'"); return (await anfrage(email)).j; };
  for (let i = 0; i < 5; i++) assert.equal((await senden('opfer@example.org')).bestaetigung, true, String(i));
  assert.equal((await senden('opfer@example.org')).bestaetigung, false, 'sechste Bestätigung an dieselbe Adresse geht nicht raus');
  await q.tun("UPDATE drossel SET anzahl = 12 WHERE schluessel = 'mails-tag'");
  const r = await senden('neu@example.org'); assert.equal(r.bestaetigung, false, 'Tagesgrenze erreicht: Anfrage gespeichert, keine E-Mail');
  assert.ok((await admin.get('/api/admin/anfragen')).j.anfragen.some(a => a.nr === r.vorgang));
  await q.tun("UPDATE drossel SET anzahl = 40 WHERE schluessel = 'anfragen-tag'");
  const voll = await anfrage('spaeter@example.org'); assert.equal(voll.status, 429); assert.equal(voll.j.code, 'anfragen_grenze');
  await drosselLeeren();
});

/* ---------- 4. Warenkorb ---------- */
test('Warenkorb: Mindeststärke, Durchprobieren wird gebremst', async () => {
  await drosselLeeren();
  assert.equal((await gast.post('/api/warenkorb/anlegen', { schluessel: 'schaefer1', positionen: [] })).j.code, 'schluessel_schwach');
  assert.equal((await gast.post('/api/warenkorb/anlegen', { schluessel: 'schaefer12', positionen: [] })).status, 200);
  for (let i = 0; i < 30; i++) assert.equal((await gast.post('/api/warenkorb/oeffnen', { schluessel: `RATE-${i}` })).status, 404);
  assert.equal((await gast.post('/api/warenkorb/oeffnen', { schluessel: 'schaefer12' })).status, 429, 'nach 30 Fehlversuchen auch der richtige Schlüssel erst später');
  await drosselLeeren();
});

/* ---------- 5. Produktcode ---------- */
test('Produktcode mit Netz-, Speicher- oder Navigationszugriff wird nicht übernommen', async () => {
  for (const zeile of ["fetch('/api/admin/team');", "localStorage.x = 1;", "window.location = 'https://boese.example';", "import('https://boese.example/x.js');", "document.cookie;", "eval('1');"]) {
    const m = ordner(path.join(ROOT, 'beispiele', 'materialschrank')); m.set('aufbau.js', Buffer.from(zeile + '\n' + m.get('aufbau.js').toString()));
    const { pruefung } = await hochladen(admin, m); assert.equal(pruefung.ok, false, zeile); assert.match(JSON.stringify(pruefung.befunde), /darf nicht ins Netz/, zeile);
  }
  const m = ordner(path.join(ROOT, 'beispiele', 'materialschrank')); m.set('aufbau.js', Buffer.from('// fetch im Kommentar stört nicht\n' + m.get('aufbau.js').toString()));
  assert.equal((await hochladen(admin, m)).pruefung.ok, true);
});
