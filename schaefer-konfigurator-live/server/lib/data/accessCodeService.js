// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Einmal-Zugangscodes (access_codes)
   ---------------------------------------------------------------------
   Inhalt
     1. Anlegen (nur Hash speichern), Einlösen (genau einmal, atomar), Gültigkeit prüfen
     2. Widerrufen, Löschen (nur ohne damit angelegte Konten)
     3. Listen: Codes mit Ersteller, Konten mit Herkunft „Zugangscode“ (Kunden und Team)

   Code-Format, Hash und Ausgabeformat: server/lib/access-codes.js (ohne SQL).
   ===================================================================== */
import { q } from '../db.js';
import { ACCOUNT_STATUS, PORTAL_STATUS, ROLE } from './codes.js';

/** @typedef {import('./database.types.js').Row<'access_codes'>} AccessCodeRow */

/* 1. Anlegen, Einlösen, Gültigkeit */
/**
 * @param {{ hash: string, hint: string, label: string, notiz: string, minutes: number, redeemUntil: string, createdBy: string | null }} p
 * @returns {Promise<AccessCodeRow>}
 */
export async function insert({ hash, hint, label, notiz, minutes, redeemUntil, createdBy }) {
  return /** @type {AccessCodeRow} */ (await q.one(`INSERT INTO access_codes(hash, hint, label, notiz, minutes, redeem_until, created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`, hash, hint, label, notiz, minutes, redeemUntil, createdBy));
}
/** Einlösen in einem einzigen UPDATE: Bei zwei gleichzeitigen Versuchen gewinnt genau einer.
    @param {string} hash @param {string} ip @param {string} ua @returns {Promise<AccessCodeRow | null>} */
export async function redeem(hash, ip, ua) {
  return q.one(`UPDATE access_codes SET used_at = now(), used_ip = $2, used_ua = $3, access_until = now() + (minutes * interval '1 minute')
    WHERE hash = $1 AND used_at IS NULL AND revoked_at IS NULL AND redeem_until > now() RETURNING *`, hash, ip, ua);
}
/** Warum ein Code nicht (mehr) einlösbar ist @param {string} hash */
export async function stateOf(hash) { return q.one('SELECT used_at, revoked_at, redeem_until FROM access_codes WHERE hash = $1', hash); }
/** Code existiert noch und ist nicht widerrufen @param {number} id */
export async function stillValid(id) {
  const r = await q.one('SELECT revoked_at FROM access_codes WHERE id = $1', Number(id) || 0);
  return !!(r && !r.revoked_at);
}

/* 2. Widerrufen, Löschen */
/** @param {number} id @param {string} byProfileId @returns {Promise<boolean>} */
export async function revoke(id, byProfileId) {
  return (await q.run('UPDATE access_codes SET revoked_at = now(), revoked_by = $1 WHERE id = $2 AND revoked_at IS NULL', byProfileId, Number(id) || 0)) > 0;
}
/** Anzahl der Konten, die mit diesem Code angelegt wurden @param {number} id */
export async function accountCount(id) {
  return (await q.one('SELECT (SELECT count(*) FROM customers WHERE access_code_id = $1) + (SELECT count(*) FROM profiles WHERE access_code_id = $1) AS n', Number(id) || 0)).n * 1;
}
/** @param {number} id @returns {Promise<boolean>} */
export async function remove(id) { return (await q.run('DELETE FROM access_codes WHERE id = $1', Number(id) || 0)) > 0; }

/* 3. Listen */
/** @param {number} limit */
export async function list(limit = 300) {
  return q.all('SELECT a.*, p.full_name AS creator_name FROM access_codes a LEFT JOIN profiles p ON p.id = a.created_by ORDER BY a.id DESC LIMIT $1', limit);
}
/** Konten mit Herkunft „Zugangscode“ – Kunden und Mitarbeiterkonten (Felder wie bisher) */
export async function listAccounts() {
  const kunden = await q.all(`SELECT k.id, k.company_name, k.contact_first_name, k.contact_last_name, k.email, k.portal_status, k.assigned_sales_user_id,
      k.created_at, k.last_login_at, k.access_code_id, (SELECT count(*)::int FROM quotes x WHERE x.customer_id = k.id) AS anzahl
    FROM customers k WHERE k.access_code_id IS NOT NULL ORDER BY k.created_at DESC`);
  const team = await q.all('SELECT id, full_name, email, role, account_status, created_at, last_login_at, access_code_id FROM profiles WHERE access_code_id IS NOT NULL ORDER BY created_at DESC');
  return [
    ...kunden.map(k => ({ art: 'kunde', id: k.id, codeId: k.access_code_id, name: `${k.contact_first_name} ${k.contact_last_name}`.trim() || k.company_name, firma: k.company_name,
      email: k.email || '', status: PORTAL_STATUS.api(k.portal_status), betreut: !!k.assigned_sales_user_id, konfigurationen: k.anzahl, angelegt: k.created_at, zuletzt: k.last_login_at })),
    ...team.map(u => ({ art: 'mitarbeiter', id: u.id, codeId: u.access_code_id, name: u.full_name, firma: '', email: u.email, status: ACCOUNT_STATUS.api(u.account_status),
      rolle: ROLE.api(u.role), angelegt: u.created_at, zuletzt: u.last_login_at })),
  ];
}
