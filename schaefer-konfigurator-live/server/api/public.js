/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Katalog und Kundenportal
   ---------------------------------------------------------------------
   Inhalt
     1. Katalog und Produkt              GET /api/katalog, /api/produkt/:id
     2. Endproduktnummer                 POST /api/nummer, GET /api/nummer/:nr
     3. Unverbindliche Anfrage (Gast)    POST /api/anfrage
     4. Meine Konfigurationen (Kunde)    GET/POST /api/meine/konfigurationen …
        – auch die vom Vertrieb geteilten; beide Seiten bearbeiten denselben Stand
     5. Export (JSON, Excel, CSV)        GET /api/konfigurationen/:id/export
   ===================================================================== */
import { q } from '../lib/db.js';
import { readJson, sendJson, sendFile, fail } from '../lib/http.js';
import { requireCustomer, requireStaff, clientIp, checkThrottle, noteFailure, validEmail } from '../lib/auth.js';
import { productRow, isLive, publishedDefinition, draftDefinition, catalog } from '../lib/products.js';
import { STATUS, saveConfiguration, changeStatus, configOut, eventsFor, addEvent, loadForUser, computeConfiguration, registerNumber } from '../lib/configs.js';
import { exportPacket, toJson, toSapCsv, toXlsx } from '../lib/exporters.js';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export function registerPublic(r) {
  /* ---------------------------------------------------------------
     1. Katalog und Produkt
     --------------------------------------------------------------- */
  r.get('/api/katalog', async (req, res, { user }) => sendJson(res, 200, { items: await catalog(user) }));
  r.get('/api/produkt/:id', async (req, res, { user, params, query }) => {
    const p = await productRow(params.id);
    if (!p) fail(404, 'Dieses Produkt gibt es nicht.', { hinweis: 'Bitte zur Startseite zurückkehren.', code: 'produkt_fehlt' });
    let def = null;
    if (query.get('entwurf') === '1') { requireStaff(user, null); def = await draftDefinition(p.id); }
    else if (isLive(p)) def = await publishedDefinition(p.id);
    else if (user && user.kind === 'staff') def = await draftDefinition(p.id);
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.', { hinweis: 'Es wird gerade überarbeitet. Bitte später erneut versuchen.', code: 'nicht_veroeffentlicht' });
    const discount = user && user.kind === 'kunde' ? (user.rabatt || 0) / 100 : 0;
    sendJson(res, 200, { definition: def, priceList: {}, discount, preview: !!def._draft, texte: {} });
  });

  /* ---------------------------------------------------------------
     2. Endproduktnummer
     --------------------------------------------------------------- */
  r.post('/api/nummer', async (req, res, { user }) => {
    const b = await readJson(req, 64 * 1024);
    const p = await productRow(String(b.productId || ''));
    const def = p && (isLive(p) ? await publishedDefinition(p.id) : (user && user.kind === 'staff' ? await draftDefinition(p.id) : null));
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.', { code: 'nicht_veroeffentlicht' });
    const { ev } = computeConfiguration(def, b.values);
    sendJson(res, 200, { nummer: await registerNumber(def, ev), typenschluessel: ev.numbers.typeKey });
  });
  r.get('/api/nummer/:nr', async (req, res, { params }) => {
    const nr = clip(params.nr, 80).toUpperCase();
    const row = await q.one('SELECT * FROM product_numbers WHERE nummer = $1 OR nummer = $2', nr, nr.replace(/O/g, '0').replace(/[IL]/g, '1'));
    if (!row) fail(404, 'Diese Nummer ist nicht bekannt.', { hinweis: 'Bitte die Schreibweise prüfen (Format z. B. KS-1A2B3C4D-X). Die Prüfziffer am Ende erkennt Tippfehler.', code: 'nummer_unbekannt' });
    const values = {};
    for (const part of row.canonical.slice(row.canonical.indexOf('|') + 1).split(';')) { const i = part.indexOf('='); if (i > 0) values[part.slice(0, i)] = part.slice(i + 1); }
    sendJson(res, 200, { nummer: row.nummer, productId: row.product_id, values, typenschluessel: row.type_key });
  });

  /* ---------------------------------------------------------------
     3. Unverbindliche Anfrage ohne Konto
     --------------------------------------------------------------- */
  r.post('/api/anfrage', async (req, res, { user }) => {
    const b = await readJson(req, 600 * 1024);
    if (b.website) fail(400, 'Anfrage abgelehnt.', { code: 'spam' });     // Honigtopf-Feld
    const k = b.kontakt || {};
    if (!clip(k.name, 120) || !validEmail(k.email)) fail(400, 'Bitte Ihren Namen und eine gültige E-Mail-Adresse angeben.', { hinweis: 'Wir brauchen beides, um Ihnen antworten zu können.', code: 'kontakt_fehlt' });
    if (!b.einwilligung) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', { code: 'einwilligung' });
    const ipKey = 'anfrage:' + clientIp(req);
    await checkThrottle(ipKey); await noteFailure(ipKey);   // höchstens 6 Anfragen je 15 Minuten und Adresse
    const kontakt = { name: clip(k.name, 120), unternehmen: clip(k.unternehmen, 160), email: clip(k.email, 160).toLowerCase(), telefon: clip(k.telefon, 60), plz: clip(k.plz, 10), ort: clip(k.ort, 80) };
    const customer = user && user.kind === 'kunde' ? user : null;
    const c = await saveConfiguration({ productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb,
      customerId: customer ? customer.id : null, shared: !!customer, status: 'uebermittelt', source: customer ? 'kunde' : 'gast', kontakt,
      actor: customer || { kind: 'gast', id: null, name: kontakt.name } });
    sendJson(res, 200, { ok: true, vorgang: c.id, nummer: c.nummer });
  });

  /* ---------------------------------------------------------------
     4. Meine Konfigurationen (Kunde)
     --------------------------------------------------------------- */
  r.get('/api/meine/konfigurationen', async (req, res, { user }) => {
    requireCustomer(user);
    const rows = await q.all("SELECT * FROM configurations WHERE customer_id = $1 AND shared = true AND status <> 'archiviert' ORDER BY updated_at DESC LIMIT 300", user.id);
    sendJson(res, 200, { items: await Promise.all(rows.map(c => configOut(c))), statuses: STATUS });
  });
  r.get('/api/meine/konfigurationen/:id', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await loadForUser(user, params.id);
    sendJson(res, 200, { item: await configOut(c, { withDefinition: true }), events: await eventsFor(c.id, false) });
  });
  r.post('/api/meine/konfigurationen', async (req, res, { user }) => {
    requireCustomer(user);
    const b = await readJson(req, 600 * 1024);
    let c;
    if (b.id) {
      await loadForUser(user, b.id);
      c = await saveConfiguration({ id: b.id, expectedRevision: b.revision, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb, actor: user });
    } else {
      c = await saveConfiguration({ productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb, customerId: user.id, ownerId: user.ownerId || null, shared: true, source: 'kunde', actor: user });
    }
    if (b.submit) c = await changeStatus(c, 'uebermittelt', user, b.kommentar ? 'Kommentar: ' + clip(b.kommentar, 500) : 'Vom Kunden an SCHÄFER gesendet');
    sendJson(res, 200, { item: await configOut(c) });
  });
  r.post('/api/meine/konfigurationen/:id/uebermitteln', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await loadForUser(user, params.id);
    if (!['entwurf', 'rueckfrage'].includes(c.status)) fail(409, `Diese Konfiguration ist bereits „${STATUS[c.status].name}“.`, { hinweis: 'Den aktuellen Stand sehen Sie im Verlauf. Für Änderungen schreiben Sie Ihrer Ansprechperson eine Nachricht.', code: 'bereits_uebermittelt' });
    const b = await readJson(req, 8192);
    const n = await changeStatus(c, 'uebermittelt', user, b.kommentar ? 'Kommentar: ' + clip(b.kommentar, 500) : 'Vom Kunden an SCHÄFER gesendet');
    sendJson(res, 200, { item: await configOut(n) });
  });
  r.post('/api/meine/konfigurationen/:id/nachricht', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await loadForUser(user, params.id);
    const b = await readJson(req, 16 * 1024);
    const text = clip(b.text, 2000); if (!text) fail(400, 'Bitte eine Nachricht eingeben.', { code: 'text_fehlt' });
    await addEvent(c.id, user, 'nachricht', text);
    await q.run('UPDATE configurations SET updated_at = now() WHERE id = $1', c.id);
    sendJson(res, 200, { events: await eventsFor(c.id, false) });
  });
  r.post('/api/meine/konfigurationen/:id/kopieren', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await loadForUser(user, params.id);
    const n = await saveConfiguration({ productId: c.product_id, values: c.vals, title: `${c.title} (Kopie)`.slice(0, 160), quantity: c.quantity, thumb: c.thumb, customerId: user.id, ownerId: c.owner_id, shared: true, source: 'kunde', actor: user });
    sendJson(res, 200, { item: await configOut(n) });
  });
  r.del('/api/meine/konfigurationen/:id', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await loadForUser(user, params.id);
    if (c.status !== 'entwurf' || c.source !== 'kunde') fail(409, 'Diese Konfiguration kann nicht gelöscht werden.', { hinweis: c.source !== 'kunde' ? 'Sie wurde von Ihrer Ansprechperson angelegt. Bitte eine Nachricht schreiben, wenn sie nicht mehr gebraucht wird.' : 'Bereits gesendete Konfigurationen bleiben für die Nachvollziehbarkeit erhalten.', code: 'nicht_loeschbar' });
    await q.run('DELETE FROM configurations WHERE id = $1', c.id);
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     5. Export
     --------------------------------------------------------------- */
  r.get('/api/konfigurationen/:id/export', async (req, res, { user, params, query }) => {
    if (!user) fail(401, 'Bitte zuerst anmelden.', { code: 'nicht_angemeldet' });
    const c = await loadForUser(user, params.id);
    const s = c.summary || {};
    const def = s.definition || await publishedDefinition(c.product_id, c.product_version);
    if (!def) fail(404, 'Die Produktdaten zu dieser Konfiguration fehlen.', { code: 'definition_fehlt' });
    const customer = c.customer_id ? await q.one('SELECT * FROM customers WHERE id = $1', c.customer_id) : null;
    // Gespeicherte Stückliste und Preise sind maßgeblich – spätere Preisänderungen verändern kein Angebot
    const ev = s.bom && s.numbers ? { bom: s.bom, numbers: s.numbers } : computeConfiguration(def, c.vals, customer ? Number(customer.rabatt) : 0).ev;
    const rows = s.technicalRows || [];
    const p = exportPacket({ conf: c, def, ev, rows, customer, settings: {} });
    p.nummern.endproduktnummer = c.nummer || p.nummern.endproduktnummer;
    const base = `${c.id}_${String(c.nummer || def.id).replace(/[^\w-]+/g, '_')}`;
    const fmt = query.get('format') || 'json';
    if (fmt === 'json') sendFile(res, toJson(p), { type: 'application/json; charset=utf-8', name: base + '.json' });
    else if (fmt === 'xlsx') sendFile(res, toXlsx(p), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: base + '.xlsx' });
    else if (fmt === 'csv' && user.kind === 'staff') sendFile(res, toSapCsv(p), { type: 'text/csv; charset=utf-8', name: base + '_SAP.csv' });
    else fail(400, 'Dieses Exportformat gibt es nicht.', { hinweis: 'Möglich sind JSON und Excel (Mitarbeiter zusätzlich SAP-CSV).', code: 'format' });
  });
}
