/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Produktgruppen, automatischer Abgleich und Zubehörgruppen (ANTEROS)
   ---------------------------------------------------------------------
   Inhalt
     1. Einspielen in einem Schritt: Reihe wird erkannt, Produkt entsteht und wird nach jedem Import nachgezogen
     2. Vollständiger Export: entfallene Artikel verschwinden aus dem Produkt, neue kommen dazu, Preise werden übernommen
     3. Neue Produktgruppe: Grundmodell wird aus den Bestellnummern erkannt (Netzwerkrack), eigenes Produkt
     4. Zubehör in Konfigurationsgruppen: Stichwortregeln, Festlegung von Hand/KI, Ausblenden, Auslieferung an Konfigurator und Rack-Engine
     5. Rechte und Eingabeprüfung
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';
import { leseAnterosDatei } from '../server/lib/import/anteros-lesen.js';
import { gruppeVorschlagen } from '../server/lib/import/zubehoer-gruppen.js';
import { rackVariante } from '../server/lib/rack-engine.js';
import { writeXlsx } from '../server/lib/tables.js';

const fx = f => fs.readFileSync(fileURLToPath(new URL(`../data/seed/anteros/${f}`, import.meta.url)));
const PRODUKTE = fx('produkte-is1.xlsx'), ZUBEHOER = fx('zubehoer-B50720103325.xlsx'), REIHE = fx('reihe-is1.xlsx');
const HAUPT = 'B50720103325', ID = 'rack-is1-anteros';
const E = k => `properties["CD"]["ETIM9.0Core"]["${k}"].values.numberValue`;
const KOPF = ['id', 'code', 'preferredNameTranslationItem.translations["de"].text', E('EF000008'), E('EF000040'), E('EF000049'), E('EF000116'), E('EF003561'), 'properties["CD"]["SCHAEFERITCore"]["listenpreis_nto"].values.numberValue'];
/** Produktexport im ANTEROS-Aufbau: [code, name, breite, höhe, tiefe, ral, he, preis] */
const produktTabelle = zeilen => writeXlsx([{ name: 'Sheet0', rows: [KOPF, ['Import Steuer-ID', 'Code', 'Name', 'Breite [mm]', 'Höhe [mm]', 'Tiefe [mm]', 'RAL-Nummer', 'HE', 'Listenpreis netto [€]'], ...zeilen.map(z => ['x', ...z])] }]);
const echte = leseAnterosDatei(PRODUKTE, 'p.xlsx').produkte.filter(p => /^B50[78]/.test(p.code) && p.code.length === 12);
const zeile = (p, preis = '') => [p.code, p.name, p.parameter.breite_mm, p.parameter.hoehe_mm, p.parameter.tiefe_mm, p.parameter.ral, p.parameter.hoeheneinheiten, preis];

const srv = await startServer();
test.after(() => srv.close());
const B = srv.base;
const admin = await unlocked(B), pw = strongPw();
await registerStaff(admin, { name: 'PIM Verwaltung', email: TEST_ADMIN, passwort: pw });
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
const RACK = { headers: { 'X-Bereich': 'rack' } };
const up = (weg, name, buf, extra = '') => admin.post(`/api/intern/pim/${weg}?name=${encodeURIComponent(name)}${extra}`, buf, RACK);
const produkt = async (id = ID) => (await admin.get('/api/katalog', RACK)).j.items?.find(p => p.id === id);
const { q } = await import('../server/lib/db.js');
const catalog = await import('../server/lib/data/catalogService.js');

test('Stichwortregeln ordnen das echte Zubehör ein; Bestellnummern werden als Ausführung erkannt', () => {
  assert.deepEqual(gruppeVorschlagen('19" Fachb fest 1HE 400 9005 verp'), { cat: 'inner', sub: 'Fachböden', offen: false });
  assert.deepEqual(gruppeVorschlagen('Steckdosenleiste 8-fach'), { cat: 'power', sub: 'Steckdosenleisten', offen: false });
  assert.equal(gruppeVorschlagen('Unbekanntes Teil 4711').offen, true);
  const alle = leseAnterosDatei(ZUBEHOER, 'z.xlsx').relationen;
  assert.equal(alle.filter(r => gruppeVorschlagen(r.zielName, r.zielBeschreibung).offen).length, 0, 'alle 95 Artikel des echten Exports haben eine Gruppe');
  assert.equal(rackVariante('is1server', HAUPT, { w: 700, he: 43, d: 1000, ral: '9005' }).sides, 'closed');
  assert.equal(rackVariante('is1server', HAUPT, { w: 800, he: 43, d: 1000, ral: '9005' }), null, 'Maße müssen zur Nummer passen');
  assert.equal(rackVariante('is1network', HAUPT, { w: 700, he: 43, d: 1000, ral: '9005' }), null);
});

test('Einspielen: Reihe, Produkte (als Produktgruppe), Zubehör – das Produkt entsteht ohne weiteren Schritt', async () => {
  assert.equal((await up('importieren', 'r.xlsx', REIHE)).status, 200);
  const r = await up('importieren', 'p.xlsx', PRODUKTE, '&reihe=is-1_serverracks&modus=voll&gruppe=1');
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.abgleich.length, 1);
  const a = r.j.abgleich[0];
  assert.equal(a.produktId, ID); assert.equal(a.artikel, 48); assert.equal(a.fehler, undefined);
  assert.equal(a.uebersprungen.length, 5, 'interne Artikel und Dummys kommen nicht in den Konfigurator');
  const g = (await admin.get('/api/intern/pim/gruppen', RACK)).j;
  const is1 = g.items.find(x => x.reihe === 'is-1_serverracks');
  assert.equal(is1.produktId, ID); assert.equal(is1.produkt.ausfuehrungen, 48); assert.equal(is1.autoAbgleich, true);
  assert.ok(g.modelle.some(m => m.id === 'is1server'));
  // zweites Mal: nichts ändert sich, keine neue Version
  const v1 = (await catalog.productRow(ID)).published_version;
  const z = await up('importieren', 'z.xlsx', ZUBEHOER, '&modus=voll');
  assert.equal(z.j.abgleich[0].unveraendert, true);
  assert.equal((await catalog.productRow(ID)).published_version, v1);
  const lauf = (await admin.get(`/api/intern/pim/importe/${r.j.lauf}`, RACK)).j.item;
  assert.ok(lauf.meldungen.some(m => /Produkt „IS-1 Serverrack“/.test(m.text)), 'Abgleich steht im Importverlauf');
});

test('Neuer Export ohne Angaben: Reihe wird erkannt, entfallene Artikel verschwinden, neue Preise gelten', async () => {
  const v1 = (await catalog.productRow(ID)).published_version;
  const weg = echte.slice(0, 2).map(p => p.code), bleibt = echte.slice(2);
  const r = await up('importieren', 'neu.xlsx', produktTabelle(bleibt.map((p, i) => zeile(p, i === 0 ? '1234,50' : ''))), '&modus=voll');
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.reihe, 'is-1_serverracks', 'ohne Angabe erkannt');
  assert.ok(r.j.zaehler.deaktiviert >= 2);
  const a = r.j.abgleich[0];
  assert.deepEqual([...a.entfallen].sort(), [...weg].sort());
  assert.equal(a.artikel, 46); assert.equal(a.preiseGeaendert, 1); assert.equal(a.unveraendert, false);
  const def = await catalog.publishedDefinition(ID);
  assert.ok(def._version > v1);
  assert.ok(!def.rack.articles.includes(weg[0]) && def.rack.articles.includes(bleibt[0].code));
  assert.equal(def.rack.prices[bleibt[0].code], 1234.5);
  assert.equal(def.pricing.source, 'Listenpreise netto aus ANTEROS');
  // der Server rechnet mit dem neuen Stand: Die entfallene Ausführung (mit Seitenwänden) gibt es nicht mehr –
  // er wählt die noch vorhandene Ausführung ohne Seitenwände statt einer Bestellnummer, die es nicht gibt
  const { evaluateRack } = await import('../server/lib/rack-engine.js');
  const p0 = echte[0].parameter;
  const ev = evaluateRack(def, { width: p0.breite_mm, he: p0.hoeheneinheiten, depth: p0.tiefe_mm, color: String(p0.ral), sides: 'closed' }, 0).ev;
  assert.ok(!weg.includes(ev.state.article));
  assert.equal(ev.values.sides, 'none');
  assert.ok(def.rack.articles.includes(ev.state.article));
  // wieder vollständig einspielen: Artikel kommen zurück, Preis entfällt (im Export leer)
  const zurueck = await up('importieren', 'p.xlsx', PRODUKTE, '&modus=voll');
  assert.deepEqual([...zurueck.j.abgleich[0].hinzu].sort(), [...weg].sort());
  assert.deepEqual((await catalog.publishedDefinition(ID)).rack.prices, {});
});

test('Offener Entwurf wird nie überschrieben; Abgleich meldet es und der Import läuft trotzdem durch', async () => {
  const p = await catalog.productRow(ID);
  const def = await catalog.publishedDefinition(ID);
  await catalog.saveDraft(ID, { ...def, tagline: 'Von Hand geändert' }, { name: 'Test', email: TEST_ADMIN }, p.draft_revision);
  const r = await up('importieren', 'neu.xlsx', produktTabelle(echte.slice(1).map(x => zeile(x))), '&modus=voll');
  assert.equal(r.status, 200);
  assert.match(r.j.abgleich[0].fehler, /Entwurf offen/);
  assert.equal((await catalog.publishedDefinition(ID)).rack.articles.length, 48, 'veröffentlichter Stand bleibt');
  await q.run('UPDATE products SET draft = NULL WHERE id = $1', ID);
  const m = await admin.post('/api/intern/pim/gruppen/is-1_serverracks/abgleichen', {}, RACK);
  assert.equal(m.status, 200, m.text); assert.equal(m.j.artikel, 47);
  await up('importieren', 'p.xlsx', PRODUKTE, '&modus=voll');
});

test('Neue Produktgruppe: Grundmodell aus den Bestellnummern erkannt, eigenes Produkt, eigene Reihe', async () => {
  const netz = [['B55620081220', 'IS-1 Netzwerk 60x200x80 7035', 600, 2000, 800, 7035, 43, '900'], ['B55620081225', 'IS-1 Netzwerk 60x200x80 9005', 600, 2000, 800, 9005, 43, '950'], ['B5562008122X', 'kaputt', 600, 2000, 800, 7035, 43, '']];
  const ohne = await up('importieren', 'netz.xlsx', produktTabelle(netz), '&modus=voll');
  assert.equal(ohne.status, 422, 'unbekannte Artikel ohne Reihe: vollständiger Import braucht die Gruppe');
  const r = await up('importieren', 'netz.xlsx', produktTabelle(netz), '&modus=voll&gruppe=1&reihe=is-1_netzwerkracks&reiheName=IS-1%20Netzwerkrack');
  assert.equal(r.status, 200, r.text);
  const a = r.j.abgleich.find(x => x.reihe === 'is-1_netzwerkracks');
  assert.equal(a.produktId, 'rack-is-1-netzwerkracks'); assert.equal(a.neu, true); assert.equal(a.artikel, 2);
  assert.equal(a.uebersprungen[0].code, 'B5562008122X');
  const def = await catalog.publishedDefinition(a.produktId);
  assert.equal(def.rack.model, 'is1network'); assert.equal(def.name, 'IS-1 Netzwerkrack'); assert.equal(def.herkunft, 'echt');
  assert.deepEqual(def.rack.allowed.combos, [[600, 43, 800]]);
  assert.equal(def.rack.prices.B55620081225, 950);
  const imKatalog = await produkt(a.produktId);
  assert.ok(imKatalog, 'steht im Katalog des Rack-Bereichs'); assert.equal(imKatalog.definition.rack.model, 'is1network');
  assert.equal((await catalog.productRow(a.produktId)).area, 'rack');
  assert.equal(r.j.abgleich.find(x => x.reihe === 'is-1_serverracks').unveraendert, true, 'andere Gruppe unberührt');
  // Einstellungen: Preise aus, Abgleich von Hand
  const s = await admin.put('/api/intern/pim/gruppen/is-1_netzwerkracks', { preise: false }, RACK);
  assert.equal(s.status, 200, s.text);
  assert.deepEqual((await catalog.publishedDefinition(a.produktId)).rack.prices, {});
  assert.equal((await admin.put('/api/intern/pim/gruppen/is-1_netzwerkracks', { modell: 'gibtsnicht' }, RACK)).status, 400);
  assert.equal((await admin.put('/api/intern/pim/gruppen/gibtsnicht', {}, RACK)).status, 404);
});

test('Zubehör in Konfigurationsgruppen: Regeln, Festlegung, Ausblenden – Konfigurator und Rack-Engine folgen', async () => {
  const liste = (await admin.get('/api/intern/pim/zubehoer-gruppen?reihe=is-1_serverracks', RACK)).j;
  assert.equal(liste.anzahl, 95); assert.equal(liste.offen, 0);
  const fb = liste.items.find(i => i.code === 'B6550450');
  assert.deepEqual([fb.cat, fb.sub, fb.quelle], ['inner', 'Fachböden', 'regel']);
  assert.ok(liste.untergruppen.inner.includes('Fachböden') && liste.kategorien.power);
  // von Hand: Lüfter zu IT-Power, Kranösen ausblenden; per KI: Thermostat
  const set = await admin.put('/api/intern/pim/zubehoer-gruppen', { items: [{ code: 'B7719300', cat: 'power', sub: 'Lüfterstrom' }, { code: 'B508080010', ausblenden: true }] }, RACK);
  assert.equal(set.status, 200, set.text);
  assert.equal((await admin.put('/api/intern/pim/zubehoer-gruppen', { quelle: 'ki', items: [{ code: 'B6763000', cat: 'monitor', sub: 'Sensoren' }] }, RACK)).status, 200);
  const z = (await (await unlocked(B)).get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`)).j;
  assert.equal(z.anzahl, 94, 'ausgeblendeter Artikel fehlt');
  assert.deepEqual(z.items.find(i => i.code === 'B7719300').gruppe, { cat: 'power', sub: 'Lüfterstrom', fest: true });
  assert.deepEqual(z.items.find(i => i.code === 'B6550450').gruppe, { cat: 'inner', sub: 'Fachböden', fest: false });
  const nach = (await admin.get('/api/intern/pim/zubehoer-gruppen', RACK)).j;
  assert.equal(nach.items.find(i => i.code === 'B6763000').quelle, 'ki');
  assert.equal(nach.items.find(i => i.code === 'B508080010').ausgeblendet, true);
  // Rack-Engine: ausgeblendetes Zubehör wird beim Speichern verworfen, eingeordnetes bleibt
  const { evaluateRack } = await import('../server/lib/rack-engine.js');
  const def = await catalog.publishedDefinition(ID);
  const ev = evaluateRack(def, { width: 700, he: 43, depth: 1000, color: '9005', sides: 'closed', accessories: { 7719300: 1, 508080010: 1 } }, 0).ev;
  assert.deepEqual(Object.keys(ev.values.accessories), ['7719300']);
  // ein neuer Import ändert die Festlegungen nicht
  await up('importieren', 'z.xlsx', ZUBEHOER, '&modus=voll');
  assert.equal((await (await unlocked(B)).get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`)).j.anzahl, 94);
  // zurücksetzen: Regeln gelten wieder
  await admin.put('/api/intern/pim/zubehoer-gruppen', { items: [{ code: 'B7719300', zuruecksetzen: true }, { code: 'B508080010', ausblenden: false }] }, RACK);
  const z2 = (await (await unlocked(B)).get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`)).j;
  assert.equal(z2.anzahl, 95); assert.equal(z2.items.find(i => i.code === 'B7719300').gruppe.cat, 'cooling');
});

test('Rechte und Eingabeprüfung', async () => {
  const gast = await unlocked(B);
  assert.equal((await gast.get('/api/intern/pim/gruppen', RACK)).status, 401);
  assert.equal((await gast.put('/api/intern/pim/zubehoer-gruppen', { items: [{ code: 'B7719300', cat: 'power', sub: 'x' }] }, RACK)).status, 401);
  assert.equal((await admin.put('/api/intern/pim/zubehoer-gruppen', { items: [{ code: 'B7719300', cat: 'gibtsnicht', sub: 'x' }] }, RACK)).status, 400);
  assert.equal((await admin.put('/api/intern/pim/zubehoer-gruppen', { items: [{ code: 'UNBEKANNT', cat: 'power', sub: 'x' }] }, RACK)).status, 404);
  assert.equal((await admin.put('/api/intern/pim/zubehoer-gruppen', { items: [] }, RACK)).status, 400);
});
