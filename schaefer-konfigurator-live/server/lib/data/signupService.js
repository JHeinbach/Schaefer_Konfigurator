// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Registrierungen vor der E-Mail-Bestätigung (pending_signups)
   ---------------------------------------------------------------------
   Inhalt
     1. Offene Registrierung speichern (ältere Links derselben Adresse werden ungültig)
     2. Link lesen: offen, bereits bestätigt oder ungültig
     3. Link einlösen – atomar, genau einmal (auch bei gleichzeitigen Klicks)

   Die Kryptografie (Link erzeugen, hashen) liegt in server/lib/auth.js; dieser Dienst speichert
   nur. Das Konto selbst legen customerService.registerSelf bzw. profileService.register an –
   erst nachdem die Person den Link aus der E-Mail geöffnet hat.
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
 *   accessCodeId?: number | null, ip?: string, expiresAt: Date }} p
 */
export async function store({ hash, kind, email, data, passwordHash, returnPath = '', accessCodeId = null, ip = '', expiresAt }) {
  // Nur der jeweils neueste Link gilt: wer zweimal registriert (z. B. Passwort vertippt), bestätigt die letzte Eingabe
  await q.run('UPDATE pending_signups SET used_at = now() WHERE kind = $1 AND email = $2 AND used_at IS NULL', dbKind(kind), email);
  await q.run(`INSERT INTO pending_signups(hash, kind, email, data, password_hash, return_path, access_code_id, ip, expires_at)
    VALUES($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9)`, hash, dbKind(kind), email, JSON.stringify(data), passwordHash, returnPath, accessCodeId, ip.slice(0, 64), expiresAt.toISOString());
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
