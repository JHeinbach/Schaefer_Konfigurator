// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Systemdienste (Protokoll, Einstellungen, Status)
   ---------------------------------------------------------------------
   Inhalt
     1. audit(): Protokolleintrag (wer hat wann was getan) → audit_log
     2. auditList(): Protokoll durchsuchen (Mitarbeiterbereich, nur Verwaltung)
     3. getSetting/setSetting: einfache Schlüssel-Wert-Einstellungen
     4. databaseStatus(): Schema-Version und Produktanzahl (npm run migrate, Statusseite)
   ===================================================================== */
import { q } from '../db.js';

/* 1. Protokoll */
/**
 * @param {string | null | undefined} actor
 * @param {string} action
 * @param {string} [object]
 * @param {Record<string, unknown> | null} [details]
 * @param {string} [ip]
 */
export async function audit(actor, action, object = '', details = null, ip = '') {
  await q.run('INSERT INTO audit_log(actor, action, object, details, ip) VALUES($1,$2,$3,$4,$5)',
    String(actor || ''), action, String(object || ''), details ? JSON.stringify(details) : null, String(ip || '').slice(0, 64));
}

/* 2. Protokoll durchsuchen */
/** @param {string} search */
export async function auditList(search) {
  const s = '%' + String(search || '').slice(0, 80).replace(/[%_\\]/g, '\\$&') + '%';
  const rows = await q.all('SELECT id, at, actor, action, object, details, ip FROM audit_log WHERE actor ILIKE $1 OR action ILIKE $1 OR object ILIKE $1 ORDER BY id DESC LIMIT 500', s);
  return rows.map(r => ({ ...r, id: Number(r.id) }));
}

/* 3. Einstellungen */
/** @template T @param {string} key @param {T} fallback @returns {Promise<T>} */
export async function getSetting(key, fallback) { const r = await q.one('SELECT value FROM settings WHERE key = $1', key); return r ? r.value : fallback; }
/** @param {string} key @param {unknown} value */
export async function setSetting(key, value) { await q.run('INSERT INTO settings(key, value) VALUES($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', key, JSON.stringify(value)); }

/* 4. Status */
export async function databaseStatus() {
  const v = await q.one('SELECT max(version) AS v FROM schema_migrations');
  const n = await q.one('SELECT count(*)::int AS products, count(*) FILTER (WHERE status = $1)::int AS live FROM products', 'LIVE');
  const c = await q.one('SELECT count(*)::int AS n FROM components');
  return { schema: v ? v.v : null, products: n.products, live: n.live, components: c.n };
}
