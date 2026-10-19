/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Zugang und Anmeldung
   ---------------------------------------------------------------------
   Inhalt
     1. Entwickler-Zugangsschutz      POST /api/zugang (Passwort oder Einmal-Code), GET /api/zugang/status,
                                      POST /api/zugang/abmelden
     2. Sitzung abfragen              GET  /api/auth/ich
     3. Mitarbeiter: registrieren (wartet auf Freischaltung), anmelden – mit Zwei-Faktor in zwei Schritten:
        POST /api/auth/mitarbeiter (Passwort) → POST /api/auth/mitarbeiter/code (App- oder Wiederherstellungscode)
        bzw. bei Pflicht ohne Einrichtung → POST /api/auth/mitarbeiter/einrichten (+ /bestaetigen)
     4. Kunden: registrieren, anmelden
     5. Abmelden, Passwort ändern
     6. Einmal-Links (Einladung, Passwort vergessen)  GET/POST /api/link/:token
     7. Zwei-Faktor im Mitarbeiterbereich             GET /api/auth/zwei-faktor, POST …/einrichten, …/bestaetigen,
                                                      …/codes (neue Wiederherstellungscodes), …/aus (abschalten)

   Alle Anmeldungen sind gedrosselt (Konto UND Adresse) und protokolliert.
   Datenzugriff ausschließlich über server/lib/data/ (profileService, customerService).
   ===================================================================== */
import crypto from 'node:crypto';
import { readJson, sendJson, fail } from '../lib/http.js';
import { audit } from '../lib/data/system.js';
import * as profiles from '../lib/data/profileService.js';
import * as customers from '../lib/data/customerService.js';
import { config } from '../lib/config.js';
import { hashPassword, verifyPassword, passwordProblem, normEmail, validEmail, createSession, destroySession, endSessionsOf, clientIp,
  takeAttempt, giveBack, checkThrottle, noteFailure, noteSuccess, readLinkToken, useLinkToken } from '../lib/auth.js';
import { createGateToken, createCodeGateToken, readGateToken, gateTokenFromCookieHeader, GATE_COOKIE_SECURE, GATE_COOKIE_LOCAL } from '../../shared/gate-token.js';
import { normalizeCode, redeemCode, codeStillValid } from '../lib/access-codes.js';
import * as twoFactor from '../lib/two-factor.js';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
// Zugangs-Cookie setzen/löschen; ein evtl. vorhandener Hinweis „Zugang beendet“ (siehe server/app.js) wird dabei entfernt
const gateCookie = (token, seconds) => [`${config.secure ? GATE_COOKIE_SECURE : GATE_COOKIE_LOCAL}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${config.secure ? '; Secure' : ''}`,
  `skl_zugang_info=; Path=/; SameSite=Lax; Max-Age=0${config.secure ? '; Secure' : ''}`];
/** Nummer des Einmal-Codes, mit dem diese Anfrage gerade Zugang hat (sonst null) – für die Herkunft neuer Konten */
async function gateCodeId(req) {
  if (!config.gate.active) return null;
  const t = await readGateToken(config.gate.secret, gateTokenFromCookieHeader(req.headers.cookie));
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
    if (!config.gate.password || config.gate.secret.length < 32) fail(503, 'Der Zugangsschutz ist noch nicht eingerichtet.', { hinweis: 'In Vercel die Variablen ZUGANG_PASSWORT und ZUGANG_SCHLUESSEL setzen und neu veröffentlichen.', code: 'zugang_nicht_eingerichtet' });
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
        await audit('', 'zugangscode-fehlversuch', r2.grund, null, clientIp(req));
        const [m, h] = CODE_FEHLER[r2.grund];
        fail(r2.grund === 'unbekannt' ? 401 : 410, m, { hinweis: h, code: 'code_' + r2.grund });
      }
      await noteSuccess(ipKey);
      res.setHeader('Set-Cookie', gateCookie(await createCodeGateToken(config.gate.secret, r2.row.id, r2.row.minutes), r2.row.minutes * 60));
      await audit(`code #${r2.row.id}`, 'zugangscode-eingeloest', r2.row.label || `…${r2.row.hint}`, { minuten: r2.row.minutes }, clientIp(req));
      sendJson(res, 200, { ok: true, art: 'code', bis: r2.row.access_until, minuten: r2.row.minutes });
      return;
    }
    if (pwLocked) { await audit('', 'zugang-gesperrt', 'globale Obergrenze', null, clientIp(req)); throw pwLocked; }
    if (!pwOk) {
      await noteFailure(GATE_ALL);
      await audit('', 'zugang-fehlversuch', '', null, clientIp(req));
      fail(401, b.code ? 'Das ist kein gültiger Zugangscode.' : 'Das Entwicklerpasswort oder der Zugangscode stimmt nicht.', { hinweis: b.code ? 'Ein Code hat 12 Zeichen, z. B. ABCD-EFGH-JK23.' : 'Diese Umgebung ist noch nicht öffentlich. Passwort oder Einmal-Code erhalten Sie vom Entwicklungsteam.', code: 'zugang_falsch' });
    }
    await noteSuccess(ipKey);
    res.setHeader('Set-Cookie', gateCookie(await createGateToken(config.gate.secret, config.gate.days), config.gate.days * 86400));
    await audit('', 'zugang-erteilt', '', null, clientIp(req));
    sendJson(res, 200, { ok: true, art: 'passwort' });
  });
  // Zustand des eigenen Zugangs (für die Zugangsseite: „abgelaufen um …“ und die Restzeit-Anzeige)
  r.get('/api/zugang/status', async (req, res) => {
    if (!config.gate.active) { sendJson(res, 200, { schutz: false, aktiv: true }); return; }
    const t = await readGateToken(config.gate.secret, gateTokenFromCookieHeader(req.headers.cookie));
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
    const ipKey = 'registrieren:' + clientIp(req);
    await takeAttempt(ipKey);   // jede Registrierung zählt – höchstens 6 je 15 Minuten und Adresse
    const exists = !!(await profiles.findByEmail(email));
    const first = !(await profiles.hasActiveAdmin()) && !!config.firstAdminEmail && email === config.firstAdminEmail;
    if (!exists) {
      await profiles.register({ email, name, phone, passwordHash: await hashPassword(b.passwort), firstAdmin: first, accessCodeId: await gateCodeId(req) });
      await audit(email, first ? 'erster-admin' : 'mitarbeiter-registriert', email, null, clientIp(req));
    }
    // Gleiche Antwort, ob es das Konto schon gibt oder nicht (verrät keine Adressen)
    sendJson(res, 200, { ok: true, aktiv: !!(first && !exists), meldung: first && !exists
      ? 'Ihr Verwaltungskonto ist aktiv. Sie können sich jetzt anmelden.'
      : 'Danke! Ihre Registrierung ist eingegangen. Sobald die Verwaltung Ihr Konto freigeschaltet hat, können Sie sich anmelden.' });
  });
  r.post('/api/auth/mitarbeiter', async (req, res) => {
    const b = await readJson(req, 8192);
    const email = normEmail(b.email);
    const keys = ['staff:' + email, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);   // vor der Prüfung atomar gezählt
    const u = email ? await profiles.findByEmail(email) : null;
    const ok = await verifyPassword(b.passwort || '', u ? u.password_hash : null);
    if (!u || !ok) { await audit(email, 'anmeldung-fehlgeschlagen', 'mitarbeiter', null, clientIp(req)); fail(401, 'E-Mail-Adresse oder Passwort stimmen nicht.', { hinweis: 'Passwort vergessen? Die Verwaltung kann Ihnen einen Link zum Neusetzen erstellen.', code: 'anmeldung' }); }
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
    if (!b.einwilligung) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', { hinweis: 'Ohne Zustimmung können wir kein Konto anlegen. Unverbindliche Anfragen sind auch ohne Konto möglich.', code: 'einwilligung' });
    const ipKey = 'registrieren:' + clientIp(req);
    await takeAttempt(ipKey);
    const ex = await customers.findByEmail(email);
    if (ex) fail(409, 'Für diese E-Mail-Adresse gibt es bereits ein Kundenkonto.', { hinweis: ex.portal_status === 'INVITED' ? 'Sie wurden bereits eingeladen: Bitte den Link aus der Einladung verwenden oder um einen neuen Link bitten.' : 'Bitte melden Sie sich an. Passwort vergessen? Ihre Ansprechperson bei SCHÄFER erstellt Ihnen einen neuen Link.', code: 'email_vorhanden' });
    const id = await customers.registerSelf({ company: firma, name, email, phone: clip(b.telefon, 40), passwordHash: await hashPassword(b.passwort), accessCodeId: await gateCodeId(req) });
    await audit(email, 'kunde-registriert', id, null, clientIp(req));
    await createSession(req, res, 'kunde', id);
    sendJson(res, 200, { ok: true, name });
  });
  r.post('/api/auth/kunde', async (req, res) => {
    const b = await readJson(req, 8192);
    const email = normEmail(b.email);
    const keys = ['kunde:' + email, 'ip:' + clientIp(req)];
    await takeAttempt(...keys);   // vor der Prüfung atomar gezählt
    const c = email ? await customers.findByEmail(email) : null;
    const ok = await verifyPassword(b.passwort || '', c ? c.portal_password_hash : null);
    if (!c || !ok) { await audit(email, 'anmeldung-fehlgeschlagen', 'kunde', null, clientIp(req)); fail(401, 'E-Mail-Adresse oder Passwort stimmen nicht.', { hinweis: 'Passwort vergessen? Ihre Ansprechperson bei SCHÄFER erstellt Ihnen einen Link zum Neusetzen.', code: 'anmeldung' }); }
    await noteSuccess(keys[0]); await giveBack(keys[1]);
    if (c.portal_status === 'LOCKED') fail(403, 'Dieses Kundenkonto ist gesperrt.', { hinweis: 'Bitte wenden Sie sich an Ihre Ansprechperson bei SCHÄFER.', code: 'gesperrt' });
    await createSession(req, res, 'kunde', c.id);
    await customers.touchLogin(c.id);
    sendJson(res, 200, { ok: true, name: customers.contactName(c) || c.company_name });
  });

  /* ---------------------------------------------------------------
     5. Abmelden, Passwort ändern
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
    const hash = await hashPassword(b.neu);
    if (kunde) await customers.changePortalPassword(user.id, hash); else await profiles.setPassword(user.id, hash);
    await endSessionsOf(user.kind, user.id, req);   // andere Geräte abmelden
    await audit(user.email, 'passwort-geaendert', kunde ? 'kunde' : 'mitarbeiter');
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     6. Einmal-Links
     --------------------------------------------------------------- */
  r.get('/api/link/:token', async (req, res, { params }) => {
    const t = await readLinkToken(params.token);
    if (!t) fail(410, 'Dieser Link ist abgelaufen oder wurde bereits verwendet.', { hinweis: 'Bitte Ihre Ansprechperson um einen neuen Link. Einladungen gelten 14 Tage, Links zum Passwort-Neusetzen 2 Tage.', code: 'link_ungueltig' });
    const who = await linkSubject(t.subject);
    if (!who) fail(410, 'Das Konto zu diesem Link gibt es nicht mehr.', { code: 'link_ungueltig' });
    sendJson(res, 200, { zweck: t.purpose, art: t.subject.kind, name: who.name, firma: who.firma, email: who.email, konfiguration: t.quoteNumber });
  });
  r.post('/api/link/:token', async (req, res, { params }) => {
    const t = await readLinkToken(params.token);
    if (!t) fail(410, 'Dieser Link ist abgelaufen oder wurde bereits verwendet.', { hinweis: 'Bitte Ihre Ansprechperson um einen neuen Link.', code: 'link_ungueltig' });
    const b = await readJson(req, 8192);
    const who = await linkSubject(t.subject);
    if (!who) fail(410, 'Das Konto zu diesem Link gibt es nicht mehr.', { code: 'link_ungueltig' });
    const msg = passwordProblem(b.passwort, who.email); if (msg) fail(400, msg, { code: 'passwort_regel' });
    await useLinkToken(t);
    const hash = await hashPassword(b.passwort);
    if (t.subject.kind === 'kunde') await customers.setPortalPassword(t.subject.id, hash); else await profiles.setPassword(t.subject.id, hash);
    await endSessionsOf(t.subject.kind, t.subject.id);
    await audit(who.email, t.purpose === 'einladung' ? 'einladung-angenommen' : 'passwort-neu-gesetzt', t.subject.kind === 'kunde' ? 'kunde' : 'mitarbeiter', null, clientIp(req));
    // Kunden direkt anmelden; Mitarbeiter melden sich bewusst neu an (Kontostatus wird dabei geprüft)
    if (t.subject.kind === 'kunde') await createSession(req, res, 'kunde', t.subject.id);
    sendJson(res, 200, { ok: true, art: t.subject.kind, konfiguration: t.quoteNumber });
  });

  /* ---------------------------------------------------------------
     7. Zwei-Faktor im Mitarbeiterbereich (eigenes Konto)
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

/** Person zu einem Einmal-Link (Name, Firma, E-Mail) @param {{ kind: 'staff' | 'kunde', id: string }} subject */
async function linkSubject(subject) {
  if (subject.kind === 'kunde') {
    const k = await customers.findById(subject.id);
    return k ? { name: customers.contactName(k), firma: k.company_name, email: k.email || '' } : null;
  }
  const u = await profiles.findById(subject.id);
  return u ? { name: u.full_name, firma: '', email: u.email } : null;
}
