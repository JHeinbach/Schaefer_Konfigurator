/* PX Rack: Artikel aus dem Rack-Katalog S. 55 (Netzwerk), 57 (Rückwand), 59 (Server), Zubehör S. 60/61.
   S. 57 nennt für 600 × 2.000 mit zwei Lochwinkeln die Nummern der Breite 800 (Druckfehler). Diese zwei Ausführungen bleiben ohne Nummer. */
import { wahl, menge, mm, regelnAus, position, einzel, kopf, zeilen, schubladeRegel } from '../hilfen.mjs';
const N = zeilen(`600|1200|600|ja
600|1200|800|ja
600|1200|1000|ja
800|1200|600|ja
800|1200|800|ja
800|1200|1000|ja
600|1600|800|ja
800|1600|800|ja
600|2000|600|ja
600|2000|800|ja
600|2000|1000|ja
800|2000|600|ja
800|2000|800|ja
800|2000|800|nein
800|2000|1000|ja
800|2000|1000|nein`), NZ2 = zeilen(`800|2000|800|ja
800|2000|800|nein
800|2000|1000|ja
800|2000|1000|nein`), S = zeilen(`600|1200|1000|ja
600|2000|1000|ja
600|2000|1000|nein
800|1200|1000|ja
800|2000|800|ja
800|2000|1000|ja
800|2000|1000|nein
800|2000|1200|ja
800|2000|1200|nein`), S2 = zeilen(`800|2000|1000|ja
800|2000|1000|nein
800|2000|1200|ja
800|2000|1200|nein`), W = zeilen(`600|1200|600
600|1200|800
800|1200|600
800|1200|800
600|2000|600
600|2000|800
800|2000|600
800|2000|800`);
/** Selbstsprechende Artikelnummer: Serie, Breite, Höhe, Tiefe, Kennung für Türen und Wände */
const nr = (serie, b, h, t, ende) => `B${serie}${b[0]}${h.slice(0, 2)}${String(t).padStart(4, '0').slice(0, 2)}${ende}`;
const z = (art, rueck, liste, serie, mitWand, ohneWand) => liste.map(([breite, hoehe, tiefe, seiten]) => ({
  v: { art, breite, hoehe, tiefe, rueck, ebenen: '2', seiten },
  sap: nr(serie, breite, hoehe, tiefe, seiten === 'ja' ? mitWand : ohneWand),
}));
const rows = [
  ...z('netzwerk', '1', N, '75', '1222', '1202'),
  ...z('netzwerk', '2', NZ2, '75', '1422', '1402'),
  ...z('server', '1', S, '70', '3322', '3302'),
  ...z('server', '2', S2, '70', '3622', '3602'),
  ...['2', '1'].flatMap(e => W.map(([breite, hoehe, tiefe]) => ({
    v: { art: 'wand', breite, hoehe, tiefe, rueck: 'wand', ebenen: e, seiten: 'ja' },
    sap: e === '1' && breite === '600' && hoehe === '2000' ? '' : nr('75', breite, hoehe, tiefe, e === '2' ? '1722' : '1721'),
  }))),
];

/* ---------- Merkmale ---------- */
const chars = [
  wahl('art', 'Ausführung', 'typ', 'netzwerk', [['netzwerk', 'Netzwerkrack', 'Sichttür vorn, Tür hinten geschlossen'], ['server', 'Serverrack', 'Lochtüren vorn und hinten'], ['wand', 'Netzwerkrack mit Rückwand', 'für die Aufstellung an der Wand']]),
  wahl('breite', 'Breite', 'masse', '800', [['600', '600 mm'], ['800', '800 mm']]),
  wahl('hoehe', 'Höhe', 'masse', '2000', [['1200', '25 HE', '1.210 mm'], ['1600', '34 HE', '1.610 mm'], ['2000', '43 HE', '2.010 mm']]),
  wahl('tiefe', 'Tiefe', 'masse', '1000', ['600', '800', '1000', '1200'].map(v => [v, mm(v)])),
  wahl('rueck', 'Rückseite', 'typ2', '1', [['1', 'Tür einflüglig'], ['2', 'Tür zweiflüglig'], ['wand', 'verschraubte Rückwand']]),
  wahl('ebenen', '19-Zoll-Lochwinkel', 'typ2', '2', [['2', 'vorn und hinten', '4 Lochwinkel'], ['1', 'nur vorn', '2 Lochwinkel']]),
  wahl('seiten', 'Seitenwände', 'typ2', 'ja', [['ja', 'mit Seitenwänden'], ['nein', 'ohne, zum Anreihen']]),
  wahl('sockel', 'Sockel', 'boden', 'nein', [['nein', 'ohne'], ['ja', 'H 100, vorn und hinten belüftet']]),
  wahl('boden', 'Bodenmodul', 'boden', 'nein', [['nein', 'offen unter der 19-Zoll-Ebene'], ['ja', 'mit Bürstenleisten']]),
  wahl('luefter', 'Aktivlüfter im Dach', 'boden', '0', [['0', 'keine'], ['1', '1 Modul, 2 Lüfter'], ['2', '2 Module, 4 Lüfter'], ['3', '3 Module, 6 Lüfter']]),
  menge('streben', 'Systemstreben 75 mm', 'ausbau', 3, 0, { unit: 'Paar' }),
  menge('cschienen', 'C-Profilschienen', 'ausbau', 3, 0, { unit: 'Paar' }),
  wahl('erdung', 'Erdungsset', 'ausbau', 'nein', [['nein', 'ohne'], ['ja', 'mit Erdungsset', '4 Leitungen 6 mm²']]),
  { id: 'bestueckung', name: 'Bestückung', type: 'text', default: '', maxLength: 400, internal: true, affectsNumber: true },
  wahl('verkabelung', 'Beispielkabel', 'innen', 'nein', [['nein', 'ohne'], ['ja', 'anzeigen', 'nur Ansicht']], { showIf: [{ c: 'bestueckung', filled: true }] }),
  menge('rangier', 'Rangierpanel 1 HE', 'innen', 6),
  // Der doppelte Bügel mit 110 mm stößt im PX Rack an die innenliegende Tür (115 mm bis zur Ebene, davon 22 für die Tür)
  wahl('rangierart', 'Rangierbügel', 'innen', 'kunststoff', [['kunststoff', 'Kunststoff, 56 mm'], ['stahl1', 'gekantet, 70 mm'], ['chrom75', 'Stahl verchromt, 75 mm']], { showIf: [{ c: 'rangier', min: 1 }] }),
  menge('buerstenblenden', 'Kabeleinführblende 1 HE', 'innen', 4, 0, { step: 2 }),
  menge('fachboeden', 'Fachboden fest 1 HE', 'innen', 4),
  menge('auszugboeden', 'Fachboden Vollauszug', 'innen', 3),
  wahl('schublade', 'Dokumentenschublade', 'innen', 'ohne', [['ohne', 'ohne'], ['1', '1 HE'], ['2', '2 HE']]),
  menge('blenden', 'Blindblende 1 HE', 'innen', 20, 0, { step: 10 }),
  wahl('leuchte', 'LED-Innenleuchte', 'innen', 'nein', [['nein', 'ohne'], ['ja', 'mit Leuchte', '7,2 W, 945 lm']]),
  wahl('brand', 'Brandfrüherkennung', 'innen', 'ohne', [['ohne', 'ohne'], ['1', 'TITANUS RACK·SENS', '1 HE'], ['2', 'TITANUS RACK·SENS', '2 HE, mit Löschung']]),
  wahl('monitoring', 'Überwachung', 'innen', 'nein', [['nein', 'ohne'], ['ja', 'iQdata RMS 842+', '1 HE, 8 Anschlüsse, Sensoren extra']]),
];

/* ---------- Regeln ---------- */
const rules = regelnAus(chars, rows.map(r => r.v), ['art', 'breite', 'hoehe', 'tiefe', 'rueck', 'ebenen', 'seiten']);
const r = (when, then, message) => rules.push({ when, then, message });
const bei = (c, ...werte) => ({ c, in: werte });
// Rack-Katalog S. 55 und 57, Spalte „Lüfteranzahl max.“
r([bei('tiefe', '600')], { c: 'luefter', not: ['3'] }, 'Bei 600 mm Tiefe sind höchstens 4 Lüfter vorgesehen.');
r([bei('breite', '600'), bei('hoehe', '1600')], { c: 'luefter', not: ['3'] }, 'Bei 600 mm Breite und 34 HE sind höchstens 4 Lüfter vorgesehen.');
r([bei('ebenen', '1')], { c: 'schublade', only: ['ohne', '2'] }, 'Die Schublade mit 1 HE braucht zwei 19-Zoll-Ebenen.');
r([bei('tiefe', '600')], { c: 'schublade', only: ['ohne', '2'] }, 'Die Schublade mit 1 HE braucht mehr Tiefe.');
const lade2 = schubladeRegel(['1000', '1200']);
for (const w of [bei('art', 'server', 'wand'), bei('rueck', '1', 'wand')]) rules.push({ ...lade2, when: [w, ...lade2.when] });
r([bei('tiefe', '600', '800')], { c: 'brand', not: ['2'] }, 'Der TITANUS mit 2 HE ist 670 mm tief und passt ab 1.000 mm Schranktiefe.');
for (const c of ['fachboeden', 'auszugboeden']) {
  r([bei('ebenen', '1')], { c, max: 0 }, 'Dieser Fachboden braucht zwei 19-Zoll-Ebenen.');
  r([bei('tiefe', '600')], { c, max: 0 }, 'Der Ebenenabstand von 347 mm ist für diesen Fachboden zu klein.');
}
for (const [c, max] of [['rangier', 3], ['buerstenblenden', 2], ['fachboeden', 2], ['auszugboeden', 2], ['blenden', 10]]) r([bei('hoehe', '1200')], { c, max }, 'Mehr passt nicht in 25 Höheneinheiten.');
r([bei('hoehe', '1600')], { c: 'blenden', max: 10 }, 'Mehr passt nicht in 34 Höheneinheiten.');

/* ---------- Artikel ---------- */
const g = 'Zubehör';
const TIEFEN = ['600', '800', '1000', '1200'];
const vier = t => String(t).padStart(4, '0').slice(0, 2);
const SOCKEL = ['600|600', '600|800', '600|1000', '800|600', '800|800', '800|1000', '800|1200'].map(k => k.split('|')).map(([breite, tiefe]) => ({ v: { breite, tiefe }, sap: `7030${breite[0]}${vier(tiefe)}00` }));
const jeTiefe = nummer => TIEFEN.map(tiefe => ({ v: { tiefe }, sap: `${nummer}${vier(tiefe)}00` }));
/** Fester Fachboden nach Ebenenabstand (S. 55 bis 59): 547 mm → Tiefe 500, 747 mm → Tiefe 600 */
const boeden = ['netzwerk', 'server', 'wand'].flatMap(art => ['1', '2', 'wand'].flatMap(rueck => ['800', '1000', '1200'].map(tiefe => ({ v: { art, rueck, tiefe }, sap: tiefe === '800' || (art === 'netzwerk' && rueck === '2') ? '6550500' : '6550600' }))));
const fest = (id, name, sap, qty) => position(id, name, [], [{ v: {}, sap }], { group: g, qty });

export default kopf({
  name: 'PX Rack',
  category: 'Racks',
  tagline: 'Standard-Netzwerkschrank mit innenliegenden Türen, 25 bis 43 HE',
  groups: [{ id: 'typ', name: 'Ausführung' }, { id: 'masse', name: 'Größe' }, { id: 'typ2', name: 'Rückseite und Wände' }, { id: 'boden', name: 'Boden und Dach' }, { id: 'ausbau', name: 'Ausbau', ansicht: 'open' }, { id: 'innen', name: '19-Zoll-Einbau', ansicht: 'open' }],
  characteristics: chars,
  rules,
  numbering: { prefix: 'PX', typeKey: 'PX {breite.code}/{hoehe.code}/{tiefe.code}' },
  positions: [
    { id: 'grund', role: 'main', name: 'PX {art.name} {breite} × {hoehe} × {tiefe} mm, RAL 7035', group: 'Grundartikel', qty: 1, keys: Object.keys(rows[0].v), rows: rows.map(x => ({ ...x, price: null })) },
    position('sockel', 'Sockel H 100', ['breite', 'tiefe'], SOCKEL, { group: g, when: [bei('sockel', 'ja')] }),
    position('boden', 'Bodenmodul mit Bürstenleisten', ['tiefe'], jeTiefe('70406'), { group: g, when: [bei('boden', 'ja')] }),
    einzel('luefter', 'Lüftermodul 2-fach', '7719300', [{ c: 'luefter', notIn: ['0'] }], { group: g, qty: '{luefter}' }),
    position('streben', 'Systemstreben 75 mm (2 Stück)', ['tiefe'], jeTiefe('70575'), { group: g, qty: '{streben}' }),
    position('cschienen', 'C-Profilschienen (2 Stück)', ['breite'], [{ v: { breite: '600' }, sap: '705350600' }, { v: { breite: '800' }, sap: '705350800' }], { group: g, qty: '{cschienen}' }),
    einzel('erdung', 'Erdungsset', '7290000', [bei('erdung', 'ja')], { group: g }),
    position('rangier', 'Rangierpanel {rangierart.name}', ['rangierart'], [{ v: { rangierart: 'kunststoff' }, sap: '7970000' }, { v: { rangierart: 'stahl1' }, sap: '7979100' }, { v: { rangierart: 'chrom75' }, sap: '7979000' }], { group: g, qty: '{rangier}' }),
    fest('buerste', 'Kabeleinführblende SnapIn (VE 2)', '507977600', '{buerstenblenden} / 2'),
    fest('blende', 'Blindblende SnapIn 1 HE (VE 10)', '507976000', '{blenden} / 10'),
    position('boeden', 'Fachboden fest 1 HE', ['art', 'rueck', 'tiefe'], boeden, { group: g, qty: '{fachboeden}' }),
    fest('auszug', 'Fachboden Vollauszug', '6760500', '{auszugboeden}'),
    position('schublade', 'Dokumentenschublade {schublade.name}', ['schublade'], [{ v: { schublade: '1' }, sap: '7963500' }, { v: { schublade: '2' }, sap: '7540500' }], { group: g, when: [{ c: 'schublade', notIn: ['ohne'] }] }),
    einzel('leuchte', 'Innenleuchte LED', '7764200', [bei('leuchte', 'ja')], { group: g }),
    position('brand', 'TITANUS RACK·SENS {brand.zusatz}', ['brand'], [{ v: { brand: '1' }, sap: '7809400' }, { v: { brand: '2' }, sap: '7809410' }], { group: 'Sicherheit', when: [{ c: 'brand', notIn: ['ohne'] }] }),
    einzel('monitoring', 'iQdata RMS 842+', '7808020', [bei('monitoring', 'ja')], { group: 'Sicherheit' }),
  ],
});
