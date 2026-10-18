// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Sicherheitsdaten: Sitzungen, Einmal-Links, Drossel
   ---------------------------------------------------------------------
   Inhalt
     1. Sitzungen (sessions): anlegen, lesen, beenden – in der Datenbank nur SHA-256 des Cookies
     2. Einmal-Links (auth_tokens): Einladung, Passwort neu setzen – nur Hash, begrenzte Gültigkeit
     3. Drossel (auth_throttle): höchstens 6 Fehlversuche in 15 Minuten je Schlüssel

   Die Kryptografie (Token erzeugen, hashen, Cookies) liegt in server/lib/auth.js; dieser Dienst
   speichert nur. Personen werden über ihre UUID adressiert: { kind: 'staff'|'kunde', id }.
   ===================================================================== */
import { q } from '../db.js';
import { TOKEN_PURPOSE } from './codes.js';

/** @typedef {{ kind: 'staff' | 'kunde', id: string }} Subject */
/** @param {Subject} s */
const cols = s => (s.kind === 'kunde' ? { profile: null, customer: s.id } : { profile: s.id, customer: null });

/* 1. Sitzungen */
/** @param {{ idHash: string, subject: Subject, expiresAt: Date, ip: string, userAgent: string }} p */
export async function createSession({ idHash, subject, expiresAt, ip, userAgent }) {
  const c = cols(subject);
  await q.run('INSERT INTO sessions(id_hash, profile_id, customer_id, expires_at, ip, user_agent) VALUES($1,$2,$3,$4,$5,$6)',
    idHash, c.profile, c.customer, expiresAt.toISOString(), ip, userAgent);
  // Abgelaufene Sitzungen gelegentlich aufräumen
  if (Math.random() < 0.05) await q.run('DELETE FROM sessions WHERE expires_at < now()');
}
/** @param {string} idHash @returns {Promise<Subject | null>} */
export async function readSession(idHash) {
  const s = await q.one('SELECT profile_id, customer_id FROM sessions WHERE id_hash = $1 AND expires_at > now()', idHash);
  if (!s) return null;
  return s.customer_id ? { kind: 'kunde', id: s.customer_id } : { kind: 'staff', id: s.profile_id };
}
/** @param {string} idHash */
export async function deleteSession(idHash) { await q.run('DELETE FROM sessions WHERE id_hash = $1', idHash); }
/** Alle Sitzungen einer Person beenden, optional bis auf eine @param {Subject} subject @param {string} [keepHash] */
export async function deleteSessionsOf(subject, keepHash = '') {
  const c = cols(subject);
  await q.run('DELETE FROM sessions WHERE (profile_id = $1 OR customer_id = $2) AND id_hash <> $3', c.profile, c.customer, keepHash);
}

/* 2. Einmal-Links */
/**
 * Neuen Link speichern; ältere offene Links derselben Art werden ungültig
 * @param {{ hash: string, purpose: 'einladung' | 'passwort', subject: Subject, quoteId?: string | null, createdBy?: string | null, expiresAt: Date }} p
 */
export async function storeLinkToken({ hash, purpose, subject, quoteId = null, createdBy = null, expiresAt }) {
  const c = cols(subject), p = TOKEN_PURPOSE.db(purpose);
  await q.run('UPDATE auth_tokens SET used_at = now() WHERE purpose = $1 AND (profile_id = $2 OR customer_id = $3) AND used_at IS NULL', p, c.profile, c.customer);
  await q.run('INSERT INTO auth_tokens(hash, purpose, profile_id, customer_id, quote_id, expires_at, created_by) VALUES($1,$2,$3,$4,$5,$6,$7)',
    hash, p, c.profile, c.customer, quoteId, expiresAt.toISOString(), createdBy);
}
/**
 * Gültigen Link lesen (Vorgangsnummer statt interner ID)
 * @param {string} hash
 * @returns {Promise<{ hash: string, purpose: 'einladung' | 'passwort', subject: Subject, quoteNumber: string | null } | null>}
 */
export async function readLinkToken(hash) {
  const t = await q.one(`SELECT t.hash, t.purpose, t.profile_id, t.customer_id, qt.quote_number FROM auth_tokens t LEFT JOIN quotes qt ON qt.id = t.quote_id
    WHERE t.hash = $1 AND t.used_at IS NULL AND t.expires_at > now()`, hash);
  if (!t) return null;
  return { hash: t.hash, purpose: TOKEN_PURPOSE.api(t.purpose), subject: t.customer_id ? { kind: 'kunde', id: t.customer_id } : { kind: 'staff', id: t.profile_id }, quoteNumber: t.quote_number || null };
}
/** @param {string} hash */
export async function markLinkTokenUsed(hash) { await q.run('UPDATE auth_tokens SET used_at = now() WHERE hash = $1', hash); }

/* 3. Drossel */
const MAX_FAILS = 6, WINDOW_MIN = 15;
/** Sperrzeitpunkt, falls einer der Schlüssel gesperrt ist @param {string[]} keys @returns {Promise<Date | null>} */
export async function lockedUntil(keys) {
  for (const key of keys) {
    const r = await q.one('SELECT locked_until FROM auth_throttle WHERE key = $1 AND locked_until > now()', key);
    if (r) return new Date(r.locked_until);
  }
  return null;
}
/** @param {string[]} keys */
export async function noteFailure(keys) {
  for (const key of keys) {
    await q.run(`INSERT INTO auth_throttle(key, fails, first_at) VALUES($1, 1, now())
      ON CONFLICT (key) DO UPDATE SET
        fails = CASE WHEN auth_throttle.first_at < now() - make_interval(mins => $2) THEN 1 ELSE auth_throttle.fails + 1 END,
        first_at = CASE WHEN auth_throttle.first_at < now() - make_interval(mins => $2) THEN now() ELSE auth_throttle.first_at END`, key, WINDOW_MIN);
    await q.run('UPDATE auth_throttle SET locked_until = now() + make_interval(mins => $2), fails = 0, first_at = now() WHERE key = $1 AND fails >= $3', key, WINDOW_MIN, MAX_FAILS);
  }
}
/** @param {string} key */
export async function clearFailures(key) { await q.run('DELETE FROM auth_throttle WHERE key = $1', key); }
