/* =====================================================================
   SCHÄFER Konfigurator Live – Datenbank-Treiber (PostgreSQL: Supabase, Neon, eigener Server)
   ---------------------------------------------------------------------
   Inhalt
     1. Verbindung: Postgres über DATABASE_URL (TLS mit Zertifikatsprüfung) oder lokal PGlite
     2. Einheitliche Abfragefunktionen  q.all / q.one / q.run / tx
     3. Migrationen: Dateien supabase/migrations/NNNN_name.sql in Reihenfolge, unter Sperre;
        Erkennung und verlustfreies Upgrade der ersten Live-Datenbank (Schema „v1“)
     4. Fehlercodes der Datenbankfunktionen (SKxxx) → verständliche HttpError-Meldungen

   Architekturregel: Nur der Service-Layer (server/lib/data/) verwendet q und tx. Schnittstellen
   (server/api/) und Oberfläche greifen nie direkt auf die Datenbank zu (siehe AGENTS.md;
   geprüft von tests/architecture.test.mjs).

   Sicherheit
   • Ausschließlich parametrisierte Abfragen ($1, $2 …) – keine Werte im SQL-Text.
   • Cloud-Verbindung nur verschlüsselt mit Zertifikatsprüfung. Supabase signiert mit einer
     eigenen Zertifizierungsstelle: deren Zertifikat steht in DATABASE_CA_CERT.
   • Migrationen laufen in einer Transaktion unter pg_advisory_xact_lock – parallel startende
     Instanzen ändern das Schema nie doppelt.
   • Lokal und in Tests läuft dieselbe SQL-Sprache in PGlite (Postgres als WebAssembly).

   Verfügbarkeit
   • Fehler einer ruhenden Verbindung (z. B. Neustart/Wartung bei Supabase) werden abgefangen und
     protokolliert – ohne Fehlerbehandlung würde Node die ganze Server-Instanz beenden.
   • Scheitert schon der Verbindungsaufbau (Datenbank kurz weg, Verbindungslimit erreicht), wird die
     Abfrage bis zu zweimal mit kurzer Pause wiederholt. Das ist sicher, weil die Anweisung die
     Datenbank dann nie erreicht hat. Bleibt sie unerreichbar, antwortet der Server mit 503 statt 500.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { config, ROOT } from './config.js';
import { HttpError } from './http.js';

/* ---------------------------------------------------------------------
   1. Verbindung
   --------------------------------------------------------------------- */
let driver = null;          // { kind, query(sql, params), exec(sql), transaction(fn), close() }
let ready = null;           // Promise: Verbindung + Migrationen abgeschlossen

async function connectPg(url) {
  const { default: pg } = await import('pg');
  /** @type {{ attachDatabasePool?: (pool: any) => void }} */
  const { attachDatabasePool } = await import('@vercel/functions').catch(() => ({}));
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  // TLS wird hier vollständig festgelegt; ein sslmode in der Adresse würde die Zertifikatsprüfung abschwächen
  const connectionString = url.replace(/([?&])sslmode=[^&]*(&|$)/, (m, a, b) => (b ? a : '')).replace(/\?$/, '');
  const pool = new pg.Pool({
    connectionString,
    ssl: local ? false : { rejectUnauthorized: true, ...(config.databaseCaCert ? { ca: config.databaseCaCert } : {}) },
    max: Number(process.env.DB_POOL_MAX || 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    statement_timeout: 20_000,
  });
  // Ruhende Verbindung bricht ab (Wartung, Netz): nur protokollieren – der Pool baut beim nächsten Mal neu auf
  pool.on('error', err => console.error(new Date().toISOString(), 'Datenbankverbindung (ruhend) getrennt:', err.message));
  // Vercel Fluid Compute: ungenutzte Verbindungen vor dem Einfrieren der Instanz sauber schließen
  if (attachDatabasePool && config.stage !== 'lokal' && config.stage !== 'test') attachDatabasePool(pool);
  const wrap = c => ({ query: (s, p) => c.query(s, p), exec: s => c.query(s) });
  return {
    kind: 'postgres',
    query: (s, p) => withConnectRetry(() => pool.query(s, p)),
    exec: s => withConnectRetry(() => pool.query(s)),
    async transaction(fn) {
      const client = await withConnectRetry(() => pool.connect());
      try {
        await client.query('BEGIN');
        const r = await fn(wrap(client));
        await client.query('COMMIT');
        return r;
      } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
      finally { client.release(); }
    },
    close: () => pool.end(),
  };
}

/* Verbindungsaufbau gescheitert = Anweisung hat die Datenbank nie erreicht → Wiederholen ist sicher */
// Bewusst ohne ECONNRESET/08006: Diese können auch mitten in einer Anweisung auftreten (dann nie wiederholen)
const CONNECT_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', '57P03', '53300', '08001']);
const connectFailed = e => !!e && (CONNECT_CODES.has(e.code) || /timeout exceeded when trying to connect|Connection terminated due to connection timeout/i.test(String(e.message)));
/** Fehler, bei denen die Datenbank (noch) nicht erreichbar ist – Antwort 503 mit „später erneut versuchen“ */
export const dbUnavailable = e => connectFailed(e) || ['57P01', '57P02', '08003', '08004', '08006', 'ECONNRESET', 'ETIMEDOUT'].includes(e && e.code) || /Connection terminated unexpectedly/i.test(String(e && e.message));
async function withConnectRetry(fn, tries = 3) {
  for (let i = 1; ; i++) {
    try { return await fn(); }
    catch (e) {
      if (i >= tries || !connectFailed(e)) throw e;
      await new Promise(r => setTimeout(r, 250 * i + Math.floor(Math.random() * 250)));
    }
  }
}

async function connectPglite(dir) {
  // Variabler Modulname: PGlite ist nur für lokal/Test installiert und wird nicht in die Vercel-Funktion gepackt
  const mod = '@electric-sql/pglite';
  const { PGlite } = await import(mod);
  if (dir !== 'memory://') fs.mkdirSync(dir, { recursive: true });
  const pg = await PGlite.create(dir === 'memory://' ? undefined : dir);
  const norm = r => ({ rows: r.rows, rowCount: r.affectedRows ?? r.rows.length });
  const wrap = c => ({ query: async (s, p) => norm(await c.query(s, p)), exec: async s => { await c.exec(s); return { rows: [], rowCount: 0 }; } });
  return {
    kind: 'pglite',
    ...wrap(pg),
    transaction: fn => pg.transaction(t => fn(wrap(t))),
    close: () => pg.close(),
  };
}

/** Verbindung herstellen und Schema aktualisieren (einmal je Prozess) */
export function openDb({ url = config.databaseUrl, dir = config.localDbDir } = {}) {
  if (!ready) {
    ready = (async () => {
      driver = url ? await connectPg(url) : await connectPglite(dir);
      await migrate();
      return driver;
    })().catch(err => { ready = null; driver = null; throw err; });
  }
  return ready;
}
export async function closeDb() { if (driver) await driver.close(); driver = null; ready = null; }
export const dbKind = () => (driver ? driver.kind : null);

/* ---------------------------------------------------------------------
   2. Abfragen
   --------------------------------------------------------------------- */
// Innerhalb von tx() zeigt die Abfrage auf die Transaktion, sonst auf die Verbindung
const txStore = new AsyncLocalStorage();
async function run(sql, params = []) {
  if (!driver) await openDb();
  const t = txStore.getStore();
  try { return await (t || driver).query(sql, params); }
  catch (e) { throw translateDbError(e); }
}
export const q = {
  /** alle Zeilen */
  all: async (sql, ...params) => (await run(sql, params)).rows,
  /** erste Zeile oder null */
  one: async (sql, ...params) => (await run(sql, params)).rows[0] || null,
  /** Befehl ohne Ergebnis; liefert Anzahl betroffener Zeilen */
  run: async (sql, ...params) => (await run(sql, params)).rowCount,
  /** mehrere Anweisungen ohne Parameter (nur für Seed/Wartung) */
  script: async sql => { if (!driver) await openDb(); const t = txStore.getStore(); try { await (t || driver).exec(sql); } catch (e) { throw translateDbError(e); } },
};
/** Transaktion: alles oder nichts. Verschachtelte Aufrufe laufen in der äußeren Transaktion mit. */
export async function tx(fn) {
  if (!driver) await openDb();
  if (txStore.getStore()) return fn();
  return driver.transaction(t => txStore.run(t, fn));
}

/* ---------------------------------------------------------------------
   3. Migrationen
   --------------------------------------------------------------------- */
export const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
export const LEGACY_V1_SQL = path.join(ROOT, 'supabase', 'legacy', 'live_v1_to_0001.sql');

/** Migrationsdateien in Reihenfolge: [{ version: '0001', name: 'initial_schema', file }] */
export function migrationFiles() {
  return fs.readdirSync(MIGRATIONS_DIR).filter(f => /^\d{4}_[a-z0-9_]+\.sql$/.test(f)).sort()
    .map(f => ({ version: f.slice(0, 4), name: f.slice(5, -4), file: path.join(MIGRATIONS_DIR, f) }));
}
export const schemaVersion = () => migrationFiles().at(-1)?.version || '0000';

async function migrate() {
  await driver.transaction(async t => {
    // Sperre gegen gleichzeitige Migrationen mehrerer Instanzen (Schlüssel: beliebige feste Zahl)
    if (driver.kind === 'postgres') await t.query('SELECT pg_advisory_xact_lock(4711002)');
    const exists = async name => !!(await t.query('SELECT to_regclass($1) AS r', [name])).rows[0].r;
    if (!(await exists('public.schema_migrations')) && await exists('public.meta') && await exists('public.staff')) {
      // Erste Live-Datenbank (staff, configurations …): verlustfreies Upgrade in derselben Transaktion
      const { upgradeLegacyV1 } = await import('./data/legacyUpgrade.js');
      await txStore.run(t, () => upgradeLegacyV1({
        schemaSql: fs.readFileSync(migrationFiles()[0].file, 'utf8'),
        legacySql: fs.readFileSync(LEGACY_V1_SQL, 'utf8'),
      }));
    }
    const done = await exists('public.schema_migrations')
      ? new Set((await t.query('SELECT version FROM schema_migrations')).rows.map(r => r.version)) : new Set();
    for (const m of migrationFiles()) {
      if (done.has(m.version)) continue;
      await t.exec(fs.readFileSync(m.file, 'utf8'));
      if (!(await t.query('SELECT 1 FROM schema_migrations WHERE version = $1', [m.version])).rows.length) {
        throw new Error(`Migration ${m.version}_${m.name}.sql hat sich nicht in schema_migrations eingetragen (letzte Anweisung der Datei fehlt).`);
      }
    }
  });
}

/* ---------------------------------------------------------------------
   4. Fehlercodes der Datenbankfunktionen
   SK400 Eingabe ungültig · SK403 Schreibschutz · SK404 nicht gefunden · SK409 Version veraltet · SK423 abgeschlossen
   --------------------------------------------------------------------- */
const DB_ERRORS = {
  SK400: { status: 400, code: 'eingabe', hinweis: 'Bitte die Eingaben prüfen.' },
  SK403: { status: 403, code: 'schreibschutz', hinweis: '' },
  SK404: { status: 404, code: 'nicht_gefunden', hinweis: 'Bitte die Liste neu laden.' },
  SK409: { status: 409, code: 'veraltet', hinweis: 'Ihre Änderung wurde NICHT gespeichert, damit nichts überschrieben wird. Bitte neu laden und die Änderung erneut eintragen.' },
  SK423: { status: 409, code: 'abgeschlossen', hinweis: 'Für Änderungen bitte eine Kopie anlegen. So bleibt das Angebot nachvollziehbar.' },
};
function translateDbError(e) {
  const m = e && typeof e.code === 'string' ? DB_ERRORS[e.code] : null;
  if (!m) return e;
  const err = new HttpError(m.status, e.message, { hinweis: e.hint || m.hinweis, code: m.code, details: e.detail ? { von: e.detail } : undefined });
  err.cause = e;
  return err;
}
