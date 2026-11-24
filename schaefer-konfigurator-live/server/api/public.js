/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Katalog und Kundenportal
   ---------------------------------------------------------------------
   Inhalt
     1. Katalog und Produkt              GET /api/katalog, /api/produkt/:id – je Bereich (betrieb/rack)
     2. Endproduktnummer                 POST /api/nummer, GET /api/nummer/:nr
     3. Unverbindliche Anfrage (Gast)    POST /api/anfrage – mit Eingangsbestätigung und E-Mail an den Vertrieb
                                         (Angebotsunterlagen als PDF, server/lib/anfrage-mails.js); ebenso beim Übermitteln aus dem Konto
     4. Meine Konfigurationen (Kunde)    GET/POST /api/meine/konfigurationen …
        – auch die vom Vertrieb geteilten; beide Seiten bearbeiten denselben Stand
     5. Export (JSON, Excel, SAP-CSV, SAP-IDoc)  GET /api/konfigurationen/:id/export

   Datenzugriff ausschließlich über server/lib/data/ (catalogService, quoteService, ruleEngineService).
   :id ist immer die Vorgangsnummer (z. B. K26-00001).
   ===================================================================== */
import { readJson, sendJson, sendFile, fail } from '../lib/http.js';
import { config } from '../lib/config.js';
import { requireCustomer, requireStaff, requireArea, canArea, clientIp, takeAttempt, validEmail } from '../lib/auth.js';
import { library as surfaceLibrary } from '../lib/data/surfaceService.js';
import * as catalog from '../lib/data/catalogService.js';
import * as quotes from '../lib/data/quoteService.js';
import * as kundensicht from '../lib/data/kundensicht.js';
import { withActor } from '../lib/data/trashService.js';
import { evaluateConfiguration } from '../lib/data/ruleEngineService.js';
import { exportPacket, toJson, toSapCsv, toXlsx, toIdocXml } from '../lib/exporters.js';
import { sendRequestMails } from '../lib/anfrage-mails.js';

/** Produkte mit eigener Konfigurator-Seite (public/<seite>.html) */
const EIGENE_SEITE = /** @type {Record<string, string>} */ ({ 'kleiderspind-ba26': '/kleiderspind' });

/** Zuletzt angenommene Anfragen (ID des Browsers + E-Mail → Antwort), Schutz vor doppelten Vorgängen @type {Map<string, Promise<object>>} */
const ANFRAGEN = new Map();

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
/** Rack-Bereich: Mitarbeiter- oder Kundenkonto (bzw. ausdrücklich für Gäste freigegeben) – wie server/lib/rack.js */

export function registerPublic(r) {
  r.get('/api/oberflaechen', async (req, res) => sendJson(res, 200, await surfaceLibrary()));
  /* ---------------------------------------------------------------
     1. Katalog und Produkt
     --------------------------------------------------------------- */
  // Bereich: Kopfzeile X-Bereich (Rack-Konfigurator) bzw. ?bereich=rack; ohne Angabe Betriebseinrichtung
  r.get('/api/katalog', async (req, res, { user, query }) => {
    const area = catalog.normArea(query.get('bereich') || req.headers['x-bereich']);
    // Preise nur, wo die Verwaltung sie freigegeben hat (Standard: überall „Auf Anfrage“) – ohne Freigabe verlassen sie den Server nicht
    const sicht = await kundensicht.read();
    // Schalter „Datenquelle“ (Kundensicht): Standard nur echte Produkte, sonst nur die generierten Beispieldaten
    const items = (await catalog.catalog(user?.kind === 'staff' && !canArea(user, area) ? null : user, area, { withDefinition: area === 'rack', datenquelle: sicht.datenquelle })).map(i => kundensicht.preiseSichtbar(sicht, i.id) ? { ...i, preiseSichtbar: true }
      : { ...i, preiseSichtbar: false, priceFrom: null, ...(i.definition ? { definition: kundensicht.ohnePreise(i.definition) } : {}) });
    // Ein Einstieg für Kunden: der Rack-Bereich erscheint als eigene Kachel, sobald er für diesen Besucher freigegeben ist
    if (area === 'betrieb') items.push({ id: 'it-racks', name: 'IT-Racks & Serverschränke', category: 'IT-Infrastruktur', tagline: 'Serverracks, Netzwerkschränke und Kühlung – im eigenen Rack-Konfigurator', image: '/rack/assets/thumbs/cut-model-is1server.webp?v=tb2', external: '/rack', live: true, priceFrom: null, sort: 9999 });
    sendJson(res, 200, { items });
  });
  r.get('/api/produkt/:id', async (req, res, { user, params, query }) => {
    const p = await catalog.productRow(params.id);
    if (!p) fail(404, 'Dieses Produkt gibt es nicht.', { hinweis: 'Bitte zur Startseite zurückkehren.', code: 'produkt_fehlt' });
    // Jeder Konfigurator öffnet nur Produkte seines Bereichs
    if (catalog.normArea(p.area) !== catalog.normArea(query.get('bereich') || req.headers['x-bereich'])) fail(404, 'Dieses Produkt gibt es in diesem Konfigurator nicht.', { hinweis: 'Bitte zur Startseite zurückkehren.', code: 'produkt_fehlt' });
    let def = null;
    if (query.get('entwurf') === '1') { requireStaff(user, null); requireArea(user, p.area); def = await catalog.draftDefinition(p.id); }
    else if (catalog.isLive(p)) {
      const version = query.has('version') ? Number(query.get('version')) : undefined;
      if (version !== undefined && (!Number.isInteger(version) || version < 1)) fail(400, 'Ungültige Produktversion.', { code: 'version', hinweis: 'Bitte das Produkt erneut öffnen.' });
      def = await catalog.publishedDefinition(p.id, version);
    }
    else if (user && user.kind === 'staff' && canArea(user, p.area)) def = await catalog.draftDefinition(p.id);
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.', { hinweis: 'Es wird gerade überarbeitet. Bitte später erneut versuchen.', code: 'nicht_veroeffentlicht' });
    // Produkte mit eigener Seite (schlanker Einzelkonfigurator): Kunden landen dort statt in der allgemeinen Ansicht;
    // Mitarbeiter bleiben (Bearbeiten-Modus, Vorschau). Die eigene Seite liest dieselben Daten und ignoriert den Verweis.
    if (EIGENE_SEITE[p.id] && !(user && user.kind === 'staff')) def = { ...def, externalUrl: EIGENE_SEITE[p.id] };
    const discount = user && user.kind === 'kunde' ? (user.rabatt || 0) / 100 : 0;
    // Entwurfsvorschau (nur Mitarbeiter, Produkt-Assistent) zeigt immer die Preise – dort werden Preistabellen geprüft
    const preiseSichtbar = query.get('entwurf') === '1' || kundensicht.preiseSichtbar(await kundensicht.read(), p.id);
    sendJson(res, 200, { definition: preiseSichtbar ? def : kundensicht.ohnePreise(def), priceList: {}, discount, preview: !!def._draft, texte: {}, preiseSichtbar });
  });

  /* ---------------------------------------------------------------
     2. Endproduktnummer
     --------------------------------------------------------------- */
  r.post('/api/nummer', async (req, res, { user }) => {
    const b = await readJson(req, 64 * 1024);
    const p = await catalog.productRow(String(b.productId || ''));
    const def = p && (catalog.isLive(p) ? await catalog.publishedDefinition(p.id) : (user && user.kind === 'staff' ? await catalog.draftDefinition(p.id) : null));
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.', { code: 'nicht_veroeffentlicht' });
    const { ev } = evaluateConfiguration(def, b.values);
    sendJson(res, 200, { nummer: await catalog.registerProductNumber(def, ev), typenschluessel: ev.numbers.typeKey });
  });
  r.get('/api/nummer/:nr', async (req, res, { params }) => {
    const found = await catalog.lookupProductNumber(clip(params.nr, 80).toUpperCase());
    if (!found) fail(404, 'Diese Nummer ist nicht bekannt.', { hinweis: 'Bitte die Schreibweise prüfen (Format z. B. KS-1A2B3C4D-X). Die Prüfziffer am Ende erkennt Tippfehler.', code: 'nummer_unbekannt' });
    sendJson(res, 200, found);
  });

  /* ---------------------------------------------------------------
     3. Unverbindliche Anfrage ohne Konto
     --------------------------------------------------------------- */
  r.post('/api/anfrage', async (req, res, { user }) => {
    const b = await readJson(req, 1024 * 1024);
    if (b.website) fail(400, 'Anfrage abgelehnt.', { code: 'spam' });     // Honigtopf-Feld
    const rp = await catalog.productRow(String(b.productId || ''));
    const k = b.kontakt || {};
    if (!clip(k.name, 120) || !validEmail(k.email)) fail(400, 'Bitte Ihren Namen und eine gültige E-Mail-Adresse angeben.', { hinweis: 'Wir brauchen beides, um Ihnen antworten zu können.', code: 'kontakt_fehlt' });
    if (!b.einwilligung) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', { code: 'einwilligung' });
    // Wiederholung derselben Anfrage (Verbindung abgebrochen, erneut gesendet): denselben Vorgang zurückgeben statt doppelt anzulegen.
    // Merkt sich die laufende Serverinstanz 30 Minuten – ohne Datenbankfeld, daher als Schutz im Normalfall, nicht als Garantie.
    const anfrageId = /^[A-Za-z0-9-]{16,64}$/.test(String(b.anfrageId || '')) ? `${b.anfrageId}|${String(k.email).trim().toLowerCase()}` : '';
    if (anfrageId && ANFRAGEN.has(anfrageId)) { sendJson(res, 200, await ANFRAGEN.get(anfrageId)); return; }
    const ipKey = 'anfrage:' + clientIp(req);
    await takeAttempt(ipKey);   // höchstens 6 Anfragen je 15 Minuten und Adresse (atomar gezählt)
    const kontakt = { name: clip(k.name, 120), unternehmen: clip(k.unternehmen, 160), email: clip(k.email, 160).toLowerCase(), telefon: clip(k.telefon, 60), plz: clip(k.plz, 10), ort: clip(k.ort, 80) };
    const customer = user && user.kind === 'kunde' ? user : null;
    const anlegen = async () => {
      const c = await quotes.save({ productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb,
        customerId: customer ? customer.id : null, ownerId: customer ? customer.ownerId : null, shared: !!customer, status: 'uebermittelt', source: customer ? 'kunde' : 'gast', kontakt,
        actor: customer || { kind: 'gast', id: null, name: kontakt.name } });
      // Weitere Ansichten nur für die Angebotsunterlagen dieser Anfrage (werden nicht gespeichert)
      const bilder = (Array.isArray(b.bilder) ? b.bilder : []).slice(0, 4)
        .filter(x => x && typeof x.bild === 'string' && x.bild.length <= 220_000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.bild))
        .map(x => ({ titel: clip(x.titel, 60), bild: x.bild }));
      const gesendet = await sendRequestMails(c, { req, kontakt, bilder });
      return { ok: true, vorgang: c.quote_number, nummer: c.product_number, bestaetigung: gesendet.kunde };
    };
    if (anfrageId && ANFRAGEN.has(anfrageId)) { sendJson(res, 200, await ANFRAGEN.get(anfrageId)); return; }
    const lauf = anlegen();
    if (anfrageId) { ANFRAGEN.set(anfrageId, lauf); lauf.catch(() => ANFRAGEN.delete(anfrageId)); setTimeout(() => ANFRAGEN.delete(anfrageId), 30 * 60_000).unref?.(); }
    sendJson(res, 200, await lauf);
  });

  /* ---------------------------------------------------------------
     4. Meine Konfigurationen (Kunde)
     --------------------------------------------------------------- */
  r.get('/api/meine/konfigurationen', async (req, res, { user }) => {
    requireCustomer(user);
    sendJson(res, 200, { items: await quotes.listForPortal(user), statuses: quotes.STATUS });
  });
  r.get('/api/meine/konfigurationen/:id', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await quotes.loadForUser(user, params.id);
    sendJson(res, 200, { item: await quotes.toDto(c, { withDefinition: true }), events: await quotes.eventsFor(c.id, false) });
  });
  r.post('/api/meine/konfigurationen', async (req, res, { user }) => {
    requireCustomer(user);
    const b = await readJson(req, 600 * 1024);
    let c;
    if (b.id) {
      await quotes.loadForUser(user, b.id);
      c = await quotes.save({ number: b.id, expectedRevision: b.revision, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb, actor: user });
    } else {
      c = await quotes.save({ productId: b.productId, values: b.values, title: b.title, quantity: b.quantity, kommentar: b.kommentar, thumb: b.thumb, customerId: user.id, ownerId: user.ownerId || null, shared: true, source: 'kunde', actor: user });
    }
    if (b.submit) { c = await quotes.changeStatus(c, 'uebermittelt', user, b.kommentar ? 'Kommentar: ' + clip(b.kommentar, 500) : 'Vom Kunden an SCHÄFER gesendet'); await sendRequestMails(c, { req }); }
    sendJson(res, 200, { item: await quotes.toDto(c) });
  });
  r.post('/api/meine/konfigurationen/:id/uebermitteln', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await quotes.loadForUser(user, params.id);
    const dto = await quotes.toDto(c);
    if (!['entwurf', 'rueckfrage'].includes(dto.status)) fail(409, `Diese Konfiguration ist bereits „${dto.statusName}“.`, { hinweis: 'Den aktuellen Stand sehen Sie im Verlauf. Für Änderungen schreiben Sie Ihrer Ansprechperson eine Nachricht.', code: 'bereits_uebermittelt' });
    const b = await readJson(req, 8192);
    const n = await quotes.changeStatus(c, 'uebermittelt', user, b.kommentar ? 'Kommentar: ' + clip(b.kommentar, 500) : 'Vom Kunden an SCHÄFER gesendet');
    await sendRequestMails(n, { req });
    sendJson(res, 200, { item: await quotes.toDto(n) });
  });
  r.post('/api/meine/konfigurationen/:id/nachricht', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await quotes.loadForUser(user, params.id);
    const b = await readJson(req, 16 * 1024);
    const text = clip(b.text, 2000); if (!text) fail(400, 'Bitte eine Nachricht eingeben.', { code: 'text_fehlt' });
    await quotes.addEvent(c.id, user, 'nachricht', text);
    await quotes.touch(c);
    sendJson(res, 200, { events: await quotes.eventsFor(c.id, false) });
  });
  r.post('/api/meine/konfigurationen/:id/kopieren', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await quotes.loadForUser(user, params.id);
    const n = await quotes.copy(c, user, { customerId: user.id, ownerId: c.sales_user_id, shared: true, source: 'kunde' });
    sendJson(res, 200, { item: await quotes.toDto(n) });
  });
  r.del('/api/meine/konfigurationen/:id', async (req, res, { user, params }) => {
    requireCustomer(user);
    const c = await quotes.loadForUser(user, params.id);
    await withActor(`Kunde ${user.email}`, () => quotes.deleteCustomerDraft(c));   // landet im Papierkorb
    sendJson(res, 200, { ok: true });
  });

  /* ---------------------------------------------------------------
     5. Export – aus den gespeicherten Belegpositionen (spätere Preisänderungen wirken nicht)
     --------------------------------------------------------------- */
  r.get('/api/konfigurationen/:id/export', async (req, res, { user, params, query }) => {
    if (!user) fail(401, 'Bitte zuerst anmelden.', { code: 'nicht_angemeldet' });
    const c = await quotes.loadForUser(user, params.id);
    const p = exportPacket(await quotes.exportData(c));
    const base = `${c.quote_number}_${String(c.product_number || c.product_id).replace(/[^\w-]+/g, '_')}`;
    const fmt = query.get('format') || 'json';
    if (fmt === 'json') sendFile(res, toJson(p), { type: 'application/json; charset=utf-8', name: base + '.json' });
    else if (fmt === 'xlsx') sendFile(res, toXlsx(p), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: base + '.xlsx' });
    else if (fmt === 'csv' && user.kind === 'staff') sendFile(res, toSapCsv(p), { type: 'text/csv; charset=utf-8', name: base + '_SAP.csv' });
    else if (fmt === 'idoc' && user.kind === 'staff') sendFile(res, toIdocXml(p), { type: 'application/xml; charset=utf-8', name: base + '_ORDERS05.xml' });
    else fail(400, 'Dieses Exportformat gibt es nicht.', { hinweis: 'Möglich sind JSON und Excel (Mitarbeiter zusätzlich SAP-CSV und SAP-IDoc).', code: 'format' });
  });
}
