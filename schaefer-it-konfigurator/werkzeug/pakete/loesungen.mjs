/* OCP Rack, Sockelgestell, Filialschrank, Micro und Mini DC. Quellen: Produktseiten und Factsheets SCHÄFER IT-Systems; Artikelnummern dieser Lösungen sind nicht veröffentlicht */
import { wahl, menge, position, einzel, kopf, FARBE, mm, schubladeRegel } from './hilfen.mjs';
import { PDU_ARTEN } from '../bau/pdu-arten.js';
import { STUFEN, AUSSEN, edgePlan } from '../bau/edge.js';
import { KWS } from '../bau/auslegung.js';
import { pduName, pduZusatz } from './is1.mjs';
import { steuerWahl, steuergeraete } from './zutritt.mjs';
const jn = (id, name, group, start, zusatz = '', rest = {}) => wahl(id, name, group, start, [['nein', 'ohne'], ['ja', 'mit', zusatz]], rest), ohneNr = (name, keys, rows) => ({ id: 'grund', role: 'main', name, group: 'Grundartikel', qty: 1, keys, rows: rows.map(v => ({ v, sap: '', price: null })) }), farbe = (f, group) => ({ ...FARBE(f), group });
/** Vernetzte Griffe der Lösungen; den e-lock 1150 Basic gibt es hier nicht */
const GRIFF_ARTEN = ['funk', 'kabel'];
const griffe = group => wahl('schloss', 'Griff', group, 'griff', [['griff', 'Schwenkhebelgriff'], ['funk', 'e-lock Griff, Funk', 'RFID im Griff'], ['kabel', 'e-lock Griff, verkabelt', 'RFID im Griff'], ['allein', 'e-lock Griff, stand-alone', 'RFID im Griff, ohne Steuergerät']]);
const griffPos = qty => position('griffe', '{schloss.name}', ['schloss'], [['funk', '7809010'], ['kabel', '7809000'], ['allein', '7809020']].map(([s, sap]) => ({ v: { schloss: s }, sap })), { group: 'Zubehör', qty, when: [{ c: 'schloss', notIn: ['griff'] }] });
const g = 'Zubehör', RMS = einzel('rms', 'iQdata RMS 842+', '7808020', [{ c: 'monitoring', in: ['ja'] }], { group: g }), UQD = ['02', '04', '06', '08'];
/* ---------- OCP Rack (Produktseite SCHÄFER; Maße nach Open Rack V3, siehe masse.js, Gruppe ocp) ---------- */
export const ocp = () => {
  const ja = c => [{ c, in: ['ja'] }], zubehoer = (id, name, when, qty = 1) => einzel(id, name, '', when, { group: g, qty, missing: 'ignore' });
  return kopf({
    name: 'OCP Rack', category: 'Racks', tagline: '21-Zoll-Rack nach Open Rack V3 mit Stromschiene und Flüssigkeitskühlung',
    groups: [{ id: 'typ', name: 'Rack' }, { id: 'strom', name: 'Strom' }, { id: 'kuehl', name: 'Kühlung' }], numbering: { prefix: 'OCP' },
    characteristics: [
      wahl('art', 'Einbauraum', 'typ', 'rein', [['rein', '21 Zoll', '44 OU zu 48 mm'], ['misch', '19 und 21 Zoll gemischt', 'unten 16 HE, darüber 29 OU']]),
      farbe('9005', 'typ'),
      jn('seiten', 'Seitenwände', 'typ', 'nein'),
      wahl('tuer', 'Türen', 'typ', 'ohne', [['ohne', 'ohne'], ['hinten', 'hinten', 'gelocht, 81 % freie Fläche'], ['beide', 'vorn und hinten', 'gelocht, mit BackCooler nur vorn']]),
      menge('schienen', 'Auflageschienen, Paare', 'typ', 44, 17),
      jn('beispiel', 'Beispielgeräte', 'typ', 'ja', 'nur Ansicht'),
      jn('busbar', '48-V-Stromschiene', 'strom', 'ja'),
      menge('powershelf', 'Powershelf 1 OU, 15 kW', 'strom', 6, 4),
      menge('bbu', 'Batterieeinschub 1 OU, 15 kW', 'strom', 6, 0),
      wahl('kuehlung', 'Kühlung', 'kuehl', 'dlc', [['ohne', 'ohne'], ['dlc', 'InRack DLC', 'Direktwasserkühlung'], ['back', 'BackCooler', 'Kühltür'], ['beide', 'InRack DLC und BackCooler']]),
      wahl('leistung', 'InRack DLC', 'kuehl', 'extreme', [['standard', 'Standard', 'bis 50 kW'], ['extreme', 'Extreme', 'bis 150 kW']], { showIf: [{ c: 'kuehlung', in: ['dlc', 'beide'] }], neutral: 'standard' }),
      jn('manifold', 'Manifolds, 2 Stück', 'kuehl', 'ja'),
      wahl('uqd', 'Kupplung', 'kuehl', '04', UQD.map(u => [u, `UQD${u}`]), { showIf: [{ c: 'manifold', in: ['ja'] }], neutral: '04' }),
      { id: 'bestueckung', name: 'Bestückung', type: 'text', default: '', maxLength: 400, internal: true, affectsNumber: true },
    ],
    rules: [
      { when: [{ c: 'busbar', in: ['nein'] }], then: { c: 'powershelf', max: 0 }, message: 'Das Powershelf speist die Stromschiene und braucht sie deshalb.' },
      { when: [{ c: 'busbar', in: ['nein'] }], then: { c: 'bbu', max: 0 }, message: 'Der Batterieeinschub stützt die Stromschiene und braucht sie deshalb.' },
      { when: [{ c: 'kuehlung', in: ['back', 'beide'] }], then: { c: 'tuer', only: ['ohne', 'beide'] }, message: 'Der BackCooler ersetzt die Tür auf der Rückseite.' },
    ],
    positions: [
      ohneNr('OCP Rack {art.name}, 600 × 2.286 × 1.068 mm, {farbe.name}', ['farbe'], [{ farbe: '7035' }, { farbe: '9005' }]),
      zubehoer('busbar', '48-V-Stromschiene', ja('busbar')),
      zubehoer('powershelf', 'Powershelf 1 OU, 6 Netzteile', [{ c: 'powershelf', min: 1 }], '{powershelf}'),
      zubehoer('bbu', 'Batterieeinschub 1 OU, 6 Module', [{ c: 'bbu', min: 1 }], '{bbu}'),
      zubehoer('dlc', 'InRack DLC {leistung.name}', [{ c: 'kuehlung', in: ['dlc', 'beide'] }]),
      zubehoer('back', 'BackCooler B 600', [{ c: 'kuehlung', in: ['back', 'beide'] }]),
      zubehoer('manifold', 'Manifold {uqd.name}', ja('manifold'), 2),
      zubehoer('schienen', 'Auflageschienen 21 Zoll, Paar', [{ c: 'schienen', min: 1 }], '{schienen}'),
      zubehoer('seiten', 'Seitenwand', ja('seiten'), 2),
      zubehoer('tuer1', 'Tür gelocht, hinten', [{ c: 'tuer', in: ['hinten', 'beide'] }, { c: 'kuehlung', notIn: ['back', 'beide'] }]),
      zubehoer('tuer2', 'Tür gelocht, vorn', [{ c: 'tuer', in: ['beide'] }]),
    ],
  });
};
/* ---------- IS-1 Sockelgestell (Flyer 0244/06.26) ---------- */
export const gestell = () => kopf({
  name: 'IS-1 Sockelgestell', category: 'Racks', tagline: 'Aufbauhöhe 200 bis 600 mm für Kabel und Rohre unter dem Rack, bis 2.000 kg',
  groups: [{ id: 'typ', name: 'Ausführung' }], numbering: { prefix: 'SG' }, umgebung: 'beton',
  characteristics: [
    wahl('hoehe', 'Aufbauhöhe', 'typ', '300', [['200', '200 mm'], ['300', '300 mm'], ['400', '400 mm', '200 + 200'], ['500', '500 mm', '300 + 200'], ['600', '600 mm', '300 + 300']]),
    wahl('breite', 'Rackbreite', 'typ', '800', [['300', mm(300), 'für SideCooler'], ...['600', '700', '800'].map(v => [v, mm(v)])]),
    wahl('tiefe', 'Racktiefe', 'typ', '1200', ['1000', '1200'].map(v => [v, mm(v)])),
    menge('anzahl', 'Gestelle nebeneinander', 'typ', 4, 1, { min: 1 }),
    farbe('9005', 'typ'),
    wahl('ansicht', 'Darstellung', 'typ', 'rack', [['rack', 'mit IS-1 Rack'], ['einzeln', 'nur das Gestell']]),
  ],
  positions: [{ ...ohneNr('IS-1 Sockelgestell H {hoehe}, {breite} × {tiefe} mm, {farbe.name}', ['farbe'], [{ farbe: '7035' }, { farbe: '9005' }]), qty: '{anzahl}' }],
});

/* ---------- Einbauten für Filialschrank, Micro und Mini DC: dieselben Artikel wie im IS-1 Rack (is1.mjs) ---------- */
const beide = (v, nr, nr2 = String(Number(nr) + 50)) => [{ v: { ...v, farbe: '7035' }, sap: nr }, { v: { ...v, farbe: '9005' }, sap: nr2 }];
/** Doppelter Rangierbügel: braucht 137 mm Rangierraum (Rack-Katalog S. 78). Den hat nur der Micro DC 50 kW, dort sitzt die vordere Ebene auf 162,5 mm */
const BUEGEL_110 = ['chrom110', 'Stahl doppelt, 110 mm'];
const einbauten = (group, tief = false) => [
  { id: 'bestueckung', name: 'Bestückung', type: 'text', default: '', maxLength: 900, internal: true, affectsNumber: true },
  wahl('verkabelung', 'Beispielkabel', group, 'nein', [['nein', 'ohne'], ['ja', 'anzeigen', 'nur Ansicht']], { showIf: [{ c: 'bestueckung', filled: true }] }),
  menge('rangier', 'Rangierpanel 1 HE', group, 6),
  wahl('rangierart', 'Rangierbügel', group, 'kunststoff', [['kunststoff', 'Kunststoff, 56 mm'], ['stahl1', 'gekantet, 70 mm'], ['chrom75', 'Stahl verchromt, 75 mm'], ...(tief ? [BUEGEL_110] : [])], { showIf: [{ c: 'rangier', min: 1 }] }),
  menge('buerstenblenden', 'Kabeleinführblende 1 HE', group, 2, 0, { step: 2 }),
  menge('fachboeden', 'Fachboden fest 1 HE', group, 3),
  menge('auszugboeden', 'Fachboden Vollauszug', group, 2),
  wahl('schublade', 'Dokumentenschublade', group, 'ohne', [['ohne', 'ohne'], ['1', '1 HE'], ['2', '2 HE']]),
  menge('blenden', 'Blindblende 1 HE', group, 10, 0, { step: 10 }),
  wahl('leuchte', 'LED-Innenleuchte', group, 'nein', [['nein', 'ohne'], ['ja', 'mit Leuchte', '7,2 W, 945 lm']]),
];
/** tiefen: Tiefe → Ebenenabstand (bestimmt den Fachboden) */
const einbauPos = (group, tiefen, tief = false) => [
  position('rangier', 'Rangierpanel {rangierart.name}', ['rangierart', 'farbe'], [['kunststoff', '7970000', '7970050'], ['stahl1', '7979100', '7979250'], ['chrom75', '7979000', '7979050'], ['chrom110', '7979600', '7979650']].filter(([a]) => tief || a !== BUEGEL_110[0]).flatMap(([a, x, y]) => beide({ rangierart: a }, x, y)), { group, qty: '{rangier}' }),
  position('buerste', 'Kabeleinführblende SnapIn (VE 2)', ['farbe'], beide({}, '507977600'), { group, qty: '{buerstenblenden} / 2' }),
  position('blende', 'Blindblende SnapIn 1 HE (VE 10)', ['farbe'], beide({}, '507976000'), { group, qty: '{blenden} / 10' }),
  position('boeden', 'Fachboden fest 1 HE', ['tiefe', 'farbe'], Object.entries(tiefen).flatMap(([tiefe, e]) => beide({ tiefe }, e >= 622 ? '6550600' : '6550500')), { group, qty: '{fachboeden}' }),
  position('auszug', 'Fachboden Vollauszug', ['farbe'], beide({}, '6760500'), { group, qty: '{auszugboeden}' }),
  position('schublade', 'Dokumentenschublade {schublade.name}', ['schublade', 'farbe'], [...beide({ schublade: '1' }, '7963500'), ...beide({ schublade: '2' }, '7540500', '7800015')], { group, when: [{ c: 'schublade', notIn: ['ohne'] }] }),
  einzel('leuchte', 'Innenleuchte LED', '7764200', [{ c: 'leuchte', in: ['ja'] }], { group }),
];
const pduWerte = l => l.map(n => [n, pduName(PDU_ARTEN[n]), pduZusatz(PDU_ARTEN[n])]);
const ohneArtikel = (id, name, when, rest = {}) => einzel(id, name, '', when, { group: g, missing: 'ignore', ...rest });
/** Sensoren gehören zum RMS, ihre Zahl hängt vom Aufbau ab: eine Zeile zum Klären statt einer erfundenen Menge */
const sensoren = (text, ...when) => ohneArtikel('sensoren', text, [{ c: 'monitoring', in: ['ja'] }, ...when]);
const MONTAGESET = 'IS-1 Montageset Smart PDU 1';
const regel = (c, werte, then, message) => ({ when: [{ c, in: werte }], then, message });

/* ---------- Filialschrank (Produktseite, Flyer 03.21) ---------- */
const PDU_FILIALE = ['7860100', '7860204', '7860112', '7860206'];
export const filiale = () => kopf({
  name: 'Filialschrank', category: 'Edge', tagline: 'IT-Schrank für Filialen und Werkhallen, IP54, mit Rammschutzpalette',
  groups: [{ id: 'typ', name: 'Schrank' }, { id: 'schutz', name: 'Schutz' }, { id: 'innen', name: 'Einbau', ansicht: 'open' }], numbering: { prefix: 'FS' }, umgebung: 'beton',
  characteristics: [
    wahl('breite', 'Breite', 'typ', '800', [['600', '600 mm'], ['800', '800 mm']]),
    wahl('hoehe', 'Höhe', 'typ', '2000', [['1200', '1.200 mm', '25 HE'], ['2000', '2.000 mm', '43 HE'], ['2200', '2.200 mm', '47 HE']]),
    wahl('tiefe', 'Tiefe', 'typ', '1000', [['800', '800 mm'], ['1000', '1.000 mm'], ['1200', '1.200 mm']]),
    farbe('7035', 'typ'),
    wahl('tuer', 'Fronttür', 'typ', 'zu', [['zu', 'geschlossen', 'mit Filterlüfter'], ['glas', 'Glastür', 'ohne Lüfter, Kühlung auf Anfrage']]),
    wahl('schutzart', 'Schutzart', 'schutz', '54', [['20', 'IP20'], ['54', 'IP54']]),
    jn('palette', 'Rammschutzpalette', 'schutz', 'ja', 'mit Hubwagen fahrbar'),
    jn('daemmung', 'Schalldämmung', 'schutz', 'nein', 'Akustikmatten'),
    griffe('schutz'),
    steuerWahl('schutz', GRIFF_ARTEN),
    jn('usv', 'USV', 'innen', 'nein', '3 HE'),
    jn('monitoring', 'Monitoring RMS 842+', 'innen', 'nein', '1 HE'),
    menge('pdus', 'Rack PDU', 'innen', 2),
    wahl('pdu', 'Ausführung der PDU', 'innen', '7860206', pduWerte(PDU_FILIALE), { showIf: [{ c: 'pdus', min: 1 }] }),
    ...einbauten('innen'),
  ],
  rules: [
    schubladeRegel(['1000', '1200']),
    regel('hoehe', ['1200'], { c: 'pdu', only: ['7860100', '7860204'] }, 'In 1.200 mm Höhe passen nur die kurzen PDUs.'),
    ...[['rangier', 4], ['fachboeden', 2], ['auszugboeden', 2], ['blenden', 0]].map(([c, max]) => regel('hoehe', ['1200'], { c, max }, 'Mehr passt nicht in 25 Höheneinheiten.')),
  ],
  positions: [
    ohneNr('Filialschrank {breite} × {hoehe} × {tiefe} mm, {farbe.name}, {schutzart.name}', ['farbe'], [{ farbe: '7035' }, { farbe: '9005' }]),
    einzel('luefter', 'Filterlüfter 250 × 250 mm', '7680500', [{ c: 'tuer', in: ['zu'] }], { group: g }),
    einzel('austritt', 'Austrittsfilter 250 × 250 mm', '7681500', [{ c: 'tuer', in: ['zu'] }, { c: 'tiefe', in: ['800'] }], { group: g, qty: 2 }),
    einzel('austritt4', 'Austrittsfilter 250 × 250 mm', '7681500', [{ c: 'tuer', in: ['zu'] }, { c: 'tiefe', in: ['1000', '1200'] }], { group: g, qty: 4 }),
    ohneArtikel('palette', 'Rammschutzpalette', [{ c: 'palette', in: ['ja'] }]),
    ohneArtikel('daemmung', 'Schalldämmung', [{ c: 'daemmung', in: ['ja'] }]),
    griffPos(2),
    ...steuergeraete([2], { group: g, arten: GRIFF_ARTEN }),
    ohneArtikel('usv', 'USV 3 HE', [{ c: 'usv', in: ['ja'] }]),
    RMS,
    sensoren('Sensoren zum RMS nach Planung: Temperatur, Feuchte, Türen'),
    position('pdu', 'iFlex Rack PDU {pdu.name}', ['pdu'], PDU_FILIALE.map(p => ({ v: { pdu: p }, sap: p })), { group: g, qty: '{pdus}' }),
    einzel('pduwinkel', MONTAGESET, '7782740', [{ c: 'pdus', min: 1 }], { group: g, qty: '{pdus}' }),
    ...einbauPos(g, { 800: 547, 1000: 747, 1200: 747 }),
  ],
});

/* ---------- Micro DC und Mini DC (Produktseiten, Edge-Konfigurator, Bedienungsanleitung Edge Rack/Row) ---------- */
/** PDUs nach dem Ausgang der USV, die übliche zuerst. Bis 10 kVA ist er einphasig, auch wenn das System selbst dreiphasig eingespeist wird (Anleitung S. 13, Datenblatt 0090/03.24).
    Micro DC 2: nur messende oder schaltbare PDUs, mit RCM (Edge-Konfigurator, Produktseite). Eingang C20 mit 16 A angenommen, passend zur USV mit 3 kVA */
const PDU_KLEIN = ['7860302', '7860312'];
const PDU_1PH = ['7860204', '7860116', '7860304', '7860214', '7860314'];
const PDU_3PH = ['7860206', '7860112', '7860306', '7860216', '7860226', '7860208', '7860308'];
/** 50 kW: iFlex gibt es bis 3 × 63 A und 44 kVA (Power-Katalog S. 22), Artikelnummer nicht veröffentlicht. Basic bietet der Edge-Konfigurator hier nicht an */
const PDU_GROSS = [['63e', 'Smart, Messung am Eingang, 3 × 63 A', 'Zahl und Typ auf Anfrage'], ['63s', 'Smart, schaltbar, 3 × 63 A', 'Zahl und Typ auf Anfrage']];
const GROSS = PDU_GROSS.map(([id]) => id);
const pduGruppe = (art, k) => (k === '50' ? 'gross' : STUFEN[art][k].kva <= 3 ? 'klein' : STUFEN[art][k].kva <= 10 ? 'ein' : 'drei');
const PDU_GRUND = {
  klein: 'Beim Micro DC 2 kW messen die PDUs selbst, mit Differenzstrommessung.',
  ein: 'Die USV mit bis zu 10 kVA gibt einphasig ab, deshalb sind auch die PDUs einphasig.',
  drei: 'Ab 15 kVA gibt die USV dreiphasig ab.',
  gross: 'Für 50 kW reichen die Standard-PDUs nicht.',
};
const zahl = x => x.toLocaleString('de-DE');
/** Freie Höheneinheiten mit allen Vorgaben, dieselbe Rechnung wie im Modell */
const freieHe = (art, leistung, hoehe) => {
  const luft = STUFEN[art][leistung].kuehlung === 'luft';
  const P = edgePlan({ leistung, hoehe, tiefe: '1200', usv: 'ja', monitoring: luft ? 'nein' : 'ja', brand: luft ? 'ohne' : '2' }, art);
  return P.felder.reduce((a, n) => a + n, 0) - P.liste.reduce((a, q) => a + q.hoehe, 0);
};
/** o: { kurz, name, tagline, start, pdu, art: 'micro' | 'mini', texte: Leistung → Zusatz } */
const edge = o => {
  const S = STUFEN[o.art], stufen = Object.keys(S), racks = k => [...S[k].teile].filter(t => t === 'r').length, kuehler = stufen.filter(k => S[k].teile.includes('s'));
  const jeRacks = [...new Set(stufen.map(racks))].map(n => [n, stufen.filter(k => racks(k) === n)]), bei = (c, ...werte) => ({ c, in: werte });
  const pdus = { klein: PDU_KLEIN, ein: PDU_1PH, drei: PDU_3PH, gross: GROSS }, gruppen = Object.keys(pdus).sort((a, b) => pdus[b].includes(o.pdu) - pdus[a].includes(o.pdu)).map(q => [q, stufen.filter(k => pduGruppe(o.art, k) === q)]).filter(([, l]) => l.length), kleine = gruppen.filter(([q]) => q !== 'gross').flatMap(([q]) => pdus[q]);
  const kws = stufen.filter(k => AUSSEN[k]).flatMap(k => AUSSEN[k].map((kw, i) => { const q = KWS.find(x => Math.round(x.kw) === kw), master = AUSSEN[k].length > 1 && i === 0; return einzel(`kws${k}${i}`, `Kaltwassersatz ${q.name} mit freier Kühlung${AUSSEN[k].length > 1 ? (master ? ', Master' : ', Slave') : ''}`, master ? q.master : q.slave, [bei('aussen', 'ja'), bei('leistung', k)], { group: g }); }));
  return kopf({
    name: o.name, category: 'Edge', tagline: o.tagline, numbering: { prefix: o.kurz },
    groups: [{ id: 'typ', name: 'Rechenzentrum' }, { id: 'schrank', name: 'Schrank' }, { id: 'innen', name: 'Strom und Sicherheit' }, { id: 'einbau', name: 'Einbauten', ansicht: 'open' }],
    characteristics: [
      wahl('leistung', 'IT-Leistung', 'typ', o.start, stufen.map(k => [k, `${k} kW`, `${o.texte[k]}, ${freieHe(o.art, k, '2200')} HE frei, bei 2.000 mm Höhe ${freieHe(o.art, k, '2000')}`])),
      jn('usv', 'USV', 'typ', 'ja', 'Leistung wie das System'),
      jn('aussen', 'Außeneinheit', 'typ', 'nein', 'Kaltwassersatz mit freier Kühlung'),
      jn('wasser', 'Wasseraufbereitung', 'typ', 'nein', 'für den Kühlkreis'),
      wahl('hoehe', 'Höhe', 'schrank', '2200', [['2000', '2.000 mm', '43 HE je Rack'], ['2200', '2.200 mm', '47 HE je Rack']]),
      wahl('tiefe', 'Tiefe', 'schrank', '1200', [['1200', '1.200 mm']]),
      farbe('7035', 'schrank'),
      wahl('vorn', 'Fronttür', 'schrank', 'glas', [['glas', 'Sichttür'], ['zu', 'geschlossen']]),
      wahl('hinten', 'Rücktür', 'schrank', 'zu', [['zu', 'einflügelig'], ['zu2', 'zweiflügelig']]),
      wahl('sockel', 'Sockel', 'schrank', '0', [['0', 'ohne'], ['100', '100 mm'], ['200', '200 mm'], ...[300, 400, 500, 600].map(h => [`g${h}`, `Sockelgestell ${h} mm`, 'trägt bis 2.000 kg samt Schrank'])]),
      { ...griffe('schrank'), default: 'allein' },
      steuerWahl('schrank', GRIFF_ARTEN),
      wahl('pdu', 'Rack PDU, 2 je Rack', 'innen', o.pdu, [...pduWerte(kleine), ...(gruppen.some(([q]) => q === 'gross') ? PDU_GROSS : [])]),
      jn('monitoring', 'Monitoring RMS 842+', 'innen', 'ja', '1 HE'),
      wahl('brand', 'Brandfrüherkennung', 'innen', '2', [['ohne', 'ohne'], ['1', 'TITANUS RACK·SENS 1 HE', 'nur Früherkennung'], ['2', 'TITANUS RACK·SENS 2 HE', 'mit Löscheinheit']]),
      ...einbauten('einbau', o.art === 'micro'),
    ],
    rules: [
      schubladeRegel(['1200']),
      ...gruppen.map(([q, l]) => regel('leistung', l, { c: 'pdu', only: pdus[q] }, PDU_GRUND[q])),
      ...(o.art === 'micro' ? [
        regel('leistung', ['2', '6', '10'], { c: 'rangierart', not: ['chrom110'] }, 'Der doppelte Bügel mit 110 mm braucht 137 mm Rangierraum vor der 19-Zoll-Ebene, hier sind es 112 mm.'),
        regel('leistung', ['2'], { c: 'brand', only: ['ohne'] }, 'Beim Micro DC 2 kW gibt es keine Brandfrüherkennung.'),
        regel('leistung', ['2'], { c: 'monitoring', only: ['nein'] }, 'Beim Micro DC 2 kW hängen die Sensoren an den PDUs.'),
        regel('leistung', ['2'], { c: 'aussen', only: ['nein'] }, 'Der Micro DC 2 kW wird mit Raumluft gekühlt.'),
        regel('leistung', ['2'], { c: 'wasser', only: ['nein'] }, 'Der Micro DC 2 kW hat keinen Wasserkreis.'),
        regel('leistung', ['2', '50'], { c: 'hinten', only: ['zu'] }, 'Bei 2 kW und 50 kW ist die Rücktür einflügelig.'),
      ] : []),
    ],
    positions: [
      ohneNr(`${o.name} {leistung.name}, {farbe.name}`, ['farbe'], [{ farbe: '7035' }, { farbe: '9005' }]),
      ...stufen.map(k => ohneArtikel(`usv${k}`, `USV ${S[k].kva} kVA, ${S[k].minuten} min bei ${zahl(S[k].kva * S[k].cosphi)} kW${S[k].usv.length ? '' : ', Standgerät'}`, [bei('usv', 'ja'), bei('leistung', k)])),
      ...jeRacks.flatMap(([n, l]) => [
        position(`pdu${n}`, 'iFlex Rack PDU {pdu.name}', ['pdu'], kleine.map(p => ({ v: { pdu: p }, sap: p })), { group: g, qty: 2 * n, when: [bei('leistung', ...l), ...(gruppen.some(([q]) => q === 'gross') ? [{ c: 'pdu', notIn: GROSS }] : [])] }),
        einzel(`pduwinkel${n}`, MONTAGESET, '7782740', [bei('leistung', ...l)], { group: g, qty: 2 * n }),
        { ...griffPos(2 * n), id: `griffe${n}`, when: [{ c: 'schloss', notIn: ['griff'] }, bei('leistung', ...l)] },
        ...steuergeraete(Array(n).fill(2), { group: g, arten: GRIFF_ARTEN, id: `-${n}`, when: [bei('leistung', ...l)] }),
        ohneArtikel(`sockel${n}`, 'Sockel H {sockel.name}', [bei('sockel', '100', '200'), bei('leistung', ...l)], { qty: n }),
        ohneArtikel(`gestell${n}`, '{sockel.name}', [{ c: 'sockel', notIn: ['0', '100', '200'] }, bei('leistung', ...l)], { qty: n }),
        ...(n > 1 ? [einzel(`rmsmehr${n}`, 'Erweiterungseinheit zum RMS, 8 Anschlüsse', '7808100', [bei('monitoring', 'ja'), bei('leistung', ...l)], { group: g, qty: n - 1 })] : []),
        ...(n > 2 ? [ohneArtikel(`loeschung${n}`, 'Weitere Lösch- und Meldeeinheit, zusammen 3 HE', [bei('brand', '2'), bei('leistung', ...l)])] : []),
      ]),
      ...(gruppen.some(([q]) => q === 'gross') ? [ohneArtikel('pdugross', 'iFlex Rack PDU {pdu.name}, Zahl und Typ auf Anfrage', [bei('pdu', ...GROSS)], { qty: 2 })] : []),
      ...(gruppen.some(([q]) => q === 'klein') ? [einzel('pdusensor', 'Temperatur- und Feuchtesensor für Smart PDU', '7869999', [bei('pdu', ...PDU_KLEIN)], { group: g, qty: 2 })] : []),
      ...(kuehler.length ? [ohneArtikel('sockelk', 'Sockel H {sockel.name}, Breite 300 mm für den SideCooler', [bei('sockel', '100', '200'), bei('leistung', ...kuehler)]), ohneArtikel('gestellk', '{sockel.name}, Breite 300 mm für den SideCooler', [{ c: 'sockel', notIn: ['0', '100', '200'] }, bei('leistung', ...kuehler)])] : []),
      RMS,
      sensoren('Sensoren zum RMS nach Planung: Temperatur, Feuchte, Türen und Erschütterung'),
      position('brand', '{brand.name}', ['brand'], [{ v: { brand: '1' }, sap: '7809400' }, { v: { brand: '2' }, sap: '7809410' }], { group: g, when: [{ c: 'brand', notIn: ['ohne'] }] }),
      ...kws,
      ohneArtikel('wasser', 'Wasseraufbereitung', [bei('wasser', 'ja')]),
      ...einbauPos(g, { 1200: 747 }, o.art === 'micro'),
    ],
  });
};
export const micro = () => edge({ kurz: 'MDC', name: 'Micro DC', art: 'micro', start: '10', pdu: '7860204', tagline: 'Rechenzentrum in einem Schrank, 2 bis 50 kW', texte: { 2: 'Luftkühlung', 6: 'Slot-InCooler', 10: 'SideCooler', 50: 'SideCooler und InRack DLC' } });
export const mini = () => edge({ kurz: 'MINI', name: 'Mini DC', art: 'mini', start: '20', pdu: '7860206', tagline: 'Rechenzentrum aus zwei bis vier Racks, 10 bis 30 kW', texte: { 10: '2 Racks', 15: '2 Racks', 20: '3 Racks', 30: '4 Racks' } });
