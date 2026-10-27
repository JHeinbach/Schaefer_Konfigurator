// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Mitarbeiterkonten (profiles)
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen: per E-Mail, per ID (nur aktive Konten für Sitzungen), Teamliste, Kontaktdaten
     2. Registrieren (wartet auf Freischaltung; erstes Verwaltungskonto sofort aktiv)
     3. Verwaltung: Rolle, Bereich (Betriebseinrichtungen / IT Systems / beide), Status, SAP-Vertriebsbeauftragter ändern
     4. Passwort und Anmeldezeitpunkt
     5. Kommandozeile: Verwaltungskonto anlegen oder zurücksetzen (tools/admin.mjs)

   Ausgabe an die Schnittstelle (TeamMemberDto) mit den bisherigen deutschen Codes
   (role: admin|vertrieb|produkt|technik, bereich: betrieb|rack|beide, status: wartet|aktiv|gesperrt).
   ===================================================================== */
import { q } from '../db.js';
import { ROLE, ACCOUNT_STATUS } from './codes.js';

/** Gültige Bereiche einer Person (profiles.staff_area) */
export const STAFF_AREAS = /** @type {const} */ (['betrieb', 'rack', 'beide']);

/** @typedef {import('./database.types.js').Row<'profiles'>} ProfileRow */
/**
 * @typedef {{ id: string, email: string, name: string, phone: string, role: string, bereich: string, status: string,
 *   sapCode: string, createdAt: import('./database.types.js').Timestamp, approvedAt: import('./database.types.js').Timestamp | null,
 *   lastLogin: import('./database.types.js').Timestamp | null, zugangscode: number | null, zweiFaktor?: boolean }} TeamMemberDto
 */

/** @param {ProfileRow} r @returns {TeamMemberDto} */
export const toDto = r => ({ id: r.id, email: r.email, name: r.full_name, phone: r.phone, role: ROLE.api(r.role), bereich: r.staff_area || 'beide', status: ACCOUNT_STATUS.api(r.account_status),
  sapCode: r.sap_sales_person_code || '', createdAt: r.created_at, approvedAt: r.approved_at, lastLogin: r.last_login_at, zugangscode: r.access_code_id ?? null });

/* 1. Lesen */
/** @param {string} email @returns {Promise<ProfileRow | null>} */
export const findByEmail = email => q.one('SELECT * FROM profiles WHERE email = $1', email);
/** @param {string} id @returns {Promise<ProfileRow | null>} */
export const findById = id => (isUuid(id) ? q.one('SELECT * FROM profiles WHERE id = $1', id) : Promise.resolve(null));
/** @param {string} id @returns {Promise<ProfileRow | null>} */
export const findActiveById = id => (isUuid(id) ? q.one("SELECT * FROM profiles WHERE id = $1 AND account_status = 'ACTIVE'", id) : Promise.resolve(null));
/** @returns {Promise<TeamMemberDto[]>} */
/** Teamliste samt Zwei-Faktor-Zustand (nur ja/nein, nie das Geheimnis) @returns {Promise<TeamMemberDto[]>} */
export async function listTeam() {
  const rows = await q.all(`SELECT p.*, (m.confirmed_at IS NOT NULL) AS mfa FROM profiles p LEFT JOIN staff_mfa m ON m.profile_id = p.id
    ORDER BY CASE p.account_status WHEN 'ACTIVE' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END, p.full_name`);
  return rows.map(r => ({ ...toDto(r), zweiFaktor: !!r.mfa }));
}
/** Aktive Personen, denen Kunden zugeordnet werden können (Vertrieb, Technik, Verwaltung) */
export async function assignableTeam() {
  return q.all("SELECT id, full_name AS name FROM profiles WHERE account_status = 'ACTIVE' AND role IN ('SALES', 'TECHNICIAN', 'ADMIN') ORDER BY full_name");
}
/** Kontaktdaten der betreuenden Person (Kundenportal) @param {string | null} id */
export async function contactOf(id) {
  if (!id) return null;
  const r = await q.one('SELECT full_name, email, phone FROM profiles WHERE id = $1', id);
  return r ? { name: r.full_name, email: r.email, telefon: r.phone } : null;
}
export async function hasActiveAdmin() { return !!(await q.one("SELECT 1 FROM profiles WHERE role = 'ADMIN' AND account_status = 'ACTIVE' LIMIT 1")); }
/** E-Mail-Adressen der aktiven Verwaltung (Hinweis auf neue Registrierungen) @returns {Promise<string[]>} */
export async function activeAdminEmails() { return (await q.all("SELECT email FROM profiles WHERE role = 'ADMIN' AND account_status = 'ACTIVE' ORDER BY email")).map(r => r.email); }
export async function countPending() { return (await q.one("SELECT count(*)::int AS n FROM profiles WHERE account_status = 'PENDING'")).n; }

/* 2. Registrieren */
/**
 * @param {{ email: string, name: string, phone: string, passwordHash: string, firstAdmin: boolean, accessCodeId?: number | null }} p
 * @returns {Promise<boolean>} true, wenn ein neues Konto angelegt wurde
 */
export async function register({ email, name, phone, passwordHash, firstAdmin, accessCodeId = null }) {
  const n = await q.run(`INSERT INTO profiles(email, full_name, phone, role, account_status, password_hash, approved_at, access_code_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,(SELECT id FROM access_codes WHERE id = $8)) ON CONFLICT (email) DO NOTHING`,
    email, name, phone, firstAdmin ? 'ADMIN' : 'SALES', firstAdmin ? 'ACTIVE' : 'PENDING', passwordHash, firstAdmin ? new Date().toISOString() : null, accessCodeId);
  return n > 0;
}

/* 3. Verwaltung */
/**
 * @param {string} id
 * @param {{ role: string, status: string, area?: string, sapCode?: string | null }} changes API-Codes (area: betrieb|rack|beide)
 * @param {string} approverId
 */
export async function updateMember(id, { role, status, area, sapCode }, approverId) {
  const dbRole = ROLE.db(role), dbStatus = ACCOUNT_STATUS.db(status);
  await q.run(`UPDATE profiles SET role = $1, account_status = $2,
      sap_sales_person_code = CASE WHEN $5::boolean THEN nullif($6, '') ELSE sap_sales_person_code END,
      staff_area = coalesce($7, staff_area),
      approved_at = CASE WHEN $2 = 'ACTIVE' AND approved_at IS NULL THEN now() ELSE approved_at END,
      approved_by = CASE WHEN $2 = 'ACTIVE' AND approved_by IS NULL THEN $3::uuid ELSE approved_by END
    WHERE id = $4`, dbRole, dbStatus, approverId, id, sapCode !== undefined, sapCode ?? '', area ?? null);
}
/** @param {string} code @param {string} exceptId */
export async function sapCodeTaken(code, exceptId) { return !!(await q.one('SELECT 1 FROM profiles WHERE sap_sales_person_code = $1 AND id <> $2', code, exceptId)); }

/** Teammitglied löschen. Sitzungen und Einmal-Links fallen mit weg (ON DELETE CASCADE), betreute Kunden kommen in den
    Eingang (SET NULL). Mit eigenen Vorgängen (SAP-Beleg, Verkäufer) wird nicht gelöscht – dann bitte sperren.
    @param {string} id @returns {Promise<'geloescht' | 'hat_vorgaenge' | 'fehlt'>} */
export async function removeMember(id) {
  if (!isUuid(id)) return 'fehlt';
  if (await q.one('SELECT 1 FROM quotes WHERE sales_user_id = $1 LIMIT 1', id)) return 'hat_vorgaenge';
  return (await q.run('DELETE FROM profiles WHERE id = $1', id)) > 0 ? 'geloescht' : 'fehlt';
}

/* 4. Passwort und Anmeldung */
/** @param {string} id @param {string} hash */
export async function setPassword(id, hash) { await q.run('UPDATE profiles SET password_hash = $1, password_changed_at = now() WHERE id = $2', hash, id); }
/** @param {string} id */
export async function touchLogin(id) { await q.run('UPDATE profiles SET last_login_at = now() WHERE id = $1', id); }

/* 5. Kommandozeile */
/** @param {string} email @param {string} name @param {string} hash @returns {Promise<{ id: string, created: boolean }>} */
export async function upsertAdmin(email, name, hash) {
  const ex = await findByEmail(email);
  if (ex) {
    await q.run("UPDATE profiles SET role = 'ADMIN', account_status = 'ACTIVE', password_hash = $1, password_changed_at = now(), approved_at = coalesce(approved_at, now()) WHERE id = $2", hash, ex.id);
    return { id: ex.id, created: false };
  }
  const r = await q.one("INSERT INTO profiles(email, full_name, role, account_status, password_hash, approved_at) VALUES($1, $2, 'ADMIN', 'ACTIVE', $3, now()) RETURNING id", email, name, hash);
  return { id: r.id, created: true };
}

/** @param {unknown} v @returns {v is string} */
export function isUuid(v) { return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v); }
