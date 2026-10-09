/* Öffentliche Schnittstellen: Anmeldung, Produktkatalog, Kundenportal, Anfragen */
import { q, now, parse, audit, getSetting } from '../lib/db.js';
import { readJson, sendJson, sendFile, fail } from '../lib/http.js';
import { hashPassword, verifyPassword, checkPasswordPolicy, createSession, destroySession, requireCustomer, requireStaff, checkThrottle, noteFailure, noteSuccess, clientIp } from '../lib/auth.js';
import { productRow, publishedDefinition, draftDefinition, isLive, priceListFor, saveConfiguration, changeStatus, configOut, eventsFor, addEvent, computeConfiguration, registerNumber, STATUS, productListItem } from '../lib/services.js';
import { exportPacket, toJson, toSapCsv, toXlsx, toIdocXml } from '../lib/exporters.js';
import { runDueReleases } from '../lib/product-workflow.js';
import { combinationCount } from '../../shared/engine.js';

/** „ab“-Preis eines Produkts: günstigster Grundartikel der Artikeltabelle (Preisliste vor Produktdaten), netto ohne Kundenrabatt */
function priceFrom(def) {
  const pl = priceListFor(def); let min = null;
  for (const pos of def.positions || []) {
    if (pos.role !== 'main') continue;
    for (const r of pos.rows && pos.rows.length ? pos.rows : [pos]) {
      const sap = String(r.sap ?? pos.sap ?? ''), v = !sap.includes('{') && pl[sap] !== undefined ? pl[sap] : r.price;
      if (typeof v === 'number' && Number.isFinite(v) && v > 0 && (min === null || v < min)) min = v;
    }
  }
  return min;
}

export function registerPublic(r, ctx) {
  /* ---------- Anmeldung ---------- */
  r.post('/api/auth/kunde', async (req, res) => {
    const b = await readJson(req);
    const nr = String(b.kundennummer || '').trim().replace(/\s+/g, '');
    const key = 'k:' + nr.toLowerCase() + ':' + clientIp(req);
    checkThrottle(key);
    const c = nr ? q.get('SELECT * FROM customers WHERE kundennummer = ? COLLATE NOCASE', nr) : null;
    if (!c || !c.active || !verifyPassword(b.passwort || '', c.pw)) { noteFailure(key); fail(401, 'Kundennummer oder Passwort stimmen nicht. Bitte prüfen Sie Ihre Eingabe.'); }
    noteSuccess(key);
    createSession(res, 'kunde', c.id, req, ctx.secure);
    q.run('UPDATE customers SET last_login = ? WHERE id = ?', now(), c.id);
    sendJson(res, 200, { ok: true, mustChange: !!c.must_change, name: c.ansprechpartner || c.firma });
  });
  r.post('/api/auth/mitarbeiter', async (req, res) => {
    const b = await readJson(req);
    const u0 = String(b.benutzer || '').trim();
    const key = 'm:' + u0.toLowerCase() + ':' + clientIp(req);
    checkThrottle(key);
    const u = u0 ? q.get('SELECT * FROM users WHERE username = ?', u0) : null;
    if (!u || !u.active || !verifyPassword(b.passwort || '', u.pw)) { noteFailure(key); fail(401, 'Benutzername oder Passwort stimmen nicht.'); }
    noteSuccess(key);
    createSession(res, 'mitarbeiter', u.id, req, ctx.secure);
    q.run('UPDATE users SET last_login = ? WHERE id = ?', now(), u.id);
    audit(u.username, 'anmeldung', 'mitarbeiterbereich');
    sendJson(res, 200, { ok: true, mustChange: !!u.must_change, name: u.name });
  });
  r.post('/api/auth/abmelden', async (req, res) => { destroySession(req, res, ctx.secure); sendJson(res, 200, { ok: true }); });
  r.get('/api/auth/ich', async (req, res, { user }) => sendJson(res, 200, { user }));
  r.post('/api/auth/passwort', async (req, res, { user }) => {
    if (!user) fail(401, 'Bitte melden Sie sich an.');
    const b = await readJson(req);
    const tbl = user.kind === 'kunde' ? 'customers' : 'users';
    const row = q.get(`SELECT pw FROM ${tbl} WHERE id = ?`, user.id);
    if (!verifyPassword(b.alt || '', row.pw)) fail(400, 'Das bisherige Passwort bzw. der Zugangscode stimmt nicht.');
    const msg = checkPasswordPolicy(b.neu); if (msg) fail(400, msg);
    q.run(`UPDATE ${tbl} SET pw = ?, must_change = 0 WHERE id = ?`, hashPassword(b.neu), user.id);
    sendJson(res, 200, { ok: true });
  });

  /* ---------- Katalog ---------- */
  r.get('/api/katalog', async (req, res, { user }) => {
    runDueReleases();
    const staff = user && user.kind === 'mitarbeiter';
    const rows = q.all('SELECT * FROM products ORDER BY sort, name');
    const items = [];
    for (const p of rows) {
      if (!isLive(p) && !staff) continue;
      const def = isLive(p) ? publishedDefinition(p.id) : draftDefinition(p.id);
      if (!def) continue;
      const meta = productListItem(p, def);
      if (!staff) for (const key of ['hasDraft','draftUpdatedAt','draftUpdatedBy','revision','planned','dataStatus']) delete meta[key];
      items.push({ ...meta, live: isLive(p), description: def.description || '', facts: def.facts || [], images: def.images || [], combinations: combinationCount(def), brand: def.brand || '', external: def.externalUrl || null,
        presets: (def.presets || []).map(x => ({ id: x.id, name: x.name, description: x.description || '' })), sources: (def.sources || []).slice(0, 2), priceFrom: priceFrom(def) });
    }
    sendJson(res, 200, { items, families: getSetting('families', []) });
  });
  r.get('/api/produkt/:id', async (req, res, { user, params, query }) => {
    runDueReleases();
    const p = productRow(params.id); if (!p) fail(404, 'Dieses Produkt gibt es nicht.');
    let def = null; const wantDraft = query.get('entwurf') === '1';
    if (wantDraft) { requireStaff(user, null); def = draftDefinition(p.id); }
    else if (isLive(p)) def = publishedDefinition(p.id);
    else if (user && user.kind === 'mitarbeiter') def = draftDefinition(p.id);
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.');
    const discount = user && user.kind === 'kunde' ? (user.rabatt || 0) / 100 : 0;
    sendJson(res, 200, { definition: def, priceList: priceListFor(def), discount, preview: !!def._draft, texte: getSetting('texte', {}) });
  });

  /* ---------- Endproduktnummer: registrieren (Konfigurationscode) und wieder öffnen ---------- */
  r.post('/api/nummer', async (req, res, { user }) => {
    const b = await readJson(req, 256 * 1024);
    const p = productRow(String(b.productId || '')); if (!p) fail(404, 'Dieses Produkt gibt es nicht.');
    const def = isLive(p) ? publishedDefinition(p.id) : (user && user.kind === 'mitarbeiter' ? draftDefinition(p.id) : null);
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.');
    const { ev } = computeConfiguration(def, b.values && typeof b.values === 'object' ? b.values : {}, null);
    sendJson(res, 200, { nummer: registerNumber(def, ev), typenschluessel: ev.numbers.typeKey });
  });
  r.get('/api/nummer/:nr', async (req, res, { params }) => {
    const nr = String(params.nr || '').trim().toUpperCase();
    const row = q.get('SELECT * FROM product_numbers WHERE nummer = ?', nr) || q.get('SELECT * FROM product_numbers WHERE nummer = ?', nr.replace(/O/g, '0').replace(/[IL]/g, '1'));
    if (!row) fail(404, 'Diese Nummer ist nicht bekannt.');
    // Kanonische Form „produkt|merkmal=wert;…“ → Auswahl (Regel-Engine ergänzt beim Öffnen alles Übrige)
    const values = {};
    for (const part of row.canonical.slice(row.canonical.indexOf('|') + 1).split(';')) { const i = part.indexOf('='); if (i > 0) values[part.slice(0, i)] = part.slice(i + 1); }
    sendJson(res, 200, { nummer: row.nummer, productId: row.product_id, values, typenschluessel: row.type_key });
  });

  /* ---------- Kundenportal ---------- */
  r.get('/api/meine/konfigurationen', async (req, res, { user }) => {
    requireCustomer(user);
    const rows = q.all("SELECT * FROM configurations WHERE customer_id = ? AND status != 'archiviert' ORDER BY updated_at DESC", user.id);
    sendJson(res, 200, { items: rows.map(c => configOut(c)), statuses: STATUS });
  });
  r.get('/api/meine/konfigurationen/:id', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = q.get('SELECT * FROM configurations WHERE id = ? AND customer_id = ?', params.id, user.id); if (!c) fail(404, 'Konfiguration nicht gefunden.');
    sendJson(res, 200, { item: configOut(c, { withDefinition: true }), events: eventsFor(c.id, false) });
  });
  r.post('/api/meine/konfigurationen', async (req, res, { user }) => {
    requireCustomer(user);
    const b = await readJson(req, 1024 * 1024);
    let c;
    if (b.id) {
      const old = q.get('SELECT * FROM configurations WHERE id = ? AND customer_id = ?', b.id, user.id); if (!old) fail(404, 'Konfiguration nicht gefunden.');
      if (!(STATUS[old.status] || {}).customerEdit) fail(409, 'Diese Konfiguration wurde bereits übermittelt. Speichern Sie Änderungen als neue Konfiguration.');
      c = saveConfiguration({ id: old.id, customer: user, productId: old.product_id, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb, actor: user });
    } else {
      c = saveConfiguration({ customer: user, productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb, actor: user, status: 'entwurf' });
    }
    if (b.submit) c = changeStatus(c, 'uebermittelt', user, b.kommentar ? 'Kommentar: ' + b.kommentar : 'Vom Kunden übermittelt');
    sendJson(res, 200, { item: configOut(c) });
  });
  r.post('/api/meine/konfigurationen/:id/uebermitteln', async (req, res, { user, params }) => {
    requireCustomer(user);
    const b = await readJson(req);
    const c = q.get('SELECT * FROM configurations WHERE id = ? AND customer_id = ?', params.id, user.id); if (!c) fail(404, 'Konfiguration nicht gefunden.');
    if (!['entwurf', 'rueckfrage'].includes(c.status)) fail(409, 'Diese Konfiguration ist bereits übermittelt.');
    if (b.kommentar) q.run('UPDATE configurations SET kommentar = ? WHERE id = ?', String(b.kommentar).slice(0, 2000), c.id);
    const n = changeStatus(c, 'uebermittelt', user, b.kommentar ? 'Kommentar: ' + String(b.kommentar).slice(0, 2000) : 'Vom Kunden übermittelt');
    sendJson(res, 200, { item: configOut(n) });
  });
  r.post('/api/meine/konfigurationen/:id/nachricht', async (req, res, { user, params }) => {
    requireCustomer(user);
    const b = await readJson(req);
    const c = q.get('SELECT * FROM configurations WHERE id = ? AND customer_id = ?', params.id, user.id); if (!c) fail(404, 'Konfiguration nicht gefunden.');
    const text = String(b.text || '').trim().slice(0, 2000); if (!text) fail(400, 'Bitte geben Sie eine Nachricht ein.');
    addEvent(c.id, user, 'nachricht', { text });
    q.run('UPDATE configurations SET updated_at = ? WHERE id = ?', now(), c.id);
    sendJson(res, 200, { events: eventsFor(c.id, false) });
  });
  r.post('/api/meine/konfigurationen/:id/kopieren', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = q.get('SELECT * FROM configurations WHERE id = ? AND customer_id = ?', params.id, user.id); if (!c) fail(404, 'Konfiguration nicht gefunden.');
    const n = saveConfiguration({ customer: user, productId: c.product_id, values: parse(c.vals, {}), title: (c.title || '') + ' (Kopie)', quantity: c.quantity, thumb: c.thumb, actor: user });
    sendJson(res, 200, { item: configOut(n) });
  });
  r.del('/api/meine/konfigurationen/:id', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = q.get('SELECT * FROM configurations WHERE id = ? AND customer_id = ?', params.id, user.id); if (!c) fail(404, 'Konfiguration nicht gefunden.');
    if (c.status !== 'entwurf') fail(409, 'Übermittelte Konfigurationen können nicht gelöscht werden.');
    q.run('DELETE FROM config_events WHERE config_id = ?', c.id); q.run('DELETE FROM configurations WHERE id = ?', c.id);
    sendJson(res, 200, { ok: true });
  });

  /* ---------- Anfrage ohne Anmeldung (Gast) ---------- */
  r.post('/api/anfrage', async (req, res, { user }) => {
    const b = await readJson(req, 1024 * 1024);
    const k = b.kontakt || {};
    if (!k.name || !k.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(k.email)) fail(400, 'Bitte geben Sie Ihren Namen und eine gültige E-Mail-Adresse an.');
    if (!b.einwilligung) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.');
    if (b.website) fail(400, 'Anfrage abgelehnt.');   // Honigtopf-Feld gegen Spam
    const kontakt = { name: String(k.name).slice(0, 120), unternehmen: String(k.unternehmen || '').slice(0, 160), email: String(k.email).slice(0, 160), telefon: String(k.telefon || '').slice(0, 60), plz: String(k.plz || '').slice(0, 10), ort: String(k.ort || '').slice(0, 80) };
    const customer = user && user.kind === 'kunde' ? user : null;
    const c = saveConfiguration({ customer, productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, kommentar: String(b.kommentar || '').slice(0, 2000), thumb: b.thumb, status: 'uebermittelt', source: customer ? 'konfigurator' : 'gast', kontakt, actor: customer || { kind: 'gast', id: null, name: kontakt.name, firma: kontakt.unternehmen } });
    sendJson(res, 200, { ok: true, vorgang: c.id, nummer: c.nummer });
  });

  /* ---------- Rack-Konfigurator (IT-Racks) – Anfrage-Schnittstelle laut VEROEFFENTLICHUNG.md ---------- */
  r.post('/api/rack-anfrage', async (req, res, { user }) => {
    const b = await readJson(req, 2 * 1024 * 1024);
    const k = b.kontakt || {};
    if (!k.email && !(user && user.kind === 'kunde')) fail(400, 'E-Mail-Adresse fehlt.');
    const lines = (b.stueckliste || []).map(l => ({ pos: 'rack', role: l.gruppe === 'Schrank' ? 'main' : 'option', group: l.gruppe || '', sap: l.bestellnummer || '', shop: '', text: l.bezeichnung || '', qty: Number(l.menge) || 1, unit: l.einzelpreis ?? null, total: l.einzelpreis !== null && l.einzelpreis !== undefined ? Math.round(l.einzelpreis * (Number(l.menge) || 1) * 100) / 100 : null }));
    const summary = { productName: 'IT-Rack (Rack-Konfigurator)', rows: [{ g: 'Konfiguration', n: 'Titel', v: b.titel || '' }, { g: 'Konfiguration', n: 'Bestellnummer', v: b.bestellnummer || '' }], bom: { lines, net: b.summeNetto ?? null, complete: b.summeNetto !== null && b.summeNetto !== undefined, currency: 'EUR', vat: 0.19 }, numbers: { endNumber: b.bestellnummer || '', base: b.bestellnummer || '', typeKey: b.titel || '' } };
    const { newConfigId } = await import('../lib/services.js');
    const id = newConfigId(); const t = now();
    q.run('INSERT INTO configurations(id, nummer, customer_id, product_id, product_version, title, vals, quantity, summary, status, kommentar, kontakt, source, created_at, updated_at, submitted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      id, b.bestellnummer || '', user && user.kind === 'kunde' ? user.id : null, 'it-rack', null, b.titel || 'IT-Rack', JSON.stringify(b.zustand || {}), 1, JSON.stringify(summary), 'uebermittelt', k.anmerkungen || '', JSON.stringify(k), 'it-rack', t, t, t);
    addEvent(id, { kind: 'gast', id: null, name: k.name || 'Rack-Konfigurator' }, 'erstellt', { to: 'uebermittelt', text: 'Anfrage aus dem Rack-Konfigurator' });
    sendJson(res, 200, { ok: true, vorgang: id });
  });

  /* ---------- Exporte (Kunde: eigene; Mitarbeiter: alle) ---------- */
  r.get('/api/konfigurationen/:id/export', async (req, res, { user, params, query }) => {
    if (!user) fail(401, 'Bitte melden Sie sich an.');
    const c = q.get('SELECT * FROM configurations WHERE id = ?', params.id); if (!c) fail(404, 'Konfiguration nicht gefunden.');
    if (user.kind === 'kunde' && c.customer_id !== user.id) fail(404, 'Konfiguration nicht gefunden.');
    if (c.product_id === 'it-rack') { sendFile(res, Buffer.from(JSON.stringify({ vorgang: c.id, zustand: parse(c.vals), zusammenfassung: parse(c.summary) }, null, 2)), { type: 'application/json', name: `${c.id}.json` }); return; }
    const snapshot = parse(c.summary, {});
    const def = snapshot.definition || (c.product_version ? publishedDefinition(c.product_id, c.product_version) : null);
    if (!def) fail(404, 'Produktdefinition nicht gefunden.');
    const customer = c.customer_id ? q.get('SELECT * FROM customers WHERE id = ?', c.customer_id) : null;
    // Saved BOM/prices are the export authority; later price imports cannot alter an offer.
    const ev = snapshot.bom && snapshot.numbers ? { bom: snapshot.bom, numbers: snapshot.numbers } : computeConfiguration(def, parse(c.vals, {}), customer ? { rabatt: customer.rabatt } : null).ev;
    const rows = snapshot.technicalRows || (snapshot.rows || []).map(r => ({ group:r.g,c:r.c,name:r.n,value:r.val,valueName:r.v,code:r.code }));
    const p = exportPacket({ conf: c, def, ev, rows, customer, settings: { company: getSetting('company') } });
    p.nummern.endproduktnummer = c.nummer || p.nummern.endproduktnummer;
    const fmt = query.get('format') || 'json';
    const base = `${c.id}_${(c.nummer || def.id).replace(/[^\w\-]+/g, '_')}`;
    if (fmt === 'json') sendFile(res, toJson(p), { type: 'application/json; charset=utf-8', name: base + '.json' });
    else if (fmt === 'csv') sendFile(res, toSapCsv(p), { type: 'text/csv; charset=utf-8', name: base + '_SAP.csv' });
    else if (fmt === 'xlsx') sendFile(res, toXlsx(p), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: base + '.xlsx' });
    else if (fmt === 'idoc') sendFile(res, toIdocXml(p, getSetting('sap', {})), { type: 'application/xml; charset=utf-8', name: base + '_ORDERS05.xml' });
    else fail(400, 'Unbekanntes Format.');
    if (user.kind === 'mitarbeiter') audit(user.username, 'export', c.id, { format: fmt });
  });
}
