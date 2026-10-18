/* =====================================================================
   SCHÄFER Konfigurator Live – Einmal-Zugangscodes
   ---------------------------------------------------------------------
   Inhalt
     1. Nur die Verwaltung legt Codes an; Code wird einmal im Klartext geliefert
     2. Einlösen: Zugang mit Ablaufzeit, zweites Einlösen abgelehnt, Schreibweise egal
     3. Konto während des Code-Zugangs → Herkunft sichtbar, verwaltbar, löschbar
     4. Widerrufen beendet den laufenden Zugang; abgelaufene/gefälschte Cookies gesperrt
     5. Löschen: Codes mit Konten bleiben, eigenes Mitarbeiterkonto nicht löschbar
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, unlocked, strongPw, TEST_ADMIN } from './helpers.mjs';
import { createCodeGateToken } from '../shared/gate-token.js';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

let admin, adminId, rep, codeA, codeB, gast, kundeId;
const maxAge = c => Number((/Max-Age=(\d+)/.exec(c) || [])[1]);

/* 1. Anlegen */
test('Verwaltung legt Einmal-Codes an, Vertrieb darf das nicht', async () => {
  admin = await unlocked(B);
  const pw = strongPw();
  await admin.post('/api/auth/mitarbeiter/registrieren', { name: 'Admin Test', email: TEST_ADMIN, passwort: pw });
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
  adminId = (await admin.get('/api/auth/ich')).j.user.id;

  let r = await admin.post('/api/intern/zugangscodes', { label: 'Max Muster', minuten: 60, tage: 7, anzahl: 2 });
  assert.equal(r.status, 200);
  assert.equal(r.j.codes.length, 2);
  [codeA, codeB] = r.j.codes;
  assert.match(codeA.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.ok(codeA.link.endsWith('/zugang?code=' + codeA.code));
  assert.equal(codeA.status, 'offen'); assert.equal(codeA.minuten, 60);
  // Liste enthält nie den Klartext
  r = await admin.get('/api/intern/zugangscodes');
  assert.equal(r.status, 200);
  assert.ok(!r.text.includes(codeA.code));
  assert.equal(r.j.items.find(c => c.id === codeA.id).hint, codeA.code.slice(-4));
  // ungültige Eingaben werden erklärt
  assert.equal((await admin.post('/api/intern/zugangscodes', { minuten: 7 })).j.code, 'dauer');
  assert.equal((await admin.post('/api/intern/zugangscodes', { anzahl: 50 })).j.code, 'anzahl');

  rep = await unlocked(B);
  const rp = strongPw();
  await rep.post('/api/auth/mitarbeiter/registrieren', { name: 'Vera Vertrieb', email: 'vera@test.schaefer.example', passwort: rp });
  const vera = (await admin.get('/api/intern/team')).j.items.find(u => u.email === 'vera@test.schaefer.example');
  await admin.put(`/api/intern/team/${vera.id}`, { status: 'aktiv', role: 'vertrieb' });
  await rep.post('/api/auth/mitarbeiter', { email: 'vera@test.schaefer.example', passwort: rp });
  assert.equal((await rep.get('/api/intern/zugangscodes')).status, 403);
  assert.equal((await rep.post('/api/intern/zugangscodes', {})).status, 403);
});

/* 2. Einlösen */
test('Code öffnet den Zugang für die gewählte Zeit und gilt nur einmal', async () => {
  gast = client(B);
  assert.equal((await gast.get('/api/katalog')).status, 401);
  const res = await gast.post('/api/zugang', { code: codeA.code }, { raw: true });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.art, 'code'); assert.equal(d.minuten, 60);
  const cookie = res.headers.getSetCookie().find(c => c.includes('skl_zugang'));
  assert.equal(maxAge(cookie), 3600);
  const [kv] = cookie.split(';'); const i = kv.indexOf('='); gast.jar.set(kv.slice(0, i), kv.slice(i + 1));
  assert.equal((await gast.get('/api/katalog')).status, 200);
  const st = (await gast.get('/api/zugang/status')).j;
  assert.equal(st.art, 'code'); assert.equal(st.aktiv, true);
  assert.ok(Math.abs(new Date(st.bis) - Date.now() - 3600e3) < 60e3);

  // zweites Einlösen (anderes Gerät) wird mit Erklärung abgelehnt
  const other = client(B);
  const again = await other.post('/api/zugang', { code: codeA.code });
  assert.equal(again.status, 410); assert.equal(again.j.code, 'code_benutzt'); assert.ok(again.j.hinweis);
  // unbekannter Code
  const bad = await other.post('/api/zugang', { code: 'ABCD-EFGH-JK23' });
  assert.equal(bad.status, 401); assert.equal(bad.j.code, 'code_unbekannt');
  // Schreibweise egal (klein, ohne Bindestriche) – auch im Passwortfeld
  const loose = await other.post('/api/zugang', { passwort: codeB.code.toLowerCase().replace(/-/g, ' ') });
  assert.equal(loose.status, 200); assert.equal(loose.j.art, 'code');

  const list = (await admin.get('/api/intern/zugangscodes')).j.items;
  const a = list.find(c => c.id === codeA.id);
  assert.equal(a.status, 'aktiv'); assert.ok(a.eingeloestAm); assert.ok(a.zugangBis);
});

/* 3. Konto während des Code-Zugangs */
test('Konten aus Code-Zugängen sind markiert und verwaltbar', async () => {
  const r = await gast.post('/api/auth/kunde/registrieren', { firma: 'Beispiel GmbH', name: 'Max Muster', email: 'max@beispiel.example', passwort: strongPw(), einwilligung: true });
  assert.equal(r.status, 200);
  const z = (await admin.get('/api/intern/zugangscodes')).j;
  const konto = z.konten.find(k => k.email === 'max@beispiel.example');
  assert.ok(konto); assert.equal(konto.art, 'kunde'); assert.equal(konto.codeId, codeA.id);
  assert.equal(z.items.find(c => c.id === codeA.id).konten.length, 1);
  kundeId = konto.id;
  assert.equal((await admin.get(`/api/intern/kunden/${kundeId}`)).j.item.zugangscode, codeA.id);
  // sperren und entsperren über die bestehenden Kundenaktionen
  assert.equal((await admin.post(`/api/intern/kunden/${kundeId}/sperren`, { gesperrt: true })).j.loginStatus, 'gesperrt');
  assert.equal((await gast.get('/api/auth/ich')).j.user, null);
  assert.equal((await admin.post(`/api/intern/kunden/${kundeId}/sperren`, { gesperrt: false })).j.loginStatus, 'aktiv');
  // Konto mit Passwort-Zugang hat keine Code-Herkunft
  assert.equal((await admin.get('/api/intern/team')).j.items.find(u => u.email === TEST_ADMIN).zugangscode, null);
});

/* 4. Widerrufen, Ablauf, Fälschung */
test('Widerrufen beendet den laufenden Zugang; abgelaufene und gefälschte Cookies gelten nicht', async () => {
  assert.equal((await admin.post(`/api/intern/zugangscodes/${codeA.id}/widerrufen`)).status, 200);
  const st = (await gast.get('/api/zugang/status')).j;
  assert.equal(st.aktiv, false); assert.equal(st.widerrufen, true);
  // Schnittstelle lehnt ab und löscht das Cookie (sonst ließe die Middleware die Seite weiter durch → Neulade-Schleife)
  const r = await gast.get('/api/katalog', { raw: true });
  assert.equal(r.status, 401); assert.equal((await r.json()).code, 'zugang');
  const set = r.headers.getSetCookie();
  assert.ok(set.some(c => /^skl_zugang=;.*Max-Age=0/.test(c)));
  assert.ok(set.some(c => c.startsWith('skl_zugang_info=beendet')));
  assert.ok(!gast.jar.has('skl_zugang'));
  assert.equal((await admin.get('/api/intern/zugangscodes')).j.items.find(c => c.id === codeA.id).status, 'widerrufen');

  const secret = process.env.ZUGANG_SCHLUESSEL;
  const expired = client(B);
  expired.jar.set('skl_zugang', await createCodeGateToken(secret, codeB.id, -1));
  assert.equal((await expired.get('/api/zugang/status')).j.abgelaufen, true);
  assert.equal((await expired.get('/api/katalog')).status, 401);
  assert.ok(!expired.jar.has('skl_zugang'));   // abgelaufenes Cookie wird ebenfalls entfernt

  // Code-Nummer im Cookie austauschen → Signatur passt nicht mehr
  const valid = await createCodeGateToken(secret, codeB.id, 30);
  const forged = client(B);
  forged.jar.set('skl_zugang', valid.replace(`.${codeB.id}.`, `.${codeB.id + 1000}.`));
  assert.equal((await forged.get('/api/katalog')).status, 401);
  const ok = client(B); ok.jar.set('skl_zugang', valid);
  assert.equal((await ok.get('/api/katalog')).status, 200);
});

/* 5. Löschen */
test('Codes mit Konten bleiben erhalten; Konten lassen sich löschen; eigenes Konto nicht', async () => {
  let r = await admin.del(`/api/intern/zugangscodes/${codeA.id}`);
  assert.equal(r.status, 409); assert.equal(r.j.code, 'code_hat_konten');
  assert.equal((await rep.del(`/api/intern/kunden/${kundeId}`)).status, 403);
  assert.equal((await admin.del(`/api/intern/kunden/${kundeId}`)).status, 200);
  assert.equal((await admin.get(`/api/intern/kunden/${kundeId}`)).status, 404);
  assert.equal((await admin.del(`/api/intern/zugangscodes/${codeA.id}`)).status, 200);
  assert.ok(!(await admin.get('/api/intern/zugangscodes')).j.items.some(c => c.id === codeA.id));

  r = await admin.del(`/api/intern/team/${adminId}`);
  assert.equal(r.status, 409); assert.equal(r.j.code, 'selbst');
  const vera = (await admin.get('/api/intern/team')).j.items.find(u => u.email === 'vera@test.schaefer.example');
  assert.equal((await admin.del(`/api/intern/team/${vera.id}`)).status, 200);
  assert.equal((await rep.get('/api/intern/uebersicht')).status, 401);

  const log = (await admin.get('/api/intern/protokoll?suche=zugangscode')).j.items.map(a => a.action);
  for (const a of ['zugangscode-erstellt', 'zugangscode-eingeloest', 'zugangscode-widerrufen', 'zugangscode-geloescht']) assert.ok(log.includes(a), a);
});
