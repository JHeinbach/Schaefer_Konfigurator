// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Lokale Kopie der Online-Daten („npm run daten:holen“)
   ---------------------------------------------------------------------
   Inhalt
     1. copyFromSource(): alle Tabellen der Quelle in die LOKALE Datenbank übernehmen
        (vorher leeren, Reihenfolge egal, Zähler/Sequenzen nachziehen) – alles oder nichts
     2. assetKeys(): Dateischlüssel der Medien (Original + Varianten) für den Datei-Abgleich

   Richtung: nur Online → lokal. Die Quelle wird ausschließlich gelesen (eigene Rolle mit
   reinem Leserecht, siehe tools/db/lese-zugang.mjs). Ziel ist immer die lokale PGlite-
   Datenbank – copyFromSource() bricht ab, wenn die aktuelle Verbindung etwas anderes ist.
   ===================================================================== */
import { q, tx, dbKind, migrationFiles } from '../db.js';

/** @typedef {{ all: (sql: string, params?: unknown[]) => Promise<any[]> }} Source */

const SKIP = new Set(['schema_migrations']);   // Schema-Stand gehört zum lokalen Code, nicht zur Kopie
/** Anmeldegeheimnisse bleiben online: lokal geleert, nie kopiert (lokal_kopie darf sie seit Migration 0004/0005/0007 nicht lesen) */
export const SECRET_TABLES = new Set(['sessions', 'auth_tokens', 'auth_throttle', 'access_codes', 'staff_mfa', 'staff_recovery_codes', 'staff_mfa_challenges', 'pending_signups']);
const ident = (/** @type {string} */ s) => '"' + s.replace(/"/g, '""') + '"';

const TABLES_SQL = "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1";
const COLUMNS_SQL = `SELECT table_name AS t, column_name AS c, is_generated AS g, identity_generation AS idg
  FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position`;

/**
 * @param {Array<{ t: string, c: string, g: string, idg: string | null }>} rows
 * @returns {Map<string, Map<string, { generated: boolean, identityAlways: boolean }>>}
 */
function columnMap(rows) {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r.t)) m.set(r.t, new Map());
    m.get(r.t).set(r.c, { generated: r.g === 'ALWAYS', identityAlways: r.idg === 'ALWAYS' });
  }
  return m;
}

/* ---------------------------------------------------------------------
   1. Tabellen kopieren
   --------------------------------------------------------------------- */
/**
 * @param {Source} src  Lesezugriff auf die Quelle (am besten in einer REPEATABLE-READ-Transaktion)
 * @returns {Promise<{ tables: Record<string, number>, warnings: string[] }>}
 */
export async function copyFromSource(src) {
  if (dbKind() !== 'pglite') throw new Error('Sicherheitsstopp: Die Kopie schreibt nur in die lokale Datenbank (PGlite), nicht in eine Online-Datenbank.');
  const warnings = [];

  // Schema-Stand vergleichen: Online darf nicht neuer sein als der lokale Code
  const srcVersions = (await src.all('SELECT version FROM schema_migrations ORDER BY 1')).map(r => String(r.version));
  const localVersions = migrationFiles().map(m => m.version);
  const newer = srcVersions.filter(v => !localVersions.includes(v));
  if (newer.length) throw new Error(`Die Online-Datenbank hat Migrationen, die der lokale Code nicht kennt (${newer.join(', ')}). Bitte zuerst den Code aktualisieren (git pull).`);
  const older = localVersions.filter(v => !srcVersions.includes(v));
  if (older.length) warnings.push(`Lokal sind neuere Migrationen eingespielt als online (${older.join(', ')}) – übernommen werden die gemeinsamen Spalten.`);

  const srcCols = columnMap(await src.all(COLUMNS_SQL));
  const dstCols = columnMap(await q.all(COLUMNS_SQL));
  const srcTables = (await src.all(TABLES_SQL)).map(r => String(r.t)).filter(t => !SKIP.has(t) && !SECRET_TABLES.has(t));
  const dstTables = (await q.all(TABLES_SQL)).map(r => String(r.t)).filter(t => !SKIP.has(t));
  for (const t of srcTables) if (!dstTables.includes(t)) warnings.push(`Tabelle ${t} gibt es lokal nicht – übersprungen.`);

  /** @type {Record<string, number>} */ const tables = {};
  await tx(async () => {
    // Fremdschlüssel- und Schutz-Trigger während des Ladens aus; alle Tabellen in EINEM Schritt leeren
    await q.script('SET LOCAL session_replication_role = replica');
    if (dstTables.length) await q.script(`TRUNCATE ${dstTables.map(ident).join(', ')} RESTART IDENTITY`);

    for (const t of srcTables.filter(x => dstTables.includes(x))) {
      const s = srcCols.get(t) || new Map(), d = dstCols.get(t) || new Map();
      const cols = [...s.keys()].filter(c => d.has(c) && !s.get(c)?.generated && !d.get(c)?.generated);
      const dropped = [...s.keys()].filter(c => !d.has(c));
      if (dropped.length) warnings.push(`${t}: Spalten ${dropped.join(', ')} gibt es lokal nicht – nicht übernommen.`);
      const list = cols.map(ident).join(', ');
      // Als JSON-Text übergeben (nicht in JavaScript zerlegen): NUMERIC und große Zahlen bleiben exakt
      const r = (await src.all(`SELECT count(*)::int AS n, coalesce(json_agg(x), '[]'::json)::text AS rows FROM (SELECT ${list} FROM ${ident(t)}) x`))[0];
      const override = cols.some(c => d.get(c)?.identityAlways) ? ' OVERRIDING SYSTEM VALUE' : '';
      if (r.n) await q.run(`INSERT INTO ${ident(t)} (${list})${override} SELECT ${list} FROM jsonb_populate_recordset(NULL::${ident(t)}, $1::jsonb)`, r.rows);
      tables[t] = r.n;
    }

    // Zähler (serial/identity) hinter den höchsten übernommenen Wert setzen
    const seqs = await q.all(`SELECT c.table_name AS t, c.column_name AS c, pg_get_serial_sequence(quote_ident(c.table_name), c.column_name) AS s
      FROM information_schema.columns c WHERE c.table_schema = 'public'
        AND pg_get_serial_sequence(quote_ident(c.table_name), c.column_name) IS NOT NULL`);
    for (const r of seqs) {
      await q.one(`SELECT setval($1, coalesce((SELECT max(${ident(r.c)}) FROM ${ident(r.t)}), 0) + 1, false)`, r.s);
    }
  });
  return { tables, warnings };
}

/* ---------------------------------------------------------------------
   2. Dateischlüssel der Medien
   --------------------------------------------------------------------- */
const KEY_RE = /^[a-z0-9][a-z0-9/_.-]{2,200}$/;
/** Alle Schlüssel aus storage_key und den Varianten (z. B. Web/Ultra) – nur aus der LOKALEN Kopie gelesen */
export async function assetKeys() {
  const out = new Set();
  /** @param {unknown} v */
  const walk = v => {
    if (typeof v === 'string') { if (KEY_RE.test(v) && v.includes('/') && /\.[a-z0-9]{2,5}$/.test(v) && !v.includes('..')) out.add(v); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  for (const r of await q.all('SELECT storage_key, variants FROM assets')) { walk(r.storage_key); walk(r.variants); }
  return [...out].sort();
}
