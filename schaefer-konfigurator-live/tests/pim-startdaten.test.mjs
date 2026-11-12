/* =====================================================================
   SCHÄFER Konfigurator Live – Test: ANTEROS-Startdaten und echtes Zubehör im IS-1 Serverrack
   ---------------------------------------------------------------------
   Inhalt
     1. ensureStartdaten(): spielt Reihe, 53 IS-1-Produkte und 95 Zubehör-Beziehungen einmal ein, danach nie wieder
     2. Rack-Engine (Server): Beim echten Produkt gilt nur ANTEROS-Zubehör der Produktreihe (Beziehungen eines Schranks
        gelten für alle Schränke der Reihe); generiertes Katalog-Zubehör wird entfernt
     3. Konfigurator-API liefert das Zubehör der Reihe für jeden IS-1-Schrank
     4. Nur Importiertes: Ausstattung aus dem Grundmodell (PDU, Monitoring, Kühlung, Sockel, Dach, Schloss, Anreihung,
        Bestückung) entfällt auch auf dem Server; Seitenwände nur so, wie es Artikel gibt
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startServer, unlocked } from './helpers.mjs';

const srv = await startServer();
test.after(() => srv.close());
const B = srv.base;
await (await unlocked(B)).get('/api/katalog');   // Datenbank öffnen und Startprodukte anlegen
const pim = await import('../server/lib/data/pimService.js');
const { q } = await import('../server/lib/db.js');
const def = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../data/seed/products/19-rack-is1-anteros.json', import.meta.url)), 'utf8'));

test('Startdaten: einmal einspielen, danach nicht wieder', async () => {
  assert.equal(await pim.ensureStartdaten(), 0, 'in Tests ohne erzwingen aus');
  assert.equal(await pim.ensureStartdaten({ erzwingen: true }), 3);
  const n = async sql => (await q.one(sql)).n;
  assert.equal(await n("SELECT count(*)::int n FROM pim_products WHERE kind = 'schrank' AND data_status = 'vollstaendig' AND series_code = 'is-1_serverracks'"), 53);
  assert.equal(await n("SELECT count(*)::int n FROM pim_product_relations WHERE from_code = 'B50720103325' AND relation_type = 'ACC' AND active"), 95);
  assert.equal(await n("SELECT count(*)::int n FROM pim_import_runs WHERE source = 'verzeichnis' AND started_by = 'Erstbefüllung'"), 3);
  assert.equal(await pim.ensureStartdaten({ erzwingen: true }), 3, 'gleicher Prozess: gemerktes Ergebnis');
  assert.equal(await n('SELECT count(*)::int n FROM pim_import_runs'), 3, 'kein zweiter Import');
});

test('Echtes IS-1 Serverrack: nur ANTEROS-Zubehör der Reihe', async () => {
  await pim.engineAktualisieren(true);
  const { evaluateRack } = await import('../server/lib/rack-engine.js');
  const wahl = { width: 700, he: 43, depth: 1000, color: '9005', sides: 'closed', accessories: { 7970050: 2, 7968400: 1, 506715000: 1 } };
  const mit = evaluateRack(def, wahl, 0).ev;
  assert.match(JSON.stringify(mit.numbers), /B50720103325/);
  assert.deepEqual(Object.keys(mit.values.accessories).sort(), ['7968400', '7970050'], 'Rangierpanel (nur ANTEROS) und Kabelführungsbügel (auch im alten Katalog) bleiben');
  assert.ok(mit.adjustments.some(a => a.c === 'acc:506715000' && /ANTEROS/.test(a.reason)), 'generiertes Zubehör entfällt mit Begründung');
  const anderer = evaluateRack(def, { ...wahl, depth: 1200 }, 0).ev;
  assert.match(JSON.stringify(anderer.numbers), /B50720123325/);
  assert.deepEqual(Object.keys(anderer.values.accessories).sort(), ['7968400', '7970050'], 'Zubehör gilt für alle Schränke der Reihe');
});

test('Konfigurator-API: Zubehör für B50720103325, ANTEROS-Namen', async () => {
  const k = await unlocked(B);
  const z = (await k.get('/api/konfigurator/schraenke/B50720103325/zubehoer')).j;
  assert.equal(z.anzahl, 95);
  assert.equal(z.items.find(i => i.code === 'B7968400').name, 'Kabelführungsbügel 90x330 verp');
  assert.equal((await k.get('/api/konfigurator/schraenke/B50720123325/zubehoer')).j.anzahl, 95, 'gleiche Reihe, gleiches Zubehör');
  assert.equal((await k.get('/api/konfigurator/schraenke?reihe=is-1_serverracks')).j.items.length, 53);
});

test('Nur Importiertes: Auswahlen des Grundmodells nur mit ANTEROS-Artikel, Stückliste nur mit ANTEROS-Artikeln', async () => {
  const { evaluateRack } = await import('../server/lib/rack-engine.js');
  const extras = { width: 700, he: 43, depth: 1000, color: '9005', pdu: { cls: 'S', count: 2, id: '7860216' }, rms: 'rms842', sensors: { temp: 2 }, cooling: 'roof4',
    lock: 'eWired', fire: 'fire1', base: 'castors', doorStyle: 'double', racksPerRow: 3, rows: 2, containment: 'cold', devices: [{ type: 'srv1', u: 5 }] };
  const ev = evaluateRack(def, { ...extras, sides: 'closed' }, 0).ev, v = ev.values;
  // ohne ANTEROS-Artikel: zurück auf den Grundstand
  assert.deepEqual([v.pdu.cls, v.rms, v.lock, v.fire, v.roof, v.doorStyle, v.racksPerRow, v.rows, v.containment], ['none', 'none', 'std', 'none', 'entry', 'single', 1, 1, 'none']);
  assert.deepEqual(v.devices, []); assert.deepEqual(v.sensors, {});
  // Lenkrollen (506790300) und Aktivlüfter (7719300) sind ANTEROS-Zubehör dieses Schranks: bleiben wählbar
  assert.equal(v.base, 'castors'); assert.equal(v.cooling, 'roof4');
  assert.equal(v.sides, 'closed');
  const sap = Array.from(ev.bom.lines, l => l.sap);
  assert.deepEqual(sap, ['B50720103325', '506790300', '7719300']);
  // ohne Seitenwände: eigener Artikel (B50720103305), Zubehör der Reihe gilt auch hier
  const ohne = evaluateRack(def, { ...extras, sides: 'none' }, 0).ev;
  assert.equal(ohne.values.sides, 'none'); assert.match(JSON.stringify(ohne.numbers), /B50720103305/);
  assert.deepEqual([ohne.values.base, ohne.values.cooling], ['castors', 'roof4']);
  assert.doesNotMatch(JSON.stringify(ev), /7860216|6763200/, 'keine PDU, keine Anschlussleitung ohne ANTEROS-Eintrag');
  // Sockel H 200 belüftet und Anreihung (Anreihsatz 506790200) ebenfalls aus ANTEROS
  const sockel = evaluateRack(def, { width: 700, he: 43, depth: 1000, color: '9005', base: 'plinth200Vent', racksPerRow: 2, sides: 'bay' }, 0).ev;
  assert.equal(sockel.values.base, 'plinth200Vent'); assert.equal(sockel.values.racksPerRow, 2);
  assert.ok(sockel.bom.lines.some(l => l.sap === '506790200'));
  // geschlossenes Dach: Artikel nicht in ANTEROS → Dach mit Kabeleinführung (Serie)
  assert.equal(evaluateRack(def, { width: 700, he: 43, depth: 1000, color: '9005', roof: 'closed' }, 0).ev.values.roof, 'entry');
  // anderer Schrank der Reihe: Lenkrollen und Lüfter passen überall; der Sockel 700 × 1.000 aus ANTEROS passt nicht zu 1.200 mm Tiefe
  const anders = evaluateRack(def, { width: 700, he: 43, depth: 1200, color: '9005', base: 'castors', cooling: 'roof2' }, 0).ev.values;
  assert.deepEqual([anders.base, anders.cooling], ['castors', 'roof2']);
  assert.equal(evaluateRack(def, { width: 700, he: 43, depth: 1200, color: '9005', base: 'plinth' }, 0).ev.values.base, 'feet');
});
