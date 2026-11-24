/* =====================================================================
   SCHÄFER Konfigurator Live – Datenbank: Schema, Katalog, Angebote, SAP-Sicht
   ---------------------------------------------------------------------
   Inhalt
     1. Schema 0001: Migration eingetragen, RLS auf allen Tabellen, Supabase-taugliche Funktionen
     2. Erstbefüllung: alle Produkte, Startzustände, Katalog-Projektion verlustfrei gegenüber JSON
     3. Geld: Datenbank (NUMERIC) und Regel-Engine (Cent) rechnen exakt gleich – Stichprobe je Produkt
     4. Schutzregeln in der Datenbank: Versionskonflikt, abgeschlossene Vorgänge, unveränderliche
        Positionen und Produktversionen, Schreibschutz der Katalog-Projektion, SAP-Vormerkung
     5. SAP-Sichten: v_sap_quote_export und v_sap_quote_characteristics
     6. Kunden und Gäste können keine Vorgänge zu offline geschalteten Produkten anlegen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEST_ADMIN } from './helpers.mjs';

const { openDb, closeDb, q } = await import('../server/lib/db.js');
const catalog = await import('../server/lib/data/catalogService.js');
const quotes = await import('../server/lib/data/quoteService.js');
const customers = await import('../server/lib/data/customerService.js');
const profiles = await import('../server/lib/data/profileService.js');
const { ROLES } = await import('../server/lib/permissions.js');
const { evaluate, bomTotals } = await import('../shared/engine.js');

await openDb();
await catalog.ensureSeed();
test.after(() => closeDb());

await profiles.register({ email: TEST_ADMIN, name: 'Ada Admin', phone: '', passwordHash: 'x', firstAdmin: true });
const adminRow = await profiles.findByEmail(TEST_ADMIN);
const admin = { kind: 'staff', id: adminRow.id, name: adminRow.full_name, email: adminRow.email, role: 'admin', roleName: ROLES.admin.name, perms: ROLES.admin.can };
const allSeeds = catalog.seedProducts();
// Betriebseinrichtung (Merkmale, Artikeltabellen, allgemeine Engine); Rack-Produkte prüft tests/rack-db.test.mjs
const seeds = allSeeds.filter(x => catalog.areaOf(x.def) === 'betrieb');

/* 1. Schema */
test('Alle Migrationen sind eingetragen, RLS auf jeder Tabelle, feste search_path, keine PostgreSQL-18-Funktionen', async () => {
  const { migrationFiles } = await import('../server/lib/db.js');
  assert.deepEqual((await q.all('SELECT version FROM schema_migrations ORDER BY 1')).map(r => r.version), migrationFiles().map(m => m.version));
  const noRls = await q.all("SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity");
  assert.deepEqual(noRls, [], 'Tabellen ohne RLS: ' + noRls.map(r => r.relname).join(', '));
  // Supabase-Prüfung „Function Search Path Mutable“: jede eigene Funktion hat eine feste search_path
  const openPath = await q.all("SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND NOT coalesce(proconfig::text, '') LIKE '%search_path=%'");
  assert.deepEqual(openPath, [], 'Funktionen ohne feste search_path: ' + openPath.map(r => r.proname).join(', '));
  const views = await q.all("SELECT viewname FROM pg_views WHERE schemaname = 'public' ORDER BY 1");
  assert.deepEqual(views.map(v => v.viewname), ['v_catalog_data_issues', 'v_sap_quote_characteristics', 'v_sap_quote_export']);
  const fs = await import('node:fs');
  for (const m of migrationFiles()) {
    const sql = fs.readFileSync(m.file, 'utf8');
    for (const pg18 of ['uuidv7', 'uuidv4(', 'OLD.* RETURNING', 'VIRTUAL']) assert.ok(!sql.includes(pg18), `Supabase (PostgreSQL 15/17) kennt ${pg18} nicht (${m.version})`);
  }
});

/* 2. Erstbefüllung und Projektion */
test('Erstbefüllung: alle Startprodukte mit Startzustand; Katalog-Projektion entspricht exakt den JSON-Daten', async () => {
  const rows = await q.all('SELECT id, status, published_version, draft IS NOT NULL AS has_draft FROM products ORDER BY id');
  assert.equal(rows.length, allSeeds.length);
  for (const s of seeds) {
    const p = rows.find(r => r.id === s.def.id);
    assert.ok(p, `${s.def.id} fehlt`);
    if (s.status === 'live') { assert.equal(p.status, 'LIVE'); assert.equal(p.published_version, 1); }
    if (s.status === 'offline') { assert.equal(p.status, 'DRAFT'); assert.equal(p.published_version, 1); }
    if (s.status === 'entwurf') { assert.equal(p.status, 'DRAFT'); assert.equal(p.published_version, null); assert.equal(p.has_draft, true); }
    const n = (await q.one(`SELECT (SELECT count(*)::int FROM product_characteristics WHERE product_id = $1) AS ch,
        (SELECT count(*)::int FROM product_characteristic_values WHERE product_id = $1) AS va,
        (SELECT count(*)::int FROM bom_positions WHERE product_id = $1) AS po,
        (SELECT count(*)::int FROM variant_table_rows WHERE product_id = $1) AS ro,
        (SELECT count(DISTINCT rule_key)::int FROM compatibility_rules WHERE product_id = $1 AND rule_key NOT LIKE '\\_show\\_%') AS ru`, s.def.id));
    if (s.status === 'entwurf') { assert.deepEqual(n, { ch: 0, va: 0, po: 0, ro: 0, ru: 0 }); continue; }
    const d = s.def;
    assert.equal(n.ch, d.characteristics.length, `${d.id}: Merkmale`);
    assert.equal(n.va, d.characteristics.reduce((x, c) => x + (c.values || []).length, 0), `${d.id}: Werte`);
    assert.equal(n.po, d.positions.length, `${d.id}: Positionen`);
    assert.equal(n.ro, d.positions.reduce((x, p) => x + ((p.rows || []).length || (p.sap || p.shop || p.text ? 1 : 0)), 0), `${d.id}: Tabellenzeilen`);
    assert.equal(n.ru, d.rules.length, `${d.id}: Regeln`);
  }
  // Materialstamm: jedes Paar (SAP, Shop) genau einmal, Listenpreis wie in der Artikeltabelle
  const pairs = new Map();
  for (const s of seeds.filter(x => x.status !== 'entwurf')) for (const pos of s.def.positions) for (const r of pos.rows || []) {
    const sap = (r.sap ?? pos.sap ?? '').trim() || null, shop = (r.shop ?? pos.shop ?? '').trim() || null;
    if (sap || shop) pairs.set(`${sap}|${shop}`, r.price ?? null);
  }
  assert.equal((await q.one('SELECT count(*)::int AS n FROM components')).n, pairs.size);
  const sample = await q.all('SELECT sap_material_nr, shop_article_nr, base_price FROM components ORDER BY sku LIMIT 50');
  for (const c of sample) assert.equal(c.base_price === null ? null : Number(c.base_price), pairs.get(`${c.sap_material_nr}|${c.shop_article_nr}`));
  // Nur Materialien sichtbarer Produkte sind aktiv
  const live = seeds.filter(x => x.status === 'live').map(x => x.def.id);
  const active = await q.one("SELECT count(*) FILTER (WHERE is_active)::int AS a, count(*) FILTER (WHERE is_active AND NOT (specs -> 'products' ?| $1::text[]))::int AS falsch FROM components", live);
  assert.ok(active.a > 0); assert.equal(active.falsch, 0);
  // Datenqualität: mehrfach vergebene SAP-Nummern werden sichtbar gemacht, nicht verschluckt
  const sapCount = new Map();
  for (const k of pairs.keys()) { const sap = k.split('|')[0]; if (sap !== 'null') sapCount.set(sap, (sapCount.get(sap) || 0) + 1); }
  const expected = [...sapCount.values()].filter(v => v > 1).length;
  assert.equal((await q.one("SELECT count(*)::int AS n FROM v_catalog_data_issues WHERE issue = 'SAP_NR_MEHRFACH'")).n, expected);
});

/* 3. Geld */
test('Stichprobe je Produkt: Datenbank und Engine rechnen Listenpreis, Rabatt 12,5 % und Summen exakt gleich', async () => {
  const kunde = await customers.create(admin, { firma: 'Rechentest GmbH', vorname: 'Rita', nachname: 'Rechner', rabatt: '12,5', kundennummer: 'T-100' }, null);
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let checked = 0;
  for (const s of seeds.filter(x => x.status !== 'entwurf')) {
    const def = await catalog.publishedDefinition(s.def.id);
    for (let i = 0; i < 12; i++) {
      const input = {};
      for (const c of def.characteristics) if ((c.type || 'choice') === 'choice' && c.values?.length) input[c.id] = c.values[Math.floor(rnd() * c.values.length)].id;
      const ev = evaluate(def, input, { discount: 0.125 });
      const saved = await quotes.save({ productId: def.id, values: input, quantity: 3, customerId: kunde.id, ownerId: admin.id, source: 'vertrieb', actor: admin });
      const items = await q.all('SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY position_nr', saved.id);
      assert.equal(items.length, ev.bom.lines.length);
      ev.bom.lines.forEach((l, k) => {
        const it = items[k];
        assert.equal(it.quantity, l.qty * 3);
        assert.equal(it.unit_price_snapshot === null ? null : Math.round(Number(it.unit_price_snapshot) * 100), l.listUnitCents, `${def.id} Pos ${it.position_nr} Listenpreis`);
        assert.equal(it.net_unit_price === null ? null : Math.round(Number(it.net_unit_price) * 100), l.unitCents, `${def.id} Pos ${it.position_nr} Nettopreis`);
        assert.equal(it.line_total_net === null ? null : Math.round(Number(it.line_total_net) * 100), l.totalCents === null ? null : l.totalCents * 3);
        assert.equal(it.discount_percent, '12.50');
      });
      assert.equal(saved.prices_complete, ev.bom.complete);
      assert.equal(saved.total_net === null ? null : Math.round(Number(saved.total_net) * 100), ev.bom.complete ? ev.bom.netCents * 3 : null);
      assert.deepEqual(saved.ui_config_state.values, ev.values);
      // Angebotsunterlage im Browser (bomTotals) = gespeicherte Belegsummen, Position für Position
      const t = bomTotals(ev.bom, 3), c = v => (v === null ? null : Math.round(Number(v) * 100));
      assert.deepEqual([t.listCents, t.discountCents, t.netCents, t.grossCents], [c(saved.subtotal_net), c(saved.discount_total), c(saved.total_net), c(saved.total_gross)], `${def.id}: Summen der Unterlage`);
      assert.deepEqual(t.lines.map(l => [l.position, l.qtyTotal, l.lineTotalCents]), items.map(i => [i.position_nr, i.quantity, c(i.line_total_net)]));
      checked++;
    }
  }
  assert.ok(checked >= 60);
});

/* 4. Schutzregeln */
test('Datenbank verhindert Überschreiben, Änderungen abgeschlossener Vorgänge und Eingriffe in eingefrorene Daten', async () => {
  const c = await quotes.save({ productId: 'spind', values: {}, ownerId: admin.id, source: 'vertrieb', actor: admin });
  // veraltete Version
  await assert.rejects(q.one('SELECT * FROM save_quote_atomic($1, $2, $3, $4)', JSON.stringify({ id: c.id, title: 'x', updated_by_name: 't' }), '[]', '[]', c.version + 5), e => e.code === 'veraltet' && e.status === 409);
  // Positionen sind unveränderlich
  await assert.rejects(q.run('UPDATE quote_items SET unit_price_snapshot = 1 WHERE quote_id = $1', c.id), e => e.code === 'schreibschutz');
  // abgeschlossen: weder Positionen noch Inhalt änderbar
  const sent = await quotes.changeStatus(c, 'angebot', admin);
  await assert.rejects(quotes.save({ number: sent.quote_number, values: { abteile: '3' }, actor: admin }), e => e.code === 'abgeschlossen');
  await assert.rejects(q.one('SELECT * FROM save_quote_atomic($1, $2, $3, NULL)', JSON.stringify({ id: c.id, title: 'x', updated_by_name: 't' }), '[]', '[]'), e => e.code === 'abgeschlossen');
  await assert.rejects(q.run('UPDATE quotes SET quantity = 7 WHERE id = $1', c.id), e => e.code === 'abgeschlossen');
  await assert.rejects(q.run('DELETE FROM quote_items WHERE quote_id = $1', c.id), e => e.code === 'abgeschlossen');
  // neuer Vorgang nicht direkt im abgeschlossenen Status
  await assert.rejects(q.one('SELECT * FROM save_quote_atomic($1, $2, $3, NULL)', JSON.stringify({ title: 'x', product_id: 'spind', status: 'SENT', updated_by_name: 't' }), '[]', '[]'), e => e.code === 'eingabe');
  // bestellt → zur Übergabe an SAP vorgemerkt
  const ordered = await quotes.changeStatus(sent, 'bestellt', admin);
  assert.equal(ordered.sap_sync_status, 'READY_FOR_SAP');
  // Produktversionen und Katalog-Projektion
  await assert.rejects(q.run("UPDATE product_versions SET definition = '{}' WHERE product_id = 'spind'"), e => e.code === 'schreibschutz');
  await assert.rejects(q.run("INSERT INTO components(sku, shop_article_nr, name) VALUES('X1', 'X1', 'Fremd')"), e => e.code === 'schreibschutz');
  await assert.rejects(q.run("UPDATE compatibility_rules SET is_active = false WHERE product_id = 'spind'"), e => e.code === 'schreibschutz');
});

/* 5. SAP-Sichten */
test('SAP-Export-Sicht liefert Belegpositionen mit Debitor, Vertriebscode, Material und Merkmalsbewertung', async () => {
  await profiles.updateMember(admin.id, { role: 'admin', status: 'aktiv', sapCode: 'VB-007' }, admin.id);
  const kunde = await customers.create(admin, { firma: 'SAP Muster AG', ansprechpartner: 'Sandra Muster', kundennummer: '4711000' }, null);
  const c = await quotes.save({ productId: 'spind', values: { abteile: '3', abteilbreite: '400' }, quantity: 2, customerId: kunde.id, ownerId: admin.id, source: 'vertrieb', actor: admin });
  const rows = await quotes.sapExportForStaff(admin, [c.quote_number]);
  assert.ok(rows.length >= 1);
  assert.equal(rows[0].sap_debitor_id, '4711000');
  assert.equal(rows[0].sap_sales_person_code, 'VB-007');
  assert.equal(rows[0].position_nr, 10);
  assert.equal(rows[0].quantity, 2);
  assert.ok(rows[0].shop_article_nr || rows[0].sap_material_nr);
  assert.equal(rows[0].end_product_number, c.product_number);
  const chars = await q.all('SELECT * FROM v_sap_quote_characteristics WHERE quote_id = $1 ORDER BY sort_order', c.id);
  const spindDef = await catalog.publishedDefinition('spind');
  const abteile = chars.find(x => x.char_key === 'abteile');
  assert.ok(abteile, 'Merkmal abteile fehlt in der Merkmalsbewertung');
  assert.equal(abteile.value_key, '3');
  assert.equal(abteile.sap_characteristic, spindDef.characteristics.find(x => x.id === 'abteile').sapName || 'ABTEILE');
  assert.equal(chars.find(x => x.char_key === 'abteilbreite').value_code, String(spindDef.characteristics.find(x => x.id === 'abteilbreite').values.find(v => v.id === '400').code ?? '400'));
  // Kunde: Vor- und Nachname getrennt (SAP-Partner), in der Oberfläche als „Ansprechpartner“
  const k = await customers.detail(kunde.id);
  assert.equal(k.vorname, 'Sandra'); assert.equal(k.nachname, 'Muster'); assert.equal(k.ansprechpartner, 'Sandra Muster');
});

/* 6. Sichtbarkeit */
test('Gäste können keine Vorgänge zu offline geschalteten Produkten anlegen, Mitarbeiter schon', async () => {
  const offline = seeds.find(s => s.status === 'offline').def.id;
  await assert.rejects(quotes.save({ productId: offline, values: {}, status: 'uebermittelt', source: 'gast', kontakt: { name: 'G', email: 'g@example.com' }, actor: { kind: 'gast', id: null, name: 'G' } }), e => e.code === 'nicht_veroeffentlicht');
  const ok = await quotes.save({ productId: offline, values: {}, ownerId: admin.id, source: 'vertrieb', actor: admin });
  assert.ok(ok.quote_number);
});

/* Inhalt: Die Verwaltungsübersicht muss bei veröffentlichten Produkten die veröffentlichte Definition lesen. */
test('Produktliste zeigt Inhalte veröffentlichter Produkte ohne Entwurf und bevorzugt einen vorhandenen Entwurf', async () => {
  const items = await catalog.listForStaff();
  for (const seed of seeds) {
    const item = items.find(p => p.id === seed.def.id);
    assert.equal(item.characteristics, seed.def.characteristics.length, seed.def.id);
    assert.equal(item.articles, seed.def.positions.reduce((count, p) => count + (p.rows || []).length, 0), seed.def.id);
    assert.equal(item.tagline, seed.def.tagline || '', seed.def.id);
  }
});
