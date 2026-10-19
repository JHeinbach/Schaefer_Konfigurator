/* =====================================================================
   SCHÄFER Konfigurator Live – Zwei-Faktor-Anmeldung für Mitarbeiter (TOTP)
   ---------------------------------------------------------------------
   Inhalt
     1. Rechenbausteine: RFC-6238-Testvektoren, Verschlüsselung an Konto und Schlüssel gebunden
     2. Einrichten: QR-Code ohne externen Dienst, Bestätigung mit erstem Code, Geheimnis/Codes nie im Klartext gespeichert
     3. Anmeldung in zwei Schritten: ohne Code keine Sitzung, mit Code Sitzung
     4. Falscher Code wird gedrosselt (auch bei vielen gleichzeitigen Versuchen)
     5. Derselbe Code wird kein zweites Mal angenommen (auch nicht gleichzeitig)
     6. Wiederherstellungscode gilt genau einmal
     7. Zurücksetzen durch die Verwaltung (mit Protokoll), nicht durch andere Rollen, nicht für sich selbst
     8. Pflicht per Umgebungsvariable: Einrichtung vor der ersten Sitzung; Abschalten gesperrt
     9. Ohne Schlüssel: nichts wird geprüft (503), keine Anmeldung ohne zweiten Faktor

   Zeit: Codes wechseln alle 30 Sekunden. Der Test verschiebt Date.now() (later), statt zu warten.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN } from './helpers.mjs';
import * as totp from '../server/lib/totp.js';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());
const { config } = await import('../server/lib/config.js');
const { q } = await import('../server/lib/db.js');
const security = await import('../server/lib/data/securityService.js');
const mfa = await import('../server/lib/data/mfaService.js');

// Uhr vorstellen: jeder Aufruf schiebt die Zeit (Server und Test laufen im selben Prozess)
const realNow = Date.now;
let offset = 0;
Date.now = () => realNow() + offset;
const later = (sec = 30) => { offset += sec * 1000; };
test.after(() => { Date.now = realNow; });
const codeNow = secret => totp.codeAt(secret, totp.stepAt());
const resetThrottle = async id => { await security.clearFailures('2fa:' + id); await security.clearFailures('ip:127.0.0.1'); };

const adminPw = strongPw(), veraPw = strongPw();
const VERA = 'vera@test.schaefer.example';
let admin, adminId, adminSecret, adminCodes;
let veraId;

/* 1. Rechenbausteine */
test('RFC 6238: Testvektoren (SHA-1) und Codeprüfung mit ±1 Zeitschritt', () => {
  const s = totp.base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(s, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  for (const [t, exp] of [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']]) {
    assert.equal(totp.codeAt(s, Math.floor(t / 30), 8), exp, `T=${t}`);
  }
  const ms = 1234567890 * 1000, step = Math.floor(1234567890 / 30);
  assert.equal(totp.matchStep(s, totp.codeAt(s, step), ms), step);
  assert.equal(totp.matchStep(s, totp.codeAt(s, step - 1), ms), step - 1);
  assert.equal(totp.matchStep(s, totp.codeAt(s, step + 2), ms), null, 'zwei Schritte daneben gilt nicht mehr');
  assert.equal(totp.matchStep(s, 'abcdef', ms), null);
});
test('Geheimnis ist verschlüsselt und an Konto und Schlüssel gebunden', () => {
  const k = 'k'.repeat(40), s = totp.newSecret();
  const enc = totp.encryptSecret(k, s, 'konto-a');
  assert.ok(!enc.includes(s));
  assert.equal(totp.decryptSecret(k, enc, 'konto-a'), s);
  assert.equal(totp.decryptSecret(k, enc, 'konto-b'), null, 'auf ein anderes Konto kopiert: unbrauchbar');
  assert.equal(totp.decryptSecret('x'.repeat(40), enc, 'konto-a'), null, 'falscher Schlüssel: unbrauchbar');
  assert.notEqual(totp.encryptSecret(k, s, 'konto-a'), enc, 'jedes Mal neuer Zufallswert (IV)');
});

/* 2. Einrichten */
test('Einrichten: QR-Code als SVG, falscher Code abgelehnt, erster Code bestätigt, 10 Wiederherstellungscodes', async () => {
  admin = await unlocked(B);
  assert.equal((await admin.post('/api/auth/mitarbeiter/registrieren', { name: 'Admin Test', email: TEST_ADMIN, passwort: adminPw })).j.aktiv, true);
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw })).status, 200);
  let st = await admin.get('/api/auth/zwei-faktor');
  assert.equal(st.status, 200); assert.equal(st.j.aktiv, false); assert.equal(st.j.verfuegbar, true); assert.equal(st.j.pflicht, false);
  adminId = (await admin.get('/api/auth/ich')).j.user.id;

  const s = await admin.post('/api/auth/zwei-faktor/einrichten');
  assert.equal(s.status, 200);
  assert.match(s.j.qr, /^<svg [^>]*viewBox="0 0 \d+ \d+"/);
  assert.ok(!/https?:\/\//.test(s.j.qr.replace('http://www.w3.org/2000/svg', '')), 'kein externer Dienst im QR-Code');
  assert.match(s.j.adresse, /^otpauth:\/\/totp\/SCH%C3%84FER%20Konfigurator:admin%40test\.schaefer\.example\?secret=[A-Z2-7]{32}&issuer=/);
  adminSecret = s.j.geheimnis.replace(/ /g, '');

  const wrong = await admin.post('/api/auth/zwei-faktor/bestaetigen', { code: String((Number(codeNow(adminSecret)) + 1) % 1e6).padStart(6, '0') });
  assert.equal(wrong.status, 401); assert.equal(wrong.j.code, 'code_falsch'); assert.ok(wrong.j.hinweis);
  const ok = await admin.post('/api/auth/zwei-faktor/bestaetigen', { code: codeNow(adminSecret) });
  assert.equal(ok.status, 200);
  adminCodes = ok.j.codes;
  assert.equal(adminCodes.length, 10); assert.equal(new Set(adminCodes).size, 10);
  for (const c of adminCodes) assert.match(c, /^[0-9a-hjkmnp-tv-z]{5}-[0-9a-hjkmnp-tv-z]{5}$/);

  st = await admin.get('/api/auth/zwei-faktor');
  assert.equal(st.j.aktiv, true); assert.equal(st.j.restCodes, 10); assert.ok(st.j.seit);
  assert.equal((await admin.post('/api/auth/zwei-faktor/einrichten')).j.code, 'zwei_faktor_aktiv', 'bestätigtes Geheimnis wird nie überschrieben');

  // In der Datenbank: weder Geheimnis noch Wiederherstellungscode im Klartext
  const row = await q.one('SELECT secret_enc, confirmed_at FROM staff_mfa WHERE profile_id = $1', adminId);
  assert.ok(row.confirmed_at); assert.ok(!row.secret_enc.includes(adminSecret));
  const hashes = (await q.all('SELECT code_hash FROM staff_recovery_codes WHERE profile_id = $1', adminId)).map(r => r.code_hash).join(' ');
  for (const c of adminCodes) assert.ok(!hashes.includes(c.replace('-', '')));
  const log = (await admin.get('/api/intern/protokoll?suche=zwei-faktor-eingerichtet')).j.items;
  assert.ok(log.some(e => e.actor === TEST_ADMIN));
});

/* 3. Anmeldung in zwei Schritten */
test('Anmeldung: nach dem Passwort noch keine Sitzung; mit Code angemeldet', async () => {
  later();
  const c = await unlocked(B);
  const r = await c.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  assert.equal(r.status, 200); assert.equal(r.j.zweiterSchritt, 'code');
  assert.equal((await c.get('/api/auth/ich')).j.user, null, 'ohne Code keine Sitzung');
  assert.equal((await c.get('/api/intern/uebersicht')).status, 401);
  // Code ohne vorherigen Passwortschritt (anderes Gerät) → abgelaufen
  const other = await unlocked(B);
  const x = await other.post('/api/auth/mitarbeiter/code', { code: codeNow(adminSecret) });
  assert.equal(x.status, 401); assert.equal(x.j.code, 'zwei_faktor_abgelaufen');
  // Richtiger Code → Sitzung; offener Schritt ist danach verbraucht
  const ok = await c.post('/api/auth/mitarbeiter/code', { code: ' ' + codeNow(adminSecret).replace(/^(\d{3})/, '$1 ') });
  assert.equal(ok.status, 200); assert.equal(ok.j.art, 'app');
  assert.equal((await c.get('/api/auth/ich')).j.user.email, TEST_ADMIN);
  assert.equal((await c.get('/api/intern/uebersicht')).status, 200);
  assert.equal((await c.post('/api/auth/mitarbeiter/code', { code: codeNow(adminSecret) })).j.code, 'zwei_faktor_abgelaufen');
  // Konten ohne Zwei-Faktor melden sich weiterhin direkt an
  await admin.post('/api/auth/mitarbeiter/registrieren', { name: 'Vera Vertrieb', email: VERA, passwort: veraPw });
  veraId = (await admin.get('/api/intern/team')).j.items.find(u => u.email === VERA).id;
  assert.equal((await admin.put(`/api/intern/team/${veraId}`, { status: 'aktiv', role: 'vertrieb' })).status, 200);
  const v = await unlocked(B);
  const vr = await v.post('/api/auth/mitarbeiter', { email: VERA, passwort: veraPw });
  assert.equal(vr.status, 200); assert.equal(vr.j.zweiterSchritt, undefined);
  assert.equal((await v.get('/api/auth/ich')).j.user.email, VERA);
  // Teamliste zeigt den Zustand
  const team = (await admin.get('/api/intern/team')).j.items;
  assert.equal(team.find(u => u.email === TEST_ADMIN).zweiFaktor, true);
  assert.equal(team.find(u => u.email === VERA).zweiFaktor, false);
});

/* 4. Drossel */
test('Falsche Codes werden gedrosselt: nach 6 Fehlversuchen hilft auch der richtige Code nicht', async () => {
  later();
  const c = await unlocked(B);
  await c.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  const bad = String((Number(codeNow(adminSecret)) + 500000) % 1e6).padStart(6, '0');
  await resetThrottle(adminId);   // frühere Fehlversuche dieser Adresse (Einrichtungstest) zählen sonst mit
  for (let i = 0; i < 6; i++) assert.equal((await c.post('/api/auth/mitarbeiter/code', { code: bad })).status, 401);
  const blocked = await c.post('/api/auth/mitarbeiter/code', { code: codeNow(adminSecret) });
  assert.equal(blocked.status, 429); assert.equal(blocked.j.code, 'gedrosselt');
  assert.equal((await c.get('/api/auth/ich')).j.user, null);
  // Neues Passwort-Login hebt die Sperre nicht auf (Schlüssel je Konto, nicht je Schritt)
  await c.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  assert.equal((await c.post('/api/auth/mitarbeiter/code', { code: codeNow(adminSecret) })).status, 429);
  const log = (await admin.get('/api/intern/protokoll?suche=zwei-faktor-fehlversuch')).j.items;
  assert.ok(log.length >= 6);
  await resetThrottle(adminId);
});
test('20 gleichzeitige falsche Codes: höchstens 6 werden geprüft', async () => {
  const c = await unlocked(B);
  await c.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => c.post('/api/auth/mitarbeiter/code', { code: String(100000 + i) })));
  assert.ok(rs.filter(r => r.status === 401).length <= 6);
  assert.ok(rs.filter(r => r.status === 429).length >= 14);
  await resetThrottle(adminId);
});

/* 5. Wiederverwendung */
test('Ein bereits verwendeter Code wird abgelehnt – auch bei gleichzeitigen Anmeldungen', async () => {
  later();
  const code = codeNow(adminSecret);
  const a = await unlocked(B);
  await a.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  assert.equal((await a.post('/api/auth/mitarbeiter/code', { code })).status, 200);
  const b = await unlocked(B);
  await b.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  const again = await b.post('/api/auth/mitarbeiter/code', { code });
  assert.equal(again.status, 401); assert.equal(again.j.code, 'code_verwendet');
  // Auch ein älterer (noch im Toleranzfenster liegender) Code gilt nicht mehr
  const older = totp.codeAt(adminSecret, totp.stepAt() - 1);
  assert.equal((await b.post('/api/auth/mitarbeiter/code', { code: older })).j.code, 'code_verwendet');
  // Atomar: von zwei gleichzeitigen Verbrauchsversuchen desselben Zeitschritts gewinnt genau einer
  later();
  const step = totp.stepAt();
  const res = await Promise.all([mfa.useStep(adminId, step), mfa.useStep(adminId, step), mfa.useStep(adminId, step)]);
  assert.equal(res.filter(Boolean).length, 1);
  await resetThrottle(adminId);
});

/* 6. Wiederherstellungscodes */
test('Wiederherstellungscode gilt genau einmal (Schreibweise egal) und ersetzt die App', async () => {
  const c = await unlocked(B);
  await c.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  const r = await c.post('/api/auth/mitarbeiter/code', { code: adminCodes[0].toUpperCase().replace('-', ' ') });
  assert.equal(r.status, 200); assert.equal(r.j.art, 'wiederherstellung'); assert.equal(r.j.restCodes, 9);
  const d = await unlocked(B);
  await d.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw });
  const again = await d.post('/api/auth/mitarbeiter/code', { code: adminCodes[0] });
  assert.equal(again.status, 401); assert.equal(again.j.code, 'code_falsch');
  assert.equal((await d.get('/api/auth/ich')).j.user, null);
  assert.equal((await admin.get('/api/auth/zwei-faktor')).j.restCodes, 9);
  // Neue Codes nur mit App-Code; danach gelten die alten nicht mehr
  assert.equal((await admin.post('/api/auth/zwei-faktor/codes', { code: adminCodes[1] })).status, 401, 'nicht mit einem Wiederherstellungscode');
  later();
  const renewed = await admin.post('/api/auth/zwei-faktor/codes', { code: codeNow(adminSecret) });
  assert.equal(renewed.status, 200); assert.equal(renewed.j.codes.length, 10);
  assert.equal((await d.post('/api/auth/mitarbeiter/code', { code: adminCodes[2] })).j.code, 'code_falsch');
  assert.equal((await d.post('/api/auth/mitarbeiter/code', { code: renewed.j.codes[0] })).status, 200);
  adminCodes = renewed.j.codes.slice(1);
  await resetThrottle(adminId);
});

/* 7. Zurücksetzen durch die Verwaltung */
test('Verwaltung setzt Zwei-Faktor zurück: Person abgemeldet, protokolliert; andere Rollen dürfen das nicht', async () => {
  later();
  const v = await unlocked(B);
  await v.post('/api/auth/mitarbeiter', { email: VERA, passwort: veraPw });
  const s = await v.post('/api/auth/zwei-faktor/einrichten');
  const veraSecret = s.j.geheimnis.replace(/ /g, '');
  assert.equal((await v.post('/api/auth/zwei-faktor/bestaetigen', { code: codeNow(veraSecret) })).status, 200);
  // Vertrieb darf niemanden zurücksetzen
  const denied = await v.post(`/api/intern/team/${adminId}/zwei-faktor-zuruecksetzen`);
  assert.equal(denied.status, 403); assert.equal(denied.j.code, 'keine_berechtigung');
  // Verwaltung nicht für sich selbst
  assert.equal((await admin.post(`/api/intern/team/${adminId}/zwei-faktor-zuruecksetzen`)).j.code, 'selbst');
  // Zurücksetzen
  const r = await admin.post(`/api/intern/team/${veraId}/zwei-faktor-zuruecksetzen`);
  assert.equal(r.status, 200);
  assert.equal((await v.get('/api/auth/ich')).j.user, null, 'Sitzung beendet');
  assert.equal((await admin.post(`/api/intern/team/${veraId}/zwei-faktor-zuruecksetzen`)).j.code, 'zwei_faktor_aus');
  const log = (await admin.get('/api/intern/protokoll?suche=zwei-faktor-zurueckgesetzt')).j.items;
  assert.ok(log.some(e => e.actor === TEST_ADMIN && e.object === VERA));
  // Danach wieder nur mit Passwort
  const again = await v.post('/api/auth/mitarbeiter', { email: VERA, passwort: veraPw });
  assert.equal(again.status, 200); assert.equal(again.j.zweiterSchritt, undefined);
  assert.equal(await mfa.isConfirmed(veraId), false);
});

/* 8. Pflicht */
test('Pflicht für die Rolle: erst einrichten, dann Sitzung; Abschalten gesperrt; freiwillig abschaltbar', async () => {
  config.totp.required = ['vertrieb'];
  try {
    later();
    const v = await unlocked(B);
    const r = await v.post('/api/auth/mitarbeiter', { email: VERA, passwort: veraPw });
    assert.equal(r.status, 200); assert.equal(r.j.zweiterSchritt, 'einrichten');
    assert.equal((await v.get('/api/auth/ich')).j.user, null);
    assert.equal((await v.post('/api/auth/mitarbeiter/code', { code: '123456' })).j.code, 'zwei_faktor_abgelaufen', 'Code-Schritt passt nicht zur Einrichtung');
    const s = await v.post('/api/auth/mitarbeiter/einrichten');
    assert.match(s.j.qr, /^<svg /);
    const secret = s.j.geheimnis.replace(/ /g, '');
    const done = await v.post('/api/auth/mitarbeiter/einrichten/bestaetigen', { code: codeNow(secret) });
    assert.equal(done.status, 200); assert.equal(done.j.codes.length, 10);
    assert.equal((await v.get('/api/auth/ich')).j.user.email, VERA);
    const st = await v.get('/api/auth/zwei-faktor');
    assert.equal(st.j.aktiv, true); assert.equal(st.j.pflicht, true);
    later();
    const off = await v.post('/api/auth/zwei-faktor/aus', { passwort: veraPw, code: codeNow(secret) });
    assert.equal(off.status, 409); assert.equal(off.j.code, 'zwei_faktor_pflicht');
  } finally { config.totp.required = []; }
  // Ohne Pflicht: Admin schaltet selbst ab – nur mit Passwort UND Code
  later();
  assert.equal((await admin.post('/api/auth/zwei-faktor/aus', { passwort: 'falsch-falsch', code: codeNow(adminSecret) })).j.code, 'passwort_alt');
  const off = await admin.post('/api/auth/zwei-faktor/aus', { passwort: adminPw, code: codeNow(adminSecret) });
  assert.equal(off.status, 200);
  assert.equal((await admin.get('/api/auth/zwei-faktor')).j.aktiv, false);
  await resetThrottle(adminId);
});

/* 9. Ohne Schlüssel */
test('Ohne TOTP_SCHLUESSEL: Konto mit Zwei-Faktor wird nicht ohne zweiten Faktor angemeldet (503)', async () => {
  const key = config.totp.key;
  config.totp.key = '';
  try {
    const v = await unlocked(B);
    const r = await v.post('/api/auth/mitarbeiter', { email: VERA, passwort: veraPw });
    assert.equal(r.status, 503); assert.equal(r.j.code, 'zwei_faktor_schluessel'); assert.ok(r.j.hinweis);
    assert.equal((await v.get('/api/auth/ich')).j.user, null);
    assert.equal((await admin.post('/api/auth/zwei-faktor/einrichten')).status, 503);
  } finally { config.totp.key = key; }
});
