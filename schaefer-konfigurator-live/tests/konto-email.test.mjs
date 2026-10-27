/* =====================================================================
   SCHÄFER Konfigurator Live – Konten per E-Mail: Code statt Link, Bestätigung, Passwort vergessen, Benachrichtigungen
   ---------------------------------------------------------------------
   Inhalt
     1. Kundenkonto: Passwort zweimal gleich, Konto erst nach dem Code, Code genau einmal,
        nur der neueste Code gilt, Rücksprung nur auf eigene Seiten
     2. Keine Verräter: gleiche Antwort für bekannte und unbekannte Adressen – Unterschied nur in der E-Mail
     3. Passwort vergessen: Code per E-Mail, neues Passwort zweimal, alte Codes/Sitzungen ungültig, Hinweis-E-Mail
     4. Passwort ändern: Wiederholung Pflicht, Hinweis-E-Mail
     5. Vom Vertrieb angelegter Kunde: Einladung per Code; Selbstregistrierung aktiviert dasselbe Konto;
        gesperrte Konten bleiben gesperrt
     6. Mitarbeiter: Code → wartet, Verwaltung wird benachrichtigt, Freischaltung per E-Mail
     7. Drossel je E-Mail-Adresse; Namen werden in E-Mails maskiert
     8. Codes: keine Links in E-Mails (Logo eingebettet), höchstens 5 Versuche, nur mit der richtigen Adresse, Format;
        früher versendete Links funktionieren weiter
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff, lastMail, codeIn } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());
const { q } = await import('../server/lib/db.js');
const { outbox } = await import('../server/lib/mail.js');
// Viele Registrierungen von derselben Testadresse: Drossel zwischen den Tests zurücksetzen (wird in 7. eigens geprüft)
const resetThrottle = () => q.run('DELETE FROM auth_throttle');
const mailsTo = to => outbox.filter(m => m.to === to);
/** Code eingeben: bereich 'kunde' (Standard) oder 'mitarbeiter' */
const sendCode = (c, email, code, extra = {}) => c.post('/api/auth/code', { bereich: 'kunde', email, code, ...extra });
/** Ein falscher Code, der sicher nicht der richtige ist */
const wrongOf = code => String((Number(code) + 1) % 1e6).padStart(6, '0');

let admin;
const adminPw = strongPw();
test('Vorbereitung: erstes Verwaltungskonto über den Bestätigungscode', async () => {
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
test('Kundenkonto entsteht erst mit dem Code aus der E-Mail – danach angemeldet, Code nur einmal', async () => {
  await resetThrottle();
  klara = await unlocked(B);
  let r = await klara.post('/api/auth/kunde/registrieren', { firma: 'Klar GmbH', name: 'Klara Klar', email: KUNDE, passwort: klaraPw, passwortWiederholung: klaraPw, einwilligung: true, weiter: '/konfigurator?p=spind' });
  assert.equal(r.status, 200); assert.equal(r.j.bestaetigen, true); assert.match(r.j.meldung, /Code/);
  assert.equal((await klara.get('/api/auth/ich')).j.user, null, 'noch nicht angemeldet');
  // Vor der Bestätigung gibt es kein Konto: Anmeldung scheitert, der Kunde erscheint nirgends
  assert.equal((await klara.post('/api/auth/kunde', { email: KUNDE, passwort: klaraPw })).status, 401);
  assert.equal((await q.one('SELECT count(*)::int AS n FROM customers WHERE email = $1', KUNDE)).n, 0);
  const mail = await lastMail(KUNDE, 'registrierung-kunde');
  assert.ok(mail, 'Bestätigungs-E-Mail'); assert.match(mail.subject, /Bestätigungscode/);
  const code = codeIn(mail);
  assert.match(code, /^\d{6}$/); assert.match(mail.html, new RegExp(`>${code}<`), 'Code groß im HTML');
  assert.match(mail.text, /Code aus E-Mail eingeben/); assert.match(mail.text, /\/portal/);
  // Leerzeichen und Großbuchstaben in der Adresse, Leerzeichen im Code: egal
  r = await sendCode(klara, ' Klara@Kunde.example ', code.slice(0, 3) + ' ' + code.slice(3));
  assert.equal(r.status, 200); assert.equal(r.j.art, 'kunde'); assert.equal(r.j.weiter, '/konfigurator?p=spind');
  const me = (await klara.get('/api/auth/ich')).j.user;
  assert.equal(me.kind, 'kunde'); assert.equal(me.firma, 'Klar GmbH'); assert.equal(me.email, KUNDE);
  // Derselbe Code ein zweites Mal: gilt nicht mehr
  r = await sendCode(await unlocked(B), KUNDE, code);
  assert.equal(r.status, 400); assert.equal(r.j.code, 'code_falsch');
  assert.equal((await q.one('SELECT count(*)::int AS n FROM customers WHERE email = $1', KUNDE)).n, 1, 'genau ein Konto');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email: KUNDE, passwort: klaraPw })).status, 200, 'Anmeldung mit dem gewählten Passwort');
});
test('Nur der zuletzt gesendete Code gilt; Rücksprung nur auf eigene Seiten', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'zweimal@kunde.example', pw1 = strongPw(), pw2 = strongPw();
  await c.post('/api/auth/kunde/registrieren', { firma: 'Zwei AG', name: 'Zora Zwei', email, passwort: pw1, passwortWiederholung: pw1, einwilligung: true, weiter: '//boese.example/x' });
  const first = codeIn(await lastMail(email, 'registrierung-kunde'));
  await c.post('/api/auth/kunde/registrieren', { firma: 'Zwei AG', name: 'Zora Zwei', email, passwort: pw2, passwortWiederholung: pw2, einwilligung: true, weiter: 'https://boese.example' });
  const second = codeIn(await lastMail(email, 'registrierung-kunde'));
  if (first !== second) {   // (in einem von einer Million Fällen gleich)
    const r = await sendCode(c, email, first);
    assert.equal(r.status, 400); assert.equal(r.j.code, 'code_falsch'); assert.ok(r.j.hinweis);
  }
  const r = await sendCode(c, email, second);
  assert.equal(r.status, 200); assert.equal(r.j.weiter, '', 'fremde Adressen werden nie Rücksprungziel');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email, passwort: pw1 })).status, 401, 'erste Eingabe gilt nicht');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email, passwort: pw2 })).status, 200, 'letzte Eingabe gilt');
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
  assert.equal(m.art, 'registrierung-vorhanden'); assert.match(m.text, /bereits/); assert.match(m.text, /Passwort vergessen/);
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
  // Code für eine Adresse ohne Konto: dieselbe Antwort wie ein falscher Code
  const none = await sendCode(c, 'niemand@kunde.example', '123456');
  assert.equal(none.status, 400); assert.equal(none.j.code, 'code_falsch');
});
test('Passwort vergessen: Code + neues Passwort zweimal, alter Code und alte Sitzungen ungültig, Hinweis-E-Mail', async () => {
  await resetThrottle();
  const c = await unlocked(B);
  await c.post('/api/auth/passwort-vergessen', { email: KUNDE });
  const older = codeIn(await lastMail(KUNDE, 'passwort-vergessen'));
  await c.post('/api/auth/passwort-vergessen', { email: KUNDE });
  const mail = await lastMail(KUNDE, 'passwort-vergessen');
  assert.match(mail.text, /60 Minuten|1 Stunde/); assert.match(mail.subject, /Code/);
  const code = codeIn(mail);
  if (older !== code) assert.equal((await sendCode(c, KUNDE, older)).j.code, 'code_falsch', 'nur der neueste Code gilt');
  // Ohne Passwort: Code wird nur geprüft, der Server fragt nach dem Passwort
  let r = await sendCode(c, KUNDE, code);
  assert.equal(r.status, 200); assert.equal(r.j.passwortNoetig, true); assert.equal(r.j.zweck, 'passwort'); assert.equal(r.j.email, KUNDE);
  const neu = strongPw();
  r = await sendCode(c, KUNDE, code, { passwort: neu, passwortWiederholung: neu + '!' });
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_ungleich');
  r = await sendCode(c, KUNDE, code, { passwort: 'kurz', passwortWiederholung: 'kurz' });
  assert.equal(r.status, 400); assert.equal(r.j.code, 'passwort_regel');
  assert.equal((await sendCode(c, KUNDE, code)).j.passwortNoetig, true, 'Tippfehler beim Passwort verbrauchen den Code nicht');
  r = await sendCode(c, KUNDE, code, { passwort: neu, passwortWiederholung: neu });
  assert.equal(r.status, 200); assert.equal(r.j.art, 'kunde');
  assert.equal((await c.get('/api/auth/ich')).j.user.email, KUNDE, 'danach angemeldet');
  assert.equal((await klara.get('/api/auth/ich')).j.user, null, 'andere Geräte abgemeldet');
  assert.equal((await sendCode(c, KUNDE, code, { passwort: neu, passwortWiederholung: neu })).status, 400, 'Code genau einmal');
  assert.equal((await (await unlocked(B)).post('/api/auth/kunde', { email: KUNDE, passwort: klaraPw })).status, 401, 'altes Passwort gilt nicht mehr');
  klara = await unlocked(B);
  assert.equal((await klara.post('/api/auth/kunde', { email: KUNDE, passwort: neu })).status, 200);
  const hint = await lastMail(KUNDE, 'passwort-geaendert');
  assert.ok(hint, 'Sicherheitshinweis nach dem Neusetzen'); assert.match(hint.text, /nicht Sie/);
  // Gleichzeitig zweimal mit demselben Code: genau einer setzt das Passwort
  await resetThrottle();
  await c.post('/api/auth/passwort-vergessen', { email: KUNDE });
  const c2 = codeIn(await lastMail(KUNDE, 'passwort-vergessen')), p2 = strongPw();
  const both = await Promise.all([1, 2].map(async () => sendCode(await unlocked(B), KUNDE, c2, { passwort: p2, passwortWiederholung: p2 })));
  assert.equal(both.filter(x => x.status === 200).length, 1, 'genau ein Erfolg');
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
test('Einladung vom Vertrieb: Code per E-Mail und in der Antwort, Kunde legt damit sein Passwort fest', async () => {
  await resetThrottle();
  const k = await admin.post('/api/intern/kunden', { firma: 'Einlad AG', ansprechpartner: 'Eva Einlad', email: 'eva@einlad.example' });
  const inv = await admin.post(`/api/intern/kunden/${k.j.item.id}/einladen`);
  assert.equal(inv.status, 200); assert.equal(inv.j.gesendet, true); assert.equal(inv.j.zweck, 'einladung');
  assert.match(inv.j.code, /^\d{6}$/); assert.match(inv.j.seite, /\/portal$/); assert.equal(inv.j.link, undefined, 'kein Link mehr');
  const mail = await lastMail('eva@einlad.example', 'einladung-kunde');
  assert.equal(codeIn(mail), inv.j.code); assert.match(mail.text, /Admin Test/); assert.match(mail.text, /eva@einlad\.example/);
  const c = await unlocked(B), pw = strongPw();
  let r = await sendCode(c, 'eva@einlad.example', inv.j.code);
  assert.equal(r.j.passwortNoetig, true); assert.equal(r.j.zweck, 'einladung'); assert.equal(r.j.firma, 'Einlad AG');
  r = await sendCode(c, 'eva@einlad.example', inv.j.code, { passwort: pw, passwortWiederholung: pw });
  assert.equal(r.status, 200); assert.equal(r.j.art, 'kunde');
  assert.equal((await c.get('/api/auth/ich')).j.user.firma, 'Einlad AG');
  assert.equal((await admin.get(`/api/intern/kunden/${k.j.item.id}`)).j.item.loginStatus, 'aktiv');
});
test('Vom Vertrieb angelegter Kunde registriert sich selbst: dasselbe Kundenkonto wird aktiviert', async () => {
  await resetThrottle();
  const k = await admin.post('/api/intern/kunden', { firma: 'Bestand KG', ansprechpartner: 'Bea Bestand', email: 'bea@bestand.example', kundennummer: 'BK-1001' });
  assert.equal(k.status, 200);
  const inv = await admin.post(`/api/intern/kunden/${k.j.item.id}/einladen`);
  assert.equal(inv.status, 200); assert.equal(inv.j.gesendet, true, 'Einladung per E-Mail');
  const c = await unlocked(B), pw = strongPw();
  await c.post('/api/auth/kunde/registrieren', { firma: 'Andere Firma', name: 'Bea B.', email: 'bea@bestand.example', passwort: pw, passwortWiederholung: pw, einwilligung: true });
  // Die Registrierung ist neuer als die Einladung: ihr Code gilt
  const r = await sendCode(c, 'bea@bestand.example', codeIn(await lastMail('bea@bestand.example', 'registrierung-kunde')));
  assert.equal(r.status, 200);
  const me = (await c.get('/api/auth/ich')).j.user;
  assert.equal(me.id, k.j.item.id, 'kein zweites Kundenkonto'); assert.equal(me.firma, 'Bestand KG', 'Daten des Vertriebs bleiben'); assert.equal(me.kundennummer, 'BK-1001');
  assert.equal((await sendCode(await unlocked(B), 'bea@bestand.example', inv.j.code)).status, 400, 'offene Einladung ist erledigt');
});
test('Gesperrtes Kundenkonto: kein Code per E-Mail, und ein älterer Code entsperrt es nicht', async () => {
  await resetThrottle();
  const k = await admin.post('/api/intern/kunden', { firma: 'Sperr GmbH', ansprechpartner: 'Sven Sperr', email: 'sven@sperr.example' });
  const inv = await admin.post(`/api/intern/kunden/${k.j.item.id}/einladen`);
  assert.equal((await admin.post(`/api/intern/kunden/${k.j.item.id}/sperren`, { gesperrt: true })).j.loginStatus, 'gesperrt');
  const c = await unlocked(B), pw = strongPw();
  const before = mailsTo('sven@sperr.example').length;
  assert.equal((await c.post('/api/auth/passwort-vergessen', { email: 'sven@sperr.example' })).status, 200);
  assert.equal((await c.post('/api/auth/kunde/registrieren', { firma: 'S', name: 'Sven', email: 'sven@sperr.example', passwort: pw, passwortWiederholung: pw, einwilligung: true })).status, 200);
  assert.equal(mailsTo('sven@sperr.example').length, before, 'gesperrt: keine E-Mail');
  const r = await sendCode(c, 'sven@sperr.example', inv.j.code, { passwort: pw, passwortWiederholung: pw });
  assert.equal(r.status, 403); assert.equal(r.j.code, 'gesperrt');
  assert.equal((await admin.get(`/api/intern/kunden/${k.j.item.id}`)).j.item.loginStatus, 'gesperrt');
});

/* 6. Mitarbeiter */
test('Mitarbeiter: nach dem Code wartet das Konto, die Verwaltung wird benachrichtigt, Freischaltung per E-Mail', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'mia@test.schaefer.example', pw = strongPw();
  let r = await c.post('/api/auth/mitarbeiter/registrieren', { name: 'Mia Mitarbeit', email, telefon: '0271 123', passwort: pw, passwortWiederholung: pw });
  assert.equal(r.status, 200); assert.equal(r.j.bestaetigen, true);
  assert.equal((await admin.get('/api/intern/team')).j.items.some(u => u.email === email), false, 'unbestätigt nicht in der Freischaltungsliste');
  const mail = await lastMail(email, 'registrierung-mitarbeiter');
  assert.match(mail.text, /\/intern/); assert.match(mail.text, /Verwaltung/);
  const code = codeIn(mail);
  assert.equal((await sendCode(c, email, code)).j.code, 'code_falsch', 'Mitarbeiter-Code gilt nicht im Kundenbereich');
  r = await sendCode(c, email, code, { bereich: 'mitarbeiter' });
  assert.equal(r.status, 200); assert.equal(r.j.art, 'staff'); assert.equal(r.j.aktiv, false);
  assert.equal((await c.get('/api/auth/ich')).j.user, null, 'Mitarbeiter werden nicht automatisch angemeldet');
  const waiting = await lastMail(TEST_ADMIN, 'mitarbeiter-wartet');
  assert.ok(waiting, 'Verwaltung benachrichtigt'); assert.match(waiting.text, /Mia Mitarbeit/); assert.match(waiting.text, /0271 123/);
  assert.equal((await c.post('/api/auth/mitarbeiter', { email, passwort: pw })).j.code, 'wartet');
  const mia = (await admin.get('/api/intern/team')).j.items.find(u => u.email === email);
  r = await admin.put(`/api/intern/team/${mia.id}`, { status: 'aktiv', role: 'vertrieb' });
  assert.equal(r.status, 200); assert.equal(r.j.gesendet, true);
  const ok = await lastMail(email, 'mitarbeiter-freigeschaltet');
  assert.ok(ok); assert.match(ok.text, /Vertrieb/); assert.match(ok.text, /\/intern/);
  assert.equal((await c.post('/api/auth/mitarbeiter', { email, passwort: pw })).status, 200);
  // Rolle später ändern schickt keine weitere Freischaltungs-E-Mail
  const n = mailsTo(email).length;
  assert.equal((await admin.put(`/api/intern/team/${mia.id}`, { role: 'technik' })).j.gesendet, false);
  assert.equal(mailsTo(email).length, n);
});
test('Mitarbeiter: Passwort vergessen über /intern, Code vom Team kommt per E-Mail', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'mia@test.schaefer.example';
  assert.equal((await c.post('/api/auth/passwort-vergessen', { email, bereich: 'mitarbeiter' })).status, 200);
  const mail = await lastMail(email, 'passwort-vergessen');
  assert.match(mail.text, /Mitarbeiterkonto/);
  const pw = strongPw();
  let r = await sendCode(c, email, codeIn(mail), { bereich: 'mitarbeiter', passwort: pw, passwortWiederholung: pw });
  assert.equal(r.status, 200); assert.equal(r.j.art, 'staff');
  assert.equal((await c.get('/api/auth/ich')).j.user, null, 'Mitarbeiter melden sich danach selbst an');
  assert.equal((await c.post('/api/auth/mitarbeiter', { email, passwort: pw })).status, 200);
  // Vom Team erstellter Code
  const id = (await admin.get('/api/intern/team')).j.items.find(u => u.email === email).id;
  r = await admin.post(`/api/intern/team/${id}/passwort-link`);
  assert.equal(r.status, 200); assert.equal(r.j.gesendet, true); assert.match(r.j.code, /^\d{6}$/); assert.match(r.j.seite, /\/intern$/);
  assert.equal(codeIn(await lastMail(email, 'passwort-link-team')), r.j.code);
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

/* 8. Codes */
test('Keine einzige E-Mail enthält einen Link', () => {
  assert.ok(outbox.length >= 10);
  for (const m of outbox) {
    assert.doesNotMatch(m.html, /<a\s|href=/i, `${m.art}: kein Link im HTML`);
    assert.doesNotMatch(m.text, /https?:\/\//, `${m.art}: keine Adresse mit https:// im Text`);
  }
});
test('Jede E-Mail trägt das offizielle SCHÄFER-Logo als eingebettetes Bild (kein Nachladen aus dem Internet)', async () => {
  const { MAIL_LOGO_CID, mailLogoAttachment, mailLogoInline } = await import('../server/lib/mail-logo.js');
  for (const m of outbox) assert.match(m.html, new RegExp(`<img src="cid:${MAIL_LOGO_CID}"[^>]*alt="SCHÄFER Betriebseinrichtungen"`), `${m.art}: Logo im Kopf`);
  const a = mailLogoAttachment();
  assert.equal(a.cid, MAIL_LOGO_CID); assert.equal(a.contentDisposition, 'inline');
  assert.deepEqual([...a.content.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'gültige PNG-Datei');
  assert.match(mailLogoInline(outbox[0].html), /src="data:image\/png;base64,/, 'Vorschau im Postausgang zeigt das Logo');
});
test('Code: höchstens 5 falsche Eingaben, danach verbraucht – auch der richtige gilt dann nicht mehr', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'rate@kunde.example', pw = strongPw();
  await c.post('/api/auth/kunde/registrieren', { firma: 'Rate GmbH', name: 'Rita Rate', email, passwort: pw, passwortWiederholung: pw, einwilligung: true });
  const code = codeIn(await lastMail(email, 'registrierung-kunde')), wrong = wrongOf(code);
  for (let i = 0; i < 4; i++) {
    const r = await sendCode(c, email, wrong);
    assert.equal(r.status, 400); assert.equal(r.j.code, 'code_falsch');
  }
  let r = await sendCode(c, email, wrong);
  assert.equal(r.status, 410); assert.equal(r.j.code, 'code_verbraucht'); assert.match(r.j.hinweis, /erneut/);
  r = await sendCode(c, email, code);
  assert.equal(r.status, 410, 'der richtige Code gilt nach 5 Fehlversuchen nicht mehr'); assert.equal(r.j.code, 'code_verbraucht');
  assert.equal((await q.one('SELECT count(*)::int AS n FROM customers WHERE email = $1', email)).n, 0);
  // Neu registrieren → neuer Code funktioniert
  await c.post('/api/auth/kunde/registrieren', { firma: 'Rate GmbH', name: 'Rita Rate', email, passwort: pw, passwortWiederholung: pw, einwilligung: true });
  r = await sendCode(c, email, codeIn(await lastMail(email, 'registrierung-kunde')));
  assert.equal(r.status, 200); assert.equal(r.j.art, 'kunde');
});
test('Code: viele gleichzeitige Versuche schaffen nicht mehr als 5', async () => {
  await resetThrottle();
  const c = await unlocked(B), email = 'parallel@kunde.example', pw = strongPw();
  await c.post('/api/auth/kunde/registrieren', { firma: 'Parallel', name: 'Paula', email, passwort: pw, passwortWiederholung: pw, einwilligung: true });
  const code = codeIn(await lastMail(email, 'registrierung-kunde'));
  const guesses = Array.from({ length: 12 }, (_, i) => String((Number(code) + 1 + i) % 1e6).padStart(6, '0'));
  const rs = await Promise.all(guesses.map(g => sendCode(c, email, g)));
  assert.equal(rs.filter(r => r.status === 200).length, 0);
  const row = await q.one('SELECT code_attempts FROM pending_signups WHERE email = $1 ORDER BY created_at DESC LIMIT 1', email);
  assert.equal(row.code_attempts, 5, 'Zähler steht bei genau 5');
});
test('Code gilt nur mit der eigenen E-Mail-Adresse; ungültiges Format wird abgelehnt', async () => {
  await resetThrottle();
  const c = await unlocked(B), pw = strongPw();
  await c.post('/api/auth/kunde/registrieren', { firma: 'Echt', name: 'Erik', email: 'erik@kunde.example', passwort: pw, passwortWiederholung: pw, einwilligung: true });
  const code = codeIn(await lastMail('erik@kunde.example', 'registrierung-kunde'));
  assert.equal((await sendCode(c, 'fremd@kunde.example', code)).j.code, 'code_falsch');
  assert.equal((await sendCode(c, 'erik@kunde.example', '12345')).j.code, 'code_format');
  assert.equal((await sendCode(c, 'erik@kunde.example', 'abcdef')).j.code, 'code_format');
  assert.equal((await sendCode(c, 'kein-at', code)).j.code, 'email_ungueltig');
  assert.equal((await sendCode(c, 'erik@kunde.example', code)).status, 200, 'mit der richtigen Adresse');
});
test('In der Datenbank steht nie der Code selbst', async () => {
  const rows = await q.all('SELECT code_hash FROM pending_signups WHERE code_hash IS NOT NULL UNION ALL SELECT code_hash FROM auth_tokens WHERE code_hash IS NOT NULL');
  assert.ok(rows.length > 5);
  for (const r of rows) assert.match(r.code_hash, /^[0-9a-f]{64}$/);
});
test('Früher per E-Mail versendete Links funktionieren weiter', async () => {
  await resetThrottle();
  const { createLinkToken, createSignupToken, hashPassword } = await import('../server/lib/auth.js');
  // Einladung per Link (altes Verfahren)
  const k = await admin.post('/api/intern/kunden', { firma: 'Alt GmbH', ansprechpartner: 'Anton Alt', email: 'anton@alt.example' });
  const token = await createLinkToken({ purpose: 'einladung', kind: 'kunde', subjectId: k.j.item.id });
  const c = await unlocked(B), pw = strongPw();
  assert.equal((await c.get(`/api/link/${token}`)).j.zweck, 'einladung');
  assert.equal((await c.post(`/api/link/${token}`, { passwort: pw, passwortWiederholung: pw })).status, 200);
  assert.equal((await c.get('/api/auth/ich')).j.user.firma, 'Alt GmbH');
  // Registrierung per Link (altes Verfahren)
  const t2 = await createSignupToken({ kind: 'kunde', email: 'olga@alt.example', data: { name: 'Olga Alt', firma: 'Olga KG' }, passwordHash: await hashPassword(pw) });
  const c2 = await unlocked(B);
  assert.equal((await c2.post(`/api/auth/bestaetigen/${t2}`)).status, 200);
  assert.equal((await c2.get('/api/auth/ich')).j.user.firma, 'Olga KG');
  assert.equal((await c2.post('/api/auth/bestaetigen/kurz')).status, 410);
});
