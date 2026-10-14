/* =====================================================================
   SCHÄFER Konfigurator Live – Datenbank (PostgreSQL)
   ---------------------------------------------------------------------
   Inhalt
     1. Verbindung: Postgres über DATABASE_URL (Vercel/Neon) oder lokal PGlite
     2. Einheitliche Abfragefunktionen  q.all / q.one / q.run / tx
     3. Schema und Migrationen (versioniert, additiv, mit Sperre)
     4. Hilfen: Zähler, Protokoll (Audit), Einstellungen

   Sicherheit
   • Ausschließlich parametrisierte Abfragen ($1, $2 …) – keine Werte werden
     in SQL-Text eingesetzt (Schutz vor SQL-Injection).
   • Verbindung zur Cloud-Datenbank nur verschlüsselt (TLS, sslmode=require).
   • Migrationen laufen unter einer Datenbanksperre (pg_advisory_xact_lock),
     damit parallel startende Server-Instanzen das Schema nicht doppelt ändern.
   • Lokal und in Tests läuft dieselbe SQL-Sprache in PGlite (Postgres als
     WebAssembly) – was lokal funktioniert, funktioniert auch in Produktion.
   ===================================================================== */
import { AsyncLocalStorage } from 'node:async_hooks';
import { config } from './config.js';

/* ---------------------------------------------------------------------
   1. Verbindung
   --------------------------------------------------------------------- */
let driver = null;          // { query(sql, params) → {rows, rowCount}, transaction(fn), close() }
let ready = null;           // Promise: Verbindung + Migrationen abgeschlossen

async function connectPg(url) {
  const { default: pg } = await import('pg');
  const { attachDatabasePool } = await import('@vercel/functions').catch(() => ({}));
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const pool = new pg.Pool({
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: true },
    max: Number(process.env.DB_POOL_MAX || 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    statement_timeout: 20_000,
  });
  // Vercel Fluid Compute: ungenutzte Verbindungen vor dem Einfrieren der Instanz sauber schließen
  if (attachDatabasePool && config.stage !== 'lokal' && config.stage !== 'test') attachDatabasePool(pool);
  return {
    kind: 'postgres',
    query: (sql, params) => pool.query(sql, params),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const r = await fn({ query: (s, p) => client.query(s, p) });
        await client.query('COMMIT');
        return r;
      } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
      finally { client.release(); }
    },
    close: () => pool.end(),
  };
}

async function connectPglite(dir) {
  // Variabler Modulname: PGlite ist nur für lokal/Test installiert und wird nicht in die Vercel-Funktion gepackt
  const mod = '@electric-sql/pglite';
  const { PGlite } = await import(mod);
  const { default: fs } = await import('node:fs');
  if (dir !== 'memory://') fs.mkdirSync(dir, { recursive: true });
  const pg = await PGlite.create(dir === 'memory://' ? undefined : dir);
  const norm = r => ({ rows: r.rows, rowCount: r.affectedRows ?? r.rows.length });
  return {
    kind: 'pglite',
    query: async (sql, params) => norm(await pg.query(sql, params)),
    transaction: fn => pg.transaction(tx => fn({ query: async (s, p) => norm(await tx.query(s, p)) })),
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
// Innerhalb von tx() zeigt „current“ auf die Transaktion, sonst auf die Verbindung
const txStore = new AsyncLocalStorage();
const exec = async (sql, params = []) => {
  if (!driver) await openDb();
  const t = txStore.getStore();
  return (t || driver).query(sql, params);
};
export const q = {
  /** alle Zeilen */
  all: async (sql, ...params) => (await exec(sql, params)).rows,
  /** erste Zeile oder null */
  one: async (sql, ...params) => (await exec(sql, params)).rows[0] || null,
  /** Befehl ohne Ergebnis; liefert Anzahl betroffener Zeilen */
  run: async (sql, ...params) => (await exec(sql, params)).rowCount,
};
/** Transaktion: alles oder nichts. Verschachtelte Aufrufe laufen in der äußeren Transaktion mit. */
export async function tx(fn) {
  if (!driver) await openDb();
  if (txStore.getStore()) return fn();
  return driver.transaction(t => txStore.run(t, fn));
}
export const now = () => new Date().toISOString();

/* ---------------------------------------------------------------------
   3. Schema und Migrationen
   Jede Migration ist ein Block SQL. Bereits ausgeführte Blöcke werden nie
   geändert; neue Anforderungen kommen als neuer Block ans Ende.
   --------------------------------------------------------------------- */
const MIGRATIONS = [
  /* 1 – Grundschema */
  `CREATE TABLE IF NOT EXISTS meta (key text PRIMARY KEY, value text NOT NULL);

   -- Mitarbeiterinnen und Mitarbeiter (Vertrieb, Produktmanagement, Verwaltung)
   CREATE TABLE staff (
     id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
     email text NOT NULL UNIQUE CHECK (email = lower(email)),
     name text NOT NULL,
     phone text NOT NULL DEFAULT '',
     role text NOT NULL DEFAULT 'vertrieb' CHECK (role IN ('admin','produkt','vertrieb')),
     status text NOT NULL DEFAULT 'wartet' CHECK (status IN ('wartet','aktiv','gesperrt')),
     pw text NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     approved_at timestamptz, approved_by integer REFERENCES staff(id) ON DELETE SET NULL,
     last_login timestamptz, pw_changed_at timestamptz);

   -- Kunden (Firma + Ansprechperson). Ein Login ist optional (Einladung oder Selbstregistrierung).
   CREATE TABLE customers (
     id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
     kundennummer text UNIQUE,
     firma text NOT NULL,
     ansprechpartner text NOT NULL DEFAULT '',
     email text UNIQUE CHECK (email IS NULL OR email = lower(email)),
     telefon text NOT NULL DEFAULT '', strasse text NOT NULL DEFAULT '', plz text NOT NULL DEFAULT '', ort text NOT NULL DEFAULT '', land text NOT NULL DEFAULT 'DE',
     rabatt double precision NOT NULL DEFAULT 0 CHECK (rabatt >= 0 AND rabatt <= 60),
     notiz text NOT NULL DEFAULT '',
     owner_id integer REFERENCES staff(id) ON DELETE SET NULL,
     pw text,
     login_status text NOT NULL DEFAULT 'ohne' CHECK (login_status IN ('ohne','eingeladen','aktiv','gesperrt')),
     source text NOT NULL DEFAULT 'vertrieb' CHECK (source IN ('vertrieb','selbst')),
     created_at timestamptz NOT NULL DEFAULT now(), created_by integer REFERENCES staff(id) ON DELETE SET NULL,
     last_login timestamptz);
   CREATE INDEX ix_customers_owner ON customers(owner_id);

   -- Sitzungen: in der Datenbank steht nur der SHA-256-Hash des Cookie-Werts
   CREATE TABLE sessions (
     id_hash text PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('staff','kunde')), subject_id integer NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, ip text NOT NULL DEFAULT '', ua text NOT NULL DEFAULT '');
   CREATE INDEX ix_sessions_subject ON sessions(kind, subject_id);

   -- Einmal-Links (Einladung, Passwort neu setzen): nur Hash gespeichert, begrenzte Gültigkeit
   CREATE TABLE tokens (
     hash text PRIMARY KEY, purpose text NOT NULL CHECK (purpose IN ('einladung','passwort')), kind text NOT NULL CHECK (kind IN ('staff','kunde')),
     subject_id integer NOT NULL, config_id text, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
     used_at timestamptz, created_by integer REFERENCES staff(id) ON DELETE SET NULL);

   -- Schutz vor Durchprobieren (Anmeldung, Zugangsschutz) – instanzübergreifend in der Datenbank
   CREATE TABLE throttle (key text PRIMARY KEY, fails integer NOT NULL DEFAULT 0, first_at timestamptz NOT NULL DEFAULT now(), locked_until timestamptz);

   -- Produkte mit Arbeitsstand (Entwurf) und freigegebenen Versionen
   CREATE TABLE products (
     id text PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
     name text NOT NULL, sort integer NOT NULL DEFAULT 100,
     status text NOT NULL DEFAULT 'entwurf' CHECK (status IN ('entwurf','live','archiviert')),
     draft jsonb, draft_revision integer NOT NULL DEFAULT 0, draft_updated_at timestamptz, draft_updated_by text,
     published_version integer,
     created_at timestamptz NOT NULL DEFAULT now(), created_by text NOT NULL DEFAULT '');
   CREATE TABLE product_versions (
     product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE, version integer NOT NULL,
     definition jsonb NOT NULL, published_at timestamptz NOT NULL DEFAULT now(), published_by text NOT NULL DEFAULT '', note text NOT NULL DEFAULT '',
     PRIMARY KEY (product_id, version));

   -- Konfigurationen: gehören einem Kunden und/oder einer betreuenden Person aus dem Vertrieb
   CREATE TABLE configurations (
     id text PRIMARY KEY, nummer text NOT NULL DEFAULT '',
     product_id text NOT NULL REFERENCES products(id), product_version integer,
     title text NOT NULL DEFAULT '', vals jsonb NOT NULL, quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 9999),
     summary jsonb NOT NULL,
     customer_id integer REFERENCES customers(id) ON DELETE SET NULL,
     owner_id integer REFERENCES staff(id) ON DELETE SET NULL,
     shared boolean NOT NULL DEFAULT false,
     status text NOT NULL DEFAULT 'entwurf',
     kommentar text NOT NULL DEFAULT '', kontakt jsonb, thumb text,
     revision integer NOT NULL DEFAULT 1,
     source text NOT NULL DEFAULT 'kunde' CHECK (source IN ('kunde','vertrieb','gast')),
     created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), updated_by text NOT NULL DEFAULT '',
     submitted_at timestamptz);
   CREATE INDEX ix_conf_customer ON configurations(customer_id);
   CREATE INDEX ix_conf_owner ON configurations(owner_id);
   CREATE INDEX ix_conf_status ON configurations(status);

   -- Verlauf je Konfiguration (Nachrichten, Statuswechsel, Änderungen); intern = nur für Mitarbeiter sichtbar
   CREATE TABLE config_events (
     id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
     config_id text NOT NULL REFERENCES configurations(id) ON DELETE CASCADE,
     at timestamptz NOT NULL DEFAULT now(), actor_kind text NOT NULL, actor_id integer, actor_name text NOT NULL DEFAULT '',
     type text NOT NULL, text text NOT NULL DEFAULT '', intern boolean NOT NULL DEFAULT false);
   CREATE INDEX ix_events_conf ON config_events(config_id);

   -- Endproduktnummern: einmal vergeben, immer gleich (über die kanonische Auswahl)
   CREATE TABLE product_numbers (
     nummer text PRIMARY KEY, product_id text NOT NULL, canonical text NOT NULL, base text NOT NULL DEFAULT '', type_key text NOT NULL DEFAULT '',
     created_at timestamptz NOT NULL DEFAULT now());
   CREATE INDEX ix_numbers_identity ON product_numbers(product_id, canonical);

   -- Hochgeladene Dateien (Bilder, 3D-Modelle) mit optimierten Varianten
   CREATE TABLE assets (
     id text PRIMARY KEY, name text NOT NULL, mime text NOT NULL, size bigint NOT NULL, sha256 text NOT NULL,
     kind text NOT NULL CHECK (kind IN ('bild','modell')), storage_key text NOT NULL,
     variants jsonb NOT NULL DEFAULT '{}'::jsonb, report jsonb, product_id text,
     created_at timestamptz NOT NULL DEFAULT now(), created_by text NOT NULL DEFAULT '');
   CREATE INDEX ix_assets_sha ON assets(sha256);

   -- Protokoll sicherheits- und geschäftsrelevanter Aktionen
   CREATE TABLE audit (
     id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(),
     actor text NOT NULL DEFAULT '', action text NOT NULL, object text NOT NULL DEFAULT '', details jsonb, ip text NOT NULL DEFAULT '');

   CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL);
   CREATE TABLE counters (name text PRIMARY KEY, value integer NOT NULL);`,

  /* 2 – Einmal-Zugangscodes für die Entwicklungsphase (Vorschau für Externe, z. B. 1 Stunde) */
  `-- Nur der SHA-256-Hash des Codes wird gespeichert; der Code selbst wird genau einmal beim Anlegen angezeigt
   CREATE TABLE access_codes (
     id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
     hash text NOT NULL UNIQUE, hint text NOT NULL DEFAULT '',
     label text NOT NULL DEFAULT '', notiz text NOT NULL DEFAULT '',
     minutes integer NOT NULL DEFAULT 60 CHECK (minutes BETWEEN 5 AND 1440),
     redeem_until timestamptz NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(), created_by integer REFERENCES staff(id) ON DELETE SET NULL,
     used_at timestamptz, used_ip text NOT NULL DEFAULT '', used_ua text NOT NULL DEFAULT '', access_until timestamptz,
     revoked_at timestamptz, revoked_by integer REFERENCES staff(id) ON DELETE SET NULL);
   -- Konten, die während eines Code-Zugangs angelegt wurden, merken sich den Code (Verwaltung sieht die Herkunft)
   ALTER TABLE customers ADD COLUMN access_code_id integer REFERENCES access_codes(id) ON DELETE SET NULL;
   ALTER TABLE staff ADD COLUMN access_code_id integer REFERENCES access_codes(id) ON DELETE SET NULL;
   CREATE INDEX ix_customers_code ON customers(access_code_id);
   CREATE INDEX ix_staff_code ON staff(access_code_id);`,
];

async function migrate() {
  await driver.transaction(async t => {
    // Sperre gegen gleichzeitige Migrationen mehrerer Instanzen (Schlüssel: beliebige feste Zahl)
    if (driver.kind === 'postgres') await t.query('SELECT pg_advisory_xact_lock(4711002)');
    await t.query('CREATE TABLE IF NOT EXISTS meta (key text PRIMARY KEY, value text NOT NULL)');
    const row = (await t.query("SELECT value FROM meta WHERE key = 'schema'")).rows[0];
    const current = Number(row ? row.value : 0);
    for (let v = current; v < MIGRATIONS.length; v++) {
      for (const stmt of splitSql(MIGRATIONS[v])) await t.query(stmt);
      await t.query("INSERT INTO meta(key, value) VALUES('schema', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [String(v + 1)]);
    }
  });
}
/** SQL-Block in einzelne Anweisungen teilen (Kommentare entfernen; keine Semikolons in Zeichenketten verwenden) */
function splitSql(block) {
  return block.split('\n').map(l => l.replace(/--.*$/, '')).join('\n').split(';').map(s => s.trim()).filter(Boolean);
}
export const SCHEMA_VERSION = MIGRATIONS.length;

/* ---------------------------------------------------------------------
   4. Hilfen
   --------------------------------------------------------------------- */
/** Fortlaufender Zähler (z. B. Konfigurationsnummern) – atomar, auch bei parallelen Anfragen */
export async function nextCounter(name) {
  const r = await q.one('INSERT INTO counters(name, value) VALUES($1, 1) ON CONFLICT (name) DO UPDATE SET value = counters.value + 1 RETURNING value', name);
  return r.value;
}
/** Protokolleintrag (wer hat wann was getan) */
export async function audit(actor, action, object = '', details = null, ip = '') {
  await q.run('INSERT INTO audit(actor, action, object, details, ip) VALUES($1,$2,$3,$4,$5)', String(actor || ''), action, String(object || ''), details ? JSON.stringify(details) : null, String(ip || '').slice(0, 64));
}
export async function getSetting(key, fallback = null) { const r = await q.one('SELECT value FROM settings WHERE key = $1', key); return r ? r.value : fallback; }
export async function setSetting(key, value) { await q.run('INSERT INTO settings(key, value) VALUES($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', key, JSON.stringify(value)); }
