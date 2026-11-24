/* =====================================================================
   SCHÄFER Konfigurator Live – SAP-Stammdaten IS-1 und Produktblatt für die Fertigung
   ---------------------------------------------------------------------
   Inhalt
     1. SAP-Stammdaten (shared/sap-stammdaten.js): Namen halten die SAP-Grenzen ein, alle 48 ANTEROS-Bestellnummern
        lassen sich zerlegen und wieder bilden, Merkmalsbewertung aus Auswahl und aus gespeicherter Bewertung stimmt überein
     2. Startprodukt IS-1 trägt die SAP-Angaben; SAP-REST-Nutzlast enthält die Variantenkonfiguration (Spind unverändert)
     3. Produktblatt-PDF (server/lib/produktblatt.js): entsteht, enthält Maße, Merkmale mit SAP-Namen und Materialnummer
     4. Route GET /api/intern/konfigurationen/:id/produktblatt: 200 als PDF/JSON für Racks, verständlicher Fehler sonst,
        nur für Mitarbeiter
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff, registerCustomer } from './helpers.mjs';

const sap = await import('../shared/sap-stammdaten.js');
const { evaluateRack } = await import('../server/lib/rack-engine.js');
const { produktblattPdf, produktblattDaten } = await import('../server/lib/produktblatt.js');
const { buildSapPayload, sapSettings } = await import('../server/lib/sap-rest.js');
const def = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../data/seed/products/19-rack-is1-anteros.json', import.meta.url)), 'utf8'));

/** Text aller Inhaltsströme eines PDFs (FlateDecode entpacken) */
function pdfText(/** @type {Buffer} */ buf) {
  const s = buf.toString('latin1'), out = [];
  for (const m of s.matchAll(/stream\n([\s\S]*?)\nendstream/g)) { try { out.push(zlib.inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1')); } catch { /* Bild */ } }
  return out.join('\n');
}
/** Exportpaket wie exporters.exportPacket aus einer Rack-Auswertung */
function paketAus(/** @type {any} */ ev, /** @type {any[]} */ rows, menge = 1) {
  return {
    erstellt: '2026-11-13T09:00:00Z',
    vorgang: { nummer: 'K26-09999', version: 2, status: 'angebot', titel: 'Testschrank', menge, erstelltAm: '2026-11-12T09:00:00Z', kommentar: 'Erdungsset prüfen', sap: { status: 'NOT_SYNCED', beleg: null } },
    kunde: { kundennummer: '4711000', firma: 'Muster Rechenzentrum AG', ansprechpartner: 'Rita Rack' }, vertrieb: { name: 'Vera Vertrieb', sapVertriebsbeauftragter: '' },
    produkt: { id: def.id, name: def.name, version: 1 }, nummern: { endproduktnummer: ev.numbers.endNumber, basisartikel: ev.numbers.base, typenschluessel: ev.numbers.typeKey },
    merkmale: rows.map(r => ({ gruppe: r.group, merkmal: r.c, sapMerkmal: r.sapName, bezeichnung: r.name, wert: String(r.value), wertBezeichnung: r.valueName, code: String(r.code) })),
    stueckliste: ev.bom.lines.map((/** @type {any} */ l, /** @type {number} */ i) => ({ position: (i + 1) * 10, rolle: l.role, gruppe: l.group, material: l.sap, sapMaterial: l.sap, bezeichnung: l.text, menge: l.qty * menge, mengeJeEinheit: l.qty, einzelpreis: null })),
    preise: { waehrung: 'EUR' },
  };
}

/* 1. SAP-Stammdaten */
test('SAP-Namen halten die Grenzen ein; alle 48 Bestellnummern zerlegen und wieder bilden', () => {
  const k = sap.IS1_SERVER;
  assert.equal(sap.pruefeSapName(k.klasse.name, 'klasse'), '');
  assert.equal(k.klasse.klassenart, '300');
  assert.equal(sap.pruefeSapName(k.kmat.material, 'material'), '');
  for (const m of k.merkmale) {
    assert.equal(sap.pruefeSapName(m.sapName, 'merkmal'), '', m.sapName);
    for (const w of m.werte) assert.equal(sap.pruefeSapName(w.code, 'wert'), '', `${m.sapName}=${w.code}`);
  }
  for (const t of [...k.variantentabellen, ...k.beziehungen]) assert.equal(sap.pruefeSapName(t.name, t.spalten ? 'tabelle' : 'beziehung'), '', t.name);
  assert.match(sap.pruefeSapName('SIT_EIN_VIEL_ZU_LANGER_KLASSENNAME', 'klasse'), /höchstens 18/);
  assert.match(sap.pruefeSapName('SIT_BREITE_mm', 'merkmal'), /Großbuchstaben/);

  assert.equal(def.rack.articles.length, 48);
  for (const code of def.rack.articles) {
    const z = sap.materialnummerZerlegen(code);
    assert.ok(z, code); assert.equal(z.modell, 'is1server');
    assert.ok(def.rack.allowed.combos.some(c => c[0] === z.breite && c[1] === z.he && c[2] === z.tiefe), `${code}: Maße gehören zu den 12 Kombinationen`);
    assert.equal(sap.materialnummerBilden({ model: z.modell, width: z.breite, he: z.he, depth: z.tiefe, doorFront: z.tuerVorne, doorRear: z.tuerHinten, doorStyle: z.teilung, sides: z.seitenwand, color: z.farbe }), code);
  }
  const z = sap.materialnummerZerlegen('B50821093305');
  assert.deepEqual([z.breite, z.hoeheMm, z.he, z.tiefe, z.seitenwand, z.farbe], [800, 2000, 43, 900, 'none', '9005'], 'Höhencode 21 = 2.000 mm bei Tiefe 900');
  assert.equal(sap.materialnummerZerlegen('7312500'), null);
});

test('Merkmalsbewertung: aus der Auswahl und aus der gespeicherten Bewertung gleich, Materialvariante = Bestellnummer', () => {
  const { ev, rows } = evaluateRack(def, { width: 700, he: 43, depth: 1200, color: '9005', sides: 'closed' }, 0);
  const a = sap.sapBewertung(ev.values);
  assert.equal(a.unterstuetzt, true); assert.deepEqual(a.probleme, []);
  assert.equal(a.klasse, 'SIT_IS1_SERVER'); assert.equal(a.kmat, 'B50000000000');
  assert.equal(a.materialvariante, ev.numbers.base); assert.equal(a.materialvariante, 'B50720123325');
  const w = Object.fromEntries(a.werte.map(x => [x.merkmal, x.wert]));
  assert.equal(w.SIT_BREITE_MM, '700'); assert.equal(w.SIT_HOEHE_HE, '43'); assert.equal(w.SIT_HOEHE_MM, '2000'); assert.equal(w.SIT_TIEFE_MM, '1200');
  assert.equal(w.SIT_FARBE_RAL, '9005'); assert.equal(w.SIT_TUER_VORNE, 'P'); assert.equal(w.SIT_SEITENWAND, 'SW2'); assert.equal(w.SIT_AUFSTELLUNG, 'FUSS');
  const b = sap.sapBewertungAusMerkmalen(paketAus(ev, rows).merkmale);
  assert.deepEqual(b.werte.map(x => [x.merkmal, x.wert]), a.werte.map(x => [x.merkmal, x.wert]), 'gleiche Bewertung aus quote_characteristic_values');
  const px = sap.sapBewertung({ model: 'px', width: 800 });
  assert.equal(px.unterstuetzt, false); assert.match(px.hinweise[0], /noch keine SAP-Klasse/);
  assert.match(sap.sapBewertung({ ...ev.values, width: 650 }).probleme.join(' '), /Breite: Wert „650“/);
});

/* 2. Startprodukt und SAP-Nutzlast */
test('IS-1 trägt die SAP-Angaben; SAP-Nutzlast enthält die Variantenkonfiguration, ohne die OData-Felder zu ändern', () => {
  assert.deepEqual(def.sap, sap.sapProduktangaben('is1server'));
  assert.equal(def.sap.klasse, 'SIT_IS1_SERVER'); assert.equal(def.sap.status, 'vorschlag');
  const { ev, rows } = evaluateRack(def, { width: 800, he: 47, depth: 1000, color: '7035', sides: 'none' }, 0);
  const s = sapSettings({ SAP_MODUS: 'probe', SAP_URL: 'https://s4.example', SAP_VKORG: '1000', SAP_VTWEG: '10', SAP_SPARTE: '00', SAP_BENUTZER: 'X', SAP_PASSWORT: 'Y' });
  const v = buildSapPayload(paketAus(ev, rows), s);
  assert.deepEqual(v.probleme, []);
  assert.equal(v.variantenkonfiguration.klasse, 'SIT_IS1_SERVER'); assert.equal(v.variantenkonfiguration.materialvariante, 'B50822103300');
  assert.ok(v.variantenkonfiguration.bewertung.some(b => b.merkmal === 'SIT_SEITENWAND' && b.wert === 'OS'));
  const n = /** @type {any} */ (v.nutzlast);
  assert.equal(n.to_Item[0].Material, 'B50822103300');
  assert.match(n.to_Item[0].to_Text[0].LongText, /SIT_BREITE_MM = 800/);
  assert.ok(!('variantenkonfiguration' in n), 'nichts Unbekanntes in der OData-Nutzlast');
  const spind = buildSapPayload({ ...paketAus(ev, rows), merkmale: [{ merkmal: 'abteile', sapMerkmal: 'ABTEILE', code: '3', wert: '3', wertBezeichnung: '3 Abteile' }] }, s);
  assert.equal(spind.variantenkonfiguration, null);
  assert.match(spind.nutzlast.to_Item[0].to_Text[0].LongText, /ABTEILE = 3/);
});

/* 3. Produktblatt-PDF */
test('Produktblatt-PDF enthält Kopf, Maße, Merkmale mit SAP-Namen, Materialnummer und Freigabefelder', async () => {
  const { ev, rows } = evaluateRack(def, { width: 800, he: 47, depth: 1200, color: '9005', sides: 'closed' }, 0);
  const werte = { ...ev.values, base: 'castors' };
  const paket = paketAus(ev, rows, 2);
  const d = produktblattDaten(paket, werte, { erstelltVon: 'Test Person' });
  assert.deepEqual([d.masse.breite, d.masse.hoehe, d.masse.tiefe, d.masse.he], [800, 2200, 1200, 47]);
  assert.equal(d.masse.gesamthoehe, 2300, 'Lenkrollen + 100 mm');
  assert.ok(d.masse.aussen.breite > 800 && d.masse.aussen.tiefe > 1200);
  assert.equal(d.produkt.materialnummer, 'B50822123325'); assert.equal(d.produkt.kmat, 'B50000000000');
  assert.equal(d.artikel[0].menge, 2);

  const pdf = await produktblattPdf(paket, werte, { erstelltVon: 'Test Person', heute: new Date('2026-11-13T10:00:00Z') });
  assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.match(pdf.toString('latin1'), /\/Count 2 /, 'zwei Seiten A4');
  const t = pdfText(pdf);
  for (const s of ['PRODUKTBLATT FERTIGUNG', 'K26-09999', 'Muster Rechenzentrum AG', '800 \\327 2.200 \\327 1.200 mm', '2.200 \\(47 HE\\)', '1.200', 'SIT_BREITE_MM', 'SIT_FARBE_RAL',
    'SIT_IS1_SERVER', 'B50822123325', 'RAL 9005 Tiefschwarz', 'Vorderansicht'.toUpperCase(), 'Technisch gepr\\374ft', 'Freigabe Fertigung', 'Seite 2 von 2', 'Test Person'])
    assert.ok(t.includes(s), `PDF enthält „${s}“`);
});

/* 4. Route */
test('Route: PDF und Daten für Rack-Vorgänge, verständlicher Fehler für Betriebseinrichtung, nur Mitarbeiter', async () => {
  const srv = await startServer();
  try {
    const staff = await unlocked(srv.base), pw = strongPw();
    assert.equal((await registerStaff(staff, { name: 'Pia Produktion', email: TEST_ADMIN, passwort: pw })).status, 200);
    assert.equal((await staff.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
    const RACK = { headers: { 'X-Bereich': 'rack' } };
    const r = await staff.post('/api/intern/konfigurationen', { productId: 'rack-is1-anteros', values: { width: 700, he: 47, depth: 1000, color: '7035', sides: 'closed' }, title: 'IS-1 Serverraum', quantity: 3 }, RACK);
    assert.equal(r.status, 200, r.text);
    const nr = r.j.item.id;

    const res = await staff.get(`/api/intern/konfigurationen/${nr}/produktblatt`, { ...RACK, raw: true });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/pdf');
    assert.match(res.headers.get('content-disposition') || '', new RegExp(`^attachment; filename="${nr}_Produktblatt\\.pdf"`));
    const pdf = Buffer.from(await res.arrayBuffer());
    const t = pdfText(pdf);
    assert.ok(t.includes('B50722103320') && t.includes('SIT_HOEHE_HE') && t.includes('Pia Produktion'), 'Materialnummer, SAP-Merkmal, Ersteller');
    const inline = await staff.get(`/api/intern/konfigurationen/${nr}/produktblatt?ansehen=1`, { ...RACK, raw: true });
    assert.match(inline.headers.get('content-disposition') || '', /^inline;/);

    const j = await staff.get(`/api/intern/konfigurationen/${nr}/produktblatt?format=json`, RACK);
    assert.equal(j.status, 200, j.text);
    assert.equal(j.j.kopf.vorgang, nr); assert.equal(j.j.kopf.stueckzahl, 3);
    assert.equal(j.j.produkt.materialnummer, 'B50722103320'); assert.equal(j.j.masse.hoehe, 2200);
    assert.ok(j.j.merkmale.some(m => m.sapMerkmal === 'SIT_TIEFE_MM' && m.wert === '1000'));

    const spind = await staff.post('/api/intern/konfigurationen', { productId: 'spind', values: {} });
    assert.equal(spind.status, 200, spind.text);
    const f = await staff.get(`/api/intern/konfigurationen/${spind.j.item.id}/produktblatt`);
    assert.equal(f.status, 422); assert.equal(f.j.code, 'produktblatt_nur_rack'); assert.ok(f.j.fehler && f.j.hinweis);
    assert.equal((await staff.get('/api/intern/konfigurationen/K26-99999/produktblatt', RACK)).status, 404);

    const kunde = await unlocked(srv.base);
    assert.equal((await registerCustomer(kunde, { firma: 'Kunde GmbH', name: 'Karl Kunde', email: 'karl@kunde.example', passwort: strongPw(), einwilligung: true })).status, 200);
    const k = await kunde.get(`/api/intern/konfigurationen/${nr}/produktblatt`, RACK);
    assert.ok([401, 403].includes(k.status), `Kunde: ${k.status}`); assert.ok(k.j.code);
  } finally { await srv.close(); }
});
