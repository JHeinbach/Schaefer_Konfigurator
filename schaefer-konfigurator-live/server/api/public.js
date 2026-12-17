/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Katalog und Kundenportal
   ---------------------------------------------------------------------
   Inhalt
     1. Katalog und Produkt              GET /api/katalog, /api/produkt/:id – je Bereich (betrieb/rack)
     2. Endproduktnummer                 POST /api/nummer, GET /api/nummer/:nr
     3. Unverbindliche Anfrage (Gast)    POST /api/anfrage – mit Eingangsbestätigung und E-Mail an den Vertrieb;
                                         mit positionen[] mehrere Ausführungen aus dem Warenkorb (je eine ein Vorgang)
                                         (Angebotsunterlagen als PDF, server/lib/anfrage-mails.js); ebenso beim Übermitteln aus dem Konto
     3b. Geteilter Warenkorb (ohne Konto) POST /api/warenkorb/anlegen, /oeffnen, /speichern – Schlüssel statt Konto
                                         (server/lib/data/warenkorbService.js); gedrosselt gegen Durchprobieren
     4. Meine Konfigurationen (Kunde)    GET/POST /api/meine/konfigurationen …
        – auch die vom Vertrieb geteilten; beide Seiten bearbeiten denselben Stand
     5. Export (JSON, Excel, SAP-CSV, SAP-IDoc)  GET /api/konfigurationen/:id/export

   Datenzugriff ausschließlich über server/lib/data/ (catalogService, quoteService, ruleEngineService).
   :id ist immer die Vorgangsnummer (z. B. K26-4837291, ältere K26-00001).
   ===================================================================== */
import { readJson, sendJson, sendFile, fail } from '../lib/http.js';
import { config } from '../lib/config.js';
import { requireCustomer, requireStaff, requireArea, canArea, clientIp, validEmail } from '../lib/auth.js';
import * as sicherheit from '../lib/data/securityService.js';
import { library as surfaceLibrary } from '../lib/data/surfaceService.js';
import * as catalog from '../lib/data/catalogService.js';
import * as quotes from '../lib/data/quoteService.js';
import * as kundensicht from '../lib/data/kundensicht.js';
import * as warenkorb from '../lib/data/warenkorbService.js';
import { withActor } from '../lib/data/trashService.js';
import { evaluateConfiguration } from '../lib/data/ruleEngineService.js';
import { exportPacket, toJson, toSapCsv, toXlsx, toIdocXml } from '../lib/exporters.js';
import { sendRequestMails } from '../lib/anfrage-mails.js';
import { merken } from '../lib/kurzspeicher.js';

/** Produkte mit eigener Konfigurator-Seite (Adresse wie in vercel.json und server/local.js) */
const EIGENE_SEITE = /** @type {Record<string, string>} */ ({ 'kleiderspind-ba26': '/kl26' });

/** Zuletzt angenommene Anfragen (ID des Browsers + E-Mail → Antwort), Schutz vor doppelten Vorgängen @type {Map<string, Promise<object>>} */
const ANFRAGEN = new Map();
/** Höchstens so viele Ausführungen je Warenkorb-Anfrage (E-Mail mit Unterlagen je Ausführung bleibt handlich) */
const WARENKORB_MAX = 12;

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
/** Drossel für öffentliche Vorgänge (atomar in der Datenbank, je 15 Minuten) – mit passender Meldung statt „Passwort vergessen?“
 * @param {import('../lib/data/securityService.js').ThrottleKey[]} keys @param {string} was */
async function drossel(keys, was) {
  const bis = await sicherheit.takeAttempt(keys);
  if (bis) fail(429, `Gerade kommen sehr viele ${was}.`, { hinweis: `Bitte ab ${bis.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr erneut versuchen oder uns anrufen: +49 2741 283-770.`, code: 'gedrosselt' });
}
/** Format eines Konfigurationscodes (z. B. KLEID-F5JF5M6P-6 oder eine SAP-Materialnummer); anderes gar nicht erst in der Datenbank suchen */
const CODE_FORM = /^[A-Z0-9][A-Z0-9-]{3,79}$/;
/** Rack-Bereich: Mitarbeiter- oder Kundenkonto (bzw. ausdrücklich für Gäste freigegeben) – wie server/lib/rack.js */

export function registerPublic(r) {
  r.get('/api/oberflaechen', async (req, res) => sendJson(res, 200, await surfaceLibrary()));
  /* ---------------------------------------------------------------
     1. Katalog und Produkt
     --------------------------------------------------------------- */
  // Bereich: Kopfzeile X-Bereich (Rack-Konfigurator) bzw. ?bereich=rack; ohne Angabe Betriebseinrichtung
  r.get('/api/katalog', async (req, res, { user, query }) => {
    const area = catalog.normArea(query.get('bereich') || req.headers['x-bereich']);
    // Gäste (jeder Aufruf der Startseite): fertige Liste kurz aus dem Speicher statt aus der Datenbank
    sendJson(res, 200, { items: user ? await katalogListe(user, area) : await merken('katalog:' + area, () => katalogListe(null, area)) });
  });
  r.get('/api/produkt/:id', async (req, res, { user, params, query }) => {
    // Gäste (häufigster Fall, z. B. jeder Aufruf der Startseite): fertige Antwort kurz aus dem Speicher statt aus der Datenbank
    if (!user && !query.has('entwurf') && !query.has('version')) {
      const bereich = catalog.normArea(query.get('bereich') || req.headers['x-bereich']);
      sendJson(res, 200, await merken(`produkt:${clip(params.id, 80)}:${bereich}`, () => produktFuerGast(params.id, bereich)));
      return;
    }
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

  /** Produktliste eines Bereichs, wie dieser Besucher sie sehen darf @param {any} user @param {import('../lib/data/domain.types.d.ts').ProductArea} area */
  async function katalogListe(user, area) {
    // Preise nur, wo die Verwaltung sie freigegeben hat (Standard: überall „Auf Anfrage“) – ohne Freigabe verlassen sie den Server nicht
    const sicht = await kundensicht.read();
    // Schalter „Datenquelle“ (Kundensicht): Standard nur echte Produkte, sonst nur die generierten Beispieldaten
    /** @type {any[]} */ let items = (await catalog.catalog(user?.kind === 'staff' && !canArea(user, area) ? null : user, area, { withDefinition: area === 'rack', datenquelle: sicht.datenquelle })).map(i => kundensicht.preiseSichtbar(sicht, i.id) ? { ...i, preiseSichtbar: true }
      : { ...i, preiseSichtbar: false, priceFrom: null, ...(i.definition ? { definition: kundensicht.ohnePreise(i.definition) } : {}) });
    // Adresse des Konfigurators je Produkt: eigene Seite (z. B. /kl26) oder der allgemeine Konfigurator – die Startseite verlinkt genau dorthin
    if (area === 'betrieb') items = items.map(i => ({ ...i, seite: EIGENE_SEITE[i.id] || `/konfigurator?p=${encodeURIComponent(i.id)}` }));
    // Ein Einstieg für Kunden: der Rack-Bereich erscheint als eigene Kachel, sobald er für diesen Besucher freigegeben ist
    if (area === 'betrieb') items.push({ id: 'it-racks', name: 'IT-Racks & Serverschränke', category: 'IT-Infrastruktur', tagline: 'Serverracks, Netzwerkschränke und Kühlung – im eigenen Rack-Konfigurator', image: '/rack/assets/thumbs/cut-model-is1server.webp?v=tb2', external: '/rack', live: true, priceFrom: null, sort: 9999 });
    return items;
  }
  /** Antwort für Gäste ohne Konto (wird zwischengespeichert; Fehler werden nicht gespeichert) @param {string} id @param {string} bereich */
  async function produktFuerGast(id, bereich) {
    const p = await catalog.productRow(id);
    if (!p || catalog.normArea(p.area) !== bereich) fail(404, 'Dieses Produkt gibt es in diesem Konfigurator nicht.', { hinweis: 'Bitte zur Startseite zurückkehren.', code: 'produkt_fehlt' });
    let def = catalog.isLive(p) ? await catalog.publishedDefinition(p.id) : null;
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.', { hinweis: 'Es wird gerade überarbeitet. Bitte später erneut versuchen.', code: 'nicht_veroeffentlicht' });
    if (EIGENE_SEITE[p.id]) def = { ...def, externalUrl: EIGENE_SEITE[p.id] };
    const preiseSichtbar = kundensicht.preiseSichtbar(await kundensicht.read(), p.id);
    return { definition: preiseSichtbar ? def : kundensicht.ohnePreise(def), priceList: {}, discount: 0, preview: false, texte: {}, preiseSichtbar };
  }

  /* ---------------------------------------------------------------
     2. Endproduktnummer
     --------------------------------------------------------------- */
  r.post('/api/nummer', async (req, res, { user }) => {
    // legt bei neuen Ausführungen eine Zeile an: je Adresse höchstens 120 in 15 Minuten (echte Nutzer brauchen ein paar)
    await drossel([{ key: 'nummer:' + clientIp(req), max: 120 }], 'Konfigurationen von Ihrem Anschluss');
    const b = await readJson(req, 64 * 1024);
    const p = await catalog.productRow(String(b.productId || ''));
    const def = p && (catalog.isLive(p) ? await catalog.publishedDefinition(p.id) : (user && user.kind === 'staff' ? await catalog.draftDefinition(p.id) : null));
    if (!def) fail(404, 'Dieses Produkt ist derzeit nicht verfügbar.', { code: 'nicht_veroeffentlicht' });
    const { ev } = evaluateConfiguration(def, b.values);
    sendJson(res, 200, { nummer: await catalog.registerProductNumber(def, ev), typenschluessel: ev.numbers.typeKey });
  });
  r.get('/api/nummer/:nr', async (req, res, { params }) => {
    const nr = clip(params.nr, 80).toUpperCase();
    const found = CODE_FORM.test(nr) ? await catalog.lookupProductNumber(nr) : null;
    if (!found) fail(404, 'Diese Nummer ist nicht bekannt.', { hinweis: 'Bitte die Schreibweise prüfen (Format z. B. KS-1A2B3C4D-X). Die Prüfziffer am Ende erkennt Tippfehler.', code: 'nummer_unbekannt' });
    sendJson(res, 200, found);
  });

  /* ---------------------------------------------------------------
     3. Unverbindliche Anfrage ohne Konto
     --------------------------------------------------------------- */
  /* ---------------------------------------------------------------
     3b. Geteilter Warenkorb: Schlüssel statt Konto (warenkorbService)
     --------------------------------------------------------------- */
  r.post('/api/warenkorb/anlegen', async (req, res) => {
    await drossel([{ key: 'korb-anlegen:' + clientIp(req), max: 40 }, { key: 'korb-anlegen:alle', max: 2000 }], 'neue Warenkörbe');
    const b = await readJson(req, 2 * 1024 * 1024);
    sendJson(res, 201, await warenkorb.anlegen({ schluessel: b.schluessel, positionen: b.positionen }));
  });
  r.post('/api/warenkorb/oeffnen', async (req, res) => {
    // Nur Fehlversuche zählen: wer seinen Schlüssel kennt, wird nie gebremst; Durchprobieren schon (20 je 15 Minuten)
    const fehl = [{ key: 'korb-oeffnen:' + clientIp(req), max: 20 }];
    const bis = await sicherheit.lockedUntil(fehl);
    if (bis) fail(429, 'Zu viele falsche Schlüssel.', { hinweis: `Bitte ab ${bis.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr erneut versuchen.`, code: 'gedrosselt' });
    const b = await readJson(req, 4096);
    try { sendJson(res, 200, await warenkorb.oeffnen(b.schluessel)); }
    catch (e) { if (/** @type {any} */ (e).code === 'warenkorb_fehlt') await sicherheit.noteFailure(fehl); throw e; }
  });
  r.post('/api/warenkorb/speichern', async (req, res) => {
    await drossel([{ key: 'korb-speichern:' + clientIp(req), max: 900 }], 'Änderungen am Warenkorb');
    const b = await readJson(req, 2 * 1024 * 1024);
    sendJson(res, 200, await warenkorb.speichern(b.schluessel, b.positionen));
  });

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
    // je 15 Minuten: 6 je Adresse, 3 je E-Mail-Adresse (niemand soll fremde Postfächer mit Bestätigungen fluten können),
    // 300 insgesamt (Deckel bei Angriffen aus vielen Adressen; echte Anfragen liegen weit darunter)
    await drossel(['anfrage:' + clientIp(req), { key: 'anfrage-mail:' + String(k.email).trim().toLowerCase(), max: 3 }, { key: 'anfrage:alle', max: 300 }], 'Anfragen');
    const kontakt = { name: clip(k.name, 120), unternehmen: clip(k.unternehmen, 160), email: clip(k.email, 160).toLowerCase(), telefon: clip(k.telefon, 60), plz: clip(k.plz, 10), ort: clip(k.ort, 80) };
    const customer = user && user.kind === 'kunde' ? user : null;
    // Warenkorb: mehrere Ausführungen in einer Anfrage – je Ausführung ein Vorgang (alle oder keiner), gemeinsame E-Mails
    const liste = Array.isArray(b.positionen) ? b.positionen : null;
    if (liste && !liste.length) fail(400, 'Der Warenkorb ist leer.', { hinweis: 'Bitte mindestens einen Spind in den Warenkorb legen.', code: 'warenkorb_leer' });
    if (liste && liste.length > WARENKORB_MAX) fail(400, `Bitte höchstens ${WARENKORB_MAX} Ausführungen auf einmal anfragen.`, { hinweis: 'Die übrigen einfach in einer zweiten Anfrage senden.', code: 'warenkorb_voll' });
    const anlegenListe = async () => {
      const kopf = { customerId: customer ? customer.id : null, ownerId: customer ? customer.ownerId : null, shared: !!customer, status: /** @type {const} */ ('uebermittelt'),
        source: customer ? 'kunde' : 'gast', kontakt, actor: customer || { kind: 'gast', id: null, name: kontakt.name } };
      const n = /** @type {any[]} */ (liste).length, gemeinsam = clip(b.kommentar, 1900);
      const cs = await quotes.saveMany(/** @type {any[]} */ (liste).map((x, i) => ({ ...kopf, productId: String(x?.productId || ''), values: x?.values, title: x?.title, quantity: x?.quantity, thumb: x?.thumb,
        kommentar: [n > 1 ? `Warenkorb-Anfrage: Position ${i + 1} von ${n}` : '', clip(x?.hinweis, 1900), gemeinsam].filter(Boolean).join('\n') })));
      const gesendet = await sendRequestMails(cs, { req, kontakt, kommentar: gemeinsam });
      return { ok: true, vorgang: cs[0].quote_number, nummer: cs[0].product_number, vorgaenge: cs.map(c => ({ vorgang: c.quote_number, nummer: c.product_number })), bestaetigung: gesendet.kunde };
    };
    const anlegen = liste ? anlegenListe : async () => {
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
