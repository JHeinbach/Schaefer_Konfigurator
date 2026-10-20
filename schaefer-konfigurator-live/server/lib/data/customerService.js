// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Kunden und feste Betreuung (customers)
   ---------------------------------------------------------------------
   Inhalt
     1. Ausgabeformat (CustomerDto, bisherige deutsche Feldnamen der Schnittstelle)
     2. Sichtbarkeit: Verwaltung/Technik alle; Vertrieb eigene + gemeinsamer Eingang
     3. Liste, Laden mit Rechteprüfung, Anlegen, Ändern
     4. Betreuung übernehmen (inkl. offener Vorgänge), Portalzugang (Einladung, Sperre)
     5. Kundenportal: Selbstregistrierung, Anmeldung, Passwort
     6. Kennzahlen für die Übersicht

   SAP: customers.sap_debitor_id ist die SAP-Debitorennummer und erscheint in der Oberfläche
   als „Kundennummer“. Ansprechperson getrennt in Vor- und Nachname (SAP-Partner).
   ===================================================================== */
import { q, tx } from '../db.js';
import { fail } from '../http.js';
import { can } from '../permissions.js';
import { PORTAL_STATUS, CUSTOMER_SOURCE } from './codes.js';
import { isUuid } from './profileService.js';

/** @typedef {import('./database.types.js').Row<'customers'>} CustomerRow */
/** @typedef {import('./domain.types.js').StaffActor} StaffActor */

/* 1. Ausgabeformat */
/** Vor- und Nachname aus einem Feld „Ansprechpartner“: letztes Wort = Nachname @param {string} full */
export function splitName(full) {
  const s = String(full || '').trim().replace(/\s+/g, ' ');
  const i = s.lastIndexOf(' ');
  return i < 0 ? { first: '', last: s } : { first: s.slice(0, i), last: s.slice(i + 1) };
}
/** @param {CustomerRow} k */
export const contactName = k => `${k.contact_first_name} ${k.contact_last_name}`.trim();
/** @param {CustomerRow & { owner_name?: string | null, anzahl?: number | string }} k */
export function toDto(k) {
  const a = k.billing_address || {};
  return {
    id: k.id, kundennummer: k.sap_debitor_id || '', firma: k.company_name, ansprechpartner: contactName(k), vorname: k.contact_first_name, nachname: k.contact_last_name,
    email: k.email || '', telefon: k.phone, strasse: a.street || '', plz: a.postal_code || '', ort: a.city || '', land: a.country || 'DE',
    rabatt: Number(k.discount_percent) || 0, notiz: k.notes, ownerId: k.assigned_sales_user_id, owner: k.owner_name || null,
    loginStatus: PORTAL_STATUS.api(k.portal_status), source: CUSTOMER_SOURCE.api(k.source), createdAt: k.created_at, lastLogin: k.last_login_at,
    anzahl: k.anzahl !== undefined ? Number(k.anzahl) : undefined, zugangscode: k.access_code_id ?? null,
  };
}

/* 2. Sichtbarkeit */
/** @param {StaffActor} user @param {number} i Parameternummer */
function scope(user, i) {
  if (can(user, 'kunden_alle')) return { sql: 'TRUE', params: [] };
  return { sql: `(k.assigned_sales_user_id = $${i} OR k.assigned_sales_user_id IS NULL)`, params: [user.id] };
}

/* 3. Liste, Laden, Anlegen, Ändern */
/** @param {StaffActor} user @param {{ filter?: string, search?: string }} opts */
export async function list(user, { filter = 'meine', search = '' } = {}) {
  const sc = scope(user, 1); const p = [...sc.params]; const where = [sc.sql];
  if (filter === 'meine' && !can(user, 'kunden_alle')) where.push(`k.assigned_sales_user_id = $${p.push(user.id)}`);
  if (filter === 'meine' && can(user, 'kunden_alle')) where.push('k.assigned_sales_user_id IS NOT NULL');
  if (filter === 'eingang') where.push('k.assigned_sales_user_id IS NULL');
  const s = String(search || '').trim().slice(0, 80);
  if (s) {
    const i = p.push('%' + s.replace(/[%_\\]/g, '\\$&') + '%');
    where.push(`(k.company_name ILIKE $${i} OR (k.contact_first_name || ' ' || k.contact_last_name) ILIKE $${i} OR k.email ILIKE $${i} OR k.sap_debitor_id ILIKE $${i} OR k.billing_address ->> 'city' ILIKE $${i})`);
  }
  const rows = await q.all(`SELECT k.*, s.full_name AS owner_name, (SELECT count(*) FROM quotes c WHERE c.customer_id = k.id) AS anzahl
    FROM customers k LEFT JOIN profiles s ON s.id = k.assigned_sales_user_id WHERE ${where.join(' AND ')} ORDER BY k.company_name LIMIT 500`, ...p);
  return rows.map(toDto);
}

/**
 * Kunde laden, sofern sichtbar; write: nur die betreuende Person (oder Verwaltung) darf ändern
 * @param {StaffActor} user @param {string} id @param {{ write?: boolean }} [opts] @returns {Promise<CustomerRow>}
 */
export async function loadVisible(user, id, { write = false } = {}) {
  const k = isUuid(id) ? await q.one('SELECT * FROM customers WHERE id = $1', id) : null;
  const visible = k && (can(user, 'kunden_alle') || k.assigned_sales_user_id === user.id || k.assigned_sales_user_id === null);
  if (!k || !visible) return fail(404, 'Dieser Kunde wurde nicht gefunden.', { hinweis: 'Vielleicht wird er von einer Kollegin oder einem Kollegen betreut. Die Verwaltung kann die Zuordnung ändern.', code: 'kunde_fehlt' });
  if (write && !can(user, 'kunden_alle') && k.assigned_sales_user_id !== user.id) fail(409, 'Dieser Kunde ist noch niemandem zugeordnet.', { hinweis: 'Bitte zuerst „Betreuung übernehmen“ wählen – dann können Sie ihn bearbeiten.', code: 'nicht_uebernommen' });
  return k;
}
/** @param {string} id */
export async function detail(id) {
  const k = await q.one('SELECT k.*, s.full_name AS owner_name FROM customers k LEFT JOIN profiles s ON s.id = k.assigned_sales_user_id WHERE k.id = $1', id);
  return k ? toDto(k) : null;
}
/** @param {string} id @returns {Promise<CustomerRow | null>} */
export const findById = id => (isUuid(id) ? q.one('SELECT * FROM customers WHERE id = $1', id) : Promise.resolve(null));
/** Rabatt in Prozent als exakte Dezimalzahl (Text) @param {string | null} id */
export async function discountPercent(id) { const r = id ? await q.one('SELECT discount_percent FROM customers WHERE id = $1', id) : null; return r ? String(r.discount_percent) : '0'; }

/**
 * @typedef {{ kundennummer?: string | null, firma?: string, ansprechpartner?: string, vorname?: string, nachname?: string, email?: string | null,
 *   telefon?: string, strasse?: string, plz?: string, ort?: string, land?: string, rabatt?: number | string, notiz?: string, ownerId?: string | null }} CustomerInput
 */
const clip = (/** @type {unknown} */ v, /** @type {number} */ n) => String(v ?? '').trim().slice(0, n);
/** Rabatt 0–60 % mit zwei Nachkommastellen, als exakter Text @param {unknown} v */
export function normalizeDiscount(v) { const n = Number(String(v ?? 0).replace(',', '.')); return (Number.isFinite(n) ? Math.max(0, Math.min(60, Math.round(n * 100) / 100)) : 0).toFixed(2); }
/** @param {unknown} v */
function debitor(v) {
  const nr = clip(v, 20) || null;
  if (nr && !/^[A-Za-z0-9-]{3,20}$/.test(nr)) fail(400, 'Die Kundennummer darf nur Buchstaben, Ziffern und Bindestriche enthalten (3–20 Zeichen).', { code: 'kundennummer' });
  return nr;
}
/** @param {CustomerInput} b @param {CustomerRow | null} k */
function contact(b, k) {
  if (b.vorname !== undefined || b.nachname !== undefined) return { first: clip(b.vorname ?? k?.contact_first_name, 60), last: clip(b.nachname ?? k?.contact_last_name, 60) };
  if (b.ansprechpartner !== undefined) { const s = splitName(clip(b.ansprechpartner, 120)); return { first: s.first.slice(0, 60), last: s.last.slice(0, 60) }; }
  return { first: k ? k.contact_first_name : '', last: k ? k.contact_last_name : '' };
}
/** @param {CustomerInput} b @param {CustomerRow | null} k */
function address(b, k) {
  const a = k ? k.billing_address : {};
  const f = (/** @type {keyof CustomerInput} */ key, /** @type {string} */ field, /** @type {number} */ n) => (b[key] !== undefined ? clip(b[key], n) : (/** @type {Record<string, string>} */ (a)[field] || ''));
  return { street: f('strasse', 'street', 120), postal_code: f('plz', 'postal_code', 10), city: f('ort', 'city', 80), country: (f('land', 'country', 2) || 'DE').toUpperCase() };
}
/** @param {string | null} email @param {string | null} nr @param {string | null} exceptId */
async function assertUnique(email, nr, exceptId) {
  if (email && await q.one('SELECT 1 FROM customers WHERE email = $1 AND id IS DISTINCT FROM $2::uuid', email, exceptId)) fail(409, exceptId ? 'Diese E-Mail-Adresse gehört bereits zu einem anderen Kunden.' : 'Diese E-Mail-Adresse gehört bereits zu einem Kunden.', { hinweis: 'Suchen Sie den Kunden in der Liste (auch unter „Eingang“). Betreut ihn jemand anderes, kann die Verwaltung ihn Ihnen zuordnen.', code: 'email_vorhanden' });
  if (nr && await q.one('SELECT 1 FROM customers WHERE lower(sap_debitor_id) = lower($1) AND id IS DISTINCT FROM $2::uuid', nr, exceptId)) fail(409, `Die Kundennummer ${nr} ist bereits vergeben.`, { code: 'kundennummer_vorhanden' });
}

/** @param {StaffActor} user @param {CustomerInput} b @param {string | null} email bereits geprüft und normalisiert */
export async function create(user, b, email) {
  const firma = clip(b.firma, 160); if (!firma) fail(400, 'Bitte den Firmennamen eingeben.', { code: 'firma_fehlt' });
  const nr = debitor(b.kundennummer);
  await assertUnique(email, nr, null);
  const owner = can(user, 'kunden_alle') && b.ownerId !== undefined ? (isUuid(b.ownerId) ? b.ownerId : null) : user.id;
  const c = contact(b, null);
  const row = await q.one(`INSERT INTO customers(sap_debitor_id, company_name, contact_first_name, contact_last_name, email, phone, billing_address, discount_percent, notes, assigned_sales_user_id, created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    nr, firma, c.first, c.last, email, clip(b.telefon, 40), JSON.stringify(address(b, null)), normalizeDiscount(b.rabatt), clip(b.notiz, 2000), owner, user.id);
  return toDto(row);
}

/** @param {StaffActor} user @param {CustomerRow} k @param {CustomerInput} b @param {string | null} email */
export async function update(user, k, b, email) {
  await assertUnique(email !== k.email ? email : null, b.kundennummer !== undefined ? debitor(b.kundennummer) : null, k.id);
  if (k.portal_status === 'ACTIVE' && email !== k.email && k.source === 'SELF_SERVICE') fail(409, 'Die Anmelde-E-Mail eines selbst registrierten Kunden kann nur der Kunde ändern.', { code: 'email_gesperrt' });
  let owner = k.assigned_sales_user_id;
  if (b.ownerId !== undefined) { if (!can(user, 'kunden_alle')) fail(403, 'Nur die Verwaltung kann die Betreuung ändern.', { code: 'keine_berechtigung' }); owner = isUuid(b.ownerId) ? b.ownerId : null; }
  const c = contact(b, k);
  await q.run(`UPDATE customers SET sap_debitor_id = $1, company_name = $2, contact_first_name = $3, contact_last_name = $4, email = $5, phone = $6,
      billing_address = $7, discount_percent = $8, notes = $9, assigned_sales_user_id = $10 WHERE id = $11`,
    b.kundennummer !== undefined ? debitor(b.kundennummer) : k.sap_debitor_id, clip(b.firma, 160) || k.company_name, c.first, c.last, email,
    b.telefon !== undefined ? clip(b.telefon, 40) : k.phone, JSON.stringify(address(b, k)),
    b.rabatt !== undefined ? normalizeDiscount(b.rabatt) : String(k.discount_percent), b.notiz !== undefined ? clip(b.notiz, 2000) : k.notes, owner, k.id);
  return detail(k.id);
}

/* 4. Betreuung und Portalzugang */
/** Betreuung übernehmen; noch nicht zugeordnete Vorgänge des Kunden gehen mit @param {StaffActor} user @param {CustomerRow} k */
export async function takeOver(user, k) {
  if (k.assigned_sales_user_id && k.assigned_sales_user_id !== user.id) fail(409, 'Dieser Kunde wird bereits betreut.', { code: 'schon_betreut' });
  await tx(async () => {
    await q.run('UPDATE customers SET assigned_sales_user_id = $1 WHERE id = $2 AND (assigned_sales_user_id IS NULL OR assigned_sales_user_id = $1)', user.id, k.id);
    await q.run('UPDATE quotes SET sales_user_id = $1 WHERE customer_id = $2 AND sales_user_id IS NULL', user.id, k.id);
  });
}
/** Erstbetreuung setzen, falls noch niemand zugeordnet ist @param {string} customerId @param {string} staffId */
export async function assignIfUnowned(customerId, staffId) { await q.run('UPDATE customers SET assigned_sales_user_id = $1 WHERE id = $2 AND assigned_sales_user_id IS NULL', staffId, customerId); }
/** @param {string} id @param {'ohne' | 'eingeladen' | 'aktiv' | 'gesperrt'} status API-Code */
export async function setPortalStatus(id, status) { await q.run('UPDATE customers SET portal_status = $1 WHERE id = $2', PORTAL_STATUS.db(status), id); }
/** Sperren/Entsperren; ohne Passwort zurück auf „ohne“ @param {CustomerRow} k @param {boolean} locked */
export async function setLocked(k, locked) {
  const st = locked ? 'gesperrt' : (k.portal_password_hash ? 'aktiv' : 'ohne');
  await setPortalStatus(k.id, st);
  return st;
}

/** Kunde löschen (nur Verwaltung). Sitzungen und Einmal-Links fallen mit weg (ON DELETE CASCADE). Mit Vorgängen
    (Angebote sind SAP-Belege) wird nicht gelöscht – dann bitte sperren. @param {string} id
    @returns {Promise<'geloescht' | 'hat_vorgaenge' | 'fehlt'>} */
export async function remove(id) {
  if (!isUuid(id)) return 'fehlt';
  if (await q.one('SELECT 1 FROM quotes WHERE customer_id = $1 LIMIT 1', id)) return 'hat_vorgaenge';
  return (await q.run('DELETE FROM customers WHERE id = $1', id)) > 0 ? 'geloescht' : 'fehlt';
}

/* 5. Kundenportal */
/** @param {string} email @returns {Promise<CustomerRow | null>} */
export const findByEmail = email => q.one('SELECT * FROM customers WHERE email = $1', email);
/** @param {string} id @returns {Promise<CustomerRow | null>} */
export const findActiveById = id => (isUuid(id) ? q.one("SELECT * FROM customers WHERE id = $1 AND portal_status = 'ACTIVE'", id) : Promise.resolve(null));
/** @param {{ company: string, name: string, email: string, phone: string, passwordHash: string, accessCodeId?: number | null }} p */
export async function registerSelf({ company, name, email, phone, passwordHash, accessCodeId = null }) {
  const n = splitName(name);
  const r = await q.one(`INSERT INTO customers(company_name, contact_first_name, contact_last_name, email, phone, portal_password_hash, portal_status, source, access_code_id)
    VALUES($1,$2,$3,$4,$5,$6,'ACTIVE','SELF_SERVICE',(SELECT id FROM access_codes WHERE id = $7)) RETURNING id`, company, n.first.slice(0, 60), n.last.slice(0, 60), email, phone, passwordHash, accessCodeId);
  return /** @type {string} */ (r.id);
}
/** @param {string} id @param {string} hash Passwort setzen und Portal aktivieren */
export async function setPortalPassword(id, hash) { await q.run("UPDATE customers SET portal_password_hash = $1, portal_status = 'ACTIVE' WHERE id = $2", hash, id); }
/** Portal für einen vom Vertrieb angelegten Kunden aktivieren, der seine Adresse per E-Mail bestätigt hat – nur solange
    noch kein Kundenkonto aktiv oder gesperrt ist @param {string} id @param {string} hash @returns {Promise<boolean>} */
export async function claimPortal(id, hash) {
  return (await q.run("UPDATE customers SET portal_password_hash = $1, portal_status = 'ACTIVE' WHERE id = $2 AND portal_status IN ('NONE', 'INVITED')", hash, id)) > 0;
}
/** @param {string} id @param {string} hash */
export async function changePortalPassword(id, hash) { await q.run('UPDATE customers SET portal_password_hash = $1 WHERE id = $2', hash, id); }
/** @param {string} id */
export async function touchLogin(id) { await q.run('UPDATE customers SET last_login_at = now() WHERE id = $1', id); }

/* 6. Kennzahlen */
/** @param {StaffActor} user */
export async function stats(user) {
  const all = can(user, 'kunden_alle');
  const mine = (await q.one(all ? 'SELECT count(*)::int AS n FROM customers' : 'SELECT count(*)::int AS n FROM customers WHERE assigned_sales_user_id = $1', ...(all ? [] : [user.id]))).n;
  const unassigned = (await q.one('SELECT count(*)::int AS n FROM customers WHERE assigned_sales_user_id IS NULL')).n;
  return { kunden: mine, neueKunden: unassigned };
}
