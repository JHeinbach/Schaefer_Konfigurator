/* Datenbank (SQLite, in Node.js eingebaut). Für den Produktivbetrieb ist die Datenschicht so gekapselt,
   dass sie gegen PostgreSQL/MS SQL getauscht werden kann (siehe docs/TECHNIK.md, Abschnitt Datenbank). */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

let db = null;

const SCHEMA = [
  // Version 1
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
   CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL, email TEXT,
     role TEXT NOT NULL DEFAULT 'vertrieb', pw TEXT NOT NULL, must_change INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
     prefs TEXT, created_at TEXT NOT NULL, last_login TEXT);
   CREATE TABLE IF NOT EXISTS customers (
     id INTEGER PRIMARY KEY AUTOINCREMENT, kundennummer TEXT UNIQUE NOT NULL, firma TEXT NOT NULL, ansprechpartner TEXT, email TEXT, telefon TEXT,
     strasse TEXT, plz TEXT, ort TEXT, land TEXT DEFAULT 'DE', rabatt REAL NOT NULL DEFAULT 0, preisgruppe TEXT, notiz TEXT, betreuer_id INTEGER,
     pw TEXT, must_change INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, created_by TEXT, last_login TEXT);
   CREATE TABLE IF NOT EXISTS sessions (
     token TEXT PRIMARY KEY, kind TEXT NOT NULL, subject_id INTEGER NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, ip TEXT, ua TEXT);
   CREATE TABLE IF NOT EXISTS products (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, family TEXT, sort INTEGER NOT NULL DEFAULT 100, status TEXT NOT NULL DEFAULT 'entwurf',
     published_version INTEGER, draft TEXT, draft_updated_at TEXT, draft_updated_by TEXT, live_from TEXT, created_at TEXT NOT NULL, created_by TEXT);
   CREATE TABLE IF NOT EXISTS product_versions (
     product_id TEXT NOT NULL, version INTEGER NOT NULL, definition TEXT NOT NULL, published_at TEXT NOT NULL, published_by TEXT, note TEXT,
     PRIMARY KEY (product_id, version));
   CREATE TABLE IF NOT EXISTS configurations (
     id TEXT PRIMARY KEY, nummer TEXT, customer_id INTEGER, product_id TEXT NOT NULL, product_version INTEGER, title TEXT, vals TEXT NOT NULL,
     quantity INTEGER NOT NULL DEFAULT 1, summary TEXT, status TEXT NOT NULL DEFAULT 'entwurf', kommentar TEXT, kontakt TEXT, intern_notiz TEXT,
     bearbeiter_id INTEGER, source TEXT NOT NULL DEFAULT 'konfigurator', thumb TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, submitted_at TEXT);
   CREATE INDEX IF NOT EXISTS ix_conf_customer ON configurations(customer_id);
   CREATE INDEX IF NOT EXISTS ix_conf_status ON configurations(status);
   CREATE TABLE IF NOT EXISTS config_events (
     id INTEGER PRIMARY KEY AUTOINCREMENT, config_id TEXT NOT NULL, at TEXT NOT NULL, actor_kind TEXT, actor_id INTEGER, actor_name TEXT,
     type TEXT NOT NULL, from_status TEXT, to_status TEXT, text TEXT, public INTEGER NOT NULL DEFAULT 1);
   CREATE INDEX IF NOT EXISTS ix_events_conf ON config_events(config_id);
   CREATE TABLE IF NOT EXISTS product_numbers (nummer TEXT PRIMARY KEY, product_id TEXT NOT NULL, canonical TEXT NOT NULL, base TEXT, type_key TEXT, created_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS assets (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, sha256 TEXT NOT NULL, kind TEXT NOT NULL, file TEXT NOT NULL,
     product_id TEXT, created_at TEXT NOT NULL, created_by TEXT);
   CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT, action TEXT NOT NULL, object TEXT, details TEXT);
   CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS imports (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, by TEXT, filename TEXT, kind TEXT, rows INTEGER, result TEXT);
   CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL);`,
  // Version 2: additive CMS migration; existing products and releases remain intact.
  `ALTER TABLE products ADD COLUMN draft_revision INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE product_draft_history (
     id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT NOT NULL, revision INTEGER NOT NULL,
     definition TEXT NOT NULL, saved_at TEXT NOT NULL, saved_by TEXT, reason TEXT NOT NULL,
     UNIQUE(product_id, revision));
   CREATE TABLE product_release_jobs (
     id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT NOT NULL, version INTEGER NOT NULL,
     publish_at TEXT NOT NULL, expire_at TEXT, state TEXT NOT NULL DEFAULT 'planned',
     created_at TEXT NOT NULL, created_by TEXT, completed_at TEXT, error TEXT);
   CREATE INDEX ix_release_due ON product_release_jobs(state, publish_at);
   CREATE INDEX ix_draft_history ON product_draft_history(product_id, revision);`,
  // Version 3: stable identity lookup for legacy and extended configuration references.
  `CREATE INDEX IF NOT EXISTS product_number_identity ON product_numbers(product_id, canonical);`,
];

export function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  db = new DatabaseSync(path.join(dataDir, 'plattform.sqlite'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;');
  db.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);');
  const cur = Number((db.prepare("SELECT value FROM meta WHERE key='schema'").get() || {}).value || 0);
  for (let v = cur; v < SCHEMA.length; v++) {
    db.exec('BEGIN');
    try { db.exec(SCHEMA[v]); db.prepare("INSERT OR REPLACE INTO meta(key, value) VALUES('schema', ?)").run(String(v + 1)); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  return db;
}
export const getDb = () => db;
export const now = () => new Date().toISOString();

export const q = {
  get: (sql, ...p) => db.prepare(sql).get(...p) || null,
  all: (sql, ...p) => db.prepare(sql).all(...p),
  run: (sql, ...p) => db.prepare(sql).run(...p),
};
let txDepth = 0;
/** Transaktion; verschachtelte Aufrufe laufen als Sicherungspunkt (SAVEPOINT) */
export function tx(fn) {
  const sp = `sp${txDepth}`;
  db.exec(txDepth === 0 ? 'BEGIN' : `SAVEPOINT ${sp}`);
  txDepth++;
  try {
    const r = fn();
    txDepth--; db.exec(txDepth === 0 ? 'COMMIT' : `RELEASE ${sp}`);
    return r;
  } catch (e) {
    txDepth--; db.exec(txDepth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${sp}; RELEASE ${sp}`);
    throw e;
  }
}
export const parse = (s, fb = null) => { if (s === null || s === undefined) return fb; try { return JSON.parse(s); } catch { return fb; } };

export function nextCounter(name) {
  return tx(() => {
    const row = q.get('SELECT value FROM counters WHERE name = ?', name);
    const v = (row ? row.value : 0) + 1;
    q.run('INSERT OR REPLACE INTO counters(name, value) VALUES(?, ?)', name, v);
    return v;
  });
}

export function audit(actor, action, object, details) {
  q.run('INSERT INTO audit(at, actor, action, object, details) VALUES(?,?,?,?,?)', now(), actor || '', action, object || '', details ? JSON.stringify(details) : null);
}

export function getSetting(key, fallback = null) { const r = q.get('SELECT value FROM settings WHERE key = ?', key); return r ? parse(r.value, fallback) : fallback; }
export function setSetting(key, value) { q.run('INSERT OR REPLACE INTO settings(key, value) VALUES(?, ?)', key, JSON.stringify(value)); }
