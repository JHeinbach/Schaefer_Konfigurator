/* Einstellungen im Admin-Bereich. Inhalt: nachgebauter Mailserver · E-Mail-Versand · Entwicklerpasswort */
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { server, browser, totp } from './hilfen.mjs';
process.env.ZUGANG_PASSWORT = 'startpasswort';
const s = await server();

/** Nimmt Post an, wenn der Login stimmt (nur so viel SMTP wie nötig) */
const post = [], smtp = net.createServer(c => {
  let daten = null, puffer = ''; c.on('error', () => {}); c.write('220 test ESMTP\r\n');
  c.on('data', b => { puffer += b; let i; while ((i = puffer.indexOf('\r\n')) >= 0) { const z = puffer.slice(0, i); puffer = puffer.slice(i + 2);
    if (daten !== null) { if (z === '.') { post.push(daten); daten = null; c.write('250 ok\r\n'); } else daten += z + '\n'; continue; }
    if (/^EHLO/i.test(z)) c.write('250-test\r\n250 AUTH PLAIN\r\n');
    else if (/^AUTH PLAIN/i.test(z)) c.write(Buffer.from(z.split(' ')[2], 'base64').toString() === '\0login\0richtiger-schluessel' ? '235 ok\r\n' : '535 falsch\r\n');
    else if (/^DATA/i.test(z)) { daten = ''; c.write('354 los\r\n'); } else if (/^QUIT/i.test(z)) c.end('221 bye\r\n'); else c.write('250 ok\r\n'); } });
});
await new Promise(ok => smtp.listen(2525, '127.0.0.1', () => ok(0)));
test.after(async () => { smtp.close(); await s.ende(); });
const { ersterZugang } = await import('../server/konten.js'), { q } = await import('../server/db.js'), admin = browser(s.basis);
// beide Cookies (Zugang und Sitzung) zusammen schicken
let cookie = ''; const mit = async (m, p, d) => { const r = await admin[m](p, ...(m === 'get' ? [{ cookie }] : [d, { cookie }])); const c = r.kopf.get('set-cookie'); if (c) { const [n] = c.split('='); cookie = [...cookie.split('; ').filter(x => x && !x.startsWith(n + '=')), c.split(';')[0]].join('; '); } return r; };
await mit('post', '/api/zugang', { passwort: 'startpasswort' });
await mit('post', '/api/admin/einladung', { token: (await ersterZugang()).split('einladung=')[1], name: 'Test', email: 'admin@example.org', passwort: 'nur-fuer-tests-123' });
await mit('put', '/api/admin/zweifaktor', { code: totp((await mit('post', '/api/admin/zweifaktor', {})).j.geheimnis) });

test('E-Mail-Versand: geprüft, verschlüsselt, sofort aktiv', async () => {
  const b = { host: '127.0.0.1', port: 2525, benutzer: 'login', passwort: 'falsch', name: 'SCHÄFER Konfigurator', adresse: 'absender@example.org' };
  let r = await mit('put', '/api/admin/mail', b); assert.equal(r.status, 400); assert.match(r.j.fehler, /Login oder Schlüssel/); assert.equal((await mit('post', '/api/admin/mail/test', {})).status, 409);
  for (const x of [{ host: 'kein host' }, { port: 22 }, { adresse: 'x' }, { benutzer: '' }, { passwort: '' }]) assert.equal((await mit('put', '/api/admin/mail', { ...b, ...x })).status, 400, JSON.stringify(x));
  r = await mit('put', '/api/admin/mail', { ...b, passwort: 'richtiger-schluessel' }); assert.equal(r.status, 200, r.buf.toString());
  const t = await mit('get', '/api/admin/team'); assert.equal(t.j.mail.bereit, true); assert.doesNotMatch(t.buf.toString(), /richtiger-schluessel/); assert.doesNotMatch(JSON.stringify(await q.alle('SELECT * FROM werte')), /richtiger-schluessel/);
  assert.equal((await mit('post', '/api/admin/mail/test', {})).j.an, 'admin@example.org'); assert.match(post.at(-1), /^From: .*<absender@example\.org>/m); assert.match(post.at(-1), /^To: admin@example\.org/m);
  assert.equal((await mit('put', '/api/admin/mail', { ...b, passwort: '', name: 'Neu' })).status, 200, 'leer behält den Schlüssel');
  assert.equal((await mit('put', '/api/admin/mail', { ...b, passwort: '', host: 'smtp.example.org' })).status, 400, 'Schlüssel geht nie an einen anderen Server');
  r = await mit('post', '/api/anfrage', { einwilligung: true, kontakt: { name: 'Eva', email: 'eva@example.org' }, positionen: [{ produkt: 'kl26', werte: {}, menge: 1 }] }); assert.equal(r.j.bestaetigung, true); assert.match(post.at(-1), /^To: eva@example\.org/m);
});
test('Entwicklerpasswort: gilt sofort, alte Zugänge enden, der eigene bleibt', async () => {
  const anderer = browser(s.basis); await anderer.post('/api/zugang', { passwort: 'startpasswort' }); assert.equal((await anderer.get('/')).status, 200);
  assert.equal((await mit('put', '/api/admin/vorschaupasswort', { passwort: 'kurz' })).status, 400); assert.equal((await browser(s.basis).put('/api/admin/vorschaupasswort', { passwort: 'einbruch123' })).status, 401);
  assert.equal((await mit('put', '/api/admin/vorschaupasswort', { passwort: 'neues-passwort' })).status, 200); assert.equal((await mit('get', '/')).status, 200);
  assert.equal((await anderer.get('/')).status, 401); assert.equal((await anderer.post('/api/zugang', { passwort: 'startpasswort' })).status, 401); assert.equal((await anderer.post('/api/zugang', { passwort: 'neues-passwort' })).status, 200); assert.equal((await anderer.get('/')).status, 200);
});
