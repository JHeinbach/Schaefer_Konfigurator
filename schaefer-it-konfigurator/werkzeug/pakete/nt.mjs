/* NT Box, NT Mini Rack und NT Slimline: Rack-Katalog S. 62 bis 77, Zubehör S. 74 bis 77.
   Rangierpanels fehlen mit Absicht: die 19-Zoll-Ebene liegt nur 55 mm hinter der Vorderkante, der Bügel stößt an die Glastür. */
import { wahl, menge, mm, regelnAus, position, einzel, kopf } from './hilfen.mjs';

const HE = { 6: 350, 9: 475, 12: 625, 15: 750, 18: 875, 21: 1025 };
const g = 'Zubehör';
const GRUPPEN = [
  { id: 'typ', name: 'Ausführung' },
  { id: 'zub', name: 'Verschluss und Belüftung' },
  { id: 'innen', name: '19-Zoll-Einbau', ansicht: 'open' },
];
const bei = (c, ...werte) => ({ c, in: werte });
const MIT_PLATTE = bei('luft', 'oben', 'beide');
const PLAN = { id: 'bestueckung', name: 'Bestückung', type: 'text', default: '', maxLength: 400, internal: true, affectsNumber: true };

/* ---------- Merkmale und Artikel, die NT Box und Mini Rack gemeinsam haben ---------- */
const gemeinsam = () => [
  wahl('schloss', 'Verschluss', 'zub', 'vorreiber', [['vorreiber', 'Vorreiber', 'Schließung EK333'], ['griff', 'Griff für Profilhalbzylinder']]),
  wahl('luft', 'Kabeleinführung', 'zub', 'keine', [['keine', 'Bürstenleisten', 'im Lieferumfang'], ['zu', 'geschlossene Flanschplatten'], ['oben', 'oben 2 Aktivlüfter'], ['beide', 'oben und unten je 2 Aktivlüfter']]),
  wahl('lueftstrom', 'Anschluss der Lüfter', 'zub', 'ohne', [['ohne', 'ohne Zubehör'], ['kabel', 'Netzkabel', 'Schuko auf C13'], ['thermostat', 'Netzkabel und Thermostat']], { showIf: [MIT_PLATTE] }),
  menge('seitluefter', 'Lüfter in der Seitenwand', 'zub', 2),
  wahl('ebene2', 'Zweite 19-Zoll-Ebene', 'innen', 'nein', [['nein', 'ohne'], ['ja', 'mit 2 weiteren Lochwinkeln']]),
  menge('abfang', 'Weitere Kabelabfangschiene', 'innen', 1),
  menge('fachboeden', 'Fachboden Frontmontage 1 HE', 'innen', 2),
  menge('buerstenblenden', 'Kabeleinführblende 1 HE', 'innen', 2, 0, { step: 2 }),
  wahl('schublade', 'Dokumentenschublade', 'innen', 'ohne', [['ohne', 'ohne'], ['2', '2 HE']]),
  PLAN,
];
/** Blindblenden gibt es nur im Zehnerpack, daher erst ab 18 HE */
const blenden = () => menge('blenden', 'Blindblende 1 HE', 'innen', 10, 0, { step: 10 });
const SCHUBLADE = { when: [bei('ebene2', 'nein')], then: { c: 'schublade', only: ['ohne'] }, message: 'Die Schublade braucht zwei 19-Zoll-Ebenen.' };

const zubehoer = he => [
  einzel('griff', 'Griff für Profilhalbzylinder', '7100010', [bei('schloss', 'griff')], { group: g }),
  einzel('flansch', 'Flanschplatte, geschlossen', '7100800', [bei('luft', 'zu')], { group: g, qty: 2 }),
  einzel('luefter', 'Flanschplatte mit 2 Aktivlüftern', '7100700', [bei('luft', 'oben')], { group: g }),
  einzel('luefter2', 'Flanschplatte mit 2 Aktivlüftern', '7100700', [bei('luft', 'beide')], { group: g, qty: 2 }),
  einzel('netzkabel', 'Netzkabel Schuko auf C13', '6763200', [MIT_PLATTE, bei('lueftstrom', 'kabel', 'thermostat')], { group: g }),
  einzel('thermostat', 'Thermostat', '6763000', [MIT_PLATTE, bei('lueftstrom', 'thermostat')], { group: g }),
  position('seitluefter', 'Slimline Lüfter', [], [{ v: {}, sap: '7719400' }], { group: g, qty: '{seitluefter}' }),
  he
    ? einzel('ebene', `19-Zoll-Lochwinkel ${he} HE`, `7100${he}0`, [bei('ebene2', 'ja')], { group: g })
    : position('ebene', '19-Zoll-Lochwinkel {he.name}', ['he'], Object.keys(HE).map(h => ({ v: { he: h }, sap: `7100${h.padStart(2, '0')}0` })), { group: g, when: [bei('ebene2', 'ja')] }),
  position('abfang', 'Kabelabfangschiene', [], [{ v: {}, sap: '7110150' }], { group: g, qty: '{abfang}' }),
  position('boeden', 'Fachboden Frontmontage 1 HE, 445 × 250 mm', [], [{ v: {}, sap: '7750250' }], { group: g, qty: '{fachboeden}' }),
  position('buerste', 'Kabeleinführblende SnapIn (VE 2)', [], [{ v: {}, sap: '507977600' }], { group: g, qty: '{buerstenblenden} / 2' }),
  einzel('schublade', 'Dokumentenschublade 2 HE', '7540500', [bei('schublade', '2')], { group: g }),
  position('blende', 'Blindblende SnapIn 1 HE (VE 10)', [], [{ v: {}, sap: '507976000' }], { group: g, qty: '{blenden} / 10' }),
];

/* ---------- NT Box ---------- */
export function box() {
  const chars = [
    wahl('bauart', 'Bauart', 'typ', 'montiert', [['montiert', 'vormontiert', 'sofort einsatzbereit'], ['flat', 'Flat-Pack', 'zerlegt verpackt'], ['dreiteilig', '3-teilig', 'Mittelteil schwenkbar']]),
    wahl('he', 'Höhe', 'typ', '12', Object.entries(HE).map(([h, v]) => [h, `${h} HE`, mm(v)])),
    wahl('tiefe', 'Tiefe', 'typ', '500', [['400', '400 mm'], ['500', '500 mm'], ['600', '600 mm'], ['650', '650 mm', '500 + 150 Wandteil']]),
    wahl('stand', 'Aufstellung', 'zub', 'wand', [['wand', 'Wandmontage'], ['set', 'Wandmontage mit Montageset'], ['gummi', 'Standfüße', '11 mm hoch']]),
    ...gemeinsam(),
    blenden(),
  ];
  /** Lieferbare Ausführungen je Höhe: Bauart, Tiefe, Artikelnummer (S. 64 bis 67) */
  const rows = Object.keys(HE).flatMap(he => {
    const h = he.padStart(2, '0');
    const liste = [['montiert', '400', `73${h}400`], ['montiert', '500', `73${h}500`], ['montiert', '600', `73${h}600`], ['flat', '500', `74${h}500`]];
    if (he !== '21') liste.push(['dreiteilig', '650', `73${h}650`]);
    return liste.map(([bauart, tiefe, sap]) => ({ v: { bauart, he, tiefe }, sap, price: null }));
  });
  const rules = [
    ...regelnAus(chars, rows.map(r => r.v), ['bauart', 'he', 'tiefe']),
    { when: [bei('bauart', 'dreiteilig')], then: { c: 'stand', not: ['gummi'] }, message: 'Die 3-teilige Box hängt mit dem Wandteil an der Wand.' },
    { when: [bei('tiefe', '400')], then: { c: 'luft', not: ['beide'] }, message: 'Bei 400 mm Tiefe bleibt unten die Kabeleinführung frei.' },
    SCHUBLADE,
    { when: [bei('tiefe', '400')], then: { c: 'schublade', only: ['ohne'] }, message: 'Die Schublade ist 395 mm tief und braucht mindestens 500 mm Tiefe.' },
    { when: [bei('he', '6', '9', '12', '15')], then: { c: 'blenden', max: 0 }, message: 'Blindblenden gibt es im Zehnerpack, dafür braucht die Box 18 HE.' },
    { when: [bei('bauart', 'montiert'), bei('he', '6')], then: { c: 'abfang', max: 0 }, message: 'Eine Kabelabfangschiene liegt bei, für eine zweite ist die Box zu niedrig.' },
    { when: [bei('bauart', 'dreiteilig')], then: { c: 'abfang', max: 0 }, message: 'Die 3-teilige Box hat keine Rückwand für die Schiene.' },
  ];
  return kopf({
    name: 'NT Box',
    category: 'Wandgehäuse',
    tagline: 'Netzwerkgehäuse für Wand oder Boden, 6 bis 21 HE',
    groups: GRUPPEN,
    characteristics: chars,
    rules,
    numbering: { prefix: 'NT', typeKey: 'NT {he.code} HE T {tiefe.code}' },
    positions: [
      { id: 'grund', role: 'main', name: 'NT Box {bauart.name}, {he.name}, 570 × {he.zusatz} × {tiefe.name}, RAL 7035', group: 'Grundartikel', qty: 1, keys: ['bauart', 'he', 'tiefe'], rows },
      einzel('set', 'Montageset für Wandbefestigung', '7100900', [bei('stand', 'set')], { group: g }),
      einzel('fuesse', 'Standfüße', '7110500', [bei('stand', 'gummi')], { group: g }),
      ...zubehoer(),
    ],
  });
}

/* ---------- NT Mini Rack ---------- */
export function mini() {
  const chars = [
    wahl('tuer', 'Fronttür', 'typ', 'glas', [['glas', 'Glas', 'ESG 4 mm'], ['loch', 'perforiert', 'Stahlblech']]),
    ...gemeinsam(),
    blenden(),
  ];
  return kopf({
    name: 'NT Mini Rack 18 HE',
    category: 'Wandgehäuse',
    tagline: 'Kompaktes Standrack, 570 × 910 × 600 mm',
    groups: GRUPPEN,
    characteristics: chars,
    rules: [SCHUBLADE],
    numbering: { prefix: 'NTM' },
    positions: [
      { id: 'grund', role: 'main', name: 'NT Mini Rack 18 HE, Tür {tuer.name}, RAL 7035', group: 'Grundartikel', qty: 1, keys: ['tuer'], rows: [{ v: { tuer: 'glas' }, sap: '7318680', price: null }, { v: { tuer: 'loch' }, sap: '7318690', price: null }] },
      ...zubehoer(18),
    ],
  });
}

/* ---------- NT Slimline ---------- */
export function slim() {
  const chars = [
    wahl('he', 'Größe', 'typ', '4', [['4', '4 HE', 'Breite 245 mm'], ['6', '6 HE', 'Breite 350 mm']]),
    wahl('luefter', 'Slimline Lüfter', 'zub', 'nein', [['nein', 'ohne'], ['ja', 'mit Lüfter 120 × 120 × 20 mm']]),
    PLAN,
  ];
  return kopf({
    name: 'NT Box Slimline',
    category: 'Wandgehäuse',
    tagline: 'Flach an der Wand, Geräte stehen senkrecht',
    groups: GRUPPEN.filter(x => x.id !== 'innen'),
    characteristics: chars,
    numbering: { prefix: 'NTS' },
    positions: [
      { id: 'grund', role: 'main', name: 'NT Box Slimline {he.name}, 600 × 600 mm, RAL 7035', group: 'Grundartikel', qty: 1, keys: ['he'], rows: [{ v: { he: '4' }, sap: '7317000', price: null }, { v: { he: '6' }, sap: '7318000', price: null }] },
      einzel('luefter', 'Slimline Lüfter', '7719400', [bei('luefter', 'ja')], { group: g }),
    ],
  });
}
