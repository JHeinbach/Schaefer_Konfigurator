/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Mitarbeiterbereich
   ---------------------------------------------------------------------
   Inhalt
     1. Übersicht (Startseite)              GET  /api/intern/uebersicht
     2. Kunden (eigene + Eingang)           /api/intern/kunden …
        anlegen, ändern, übernehmen, einladen (Link), sperren, zuordnen
     3. Konfigurationen                     /api/intern/konfigurationen …
        anlegen, ändern (Revision), an Kunden senden (teilen), übernehmen,
        Status, Nachrichten, Kopie
     4. Team (nur Verwaltung)               /api/intern/team …
        Registrierungen freischalten, Rolle ändern, sperren, Passwort-Link, löschen
     4b Einmal-Zugangscodes (Verwaltung)    /api/intern/zugangscodes …
        anlegen (auch mehrere), widerrufen, löschen; Konten aus Code-Zugängen
     5. Produkte (Produkt-Assistent)        /api/intern/produkte …
     6. Medien (Bilder, GLB)                /api/intern/medien …
     7. Protokoll (nur Verwaltung)          GET /api/intern/protokoll

   Rechte: siehe ROLES in server/lib/auth.js. Vertrieb sieht nur eigene Kunden
   und den gemeinsamen Eingang (noch niemandem zugeordnet). Fremde Datensätze
   werden wie „nicht gefunden“ behandelt.
   ===================================================================== */
import { q, tx, audit } from '../lib/db.js';
import { readJson, readBody, sendJson, sendFile, fail } from '../lib/http.js';
import { config } from '../lib/config.js';
import { requireStaff, can, ROLES, normEmail, validEmail, createLinkToken, endSessionsOf, clientIp } from '../lib/auth.js';
import { productRow, productListItem, draftDefinition, publishedDefinition, createProduct, saveDraft, publishProduct, setProductStatus, discardDraft, restoreVersion, issuesFor, isLive } from '../lib/products.js';
import { STATUS, staffScope, loadForUser, saveConfiguration, changeStatus, configOut, eventsFor, addEvent, statusName } from '../lib/configs.js';
import { ingestAsset, listAssets, assetOut, newUploadName } from '../lib/assets.js';
import { storageMode, handleBlobUploadToken, getObjectBuffer, deleteObject, UPLOAD_TYPES } from '../lib/storage.js';
import { evaluate, combinationCount, charById, nameOf } from '../../shared/engine.js';
import { modelIssues } from '../../shared/model-contract.js';
import { listToXlsx } from '../lib/exporters.js';
import { createCodes, listCodes, listCodeAccounts, codeOut, MINUTEN, TAGE } from '../lib/access-codes.js';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const linkUrl = (req, token, page) => `${config.publicUrl || `${config.secure ? 'https' : 'http'}://${req.headers.host}`}/${page}?link=${encodeURIComponent(token)}`;

/* Kunden-Sichtbarkeit: Verwaltung alle; Vertrieb eigene + noch nicht zugeordnete (Eingang) */
function customerScope(user, i = 1) {
  if (can(user, 'kunden_alle')) return { sql: 'TRUE', params: [] };
  return { sql: `(k.owner_id = $${i} OR k.owner_id IS NULL)`, params: [user.id] };
}
async function loadCustomer(user, id, { write = false } = {}) {
  requireStaff(user, 'kunden');
  const k = await q.one('SELECT * FROM customers WHERE id = $1', Number(id) || 0);
  const visible = k && (can(user, 'kunden_alle') || k.owner_id === user.id || k.owner_id === null);
  if (!visible) fail(404, 'Dieser Kunde wurde nicht gefunden.', { hinweis: 'Vielleicht wird er von einer Kollegin oder einem Kollegen betreut. Die Verwaltung kann die Zuordnung ändern.', code: 'kunde_fehlt' });
  if (write && !can(user, 'kunden_alle') && k.owner_id !== user.id) fail(409, 'Dieser Kunde ist noch niemandem zugeordnet.', { hinweis: 'Bitte zuerst „Betreuung übernehmen“ wählen – dann können Sie ihn bearbeiten.', code: 'nicht_uebernommen' });
  return k;
}
function customerOut(k) {
  return { id: k.id, kundennummer: k.kundennummer || '', firma: k.firma, ansprechpartner: k.ansprechpartner, email: k.email || '', telefon: k.telefon, strasse: k.strasse, plz: k.plz, ort: k.ort, land: k.land,
    rabatt: Number(k.rabatt) || 0, notiz: k.notiz, ownerId: k.owner_id, owner: k.owner_name || null, loginStatus: k.login_status, source: k.source, createdAt: k.created_at, lastLogin: k.last_login, zugangscode: k.access_code_id || null,
    anzahl: k.anzahl !== undefined ? Number(k.anzahl) : undefined };
}
function listItem(c) {
  const s = c.summary || {};
  return { id: c.id, nummer: c.nummer, status: c.status, statusName: statusName(c.status), title: c.title, productId: c.product_id, productName: s.productName || c.product_id,
    quantity: c.quantity, net: s.bom && s.bom.complete ? Math.round(s.bom.net * c.quantity * 100) / 100 : null, shared: c.shared, source: c.source, revision: c.revision,
    firma: c.firma || (c.kontakt ? `${c.kontakt.unternehmen || c.kontakt.name} (ohne Konto)` : ''), kundennummer: c.kundennummer || '', customerId: c.customer_id,
    ownerId: c.owner_id, owner: c.owner_name || '', thumb: c.thumb, updatedAt: c.updated_at, updatedBy: c.updated_by, submittedAt: c.submitted_at, createdAt: c.created_at };
}

export function registerStaff(r) {
  /* ---------------------------------------------------------------
     1. Übersicht
     --------------------------------------------------------------- */
  r.get('/api/intern/uebersicht', async (req, res, { user }) => {
    requireStaff(user);
    const out = { user, rollen: ROLES };
    if (can(user, 'konfigurationen')) {
      const sc = staffScope(user);
      const base = `FROM configurations c LEFT JOIN customers k ON k.id = c.customer_id WHERE ${sc.sql}`;
      out.offen = (await q.one(`SELECT COUNT(*)::int n ${base} AND c.status IN ('uebermittelt','in_bearbeitung','rueckfrage')`, ...sc.params)).n;
      out.eingang = (await q.one("SELECT COUNT(*)::int n FROM configurations c LEFT JOIN customers k ON k.id = c.customer_id WHERE c.owner_id IS NULL AND k.owner_id IS NULL AND c.status <> 'archiviert'")).n;
      out.kunden = (await q.one(can(user, 'kunden_alle') ? 'SELECT COUNT(*)::int n FROM customers' : 'SELECT COUNT(*)::int n FROM customers WHERE owner_id = $1', ...(can(user, 'kunden_alle') ? [] : [user.id]))).n;
      out.neueKunden = (await q.one('SELECT COUNT(*)::int n FROM customers WHERE owner_id IS NULL')).n;
      const rows = await q.all(`SELECT c.*, k.firma, k.kundennummer, s.name AS owner_name FROM configurations c LEFT JOIN customers k ON k.id = c.customer_id LEFT JOIN staff s ON s.id = c.owner_id WHERE ${sc.sql} ORDER BY c.updated_at DESC LIMIT 8`, ...sc.params);
      out.zuletzt = rows.map(listItem);
    }
    if (can(user, 'team')) out.wartend = (await q.one("SELECT COUNT(*)::int n FROM staff WHERE status = 'wartet'")).n;
    if (can(user, 'produkte')) out.produkte = (await q.all('SELECT * FROM products ORDER BY sort, name')).map(p => productListItem(p));
    sendJson(res, 200, out);
  });

  /* ---------------------------------------------------------------
     2. Kunden
     --------------------------------------------------------------- */
  r.get('/api/intern/kunden', async (req, res, { user, query }) => {
    requireStaff(user, 'kunden');
    const sc = customerScope(user); const p = [...sc.params]; const where = [sc.sql];
    const f = query.get('filter') || 'meine';
    if (f === 'meine' && !can(user, 'kunden_alle')) where.push(`k.owner_id = $${p.push(user.id)}`);
    if (f === 'meine' && can(user, 'kunden_alle')) where.push('k.owner_id IS NOT NULL');
    if (f === 'eingang') where.push('k.owner_id IS NULL');
    const s = clip(query.get('suche'), 80);
    if (s) { const i = p.push('%' + s.replace(/[%_\\]/g, '\\$&') + '%'); where.push(`(k.firma ILIKE $${i} OR k.ansprechpartner ILIKE $${i} OR k.email ILIKE $${i} OR k.kundennummer ILIKE $${i} OR k.ort ILIKE $${i})`); }
    const rows = await q.all(`SELECT k.*, s.name AS owner_name, (SELECT COUNT(*) FROM configurations c WHERE c.customer_id = k.id) AS anzahl FROM customers k LEFT JOIN staff s ON s.id = k.owner_id WHERE ${where.join(' AND ')} ORDER BY k.firma LIMIT 500`, ...p);
    sendJson(res, 200, { items: rows.map(customerOut) });
  });
  r.get('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    const k = await loadCustomer(user, params.id);
    const owner = k.owner_id ? await q.one('SELECT name FROM staff WHERE id = $1', k.owner_id) : null;
    const confs = await q.all('SELECT c.*, s.name AS owner_name FROM configurations c LEFT JOIN staff s ON s.id = c.owner_id WHERE c.customer_id = $1 ORDER BY c.updated_at DESC', k.id);
    const team = can(user, 'kunden_alle') ? await q.all("SELECT id, name FROM staff WHERE status = 'aktiv' AND role IN ('vertrieb','admin') ORDER BY name") : null;
    sendJson(res, 200, { item: customerOut({ ...k, owner_name: owner && owner.name }), konfigurationen: confs.map(listItem), team });
  });
  r.post('/api/intern/kunden', async (req, res, { user }) => {
    requireStaff(user, 'kunden');
    const b = await readJson(req, 16 * 1024);
    const firma = clip(b.firma, 160); if (!firma) fail(400, 'Bitte den Firmennamen eingeben.', { code: 'firma_fehlt' });
    const email = b.email ? normEmail(b.email) : null;
    if (email && !validEmail(email)) fail(400, 'Die E-Mail-Adresse ist ungültig.', { code: 'email_ungueltig' });
    const nr = clip(b.kundennummer, 20) || null;
    if (nr && !/^[A-Za-z0-9-]{3,20}$/.test(nr)) fail(400, 'Die Kundennummer darf nur Buchstaben, Ziffern und Bindestriche enthalten (3–20 Zeichen).', { code: 'kundennummer' });
    if (email && await q.one('SELECT id FROM customers WHERE email = $1', email)) fail(409, 'Diese E-Mail-Adresse gehört bereits zu einem Kunden.', { hinweis: 'Suchen Sie den Kunden in der Liste (auch unter „Eingang“). Betreut ihn jemand anderes, kann die Verwaltung ihn Ihnen zuordnen.', code: 'email_vorhanden' });
    if (nr && await q.one('SELECT id FROM customers WHERE lower(kundennummer) = lower($1)', nr)) fail(409, `Die Kundennummer ${nr} ist bereits vergeben.`, { code: 'kundennummer_vorhanden' });
    const owner = can(user, 'kunden_alle') && b.ownerId !== undefined ? (Number(b.ownerId) || null) : user.id;
    const row = await q.one(`INSERT INTO customers(kundennummer, firma, ansprechpartner, email, telefon, strasse, plz, ort, land, rabatt, notiz, owner_id, created_by)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      nr, firma, clip(b.ansprechpartner, 120), email, clip(b.telefon, 40), clip(b.strasse, 120), clip(b.plz, 10), clip(b.ort, 80), clip(b.land, 2) || 'DE', rabatt(b.rabatt), clip(b.notiz, 2000), owner, user.id);
    await audit(user.email, 'kunde-angelegt', String(row.id), { firma });
    sendJson(res, 200, { item: customerOut(row) });
  });
  r.put('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    const k = await loadCustomer(user, params.id, { write: true });
    const b = await readJson(req, 16 * 1024);
    const email = b.email !== undefined ? (b.email ? normEmail(b.email) : null) : k.email;
    if (email && !validEmail(email)) fail(400, 'Die E-Mail-Adresse ist ungültig.', { code: 'email_ungueltig' });
    if (email && email !== k.email && await q.one('SELECT id FROM customers WHERE email = $1 AND id <> $2', email, k.id)) fail(409, 'Diese E-Mail-Adresse gehört bereits zu einem anderen Kunden.', { code: 'email_vorhanden' });
    if (k.login_status === 'aktiv' && email !== k.email && k.source === 'selbst') fail(409, 'Die Anmelde-E-Mail eines selbst registrierten Kunden kann nur der Kunde ändern.', { code: 'email_gesperrt' });
    const f = (key, n) => b[key] !== undefined ? clip(b[key], n) : k[key];
    let owner = k.owner_id;
    if (b.ownerId !== undefined) { if (!can(user, 'kunden_alle')) fail(403, 'Nur die Verwaltung kann die Betreuung ändern.', { code: 'keine_berechtigung' }); owner = Number(b.ownerId) || null; }
    await q.run(`UPDATE customers SET kundennummer=$1, firma=$2, ansprechpartner=$3, email=$4, telefon=$5, strasse=$6, plz=$7, ort=$8, land=$9, rabatt=$10, notiz=$11, owner_id=$12 WHERE id=$13`,
      b.kundennummer !== undefined ? (clip(b.kundennummer, 20) || null) : k.kundennummer, f('firma', 160) || k.firma, f('ansprechpartner', 120), email, f('telefon', 40), f('strasse', 120), f('plz', 10), f('ort', 80), f('land', 2) || 'DE',
      b.rabatt !== undefined ? rabatt(b.rabatt) : k.rabatt, f('notiz', 2000), owner, k.id);
    await audit(user.email, 'kunde-geaendert', String(k.id));
    sendJson(res, 200, { item: customerOut(await q.one('SELECT * FROM customers WHERE id = $1', k.id)) });
  });
  r.post('/api/intern/kunden/:id/uebernehmen', async (req, res, { user, params }) => {
    const k = await loadCustomer(user, params.id);
    if (k.owner_id && k.owner_id !== user.id) fail(409, 'Dieser Kunde wird bereits betreut.', { code: 'schon_betreut' });
    await q.run('UPDATE customers SET owner_id = $1 WHERE id = $2 AND (owner_id IS NULL OR owner_id = $1)', user.id, k.id);
    await q.run('UPDATE configurations SET owner_id = $1 WHERE customer_id = $2 AND owner_id IS NULL', user.id, k.id);
    await audit(user.email, 'kunde-uebernommen', String(k.id));
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/kunden/:id/einladen', async (req, res, { user, params }) => {
    const k = await loadCustomer(user, params.id, { write: true });
    if (!k.email) fail(400, 'Für eine Einladung braucht der Kunde eine E-Mail-Adresse.', { hinweis: 'Bitte zuerst die E-Mail-Adresse der Ansprechperson eintragen.', code: 'email_fehlt' });
    if (k.login_status === 'gesperrt') fail(409, 'Das Kundenkonto ist gesperrt.', { hinweis: 'Zuerst entsperren.', code: 'gesperrt' });
    const purpose = k.login_status === 'aktiv' ? 'passwort' : 'einladung';
    const token = await createLinkToken({ purpose, kind: 'kunde', subjectId: k.id, createdBy: user.id });
    if (purpose === 'einladung') await q.run("UPDATE customers SET login_status = 'eingeladen' WHERE id = $1", k.id);
    await audit(user.email, purpose === 'einladung' ? 'kunde-eingeladen' : 'kunde-passwortlink', String(k.id));
    sendJson(res, 200, { link: linkUrl(req, token, 'portal'), zweck: purpose, gueltigTage: purpose === 'einladung' ? 14 : 2 });
  });
  r.post('/api/intern/kunden/:id/sperren', async (req, res, { user, params }) => {
    const k = await loadCustomer(user, params.id, { write: true });
    const b = await readJson(req, 1024);
    const st = b.gesperrt ? 'gesperrt' : (k.pw ? 'aktiv' : 'ohne');
    await q.run('UPDATE customers SET login_status = $1 WHERE id = $2', st, k.id);
    if (b.gesperrt) await endSessionsOf('kunde', k.id);
    await audit(user.email, b.gesperrt ? 'kunde-gesperrt' : 'kunde-entsperrt', String(k.id));
    sendJson(res, 200, { ok: true, loginStatus: st });
  });
  // Kunde löschen (nur Verwaltung): Konto und Kundendaten weg; Konfigurationen bleiben ohne Kundenbezug erhalten
  r.del('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden_alle');
    const k = await loadCustomer(user, params.id);
    await tx(async () => {
      await q.run("DELETE FROM sessions WHERE kind = 'kunde' AND subject_id = $1", k.id);
      await q.run("DELETE FROM tokens WHERE kind = 'kunde' AND subject_id = $1", k.id);
      await q.run('DELETE FROM customers WHERE id = $1', k.id);
    });
    await audit(user.email, 'kunde-geloescht', String(k.id), { firma: k.firma, email: k.email });
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     3. Konfigurationen
     --------------------------------------------------------------- */
  r.get('/api/intern/konfigurationen', async (req, res, { user, query }) => {
    requireStaff(user, 'konfigurationen');
    const sc = staffScope(user); const p = [...sc.params]; const where = [sc.sql];
    const f = query.get('filter') || 'meine';
    if (f === 'meine') where.push(`(c.owner_id = $${p.push(user.id)} OR k.owner_id = $${p.length})`);
    if (f === 'eingang') where.push('(c.owner_id IS NULL AND k.owner_id IS NULL)');
    const st = query.get('status');
    if (st === 'offen') where.push("c.status IN ('uebermittelt','in_bearbeitung','rueckfrage')");
    else if (st && STATUS[st]) where.push(`c.status = $${p.push(st)}`);
    else where.push("c.status <> 'archiviert'");
    if (query.get('kunde')) where.push(`c.customer_id = $${p.push(Number(query.get('kunde')) || 0)}`);
    const s = clip(query.get('suche'), 80);
    if (s) { const i = p.push('%' + s.replace(/[%_\\]/g, '\\$&') + '%'); where.push(`(c.id ILIKE $${i} OR c.nummer ILIKE $${i} OR c.title ILIKE $${i} OR k.firma ILIKE $${i} OR k.kundennummer ILIKE $${i} OR c.kontakt::text ILIKE $${i})`); }
    const rows = await q.all(`SELECT c.*, k.firma, k.kundennummer, s.name AS owner_name FROM configurations c LEFT JOIN customers k ON k.id = c.customer_id LEFT JOIN staff s ON s.id = c.owner_id WHERE ${where.join(' AND ')} ORDER BY c.updated_at DESC LIMIT 500`, ...p);
    const items = rows.map(listItem);
    if (query.get('format') === 'xlsx') { sendFile(res, listToXlsx(items.map(i => ({ ...i, product_id: i.productId, submitted_at: i.submittedAt, bearbeiter: i.owner, base: '' }))), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: `Konfigurationen_${new Date().toISOString().slice(0, 10)}.xlsx` }); return; }
    sendJson(res, 200, { items, statuses: STATUS });
  });
  r.get('/api/intern/konfigurationen/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await loadForUser(user, params.id);
    sendJson(res, 200, { item: await configOut(c, { staff: true, withDefinition: true }), events: await eventsFor(c.id, true), statuses: STATUS });
  });
  r.post('/api/intern/konfigurationen', async (req, res, { user }) => {
    requireStaff(user, 'konfigurationen');
    const b = await readJson(req, 600 * 1024);
    let customerId = null;
    if (b.customerId) customerId = (await loadCustomer(user, b.customerId, { write: true })).id;
    const c = await saveConfiguration({ productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, thumb: b.thumb, customerId, ownerId: user.id, shared: false, source: 'vertrieb', actor: user, useDraft: !!b.entwurf });
    sendJson(res, 200, { item: await configOut(c, { staff: true }) });
  });
  r.put('/api/intern/konfigurationen/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    let c = await loadForUser(user, params.id);
    const b = await readJson(req, 600 * 1024);
    if (b.values) c = await saveConfiguration({ id: c.id, expectedRevision: b.revision, values: b.values, title: b.title, quantity: b.quantity, thumb: b.thumb, kommentar: b.kommentar, actor: user });
    else if (b.title !== undefined || b.quantity !== undefined) {
      if (b.revision !== undefined && Number(b.revision) !== c.revision) fail(409, `${c.updated_by || 'Jemand'} hat diese Konfiguration inzwischen geändert.`, { hinweis: 'Bitte neu laden und erneut ändern.', code: 'veraltet' });
      await q.run('UPDATE configurations SET title = $1, quantity = $2, revision = revision + 1, updated_at = now(), updated_by = $3 WHERE id = $4', clip(b.title ?? c.title, 160), Math.max(1, Math.min(9999, Number(b.quantity ?? c.quantity) || 1)), user.name, c.id);
    }
    if (b.customerId !== undefined) {
      const cid = b.customerId ? (await loadCustomer(user, b.customerId, { write: true })).id : null;
      await q.run('UPDATE configurations SET customer_id = $1, shared = CASE WHEN $1::int IS NULL THEN false ELSE shared END, revision = revision + 1 WHERE id = $2', cid, c.id);
      await addEvent(c.id, user, 'notiz', cid ? 'Kunde zugeordnet' : 'Kundenzuordnung entfernt', true);
    }
    if (b.status && b.status !== c.status) c = await changeStatus(await q.one('SELECT * FROM configurations WHERE id = $1', c.id), b.status, user, clip(b.statusText, 500));
    const fresh = await q.one('SELECT * FROM configurations WHERE id = $1', c.id);
    sendJson(res, 200, { item: await configOut(fresh, { staff: true, withDefinition: true }), events: await eventsFor(c.id, true) });
  });
  /* An den Kunden senden: Kunde sieht die Konfiguration im Portal und kann mitarbeiten */
  r.post('/api/intern/konfigurationen/:id/teilen', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await loadForUser(user, params.id);
    if (!c.customer_id) fail(400, 'Bitte zuerst einen Kunden zuordnen.', { hinweis: 'Oben bei „Kunde“ den Kunden wählen oder neu anlegen. Danach kann die Konfiguration geteilt werden.', code: 'kunde_fehlt' });
    const k = await loadCustomer(user, c.customer_id, { write: true });
    const b = await readJson(req, 4096);
    if (b.teilen === false) {
      await q.run('UPDATE configurations SET shared = false, revision = revision + 1 WHERE id = $1', c.id);
      await addEvent(c.id, user, 'notiz', 'Freigabe für den Kunden aufgehoben', true);
      sendJson(res, 200, { ok: true, shared: false }); return;
    }
    await q.run('UPDATE configurations SET shared = true, owner_id = COALESCE(owner_id, $1), revision = revision + 1 WHERE id = $2', user.id, c.id);
    await addEvent(c.id, user, 'geteilt', `${user.name} hat Ihnen diese Konfiguration freigegeben. Sie können sie ansehen, ändern und an SCHÄFER zurücksenden.`);
    let link = null, zweck = null;
    if (k.email && ['ohne', 'eingeladen'].includes(k.login_status)) {
      const token = await createLinkToken({ purpose: 'einladung', kind: 'kunde', subjectId: k.id, configId: c.id, createdBy: user.id });
      await q.run("UPDATE customers SET login_status = 'eingeladen' WHERE id = $1", k.id);
      link = linkUrl(req, token, 'portal'); zweck = 'einladung';
    } else if (k.login_status === 'aktiv') link = `${config.publicUrl || `${config.secure ? 'https' : 'http'}://${req.headers.host}`}/konfigurator?p=${encodeURIComponent(c.product_id)}&vorgang=${encodeURIComponent(c.id)}`;
    await audit(user.email, 'konfiguration-geteilt', c.id, { kunde: k.id });
    sendJson(res, 200, { ok: true, shared: true, link, zweck, email: k.email || '', hinweis: !k.email ? 'Der Kunde hat noch keine E-Mail-Adresse. Bitte beim Kunden eintragen, dann kann er eingeladen werden.' : '' });
  });
  r.post('/api/intern/konfigurationen/:id/uebernehmen', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await loadForUser(user, params.id);
    if (c.owner_id && c.owner_id !== user.id) fail(409, 'Diese Konfiguration wird bereits betreut.', { code: 'schon_betreut' });
    await tx(async () => {
      await q.run('UPDATE configurations SET owner_id = $1, revision = revision + 1 WHERE id = $2', user.id, c.id);
      if (c.customer_id) await q.run('UPDATE customers SET owner_id = $1 WHERE id = $2 AND owner_id IS NULL', user.id, c.customer_id);
      if (c.status === 'uebermittelt') await changeStatus(c, 'in_bearbeitung', user, 'Betreuung übernommen');
      await addEvent(c.id, user, 'notiz', `Betreuung übernommen von ${user.name}`, true);
    });
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/konfigurationen/:id/nachricht', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await loadForUser(user, params.id);
    const b = await readJson(req, 16 * 1024);
    const text = clip(b.text, 4000); if (!text) fail(400, 'Bitte einen Text eingeben.', { code: 'text_fehlt' });
    if (!b.intern && !c.shared && c.customer_id) fail(409, 'Der Kunde sieht diese Konfiguration noch nicht.', { hinweis: 'Zuerst „An Kunden senden“ wählen – oder die Nachricht als interne Notiz speichern.', code: 'nicht_geteilt' });
    await addEvent(c.id, user, b.intern ? 'notiz' : 'nachricht', text, !!b.intern);
    if (!b.intern && b.rueckfrage && c.status !== 'rueckfrage') await changeStatus(c, 'rueckfrage', user, 'Rückfrage an den Kunden');
    await q.run('UPDATE configurations SET updated_at = now() WHERE id = $1', c.id);
    sendJson(res, 200, { events: await eventsFor(c.id, true) });
  });
  r.post('/api/intern/konfigurationen/:id/kopieren', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await loadForUser(user, params.id);
    const n = await saveConfiguration({ productId: c.product_id, values: c.vals, title: `${c.title} (Kopie)`.slice(0, 160), quantity: c.quantity, thumb: c.thumb, customerId: c.customer_id, ownerId: user.id, shared: false, source: 'vertrieb', actor: user });
    sendJson(res, 200, { item: await configOut(n, { staff: true }) });
  });

  /* ---------------------------------------------------------------
     4. Team (Verwaltung)
     --------------------------------------------------------------- */
  r.get('/api/intern/team', async (req, res, { user }) => {
    requireStaff(user, 'team');
    const items = await q.all('SELECT id, email, name, phone, role, status, created_at AS "createdAt", approved_at AS "approvedAt", last_login AS "lastLogin", access_code_id AS "zugangscode" FROM staff ORDER BY status, name');
    sendJson(res, 200, { items, rollen: ROLES });
  });
  r.put('/api/intern/team/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    const u = await q.one('SELECT * FROM staff WHERE id = $1', Number(params.id) || 0);
    if (!u) fail(404, 'Dieses Teammitglied gibt es nicht.', { code: 'mitarbeiter_fehlt' });
    const b = await readJson(req, 4096);
    const role = b.role !== undefined ? b.role : u.role, status = b.status !== undefined ? b.status : u.status;
    if (!ROLES[role]) fail(400, 'Unbekannte Rolle.', { code: 'rolle' });
    if (!['wartet', 'aktiv', 'gesperrt'].includes(status)) fail(400, 'Unbekannter Status.', { code: 'status' });
    if (u.id === user.id && (role !== 'admin' || status !== 'aktiv')) fail(409, 'Sie können sich nicht selbst sperren oder Ihre Verwaltungsrolle entfernen.', { hinweis: 'Das schützt davor, dass niemand mehr verwalten kann. Bitten Sie eine andere Person aus der Verwaltung.', code: 'selbst' });
    await q.run('UPDATE staff SET role = $1, status = $2, approved_at = CASE WHEN $2 = \'aktiv\' AND approved_at IS NULL THEN now() ELSE approved_at END, approved_by = CASE WHEN $2 = \'aktiv\' AND approved_by IS NULL THEN $3::int ELSE approved_by END WHERE id = $4', role, status, user.id, u.id);
    if (status !== 'aktiv' || role !== u.role) await endSessionsOf('staff', u.id);
    await audit(user.email, 'mitarbeiter-geaendert', u.email, { role, status });
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/team/:id/passwort-link', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    const u = await q.one('SELECT * FROM staff WHERE id = $1', Number(params.id) || 0);
    if (!u) fail(404, 'Dieses Teammitglied gibt es nicht.', { code: 'mitarbeiter_fehlt' });
    const token = await createLinkToken({ purpose: 'passwort', kind: 'staff', subjectId: u.id, createdBy: user.id });
    await audit(user.email, 'mitarbeiter-passwortlink', u.email);
    sendJson(res, 200, { link: linkUrl(req, token, 'intern/'), gueltigTage: 2 });
  });
  // Teammitglied löschen: nicht sich selbst; betreute Kunden und Konfigurationen kommen in den Eingang
  r.del('/api/intern/team/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    const u = await q.one('SELECT * FROM staff WHERE id = $1', Number(params.id) || 0);
    if (!u) fail(404, 'Dieses Teammitglied gibt es nicht.', { code: 'mitarbeiter_fehlt' });
    if (u.id === user.id) fail(409, 'Sie können Ihr eigenes Konto nicht löschen.', { hinweis: 'Bitten Sie eine andere Person aus der Verwaltung.', code: 'selbst' });
    await tx(async () => {
      await q.run("DELETE FROM sessions WHERE kind = 'staff' AND subject_id = $1", u.id);
      await q.run("DELETE FROM tokens WHERE kind = 'staff' AND subject_id = $1", u.id);
      await q.run('DELETE FROM staff WHERE id = $1', u.id);
    });
    await audit(user.email, 'mitarbeiter-geloescht', u.email, { name: u.name, role: u.role });
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     4b. Einmal-Zugangscodes (Verwaltung)
     --------------------------------------------------------------- */
  r.get('/api/intern/zugangscodes', async (req, res, { user }) => {
    requireStaff(user, 'zugang');
    sendJson(res, 200, { items: await listCodes(), konten: await listCodeAccounts(), schutzAktiv: config.gate.active, minuten: MINUTEN, tage: TAGE });
  });
  r.post('/api/intern/zugangscodes', async (req, res, { user }) => {
    requireStaff(user, 'zugang');
    const b = await readJson(req, 8192);
    const minutes = Number(b.minuten) || 60, days = Number(b.tage) || 7, count = Math.trunc(Number(b.anzahl) || 1);
    if (!MINUTEN.includes(minutes)) fail(400, 'Bitte eine der angebotenen Zugangsdauern wählen.', { code: 'dauer' });
    if (!TAGE.includes(days)) fail(400, 'Bitte einen der angebotenen Einlösezeiträume wählen.', { code: 'einloesbar' });
    if (count < 1 || count > 20) fail(400, 'Es lassen sich 1 bis 20 Codes auf einmal anlegen.', { code: 'anzahl' });
    const rows = await createCodes({ count, label: clip(b.label, 120), notiz: clip(b.notiz, 1000), minutes, days, staffId: user.id });
    const base = config.publicUrl || `${config.secure ? 'https' : 'http'}://${req.headers.host}`;
    await audit(user.email, 'zugangscode-erstellt', rows.map(x => '#' + x.id).join(', '), { label: clip(b.label, 120), minuten: minutes, tage: days, anzahl: count });
    sendJson(res, 200, { codes: rows.map(x => ({ ...codeOut(x), code: x.code, link: `${base}/zugang?code=${encodeURIComponent(x.code)}` })) });
  });
  r.post('/api/intern/zugangscodes/:id/widerrufen', async (req, res, { user, params }) => {
    requireStaff(user, 'zugang');
    const n = await q.run('UPDATE access_codes SET revoked_at = now(), revoked_by = $1 WHERE id = $2 AND revoked_at IS NULL', user.id, Number(params.id) || 0);
    if (!n) fail(404, 'Dieser Code ist nicht mehr vorhanden oder bereits widerrufen.', { hinweis: 'Bitte die Liste neu laden.', code: 'code_fehlt' });
    await audit(user.email, 'zugangscode-widerrufen', '#' + params.id);
    sendJson(res, 200, { ok: true });
  });
  r.del('/api/intern/zugangscodes/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'zugang');
    // Herkunft der Konten bleibt nachvollziehbar: Codes mit Konten nur widerrufen, nicht löschen
    const used = await q.one('SELECT (SELECT COUNT(*) FROM customers WHERE access_code_id = $1) + (SELECT COUNT(*) FROM staff WHERE access_code_id = $1) AS n', Number(params.id) || 0);
    if (Number(used.n)) fail(409, 'Mit diesem Code wurden Konten angelegt – er bleibt deshalb in der Liste.', { hinweis: 'Zum Beenden des Zugangs „Widerrufen“ wählen. Die Konten verwalten oder löschen Sie unten unter „Konten aus Zugangscodes“.', code: 'code_hat_konten' });
    const n = await q.run('DELETE FROM access_codes WHERE id = $1', Number(params.id) || 0);
    if (!n) fail(404, 'Dieser Code ist nicht mehr vorhanden.', { hinweis: 'Bitte die Liste neu laden.', code: 'code_fehlt' });
    await audit(user.email, 'zugangscode-geloescht', '#' + params.id);
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     5. Produkte
     --------------------------------------------------------------- */
  r.get('/api/intern/produkte', async (req, res, { user }) => {
    requireStaff(user);
    const rows = await q.all("SELECT p.*, (SELECT COUNT(*)::int FROM configurations c WHERE c.product_id = p.id) AS n FROM products p ORDER BY p.status = 'archiviert', p.sort, p.name");
    sendJson(res, 200, { items: rows.map(p => ({ ...productListItem(p), konfigurationen: p.n })), darfBearbeiten: can(user, 'produkte'), darfFreigeben: can(user, 'freigabe') });
  });
  r.get('/api/intern/produkte/:id', async (req, res, { user, params }) => {
    requireStaff(user);
    const p = await productRow(params.id); if (!p) fail(404, 'Dieses Produkt gibt es nicht.', { code: 'produkt_fehlt' });
    const def = await draftDefinition(p.id);
    const versions = await q.all('SELECT version, published_at AS "publishedAt", published_by AS "publishedBy", note FROM product_versions WHERE product_id = $1 ORDER BY version DESC', p.id);
    sendJson(res, 200, { product: productListItem(p, def), definition: def, revision: p.draft_revision, versions, issues: await issuesFor(def, await modelCheck(def.model)), combinations: combinationCount(def), darfBearbeiten: can(user, 'produkte'), darfFreigeben: can(user, 'freigabe') });
  });
  r.get('/api/intern/produkte/:id/version/:v', async (req, res, { user, params }) => {
    requireStaff(user);
    const def = await publishedDefinition(params.id, Number(params.v)); if (!def) fail(404, 'Diese Version gibt es nicht.', { code: 'version_fehlt' });
    sendJson(res, 200, { definition: def });
  });
  r.post('/api/intern/produkte', async (req, res, { user }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 16 * 1024);
    sendJson(res, 200, { id: await createProduct({ name: b.name, vorlage: b.vorlage, kopieVon: b.kopieVon }, user) });
  });
  r.put('/api/intern/produkte/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 5 * 1024 * 1024);
    const saved = await saveDraft(params.id, b.definition, user, b.expectedRevision);
    sendJson(res, 200, { ok: true, ...saved, issues: await issuesFor(b.definition, await modelCheck(b.definition.model)), combinations: combinationCount(b.definition) });
  });
  r.post('/api/intern/produkte/:id/testen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 5 * 1024 * 1024);
    const def = b.definition || await draftDefinition(params.id);
    if (!def) fail(404, 'Dieses Produkt gibt es nicht.', { code: 'produkt_fehlt' });
    sendJson(res, 200, sampleTest(def));
  });
  r.post('/api/intern/produkte/:id/veroeffentlichen', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    const b = await readJson(req, 8192);
    const def = await draftDefinition(params.id);
    const r2 = await publishProduct(params.id, user, b.notiz, b.expectedRevision, def ? await modelCheck(def.model) : []);
    sendJson(res, 200, { ok: true, ...r2 });
  });
  r.post('/api/intern/produkte/:id/status', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    const b = await readJson(req, 4096);
    await setProductStatus(params.id, b.status, user, b.expectedRevision);
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/produkte/:id/verwerfen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 4096);
    await discardDraft(params.id, user, b.expectedRevision);
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/produkte/:id/version', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 4096);
    sendJson(res, 200, { ok: true, ...(await restoreVersion(params.id, b.version, user, b.expectedRevision)) });
  });

  /* ---------------------------------------------------------------
     6. Medien
     --------------------------------------------------------------- */
  r.get('/api/intern/medien', async (req, res, { user, query }) => {
    requireStaff(user);
    const art = ['bild', 'modell'].includes(query.get('art')) ? query.get('art') : null;
    sendJson(res, 200, { items: await listAssets(art), modus: storageMode() });
  });
  r.get('/api/intern/medien/:id', async (req, res, { user, params }) => {
    requireStaff(user);
    const a = await q.one('SELECT * FROM assets WHERE id = $1', clip(params.id, 30));
    if (!a) fail(404, 'Diese Datei gibt es nicht.', { code: 'datei_fehlt' });
    sendJson(res, 200, { item: assetOut(a) });
  });
  /* lokal: Datei direkt im Anfragekörper (bis 150 MB) */
  r.post('/api/intern/medien', async (req, res, { user, query }) => {
    requireStaff(user, 'medien');
    if (storageMode() === 'blob') fail(400, 'Auf dem Server werden Dateien direkt in den Speicher geladen.', { hinweis: 'Bitte die Seite neu laden – der Upload wählt dann automatisch den richtigen Weg.', code: 'falscher_weg' });
    const name = clip(query.get('name'), 160);
    const t = UPLOAD_TYPES[(name.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase()];
    const buf = await readBody(req, t ? t.max : 25 * 1024 * 1024);
    sendJson(res, 200, await ingestAsset(buf, name, user, { productId: clip(query.get('produkt'), 60) || null }));
  });
  /* Vercel: Upload-Token für den direkten Browser-Upload (und Bestätigung von Vercel Blob) */
  r.post('/api/intern/medien/blob-token', async (req, res, { user }) => {
    const b = await readJson(req, 64 * 1024);
    if (b.type === 'blob.generate-client-token') {
      requireStaff(user, 'medien');
      if (req.headers['x-skp'] !== '1') fail(403, 'Anfrage abgelehnt (Herkunft).', { code: 'herkunft' });
    } else if (b.type !== 'blob.upload-completed') fail(400, 'Unbekannte Upload-Anfrage.', { code: 'upload_typ' });
    try { sendJson(res, 200, await handleBlobUploadToken(req, b, user || { id: 0 })); }
    catch (e) { fail(400, 'Der Upload wurde abgelehnt: ' + e.message, { hinweis: 'Erlaubt sind JPG, PNG, WebP (bis 25 MB) und GLB (bis 150 MB).', code: 'upload_abgelehnt' }); }
  });
  r.post('/api/intern/medien/start', async (req, res, { user }) => {
    requireStaff(user, 'medien');
    const b = await readJson(req, 4096);
    const ext = (String(b.name || '').match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase();
    if (!UPLOAD_TYPES[ext]) fail(415, `Der Dateityp „${ext || 'ohne Endung'}“ wird nicht unterstützt.`, { hinweis: 'Erlaubt sind Bilder (JPG, PNG, WebP) und 3D-Modelle im Format GLB.', code: 'dateityp' });
    sendJson(res, 200, { modus: storageMode(), pfad: storageMode() === 'blob' ? newUploadName(ext) : null });
  });
  r.post('/api/intern/medien/registrieren', async (req, res, { user }) => {
    requireStaff(user, 'medien');
    const b = await readJson(req, 4096);
    const key = String(b.pfad || '');
    if (!/^eingang\/[a-z0-9]{20}\.[a-z]{3,4}$/.test(key)) fail(400, 'Ungültiger Upload.', { code: 'pfad_ungueltig' });
    const buf = await getObjectBuffer(key);
    if (!buf) fail(404, 'Die hochgeladene Datei wurde nicht gefunden.', { hinweis: 'Der Upload ist vermutlich abgebrochen. Bitte erneut hochladen.', code: 'upload_fehlt' });
    try { sendJson(res, 200, await ingestAsset(buf, clip(b.name, 160) || key.split('/')[1], user, { productId: clip(b.produkt, 60) || null })); }
    finally { await deleteObject(key); }
  });

  /* ---------------------------------------------------------------
     7. Protokoll
     --------------------------------------------------------------- */
  r.get('/api/intern/protokoll', async (req, res, { user, query }) => {
    requireStaff(user, 'protokoll');
    const s = '%' + clip(query.get('suche'), 80).replace(/[%_\\]/g, '\\$&') + '%';
    sendJson(res, 200, { items: await q.all('SELECT * FROM audit WHERE actor ILIKE $1 OR action ILIKE $1 OR object ILIKE $1 ORDER BY id DESC LIMIT 500', s) });
  });
}

/* ---------------------------------------------------------------------
   Hilfen
   --------------------------------------------------------------------- */
function rabatt(v) { const n = Number(String(v ?? 0).replace(',', '.')); return Number.isFinite(n) ? Math.max(0, Math.min(60, Math.round(n * 100) / 100)) : 0; }

/** GLB-Zuordnungen gegen den Optimierungsbericht prüfen (Bauteil-, Material-, Animationsnamen) */
async function modelCheck(model) {
  if (!model || model.type !== 'glb') return [];
  const issues = modelIssues(model).map(i => ({ ...i, step: 'darstellung' }));
  if (!model.assetId) return issues;
  const a = await q.one('SELECT report FROM assets WHERE id = $1', model.assetId);
  if (!a) return [...issues, { level: 'fehler', area: 'Darstellung', step: 'darstellung', message: 'Das zugeordnete 3D-Modell ist nicht mehr vorhanden.', hint: 'Bitte das Modell erneut hochladen oder ein anderes wählen.' }];
  const meta = { nodes: (a.report.bauteile || []).map(name => ({ name })), materials: (a.report.materialien || []).map(name => ({ name })), animations: (a.report.animationen || []).map(name => ({ name })) };
  return [...issues, ...modelIssues(model, meta).filter(i => !issues.some(x => x.message === i.message))].map(i => ({ ...i, step: 'darstellung', hint: i.hint || 'Im Schritt „3D-Darstellung“ die Zuordnung neu wählen.' }));
}

/** Stichprobe: 500 zufällige Auswahlen – zeigt in Worten, welche Kombinationen noch keinen Artikel haben */
function sampleTest(def) {
  const chars = (def.characteristics || []).filter(c => (c.type || 'choice') === 'choice' && (c.values || []).length);
  const out = { gesamt: 0, ohneArtikel: 0, ohnePreis: 0, angepasst: 0, beispiele: [] };
  const seen = new Set();
  let seed = 11; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 500; i++) {
    const inp = {}; for (const c of chars) inp[c.id] = c.values[Math.floor(rnd() * c.values.length)].id;
    let ev; try { ev = evaluate(def, inp); } catch (e) { return { ...out, fehler: 'Die Auswertung ist fehlgeschlagen: ' + e.message }; }
    out.gesamt++;
    if (ev.bom.mainMissing) {
      out.ohneArtikel++;
      const text = chars.map(c => `${c.name}: ${nameOf(charById(def, c.id), ev.values[c.id])}`).join(' · ');
      if (!seen.has(text) && out.beispiele.length < 6) { seen.add(text); out.beispiele.push(text); }
    }
    if (!ev.bom.complete) out.ohnePreis++;
    if (ev.adjustments.length) out.angepasst++;
  }
  return out;
}
export { isLive };
