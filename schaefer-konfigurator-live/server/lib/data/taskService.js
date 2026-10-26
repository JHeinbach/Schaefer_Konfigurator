// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Zahlen für die smarten Helfer im Mitarbeiterbereich
   ---------------------------------------------------------------------
   Inhalt
     1. Aufgaben-Zahlen („Was ist zu tun“): Eingang, wartende Anfragen, offene Rückfragen,
        bestellte Vorgänge ohne Kundennummer, unvollständige Preise, Kunden ohne Betreuung,
        offene Einladungen, Freischaltungen, Produktentwürfe, Datenqualität, Konten ohne Zwei-Faktor,
        Fehlanmeldungen, Papierkorb
     2. Schnellsuche über Kunden, Konfigurationen, Produkte und Team (für die Befehlsleiste)

   Nur Zahlen und kurze Treffer – die Texte und Links baut server/lib/helfer.js. Sichtbarkeit wie in
   den Listen: Vertrieb sieht nur eigene Kunden/Vorgänge (+ Eingang), Verwaltung/Technik alles.
   ===================================================================== */
import { q } from '../db.js';
import { can } from '../permissions.js';
import { ROLE } from './codes.js';

/** @typedef {{ id: string, role: string, kind: string }} StaffActor */

/** Eigene Vorgänge (ohne Eingang); Verwaltung/Technik: alle @param {StaffActor} user @param {number} i */
const own = (user, i) => (can(user, 'kunden_alle') ? { sql: 'TRUE', params: [] } : { sql: `(c.sales_user_id = $${i} OR k.assigned_sales_user_id = $${i})`, params: [user.id] });
const n = async (sql, ...p) => Number((await q.one(sql, ...p))?.n || 0);

/* 1. Aufgaben-Zahlen */
/**
 * @param {StaffActor} user
 * @param {{ mfaRoles: string[], mfaReady: boolean, area?: string }} opts API-Rollen mit Zwei-Faktor-Pflicht; Bereich (betrieb/rack)
 */
export async function counts(user, { mfaRoles, mfaReady, area = 'betrieb' }) {
  /** @type {Record<string, number>} */ const out = {};
  // Bereich (Migration 0009): Vorgänge und Produkte nur des aufrufenden Mitarbeiterbereichs; Kunden, Team, Protokoll gemeinsam
  const ar = area === 'rack' ? 'rack' : 'betrieb';
  const inArea = `c.product_id IN (SELECT id FROM products WHERE area = '${ar}')`;
  if (can(user, 'konfigurationen')) {
    const o = own(user, 1);
    const base = `FROM quotes c LEFT JOIN customers k ON k.id = c.customer_id WHERE ${o.sql} AND ${inArea}`;
    out.eingang = await n(`SELECT count(*)::int AS n FROM quotes c LEFT JOIN customers k ON k.id = c.customer_id WHERE c.sales_user_id IS NULL AND k.assigned_sales_user_id IS NULL AND c.status <> 'ARCHIVED' AND ${inArea}`);
    out.angefragtAlt = await n(`SELECT count(*)::int AS n ${base} AND c.status = 'SUBMITTED' AND coalesce(c.submitted_at, c.updated_at) < now() - interval '2 days'`, ...o.params);
    out.inPruefung = await n(`SELECT count(*)::int AS n ${base} AND c.status = 'IN_REVIEW'`, ...o.params);
    out.rueckfrageAlt = await n(`SELECT count(*)::int AS n ${base} AND c.status = 'CLARIFICATION' AND c.updated_at < now() - interval '5 days'`, ...o.params);
    out.bestelltOhneKundennummer = await n(`SELECT count(*)::int AS n ${base} AND c.status = 'ACCEPTED' AND (k.id IS NULL OR k.sap_debitor_id IS NULL)`, ...o.params);
    out.preiseOffen = await n(`SELECT count(*)::int AS n ${base} AND c.status IN ('SUBMITTED', 'IN_REVIEW', 'CLARIFICATION', 'VALIDATED') AND c.prices_complete = false`, ...o.params);
  }
  if (can(user, 'kunden')) {
    out.kundenOhneBetreuung = await n('SELECT count(*)::int AS n FROM customers WHERE assigned_sales_user_id IS NULL');
    out.einladungOffen = can(user, 'kunden_alle')
      ? await n("SELECT count(*)::int AS n FROM customers WHERE portal_status = 'INVITED' AND updated_at < now() - interval '7 days'")
      : await n("SELECT count(*)::int AS n FROM customers WHERE portal_status = 'INVITED' AND updated_at < now() - interval '7 days' AND assigned_sales_user_id = $1", user.id);
  }
  if (can(user, 'team')) {
    out.freischaltungen = await n("SELECT count(*)::int AS n FROM profiles WHERE account_status = 'PENDING'");
    const dbRoles = mfaRoles.includes('alle') ? ['ADMIN', 'SALES', 'PRODUCT', 'TECHNICIAN'] : mfaRoles.map(r => ROLE.db(r)).filter(Boolean);
    out.ohneZweiFaktorPflicht = mfaReady && dbRoles.length
      ? await n("SELECT count(*)::int AS n FROM profiles p LEFT JOIN staff_mfa m ON m.profile_id = p.id AND m.confirmed_at IS NOT NULL WHERE p.account_status = 'ACTIVE' AND p.role = ANY($1) AND m.profile_id IS NULL", dbRoles) : 0;
    out.verwaltungOhneZweiFaktor = mfaReady
      ? await n("SELECT count(*)::int AS n FROM profiles p LEFT JOIN staff_mfa m ON m.profile_id = p.id AND m.confirmed_at IS NOT NULL WHERE p.account_status = 'ACTIVE' AND p.role = 'ADMIN' AND m.profile_id IS NULL") : 0;
  }
  if (can(user, 'produkte')) {
    out.produktEntwuerfe = await n("SELECT count(*)::int AS n FROM products WHERE status <> 'ARCHIVED' AND draft IS NOT NULL AND published_version IS NOT NULL AND area = $1", ar);
    // Materialstamm (Artikeltabellen) gibt es nur für Betriebseinrichtung; Rack-Preise stehen je Produkt
    out.datenqualitaet = ar === 'rack' ? 0 : await n('SELECT count(*)::int AS n FROM v_catalog_data_issues');
  }
  if (can(user, 'protokoll')) {
    out.fehlanmeldungen24h = await n("SELECT count(*)::int AS n FROM audit_log WHERE at > now() - interval '24 hours' AND action IN ('anmeldung-fehlgeschlagen', 'zwei-faktor-fehlversuch', 'zugang-fehlversuch', 'zugangscode-fehlversuch')");
    out.papierkorb7Tage = await n("SELECT count(*)::int AS n FROM deleted_records WHERE deleted_at > now() - interval '7 days' AND restored_at IS NULL");
  }
  const mfa = await q.one('SELECT (confirmed_at IS NOT NULL) AS on, (SELECT count(*)::int FROM staff_recovery_codes r WHERE r.profile_id = m.profile_id AND r.used_at IS NULL) AS left FROM staff_mfa m WHERE m.profile_id = $1', user.id);
  out.eigeneZweiFaktor = mfa && mfa.on ? 1 : 0;
  out.eigeneCodesUebrig = mfa && mfa.on ? Number(mfa.left) : 0;
  return out;
}

/* 2. Schnellsuche */
/**
 * @param {StaffActor} user @param {string} text @param {number} [limit]
 * @returns {Promise<{ kunden: any[], konfigurationen: any[], produkte: any[], team: any[] }>}
 */
export async function search(user, text, limit = 6, area = 'betrieb') {
  const ar = area === 'rack' ? 'rack' : 'betrieb';
  const s = '%' + String(text).trim().slice(0, 80).replace(/[%_\\]/g, '\\$&') + '%';
  const out = { kunden: /** @type {any[]} */ ([]), konfigurationen: /** @type {any[]} */ ([]), produkte: /** @type {any[]} */ ([]), team: /** @type {any[]} */ ([]) };
  if (can(user, 'kunden')) {
    const all = can(user, 'kunden_alle');
    out.kunden = await q.all(`SELECT id, company_name AS firma, concat_ws(' ', contact_first_name, contact_last_name) AS name, email, sap_debitor_id AS kundennummer
      FROM customers WHERE (company_name ILIKE $1 OR email ILIKE $1 OR sap_debitor_id ILIKE $1 OR concat_ws(' ', contact_first_name, contact_last_name) ILIKE $1)
      ${all ? '' : 'AND (assigned_sales_user_id = $3 OR assigned_sales_user_id IS NULL)'} ORDER BY company_name LIMIT $2`, s, limit, ...(all ? [] : [user.id]));
  }
  if (can(user, 'konfigurationen')) {
    const all = can(user, 'kunden_alle');
    out.konfigurationen = await q.all(`SELECT c.quote_number AS id, c.title, c.status, k.company_name AS firma FROM quotes c LEFT JOIN customers k ON k.id = c.customer_id
      WHERE (c.quote_number ILIKE $1 OR c.title ILIKE $1 OR k.company_name ILIKE $1) AND c.product_id IN (SELECT id FROM products WHERE area = '${ar}')
      ${all ? '' : 'AND (c.sales_user_id = $3 OR k.assigned_sales_user_id = $3 OR (c.sales_user_id IS NULL AND k.assigned_sales_user_id IS NULL))'}
      ORDER BY c.updated_at DESC LIMIT $2`, s, limit, ...(all ? [] : [user.id]));
  }
  out.produkte = await q.all("SELECT id, name, status FROM products WHERE (name ILIKE $1 OR id ILIKE $1) AND area = $3 ORDER BY status = 'ARCHIVED', name LIMIT $2", s, limit, ar);
  if (can(user, 'team')) out.team = await q.all('SELECT id, full_name AS name, email, role FROM profiles WHERE full_name ILIKE $1 OR email ILIKE $1 ORDER BY full_name LIMIT $2', s, limit);
  return out;
}
