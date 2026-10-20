/* =====================================================================
   SCHÄFER Konfigurator Live – Konten per E-Mail: Bestätigung, Passwort vergessen, Benachrichtigungen
   ---------------------------------------------------------------------
   Inhalt
     1. Kundenkonto: Passwort zweimal gleich, Konto erst nach Bestätigung, Link genau einmal,
        nur der neueste Link gilt, Rücksprung nur auf eigene Seiten
     2. Keine Verräter: gleiche Antwort für bekannte und unbekannte Adressen – Unterschied nur in der E-Mail
     3. Passwort vergessen: Link per E-Mail, neues Passwort zweimal, alte Links/Sitzungen ungültig, Hinweis-E-Mail
     4. Passwort ändern: Wiederholung Pflicht, Hinweis-E-Mail
     5. Vom Vertrieb angelegter Kunde aktiviert sein Konto selbst; gesperrte Konten bleiben gesperrt
     6. Mitarbeiter: Bestätigung → wartet, Verwaltung wird benachrichtigt, Freischaltung per E-Mail
     7. Drossel je E-Mail-Adresse; Namen werden in E-Mails maskiert
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff, lastMail, tokenIn } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());
const { q } = await import('../server/lib/db.js');
const { outbox } = await import('../server/lib/mail.js');
// Viele Registrierungen von derselben Testadresse: Drossel zwischen den Tests zurücksetzen (wird in 7. eigens geprüft)
const resetThrottle = () => q.run('DELETE FROM auth_throttle');
const mailsTo = to => outbox.filter(m => m.to === to);

let admin;
const adminPw = strongPw();
test('Vorbereitung: erstes Verwaltungskonto über Bestätigungslink', async () => {
  admin = await unlocked(B);
  const r = await registerStaff(admin, { name: 'Admin Test', email: TEST_ADMIN, passwort: adminPw });
  assert.equal(r.status, 200); assert.equal(r.j.aktiv, true);
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw })).status, 200);
});

/* 1. Kundenkonto */
const KUNDE = 'klara@kunde.example', klaraPw = strongPw();
test('Registrierung: Passwort muss zweimal gleich eingegeben werden', async () => {
  const c = await unlocked(B);
  const base = { firma: 'Klar GmbH', name: 'Klara Klar', email: KUNDE, passwort: klaraPw, einwilligung: true };
  let r = await c.post('/api/auth/kunde/registrieren', { ...base, passwortWiederholung: klaraPw + 'x' });
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_ungleich'); assert.ok(r.j.hinweis);
  r = await c.post('/api/auth/kunde/registrieren', base);   // Wiederholung fehlt ganz
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_ungleich');
  assert.equal(mailsTo(KUNDE).length, 0, 'ohne gültige Eingabe keine E-Mail');
});
let klara, klaraPwNow;
test('Kundenkonto entsteht erst nach dem Klick auf den Link – danach angemeldet, Link nur einmal', async () => {
  await resetThrottle();
  klara = await unlocked(B);
  let r = await klara.post('/api/auth/kunde/registrieren', { firma: 'Klar GmbH', name: 'Klara Klar', email: KUNDE, passwort: klaraPw, passwortWiederholung: klaraPw, einwilligung: true, weiter: '/konfigurator?p=spind' });
  assert.equal(r.status, 200); assert.equal(r.j.bestaetigen, true); assert.match(r.j.meldung, /E-Mail/);
  assert.equal((await klara.get('/api/auth/ich')).j.user, null, 'noch nicht angemeldet');
  // Vor der Bestätigung gibt es kein Konto: Anmeldung scheitert, der Kunde erscheint nirgends
  assert.equal((await klara.post('/api/auth/kunde', { email: KUNDE, passwort: klaraPw })).status, 401);
  assert.equal((await q.one('SELECT count(*)::int AS n FROM customers WHERE email = $1', KUNDE)).n, 0);
  const mail = await lastMail(KUNDE, 'registrierung-kunde');
  assert.ok(mail, 'Bestätigungs-E-Mail'); assert.match(mail.subject, /bestätigen/i);
  assert.match(mail.html, /E-Mail-Adresse bestätigen/); assert.match(mail.text, /\/portal\?bestaetigen=/);
  const token = tokenIn(mail, 'bestaetigen');
  assert.equal((await klara.get(`/api/auth/bestaetigen/${token}`)).j.zustand, 'offen');
  r = await klara.post(`/api/auth/bestaetigen/${token}`);
  assert.equal(r.status, 200); assert.equal(r.j.art, 'kunde'); assert.equal(r.j.weiter, '/konfigurator?p=spind');
  const me = (await klara.get('/api/auth/ich')).j.user;
  assert.equal(me.kind, 'kunde'); assert.equal(me.firma, 'Klar GmbH'); assert.equal(me.email, KUNDE);
  // Zweiter Klick (oder Virenscanner war schneller): kein Fehler, sondern „schon bestätigt“
  r = await (await unlocked(B)).post(`/api/auth/bestaetigen/${token}`);
  assert.equal(r.status, 200); assert.equal(r.j.schonBestaetigt, true);
  assert.equal((await q.one('SELECT count(*)::int AS n FROM customers WHERE email = $1', KUNDE)).n, 1, 'genau ein Konto');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email: KUNDE, passwort: klaraPw })).status, 200, 'Anmeldung mit dem gewählten Passwort');
});
test('Nur der zuletzt gesendete Link gilt; Rücksprung nur auf eigene Seiten', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'zweimal@kunde.example', pw1 = strongPw(), pw2 = strongPw();
  await c.post('/api/auth/kunde/registrieren', { firma: 'Zwei AG', name: 'Zora Zwei', email, passwort: pw1, passwortWiederholung: pw1, einwilligung: true, weiter: '//boese.example/x' });
  const first = tokenIn(await lastMail(email, 'registrierung-kunde'), 'bestaetigen');
  await c.post('/api/auth/kunde/registrieren', { firma: 'Zwei AG', name: 'Zora Zwei', email, passwort: pw2, passwortWiederholung: pw2, einwilligung: true, weiter: 'https://boese.example' });
  const second = tokenIn(await lastMail(email, 'registrierung-kunde'), 'bestaetigen');
  assert.notEqual(first, second);
  let r = await c.post(`/api/auth/bestaetigen/${first}`);
  assert.equal(r.status, 410); assert.equal(r.j.code, 'bestaetigung_ungueltig'); assert.ok(r.j.hinweis);
  assert.equal((await c.get(`/api/auth/bestaetigen/${first}`)).status, 410);
  r = await c.post(`/api/auth/bestaetigen/${second}`);
  assert.equal(r.status, 200); assert.equal(r.j.weiter, '', 'fremde Adressen werden nie Rücksprungziel');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email, passwort: pw1 })).status, 401, 'erste Eingabe gilt nicht');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email, passwort: pw2 })).status, 200, 'letzte Eingabe gilt');
  assert.equal((await c.post('/api/auth/bestaetigen/kurz')).status, 410);
});

/* 2. Keine Verräter */
test('Registrierung mit vorhandener Adresse: gleiche Antwort, E-Mail „Sie haben bereits ein Konto“', async () => {
  await resetThrottle();
  const c = await unlocked(B), pw = strongPw();
  const before = mailsTo(KUNDE).length;
  const r = await c.post('/api/auth/kunde/registrieren', { firma: 'Fremd', name: 'Fritz Fremd', email: KUNDE, passwort: pw, passwortWiederholung: pw, einwilligung: true });
  assert.equal(r.status, 200); assert.equal(r.j.bestaetigen, true);
  const fresh = await c.post('/api/auth/kunde/registrieren', { firma: 'Neu', name: 'Nina Neu', email: 'nina@kunde.example', passwort: pw, passwortWiederholung: pw, einwilligung: true });
  assert.deepEqual(Object.keys(r.j).sort(), Object.keys(fresh.j).sort(), 'Antwort verrät nicht, ob es das Konto gibt');
  assert.equal(r.j.meldung.replace(KUNDE, '#'), fresh.j.meldung.replace('nina@kunde.example', '#'));
  assert.equal(mailsTo(KUNDE).length, before + 1);
  const m = await lastMail(KUNDE);
  assert.equal(m.art, 'registrierung-vorhanden'); assert.match(m.text, /bereits/); assert.match(m.text, /\/portal\?vergessen=1/);
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email: KUNDE, passwort: klaraPw })).status, 200, 'bisheriges Passwort bleibt');
});

/* 3. Passwort vergessen */
test('Passwort vergessen: unbekannte und bekannte Adresse antworten gleich, nur die E-Mail unterscheidet sich', async () => {
  await resetThrottle();
  const c = await unlocked(B);
  const unknown = await c.post('/api/auth/passwort-vergessen', { email: 'niemand@kunde.example' });
  const known = await c.post('/api/auth/passwort-vergessen', { email: KUNDE });
  assert.equal(unknown.status, 200); assert.equal(known.status, 200);
  assert.equal(unknown.j.meldung.replace('niemand@kunde.example', '#'), known.j.meldung.replace(KUNDE, '#'));
  assert.equal((await lastMail('niemand@kunde.example')).art, 'passwort-kein-konto');
  assert.equal((await lastMail(KUNDE)).art, 'passwort-vergessen');
  assert.equal((await c.post('/api/auth/passwort-vergessen', { email: 'kein-at-zeichen' })).j.code, 'email_ungueltig');
});
test('Passwort vergessen: neues Passwort zweimal, alter Link und alte Sitzungen ungültig, Hinweis-E-Mail', async () => {
  await resetThrottle();
  const c = await unlocked(B);
  await c.post('/api/auth/passwort-vergessen', { email: KUNDE });
  const older = tokenIn(await lastMail(KUNDE, 'passwort-vergessen'), 'link');
  await c.post('/api/auth/passwort-vergessen', { email: KUNDE });
  const mail = await lastMail(KUNDE, 'passwort-vergessen');
  assert.match(mail.text, /60 Minuten|1 Stunde/); assert.match(mail.text, /\/portal\?link=/);
  const token = tokenIn(mail, 'link');
  assert.equal((await c.get(`/api/link/${older}`)).status, 410, 'nur der neueste Link gilt');
  const info = await c.get(`/api/link/${token}`);
  assert.equal(info.status, 200); assert.equal(info.j.zweck, 'passwort'); assert.equal(info.j.email, KUNDE);
  const neu = strongPw();
  let r = await c.post(`/api/link/${token}`, { passwort: neu, passwortWiederholung: neu + '!' });
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_ungleich');
  assert.equal((await c.get(`/api/link/${token}`)).status, 200, 'Tippfehler verbraucht den Link nicht');
  r = await c.post(`/api/link/${token}`, { passwort: neu, passwortWiederholung: neu });
  assert.equal(r.status, 200); assert.equal(r.j.art, 'kunde');
  assert.equal((await klara.get('/api/auth/ich')).j.user, null, 'andere Geräte abgemeldet');
  assert.equal((await c.post(`/api/link/${token}`, { passwort: neu, passwortWiederholung: neu })).status, 410, 'Link genau einmal');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email: KUNDE, passwort: klaraPw })).status, 401, 'altes Passwort gilt nicht mehr');
  klara = await unlocked(B);
  assert.equal((await klara.post('/api/auth/kunde', { email: KUNDE, passwort: neu })).status, 200);
  const hint = await lastMail(KUNDE, 'passwort-geaendert');
  assert.ok(hint, 'Sicherheitshinweis nach dem Neusetzen'); assert.match(hint.text, /nicht Sie/);
  // gleichzeitige Klicks auf denselben Link: genau einer setzt das Passwort
  await resetThrottle();
  await c.post('/api/auth/passwort-vergessen', { email: KUNDE });
  const t2 = tokenIn(await lastMail(KUNDE, 'passwort-vergessen'), 'link'), p2 = strongPw();
  const both = await Promise.all([1, 2].map(async () => (await unlocked(B)).post(`/api/link/${t2}`, { passwort: p2, passwortWiederholung: p2 })));
  assert.deepEqual(both.map(x => x.status).sort(), [200, 410]);
  klaraPwNow = p2;
});

/* 4. Passwort ändern */
test('Passwort ändern: Wiederholung Pflicht, nicht dasselbe, Hinweis-E-Mail', async () => {
  await resetThrottle();
  klara = await unlocked(B);
  assert.equal((await klara.post('/api/auth/kunde', { email: KUNDE, passwort: klaraPwNow })).status, 200);
  const neu = strongPw();
  let r = await klara.post('/api/auth/passwort', { alt: klaraPwNow, neu, wiederholung: 'anders-' + neu });
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_ungleich');
  r = await klara.post('/api/auth/passwort', { alt: klaraPwNow, neu: klaraPwNow, wiederholung: klaraPwNow });
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_gleich');
  const before = mailsTo(KUNDE).length;
  r = await klara.post('/api/auth/passwort', { alt: klaraPwNow, neu, wiederholung: neu });
  assert.equal(r.status, 200);
  assert.equal(mailsTo(KUNDE).length, before + 1); assert.equal((await lastMail(KUNDE)).art, 'passwort-geaendert');
  assert.equal((await klara.get('/api/auth/ich')).j.user.email, KUNDE, 'eigene Sitzung bleibt');
  klaraPwNow = neu;
});

/* 5. Vom Vertrieb angelegter Kunde, gesperrte Konten */
test('Vom Vertrieb angelegter Kunde registriert sich selbst: dasselbe Kundenkonto wird aktiviert', async () => {
  await resetThrottle();
  const k = await admin.post('/api/intern/kunden', { firma: 'Bestand KG', ansprechpartner: 'Bea Bestand', email: 'bea@bestand.example', kundennummer: 'BK-1001' });
  assert.equal(k.status, 200);
  const inv = await admin.post(`/api/intern/kunden/${k.j.item.id}/einladen`);
  assert.equal(inv.status, 200); assert.equal(inv.j.gesendet, true, 'Einladung per E-Mail');
  const invMail = await lastMail('bea@bestand.example', 'einladung-kunde');
  assert.match(invMail.text, /Admin Test/); assert.equal(tokenIn(invMail, 'link'), new URL(inv.j.link).searchParams.get('link'));
  const c = await unlocked(B), pw = strongPw();
  await c.post('/api/auth/kunde/registrieren', { firma: 'Andere Firma', name: 'Bea B.', email: 'bea@bestand.example', passwort: pw, passwortWiederholung: pw, einwilligung: true });
  const r = await c.post(`/api/auth/bestaetigen/${tokenIn(await lastMail('bea@bestand.example', 'registrierung-kunde'), 'bestaetigen')}`);
  assert.equal(r.status, 200);
  const me = (await c.get('/api/auth/ich')).j.user;
  assert.equal(me.id, k.j.item.id, 'kein zweites Kundenkonto'); assert.equal(me.firma, 'Bestand KG', 'Daten des Vertriebs bleiben'); assert.equal(me.kundennummer, 'BK-1001');
  assert.equal((await c.get(`/api/link/${new URL(inv.j.link).searchParams.get('link')}`)).status, 410, 'offene Einladung ist erledigt');
});
test('Gesperrtes Kundenkonto: kein Link per E-Mail, und ein älterer Link entsperrt es nicht', async () => {
  await resetThrottle();
  const k = await admin.post('/api/intern/kunden', { firma: 'Sperr GmbH', ansprechpartner: 'Sven Sperr', email: 'sven@sperr.example' });
  const inv = await admin.post(`/api/intern/kunden/${k.j.item.id}/einladen`);
  assert.equal((await admin.post(`/api/intern/kunden/${k.j.item.id}/sperren`, { gesperrt: true })).j.loginStatus, 'gesperrt');
  const c = await unlocked(B), pw = strongPw();
  const before = mailsTo('sven@sperr.example').length;
  assert.equal((await c.post('/api/auth/passwort-vergessen', { email: 'sven@sperr.example' })).status, 200);
  assert.equal((await c.post('/api/auth/kunde/registrieren', { firma: 'S', name: 'Sven', email: 'sven@sperr.example', passwort: pw, passwortWiederholung: pw, einwilligung: true })).status, 200);
  assert.equal(mailsTo('sven@sperr.example').length, before, 'gesperrt: keine E-Mail');
  const r = await c.post(`/api/link/${new URL(inv.j.link).searchParams.get('link')}`, { passwort: pw, passwortWiederholung: pw });
  assert.equal(r.status, 403); assert.equal(r.j.code, 'gesperrt');
  assert.equal((await admin.get(`/api/intern/kunden/${k.j.item.id}`)).j.item.loginStatus, 'gesperrt');
});

/* 6. Mitarbeiter */
test('Mitarbeiter: nach Bestätigung wartet das Konto, die Verwaltung wird benachrichtigt, Freischaltung per E-Mail', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'mia@test.schaefer.example', pw = strongPw();
  let r = await c.post('/api/auth/mitarbeiter/registrieren', { name: 'Mia Mitarbeit', email, telefon: '0271 123', passwort: pw, passwortWiederholung: pw });
  assert.equal(r.status, 200); assert.equal(r.j.bestaetigen, true);
  assert.equal((await admin.get('/api/intern/team')).j.items.some(u => u.email === email), false, 'unbestätigt nicht in der Freischaltungsliste');
  const mail = await lastMail(email, 'registrierung-mitarbeiter');
  assert.match(mail.text, /\/intern\?bestaetigen=/); assert.match(mail.text, /Verwaltung/);
  r = await c.post(`/api/auth/bestaetigen/${tokenIn(mail, 'bestaetigen')}`);
  assert.equal(r.status, 200); assert.equal(r.j.art, 'staff'); assert.equal(r.j.aktiv, false);
  assert.equal((await c.get('/api/auth/ich')).j.user, null, 'Mitarbeiter werden nicht automatisch angemeldet');
  const waiting = await lastMail(TEST_ADMIN, 'mitarbeiter-wartet');
  assert.ok(waiting, 'Verwaltung benachrichtigt'); assert.match(waiting.text, /Mia Mitarbeit/); assert.match(waiting.text, /0271 123/);
  assert.equal((await c.post('/api/auth/mitarbeiter', { email, passwort: pw })).j.code, 'wartet');
  const mia = (await admin.get('/api/intern/team')).j.items.find(u => u.email === email);
  r = await admin.put(`/api/intern/team/${mia.id}`, { status: 'aktiv', role: 'vertrieb' });
  assert.equal(r.status, 200); assert.equal(r.j.gesendet, true);
  const ok = await lastMail(email, 'mitarbeiter-freigeschaltet');
  assert.ok(ok); assert.match(ok.text, /Vertrieb/);
  assert.equal((await c.post('/api/auth/mitarbeiter', { email, passwort: pw })).status, 200);
  // Rolle später ändern schickt keine weitere Freischaltungs-E-Mail
  const n = mailsTo(email).length;
  assert.equal((await admin.put(`/api/intern/team/${mia.id}`, { role: 'technik' })).j.gesendet, false);
  assert.equal(mailsTo(email).length, n);
});
test('Mitarbeiter: Passwort vergessen über /intern, Link vom Team kommt per E-Mail', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'mia@test.schaefer.example';
  assert.equal((await c.post('/api/auth/passwort-vergessen', { email, bereich: 'mitarbeiter' })).status, 200);
  const mail = await lastMail(email, 'passwort-vergessen');
  assert.match(mail.text, /\/intern\?link=/); assert.match(mail.text, /Mitarbeiterkonto/);
  const pw = strongPw();
  let r = await c.post(`/api/link/${tokenIn(mail, 'link')}`, { passwort: pw, passwortWiederholung: pw });
  assert.equal(r.status, 200); assert.equal(r.j.art, 'staff');
  assert.equal((await c.post('/api/auth/mitarbeiter', { email, passwort: pw })).status, 200);
  // Vom Team erstellter Link
  const id = (await admin.get('/api/intern/team')).j.items.find(u => u.email === email).id;
  r = await admin.post(`/api/intern/team/${id}/passwort-link`);
  assert.equal(r.status, 200); assert.equal(r.j.gesendet, true); assert.match(r.j.link, /\/intern\?link=/);
  assert.equal((await lastMail(email, 'passwort-link-team')).art, 'passwort-link-team');
  // „Passwort vergessen“ im Kundenbereich kennt keine Mitarbeiterkonten
  await c.post('/api/auth/passwort-vergessen', { email });
  assert.equal((await lastMail(email)).art, 'passwort-kein-konto');
});

/* 7. Drossel, Maskierung */
test('Höchstens 3 Registrierungen je E-Mail-Adresse in 15 Minuten', async () => {
  await resetThrottle();
  const email = 'spam@ziel.example', pw = strongPw();
  const send = async () => (await unlocked(B)).post('/api/auth/kunde/registrieren', { firma: 'X', name: 'X', email, passwort: pw, passwortWiederholung: pw, einwilligung: true });
  for (let i = 0; i < 3; i++) assert.equal((await send()).status, 200);
  const r = await send();
  assert.equal(r.status, 429); assert.equal(r.j.code, 'gedrosselt');
  assert.equal(mailsTo(email).length, 3);
});
test('Namen und Firmen erscheinen in E-Mails als Text, nie als HTML; Betreff ohne Zeilenumbrüche', async () => {
  await resetThrottle();
  const email = 'xss@kunde.example', pw = strongPw();
  await (await unlocked(B)).post('/api/auth/kunde/registrieren', { firma: '<b>Firma</b>', name: '<img src=x onerror=alert(1)>\r\nBcc: boese@x.example', email, passwort: pw, passwortWiederholung: pw, einwilligung: true });
  const m = await lastMail(email, 'registrierung-kunde');
  assert.ok(!m.html.includes('<img src=x'), 'kein eingeschleustes HTML');
  assert.match(m.html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.ok(!/[\r\n]/.test(m.subject));
  assert.ok(!/\r|\n\s*Bcc/.test(m.html.match(/Guten Tag[^<]*/)[0]));
});
