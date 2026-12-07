/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Datenherkunft (echt/generiert), echtes IS-1 Serverrack, SAP-Merkmale
   ---------------------------------------------------------------------
   Inhalt
     1. Schalter „Datenquelle“: Standard echte Daten – Konfiguratoren zeigen nur echte Produkte; generiert zeigt die Beispieldaten
     2. Herkunft je Produkt: nur mit Recht „freigabe“; Speichern der Preisanzeige ändert die Datenquelle nicht
     3. IS-1 Serverrack aus ANTEROS: Startdatei entspricht dem Export; Übernahme aus der Importverwaltung ist idempotent;
        nur die 48 echten Artikel sind wählbar
     4. SAP-Konfigurationsmöglichkeiten: Liste hochladen (automatisch erkannt), Werte erben Merkmal, voll deaktiviert nur
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';

const fx = f => fs.readFileSync(fileURLToPath(new URL(`../data/seed/anteros/${f}`, import.meta.url)));
const srv = await startServer();
test.after(() => srv.close());
const B = srv.base, RACK = { headers: { 'X-Bereich': 'rack' } };
const admin = await unlocked(B), pw = strongPw();
await registerStaff(admin, { name: 'Herkunft Verwaltung', email: TEST_ADMIN, passwort: pw });
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
const up = (weg, name, buf, extra = '') => admin.post(`/api/intern/pim/${weg}?name=${encodeURIComponent(name)}${extra}`, buf, RACK);
const ids = async (c, bereich) => (await c.get(`/api/katalog?bereich=${bereich}`)).j.items.map(i => i.id);

test('Schalter Datenquelle: Standard echte Daten, umschaltbar auf generiert', async () => {
  const gast = await unlocked(B);
  assert.equal((await admin.get('/api/intern/kundensicht')).j.datenquelle, 'echt');
  assert.deepEqual(await ids(gast, 'rack'), ['rack-is1-anteros']);
  assert.deepEqual((await ids(gast, 'betrieb')).sort(), ['it-racks', 'kleiderspind-ba26'], 'echte Produkte der Betriebseinrichtung (Kleiderspind KL26) und der Verweis auf IT-Racks');
  assert.equal((await admin.put('/api/intern/kundensicht', { datenquelle: 'generiert' })).status, 200);
  assert.ok((await ids(gast, 'betrieb')).includes('spind'));
  assert.equal((await ids(gast, 'rack')).length, 6); assert.ok(!(await ids(gast, 'rack')).includes('rack-is1-anteros'));
  // Speichern der Preisanzeige lässt die Datenquelle stehen
  assert.equal((await admin.put('/api/intern/kundensicht', { preiseAnzeigen: false })).j.datenquelle, 'generiert');
  assert.equal((await admin.put('/api/intern/kundensicht', { datenquelle: 'echt' })).status, 200);
  // Gespeicherte Vorgänge generierter Produkte bleiben aufrufbar
  assert.equal((await gast.get('/api/produkt/spind?bereich=betrieb')).status, 200);
});

test('Herkunft je Produkt: Liste zeigt sie, Ändern nur mit Recht „freigabe“', async () => {
  const liste = (await admin.get('/api/intern/produkte')).j.items;
  assert.ok(liste.every(p => ['echt', 'generiert'].includes(p.herkunft)));
  assert.equal(liste.find(p => p.id === 'spind').herkunft, 'generiert');
  assert.equal((await admin.post('/api/intern/produkte/spind/herkunft', { herkunft: 'echt' })).j.herkunft, 'echt');
  assert.ok((await ids(await unlocked(B), 'betrieb')).includes('spind'));
  assert.equal((await admin.post('/api/intern/produkte/spind/herkunft', { herkunft: 'quatsch' })).status, 400);
  assert.equal((await admin.post('/api/intern/produkte/spind/herkunft', { herkunft: 'generiert' })).status, 200);
  assert.equal((await (await unlocked(B)).post('/api/intern/produkte/spind/herkunft', { herkunft: 'echt' })).status, 401);
});

test('IS-1 Serverrack: Startdatei entspricht dem Export, Übernahme ist idempotent', async () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../tools/catalog/anteros-rack.mjs', import.meta.url)),
    fileURLToPath(new URL('../data/seed/anteros/produkte-is1.xlsx', import.meta.url)), fileURLToPath(new URL('../data/seed/anteros/reihe-is1.xlsx', import.meta.url)), '--pruefen'], { stdio: 'pipe' });
  assert.equal((await up('importieren', 'r.xlsx', fx('reihe-is1.xlsx'))).status, 200);
  assert.equal((await up('importieren', 'p.xlsx', fx('produkte-is1.xlsx'), '&reihe=is-1_serverracks')).status, 200);
  const v = await admin.get('/api/intern/pim/rack-produkt/is-1_serverracks', RACK);
  assert.equal(v.status, 200); assert.equal(v.j.artikel.length, 48); assert.equal(v.j.uebersprungen.length, 5); assert.equal(v.j.auswahl.combos.length, 12);
  const a = await admin.post('/api/intern/pim/rack-produkt/is-1_serverracks', {}, RACK);
  assert.equal(a.status, 200, a.text); assert.equal(a.j.unveraendert, true, 'Startdatei und Import ergeben dasselbe Produkt');
  const kat = (await (await unlocked(B)).get('/api/katalog?bereich=rack')).j.items[0];
  assert.equal(kat.herkunft, 'echt'); assert.deepEqual(kat.definition.rack.presets, []);
  assert.ok(!Object.keys(kat.definition.rack.prices).length, 'keine erfundenen Preise');
  assert.equal((await admin.get('/api/intern/pim/rack-produkt/gibtsnicht', RACK)).status, 404);
});

test('Rack-Engine mit echten Daten: ungültige Wünsche landen auf einem echten Artikel', async () => {
  const { evaluateRack } = await import('../server/lib/rack-engine.js');
  const def = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../data/seed/products/19-rack-is1-anteros.json', import.meta.url)), 'utf8'));
  for (const wunsch of [{ width: 600, he: 47, depth: 1200 }, { width: 800, he: 25, depth: 1200, doorStyle: 'double' }, { width: 700, he: 43, depth: 1000, color: '9005' }]) {
    const { ev } = evaluateRack(def, wunsch, 0);
    const nr = JSON.stringify(ev).match(/B50\d{9}/)?.[0];
    assert.ok(def.rack.articles.includes(nr), `${JSON.stringify(wunsch)} → ${nr}`);
  }
});

test('SAP-Konfigurationsmöglichkeiten: Upload, Erben der Merkmale, voll deaktiviert nur', async () => {
  const csv = s => Buffer.from(s, 'utf8');
  const liste = csv('Klasse;Merkmal;Merkmalbezeichnung;Wert;Wertbezeichnung;Sortierung\nRACK;BREITE;Breite;700;700 mm;1\n;;;800;800 mm;2\nRACK;FARBE;Farbe;7035;Lichtgrau;1\n;;;9005;Tiefschwarz;2\n;;;9005;doppelt;3\n');
  const v = await up('pruefen', 'sap.csv', liste);
  assert.equal(v.status, 200, v.text); assert.equal(v.j.typ, 'sap-merkmale', 'automatisch erkannt'); assert.equal(v.j.zaehler.neu, 4); assert.equal(v.j.zaehler.doppelt + v.j.meldungen.filter(m => /doppelt/.test(m.text)).length, 1);
  assert.equal((await admin.get('/api/intern/pim/sap-merkmale', RACK)).j.items.length, 0, 'Vorschau schreibt nichts');
  assert.equal((await up('importieren', 'sap.csv', liste)).j.zaehler.neu, 4);
  let m = (await admin.get('/api/intern/pim/sap-merkmale', RACK)).j.items;
  assert.deepEqual(m.map(x => [x.merkmal, x.werte.map(w => w.wert)]), [['BREITE', ['700', '800']], ['FARBE', ['7035', '9005']]]);
  assert.equal(m[0].werte[1].bezeichnung, '800 mm');
  assert.equal((await up('importieren', 'sap.csv', liste)).j.zaehler.unveraendert, 4, 'wiederholbar');
  const voll = await up('importieren', 'sap2.csv', csv('Merkmal;Wert;Klasse\nBREITE;700;RACK\n'), '&modus=voll&typ=sap-merkmale');
  assert.equal(voll.j.zaehler.deaktiviert, 3);
  m = (await admin.get('/api/intern/pim/sap-merkmale', RACK)).j.items;
  assert.deepEqual(m.map(x => [x.merkmal, x.werte.length]), [['BREITE', 1]]);
  assert.equal((await admin.get('/api/intern/pim/sap-merkmale?alle=1', RACK)).j.items.reduce((n, x) => n + x.werte.length, 0), 4, 'nichts gelöscht');
  assert.equal((await up('importieren', 'x.csv', csv('A;B\n1;2\n'), '&typ=sap-merkmale')).status, 422);
});
