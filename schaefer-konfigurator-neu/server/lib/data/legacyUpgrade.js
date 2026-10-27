// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Upgrade der ersten Live-Datenbank („v1“) auf Schema 0001
   ---------------------------------------------------------------------
   Inhalt
     1. upgradeLegacyV1(): Ablauf in EINER Transaktion (aufgerufen von server/lib/db.js)
        prepare (alte Tabellen → legacy_v1) → 0001_initial_schema.sql → copy (Stammdaten)
        → Katalog-Projektion → Vorgänge mit Positionen → finish (Verlauf, Links) → Zählprüfung
     2. Vorgänge übernehmen: Regel-Engine rechnet mit der eingefrorenen Definition und dem damaligen
        Rabatt neu; nur wenn das Ergebnis exakt der gespeicherten Stückliste entspricht, werden
        Listenpreis + Rabatt übernommen. Sonst gelten die damals gespeicherten Nettopreise
        unverändert (Rabatt 0, configuration_details.legacy = true). Beträge ändern sich nie.
     3. Zählprüfung: jede alte Zeile hat genau eine neue – sonst Abbruch (Rollback)

   SQL-Teile: supabase/legacy/live_v1_to_0001.sql (Abschnitte @@prepare, @@copy, @@finish).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { q } from '../db.js';
import { ROOT } from '../config.js';
import { QUOTE_STATUS, QUOTE_SOURCE } from './codes.js';
import { evaluateConfiguration, toQuoteItems, toCharacteristicValues, centsToNumeric } from './ruleEngineService.js';

/** @typedef {import('./domain.types.js').ProductDefinition} ProductDefinition */
/** @typedef {import('./domain.types.js').BomLine} BomLine */

/** @param {string} sql */
function sections(sql) {
  /** @type {Record<string, string>} */ const out = {};
  for (const part of sql.split(/^-- @@/m).slice(1)) { const i = part.indexOf('\n'); out[part.slice(0, i).trim()] = part.slice(i + 1); }
  for (const k of ['prepare', 'copy', 'finish']) if (!out[k]) throw new Error(`Legacy-Upgrade: Abschnitt @@${k} fehlt.`);
  return out;
}

/* ---------------------------------------------------------------------
   1. Ablauf
   --------------------------------------------------------------------- */
/** @param {{ schemaSql: string, legacySql?: string }} p */
export async function upgradeLegacyV1({ schemaSql, legacySql }) {
  const sql = sections(legacySql || fs.readFileSync(path.join(ROOT, 'supabase', 'legacy', 'live_v1_to_0001.sql'), 'utf8'));
  await q.script(sql.prepare);
  await q.script(schemaSql);
  await q.script(sql.copy);
  for (const p of await q.all('SELECT id FROM products ORDER BY id')) await q.one('SELECT catalog_sync_projection($1) AS r', p.id);
  // Zeitstempel der alten Vorgänge erhalten (updated_at-Trigger während der Übernahme aus)
  await q.script('ALTER TABLE quotes DISABLE TRIGGER trg_quotes_updated');
  const report = await migrateQuotes();
  await q.script('ALTER TABLE quotes ENABLE TRIGGER trg_quotes_updated');
  await q.script(sql.finish);
  await verifyCounts();
  console.log(`Datenbank-Upgrade v1 → 0001: ${report.quotes} Vorgänge übernommen, ${report.exact} exakt nachgerechnet, ${report.frozen.length} mit eingefrorenen Nettopreisen${report.frozen.length ? ' (' + report.frozen.join(', ') + ')' : ''}. Alte Tabellen liegen in legacy_v1.`);
  return report;
}

/* ---------------------------------------------------------------------
   2. Vorgänge
   --------------------------------------------------------------------- */
/** Stimmen neu gerechnete und gespeicherte Stückliste exakt überein? @param {BomLine[]} a @param {BomLine[]} b */
function sameBom(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((l, i) => {
    const o = b[i];
    const cents = (/** @type {number | null | undefined} */ v) => (v === null || v === undefined ? null : Math.round(Number(v) * 100));
    return (l.sap || '') === (o.sap || '') && (l.shop || '') === (o.shop || '') && l.qty === o.qty && cents(l.unit) === cents(o.unit) && !!l.missing === !!o.missing;
  });
}
/** Positionen aus der gespeicherten Stückliste (Nettopreis eingefroren, Rabatt 0) @param {BomLine[]} lines */
function frozenItems(lines) {
  return lines.map((l, i) => ({
    position_nr: (i + 1) * 10, item_role: l.role === 'main' ? 'MAIN' : 'OPTION', item_group: l.group || '',
    sap_material_nr: l.sap || null, shop_article_nr: l.shop || null, description: l.text || '',
    quantity_per_unit: Math.max(1, Math.round(Number(l.qty) || 1)),
    unit_price: l.unit === null || l.unit === undefined ? null : centsToNumeric(Math.round(Number(l.unit) * 100)),
    weight_kg: typeof l.weight === 'number' ? l.weight : null, is_material_missing: !!l.missing,
    configuration_details: { position_key: l.pos, source: l.missing ? 'missing' : 'fixed', legacy: true },
  }));
}

async function migrateQuotes() {
  const rows = await q.all(`SELECT c.*, k.new_id AS customer_uuid, s.new_id AS owner_uuid,
      EXISTS (SELECT 1 FROM product_versions v WHERE v.product_id = c.product_id AND v.version = c.product_version) AS has_version,
      EXISTS (SELECT 1 FROM product_numbers n WHERE n.product_number = c.nummer) AS has_number
    FROM legacy_v1.configurations c
    LEFT JOIN legacy_v1.customers k ON k.id = c.customer_id
    LEFT JOIN legacy_v1.staff s ON s.id = c.owner_id
    ORDER BY c.created_at, c.id`);
  const report = { quotes: 0, exact: 0, frozen: /** @type {string[]} */ ([]) };
  for (const c of rows) {
    const summary = c.summary || {};
    const productVersion = c.has_version ? c.product_version : null;
    /** @type {ProductDefinition | null} */
    const def = summary.definition || (productVersion ? (await q.one('SELECT definition FROM product_versions WHERE product_id = $1 AND version = $2', c.product_id, productVersion)).definition : null);
    const storedLines = (summary.bom && summary.bom.lines) || [];
    const discountFraction = Number(summary.bom && summary.bom.discount) || 0;
    let items, chars, discountPercent = 0;
    if (def) {
      const { ev, rows: computedRows } = evaluateConfiguration(def, c.vals || {}, Math.round(discountFraction * 10000) / 100);
      chars = toCharacteristicValues(summary.technicalRows || computedRows);
      if (sameBom(ev.bom.lines, storedLines)) { items = toQuoteItems(ev); discountPercent = Math.round(discountFraction * 10000) / 100; report.exact++; }
    }
    if (!items) { items = frozenItems(storedLines); report.frozen.push(c.id); }
    const snapshot = { ...summary };
    if (productVersion) delete snapshot.definition;
    await q.run(`INSERT INTO quotes(id, quote_number, version, title, product_id, product_version, customer_id, sales_user_id, status, ui_config_state,
        calculation_snapshot, quantity, product_number, currency, vat_rate, discount_percent, notes, contact, thumbnail, is_shared_with_customer,
        source, submitted_at, created_at, updated_at, updated_by_name)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,'DRAFT',$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
      c.new_id, c.id, c.revision, c.title || '', c.product_id, productVersion, c.customer_uuid, c.owner_uuid,
      JSON.stringify({ productId: c.product_id, productVersion, values: c.vals || {}, quantity: c.quantity }), JSON.stringify(snapshot), c.quantity,
      c.has_number ? c.nummer : null, (summary.bom && summary.bom.currency) || 'EUR', Number(summary.bom && summary.bom.vat) || 0.19, discountPercent,
      c.kommentar || '', c.kontakt ? JSON.stringify(c.kontakt) : null, c.thumb, c.shared, QUOTE_SOURCE.db(c.source), c.submitted_at, c.created_at, c.updated_at, c.updated_by || '');
    await q.one('SELECT quote_replace_items($1, $2, $3) AS n', c.new_id, JSON.stringify(items), JSON.stringify(chars || toCharacteristicValues([])));
    await q.one('SELECT id FROM quote_recalculate_totals($1)', c.new_id);
    const status = QUOTE_STATUS.db(c.status);
    if (status !== 'DRAFT') await q.run('UPDATE quotes SET status = $1 WHERE id = $2', status, c.new_id);
    report.quotes++;
  }
  return report;
}

/* ---------------------------------------------------------------------
   3. Zählprüfung
   --------------------------------------------------------------------- */
async function verifyCounts() {
  const pairs = [
    ['legacy_v1.staff', 'profiles'], ['legacy_v1.customers', 'customers'], ['legacy_v1.products', 'products'],
    ['legacy_v1.product_versions', 'product_versions'], ['legacy_v1.configurations', 'quotes'], ['legacy_v1.config_events', 'quote_events'],
    ['legacy_v1.assets', 'assets'], ['legacy_v1.audit', 'audit_log'], ['legacy_v1.settings', 'settings'], ['legacy_v1.counters', 'counters'],
  ];
  for (const [from, to] of pairs) {
    const a = (await q.one(`SELECT count(*)::int AS n FROM ${from}`)).n, b = (await q.one(`SELECT count(*)::int AS n FROM ${to}`)).n;
    if (a !== b) throw new Error(`Datenbank-Upgrade abgebrochen: ${from} hat ${a} Zeilen, ${to} nach der Übernahme ${b}. Es wurde nichts geändert.`);
  }
}
