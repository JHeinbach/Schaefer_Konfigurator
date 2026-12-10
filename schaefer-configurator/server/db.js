/* =====================================================================
   Datenbank: PostgreSQL (DATABASE_URL) oder eingebaut im Ordner DATEN (PGlite – echtes PostgreSQL ohne eigenen Dienst)
   Inhalt: dbOeffnen() · dbSchliessen() · q.eine / q.alle / q.tun · tx(fn) (alles oder nichts) · protokoll()
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { einstellungen as E, ROOT } from './einstellungen.js';

/** @type {any} */ let treiber = null;
const laufend = new AsyncLocalStorage();
export async function dbOeffnen() {
  if (E.datenbank) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: E.datenbank, max: 10 });
    treiber = { query: (s, p) => pool.query(s, p), exec: s => pool.query(s), ende: () => pool.end(),
      async transaktion(fn) { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn({ query: (s, p) => c.query(s, p) }); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); } } };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (!E.imSpeicher) fs.mkdirSync(E.daten, { recursive: true });
    const db = await PGlite.create(E.imSpeicher ? 'memory://' : path.join(E.daten, 'datenbank'));
    treiber = { query: (s, p) => db.query(s, p), exec: s => db.exec(s), ende: () => db.close(), transaktion: fn => db.transaction(t => fn({ query: (s, p) => t.query(s, p) })) };
  }
  await treiber.exec(fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8'));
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
