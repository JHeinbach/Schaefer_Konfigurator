/* =====================================================================
   SCHÄFER Konfigurator Live – SAP per REST: Schnittstellen im Mitarbeiterbereich
   ---------------------------------------------------------------------
   Inhalt
     1. Probebetrieb: Übersicht ohne Zugangsdaten, Vorschau der Nutzlast eines bestellten Vorgangs
     2. Senden ist im Probebetrieb gesperrt und erklärt warum; Verbindungstest nur für die Verwaltung
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';

// Vor dem ersten Laden von config.js setzen (Einstellungen werden beim Start gelesen)
Object.assign(process.env, { SAP_MODUS: 'probe', SAP_URL: 'https://s4.example:44300', SAP_MANDANT: '100', SAP_VKORG: '1000', SAP_VTWEG: '10', SAP_SPARTE: '00', SAP_BENUTZER: 'KONFIG_RFC', SAP_PASSWORT: 'nur-im-test' });
const { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } = await import('./helpers.mjs');

const srv = await startServer();
test.after(() => srv.close());

test('Probebetrieb: Übersicht ohne Geheimnisse, Vorschau eines bestellten Vorgangs, Senden gesperrt', async () => {
  const admin = await unlocked(srv.base);
  const pw = strongPw();
  await registerStaff(admin, { name: 'Ada Admin', email: TEST_ADMIN, passwort: pw });
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);

  const ov = await admin.get('/api/intern/sap');
  assert.equal(ov.status, 200); assert.equal(ov.j.modus, 'probe'); assert.equal(ov.j.ziel, 's4.example:44300'); assert.deepEqual(ov.j.probleme, []);
  assert.ok(!ov.text.includes('nur-im-test'));

  const k = await admin.post('/api/intern/kunden', { firma: 'SAP Muster AG', ansprechpartner: 'Sandra Muster', kundennummer: '4711000' });
  assert.equal(k.status, 200, k.text);
  const c = await admin.post('/api/intern/konfigurationen', { productId: 'spind', values: {}, customerId: k.j.item.id });
  assert.equal(c.status, 200, c.text);
  const nr = c.j.item.id;
  for (const status of ['angebot', 'bestellt']) assert.equal((await admin.put(`/api/intern/konfigurationen/${nr}`, { status })).status, 200);

  const v = await admin.get(`/api/intern/konfigurationen/${nr}/sap`);
  assert.equal(v.status, 200, v.text);
  assert.equal(v.j.sapStatus, 'READY_FOR_SAP');
  assert.equal(v.j.pfad, '/sap/opu/odata/sap/API_SALES_ORDER_SRV/A_SalesOrder');
  assert.equal(v.j.nutzlast.SoldToParty, '4711000'); assert.equal(v.j.nutzlast.PurchaseOrderByCustomer, nr);
  assert.ok(Array.isArray(v.j.probleme) && Array.isArray(v.j.hinweise));

  const s = await admin.post(`/api/intern/konfigurationen/${nr}/sap`, {});
  assert.equal(s.status, 409); assert.equal(s.j.code, 'sap_nicht_aktiv'); assert.ok(s.j.hinweis);
});
