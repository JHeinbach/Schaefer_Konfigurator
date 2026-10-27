// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Registrierungen vor der E-Mail-Bestätigung (pending_signups)
   ---------------------------------------------------------------------
   Inhalt
     1. Offene Registrierung speichern (ältere Codes/Links derselben Adresse werden ungültig)
     2. Link lesen: offen, bereits bestätigt oder ungültig (nur noch für früher versendete Links)
     3. Einlösen – atomar, genau einmal (auch bei gleichzeitigen Klicks)
     4. Code aus der E-Mail: neueste offene Registrierung einer Adresse, Versuche zählen

   Die Kryptografie (Code erzeugen, hashen) liegt in server/lib/auth.js; dieser Dienst speichert
   nur. Das Konto selbst legen customerService.registerSelf bzw. profileService.register an –
   erst nachdem die Person den Code aus der E-Mail eingegeben hat.
   ===================================================================== */
import { q } from '../db.js';

/** @typedef {import('./database.types.js').Row<'pending_signups'>} PendingRow */
/** @typedef {'staff' | 'kunde'} SignupKind */
/** @param {SignupKind} k */
const dbKind = k => (k === 'kunde' ? 'CUSTOMER' : 'STAFF');
/** @param {string} k @returns {SignupKind} */
const apiKind = k => (k === 'CUSTOMER' ? 'kunde' : 'staff');

/**
 * @typedef {{ hash: string, kind: SignupKind, email: string, data: { name?: string, firma?: string, telefon?: string },
 *   passwordHash: string, returnPath: string, accessCodeId: number | null }} Pending
 */
/** @param {PendingRow} r @returns {Pending} */
const toPending = r => ({ hash: r.hash, kind: apiKind(r.kind), email: r.email, data: r.data || {}, passwordHash: r.password_hash,
  returnPath: r.return_path, accessCodeId: r.access_code_id ?? null });

/* 1. Speichern */
/**
 * @param {{ hash: string, kind: SignupKind, email: string, data: Pending['data'], passwordHash: string, returnPath?: string,
 *   accessCodeId?: number | null, ip?: string, expiresAt: Date, codeHash?: string | null }} p
 */
export async function store({ hash, kind, email, data, passwordHash, returnPath = '', accessCodeId = null, ip = '', expiresAt, codeHash = null }) {
  // Nur der jeweils neueste Link gilt: wer zweimal registriert (z. B. Passwort vertippt), bestätigt die letzte Eingabe
  await q.run('UPDATE pending_signups SET used_at = now() WHERE kind = $1 AND email = $2 AND used_at IS NULL', dbKind(kind), email);
  await q.run(`INSERT INTO pending_signups(hash, kind, email, data, password_hash, return_path, access_code_id, ip, expires_at, code_hash)
    VALUES($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10)`, hash, dbKind(kind), email, JSON.stringify(data), passwordHash, returnPath, accessCodeId, ip.slice(0, 64), expiresAt.toISOString(), codeHash);
  // Alte, längst abgelaufene Einträge gelegentlich aufräumen (enthalten Passwort-Hashes, die niemand mehr braucht)
  if (Math.random() < 0.05) await q.run("DELETE FROM pending_signups WHERE expires_at < now() - interval '30 days'");
}

/* 2. Lesen */
/**
 * Zustand eines Links: 'offen' (noch zu bestätigen), 'bestaetigt' (schon eingelöst – z. B. zweiter Klick oder ein
 * Virenscanner des Mailprogramms war schneller) oder null (unbekannt, abgelaufen oder durch neueren Link ersetzt)
 * @param {string} hash @returns {Promise<{ state: 'offen' | 'bestaetigt', pending: Pending } | null>}
 */
export async function read(hash) {
  const r = await q.one('SELECT * FROM pending_signups WHERE hash = $1 AND expires_at > now()', hash);
  if (!r) return null;
  if (!r.used_at) return { state: 'offen', pending: toPending(r) };
  // Eingelöst heißt nur dann „bestätigt“, wenn kein neuerer Link derselben Adresse existiert (sonst wurde er ersetzt)
  const newer = await q.one('SELECT 1 FROM pending_signups WHERE kind = $1 AND email = $2 AND created_at > $3 LIMIT 1', r.kind, r.email, r.created_at);
  return newer ? null : { state: 'bestaetigt', pending: toPending(r) };
}

/* 3. Einlösen */
/** Genau einmal: gleichzeitige Klicks erhalten nur einmal den Eintrag @param {string} hash @returns {Promise<Pending | null>} */
export async function consume(hash) {
  const r = await q.one('UPDATE pending_signups SET used_at = now() WHERE hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING *', hash);
  return r ? toPending(r) : null;
}
/** Einlösen zurücknehmen, wenn das Konto danach nicht angelegt werden konnte (Link bleibt nutzbar) @param {string} hash */
export async function release(hash) { await q.run('UPDATE pending_signups SET used_at = NULL WHERE hash = $1', hash); }

/* 4. Code aus der E-Mail */
/**
 * Neueste offene Registrierung einer Adresse, die per Code bestätigt wird (es gilt immer nur die neueste)
 * @param {SignupKind} kind @param {string} email @returns {Promise<{ hash: string, codeHash: string, createdAt: string } | null>}
 */
export async function openCode(kind, email) {
  const r = await q.one(`SELECT hash, code_hash, created_at FROM pending_signups WHERE kind = $1 AND email = $2 AND used_at IS NULL
    AND expires_at > now() AND code_hash IS NOT NULL ORDER BY created_at DESC LIMIT 1`, dbKind(kind), email);
  return r && r.code_hash ? { hash: r.hash, codeHash: r.code_hash, createdAt: String(r.created_at) } : null;
}
/**
 * Einen Versuch zählen – atomar, VOR dem Vergleich: auch parallele Anfragen schaffen nie mehr als `max` Versuche.
 * @param {string} hash @param {number} max @returns {Promise<number | null>} Zählerstand oder null (verbraucht, abgelaufen, eingelöst)
 */
export async function countCodeAttempt(hash, max) {
  const r = await q.one(`UPDATE pending_signups SET code_attempts = code_attempts + 1 WHERE hash = $1 AND used_at IS NULL
    AND expires_at > now() AND code_attempts < $2 RETURNING code_attempts`, hash, max);
  return r ? r.code_attempts : null;
}
