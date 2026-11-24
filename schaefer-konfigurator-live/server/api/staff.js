/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Mitarbeiterbereich
   ---------------------------------------------------------------------
   Inhalt
     1. Übersicht (Startseite)              GET  /api/intern/uebersicht
     2. Kunden (eigene + Eingang)           /api/intern/kunden …
        anlegen, ändern, übernehmen, einladen (6-stelliger Code, auch per E-Mail), sperren, zuordnen
     3. Konfigurationen                     /api/intern/konfigurationen …
        anlegen, ändern (Revision), an Kunden senden (teilen), übernehmen,
        Status, Nachrichten, Kopie; SAP-Export mehrerer Vorgänge;
        SAP per REST: Einrichtung ansehen, Verbindung testen, Vorschau der Nutzlast, Beleg in SAP anlegen;
        Produktblatt für die Fertigung (nur IT-Racks, PDF oder Daten)
     4. Team (nur Verwaltung)               /api/intern/team …
        Registrierungen freischalten (mit E-Mail an die Person), Rolle und Bereich ändern, sperren, SAP-Vertriebscode, Code zum Passwort-Neusetzen (per E-Mail), löschen,
        Zwei-Faktor-Anmeldung zurücksetzen (Handy verloren)
     4b Einmal-Zugangscodes (Verwaltung)    /api/intern/zugangscodes …
        anlegen (auch mehrere), widerrufen, löschen; Konten aus Code-Zugängen;
        Zugänge mit dem Entwicklerpasswort der letzten 30 Tage (Zeit, Netzadresse, Gerät)
     5. Produkte (Produkt-Assistent)        /api/intern/produkte …
        5b. KI-Import                       /api/intern/ki-import/vorlage | pruefen | uebernehmen
        5c. Kundensicht                     GET/PUT /api/intern/kundensicht – Preise anzeigen (global, je Produkt),
                                            Postfach für neue Anfragen (ändern: Freigabe-Recht)
     6. Katalog (Materialstamm, Regeln, Datenqualität)  /api/intern/katalog …
     7. Medien (Bilder, GLB)                /api/intern/medien …
     8. Protokoll (nur Verwaltung)          GET /api/intern/protokoll

   Rechte: siehe server/lib/permissions.js. Bereiche: Personen mit nur einem Bereich (Betriebseinrichtungen oder
   IT Systems) sehen nur dessen Produkte und Konfigurationen; die Verwaltung sieht beide.
   Vertrieb sieht nur eigene Kunden und den gemeinsamen
   Eingang (noch niemandem zugeordnet). Fremde Datensätze werden wie „nicht gefunden“ behandelt.
   Datenzugriff ausschließlich über server/lib/data/ – hier steht kein SQL.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { readJson, readBody, sendJson, sendFile, fail } from '../lib/http.js';
import { config, ROOT } from '../lib/config.js';
import { isProductPackage, packageIssues, packageReferences, linkPackage, packageCaseIssues, appendImportIssues } from '../../shared/product-package.js';
import { buildPromptParts, extractJson, normalizeImport, analyzeImport, correctionPrompt, ImportError, IMPORT_FORMAT, IMPORT_VERSION } from '../../shared/ai-import.js';
import { requireStaff, requireArea, can, canArea, ROLES, AREAS, normEmail, validEmail, createLinkCode, endSessionsOf, TOKEN_DAYS } from '../lib/auth.js';
import * as surfaces from '../lib/data/surfaceService.js';
import { audit, auditList, gateEntries } from '../lib/data/system.js';
import * as catalog from '../lib/data/catalogService.js';
import * as kundensicht from '../lib/data/kundensicht.js';
import * as quotes from '../lib/data/quoteService.js';
import * as customers from '../lib/data/customerService.js';
import * as profiles from '../lib/data/profileService.js';
import * as assetsDb from '../lib/data/assetService.js';
import { sampleTest } from '../lib/data/ruleEngineService.js';
import { ingestAsset, listAssets, assetOut, newUploadName, serveOriginal } from '../lib/assets.js';
import { storageMode, handleBlobUploadToken, getObjectBuffer, deleteObject, UPLOAD_TYPES } from '../lib/storage.js';
import { combinationCount } from '../../shared/engine.js';
import { aiModelContext } from '../lib/ai-model-context.js';
import { inspectGlb } from '../lib/glb-inspect.js';
import { rackCatalogInfo, evaluateRack } from '../lib/rack-engine.js';
import { assemblyIssues } from '../../shared/model-assembly.js';
import { modelIssues } from '../../shared/model-contract.js';
import { listToXlsx, exportPacket } from '../lib/exporters.js';
import { sapOverview, sapProblems, buildSapPayload, createSapClient, SapError } from '../lib/sap-rest.js';
import { produktblattPdf, produktblattDaten } from '../lib/produktblatt.js';
import { toCsv } from '../lib/tables.js';
import { removeTwoFactor } from '../lib/two-factor.js';
import { withActor } from '../lib/data/trashService.js';
import { notify, publicOrigin, pageText } from '../lib/mail.js';
import * as mails from '../lib/mail-vorlagen.js';
import { createCodes, listCodes, listCodeAccounts, codeOut, revokeCode, codeAccountCount, deleteCode, MINUTEN, TAGE } from '../lib/access-codes.js';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
/** Bereich der aufrufenden Seite (/intern = betrieb, /rack/intern = rack; Kopfzeile X-Bereich aus request.js) –
    nur, wenn die Person für diesen Bereich freigeschaltet ist (sonst 403 „bereich“) */
const areaOf = (req, user) => { const a = catalog.normArea(req.headers['x-bereich']); requireArea(user, a); return a; };
/** Produkt laden, wenn es zum Bereich der Person gehört – fremde Bereiche wie „nicht vorhanden“ @param {any} user @param {string} id */
async function productFor(user, id) {
  const p = await catalog.productRow(id);
  if (!p || !canArea(user, catalog.normArea(p.area))) fail(404, 'Dieses Produkt gibt es nicht.', { hinweis: 'Vielleicht gehört es zu einem anderen Bereich (Betriebseinrichtungen oder IT Systems).', code: 'produkt_fehlt' });
  return p;
}
/** Konfigurator eines Vorgangs (Betriebseinrichtung oder Rack) @param {string} area @param {string} productId @param {string} number */
const configuratorPath = (area, productId, number) => area === 'rack' ? `/rack?vorgang=${encodeURIComponent(number)}` : `/konfigurator?p=${encodeURIComponent(productId)}&vorgang=${encodeURIComponent(number)}`;
// Links (auch in E-Mails) nie aus der Host-Kopfzeile bauen – siehe server/lib/mail.js
const origin = req => publicOrigin(req);
/** Wo der Code eingegeben wird – als Text für E-Mail und Anzeige (z. B. „konfig.hnbdev.de/portal“) @param {'kunde' | 'staff'} kind */
const codePage = (req, kind) => pageText(origin(req), kind);

/** SAP-Fehler als verständliche Antwort (502: Fehler liegt bei SAP oder der Verbindung, nicht im Konfigurator) @param {unknown} e @returns {never} */
const sapFail = e => {
  if (e instanceof SapError) fail(502, e.message, { hinweis: e.hinweis || 'Meldung an die SAP-Basis weitergeben; der Vorgang bleibt „bereit für SAP“ und kann erneut gesendet werden.', code: 'sap_fehler' });
  const zeit = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
  fail(502, zeit ? 'SAP hat nicht rechtzeitig geantwortet.' : 'SAP ist nicht erreichbar.', { hinweis: zeit ? 'Später erneut versuchen; ggf. SAP_TIMEOUT_MS erhöhen. In SAP vorher nach der Vorgangsnummer suchen, falls der Beleg doch angelegt wurde.' : 'SAP_URL, Firewall/Freigabe für Vercel und das Zertifikat prüfen.', code: zeit ? 'sap_zeit' : 'sap_netz' });
};

export function registerStaff(r) {
  r.get('/api/intern/oberflaechen', async (req, res, { user }) => {
    requireStaff(user, 'team'); sendJson(res, 200, await surfaces.library());
  });
  r.put('/api/intern/oberflaechen/:kind/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    sendJson(res, 200, { item: await surfaces.save(params.kind, params.id, await readJson(req, 16 * 1024), user.email) });
  });
  /* ---------------------------------------------------------------
     1. Übersicht
     --------------------------------------------------------------- */
  r.get('/api/intern/uebersicht', async (req, res, { user, query }) => {
    requireStaff(user);
    const out = { user, rollen: ROLES };
    out.bereich = areaOf(req, user);
    if (can(user, 'konfigurationen')) Object.assign(out, await quotes.stats(user, areaOf(req, user)), await customers.stats(user));
    if (can(user, 'team')) out.wartend = await profiles.countPending();
    // ?zahlen=1: nur die Zähler der Seitenleiste (bei jedem Seitenwechsel) – ohne Produktliste und Produktprüfung
    if (can(user, 'produkte') && query.get('zahlen') !== '1') out.produkte = await catalog.listForStaff(areaOf(req, user), { pruefen: false });
    sendJson(res, 200, out);
  });

  /* ---------------------------------------------------------------
     2. Kunden
     --------------------------------------------------------------- */
  r.get('/api/intern/kunden', async (req, res, { user, query }) => {
    requireStaff(user, 'kunden');
    sendJson(res, 200, { items: await customers.list(user, { filter: query.get('filter') || 'meine', search: query.get('suche') || '' }) });
  });
  r.get('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const k = await customers.loadVisible(user, params.id);
    sendJson(res, 200, { item: await customers.detail(k.id), konfigurationen: await quotes.listForCustomerRecord(k.id), team: can(user, 'kunden_alle') ? await profiles.assignableTeam() : null });
  });
  r.post('/api/intern/kunden', async (req, res, { user }) => {
    requireStaff(user, 'kunden');
    const b = await readJson(req, 16 * 1024);
    const email = b.email ? normEmail(b.email) : null;
    if (email && !validEmail(email)) fail(400, 'Die E-Mail-Adresse ist ungültig.', { code: 'email_ungueltig' });
    const item = await customers.create(user, b, email);
    await audit(user.email, 'kunde-angelegt', item.id, { firma: item.firma });
    sendJson(res, 200, { item });
  });
  r.put('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const k = await customers.loadVisible(user, params.id, { write: true });
    const b = await readJson(req, 16 * 1024);
    const email = b.email !== undefined ? (b.email ? normEmail(b.email) : null) : k.email;
    if (email && !validEmail(email)) fail(400, 'Die E-Mail-Adresse ist ungültig.', { code: 'email_ungueltig' });
    const item = await customers.update(user, k, b, email);
    await audit(user.email, 'kunde-geaendert', k.id);
    sendJson(res, 200, { item });
  });
  r.post('/api/intern/kunden/:id/uebernehmen', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const k = await customers.loadVisible(user, params.id);
    await customers.takeOver(user, k);
    await audit(user.email, 'kunde-uebernommen', k.id);
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/kunden/:id/einladen', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const k = await customers.loadVisible(user, params.id, { write: true });
    if (!k.email) fail(400, 'Für eine Einladung braucht der Kunde eine E-Mail-Adresse.', { hinweis: 'Bitte zuerst die E-Mail-Adresse der Ansprechperson eintragen.', code: 'email_fehlt' });
    if (k.portal_status === 'LOCKED') fail(409, 'Das Kundenkonto ist gesperrt.', { hinweis: 'Zuerst entsperren.', code: 'gesperrt' });
    const purpose = k.portal_status === 'ACTIVE' ? 'passwort' : 'einladung';
    const code = await createLinkCode({ purpose, kind: 'kunde', subjectId: k.id, createdBy: user.id });
    if (purpose === 'einladung') await customers.setPortalStatus(k.id, 'eingeladen');
    const seite = codePage(req, 'kunde'), days = purpose === 'einladung' ? TOKEN_DAYS.einladung : TOKEN_DAYS.passwort;
    // Per E-Mail an den Kunden; der Code wird zusätzlich angezeigt (zum Weitergeben, falls die E-Mail nicht ankommt)
    const gesendet = await notify({ to: k.email, ...(purpose === 'einladung'
      ? mails.inviteCustomer({ name: customers.contactName(k), firma: k.company_name, code, page: seite, email: k.email, days, from: user.name })
      : mails.passwordLinkByTeam({ name: customers.contactName(k), kind: 'kunde', code, page: seite, email: k.email, days, from: user.name })) });
    await audit(user.email, purpose === 'einladung' ? 'kunde-eingeladen' : 'kunde-passwortlink', k.id, { email: gesendet ? 'gesendet' : 'nicht gesendet' });
    sendJson(res, 200, { code, seite, zweck: purpose, gueltigTage: days, gesendet, email: k.email });
  });
  r.post('/api/intern/kunden/:id/sperren', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden');
    const k = await customers.loadVisible(user, params.id, { write: true });
    const b = await readJson(req, 1024);
    const st = await customers.setLocked(k, !!b.gesperrt);
    if (b.gesperrt) await endSessionsOf('kunde', k.id);
    await audit(user.email, b.gesperrt ? 'kunde-gesperrt' : 'kunde-entsperrt', k.id);
    sendJson(res, 200, { ok: true, loginStatus: st });
  });
  // Kunde löschen (nur Verwaltung): landet im Papierkorb (wiederherstellbar). Mit Vorgängen (SAP-Belege) nicht – dann sperren.
  r.del('/api/intern/kunden/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'kunden_alle');
    const k = await customers.loadVisible(user, params.id);
    const r2 = await withActor(user.email, () => customers.remove(k.id));
    if (r2 === 'hat_vorgaenge') fail(409, 'Zu diesem Kunden gibt es Konfigurationen – er bleibt deshalb erhalten.', { hinweis: 'Angebote müssen nachvollziehbar bleiben. Zum Beenden des Zugangs „Sperren“ wählen.', code: 'kunde_hat_vorgaenge' });
    if (r2 === 'fehlt') fail(404, 'Dieser Kunde ist nicht mehr vorhanden.', { hinweis: 'Bitte die Liste neu laden.', code: 'kunde_fehlt' });
    await audit(user.email, 'kunde-geloescht', k.id, { firma: k.company_name, email: k.email });
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     3. Konfigurationen
     --------------------------------------------------------------- */
  r.get('/api/intern/konfigurationen', async (req, res, { user, query }) => {
    requireStaff(user, 'konfigurationen');
    const items = await quotes.listForStaff(user, { filter: query.get('filter') || 'meine', status: query.get('status') || '', customerId: query.get('kunde') || '', search: query.get('suche') || '', area: areaOf(req, user) });
    if (query.get('format') === 'xlsx') { sendFile(res, listToXlsx(items.map(i => ({ ...i, product_id: i.productId, submitted_at: i.submittedAt, bearbeiter: i.owner, base: '' }))), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: `Konfigurationen_${new Date().toISOString().slice(0, 10)}.xlsx` }); return; }
    sendJson(res, 200, { items, statuses: quotes.STATUS });
  });
  /* SAP-Export (v_sap_quote_export) aller sichtbaren Vorgänge mit SAP-Status „bereit für SAP“ oder ausgewählter Nummern */
  r.get('/api/intern/sap-export', async (req, res, { user, query }) => {
    requireStaff(user, 'konfigurationen');
    const wanted = String(query.get('vorgaenge') || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 200);
    const rows = await quotes.sapExportForStaff(user, wanted);
    const head = ['quote_number', 'quote_version', 'quote_status', 'sap_debitor_id', 'customer_company', 'sap_sales_person_code', 'position_nr', 'sap_material_nr', 'shop_article_nr', 'description', 'quantity', 'unit_of_measure', 'list_unit_price', 'discount_percent', 'net_unit_price', 'line_total_net', 'currency', 'end_product_number', 'base_material', 'type_key'];
    sendFile(res, Buffer.from(toCsv([head, ...rows.map(x => head.map(h => x[h] === null || x[h] === undefined ? '' : (/price|total|percent/.test(h) ? Number(x[h]) : x[h])))]), 'utf8'), { type: 'text/csv; charset=utf-8', name: `SAP_Export_${new Date().toISOString().slice(0, 10)}.csv` });
  });
  /* SAP per REST (server/lib/sap-rest.js, docs/SAP-REST-ANBINDUNG.md): standardmäßig aus; „probe“ zeigt nur die Nutzlast, erst „aktiv“ sendet */
  r.get('/api/intern/sap', async (req, res, { user }) => {
    requireStaff(user, 'konfigurationen');
    sendJson(res, 200, sapOverview(config.sap));
  });
  r.post('/api/intern/sap/verbindung', async (req, res, { user }) => {
    requireStaff(user, 'protokoll');
    if (config.sap.modus === 'aus') fail(409, 'Die SAP-Anbindung ist ausgeschaltet.', { hinweis: 'SAP_MODUS auf „probe“ setzen, um die Verbindung zu testen.', code: 'sap_aus' });
    const probleme = sapProblems(config.sap);
    if (probleme.length) fail(409, 'Die SAP-Anbindung ist noch nicht vollständig eingerichtet.', { hinweis: probleme.join(' '), code: 'sap_einrichtung' });
    try { sendJson(res, 200, await createSapClient(config.sap).verbindungTesten()); }
    catch (e) { sapFail(e); }
  });
  r.get('/api/intern/konfigurationen/:id/sap', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await quotes.loadForUser(user, params.id);
    const v = buildSapPayload(exportPacket(await quotes.exportData(c)), config.sap);
    sendJson(res, 200, { ...sapOverview(config.sap), sapStatus: c.sap_sync_status, beleg: c.sap_document_nr, ...v });
  });
  r.post('/api/intern/konfigurationen/:id/sap', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await quotes.loadForUser(user, params.id);
    if (config.sap.modus !== 'aktiv') fail(409, config.sap.modus === 'probe' ? 'Die SAP-Anbindung läuft im Probebetrieb und sendet nichts.' : 'Die SAP-Anbindung ist ausgeschaltet.', { hinweis: 'Die Vorschau zeigt, was gesendet würde. Zum Senden SAP_MODUS=aktiv setzen (Verwaltung).', code: 'sap_nicht_aktiv' });
    const einrichtung = sapProblems(config.sap);
    if (einrichtung.length) fail(409, 'Die SAP-Anbindung ist noch nicht vollständig eingerichtet.', { hinweis: einrichtung.join(' '), code: 'sap_einrichtung' });
    if (!['READY_FOR_SAP', 'SYNC_ERROR'].includes(c.sap_sync_status)) fail(409, c.sap_sync_status === 'SYNCED' ? `Dieser Vorgang ist schon in SAP (Beleg ${c.sap_document_nr}).` : 'Dieser Vorgang ist noch nicht bereit für SAP.', { hinweis: c.sap_sync_status === 'SYNCED' ? 'Ein zweiter Beleg wird nicht angelegt.' : 'Erst wenn der Vorgang auf „bestellt“ steht, wird er für SAP vorgemerkt.', code: 'sap_status' });
    const v = buildSapPayload(exportPacket(await quotes.exportData(c)), config.sap);
    if (v.probleme.length) fail(422, 'Der Vorgang kann so nicht an SAP gehen.', { hinweis: v.probleme.join(' '), code: 'sap_daten' });
    if (!await quotes.beginSapTransfer(c)) fail(409, 'Dieser Vorgang wird gerade schon an SAP übertragen.', { hinweis: 'Bitte einen Moment warten und die Seite neu laden.', code: 'sap_laeuft' });
    try {
      const { belegnummer } = await createSapClient(config.sap).anlegen(v.pfad, v.nutzlast);
      const neu = await quotes.setSapResult(c, { belegnummer, belegart: sapOverview(config.sap).belegartName }, user);
      sendJson(res, 200, { ok: true, beleg: belegnummer, sap: { status: neu.sap_sync_status, beleg: neu.sap_document_nr } });
    } catch (e) {
      await quotes.setSapResult(c, { fehler: e instanceof Error ? e.message : String(e) }, user);
      sapFail(e);
    }
  });
  /* Produktblatt für die Fertigung (nur IT-Racks): PDF aus den gespeicherten Vorgangsdaten (server/lib/produktblatt.js);
     ?format=json liefert dieselben Inhalte als Daten (Vorschau), ?ansehen=1 öffnet das PDF im Browser statt es herunterzuladen */
  r.get('/api/intern/konfigurationen/:id/produktblatt', async (req, res, { user, params, query }) => {
    requireStaff(user, 'konfigurationen');
    const c = await quotes.loadForUser(user, params.id);
    if (catalog.normArea((await catalog.productRow(c.product_id))?.area) !== 'rack') fail(422, 'Produktblätter gibt es bisher nur für IT-Racks.', { hinweis: 'Für Vorgänge der Betriebseinrichtung die Angebotsunterlagen (PDF) oder den Excel-Export verwenden.', code: 'produktblatt_nur_rack' });
    const paket = exportPacket(await quotes.exportData(c));
    const werte = c.ui_config_state && c.ui_config_state.values ? c.ui_config_state.values : {};
    if (query.get('format') === 'json') { sendJson(res, 200, produktblattDaten(paket, werte, { erstelltVon: user.name })); return; }
    sendFile(res, await produktblattPdf(paket, werte, { erstelltVon: user.name }), { type: 'application/pdf', name: `${c.quote_number}_Produktblatt.pdf`, inline: query.get('ansehen') === '1' });
  });
  r.get('/api/intern/konfigurationen/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await quotes.loadForUser(user, params.id);
    sendJson(res, 200, { item: await quotes.toDto(c, { staff: true, withDefinition: true }), events: await quotes.eventsFor(c.id, true), statuses: quotes.STATUS });
  });
  r.post('/api/intern/konfigurationen', async (req, res, { user }) => {
    requireStaff(user, 'konfigurationen');
    const b = await readJson(req, 600 * 1024);
    await productFor(user, clip(b.productId, 60));
    const customerId = b.customerId ? (await customers.loadVisible(user, b.customerId, { write: true })).id : null;
    const c = await quotes.save({ productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, thumb: b.thumb, customerId, ownerId: user.id, shared: false, source: 'vertrieb', actor: user, useDraft: !!b.entwurf });
    sendJson(res, 200, { item: await quotes.toDto(c, { staff: true }) });
  });
  r.put('/api/intern/konfigurationen/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    let c = await quotes.loadForUser(user, params.id);
    const b = await readJson(req, 600 * 1024);
    if (b.values) c = await quotes.save({ number: c.quote_number, expectedRevision: b.revision, values: b.values, title: b.title, quantity: b.quantity, thumb: b.thumb, kommentar: b.kommentar, actor: user });
    else if (b.title !== undefined || b.quantity !== undefined) c = await quotes.updateTitleAndQuantity(c, b, user);
    if (b.customerId !== undefined) {
      const cid = b.customerId ? (await customers.loadVisible(user, b.customerId, { write: true })).id : null;
      if (cid !== c.customer_id) c = await quotes.setCustomer(c, cid, user);
    }
    if (b.status && b.status !== quotes.toApiStatus(c)) c = await quotes.changeStatus(c, b.status, user, clip(b.statusText, 500));
    const fresh = await quotes.loadForUser(user, c.quote_number);
    sendJson(res, 200, { item: await quotes.toDto(fresh, { staff: true, withDefinition: true }), events: await quotes.eventsFor(c.id, true) });
  });
  /* An den Kunden senden: Kunde sieht die Konfiguration im Portal und kann mitarbeiten */
  r.post('/api/intern/konfigurationen/:id/teilen', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await quotes.loadForUser(user, params.id);
    if (!c.customer_id) fail(400, 'Bitte zuerst einen Kunden zuordnen.', { hinweis: 'Oben bei „Kunde“ den Kunden wählen oder neu anlegen. Danach kann die Konfiguration geteilt werden.', code: 'kunde_fehlt' });
    const k = await customers.loadVisible(user, c.customer_id, { write: true });
    const b = await readJson(req, 4096);
    if (b.teilen === false) { await quotes.setShared(c, false, user); sendJson(res, 200, { ok: true, shared: false }); return; }
    await quotes.setShared(c, true, user);
    let link = null, code = null, seite = null, zweck = null, gesendet = false;
    if (k.email && ['NONE', 'INVITED'].includes(k.portal_status)) {
      code = await createLinkCode({ purpose: 'einladung', kind: 'kunde', subjectId: k.id, quoteId: c.id, createdBy: user.id });
      await customers.setPortalStatus(k.id, 'eingeladen');
      seite = codePage(req, 'kunde'); zweck = 'einladung';
      gesendet = await notify({ to: k.email, ...mails.inviteCustomer({ name: customers.contactName(k), firma: k.company_name, code, page: seite, email: k.email, days: TOKEN_DAYS.einladung, from: user.name, konfiguration: c.quote_number }) });
    } else if (k.portal_status === 'ACTIVE') link = `${origin(req)}${configuratorPath((await catalog.productRow(c.product_id))?.area || 'betrieb', c.product_id, c.quote_number)}`;
    await audit(user.email, 'konfiguration-geteilt', c.quote_number, { kunde: k.id });
    sendJson(res, 200, { ok: true, shared: true, link, code, seite, gueltigTage: code ? TOKEN_DAYS.einladung : null, zweck, gesendet, email: k.email || '', hinweis: !k.email ? 'Der Kunde hat noch keine E-Mail-Adresse. Bitte beim Kunden eintragen, dann kann er eingeladen werden.' : '' });
  });
  r.post('/api/intern/konfigurationen/:id/uebernehmen', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    await quotes.takeOver(await quotes.loadForUser(user, params.id), user);
    sendJson(res, 200, { ok: true });
  });
  r.post('/api/intern/konfigurationen/:id/nachricht', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await quotes.loadForUser(user, params.id);
    const b = await readJson(req, 16 * 1024);
    const text = clip(b.text, 4000); if (!text) fail(400, 'Bitte einen Text eingeben.', { code: 'text_fehlt' });
    if (!b.intern && !c.is_shared_with_customer && c.customer_id) fail(409, 'Der Kunde sieht diese Konfiguration noch nicht.', { hinweis: 'Zuerst „An Kunden senden“ wählen – oder die Nachricht als interne Notiz speichern.', code: 'nicht_geteilt' });
    await quotes.addEvent(c.id, user, b.intern ? 'notiz' : 'nachricht', text, !!b.intern);
    if (!b.intern && b.rueckfrage && c.status !== 'CLARIFICATION') await quotes.changeStatus(c, 'rueckfrage', user, 'Rückfrage an den Kunden');
    await quotes.touch(c);
    sendJson(res, 200, { events: await quotes.eventsFor(c.id, true) });
  });
  r.post('/api/intern/konfigurationen/:id/kopieren', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    const c = await quotes.loadForUser(user, params.id);
    const n = await quotes.copy(c, user, { customerId: c.customer_id, ownerId: user.id, shared: false, source: 'vertrieb' });
    sendJson(res, 200, { item: await quotes.toDto(n, { staff: true }) });
  });

  /* ---------------------------------------------------------------
     4. Team (Verwaltung)
     --------------------------------------------------------------- */
  r.get('/api/intern/team', async (req, res, { user }) => {
    requireStaff(user, 'team');
    sendJson(res, 200, { items: await profiles.listTeam(), rollen: ROLES, bereiche: AREAS });
  });
  r.put('/api/intern/team/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    const u = await profiles.findById(params.id);
    if (!u) fail(404, 'Dieses Teammitglied gibt es nicht.', { code: 'mitarbeiter_fehlt' });
    const current = profiles.toDto(u);
    const b = await readJson(req, 4096);
    const role = b.role !== undefined ? b.role : current.role, status = b.status !== undefined ? b.status : current.status;
    if (!ROLES[role]) fail(400, 'Unbekannte Rolle.', { code: 'rolle' });
    if (!['wartet', 'aktiv', 'gesperrt'].includes(status)) fail(400, 'Unbekannter Status.', { code: 'status' });
    // Bereich (Betriebseinrichtungen / IT Systems / beide); die Verwaltung hat ohnehin immer beide
    const area = b.bereich !== undefined ? b.bereich : current.bereich;
    if (!profiles.STAFF_AREAS.includes(area)) fail(400, 'Unbekannter Bereich.', { hinweis: 'Möglich sind Betriebseinrichtungen, IT Systems oder beide Konfiguratoren.', code: 'bereich_unbekannt' });
    if (u.id === user.id && (role !== 'admin' || status !== 'aktiv')) fail(409, 'Sie können sich nicht selbst sperren oder Ihre Verwaltungsrolle entfernen.', { hinweis: 'Das schützt davor, dass niemand mehr verwalten kann. Bitten Sie eine andere Person aus der Verwaltung.', code: 'selbst' });
    let sapCode;
    if (b.sapCode !== undefined) {
      sapCode = clip(b.sapCode, 20);
      if (sapCode && !/^[A-Za-z0-9_-]{1,20}$/.test(sapCode)) fail(400, 'Der SAP-Vertriebscode darf nur Buchstaben, Ziffern, _ und - enthalten (höchstens 20 Zeichen).', { code: 'sap_code' });
      if (sapCode && await profiles.sapCodeTaken(sapCode, u.id)) fail(409, `Der SAP-Vertriebscode ${sapCode} ist bereits vergeben.`, { code: 'sap_code_vorhanden' });
    }
    await profiles.updateMember(u.id, { role, status, area, sapCode }, user.id);
    if (status !== 'aktiv' || role !== current.role) await endSessionsOf('staff', u.id);
    await audit(user.email, 'mitarbeiter-geaendert', u.email, { role, status, bereich: area, ...(sapCode !== undefined ? { sapCode } : {}) });
    // Freischaltung: die Person erfährt es per E-Mail (Fehler beim Versand ändern nichts an der Freischaltung)
    let gesendet = false;
    if (current.status === 'wartet' && status === 'aktiv') gesendet = await notify({ to: u.email, ...mails.staffApproved({ name: u.full_name, roleName: ROLES[role].name, page: codePage(req, 'staff') }) });
    sendJson(res, 200, { ok: true, gesendet });
  });
  r.post('/api/intern/team/:id/passwort-link', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    const u = await profiles.findById(params.id);
    if (!u) fail(404, 'Dieses Teammitglied gibt es nicht.', { code: 'mitarbeiter_fehlt' });
    const code = await createLinkCode({ purpose: 'passwort', kind: 'staff', subjectId: u.id, createdBy: user.id });
    const seite = codePage(req, 'staff');
    const gesendet = await notify({ to: u.email, ...mails.passwordLinkByTeam({ name: u.full_name, kind: 'staff', code, page: seite, email: u.email, days: TOKEN_DAYS.passwort, from: user.name }) });
    await audit(user.email, 'mitarbeiter-passwortlink', u.email, { email: gesendet ? 'gesendet' : 'nicht gesendet' });
    sendJson(res, 200, { code, seite, gueltigTage: TOKEN_DAYS.passwort, gesendet, email: u.email });
  });
  // Zwei-Faktor zurücksetzen (z. B. Handy und Wiederherstellungscodes verloren): nicht für sich selbst, beendet alle Sitzungen
  r.post('/api/intern/team/:id/zwei-faktor-zuruecksetzen', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    const u = await profiles.findById(params.id);
    if (!u) fail(404, 'Dieses Teammitglied gibt es nicht.', { code: 'mitarbeiter_fehlt' });
    if (u.id === user.id) fail(409, 'Ihre eigene Zwei-Faktor-Anmeldung kann nur eine andere Person aus der Verwaltung zurücksetzen.', { hinweis: 'Das schützt davor, dass ein fremder Zugriff auf Ihre Sitzung den zweiten Faktor entfernt.', code: 'selbst' });
    if (!(await removeTwoFactor(u.id))) fail(409, 'Für dieses Konto ist keine Zwei-Faktor-Anmeldung eingerichtet.', { hinweis: 'Bitte die Liste neu laden.', code: 'zwei_faktor_aus' });
    await endSessionsOf('staff', u.id);
    await audit(user.email, 'zwei-faktor-zurueckgesetzt', u.email, { name: u.full_name });
    sendJson(res, 200, { ok: true });
  });
  // Teammitglied löschen: nicht sich selbst; betreute Kunden kommen in den Eingang, das Konto in den Papierkorb. Mit eigenen Vorgängen nicht – dann sperren.
  r.del('/api/intern/team/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'team');
    const u = await profiles.findById(params.id);
    if (!u) fail(404, 'Dieses Teammitglied gibt es nicht.', { code: 'mitarbeiter_fehlt' });
    if (u.id === user.id) fail(409, 'Sie können Ihr eigenes Konto nicht löschen.', { hinweis: 'Bitten Sie eine andere Person aus der Verwaltung.', code: 'selbst' });
    const r2 = await withActor(user.email, () => profiles.removeMember(u.id));
    if (r2 === 'hat_vorgaenge') fail(409, 'Diese Person ist in Konfigurationen als Vertrieb eingetragen – das Konto bleibt deshalb erhalten.', { hinweis: 'Zum Beenden des Zugangs den Status auf „gesperrt“ setzen.', code: 'mitarbeiter_hat_vorgaenge' });
    if (r2 === 'fehlt') fail(404, 'Dieses Teammitglied gibt es nicht mehr.', { hinweis: 'Bitte die Liste neu laden.', code: 'mitarbeiter_fehlt' });
    await audit(user.email, 'mitarbeiter-geloescht', u.email, { name: u.full_name, role: u.role });
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     4b. Einmal-Zugangscodes (Verwaltung)
     --------------------------------------------------------------- */
  r.get('/api/intern/zugangscodes', async (req, res, { user }) => {
    requireStaff(user, 'zugang');
    sendJson(res, 200, { items: await listCodes(), konten: await listCodeAccounts(), schutzAktiv: config.gate.active, minuten: MINUTEN, tage: TAGE,
      passwortTage: config.gate.days, passwortZugaenge: await gateEntries(30) });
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
    if (!(await revokeCode(Number(params.id) || 0, user.id))) fail(404, 'Dieser Code ist nicht mehr vorhanden oder bereits widerrufen.', { hinweis: 'Bitte die Liste neu laden.', code: 'code_fehlt' });
    await audit(user.email, 'zugangscode-widerrufen', '#' + params.id);
    sendJson(res, 200, { ok: true });
  });
  r.del('/api/intern/zugangscodes/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'zugang');
    // Herkunft der Konten bleibt nachvollziehbar: Codes mit Konten nur widerrufen, nicht löschen
    if (await codeAccountCount(Number(params.id) || 0)) fail(409, 'Mit diesem Code wurden Konten angelegt – er bleibt deshalb in der Liste.', { hinweis: 'Zum Beenden des Zugangs „Widerrufen“ wählen. Die Konten verwalten oder löschen Sie unten unter „Konten aus Zugangscodes“.', code: 'code_hat_konten' });
    if (!(await withActor(user.email, () => deleteCode(Number(params.id) || 0)))) fail(404, 'Dieser Code ist nicht mehr vorhanden.', { hinweis: 'Bitte die Liste neu laden.', code: 'code_fehlt' });
    await audit(user.email, 'zugangscode-geloescht', '#' + params.id);
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     5. Produkte
     --------------------------------------------------------------- */
  r.get('/api/intern/produkte', async (req, res, { user }) => {
    requireStaff(user);
    sendJson(res, 200, { items: await catalog.listForStaff(areaOf(req, user)), bereich: areaOf(req, user), darfBearbeiten: can(user, 'produkte'), darfFreigeben: can(user, 'freigabe'),
      ...(areaOf(req, user) === 'rack' ? { grundmodelle: rackCatalogInfo().models.map(m => ({ id: m.id, name: m.name, line: m.line })) } : {}) });
  });
  /* 5c. Kundensicht: Preisanzeige im Konfigurator (Standard „Auf Anfrage“) und Postfach für Anfragen */
  r.get('/api/intern/kundensicht', async (req, res, { user }) => {
    requireStaff(user);
    sendJson(res, 200, { ...(await kundensicht.read()), darfAendern: can(user, 'freigabe') });
  });
  r.put('/api/intern/kundensicht', async (req, res, { user }) => {
    requireStaff(user, 'freigabe');
    const b = await readJson(req, 64 * 1024);
    if (b.vertriebEmail && !validEmail(normEmail(b.vertriebEmail))) fail(400, 'Diese E-Mail-Adresse ist ungültig.', { hinweis: 'Bitte eine Adresse wie vertrieb@firma.de eintragen oder das Feld leer lassen.', code: 'email_ungueltig' });
    sendJson(res, 200, { ...(await kundensicht.save(b, user.email)), darfAendern: true });
  });
  /* Rack-Produktpflege: Grundmodelle mit Ausführungen, alle Artikel, öffentliche Shop-Preise */
  r.get('/api/intern/rack/katalog', async (req, res, { user }) => {
    requireStaff(user);
    sendJson(res, 200, rackCatalogInfo());
  });
  r.get('/api/intern/produkte/:id', async (req, res, { user, params }) => {
    requireStaff(user);
    const p = await productFor(user, params.id);
    const def = await catalog.draftDefinition(p.id);
    sendJson(res, 200, { product: catalog.productListItem(p, def), definition: def, revision: p.draft_revision, versions: await catalog.versions(p.id), issues: await catalog.issuesFor(def, await modelCheck(def.model, def)), combinations: combinationCount(def), darfBearbeiten: can(user, 'produkte'), darfFreigeben: can(user, 'freigabe') });
  });
  r.get('/api/intern/produkte/:id/version/:v', async (req, res, { user, params }) => {
    requireStaff(user);
    await productFor(user, params.id);
    const def = await catalog.publishedDefinition(params.id, Number(params.v)); if (!def) fail(404, 'Diese Version gibt es nicht.', { code: 'version_fehlt' });
    sendJson(res, 200, { definition: def });
  });
  r.post('/api/intern/produkte', async (req, res, { user }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 16 * 1024);
    // Jeder Bereich legt nur eigene Produkte an: /rack/intern Rack-Produkte (Vorlage „rack:<Grundmodell>“), /intern alle übrigen
    const rackVorlage = String(b.vorlage || '').startsWith('rack:');
    if (b.kopieVon) { const src = await catalog.productRow(b.kopieVon); if (!src || catalog.normArea(src.area) !== areaOf(req, user)) fail(404, 'Das Produkt, das kopiert werden soll, gibt es in diesem Bereich nicht.', { code: 'vorlage_fehlt' }); }
    else if (rackVorlage !== (areaOf(req, user) === 'rack')) fail(400, areaOf(req, user) === 'rack' ? 'Bitte ein Rack-Grundmodell als Ausgangspunkt wählen.' : 'Rack-Produkte werden im Mitarbeiterbereich IT-Racks angelegt.', { hinweis: areaOf(req, user) === 'rack' ? 'Serverrack, Netzwerkrack, Colocation-Rack, Schutzschrank, PX Rack oder NT Box.' : 'Konto-Menü → „Rack-Konfigurator (intern)“, dort unter Produkte.', code: 'vorlage_bereich' });
    sendJson(res, 200, { id: await catalog.createProduct({ name: b.name, vorlage: b.vorlage, kopieVon: b.kopieVon }, user) });
  });
  r.put('/api/intern/produkte/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await productFor(user, params.id);
    const b = await readJson(req, 5 * 1024 * 1024);
    const saved = await catalog.saveDraft(params.id, b.definition, user, b.expectedRevision);
    sendJson(res, 200, { ok: true, ...saved, issues: await catalog.issuesFor(b.definition, await modelCheck(b.definition.model, b.definition)), combinations: combinationCount(b.definition) });
  });
  r.post('/api/intern/produkte/:id/testen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await productFor(user, params.id);
    const b = await readJson(req, 5 * 1024 * 1024);
    const def = b.definition || await catalog.draftDefinition(params.id);
    if (!def) fail(404, 'Dieses Produkt gibt es nicht.', { code: 'produkt_fehlt' });
    sendJson(res, 200, { ...sampleTest(def), modellBefunde: await modelCheck(def.model, def) });
  });
  r.post('/api/intern/produkte/:id/veroeffentlichen', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    await productFor(user, params.id);
    const b = await readJson(req, 8192);
    const def = await catalog.draftDefinition(params.id);
    sendJson(res, 200, { ok: true, ...(await catalog.publishProduct(params.id, user, b.notiz, b.expectedRevision, def ? await modelCheck(def.model, def) : [])) });
  });
  // Titelbild der Produktübersicht (automatisch gerendert oder gewählte Ansicht) – ohne neue Version sofort sichtbar
  r.put('/api/intern/produkte/:id/titelbild', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await productFor(user, params.id);
    const b = await readJson(req, 4096);
    sendJson(res, 200, { ok: true, ...(await catalog.setCover(params.id, b.url ?? null, user, { auto: b.auto === true, v: Number(b.v) || 1 })) });
  });
  r.post('/api/intern/produkte/:id/status', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    await productFor(user, params.id);
    const b = await readJson(req, 4096);
    await catalog.setProductStatus(params.id, b.status, user, b.expectedRevision);
    sendJson(res, 200, { ok: true });
  });
  /* Datenherkunft: echt (echte Unterlagen) oder generiert (Beispieldaten) – entscheidet, ob der Schalter „Datenquelle“ das Produkt zeigt */
  r.post('/api/intern/produkte/:id/herkunft', async (req, res, { user, params }) => {
    requireStaff(user, 'freigabe');
    await productFor(user, params.id);
    const b = await readJson(req, 4096);
    sendJson(res, 200, { ok: true, ...(await catalog.setOrigin(params.id, b.herkunft, user)) });
  });
  r.post('/api/intern/produkte/:id/verwerfen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await productFor(user, params.id);
    const b = await readJson(req, 4096);
    const result = await withActor(user.email, () => catalog.discardDraft(params.id, user, b.expectedRevision));
    sendJson(res, 200, { ok: true, ...result });
  });
  r.post('/api/intern/produkte/:id/version', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await productFor(user, params.id);
    const b = await readJson(req, 4096);
    sendJson(res, 200, { ok: true, ...(await catalog.restoreVersion(params.id, b.version, user, b.expectedRevision)) });
  });

  /* ---------------------------------------------------------------
     5b. KI-Import: Prompt holen, Antwort prüfen, als Entwurf übernehmen
     --------------------------------------------------------------- */
  r.get('/api/intern/ki-import/vorlage', async (req, res, { user, query }) => {
    requireStaff(user, 'produkte');
    const models = query.has('modelle') ? await aiModelContext(query.get('modelle').split(',')) : null;
    const parts = buildPromptParts({ produktname: clip(query.get('produktname'), 120), hinweise: clip(query.get('hinweise'), 4000), beispiel: aiExample(), modelContext: models?.context || null });
    sendJson(res, 200, { format: IMPORT_FORMAT, version: IMPORT_VERSION, dateien: models?.dateien || [], prompt: parts.prompt, anlagen: parts.anlagen });
  });
  r.post('/api/intern/ki-import/pruefen', async (req, res, { user }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 5 * 1024 * 1024);
    sendJson(res, 200, await readAiImport(b));
  });
  r.post('/api/intern/ki-import/uebernehmen', async (req, res, { user }) => {
    requireStaff(user, 'produkte');
    const b = await readJson(req, 5 * 1024 * 1024);
    const x = await readAiImport(b);   // Server prüft selbst – dem Browser wird nichts geglaubt
    if (x.bericht.issues.some(i => i.level === 'fehler' && i.area === 'Grunddaten')) fail(422, 'Die Grunddaten sind ungültig – so kann kein Entwurf angelegt werden.', { hinweis: 'Die gemeldeten Grunddaten-Fehler korrigieren (Korrektur-Prompt an die KI geben) und erneut prüfen.', code: 'ki_grunddaten', details: { issues: x.bericht.issues } });
    if (x.paket && !x.bericht.ok) fail(422, 'Das Produktpaket ist unvollständig oder fehlerhaft.', { hinweis: 'Dateien und Zuordnungen mit dem Korrektur-Prompt verbessern lassen. Pakete werden nur ohne Fehler übernommen.', code: 'ki_paket', details: { issues: x.bericht.issues } });
    if (!x.bericht.ok && !b.trotzFehlern) fail(409, `Die Daten enthalten noch ${x.bericht.counts.fehler} Fehler.`, { hinweis: 'Entweder mit dem Korrektur-Prompt von der KI verbessern lassen oder bewusst „Trotzdem als Entwurf anlegen“ wählen und im Produkt-Assistenten korrigieren. Veröffentlichen ist erst ohne Fehler möglich.', code: 'ki_fehler', details: { issues: x.bericht.issues } });
    const target = b.ziel && b.ziel !== 'neu' ? clip(b.ziel, 60) : null;
    if (target) await productFor(user, target);
    requireArea(user, catalog.areaOf(x.definition));
    sendJson(res, 200, { ok: true, ...(await catalog.importDraft(x.definition, user, { targetId: target, expectedRevision: b.expectedRevision })) });
  });

  /* ---------------------------------------------------------------
     6. Katalog (abgeleitete Sicht, nur lesen)
     --------------------------------------------------------------- */
  r.get('/api/intern/katalog/materialien', async (req, res, { user, query }) => {
    requireStaff(user);
    sendJson(res, 200, { items: await catalog.listComponents({ search: query.get('suche') || '', productId: query.get('produkt') || '' }) });
  });
  r.get('/api/intern/katalog/regeln/:produkt', async (req, res, { user, params }) => {
    requireStaff(user);
    await productFor(user, params.produkt);
    sendJson(res, 200, { items: await catalog.listRules(params.produkt) });
  });
  r.get('/api/intern/katalog/datenqualitaet', async (req, res, { user }) => {
    requireStaff(user);
    sendJson(res, 200, { items: await catalog.dataIssues() });
  });

  /* ---------------------------------------------------------------
     7. Medien
     --------------------------------------------------------------- */
  r.get('/api/intern/medien', async (req, res, { user, query }) => {
    requireStaff(user);
    const art = ['bild', 'modell'].includes(query.get('art')) ? query.get('art') : null;
    sendJson(res, 200, { items: await listAssets(art), modus: storageMode() });
  });
  r.get('/api/intern/medien/:id', async (req, res, { user, params }) => {
    requireStaff(user);
    const a = await assetsDb.findById(params.id);
    if (!a) fail(404, 'Diese Datei gibt es nicht.', { code: 'datei_fehlt' });
    sendJson(res, 200, { item: assetOut(a) });
  });
  /* Originaldatei eines 3D-Modells herunterladen, genau wie sie hochgeladen wurde */
  r.get('/api/intern/medien/:id/original', async (req, res, { user, params }) => {
    requireStaff(user);
    await serveOriginal(req, res, params.id);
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
     8. Protokoll
     --------------------------------------------------------------- */
  r.get('/api/intern/protokoll', async (req, res, { user, query }) => {
    requireStaff(user, 'protokoll');
    sendJson(res, 200, { items: await auditList(query.get('suche') || '') });
  });
}

/* ---------------------------------------------------------------------
   Hilfen
   --------------------------------------------------------------------- */
/** Antwort eines KI-Werkzeugs lesen und prüfen: { text } (Rohantwort) oder { definition } (Objekt) */
async function readAiImport(b) {
  let parsed;
  try { parsed = b.definition && typeof b.definition === 'object' ? b.definition : extractJson(b.text); }
  catch (e) { if (e instanceof ImportError) fail(422, e.message, { hinweis: e.hint, code: 'ki_json' }); throw e; }
  let n;
  try { n = normalizeImport(parsed); }
  catch (e) { if (e instanceof ImportError) fail(422, e.message, { hinweis: e.hint, code: 'ki_format' }); throw e; }
  const extra = [], paket = isProductPackage(parsed);
  if (paket) {
    const mapping = b.dateien && typeof b.dateien === 'object' && !Array.isArray(b.dateien) ? b.dateien : {};
    extra.push(...packageIssues(parsed, Object.keys(mapping)));
    const assets = new Map();
    // Ausschließlich IDs entgegennehmen, niemals vom Browser gelieferte URLs oder Metadaten.
    for (const ref of packageReferences(parsed).slice(0, 80)) {
      const id = mapping[ref.path];
      if (typeof id !== 'string' || !/^[a-z0-9]{8,20}$/.test(id)) { extra.push({ level: 'fehler', area: 'Produktpaket', message: `Datei „${ref.path}“ hat keine gültige Medienzuordnung.` }); continue; }
      const row = await assetsDb.findById(id), asset = row && assetsDb.toDto(row);
      const expected = parsed.dateien?.find?.(f => f?.pfad === ref.path);
      if (!asset || asset.kind !== ref.kind || row.sha256 !== expected?.sha256) {
        extra.push({ level: 'fehler', area: 'Produktpaket', message: `Datei „${ref.path}“ fehlt, hat den falschen Typ oder stimmt nicht mit der SHA-256-Prüfsumme überein.` });
      } else assets.set(ref.path, asset);
    }
    // Normalisierung erst nach dem Verknüpfen; alte Importantworten bleiben kompatibel.
    n = normalizeImport({ ...parsed, produkt: linkPackage(parsed, assets), format: IMPORT_FORMAT, version: IMPORT_VERSION });
    extra.push(...packageCaseIssues(parsed, n.definition));
  }
  const bericht = appendImportIssues(analyzeImport(n.definition), extra);
  if (!bericht.issues.some(i => i.level === 'fehler' && ['Grunddaten', 'Produktpaket'].includes(i.area))) appendImportIssues(bericht, await modelCheck(n.definition.model, n.definition));
  return { definition: n.definition, notes: n.notes, offeneFragen: n.openQuestions, bericht, paket, korrekturPrompt: correctionPrompt(bericht) };
}
let exampleCache = null;
function aiExample() {
  if (!exampleCache) { try { exampleCache = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'ki-import', 'beispiel-produkt.json'), 'utf8')); } catch { exampleCache = null; } }
  return exampleCache;
}
/** GLB-Zuordnungen gegen den Optimierungsbericht prüfen (Bauteil-, Material-, Animationsnamen) */
const legacyModelMetadata = new Map();
async function modelCheck(model, definition) {
  if (!model || model.type !== 'glb') return [];
  const issues = modelIssues(model, undefined, definition), metadata = new Map();
  const sources = [['base', model, 'Grundmodell']];
  if (Array.isArray(model.components)) for (const part of model.components) if (part?.model?.type === 'glb') sources.push([part.id, part.model, part.label || part.id]);
  for (const [id, source, label] of sources) {
    if (!source.assetId) continue;
    const report = await assetsDb.modelReport(source.assetId);
    if (!report) { issues.push({ level: 'fehler', area: 'Darstellung', message: `${label}: Das zugeordnete 3D-Modell ist nicht mehr vorhanden.`, hint: 'Bitte das Modell erneut hochladen oder ein anderes wählen.' }); continue; }
    const meta = { nodes: report.bauteilMetadaten || (report.bauteile || []).map(name => ({ name })), materials: (report.materialien || []).map(name => ({ name })), animations: (report.animationen || []).map(name => ({ name })) };
    const some = (list, check) => Array.isArray(list) && list.some(item => item && check(item));
    const needsRefs = some(source.nodes, n => n.refs?.length) || some(source.assemblies, g => g.refs?.length) || some(source.materials, m => m.nodeRef) || [source.transforms, source.movements, source.repetitions, source.buttons].some(list => some(list, r => r.ref));
    if (needsRefs && !meta.nodes.some(n=>n.ref) || !report.bauteilMetadaten && (source.repetitions?.length || model.components?.length)) {
      // Bei älteren Uploads die unveränderte Hierarchie einmalig aus der Originaldatei lesen.
      const metadataKey = source.assetId + (needsRefs ? ':web' : ':original');
      if (!legacyModelMetadata.has(metadataKey)) {
        if (legacyModelMetadata.size >= 16) legacyModelMetadata.delete(legacyModelMetadata.keys().next().value);
        const task = assetsDb.findById(source.assetId).then(async asset => inspectGlb(await getObjectBuffer(needsRefs ? asset.variants.web.key : asset.storage_key), { allowCompressed: true }).nodes);
        legacyModelMetadata.set(metadataKey, task); task.catch(() => legacyModelMetadata.delete(metadataKey));
      }
      meta.nodes = await legacyModelMetadata.get(metadataKey);
    }
    metadata.set(id, meta);
    issues.push(...modelIssues(source, meta, definition, true).map(i => ({ ...i, message: id === 'base' ? i.message : `${label}: ${i.message}` })));
  }
  issues.push(...assemblyIssues(model, definition, metadata));
  return issues.filter((issue, i, all) => all.findIndex(x => x.message === issue.message) === i).map(i => ({ ...i, step: 'darstellung', hint: i.hint || 'Im Schritt „3D-Darstellung“ die Zuordnung und Montage prüfen.' }));
}
