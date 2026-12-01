/* =====================================================================
   SCHÄFER Konfigurator Live – Upgrade einer bestehenden Live-Datenbank (v1 → Schema 0001)
   ---------------------------------------------------------------------
   Inhalt
     1. Vorbereitung: Datenbank im alten Schema (tests/fixtures/live-v1-schema.sql) mit
        Mitarbeitern, Kunden, Spind, zwei Vorgängen, Verlauf, Einladung, Medium, Protokoll, Zähler
     2. Upgrade beim Öffnen: alles in einer Transaktion, alte Tabellen als Sicherung in legacy_v1
     3. Prüfung: Zuordnung der IDs, Codes, Namen, Passwörter, Preise (exakt nachgerechnet bzw.
        eingefroren), Status samt SAP-Vormerkung, Zeitstempel, Verlauf, Links, Zähler
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import './helpers.mjs';

const { PGlite } = await import('@electric-sql/pglite');
const { hashPassword, verifyPassword } = await import('../server/lib/auth.js');
const { evaluate, summarize } = await import('../shared/engine.js');

/* 1. Alte Datenbank anlegen */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skl-legacy-'));
const spind = JSON.parse(fs.readFileSync(new URL('../data/seed/products/06-spind.json', import.meta.url), 'utf8'));
delete spind._seedStatus; delete spind._sort;
const pwAdmin = 'Alt-Passwort-Admin-1', pwKunde = 'Alt-Passwort-Kunde-1';
/** Zusammenfassung wie die alte Live-Version sie gespeichert hat */
function oldSummary(values, discount) {
  const ev = evaluate(spind, values, { discount });
  const rows = summarize(spind, ev);
  return { ev, summary: { productName: spind.name, version: 1, definition: spind, technicalRows: rows, rows: rows.map(r => ({ g: r.group, n: r.name, v: r.valueName, c: r.c, val: r.value, code: r.code })), bom: ev.bom, numbers: ev.numbers, adjustments: ev.adjustments, problems: ev.problems } };
}
const exact = oldSummary({ abteile: '3', abteilbreite: '400' }, 0.1);
const frozen = oldSummary({}, 0);
frozen.summary.bom.lines[0].unit = 123.45;   // Abweichung (z. B. alte Rundung) → gespeicherter Preis bleibt maßgeblich
frozen.summary.bom.lines[0].total = 123.45;
const updatedAt = '2026-10-12T08:30:00.000Z';
{
  const db = await PGlite.create(dir);
  await db.exec(fs.readFileSync(new URL('./fixtures/live-v1-schema.sql', import.meta.url), 'utf8'));
  const run = (sql, ...p) => db.query(sql, p);
  await run("INSERT INTO staff(id, email, name, role, status, pw, approved_at) VALUES(1, 'alt.admin@test.schaefer.example', 'Alt Admin', 'admin', 'aktiv', $1, now())", await hashPassword(pwAdmin));
  await run("INSERT INTO staff(id, email, name, role, status, pw, approved_by) VALUES(2, 'vera@test.schaefer.example', 'Vera Vertrieb', 'vertrieb', 'aktiv', 'x', 1), (3, 'neu@test.schaefer.example', 'Neu Person', 'produkt', 'wartet', 'x', NULL)");
  await run("INSERT INTO customers(id, kundennummer, firma, ansprechpartner, email, rabatt, owner_id, pw, login_status, source, strasse, plz, ort) VALUES(1, 'K-1001', 'Beispiel GmbH', 'Dr.  Anna   Beispiel', 'anna@beispiel.example', 10, 2, $1, 'aktiv', 'vertrieb', 'Hauptstr. 1', '57290', 'Neunkirchen')", await hashPassword(pwKunde));
  await run("INSERT INTO customers(id, firma, ansprechpartner, login_status) VALUES(2, 'Ohne Mail KG', 'Otto', 'gesperrt')");
  await run("INSERT INTO products(id, name, status, sort, published_version, draft_revision, created_by) VALUES('spind', 'Kleiderspind', 'live', 10, 1, 1, 'Erstbefüllung')");
  await run("INSERT INTO product_versions(product_id, version, definition, published_by) VALUES('spind', 1, $1, 'Erstbefüllung')", JSON.stringify(spind));
  await run('INSERT INTO product_numbers(nummer, product_id, canonical, base, type_key) VALUES($1, $2, $3, $4, $5)', exact.ev.numbers.endNumber, 'spind', exact.ev.numbers.canonical, exact.ev.numbers.base, exact.ev.numbers.typeKey);
  await run(`INSERT INTO configurations(id, nummer, product_id, product_version, title, vals, quantity, summary, customer_id, owner_id, shared, status, revision, source, updated_at, updated_by)
    VALUES('K26-00001', $1, 'spind', 1, 'Umkleide Halle 2', $2, 2, $3, 1, 2, true, 'bestellt', 4, 'vertrieb', $4, 'Vera Vertrieb')`, exact.ev.numbers.endNumber, JSON.stringify(exact.ev.values), JSON.stringify(exact.summary), updatedAt);
  await run(`INSERT INTO configurations(id, nummer, product_id, product_version, title, vals, quantity, summary, kontakt, status, source)
    VALUES('K26-00002', '', 'spind', 1, 'Gastanfrage', $1, 1, $2, $3, 'uebermittelt', 'gast')`, JSON.stringify(frozen.ev.values), JSON.stringify(frozen.summary), JSON.stringify({ name: 'Gerd Gast', email: 'gerd@example.com' }));
  await run("INSERT INTO config_events(config_id, actor_kind, actor_id, actor_name, type, text, intern) VALUES('K26-00001', 'staff', 2, 'Vera Vertrieb', 'erstellt', 'Konfiguration angelegt', false), ('K26-00001', 'kunde', 1, 'Beispiel GmbH', 'nachricht', 'Bitte bis Freitag', false), ('K26-00002', 'gast', NULL, 'Gerd Gast', 'erstellt', 'Anfrage', false)");
  await run("INSERT INTO tokens(hash, purpose, kind, subject_id, config_id, expires_at, created_by) VALUES($1, 'einladung', 'kunde', 1, 'K26-00001', now() + interval '10 days', 2)", 'a'.repeat(64));
  await run("INSERT INTO assets(id, name, mime, size, sha256, kind, storage_key) VALUES('abcdefgh1234', 'spind.webp', 'image/webp', 1234, $1, 'bild', 'assets/abcdefgh1234/bild.webp')", 'b'.repeat(64));
  await run("INSERT INTO audit(actor, action) VALUES('alt.admin@test.schaefer.example', 'anmeldung'), ('', 'zugang-erteilt')");
  await run("INSERT INTO settings(key, value) VALUES('beispiel', '{\"a\": 1}')");
  await run("INSERT INTO counters(name, value) VALUES('konf26', 2)");
  await db.close();
}

/* 2. Öffnen = Upgrade */
const { openDb, closeDb, q, migrationFiles } = await import('../server/lib/db.js');
await openDb({ url: '', dir });
test.after(async () => { await closeDb(); fs.rmSync(dir, { recursive: true, force: true }); });

/* 3. Prüfungen */
test('Upgrade: alle Migrationen aktiv, alte Tabellen als Sicherung in legacy_v1', async () => {
  assert.deepEqual((await q.all('SELECT version FROM schema_migrations ORDER BY 1')).map(r => r.version), migrationFiles().map(m => m.version));
  assert.equal((await q.one("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'legacy_v1'")).n, 15);
  assert.equal(await q.one("SELECT to_regclass('public.staff') AS r").then(r => r.r), null);
});
test('Upgrade: Mitarbeiter mit Rollen, Freischaltung und unverändertem Passwort', async () => {
  const p = await q.all('SELECT * FROM profiles ORDER BY email');
  assert.equal(p.length, 3);
  const admin = p.find(x => x.email === 'alt.admin@test.schaefer.example'), vera = p.find(x => x.email === 'vera@test.schaefer.example'), neu = p.find(x => x.email === 'neu@test.schaefer.example');
  assert.equal(admin.role, 'ADMIN'); assert.equal(vera.role, 'SALES'); assert.equal(neu.role, 'PRODUCT');
  assert.equal(neu.account_status, 'PENDING'); assert.equal(vera.approved_by, admin.id);
  assert.ok(await verifyPassword(pwAdmin, admin.password_hash));
});
test('Upgrade: Kunden mit Debitor, getrenntem Namen, Anschrift, Rabatt, Betreuung und Portalzugang', async () => {
  const a = await q.one("SELECT k.*, p.email AS owner FROM customers k LEFT JOIN profiles p ON p.id = k.assigned_sales_user_id WHERE company_name = 'Beispiel GmbH'");
  assert.equal(a.sap_debitor_id, 'K-1001');
  assert.equal(a.contact_first_name, 'Dr. Anna'); assert.equal(a.contact_last_name, 'Beispiel');
  assert.deepEqual(a.billing_address, { street: 'Hauptstr. 1', postal_code: '57290', city: 'Neunkirchen', country: 'DE' });
  assert.equal(a.discount_percent, '10.00'); assert.equal(a.owner, 'vera@test.schaefer.example');
  assert.equal(a.portal_status, 'ACTIVE'); assert.ok(await verifyPassword(pwKunde, a.portal_password_hash));
  const b = await q.one("SELECT * FROM customers WHERE company_name = 'Ohne Mail KG'");
  assert.equal(b.portal_status, 'NONE');   // gesperrt ohne E-Mail = kein Login
});
test('Upgrade: Vorgang exakt nachgerechnet – Positionen, Rabatt, Summen, Status, SAP-Vormerkung, Zeitstempel', async () => {
  const c = await q.one("SELECT * FROM quotes WHERE quote_number = 'K26-00001'");
  assert.equal(c.status, 'ACCEPTED'); assert.equal(c.sap_sync_status, 'READY_FOR_SAP');
  assert.equal(c.version, 4); assert.equal(c.discount_percent, '10.00');
  assert.equal(new Date(c.updated_at).toISOString(), updatedAt);
  assert.equal(c.product_number, exact.ev.numbers.endNumber);
  assert.equal(c.calculation_snapshot.definition, undefined, 'Definition liegt in der unveränderlichen Version, nicht mehr in jedem Vorgang');
  assert.equal(Math.round(Number(c.total_net) * 100), exact.ev.bom.netCents * 2);
  const items = await q.all('SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY position_nr', c.id);
  assert.equal(items.length, exact.ev.bom.lines.length);
  assert.equal(items[0].configuration_details.legacy, undefined);
  assert.ok(items[0].component_id, 'Material im Materialstamm zugeordnet');
  const chars = await q.all('SELECT * FROM quote_characteristic_values WHERE quote_id = $1', c.id);
  assert.equal(chars.length, exact.summary.technicalRows.length);
});
test('Upgrade: abweichende gespeicherte Preise bleiben eingefroren (keine Betragsänderung)', async () => {
  const c = await q.one("SELECT * FROM quotes WHERE quote_number = 'K26-00002'");
  assert.equal(c.status, 'SUBMITTED'); assert.equal(c.source, 'GUEST'); assert.equal(c.contact.email, 'gerd@example.com');
  const it = await q.one('SELECT * FROM quote_items WHERE quote_id = $1 AND position_nr = 10', c.id);
  assert.equal(it.net_unit_price, '123.45'); assert.equal(it.discount_percent, '0.00'); assert.equal(it.configuration_details.legacy, true);
});
test('Upgrade: Verlauf, Einladungslink zum Vorgang, Medien, Protokoll, Einstellungen und Zähler', async () => {
  const ev = await q.all("SELECT e.* FROM quote_events e JOIN quotes c ON c.id = e.quote_id WHERE c.quote_number = 'K26-00001' ORDER BY e.id");
  assert.deepEqual(ev.map(e => [e.actor_kind, e.event_type]), [['STAFF', 'CREATED'], ['CUSTOMER', 'MESSAGE']]);
  assert.ok(ev[0].profile_id && ev[1].customer_id);
  const t = await q.one('SELECT t.*, c.quote_number FROM auth_tokens t JOIN quotes c ON c.id = t.quote_id');
  assert.equal(t.purpose, 'INVITE'); assert.equal(t.quote_number, 'K26-00001');
  assert.equal((await q.one("SELECT kind FROM assets WHERE id = 'abcdefgh1234'")).kind, 'IMAGE');
  assert.equal((await q.one('SELECT count(*)::int AS n FROM audit_log')).n, 2);
  assert.deepEqual((await q.one("SELECT value FROM settings WHERE key = 'beispiel'")).value, { a: 1 });
  // seit 0019 zufällig (verrät keine Anzahl); der übernommene Zähler bleibt nur als Verlauf stehen
  assert.match((await q.one('SELECT next_quote_number() AS n')).n, /^K\d{2}-[1-9]\d{6}$/);
});
