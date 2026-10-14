/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Zugang und Anmeldung
   ---------------------------------------------------------------------
   Inhalt
     1. Entwickler-Zugangsschutz      POST /api/zugang (Passwort oder Einmal-Code), GET /api/zugang/status,
                                      POST /api/zugang/abmelden
     2. Sitzung abfragen              GET  /api/auth/ich
     3. Mitarbeiter: registrieren (wartet auf Freischaltung), anmelden
     4. Kunden: registrieren, anmelden
     5. Abmelden, Passwort ändern
     6. Einmal-Links (Einladung, Passwort vergessen)  GET/POST /api/link/:token

   Alle Anmeldungen sind gedrosselt (Konto UND Adresse) und protokolliert.
   ===================================================================== */
import crypto from 'node:crypto';
import { q, audit } from '../lib/db.js';
import { readJson, sendJson, fail } from '../lib/http.js';
import { config } from '../lib/config.js';
import { hashPassword, verifyPassword, passwordProblem, normEmail, validEmail, createSession, destroySession, endSessionsOf, clientIp,
  checkThrottle, noteFailure, noteSuccess, readLinkToken, useLinkToken } from '../lib/auth.js';
import { createGateToken, createCodeGateToken, readGateToken, gateTokenFromCookieHeader, GATE_COOKIE_SECURE, GATE_COOKIE_LOCAL } from '../../shared/gate-token.js';
import { normalizeCode, redeemCode, codeStillValid } from '../lib/access-codes.js';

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
    await checkThrottle(ipKey);
    // Vergleich über SHA-256 beider Werte in konstanter Zeit (Länge des Passworts wird nicht verraten)
    const input = String(b.code || b.passwort || '');
    const pwOk = !b.code && crypto.timingSafeEqual(sha(input), sha(config.gate.password));
    const norm = pwOk ? null : normalizeCode(input);
    if (norm) {
      // Einmal-Code: genau einmal einlösbar, Zugang danach für die beim Anlegen gewählte Zeit
      const r2 = await redeemCode(norm, { ip: clientIp(req), ua: req.headers['user-agent'] || '' });
      if (!r2.row) {
        await noteFailure(ipKey);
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
    if (!pwOk) {
      await noteFailure(ipKey);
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
    await checkThrottle(ipKey); await noteFailure(ipKey);   // jede Registrierung zählt – höchstens 6 je 15 Minuten und Adresse
    const exists = await q.one('SELECT id FROM staff WHERE email = $1', email);
    const hasAdmin = await q.one("SELECT id FROM staff WHERE role = 'admin' AND status = 'aktiv' LIMIT 1");
    const first = !hasAdmin && config.firstAdminEmail && email === config.firstAdminEmail;
    if (!exists) {
      await q.run('INSERT INTO staff(email, name, phone, role, status, pw, approved_at, access_code_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
        email, name, phone, first ? 'admin' : 'vertrieb', first ? 'aktiv' : 'wartet', await hashPassword(b.passwort), first ? new Date().toISOString() : null, await gateCodeId(req));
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
    await checkThrottle(...keys);
    const u = email ? await q.one('SELECT * FROM staff WHERE email = $1', email) : null;
    const ok = await verifyPassword(b.passwort || '', u ? u.pw : null);
    if (!u || !ok) { await noteFailure(...keys); await audit(email, 'anmeldung-fehlgeschlagen', 'mitarbeiter', null, clientIp(req)); fail(401, 'E-Mail-Adresse oder Passwort stimmen nicht.', { hinweis: 'Passwort vergessen? Die Verwaltung kann Ihnen einen Link zum Neusetzen erstellen.', code: 'anmeldung' }); }
    // Status erst nach korrektem Passwort verraten
    if (u.status === 'wartet') fail(403, 'Ihr Konto ist noch nicht freigeschaltet.', { hinweis: 'Die Verwaltung muss Ihr Konto einmalig bestätigen. Bitte kurz Bescheid geben.', code: 'wartet' });
    if (u.status === 'gesperrt') fail(403, 'Ihr Konto ist gesperrt.', { hinweis: 'Bitte wenden Sie sich an die Verwaltung.', code: 'gesperrt' });
    await noteSuccess(keys[0]);
    await createSession(req, res, 'staff', u.id);
    await q.run('UPDATE staff SET last_login = now() WHERE id = $1', u.id);
    await audit(email, 'anmeldung', 'mitarbeiter', null, clientIp(req));
    sendJson(res, 200, { ok: true, name: u.name });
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
    await checkThrottle(ipKey); await noteFailure(ipKey);
    const ex = await q.one('SELECT login_status FROM customers WHERE email = $1', email);
    if (ex) fail(409, 'Für diese E-Mail-Adresse gibt es bereits ein Kundenkonto.', { hinweis: ex.login_status === 'eingeladen' ? 'Sie wurden bereits eingeladen: Bitte den Link aus der Einladung verwenden oder um einen neuen Link bitten.' : 'Bitte melden Sie sich an. Passwort vergessen? Ihre Ansprechperson bei SCHÄFER erstellt Ihnen einen neuen Link.', code: 'email_vorhanden' });
    const row = await q.one("INSERT INTO customers(firma, ansprechpartner, email, telefon, pw, login_status, source, access_code_id) VALUES($1,$2,$3,$4,$5,'aktiv','selbst',$6) RETURNING id",
      firma, name, email, clip(b.telefon, 40), await hashPassword(b.passwort), await gateCodeId(req));
    await audit(email, 'kunde-registriert', String(row.id), null, clientIp(req));
    await createSession(req, res, 'kunde', row.id);
    sendJson(res, 200, { ok: true, name });
  });
  r.post('/api/auth/kunde', async (req, res) => {
    const b = await readJson(req, 8192);
    const email = normEmail(b.email);
    const keys = ['kunde:' + email, 'ip:' + clientIp(req)];
    await checkThrottle(...keys);
    const c = email ? await q.one('SELECT * FROM customers WHERE email = $1', email) : null;
    const ok = await verifyPassword(b.passwort || '', c ? c.pw : null);
    if (!c || !ok) { await noteFailure(...keys); fail(401, 'E-Mail-Adresse oder Passwort stimmen nicht.', { hinweis: 'Passwort vergessen? Ihre Ansprechperson bei SCHÄFER erstellt Ihnen einen Link zum Neusetzen.', code: 'anmeldung' }); }
    if (c.login_status === 'gesperrt') fail(403, 'Dieses Kundenkonto ist gesperrt.', { hinweis: 'Bitte wenden Sie sich an Ihre Ansprechperson bei SCHÄFER.', code: 'gesperrt' });
    await noteSuccess(keys[0]);
    await createSession(req, res, 'kunde', c.id);
    await q.run('UPDATE customers SET last_login = now() WHERE id = $1', c.id);
    sendJson(res, 200, { ok: true, name: c.ansprechpartner || c.firma });
  });

  /* ---------------------------------------------------------------
     5. Abmelden, Passwort ändern
     --------------------------------------------------------------- */
  r.post('/api/auth/abmelden', async (req, res) => { await destroySession(req, res); sendJson(res, 200, { ok: true }); });
  r.post('/api/auth/passwort', async (req, res, { user }) => {
    if (!user) fail(401, 'Bitte zuerst anmelden.', { code: 'nicht_angemeldet' });
    const b = await readJson(req, 8192);
    const tbl = user.kind === 'kunde' ? 'customers' : 'staff';
    const row = await q.one(`SELECT pw, email FROM ${tbl} WHERE id = $1`, user.id);
    if (!(await verifyPassword(b.alt || '', row.pw))) fail(400, 'Das bisherige Passwort stimmt nicht.', { code: 'passwort_alt' });
    const msg = passwordProblem(b.neu, row.email); if (msg) fail(400, msg, { code: 'passwort_regel' });
    await q.run(`UPDATE ${tbl} SET pw = $1${tbl === 'staff' ? ', pw_changed_at = now()' : ''} WHERE id = $2`, await hashPassword(b.neu), user.id);
    await endSessionsOf(user.kind, user.id, req);   // andere Geräte abmelden
    await audit(user.email, 'passwort-geaendert', tbl);
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     6. Einmal-Links
     --------------------------------------------------------------- */
  r.get('/api/link/:token', async (req, res, { params }) => {
    const t = await readLinkToken(params.token);
    if (!t) fail(410, 'Dieser Link ist abgelaufen oder wurde bereits verwendet.', { hinweis: 'Bitte Ihre Ansprechperson um einen neuen Link. Einladungen gelten 14 Tage, Links zum Passwort-Neusetzen 2 Tage.', code: 'link_ungueltig' });
    const who = t.kind === 'kunde' ? await q.one('SELECT firma, ansprechpartner AS name, email FROM customers WHERE id = $1', t.subject_id) : await q.one('SELECT name, email FROM staff WHERE id = $1', t.subject_id);
    if (!who) fail(410, 'Das Konto zu diesem Link gibt es nicht mehr.', { code: 'link_ungueltig' });
    sendJson(res, 200, { zweck: t.purpose, art: t.kind, name: who.name, firma: who.firma || '', email: who.email, konfiguration: t.config_id });
  });
  r.post('/api/link/:token', async (req, res, { params }) => {
    const t = await readLinkToken(params.token);
    if (!t) fail(410, 'Dieser Link ist abgelaufen oder wurde bereits verwendet.', { hinweis: 'Bitte Ihre Ansprechperson um einen neuen Link.', code: 'link_ungueltig' });
    const b = await readJson(req, 8192);
    const tbl = t.kind === 'kunde' ? 'customers' : 'staff';
    const row = await q.one(`SELECT email FROM ${tbl} WHERE id = $1`, t.subject_id);
    const msg = passwordProblem(b.passwort, row && row.email); if (msg) fail(400, msg, { code: 'passwort_regel' });
    await useLinkToken(t);
    if (tbl === 'customers') await q.run("UPDATE customers SET pw = $1, login_status = 'aktiv' WHERE id = $2", await hashPassword(b.passwort), t.subject_id);
    else await q.run('UPDATE staff SET pw = $1, pw_changed_at = now() WHERE id = $2', await hashPassword(b.passwort), t.subject_id);
    await endSessionsOf(t.kind, t.subject_id);
    await audit(row.email, t.purpose === 'einladung' ? 'einladung-angenommen' : 'passwort-neu-gesetzt', tbl, null, clientIp(req));
    // Kunden direkt anmelden; Mitarbeiter melden sich bewusst neu an (Kontostatus wird dabei geprüft)
    if (t.kind === 'kunde') await createSession(req, res, 'kunde', t.subject_id);
    sendJson(res, 200, { ok: true, art: t.kind, konfiguration: t.config_id });
  });
}
