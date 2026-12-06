/* =====================================================================
   AST31 – Produktdaten (Katalog)
   ---------------------------------------------------------------------
   Alles, was der Konfigurator über den AST31-Baukasten weiß: Farben, Grundtische, Zubehör mit Artikelnummern
   (Typenkatalog = SAS-Nummer, Web = Nummer des SCHÄFER-Web-Konfigurators /konfigurator/ast), Preise des
   Web-Konfigurators und Maße. Jede Angabe trägt ihre Belegklasse (A Herstellerangabe, B Foto, C abgeleitet,
   D Annahme) – Quellen in QUELLEN.md.
   Läuft im Browser und in Node (Tests), daher ohne DOM.
   ===================================================================== */

// RAL-Farben (sRGB-Näherung der RAL-Werte) – Pulverlack seidenmatt
export const FARBEN = {
  '7035': { name: 'Lichtgrau', ral: 'RAL 7035', hex: '#C5C7C4' },
  '9006': { name: 'Weißaluminium', ral: 'RAL 9006', hex: '#A1A1A0', metall: true, render: '#C6C8C9' },   // render: an die Shopfotos angeglichen
  '7016': { name: 'Anthrazitgrau', ral: 'RAL 7016', hex: '#383E42' },
  '5010': { name: 'Enzianblau', ral: 'RAL 5010', hex: '#0E4C8C' },
  '024': { name: 'Schwarz', ral: 'schwarz', hex: '#1E1E1E' },
  '050': { name: 'Weiß', ral: 'weiß', hex: '#ECECE7' },
};

// Arbeitsplatten (A: Produktinformation S. 3/4)
export const PLATTEN = {
  D11: { name: 'Melaminharz', kurz: 'D11', dicke: 25, kante: 2, dekor: 'Lichtgrau', hex: '#D9DAD6',
    text: 'Spanplatte 25 mm, Melaminharz, 2 mm ABS-Kante' },
  MP: { name: 'Multiplex Buche', kurz: 'MP', dicke: 30, kante: 0, dekor: 'Buche', hex: '#D8B58A',
    text: 'Multiplex Buche 30 mm, querverleimt, gerundete Kanten' },
};

export const BREITEN = [750, 1500, 2000];
export const TIEFE = 800;

// Antriebe (A: Typenkatalog S. 2/4, Produktinformation S. 2/3/7; Shop: MP-Höhen +5 mm)
export const ANTRIEBE = {
  manuell: { name: 'Manuell', lang: 'Manuell höhenverstellbar', gestell: '4-Fuß-Stahlrohrgestell, Rohr-in-Rohr',
    last: 500, hoehe: { D11: [800, 1030], MP: [805, 1035] }, farben: ['7035', '9006'] },
  el: { name: 'Elektrisch', lang: 'Elektrisch höhenverstellbar', gestell: 'T-Fuß-Gestell Aluminium, Spindelhubantrieb mit Synchronsteuerung',
    last: 400, hoehe: { D11: [725, 1150], MP: [730, 1155] }, farben: ['9006'] },
};

// Grundtische: Artikelnummer [Antrieb][Breite][Gestell][Platte]; Web-Preise (EUR)
export const TISCHE = {
  manuell: {
    750: { '7035': { D11: 403871, MP: 403872 }, '9006': { D11: 403873, MP: 403874 }, preis: { D11: 399, MP: 419 } },
    1500: { '7035': { D11: 403879, MP: 403880 }, '9006': { D11: 403881, MP: 403882 }, preis: { D11: 419, MP: 499 } },
    2000: { '7035': { D11: 403883, MP: 403884 }, '9006': { D11: 403885, MP: 403886 }, preis: { D11: 499, MP: 529 } },
  },
  el: {
    750: { '9006': { D11: 403887, MP: 403888 }, preis: { D11: 2799, MP: 2799 } },
    1500: { '9006': { D11: 403891, MP: 403892 }, preis: { D11: 2899, MP: 2899 } },
    2000: { '9006': { D11: 403893, MP: 403894 }, preis: { D11: 2949, MP: 2949 } },
  },
};

// Seitenblende „PST AST31 SV“ (je Tischseite eine), Lochraster 38 × 10 mm, bis 50 kg
export const SEITENBLENDE = {
  farben: ['7016', '7035', '9006', '5010'],
  nr: { '5010': ['B845220014011', 403822], '7035': ['B845220014020', 403818], '7016': ['B845220014021', 403824], '9006': ['B845220014023', 403820] },
  preis: 49.99,
};

// Aufbauportal (Tischaufbau): Säulen RAL 7016. Die Typenkatalog-Nummern (F7035/F9006) enthalten eine Lochwand als
// Füllung (Shop: „2 × Aufbausäulen, 1 × Lochwand“, 139 € = Portal 89 € + Lochwand 49,99 €, Klasse C); der Web-Konfigurator
// führt das Portal ohne Lochwand (niedrig 403808 / hoch 403809) und zählt alle Lochwände einzeln.
export const PORTALE = {
  niedrig: { name: 'Aufbau niedrig', hoehe: 1035, typ: 'H1000', web: 403808, preis: 89,
    nr: { 750: { '7035': 403895, '9006': 403896 }, 1500: { '7035': 403899, '9006': 403900 }, 2000: { '7035': 403901, '9006': 403902 } },
    maxLochwand: 2, boeden: lw => (lw <= 1 ? 2 : 0) },
  hoch: { name: 'Aufbau hoch', hoehe: 1615, typ: 'H1600', web: 403809, preis: 159,
    nr: { 750: { '7035': 403903, '9006': 403904 }, 1500: { '7035': 403907, '9006': 403908 }, 2000: { '7035': 403909, '9006': 403910 } },
    maxLochwand: 3, boeden: lw => (lw <= 1 ? 4 : lw === 2 ? 2 : 0) },
};

// Lochwand „PST AST-PL3“ 380 mm hoch, bis 150 kg
export const LOCHWAND = {
  hoehe: 380, farben: ['7035', '9006'],
  nr: { 750: { '7035': ['B845220028020', 403810], '9006': ['B845220028023', 403814] },
    1500: { '7035': ['B845220029020', 403812], '9006': ['B845220029023', 403816] },
    2000: { '7035': ['B845220030020', 403813], '9006': ['B845220030023', 403817] } },
  preis: { 750: 49.99, 1500: 59, 2000: 65 },
};

// Verstellboden: neig- und tiefenverstellbar, bis 30 kg, T 400 × H 120 mm
export const VERSTELLBODEN = {
  tiefe: 400, hoehe: 120, farben: ['7035', '9006'],
  nr: { 750: { '7035': ['B845220045020', 402975], '9006': ['B845220045023', 402976] },
    1500: { '7035': ['B845220046020', 402977], '9006': ['B845220046023', 402978] },
    2000: { '7035': ['B845220047020', 402979], '9006': ['B845220047023', 402980] } },
  preis: { 750: 99, 1500: 109, 2000: 119 },
  neigung: [0, 30], vorschub: [0, 120],   // D: Bereiche nicht belegt
};

// Ablageboden unten (nur manuelles Gestell): T 365; D11 25 mm lichtgrau bis 30 kg, MP 30 mm bis 200 kg
export const ABLAGEBODEN = {
  tiefe: 365, breite: { 750: 740, 1500: 1490, 2000: 1990 },
  nr: { MP: { 750: ['B845220020100', 403834], 1500: ['B845220022100', 403836], 2000: ['B845220023100', 403837] },
    D11: { 750: ['B845220051000', 400039], 1500: ['B845220052000', 400049], 2000: ['B845220053000', 400059] } },
  preis: { 750: 109, 1500: 159, 2000: 179 },
  last: { D11: 30, MP: 200 },
};

// Laufschienenset RAL 7016 (nur Aufbau hoch, max. 2), 30 × 30 mm, bis 25 kg; Zubehörset 5-teilig
export const LAUFSCHIENE = {
  nr: { 750: ['B845220034021', 402964], 1500: ['B845220035021', 402965], 2000: ['B845220036021', 402966] },
  preis: { 750: 99, 1500: 129, 2000: 129 },
  zubehoer: ['B845220037000', null],
};

// Energieleiste (für Aufbau hoch): T 60 × H 100, anschlussfertig, je 1 Schalter
export const ENERGIELEISTE = {
  breite: { 750: 630, 1500: 1430, 2000: 1880 }, steckdosen: { 750: 2, 1500: 4, 2000: 4 },
  nr: { 750: ['B845220031050', null], 1500: ['B845220032050', 402962], 2000: ['B845220033050', null] },
};

// LED-Leuchte LightBar Matrix mit Befestigung (Beispielkonfigurationen)
export const LIGHTBAR = { nr: 157090, befestigung: 157094 };

// Halter (schwarz, 024) – Ort: Säule/Lochwand am Aufbau oder Gestell
export const HALTER = {
  handy: { name: 'Handyhalter', nr: ['B845220038024', 402968], max: 2, ort: 'aufbau' },
  tablet: { name: 'Tablethalter', nr: ['B845220039024', null], max: 2, ort: 'aufbau', zusatz: 'Tablets bis 7,8″' },
  monitor: { name: 'Monitorhalter', nr: ['B845220040024', 402970], max: 2, ort: 'aufbau', zusatz: 'VESA, 360° drehbar' },
  monitorTast: { name: 'Monitorhalter mit Tastaturablage', nr: ['B845220041024', 402971], max: 1, ort: 'aufbau' },
  becherOffen: { name: 'Becherhalter offen', nr: ['B845220042024', 402972], max: 4, ort: 'beide', zusatz: 'Universalhalter bis 5 kg' },
  becherZu: { name: 'Becherhalter geschlossen', nr: ['B845220043024', 402973], max: 4, ort: 'beide', zusatz: 'Universalhalter bis 5 kg' },
};
export const SPREIZMUTTER = { name: 'Spreizmutterset 16 St.', nr: ['B845220054000', null] };

// Schubladenblock 411 (hängend, 2 Schübe H100, Vollauszug, abschließbar, bis 50 kg): Gestell/Blende
export const SCHUBLADENBLOCK = {
  farben: {
    '020': { korpus: '7035', front: '7035', nr: ['B845220048020', 404791] },
    '023': { korpus: '9006', front: '9006', nr: ['B845220048023', 404799] },
    '111': { korpus: '7035', front: '5010', nr: ['B845220048111', 404792] },
    '120': { korpus: '7035', front: '7016', nr: ['B845220048120', 404795] },
    '210': { korpus: '9006', front: '7016', nr: ['B845220048210', 404796] },
    '211': { korpus: '9006', front: '5010', nr: ['B845220048211', 404797] },
  },
  preis: 369,
  masse: { breite: 411, tiefe: 560, hoehe: 340 },   // Breite C (Typ „411“); Höhe C (Front 1,19 : 1, Shopfoto 404796), Tiefe D
  einsatz: { name: 'Einrichtung Sortimentskästen 18x27E H75', nr: ['B845220050000', null] },
};

// Rollwagen AST31: 3 Etagen, 2 Lochplatten, Schiebegriff, bis 240 kg, RAL 9006/7016
export const ROLLWAGEN = { nr: ['B845220049210', null], masse: { breite: 880, tiefe: 500, hoehe: 1000 } };   // Länge C (Foto: Länge ≈ 0,9 × Höhe), Tiefe/Höhe D

// Beispielkonfigurationen (Beispielkonfigurationen AST31, 08.07.2025) als Vorlagen
export const VORLAGEN = [
  { id: 'montage', name: 'Montage hoch', text: 'Manuell, Aufbau hoch, Böden, Laufschienen, Licht',
    s: { antrieb: 'manuell', breite: 1500, gestell: '9006', platte: 'D11', seitenblende: 'beide', blendeFarbe: '7016', aufbau: 'hoch', lochwaende: 1, lochwandFarbe: '9006', boeden: 2, bodenFarbe: '9006', laufschienen: 2, lightbar: true, halter: { becherZu: 1 },
      anordnung: { lw: [418], boden: [{ y: 190, vor: 0, neig: 15 }, { y: 874, vor: 0, neig: 5 }], energie: null } } },   // Lage nach Foto Q3 S. 2
  { id: 'werkstatt', name: 'Werkstatt niedrig', text: 'Manuell, Lochwand, Schubladenblock, Energie',
    s: { antrieb: 'manuell', breite: 1500, gestell: '7035', platte: 'MP', seitenblende: 'beide', blendeFarbe: '7016', aufbau: 'niedrig', lochwaende: 2, lochwandFarbe: '7035', boeden: 0, energie: false, block: 'links', blockFarbe: '120', halter: { becherOffen: 1 } } },
  { id: 'el-pc', name: 'EL mit Monitor', text: 'Elektrisch, Aufbau hoch, Monitor, Licht',
    s: { antrieb: 'el', breite: 1500, gestell: '9006', platte: 'D11', aufbau: 'hoch', lochwaende: 1, lochwandFarbe: '7035', boeden: 1, bodenFarbe: '9006', laufschienen: 2, lightbar: true, halter: { becherZu: 1, monitor: 1 },
      anordnung: { lw: [266], boden: [{ y: 190, vor: 0, neig: 10 }], energie: null } } },   // Foto Q3 S. 6
  { id: 'el-voll', name: 'EL voll ausgestattet', text: 'Elektrisch, Lochwand, Block, Energie, Halter',
    s: { antrieb: 'el', breite: 1500, gestell: '9006', platte: 'MP', aufbau: 'hoch', lochwaende: 2, lochwandFarbe: '9006', boeden: 1, bodenFarbe: '9006', laufschienen: 2, block: 'links', blockFarbe: '120', energie: true, lightbar: true, halter: { monitorTast: 1, handy: 1 },
      anordnung: { lw: [0, 380], boden: [{ y: 798, vor: 0, neig: 5 }], energie: 0 } } },   // Foto Q3 S. 8
];

// Maße der Konstruktion in mm (Klasse C/D, siehe QUELLEN.md §4) – eine Stelle für 3D und Bemaßung
export const MASS = {
  // Gestell manuell (Shopfotos 403881 E/F/C/H/G, vermessen 06.12.2026): Außenrohr oben in Gestellfarbe, Innenrohr RAL 7016
  // fährt unten heraus, Lochreihe zur Tischmitte; Zargen knapp unter der Platte, Längstraverse je Seite
  bein: { aussen: 50, innen: 45, laengeAussen: 570, laengeInnen: 560, unten: 23, loch: { raster: 23, d: 7, ab: 90, n: 20 } },
  zarge: { h: 32, b: 20, luft: 4 },                     // Seitenzarge; Querzarge vorn 36 hoch
  traverse: { unterPlatte: 491, h: 36, b: 20 },         // Mitte der Längstraverse unter der Plattenunterkante
  rueckblende: { h: 200, reihen: [35, 73, 111, 149], durchlass: { abRand: 142, unter: 127, d: 72 } },
  seitenblende: { h: 560, spalten: 16, reihen: 12 },
  // Gestell elektrisch (Shopfotos 403892 B/C/E/F/G/H/I): zweistufige Hubsäule (obere Stufe außen, fährt mit), T-Fuß,
  // Konsolbleche mit 40°-Schräge, Längsschienen mit Endkappen, Kabelwanne hinter den Säulen
  el: { saeuleRand: 103, oben: [66, 256], unten: [58, 228], obenLaenge: 642, untenLaenge: 560,
    fuss: { l: 680, b: 80, y0: 14, y1: 44, gleiter: 300 }, konsole: { einzug: 51, h: 221, hinten: -351 },
    schiene: { b: 40, h: 35 }, wanne: { unter: [352, 582], tiefe: 90 } },
  // Aufbauportal (403895/403907/403908, Seiten- und Rückansichten): Säule 60 × 35 RAL 7016, hinter der Platte, reicht bis
  // zur Unterkante der Rückblende (225 mm unter der Plattenunterkante); PORTALE.hoehe = ganze Säulenlänge.
  // Hoch: senkrecht bis 170 mm unter dem oberen Ende, dann 30° nach vorn und 300 mm waagerechter Ausleger
  portal: { saeule: { b: 60, t: 35 }, unterPlatte: 225, raster: 38, schraege: 30, ausleger: 300, knick: 170 },
  loch: { raster: 38, quadrat: 10 },
};
// Oberkante der Säulen über der Arbeitsplatte (mm)
export const portalUeberPlatte = (aufbau, platte) => PORTALE[aufbau].hoehe - MASS.portal.unterPlatte - PLATTEN[platte].dicke;

export const PREIS_HINWEIS = 'Listenpreise des SCHÄFER-Web-Konfigurators (Stand Archiv 10/2026), unverbindlich.';
