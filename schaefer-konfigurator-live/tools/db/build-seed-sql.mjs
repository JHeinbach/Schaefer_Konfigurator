/* =====================================================================
   SCHÄFER Konfigurator Live – supabase/seed.sql erzeugen
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf: npm run db:seed-sql            (Datei neu schreiben)
                npm run db:seed-sql -- --pruefen  (nur vergleichen; Exit-Code 1 bei Abweichung)
     2. Teil A – Katalog: alle Produkte aus data/seed/products/*.json mit Startzustand, Version 1, Bereich
        (betrieb/rack, Migration 0009) und Katalog-Projektion (catalog_sync_projection) – identisch mit der Erstbefüllung der App
     3. Teil B – Testdaten (fiktiv, DSGVO-konform: erfundene Namen, Domains *.example nach RFC 2606):
        Mitarbeiter je Rolle, fünf B2B-Kunden mit SAP-Debitor und fester Betreuung, neun Vorgänge
        in allen wichtigen Status. Preise/Positionen berechnet die echte Regel-Engine; gespeichert
        wird über save_quote_atomic wie in der App.
     4. Wiederholbar: Katalog ON CONFLICT DO NOTHING, Testdaten nur, wenn noch nicht vorhanden.

   Testkonten können sich NICHT anmelden (kein gültiger Passwort-Hash). Für echte Konten:
   npm run admin bzw. Einladung/Passwort-Link im Mitarbeiterbereich.
   Teil B nie in eine Produktionsdatenbank einspielen (nur Entwicklungs-/Testprojekte).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedProducts, areaOf } from '../../server/lib/data/catalogService.js';
import { evaluateConfiguration, buildSnapshot, toQuoteItems, toCharacteristicValues } from '../../server/lib/data/ruleEngineService.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'supabase', 'seed.sql');
const lit = s => (s === null || s === undefined ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);
/** JSON als Dollar-String – das Kennwort darf im Inhalt nicht vorkommen */
const json = (v, tag = 'j') => { const t = JSON.stringify(v); if (t.includes(`$${tag}$`)) throw new Error('Dollar-Kennung im Inhalt'); return `$${tag}$${t}$${tag}$::jsonb`; };

/* ---------------------------------------------------------------------
   Teil A – Katalog
   --------------------------------------------------------------------- */
const seeds = seedProducts();
const partA = [];
for (const { def, status, sort, herkunft } of seeds) {
  if (status === 'entwurf') {
    partA.push(`INSERT INTO products(id, name, status, sort_order, draft, draft_revision, draft_updated_at, draft_updated_by, created_by, area, data_origin)
  VALUES (${lit(def.id)}, ${lit(def.name)}, 'DRAFT', ${sort}, ${json(def)}, 1, now(), 'Erstbefüllung', 'Erstbefüllung', ${lit(areaOf(def))}, ${lit(herkunft)}) ON CONFLICT (id) DO NOTHING;`);
  } else {
    partA.push(`INSERT INTO products(id, name, status, sort_order, published_version, draft_revision, created_by, area, data_origin)
  VALUES (${lit(def.id)}, ${lit(def.name)}, ${lit(status === 'live' ? 'LIVE' : 'DRAFT')}, ${sort}, 1, 1, 'Erstbefüllung', ${lit(areaOf(def))}, ${lit(herkunft)}) ON CONFLICT (id) DO NOTHING;
INSERT INTO product_versions(product_id, version, definition, published_by, note)
  VALUES (${lit(def.id)}, 1, ${json(def)}, 'Erstbefüllung', 'Startprodukt der Live-Umgebung') ON CONFLICT (product_id, version) DO NOTHING;`);
  }
  partA.push(`SELECT catalog_sync_projection(${lit(def.id)});`);
}

/* ---------------------------------------------------------------------
   Teil B – Testdaten
   --------------------------------------------------------------------- */
const NO_LOGIN = 'demo$ohne-anmeldung';   // kein scrypt-Hash → Anmeldung unmöglich
const P = n => `d0000000-0000-4000-8000-00000000000${n}`;
const C = n => `c0000000-0000-4000-8000-00000000000${n}`;
const profiles = [
  { id: P(1), email: 'clara.verwaltung@schaefer-demo.example', name: 'Clara Verwaltung', role: 'ADMIN', sap: null },
  { id: P(2), email: 'tobias.vertrieb@schaefer-demo.example', name: 'Tobias Vertrieb', role: 'SALES', sap: 'VB-1001' },
  { id: P(3), email: 'nina.aussendienst@schaefer-demo.example', name: 'Nina Außendienst', role: 'SALES', sap: 'VB-1002' },
  { id: P(4), email: 'felix.produkt@schaefer-demo.example', name: 'Felix Produkt', role: 'PRODUCT', sap: null },
  { id: P(5), email: 'ole.technik@schaefer-demo.example', name: 'Ole Technik', role: 'TECHNICIAN', sap: null },
];
const customers = [
  { id: C(1), deb: '1000101', firma: 'Musterwerk Metallbau GmbH', first: 'Lena', last: 'Kramer', email: 'lena.kramer@musterwerk.example', rabatt: '8.00', owner: P(2), addr: { street: 'Industriestraße 12', postal_code: '57290', city: 'Musterstadt', country: 'DE' } },
  { id: C(2), deb: '1000102', firma: 'Nordlicht Logistik AG', first: 'Jonas', last: 'Petersen', email: 'j.petersen@nordlicht-logistik.example', rabatt: '12.50', owner: P(2), addr: { street: 'Hafenkai 3', postal_code: '20457', city: 'Beispielhafen', country: 'DE' } },
  { id: C(3), deb: '1000103', firma: 'Rheintal Maschinenbau KG', first: 'Mira', last: 'Schuster', email: 'mira.schuster@rheintal-mb.example', rabatt: '5.00', owner: P(3), addr: { street: 'Am Werk 7', postal_code: '56068', city: 'Testingen', country: 'DE' } },
  { id: C(4), deb: '1000104', firma: 'Alpenblick Kliniken gGmbH', first: 'Dr. Paul', last: 'Wagner', email: 'einkauf@alpenblick-kliniken.example', rabatt: '15.00', owner: P(3), addr: { street: 'Bergweg 1', postal_code: '87435', city: 'Demoberg', country: 'DE' } },
  { id: C(5), deb: '1000105', firma: 'Hansestadt Werkstätten e. K.', first: 'Sophie', last: 'Brandt', email: null, rabatt: '0.00', owner: null, addr: { street: 'Werftstraße 20', postal_code: '18055', city: 'Probestadt', country: 'DE' } },
];
const scenarios = [
  { nr: 'DEMO26-00001', product: 'spind', values: { abteile: '2', abteilbreite: '300' }, qty: 6, customer: C(1), owner: P(2), status: 'DRAFT', shared: true, title: 'Umkleide Montagehalle' },
  { nr: 'DEMO26-00002', product: 'fs-serie', values: { modell: 'werkstatt', tiefe: '520', hoehe: '1105', breite: '545', front: 'sichtfenster', farbe: '111', schloss: 'zylinder', zusatzboeden: 2, schubladen: 'eco1', schubladenanzahl: 2, orgaset: 'ja', abfall: 'ja' }, qty: 2, customer: C(2), owner: P(2), status: 'SUBMITTED', shared: true, title: 'Werkstattschränke Lager Nord' },
  { nr: 'DEMO26-00003', product: 'fs-material', values: { variante: 'mehrzweck-545', front: 'vollblech', farbe: '120', schloss: 'zylinder', kleiderstange: 'ja', geraetehalter: 'ja', abfall: 'ja' }, qty: 4, customer: C(3), owner: P(3), status: 'VALIDATED', shared: false, title: 'Mehrzweckschränke Instandhaltung' },
  { nr: 'DEMO26-00004', product: 'spind', values: { abteile: '3', abteilbreite: '400' }, qty: 10, customer: C(1), owner: P(2), status: 'SENT', shared: true, title: 'Spinde Sozialtrakt' },
  { nr: 'DEMO26-00005', product: 'umwelt', values: {}, qty: 1, customer: C(4), owner: P(3), status: 'ACCEPTED', shared: true, title: 'Gefahrstofflager Labor' },
  { nr: 'DEMO26-00009', product: 'umwelt', values: { zusatzwanne: 1, entlueftung: 'ja' }, qty: 2, customer: C(4), owner: P(3), status: 'IN_REVIEW', shared: true, title: 'Umweltschrank mit Zubehör (Preis auf Anfrage)' },
  { nr: 'DEMO26-00006', product: 'registratur', values: {}, qty: 3, customer: C(4), owner: P(3), status: 'REJECTED', shared: false, title: 'Hängeregistratur Archiv' },
  { nr: 'DEMO26-00007', product: 'spind', values: {}, qty: 2, customer: null, owner: null, status: 'SUBMITTED', shared: false, title: 'Anfrage ohne Konto', contact: { name: 'Max Beispiel', unternehmen: 'Beispiel Handwerk', email: 'max@beispiel-handwerk.example', telefon: '', plz: '10115', ort: 'Musterhausen' } },
  { nr: 'DEMO26-00008', product: 'ms-betrieb', values: {}, qty: 1, customer: C(5), owner: null, status: 'ARCHIVED', shared: false, title: 'Altbestand Schwerlastschrank' },
];
const byId = Object.fromEntries(seeds.map(s => [s.def.id, s]));
const partB = [];
partB.push(`INSERT INTO profiles(id, email, full_name, role, account_status, sap_sales_person_code, password_hash, approved_at) VALUES
${profiles.map(p => `  (${lit(p.id)}, ${lit(p.email)}, ${lit(p.name)}, ${lit(p.role)}, 'ACTIVE', ${lit(p.sap)}, ${lit(NO_LOGIN)}, now())`).join(',\n')}
ON CONFLICT (email) DO NOTHING;`);
partB.push(`INSERT INTO customers(id, sap_debitor_id, company_name, contact_first_name, contact_last_name, email, billing_address, discount_percent, assigned_sales_user_id, created_by) VALUES
${customers.map(c => `  (${lit(c.id)}, ${lit(c.deb)}, ${lit(c.firma)}, ${lit(c.first)}, ${lit(c.last)}, ${lit(c.email)}, ${json(c.addr)}, ${c.rabatt}, ${lit(c.owner)}, ${lit(P(1))})`).join(',\n')}
ON CONFLICT (id) DO NOTHING;`);

const quoteSql = [];
for (const s of scenarios) {
  const seed = byId[s.product];
  if (!seed || seed.status === 'entwurf') throw new Error(`Testvorgang ${s.nr}: Produkt ${s.product} ist nicht veröffentlicht.`);
  const def = { ...seed.def, _version: 1 };
  const discount = s.customer ? customers.find(c => c.id === s.customer).rabatt : '0';
  const { ev, rows } = evaluateConfiguration(def, s.values, discount);
  const header = {
    quote_number: s.nr, title: s.title, product_id: def.id, product_version: 1, customer_id: s.customer, sales_user_id: s.owner, status: 'DRAFT',
    ui_config_state: { productId: def.id, productVersion: 1, values: ev.values, quantity: s.qty }, calculation_snapshot: buildSnapshot(def, ev, rows, { includeDefinition: false }),
    quantity: s.qty, product_number: ev.numbers.endNumber, currency: ev.bom.currency, vat_rate: ev.bom.vat, discount_percent: Number(discount),
    contact: s.contact || null, is_shared_with_customer: s.shared, source: s.contact ? 'GUEST' : 'SALES', updated_by_name: 'Testdaten',
    submitted_at: s.status === 'DRAFT' ? null : '2026-10-01T09:00:00Z',
  };
  quoteSql.push(`    INSERT INTO product_numbers(product_number, product_id, canonical_key, base_material, type_key)
      VALUES (${lit(ev.numbers.endNumber)}, ${lit(def.id)}, ${lit(ev.numbers.canonical)}, ${lit(ev.numbers.base || '')}, ${lit(ev.numbers.typeKey || '')}) ON CONFLICT (product_number) DO NOTHING;
    SELECT id INTO v_id FROM save_quote_atomic(${json(header, 'q')}, ${json(toQuoteItems(ev), 'q')}, ${json(toCharacteristicValues(rows), 'q')}, NULL);
    INSERT INTO quote_events(quote_id, actor_kind, profile_id, actor_name, event_type, body) VALUES (v_id, ${s.contact ? `'GUEST', NULL, ${lit(s.contact.name)}` : `'STAFF', ${lit(s.owner || P(1))}, 'Testdaten'`}, 'CREATED', 'Testvorgang angelegt');${s.status !== 'DRAFT' ? `
    UPDATE quotes SET status = ${lit(s.status)} WHERE id = v_id;` : ''}`);
}
partB.push(`DO $demo$
DECLARE
  v_id uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM quotes WHERE quote_number = 'DEMO26-00001') THEN
    RAISE NOTICE 'Testvorgänge sind bereits vorhanden – übersprungen.';
    RETURN;
  END IF;
${quoteSql.join('\n')}
END $demo$;`);

const text = `-- =====================================================================
-- SCHÄFER Konfigurator Live – Startdaten (ERZEUGT – nicht von Hand ändern)
-- ---------------------------------------------------------------------
-- Inhalt
--   Teil A  Katalog: ${seeds.length} Produkte aus data/seed/products/*.json (Startzustand, Version 1,
--           Katalog-Projektion). Entspricht der automatischen Erstbefüllung der App.
--   Teil B  Testdaten (fiktiv, DSGVO-konform): ${profiles.length} Mitarbeiter (alle Rollen, ohne Anmeldung),
--           ${customers.length} B2B-Kunden mit SAP-Debitor und Betreuung, ${scenarios.length} Vorgänge in allen Status.
--
-- Erzeugt mit: npm run db:seed-sql   (Quelle: tools/db/build-seed-sql.mjs)
-- Ausführen:   nach supabase/migrations/0001_initial_schema.sql im Supabase SQL-Editor
--              oder mit der Supabase CLI (supabase db reset führt seed.sql automatisch aus).
-- Mehrfaches Ausführen ist unschädlich.
-- ACHTUNG: Teil B nur in Entwicklungs-/Testprojekten ausführen, nie in der Produktion.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Teil A – Katalog
-- ---------------------------------------------------------------------
${partA.join('\n')}

-- ---------------------------------------------------------------------
-- Teil B – Testdaten (fiktiv)
-- ---------------------------------------------------------------------
${partB.join('\n\n')}
`;

if (process.argv.includes('--pruefen')) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (current !== text) { console.error('supabase/seed.sql ist nicht aktuell – bitte „npm run db:seed-sql“ ausführen.'); process.exit(1); }
  console.log('supabase/seed.sql ist aktuell.');
} else {
  fs.writeFileSync(OUT, text);
  console.log(`supabase/seed.sql geschrieben (${Math.round(text.length / 1024)} KB, ${seeds.length} Produkte, ${scenarios.length} Testvorgänge).`);
}
