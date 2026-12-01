/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Zugang und Anmeldung
   ---------------------------------------------------------------------
   Inhalt
     1. Entwickler-Zugangsschutz      POST /api/zugang (Passwort oder Einmal-Code), GET /api/zugang/status,
                                      POST /api/zugang/abmelden
     2. Sitzung abfragen              GET  /api/auth/ich
     3. Mitarbeiter: registrieren (Code aus der E-Mail eingeben, dann wartet das Konto auf Freischaltung), anmelden – mit
        Zwei-Faktor in zwei Schritten:
        POST /api/auth/mitarbeiter (Passwort) → POST /api/auth/mitarbeiter/code (App- oder Wiederherstellungscode)
        bzw. bei Pflicht ohne Einrichtung → POST /api/auth/mitarbeiter/einrichten (+ /bestaetigen)
     4. Kunden: registrieren (Code aus der E-Mail eingeben), anmelden
     5. Code aus der E-Mail eingeben                   POST /api/auth/code – bestätigt eine Registrierung oder setzt
                                                      (Einladung, Passwort vergessen, vom Team) das Passwort
        Registrierung bestätigen (früher versendete Links)  GET/POST /api/auth/bestaetigen/:token
     6. Passwort vergessen (Code per E-Mail)           POST /api/auth/passwort-vergessen
     7. Abmelden, Passwort ändern
     8. Einmal-Links (früher versendete Einladungen/Passwort-Links)  GET/POST /api/link/:token
     9. Zwei-Faktor im Mitarbeiterbereich             GET /api/auth/zwei-faktor, POST …/einrichten, …/bestaetigen,
                                                      …/codes (neue Wiederherstellungscodes), …/aus (abschalten)
    10. Postausgang (nur lokal ohne SMTP)             GET /api/dev/postausgang

   Alle Anmeldungen sind gedrosselt (Konto UND Adresse) und protokolliert.
   Registrierung und „Passwort vergessen“ antworten immer gleich – ob es ein Konto gibt, steht nur in der E-Mail
   an die Adresse selbst (verrät niemandem, welche Adressen registriert sind).
   Passwörter werden bei Registrierung, Neusetzen und Ändern zweimal eingegeben und hier verglichen.
   E-Mails enthalten keine Links mehr, sondern einen 6-stelligen Code (Firmen-Mailsysteme schreiben Links um oder
   rufen sie vorab auf). Ein Code gilt nur mit der E-Mail-Adresse, nur der neueste, höchstens 5 Eingaben.
   Datenzugriff ausschließlich über server/lib/data/ (profileService, customerService, signupService).
   ===================================================================== */
import crypto from 'node:crypto';
import { readJson, sendJson, sendFile, fail, securityHeaders } from '../lib/http.js';
import { audit } from '../lib/data/system.js';
import * as profiles from '../lib/data/profileService.js';
import * as customers from '../lib/data/customerService.js';
import { revokeLinkTokens } from '../lib/data/securityService.js';
import { config, STAGE } from '../lib/config.js';
import { hashPassword, verifyPassword, passwordProblem, normEmail, validEmail, createSession, destroySession, endSessionsOf, clientIp, zugangsDetails,
  takeAttempt, giveBack, checkThrottle, noteFailure, noteSuccess, readLinkToken, useLinkToken, createLinkCode,
  createSignupCode, readSignupToken, consumeSignupToken, releaseSignupToken, FORGOT_MINUTES, SIGNUP_MINUTES,
  normalizeEmailCode, findEmailCode, verifyEmailCode, resetCodeAttempts, readCodeToken, consumeSignupHash } from '../lib/auth.js';
import { createGateToken, createCodeGateToken, readGateToken, gateTokenFromCookieHeader, GATE_COOKIE_SECURE, GATE_COOKIE_LOCAL, GATE_MIN_KEY } from '../../shared/gate-token.js';
import { normalizeCode, redeemCode, codeStillValid } from '../lib/access-codes.js';
import * as twoFactor from '../lib/two-factor.js';
import { sendMail, notify, publicOrigin, pageText, outbox } from '../lib/mail.js';
import { mailLogoInline } from '../lib/mail-logo.js';
import * as mails from '../lib/mail-vorlagen.js';

// Text aus Formularen: ohne Steuerzeichen (Zeilenumbrüche in Namen landen sonst in E-Mail-Betreffs)
const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
/** Zweite Eingabe des Passworts muss übereinstimmen (Schutz vor Tippfehlern, die man bei verdeckter Eingabe nicht sieht) */
function checkRepeat(pw, repeat) {
  if (String(pw ?? '') !== String(repeat ?? '')) fail(400, 'Die beiden Passwörter stimmen nicht überein.', { hinweis: 'Bitte das Passwort in beiden Feldern genau gleich eingeben.', code: 'passwort_ungleich' });
}
/** Rücksprung nach der Bestätigung: nur eigene Seiten (relativer Pfad), nie fremde Adressen */
const safeReturn = v => {
  const s = String(v ?? '');
  return /^\/(?![/\\])[^\s\u0000-\u001f\u007f]{0,299}$/.test(s) ? s : '';
};
/** Darf diese Adresse das erste Verwaltungskonto werden? @param {string} email */
const firstAdminCandidate = async email => !!config.firstAdminEmail && email === config.firstAdminEmail && !(await profiles.hasActiveAdmin());
const SIGNUP_SENT = email => `Fast geschafft! Wir haben einen 6-stelligen Code an ${email} geschickt. Bitte geben Sie ihn hier ein, um Ihre Adresse zu bestätigen – erst dann wird das Konto angelegt.`;
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
// Zugangs-Cookie setzen/löschen; ein evtl. vorhandener Hinweis „Zugang beendet“ (siehe server/app.js) wird dabei entfernt
const gateCookie = (token, seconds) => [`${config.secure ? GATE_COOKIE_SECURE : GATE_COOKIE_LOCAL}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${config.secure ? '; Secure' : ''}`,
  `skl_zugang_info=; Path=/; SameSite=Lax; Max-Age=0${config.secure ? '; Secure' : ''}`];
/** Nummer des Einmal-Codes, mit dem diese Anfrage gerade Zugang hat (sonst null) – für die Herkunft neuer Konten */
async function gateCodeId(req) {
  if (!config.gate.active) return null;
  const t = await readGateToken(config.gate.secret, gateTokenFromCookieHeader(req.headers.cookie), config.gate.days);
  return t && !t.abgelaufen && t.codeId ? t.codeId : null;
}
/* Obergrenze für falsche Entwicklerpasswörter über ALLE Adressen (gegen verteiltes Durchprobieren aus vielen Netzen).
   Wirkt nur auf die Passworteingabe: vorhandene Zugänge und Einmal-Codes funktionieren weiter. */
const GATE_ALL = { key: 'zugang:alle', max: 60 };
const CODE_FEHLER = {
  unbekannt: ['Diesen Zugangscode gibt es nicht.', 'Bitte den Code genau so eingeben, wie Sie ihn erhalten haben (Groß-/Kleinschreibung und Bindestriche sind egal).'],
  benutzt: ['Dieser Zugangscode wurde bereits verwendet.', 'Jeder Code gilt nur ein einziges Mal. Für einen neuen Zugang bitte beim Entwicklungsteam melden.'],
  widerrufen: ['Dieser Zugangscode wurde zurückgezogen.', 'Für einen neuen Zugang bitte beim Entwicklungsteam melden.'],
  verfallen: ['Dieser Zugangscode ist verfallen, weil er nicht rechtzeitig eingelöst wurde.', 'Für einen neuen Code bitte beim Entwicklungsteam melden.'],
};

export function registerAuth(r) {
  /* ---------------------------------------------------------------
     1. Entwickler-Zugangsschutz
     --------------------------------------------------------------- */
  r.post('/api/zugang', async (req, res) => {
    if (!config.gate.active) { sendJson(res, 200, { ok: true, aus: true }); return; }
    if (!config.gate.password || config.gate.secret.length < GATE_MIN_KEY) fail(503, 'Der Zugangsschutz ist noch nicht eingerichtet.', { hinweis: 'In Vercel die Variablen ZUGANG_PASSWORT und ZUGANG_SCHLUESSEL setzen und neu veröffentlichen.', code: 'zugang_nicht_eingerichtet' });
    const b = await readJson(req, 4096);
    const ipKey = 'zugang:' + clientIp(req);
    await takeAttempt(ipKey);   // atomar gezählt: auch parallele Anfragen schaffen höchstens 6 Versuche je 15 Minuten
    // Globale Sperre der Passworteingabe? (Codes bleiben möglich)
    let pwLocked = null;
    if (!b.code) { try { await checkThrottle(GATE_ALL); } catch (e) { pwLocked = e; } }
    // Vergleich über SHA-256 beider Werte in konstanter Zeit (Länge des Passworts wird nicht verraten)
    const input = String(b.code || b.passwort || '');
    const pwOk = !b.code && !pwLocked && crypto.timingSafeEqual(sha(input), sha(config.gate.password));
    const norm = pwOk ? null : normalizeCode(input);
    if (norm) {
      // Einmal-Code: genau einmal einlösbar, Zugang danach für die beim Anlegen gewählte Zeit
      const r2 = await redeemCode(norm, { ip: clientIp(req), ua: req.headers['user-agent'] || '' });
      if (!r2.row) {
        await audit('', 'zugangscode-fehlversuch', r2.grund, zugangsDetails(req), clientIp(req));
        const [m, h] = CODE_FEHLER[r2.grund];
        fail(r2.grund === 'unbekannt' ? 401 : 410, m, { hinweis: h, code: 'code_' + r2.grund });
      }
      await noteSuccess(ipKey);
      const accessToken = await createCodeGateToken(config.gate.secret, r2.row.id, r2.row.minutes);
      res.setHeader('Set-Cookie', gateCookie(accessToken, r2.row.minutes * 60));
      await audit(`code #${r2.row.id}`, 'zugangscode-eingeloest', r2.row.label || `…${r2.row.hint}`, { ...zugangsDetails(req, accessToken), minuten: r2.row.minutes }, clientIp(req));
      sendJson(res, 200, { ok: true, art: 'code', bis: r2.row.access_until, minuten: r2.row.minutes });
      return;
    }
    if (pwLocked) { await audit('', 'zugang-gesperrt', 'globale Obergrenze', zugangsDetails(req), clientIp(req)); throw pwLocked; }
    if (!pwOk) {
      await noteFailure(GATE_ALL);
      await audit('', 'zugang-fehlversuch', '', { geraet: String(req.headers['user-agent'] || '').slice(0, 200) }, clientIp(req));
      fail(401, b.code ? 'Das ist kein gültiger Zugangscode.' : 'Das Entwicklerpasswort oder der Zugangscode stimmt nicht.', { hinweis: b.code ? 'Ein Code hat 12 Zeichen, z. B. ABCD-EFGH-JK23.' : 'Diese Umgebung ist noch nicht öffentlich. Passwort oder Einmal-Code erhalten Sie vom Entwicklungsteam.', code: 'zugang_falsch' });
    }
    await noteSuccess(ipKey);
    const accessToken = await createGateToken(config.gate.secret, config.gate.days);
    res.setHeader('Set-Cookie', gateCookie(accessToken, config.gate.days * 86400));
    // Wer ist reingekommen? Netzadresse und Gerät (Browser) für die Liste unter „Zugangscodes“ (nur Verwaltung)
    await audit('', 'zugang-erteilt', '', { ...zugangsDetails(req, accessToken), tage: config.gate.days, bis: new Date(Date.now() + config.gate.days * 86400000).toISOString() }, clientIp(req));
    sendJson(res, 200, { ok: true, art: 'passwort', tage: config.gate.days });
  });
  // Zustand des eigenen Zugangs (für die Zugangsseite: „abgelaufen um …“ und die Restzeit-Anzeige)
  r.get('/api/zugang/status', async (req, res) => {
    if (!config.gate.active) { sendJson(res, 200, { schutz: false, aktiv: true }); return; }
    const t = await readGateToken(config.gate.secret, gateTokenFromCookieHeader(req.headers.cookie), config.gate.days);
    if (!t) { sendJson(res, 200, { schutz: true, aktiv: false, art: null }); return; }
    const widerrufen = t.codeId ? !(await codeStillValid(t.codeId)) : false;
    sendJson(res, 200, { schutz: true, aktiv: !t.abgelaufen && !widerrufen, art: t.codeId ? 'code' : 'passwort', bis: new Date(t.exp * 1000).toISOString(), abgelaufen: t.abgelaufen, widerrufen });
  });
  r.post('/api/zugang/abmelden', async (req, res) => {
    res.setHeader('Set-Cookie', gateCookie('', 0));
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     2. Sitzung
     --------------------------------------------------------------- */
  r.get('/api/auth/ich', async (req, res, { user }) => {
    sendJson(res, 200, { user, optionen: { kundenRegistrierung: config.customerSignup, umgebung: config.stage } });
  });

  /* ---------------------------------------------------------------
     3. Mitarbeiter
     --------------------------------------------------------------- */
  r.post('/api/auth/mitarbeiter/registrieren', async (req, res) => {
    const b = await readJson(req, 8192);
    const email = normEmail(b.email), name = clip(b.name, 120), phone = clip(b.telefon, 40);
    if (!name) fail(400, 'Bitte Ihren Namen eingeben.', { code: 'name_fehlt' });
    if (!validEmail(email)) fail(400, 'Bitte eine gültige dienstliche E-Mail-Adresse eingeben.', { hinweis: 'Beispiel: vorname.nachname@schaefer-…de', code: 'email_ungueltig' });
    if (config.staffDomains.length && !config.staffDomains.includes(email.split('@')[1])) fail(400, 'Mitarbeiterkonten sind nur mit einer dienstlichen SCHÄFER-E-Mail-Adresse möglich.', { hinweis: `Erlaubte Domains: ${config.staffDomains.join(', ')}`, code: 'domain' });
    const pwErr = passwordProblem(b.passwort, email); if (pwErr) fail(400, pwErr, { hinweis: 'Tipp: ein Satz aus mehreren Wörtern ist sicher und gut zu merken.', code: 'passwort_regel' });
    checkRepeat(b.passwort, b.passwortWiederholung);
    const ip = clientIp(req);
    // jede Registrierung zählt: höchstens 6 je 15 Minuten und Netzadresse, 3 je E-Mail-Adresse (kein Zuschütten eines Postfachs)
    await takeAttempt('registrieren:' + ip, { key: 'registrieren-mail:' + email, max: 3 });
    const page = pageText(publicOrigin(req), 'staff');
    const passwordHash = await hashPassword(b.passwort);   // immer rechnen: gleiche Antwortzeit mit und ohne Konto
    const ex = await profiles.findByEmail(email);
    if (ex) {
      await sendMail({ to: email, ...mails.accountExists({ name: ex.full_name, kind: 'staff', page }) });
      await audit(email, 'registrierung-vorhanden', 'mitarbeiter', null, ip);
    } else {
      const code = await createSignupCode({ kind: 'staff', email, data: { name, telefon: phone }, passwordHash, accessCodeId: await gateCodeId(req), ip });
      await sendMail({ to: email, ...mails.confirmStaff({ name, code, page, minutes: SIGNUP_MINUTES, firstAdmin: await firstAdminCandidate(email) }) });
      await audit(email, 'registrierung-angefragt', 'mitarbeiter', null, ip);
    }
    // Gleiche Antwort, ob es das Konto schon gibt oder nicht (verrät keine Adressen)
    sendJson(res, 200, { ok: true, bestaetigen: true, email, meldung: SIGNUP_SENT(email) });
  });
  r.post('/api/auth/mitarbeiter', async (req, res) => {
    const b = await readJson(req, 8192);
    const email = normEmail(b.email);
    const keys = ['staff:' + email, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);   // vor der Prüfung atomar gezählt
    const u = email ? await profiles.findByEmail(email) : null;
    const ok = await verifyPassword(b.passwort || '', u ? u.password_hash : null);
    if (!u || !ok) { await audit(email, 'anmeldung-fehlgeschlagen', 'mitarbeiter', zugangsDetails(req), clientIp(req)); fail(401, 'E-Mail-Adresse oder Passwort stimmen nicht.', { hinweis: 'Passwort vergessen? Über „Passwort vergessen“ erhalten Sie einen Code per E-Mail. Gerade registriert? Dann zuerst unter „Code aus E-Mail eingeben“ den Code aus der Bestätigungs-E-Mail eingeben.', code: 'anmeldung' }); }
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    // Status erst nach korrektem Passwort verraten
    if (u.account_status === 'PENDING') fail(403, 'Ihr Konto ist noch nicht freigeschaltet.', { hinweis: 'Die Verwaltung muss Ihr Konto einmalig bestätigen. Bitte kurz Bescheid geben.', code: 'wartet' });
    if (u.account_status === 'LOCKED') fail(403, 'Ihr Konto ist gesperrt.', { hinweis: 'Bitte wenden Sie sich an die Verwaltung.', code: 'gesperrt' });
    // Zwei-Faktor: Sitzung erst nach dem zweiten Schritt
    const step2 = await twoFactor.secondStep(u);
    if (step2) {
      await twoFactor.openChallenge(req, res, u.id, step2, clientIp(req));
      await audit(email, 'anmeldung-passwort-ok', step2 === 'code' ? 'zweiter Schritt offen' : 'Zwei-Faktor muss eingerichtet werden', null, clientIp(req));
      sendJson(res, 200, { ok: true, zweiterSchritt: step2 });
      return;
    }
    await createSession(req, res, 'staff', u.id);
    await profiles.touchLogin(u.id);
    await audit(email, 'anmeldung', 'mitarbeiter', null, clientIp(req));
    sendJson(res, 200, { ok: true, name: u.full_name });
  });
  // Zweiter Schritt: Code aus der Authenticator-App oder Wiederherstellungscode
  r.post('/api/auth/mitarbeiter/code', async (req, res) => {
    const b = await readJson(req, 4096);
    const ch = await twoFactor.readChallenge(req, 'code');
    const keys = ['2fa:' + ch.profileId, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);   // dieselbe atomare Drossel wie beim Passwort: höchstens 6 Codes je 15 Minuten und Konto
    const u = await activeStaff(ch.profileId);
    let r2;
    try { r2 = await twoFactor.verifyCode(u.id, b.code); }
    catch (e) { await audit(u.email, 'zwei-faktor-fehlversuch', e.code || '', null, clientIp(req)); throw e; }
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    await createSession(req, res, 'staff', u.id);
    await twoFactor.closeChallenge(res, ch);   // nach createSession: hängt das Löschen des Cookies an
    await profiles.touchLogin(u.id);
    await audit(u.email, 'anmeldung', r2.art === 'app' ? 'mitarbeiter, Zwei-Faktor' : 'mitarbeiter, Wiederherstellungscode', r2.art === 'app' ? null : { restCodes: r2.rest }, clientIp(req));
    sendJson(res, 200, { ok: true, name: u.full_name, art: r2.art, restCodes: r2.art === 'app' ? undefined : r2.rest });
  });
  // Zwei-Faktor ist für die Rolle Pflicht, aber noch nicht eingerichtet: zuerst einrichten, dann Sitzung
  r.post('/api/auth/mitarbeiter/einrichten', async (req, res) => {
    const ch = await twoFactor.readChallenge(req, 'einrichten');
    const u = await activeStaff(ch.profileId);
    sendJson(res, 200, await twoFactor.beginSetup({ id: u.id, email: u.email }));
  });
  r.post('/api/auth/mitarbeiter/einrichten/bestaetigen', async (req, res) => {
    const b = await readJson(req, 4096);
    const ch = await twoFactor.readChallenge(req, 'einrichten');
    const keys = ['2fa:' + ch.profileId, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);
    const u = await activeStaff(ch.profileId);
    const codes = await twoFactor.confirmSetup(u.id, b.code);
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    await endSessionsOf('staff', u.id);
    await createSession(req, res, 'staff', u.id);
    await twoFactor.closeChallenge(res, ch);
    await profiles.touchLogin(u.id);
    await audit(u.email, 'zwei-faktor-eingerichtet', 'bei der Anmeldung (Pflicht)', null, clientIp(req));
    await audit(u.email, 'anmeldung', 'mitarbeiter, Zwei-Faktor', null, clientIp(req));
    sendJson(res, 200, { ok: true, name: u.full_name, codes });
  });

  /* ---------------------------------------------------------------
     4. Kunden
     --------------------------------------------------------------- */
  r.post('/api/auth/kunde/registrieren', async (req, res) => {
    if (!config.customerSignup) fail(403, 'Eine Selbstregistrierung ist derzeit nicht möglich.', { hinweis: 'Ihre Ansprechperson bei SCHÄFER richtet Ihnen gerne einen Zugang ein.', code: 'registrierung_aus' });
    const b = await readJson(req, 8192);
    if (b.website) fail(400, 'Anfrage abgelehnt.', { code: 'spam' });      // Honigtopf-Feld gegen automatisierte Anmeldungen
    const email = normEmail(b.email), firma = clip(b.firma, 160), name = clip(b.name, 120);
    if (!firma || !name) fail(400, 'Bitte Firma und Ihren Namen eingeben.', { code: 'angaben_fehlen' });
    if (!validEmail(email)) fail(400, 'Bitte eine gültige E-Mail-Adresse eingeben.', { code: 'email_ungueltig' });
    const pwErr = passwordProblem(b.passwort, email); if (pwErr) fail(400, pwErr, { hinweis: 'Tipp: ein Satz aus mehreren Wörtern ist sicher und gut zu merken.', code: 'passwort_regel' });
    checkRepeat(b.passwort, b.passwortWiederholung);
    if (!b.einwilligung) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', { hinweis: 'Ohne Zustimmung können wir kein Konto anlegen. Unverbindliche Anfragen sind auch ohne Konto möglich.', code: 'einwilligung' });
    const ip = clientIp(req);
    await takeAttempt('registrieren:' + ip, { key: 'registrieren-mail:' + email, max: 3 });
    const page = pageText(publicOrigin(req), 'kunde');
    const passwordHash = await hashPassword(b.passwort);   // immer rechnen: gleiche Antwortzeit mit und ohne Konto
    const ex = await customers.findByEmail(email);
    if (ex && ex.portal_status === 'ACTIVE') {
      await sendMail({ to: email, ...mails.accountExists({ name: customers.contactName(ex), kind: 'kunde', page }) });
      await audit(email, 'registrierung-vorhanden', 'kunde', null, ip);
    } else if (ex && ex.portal_status === 'LOCKED') {
      await audit(email, 'registrierung-gesperrt', 'kunde', null, ip);   // gesperrtes Konto: keine E-Mail, gleiche Antwort
    } else {
      // Neu – oder vom Vertrieb schon angelegt (ohne Zugang/eingeladen): nach der Bestätigung wird dessen Portal aktiviert
      const code = await createSignupCode({ kind: 'kunde', email, data: { name, firma, telefon: clip(b.telefon, 40) }, passwordHash,
        returnPath: safeReturn(b.weiter), accessCodeId: await gateCodeId(req), ip });
      await sendMail({ to: email, ...mails.confirmCustomer({ name, code, page, minutes: SIGNUP_MINUTES }) });
      await audit(email, 'registrierung-angefragt', 'kunde', ex ? { vorhandenerKunde: ex.id } : null, ip);
    }
    sendJson(res, 200, { ok: true, bestaetigen: true, email, meldung: SIGNUP_SENT(email) });
  });
  r.post('/api/auth/kunde', async (req, res) => {
    const b = await readJson(req, 8192);
    const email = normEmail(b.email);
    const keys = ['kunde:' + email, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);   // vor der Prüfung atomar gezählt
    const c = email ? await customers.findByEmail(email) : null;
    const ok = await verifyPassword(b.passwort || '', c ? c.portal_password_hash : null);
    if (!c || !ok) { await audit(email, 'anmeldung-fehlgeschlagen', 'kunde', zugangsDetails(req), clientIp(req)); fail(401, 'E-Mail-Adresse oder Passwort stimmen nicht.', { hinweis: 'Passwort vergessen? Über „Passwort vergessen“ erhalten Sie einen Code per E-Mail. Gerade registriert oder eingeladen? Dann zuerst unter „Code aus E-Mail eingeben“ den Code eingeben.', code: 'anmeldung' }); }
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    if (c.portal_status === 'LOCKED') fail(403, 'Dieses Kundenkonto ist gesperrt.', { hinweis: 'Bitte wenden Sie sich an Ihre Ansprechperson bei SCHÄFER.', code: 'gesperrt' });
    await createSession(req, res, 'kunde', c.id);
    await customers.touchLogin(c.id);
    sendJson(res, 200, { ok: true, name: customers.contactName(c) || c.company_name });
  });

  /* ---------------------------------------------------------------
     5. Code aus der E-Mail
        Ein Endpunkt für alle Codes: Die Person gibt E-Mail-Adresse und Code ein; der Server findet die neueste offene
        Anforderung zu dieser Adresse (Registrierung oder Einladung/Passwort). Registrierung → Konto anlegen.
        Einladung/Passwort → ohne Passwort im Anfragekörper nur prüfen ({ passwortNoetig: true }), mit Passwort setzen.
     --------------------------------------------------------------- */
  const CODE_WRONG = ['Der Code stimmt nicht oder ist abgelaufen.',
    { hinweis: 'Bitte die 6 Ziffern aus der neuesten E-Mail und die E-Mail-Adresse prüfen. Es gilt immer nur der zuletzt gesendete Code.', code: 'code_falsch' }];
  r.post('/api/auth/code', async (req, res) => {
    const b = await readJson(req, 8192);
    const kind = b.bereich === 'mitarbeiter' ? 'staff' : 'kunde', email = normEmail(b.email), ip = clientIp(req);
    if (!validEmail(email)) fail(400, 'Bitte die E-Mail-Adresse eingeben, an die der Code geschickt wurde.', { code: 'email_ungueltig' });
    const code = normalizeEmailCode(b.code);
    if (!code) fail(400, 'Der Code hat 6 Ziffern.', { hinweis: 'Bitte die 6 Ziffern aus der E-Mail eingeben, z. B. 482913.', code: 'code_format' });
    const withPw = typeof b.passwort === 'string' && b.passwort !== '';
    if (withPw) {   // Passwort zuerst prüfen: ein Tippfehler darf keinen Code-Versuch kosten
      const msg = passwordProblem(b.passwort, email); if (msg) fail(400, msg, { hinweis: 'Tipp: ein Satz aus mehreren Wörtern ist sicher und gut zu merken.', code: 'passwort_regel' });
      checkRepeat(b.passwort, b.passwortWiederholung);
    }
    // Je Netzadresse höchstens 20 Code-Eingaben in 15 Minuten (gegen Raten über viele Adressen); je Code höchstens 5
    const ipKey = { key: 'code:' + ip, max: 20 };
    await takeAttempt(ipKey);
    const found = await findEmailCode(kind, email);
    if (!found) { await audit(email, 'code-fehlversuch', 'kein offener Code', null, ip); fail(400, ...CODE_WRONG); }
    const v = await verifyEmailCode(found, code);
    if (!v.ok) {
      await audit(email, 'code-fehlversuch', found.art === 'registrierung' ? 'registrierung' : 'konto', { rest: v.rest }, ip);
      if (v.rest <= 0) fail(410, 'Dieser Code gilt nicht mehr, weil er zu oft falsch eingegeben wurde.', { hinweis: found.art === 'registrierung' ? 'Bitte registrieren Sie sich erneut – Sie erhalten dann einen neuen Code.' : 'Fordern Sie über „Passwort vergessen“ einen neuen Code an oder bitten Sie Ihre Ansprechperson um eine neue Einladung.', code: 'code_verbraucht' });
      fail(400, ...CODE_WRONG);
    }
    await giveBack(ipKey);
    if (found.art === 'registrierung') {
      const p = await consumeSignupHash(found.hash);   // genau einmal, auch bei Doppelklick
      if (!p) fail(400, ...CODE_WRONG);
      await finishSignup(req, res, p, ip);
      return;
    }
    const t = await readCodeToken(found.hash);
    if (!t) fail(400, ...CODE_WRONG);
    const who = await linkSubject(t.subject);
    if (!who) fail(410, 'Das Konto zu diesem Code gibt es nicht mehr.', { code: 'code_falsch' });
    if (who.gesperrt) fail(403, 'Dieses Konto ist gesperrt.', { hinweis: t.subject.kind === 'kunde' ? 'Bitte wenden Sie sich an Ihre Ansprechperson bei SCHÄFER.' : 'Bitte wenden Sie sich an die Verwaltung.', code: 'gesperrt' });
    if (!withPw) {
      await resetCodeAttempts(found.hash);   // richtiger Code: die Passwortwahl im nächsten Schritt kostet keine Versuche
      sendJson(res, 200, { ok: true, passwortNoetig: true, zweck: t.purpose, art: t.subject.kind, name: who.name, firma: who.firma, email: who.email, konfiguration: t.quoteNumber });
      return;
    }
    await finishPassword(req, res, t, who, b.passwort);
  });

  /* Früher versendete Bestätigungslinks (bis 24 Stunden alt) funktionieren weiter */
  const SIGNUP_GONE = ['Dieser Bestätigungslink ist abgelaufen oder wurde durch einen neueren ersetzt.',
    { hinweis: `Bitte registrieren Sie sich erneut – Sie erhalten dann einen Code per E-Mail. Er gilt ${SIGNUP_MINUTES / 60} Stunden, und es gilt immer nur der zuletzt gesendete.`, code: 'bestaetigung_ungueltig' }];
  // Nur ansehen (ändert nichts): für die Seite, falls der Link schon eingelöst ist
  r.get('/api/auth/bestaetigen/:token', async (req, res, { params }) => {
    const s = await readSignupToken(params.token);
    if (!s) fail(410, ...SIGNUP_GONE);
    sendJson(res, 200, { zustand: s.state, art: s.pending.kind, email: s.pending.email, name: s.pending.data.name || '' });
  });
  r.post('/api/auth/bestaetigen/:token', async (req, res, { params }) => {
    const ip = clientIp(req);
    const p = await consumeSignupToken(params.token);   // genau einmal, auch bei Doppelklick
    if (!p) {
      // Schon eingelöst (zweiter Klick oder Virenscanner des Mailprogramms): kein Fehler, sondern „bitte anmelden“
      const s = await readSignupToken(params.token);
      if (s && s.state === 'bestaetigt') { sendJson(res, 200, { ok: true, schonBestaetigt: true, art: s.pending.kind, email: s.pending.email }); return; }
      await takeAttempt('bestaetigen:' + ip);   // nur Fehlversuche zählen (Raten von Links ist ohnehin aussichtslos: 192 Bit)
      fail(410, ...SIGNUP_GONE);
    }
    await finishSignup(req, res, p, ip);
  });

  /* ---------------------------------------------------------------
     6. Passwort vergessen
     --------------------------------------------------------------- */
  r.post('/api/auth/passwort-vergessen', async (req, res) => {
    const b = await readJson(req, 4096);
    const email = normEmail(b.email), kind = b.bereich === 'mitarbeiter' ? 'staff' : 'kunde';
    if (!validEmail(email)) fail(400, 'Bitte eine gültige E-Mail-Adresse eingeben.', { code: 'email_ungueltig' });
    const ip = clientIp(req);
    await takeAttempt('vergessen:' + ip, { key: 'vergessen-mail:' + email, max: 3 });
    const page = pageText(publicOrigin(req), kind);
    let mail = null;
    if (kind === 'kunde') {
      const c = await customers.findByEmail(email);
      if (c && (c.portal_status === 'ACTIVE' || c.portal_status === 'INVITED')) {
        const code = await createLinkCode({ purpose: 'passwort', kind: 'kunde', subjectId: c.id, minutes: FORGOT_MINUTES });
        mail = mails.passwordForgot({ name: customers.contactName(c), kind, code, page, minutes: FORGOT_MINUTES });
      } else if (!c || c.portal_status === 'NONE') mail = mails.noAccount({ kind, page });
    } else {
      const u = await profiles.findByEmail(email);
      if (u && u.account_status !== 'LOCKED') {
        const code = await createLinkCode({ purpose: 'passwort', kind: 'staff', subjectId: u.id, minutes: FORGOT_MINUTES });
        mail = mails.passwordForgot({ name: u.full_name, kind, code, page, minutes: FORGOT_MINUTES });
      } else if (!u) mail = mails.noAccount({ kind, page });
    }
    if (mail) await sendMail({ to: email, ...mail });   // gesperrte Konten: keine E-Mail, gleiche Antwort
    await audit(email, 'passwort-vergessen', kind === 'kunde' ? 'kunde' : 'mitarbeiter', { email: mail ? mail.art : 'keine (gesperrt)' }, ip);
    sendJson(res, 200, { ok: true, email, meldung: `Wir haben eine E-Mail an ${email} geschickt. Bitte geben Sie den 6-stelligen Code daraus hier ein – er gilt ${FORGOT_MINUTES} Minuten.` });
  });

  /* ---------------------------------------------------------------
     7. Abmelden, Passwort ändern
     --------------------------------------------------------------- */
  r.post('/api/auth/abmelden', async (req, res) => {
    await destroySession(req, res);
    twoFactor.clearChallengeCookie(res);   // auch einen offenen zweiten Schritt verwerfen
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/auth/passwort', async (req, res, { user }) => {
    if (!user) fail(401, 'Bitte zuerst anmelden.', { code: 'nicht_angemeldet' });
    const b = await readJson(req, 8192);
    const kunde = user.kind === 'kunde';
    const row = kunde ? await customers.findById(user.id) : await profiles.findById(user.id);
    if (!row || !(await verifyPassword(b.alt || '', kunde ? row.portal_password_hash : row.password_hash))) fail(400, 'Das bisherige Passwort stimmt nicht.', { code: 'passwort_alt' });
    const msg = passwordProblem(b.neu, row.email); if (msg) fail(400, msg, { code: 'passwort_regel' });
    checkRepeat(b.neu, b.wiederholung);
    if (b.neu === b.alt) fail(400, 'Das neue Passwort ist dasselbe wie das bisherige.', { hinweis: 'Bitte ein anderes Passwort wählen.', code: 'passwort_gleich' });
    const hash = await hashPassword(b.neu);
    if (kunde) await customers.changePortalPassword(user.id, hash); else await profiles.setPassword(user.id, hash);
    await endSessionsOf(user.kind, user.id, req);   // andere Geräte abmelden
    await revokeLinkTokens({ kind: user.kind, id: user.id });   // offene Links zum Neusetzen gelten nicht mehr
    await audit(user.email, 'passwort-geaendert', kunde ? 'kunde' : 'mitarbeiter');
    await notifyPasswordChanged(req, user.kind, row.email, kunde ? customers.contactName(row) : row.full_name);
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     8. Einmal-Links (früher per E-Mail versendet; neue E-Mails enthalten einen Code, siehe 5.)
     --------------------------------------------------------------- */
  const LINK_GONE = ['Dieser Link ist abgelaufen oder wurde bereits verwendet.',
    { hinweis: 'Fordern Sie über „Passwort vergessen“ einfach einen neuen an (gilt 1 Stunde). Einladungen Ihrer Ansprechperson gelten 14 Tage.', code: 'link_ungueltig' }];
  r.get('/api/link/:token', async (req, res, { params }) => {
    const t = await readLinkToken(params.token);
    if (!t) fail(410, ...LINK_GONE);
    const who = await linkSubject(t.subject);
    if (!who) fail(410, 'Das Konto zu diesem Link gibt es nicht mehr.', { code: 'link_ungueltig' });
    sendJson(res, 200, { zweck: t.purpose, art: t.subject.kind, name: who.name, firma: who.firma, email: who.email, konfiguration: t.quoteNumber });
  });
  r.post('/api/link/:token', async (req, res, { params }) => {
    const t = await readLinkToken(params.token);
    if (!t) fail(410, ...LINK_GONE);
    const b = await readJson(req, 8192);
    const who = await linkSubject(t.subject);
    if (!who) fail(410, 'Das Konto zu diesem Link gibt es nicht mehr.', { code: 'link_ungueltig' });
    if (who.gesperrt) fail(403, 'Dieses Konto ist gesperrt.', { hinweis: t.subject.kind === 'kunde' ? 'Bitte wenden Sie sich an Ihre Ansprechperson bei SCHÄFER.' : 'Bitte wenden Sie sich an die Verwaltung.', code: 'gesperrt' });
    const msg = passwordProblem(b.passwort, who.email); if (msg) fail(400, msg, { code: 'passwort_regel' });
    checkRepeat(b.passwort, b.passwortWiederholung);
    await finishPassword(req, res, t, who, b.passwort, LINK_GONE);
  });

  /* ---------------------------------------------------------------
     9. Zwei-Faktor im Mitarbeiterbereich (eigenes Konto)
     --------------------------------------------------------------- */
  r.get('/api/auth/zwei-faktor', async (req, res, { user }) => {
    staffOnly(user);
    sendJson(res, 200, await twoFactor.status(user));
  });
  r.post('/api/auth/zwei-faktor/einrichten', async (req, res, { user }) => {
    staffOnly(user);
    sendJson(res, 200, await twoFactor.beginSetup({ id: user.id, email: user.email }));
  });
  r.post('/api/auth/zwei-faktor/bestaetigen', async (req, res, { user }) => {
    staffOnly(user);
    const b = await readJson(req, 4096);
    const keys = ['2fa:' + user.id, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);
    const codes = await twoFactor.confirmSetup(user.id, b.code);
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    await endSessionsOf('staff', user.id, req);   // andere Geräte müssen sich mit Code neu anmelden
    await audit(user.email, 'zwei-faktor-eingerichtet', 'im Mitarbeiterbereich', null, clientIp(req));
    sendJson(res, 200, { ok: true, codes });
  });
  // Neue Wiederherstellungscodes – nur mit aktuellem App-Code (nicht mit einem Wiederherstellungscode)
  r.post('/api/auth/zwei-faktor/codes', async (req, res, { user }) => {
    staffOnly(user);
    const b = await readJson(req, 4096);
    const keys = ['2fa:' + user.id, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);
    await twoFactor.verifyCode(user.id, b.code, { recovery: false });
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    const codes = await twoFactor.renewRecoveryCodes(user.id);
    await audit(user.email, 'wiederherstellungscodes-neu', '', null, clientIp(req));
    sendJson(res, 200, { ok: true, codes });
  });
  // Selbst abschalten: Passwort UND Code nötig; nicht, wenn Zwei-Faktor für die Rolle Pflicht ist
  r.post('/api/auth/zwei-faktor/aus', async (req, res, { user }) => {
    staffOnly(user);
    if (twoFactor.requiredFor(user.role)) fail(409, `Für die Rolle „${user.roleName}“ ist die Zwei-Faktor-Anmeldung Pflicht.`, { hinweis: 'Neues Handy? „Neu einrichten“ geht nur über die Verwaltung: Sie setzt die Zwei-Faktor-Anmeldung zurück, danach richten Sie sie bei der nächsten Anmeldung neu ein.', code: 'zwei_faktor_pflicht' });
    const b = await readJson(req, 4096);
    const keys = ['2fa:' + user.id, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);
    const row = await profiles.findById(user.id);
    if (!row || !(await verifyPassword(b.passwort || '', row.password_hash))) fail(400, 'Das Passwort stimmt nicht.', { code: 'passwort_alt' });
    await twoFactor.verifyCode(user.id, b.code);
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    await twoFactor.removeTwoFactor(user.id);
    await endSessionsOf('staff', user.id, req);
    await audit(user.email, 'zwei-faktor-abgeschaltet', 'selbst', null, clientIp(req));
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     10. Postausgang: nur auf dem eigenen Rechner ohne SMTP (online gibt es die Route nicht).
         Zeigt die E-Mails, die sonst verschickt würden – zum Klicken der Links und Prüfen der Gestaltung.
     --------------------------------------------------------------- */
  if (STAGE === 'lokal' && !config.mail.host) {
    r.get('/api/dev/postausgang', async (req, res) => {
      const rows = outbox.slice().reverse().map(m => `<tr><td>${mails.esc(new Date(m.at).toLocaleString('de-DE'))}</td><td>${mails.esc(m.to)}</td><td><a href="/api/dev/postausgang/${m.id}">${mails.esc(m.subject)}</a>${(m.files || []).map((f, i) => `<br><a href="/api/dev/postausgang/${m.id}/anhang/${i}">📎 ${mails.esc(f.filename)}</a>`).join('')}</td></tr>`).join('');
      sendHtml(res, `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="color-scheme" content="light"><title>Postausgang (lokal)</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:0 auto;max-width:900px;padding:24px 16px;background:#fff;color:#1d1d1b}
        table{border-collapse:collapse;width:100%}td{padding:8px;border-bottom:1px solid #e6e7ea;vertical-align:top}a{color:#0079ad}</style></head>
        <body><h1 style="font-size:20px">Postausgang (lokal, nicht gesendet)</h1><p>Neueste oben. Ohne SMTP_HOST landen E-Mails hier statt im Postfach. Klick auf den Betreff zeigt die E-Mail; die Links darin funktionieren.</p><table>${rows || '<tr><td>Noch keine E-Mails.</td></tr>'}</table></body></html>`);
    });
    r.get('/api/dev/postausgang/:id', async (req, res, { params }) => {
      const m = outbox.find(x => String(x.id) === params.id);
      if (!m) fail(404, 'Diese E-Mail ist nicht (mehr) im Postausgang.', { code: 'nicht_gefunden' });
      // eingebettete Bilder (cid:) aus den Anhängen direkt anzeigen
      const html = (m.files || []).filter(f => f.cid).reduce((h, f) => h.split(`cid:${f.cid}`).join(`data:${f.contentType};base64,${f.content.toString('base64')}`), m.html);
      sendHtml(res, mailLogoInline(html));
    });
    r.get('/api/dev/postausgang/:id/anhang/:i', async (req, res, { params }) => {
      const f = (outbox.find(x => String(x.id) === params.id)?.files || [])[Number(params.i)];
      if (!f) fail(404, 'Diesen Anhang gibt es nicht.', { code: 'nicht_gefunden' });
      sendFile(res, f.content, { type: f.contentType, name: f.filename, inline: true });
    });
  }
}

function sendHtml(res, html) {
  securityHeaders(res, { html: true, secure: config.secure, noindex: true });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}
/** Sicherheitshinweis an die Kontoadresse nach jeder Passwortänderung (Fehler beim Versand ändern nichts am Ergebnis)
    @param {import('node:http').IncomingMessage} req @param {'staff' | 'kunde'} kind @param {string} email @param {string} name */
async function notifyPasswordChanged(req, kind, email, name) {
  let page;
  try { page = pageText(publicOrigin(req), kind); } catch { return; }
  await notify({ to: email, ...mails.passwordChanged({ name, kind, when: new Date(), page }) });
}

/**
 * Registrierung abschließen (Code oder früher versendeter Link): Konto anlegen bzw. vom Vertrieb angelegtes
 * Kundenkonto aktivieren. Kunden sind danach angemeldet; Mitarbeiter warten auf die Freischaltung.
 * @param {import('node:http').IncomingMessage} req @param {import('node:http').ServerResponse} res
 * @param {import('../lib/data/signupService.js').Pending} p @param {string} ip
 */
async function finishSignup(req, res, p, ip) {
  try {
    if (p.kind === 'kunde') {
      const ex = await customers.findByEmail(p.email);
      let id = null;
      if (!ex) id = await customers.registerSelf({ company: p.data.firma || p.data.name || p.email, name: p.data.name || '', email: p.email, phone: p.data.telefon || '', passwordHash: p.passwordHash, accessCodeId: p.accessCodeId });
      else if (await customers.claimPortal(ex.id, p.passwordHash)) id = ex.id;
      else if (ex.portal_status === 'ACTIVE') { sendJson(res, 200, { ok: true, schonBestaetigt: true, art: 'kunde', email: p.email }); return; }
      else fail(403, 'Dieses Kundenkonto ist gesperrt.', { hinweis: 'Bitte wenden Sie sich an Ihre Ansprechperson bei SCHÄFER.', code: 'gesperrt' });
      await revokeLinkTokens({ kind: 'kunde', id });   // offene Einladungen sind damit erledigt
      await audit(p.email, 'kunde-registriert', id, { bestaetigt: true, ...(ex ? { vorhandenerKunde: true } : {}) }, ip);
      await createSession(req, res, 'kunde', id);
      await customers.touchLogin(id);
      sendJson(res, 200, { ok: true, art: 'kunde', name: p.data.name || '', weiter: p.returnPath || '' });
      return;
    }
    if (await profiles.findByEmail(p.email)) { sendJson(res, 200, { ok: true, schonBestaetigt: true, art: 'staff', email: p.email }); return; }
    const first = await firstAdminCandidate(p.email);
    await profiles.register({ email: p.email, name: p.data.name || p.email, phone: p.data.telefon || '', passwordHash: p.passwordHash, firstAdmin: first, accessCodeId: p.accessCodeId });
    await audit(p.email, first ? 'erster-admin' : 'mitarbeiter-registriert', p.email, { bestaetigt: true }, ip);
    if (!first) {
      // Verwaltung benachrichtigen (Fehler beim Versand verhindern die Registrierung nicht)
      const page = pageText(publicOrigin(req), 'staff');
      for (const to of await profiles.activeAdminEmails()) await notify({ to, ...mails.staffWaiting({ name: p.data.name || p.email, email: p.email, phone: p.data.telefon || '', page }) });
    }
    sendJson(res, 200, { ok: true, art: 'staff', aktiv: first, meldung: first
      ? 'E-Mail-Adresse bestätigt – Ihr Verwaltungskonto ist aktiv. Sie können sich jetzt anmelden.'
      : 'E-Mail-Adresse bestätigt. Die Verwaltung schaltet Ihr Konto frei; Sie erhalten dann eine E-Mail und können sich anmelden.' });
  } catch (e) {
    await releaseSignupToken(p.hash).catch(() => {});   // Konto nicht angelegt: Code bzw. Link bleibt nutzbar
    throw e;
  }
}

/**
 * Passwort über Einladung oder Passwort-Neusetzen festlegen (Code oder früher versendeter Link) – genau einmal.
 * Kunden sind danach angemeldet; Mitarbeiter melden sich bewusst neu an (Kontostatus und Zwei-Faktor werden geprüft).
 * @param {import('node:http').IncomingMessage} req @param {import('node:http').ServerResponse} res
 * @param {NonNullable<Awaited<ReturnType<typeof readLinkToken>>>} t @param {{ name: string, email: string }} who @param {string} passwort
 * @param {[string, object]} [gone] Fehler, falls inzwischen schon verwendet
 */
async function finishPassword(req, res, t, who, passwort, gone = ['Dieser Code wurde gerade schon verwendet.', { hinweis: 'Bitte melden Sie sich mit dem neuen Passwort an.', code: 'code_falsch' }]) {
  if (!(await useLinkToken(t))) fail(410, gone[0], gone[1]);   // atomar: setzt genau einmal ein Passwort
  const hash = await hashPassword(passwort);
  if (t.subject.kind === 'kunde') await customers.setPortalPassword(t.subject.id, hash); else await profiles.setPassword(t.subject.id, hash);
  await endSessionsOf(t.subject.kind, t.subject.id);
  await revokeLinkTokens(t.subject);
  await audit(who.email, t.purpose === 'einladung' ? 'einladung-angenommen' : 'passwort-neu-gesetzt', t.subject.kind === 'kunde' ? 'kunde' : 'mitarbeiter', null, clientIp(req));
  if (t.purpose === 'passwort' && who.email) await notifyPasswordChanged(req, t.subject.kind, who.email, who.name);
  if (t.subject.kind === 'kunde') await createSession(req, res, 'kunde', t.subject.id);
  sendJson(res, 200, { ok: true, art: t.subject.kind, konfiguration: t.quoteNumber });
}

function staffOnly(user) {
  if (!user || user.kind !== 'staff') fail(401, 'Sie sind nicht im Mitarbeiterbereich angemeldet.', { hinweis: 'Bitte unter /intern anmelden.', code: 'nicht_angemeldet' });
}
/** Konto für den zweiten Schritt: muss weiterhin aktiv sein (z. B. nicht inzwischen gesperrt) @param {string} id */
async function activeStaff(id) {
  const u = await profiles.findActiveById(id);
  if (!u) fail(403, 'Dieses Konto kann sich derzeit nicht anmelden.', { hinweis: 'Bitte wenden Sie sich an die Verwaltung.', code: 'gesperrt' });
  return u;
}

/** Person zu einem Einmal-Link (Name, Firma, E-Mail, gesperrt?) @param {{ kind: 'staff' | 'kunde', id: string }} subject */
async function linkSubject(subject) {
  if (subject.kind === 'kunde') {
    const k = await customers.findById(subject.id);
    return k ? { name: customers.contactName(k), firma: k.company_name, email: k.email || '', gesperrt: k.portal_status === 'LOCKED' } : null;
  }
  const u = await profiles.findById(subject.id);
  return u ? { name: u.full_name, firma: '', email: u.email, gesperrt: u.account_status === 'LOCKED' } : null;
}
