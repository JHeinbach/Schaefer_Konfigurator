// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Papierkorb (deleted_records, Migration 0006)
   ---------------------------------------------------------------------
   Inhalt
     1. withActor(): Löschen mit Namen der handelnden Person (landet im Papierkorb unter „gelöscht von“)
     2. Liste des Papierkorbs (neueste zuerst, Suche)
     3. Wiederherstellen: Kunde, Teammitglied, Konfiguration (samt Positionen, Merkmalen, Verlauf),
        Zugangscode, Produkt, Produktversion, Datei, Raumprojekt – einschließlich früherer Verknüpfungen
        (Konfigurationen ↔ Kunde, betreute Kunden ↔ Teammitglied), soweit sie noch frei sind

   Die Kopie legt die Datenbank selbst an (Trigger keep_deleted_record), bevor eine Zeile gelöscht
   wird – egal, von welcher Stelle aus. Der Papierkorb wird nie geleert; ein Wiederherstellen wird
   nur vermerkt (restored_at/restored_by). Sitzungen, Einladungslinks und Zwei-Faktor-Daten werden
   bewusst NICHT wiederhergestellt (Sicherheit): ein wiederhergestelltes Konto braucht einen neuen Link.
   ===================================================================== */
import { q, tx } from '../db.js';
import { HttpError } from '../http.js';

/* 1. Handelnde Person */
/**
 * Funktion in einer Transaktion ausführen, in der die Datenbank die handelnde Person kennt
 * @template T @param {string} actor @param {() => Promise<T>} fn @returns {Promise<T>}
 */
export function withActor(actor, fn) {
  return tx(async () => { await q.one("SELECT set_config('skl.actor', $1, true) AS x", String(actor || '').slice(0, 160)); return fn(); });
}

/* 2. Liste */
const TYPES = /** @type {const} */ ({ customers: 'Kunde', profiles: 'Teammitglied', quotes: 'Konfiguration', access_codes: 'Zugangscode', products: 'Produkt', product_versions: 'Produktversion', assets: 'Datei', room_projects: 'Raumprojekt' });
/**
 * @typedef {{ id: number, art: string, typ: string, objekt: string, bezeichnung: string, geloeschtAm: import('./database.types.js').Timestamp,
 *   geloeschtVon: string, wiederhergestelltAm: import('./database.types.js').Timestamp | null, wiederhergestelltVon: string | null, details: Record<string, unknown> }} TrashDto
 */
/** @param {any} r @returns {TrashDto} */
const toDto = r => ({ id: Number(r.id), art: r.table_name, typ: /** @type {Record<string, string>} */ (TYPES)[r.table_name] || r.table_name, objekt: r.record_id, bezeichnung: r.label || (r.table_name === 'room_projects' ? String(r.data?.name || '') : ''),
  geloeschtAm: r.deleted_at, geloeschtVon: r.deleted_by, wiederhergestelltAm: r.restored_at, wiederhergestelltVon: r.restored_by, details: summary(r.table_name, r.data, r.related) });
/** Kurze, verständliche Angaben zur gelöschten Zeile (ohne Passwort-Hashes o. Ä.) */
function summary(table, d, rel) {
  if (table === 'customers') return { firma: d.company_name, email: d.email, kundennummer: d.sap_debitor_id, konfigurationen: (rel.quotes || []).length };
  if (table === 'profiles') return { name: d.full_name, email: d.email, rolle: d.role, status: d.account_status, betreuteKunden: (rel.customers || []).length };
  if (table === 'quotes') return { nummer: d.quote_number, titel: d.title, status: d.status, positionen: (rel.items || []).length, verlauf: (rel.events || []).length };
  if (table === 'access_codes') return { code: '…' + (d.hint || ''), fuer: d.label, minuten: d.minutes };
  if (table === 'products' || table === 'assets') return { name: d.name, id: d.id };
  if (table === 'product_versions') return { produkt: d.product_id, version: d.version };
  if (table === 'room_projects') return { name: d.name, status: d.status, vorgaenge: (d.quote_numbers || []).join(', ') };
  return {};
}
/** @param {{ suche?: string, limit?: number }} [opts] @returns {Promise<TrashDto[]>} */
export async function list({ suche = '', limit = 300 } = {}) {
  const s = '%' + String(suche).slice(0, 80).replace(/[%_\\]/g, '\\$&') + '%';
  const rows = await q.all(`SELECT * FROM deleted_records WHERE label ILIKE $1 OR deleted_by ILIKE $1 OR record_id ILIKE $1 OR (table_name = 'room_projects' AND data ->> 'name' ILIKE $1)
    ORDER BY id DESC LIMIT $2`, s, Math.max(1, Math.min(1000, limit)));
  return rows.map(toDto);
}
export async function countOpen() { return (await q.one('SELECT count(*)::int AS n FROM deleted_records WHERE restored_at IS NULL')).n; }

/* 3. Wiederherstellen */
/** Spalten, die sich einfügen lassen (keine berechneten Spalten) @param {string} table */
async function insertableColumns(table) {
  return (await q.all("SELECT column_name AS c, identity_generation AS idg FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND is_generated = 'NEVER' ORDER BY ordinal_position", table));
}
/** Zeile aus JSON wieder einfügen (Spalten, die es inzwischen nicht mehr gibt, werden ignoriert) @param {string} table @param {object} data @param {string[]} [skip] */
async function insertRow(table, data, skip = []) {
  const cols = (await insertableColumns(table)).filter(c => !skip.includes(c.c));
  const list = cols.map(c => `"${c.c}"`).join(', ');
  const overriding = cols.some(c => c.idg === 'ALWAYS') ? ' OVERRIDING SYSTEM VALUE' : '';
  await q.run(`INSERT INTO "${table}"(${list})${overriding} SELECT ${list} FROM jsonb_populate_record(NULL::"${table}", $1::jsonb)`, JSON.stringify(data));
}
const conflict = (what, hint) => new HttpError(409, what, { hinweis: hint, code: 'wiederherstellen_konflikt' });

/**
 * Eintrag wiederherstellen. Liefert, was wiederhergestellt wurde (Art + Objekt für den Sprung dorthin).
 * @param {number} id @param {string} actor
 * @returns {Promise<{ art: string, objekt: string, hinweis: string }>}
 */
export async function restore(id, actor) {
  return tx(async () => {
    const r = await q.one('SELECT * FROM deleted_records WHERE id = $1 FOR UPDATE', Number(id) || 0);
    if (!r) throw new HttpError(404, 'Diesen Eintrag gibt es im Papierkorb nicht.', { hinweis: 'Bitte die Liste neu laden.', code: 'papierkorb_fehlt' });
    if (r.restored_at) throw new HttpError(409, 'Dieser Eintrag wurde bereits wiederhergestellt.', { hinweis: 'Bitte die Liste neu laden.', code: 'bereits_wiederhergestellt' });
    const d = r.data, rel = r.related || {};
    let hinweis = '';
    const exists = async (table, where, ...p) => !!(await q.one(`SELECT 1 FROM "${table}" WHERE ${where} LIMIT 1`, ...p));
    if (r.table_name === 'customers') {
      if (await exists('customers', 'id = $1', d.id)) throw conflict('Diesen Kunden gibt es bereits wieder.', 'Er wurde vermutlich schon wiederhergestellt.');
      if (d.email && await exists('customers', 'email = $1', d.email)) throw conflict(`Es gibt inzwischen einen anderen Kunden mit ${d.email}.`, 'Bitte beim anderen Kunden die E-Mail-Adresse ändern oder ihn verwenden.');
      if (d.sap_debitor_id && await exists('customers', 'sap_debitor_id = $1', d.sap_debitor_id)) throw conflict(`Die Kundennummer ${d.sap_debitor_id} ist inzwischen vergeben.`, 'Bitte die Kundennummer beim anderen Kunden prüfen.');
      const row = { ...d };
      if (row.assigned_sales_user_id && !(await exists('profiles', 'id = $1', row.assigned_sales_user_id))) row.assigned_sales_user_id = null;
      if (row.created_by && !(await exists('profiles', 'id = $1', row.created_by))) row.created_by = null;
      if (row.access_code_id && !(await exists('access_codes', 'id = $1', row.access_code_id))) row.access_code_id = null;
      if (row.portal_status === 'ACTIVE' || row.portal_status === 'INVITED') hinweis = 'Das Kundenkonto ist wieder da; Sitzungen und alte Einladungslinks nicht – bei Bedarf einen neuen Link erstellen.';
      await insertRow('customers', row);
      const ids = (rel.quotes || []).filter(Boolean);
      if (ids.length) await q.run('UPDATE quotes SET customer_id = $1 WHERE id = ANY($2::uuid[]) AND customer_id IS NULL', d.id, ids);
    } else if (r.table_name === 'profiles') {
      if (await exists('profiles', 'id = $1', d.id)) throw conflict('Dieses Teammitglied gibt es bereits wieder.', 'Es wurde vermutlich schon wiederhergestellt.');
      if (await exists('profiles', 'email = $1', d.email)) throw conflict(`Es gibt inzwischen ein anderes Konto mit ${d.email}.`, 'Bitte das andere Konto verwenden oder dessen E-Mail-Adresse ändern.');
      const row = { ...d };
      if (row.sap_sales_person_code && await exists('profiles', 'sap_sales_person_code = $1', row.sap_sales_person_code)) { row.sap_sales_person_code = null; hinweis = 'Der SAP-Vertriebscode war inzwischen vergeben und wurde nicht übernommen. '; }
      if (row.approved_by && !(await exists('profiles', 'id = $1', row.approved_by))) row.approved_by = null;
      if (row.access_code_id && !(await exists('access_codes', 'id = $1', row.access_code_id))) row.access_code_id = null;
      await insertRow('profiles', row);
      const ids = (rel.customers || []).filter(Boolean);
      if (ids.length) await q.run('UPDATE customers SET assigned_sales_user_id = $1 WHERE id = ANY($2::uuid[]) AND assigned_sales_user_id IS NULL', d.id, ids);
      hinweis += 'Zwei-Faktor-Anmeldung und Sitzungen werden nicht wiederhergestellt.';
    } else if (r.table_name === 'quotes') {
      if (await exists('quotes', 'id = $1', d.id)) throw conflict('Diese Konfiguration gibt es bereits wieder.', 'Sie wurde vermutlich schon wiederhergestellt.');
      if (await exists('quotes', 'quote_number = $1', d.quote_number)) throw conflict(`Die Nummer ${d.quote_number} ist inzwischen vergeben.`, 'Bitte das Entwicklungsteam informieren.');
      const row = { ...d };
      if (row.customer_id && !(await exists('customers', 'id = $1', row.customer_id))) row.customer_id = null;
      if (row.sales_user_id && !(await exists('profiles', 'id = $1', row.sales_user_id))) row.sales_user_id = null;
      if (row.copied_from_quote_id && !(await exists('quotes', 'id = $1', row.copied_from_quote_id))) row.copied_from_quote_id = null;
      await insertRow('quotes', row);
      // Positionen und Merkmale unverändert zurück (gleicher Stand wie vor dem Löschen); Verlauf mit neuen Nummern
      for (const it of rel.items || []) await insertRow('quote_items', it);
      for (const v of rel.characteristics || []) await insertRow('quote_characteristic_values', v);
      for (const e of rel.events || []) {
        const ev = { ...e };
        if (ev.profile_id && !(await exists('profiles', 'id = $1', ev.profile_id))) ev.profile_id = null;
        if (ev.customer_id && !(await exists('customers', 'id = $1', ev.customer_id))) ev.customer_id = null;
        await insertRow('quote_events', ev, ['id']);
      }
    } else if (r.table_name === 'access_codes') {
      if (await exists('access_codes', 'id = $1 OR hash = $2', d.id, d.hash)) throw conflict('Diesen Zugangscode gibt es bereits wieder.', 'Er wurde vermutlich schon wiederhergestellt.');
      const row = { ...d };
      for (const k of ['created_by', 'revoked_by']) if (row[k] && !(await exists('profiles', 'id = $1', row[k]))) row[k] = null;
      await insertRow('access_codes', row);
      hinweis = 'Der Code-Klartext ist nicht gespeichert; ein offener Code gilt weiter, falls die Person ihn noch hat.';
    } else if (['products', 'product_versions', 'assets'].includes(r.table_name)) {
      const key = r.table_name === 'product_versions' ? ['product_id = $1 AND version = $2', d.product_id, d.version] : ['id = $1', d.id];
      if (await exists(r.table_name, key[0], ...key.slice(1))) throw conflict('Diesen Eintrag gibt es bereits wieder.', 'Er wurde vermutlich schon wiederhergestellt.');
      if (r.table_name === 'product_versions' && !(await exists('products', 'id = $1', d.product_id))) throw conflict('Das Produkt zu dieser Version fehlt.', 'Bitte zuerst das Produkt aus dem Papierkorb wiederherstellen.');
      await insertRow(r.table_name, d);
    } else if (r.table_name === 'room_projects') {
      if (await exists('room_projects', 'id = $1', d.id)) throw conflict('Dieses Raumprojekt gibt es bereits wieder.', 'Es wurde vermutlich schon wiederhergestellt.');
      const row = { ...d };
      if (row.customer_id && !(await exists('customers', 'id = $1', row.customer_id))) row.customer_id = null;
      if (row.sales_user_id && !(await exists('profiles', 'id = $1', row.sales_user_id))) row.sales_user_id = null;
      // ohne Kunde und ohne Betreuung bliebe es unsichtbar: dann als Anfrage im Eingang
      if (!row.customer_id && !row.sales_user_id) row.status = 'SUBMITTED';
      await insertRow('room_projects', row);
    } else {
      throw new HttpError(400, 'Diese Art Eintrag lässt sich nicht wiederherstellen.', { hinweis: 'Bitte das Entwicklungsteam informieren.', code: 'papierkorb_art' });
    }
    await q.run('UPDATE deleted_records SET restored_at = now(), restored_by = $2 WHERE id = $1', r.id, String(actor || '').slice(0, 160));
    return { art: r.table_name, objekt: r.record_id, hinweis };
  });
}
