/* =====================================================================
   SCHÄFER Konfigurator Live – Anmeldung, Rollen, Sitzungen
   ---------------------------------------------------------------------
   Inhalt
     1. Rollen und Rechte (wer darf was)
     2. Passwörter: scrypt-Hash, Passwortregel
     3. Sitzungen: zufälliges Token im HttpOnly-Cookie, in der DB nur als Hash
     4. Aktuelle Person ermitteln, Rechte prüfen (requireStaff / requireCustomer)
     5. Einmal-Links (Einladung, Passwort neu setzen)
     6. Schutz vor Durchprobieren (Drossel in der Datenbank)

   Sicherheitsentscheidungen (siehe docs/SICHERHEIT.md):
   • scrypt (N=2^15, r=8, p=1) mit 16 Byte Salz je Passwort – speicherhart, schwer zu knacken.
   • Sitzungs-Cookie: HttpOnly (kein Zugriff aus JavaScript), SameSite=Lax,
     auf HTTPS zusätzlich Secure + __Host-Präfix. Gültigkeit Mitarbeiter 12 h, Kunden 14 Tage.
   • In der Datenbank steht nur SHA-256(Token): Ein Datenbank-Leck verrät keine gültigen Sitzungen.
   • Fehlermeldungen bei der Anmeldung verraten nicht, ob ein Konto existiert.
   ===================================================================== */
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { q, now, audit } from './db.js';
import { HttpError, parseCookies } from './http.js';
import { config, ON_VERCEL } from './config.js';

const scrypt = promisify(crypto.scrypt);
const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');

/* ---------------------------------------------------------------------
   1. Rollen und Rechte
   --------------------------------------------------------------------- */
export const ROLES = {
  admin:    { name: 'Verwaltung', hint: 'Alle Rechte: Team freischalten, Zugangscodes, alle Kunden und Konfigurationen, Produkte, Protokoll.', can: ['team', 'zugang', 'kunden_alle', 'kunden', 'konfigurationen', 'produkte', 'freigabe', 'medien', 'protokoll'] },
  produkt:  { name: 'Produktmanagement', hint: 'Produkte anlegen, pflegen und veröffentlichen. Keine Kundendaten.', can: ['produkte', 'freigabe', 'medien'] },
  vertrieb: { name: 'Vertrieb', hint: 'Eigene Kunden und deren Konfigurationen; neue Anfragen übernehmen.', can: ['kunden', 'konfigurationen'] },
};
export const can = (user, perm) => !!(user && user.kind === 'staff' && ROLES[user.role] && ROLES[user.role].can.includes(perm));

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
export const validEmail = e => /^[^@\s<>"']{1,64}@[^@\s<>"']+\.[a-z]{2,}$/i.test(String(e || '')) && String(e).length <= 160;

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
export async function createSession(req, res, kind, subjectId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const hours = SESSION_HOURS[kind];
  await q.run('INSERT INTO sessions(id_hash, kind, subject_id, expires_at, ip, ua) VALUES($1,$2,$3,$4,$5,$6)',
    sha256(token), kind, subjectId, new Date(Date.now() + hours * 3600e3).toISOString(), clientIp(req), String(req.headers['user-agent'] || '').slice(0, 200));
  res.setHeader('Set-Cookie', `${cookieName()}=${token}; ${cookieAttrs(hours * 3600)}`);
  // Abgelaufene Sitzungen gelegentlich aufräumen
  if (Math.random() < 0.05) await q.run('DELETE FROM sessions WHERE expires_at < now()');
}
export async function destroySession(req, res) {
  const t = parseCookies(req)[cookieName()];
  if (t) await q.run('DELETE FROM sessions WHERE id_hash = $1', sha256(t));
  res.setHeader('Set-Cookie', `${cookieName()}=; ${cookieAttrs(0)}`);
}
/** Alle Sitzungen einer Person beenden (z. B. nach Passwortänderung oder Sperre) */
export async function endSessionsOf(kind, id, exceptReq = null) {
  const keep = exceptReq ? sha256(parseCookies(exceptReq)[cookieName()] || '') : '';
  await q.run('DELETE FROM sessions WHERE kind = $1 AND subject_id = $2 AND id_hash <> $3', kind, id, keep);
}

/* ---------------------------------------------------------------------
   4. Aktuelle Person und Rechteprüfung
   --------------------------------------------------------------------- */
export async function currentUser(req) {
  const t = parseCookies(req)[cookieName()];
  if (!t || t.length > 100) return null;
  const s = await q.one('SELECT * FROM sessions WHERE id_hash = $1 AND expires_at > now()', sha256(t));
  if (!s) return null;
  if (s.kind === 'kunde') {
    const c = await q.one("SELECT * FROM customers WHERE id = $1 AND login_status = 'aktiv'", s.subject_id);
    if (!c) return null;
    return { kind: 'kunde', id: c.id, name: c.ansprechpartner || c.firma, firma: c.firma, email: c.email, kundennummer: c.kundennummer || '', rabatt: Number(c.rabatt) || 0, ownerId: c.owner_id };
  }
  const u = await q.one("SELECT * FROM staff WHERE id = $1 AND status = 'aktiv'", s.subject_id);
  if (!u) return null;
  const role = ROLES[u.role] || { name: u.role, can: [] };
  return { kind: 'staff', id: u.id, name: u.name, email: u.email, role: u.role, roleName: role.name, perms: role.can };
}
export function requireStaff(user, perm) {
  if (!user || user.kind !== 'staff') throw new HttpError(401, 'Sie sind nicht im Mitarbeiterbereich angemeldet.', { hinweis: 'Bitte unter /intern anmelden. Nach 12 Stunden ist eine neue Anmeldung nötig.', code: 'nicht_angemeldet' });
  if (perm && !can(user, perm)) throw new HttpError(403, `Ihre Rolle „${user.roleName}“ darf diese Aktion nicht ausführen.`, { hinweis: 'Wenn Sie das Recht brauchen, bitten Sie die Verwaltung, Ihre Rolle anzupassen.', code: 'keine_berechtigung' });
  return user;
}
export function requireCustomer(user) {
  if (!user || user.kind !== 'kunde') throw new HttpError(401, 'Sie sind nicht mit einem Kundenkonto angemeldet.', { hinweis: 'Bitte oben rechts auf „Anmelden“ klicken. Ohne Konto können Sie unverbindlich anfragen.', code: 'nicht_angemeldet' });
  return user;
}

/* ---------------------------------------------------------------------
   5. Einmal-Links
   --------------------------------------------------------------------- */
const TOKEN_DAYS = { einladung: 14, passwort: 2 };
/** Neuen Link erzeugen; ältere offene Links derselben Art werden ungültig */
export async function createLinkToken({ purpose, kind, subjectId, configId = null, createdBy = null }) {
  const token = crypto.randomBytes(24).toString('base64url');
  await q.run('UPDATE tokens SET used_at = now() WHERE purpose = $1 AND kind = $2 AND subject_id = $3 AND used_at IS NULL', purpose, kind, subjectId);
  await q.run('INSERT INTO tokens(hash, purpose, kind, subject_id, config_id, expires_at, created_by) VALUES($1,$2,$3,$4,$5,$6,$7)',
    sha256(token), purpose, kind, subjectId, configId, new Date(Date.now() + TOKEN_DAYS[purpose] * 86400e3).toISOString(), createdBy);
  return token;
}
export async function readLinkToken(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(token)) return null;
  return q.one('SELECT * FROM tokens WHERE hash = $1 AND used_at IS NULL AND expires_at > now()', sha256(token));
}
export async function useLinkToken(row) { await q.run('UPDATE tokens SET used_at = now() WHERE hash = $1', row.hash); }

/* ---------------------------------------------------------------------
   6. Drossel: höchstens 6 Fehlversuche in 15 Minuten je Schlüssel, danach 15 Minuten Pause
   Schlüssel z. B. „staff:<email>“ und „ip:<adresse>“ – so helfen weder wechselnde Konten noch wechselnde Adressen.
   --------------------------------------------------------------------- */
const MAX_FAILS = 6, WINDOW_MIN = 15;
export async function checkThrottle(...keys) {
  for (const key of keys) {
    const r = await q.one('SELECT locked_until FROM throttle WHERE key = $1 AND locked_until > now()', key);
    if (r) {
      const min = Math.max(1, Math.ceil((new Date(r.locked_until) - Date.now()) / 60000));
      throw new HttpError(429, 'Zu viele Fehlversuche.', { hinweis: `Aus Sicherheitsgründen ist die Anmeldung für ${min} Minute(n) gesperrt. Passwort vergessen? Ihre Ansprechperson kann einen neuen Link erstellen.`, code: 'gedrosselt' });
    }
  }
}
export async function noteFailure(...keys) {
  for (const key of keys) {
    await q.run(`INSERT INTO throttle(key, fails, first_at) VALUES($1, 1, now())
      ON CONFLICT (key) DO UPDATE SET
        fails = CASE WHEN throttle.first_at < now() - interval '${WINDOW_MIN} minutes' THEN 1 ELSE throttle.fails + 1 END,
        first_at = CASE WHEN throttle.first_at < now() - interval '${WINDOW_MIN} minutes' THEN now() ELSE throttle.first_at END`, key);
    await q.run(`UPDATE throttle SET locked_until = now() + interval '${WINDOW_MIN} minutes', fails = 0, first_at = now() WHERE key = $1 AND fails >= ${MAX_FAILS}`, key);
  }
}
export async function noteSuccess(key) { await q.run('DELETE FROM throttle WHERE key = $1', key); }
export { sha256, audit, now };
