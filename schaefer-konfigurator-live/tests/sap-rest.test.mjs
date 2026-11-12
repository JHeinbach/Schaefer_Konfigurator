/* =====================================================================
   SCHÄFER Konfigurator Live – SAP-Anbindung über REST (server/lib/sap-rest.js)
   ---------------------------------------------------------------------
   Inhalt
     1. Einstellungen: standardmäßig aus, unvollständige Einrichtung wird verständlich gemeldet, nur https
     2. Nutzlast: Exportpaket → SAP-Kundenauftrag/-Angebot, Probleme (Debitor, Material) blockieren
     3. Verbindung gegen einen nachgebauten SAP-Gateway: CSRF-Token + Cookie, Mandant, Belegnummer, SAP-Fehlertext
     4. Datenbank: Sperre gegen Doppelversand, Ergebnis (SYNCED / SYNC_ERROR) mit Verlauf
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { TEST_ADMIN } from './helpers.mjs';

const { sapSettings, sapProblems, sapOverview, buildSapPayload, createSapClient, SapError, sapMessage } = await import('../server/lib/sap-rest.js');

/** Kleines Exportpaket wie exporters.exportPacket es liefert */
const paket = (extra = {}) => ({
  vorgang: { nummer: 'K26-00042', version: 3 },
  kunde: { kundennummer: '4711000', firma: 'Muster AG' },
  vertrieb: { sapVertriebsbeauftragter: '00001234' },
  nummern: { endproduktnummer: '137079', typenschluessel: 'KS-3-400', basisartikel: 'KMAT-SPIND' },
  merkmale: [{ merkmal: 'abteile', sapMerkmal: 'ABTEILE', code: '3', wert: '3', wertBezeichnung: '3 Abteile' }],
  stueckliste: [
    { position: 10, rolle: 'main', sapMaterial: '842132101020', menge: 2, einzelpreis: 597.13 },
    { position: 20, rolle: 'option', sapMaterial: '842132109999', menge: 8, einzelpreis: 30.62 },
  ],
  preise: { waehrung: 'EUR' },
  ...extra,
});
const ENV = { SAP_MODUS: 'aktiv', SAP_URL: 'https://s4.example:44300', SAP_MANDANT: '100', SAP_VKORG: '1000', SAP_VTWEG: '10', SAP_SPARTE: '00', SAP_BENUTZER: 'KONFIG_RFC', SAP_PASSWORT: 'geheim' };

/* 1. Einstellungen */
test('SAP ist ohne Einstellungen aus; unvollständige oder unverschlüsselte Einrichtung wird gemeldet', () => {
  const aus = sapSettings({});
  assert.equal(aus.modus, 'aus'); assert.deepEqual(sapProblems(aus), []);
  assert.equal(sapSettings({ SAP_MODUS: 'irgendwas' }).modus, 'aus');
  const probe = sapSettings({ SAP_MODUS: 'probe', SAP_URL: 'http://s4.example' });
  const p = sapProblems(probe).join(' ');
  assert.match(p, /https/); assert.match(p, /SAP_VKORG/); assert.match(p, /SAP_BENUTZER/);
  assert.deepEqual(sapProblems(sapSettings(ENV)), []);
  assert.match(sapProblems(sapSettings({ ...ENV, SAP_OAUTH_CLIENT_ID: 'x' })).join(' '), /OAuth unvollständig/);
  const ov = sapOverview(sapSettings(ENV));
  assert.equal(ov.ziel, 's4.example:44300'); assert.equal(ov.belegart, 'auftrag');
  assert.ok(!JSON.stringify(ov).includes('geheim'), 'Passwort darf nie in der Übersicht stehen');
});

/* 2. Nutzlast */
test('Kundenauftrag: Kopf, Positionen, Vertrieb, Konfiguration als Text; ohne Preiskondition keine Preise', () => {
  const v = buildSapPayload(paket(), sapSettings(ENV));
  assert.deepEqual(v.probleme, []);
  assert.equal(v.pfad, '/sap/opu/odata/sap/API_SALES_ORDER_SRV/A_SalesOrder');
  const n = /** @type {any} */ (v.nutzlast);
  assert.equal(n.SalesOrderType, 'TA'); assert.equal(n.SoldToParty, '4711000'); assert.equal(n.PurchaseOrderByCustomer, 'K26-00042');
  assert.equal(n.SalesOrganization, '1000'); assert.equal(n.to_Item.length, 2);
  assert.deepEqual(n.to_Item[1], { SalesOrderItem: '20', Material: '842132109999', RequestedQuantity: '8', RequestedQuantityUnit: 'ST' });
  assert.match(n.to_Item[0].to_Text[0].LongText, /ABTEILE = 3/);
  assert.deepEqual(n.to_Partner, [{ PartnerFunction: 'VE', Personnel: '00001234' }]);
  assert.ok(!JSON.stringify(n).includes('597'), 'ohne Preiskondition rechnet SAP selbst');
});

test('Angebot mit Preiskondition: Gültigkeit und Nettopreis als Text; fehlende Daten blockieren', () => {
  const s = sapSettings({ ...ENV, SAP_BELEGART: 'angebot', SAP_PREISKONDITION: 'ZPR0', SAP_GUELTIG_TAGE: '14' });
  const v = buildSapPayload(paket(), s, new Date('2026-11-12T10:00:00Z'));
  const n = /** @type {any} */ (v.nutzlast);
  assert.equal(v.pfad, '/sap/opu/odata/sap/API_SALES_QUOTATION_SRV/A_SalesQuotation');
  assert.equal(n.SalesQuotationType, 'AG'); assert.equal(n.to_Item[0].SalesQuotationItem, '10');
  assert.equal(n.BindingPeriodValidityStartDate, `/Date(${Date.UTC(2026, 10, 12)})/`);
  assert.equal(n.BindingPeriodValidityEndDate, `/Date(${Date.UTC(2026, 10, 26)})/`);
  assert.deepEqual(n.to_Item[1].to_PricingElement, [{ ConditionType: 'ZPR0', ConditionRateValue: '30.62', ConditionCurrency: 'EUR' }]);
  const kaputt = buildSapPayload(paket({ kunde: null, stueckliste: [{ position: 10, rolle: 'main', sapMaterial: '', menge: 1, einzelpreis: null }] }), s);
  const t = kaputt.probleme.join(' ');
  assert.match(t, /Kundennummer/); assert.match(t, /Position 10 ohne SAP-Materialnummer/); assert.match(t, /auf Anfrage/);
});

/* 3. Verbindung gegen einen nachgebauten SAP-Gateway */
test('Client holt CSRF-Token und Cookie, sendet mit Mandant und liest Belegnummer bzw. SAP-Fehler', async () => {
  /** @type {any[]} */
  const posts = [];
  let fehler = false;
  const sap = http.createServer((req, res) => {
    const auth = req.headers.authorization === 'Basic ' + Buffer.from('KONFIG_RFC:geheim').toString('base64');
    if (!auth) { res.writeHead(401); res.end(); return; }
    if (req.method === 'GET' && req.headers['x-csrf-token'] === 'Fetch') {
      res.writeHead(200, { 'x-csrf-token': 'TOKEN-1', 'set-cookie': ['SAP_SESSIONID_S4H_100=abc; path=/; secure', 'sap-usercontext=sap-client=100; path=/'], 'content-type': 'application/json' });
      res.end('{"d":{"EntitySets":["A_SalesOrder"]}}'); return;
    }
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => {
      if (req.headers['x-csrf-token'] !== 'TOKEN-1' || !String(req.headers.cookie).includes('SAP_SESSIONID_S4H_100=abc')) { res.writeHead(403, { 'x-csrf-token': 'Required' }); res.end(); return; }
      posts.push({ url: req.url, body: JSON.parse(body) });
      if (fehler) { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'V1/320', message: { lang: 'de', value: 'Verkaufsbereich 1000 10 00 ist nicht definiert' } } })); return; }
      res.writeHead(201, { 'content-type': 'application/json' }); res.end(JSON.stringify({ d: { SalesOrder: '0000012345' } }));
    });
  });
  await new Promise(r => sap.listen(0, '127.0.0.1', () => r(null)));
  try {
    const port = /** @type {import('node:net').AddressInfo} */ (sap.address()).port;
    const s = sapSettings({ ...ENV, SAP_URL: `http://127.0.0.1:${port}`, SAP_LOKAL_ERLAUBT: '1' });
    assert.deepEqual(sapProblems(s), []);
    const client = createSapClient(s);
    assert.deepEqual(await client.verbindungTesten(), { ok: true, dienst: 'API_SALES_ORDER_SRV', csrf: true });
    const v = buildSapPayload(paket(), s);
    assert.deepEqual(await client.anlegen(v.pfad, v.nutzlast), { belegnummer: '0000012345' });
    assert.equal(posts[0].url, '/sap/opu/odata/sap/API_SALES_ORDER_SRV/A_SalesOrder?sap-client=100');
    assert.equal(posts[0].body.SoldToParty, '4711000');
    fehler = true;
    await assert.rejects(client.anlegen(v.pfad, v.nutzlast), e => e instanceof SapError && e.status === 400 && /Verkaufsbereich 1000 10 00/.test(e.message) && e.sapCode === 'V1/320');
    const falsch = createSapClient({ ...s, auth: { ...s.auth, passwort: 'falsch' } });
    await assert.rejects(falsch.verbindungTesten(), e => e instanceof SapError && e.status === 401 && /Passwort/.test(e.hinweis));
  } finally { sap.close(); }
  assert.equal(sapMessage('<error><message lang="de">Material fehlt</message></error>').text, 'Material fehlt');
});

/* 4. Datenbank: Sperre und Ergebnis */
test('Nur „bereit für SAP“ wird übertragen, nie doppelt gleichzeitig; Ergebnis landet im Vorgang und im Verlauf', async () => {
  const { openDb, closeDb } = await import('../server/lib/db.js');
  const catalog = await import('../server/lib/data/catalogService.js');
  const quotes = await import('../server/lib/data/quoteService.js');
  const profiles = await import('../server/lib/data/profileService.js');
  const { ROLES } = await import('../server/lib/permissions.js');
  await openDb(); await catalog.ensureSeed();
  try {
    await profiles.register({ email: TEST_ADMIN, name: 'Ada Admin', phone: '', passwordHash: 'x', firstAdmin: true });
    const row = await profiles.findByEmail(TEST_ADMIN);
    const admin = /** @type {any} */ ({ kind: 'staff', id: row.id, name: row.full_name, email: row.email, role: 'admin', roleName: ROLES.admin.name, perms: ROLES.admin.can });
    let c = await quotes.save({ productId: 'spind', values: {}, ownerId: admin.id, source: 'vertrieb', actor: admin });
    assert.equal(await quotes.beginSapTransfer(c), false, 'Entwurf ist nicht bereit für SAP');
    c = await quotes.changeStatus(await quotes.changeStatus(c, 'angebot', admin), 'bestellt', admin);
    assert.equal(c.sap_sync_status, 'READY_FOR_SAP');
    assert.equal(await quotes.beginSapTransfer(c), true);
    assert.equal(await quotes.beginSapTransfer(c), false, 'zweiter gleichzeitiger Versuch wird abgewiesen');
    c = await quotes.setSapResult(c, { fehler: 'SAP meldet 400 – Material gesperrt' }, admin);
    assert.equal(c.sap_sync_status, 'SYNC_ERROR');
    assert.equal(/** @type {any} */ (await quotes.toDto(c, { staff: true })).sap.fehler, 'SAP meldet 400 – Material gesperrt');
    assert.equal(await quotes.beginSapTransfer(c), true, 'nach einem Fehler darf erneut gesendet werden');
    c = await quotes.setSapResult(c, { belegnummer: '0000012345', belegart: 'Kundenauftrag' }, admin);
    assert.equal(c.sap_sync_status, 'SYNCED'); assert.equal(c.sap_document_nr, '0000012345'); assert.equal(c.sap_sync_error, null);
    assert.equal(await quotes.beginSapTransfer(c), false, 'übertragene Vorgänge gehen nicht noch einmal an SAP');
    const ev = await quotes.eventsFor(c.id, true);
    assert.ok(ev.some(e => /Kundenauftrag 0000012345/.test(e.body ?? e.text ?? JSON.stringify(e))));
  } finally { await closeDb(); }
});
