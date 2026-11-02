/* =====================================================================
   SCHÄFER Konfigurator Live – Test: PIM-Exporte (ANTEROS) lesen und zuordnen
   ---------------------------------------------------------------------
   Inhalt
     1. BMEcat lesen: Produkte, Merkmale, SAP-/Shop-Nummer, Medien, Beziehungen; DTD/Entitäten abgelehnt
     2. CSV nach Vorlage lesen
     3. Zuordnung mit Feldhoheit: Texte, Fakten nur aus der Liste, Artikeltexte über die Shop-Nummer,
        3D/Regeln/Preise bleiben unberührt, Ausgangsdefinition bleibt unverändert, gleicher Lauf = gleiches Ergebnis
     4. Mehrdeutige Materialnummer, abweichende Shop-Nummer, fehlender Datensatz
     5. Kommandozeile: Exit-Codes
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { leseBmecat, leseAnterosCsv, lesePimDatei, leseXml, PimLeseFehler } from '../server/lib/import/pim-lesen.js';
import { zuordnen, ruhigerText } from '../server/lib/import/pim-zuordnung.js';

const xmlDatei = fileURLToPath(new URL('./fixtures/pim/bmecat-beispiel.xml', import.meta.url));
const csvDatei = fileURLToPath(new URL('./fixtures/pim/anteros-beispiel.csv', import.meta.url));
const spindDatei = fileURLToPath(new URL('../data/seed/products/06-spind.json', import.meta.url));
const spind = () => JSON.parse(fs.readFileSync(spindDatei, 'utf8'));

test('BMEcat: Produkte, Merkmale, Nummern, Medien und Beziehungen', () => {
  const p = leseBmecat(fs.readFileSync(xmlDatei, 'utf8'));
  assert.equal(p.length, 3);
  const f = p[0];
  assert.equal(f.externeId, 'FAM-SPIND-01');
  assert.equal(f.name, 'Kleiderspind Serie Test');
  assert.match(f.kurztext, /^Für Umkleide/);
  assert.deepEqual(f.merkmale.map(m => m.name), ['Material', 'Blechstärke'], 'Kurztext, SAP und Shop sind keine Merkmale');
  assert.equal(f.merkmale[1].einheit, 'mm');
  assert.deepEqual(f.medien.map(m => m.zweck), ['normal', 'data_sheet']);
  assert.deepEqual(f.beziehungen, [{ art: 'accessories', ziel: 'ZUB-SOCKEL-9' }]);
  assert.deepEqual(f.klassen, [{ system: 'ETIM-9.0', id: 'EC000000' }]);
  assert.equal(p[1].shop, '130606');
  assert.equal(p[2].sap, '999000111');
});

test('XML: DTD und eigene Entitäten werden abgelehnt, kaputte Struktur gemeldet', () => {
  assert.throws(() => leseXml('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]><x>&a;</x>'), PimLeseFehler);
  assert.throws(() => leseXml('<x>&unbekannt;</x>'), PimLeseFehler);
  assert.throws(() => leseXml('<a><b></a>'), /passt nicht/);
  assert.throws(() => leseXml('<a><b>'), /nicht geschlossen/);
  assert.equal(leseXml('<a x="1 &amp; 2">&#228;&lt;</a>').kinder[0].text, 'ä<');
  assert.throws(() => leseBmecat('<KATALOG/>'), /keine BMEcat-Datei/);
});

test('CSV nach Vorlage: Merkmale mit Einheit, Bilder, Zubehör', () => {
  const p = leseAnterosCsv(fs.readFileSync(csvDatei));
  assert.equal(p.length, 2);
  assert.deepEqual(p[0].merkmale, [{ name: 'Material', wert: 'Stahlblech', einheit: '' }, { name: 'Blechstärke', wert: '0,75', einheit: 'mm' }]);
  assert.deepEqual(p[0].medien.map(m => m.zweck), ['normal', 'detail']);
  assert.deepEqual(p[0].beziehungen.map(b => b.ziel), ['ZUB-1', 'ZUB-2']);
  assert.equal(p[1].shop, '130606');
  assert.equal(lesePimDatei(fs.readFileSync(csvDatei), 'export.csv').format, 'csv');
  assert.equal(lesePimDatei(fs.readFileSync(xmlDatei), 'export.xml').format, 'bmecat');
  assert.throws(() => leseAnterosCsv('Name;Kurztext\nA;B\n'), /Produkt-ID/);
});

test('Langtext wird ruhiger Text ohne Skripte', () => {
  assert.equal(ruhigerText('<p>Eins &amp; zwei.</p><ul><li>A</li><li>B</li></ul><script>alert(1)</script>'), 'Eins & zwei.\n\n• A\n• B');
});

test('Zuordnung: nur Felder des PIM, Artikeltext über Shop-Nummer, Original bleibt unverändert', () => {
  const alt = spind(), vorher = JSON.stringify(alt);
  const produkte = leseBmecat(fs.readFileSync(xmlDatei, 'utf8'));
  const r = zuordnen({ definition: alt, produkte, externeId: 'FAM-SPIND-01', fakten: ['Material', 'Blechstärke'], datum: '2026-11-02' });
  assert.equal(JSON.stringify(alt), vorher, 'Ausgangsdefinition darf nicht verändert werden');
  assert.equal(r.status, 'geaendert');
  const d = r.definition;
  assert.equal(d.name, 'Kleiderspind Serie Test');
  assert.equal(d.tagline, 'Für Umkleide- und Sozialräume.');
  assert.match(d.description, /^Stabiler Spind für Umkleiden & Sozialräume\.\n\n• Pulverbeschichtet\n• Mit Belüftung$/);
  assert.deepEqual(d.facts.slice(0, 2), [{ label: 'Material', value: 'Stahlblech' }, { label: 'Blechstärke', value: '0,75 mm' }]);
  assert.ok(d.facts.some(f => f.label === 'Abteile'), 'andere Fakten bleiben stehen');
  const row = d.positions[0].rows.find(x => x.shop === '130606');
  assert.equal(row.text, 'Spind Test, 2 Abteile, Sockel, lichtgrau/rot');
  assert.equal(r.zugeordnet, 1);
  assert.deepEqual(d.beziehungen, [{ art: 'accessories', ziel: 'ZUB-SOCKEL-9' }]);
  assert.deepEqual(d.sources.at(-1), { title: 'ANTEROS-Export', date: '2026-11-02' });
  // Feldhoheit Konfigurator/SAP: unverändert
  for (const k of ['model', 'groups', 'characteristics', 'rules', 'presets', 'numbering', 'pricing', 'category']) assert.deepEqual(d[k], alt[k], k);
  assert.deepEqual(d.positions[0].rows.map(x => [x.price, x.sap, x.v]), alt.positions[0].rows.map(x => [x.price, x.sap, x.v]));
  assert.ok(r.meldungen.some(m => /999000111/.test(m.text)), 'unbekannter Artikel wird gemeldet');
  assert.ok(r.meldungen.some(m => /Bild/.test(m.text)), 'Bilder werden angesagt');
  // gleicher Lauf auf dem Ergebnis ändert nichts mehr
  assert.equal(zuordnen({ definition: d, produkte, externeId: 'FAM-SPIND-01', fakten: ['Material', 'Blechstärke'], datum: '2026-11-02' }).status, 'unveraendert');
});

test('Zuordnung: mehrdeutige Materialnummer, abweichende Shop-Nummer, fehlender Datensatz', () => {
  const definition = { id: 'test', name: 'Test', positions: [{ id: 'h', role: 'main', rows: [{ v: {}, sap: '4711', shop: 'A1', text: 'a' }, { v: {}, sap: '4711', shop: 'A2', text: 'b' }, { v: {}, sap: '5000', shop: '', text: 'c' }, { v: {}, sap: '6000', shop: 'S6', text: 'd' }] }] };
  const basis = { quelle: /** @type {'ANTEROS'} */ ('ANTEROS'), kurztext: '', langtext: '', merkmale: [], medien: [], beziehungen: [], klassen: [] };
  const produkte = [{ ...basis, externeId: 'F', name: 'Test', sap: '', shop: '' }, { ...basis, externeId: 'X1', name: 'Neu', sap: '4711', shop: '' },
    { ...basis, externeId: 'X2', name: 'C neu', sap: '5000', shop: 'S5' }, { ...basis, externeId: 'X3', name: 'D neu', sap: '6000', shop: 'S7' }];
  const r = zuordnen({ definition, produkte, externeId: 'F' });
  assert.ok(r.meldungen.some(m => m.stufe === 'warnung' && /4711 passt zu 2/.test(m.text)));
  assert.equal(r.definition.positions[0].rows[2].shop, 'S5', 'fehlende Shop-Nummer wird ergänzt');
  assert.equal(r.definition.positions[0].rows[2].text, 'C neu');
  assert.equal(r.definition.positions[0].rows[3].shop, 'S6', 'abweichende Shop-Nummer wird nicht überschrieben');
  assert.ok(r.meldungen.some(m => /Shop-Nummer im Export S7/.test(m.text)));
  const leer = zuordnen({ definition, produkte, externeId: 'GIBTSNICHT' });
  assert.equal(leer.status, 'unveraendert');
  assert.equal(leer.meldungen[0].stufe, 'fehler');
});

test('Kommandozeile: lesen, pruefen und Exit-Codes', () => {
  const cli = fileURLToPath(new URL('../tools/catalog/pim-import.mjs', import.meta.url));
  const lauf = (/** @type {string[]} */ args) => { try { return { code: 0, out: execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8', stdio: 'pipe' }) }; } catch (e) { return { code: /** @type {any} */ (e).status, out: String(/** @type {any} */ (e).stdout) + String(/** @type {any} */ (e).stderr) }; } };
  assert.equal(lauf(['lesen', xmlDatei]).code, 0);
  const ok = lauf(['pruefen', xmlDatei, '--produkt', spindDatei, '--id', 'FAM-SPIND-01', '--fakten', 'Material']);
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /KEINE FEHLER/);
  assert.equal(lauf(['pruefen', xmlDatei, '--produkt', spindDatei, '--id', 'FEHLT']).code, 1);
  assert.equal(lauf(['pruefen', spindDatei, '--produkt', spindDatei, '--id', 'X']).code, 2, 'JSON ist kein PIM-Export');
  assert.equal(lauf([]).code, 2);
});
