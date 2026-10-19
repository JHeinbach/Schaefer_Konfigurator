// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Zwei-Faktor-Daten der Mitarbeiter (TOTP)
   ---------------------------------------------------------------------
   Inhalt
     1. Zustand lesen: eingerichtet seit, verbleibende Wiederherstellungscodes, verschlüsseltes Geheimnis
     2. Einrichten: beginnen (neues Geheimnis, solange nicht bestätigt) und bestätigen (mit Codes)
     3. Code verbrauchen: Zeitschritt atomar weiterschalten (jeder Code genau einmal),
        Wiederherstellungscode atomar entwerten
     4. Wiederherstellungscodes ersetzen, Zwei-Faktor entfernen (Zurücksetzen durch die Verwaltung)
     5. Offener zweiter Anmeldeschritt (staff_mfa_challenges)

   Hier wird nur gespeichert. Verschlüsselung, Codes und Hashes kommen aus server/lib/totp.js;
   die Datenbank sieht nie das Geheimnis im Klartext und nie einen Wiederherstellungscode.
   ===================================================================== */
import { q, tx } from '../db.js';

/** @typedef {import('./database.types.js').MfaChallengePurpose} Purpose */

/* 1. Zustand */
/**
 * @param {string} profileId
 * @returns {Promise<{ secretEnc: string, confirmedAt: import('./database.types.js').Timestamp | null, recoveryLeft: number } | null>}
 */
export async function read(profileId) {
  const r = await q.one(`SELECT m.secret_enc, m.confirmed_at,
      (SELECT count(*)::int FROM staff_recovery_codes c WHERE c.profile_id = m.profile_id AND c.used_at IS NULL) AS left
    FROM staff_mfa m WHERE m.profile_id = $1`, profileId);
  return r ? { secretEnc: r.secret_enc, confirmedAt: r.confirmed_at, recoveryLeft: Number(r.left) } : null;
}
/** Ist Zwei-Faktor für dieses Konto eingerichtet (bestätigt)? @param {string} profileId */
export async function isConfirmed(profileId) {
  return !!(await q.one('SELECT 1 FROM staff_mfa WHERE profile_id = $1 AND confirmed_at IS NOT NULL', profileId));
}

/* 2. Einrichten */
/**
 * Neues (noch unbestätigtes) Geheimnis speichern. Ein bereits bestätigtes wird nie überschrieben.
 * @param {string} profileId @param {string} secretEnc
 * @returns {Promise<boolean>} false, wenn Zwei-Faktor schon eingerichtet ist
 */
export async function begin(profileId, secretEnc) {
  const r = await q.one(`INSERT INTO staff_mfa(profile_id, secret_enc) VALUES($1, $2)
    ON CONFLICT (profile_id) DO UPDATE SET secret_enc = EXCLUDED.secret_enc, last_step = 0, created_at = now()
      WHERE staff_mfa.confirmed_at IS NULL
    RETURNING profile_id`, profileId, secretEnc);
  return !!r;
}
/**
 * Einrichtung mit dem ersten gültigen Code abschließen; Wiederherstellungscodes (nur Hashes) neu setzen.
 * @param {string} profileId @param {number} step @param {string[]} codeHashes
 * @returns {Promise<boolean>} false, wenn keine offene Einrichtung (mehr) da ist
 */
export async function confirm(profileId, step, codeHashes) {
  return tx(async () => {
    const r = await q.one(`UPDATE staff_mfa SET confirmed_at = now(), last_step = $2
      WHERE profile_id = $1 AND confirmed_at IS NULL AND last_step < $2 RETURNING profile_id`, profileId, step);
    if (!r) return false;
    await storeRecoveryCodes(profileId, codeHashes);
    return true;
  });
}

/* 3. Codes verbrauchen */
/**
 * Zeitschritt als verwendet markieren – nur, wenn er neuer ist als der zuletzt angenommene.
 * Eine einzige Anweisung: Auch zwei gleichzeitige Anmeldungen mit demselben Code gewinnen nie beide.
 * @param {string} profileId @param {number} step @returns {Promise<boolean>}
 */
export async function useStep(profileId, step) {
  return (await q.run('UPDATE staff_mfa SET last_step = $2 WHERE profile_id = $1 AND confirmed_at IS NOT NULL AND last_step < $2', profileId, step)) > 0;
}
/** Wiederherstellungscode entwerten (genau einmal) @param {string} profileId @param {string} codeHash @returns {Promise<boolean>} */
export async function useRecoveryCode(profileId, codeHash) {
  return (await q.run(`UPDATE staff_recovery_codes SET used_at = now()
    WHERE profile_id = $1 AND code_hash = $2 AND used_at IS NULL
      AND EXISTS (SELECT 1 FROM staff_mfa m WHERE m.profile_id = $1 AND m.confirmed_at IS NOT NULL)`, profileId, codeHash)) > 0;
}

/* 4. Ersetzen, Entfernen */
/** @param {string} profileId @param {string[]} codeHashes */
async function storeRecoveryCodes(profileId, codeHashes) {
  await q.run('DELETE FROM staff_recovery_codes WHERE profile_id = $1', profileId);
  for (const h of codeHashes) await q.run('INSERT INTO staff_recovery_codes(profile_id, code_hash) VALUES($1, $2)', profileId, h);
}
/** Alle bisherigen Wiederherstellungscodes ungültig machen und neue speichern @param {string} profileId @param {string[]} codeHashes */
export async function replaceRecoveryCodes(profileId, codeHashes) { await tx(() => storeRecoveryCodes(profileId, codeHashes)); }
/**
 * Zwei-Faktor eines Kontos vollständig entfernen (Geheimnis, Codes, offene Anmeldeschritte).
 * @param {string} profileId @returns {Promise<boolean>} true, wenn sie eingerichtet war
 */
export async function remove(profileId) {
  return tx(async () => {
    const was = await isConfirmed(profileId);
    await q.run('DELETE FROM staff_recovery_codes WHERE profile_id = $1', profileId);
    await q.run('DELETE FROM staff_mfa_challenges WHERE profile_id = $1', profileId);
    await q.run('DELETE FROM staff_mfa WHERE profile_id = $1', profileId);
    return was;
  });
}

/* 5. Offener zweiter Anmeldeschritt */
/** @param {{ idHash: string, profileId: string, purpose: Purpose, expiresAt: Date, ip: string }} p */
export async function createChallenge({ idHash, profileId, purpose, expiresAt, ip }) {
  // Je Konto nur ein offener Schritt; abgelaufene gelegentlich aufräumen
  await q.run('DELETE FROM staff_mfa_challenges WHERE profile_id = $1', profileId);
  await q.run('INSERT INTO staff_mfa_challenges(id_hash, profile_id, purpose, expires_at, ip) VALUES($1,$2,$3,$4,$5)', idHash, profileId, purpose, expiresAt.toISOString(), ip);
  if (Math.random() < 0.05) await q.run('DELETE FROM staff_mfa_challenges WHERE expires_at < now()');
}
/** @param {string} idHash @returns {Promise<{ profileId: string, purpose: Purpose } | null>} */
export async function readChallenge(idHash) {
  const r = await q.one('SELECT profile_id, purpose FROM staff_mfa_challenges WHERE id_hash = $1 AND expires_at > now()', idHash);
  return r ? { profileId: r.profile_id, purpose: r.purpose } : null;
}
/** @param {string} idHash */
export async function deleteChallenge(idHash) { await q.run('DELETE FROM staff_mfa_challenges WHERE id_hash = $1', idHash); }
