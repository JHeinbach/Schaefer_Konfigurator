/* Anmeldung: Passwörter (scrypt), Sitzungen, Rollen, Schutz vor Durchprobieren */
import crypto from 'node:crypto';
import { q, now } from './db.js';
import { HttpError, parseCookies } from './http.js';

export const COOKIE = 'skp_session';
const SESSION_HOURS = { kunde: 24 * 14, mitarbeiter: 12 };

/** Rollen im Mitarbeiterbereich und was sie dürfen */
export const ROLES = {
  admin:    { name: 'Verwaltung (alle Rechte)', can: ['kunden', 'konfigurationen', 'produkte', 'freigabe', 'import', 'medien', 'benutzer', 'einstellungen', 'protokoll'] },
  produkt:  { name: 'Produktmanagement', can: ['konfigurationen', 'produkte', 'freigabe', 'import', 'medien', 'protokoll'] },
  vertrieb: { name: 'Vertrieb / Innendienst', can: ['kunden', 'konfigurationen', 'medien'] },
  ansicht:  { name: 'Nur ansehen', can: ['konfigurationen'] },
};
export const can = (user, perm) => !!(user && user.kind === 'mitarbeiter' && ROLES[user.role] && ROLES[user.role].can.includes(perm));

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(pw), salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString('base64')}$${key.toString('base64')}`;
}
export function verifyPassword(pw, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [alg, n, salt, key] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const k = crypto.scryptSync(String(pw), Buffer.from(salt, 'base64'), 32, { N: Number(n), r: 8, p: 1 });
  const ref = Buffer.from(key, 'base64');
  return ref.length === k.length && crypto.timingSafeEqual(ref, k);
}
/** Passwortregel: mind. 10 Zeichen, nicht nur Ziffern – bewusst einfach erklärbar */
export function checkPasswordPolicy(pw) {
  pw = String(pw || '');
  if (pw.length < 10) return 'Das Passwort muss mindestens 10 Zeichen lang sein.';
  if (/^\d+$/.test(pw)) return 'Das Passwort darf nicht nur aus Ziffern bestehen.';
  if (/^(.)\1+$/.test(pw)) return 'Das Passwort ist zu einfach.';
  return '';
}
/** Gut vorlesbarer Zugangscode für Kunden, z. B. „KRAN-7342-WOLKE“ */
const WORDS = ['ANKER', 'BIRKE', 'DACHS', 'EICHE', 'FALKE', 'GIPFEL', 'HAFEN', 'INSEL', 'JURTE', 'KRAN', 'LINDE', 'MOWE', 'NEBEL', 'OTTER', 'PFAD', 'QUELLE', 'RABE', 'SEGEL', 'TANNE', 'UFER', 'WOLKE', 'ZEDER', 'STAHL', 'BLECH', 'WERK', 'SIEG'];
export function generateAccessCode() {
  const w = () => WORDS[crypto.randomInt(WORDS.length)];
  return `${w()}-${String(crypto.randomInt(1000, 9999))}-${w()}`;
}

/* Sitzungen */
export function createSession(res, kind, subjectId, req, secure) {
  const token = crypto.randomBytes(32).toString('base64url');
  const exp = new Date(Date.now() + SESSION_HOURS[kind] * 3600e3).toISOString();
  q.run('INSERT INTO sessions(token, kind, subject_id, created_at, expires_at, ip, ua) VALUES(?,?,?,?,?,?,?)', token, kind, subjectId, now(), exp, clientIp(req), String(req.headers['user-agent'] || '').slice(0, 200));
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_HOURS[kind] * 3600}${secure ? '; Secure' : ''}`);
  return token;
}
export function destroySession(req, res, secure) {
  const t = parseCookies(req)[COOKIE];
  if (t) q.run('DELETE FROM sessions WHERE token = ?', t);
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`);
}
/** Aktuelle Person aus dem Sitzungs-Cookie (oder null) */
export function currentUser(req) {
  const t = parseCookies(req)[COOKIE];
  if (!t) return null;
  const s = q.get('SELECT * FROM sessions WHERE token = ?', t);
  if (!s) return null;
  if (s.expires_at < now()) { q.run('DELETE FROM sessions WHERE token = ?', t); return null; }
  if (s.kind === 'kunde') {
    const c = q.get('SELECT * FROM customers WHERE id = ? AND active = 1', s.subject_id);
    if (!c) return null;
    return { kind: 'kunde', id: c.id, kundennummer: c.kundennummer, name: c.ansprechpartner || c.firma, firma: c.firma, email: c.email, rabatt: c.rabatt || 0, mustChange: !!c.must_change };
  }
  const u = q.get('SELECT * FROM users WHERE id = ? AND active = 1', s.subject_id);
  if (!u) return null;
  return { kind: 'mitarbeiter', id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, roleName: (ROLES[u.role] || {}).name || u.role, mustChange: !!u.must_change, perms: (ROLES[u.role] || { can: [] }).can, prefs: u.prefs ? JSON.parse(u.prefs) : {} };
}
export function requireStaff(user, perm) {
  if (!user || user.kind !== 'mitarbeiter') throw new HttpError(401, 'Bitte melden Sie sich im Mitarbeiterbereich an.');
  if (perm && !can(user, perm)) throw new HttpError(403, 'Für diese Aktion fehlt Ihnen die Berechtigung. Bitte wenden Sie sich an die Verwaltung.');
  return user;
}
export function requireCustomer(user) {
  if (!user || user.kind !== 'kunde') throw new HttpError(401, 'Bitte melden Sie sich mit Ihrer Kundennummer an.');
  return user;
}

/* Schutz vor Durchprobieren: höchstens 6 Fehlversuche je 10 Minuten je Konto und Adresse */
const attempts = new Map();
export function clientIp(req) { return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }
export function checkThrottle(key) {
  const a = attempts.get(key); const t = Date.now();
  if (a && a.until > t) throw new HttpError(429, `Zu viele Fehlversuche. Bitte warten Sie ${Math.ceil((a.until - t) / 60000)} Minute(n) oder wenden Sie sich an uns.`);
}
export function noteFailure(key) {
  const t = Date.now(); const a = attempts.get(key) || { n: 0, first: t, until: 0 };
  if (t - a.first > 10 * 60e3) { a.n = 0; a.first = t; }
  a.n++; if (a.n >= 6) { a.until = t + 10 * 60e3; a.n = 0; a.first = t; }
  attempts.set(key, a);
}
export const noteSuccess = key => attempts.delete(key);
