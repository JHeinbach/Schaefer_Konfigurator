/* =====================================================================
   Erzeugt die Produktdefinitionen der Erstbefüllung (data/seed/products/*.json)
   aus den Quellen in data/seed/quellen und research/betriebseinrichtungen-2026-10:
   • Typenkataloge SCHÄFER Betriebseinrichtungen (SAS-/SAP-Nummern, Maße, Farbcodes)
   • SCHÄFER Shop (Preise netto, Shop-Artikelnummern), abgerufen 06.10.2026
   • offizieller AST31-Web-Konfigurator (Regeln, Web-Preise) – siehe NOTIZEN-ROHDATEN.md
   Aufruf:  node tools/build-seed.mjs
   Die erzeugten Dateien sind die „Startdaten“. Danach pflegt das Produktmanagement alles
   im Mitarbeiterbereich (ohne diesen Generator).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDefinition, evaluate, combinationCount } from '../shared/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data/seed/products');
const shop = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/seed/quellen/schaefer-shop-2026-10-06.json'), 'utf8'));
const BY = Object.fromEntries(shop.items.map(x => [x.id, x]));
const price = id => (BY[id] && typeof BY[id].price === 'number') ? BY[id].price : null;
const TODAY = '06.10.2026';
const SRC_SHOP = { title: 'SCHÄFER Shop – Produktseiten (Preise netto zzgl. USt.)', url: 'https://www.schaefer-shop.de', date: '2026-10-06' };
const SRC_MEDIA = { title: 'SCHÄFER Betriebseinrichtungen – Mediathek (Typenkataloge, Produktinformationen)', url: 'https://www.schaefer-betriebseinrichtungen.com/de/mediathek/', date: '2026-10-06' };
const fmt = n => Number(n).toLocaleString('de-DE');
const mmv = (id, extra = {}) => ({ id: String(id), name: `${fmt(id)} mm`, code: String(id), ...extra });
const yn = (id, name, group, extra = {}) => ({ id, name, group, type: 'choice', display: 'toggle', values: [{ id: 'nein', name: 'ohne', code: '' }, { id: 'ja', name: 'mit', code: extra.code || id.toUpperCase().slice(0, 3) }], default: 'nein', ...extra, code: undefined });

/* Farbschlüssel Korpus/Front (SAS-Endnummer, Shop-Endziffer) */
const COL6 = [
  { id: '020', name: 'Lichtgrau / Lichtgrau', korpus: '7035', front: '7035', sap: '020', shop: '1', code: '020' },
  { id: '111', name: 'Lichtgrau / Enzianblau', korpus: '7035', front: '5010', sap: '111', shop: '2', code: '111' },
  { id: '120', name: 'Lichtgrau / Anthrazitgrau', korpus: '7035', front: '7016', sap: '120', shop: '5', code: '120' },
  { id: '023', name: 'Weißaluminium / Weißaluminium', korpus: '9006', front: '9006', sap: '023', shop: '9', code: '023' },
  { id: '211', name: 'Weißaluminium / Enzianblau', korpus: '9006', front: '5010', sap: '211', shop: '7', code: '211' },
  { id: '210', name: 'Weißaluminium / Anthrazitgrau', korpus: '9006', front: '7016', sap: '210', shop: '6', code: '210' },
];
const COL2 = COL6.filter(c => c.id === '020' || c.id === '023');

/* =====================================================================
   1) Arbeitstisch AST31
   ===================================================================== */
function ast31() {
  const B = ['750', '1500', '2000'];
  const groups = [{ id: 'tisch', name: 'Tisch' }, { id: 'aufbau', name: 'Aufbauportal' }, { id: 'unterbau', name: 'Unterbau' }, { id: 'zubehoer', name: 'Zubehör' }];
  const chars = [
    { id: 'breite', name: 'Breite', group: 'tisch', type: 'choice', display: 'buttons', sapName: 'AST_BREITE', default: '1500', help: 'Tiefe immer 800 mm.',
      values: [{ id: '750', name: '750 mm', code: '7,5x8' }, { id: '1500', name: '1.500 mm', code: '15x8' }, { id: '2000', name: '2.000 mm', code: '20x8' }] },
    { id: 'gestell', name: 'Gestell', group: 'tisch', type: 'choice', display: 'cards', sapName: 'AST_GESTELL', default: 'ast31',
      values: [
        { id: 'ast31', name: 'Manuell höhenverstellbar', code: 'AST31', frame: 'manuell', description: 'Stahlrohrgestell mit Rohr-in-Rohr-Technik, Arbeitshöhe 800–1.030 mm, Traglast bis 500 kg, Bodenausgleichsfüße.' },
        { id: 'ast31-el', name: 'Elektrisch höhenverstellbar', code: 'AST31-EL', frame: 'elektrisch', description: 'T-Fuß-Gestell aus Aluminium mit Spindelhubantrieb und Synchronsteuerung, Melamin 725–1.150 mm / Multiplex 730–1.155 mm per Knopfdruck, Traglast bis 400 kg.' },
      ] },
    { id: 'farbe', name: 'Gestellfarbe', group: 'tisch', type: 'choice', display: 'swatches', sapName: 'AST_FARBE', default: '9006',
      values: [{ id: '7035', name: 'Lichtgrau RAL 7035', code: 'G7035', ral: '7035' }, { id: '9006', name: 'Weißaluminium RAL 9006', code: 'G9006', ral: '9006' }] },
    { id: 'platte', name: 'Arbeitsplatte', group: 'tisch', type: 'choice', display: 'cards', sapName: 'AST_PLATTE', default: 'd11',
      values: [
        { id: 'd11', name: 'Melaminharzplatte 25 mm', code: 'D11', top: 'melamin', description: 'Beidseitig kunststoffbeschichtet mit 2-mm-ABS-Kante – kratz-, stoß- und abriebfest, pflegeleicht. Für trockene Arbeitsbereiche mit normaler Beanspruchung.' },
        { id: 'mp', name: 'Multiplexplatte Buche 30 mm', code: 'MP', top: 'multiplex', description: 'Querverleimtes Buchen-Multiplex mit abgerundeten Kanten, wasserfest verleimt – hohe Tragkraft, gut verschraubbar, stoßfest. Für Werkstattbereiche mit intensiver mechanischer Belastung.' },
      ] },
    { id: 'arbeitshoehe', name: 'Arbeitshöhe (Einstellung)', group: 'tisch', type: 'quantity', display: 'slider', unit: 'mm', min: 725, max: 1155, step: 5, default: 900, affectsNumber: false, liveAnim: 'hoehe',
      help: 'Nur zur Ansicht: Die Höhe ist am Tisch jederzeit verstellbar und ändert den Artikel nicht.' },
    { id: 'seitenblende', name: 'Seitenblenden (gelocht)', group: 'tisch', type: 'choice', display: 'buttons', sapName: 'AST_SEITENBLENDE', default: 'ohne',
      values: [{ id: 'ohne', name: 'ohne', code: '', qty: 0, side: 'none' }, { id: 'links', name: 'links', code: 'SBL', qty: 1, side: 'left' }, { id: 'rechts', name: 'rechts', code: 'SBR', qty: 1, side: 'right' }, { id: 'beide', name: 'links + rechts', code: 'SB2', qty: 2, side: 'both' }],
      help: 'Multifunktionsblende mit Lochraster 38 × 10 mm zur Aussteifung und als Sichtschutz.' },
    { id: 'seitenfarbe', name: 'Farbe Seitenblenden', group: 'tisch', type: 'choice', display: 'swatches', default: '7016', showIf: [{ c: 'seitenblende', notIn: ['ohne'] }],
      values: [{ id: '7016', name: 'Anthrazitgrau RAL 7016', code: '7016' }, { id: '5010', name: 'Enzianblau RAL 5010', code: '5010' }, { id: '7035', name: 'Lichtgrau RAL 7035', code: '7035' }, { id: '9006', name: 'Weißaluminium RAL 9006', code: '9006' }] },
    { id: 'aufbau', name: 'Aufbauportal', group: 'aufbau', type: 'choice', display: 'cards', sapName: 'AST_AUFBAU', default: 'ohne',
      values: [
        { id: 'ohne', name: 'ohne Aufbau', code: '', portal: 'none' },
        { id: '1000', name: 'Aufbauportal niedrig', code: 'P1000', portal: '1000', description: 'Aufbausäulen 1.035 mm (RAL 7016, ESD-leitfähig) – für Lochwände, Verstellböden, Monitor-, Tablet- und Smartphonehalter.' },
        { id: '1600', name: 'Aufbauportal hoch', code: 'P1600', portal: '1600', description: 'Aufbausäulen 1.615 mm mit Auslegern – zusätzlich für Laufschienen und LED-Leuchte.' },
      ] },
    { id: 'lochwaende', name: 'Lochwände (380 mm hoch)', group: 'aufbau', type: 'choice', display: 'buttons', default: '1', showIf: [{ c: 'aufbau', notIn: ['ohne'] }], neutral: '0',
      values: ['0', '1', '2', '3'].map(n => ({ id: n, name: n === '0' ? 'keine' : n, code: n === '0' ? '' : `LW${n}` })), help: 'Farbe wie Gestell. Lochraster 38 × 10 mm für Haken und Halter.' },
    { id: 'boeden', name: 'Verstellböden (Tiefe 400 mm)', group: 'aufbau', type: 'choice', display: 'buttons', default: '1', showIf: [{ c: 'aufbau', notIn: ['ohne'] }], neutral: '0',
      values: ['0', '1', '2', '3', '4'].map(n => ({ id: n, name: n === '0' ? 'keine' : n, code: n === '0' ? '' : `VB${n}` })), help: 'In Tiefe und Neigung stufenlos einstellbar, bis 30 kg je Boden.' },
    { id: 'laufschienen', name: 'Laufschienen', group: 'aufbau', type: 'choice', display: 'buttons', default: '0', showIf: [{ c: 'aufbau', in: ['1600'] }], neutral: '0',
      values: ['0', '1', '2'].map(n => ({ id: n, name: n === '0' ? 'keine' : n, code: n === '0' ? '' : `LS${n}` })), help: 'Werkzeugnahe Führung und Aufhängung, bis 25 kg.' },
    { ...yn('zubehoerset', 'Zubehörset Laufschiene (5-teilig)', 'aufbau', { code: 'ZS' }), showIf: [{ c: 'laufschienen', notIn: ['0'] }] },
    { ...yn('leuchte', 'LED-Leuchte LightBar Matrix', 'aufbau', { code: 'LED' }), showIf: [{ c: 'aufbau', in: ['1600'] }] },
    { ...yn('energie', 'Energieleiste (anschlussfertig)', 'aufbau', { code: 'E' }), showIf: [{ c: 'aufbau', notIn: ['ohne'] }], help: '750 mm: 2 Steckdosen + Schalter; 1.500/2.000 mm: 4 Steckdosen + Schalter.' },
    { id: 'container', name: 'Schubladenblock 411 (2 Schübe, abschließbar)', group: 'unterbau', type: 'choice', display: 'buttons', sapName: 'AST_CONTAINER', default: 'ohne',
      values: [{ id: 'ohne', name: 'ohne', code: '', qty: 0, side: 'none' }, { id: 'links', name: 'links', code: 'CL', qty: 1, side: 'left' }, { id: 'rechts', name: 'rechts', code: 'CR', qty: 1, side: 'right' }, { id: 'beide', name: 'links + rechts', code: 'C2', qty: 2, side: 'both' }],
      help: 'Kugelgelagerte Vollauszüge, bis 50 kg. Maße 522 × 394 × 293 mm.' },
    { id: 'containerfront', name: 'Farbe Schubladenfronten', group: 'unterbau', type: 'choice', display: 'swatches', default: '7016', showIf: [{ c: 'container', notIn: ['ohne'] }],
      values: [{ id: 'gestell', name: 'wie Gestell', code: 'BG', color: 'gestell' }, { id: '5010', name: 'Enzianblau RAL 5010', code: 'B5010', color: '5010' }, { id: '7016', name: 'Anthrazitgrau RAL 7016', code: 'B7016', color: '7016' }] },
    { ...yn('einsatz', 'Einsatzkastenset für Schubladen', 'unterbau', { code: 'EK' }), showIf: [{ c: 'container', notIn: ['ohne'] }] },
    { id: 'ablageboden', name: 'Ablageboden (Fußbereich)', group: 'unterbau', type: 'choice', display: 'buttons', default: 'ohne',
      values: [{ id: 'ohne', name: 'ohne', code: '', model: 'none' }, { id: 'melamin', name: 'Melamin lichtgrau', code: 'AB-D11', model: 'melamin' }, { id: 'multiplex', name: 'Multiplex Buche', code: 'AB-MP', model: 'multiplex' }],
      help: 'Stabile Ablage für Koffer und Kartons, bis 30 kg – nur beim manuell höhenverstellbaren Gestell.' },
    { id: 'monitor', name: 'Monitorhalter', group: 'zubehoer', type: 'choice', display: 'buttons', default: 'ohne', showIf: [{ c: 'aufbau', notIn: ['ohne'] }],
      values: [{ id: 'ohne', name: 'ohne', code: '' }, { id: 'monitor', name: 'Monitorhalter', code: 'MH' }, { id: 'monitor-tastatur', name: 'mit Tastaturablage', code: 'MHT' }], help: '360° drehbar, neig- und schwenkbar, VESA.' },
    { ...yn('tablet', 'Tablethalter', 'zubehoer', { code: 'TH' }), showIf: [{ c: 'aufbau', notIn: ['ohne'] }] },
    { ...yn('handy', 'Smartphonehalter', 'zubehoer', { code: 'SH' }), showIf: [{ c: 'aufbau', notIn: ['ohne'] }] },
    { id: 'becher', name: 'Universalhalter (Becher/Werkzeug)', group: 'zubehoer', type: 'choice', display: 'buttons', default: 'ohne', showIf: [{ c: 'aufbau', notIn: ['ohne'] }],
      values: [{ id: 'ohne', name: 'ohne', code: '' }, { id: 'offen', name: 'offen', code: 'UHO' }, { id: 'geschlossen', name: 'geschlossen', code: 'UHG' }] },
    { ...yn('rollwagen', 'Rollwagen AST31 (3 Etagen)', 'zubehoer', { code: 'RW' }), help: '2 Lochplatten, bis 240 kg, Schiebegriff, RAL 9006/7016.' },
  ];
  chars.forEach(c => { if (c.code === undefined) delete c.code; });
  const rules = [
    { message: 'Das elektrische Gestell gibt es nur in Weißaluminium (RAL 9006).', when: [{ c: 'gestell', in: ['ast31-el'] }], then: { c: 'farbe', only: ['9006'] } },
    { message: 'Seitenblenden passen nur an das manuell höhenverstellbare Gestell.', when: [{ c: 'gestell', in: ['ast31-el'] }], then: { c: 'seitenblende', only: ['ohne'] } },
    { message: 'Der Ablageboden passt nur an das manuell höhenverstellbare Gestell.', when: [{ c: 'gestell', in: ['ast31-el'] }], then: { c: 'ablageboden', only: ['ohne'] } },
    { message: 'Am manuellen Gestell ist die Arbeitshöhe 800–1.030 mm einstellbar.', when: [{ c: 'gestell', in: ['ast31'] }], then: [{ c: 'arbeitshoehe', min: 800 }, { c: 'arbeitshoehe', max: 1030 }] },
    {"message": "Elektrisch mit Multiplexplatte: Arbeitshöhe 730–1.155 mm.", "when": [{"c": "gestell", "in": ["ast31-el"]}, {"c": "platte", "in": ["mp"]}], "then": [{"c": "arbeitshoehe", "min": 730}, {"c": "arbeitshoehe", "max": 1155}]},
    {"message": "Elektrisch mit Melaminharzplatte: Arbeitshöhe 725–1.150 mm.", "when": [{"c": "gestell", "in": ["ast31-el"]}, {"c": "platte", "in": ["d11"]}], "then": [{"c": "arbeitshoehe", "min": 725}, {"c": "arbeitshoehe", "max": 1150}]},
    { message: 'Beim Tisch mit 750 mm Breite passt ein Schubladenblock nur links oder rechts.', when: [{ c: 'breite', in: ['750'] }], then: { c: 'container', not: ['beide'] } },
    { message: 'Das niedrige Aufbauportal nimmt höchstens zwei Lochwände auf.', when: [{ c: 'aufbau', in: ['1000'] }], then: { c: 'lochwaende', not: ['3'] } },
    { message: 'Am niedrigen Portal ist neben den Lochwänden Platz für höchstens zwei Verstellböden.', when: [{ c: 'aufbau', in: ['1000'] }, { c: 'lochwaende', in: ['0', '1'] }], then: { c: 'boeden', only: ['0', '1', '2'] } },
    { message: 'Zwei Lochwände füllen das niedrige Portal – dann ist kein Verstellboden möglich.', when: [{ c: 'aufbau', in: ['1000'] }, { c: 'lochwaende', in: ['2'] }], then: { c: 'boeden', only: ['0'] } },
    { message: 'Mit zwei Lochwänden ist am hohen Portal Platz für höchstens zwei Verstellböden.', when: [{ c: 'aufbau', in: ['1600'] }, { c: 'lochwaende', in: ['2'] }], then: { c: 'boeden', only: ['0', '1', '2'] } },
    { message: 'Drei Lochwände füllen das hohe Portal – dann ist kein Verstellboden möglich.', when: [{ c: 'aufbau', in: ['1600'] }, { c: 'lochwaende', in: ['3'] }], then: { c: 'boeden', only: ['0'] } },
  ];
  const webPrice = { '7035': { d11: [399, 419, 499], mp: [419, 499, 529] }, '9006': { d11: [399, 419, 499], mp: [419, 499, 529] } };
  const nr = { '7035': { d11: ['403871', '403879', '403883'], mp: ['403872', '403880', '403884'] }, '9006': { d11: ['403873', '403881', '403885'], mp: ['403874', '403882', '403886'] } };
  const el = { d11: ['403887', '403891', '403893'], mp: ['403888', '403892', '403894'] };
  const mainRows = [];
  for (const f of ['7035', '9006']) for (const pl of ['d11', 'mp']) B.forEach((b, i) => mainRows.push({ v: { breite: b, gestell: 'ast31', farbe: f, platte: pl }, sap: nr[f][pl][i], shop: nr[f][pl][i], text: `AST 31 ${['7,5x8', '15x8', '20x8'][i]} G${f} ${pl.toUpperCase()}`, price: webPrice[f][pl][i] }));
  for (const pl of ['d11', 'mp']) B.forEach((b, i) => mainRows.push({ v: { breite: b, gestell: 'ast31-el', farbe: '9006', platte: pl }, sap: el[pl][i], shop: el[pl][i], text: `AST 31-EL ${['7,5x8', '15x8', '20x8'][i]} G9006 ${pl.toUpperCase()}`, price: price(el[pl][i]) ?? [2799, 2899, 2949][i] }));
  const lw = { '7035': ['403810', '403812', '403813'], '9006': ['403814', '403816', '403817'] }, lwSap = { '7035': ['B845220028020', 'B845220029020', 'B845220030020'], '9006': ['B845220028023', 'B845220029023', 'B845220030023'] };
  const vb = { '7035': ['402975', '402977', '402979'], '9006': ['402976', '402978', '402980'] }, vbSap = { '7035': ['B845220045020', 'B845220046020', 'B845220047020'], '9006': ['B845220045023', 'B845220046023', 'B845220047023'] };
  const positions = [
    { id: 'grundtisch', role: 'main', name: 'Grundtisch', group: 'Grundtisch', qty: 1, keys: ['breite', 'gestell', 'farbe', 'platte'], rows: mainRows, restrict: true },
    { id: 'seitenblende', name: 'Seitenblende AST31', group: 'Tisch', when: [{ c: 'seitenblende', notIn: ['ohne'] }], qty: '{seitenblende.qty}', keys: ['seitenfarbe'], rows: [
      { v: { seitenfarbe: '7035' }, sap: 'B845220014020', shop: '403818', text: 'PST AST31 SV G7035 Seitenblende', price: price('403818') },
      { v: { seitenfarbe: '9006' }, sap: 'B845220014023', shop: '403820', text: 'PST AST31 SV G9006 Seitenblende', price: price('403820') },
      { v: { seitenfarbe: '7016' }, sap: 'B845220014021', shop: '403824', text: 'PST AST31 SV G7016 Seitenblende', price: price('403824') },
      { v: { seitenfarbe: '5010' }, sap: 'B845220014011', shop: '403822', text: 'PST AST31 SV G5010 Seitenblende', price: price('403822') }] },
    { id: 'saeulen', name: 'Aufbausäulen (2 Stück)', group: 'Aufbauportal', when: [{ c: 'aufbau', notIn: ['ohne'] }], qty: 1, keys: ['aufbau'], rows: [
      { v: { aufbau: '1000' }, sap: '', shop: '403808', text: 'Aufbausäulen H 1035 mm, RAL 7016, ESD, 2 Stück', price: price('403808') },
      { v: { aufbau: '1600' }, sap: '', shop: '403809', text: 'Aufbausäulen H 1615 mm, RAL 7016, ESD, 2 Stück', price: price('403809') }] },
    { id: 'lochwand', name: 'Lochwand 380 mm', group: 'Aufbauportal', when: [{ c: 'aufbau', notIn: ['ohne'] }, { c: 'lochwaende', notIn: ['0'] }], qty: '{lochwaende}', keys: ['breite', 'farbe'],
      rows: ['7035', '9006'].flatMap(f => B.map((b, i) => ({ v: { breite: b, farbe: f }, sap: lwSap[f][i], shop: lw[f][i], text: `PST AST-PL3 Lochwand 380x${b} G${f}`, price: price(lw[f][i]) }))) },
    { id: 'verstellboden', name: 'Verstellboden', group: 'Aufbauportal', when: [{ c: 'aufbau', notIn: ['ohne'] }, { c: 'boeden', notIn: ['0'] }], qty: '{boeden}', keys: ['breite', 'farbe'],
      rows: ['7035', '9006'].flatMap(f => B.map((b, i) => ({ v: { breite: b, farbe: f }, sap: vbSap[f][i], shop: vb[f][i], text: `PST AST31 Verstellboden ${b} G${f}`, price: price(vb[f][i]) }))) },
    { id: 'laufschiene', name: 'Laufschienenset', group: 'Aufbauportal', when: [{ c: 'aufbau', in: ['1600'] }, { c: 'laufschienen', notIn: ['0'] }], qty: '{laufschienen}', keys: ['breite'], rows: [
      { v: { breite: '750' }, sap: 'B845220034021', shop: '402964', text: 'PST AST31 Laufschienenset 750 G7016', price: price('402964') },
      { v: { breite: '1500' }, sap: 'B845220035021', shop: '402965', text: 'PST AST31 Laufschienenset 1500 G7016', price: price('402965') },
      { v: { breite: '2000' }, sap: 'B845220036021', shop: '402966', text: 'PST AST31 Laufschienenset 2000 G7016', price: price('402966') }] },
    { id: 'zubehoerset', name: 'Zubehörset Laufschiene', group: 'Aufbauportal', when: [{ c: 'zubehoerset', in: ['ja'] }], qty: 1, sap: 'B845220037000', shop: '402967', text: 'PST AST31 Zubehörset Laufschiene (5-teilig)', rows: [{ v: {}, sap: 'B845220037000', shop: '402967', text: 'PST AST31 Zubehörset Laufschiene (5-teilig)', price: price('402967') }] },
    { id: 'leuchte', name: 'LED-Leuchte', group: 'Aufbauportal', when: [{ c: 'leuchte', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: '157090', shop: '157090', text: 'Lampe LED LightBar Matrix', price: null }] },
    { id: 'leuchte-bef', name: 'Befestigung LightBar', group: 'Aufbauportal', when: [{ c: 'leuchte', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: '157094', shop: '157094', text: 'Befestigung LightBar', price: null }] },
    { id: 'energie', name: 'Energieleiste', group: 'Aufbauportal', when: [{ c: 'energie', in: ['ja'] }], qty: 1, keys: ['breite'], rows: [
      { v: { breite: '750' }, sap: 'B845220031050', shop: '402961', text: 'PST AST31 Energieleiste 750 weiß (2 Steckdosen, Schalter)', price: price('402961') },
      { v: { breite: '1500' }, sap: 'B845220032050', shop: '402962', text: 'PST AST31 Energieleiste 1500 weiß (4 Steckdosen, Schalter)', price: price('402962') },
      { v: { breite: '2000' }, sap: 'B845220033050', shop: '402963', text: 'PST AST31 Energieleiste 2000 weiß (4 Steckdosen, Schalter)', price: price('402963') }] },
    { id: 'container', name: 'Schubladenblock 411', group: 'Unterbau', when: [{ c: 'container', notIn: ['ohne'] }], qty: '{container.qty}', keys: ['farbe', 'containerfront'], rows: [
      { v: { farbe: '7035', containerfront: 'gestell' }, sap: 'B845220048020', shop: '404791', text: 'Schubladenblock 18x27E 2S-H100 G7035 B7035', price: price('404791') },
      { v: { farbe: '7035', containerfront: '5010' }, sap: 'B845220048111', shop: '404792', text: 'Schubladenblock 18x27E 2S-H100 G7035 B5010', price: price('404792') },
      { v: { farbe: '7035', containerfront: '7016' }, sap: 'B845220048120', shop: '404795', text: 'Schubladenblock 18x27E 2S-H100 G7035 B7016', price: price('404795') },
      { v: { farbe: '9006', containerfront: 'gestell' }, sap: 'B845220048023', shop: '404799', text: 'Schubladenblock 18x27E 2S-H100 G9006 B9006', price: price('404799') },
      { v: { farbe: '9006', containerfront: '5010' }, sap: 'B845220048211', shop: '404797', text: 'Schubladenblock 18x27E 2S-H100 G9006 B5010', price: price('404797') },
      { v: { farbe: '9006', containerfront: '7016' }, sap: 'B845220048210', shop: '404796', text: 'Schubladenblock 18x27E 2S-H100 G9006 B7016', price: price('404796') }] },
    { id: 'einsatz', name: 'Einrichtung Sortimentskästen', group: 'Unterbau', when: [{ c: 'einsatz', in: ['ja'] }, { c: 'container', notIn: ['ohne'] }], qty: '{container.qty}', rows: [{ v: {}, sap: 'B845220050000', shop: '', text: 'Einrichtung Sortimentskästen 18x27E H75', price: null }] },
    { id: 'ablageboden', name: 'Ablageboden', group: 'Unterbau', when: [{ c: 'ablageboden', notIn: ['ohne'] }], qty: 1, keys: ['breite', 'ablageboden'], rows: [
      { v: { breite: '750', ablageboden: 'melamin' }, sap: 'B845220051000', shop: '400039', text: 'PST AST-31 Ablageboden 750 D11', price: price('400039') },
      { v: { breite: '1500', ablageboden: 'melamin' }, sap: 'B845220052000', shop: '400049', text: 'PST AST-31 Ablageboden 1500 D11', price: price('400049') },
      { v: { breite: '2000', ablageboden: 'melamin' }, sap: 'B845220053000', shop: '400059', text: 'PST AST-31 Ablageboden 2000 D11', price: price('400059') },
      { v: { breite: '750', ablageboden: 'multiplex' }, sap: 'B845220020100', shop: '403834', text: 'PST AST-PL3 Ablageboden 750 MP', price: 109 },
      { v: { breite: '1500', ablageboden: 'multiplex' }, sap: 'B845220022100', shop: '403836', text: 'PST AST-PL3 Ablageboden 1500 MP', price: 159 },
      { v: { breite: '2000', ablageboden: 'multiplex' }, sap: 'B845220023100', shop: '403837', text: 'PST AST-PL3 Ablageboden 2000 MP', price: 179 }] },
    { id: 'monitor', name: 'Monitorhalter', group: 'Zubehör', when: [{ c: 'monitor', notIn: ['ohne'] }], qty: 1, keys: ['monitor'], rows: [
      { v: { monitor: 'monitor' }, sap: 'B845220040024', shop: '402970', text: 'PST AST31 Monitorhalter', price: price('402970') },
      { v: { monitor: 'monitor-tastatur' }, sap: 'B845220041024', shop: '402971', text: 'PST AST31 Monitorhalter m. Tastatur', price: price('402971') }] },
    { id: 'tablet', name: 'Tablethalter', group: 'Zubehör', when: [{ c: 'tablet', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: 'B845220039024', shop: '402969', text: 'PST AST31 Tablethalter', price: price('402969') }] },
    { id: 'handy', name: 'Smartphonehalter', group: 'Zubehör', when: [{ c: 'handy', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: 'B845220038024', shop: '402968', text: 'PST AST31 Handyhalter', price: price('402968') }] },
    { id: 'becher', name: 'Universalhalter', group: 'Zubehör', when: [{ c: 'becher', notIn: ['ohne'] }], qty: 1, keys: ['becher'], rows: [
      { v: { becher: 'offen' }, sap: 'B845220042024', shop: '402972', text: 'PST AST31 Becherhalter offen', price: price('402972') },
      { v: { becher: 'geschlossen' }, sap: 'B845220043024', shop: '402973', text: 'PST AST31 Becherhalter geschlossen', price: price('402973') }] },
    { id: 'rollwagen', name: 'Rollwagen AST31', group: 'Zubehör', when: [{ c: 'rollwagen', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: 'B845220049210', shop: '402952', text: 'AST31 Rollwagen RAL 9006/7016', price: price('402952') }] },
  ];
  return {
    schema: 1, id: 'ast31', name: 'Arbeitstisch AST31', family: 'betrieb', category: 'Arbeitsplätze', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Modularer Arbeitsplatz – manuell oder elektrisch höhenverstellbar, mit Aufbauportal und Zubehör',
    description: 'Der Arbeitstisch AST31 ist als Baukastensystem konzipiert: manuell (Rohr-in-Rohr, 800–1.030 mm, bis 500 kg) oder elektrisch höhenverstellbar (T-Fuß, Melamin 725–1.150 mm / Multiplex 730–1.155 mm, bis 400 kg). Direkt angebundene Aufbauportale nehmen Lochwände, Verstellböden, Laufschienen, LED-Leuchte, Energieleiste sowie Monitor-, Tablet- und Smartphonehalter auf.',
    facts: [{ label: 'Breiten', value: '750 / 1.500 / 2.000 mm' }, { label: 'Tiefe', value: '800 mm' }, { label: 'Arbeitshöhe', value: 'Manuell 800–1.030 mm; elektrisch Melamin 725–1.150 / Multiplex 730–1.155 mm' }, { label: 'Traglast', value: 'Manuell bis 500 kg; elektrisch bis 400 kg' }, { label: 'Platten', value: 'Melamin 25 mm / Multiplex 30 mm' }],
    dataStatus: 'katalog', sources: [SRC_MEDIA, SRC_SHOP, { title: 'Offizieller AST31-Konfigurator (Regeln, Preise Grundtisch)', url: 'https://www.schaefer-betriebseinrichtungen.com/konfigurator/ast', date: '2026-10-06' }, {"title": "AST31 elektrisch – Produktfotos und Spezifikationen (fotobasiertes Detailmodell)", "url": "https://www.schaefer-shop.de/p/schaefer-shop-pure-arbeitstisch-ast31-elektrisch-hoehenverstellbar-spanplatte-oder-multiplex-platte-t-fuss-bis-400-kg-diverse-varianten?selectedItem=403892", "date": "2026-10-09"}],
    images: [], groups, characteristics: chars, rules, positions,
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}; Grundtisch manuell und Multiplex-Ablageboden laut offiziellem AST31-Konfigurator` },
    numbering: { prefix: 'AST', typeKeyPrefix: '', typeKeyOrder: ['gestell', 'breite', 'farbe', 'platte'] },
    model: { type: 'builder', builder: 'workbench', detailModel: {"source": "Fotobasierte AST31-Rekonstruktion Art. 403892", "widths": [750, 1500, 2000], "estimatedDetails": true, "date": "2026-10-10"}, params: {
      width: '{breite}', depth: 800, workHeight: '{arbeitshoehe}', frame: '{gestell.frame}', frameColor: '{farbe}', top: '{platte.top}',
      sidePanels: '{seitenblende.side}', sidePanelColor: '{seitenfarbe}', portal: '{aufbau.portal}', panelColor: '{farbe}', perfPanels: '{lochwaende}', shelves: '{boeden}', rails: '{laufschienen}',
      energy: '{energie}', light: '{leuchte}', bottomShelf: '{ablageboden.model}', drawerUnit: '{container.side}', drawerColor: '{containerfront.color}',
      monitor: '{monitor}', tablet: '{tablet}', phone: '{handy}', cup: '{becher}', cart: '{rollwagen}', bins: true, tools: true } },
    presets: [
      {"id": "ast31-detail", "name": "AST31 elektrisch – Detailmodell", "description": "Elektrischer Grundtisch, 1.500 × 800 mm, Buche-Multiplex 30 mm, verstellbar von 730 bis 1.155 mm.", "values": {"breite": "1500", "gestell": "ast31-el", "farbe": "9006", "platte": "mp", "arbeitshoehe": 820, "aufbau": "ohne", "container": "ohne", "rollwagen": "nein", "beispielinhalt": "nein"}},
      { id: 'montage', name: 'Montagearbeitsplatz', description: 'Manuell, 1.500 mm, Multiplex, hohes Portal mit Lochwand, 2 Verstellböden, Laufschiene, Leuchte, Energieleiste, Schubladenblock rechts.', values: { breite: '1500', gestell: 'ast31', farbe: '9006', platte: 'mp', seitenblende: 'beide', seitenfarbe: '7016', aufbau: '1600', lochwaende: '1', boeden: '2', laufschienen: '1', leuchte: 'ja', energie: 'ja', container: 'rechts', containerfront: '7016', becher: 'geschlossen' } },
      { id: 'pruef', name: 'Prüf- und Packplatz', description: 'Manuell, 2.000 mm, Melamin, niedriges Portal mit 1 Lochwand und 2 Verstellböden, Ablageboden.', values: { breite: '2000', gestell: 'ast31', farbe: '7035', platte: 'd11', aufbau: '1000', lochwaende: '1', boeden: '2', ablageboden: 'melamin', energie: 'ja' } },
      { id: 'ergonomie', name: 'Ergonomischer Sitz-Steh-Platz', description: 'Elektrisch, 1.500 mm, hohes Portal, Monitorhalter mit Tastatur, LED-Leuchte, Schubladenblock.', values: { breite: '1500', gestell: 'ast31-el', farbe: '9006', platte: 'd11', aufbau: '1600', lochwaende: '1', boeden: '1', laufschienen: '2', leuchte: 'ja', energie: 'ja', monitor: 'monitor-tastatur', handy: 'ja', container: 'rechts', containerfront: '7016' } },
      { id: 'basis', name: 'Grundtisch kompakt', description: 'Manuell, 750 mm, Melamin, ohne Aufbau.', values: { breite: '750', gestell: 'ast31', farbe: '7035', platte: 'd11' } },
    ],
    _sort: 10,
  };
}

/* =====================================================================
   2) Werkstattschrank FS
   ===================================================================== */
const FS_CAT = [
  // [tiefe, höhe, front, [sas545, shop545], [sas1055, shop1055], [sas1343, shop1343]]  – Shop: 5-stellig + Farbziffer oder [lichtgrau, weißalu]
  [420, 1105, 'offen', ['845600700', ['402551', '402559']], ['845600702', '40256'], ['845600703', '40257']],
  [420, 1105, 'vollblech', ['845600710', '40264'], ['845600712', '40265'], ['845600713', '40266']],
  [420, 1105, 'sichtfenster', ['845600714', '40267'], ['845600716', '40268'], ['845600717', '40269']],
  [420, 1950, 'offen', ['845600704', ['406281', '407249']], ['845600706', '40622'], ['845600707', '40623']],
  [420, 1950, 'vollblech', ['845600720', '40270'], ['845600722', '40271'], ['845600723', '40272']],
  [420, 1950, 'sichtfenster', ['845600724', '40273'], ['845600726', '40274'], ['845600727', '40275']],
  [520, 1105, 'offen', ['845600130', ['401730', '401731']], ['845600110', ['401734', '401735']], ['845600100', ['401736', '401737']]],
  [520, 1105, 'vollblech', ['845600210', '40178'], ['845600190', '40176'], ['845600180', '40175']],
  [520, 1105, 'sichtfenster', ['845600290', '40186'], ['845600270', '40184'], ['845600260', '40183']],
  [520, 1950, 'offen', ['845600170', ['401738', '401739']], ['845600150', ['401742', '401743']], ['845600140', ['401744', '401745']]],
  [520, 1950, 'vollblech', ['845600250', '40182'], ['845600230', '40180'], ['845600220', '40179']],
  [520, 1950, 'sichtfenster', ['845600330', '40190'], ['845600310', '40188'], ['845600300', '40187']],
  [620, 1105, 'offen', ['845600735', ['406411', '401649']], ['845600734', ['409981', '401569']], ['845600732', ['401951', '401629']]],
  [620, 1105, 'vollblech', ['845600755', '40276'], ['845600750', '40277'], ['845600740', '40278']],
  [620, 1105, 'sichtfenster', ['845600775', '40279'], ['845600770', '40280'], ['845600760', '40281']],
  [620, 1950, 'offen', ['845600335', ['400061', '400069']], ['845600334', ['401746', '401747']], ['845600332', ['401748', '401749']]],
  [620, 1950, 'vollblech', ['845600355', '40282'], ['845600350', '40192'], ['845600340', '40191']],
  [620, 1950, 'sichtfenster', ['845600375', '40283'], ['845600370', '40194'], ['845600360', '40193']],
];
const FS_SCHWER = [[520, 'offen', '845600400', ['401726', '401727']], [620, 'offen', '845600410', ['401728', '401729']], [520, 'vollblech', '845600420', '40235'], [620, 'vollblech', '845600430', '40236'], [520, 'sichtfenster', '845600450', '40237'], [620, 'sichtfenster', '845600450', '40238']];
const FRONT_TXT = { offen: 'offenes Regal', vollblech: 'Flügeltüren Vollblech', sichtfenster: 'Flügeltüren mit Sichtfenster' };

function fsShop(shopRef, col) {
  if (Array.isArray(shopRef)) { const id = col.id === '020' ? shopRef[0] : col.id === '023' ? shopRef[1] : null; return id; }
  return shopRef + col.shop;
}
function fsWerkstatt() {
  const rows = [];
  const widths = [545, 1055, 1343];
  for (const [t, h, fr, ...per] of FS_CAT) per.forEach(([sas, shopRef], wi) => {
    for (const col of (fr === 'offen' ? COL2 : COL6)) {
      const shopId = fsShop(shopRef, col);
      rows.push({ v: { modell: 'werkstatt', tiefe: String(t), hoehe: String(h), breite: String(widths[wi]), front: fr, farbe: col.id }, sap: sas + col.sap, shop: shopId || '', text: `Werkstattschrank FS ${widths[wi]}x${t}x${h} ${FRONT_TXT[fr]} ${col.name}`, price: shopId ? price(shopId) : null });
    }
  });
  for (const [t, fr, sas, shopRef] of FS_SCHWER) for (const col of (fr === 'offen' ? COL2 : COL6)) {
    let shopId = fsShop(shopRef, col);
    if (fr === 'sichtfenster' && t === 520 && col.id === '023' && BY['402379']) shopId = '402379';
    rows.push({ v: { modell: 'schwerlast', tiefe: String(t), hoehe: '1950', breite: '1055', front: fr, farbe: col.id }, sap: sas + col.sap, shop: shopId || '', text: `Schwerlastschrank FS 1055x${t}x1950 ${FRONT_TXT[fr]} ${col.name}`, price: shopId ? price(shopId) : null });
  }
  const groups = [{ id: 'modell', name: 'Modell' }, { id: 'masse', name: 'Maße' }, { id: 'farbe', name: 'Front & Farbe' }, { id: 'einrichtung', name: 'Einrichtung' }, { id: 'sicherheit', name: 'Schloss' }];
  const chars = [
    { id: 'modell', name: 'Baureihe', group: 'modell', type: 'choice', display: 'cards', default: 'werkstatt', sapName: 'FS_MODELL', values: [
      { id: 'werkstatt', name: 'Werkstattschrank FS', code: 'FS', boden: 'verzinkt', description: 'Verzinkte, höhenverstellbare Fachböden (Raster 26,5 mm): 50 kg bei 545 mm, 100 kg bei 1.055 mm, 150 kg bei 1.343 mm Breite.' },
      { id: 'schwerlast', name: 'Schwerlastschrank FS', code: 'FS-SL', boden: 'profiliert', description: 'Profilierte Fachböden mit 200 kg Traglast je Boden, bis 1.000 kg gesamt. Breite 1.055 mm, Höhe 1.950 mm.' }] },
    { id: 'tiefe', name: 'Tiefe', group: 'masse', type: 'choice', display: 'buttons', default: '520', sapName: 'FS_TIEFE', values: [mmv(420), mmv(520), mmv(620)] },
    { id: 'hoehe', name: 'Höhe', group: 'masse', type: 'choice', display: 'buttons', default: '1950', sapName: 'FS_HOEHE', values: [mmv(1105, { fb: 2, name: '1.105 mm · 3 Ordnerhöhen' }), mmv(1950, { fb: 4, name: '1.950 mm · 5 Ordnerhöhen' })] },
    { id: 'breite', name: 'Breite', group: 'masse', type: 'choice', display: 'buttons', default: '1055', sapName: 'FS_BREITE', values: [mmv(545), mmv(1055), mmv(1343)] },
    { id: 'front', name: 'Ausführung', group: 'farbe', type: 'choice', display: 'cards', default: 'vollblech', sapName: 'FS_FRONT', values: [
      { id: 'offen', name: 'Offenes Regal', code: 'R', model: 'open', description: 'Ohne Türen – schneller Zugriff.' },
      { id: 'vollblech', name: 'Flügeltüren Vollblech', code: 'VB', model: 'doors', description: 'Innenliegende Scharniere, 110° Öffnungswinkel, Türbegrenzer, Gummipuffer, Drehmuschelgriff mit Zylinderschloss (2 Schlüssel).' },
      { id: 'sichtfenster', name: 'Flügeltüren mit Sichtfenster', code: 'SF', model: 'window', description: 'Wie Vollblech, mit Sichtfenstern zur schnellen Inhaltskontrolle.' }] },
    { id: 'farbe', name: 'Farbe Korpus / Türen', group: 'farbe', type: 'choice', display: 'swatches', default: '120', sapName: 'FS_FARBE', values: COL6.map(c => ({ ...c })) },
    { id: 'schloss', name: 'Schließsystem', group: 'sicherheit', type: 'choice', display: 'cards', default: 'zylinder', showIf: [{ c: 'front', notIn: ['offen'] }], neutral: 'zylinder', values: [
      { id: 'zylinder', name: 'Drehmuschelgriff mit Zylinderschloss', code: '', lock: 'zylinder', description: 'Serienausstattung, 2 Schlüssel.' },
      { id: 'code', name: 'Zahlenschloss QLEO.Code', code: 'QC', lock: 'code', description: 'Elektronisches PIN-Schloss: Master- und Benutzercode, Privat- und Mehrbenutzermodus, Batteriebetrieb bis 30.000 Schließzyklen.' },
      { id: 'rfid', name: 'RFID-Schloss QLEO.RFID', code: 'QR', lock: 'rfid', description: 'Öffnen mit RFID-Karte: Master-, Manager- und Benutzerkarten, Belegt-Anzeige, Batteriebetrieb.' }] },
    { id: 'zusatzboeden', name: 'Zusätzliche Fachböden', group: 'einrichtung', type: 'quantity', display: 'stepper', min: 0, max: 8, step: 1, default: 0, code: 'ZFB', help: 'Zusätzlich zu den serienmäßigen Fachböden (2 bzw. 4).' },
    { id: 'schubladen', name: 'Schubladen', group: 'einrichtung', type: 'choice', display: 'cards', default: 'ohne', values: [
      { id: 'ohne', name: 'ohne Schubladen', code: '', n: 0, type: 'ecoschub' },
      { id: 'eco3', name: 'Schubladenblock EcoSchub (3 Schubladen)', code: 'ECO3', n: 3, type: 'ecoschub', description: 'Verzinkt, Vollauszug, 50 kg je Schublade, im Raster 26,5 mm einsetzbar. Nur für Schranktiefe 520 mm, Breite 545/1.055 mm.' },
      { id: 'eco1', name: 'EcoSchub H100 (1 Schublade)', code: 'ECO1', n: 1, type: 'ecoschub', description: 'Einzelne verzinkte Schublade, Vollauszug, 50 kg.' },
      { id: 'fs100', name: 'Schublade FS H100', code: 'S100', n: 1, type: 'fs', description: 'Pulverbeschichtet RAL 9006, Doppelauszugssperre, 60 kg. Für Breite 1.055/1.343 mm, Tiefe 520/620 mm.' },
      { id: 'fs200', name: 'Schublade FS H200', code: 'S200', n: 1, type: 'fs200', description: 'Wie H100, mit 200 mm Höhe.' }] },
    { id: 'schubladenanzahl', name: 'Anzahl (Blöcke bzw. Schubladen)', group: 'einrichtung', type: 'quantity', display: 'stepper', min: 1, max: 4, step: 1, default: 1, showIf: [{ c: 'schubladen', notIn: ['ohne'] }], neutral: 1, affectsNumber: true, code: 'N' },
    { id: 'tablar', name: 'Tablarauszug', group: 'einrichtung', type: 'choice', display: 'buttons', default: 'ohne', values: [{ id: 'ohne', name: 'ohne', code: '', model: 'none' }, { id: 'stahl', name: 'Stahl RAL 9006', code: 'TS', model: 'stahl' }, { id: 'holz', name: 'Buche geölt', code: 'TH', model: 'holz' }], help: 'Vollauszug, 50 kg. Für Tiefe 520 mm und Breite 1.055/1.343 mm.' },
    { ...yn('lochraster', 'Lochrasterwandset (Türinnenseiten)', 'einrichtung', { code: 'LR' }), help: '2 verzinkte Lochrasterwände für Haken, Halter und Türregalböden. Tiefe 520 mm, Breite 545/1.055 mm.' },
    { ...yn('tuerregal', 'Türregalböden (10 Stück)', 'einrichtung', { code: 'TRB' }), showIf: [{ c: 'lochraster', in: ['ja'] }] },
    { ...yn('orgaset', 'Orgaset (Montagehilfe)', 'einrichtung', { code: 'OS' }), help: 'Zur Befestigung von Kleiderstange, Abfallsammler und Sichtlagerkästen; bis 15 kg. Tiefe 520 mm.' },
    { ...yn('kleiderstange', 'Kleiderstange mit 3 Haken', 'einrichtung', { code: 'KS' }), showIf: [{ c: 'orgaset', in: ['ja'] }] },
    { ...yn('geraetehalter', 'Gerätehalterleiste (4 Halter)', 'einrichtung', { code: 'GH' }) },
    { ...yn('abfall', 'Abfallsammler', 'einrichtung', { code: 'AS' }) },
    { id: 'inhalt', name: 'Beispiel-Inhalt in der Ansicht', group: 'einrichtung', type: 'choice', display: 'buttons', scene: true, affectsNumber: false, default: 'werkzeug', values: [{ id: 'leer', name: 'leer', model: 'none' }, { id: 'werkzeug', name: 'Werkzeug', model: 'werkzeug' }, { id: 'material', name: 'Material', model: 'material' }, { id: 'ordner', name: 'Ordner', model: 'ordner' }] },
  ];
  chars.forEach(c => { if (c.code === undefined) delete c.code; });
  const W = ['545', '1055', '1343'];
  const fb = { werkstatt: { '420': ['403866', '403867', '403868'], '520': ['402399', '402403', '402405'], '620': ['402400', '402404', '402406'] } };
  const fbRows = [];
  for (const t of ['420', '520', '620']) W.forEach((w, i) => fbRows.push({ v: { modell: 'werkstatt', tiefe: t, breite: w }, sap: '', shop: fb.werkstatt[t][i], text: `Fachboden FS ${['50', '100', '150'][i]} kg vz, für ${w}x${t}`, price: price(fb.werkstatt[t][i]) }));
  fbRows.push({ v: { modell: 'schwerlast', tiefe: '520', breite: '1055' }, sap: '', shop: '402407', text: 'Fachboden FS 200 kg vz (profiliert), für 1055x520', price: price('402407') });
  fbRows.push({ v: { modell: 'schwerlast', tiefe: '620', breite: '1055' }, sap: '', shop: '402408', text: 'Fachboden FS 200 kg vz (profiliert), für 1055x620', price: price('402408'), note: 'Katalog nennt „42408“ – vermutlich 402408, bitte prüfen' });
  const rules = [
    { message: 'Offene Regale gibt es in Lichtgrau oder Weißaluminium.', when: [{ c: 'front', in: ['offen'] }], then: { c: 'farbe', only: ['020', '023'] } },
    { message: 'Schubladenblöcke EcoSchub passen nur in Schränke mit 520 mm Tiefe.', when: [{ c: 'tiefe', in: ['420', '620'] }], then: { c: 'schubladen', not: ['eco3', 'eco1'] } },
    { message: 'EcoSchub gibt es für 545 und 1.055 mm Schrankbreite.', when: [{ c: 'breite', in: ['1343'] }], then: { c: 'schubladen', not: ['eco3', 'eco1'] } },
    { message: 'Schubladen FS gibt es für 1.055 und 1.343 mm Breite und 520/620 mm Tiefe.', when: [{ c: 'breite', in: ['545'] }], then: { c: 'schubladen', not: ['fs100', 'fs200'] } },
    { message: 'Schubladen FS gibt es für 520 und 620 mm Tiefe.', when: [{ c: 'tiefe', in: ['420'] }], then: { c: 'schubladen', not: ['fs100', 'fs200'] } },
    { message: 'Tablarauszüge gibt es für Schranktiefe 520 mm.', when: [{ c: 'tiefe', in: ['420', '620'] }], then: { c: 'tablar', only: ['ohne'] } },
    { message: 'Tablarauszüge gibt es für 1.055 und 1.343 mm Breite.', when: [{ c: 'breite', in: ['545'] }], then: { c: 'tablar', only: ['ohne'] } },
    { message: 'Das Lochrasterwandset ist für Schranktiefe 520 mm.', when: [{ c: 'tiefe', in: ['420', '620'] }], then: { c: 'lochraster', only: ['nein'] } },
    { message: 'Das Lochrasterwandset gibt es für 545 und 1.055 mm Breite.', when: [{ c: 'breite', in: ['1343'] }], then: { c: 'lochraster', only: ['nein'] } },
    { message: 'Orgaset, Gerätehalterleiste und Abfallsammler sind für Schranktiefe 520 mm.', when: [{ c: 'tiefe', in: ['420', '620'] }], then: [{ c: 'orgaset', only: ['nein'] }, { c: 'geraetehalter', only: ['nein'] }, { c: 'abfall', only: ['nein'] }] },
    { message: 'Die Kleiderstange passt in Schränke mit 545 und 1.055 mm Breite.', when: [{ c: 'breite', in: ['1343'] }], then: { c: 'kleiderstange', only: ['nein'] } },
    { message: 'Im Schwerlastschrank sind nur Fachböden vorgesehen.', when: [{ c: 'modell', in: ['schwerlast'] }], then: [{ c: 'schubladen', only: ['ohne'] }, { c: 'tablar', only: ['ohne'] }] },
  ];
  const acc = (id, name, cond, shopId, text, extra = {}) => ({ id, name, group: 'Einrichtung', when: cond, qty: 1, rows: [{ v: {}, sap: '', shop: shopId, text, price: price(shopId) }], ...extra });
  const positions = [
    { id: 'schrank', role: 'main', name: 'Werkstattschrank FS', group: 'Schrank', qty: 1, keys: ['modell', 'tiefe', 'hoehe', 'breite', 'front', 'farbe'], rows, restrict: true },
    { id: 'zusatzboden', name: 'Zusätzlicher Fachboden', group: 'Einrichtung', when: [{ c: 'zusatzboeden', min: 1 }], qty: '{zusatzboeden}', keys: ['modell', 'tiefe', 'breite'], rows: fbRows },
    { id: 'schubladen', name: 'Schubladen', group: 'Einrichtung', when: [{ c: 'schubladen', notIn: ['ohne'] }], qty: '{schubladenanzahl}', keys: ['schubladen', 'tiefe', 'breite'], rows: [
      { v: { schubladen: 'eco3', tiefe: '520', breite: '545' }, sap: '', shop: '403851', text: 'x.5.05 EcoSchub 3-fach vz', price: price('403851') },
      { v: { schubladen: 'eco3', tiefe: '520', breite: '1055' }, sap: '', shop: '403853', text: 'x5.10 EcoSchub 3-fach vz', price: price('403853') },
      { v: { schubladen: 'eco1', tiefe: '520', breite: '545' }, sap: '', shop: '403852', text: 'x5.05 EcoSchub H100 vz', price: price('403852') },
      { v: { schubladen: 'eco1', tiefe: '520', breite: '1055' }, sap: '', shop: '403854', text: 'x5.10 EcoSchub H100 vz', price: price('403854') },
      { v: { schubladen: 'fs100', tiefe: '520', breite: '1055' }, sap: '', shop: '402391', text: 'x5.10 Schublade FS H100 inkl. Doppelauszugssperre', price: price('402391') },
      { v: { schubladen: 'fs200', tiefe: '520', breite: '1055' }, sap: '', shop: '402392', text: 'x5.10 Schublade FS H200 inkl. Doppelauszugssperre', price: price('402392') },
      { v: { schubladen: 'fs100', tiefe: '520', breite: '1343' }, sap: '', shop: '402393', text: 'x.5.13 Schublade FS H100 inkl. Doppelauszugssperre', price: price('402393') },
      { v: { schubladen: 'fs200', tiefe: '520', breite: '1343' }, sap: '', shop: '402394', text: 'x.5.13 Schublade FS H200 inkl. Doppelauszugssperre', price: price('402394') },
      { v: { schubladen: 'fs100', tiefe: '620', breite: '1055' }, sap: '', shop: '402395', text: 'x.6.10 Schublade FS H100 inkl. Doppelauszugssperre', price: price('402395') },
      { v: { schubladen: 'fs200', tiefe: '620', breite: '1055' }, sap: '', shop: '402396', text: 'x.6.10 Schublade FS H200 inkl. Doppelauszugssperre', price: price('402396') },
      { v: { schubladen: 'fs100', tiefe: '620', breite: '1343' }, sap: '', shop: '402397', text: 'x6.13 Schublade FS H100 inkl. Doppelauszugssperre', price: price('402397') },
      { v: { schubladen: 'fs200', tiefe: '620', breite: '1343' }, sap: '', shop: '402398', text: 'x6.13 Schublade FS H200 inkl. Doppelauszugssperre', price: price('402398') }] },
    { id: 'tablar', name: 'Tablarauszug', group: 'Einrichtung', when: [{ c: 'tablar', notIn: ['ohne'] }], qty: 1, keys: ['tablar', 'breite'], rows: [
      { v: { tablar: 'stahl', breite: '1055' }, sap: '', shop: '403861', text: 'x5.10 Tablarauszug Stahl', price: price('403861') }, { v: { tablar: 'stahl', breite: '1343' }, sap: '', shop: '403862', text: 'x5.13 Tablarauszug Stahl', price: price('403862') },
      { v: { tablar: 'holz', breite: '1055' }, sap: '', shop: '403863', text: 'x.5.10 Tablarauszug Holz', price: price('403863') }, { v: { tablar: 'holz', breite: '1343' }, sap: '', shop: '403864', text: 'x.5.13 Tablarauszug Holz', price: price('403864') }] },
    acc('lochraster', 'Lochrasterwandset', [{ c: 'lochraster', in: ['ja'] }], '403858', 'Lochrasterwandset FS (Außenwand/Innentür), 2 Wände'),
    acc('tuerregal', 'Türregalböden', [{ c: 'tuerregal', in: ['ja'] }, { c: 'lochraster', in: ['ja'] }], '155557', 'Türregalböden MS-M 2512 (10 Stück)'),
    acc('orgaset', 'Orgaset', [{ c: 'orgaset', in: ['ja'] }], '403850', 'x.5.x Orgaset FS'),
    acc('kleiderstange', 'Kleiderstange', [{ c: 'kleiderstange', in: ['ja'] }, { c: 'orgaset', in: ['ja'] }], '403855', 'x.5.05 Kleiderstange FS (3 Haken)'),
    acc('geraetehalter', 'Gerätehalterleiste', [{ c: 'geraetehalter', in: ['ja'] }], '403856', 'x.5.x Gerätehalterleiste (4 Halter)'),
    acc('abfall', 'Abfallsammler', [{ c: 'abfall', in: ['ja'] }], '403865', 'Abfallsammler (Orgaset/Lochrasterset)'),
    { id: 'schloss', name: 'Elektronikschloss', group: 'Schloss', when: [{ c: 'schloss', in: ['code', 'rfid'] }, { c: 'front', notIn: ['offen'] }], qty: 1, keys: ['schloss'], rows: [
      { v: { schloss: 'code' }, sap: '', shop: '', text: 'Zahlenkombinationsschloss QLEO.Code statt Zylinderschloss', price: null },
      { v: { schloss: 'rfid' }, sap: '', shop: '', text: 'RFID-Schloss QLEO.RFID statt Zylinderschloss', price: null }] },
  ];
  return {
    schema: 1, id: 'fs-serie', name: 'Werkstattschrank FS', family: 'betrieb', category: 'Werkstatt- & Materialschränke', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Baukasten aus 2 Höhen, 3 Breiten, 3 Tiefen – als Regal, Vollblech- oder Sichtfensterschrank, auch für Schwerlast',
    description: 'Die FS-Serie ist ein Baukastensystem: Gehäuse in zwei Höhen, drei Breiten und drei Tiefen, als Regalschrank oder Flügeltürenschrank mit Vollblech- oder Sichtfenstertüren in sechs Farbvarianten. Fachböden im Raster 26,5 mm, Lüftungslöcher im Sockel, 25 mm Bodenausgleich, Schränke seitlich verbindbar, 30 Jahre Garantie.',
    facts: [{ label: 'Höhen', value: '1.105 / 1.950 mm' }, { label: 'Breiten', value: '545 / 1.055 / 1.343 mm' }, { label: 'Tiefen', value: '420 / 520 / 620 mm' }, { label: 'Fachböden', value: '50–200 kg' }, { label: 'Garantie', value: '30 Jahre' }],
    dataStatus: 'katalog', sources: [SRC_MEDIA, SRC_SHOP], images: [], groups, characteristics: chars, rules, positions,
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'FS', typeKeyPrefix: '', typeKeyOrder: ['modell', 'breite', 'tiefe', 'hoehe', 'front', 'farbe'] },
    model: { type: 'builder', builder: 'cabinet', params: { width: '{breite}', height: '{hoehe}', depth: '{tiefe}', bodyColor: '{farbe.korpus}', frontColor: '{farbe.front}', front: '{front.model}', doorStyle: 'inset', handle: 'drehmuschel', lock: '{schloss.lock}', base: 'sockel-lueftung',
      shelves: '{hoehe.fb} + {zusatzboeden}', shelfType: '{modell.boden}', drawers: '{schubladen.n} * {schubladenanzahl}', drawerType: '{schubladen.type}', pullout: '{tablar.model}', perforatedDoors: '{lochraster}', hangingRail: '{kleiderstange}', contents: '{inhalt.model}', nameplate: true } },
    presets: [
      { id: 'werkzeug', name: 'Werkzeugschrank Instandhaltung', description: '1.055 × 520 × 1.950 mm, Vollblech lichtgrau/anthrazit, 2 Schubladen FS, Lochraster an den Türen.', values: { modell: 'werkstatt', tiefe: '520', hoehe: '1950', breite: '1055', front: 'vollblech', farbe: '120', schubladen: 'fs100', schubladenanzahl: 2, lochraster: 'ja', inhalt: 'werkzeug' } },
      { id: 'putz', name: 'Putzmittelschrank', description: '1.055 mm, Orgaset, Gerätehalterleiste, Abfallsammler.', values: { modell: 'werkstatt', tiefe: '520', hoehe: '1950', breite: '1055', front: 'vollblech', farbe: '020', orgaset: 'ja', geraetehalter: 'ja', abfall: 'ja', inhalt: 'material' } },
      { id: 'sicht', name: 'Sichtfensterschrank', description: '1.343 × 520 × 1.950 mm, weißalu/enzianblau, 2 Zusatzböden.', values: { modell: 'werkstatt', tiefe: '520', hoehe: '1950', breite: '1343', front: 'sichtfenster', farbe: '211', zusatzboeden: 2, inhalt: 'material' } },
      { id: 'schwer', name: 'Schwerlastschrank', description: '1.055 × 620 × 1.950 mm, 4 Fachböden à 200 kg.', values: { modell: 'schwerlast', tiefe: '620', hoehe: '1950', breite: '1055', front: 'vollblech', farbe: '210', inhalt: 'material' } },
      { id: 'regal', name: 'Regalschrank niedrig', description: '1.055 × 420 × 1.105 mm, offen.', values: { modell: 'werkstatt', tiefe: '420', hoehe: '1105', breite: '1055', front: 'offen', farbe: '020', inhalt: 'ordner' } },
    ],
    _sort: 20,
  };
}

/* =====================================================================
   3) Material-, Magazin- und Mehrzweckschrank FS
   ===================================================================== */
function fsMaterial() {
  const V = [
    { id: 'material-6', name: 'Materialschrank 545: 2 Fachböden + 6 Schübe', code: 'M6', w: 545, fb: 2, schub: 6, mtw: false, loch: false, lochTuer: false, kaesten: 0, shop: '40288', sas: '', sicht: true, description: 'B 545 mm, 2 Fachböden 50 kg, 6 Schubladen (EcoSchub).' },
    { id: 'material-12', name: 'Materialschrank 1.055: 4 Fachböden + 12 Schübe', code: 'M12', w: 1055, fb: 4, schub: 12, mtw: true, loch: false, lochTuer: false, kaesten: 0, shop: '40290', sas: '', sicht: true, description: 'B 1.055 mm mit Mitteltrennwand, 4 Fachböden, 12 Schubladen.' },
    { id: 'mehrzweck-545', name: 'Mehrzweckschrank 545: 2 Fachböden', code: 'MZ5', w: 545, fb: 2, schub: 0, mtw: false, loch: false, lochTuer: false, kaesten: 0, shop: '40284', sas: '', sicht: true, description: 'Basis für Garderoben- und Putzmittelschränke – mit Orgaset, Kleiderstange und Gerätehalter erweiterbar.' },
    { id: 'mehrzweck-1055', name: 'Mehrzweckschrank 1.055: 4 Fachböden + Mitteltrennwand', code: 'MZ10', w: 1055, fb: 4, schub: 0, mtw: true, loch: false, lochTuer: false, kaesten: 0, shop: '40286', sas: '', sicht: true, description: 'Mit Mitteltrennwand: links Fachböden, rechts Platz für Kleiderstange oder Reinigungsgeräte.' },
    { id: 'magazin-10', name: 'Magazinschrank: 10 Fachböden', code: 'MG10', w: 1055, fb: 10, schub: 0, mtw: true, loch: true, lochTuer: false, kaesten: 0, shop: '40292', sas: '845600772', sicht: false, description: '10 Fachböden 50/100 kg, Lochrasterwände an Rück- und Seitenwänden.' },
    { id: 'magazin-kaesten', name: 'Magazinschrank mit Sichtlagerkästen', code: 'MGK', w: 1055, fb: 10, schub: 0, mtw: true, loch: true, lochTuer: false, kaesten: 48, shop: '40391', sas: '', sicht: false, description: '10 Fachböden mit Sichtlagerkästen (Stücklistenartikel).' },
    { id: 'material-loch-3', name: 'Materialschrank: Lochrasterwände + 3 Fachböden', code: 'ML3', w: 1055, fb: 3, schub: 0, mtw: false, loch: true, lochTuer: true, kaesten: 0, shop: '40294', sas: '', sicht: false, description: '3 Fachböden 100 kg, Lochrasterwandset an Rückwand und Türinnenseiten.' },
    { id: 'material-loch-2s', name: 'Materialschrank: Lochrasterwände + 2 Schübe + 2 Fachböden', code: 'ML2S', w: 1055, fb: 2, schub: 2, mtw: false, loch: true, lochTuer: true, kaesten: 0, shop: '40293', sas: '', sicht: false, description: '2 Fachböden 100 kg, 2 Schubladen, Lochrasterwandset.' },
  ];
  const rows = [];
  for (const v of V) for (const fr of ['vollblech', 'sichtfenster']) {
    if (fr === 'sichtfenster' && !v.sicht) continue;
    for (const col of COL6) {
      const shopId = fr === 'vollblech' ? v.shop + col.shop : '';
      rows.push({ v: { variante: v.id, front: fr, farbe: col.id }, sap: v.sas && fr === 'vollblech' ? v.sas + col.sap : '', shop: shopId, text: `${v.name.split(':')[0]} FS ${v.w}x520x1950 ${FRONT_TXT[fr]} ${col.name}`, price: shopId ? price(shopId) : null });
    }
  }
  const chars = [
    { id: 'variante', name: 'Schranktyp', group: 'modell', type: 'choice', display: 'cards', default: 'material-12', sapName: 'FS_VARIANTE', values: V.map(v => ({ id: v.id, name: v.name, code: v.code, w: v.w, fb: v.fb, schub: v.schub, mtw: v.mtw ? 'ja' : 'nein', loch: v.loch ? 'ja' : 'nein', lochTuer: v.lochTuer ? 'ja' : 'nein', kaesten: v.kaesten, description: v.description })) },
    { id: 'front', name: 'Türen', group: 'farbe', type: 'choice', display: 'cards', default: 'vollblech', values: [
      { id: 'vollblech', name: 'Vollblech', code: 'VB', model: 'doors' }, { id: 'sichtfenster', name: 'mit Sichtfenster', code: 'SF', model: 'window', description: 'Nicht für Magazin- und Lochraster-Schränke.' }] },
    { id: 'farbe', name: 'Farbe Korpus / Türen', group: 'farbe', type: 'choice', display: 'swatches', default: '023', sapName: 'FS_FARBE', values: COL6.map(c => ({ ...c })) },
    { id: 'schloss', name: 'Schließsystem', group: 'sicherheit', type: 'choice', display: 'cards', default: 'zylinder', values: [
      { id: 'zylinder', name: 'Drehmuschelgriff mit Zylinderschloss', code: '', lock: 'zylinder' }, { id: 'code', name: 'Zahlenschloss QLEO.Code', code: 'QC', lock: 'code' }, { id: 'rfid', name: 'RFID-Schloss QLEO.RFID', code: 'QR', lock: 'rfid' }] },
    { ...yn('kleiderstange', 'Kleiderstange (mit Orgaset)', 'einrichtung', { code: 'KS' }), help: 'Für Garderobenschränke: Orgaset und Kleiderstange mit 3 Haken.' },
    { ...yn('geraetehalter', 'Gerätehalterleiste (4 Halter)', 'einrichtung', { code: 'GH' }) },
    { ...yn('abfall', 'Abfallsammler', 'einrichtung', { code: 'AS' }) },
    { id: 'inhalt', name: 'Beispiel-Inhalt in der Ansicht', group: 'einrichtung', type: 'choice', display: 'buttons', scene: true, affectsNumber: false, default: 'werkzeug', values: [{ id: 'leer', name: 'leer', model: 'none' }, { id: 'werkzeug', name: 'Werkzeug', model: 'werkzeug' }, { id: 'material', name: 'Material', model: 'material' }, { id: 'putz', name: 'Reinigung', model: 'putz' }, { id: 'kleidung', name: 'Kleidung', model: 'kleidung' }] },
  ];
  chars.forEach(c => { if (c.code === undefined) delete c.code; });
  return {
    schema: 1, id: 'fs-material', name: 'Material- & Magazinschrank FS', family: 'betrieb', category: 'Werkstatt- & Materialschränke', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Fertig eingerichtete FS-Schränke: Schubladen, Lochrasterwände, Magazin- und Mehrzweckausstattung',
    description: 'Vorkonfigurierte Schränke der FS-Serie (B × T × H 545/1.055 × 520 × 1.950 mm) mit Schubladen, Mitteltrennwand, Lochrasterwänden oder als Magazinschrank mit 10 Fachböden. Mehrzweckschränke lassen sich mit Orgaset, Kleiderstange, Gerätehalterleiste und Abfallsammler zum Garderoben- oder Putzmittelschrank ausbauen.',
    facts: [{ label: 'Maße', value: '545 / 1.055 × 520 × 1.950 mm' }, { label: 'Farben', value: '6 Farbvarianten' }, { label: 'Raster', value: '26,5 mm' }, { label: 'Garantie', value: '30 Jahre' }],
    dataStatus: 'katalog', sources: [SRC_MEDIA, SRC_SHOP], images: [],
    groups: [{ id: 'modell', name: 'Schranktyp' }, { id: 'farbe', name: 'Türen & Farbe' }, { id: 'einrichtung', name: 'Einrichtung' }, { id: 'sicherheit', name: 'Schloss' }],
    characteristics: chars,
    rules: [
      { message: 'Magazin- und Lochraster-Schränke gibt es nur mit Vollblechtüren.', when: [{ c: 'variante', in: ['magazin-10', 'magazin-kaesten', 'material-loch-3', 'material-loch-2s'] }], then: { c: 'front', only: ['vollblech'] } },
      { message: 'Kleiderstange, Gerätehalterleiste und Abfallsammler sind für die Mehrzweckschränke gedacht.', when: [{ c: 'variante', notIn: ['mehrzweck-545', 'mehrzweck-1055'] }], then: [{ c: 'kleiderstange', only: ['nein'] }, { c: 'geraetehalter', only: ['nein'] }, { c: 'abfall', only: ['nein'] }] },
    ],
    positions: [
      { id: 'schrank', role: 'main', name: 'Schrank FS', group: 'Schrank', qty: 1, keys: ['variante', 'front', 'farbe'], rows, restrict: true },
      { id: 'orgaset', name: 'Orgaset', group: 'Einrichtung', when: [{ c: 'kleiderstange', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: '', shop: '403850', text: 'x.5.x Orgaset FS', price: price('403850') }] },
      { id: 'kleiderstange', name: 'Kleiderstange', group: 'Einrichtung', when: [{ c: 'kleiderstange', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: '', shop: '403855', text: 'x.5.05 Kleiderstange FS (3 Haken)', price: price('403855') }] },
      { id: 'geraetehalter', name: 'Gerätehalterleiste', group: 'Einrichtung', when: [{ c: 'geraetehalter', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: '', shop: '403856', text: 'x.5.x Gerätehalterleiste', price: price('403856') }] },
      { id: 'abfall', name: 'Abfallsammler', group: 'Einrichtung', when: [{ c: 'abfall', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: '', shop: '403865', text: 'Abfallsammler', price: price('403865') }] },
      { id: 'schloss', name: 'Elektronikschloss', group: 'Schloss', when: [{ c: 'schloss', in: ['code', 'rfid'] }], qty: 1, keys: ['schloss'], rows: [{ v: { schloss: 'code' }, sap: '', shop: '', text: 'Zahlenkombinationsschloss QLEO.Code statt Zylinderschloss', price: null }, { v: { schloss: 'rfid' }, sap: '', shop: '', text: 'RFID-Schloss QLEO.RFID statt Zylinderschloss', price: null }] },
    ],
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'FSM' },
    model: { type: 'builder', builder: 'cabinet', params: { width: '{variante.w}', height: 1950, depth: 520, bodyColor: '{farbe.korpus}', frontColor: '{farbe.front}', front: '{front.model}', doorStyle: 'inset', handle: 'drehmuschel', lock: '{schloss.lock}', base: 'sockel-lueftung',
      shelves: '{variante.fb}', shelfType: 'verzinkt', drawers: '{variante.schub}', drawerType: 'ecoschub', divider: '{variante.mtw}', perforatedBack: '{variante.loch}', perforatedDoors: '{variante.lochTuer}', bins: '{variante.kaesten}', hangingRail: '{kleiderstange}', contents: '{inhalt.model}', nameplate: true } },
    presets: [
      { id: 'garderobe', name: 'Garderobenschrank', description: 'Mehrzweckschrank 1.055 mit Kleiderstange.', values: { variante: 'mehrzweck-1055', front: 'vollblech', farbe: '020', kleiderstange: 'ja', inhalt: 'kleidung' } },
      { id: 'putz', name: 'Putzmittelschrank', description: 'Mehrzweckschrank 1.055 mit Gerätehalterleiste und Abfallsammler.', values: { variante: 'mehrzweck-1055', front: 'vollblech', farbe: '023', geraetehalter: 'ja', abfall: 'ja', inhalt: 'putz' } },
      { id: 'magazin', name: 'Magazinschrank', description: '10 Fachböden mit Lochrasterwänden.', values: { variante: 'magazin-10', front: 'vollblech', farbe: '211', inhalt: 'material' } },
    ],
    _sort: 30,
  };
}

/* =====================================================================
   4) MS-Serie Betrieb – Flügeltüren-, Regal-, Schwerlast- und Großraumschränke
   ===================================================================== */
function msBetrieb() {
  // [typ, tiefe, höhe, breite, sas9, shop5|[lichtgrau,weißalu], farben]
  const C = [];
  const add = (typ, t, h, b, sas, shopRef, cols = 'six') => C.push({ typ, t, h, b, sas, shopRef, cols });
  [[1215, ['842121001', '44030'], ['842122001', '44031'], ['842123001', '44032']], [1585, ['842141001', '40309'], ['842142001', '40310'], ['842143001', '40311']], [1935, ['842131001', ['440141', '194067']], ['842132001', ['194068', '194069']], ['842153001', ['194070', '194071']]]]
    .forEach(([h, ...per]) => per.forEach(([sas, s], i) => add('fluegeltuer', 400, h, [800, 950, 1200][i], sas, s)));
  [[1215, ['842221001', '40640'], ['842222001', '40718'], ['842223001', '40719']], [1585, ['842241001', '40720'], ['842242001', '40721'], ['842243001', '40722']], [1935, ['842231001', '40300'], ['842232001', '40301'], ['842233001', '40302']]]
    .forEach(([h, ...per]) => per.forEach(([sas, s], i) => add('regal', 400, h, [800, 950, 1200][i], sas, s, 'two')));
  [['842151001', '40306'], ['842152001', '40307'], ['842153001', '40308']].forEach(([sas, s], i) => add('aufsatzschrank', 400, 800, [800, 950, 1200][i], sas, s));
  [['842251001', '40637'], ['842252001', '40638'], ['842253001', '40639']].forEach(([sas, s], i) => add('aufsatzregal', 400, 800, [800, 950, 1200][i], sas, s, 'two'));
  add('schwerlast', 500, 1935, 950, '842132102', '44022'); add('schwerlast', 500, 1935, 1200, '842133102', '44024'); add('schwerlast', 600, 1935, 950, '842132202', '44023');
  add('grossraum', 500, 1935, 950, '842132101', '40313'); add('grossraum', 500, 1935, 1200, '842133101', '40314'); add('grossraum', 600, 1935, 950, '842132101', '44023');
  add('grossraum-regal', 500, 1935, 950, '842231010', '40723', 'two'); add('grossraum-regal', 500, 1935, 1200, '842233101', '40254', 'two'); add('grossraum-regal', 600, 1935, 950, '842232201', '40263', 'two');
  add('lager', 400, 1935, 950, '842152001', '40315');
  const TYP = {
    fluegeltuer: { name: 'Flügeltürenschrank', code: 'FT', front: 'doors', fb: { 800: 2, 1215: 2, 1585: 3, 1935: 4 }, boden: 'verzinkt', desc: 'Innenliegende Türen, 110°, Drehmuschelgriff mit Zylinderschloss, Fachböden 50 kg im Raster 25 mm.' },
    regal: { name: 'Offenes Regal', code: 'R', front: 'open', boden: 'verzinkt', desc: 'Offener Regalschrank, Fachböden 50 kg.' },
    aufsatzschrank: { name: 'Aufsatzschrank (H 800)', code: 'AFT', front: 'doors', boden: 'verzinkt', desc: 'Zum Aufsetzen auf Schränke der Höhe 1.215 mm.' },
    aufsatzregal: { name: 'Aufsatzregal (H 800)', code: 'AR', front: 'open', boden: 'verzinkt', desc: 'Offener Aufsatz, 1 Fachboden.' },
    schwerlast: { name: 'Schwerlastschrank', code: 'SL', front: 'doors', boden: 'profiliert', desc: '4 Fachböden mit 100 kg (T 500) bzw. 50 kg (T 600).' },
    grossraum: { name: 'Großraumschrank', code: 'GR', front: 'doors', boden: 'verzinkt', desc: 'Tiefe 500/600 mm für sperriges Material, 4 Fachböden 50 kg.' },
    'grossraum-regal': { name: 'Großraum-Regal', code: 'GRR', front: 'open', boden: 'verzinkt', desc: 'Offen, Tiefe 500/600 mm, 4 Fachböden.' },
    lager: { name: 'Lagerschrank 6 Fachböden', code: 'LS6', front: 'doors', boden: 'verzinkt', desc: 'B 950 × T 400 × H 1.935 mm mit 6 Fachböden – auf Wunsch mit Sichtlagerkästen.' },
  };
  const FB = (typ, h) => typ === 'lager' ? 6 : h === 800 ? 1 : h === 1215 ? 2 : h === 1585 ? 3 : 4;
  const rows = [];
  for (const c of C) for (const col of (c.cols === 'two' ? COL2 : COL6)) {
    const shopId = Array.isArray(c.shopRef) ? (col.id === '020' ? c.shopRef[0] : col.id === '023' ? c.shopRef[1] : '') : c.shopRef + col.shop;
    let pr = shopId ? price(shopId) : null;
    if (pr === null) {   // Abgleich über Maße und Farben (z. B. MS-i 12408 = 44030X)
      const m = shop.items.find(x => /MS-i /.test(x.name) && ((c.front === 'open') === /regal/i.test(x.name)) && x.tech['Breite [mm]'] === String(c.b) && Math.abs(Number(x.tech['Höhe [mm]']) - c.h) <= 12 && x.tech['Tiefe [mm]'] === String(c.t) && (x.tech['Farbe Korpus'] || x.tech['Farbe'] || '').includes(col.korpus) && (!x.tech['Farbe Tür'] || x.tech['Farbe Tür'].includes(col.front)));
      if (m) pr = m.price;
    }
    rows.push({ v: { typ: c.typ, tiefe: String(c.t), hoehe: String(c.h), breite: String(c.b), farbe: col.id }, sap: c.sas + col.sap, shop: shopId || '', text: `MS ${TYP[c.typ].name} ${c.b}x${c.t}x${c.h} ${col.name}`, price: pr });
  }
  return {
    schema: 1, id: 'ms-betrieb', name: 'Stahlschrank MS (Betrieb)', family: 'betrieb', category: 'Werkstatt- & Materialschränke', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Flügeltüren-, Regal-, Schwerlast-, Großraum- und Lagerschränke – verbindbar zu ganzen Schrankwänden',
    description: 'Die MS-Serie bietet Regalschränke und Flügeltürenschränke in verschiedenen Höhen, Breiten und Tiefen für Werkstatt, Lager und Betrieb. Robuste Stahlkonstruktion, innenliegende Türen mit 110°, dämpfende Gummipuffer, Drehmuschelgriff mit Zylinderschloss, Rasterleisten für Fachböden, seitlich verbindbar.',
    facts: [{ label: 'Höhen', value: '800 / 1.215 / 1.585 / 1.935 mm' }, { label: 'Breiten', value: '800 / 950 / 1.200 mm' }, { label: 'Tiefen', value: '400 / 500 / 600 mm' }, { label: 'Farben', value: 'bis zu 6 Varianten' }],
    dataStatus: 'katalog', sources: [SRC_MEDIA, SRC_SHOP], images: [],
    groups: [{ id: 'modell', name: 'Schranktyp' }, { id: 'masse', name: 'Maße' }, { id: 'farbe', name: 'Farbe' }, { id: 'einrichtung', name: 'Einrichtung' }],
    characteristics: [
      { id: 'typ', name: 'Schranktyp', group: 'modell', type: 'choice', display: 'cards', default: 'fluegeltuer', sapName: 'MS_TYP', values: Object.entries(TYP).map(([id, t]) => ({ id, name: t.name, code: t.code, front: t.front, boden: t.boden, description: t.desc })) },
      { id: 'tiefe', name: 'Tiefe', group: 'masse', type: 'choice', display: 'buttons', default: '400', values: [mmv(400), mmv(500), mmv(600)] },
      { id: 'hoehe', name: 'Höhe', group: 'masse', type: 'choice', display: 'buttons', default: '1215', values: [mmv(800, { name: '800 mm (Aufsatz)' }), mmv(1215, { name: '1.215 mm · 3 OH' }), mmv(1585, { name: '1.585 mm · 4 OH' }), mmv(1935, { name: '1.935 mm · 5 OH' })] },
      { id: 'breite', name: 'Breite', group: 'masse', type: 'choice', display: 'buttons', default: '950', values: [mmv(800), mmv(950), mmv(1200)] },
      { id: 'farbe', name: 'Farbe Korpus / Türen', group: 'farbe', type: 'choice', display: 'swatches', default: '020', values: COL6.map(c => ({ ...c })) },
      { id: 'zusatzboeden', name: 'Zusätzliche Fachböden', group: 'einrichtung', type: 'quantity', display: 'stepper', min: 0, max: 6, step: 1, default: 0, code: 'ZFB' },
      { id: 'kaesten', name: 'Sichtlagerkästen (Lagerschrank)', group: 'einrichtung', type: 'choice', display: 'buttons', default: '0', showIf: [{ c: 'typ', in: ['lager'] }], neutral: '0', values: [{ id: '0', name: 'ohne', code: '' }, { id: '12', name: '12 Kästen', code: 'K12', shop: '44078' }, { id: '20', name: '20 Kästen', code: 'K20', shop: '44079' }, { id: '24', name: '24 Kästen', code: 'K24', shop: '44080' }] },
      { id: 'inhalt', name: 'Beispiel-Inhalt in der Ansicht', group: 'einrichtung', type: 'choice', display: 'buttons', scene: true, affectsNumber: false, default: 'material', values: [{ id: 'leer', name: 'leer', model: 'none' }, { id: 'material', name: 'Material', model: 'material' }, { id: 'ordner', name: 'Ordner', model: 'ordner' }, { id: 'werkzeug', name: 'Werkzeug', model: 'werkzeug' }] },
    ],
    rules: [{ message: 'Offene Regale gibt es in Lichtgrau oder Weißaluminium.', when: [{ c: 'typ', in: ['regal', 'aufsatzregal', 'grossraum-regal'] }], then: { c: 'farbe', only: ['020', '023'] } }],
    positions: [
      { id: 'schrank', role: 'main', name: 'Schrank MS', group: 'Schrank', qty: 1, keys: ['typ', 'tiefe', 'hoehe', 'breite', 'farbe'], rows, restrict: true },
      { id: 'zusatzboden', name: 'Zusatzboden MS', group: 'Einrichtung', when: [{ c: 'zusatzboeden', min: 1 }], qty: '{zusatzboeden}', keys: ['tiefe', 'breite', 'typ'], rows: [
        { v: { tiefe: '400', breite: '800' }, sap: '', shop: '20439', text: 'Zusatzboden MS 50 kg vz, B 800, T 400', price: price('20439') },
        { v: { tiefe: '400', breite: '950' }, sap: '', shop: '22618', text: 'Zusatzboden MS 50 kg vz, B 950, T 400', price: price('22618') },
        { v: { tiefe: '400', breite: '1200' }, sap: '', shop: '20491', text: 'Zusatzboden MS 50 kg vz, B 1200, T 400', price: price('20491') },
        { v: { tiefe: '500', breite: '950', typ: ['grossraum', 'grossraum-regal'] }, sap: '', shop: '22619', text: 'Zusatzboden MS 50 kg vz, B 950, T 500', price: price('22619') },
        { v: { tiefe: '500', breite: '1200', typ: ['grossraum', 'grossraum-regal'] }, sap: '', shop: '20492', text: 'Zusatzboden MS 50 kg vz, B 1200, T 500', price: price('20492') },
        { v: { tiefe: '600', breite: '950', typ: ['grossraum', 'grossraum-regal'] }, sap: '', shop: '22565', text: 'Fachboden MS 50 kg vz, B 950, T 600', price: price('22565') },
        { v: { tiefe: '500', breite: '950', typ: 'schwerlast' }, sap: '', shop: '22566', text: 'Fachboden MS 100 kg vz, B 950, T 500', price: price('22566') },
        { v: { tiefe: '500', breite: '1200', typ: 'schwerlast' }, sap: '', shop: '22568', text: 'Fachboden MS 100 kg vz, B 1200, T 500', price: price('22568') },
        { v: { tiefe: '600', breite: '950', typ: 'schwerlast' }, sap: '', shop: '22567', text: 'Fachboden MS 100 kg vz, B 950, T 600', price: price('22567') }] },
      { id: 'kaesten', name: 'Ausstattung Sichtlagerkästen', group: 'Einrichtung', when: [{ c: 'typ', in: ['lager'] }, { c: 'kaesten', notIn: ['0'] }], qty: 1, keys: ['kaesten'], rows: [
        { v: { kaesten: '12' }, sap: '', shop: '44078', text: 'Lagerschrank-Ausstattung 12 Sichtlagerkästen (Shop-Set)', price: null },
        { v: { kaesten: '20' }, sap: '', shop: '44079', text: 'Lagerschrank-Ausstattung 20 Sichtlagerkästen (Shop-Set)', price: null },
        { v: { kaesten: '24' }, sap: '', shop: '44080', text: 'Lagerschrank-Ausstattung 24 Sichtlagerkästen (Shop-Set)', price: null }] },
    ],
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY} (wo verfügbar)` },
    numbering: { prefix: 'MS' },
    model: { type: 'builder', builder: 'cabinet', params: { width: '{breite}', height: '{hoehe}', depth: '{tiefe}', bodyColor: '{farbe.korpus}', frontColor: '{farbe.front}', front: '{typ.front}', doorStyle: 'inset', handle: 'drehmuschel', lock: 'zylinder', base: 'sockel',
      shelves: '{hoehe.fb} + {zusatzboeden}', shelfType: '{typ.boden}', bins: '{kaesten}', contents: '{inhalt.model}', nameplate: true } },
    presets: [
      { id: 'ft', name: 'Flügeltürenschrank 950', description: '950 × 400 × 1.935 mm, lichtgrau/enzianblau.', values: { typ: 'fluegeltuer', tiefe: '400', hoehe: '1935', breite: '950', farbe: '111' } },
      { id: 'sl', name: 'Schwerlastschrank', description: '1.200 × 500 × 1.935 mm, 4 Fachböden 100 kg.', values: { typ: 'schwerlast', tiefe: '500', hoehe: '1935', breite: '1200', farbe: '120' } },
      { id: 'lager', name: 'Lagerschrank mit Kästen', description: '950 × 400 × 1.935 mm, 6 Fachböden, 20 Sichtlagerkästen.', values: { typ: 'lager', tiefe: '400', hoehe: '1935', breite: '950', farbe: '020', kaesten: '20', inhalt: 'leer' } },
    ],
    _sort: 40,
  };
}
// Fachböden je Höhe für MS
function addFbAttr(def) { const h = def.characteristics.find(c => c.id === 'hoehe'); h.values.forEach(v => { v.fb = { '800': 1, '1215': 2, '1225': 2, '1585': 3, '1935': 4 }[v.id] ?? 4; }); return def; }

/* =====================================================================
   5) MS-Serie Büro (iCONOMY) – Büroregale, Büroschränke, Schiebe- und Rollladenschränke
   ===================================================================== */
function msBuero() {
  const R = [];
  const add = (typ, h, b, sas, shopL, shopW) => R.push({ typ, h, b, sas, shopL, shopW });
  [[1225, ['843221001', '194006', '194007'], ['843222001', '194008', '194009'], ['843223001', '194010', '194011']], [1585, ['843241001', '402951', '402479'], ['843242001', '403331', '403339'], ['843243001', '403781', '403789']], [1935, ['843231001', '194012', '194013'], ['843232001', '194014', '194015'], ['843233001', '194016', '194017']]]
    .forEach(([h, ...per]) => per.forEach(([sas, l, w], i) => add('regal', h, [800, 950, 1200][i], sas, l, w)));
  [['843251001', '402581', '400239'], ['843252001', '402851', '400249'], ['843253001', '402891', '400259']].forEach(([sas, l, w], i) => add('aufsatzregal', 800, [800, 950, 1200][i], sas, l, w));
  [[1225, ['843121001', '194024', '194025'], ['843122001', '194026', '194027'], ['843123001', '194028', '194029']], [1585, ['843141001', '193993', '193994'], ['843142001', '193995', '193996'], ['843143001', '193997', '193998']], [1935, ['843131001', '194030', '194031'], ['843132001', '194032', '194033'], ['843133001', '194034', '194035']]]
    .forEach(([h, ...per]) => per.forEach(([sas, l, w], i) => add('tuer-innen', h, [800, 950, 1200][i], sas, l, w)));
  [['843151001', '193987', '193988'], ['8431520010', '193989', '193990'], ['843153001', '193991', '193992']].forEach(([sas, l, w], i) => add('aufsatzschrank', 800, [800, 950, 1200][i], sas, l, w));
  [[1225, ['843121000', '402481', '402489'], ['843122000', '402491', '402499'], ['843123000', '402501', '402509']], [1935, ['843131000', '402511', '402519'], ['843132000', '402521', '402529'], ['843133000', '402531', '402539']]]
    .forEach(([h, ...per]) => per.forEach(([sas, l, w], i) => add('tuer-auf', h, [800, 950, 1200][i], sas, l, w)));
  add('schiebetuer', 1225, 1200, '842423001', '194048', '194049'); add('schiebetuer', 1935, 1200, '', '194050', '194051');
  add('rollladen', 1225, 1200, '842423001', '194054', '194055'); add('rollladen', 1935, 1200, '842433001', '194056', '194057');
  const TYP = {
    regal: { name: 'Büroregal', code: 'BR', front: 'open', style: 'inset', handle: 'drehmuschel', desc: 'Offen, verzinkte Fachböden 50 kg.' },
    'tuer-innen': { name: 'Büroschrank, Türen innenliegend', code: 'BS', front: 'doors', style: 'inset', handle: 'drehmuschel', desc: 'Flügeltüren innenliegend, Drehmuschelgriff mit Zylinderschloss.' },
    'tuer-auf': { name: 'Büroschrank, Türen aufliegend', code: 'BSA', front: 'doors', style: 'overlay', handle: 'buegel', desc: 'Aufliegende Türen mit Bügelgriffen, Sockelblende – wohnliche Büro-Optik.' },
    aufsatzregal: { name: 'Aufsatzregal (H 800)', code: 'AR', front: 'open', style: 'inset', handle: 'drehmuschel', desc: '1 Fachboden, zum Aufsetzen auf 1.225-mm-Schränke.' },
    aufsatzschrank: { name: 'Aufsatzschrank (H 800)', code: 'AS', front: 'doors', style: 'inset', handle: 'drehmuschel', desc: 'Türen einliegend, 1 Fachboden.' },
    schiebetuer: { name: 'Schiebetürenschrank', code: 'ST', front: 'sliding', style: 'inset', handle: 'drehmuschel', desc: 'Platzsparend: Schiebetüren, Breite 1.200 mm.' },
    rollladen: { name: 'Querrollladenschrank', code: 'RL', front: 'roller', style: 'inset', handle: 'drehmuschel', desc: 'Querrollladen, Breite 1.200 mm.' },
  };
  const rows = [];
  for (const r of R) for (const col of COL2) {
    const shopId = col.id === '020' ? r.shopL : r.shopW;
    rows.push({ v: { typ: r.typ, hoehe: String(r.h), breite: String(r.b), farbe: col.id }, sap: r.sas ? r.sas + col.sap : '', shop: shopId, text: `MS ${TYP[r.typ].name} ${r.b}x400x${r.h} ${col.id === '020' ? 'lichtgrau' : 'weißaluminium'}`, price: price(shopId) });
  }
  return addFbAttr({
    schema: 1, id: 'ms-buero', name: 'Büroschrank & Regal MS', family: 'buero', category: 'Büroschränke & Regale', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Büroregale, Flügeltür-, Schiebetür- und Rollladenschränke aus Stahl – in Lichtgrau oder Weißaluminium',
    description: 'Die Büroeinrichtung der MS-Serie verbindet langlebige Stahlqualität mit einer klaren Formensprache: Büroregale, Büroschränke mit innen- oder aufliegenden Türen, Aufsatzregale und -schränke sowie Schiebetüren- und Rollladenschränke. Ordnerhöhen 2 bis 5, Tiefe 400 mm.',
    facts: [{ label: 'Höhen', value: '800 / 1.225 / 1.585 / 1.935 mm' }, { label: 'Breiten', value: '800 / 950 / 1.200 mm' }, { label: 'Tiefe', value: '400 mm' }, { label: 'Farben', value: 'Lichtgrau, Weißaluminium' }],
    dataStatus: 'katalog', sources: [SRC_MEDIA, SRC_SHOP], images: [],
    groups: [{ id: 'modell', name: 'Schranktyp' }, { id: 'masse', name: 'Maße' }, { id: 'farbe', name: 'Farbe' }, { id: 'einrichtung', name: 'Einrichtung' }],
    characteristics: [
      { id: 'typ', name: 'Schranktyp', group: 'modell', type: 'choice', display: 'cards', default: 'tuer-innen', values: Object.entries(TYP).map(([id, t]) => ({ id, name: t.name, code: t.code, front: t.front, style: t.style, handle: t.handle, description: t.desc })) },
      { id: 'hoehe', name: 'Höhe', group: 'masse', type: 'choice', display: 'buttons', default: '1225', values: [mmv(800, { name: '800 mm · Aufsatz' }), mmv(1225, { name: '1.225 mm · 3 OH' }), mmv(1585, { name: '1.585 mm · 4 OH' }), mmv(1935, { name: '1.935 mm · 5 OH' })] },
      { id: 'breite', name: 'Breite', group: 'masse', type: 'choice', display: 'buttons', default: '950', values: [mmv(800), mmv(950), mmv(1200)] },
      { id: 'farbe', name: 'Farbe', group: 'farbe', type: 'choice', display: 'swatches', default: '020', values: COL2.map(c => ({ ...c, name: c.id === '020' ? 'Lichtgrau RAL 7035' : 'Weißaluminium RAL 9006' })) },
      { id: 'zusatzboeden', name: 'Zusätzliche Fachböden', group: 'einrichtung', type: 'quantity', display: 'stepper', min: 0, max: 4, step: 1, default: 0, code: 'ZFB' },
      { ...yn('haengerahmen', 'Hängerahmen für Hängemappen', 'einrichtung', { code: 'HR' }), help: 'Für Breite 950 und 1.200 mm.' },
      { id: 'inhalt', name: 'Beispiel-Inhalt in der Ansicht', group: 'einrichtung', type: 'choice', display: 'buttons', scene: true, affectsNumber: false, default: 'ordner', values: [{ id: 'leer', name: 'leer', model: 'none' }, { id: 'ordner', name: 'Ordner', model: 'ordner' }, { id: 'material', name: 'Kartons', model: 'material' }] },
    ],
    rules: [{ message: 'Hängerahmen gibt es für 950 und 1.200 mm Breite.', when: [{ c: 'breite', in: ['800'] }], then: { c: 'haengerahmen', only: ['nein'] } }],
    positions: [
      { id: 'schrank', role: 'main', name: 'Büroschrank MS', group: 'Schrank', qty: 1, keys: ['typ', 'hoehe', 'breite', 'farbe'], rows, restrict: true },
      { id: 'zusatzboden', name: 'Fachboden', group: 'Einrichtung', when: [{ c: 'zusatzboeden', min: 1 }], qty: '{zusatzboeden}', keys: ['typ', 'breite', 'farbe'], rows: [
        ...[['800', '20325', '194168'], ['950', '20341', '194169'], ['1200', '20490', '194170']].flatMap(([b, l, w]) => [{ v: { typ: ['regal', 'tuer-innen', 'tuer-auf', 'aufsatzregal', 'aufsatzschrank'], breite: b, farbe: '020' }, sap: '', shop: l, text: `Fachboden MS 50 kg, B ${b}, lichtgrau`, price: price(l) }, { v: { typ: ['regal', 'tuer-innen', 'tuer-auf', 'aufsatzregal', 'aufsatzschrank'], breite: b, farbe: '023' }, sap: '', shop: w, text: `Fachboden MS 50 kg, B ${b}, weißaluminium`, price: price(w) }]),
        { v: { typ: 'schiebetuer', breite: '1200', farbe: '020' }, sap: '', shop: '20683', text: 'Fachboden Schiebetürenschrank B 1200, lichtgrau', price: price('20683') }, { v: { typ: 'schiebetuer', breite: '1200', farbe: '023' }, sap: '', shop: '194171', text: 'Fachboden Schiebetürenschrank B 1200, weißaluminium', price: price('194171') },
        { v: { typ: 'rollladen', breite: '1200', farbe: '020' }, sap: '', shop: '14782', text: 'Fachboden Rollladenschrank B 1200, lichtgrau', price: price('14782') }, { v: { typ: 'rollladen', breite: '1200', farbe: '023' }, sap: '', shop: '14783', text: 'Fachboden Rollladenschrank B 1200, weißaluminium', price: price('14783') }] },
      { id: 'haengerahmen', name: 'Hängerahmen', group: 'Einrichtung', when: [{ c: 'haengerahmen', in: ['ja'] }], qty: 1, keys: ['breite'], rows: [{ v: { breite: '950' }, sap: '', shop: '20416', text: 'Hängerahmen B 950', price: price('20416') }, { v: { breite: '1200' }, sap: '', shop: '20413', text: 'Hängerahmen B 1200', price: price('20413') }] },
    ],
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'MSB' },
    model: { type: 'builder', builder: 'cabinet', params: { width: '{breite}', height: '{hoehe}', depth: 400, bodyColor: '{farbe.korpus}', frontColor: '{farbe.front}', front: '{typ.front}', doorStyle: '{typ.style}', handle: '{typ.handle}', lock: 'zylinder', base: 'sockel', shelves: '{hoehe.fb} + {zusatzboeden}', shelfType: 'verzinkt', contents: '{inhalt.model}', nameplate: true } },
    presets: [
      { id: 'akten', name: 'Aktenschrank 5 OH', description: '950 × 400 × 1.935 mm, Türen innenliegend.', values: { typ: 'tuer-innen', hoehe: '1935', breite: '950', farbe: '020', inhalt: 'ordner' } },
      { id: 'buero', name: 'Büroschrank mit Bügelgriffen', description: '1.200 × 400 × 1.225 mm, Türen aufliegend.', values: { typ: 'tuer-auf', hoehe: '1225', breite: '1200', farbe: '023', inhalt: 'ordner' } },
      { id: 'rollladen', name: 'Rollladenschrank', description: '1.200 × 400 × 1.935 mm, Querrollladen.', values: { typ: 'rollladen', hoehe: '1935', breite: '1200', farbe: '020', inhalt: 'ordner' } },
    ],
    _sort: 60,
  });
}

/* =====================================================================
   6) Hängeregistraturschrank MS iCONOMY
   ===================================================================== */
function registratur() {
  const rows = [['1', 'rahmen', '7035', '194058'], ['1', 'rahmen', '9006', '194059'], ['1', 'wanne', '7035', '194060'], ['1', 'wanne', '9006', '194061'], ['2', 'rahmen', '7035', '194062'], ['2', 'rahmen', '9006', '194063'], ['2', 'wanne', '7035', '194064'], ['2', 'wanne', '9006', '194065']]
    .map(([b, a, f, id]) => ({ v: { bahnen: b, ausfuehrung: a, farbe: f }, sap: '', shop: id, text: `Hängeregistraturschrank MS iCONOMY ${b}-bahnig, ${a === 'rahmen' ? 'offener Rahmen' : 'geschlossene Wanne'}, ${f === '7035' ? 'lichtgrau' : 'weißaluminium'}`, price: price(id) }));
  return {
    schema: 1, id: 'registratur', name: 'Hängeregistraturschrank MS', family: 'buero', category: 'Büroschränke & Regale', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: '4 Schubladen für Hängemappen – ein- oder zweibahnig, mit Rahmen oder geschlossener Wanne',
    description: 'Hängeregistraturschränke der MS-Serie mit kugelgelagerten Vollauszügen, Einzelauszugsperre und Zentralverschluss. Einbahnig (B 425 mm) oder zweibahnig (B 780 mm), Schubladen als offener Rahmen oder geschlossene Wanne. Höhe 1.350 mm.',
    facts: [{ label: 'Breiten', value: '425 / 780 mm' }, { label: 'Höhe', value: '1.350 mm' }, { label: 'Schübe', value: '4' }, { label: 'Farben', value: 'Lichtgrau, Weißaluminium' }],
    dataStatus: 'shop', sources: [SRC_SHOP, SRC_MEDIA], images: [],
    groups: [{ id: 'ausfuehrung', name: 'Ausführung' }, { id: 'farbe', name: 'Farbe' }],
    characteristics: [
      { id: 'bahnen', name: 'Bahnen', group: 'ausfuehrung', type: 'choice', display: 'cards', default: '2', values: [{ id: '1', name: 'einbahnig (B 425 mm)', code: '1B', w: 425 }, { id: '2', name: 'zweibahnig (B 780 mm)', code: '2B', w: 780 }] },
      { id: 'ausfuehrung', name: 'Schubladen', group: 'ausfuehrung', type: 'choice', display: 'cards', default: 'rahmen', values: [{ id: 'rahmen', name: 'Offener Rahmen', code: 'R' }, { id: 'wanne', name: 'Geschlossene Wanne', code: 'W', description: 'Geschlossener Schubladenboden – auch für lose Unterlagen.' }] },
      { id: 'farbe', name: 'Farbe', group: 'farbe', type: 'choice', display: 'swatches', default: '7035', values: [{ id: '7035', name: 'Lichtgrau RAL 7035', code: '7035' }, { id: '9006', name: 'Weißaluminium RAL 9006', code: '9006' }] },
    ],
    rules: [],
    positions: [{ id: 'schrank', role: 'main', name: 'Hängeregistraturschrank', group: 'Schrank', qty: 1, keys: ['bahnen', 'ausfuehrung', 'farbe'], rows, restrict: true }],
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'HR' },
    model: { type: 'builder', builder: 'container', params: { type: 'registratur', width: '{bahnen.w}', depth: 580, height: 1350, drawers: 'h4', bahnen: '{bahnen}', bodyColor: '{farbe}', frontColor: '{farbe}', topDecor: 'none', handle: 'buegel', lock: true } },
    presets: [],
    _sort: 70,
  };
}

/* =====================================================================
   7) Umwelt- und Gefahrstoffschränke
   ===================================================================== */
function umwelt() {
  const DOOR = { lichtgrau: '7035', enzianblau: '5010', goldgelb: '1004', rubinrot: '3003', 'türkisgrün': '6016' };
  const rows = [];
  const items = shop.items.filter(x => /Umweltschrank, B/.test(x.name));
  const AUS = s => /3 WHG-Wannen/.test(s) ? '3whg' : /3 Wannen .* \+ WHG/.test(s) ? '3plus1' : /4 WHG-Wannen/.test(s) ? '4whg' : /4 Wannen/.test(s) ? '4std' : null;
  for (const x of items) {
    const t = x.tech; const a = AUS(x.name); if (!a) continue;
    const door = DOOR[(t['Farbe Tür'] || '').split(' ')[0].replace(/[()]/g, '')] || '7035';
    rows.push({ v: { typ: 'umwelt', breite: t['Breite [mm]'], hoehe: t['Höhe [mm]'], ausstattung: a, tuerfarbe: door }, sap: '', shop: x.id, text: x.name.replace('Schäfer Shop Select ', ''), price: x.price });
  }
  const t30 = shop.items.filter(x => /Gefahrstoffschrank, B 950/.test(x.name));
  for (const x of t30) {
    const door = DOOR[(x.tech['Farbe Tür'] || '').split(' ')[0].replace(/[()]/g, '')] || '3003';
    const a = /2 Wannen inkl/.test(x.name) ? 't30-2w' : /2 Böden, 1 Wanne/.test(x.name) ? 't30-2b1w' : 't30-3w';
    const sap = x.id === '133370' ? '842632112117' : x.id === '22080' ? '842632113117' : '';
    rows.push({ v: { typ: 't30', breite: '950', hoehe: x.tech['Höhe [mm]'], ausstattung: a, tuerfarbe: door }, sap, shop: x.id, text: x.name.replace('Schäfer Shop Select ', ''), price: x.price });
  }
  rows.push({ v: { typ: 'belueftet', breite: '950', hoehe: '1585', ausstattung: '3x20', tuerfarbe: '7035' }, sap: '842642111901', shop: '131315', text: 'Gefahrstoffschrank MSI-US, belüftet, B 950 × T 500 × H 1.585, 3 Wannen 20 l', price: price('131315') });
  rows.push({ v: { typ: 'belueftet', breite: '950', hoehe: '1935', ausstattung: '4x20', tuerfarbe: '7035' }, sap: '842632110900', shop: '22079', text: 'Gefahrstoffschrank MSI-US, belüftet, B 950 × T 500 × H 1.935, 4 Böden, 4 Wannen 20 l', price: price('22079') });
  rows.push({ v: { typ: 'chemikalien', breite: '950', hoehe: '1935', ausstattung: '4std', tuerfarbe: '6016' }, sap: '842632110902', shop: '22066', text: 'Pflanzenschutzmittel- und Chemikalienschrank, 4 Standard-Wannen 20 l', price: price('22066') });
  rows.push({ v: { typ: 'chemikalien', breite: '950', hoehe: '1935', ausstattung: '4whg', tuerfarbe: '6016' }, sap: '842632116901', shop: '22067', text: 'Pflanzenschutzmittel- und Chemikalienschrank, 4 WHG-Wannen 20 l', price: price('22067') });
  rows.push({ v: { typ: 'oel', breite: '1055', hoehe: '1950', ausstattung: 'oel', tuerfarbe: '3003' }, sap: '845600500117', shop: '401725', text: 'Ölschrank FS 1055 × 520 × 1950: Auffangwanne GFK, 2 Wanneneinlaufbleche, 3 Gitterrostfachböden', price: price('401725') });
  const AUSST = [
    { id: '3whg', name: '3 WHG-Wannen', code: '3W', wannen: 3, boeden: 0 },
    { id: '3plus1', name: '3 Wannen + 1 WHG-Wanne', code: '3+1', wannen: 4, boeden: 0 },
    { id: '4whg', name: '4 WHG-Wannen', code: '4W', wannen: 4, boeden: 0 },
    { id: '4std', name: '4 Standard-Wannen', code: '4S', wannen: 4, boeden: 0 },
    { id: '3x20', name: '3 Wannen à 20 l', code: '3x20', wannen: 3, boeden: 0 },
    { id: '4x20', name: '4 Böden mit Wannen à 20 l', code: '4x20', wannen: 4, boeden: 0 },
    { id: 't30-2w', name: '2 Wannen (inkl. WHG) + Sicherheitsfach', code: 'T30-2W', wannen: 2, boeden: 0 },
    { id: 't30-2b1w', name: '2 Böden + 1 Wanne + Sicherheitsfach', code: 'T30-2B', wannen: 1, boeden: 2 },
    { id: 't30-3w', name: '3 Wannen + Sicherheitsfach', code: 'T30-3W', wannen: 3, boeden: 0 },
    { id: 'oel', name: 'Öl: GFK-Wanne + 3 Gitterrostböden', code: 'OEL', wannen: 1, boeden: 3 },
  ];
  return {
    schema: 1, id: 'umwelt', name: 'Umwelt- & Gefahrstoffschrank', family: 'betrieb', category: 'Umwelt- & Gefahrstoffschränke', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Gefahrstoffe normgerecht lagern – mit Auffangwannen (WHG), belüfteten Türen und T30-Sicherheitsfach',
    description: 'Umweltschränke mit Auffangwannen für die sichere Lagerung wassergefährdender Stoffe in Kleingebinden am Arbeitsplatz, Gefahrstoffschränke mit feuerresistentem Sicherheitsfach Typ 30, belüftete Ausführungen sowie Öl- und Chemikalienschränke. Breiten 600, 950 und 1.200 mm, Tiefe 500 mm.',
    facts: [{ label: 'Breiten', value: '600 / 950 / 1.200 mm' }, { label: 'Höhen', value: '1.585 / 1.935 mm' }, { label: 'Tiefe', value: '500 mm' }, { label: 'Wannen', value: 'Standard und WHG' }],
    dataStatus: 'shop', sources: [SRC_SHOP, SRC_MEDIA], images: [],
    groups: [{ id: 'modell', name: 'Schranktyp' }, { id: 'masse', name: 'Maße' }, { id: 'ausstattung', name: 'Ausstattung' }, { id: 'farbe', name: 'Türfarbe' }],
    characteristics: [
      { id: 'typ', name: 'Schranktyp', group: 'modell', type: 'choice', display: 'cards', default: 'umwelt', values: [
        { id: 'umwelt', name: 'Umweltschrank mit Auffangwannen', code: 'UW', korpus: '7035', t30: 'nein', warn: 'umwelt', vent: 'unten', description: 'Korpus lichtgrau, Türen in 5 Farben, Wannen als Standard- oder WHG-Ausführung.' },
        { id: 't30', name: 'Gefahrstoffschrank mit Sicherheitsfach Typ 30', code: 'T30', korpus: '7035', t30: 'ja', warn: 'gefahrstoff', vent: 'unten', description: 'Zusätzliches Sicherheitsfach, feuerresistent für 30 Minuten.' },
        { id: 'belueftet', name: 'Gefahrstoffschrank belüftet (MSI-US)', code: 'BL', korpus: '5010', t30: 'nein', warn: 'gefahrstoff', vent: 'oben-unten', description: 'Belüftungsschlitze, Wannen 20 l. Entspricht Art. R5 162/R5 170, NF X08.003, ISO 3864, Richtlinie 92/58/EWG.' },
        { id: 'chemikalien', name: 'Pflanzenschutzmittel- & Chemikalienschrank', code: 'CH', korpus: '6016', t30: 'nein', warn: 'umwelt', vent: 'oben-unten', description: 'Türkisgrün, 4 Wannen à 20 l (Standard oder WHG).' },
        { id: 'oel', name: 'Ölschrank FS', code: 'OE', korpus: '7035', t30: 'nein', warn: 'oel', vent: 'none', description: 'Für 2 Fässer à 60 l und 8 Kanister à 20 l: Auffangwanne GFK, Wanneneinlaufbleche, Gitterrostböden.' }] },
      { id: 'breite', name: 'Breite', group: 'masse', type: 'choice', display: 'buttons', default: '950', values: [mmv(600), mmv(950), mmv(1055), mmv(1200)] },
      { id: 'hoehe', name: 'Höhe', group: 'masse', type: 'choice', display: 'buttons', default: '1935', values: [mmv(1585), mmv(1935), mmv(1950)] },
      { id: 'ausstattung', name: 'Wannen & Böden', group: 'ausstattung', type: 'choice', display: 'cards', default: '4whg', values: AUSST.map(a => ({ ...a })) },
      { id: 'tuerfarbe', name: 'Türfarbe', group: 'farbe', type: 'choice', display: 'swatches', default: '1004', values: [{ id: '7035', name: 'Lichtgrau RAL 7035', code: '7035' }, { id: '5010', name: 'Enzianblau RAL 5010', code: '5010' }, { id: '1004', name: 'Goldgelb RAL 1004', code: '1004' }, { id: '3003', name: 'Rubinrot RAL 3003', code: '3003' }, { id: '6016', name: 'Türkisgrün RAL 6016', code: '6016' }] },
      { id: 'zusatzwanne', name: 'Zusätzliche Auffangwannen (verzinkt, 50 kg)', group: 'ausstattung', type: 'quantity', display: 'stepper', min: 0, max: 3, step: 1, default: 0, code: 'ZW' },
      { ...yn('entlueftung', 'Entlüftungsaufsatz', 'ausstattung', { code: 'EL' }) },
    ],
    rules: [],
    positions: [
      { id: 'schrank', role: 'main', name: 'Umwelt-/Gefahrstoffschrank', group: 'Schrank', qty: 1, keys: ['typ', 'breite', 'hoehe', 'ausstattung', 'tuerfarbe'], rows, restrict: true },
      { id: 'wanne', name: 'Auffangwanne verzinkt', group: 'Ausstattung', when: [{ c: 'zusatzwanne', min: 1 }], qty: '{zusatzwanne}', keys: ['breite'], rows: [
        { v: { breite: '600' }, sap: '842800090000', shop: '132616', text: 'Auffangwanne verzinkt 50 kg, B 600', price: price('132616') },
        { v: { breite: '950' }, sap: '842800091000', shop: '131318', text: 'Auffangwanne verzinkt 50 kg, B 950', price: price('131318') },
        { v: { breite: '1200' }, sap: '842800094000', shop: '132618', text: 'Auffangwanne verzinkt 50 kg, B 1200', price: price('132618') }] },
      { id: 'entlueftung', name: 'Entlüftungsaufsatz', group: 'Ausstattung', when: [{ c: 'entlueftung', in: ['ja'] }], qty: 1, rows: [{ v: {}, sap: '', shop: '22093', text: 'Entlüftungsaufsatz für Gefahrstoffschränke', price: price('22093') }] },
    ],
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'UW' },
    model: { type: 'builder', builder: 'cabinet', params: { width: '{breite}', height: '{hoehe}', depth: 500, bodyColor: '{typ.korpus}', frontColor: '{tuerfarbe}', front: 'doors', doorStyle: 'inset', handle: 'drehmuschel', lock: 'zylinder', base: 'sockel',
      shelves: '{ausstattung.boeden}', shelfType: 'gitterrost', sumps: '{ausstattung.wannen} + {zusatzwanne}', sumpColor: 'zink', t30: '{typ.t30}', warning: '{typ.warn}', ventDoor: '{typ.vent}', contents: 'chemie', nameplate: true } },
    presets: [
      { id: 'labor', name: 'Chemikalienschrank Labor', description: '950 × 500 × 1.935 mm, 4 WHG-Wannen, goldgelb.', values: { typ: 'umwelt', breite: '950', hoehe: '1935', ausstattung: '4whg', tuerfarbe: '1004' } },
      { id: 't30', name: 'Gefahrstoffschrank mit T30-Fach', description: '950 × 500 × 1.935 mm, 3 Wannen, Sicherheitsfach.', values: { typ: 't30', breite: '950', hoehe: '1935', ausstattung: 't30-3w', tuerfarbe: '3003' } },
      { id: 'oel', name: 'Ölschrank', description: '1.055 × 520 × 1.950 mm.', values: { typ: 'oel', breite: '1055', hoehe: '1950', ausstattung: 'oel', tuerfarbe: '3003' } },
    ],
    _sort: 50,
  };
}

/* =====================================================================
   8) Kleiderspind
   ===================================================================== */
function spind() {
  const LOCK = { 'Zylinderschloss': 'zylinder', 'Sicherheitsdrehriegelverschluss': 'sicherheitsdrehriegel', 'Drehriegelverschluss für Vorhängeschloss': 'drehriegel' };
  const BODY = { lichtgrau: '7035', 'weißaluminium': '9006', anthrazit: '7016', anthrazitgrau: '7016' };
  const DOOR = { lichtgrau: '7035', enzianblau: '5010', rapsgelb: '1021', rubinrot: '3003', anthrazitgrau: '7016' };
  const items = shop.items.filter(x => /Genius Kleiderspind/.test(x.name) && (x.tech['Unterbau'] === 'Sockel' || x.tech['Unterbau'] === 'Sitzbank'));
  const seen = new Map();
  // Baureihe „Abteilbreite 300/400“ (SI) bevorzugt, ergänzt um Kombinationen der zweiten Baureihe
  const sorted = [...items].sort((a, b) => (/abteilbreite/.test(b.path) ? 1 : 0) - (/abteilbreite/.test(a.path) ? 1 : 0));
  for (const x of sorted) {
    const t = x.tech;
    const lock = LOCK[t['Schließsystem']]; const body = BODY[(t['Farbe Korpus'] || '').split(' ')[0]]; const door = DOOR[(t['Farbe Tür'] || '').split(' ')[0].replace(/[()]/g, '')];
    if (!lock || !body || !door || !t['Anzahl Abteile [St.]'] || !t['Abteilbreite [mm]']) continue;
    const v = { abteile: t['Anzahl Abteile [St.]'], abteilbreite: t['Abteilbreite [mm]'], unterbau: t['Unterbau'] === 'Sitzbank' ? 'sitzbank' : 'sockel', verschluss: lock, korpus: body, tuer: door };
    const key = JSON.stringify(v); if (seen.has(key)) continue;
    seen.set(key, { v, sap: '', shop: x.id, text: x.name.replace('Schäfer Shop Genius ', ''), price: x.price, weight: Number(String(t['Gewicht [kg]'] || '').replace(',', '.')) || undefined });
  }
  const rows = [...seen.values()];
  return {
    schema: 1, id: 'spind', name: 'Kleiderspind', family: 'betrieb', category: 'Spinde & Garderobe', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Für Umkleide- und Sozialräume: 2–4 Abteile, 300 oder 400 mm breit, auf Sockel oder mit Sitzbank',
    description: 'Kleiderspinde aus einbrennlackiertem Stahlblech: durchgehende Türen mit Lüftungsfeldern oben und unten, je Abteil Hutboden und Kleiderstange mit 3 verschiebbaren Haken, auskehrbarer Boden. Verschluss mit Zylinderschloss oder (Sicherheits-)Drehriegel für Vorhängeschlösser (Bügel 5–7 mm). Korpus 1.700 mm, Tiefe 500 mm, 30 Jahre Garantie.',
    facts: [{ label: 'Abteile', value: '2 / 3 / 4' }, { label: 'Abteilbreite', value: '300 / 400 mm' }, { label: 'Höhe', value: '1.800 (Sockel) / 2.120 mm (Sitzbank)' }, { label: 'Türfarben', value: '5' }],
    dataStatus: 'shop', sources: [SRC_SHOP, SRC_MEDIA], images: [],
    groups: [{ id: 'masse', name: 'Abteile & Maße' }, { id: 'unterbau', name: 'Unterbau' }, { id: 'verschluss', name: 'Verschluss' }, { id: 'farbe', name: 'Farben' }],
    characteristics: [
      { id: 'abteile', name: 'Anzahl Abteile', group: 'masse', type: 'choice', display: 'buttons', default: '3', values: [{ id: '2', name: '2 Abteile', code: '2A' }, { id: '3', name: '3 Abteile', code: '3A' }, { id: '4', name: '4 Abteile', code: '4A' }] },
      { id: 'abteilbreite', name: 'Abteilbreite', group: 'masse', type: 'choice', display: 'buttons', default: '300', values: [{ id: '300', name: '300 mm', code: '300' }, { id: '400', name: '400 mm', code: '400' }], help: 'Gesamtbreite = Abteile × Abteilbreite + 30 mm.' },
      { id: 'unterbau', name: 'Unterbau', group: 'unterbau', type: 'choice', display: 'cards', default: 'sockel', values: [{ id: 'sockel', name: 'Sockel (H 100 mm)', code: 'SO', description: 'Gesamthöhe 1.800 mm.' }, { id: 'sitzbank', name: 'Mit Sitzbank', code: 'SB', description: 'Untergestellte Sitzbank mit Buchenholzleisten – Gesamthöhe 2.120 mm, Tiefe 820 mm.' }] },
      { id: 'verschluss', name: 'Verschluss', group: 'verschluss', type: 'choice', display: 'cards', default: 'zylinder', values: [
        { id: 'zylinder', name: 'Zylinderschloss', code: 'ZY', lock: 'zylinder', description: 'Mit 2 Schlüsseln.' },
        { id: 'sicherheitsdrehriegel', name: 'Sicherheits-Drehriegel', code: 'SD', lock: 'sicherheitsdrehriegel', description: 'Für Vorhängeschlösser mit 5–7 mm Bügel, besonders robust.' },
        { id: 'drehriegel', name: 'Drehriegel für Vorhängeschloss', code: 'DR', lock: 'drehriegel', description: 'Für Vorhängeschlösser mit 5–7 mm Bügel.' }] },
      { id: 'korpus', name: 'Farbe Korpus', group: 'farbe', type: 'choice', display: 'swatches', default: '7035', values: [{ id: '7035', name: 'Lichtgrau RAL 7035', code: 'K7035' }, { id: '9006', name: 'Weißaluminium RAL 9006', code: 'K9006' }, { id: '7016', name: 'Anthrazit RAL 7016', code: 'K7016' }] },
      { id: 'tuer', name: 'Farbe Türen', group: 'farbe', type: 'choice', display: 'swatches', default: '5010', values: [{ id: '7035', name: 'Lichtgrau RAL 7035', code: 'T7035' }, { id: '5010', name: 'Enzianblau RAL 5010', code: 'T5010' }, { id: '1021', name: 'Rapsgelb RAL 1021', code: 'T1021' }, { id: '3003', name: 'Rubinrot RAL 3003', code: 'T3003' }, { id: '7016', name: 'Anthrazitgrau RAL 7016', code: 'T7016' }] },
    ],
    rules: [{ message: 'Vier Abteile gibt es mit 300 mm Abteilbreite.', when: [{ c: 'abteile', in: ['4'] }], then: { c: 'abteilbreite', only: ['300'] } }],
    positions: [{ id: 'spind', role: 'main', name: 'Kleiderspind', group: 'Spind', qty: 1, keys: ['abteile', 'abteilbreite', 'unterbau', 'verschluss', 'korpus', 'tuer'], rows, restrict: true }],
    pricing: { currency: 'EUR', vat: 0.19, source: `SCHÄFER Shop netto, Stand ${TODAY}` },
    numbering: { prefix: 'KS' },
    model: { type: 'builder', builder: 'locker', params: { compartments: '{abteile}', compWidth: '{abteilbreite}', tiers: '1', height: 1700, depth: 500, base: '{unterbau}', doorStyle: 'schlitze', lock: '{verschluss.lock}', bodyColor: '{korpus}', doorColor: '{tuer}', baseColor: '9005', nameplate: true } },
    presets: [
      { id: 'umkleide', name: 'Umkleide mit Sitzbank', description: '4 Abteile à 300 mm, Sitzbank, Zylinderschloss, enzianblau.', values: { abteile: '4', abteilbreite: '300', unterbau: 'sitzbank', verschluss: 'zylinder', korpus: '7035', tuer: '5010' } },
      { id: 'breit', name: 'Breite Abteile', description: '3 Abteile à 400 mm, Sockel, Sicherheits-Drehriegel.', values: { abteile: '3', abteilbreite: '400', unterbau: 'sockel', verschluss: 'sicherheitsdrehriegel', korpus: '7035', tuer: '7035' } },
      { id: 'design', name: 'Anthrazit / Rubinrot', description: '2 Abteile, Sockel, Zylinderschloss.', values: { abteile: '2', abteilbreite: '300', unterbau: 'sockel', verschluss: 'zylinder', korpus: '7016', tuer: '3003' } },
    ],
    _sort: 55,
  };
}

/* =====================================================================
   9) Büro-Container (Entwurf – Daten fehlen noch)
   ===================================================================== */
function bueroContainer() {
  return {
    schema: 1, id: 'buero-container', name: 'Büro-Container', family: 'buero', category: 'Container', brand: 'SCHÄFER Betriebseinrichtungen',
    tagline: 'Roll-, Stand- und Hochcontainer – grifflos oder mit Bügelgriff', _seedStatus: 'entwurf',
    description: 'Gehäuse aus geschweißtem Stahlblech mit widerstandsfähiger Abdeckplatte. Grifflos mit seitlicher Griffnut oder mit Bügelgriff; Teilauszüge mit Selbsteinzug oder gedämpfte Vollauszüge. Höhen 9 HE, 13 HE (720 mm) und 24 HE.',
    facts: [{ label: 'Höhen', value: '9 / 13 / 24 HE' }], dataStatus: 'entwurf',
    sources: [{ title: 'Website „Büro“ (Text und Bilder) – Artikelnummern und Preise fehlen noch', url: 'https://www.schaefer-betriebseinrichtungen.com/de/buero/', date: '2026-10-06' }], images: [],
    groups: [{ id: 'modell', name: 'Modell' }, { id: 'ausstattung', name: 'Ausstattung' }, { id: 'farbe', name: 'Farbe & Platte' }],
    characteristics: [
      { id: 'art', name: 'Art', group: 'modell', type: 'choice', display: 'cards', default: 'roll', values: [{ id: 'roll', name: 'Rollcontainer', code: 'RC', h: 600, w: 430 }, { id: 'stand', name: 'Standcontainer (720 mm)', code: 'SC', h: 720, w: 430 }, { id: 'hoch', name: 'Hochcontainer (Apothekerauszug)', code: 'HC', h: 1100, w: 430 }] },
      { id: 'schuebe', name: 'Schubladen', group: 'ausstattung', type: 'choice', display: 'cards', default: 'u3', values: [{ id: 'u3', name: 'Utensilienauszug + 3 Schübe', code: 'U3' }, { id: '4', name: '4 Schübe', code: '4S' }, { id: 'u2h', name: 'Utensilienauszug + Schub + Hängeregister', code: 'U2H' }] },
      { id: 'griff', name: 'Griffe', group: 'ausstattung', type: 'choice', display: 'buttons', default: 'buegel', values: [{ id: 'buegel', name: 'Bügelgriff', code: 'BG' }, { id: 'griffnut', name: 'grifflos (Griffnut)', code: 'GN' }] },
      { id: 'korpus', name: 'Farbe Korpus', group: 'farbe', type: 'choice', display: 'swatches', default: '9016', values: [{ id: '9016', name: 'Verkehrsweiß RAL 9016', code: '9016' }, { id: '7035', name: 'Lichtgrau RAL 7035', code: '7035' }, { id: '9006', name: 'Weißaluminium RAL 9006', code: '9006' }] },
      { id: 'platte', name: 'Abdeckplatte', group: 'farbe', type: 'choice', display: 'buttons', default: 'eiche', values: [{ id: 'eiche', name: 'Eiche-Dekor', code: 'EI' }, { id: 'weiss', name: 'Weiß', code: 'WS' }, { id: 'ahorn', name: 'Ahorn-Dekor', code: 'AH' }] },
    ],
    rules: [{ message: 'Der Hochcontainer hat einen Apothekerauszug statt Schubladen.', when: [{ c: 'art', in: ['hoch'] }], then: { c: 'schuebe', only: ['4'] } }],
    positions: [{ id: 'container', role: 'main', name: 'Container', group: 'Container', qty: 1, keys: ['art', 'schuebe', 'griff', 'korpus', 'platte'], rows: [], restrict: false }],
    pricing: { currency: 'EUR', vat: 0.19, source: '' }, numbering: { prefix: 'BC' },
    model: { type: 'builder', builder: 'container', params: { type: '{art}', width: '{art.w}', depth: 600, height: '{art.h}', drawers: '{schuebe}', bodyColor: '{korpus}', frontColor: '{korpus}', topDecor: '{platte}', handle: '{griff}', lock: true } },
    presets: [], _sort: 80,
  };
}

/* =====================================================================
   10) Lochblech (Entwurf – SCHÄFER Lochbleche, Beispiel für weitere Geschäftsbereiche)
   ===================================================================== */
function lochblech() {
  return {
    schema: 1, id: 'lochblech', name: 'Lochblech nach Maß', family: 'blech', category: 'Lochbleche', brand: 'SCHÄFER Lochbleche', _seedStatus: 'entwurf',
    tagline: 'Rund-, Quadrat- und Langlochung – Beispiel, wie weitere Geschäftsbereiche angebunden werden',
    description: 'ENTWURF zur Abstimmung mit SCHÄFER Lochbleche: Werkstoff, Blechdicke, Format, Lochbild und ungelochte Ränder frei wählbar. Artikelnummern und Preise sind noch nicht hinterlegt – das Produkt ist deshalb nicht freigegeben.',
    facts: [{ label: 'Lochformen', value: 'Rund, Quadrat, Langloch' }], dataStatus: 'entwurf',
    sources: [{ title: 'Annahmen zur Demonstration – vom Fachbereich zu bestätigen', url: 'https://www.schaefer-lochbleche.de/de/', date: '2026-10-06' }], images: [],
    groups: [{ id: 'blech', name: 'Blech' }, { id: 'lochung', name: 'Lochung' }],
    characteristics: [
      { id: 'werkstoff', name: 'Werkstoff', group: 'blech', type: 'choice', display: 'cards', default: 'verzinkt', values: [{ id: 'verzinkt', name: 'Stahl verzinkt', code: 'DX51' }, { id: 'stahl', name: 'Stahl blank', code: 'DC01' }, { id: 'edelstahl', name: 'Edelstahl', code: '1.4301' }, { id: 'alu', name: 'Aluminium', code: 'AL' }] },
      { id: 'dicke', name: 'Blechdicke', group: 'blech', type: 'choice', display: 'buttons', default: '1.5', values: ['1.0', '1.5', '2.0', '3.0'].map(d => ({ id: d, name: d.replace('.', ',') + ' mm', code: 'T' + d })) },
      { id: 'format', name: 'Format', group: 'blech', type: 'choice', display: 'buttons', default: '1000x2000', values: [{ id: '1000x2000', name: '1.000 × 2.000 mm', code: '1x2', w: 1000, l: 2000 }, { id: '1250x2500', name: '1.250 × 2.500 mm', code: '1,25x2,5', w: 1250, l: 2500 }, { id: '1500x3000', name: '1.500 × 3.000 mm', code: '1,5x3', w: 1500, l: 3000 }] },
      { id: 'lochbild', name: 'Lochbild', group: 'lochung', type: 'choice', display: 'cards', default: 'rv5-8', values: [
        { id: 'rv5-8', name: 'Rundloch 5 mm, versetzt, Teilung 8 mm', code: 'Rv5-8', shape: 'rund', hole: 5, pitch: 8, pattern: 'versetzt' },
        { id: 'rg10-15', name: 'Rundloch 10 mm, gerade, Teilung 15 mm', code: 'Rg10-15', shape: 'rund', hole: 10, pitch: 15, pattern: 'gerade' },
        { id: 'qg10-14', name: 'Quadratloch 10 mm, gerade, Teilung 14 mm', code: 'Qg10-14', shape: 'quadrat', hole: 10, pitch: 14, pattern: 'gerade' },
        { id: 'lv5x20', name: 'Langloch 5 × 20 mm, versetzt', code: 'LRv5x20', shape: 'langloch', hole: 12, pitch: 24, pattern: 'versetzt' }] },
      { id: 'rand', name: 'Ungelochter Rand', group: 'lochung', type: 'choice', display: 'buttons', default: '20', values: ['0', '20', '50'].map(r => ({ id: r, name: r === '0' ? 'ohne' : r + ' mm', code: 'R' + r })) },
      { id: 'menge', name: 'Stückzahl', group: 'blech', type: 'quantity', display: 'stepper', min: 1, max: 500, step: 1, default: 10, affectsNumber: false },
    ],
    rules: [],
    positions: [{ id: 'blech', role: 'main', name: 'Lochblech', group: 'Lochblech', qty: '{menge}', keys: [], rows: [], restrict: false }],
    pricing: { currency: 'EUR', vat: 0.19, source: '' }, numbering: { prefix: 'LB' },
    model: { type: 'builder', builder: 'sheet', params: { width: '{format.w}', length: '{format.l}', thickness: '{dicke}', shape: '{lochbild.shape}', hole: '{lochbild.hole}', pitch: '{lochbild.pitch}', pattern: '{lochbild.pattern}', material: '{werkstoff}', margin: '{rand}' } },
    presets: [], _sort: 95,
  };
}

/* =====================================================================
   11) IT-Racks – vorhandener Rack-Konfigurator (externe Anwendung)
   ===================================================================== */
function itRack() {
  return {
    schema: 1, id: 'it-rack', name: 'Server- & Netzwerkschränke', family: 'it', category: 'IT-Infrastruktur', brand: 'SCHÄFER IT-Systems',
    tagline: 'IS-1, PX Rack, NT Box – mit Kühlung, Stromverteilung, Monitoring und Zubehör (eigener 3D-Konfigurator)',
    description: 'Der Rack-Konfigurator von SCHÄFER IT-Systems ist an die Plattform angebunden: Anfragen landen im Mitarbeiterbereich, angemeldete Kunden sehen sie in ihrem Konto.',
    facts: [{ label: 'Baureihen', value: 'IS-1, PX, NT Box' }, { label: 'Höhe', value: 'bis 47 HE' }], dataStatus: 'katalog',
    externalUrl: '/it-racks/', sources: [{ title: 'Rack-Konfigurator (SCHAEFER Rack-Konfigurator)', url: '/it-racks/', date: '2026-10-01' }], images: ['/it-racks/assets/thumbs/cut-model-is1server.webp'],
    groups: [], characteristics: [], rules: [], positions: [], pricing: { currency: 'EUR', vat: 0.19 }, numbering: { prefix: 'RK' }, model: { type: 'external' }, presets: [], _sort: 90,
  };
}

/* ---------------- Ausgabe & Prüfung ---------------- */
const products = [ast31(), fsWerkstatt(), fsMaterial(), addFbAttr(msBetrieb()), umwelt(), spind(), msBuero(), registratur(), bueroContainer(), lochblech(), itRack()];
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.json')) fs.unlinkSync(path.join(OUT, f));
products.forEach((p, i) => {
  for (const c of p.characteristics) if (c.id === 'inhalt' && c.scene) c.default = 'leer';
  if (p.model.type === 'builder' && ['workbench','bench','drawers','container'].includes(p.model.builder)) {
    p.groups.push({id:'ansicht',name:'Ansicht (nicht im Lieferumfang)'});
    p.characteristics.push({id:'beispielinhalt',name:'Beispielausstattung (nicht im Lieferumfang)',group:'ansicht',type:'choice',display:'buttons',scene:true,affectsNumber:false,default:'aus',values:[{id:'aus',name:'Aus',show:false},{id:'an',name:'Ein',show:true}]});
    for (const key of (p.model.builder === 'workbench' ? ['bins','tools'] : ['exampleContents'])) p.model.params[key] = '{beispielinhalt.show}';
  }
  if (p.id === 'umwelt') {
    p.groups.push({id:'ansicht',name:'Ansicht (nicht im Lieferumfang)'});
    p.characteristics.push({id:'inhalt',name:'Beispiel-Inhalt (nicht im Lieferumfang)',group:'ansicht',type:'choice',display:'buttons',scene:true,affectsNumber:false,default:'leer',values:[{id:'leer',name:'Leer',model:'none'},{id:'chemie',name:'Kanister und Flaschen',model:'chemie'}]});
    p.model.params.contents = '{inhalt.model}';
  }

  // Titelbild: aus dem 3D-Modell gerendert (public/assets/produkte/<id>.jpg, erzeugt über den Editor „Als Produktbild übernehmen“)
  if (!p.images.length && fs.existsSync(path.join(ROOT, 'public/assets/produkte', p.id + '.jpg'))) p.images = [`/assets/produkte/${p.id}.jpg`];
  const file = path.join(OUT, `${String(i + 1).padStart(2, '0')}-${p.id}.json`);
  fs.writeFileSync(file, JSON.stringify(p, null, 1));
  const issues = validateDefinition(p);
  const ev = p.externalUrl ? null : evaluate(p, {});
  const cnt = p.positions.reduce((s, x) => s + (x.rows || []).length, 0);
  const priced = p.positions.flatMap(x => x.rows || []).filter(r => typeof r.price === 'number').length;
  console.log(`${p.id.padEnd(16)} Merkmale ${String(p.characteristics.length).padStart(2)} · Regeln ${String(p.rules.length).padStart(2)} · Artikelzeilen ${String(cnt).padStart(4)} (mit Preis ${priced}) · Kombinationen ${combinationCount(p)}${ev ? ` · Standard: ${ev.numbers.endNumber} ${ev.bom.complete ? ev.bom.net + ' €' : 'Preis auf Anfrage'}` : ''}`);
  for (const iss of issues.filter(x => x.level !== 'hinweis')) console.log(`   ${iss.level.toUpperCase()}: [${iss.area}] ${iss.message}`);
});
