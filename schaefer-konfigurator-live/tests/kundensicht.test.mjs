/* =====================================================================
   SCHÄFER Konfigurator Live – Kundensicht: Preisanzeige, Angebotsunterlagen (PDF)
   ---------------------------------------------------------------------
   Inhalt
     1. Einstellung normalisieren; Preis sichtbar global bzw. je Produkt; Definition ohne Preise
     2. Katalog und Produkt liefern ohne Freigabe keine Preise (Standard „Auf Anfrage“), mit Freigabe schon
     3. Nur mit Freigabe-Recht änderbar; ungültiges Postfach wird abgelehnt
     4. PDF: gültige Datei, Umlaute und € ohne Fehler, auch ohne Bild und ohne Preise
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';
import { normalize, preiseSichtbar, ohnePreise } from '../server/lib/data/kundensicht.js';
import { angebotPdf } from '../server/lib/pdf-angebot.js';

/* 1. Reine Logik */
test('Einstellung: Standard aus, Ausnahmen je Produkt, Postfach geprüft', () => {
  const d = normalize(null);
  assert.equal(d.preiseAnzeigen, false);
  assert.equal(preiseSichtbar(d, 'spind'), false);
  const c = normalize({ preiseAnzeigen: false, produkte: { spind: 'anzeigen', x: 'quatsch' }, vertriebEmail: 'Vertrieb@Firma.example' });
  assert.deepEqual(c.produkte, { spind: 'anzeigen' });
  assert.equal(c.vertriebEmail, 'vertrieb@firma.example');
  assert.equal(preiseSichtbar(c, 'spind'), true);
  assert.equal(preiseSichtbar({ ...c, preiseAnzeigen: true, produkte: { spind: 'ausblenden' } }, 'spind'), false);
  assert.equal(normalize({ vertriebEmail: 'kein-postfach' }).vertriebEmail, '');
});
test('Definition ohne Preise: Zeilen- und Rack-Preise entfernt, Original unverändert', () => {
  const def = { positions: [{ id: 'a', price: 10, rows: [{ price: 5 }, { price: 7 }] }], rack: { prices: { X1: 3 } } };
  const d = ohnePreise(def);
  assert.equal(d.positions[0].price, null);
  assert.deepEqual(d.positions[0].rows.map(r => r.price), [null, null]);
  assert.deepEqual(d.rack.prices, {});
  assert.equal(def.positions[0].rows[0].price, 5);
});

/* 2.–3. Über die Schnittstelle */
const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());
const admin = await unlocked(B);
const adminPw = strongPw();
assert.equal((await registerStaff(admin, { name: 'Bea Verwaltung', email: TEST_ADMIN, passwort: adminPw })).status, 200);
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw })).status, 200);
// Die Preis-Tests laufen mit den generierten Beispielprodukten (Schalter „Datenquelle“)
assert.equal((await admin.put('/api/intern/kundensicht', { datenquelle: 'generiert' })).status, 200);

test('Ohne Freigabe: Katalog und Produkt ohne Preise; mit Ausnahme je Produkt mit Preisen', async () => {
  const g = await unlocked(B);
  let kat = (await g.get('/api/katalog')).j.items.find(i => i.id === 'spind');
  assert.equal(kat.preiseSichtbar, false);
  assert.equal(kat.priceFrom, null);
  let prod = (await g.get('/api/produkt/spind')).j;
  assert.equal(prod.preiseSichtbar, false);
  assert.ok(prod.definition.positions.every(p => (p.rows || []).every(r => r.price == null)), 'keine Zeilenpreise ohne Freigabe');
  assert.equal((await admin.put('/api/intern/kundensicht', { preiseAnzeigen: false, produkte: { spind: 'anzeigen' } })).status, 200);
  kat = (await g.get('/api/katalog')).j.items.find(i => i.id === 'spind');
  assert.equal(kat.preiseSichtbar, true);
  assert.ok(kat.priceFrom > 0);
  prod = (await g.get('/api/produkt/spind')).j;
  assert.ok(prod.definition.positions.some(p => (p.rows || []).some(r => typeof r.price === 'number')), 'Zeilenpreise mit Freigabe');
});
test('Ändern nur mit Freigabe-Recht; ungültiges Postfach abgelehnt', async () => {
  const g = await unlocked(B);
  assert.equal((await g.put('/api/intern/kundensicht', { preiseAnzeigen: true })).status, 401);
  const r = await admin.put('/api/intern/kundensicht', { vertriebEmail: 'kein postfach' });
  assert.equal(r.status, 400);
  assert.equal(r.j.code, 'email_ungueltig');
});

/* 4. PDF */
test('Angebotsunterlagen: gültiges PDF mit und ohne Preise, ohne Bild', async () => {
  const p = { erstellt: new Date().toISOString(), vorgang: { nummer: 'K26-00001', titel: 'Umkleide – Halle 3 „Süd“', menge: 2, kommentar: 'Bitte mit Montage (Größe: 1.800 mm).' },
    kunde: { unternehmen: 'Müller & Söhne GmbH', name: 'Jörg Müller' }, vertrieb: null, produkt: { name: 'Kleiderspind' }, nummern: { endproduktnummer: '137044', typenschluessel: 'KS 3A' },
    merkmale: [{ bezeichnung: 'Farbe Türen', wertBezeichnung: 'Enzianblau RAL 5010' }],
    stueckliste: [{ position: 10, rolle: 'main', bezeichnung: 'Kleiderspind 3 Abteile', material: '137044', menge: 2, gesamtpreis: 1098 }],
    preise: { vollstaendig: true, netto: 1098, brutto: 1306.62, mwst: 0.19 } };
  for (const preise of [true, false]) {
    const pdf = await angebotPdf(p, { preise });
    assert.equal(pdf.subarray(0, 8).toString('latin1'), '%PDF-1.4');
    assert.match(pdf.subarray(-6).toString('latin1'), /%%EOF\n$/);
    assert.ok(pdf.length > 3000);
  }
});
