/* =====================================================================
   SCHÄFER Konfigurator Live – Test: lokale Kopie der Online-Daten (kopieService)
   ---------------------------------------------------------------------
   Inhalt
     1. Quelle: eigene PGlite-Datenbank mit allen Migrationen + supabase/seed.sql (steht für Supabase)
     2. Ziel: lokale Datenbank der App mit vorher eingetragenen „lokalen“ Daten
     3. Prüfungen: gleiche Zeilen je Tabelle, NUMERIC exakt, lokale Änderungen ersetzt,
        Zähler nachgezogen (neue Einträge funktionieren), Quelle unverändert
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import './helpers.mjs';

const { ROOT } = await import('../server/lib/config.js');
const { openDb, closeDb, q } = await import('../server/lib/db.js');
const { copyFromSource, assetKeys } = await import('../server/lib/data/kopieService.js');
const { setSetting, getSetting, audit } = await import('../server/lib/data/system.js');

/* 1. Quelle */
const { PGlite } = await import('@electric-sql/pglite');
const srcDb = await PGlite.create();
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
for (const f of fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort()) await srcDb.exec(read(`supabase/migrations/${f}`));
await srcDb.exec(read('supabase/seed.sql'));
await srcDb.query(`INSERT INTO assets(id, name, mime, size_bytes, sha256, kind, storage_key, variants, created_by)
  VALUES ('abc123', 'm.glb', 'model/gltf-binary', 10, repeat('a', 64), 'MODEL', 'medien/abc/m.glb', '{"web":{"key":"medien/abc/m-web.glb"},"ultra":null}', 'test')`);
const src = { all: async (s, p) => (await srcDb.query(s, p)).rows };
const SECRETS = ['sessions', 'auth_tokens', 'auth_throttle', 'access_codes', 'staff_mfa', 'staff_recovery_codes', 'staff_mfa_challenges', 'pending_signups'];
const tableNames = async () => (await src.all("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> 'schema_migrations' ORDER BY 1")).map(r => r.t).filter(t => !SECRETS.includes(t));

/* 2. Ziel mit lokalen Daten */
await openDb();
await setSetting('nur_lokal', { x: 1 });
await audit('test', 'lokaler-eintrag');
test.after(async () => { await closeDb(); await srcDb.close(); });

/* 3. Prüfungen */
test('Kopie: jede Tabelle hat danach exakt die Zeilen der Quelle, lokale Änderungen sind ersetzt', async () => {
  const before = await src.all('SELECT count(*)::int AS n FROM audit_log');
  const { tables, warnings } = await copyFromSource(src);
  assert.deepEqual(warnings, []);
  const names = await tableNames();
  assert.deepEqual(Object.keys(tables).sort(), names.sort());
  for (const t of names) {
    const a = (await src.all(`SELECT count(*)::int AS n FROM "${t}"`))[0].n, b = (await q.one(`SELECT count(*)::int AS n FROM "${t}"`)).n;
    assert.equal(b, a, `Tabelle ${t}`); assert.equal(tables[t], a);
  }
  assert.ok(tables.products > 0 && tables.components > 0, 'Katalog übernommen');
  for (const t of SECRETS) assert.equal((await q.one(`SELECT count(*)::int AS n FROM "${t}"`)).n, 0, `Anmeldegeheimnis ${t} nicht lokal kopiert`);
  assert.equal(await getSetting('nur_lokal', null), null);
  assert.equal((await src.all('SELECT count(*)::int AS n FROM audit_log'))[0].n, before[0].n, 'Quelle unverändert');
});

test('Kopie: Geldbeträge (NUMERIC) und JSON exakt, Zähler nachgezogen', async () => {
  const sql = 'SELECT coalesce(sum(base_price), 0)::text AS s, md5(coalesce(string_agg(specs::text, \'|\' ORDER BY sku), \'\')) AS h FROM components';
  assert.deepEqual(await q.one(sql), (await src.all(sql))[0]);
  await audit('test', 'nach-kopie');   // Identity-Zähler muss hinter den übernommenen Zeilen stehen
  await setSetting('nach_kopie', true);
  assert.equal(await getSetting('nach_kopie', null), true);
});

test('Kopie: Dateischlüssel der Medien inkl. Varianten', async () => {
  assert.deepEqual(await assetKeys(), ['medien/abc/m-web.glb', 'medien/abc/m.glb']);
});
