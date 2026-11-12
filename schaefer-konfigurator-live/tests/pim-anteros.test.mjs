/* =====================================================================
   SCHÄFER Konfigurator Live – Test: ANTEROS-Import (Produkte, ACC-Relationen, Reihe) und Konfigurator-API
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen der echten Exporte: 53 Produkte, 95 ACC-Relationen, Reihe, Typ-Erkennung, Schlüssel statt Spaltenposition
     2. Akzeptanztests 1–6: Produktimport, Relationsimport, API, Wiederholung, mehrere Hauptprodukte, fehlende Stammdaten
     3. Vollständiger Export deaktiviert nur (kein Löschen); Teilimport lässt andere Reihen/Relationen in Ruhe; manuelle Regeln/Modelle bleiben
     4. Varianten: nur existierende Kombinationen; Rechte; Rack-Engine behält PIM-Zubehör
   Die Exportdateien in data/seed/anteros sind echte, unveränderte ANTEROS-Exporte (nur Produktdaten, keine Personendaten).
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';
import { leseAnterosDatei, schluessel } from '../server/lib/import/anteros-lesen.js';
import { writeXlsx } from '../server/lib/tables.js';

const fx = f => fs.readFileSync(fileURLToPath(new URL(`../data/seed/anteros/${f}`, import.meta.url)));
const PRODUKTE = fx('produkte-is1.xlsx'), ZUBEHOER = fx('zubehoer-B50720103325.xlsx'), REIHE = fx('reihe-is1.xlsx');
const HAUPT = 'B50720103325';

test('Lesen: Schlüssel statt Spaltenposition, Typ-Erkennung, Parameter', () => {
  assert.equal(schluessel('properties["CD"]["ETIM9.0Core"]["EF000008"].values.numberValue'), 'ETIM9.0Core/EF000008');
  assert.equal(schluessel('properties["CD"]["SCHAEFERITCore"]["abmessungen_nto"].structuredValues.properties["CD"]["SCHAEFERITCore"]["breite"].values.numberValue'), 'SCHAEFERITCore/abmessungen_nto/breite');
  assert.equal(schluessel('relations["ACC"].targetObject.code'), 'rel:ACC:code');
  const p = leseAnterosDatei(PRODUKTE, 'a.xlsx');
  assert.equal(p.typ, 'produkte'); assert.equal(p.produkte.length, 53); assert.equal(p.fehler.length, 0);
  const a = p.produkte.find(x => x.code === HAUPT);
  assert.equal(a.name, 'IS-1 Server m SW 70x200x100 9005');
  assert.deepEqual([a.parameter.breite_mm, a.parameter.hoehe_mm, a.parameter.tiefe_mm, a.parameter.ral, a.parameter.hoeheneinheiten], [700, 2000, 1000, 9005, 43]);
  assert.ok(Object.keys(a.attributes).length > 30, 'unbekannte Spalten bleiben als Eigenschaften erhalten');
  assert.ok(!JSON.stringify(a).includes('Steuer-ID'));
  const r = leseAnterosDatei(ZUBEHOER, 'b.xlsx');
  assert.equal(r.typ, 'relationen'); assert.equal(r.relationen.length, 95);
  assert.ok(r.relationen.every(x => x.von === HAUPT && x.typ === 'ACC'));
  assert.ok(!/<br/i.test(r.relationen[0].zielBeschreibung), 'HTML wird zu ruhigem Text');
  assert.equal(leseAnterosDatei(REIHE, 'c.xlsx').reihen[0].code, 'is-1_serverracks');
  assert.throws(() => leseAnterosDatei(Buffer.from('x'), 'x.xlsx'), /./);
});

const srv = await startServer();
test.after(() => srv.close());
const B = srv.base;
const admin = await unlocked(B), pw = strongPw();
await registerStaff(admin, { name: 'PIM Verwaltung', email: TEST_ADMIN, passwort: pw });
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
const RACK = { headers: { 'X-Bereich': 'rack' } };
const up = (c, weg, name, buf, extra = '') => c.post(`/api/intern/pim/${weg}?name=${encodeURIComponent(name)}${extra}`, buf, RACK);
const { q } = await import('../server/lib/db.js');
const zahl = async sql => (await q.one(sql)).n;

test('Test 1: Produktimport – 53 Grundprodukte, Vorschau schreibt nichts', async () => {
  const v = await up(admin, 'pruefen', 'p.xlsx', PRODUKTE, '&reihe=is-1_serverracks');
  assert.equal(v.status, 200); assert.equal(v.j.vorschau, true); assert.equal(v.j.zaehler.neu, 54, 'Vorschau zählt: 53 Produkte + angelegte Reihe');
  assert.equal(await zahl('SELECT count(*)::int n FROM pim_products'), 0);
  const r = await up(admin, 'importieren', 'p.xlsx', PRODUKTE, '&reihe=is-1_serverracks&reiheName=IS-1%20Serverracks&kategorie=Betriebseinrichtungen%2FServerschr%C3%A4nke%2FIS-1%20Racks');
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.zaehler.neu, 54, 'Reihe zählt als neu, dazu 53 Produkte'); assert.equal(r.j.zaehler.fehlerhaft, 0);
  assert.equal(await zahl("SELECT count(*)::int n FROM pim_products WHERE kind = 'schrank' AND data_status = 'vollstaendig' AND series_code = 'is-1_serverracks'"), 53);
  const row = await q.one('SELECT params FROM pim_products WHERE code = $1', HAUPT);
  assert.equal(row.params.breite_mm, 700); assert.equal(row.params.ral, 9005);
});

test('Test 2/3/4/6: Relationen, API, Wiederholung, Referenzartikel', async () => {
  const r = await up(admin, 'importieren', 'z.xlsx', ZUBEHOER);
  assert.equal(r.status, 200, r.text); assert.equal(r.j.typ, 'relationen'); assert.equal(r.j.zaehler.neu, 95);
  assert.equal(r.j.zaehler.unvollstaendig, 95, 'Zubehör ohne Stammdaten ist als unvollständig markiert');
  assert.ok(r.j.meldungen.some(m => /nur als Referenz/.test(m.text)));
  assert.equal(await zahl("SELECT count(*)::int n FROM pim_product_relations WHERE from_code = 'B50720103325' AND relation_type = 'ACC' AND active"), 95);
  // API (hinter dem Entwicklerzugang, ohne Konto)
  const kunde = await unlocked(B);
  const z = await kunde.get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`);
  assert.equal(z.status, 200); assert.equal(z.j.anzahl, 95); assert.equal(z.j.items[0].unvollstaendig, true);
  assert.ok(z.j.items.every(i => i.beziehung === 'ACC' && i.modell === null));
  assert.ok(!JSON.stringify(z.j).match(/listenpreis|list_price/i), 'keine Preise an den Konfigurator');
  assert.equal((await kunde.get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer?suche=Rangierpanel`)).j.items.every(i => /rangierpanel/i.test(i.name + i.beschreibung)), true);
  assert.equal((await kunde.get('/api/konfigurator/schraenke/GIBTESNICHT')).status, 404);
  assert.equal((await kunde.get('/api/konfigurator/schraenke?reihe=is-1_serverracks')).j.items.length, 53);
  // Test 4: erneut importieren
  const a = await up(admin, 'importieren', 'p.xlsx', PRODUKTE, '&reihe=is-1_serverracks');
  const b = await up(admin, 'importieren', 'z.xlsx', ZUBEHOER);
  assert.deepEqual([a.j.zaehler.neu, a.j.zaehler.aktualisiert, a.j.zaehler.unveraendert], [0, 0, 53]);
  assert.deepEqual([b.j.zaehler.neu, b.j.zaehler.aktualisiert, b.j.zaehler.unveraendert], [0, 0, 95]);
  assert.equal(await zahl('SELECT count(*)::int n FROM pim_products'), 53 + 95);
  assert.equal(await zahl('SELECT count(*)::int n FROM pim_product_relations'), 95);
  assert.ok((await admin.get('/api/intern/pim/importe', RACK)).j.items.length >= 4, 'Importverlauf');
});

const tabelle = zeilen => writeXlsx([{ name: 'Sheet0', rows: [
  ['id', 'code', 'preferredNameTranslationItem.translations["de"].text', 'relations["ACC"].targetObject.code', 'relations["ACC"].targetObject.preferredNameTranslationItem.translations["de"].text', 'relations["ACC"].targetObject.definitionTranslationItem.translations["de"].text'],
  ['Import Steuer-ID', 'Code', 'Name', 'Code von Zubehör', 'Name von Zubehör', 'Beschreibung von Zubehör'], ...zeilen] }]);

test('Test 5: mehrere Hauptprodukte, dasselbe Zubehör bei mehreren Schränken', async () => {
  const andere = 'B50720103320';
  const r = await up(admin, 'importieren', 'm.xlsx', tabelle([['x1', andere, 'IS-1 Server 7035', 'B7970050', 'Rangierpanel', ''], ['x2', andere, 'IS-1 Server 7035', 'B9999999', 'Neues Teil', 'Text<br />zwei'], ['x3', andere, 'IS-1 Server 7035', 'B9999999', 'Neues Teil', '']]));
  assert.equal(r.status, 200, r.text); assert.equal(r.j.zaehler.neu, 2); assert.equal(r.j.zaehler.doppelt, 1);
  // Zubehör gilt für die ganze Reihe: beide Schränke sehen die 95 Artikel von HAUPT und das neue Teil
  const z = (await (await unlocked(B)).get(`/api/konfigurator/schraenke/${andere}/zubehoer`)).j;
  assert.ok(['B7970050', 'B9999999'].every(c => z.items.some(i => i.code === c)));
  assert.equal(z.anzahl, 96);
  assert.equal((await (await unlocked(B)).get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`)).j.anzahl, 96, 'gleiche Reihe, gleiches Zubehör');
  assert.equal(await zahl("SELECT count(*)::int n FROM pim_product_relations WHERE from_code = 'B50720103325' AND active"), 95, 'Teilimport lässt die Beziehungen anderer Hauptprodukte unberührt');
});

test('Vollständiger Export: Relationen und Produkte werden deaktiviert, nie gelöscht; manuelle Daten bleiben', async () => {
  // manuelle Daten
  assert.equal((await admin.put(`/api/intern/pim/artikel/B7970050/assets`, { art: 'modell', ref: 'rangierpanel.glb', montage: { he: 1 } }, RACK)).status, 200);
  assert.equal((await admin.put('/api/intern/pim/regeln', { produkt: HAUPT, zubehoer: 'B7970050', mengeMin: 0, mengeMax: 4, montagepositionen: ['front'] }, RACK)).status, 200);
  const z = (await (await unlocked(B)).get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`)).j;
  const rp = z.items.find(i => i.code === 'B7970050');
  assert.equal(rp.modell, 'rangierpanel.glb'); assert.equal(rp.regeln.mengeMax, 4);
  // vollständiger Export mit nur 2 Relationen des Hauptprodukts
  const voll = await up(admin, 'importieren', 'v.xlsx', tabelle([['x', HAUPT, 'n', 'B7970050', 'a', ''], ['x', HAUPT, 'n', 'B7968400', 'b', '']]), '&modus=voll');
  assert.equal(voll.j.zaehler.deaktiviert, 93);
  // HAUPT behält 2 eigene Beziehungen; dazu kommt das Teil, das der andere Schrank der Reihe führt (B9999999)
  assert.equal((await (await unlocked(B)).get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`)).j.anzahl, 3);
  assert.equal(await zahl('SELECT count(*)::int n FROM pim_product_relations WHERE from_code = \'B50720103325\''), 95, 'Zeilen bleiben erhalten');
  assert.equal(await zahl("SELECT count(*)::int n FROM pim_product_relations WHERE from_code = 'B50720103320'"), 2, 'andere Hauptprodukte unberührt');
  assert.equal(await zahl('SELECT count(*)::int n FROM pim_product_assets'), 1);
  // wieder einspielen aktiviert erneut (Relationen)
  const zurueck = await up(admin, 'importieren', 'z.xlsx', ZUBEHOER);
  assert.equal(zurueck.j.zaehler.aktualisiert, 93);
  // Produktimport voll ohne Reihe: Die Reihe wird aus den bekannten Artikeln erkannt (unbekannte Artikel ohne Reihe: tests/pim-gruppen.test.mjs)
  const ohneReihe = await up(admin, 'importieren', 'p.xlsx', PRODUKTE, '&modus=voll');
  assert.equal(ohneReihe.status, 200); assert.equal(ohneReihe.j.reihe, 'is-1_serverracks');
});

test('Varianten: nur Kombinationen, die als Artikel existieren', async () => {
  const k = await unlocked(B);
  const all = (await k.get('/api/konfigurator/produktreihen/is-1_serverracks')).j.item;
  assert.equal(all.anzahlAusfuehrungen, 53);
  assert.ok(all.optionen.breite_mm.includes(700));
  const f = (await k.get('/api/konfigurator/produktreihen/is-1_serverracks?breite_mm=700&ral=9005')).j.item;
  for (const a of f.ausfuehrungen) assert.deepEqual([a.abmessungen.breiteMm, a.farbeRal], [700, 9005]);
  assert.ok(f.optionen.hoehe_mm.every(h => all.optionen.hoehe_mm.includes(h)));
  assert.equal((await k.get('/api/konfigurator/produktreihen/gibtsnicht')).status, 404);
});

test('Rechte: Importverwaltung nur für Berechtigte; Rack-Engine behält PIM-Zubehör', async () => {
  const gast = await unlocked(B);
  assert.equal((await up(gast, 'importieren', 'p.xlsx', PRODUKTE)).status, 401);
  assert.equal((await gast.get('/api/intern/pim/importe', RACK)).status, 401);
  assert.equal((await up(admin, 'importieren', 'p.pdf', PRODUKTE)).status, 400);
  const { evaluateRack, registriereExternesZubehoer } = await import('../server/lib/rack-engine.js');
  assert.ok(registriereExternesZubehoer([{ id: '9999999', name: 'Testteil' }]) >= 0);
  assert.equal(registriereExternesZubehoer([{ id: '9999999', name: 'Testteil' }]), 0, 'zweites Registrieren ist wirkungslos');
  assert.equal(typeof evaluateRack, 'function');
});

test('Test 7 (Browser-Baustein): PIM-Zubehör wird aus der eigenen Schnittstelle geladen und im Katalog registriert', async () => {
  const vm = await import('node:vm'), path = await import('node:path');
  const SRC = fileURLToPath(new URL('../rack/src/', import.meta.url));
  const code = ['10-catalog.js', '11-products.js', '12-rules.js', '13-produkte.js', '14-pim.js', '20-engine.js'].map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n;\n')
    + '\n;globalThis.__t = { PIM, normalize, articleNumber, productById, BASE_STATE };';
  const urls = []; let rendered = 0;
  const ctx = vm.createContext({ ProductEngine: await import('../shared/engine.js'), console, window: {}, location: { search: '', protocol: 'https:', hostname: 'x' }, URLSearchParams, Intl, Date, Math, JSON,
    App: { state: {} }, renderAll: () => { rendered++; },
    fetch: async url => { urls.push(url); return { ok: true, json: async () => ({ items: [{ code: 'B9990001', artikelId: '9990001', name: 'Neues PIM-Teil', beschreibung: 'Text' }, { code: 'B506715000', artikelId: '506715000', name: 'Fremder Name' }] }) }; } });
  vm.runInContext(code, ctx, { timeout: 5000 });
  const T = ctx.__t, s = T.normalize({ ...T.BASE_STATE });
  assert.equal(T.productById('9990001'), undefined);
  assert.equal(T.normalize({ ...s, accessories: { 9990001: 2 } }).accessories['9990001'], undefined, 'vorher unbekannt');
  await T.PIM.ensure(s);
  assert.equal(urls.length, 1); assert.ok(urls[0].includes(encodeURIComponent(T.articleNumber(s))));
  assert.equal(T.productById('9990001').pim, true);
  assert.equal(T.normalize({ ...s, accessories: { 9990001: 2 } }).accessories['9990001'], 2, 'danach wählbar');
  assert.ok(T.productById('506715000') && !T.productById('506715000').pim && T.productById('506715000').name !== 'Fremder Name', 'bekannte Artikel bleiben unverändert');
  assert.equal(rendered, 1);
  await T.PIM.ensure(s);
  assert.equal(urls.length, 1, 'nur ein Abruf je Artikelnummer');
});
