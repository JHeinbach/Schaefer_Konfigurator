/* =====================================================================
   SCHÄFER Konfigurator Live – Schema-Dateien, Typen und Architekturregeln
   ---------------------------------------------------------------------
   Inhalt
     1. supabase/seed.sql ist aktuell (aus data/seed/products erzeugt), läuft nach 0001 fehlerfrei
        und lässt sich wiederholen, ohne etwas doppelt anzulegen
     2. server/lib/data/database.types.d.ts entspricht exakt dem Schema (Tabellen, Sichten, Spalten)
     3. Architekturregeln: SQL nur im Service-Layer; keine Datenbank-/Supabase-Zugriffe im Browser;
        jede Migration trägt sich selbst ein; Katalogdaten aktuell zur Plattform-Übernahme
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { PGlite } = await import('@electric-sql/pglite');
const db = await PGlite.create();
for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort()) await db.exec(read(`supabase/migrations/${f}`));
test.after(() => db.close());

/* 1. seed.sql */
test('supabase/seed.sql ist aktuell, läuft fehlerfrei und ist wiederholbar', async () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/db/build-seed-sql.mjs'), '--pruefen'], { stdio: 'pipe' });
  const seed = read('supabase/seed.sql');
  await db.exec(seed);
  const count = async () => (await db.query(`SELECT (SELECT count(*)::int FROM products) p, (SELECT count(*)::int FROM components) c, (SELECT count(*)::int FROM quotes) q,
    (SELECT count(*)::int FROM quote_items) i, (SELECT count(*)::int FROM customers) k, (SELECT count(*)::int FROM profiles) m`)).rows[0];
  const first = await count();
  await db.exec(seed);
  assert.deepEqual(await count(), first, 'zweites Ausführen darf nichts doppelt anlegen');
  assert.equal(first.p, fs.readdirSync(path.join(ROOT, 'data/seed/products')).filter(f => f.endsWith('.json')).length);
  assert.ok(first.q >= 8 && first.i > first.q && first.k === 5 && first.m === 5);
  const statuses = (await db.query('SELECT DISTINCT status FROM quotes ORDER BY 1')).rows.map(r => r.status);
  for (const s of ['DRAFT', 'SUBMITTED', 'VALIDATED', 'SENT', 'ACCEPTED', 'REJECTED', 'ARCHIVED']) assert.ok(statuses.includes(s), `Testdaten ohne Status ${s}`);
  const sap = (await db.query("SELECT DISTINCT sap_debitor_id FROM v_sap_quote_export WHERE sap_sync_status = 'READY_FOR_SAP'")).rows;
  assert.deepEqual(sap.map(r => r.sap_debitor_id), ['1000104']);
  // Testkonten können sich nicht anmelden (kein scrypt-Hash)
  assert.equal((await db.query("SELECT count(*)::int n FROM profiles WHERE password_hash LIKE 'scrypt$%'")).rows[0].n, 0);
  // fiktive Adressen ausschließlich unter reservierten Domains (RFC 2606)
  assert.equal((await db.query("SELECT count(*)::int n FROM customers WHERE email IS NOT NULL AND email NOT LIKE '%.example'")).rows[0].n, 0);
});

/* 2. Typen */
function parseTypes(block) {
  const out = {};
  for (const m of block.matchAll(/^ {2}(\w+): \{([\s\S]*?)\};$/gm)) {
    let body = m[2];
    while (/\{[^{}]*\}/.test(body)) body = body.replace(/\{[^{}]*\}/g, '');   // verschachtelte Objekttypen sind keine Spalten
    out[m[1]] = [...body.matchAll(/(\w+)\??:/g)].map(x => x[1]).sort();
  }
  return out;
}
test('database.types.d.ts entspricht exakt dem Schema (Tabellen, Sichten, Spalten)', async () => {
  const src = read('server/lib/data/database.types.d.ts');
  const tables = parseTypes(/export interface Tables \{([\s\S]*?)\n\}/.exec(src)[1]);
  const views = parseTypes(/export interface Views \{([\s\S]*?)\n\}/.exec(src)[1]);
  const cols = (await db.query("SELECT c.table_name, c.column_name, t.table_type FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema, table_name) WHERE c.table_schema = 'public'")).rows;
  const actual = { BASE: {}, VIEW: {} };
  for (const r of cols) { const k = r.table_type === 'VIEW' ? 'VIEW' : 'BASE'; (actual[k][r.table_name] ||= []).push(r.column_name); }
  for (const o of Object.values(actual)) for (const k of Object.keys(o)) o[k].sort();
  assert.deepEqual(Object.keys(tables).sort(), Object.keys(actual.BASE).sort(), 'Tabellenliste');
  for (const t of Object.keys(actual.BASE)) assert.deepEqual(tables[t], actual.BASE[t], `Spalten von ${t}`);
  assert.deepEqual(Object.keys(views).sort(), Object.keys(actual.VIEW).sort(), 'Sichtenliste');
  for (const v of Object.keys(actual.VIEW)) assert.deepEqual(views[v], actual.VIEW[v], `Spalten von ${v}`);
});

/* 3. Architekturregeln */
const walk = (dir, filter) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => {
  const rel = `${dir}/${e.name}`;
  if (e.isDirectory()) return ['node_modules', 'vendor', 'shared'].includes(e.name) ? [] : walk(rel, filter);
  return filter(rel) ? [rel] : [];
});
const SQL = /\b(SELECT\s+[\s\S]{0,80}\bFROM\b|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i;
test('SQL steht nur im Service-Layer (server/lib/data/) und im Treiber (server/lib/db.js)', () => {
  const offenders = [];
  for (const f of [...walk('server', f => /\.m?js$/.test(f)), ...walk('tools', f => /\.m?js$/.test(f)), 'api/index.js', 'middleware.js']) {
    if (f.startsWith('server/lib/data/') || f === 'server/lib/db.js' || f.startsWith('tools/db/')) continue;
    const text = read(f);
    if (SQL.test(text) || /\bq\.(one|all|run|script)\(/.test(text) || /import\s*\{[^}]*\b(q|tx)\b[^}]*\}\s*from\s*'[./]*(server\/)?lib\/db\.js'/.test(text)) offenders.push(f);
  }
  assert.deepEqual(offenders, [], 'Datenbankzugriff außerhalb des Service-Layers: ' + offenders.join(', '));
});
test('Browser-Code greift nie direkt auf Datenbank oder Supabase zu', () => {
  const files = [...walk('public', f => /\.(js|html)$/.test(f)), ...walk('konfigurator', f => /\.(js|html)$/.test(f))];
  const offenders = files.filter(f => /supabase|\/rest\/v1|postgres(ql)?:\/\/|createClient\(/i.test(read(f)));
  assert.deepEqual(offenders, []);
});
test('Jede Migration trägt sich selbst ein; Produktdaten entsprechen der Plattform-Übernahme', () => {
  for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations'))) {
    const v = f.slice(0, 4), name = f.slice(5, -4);
    assert.match(read(`supabase/migrations/${f}`).trim().split('\n').at(-1), new RegExp(`^INSERT INTO schema_migrations\\(version, name\\) VALUES \\('${v}', '${name}'\\);$`), f);
  }
  if (fs.existsSync(path.resolve(ROOT, '..', 'archiv', 'SCHAEFER Konfigurator-Plattform'))) execFileSync(process.execPath, [path.join(ROOT, 'tools/catalog/import-plattform.mjs'), '--pruefen'], { stdio: 'pipe' });
});
