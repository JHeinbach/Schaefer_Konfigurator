/* =====================================================================
   SCHÄFER Konfigurator Live – Anmeldung, Rollen, Sitzungen
   ---------------------------------------------------------------------
   Inhalt
     1. Rollen und Rechte (server/lib/permissions.js, hier weitergereicht)
     2. Passwörter: scrypt-Hash, Passwortregel
     3. Sitzungen: zufälliges Token im HttpOnly-Cookie, in der DB nur als Hash
     4. Aktuelle Person ermitteln (mit Bereichen), Rechte prüfen (requireStaff / requireArea / requireCustomer)
     5. Codes aus der E-Mail (6 Ziffern): Registrierung bestätigen, Einladung, Passwort neu setzen –
        Versuche je Code gezählt; früher versendete Links (Einmal-Links, Registrierungs-Links) gelten weiter
     6. Schutz vor Durchprobieren (Drossel in der Datenbank)

   Eigene Anmeldung des Servers (kein Supabase Auth): Konten stehen in profiles (Mitarbeiter) und
   customers (Kundenportal). Gespeichert wird über server/lib/data/securityService.js.

   Sicherheitsentscheidungen (siehe docs/SICHERHEIT.md):
   • scrypt (N=2^15, r=8, p=1) mit 16 Byte Salz je Passwort – speicherhart, schwer zu knacken.
   • Sitzungs-Cookie: HttpOnly (kein Zugriff aus JavaScript), SameSite=Lax,
     auf HTTPS zusätzlich Secure + __Host-Präfix. Gültigkeit Mitarbeiter 12 h, Kunden 14 Tage.
   • In der Datenbank steht nur SHA-256(Token): Ein Datenbank-Leck verrät keine gültigen Sitzungen.
   • Fehlermeldungen bei der Anmeldung verraten nicht, ob ein Konto existiert.
   ===================================================================== */
import crypto from 'node:crypto';
import { gateTokenFromCookieHeader } from '../../shared/gate-token.js';
import { promisify } from 'node:util';
import { HttpError, parseCookies } from './http.js';
import { config, ON_VERCEL } from './config.js';
import { ROLES, AREAS, can, canArea, areasOf } from './permissions.js';
import * as security from './data/securityService.js';
import * as profiles from './data/profileService.js';
import * as customers from './data/customerService.js';
import * as signups from './data/signupService.js';
import { ROLE } from './data/codes.js';
import { audit } from './data/system.js';

const scrypt = promisify(crypto.scrypt);
const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');

/* ---------------------------------------------------------------------
   1. Rollen und Rechte
   --------------------------------------------------------------------- */
export { ROLES, AREAS, can, canArea };

/* ---------------------------------------------------------------------
   2. Passwörter
   --------------------------------------------------------------------- */
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(pw), salt, 32, SCRYPT);
  return `scrypt$${SCRYPT.N}$${salt.toString('base64')}$${key.toString('base64')}`;
}
// Vergleichswert für nicht vorhandene Konten: gleiche Rechenzeit, damit die Antwortzeit nichts verrät
const DUMMY_HASH = 'scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
export async function verifyPassword(pw, stored) {
  const [alg, n, salt, key] = String(stored || DUMMY_HASH).split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const k = await scrypt(String(pw), Buffer.from(salt, 'base64'), 32, { ...SCRYPT, N: Number(n) });
  const ref = Buffer.from(key, 'base64');
  return ref.length === k.length && crypto.timingSafeEqual(ref, k) && !!stored;
}
/** Passwortregel – bewusst einfach erklärbar: mind. 10 Zeichen, nicht trivial, nicht gleich der E-Mail */
export function passwordProblem(pw, email = '') {
  pw = String(pw || '');
  if (pw.length < 10) return 'Das Passwort muss mindestens 10 Zeichen lang sein.';
  if (pw.length > 200) return 'Das Passwort darf höchstens 200 Zeichen lang sein.';
  if (/^\d+$/.test(pw)) return 'Das Passwort darf nicht nur aus Ziffern bestehen.';
  if (/^(.)\1+$/.test(pw) || /^(0123456789|1234567890|qwertzuiop|passwort\d*|password\d*)$/i.test(pw)) return 'Dieses Passwort ist zu leicht zu erraten.';
  if (email && pw.toLowerCase().includes(String(email).toLowerCase().split('@')[0]) && String(email).split('@')[0].length >= 4) return 'Das Passwort darf den Namen aus der E-Mail-Adresse nicht enthalten.';
  return '';
}
export const normEmail = e => String(e || '').trim().toLowerCase();
// Nur übliche Adresszeichen: keine Kommas, Semikolons, Klammern oder Anführungszeichen – an denen könnte ein Mail-Parser
// weitere Empfänger „finden“ (vgl. Nodemailer-Hinweise GHSA-8c8m-p3m8-cjg8, GHSA-m943-m63m-w62w, GHSA-85x2-q946-cp5h)
export const validEmail = e => /^[A-Za-z0-9.!#$%&*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[a-z]{2,}$/i.test(String(e || '')) && String(e).length <= 160;

/* ---------------------------------------------------------------------
   3. Sitzungen
   --------------------------------------------------------------------- */
const SESSION_HOURS = { staff: 12, kunde: 24 * 14 };
export const cookieName = () => (config.secure ? '__Host-skl_sitzung' : 'skl_sitzung');
const cookieAttrs = maxAge => `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${config.secure ? '; Secure' : ''}`;

export function clientIp(req) {
  // Nur auf Vercel sind x-real-ip/x-forwarded-for vertrauenswürdig (Vercel überschreibt sie); sonst Socket-Adresse,
  // damit niemand durch eine gefälschte Kopfzeile die Drossel umgehen kann
  const fwd = ON_VERCEL ? (req.headers['x-real-ip'] || req.headers['x-forwarded-for']) : '';
  return String(fwd || req.socket?.remoteAddress || '').split(',')[0].trim().slice(0, 64);
}
/** Anmeldeereignisse verbinden, ohne Cookies oder Geräte-Fingerprints zu speichern. */
export function zugangsDetails(req, gateToken = gateTokenFromCookieHeader(req.headers.cookie)) {
  return { geraet: String(req.headers['user-agent'] || '').slice(0, 200),
    ...(gateToken && config.gate.secret ? { zugang: crypto.createHmac('sha256', config.gate.secret).update(gateToken).digest('hex').slice(0, 20) } : {}) };
}
/** @param {'staff' | 'kunde'} kind @param {string} subjectId UUID */
export async function createSession(req, res, kind, subjectId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const hours = SESSION_HOURS[kind];
  await security.createSession({ idHash: sha256(token), subject: { kind, id: subjectId }, expiresAt: new Date(Date.now() + hours * 3600e3),
    ip: clientIp(req), userAgent: String(req.headers['user-agent'] || '').slice(0, 200) });
  const person = await (kind === 'staff' ? profiles.findById(subjectId) : customers.findById(subjectId));
  await audit(person?.email || subjectId, 'sitzung-gestartet', kind === 'staff' ? 'Mitarbeiterkonto' : 'Kundenkonto', { ...zugangsDetails(req), konto: subjectId, art: kind }, clientIp(req));
  res.setHeader('Set-Cookie', `${cookieName()}=${token}; ${cookieAttrs(hours * 3600)}`);
}
export async function destroySession(req, res) {
  const t = parseCookies(req)[cookieName()];
  if (t) await security.deleteSession(sha256(t));
  res.setHeader('Set-Cookie', `${cookieName()}=; ${cookieAttrs(0)}`);
}
/** Alle Sitzungen einer Person beenden (z. B. nach Passwortänderung oder Sperre) @param {'staff' | 'kunde'} kind @param {string} id */
export async function endSessionsOf(kind, id, exceptReq = null) {
  const keep = exceptReq ? sha256(parseCookies(exceptReq)[cookieName()] || '') : '';
  await security.deleteSessionsOf({ kind, id }, keep);
}

/* ---------------------------------------------------------------------
   4. Aktuelle Person und Rechteprüfung
   --------------------------------------------------------------------- */
export async function currentUser(req) {
  const t = parseCookies(req)[cookieName()];
  if (!t || t.length > 100) return null;
  const s = await security.readSession(sha256(t));
  if (!s) return null;
  if (s.kind === 'kunde') {
    const c = await customers.findActiveById(s.id);
    if (!c) return null;
    return { kind: 'kunde', id: c.id, name: customers.contactName(c) || c.company_name, firma: c.company_name, email: c.email, kundennummer: c.sap_debitor_id || '',
      rabatt: Number(c.discount_percent) || 0, ownerId: c.assigned_sales_user_id };
  }
  const u = await profiles.findActiveById(s.id);
  if (!u) return null;
  const role = ROLE.api(u.role), r = ROLES[role] || { name: role, can: [] };
  const bereiche = areasOf(role, u.staff_area);
  return { kind: 'staff', id: u.id, name: u.full_name, email: u.email, role, roleName: r.name, perms: r.can, bereiche, bereich: bereiche.length > 1 ? 'beide' : bereiche[0] };
}
export function requireStaff(user, perm) {
  if (!user || user.kind !== 'staff') throw new HttpError(401, 'Sie sind nicht im Mitarbeiterbereich angemeldet.', { hinweis: 'Bitte unter /intern anmelden. Nach 12 Stunden ist eine neue Anmeldung nötig.', code: 'nicht_angemeldet' });
  if (perm && !can(user, perm)) throw new HttpError(403, `Ihre Rolle „${user.roleName}“ darf diese Aktion nicht ausführen.`, { hinweis: 'Wenn Sie das Recht brauchen, bitten Sie die Verwaltung, Ihre Rolle anzupassen.', code: 'keine_berechtigung' });
  return user;
}
/** Bereich (Konfigurator) prüfen: Betriebseinrichtungen oder IT Systems @param {any} user @param {string} area */
export function requireArea(user, area) {
  const a = area === 'rack' ? 'rack' : 'betrieb';
  if (!canArea(user, a)) throw new HttpError(403, `Ihr Konto ist nicht für den Bereich „${AREAS[a].name}“ freigeschaltet.`, { hinweis: `Sie arbeiten im Bereich „${AREAS[/** @type {'betrieb' | 'rack' | 'beide'} */ (user.bereich)]?.name || '–'}“. Wenn Sie auch diesen Bereich brauchen, bitten Sie die Verwaltung, Ihren Bereich anzupassen.`, code: 'bereich', details: { bereich: user.bereich, ziel: user.bereich === 'rack' ? '/rack/intern' : '/intern' } });
  return user;
}
export function requireCustomer(user) {
  if (!user || user.kind !== 'kunde') throw new HttpError(401, 'Sie sind nicht mit einem Kundenkonto angemeldet.', { hinweis: 'Bitte oben rechts auf „Anmelden“ klicken. Ohne Konto können Sie unverbindlich anfragen.', code: 'nicht_angemeldet' });
  return user;
}

/* ---------------------------------------------------------------------
   5. Einmal-Links
   --------------------------------------------------------------------- */
export const TOKEN_DAYS = { einladung: 14, passwort: 2 };
/** „Passwort vergessen“ (selbst angefordert): kurz gültig, weil der Link per E-Mail kommt */
export const FORGOT_MINUTES = 60;
/** Registrierung bestätigen */
export const SIGNUP_MINUTES = 24 * 60;
const tokenOk = t => typeof t === 'string' && /^[A-Za-z0-9_-]{32}$/.test(t);
/**
 * Neuen Link erzeugen; ältere offene Links derselben Art werden ungültig
 * @param {{ purpose: 'einladung' | 'passwort', kind: 'staff' | 'kunde', subjectId: string, quoteId?: string | null, createdBy?: string | null, minutes?: number }} p
 */
export async function createLinkToken({ purpose, kind, subjectId, quoteId = null, createdBy = null, minutes = 0 }) {
  const token = crypto.randomBytes(24).toString('base64url');
  await security.storeLinkToken({ hash: sha256(token), purpose, subject: { kind, id: subjectId }, quoteId, createdBy,
    expiresAt: new Date(Date.now() + (minutes ? minutes * 60e3 : TOKEN_DAYS[purpose] * 86400e3)) });
  return token;
}
export async function readLinkToken(token) {
  if (!tokenOk(token)) return null;
  return security.readLinkToken(sha256(token));
}
/** @returns {Promise<boolean>} false = inzwischen schon verwendet */
export async function useLinkToken(row) { return security.markLinkTokenUsed(row.hash); }

/* Codes aus der E-Mail
   Firmen-Mailsysteme schreiben Links um oder rufen sie vorab auf; deshalb enthalten E-Mails nur noch einen
   6-stelligen Code. Er gilt nur zusammen mit der E-Mail-Adresse und nur für die neueste Anforderung.
   Gespeichert wird SHA-256(Zeilenschlüssel:Code). Jeder Versuch wird VOR dem Vergleich atomar gezählt;
   nach CODE_MAX_ATTEMPTS falschen Eingaben ist der Code verbraucht (Raten: 5 von 1 000 000 je Code). */
export const CODE_MAX_ATTEMPTS = 5;
const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
/** @param {string} rowHash @param {string} code */
const codeHashOf = (rowHash, code) => sha256(`${rowHash}:${code}`);
/** Eingabe vereinheitlichen (Leerzeichen, Bindestriche, Punkte erlaubt) @param {unknown} v @returns {string | null} null = kein 6-stelliger Code */
export function normalizeEmailCode(v) {
  const d = String(v ?? '').replace(/[\s\-–.]/g, '');
  return /^\d{6}$/.test(d) ? d : null;
}
/** Registrierung vormerken; das Konto entsteht erst mit dem Code aus der E-Mail. Liefert den Code.
    @param {Omit<Parameters<typeof signups.store>[0], 'hash' | 'expiresAt' | 'codeHash'>} p @returns {Promise<string>} */
export async function createSignupCode(p) {
  const hash = sha256(crypto.randomBytes(24).toString('base64url')), code = newCode();
  await signups.store({ ...p, hash, codeHash: codeHashOf(hash, code), expiresAt: new Date(Date.now() + SIGNUP_MINUTES * 60e3) });
  return code;
}
/**
 * Code für Einladung oder Passwort-Neusetzen; ältere offene derselben Art werden ungültig. Liefert den Code.
 * @param {{ purpose: 'einladung' | 'passwort', kind: 'staff' | 'kunde', subjectId: string, quoteId?: string | null, createdBy?: string | null, minutes?: number }} p
 * @returns {Promise<string>}
 */
export async function createLinkCode({ purpose, kind, subjectId, quoteId = null, createdBy = null, minutes = 0 }) {
  const hash = sha256(crypto.randomBytes(24).toString('base64url')), code = newCode();
  await security.storeLinkToken({ hash, purpose, subject: { kind, id: subjectId }, quoteId, createdBy, codeHash: codeHashOf(hash, code),
    expiresAt: new Date(Date.now() + (minutes ? minutes * 60e3 : TOKEN_DAYS[purpose] * 86400e3)) });
  return code;
}
/**
 * Offenen Code zu einer Adresse suchen: Registrierung (pending_signups) oder Einladung/Passwort (auth_tokens) –
 * es gilt der zuletzt versendete. Gesperrte Konten bekommen keinen Code-Treffer für auth_tokens (Prüfung in der Route).
 * @param {'staff' | 'kunde'} kind @param {string} email
 * @returns {Promise<{ art: 'registrierung', hash: string, codeHash: string } | { art: 'konto', hash: string, codeHash: string, subject: { kind: 'staff' | 'kunde', id: string } } | null>}
 */
export async function findEmailCode(kind, email) {
  const signup = await signups.openCode(kind, email);
  const owner = kind === 'kunde' ? await customers.findByEmail(email) : await profiles.findByEmail(email);
  const subject = owner ? { kind, id: owner.id } : null;
  const token = subject ? await security.openCodeToken(subject) : null;
  if (token && subject && (!signup || new Date(token.createdAt) > new Date(signup.createdAt))) return { art: 'konto', hash: token.hash, codeHash: token.codeHash, subject };
  return signup ? { art: 'registrierung', hash: signup.hash, codeHash: signup.codeHash } : null;
}
/**
 * Code prüfen. Zählt den Versuch vor dem Vergleich (atomar) und vergleicht in konstanter Zeit.
 * @param {{ art: 'registrierung' | 'konto', hash: string, codeHash: string }} found @param {string} code
 * @returns {Promise<{ ok: boolean, rest: number }>} rest = verbleibende Versuche (0 = verbraucht)
 */
export async function verifyEmailCode(found, code) {
  const n = found.art === 'registrierung' ? await signups.countCodeAttempt(found.hash, CODE_MAX_ATTEMPTS) : await security.countCodeAttempt(found.hash, CODE_MAX_ATTEMPTS);
  if (n === null) return { ok: false, rest: 0 };
  const ok = crypto.timingSafeEqual(Buffer.from(codeHashOf(found.hash, code)), Buffer.from(found.codeHash));
  return { ok, rest: CODE_MAX_ATTEMPTS - n };
}
/** Nach richtigem Code (nächster Schritt: Passwort wählen) dürfen Tippfehler beim Passwort den Code nicht verbrauchen @param {string} hash */
export async function resetCodeAttempts(hash) { await security.resetCodeAttempts(hash); }
/** Einmal-Schlüssel zu einem Code als Eintrag wie readLinkToken (Zweck, Person, Vorgang) @param {string} hash */
export async function readCodeToken(hash) { return security.readLinkToken(hash); }
/** Signup per Code einlösen (genau einmal) @param {string} hash */
export async function consumeSignupHash(hash) { return signups.consume(hash); }

/** Registrierung vormerken (früheres Verfahren mit Link, nur noch für Tests/Altbestand). Liefert den Link-Schlüssel.
    @param {Omit<Parameters<typeof signups.store>[0], 'hash' | 'expiresAt'>} p */
export async function createSignupToken(p) {
  const token = crypto.randomBytes(24).toString('base64url');
  await signups.store({ ...p, hash: sha256(token), expiresAt: new Date(Date.now() + SIGNUP_MINUTES * 60e3) });
  return token;
}
/** @param {string} token */
export async function readSignupToken(token) { return tokenOk(token) ? signups.read(sha256(token)) : null; }
/** @param {string} token */
export async function consumeSignupToken(token) { return tokenOk(token) ? signups.consume(sha256(token)) : null; }
/** Einlösen zurücknehmen (Konto konnte nicht angelegt werden) @param {string} hash */
export async function releaseSignupToken(hash) { await signups.release(hash); }

/* ---------------------------------------------------------------------
   6. Drossel: höchstens 6 Versuche in 15 Minuten je Schlüssel, danach 15 Minuten Pause
   Schlüssel z. B. „staff:<email>“ und „ip:<adresse>“ – so helfen weder wechselnde Konten noch wechselnde Adressen.
   Ein Schlüssel kann ein eigenes Limit haben: { key: 'zugang:alle', max: 60 }.
   takeAttempt zählt den Versuch VOR der Prüfung atomar in der Datenbank (sicher gegen viele parallele Anfragen);
   bei Erfolg gibt giveBack ihn zurück. checkThrottle/noteFailure zählen nur Fehlversuche (globale Obergrenzen).
   --------------------------------------------------------------------- */
const throttled = until => {
  const min = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));
  return new HttpError(429, 'Zu viele Versuche.', { hinweis: `Aus Sicherheitsgründen ist dieser Vorgang für ${min} Minute(n) gesperrt. Passwort vergessen? Über „Passwort vergessen“ erhalten Sie einen Link per E-Mail.`, code: 'gedrosselt' });
};
/** @param {...import('./data/securityService.js').ThrottleKey} keys */
export async function takeAttempt(...keys) {
  const until = await security.takeAttempt(keys);
  if (until) throw throttled(until);
}
/** @param {...import('./data/securityService.js').ThrottleKey} keys */
export async function giveBack(...keys) { await security.giveBack(keys); }
/** Nur prüfen, nichts zählen @param {...import('./data/securityService.js').ThrottleKey} keys */
export async function checkThrottle(...keys) {
  const until = await security.lockedUntil(keys);
  if (until) throw throttled(until);
}
/** @param {...import('./data/securityService.js').ThrottleKey} keys */
export async function noteFailure(...keys) { await security.noteFailure(keys); }
/** Fehlerzähler eines Schlüssels löschen (nach erfolgreicher Anmeldung am Konto) @param {string} key */
export async function noteSuccess(key) { await security.clearFailures(key); }
export { sha256, audit };
