// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Sicherheitsdaten: Sitzungen, Einmal-Links, Drossel
   ---------------------------------------------------------------------
   Inhalt
     1. Sitzungen (sessions): anlegen, lesen, beenden – in der Datenbank nur SHA-256 des Cookies
     2. Einmal-Schlüssel (auth_tokens): Einladung, Passwort neu setzen – per 6-stelligem Code aus der E-Mail
        (früher per Link); nur Hashes, begrenzte Gültigkeit, Code-Versuche gezählt
     3. Drossel (auth_throttle): höchstens 6 Versuche in 15 Minuten je Schlüssel, atomar gezählt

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
 * Neuen Einmal-Schlüssel speichern; ältere offene derselben Art werden ungültig.
 * codeHash: 6-stelliger Code aus der E-Mail (Standard); ohne codeHash nur per Link einlösbar (früheres Verfahren).
 * @param {{ hash: string, purpose: 'einladung' | 'passwort', subject: Subject, quoteId?: string | null, createdBy?: string | null, expiresAt: Date, codeHash?: string | null }} p
 */
export async function storeLinkToken({ hash, purpose, subject, quoteId = null, createdBy = null, expiresAt, codeHash = null }) {
  const c = cols(subject), p = TOKEN_PURPOSE.db(purpose);
  await q.run('UPDATE auth_tokens SET used_at = now() WHERE purpose = $1 AND (profile_id = $2 OR customer_id = $3) AND used_at IS NULL', p, c.profile, c.customer);
  await q.run('INSERT INTO auth_tokens(hash, purpose, profile_id, customer_id, quote_id, expires_at, created_by, code_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    hash, p, c.profile, c.customer, quoteId, expiresAt.toISOString(), createdBy, codeHash);
}
/**
 * Neuester offener Code einer Person (Einladung oder Passwort neu setzen)
 * @param {Subject} subject @returns {Promise<{ hash: string, codeHash: string, createdAt: string } | null>}
 */
export async function openCodeToken(subject) {
  const c = cols(subject);
  const t = await q.one(`SELECT hash, code_hash, created_at FROM auth_tokens WHERE (profile_id = $1 OR customer_id = $2) AND used_at IS NULL
    AND expires_at > now() AND code_hash IS NOT NULL ORDER BY created_at DESC LIMIT 1`, c.profile, c.customer);
  return t && t.code_hash ? { hash: t.hash, codeHash: t.code_hash, createdAt: String(t.created_at) } : null;
}
/**
 * Einen Code-Versuch zählen – atomar, VOR dem Vergleich (höchstens `max` Versuche, auch bei parallelen Anfragen)
 * @param {string} hash @param {number} max @returns {Promise<number | null>} Zählerstand oder null (verbraucht, abgelaufen, eingelöst)
 */
export async function countCodeAttempt(hash, max) {
  const r = await q.one(`UPDATE auth_tokens SET code_attempts = code_attempts + 1 WHERE hash = $1 AND used_at IS NULL
    AND expires_at > now() AND code_attempts < $2 RETURNING code_attempts`, hash, max);
  return r ? r.code_attempts : null;
}
/** Zähler zurücksetzen, nachdem der richtige Code eingegeben wurde (nächster Schritt: Passwort wählen) @param {string} hash */
export async function resetCodeAttempts(hash) { await q.run('UPDATE auth_tokens SET code_attempts = 0 WHERE hash = $1', hash); }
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
/** Link einlösen – atomar: nur der erste von gleichzeitigen Aufrufen erhält true @param {string} hash @returns {Promise<boolean>} */
export async function markLinkTokenUsed(hash) {
  return (await q.run('UPDATE auth_tokens SET used_at = now() WHERE hash = $1 AND used_at IS NULL AND expires_at > now()', hash)) > 0;
}
/** Alle offenen Links einer Person ungültig machen (z. B. nach neuem Passwort oder bestätigter Registrierung) @param {Subject} subject */
export async function revokeLinkTokens(subject) {
  const c = cols(subject);
  await q.run('UPDATE auth_tokens SET used_at = now() WHERE (profile_id = $1 OR customer_id = $2) AND used_at IS NULL', c.profile, c.customer);
}

/* 3. Drossel
   Versuche werden VOR der eigentlichen Prüfung atomar gezählt (takeAttempt): Die Datenbank erhöht den Zähler in
   einer einzigen Anweisung, gleichzeitige Anfragen erhalten also verschiedene Zählerstände. So lassen sich auch mit
   vielen parallelen Anfragen nie mehr als `max` Versuche je Zeitfenster durchschieben. Erfolgreiche Versuche
   werden zurückgegeben (giveBack), damit z. B. viele Anmeldungen aus einem Firmennetz nicht zur Sperre führen. */
const MAX_FAILS = 6, WINDOW_MIN = 15;
/** @typedef {string | { key: string, max: number }} ThrottleKey */
/** @param {ThrottleKey} k @returns {{ key: string, max: number }} */
const norm = k => (typeof k === 'string' ? { key: k, max: MAX_FAILS } : k);
/** Sperrzeitpunkt, falls einer der Schlüssel gesperrt ist (zählt nichts) @param {ThrottleKey[]} keys @returns {Promise<Date | null>} */
export async function lockedUntil(keys) {
  for (const { key } of keys.map(norm)) {
    const r = await q.one('SELECT locked_until FROM auth_throttle WHERE key = $1 AND locked_until > now()', key);
    if (r) return new Date(r.locked_until);
  }
  return null;
}
/**
 * Einen Versuch je Schlüssel atomar zählen. Liefert den Sperrzeitpunkt, falls ein Schlüssel gesperrt ist
 * bzw. durch diesen Versuch sein Limit überschreitet – sonst null (Versuch erlaubt).
 * @param {ThrottleKey[]} keys @returns {Promise<Date | null>}
 */
export async function takeAttempt(keys) {
  let blocked = null;
  for (const { key, max } of keys.map(norm)) {
    const r = await q.one(`INSERT INTO auth_throttle(key, fails, first_at) VALUES($1, 1, now())
      ON CONFLICT (key) DO UPDATE SET
        fails = CASE WHEN auth_throttle.locked_until > now() THEN auth_throttle.fails
                     WHEN auth_throttle.first_at < now() - make_interval(mins => $2) THEN 1 ELSE auth_throttle.fails + 1 END,
        first_at = CASE WHEN auth_throttle.locked_until > now() THEN auth_throttle.first_at
                     WHEN auth_throttle.first_at < now() - make_interval(mins => $2) THEN now() ELSE auth_throttle.first_at END,
        locked_until = CASE WHEN auth_throttle.locked_until > now() THEN auth_throttle.locked_until ELSE NULL END
      RETURNING fails, locked_until`, key, WINDOW_MIN);
    if (r.locked_until && new Date(r.locked_until).getTime() > Date.now()) { blocked = blocked || new Date(r.locked_until); continue; }
    if (r.fails > max) {
      const l = await q.one('UPDATE auth_throttle SET locked_until = now() + make_interval(mins => $2), fails = 0, first_at = now() WHERE key = $1 RETURNING locked_until', key, WINDOW_MIN);
      blocked = blocked || new Date(l ? l.locked_until : Date.now() + WINDOW_MIN * 60e3);
    }
  }
  // Alte, nicht gesperrte Einträge gelegentlich aufräumen
  if (Math.random() < 0.02) await q.run("DELETE FROM auth_throttle WHERE first_at < now() - interval '1 day' AND (locked_until IS NULL OR locked_until < now())");
  return blocked;
}
/** Gezählten Versuch zurückgeben (er war erfolgreich) @param {ThrottleKey[]} keys */
export async function giveBack(keys) {
  for (const { key } of keys.map(norm)) await q.run('UPDATE auth_throttle SET fails = GREATEST(fails - 1, 0) WHERE key = $1 AND (locked_until IS NULL OR locked_until <= now())', key);
}
/** Fehlversuch nachträglich zählen (für Schlüssel, die nur Fehlversuche zählen) @param {ThrottleKey[]} keys */
export async function noteFailure(keys) {
  for (const { key, max } of keys.map(norm)) {
    await q.run(`INSERT INTO auth_throttle(key, fails, first_at) VALUES($1, 1, now())
      ON CONFLICT (key) DO UPDATE SET
        fails = CASE WHEN auth_throttle.first_at < now() - make_interval(mins => $2) THEN 1 ELSE auth_throttle.fails + 1 END,
        first_at = CASE WHEN auth_throttle.first_at < now() - make_interval(mins => $2) THEN now() ELSE auth_throttle.first_at END`, key, WINDOW_MIN);
    await q.run('UPDATE auth_throttle SET locked_until = now() + make_interval(mins => $2), fails = 0, first_at = now() WHERE key = $1 AND fails >= $3', key, WINDOW_MIN, max);
  }
}
/** @param {string} key */
export async function clearFailures(key) { await q.run('DELETE FROM auth_throttle WHERE key = $1', key); }
