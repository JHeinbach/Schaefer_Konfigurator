/* Mitarbeiterbereich: Kunden, Vorgänge, Produkte (No-Code), SAP-Import, Medien, Benutzer, Protokoll */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { q, now, parse, audit, getSetting, setSetting, tx } from '../lib/db.js';
import { readJson, readBody, sendJson, sendFile, fail } from '../lib/http.js';
import { hashPassword, requireStaff, generateAccessCode, ROLES, checkPasswordPolicy } from '../lib/auth.js';
import { STATUS, statusName, productRow, publishedDefinition, draftDefinition, saveDraft, publishProduct, productListItem, configOut, eventsFor, addEvent, changeStatus, saveConfiguration, randomId, isLive } from '../lib/services.js';
import { readTable } from '../lib/tables.js';
import { analyzeTable, buildProductFromTable, mergeTableIntoProduct, mergeCharacteristicList, readPriceList, slug } from '../lib/importer.js';
import { listToXlsx } from '../lib/exporters.js';
import { validateDefinition, evaluate, combinationCount } from '../../shared/engine.js';

import { releaseProduct, plannedRelease, runDueReleases, assertRevision, retainDraft, cancelReleaseJobs, restoreDraftHistory, discardDraft } from '../lib/product-workflow.js';

import { modelIssues } from '../../shared/model-contract.js';
import { inspectGlb, validateGlb } from '../lib/glb-inspect.js';

const importCache = new Map();   // Token → eingelesene Tabelle (30 Minuten)

export function registerIntern(r, ctx) {
  /* ---------- Übersicht ---------- */
  r.get('/api/intern/uebersicht', async (req, res, { user }) => {
    requireStaff(user);
    runDueReleases();
    const counts = Object.fromEntries(Object.keys(STATUS).map(s => [s, 0]));
    for (const row of q.all('SELECT status, COUNT(*) n FROM configurations GROUP BY status')) counts[row.status] = row.n;
    const neu = q.all("SELECT * FROM configurations WHERE status IN ('uebermittelt') ORDER BY submitted_at DESC LIMIT 8").map(c => listItem(c));
    const mine = q.all("SELECT * FROM configurations WHERE bearbeiter_id = ? AND status IN ('in_bearbeitung','rueckfrage','uebermittelt') ORDER BY updated_at DESC LIMIT 8", user.id).map(c => listItem(c));
    const products = q.all('SELECT * FROM products').map(productListItem);
    sendJson(res, 200, {
      counts, neu, mine, statuses: STATUS,
      kunden: q.get('SELECT COUNT(*) n FROM customers WHERE active = 1').n,
      produkte: { live: products.filter(p => p.status === 'live').length, entwuerfe: products.filter(p => p.hasDraft || p.status === 'entwurf').length, gesamt: products.length },
      letzteAenderungen: q.all('SELECT * FROM audit ORDER BY id DESC LIMIT 8'),
    });
  });

  /* ---------- Kunden ---------- */
  r.get('/api/intern/kunden', async (req, res, { user, query }) => {
    requireStaff(user, 'kunden');
    const s = '%' + String(query.get('suche') || '').trim() + '%';
    const rows = q.all(`SELECT c.*, (SELECT COUNT(*) FROM configurations x WHERE x.customer_id = c.id) AS anzahl, (SELECT MAX(updated_at) FROM configurations x WHERE x.customer_id = c.id) AS letzte, u.name AS betreuer
      FROM customers c LEFT JOIN users u ON u.id = c.betreuer_id WHERE c.kundennummer LIKE ? OR c.firma LIKE ? OR c.ansprechpartner LIKE ? OR c.email LIKE ? OR c.ort LIKE ? ORDER BY c.firma LIMIT 500`, s, s, s, s, s);
    sendJson(res, 200, { items: rows.map(customerOut) });
  });
  r.get('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const c = q.get('SELECT * FROM customers WHERE id = ?', params.id); if (!c) fail(404, 'Kunde nicht gefunden.');
    const confs = q.all('SELECT * FROM configurations WHERE customer_id = ? ORDER BY updated_at DESC', c.id).map(listItem);
    sendJson(res, 200, { item: customerOut(c), konfigurationen: confs, users: q.all('SELECT id, name FROM users WHERE active = 1 ORDER BY name') });
  });
  r.post('/api/intern/kunden', async (req, res, { user }) => {
    requireStaff(user, 'kunden');
    const b = await readJson(req);
    const nr = String(b.kundennummer || '').trim();
    if (!/^[A-Za-z0-9\-]{3,20}$/.test(nr)) fail(400, 'Die Kundennummer muss 3–20 Zeichen lang sein (Buchstaben, Ziffern, Bindestrich).');
    if (!String(b.firma || '').trim()) fail(400, 'Bitte geben Sie den Firmennamen an.');
    if (q.get('SELECT id FROM customers WHERE kundennummer = ? COLLATE NOCASE', nr)) fail(409, `Die Kundennummer ${nr} ist bereits vergeben.`);
    const code = generateAccessCode();
    const info = q.run('INSERT INTO customers(kundennummer, firma, ansprechpartner, email, telefon, strasse, plz, ort, land, rabatt, preisgruppe, notiz, betreuer_id, pw, must_change, active, created_at, created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?)',
      nr, b.firma.trim(), b.ansprechpartner || '', b.email || '', b.telefon || '', b.strasse || '', b.plz || '', b.ort || '', b.land || 'DE', clampRabatt(b.rabatt), b.preisgruppe || '', b.notiz || '', b.betreuerId || user.id, hashPassword(code), now(), user.name);
    audit(user.username, 'kunde-angelegt', nr, { firma: b.firma });
    if (b.ausVorgang) { q.run('UPDATE configurations SET customer_id = ? WHERE id = ?', info.lastInsertRowid, b.ausVorgang); addEvent(b.ausVorgang, user, 'notiz', { text: `Kunde ${nr} angelegt und zugeordnet`, public: false }); }
    sendJson(res, 200, { item: customerOut(q.get('SELECT * FROM customers WHERE id = ?', info.lastInsertRowid)), zugangscode: code });
  });
  r.put('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const c = q.get('SELECT * FROM customers WHERE id = ?', params.id); if (!c) fail(404, 'Kunde nicht gefunden.');
    const b = await readJson(req);
    const f = k => b[k] !== undefined ? b[k] : c[k];
    q.run('UPDATE customers SET firma=?, ansprechpartner=?, email=?, telefon=?, strasse=?, plz=?, ort=?, land=?, rabatt=?, preisgruppe=?, notiz=?, betreuer_id=?, active=? WHERE id=?',
      f('firma'), f('ansprechpartner'), f('email'), f('telefon'), f('strasse'), f('plz'), f('ort'), f('land'), b.rabatt !== undefined ? clampRabatt(b.rabatt) : c.rabatt, f('preisgruppe'), f('notiz'), b.betreuerId !== undefined ? b.betreuerId : c.betreuer_id, b.active !== undefined ? (b.active ? 1 : 0) : c.active, c.id);
    audit(user.username, 'kunde-geaendert', c.kundennummer);
    sendJson(res, 200, { item: customerOut(q.get('SELECT * FROM customers WHERE id = ?', c.id)) });
  });
  r.post('/api/intern/kunden/:id/zugangscode', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const c = q.get('SELECT * FROM customers WHERE id = ?', params.id); if (!c) fail(404, 'Kunde nicht gefunden.');
    const code = generateAccessCode();
    q.run('UPDATE customers SET pw = ?, must_change = 1, active = 1 WHERE id = ?', hashPassword(code), c.id);
    q.run("DELETE FROM sessions WHERE kind = 'kunde' AND subject_id = ?", c.id);
    audit(user.username, 'zugangscode-neu', c.kundennummer);
    sendJson(res, 200, { zugangscode: code });
  });

  /* ---------- Vorgänge (Konfigurationen) ---------- */
  r.get('/api/intern/konfigurationen', async (req, res, { user, query }) => {
    requireStaff(user, 'konfigurationen');
    const where = []; const p = [];
    const st = query.get('status'); if (st && st !== 'alle') { if (st === 'offen') where.push("c.status IN ('uebermittelt','in_bearbeitung','rueckfrage')"); else { where.push('c.status = ?'); p.push(st); } }
    const pr = query.get('produkt'); if (pr) { where.push('c.product_id = ?'); p.push(pr); }
    const k = query.get('kunde'); if (k) { where.push('c.customer_id = ?'); p.push(k); }
    if (query.get('meine') === '1') { where.push('c.bearbeiter_id = ?'); p.push(user.id); }
    if (query.get('entwuerfe') !== '1' && (!st || st === 'alle')) where.push("c.status != 'entwurf'");
    const s = String(query.get('suche') || '').trim();
    if (s) { where.push('(c.id LIKE ? OR c.nummer LIKE ? OR c.title LIKE ? OR cu.firma LIKE ? OR cu.kundennummer LIKE ? OR c.kontakt LIKE ?)'); const l = '%' + s + '%'; p.push(l, l, l, l, l, l); }
    const rows = q.all(`SELECT c.*, cu.kundennummer, cu.firma FROM configurations c LEFT JOIN customers cu ON cu.id = c.customer_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY COALESCE(c.submitted_at, c.updated_at) DESC LIMIT 1000`, ...p);
    const items = rows.map(listItem);
    if (query.get('format') === 'xlsx') { sendFile(res, listToXlsx(items), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: `Vorgaenge_${new Date().toISOString().slice(0, 10)}.xlsx` }); return; }
    sendJson(res, 200, { items, statuses: STATUS, products: q.all('SELECT id, name FROM products ORDER BY sort, name') });
  });
  r.get('/api/intern/konfigurationen/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = q.get('SELECT * FROM configurations WHERE id = ?', params.id); if (!c) fail(404, 'Vorgang nicht gefunden.');
    sendJson(res, 200, { item: configOut(c, { internal: true, withDefinition: true }), events: eventsFor(c.id, true), statuses: STATUS, users: q.all('SELECT id, name FROM users WHERE active = 1 ORDER BY name') });
  });
  r.put('/api/intern/konfigurationen/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    let c = q.get('SELECT * FROM configurations WHERE id = ?', params.id); if (!c) fail(404, 'Vorgang nicht gefunden.');
    const b = await readJson(req, 1024 * 1024);
    if (b.values && c.product_id !== 'it-rack') c = saveConfiguration({ id: c.id, customer: c.customer_id ? q.get('SELECT * FROM customers WHERE id = ?', c.customer_id) : null, productId: c.product_id, values: b.values, title: b.title, quantity: b.quantity, thumb: b.thumb, actor: user });
    if (b.bearbeiterId !== undefined) { q.run('UPDATE configurations SET bearbeiter_id = ? WHERE id = ?', b.bearbeiterId || null, c.id); addEvent(c.id, user, 'notiz', { text: b.bearbeiterId ? `Zugewiesen an ${(q.get('SELECT name FROM users WHERE id = ?', b.bearbeiterId) || {}).name || ''}` : 'Zuweisung aufgehoben', public: false }); }
    if (b.internNotiz !== undefined) q.run('UPDATE configurations SET intern_notiz = ? WHERE id = ?', String(b.internNotiz).slice(0, 5000), c.id);
    if (b.customerId !== undefined) { q.run('UPDATE configurations SET customer_id = ? WHERE id = ?', b.customerId || null, c.id); addEvent(c.id, user, 'notiz', { text: 'Kundenzuordnung geändert', public: false }); }
    if (b.status && b.status !== c.status) c = changeStatus(q.get('SELECT * FROM configurations WHERE id = ?', c.id), b.status, user, b.statusText || '');
    sendJson(res, 200, { item: configOut(q.get('SELECT * FROM configurations WHERE id = ?', c.id), { internal: true }), events: eventsFor(c.id, true) });
  });
  r.post('/api/intern/konfigurationen/:id/nachricht', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = q.get('SELECT * FROM configurations WHERE id = ?', params.id); if (!c) fail(404, 'Vorgang nicht gefunden.');
    const b = await readJson(req);
    const text = String(b.text || '').trim().slice(0, 4000); if (!text) fail(400, 'Bitte einen Text eingeben.');
    addEvent(c.id, user, b.intern ? 'notiz' : 'nachricht', { text, public: !b.intern });
    if (!b.intern && b.rueckfrage && c.status !== 'rueckfrage') changeStatus(c, 'rueckfrage', user, 'Rückfrage an den Kunden');
    q.run('UPDATE configurations SET updated_at = ? WHERE id = ?', now(), c.id);
    sendJson(res, 200, { item: configOut(q.get('SELECT * FROM configurations WHERE id = ?', c.id), { internal: true }), events: eventsFor(c.id, true) });
  });
  r.post('/api/intern/konfigurationen', async (req, res, { user }) => {
    // Konfiguration im Auftrag eines Kunden anlegen (z. B. am Telefon)
    requireStaff(user, 'konfigurationen');
    const b = await readJson(req, 1024 * 1024);
    const customer = b.customerId ? q.get('SELECT * FROM customers WHERE id = ?', b.customerId) : null;
    const c = saveConfiguration({ customer, productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, thumb: b.thumb, actor: user, status: b.status || 'in_bearbeitung', source: 'mitarbeiter', useDraft: !!b.entwurf });
    q.run('UPDATE configurations SET bearbeiter_id = ? WHERE id = ?', user.id, c.id);
    sendJson(res, 200, { item: configOut(q.get('SELECT * FROM configurations WHERE id = ?', c.id), { internal: true }) });
  });

  /* ---------- Produkte (No-Code-Pflege) ---------- */
  r.get('/api/intern/produkte', async (req, res, { user }) => {
    requireStaff(user);
    runDueReleases();
    const rows = q.all('SELECT * FROM products ORDER BY sort, name');
    sendJson(res, 200, { items: rows.map(p => ({ ...productListItem(p), live: isLive(p), anzahlVorgaenge: q.get('SELECT COUNT(*) n FROM configurations WHERE product_id = ?', p.id).n })), builders: ctx.builders });
  });
  r.get('/api/intern/produkte/:id', async (req, res, { user, params }) => {
    requireStaff(user);
    const p = productRow(params.id); if (!p) fail(404, 'Produkt nicht gefunden.');
    const def = draftDefinition(p.id);
    const versions = q.all('SELECT version, published_at, published_by, note FROM product_versions WHERE product_id = ? ORDER BY version DESC', p.id);
    sendJson(res, 200, { history: q.all('SELECT id,revision,saved_at AS savedAt,saved_by AS savedBy,reason FROM product_draft_history WHERE product_id=? ORDER BY revision DESC LIMIT 50', p.id), product: { ...productListItem(p), live: isLive(p) }, definition: def, versions, issues: [...validateDefinition(def, { priceList: getSetting('priceList', { list: {} }).list }), ...inspectProductModel(def.model, ctx)], combinations: combinationCount(def), builders: ctx.builders });
  });
  r.get('/api/intern/produkte/:id/version/:v', async (req, res, { user, params }) => {
    requireStaff(user);
    const def = publishedDefinition(params.id, Number(params.v)); if (!def) fail(404, 'Version nicht gefunden.');
    sendJson(res, 200, { definition: def });
  });
  r.post('/api/intern/produkte', async (req, res, { user }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 8 * 1024 * 1024);
    let def;
    if (b.kopieVon) { def = draftDefinition(b.kopieVon); if (!def) fail(404, 'Vorlage nicht gefunden.'); def = JSON.parse(JSON.stringify(def)); }
    else if (b.definition) def = b.definition;
    else def = blankDefinition(b.vorlage || 'leer', b.name);
    def.name = b.name || def.name;
    let id = slug(b.id || def.name); let k = 2; while (productRow(id)) id = slug(b.id || def.name) + '-' + k++;
    def.id = id;
    if (def.numbering) def.numbering.prefix = (b.prefix || id.replace(/-/g, '').slice(0, 5)).toUpperCase();
    q.run("INSERT INTO products(id, name, family, sort, status, draft, draft_updated_at, draft_updated_by, created_at, created_by) VALUES(?,?,?,?,'entwurf',?,?,?,?,?)", id, def.name, def.family || 'betrieb', 500, JSON.stringify(def), now(), user.name, now(), user.name);
    audit(user.username, 'produkt-angelegt', id, { vorlage: b.vorlage, kopieVon: b.kopieVon });
    sendJson(res, 200, { id });
  });
  r.put('/api/intern/produkte/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const p = productRow(params.id); if (!p) fail(404, 'Produkt nicht gefunden.');
    const b = await readJson(req, 16 * 1024 * 1024);
    if (!b.definition || typeof b.definition !== 'object') fail(400, 'Keine Produktdaten übermittelt.');
    const def = b.definition; def.id = p.id;
    const saved = saveDraft(p.id, def, user, b.expectedRevision);
    if (p.status === 'archiviert') q.run("UPDATE products SET status = 'entwurf' WHERE id = ?", p.id);
    sendJson(res, 200, { ok: true, ...saved, issues: [...validateDefinition(def, { priceList: getSetting('priceList', { list: {} }).list }), ...inspectProductModel(def.model, ctx)], combinations: combinationCount(def) });
  });
  r.post('/api/intern/produkte/:id/pruefen', async (req, res, { user, params }) => {
    requireStaff(user);
    const b = await readJson(req, 16 * 1024 * 1024);
    const def = b.definition || draftDefinition(params.id);
    sendJson(res, 200, { issues: [...validateDefinition(def, { priceList: getSetting('priceList', { list: {} }).list }), ...inspectProductModel(def.model, ctx)], combinations: combinationCount(def) });
  });
  r.post('/api/intern/produkte/:id/freigeben', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    const b = await readJson(req);
    const model = draftDefinition(params.id)?.model;
    const modelErrors = inspectProductModel(model, ctx);
    if (modelErrors.some(i => i.level === 'fehler')) fail(422, 'Die Modellzuordnungen müssen vor der Veröffentlichung korrigiert werden.', { issues: modelErrors });
    const result = releaseProduct(params.id, user, String(b.notiz || '').slice(0, 500), { liveAb: b.liveAb, liveBis: b.liveBis, expectedRevision: b.expectedRevision });
    sendJson(res, 200, result);
  });
  r.post('/api/intern/produkte/:id/verwerfen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req);
    discardDraft(params.id, user, b.expectedRevision);
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/produkte/:id/zurueckholen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req);
    const def = publishedDefinition(params.id, Number(b.version)); if (!def) fail(404, 'Version nicht gefunden.');
    saveDraft(params.id, def, user, b.expectedRevision);
    audit(user.username, 'version-zurueckgeholt', params.id, { version: b.version });
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/produkte/:id/status', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    const p = productRow(params.id); if (!p) fail(404, 'Produkt nicht gefunden.');
    const b = await readJson(req);
    assertRevision(p, b.expectedRevision);
    if (b.status && !['archiviert','live','offline'].includes(b.status)) fail(400, 'Unbekannter Produktstatus.');
    if (b.status === 'live' && !p.published_version) fail(409, 'Bitte zuerst freigeben.');
    if (b.liveAb !== undefined) fail(400, 'Veröffentlichung bitte unter „Freigeben & Versionen“ einplanen.');
    if (b.sort !== undefined && (!Number.isInteger(b.sort) || b.sort < 0 || b.sort > 99999)) fail(400, 'Reihenfolge muss eine ganze Zahl von 0 bis 99999 sein.');
    tx(() => {
      if (b.status) {
        cancelReleaseJobs(p.id, user);
        q.run('UPDATE products SET status=?,live_from=NULL,draft_revision=draft_revision+1 WHERE id=?', b.status === 'offline' ? 'entwurf' : b.status, p.id);
      }
      if (b.sort !== undefined) q.run('UPDATE products SET sort=? WHERE id=?', b.sort, p.id);
      audit(user.username, 'produkt-status', p.id, b);
    });
    sendJson(res, 200, { product: productListItem(productRow(p.id)) });
  });
  r.post('/api/intern/produkte/:id/testen', async (req, res, { user, params }) => {
    // Stichprobe: N zufällige Konfigurationen auswerten – zeigt, ob jede Kombination zu einem Artikel führt
    requireStaff(user);
    const b = await readJson(req, 16 * 1024 * 1024);
    const def = b.definition || draftDefinition(params.id);
    const out = { gesamt: 0, ohneArtikel: 0, ohnePreis: 0, angepasst: 0, beispiele: [] };
    const errors = validateDefinition(def).filter(i => i.level === 'fehler');
    if (errors.length) fail(422, 'Bitte zuerst die aufgeführten Produktfehler beheben.', { issues: errors });
    const chars = (def.characteristics || []).filter(c => (c.type || 'choice') === 'choice' && c.values?.length);
    for (let i = 0; i < 500; i++) {
      const inp = {}; for (const c of chars) inp[c.id] = c.values[Math.floor(Math.random() * c.values.length)].id;
      const ev = evaluate(def, inp); out.gesamt++;
      if (ev.bom.mainMissing) { out.ohneArtikel++; if (out.beispiele.length < 5) out.beispiele.push(ev.values); }
      if (!ev.bom.complete) out.ohnePreis++;
      if (ev.adjustments.length) out.angepasst++;
    }
    sendJson(res, 200, out);
  });

  /* Publication calendar and recoverable working copies. */
  r.get('/api/intern/planung', async (req, res, { user }) => {
    requireStaff(user); runDueReleases();
    const items = q.all("SELECT j.*, p.name AS productName FROM product_release_jobs j JOIN products p ON p.id=j.product_id ORDER BY j.publish_at DESC LIMIT 200");
    sendJson(res, 200, { items });
  });
  r.post('/api/intern/produkte/:id/planung-aufheben', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    const b = await readJson(req); const p = productRow(params.id);
    if (!p) fail(404, 'Produkt nicht gefunden.'); assertRevision(p, b.expectedRevision);
    tx(() => { cancelReleaseJobs(p.id, user); q.run('UPDATE products SET draft_revision=draft_revision+1 WHERE id=?', p.id); });
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/produkte/:id/arbeitsstand', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte'); const b = await readJson(req);
    const saved = restoreDraftHistory(params.id, Number(b.historyId), user, b.expectedRevision);
    sendJson(res, 200, { ok: true, ...saved });
  });

  /* ---------- SAP-Import ---------- */
  r.post('/api/intern/import/analyse', async (req, res, { user, query }) => {
    requireStaff(user, 'import');
    const buf = await readBody(req, 20 * 1024 * 1024);
    const name = String(query.get('name') || 'import.csv');
    let table;
    try { table = readTable(buf, name); } catch (e) { fail(400, 'Die Datei konnte nicht gelesen werden: ' + e.message); }
    if (!table.rows.length) fail(400, 'Die Datei enthält keine Zeilen.');
    const token = randomId(16);
    importCache.set(token, { rows: table.rows, name, at: Date.now(), format: table.format });
    for (const [k, v] of importCache) if (Date.now() - v.at > 30 * 60e3) importCache.delete(k);
    sendJson(res, 200, { token, name, format: table.format, sheets: table.sheets || [], analysis: analyzeTable(table.rows) });
  });
  r.post('/api/intern/import/anwenden', async (req, res, { user }) => {
    requireStaff(user, 'import');
    const b = await readJson(req, 4 * 1024 * 1024);
    const cached = importCache.get(b.token); if (!cached) fail(410, 'Die hochgeladene Datei ist abgelaufen. Bitte erneut hochladen.');
    const mapping = b.mapping; let result = {};
    try {
      if (b.modus === 'neu') {
        const { def, stats } = buildProductFromTable(cached.rows, mapping, { ...b.meta, filename: cached.name });
        if (b.meta && b.meta.model) def.model = b.meta.model;
        let id = def.id; let k = 2; while (productRow(id)) id = def.id + '-' + k++; def.id = id;
        q.run("INSERT INTO products(id, name, family, sort, status, draft, draft_updated_at, draft_updated_by, created_at, created_by) VALUES(?,?,?,?,'entwurf',?,?,?,?,?)", id, def.name, def.family || 'betrieb', 500, JSON.stringify(def), now(), user.name, now(), user.name);
        result = { productId: id, stats, log: [`Produkt „${def.name}“ als Entwurf angelegt: ${stats.rows} Artikel, ${stats.characteristics} Auswahlmöglichkeiten mit ${stats.values} Werten.`, stats.skipped ? `${stats.skipped} Zeilen ohne Artikelnummer oder mit leeren Merkmalen übersprungen.` : ''].filter(Boolean) };
      } else if (b.modus === 'preisliste') {
        const { list, count } = readPriceList(cached.rows, { headerRow: mapping.headerRow, material: (mapping.columns.find(c => c.role === 'material') || {}).index, price: (mapping.columns.find(c => c.role === 'price') || {}).index });
        if (!count) throw new Error('Keine Preise gefunden – bitte Spalten „Artikelnummer“ und „Preis“ zuordnen.');
        const old = getSetting('priceList', { list: {} });
        const merged = b.ersetzen ? list : { ...(old.list || {}), ...list };
        setSetting('priceList', { list: merged, updatedAt: now(), updatedBy: user.name, file: cached.name, count: Object.keys(merged).length });
        result = { log: [`${count} Preise eingelesen. Die Preisliste enthält jetzt ${Object.keys(merged).length} Artikel und gilt sofort für alle Produkte.`] };
      } else {
        const p = productRow(b.productId); if (!p) throw new Error('Bitte ein Produkt auswählen.');
        const def = draftDefinition(p.id);
        const r2 = b.modus === 'merkmale'
          ? mergeCharacteristicList(def, cached.rows, b.merkmalSpalten)
          : mergeTableIntoProduct(def, cached.rows, mapping, b.modus);
        saveDraft(p.id, r2.def, user);
        result = { productId: p.id, log: r2.log.slice(0, 60).concat(r2.log.length > 60 ? [`… und ${r2.log.length - 60} weitere Änderungen.`] : []) };
      }
    } catch (e) { if (e.status) throw e; fail(400, e.message); }
    q.run('INSERT INTO imports(at, by, filename, kind, rows, result) VALUES(?,?,?,?,?,?)', now(), user.name, cached.name, b.modus, cached.rows.length, JSON.stringify(result));
    audit(user.username, 'import', cached.name, { modus: b.modus, produkt: result.productId });
    sendJson(res, 200, result);
  });
  r.get('/api/intern/import/verlauf', async (req, res, { user }) => {
    requireStaff(user, 'import');
    sendJson(res, 200, { items: q.all('SELECT * FROM imports ORDER BY id DESC LIMIT 50').map(x => ({ ...x, result: parse(x.result, {}) })), preisliste: (({ list, ...m }) => m)(getSetting('priceList', { list: {} })) });
  });
  r.del('/api/intern/preisliste', async (req, res, { user }) => {
    requireStaff(user, 'import');
    setSetting('priceList', { list: {}, updatedAt: now(), updatedBy: user.name, count: 0 });
    audit(user.username, 'preisliste-geleert', '');
    sendJson(res, 200, { ok: true });
  });

  /* ---------- Medien (Bilder, 3D-Modelle, Dokumente) ---------- */
  r.post('/api/intern/medien', async (req, res, { user, query }) => {
    requireStaff(user, 'medien');
    const name = String(query.get('name') || 'datei').slice(0, 160);
    const ext = path.extname(name).toLowerCase();
    const kinds = { '.png': 'bild', '.jpg': 'bild', '.jpeg': 'bild', '.webp': 'bild', '.gif': 'bild', '.avif': 'bild', '.svg': 'bild', '.glb': 'modell', '.gltf': 'modell', '.pdf': 'dokument' };
    if (!kinds[ext]) fail(415, 'Dieser Dateityp wird nicht unterstützt. Erlaubt: Bilder (JPG, PNG, WebP), 3D-Modelle (GLB) und PDF.');
    const buf = await readBody(req, kinds[ext] === 'modell' ? 80 * 1024 * 1024 : 20 * 1024 * 1024);
    if (!buf.length) fail(400, 'Die Datei ist leer.');
    if (ext === '.gltf') fail(415, 'Bitte als eingebettete GLB-Datei exportieren. Einzelne glTF-Dateien werden nicht unterstützt.');
    let inspection;
    if (ext === '.glb') { try { inspection = await validateGlb(buf); } catch (err) { fail(400, err.message); } }
    if (ext === '.svg' && /<script|on\w+=/i.test(buf.toString('utf8'))) fail(400, 'SVG-Dateien mit Skripten sind nicht erlaubt.');
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    const dup = q.get('SELECT * FROM assets WHERE sha256 = ?', sha);
    if (dup) { sendJson(res, 200, { item: assetOut(dup), vorhanden: true, inspection }); return; }
    const id = randomId(12); const file = id + ext;
    fs.mkdirSync(ctx.uploadDir, { recursive: true });
    fs.writeFileSync(path.join(ctx.uploadDir, file), buf);
    const { MIME } = await import('../lib/http.js');
    q.run('INSERT INTO assets(id, name, mime, size, sha256, kind, file, product_id, created_at, created_by) VALUES(?,?,?,?,?,?,?,?,?,?)', id, name, MIME[ext] || 'application/octet-stream', buf.length, sha, kinds[ext], file, query.get('produkt') || null, now(), user.name);
    audit(user.username, 'medium-hochgeladen', name, { id, groesse: buf.length });
    sendJson(res, 200, { item: assetOut(q.get('SELECT * FROM assets WHERE id = ?', id)), inspection });
  });
  r.get('/api/intern/medien', async (req, res, { user, query }) => {
    requireStaff(user);
    const kind = query.get('art'); const pr = query.get('produkt');
    const rows = q.all(`SELECT * FROM assets WHERE 1=1 ${kind ? 'AND kind = ?' : ''} ${pr ? 'AND (product_id = ? OR product_id IS NULL)' : ''} ORDER BY created_at DESC LIMIT 500`, ...[kind, pr].filter(Boolean));
    sendJson(res, 200, { items: rows.map(assetOut) });
  });
  r.get('/api/intern/medien/:id/analyse', async (req, res, { user, params }) => {
    requireStaff(user); const asset = q.get('SELECT * FROM assets WHERE id=?', params.id);
    if (!asset || path.extname(asset.file).toLowerCase() !== '.glb') fail(404, 'GLB-Modell nicht gefunden.');
    try { sendJson(res, 200, { inspection: inspectGlb(fs.readFileSync(path.join(ctx.uploadDir, asset.file))) }); }
    catch (err) { fail(422, err.message); }
  });
  r.del('/api/intern/medien/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'medien');
    const a = q.get('SELECT * FROM assets WHERE id = ?', params.id); if (!a) fail(404, 'Datei nicht gefunden.');
    const used = q.all('SELECT id FROM products WHERE draft LIKE ?', '%/media/' + a.id + '%').map(x => x.id)
      .concat(q.all('SELECT DISTINCT product_id id FROM product_versions WHERE definition LIKE ?', '%/media/' + a.id + '%').map(x => x.id));
    if (used.length) fail(409, `Die Datei wird noch verwendet (${[...new Set(used)].join(', ')}). Bitte zuerst dort entfernen.`);
    try { fs.unlinkSync(path.join(ctx.uploadDir, a.file)); } catch { /* bereits entfernt */ }
    q.run('DELETE FROM assets WHERE id = ?', a.id);
    audit(user.username, 'medium-geloescht', a.name);
    sendJson(res, 200, { ok: true });
  });

  /* ---------- Benutzer ---------- */
  r.get('/api/intern/benutzer', async (req, res, { user }) => {
    requireStaff(user, 'benutzer');
    sendJson(res, 200, { items: q.all('SELECT id, username, name, email, role, active, created_at, last_login, must_change FROM users ORDER BY name'), roles: ROLES });
  });
  r.post('/api/intern/benutzer', async (req, res, { user }) => {
    requireStaff(user, 'benutzer');
    const b = await readJson(req);
    const un = String(b.username || '').trim().toLowerCase();
    if (!/^[a-z0-9.\-_]{3,40}$/.test(un)) fail(400, 'Der Benutzername darf nur Kleinbuchstaben, Ziffern, Punkt und Bindestrich enthalten (3–40 Zeichen).');
    if (!ROLES[b.role]) fail(400, 'Bitte eine Rolle auswählen.');
    if (q.get('SELECT id FROM users WHERE username = ?', un)) fail(409, 'Diesen Benutzernamen gibt es bereits.');
    const pw = generateAccessCode();
    q.run('INSERT INTO users(username, name, email, role, pw, must_change, active, created_at) VALUES(?,?,?,?,?,1,1,?)', un, b.name || un, b.email || '', b.role, hashPassword(pw), now());
    audit(user.username, 'benutzer-angelegt', un, { role: b.role });
    sendJson(res, 200, { ok: true, startpasswort: pw });
  });
  r.put('/api/intern/benutzer/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'benutzer');
    const u = q.get('SELECT * FROM users WHERE id = ?', params.id); if (!u) fail(404, 'Benutzer nicht gefunden.');
    const b = await readJson(req);
    if (u.id === user.id && (b.active === false || (b.role && b.role !== 'admin'))) fail(409, 'Sie können sich nicht selbst sperren oder Ihre eigene Verwaltungsrolle entfernen.');
    q.run('UPDATE users SET name = ?, email = ?, role = ?, active = ? WHERE id = ?', b.name ?? u.name, b.email ?? u.email, ROLES[b.role] ? b.role : u.role, b.active === undefined ? u.active : (b.active ? 1 : 0), u.id);
    let pw;
    if (b.neuesPasswort) { pw = generateAccessCode(); q.run('UPDATE users SET pw = ?, must_change = 1 WHERE id = ?', hashPassword(pw), u.id); q.run("DELETE FROM sessions WHERE kind = 'mitarbeiter' AND subject_id = ?", u.id); }
    audit(user.username, 'benutzer-geaendert', u.username);
    sendJson(res, 200, { ok: true, startpasswort: pw });
  });
  r.put('/api/intern/ich/einstellungen', async (req, res, { user }) => {
    requireStaff(user);
    const b = await readJson(req);
    q.run('UPDATE users SET prefs = ? WHERE id = ?', JSON.stringify({ ...(user.prefs || {}), ...b }), user.id);
    sendJson(res, 200, { ok: true });
  });

  /* ---------- Protokoll & Einstellungen ---------- */
  r.get('/api/intern/protokoll', async (req, res, { user, query }) => {
    requireStaff(user, 'protokoll');
    const s = '%' + String(query.get('suche') || '') + '%';
    sendJson(res, 200, { items: q.all('SELECT * FROM audit WHERE actor LIKE ? OR action LIKE ? OR object LIKE ? ORDER BY id DESC LIMIT 500', s, s, s).map(a => ({ ...a, details: parse(a.details, null) })) });
  });
  r.get('/api/intern/einstellungen', async (req, res, { user }) => {
    requireStaff(user);
    sendJson(res, 200, { company: getSetting('company', {}), families: getSetting('families', []), sap: getSetting('sap', {}), texte: getSetting('texte', {}) });
  });
  r.put('/api/intern/einstellungen', async (req, res, { user }) => {
    requireStaff(user, 'einstellungen');
    const b = await readJson(req);
    for (const k of ['company', 'families', 'sap', 'texte']) if (b[k] !== undefined) setSetting(k, b[k]);
    audit(user.username, 'einstellungen', Object.keys(b).join(','));
    sendJson(res, 200, { ok: true });
  });
}

function clampRabatt(v) { const n = Number(String(v ?? 0).replace(',', '.')); return Number.isFinite(n) ? Math.max(0, Math.min(60, n)) : 0; }
function customerOut(c) {
  return { id: c.id, kundennummer: c.kundennummer, firma: c.firma, ansprechpartner: c.ansprechpartner, email: c.email, telefon: c.telefon, strasse: c.strasse, plz: c.plz, ort: c.ort, land: c.land,
    rabatt: c.rabatt, preisgruppe: c.preisgruppe, notiz: c.notiz, betreuerId: c.betreuer_id, betreuer: c.betreuer || null, active: !!c.active, mustChange: !!c.must_change, createdAt: c.created_at, lastLogin: c.last_login, anzahl: c.anzahl, letzte: c.letzte };
}
function assetOut(a) { return { id: a.id, name: a.name, mime: a.mime, size: a.size, kind: a.kind, url: '/media/' + a.id, productId: a.product_id, createdAt: a.created_at, createdBy: a.created_by }; }
function listItem(c) {
  const s = parse(c.summary, {});
  let kunde = c.firma, nr = c.kundennummer;
  if (!kunde && c.customer_id) { const k = q.get('SELECT kundennummer, firma FROM customers WHERE id = ?', c.customer_id); if (k) { kunde = k.firma; nr = k.kundennummer; } }
  const kontakt = parse(c.kontakt, null);
  return { id: c.id, nummer: c.nummer, status: c.status, statusName: statusName(c.status), title: c.title, product_id: c.product_id, productName: s.productName || c.product_id, quantity: c.quantity,
    net: s.bom && s.bom.complete ? s.bom.net * (c.quantity || 1) : null, base: s.numbers ? s.numbers.base : '', kundennummer: nr || '', firma: kunde || (kontakt ? (kontakt.unternehmen || kontakt.name) + ' (ohne Kundennr.)' : ''),
    gast: !c.customer_id, source: c.source, thumb: c.thumb, created_at: c.created_at, updated_at: c.updated_at, submitted_at: c.submitted_at,
    bearbeiter: c.bearbeiter_id ? (q.get('SELECT name FROM users WHERE id = ?', c.bearbeiter_id) || {}).name : '' };
}

/** Startpunkte für neue Produkte im No-Code-Editor */
export function blankDefinition(vorlage, name) {
  const base = { schema: 1, id: 'neu', name: name || 'Neues Produkt', family: 'betrieb', category: '', brand: 'SCHÄFER Betriebseinrichtungen', tagline: '', description: '', dataStatus: 'entwurf', sources: [], images: [], facts: [],
    groups: [{ id: 'masse', name: 'Maße' }, { id: 'farbe', name: 'Farbe' }, { id: 'ausstattung', name: 'Ausstattung' }], characteristics: [], rules: [], positions: [{ id: 'grundartikel', role: 'main', name: 'Grundartikel', group: 'Grundartikel', qty: 1, keys: [], rows: [], restrict: true }],
    pricing: { currency: 'EUR', vat: 0.19, source: '' }, numbering: { prefix: 'NEU' }, presets: [], model: { type: 'none' } };
  if (vorlage === 'schrank') {
    base.model = { type: 'builder', builder: 'cabinet', params: { width: '{breite}', height: '{hoehe}', depth: '{tiefe}', bodyColor: '{farbe.korpus}', frontColor: '{farbe.front}', front: 'doors', shelves: '{fachboeden}' } };
    base.characteristics = [
      { id: 'breite', name: 'Breite', group: 'masse', type: 'choice', display: 'buttons', values: [{ id: '800', name: '800 mm', code: '08' }, { id: '1000', name: '1.000 mm', code: '10' }], default: '800' },
      { id: 'hoehe', name: 'Höhe', group: 'masse', type: 'choice', display: 'buttons', values: [{ id: '1950', name: '1.950 mm', code: '19' }], default: '1950' },
      { id: 'tiefe', name: 'Tiefe', group: 'masse', type: 'choice', display: 'buttons', values: [{ id: '500', name: '500 mm', code: '05' }], default: '500' },
      { id: 'farbe', name: 'Farbe', group: 'farbe', type: 'choice', display: 'swatches', values: [{ id: '020', name: 'Lichtgrau / Lichtgrau', korpus: '7035', front: '7035', code: '020' }], default: '020' },
      { id: 'fachboeden', name: 'Fachböden', group: 'ausstattung', type: 'choice', display: 'buttons', values: [{ id: '4', name: '4 Fachböden', code: '' }], default: '4' },
    ];
    base.positions[0].keys = ['breite', 'hoehe', 'tiefe', 'farbe'];
  } else if (vorlage === 'glb') {
    base.model = { type: 'glb', url: '', scale: 1, rotateY: 0, nodes: [], materials: [], movements: [], animations: [] };
  } else if (vorlage === 'bilder') {
    base.model = { type: 'images', images: [] };
  }
  return base;
}

function inspectProductModel(model, ctx) {
  if (!model || model.type !== 'glb' || !model.url) return [];
  const match=/^\/media\/([a-z0-9]+)$/i.exec(model.url);
  if (!match) return [{level:'fehler',area:'Darstellung',message:'Bitte das GLB-Modell in die Medienbibliothek hochladen, damit Zuordnungen geprüft werden können.'}];
  const asset=q.get('SELECT file FROM assets WHERE id=?',match[1]);
  if (!asset) return [{level:'fehler',area:'Darstellung',message:'Das zugeordnete Modell ist nicht in der Medienbibliothek vorhanden.'}];
  try { return modelIssues(model,inspectGlb(fs.readFileSync(path.join(ctx.uploadDir,asset.file)))); }
  catch(err) { return [{level:'fehler',area:'Darstellung',message:err.message}]; }
}
