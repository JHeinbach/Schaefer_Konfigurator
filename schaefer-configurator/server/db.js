/* =====================================================================
   Datenbank: PostgreSQL (DATABASE_URL) oder eingebaut im Ordner DATEN (PGlite – echtes PostgreSQL ohne eigenen Dienst)
   Inhalt: dbOeffnen() · dbSchliessen() · q.eine / q.alle / q.tun · tx(fn) (alles oder nichts) · protokoll()
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { einstellungen as E, ROOT } from './einstellungen.js';

/** @type {any} */ let treiber = null;
// Laufende Transaktion je Aufrufkette: q.… innerhalb von tx(fn) nutzt automatisch dieselbe Verbindung
const laufend = new AsyncLocalStorage();
export async function dbOeffnen() {
  if (E.datenbank) {
    const { default: pg } = await import('pg');
    // Verschlüsselung setzt der Server selbst: lokal ohne, sonst mit Zertifikatsprüfung (für Supabase mit dessen mitgeliefertem
    // Stammzertifikat in server/zertifikate/). Ein ?sslmode= am Ende der Adresse wird deshalb entfernt.
    const nah = /@(localhost|127\.0\.0\.1)[:/]/.test(E.datenbank), supabase = /\.supabase\.com[:/]/.test(E.datenbank);
    const pool = new pg.Pool({ connectionString: E.datenbank.replace(/\?sslmode=[^&]*$/, ''), max: E.vercel ? 4 : 10, idleTimeoutMillis: 10000, ssl: nah ? false : { rejectUnauthorized: true, ...(supabase ? { ca: fs.readFileSync(path.join(ROOT, 'server', 'zertifikate', 'supabase-root-2021-ca.pem'), 'utf8') } : {}) } });
    pool.on('error', e => console.error('Datenbankverbindung', e.message));
    if (E.vercel) (await import('@vercel/functions')).attachDatabasePool(pool);   // Vercel schließt freie Verbindungen, bevor die Instanz einfriert
    treiber = { query: (s, p) => pool.query(s, p), ende: () => pool.end(),
      async transaktion(fn) { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn({ query: (s, p) => c.query(s, p), exec: s => c.query(s) }); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); } } };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (!E.imSpeicher) fs.mkdirSync(E.daten, { recursive: true });
    const db = await PGlite.create(E.imSpeicher ? 'memory://' : path.join(E.daten, 'datenbank'));
    treiber = { query: (s, p) => db.query(s, p), ende: () => db.close(), transaktion: fn => db.transaction(t => fn({ query: (s, p) => t.query(s, p), exec: s => t.exec(s) })) };
  }
  await schemaAnwenden();
}
/** schema.sql nur ausführen, wenn es sich geändert hat – auf Vercel starten viele Instanzen, auch gleichzeitig (deshalb die Sperre) */
async function schemaAnwenden() {
  const sql = fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8'), stand = crypto.createHash('sha256').update(sql).digest('hex');
  const aktuell = async () => (await q.eine("SELECT to_regclass('werte') IS NOT NULL AS da")).da && (await q.eine("SELECT wert FROM werte WHERE name = 'schema'"))?.wert === stand;
  if (await aktuell()) return;
  await tx(async () => {
    // Sperre bis zum Ende der Transaktion (beliebige feste Nummer); wer danach kommt, sieht das fertige Schema und tut nichts
    if (E.datenbank) { await q.eine('SELECT pg_advisory_xact_lock(4711003)'); if (await aktuell()) return; }
    await /** @type {any} */ (laufend.getStore()).exec(sql);
    await q.tun("INSERT INTO werte(name, wert) VALUES('schema', $1::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert", JSON.stringify(stand));
  });
}
export const dbSchliessen = () => treiber?.ende();
const ausfuehren = (sql, p) => (/** @type {any} */ (laufend.getStore()) || treiber).query(sql, p);
export const q = {
  eine: async (sql, ...p) => (await ausfuehren(sql, p)).rows[0] || null,
  alle: async (sql, ...p) => (await ausfuehren(sql, p)).rows,
  tun: async (sql, ...p) => { const r = await ausfuehren(sql, p); return r.rowCount ?? r.affectedRows ?? 0; },
};
export const tx = fn => (laufend.getStore() ? fn() : treiber.transaktion(t => laufend.run(t, fn)));
export const protokoll = (wer, was, objekt = '') => q.tun('INSERT INTO protokoll(wer, was, objekt) VALUES($1, $2, $3)', wer, was, String(objekt));
