/* PX Rack: Artikel aus dem Rack-Katalog S. 55 (Netzwerk), 57 (Rückwand), 59 (Server), Zubehör S. 60/61.
   S. 57 nennt für 600 × 2.000 mit zwei Lochwinkeln die Nummern der Breite 800 (Druckfehler). Diese zwei Ausführungen bleiben ohne Nummer. */
import { wahl, menge, mm, regelnAus, position, einzel, kopf, zeilen } from '../hilfen.mjs';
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
const nr = (serie, b, h, t, ende) => `B${serie}${b[0]}${h.slice(0, 2)}${String(t).padStart(4, '0').slice(0, 2)}${ende}`, z = (art, rueck, l, serie, e1, e0) => l.map(([breite, hoehe, tiefe, seiten]) => ({ v: { art, breite, hoehe, tiefe, rueck, ebenen: '2', seiten }, sap: nr(serie, breite, hoehe, tiefe, seiten === 'ja' ? e1 : e0) }));
const rows = [...z('netzwerk', '1', N, '75', '1222', '1202'), ...z('netzwerk', '2', NZ2, '75', '1422', '1402'), ...z('server', '1', S, '70', '3322', '3302'), ...z('server', '2', S2, '70', '3622', '3602'),
  ...['2', '1'].flatMap(e => W.map(([breite, hoehe, tiefe]) => ({ v: { art: 'wand', breite, hoehe, tiefe, rueck: 'wand', ebenen: e, seiten: 'ja' }, sap: e === '1' && breite === '600' && hoehe === '2000' ? '' : nr('75', breite, hoehe, tiefe, e === '2' ? '1722' : '1721') })))];
const chars = [wahl('art', 'Ausführung', 'typ', 'netzwerk', [['netzwerk', 'Netzwerkrack', 'Sichttür vorn, Tür hinten geschlossen'], ['server', 'Serverrack', 'Lochtüren vorn und hinten'], ['wand', 'Netzwerkrack mit Rückwand', 'für die Aufstellung an der Wand']]), wahl('breite', 'Breite', 'masse', '800', [['600', '600 mm'], ['800', '800 mm']]), wahl('hoehe', 'Höhe', 'masse', '2000', [['1200', '25 HE', '1.210 mm'], ['1600', '34 HE', '1.610 mm'], ['2000', '43 HE', '2.010 mm']]), wahl('tiefe', 'Tiefe', 'masse', '1000', ['600', '800', '1000', '1200'].map(v => [v, mm(v)])),
  wahl('rueck', 'Rückseite', 'typ2', '1', [['1', 'Tür einflüglig'], ['2', 'Tür zweiflüglig'], ['wand', 'verschraubte Rückwand']]), wahl('ebenen', '19-Zoll-Lochwinkel', 'typ2', '2', [['2', 'vorn und hinten', '4 Lochwinkel'], ['1', 'nur vorn', '2 Lochwinkel']]), wahl('seiten', 'Seitenwände', 'typ2', 'ja', [['ja', 'mit Seitenwänden'], ['nein', 'ohne, zum Anreihen']]),
  wahl('sockel', 'Sockel', 'boden', 'nein', [['nein', 'ohne'], ['ja', 'H 100, vorn und hinten belüftet']]), wahl('boden', 'Bodenmodul', 'boden', 'nein', [['nein', 'offen unter der 19-Zoll-Ebene'], ['ja', 'mit Bürstenleisten']]), wahl('luefter', 'Aktivlüfter im Dach', 'boden', '0', [['0', 'keine'], ['1', '1 Modul, 2 Lüfter'], ['2', '2 Module, 4 Lüfter'], ['3', '3 Module, 6 Lüfter']]),
  menge('rangier', 'Rangierpanel 1 HE', 'innen', 6), menge('buerstenblenden', 'Kabeleinführblende 1 HE', 'innen', 6, 0, { step: 2 }), menge('fachboeden', 'Fachboden fest 1 HE', 'innen', 4), menge('auszugboeden', 'Fachboden Vollauszug', 'innen', 3), wahl('schublade', 'Dokumentenschublade', 'innen', 'ohne', [['ohne', 'ohne'], ['1', '1 HE'], ['2', '2 HE']]), menge('blenden', 'Blindblende 1 HE', 'innen', 20, 0, { step: 10 }), wahl('leuchte', 'LED-Innenleuchte', 'innen', 'nein', [['nein', 'ohne'], ['ja', 'mit Leuchte', '7,2 W, 945 lm']])];
const g = 'Zubehör', SO = { '600|600': '703060600', '600|800': '703060800', '600|1000': '703061000', '800|600': '703080600', '800|800': '703080800', '800|1000': '703081000', '800|1200': '703081200' }, rules = regelnAus(chars, rows.map(r => r.v), ['art', 'breite', 'hoehe', 'tiefe', 'rueck', 'ebenen', 'seiten']), r = (when, then, message) => rules.push({ when, then, message });
r([{ c: 'tiefe', in: ['600'] }], { c: 'luefter', not: ['3', '2'] }, 'Bei 600 mm Tiefe sind höchstens 2 der vorbereiteten Felder für Lüftermodule nutzbar.'); r([{ c: 'hoehe', in: ['1600'] }], { c: 'luefter', not: ['3'] }, 'Bei 34 HE sind höchstens 4 Lüfter vorgesehen.');
r([{ c: 'ebenen', in: ['1'] }], { c: 'schublade', only: ['ohne', '2'] }, 'Diese Schublade braucht zwei 19-Zoll-Ebenen.'); for (const c of ['fachboeden', 'auszugboeden']) { r([{ c: 'ebenen', in: ['1'] }], { c, max: 0 }, 'Dieser Fachboden braucht zwei 19-Zoll-Ebenen.'); r([{ c: 'tiefe', in: ['600'] }], { c, max: 0 }, 'Der Ebenenabstand von 347 mm ist für diesen Fachboden zu klein.'); } r([{ c: 'tiefe', in: ['600'] }], { c: 'schublade', only: ['ohne', '2'] }, 'Die Schublade mit 1 HE braucht mehr Tiefe.');
for (const [c, max] of [['rangier', 4], ['buerstenblenden', 2], ['fachboeden', 2], ['auszugboeden', 2], ['blenden', 10]]) r([{ c: 'hoehe', in: ['1200'] }], { c, max }, 'Mehr passt nicht in 25 Höheneinheiten.'); r([{ c: 'hoehe', in: ['1600'] }], { c: 'blenden', max: 10 }, 'Mehr passt nicht in 34 Höheneinheiten.');
const f = sap => [{ v: {}, sap }], E = { 800: '6550500', 1000: '6550600', 1200: '6550600' };
export default kopf({ name: 'PX Rack', category: 'Racks', tagline: 'Standard-Netzwerkschrank mit innenliegenden Türen, 25 bis 43 HE', groups: [{ id: 'typ', name: 'Ausführung' }, { id: 'masse', name: 'Größe' }, { id: 'typ2', name: 'Rückseite und Wände' }, { id: 'boden', name: 'Boden und Dach' }, { id: 'innen', name: '19-Zoll-Einbau', ansicht: 'open' }], characteristics: chars, rules, numbering: { prefix: 'PX', typeKey: 'PX {breite.code}/{hoehe.code}/{tiefe.code}' },
  positions: [{ id: 'grund', role: 'main', name: 'PX {art.name} {breite} × {hoehe} × {tiefe} mm, RAL 7035', group: 'Grundartikel', qty: 1, keys: Object.keys(rows[0].v), rows: rows.map(x => ({ ...x, price: null })) }, position('sockel', 'Sockel H 100', ['breite', 'tiefe'], Object.entries(SO).map(([k, sap]) => ({ v: { breite: k.split('|')[0], tiefe: k.split('|')[1] }, sap })), { group: g, when: [{ c: 'sockel', in: ['ja'] }] }), position('boden', 'Bodenmodul mit Bürstenleisten', ['tiefe'], [['600', '704060600'], ['800', '704060800'], ['1000', '704061000'], ['1200', '704061200']].map(([tiefe, sap]) => ({ v: { tiefe }, sap })), { group: g, when: [{ c: 'boden', in: ['ja'] }] }),
    einzel('luefter', 'Lüftermodul 2-fach', '7719300', [{ c: 'luefter', notIn: ['0'] }], { group: g, qty: '{luefter}' }), position('rangier', 'Rangierpanel 1 HE, Kunststoffbügel', [], f('7970000'), { group: g, qty: '{rangier}' }), position('buerste', 'Kabeleinführblende SnapIn (VE 2)', [], f('507977600'), { group: g, qty: '{buerstenblenden} / 2' }), position('blende', 'Blindblende SnapIn 1 HE (VE 10)', [], f('507976000'), { group: g, qty: '{blenden} / 10' }),
    position('boeden', 'Fachboden fest 1 HE', ['tiefe'], Object.entries(E).map(([tiefe, sap]) => ({ v: { tiefe }, sap })), { group: g, qty: '{fachboeden}' }), position('auszug', 'Fachboden Vollauszug', [], f('6760500'), { group: g, qty: '{auszugboeden}' }), position('schublade', 'Dokumentenschublade {schublade.name}', ['schublade'], [{ v: { schublade: '1' }, sap: '7963500' }, { v: { schublade: '2' }, sap: '7540500' }], { group: g, when: [{ c: 'schublade', notIn: ['ohne'] }] }), einzel('leuchte', 'Innenleuchte LED', '7764200', [{ c: 'leuchte', in: ['ja'] }], { group: g })] });
