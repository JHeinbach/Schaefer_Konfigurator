/* =====================================================================
   RACK-KONFIGURATOR 3D
   Teil 1 – Katalog, Regeln, Preise, Prüfungen
   ---------------------------------------------------------------------
   Anpassen für den eigenen Auftritt: BRAND (Name, Kontakt, MwSt.).
   Alle Preise sind unverbindliche Netto-Richtpreise (EUR) und können in
   PRICES zentral gepflegt werden.
   ===================================================================== */

const BRAND = {
  name: 'Rack-Konfigurator',            // eigener Firmenname
  sub: '19"-Schranksysteme · 3D',
  email: '',                            // Empfänger für Anfragen (leer = Zwischenablage + JSON)
  phone: '',
  vat: 0.19,
  dataDate: 'September 2026',
};

const HE_MM = 44.45;

const COLORS = {
  '7035': { name: 'Lichtgrau', ral: 'RAL 7035', hex: '#C9CCC7' },
  '9005': { name: 'Tiefschwarz', ral: 'RAL 9005', hex: '#17181B' },
};

const DOORS = {
  perf:  { name: 'Perforiert', sub: 'Sechskant-Lochung, 81 % freier Querschnitt' },
  glass: { name: 'Sichttür', sub: 'Stahlrahmen, 3 mm ESG-Sicherheitsglas' },
  steel: { name: 'Vollblech', sub: 'Stahlblech, geschlossen' },
  none:  { name: 'Rückwand', sub: 'Wandseitig geschlossen' },
};

const BASES = {
  feet:       { name: 'Nivellierfüße', sub: '4 Stellfüße M12, justierbar', h: 25 },
  plinth:     { name: 'Sockel 100 mm', sub: 'geschlossen, mit Kabeleinführung', h: 100 },
  plinthVent: { name: 'Sockel 100 mm belüftet', sub: 'passiv belüftet, Zuluft von unten', h: 100 },
  castors:    { name: 'Lenkrollen', sub: 'Ø 100 mm, M12 – mobiler Einsatz', h: 125 },
  wall:       { name: 'Wandmontage', sub: 'Befestigung an tragfähiger Wand', h: 0 },
  rubber:     { name: 'Standgehäuse', sub: 'mit Gummifüßen', h: 18 },
};

const COOLING = {
  passive: { name: 'Passiv / Raumklima', sub: 'Luftführung über Türen & Sockel' },
  roof2:   { name: 'Dachlüfter 2×', sub: '2 × 162 m³/h, thermostatgesteuert' },
  roof4:   { name: 'Dachlüfter 4×', sub: '4 × 162 m³/h, thermostatgesteuert' },
  filter:  { name: 'Filterlüfter IP54', sub: 'Seitenwand-Einheit mit Filtermatte, < 4 kW' },
  dlc:     { name: 'Direct Liquid Cooling', sub: 'Verteiler für DLC, bis 150 kW/Rack (ProtectaCool)' },
};

const LOCKS = {
  std:       { name: 'Schwenkhebel (Serie)', sub: 'Schließung 333, Mehrpunkt', perDoor: 0 },
  cyl:       { name: 'Profilhalbzylinder', sub: 'DIN 18252 / EN 1303, schließanlagenfähig', perDoor: 38 },
  eBasic:    { name: 'iQdata e-lock Basic', sub: 'Elektromechanischer Griff, Einstieg', perDoor: 265 },
  eStandalone:{ name: 'iQdata e-lock Stand-Alone', sub: 'Autark, ohne Netzwerkanbindung', perDoor: 395 },
  eWired:    { name: 'iQdata e-lock Wired', sub: 'Vernetzt, Web-Verwaltung & Protokoll', perDoor: 485, hub: { name: 'iQdata Control Unit', price: 690 } },
  eWireless: { name: 'iQdata e-lock Wireless', sub: 'Funkgriffe, minimaler Installationsaufwand', perDoor: 545, hub: { name: 'iQdata Access Unit Wireless EU', price: 590 } },
};

const PDU_CLASSES = {
  none:      { name: 'Ohne PDU', sub: 'Stromverteilung bauseits' },
  basic:     { name: 'Basic', sub: 'Verteilung ohne Messung' },
  metered:   { name: 'Metered', sub: 'Messung gesamt, lokales Display' },
  monitored: { name: 'Monitored', sub: 'Messung + Netzwerk, Alarme' },
  switched:  { name: 'Switched', sub: 'Steckdosen fernschaltbar' },
  managed:   { name: 'Managed', sub: 'Messung & Schalten je Steckdose' },
};
const PDU_SUPPLY = {
  '1p16': { name: '1~ 16 A', sub: '230 V · 3,7 kW', kw: 3.7, factor: 1.0 },
  '3p16': { name: '3~ 16 A', sub: '400 V · 11 kW', kw: 11.0, factor: 1.35 },
  '3p32': { name: '3~ 32 A', sub: '400 V · 22 kW', kw: 22.0, factor: 1.65 },
};
const PDU_OUTLETS = {
  '0U': {
    'c13x24c19x6':  { name: '24× C13 + 6× C19', add: 0 },
    'c13x36c19x6':  { name: '36× C13 + 6× C19', add: 60 },
    'c13x18c19x12': { name: '18× C13 + 12× C19', add: 45 },
    'schukox12':    { name: '12× Schuko', add: -20 },
  },
  '19': {
    'schukox8':     { name: '8× Schuko', add: 0 },
    'c13x12':       { name: '12× C13', add: 10 },
    'c13x9c19x2':   { name: '9× C13 + 2× C19', add: 15 },
  },
};

const RMS_UNITS = {
  none:   { name: 'Kein Monitoring', sub: '' },
  rms442: { name: 'RMS 442', sub: 'Kompakte Basiseinheit, 1 HE', price: 690 },
  rms842: { name: 'RMS 842+', sub: 'Erweiterte Basiseinheit, 1 HE', price: 1290 },
};
const SENSORS = {
  temp:      { name: 'Temperatur', sub: 'Fühler für Zu-/Abluft', price: 69 },
  temphum:   { name: 'Temperatur + Feuchte', sub: 'Kombifühler', price: 109 },
  door:      { name: 'Türkontakt', sub: 'Öffnungsüberwachung je Tür', price: 49 },
  leak:      { name: 'Leckage (punktuell)', sub: 'Wassermelder am Boden', price: 89 },
  leakCable: { name: 'Leckage-Sensorkabel', sub: 'Flächige Überwachung', price: 149 },
  smoke:     { name: 'Rauchmelder', sub: 'Optischer Melder', price: 179 },
  vibration: { name: 'Erschütterung', sub: 'Vibrations-/Schocksensor', price: 119 },
  pir:       { name: 'Bewegungsmelder', sub: 'PIR, Raumüberwachung', price: 139 },
};

/* ---------- Baureihen ---------- */
const SERIES = {
  is1: {
    id: 'is1', name: 'IS-1 Serverschrank', short: 'IS-1', family: 'iQdata IS-1',
    tagline: 'Server- & Netzwerkrack für Serverraum und Rechenzentrum',
    widths: [600, 800], depths: [600, 800, 1000, 1200], hes: [25, 38, 43, 47, 56], projectHes: [56],
    heightMm: { 25: 1200, 38: 1800, 43: 2000, 47: 2200, 56: 2600 },
    colors: ['7035', '9005'], ip: 'IP20', loadKg: 1800,
    frontDoors: ['perf', 'glass', 'steel'], rearDoors: ['perf', 'steel'],
    doubleDoor: true, compartments: true, sidesSplit: true,
    openAngle: '240° / 180° angereiht', frameOffset: 112,
    cooling: ['passive', 'roof2', 'roof4', 'filter', 'dlc'], containment: true, bayable: true,
    bases: ['feet', 'plinth', 'plinthVent', 'castors'],
    lockStd: 'Schwenkhebel EK333, 4-Punkt-Verriegelung',
    material: 'Rahmen 1,5 mm · Türen/Dach 1,5 mm · Seitenwände 0,75 mm · 19"-Profile 2,0 mm, verzinkt',
    delivery: 'Aufrecht, vollständig montiert auf Palette',
  },
  is1ip54: {
    id: 'is1ip54', name: 'IS-1 IP54 Gehäuse', short: 'IS-1 IP54', family: 'iQdata IS-1',
    tagline: 'Staub- & spritzwassergeschützt für Industrie und Produktion',
    widths: [600, 800], depths: [600, 800, 1000, 1200], hes: [25, 43, 47], projectHes: [],
    heightMm: { 25: 1200, 43: 2000, 47: 2200 },
    colors: ['7035', '9005'], ip: 'IP54', loadKg: 1800,
    frontDoors: ['glass', 'steel'], rearDoors: ['steel'],
    doubleDoor: false, compartments: false, sidesSplit: true,
    openAngle: '240° / 180° angereiht', frameOffset: 112,
    cooling: ['passive', 'filter', 'dlc'], containment: false, bayable: true,
    bases: ['feet', 'plinth', 'castors'],
    lockStd: 'Schwenkhebel EK333, 4-Punkt-Verriegelung, umlaufend gedichtet',
    material: 'Rahmen 1,5 mm · umlaufende Dichtungen · Kabeleinführung abgedichtet',
    delivery: 'Aufrecht, vollständig montiert auf Palette',
  },
  px: {
    id: 'px', name: 'PX Rack', short: 'PX', family: 'Netzwerktechnik',
    tagline: 'Wirtschaftlicher Netzwerk- & Serverschrank, kurze Lieferzeit',
    widths: [600, 800], depths: [600, 800, 1000], hes: [25, 43], projectHes: [],
    heightMm: { 25: 1200, 43: 2000 },
    colors: ['7035'], ip: 'IP20', loadKg: 750,
    frontDoors: ['glass', 'perf', 'steel'], rearDoors: ['steel', 'perf'],
    doubleDoor: false, compartments: false, sidesSplit: false,
    openAngle: '180°', frameOffset: 115,
    cooling: ['passive', 'roof2', 'roof4'], containment: false, bayable: true,
    bases: ['feet', 'plinth', 'castors'],
    lockStd: 'Schwenkhebel EK333, 1-Punkt-Verriegelung',
    material: 'Rahmen 1,5 mm · Türen & Seitenwände 0,75 mm · 19"-Profile 2,0 mm',
    delivery: 'Vollständig montiert auf Palette',
  },
  nt: {
    id: 'nt', name: 'NT Box', short: 'NT Box', family: 'Netzwerktechnik',
    tagline: 'Wandverteiler oder Kleingehäuse für Etage & Büro',
    widths: [570], depths: [400, 500, 600], hes: [6, 9, 12, 15, 18, 21], projectHes: [],
    heightMm: null,
    colors: ['7035'], ip: 'IP20', loadKg: null, wallLimitKg: 50,
    frontDoors: ['glass', 'steel'], rearDoors: ['none'],
    doubleDoor: false, compartments: false, sidesSplit: false,
    openAngle: '110°', frameOffset: 45,
    cooling: ['passive', 'roof2'], containment: false, bayable: false,
    bases: ['wall', 'rubber'],
    lockStd: 'Schwenkhebel, im Riegel integriert',
    material: 'Stahlblech, pulverbeschichtet · Seitenwände abnehmbar',
    delivery: 'Montiert, alternativ Flat-Pack oder 3-teilig',
  },
};

function rackHeightMm(s) {
  const S = SERIES[s.series];
  if (S.heightMm) return S.heightMm[s.he];
  return Math.round(s.he * HE_MM + 92);
}

/* ---------- Geräte / Bestückung ---------- */
const DEVICE_CATS = {
  net:     { name: 'Netzwerk', color: '#3B82F6' },
  compute: { name: 'Server', color: '#64748B' },
  storage: { name: 'Storage', color: '#8B5CF6' },
  power:   { name: 'Energie', color: '#F59E0B' },
  passive: { name: 'Zubehör', color: '#94A3B8' },
  system:  { name: 'System', color: '#14B8A6' },
};
// w = elektrische Leistung (W), kg = Gewicht, d = Einbautiefe (mm), price = nur für Rack-Zubehör
const DEVICES = {
  patch24:   { name: 'Patchpanel 24× Cat.6A', short: 'Patchpanel', u: 1, w: 0,    kg: 1.6, d: 120, cat: 'net',     pref: 'top' },
  fiber:     { name: 'LWL-Spleißbox', short: 'LWL-Spleißbox', u: 1, w: 0,    kg: 2.4, d: 260, cat: 'net',     pref: 'top' },
  switch48:  { name: 'Switch 48 Port', short: 'Switch 48 Port', u: 1, w: 150,  kg: 6,   d: 420, cat: 'net',     pref: 'top' },
  core:      { name: 'Core-Switch', short: 'Core-Switch', u: 2, w: 650,  kg: 16,  d: 560, cat: 'net',     pref: 'top' },
  firewall:  { name: 'Firewall', short: 'Firewall', u: 1, w: 120,  kg: 7,   d: 450, cat: 'net',     pref: 'top' },
  server1:   { name: 'Server 1 HE', short: 'Server', u: 1, w: 350,  kg: 18,  d: 750, cat: 'compute', pref: 'mid' },
  server2:   { name: 'Server 2 HE', short: 'Server', u: 2, w: 650,  kg: 28,  d: 760, cat: 'compute', pref: 'mid' },
  gpu4:      { name: 'GPU-Server 4 HE', short: 'GPU-Server', u: 4, w: 3200, kg: 58,  d: 900, cat: 'compute', pref: 'bottom' },
  storage2:  { name: 'Storage 2 HE', short: 'Storage', u: 2, w: 450,  kg: 27,  d: 720, cat: 'storage', pref: 'mid' },
  storage4:  { name: 'Storage 4 HE (JBOD)', short: 'JBOD-Storage', u: 4, w: 900,  kg: 52,  d: 820, cat: 'storage', pref: 'bottom' },
  ups2:      { name: 'USV 2 HE (1,5 kVA)', short: 'USV 1,5 kVA', u: 2, w: 60,   kg: 24,  d: 480, cat: 'power',   pref: 'bottom' },
  ups3:      { name: 'USV 3 HE (3 kVA)', short: 'USV 3 kVA', u: 3, w: 120,  kg: 38,  d: 600, cat: 'power',   pref: 'bottom' },
  kvm:       { name: 'KVM-Konsole', short: 'KVM-Konsole', u: 1, w: 25,   kg: 14,  d: 620, cat: 'compute', pref: 'mid' },
  cable:     { name: 'Kabelmanagement-Panel', short: 'Kabelführung', u: 1, w: 0, kg: 1.2, d: 80,  cat: 'passive', pref: 'top', price: 39, rackAcc: true },
  blank:     { name: 'Blindplatte 1 HE', short: 'Blindplatte', u: 1, w: 0, kg: 0.6, d: 15,  cat: 'passive', pref: 'fill', price: 9, rackAcc: true },
  shelf:     { name: 'Fachboden fest', short: 'Fachboden', u: 1, w: 0, kg: 3.8, d: 350, cat: 'passive', pref: 'bottom', price: 59, rackAcc: true },
  shelfPull: { name: 'Fachboden ausziehbar', short: 'Fachboden ausziehbar', u: 1, w: 0, kg: 6.5, d: 350, cat: 'passive', pref: 'mid', price: 139, rackAcc: true },
  // System (automatisch aus Optionen)
  pdu19:     { name: 'PDU 19" (1 HE)', short: 'PDU 19"', u: 1, w: 0, kg: 2.2, d: 200, cat: 'system', pref: 'top', system: true },
  rms:       { name: 'Monitoring-Basiseinheit', short: 'Monitoring', u: 1, w: 12, kg: 2.0, d: 220, cat: 'system', pref: 'top', system: true },
  fire:      { name: 'Brandfrüherkennung/Löschung', short: 'Brandschutz', u: 2, w: 35, kg: 16, d: 480, cat: 'system', pref: 'top', system: true },
};
const PALETTE = [
  { cat: 'net',     items: ['patch24', 'switch48', 'core', 'firewall', 'fiber'] },
  { cat: 'compute', items: ['server1', 'server2', 'gpu4', 'kvm'] },
  { cat: 'storage', items: ['storage2', 'storage4'] },
  { cat: 'power',   items: ['ups2', 'ups3'] },
  { cat: 'passive', items: ['cable', 'shelf', 'shelfPull', 'blank'] },
];

/* ---------- Richtpreise (netto, EUR) ---------- */
const PRICES = {
  rack: {
    is1: { base: 1020, h: { 25: 0, 38: 200, 43: 280, 47: 360, 56: 780 }, w: { 600: 0, 800: 150 }, d: { 600: 0, 800: 85, 1000: 170, 1200: 255 },
           front: { perf: 0, glass: 40, steel: -30 }, rear: { perf: 0, steel: -30 }, double: 160, comp: { 1: 0, 2: 1600, 3: 2250 }, noSides: -120 },
    is1ip54: { base: 1470, h: { 25: 0, 43: 280, 47: 360 }, w: { 600: 0, 800: 150 }, d: { 600: 0, 800: 85, 1000: 170, 1200: 255 },
           front: { glass: 40, steel: 0 }, rear: { steel: 0 }, double: 0, comp: { 1: 0 }, noSides: -120 },
    px:  { base: 520, h: { 25: 0, 43: 90 }, w: { 600: 0, 800: 140 }, d: { 600: 0, 800: 80, 1000: 120 },
           front: { glass: 0, perf: 30, steel: -20 }, rear: { steel: 0, perf: 30 }, double: 0, comp: { 1: 0 }, noSides: -80 },
    nt:  { base: 150, perStep: 22, d: { 400: 30, 500: 0, 600: 40 }, front: { glass: 0, steel: -10 } },
  },
  plinth: (w, d) => 80 + (w - 600) / 200 * 14 + (d - 600) / 200 * 12,
  plinthVent: 16, castors: 67, rubber: 18, wallKit: 24,
  roof2: 185, roof4: 295, filter: 420, dlc: null,
  pdu0U: { basic: 190, metered: 420, monitored: 640, switched: 980, managed: 1240 },
  pdu19: { basic: 95, metered: 260, monitored: 420, switched: 690, managed: 860 },
  fire: 3490,
  containment: { roofPerRack: 540, endDoor: 1890, kit: 390 },
  bayKit: 29,
  volumeDiscount: { from: 3, pct: 0.05 },
};

/* ---------- Anwendungsfälle / Vorlagen ---------- */
const dev = (type, u) => ({ type, u });
const PRESETS = {
  office: {
    name: 'Etagenverteiler', icon: 'wall',
    state: { series: 'nt', width: 570, depth: 500, he: 12, color: '7035', doorFront: 'glass', doorRear: 'none', base: 'wall',
      cooling: 'passive', pdu: { cls: 'basic', supply: '1p16', count: 1, mount: '19', outlets: 'schukox8' },
      rms: 'none', lock: 'std', fire: false, racksPerRow: 1, rows: 1, containment: 'none', sides: 'closed', doorStyle: 'single', compartments: 1,
      devices: [dev('patch24', 12), dev('cable', 11), dev('switch48', 10), dev('patch24', 9), dev('cable', 8), dev('switch48', 7), dev('shelf', 3)] },
  },
  smb: {
    name: 'Serverraum KMU', icon: 'server',
    state: { series: 'px', width: 800, depth: 1000, he: 43, color: '7035', doorFront: 'perf', doorRear: 'perf', base: 'plinth',
      cooling: 'roof2', pdu: { cls: 'metered', supply: '3p16', count: 2, mount: '0U', outlets: 'c13x24c19x6' },
      rms: 'rms442', sensors: { temp: 2, door: 2 }, lock: 'cyl', fire: false, racksPerRow: 1, rows: 1, containment: 'none', sides: 'closed', doorStyle: 'single', compartments: 1,
      devices: [dev('patch24', 42), dev('cable', 41), dev('switch48', 40), dev('switch48', 39), dev('firewall', 38),
        dev('kvm', 30), dev('server2', 26), dev('server2', 24), dev('server2', 22), dev('storage2', 18), dev('ups3', 2)] },
  },
  dc: {
    name: 'Rechenzentrum', icon: 'grid',
    state: { series: 'is1', width: 600, depth: 1200, he: 47, color: '9005', doorFront: 'perf', doorRear: 'perf', base: 'feet',
      cooling: 'passive', pdu: { cls: 'switched', supply: '3p16', count: 2, mount: '0U', outlets: 'c13x36c19x6' },
      rms: 'rms842', sensors: { temphum: 2, door: 2, leak: 1 }, lock: 'eWired', fire: false,
      racksPerRow: 4, rows: 2, containment: 'cold', sides: 'bay', doorStyle: 'single', compartments: 1,
      devices: [dev('patch24', 46), dev('switch48', 45), dev('switch48', 44), dev('cable', 43),
        dev('server1', 40), dev('server1', 39), dev('server1', 38), dev('server1', 37), dev('server1', 36), dev('server1', 35),
        dev('server2', 32), dev('server2', 30), dev('server2', 28), dev('storage2', 24), dev('storage2', 22)] },
  },
  colo: {
    name: 'Colocation', icon: 'split',
    state: { series: 'is1', width: 600, depth: 1200, he: 47, color: '9005', doorFront: 'perf', doorRear: 'perf', base: 'feet',
      cooling: 'passive', pdu: { cls: 'metered', supply: '3p16', count: 2, mount: '0U', outlets: 'c13x24c19x6' },
      rms: 'none', lock: 'eStandalone', fire: false, racksPerRow: 1, rows: 1, containment: 'none', sides: 'closed', doorStyle: 'single', compartments: 2,
      devices: [dev('patch24', 47), dev('switch48', 46), dev('server1', 44), dev('server2', 42), dev('server2', 40),
        dev('patch24', 23), dev('switch48', 22), dev('server2', 20), dev('storage2', 18)] },
  },
  industry: {
    name: 'Industrie IP54', icon: 'shield',
    state: { series: 'is1ip54', width: 800, depth: 1000, he: 43, color: '7035', doorFront: 'glass', doorRear: 'steel', base: 'plinth',
      cooling: 'filter', pdu: { cls: 'monitored', supply: '1p16', count: 2, mount: '0U', outlets: 'c13x24c19x6' },
      rms: 'rms442', sensors: { temphum: 1, door: 2, smoke: 1 }, lock: 'cyl', fire: false, racksPerRow: 1, rows: 1, containment: 'none', sides: 'closed', doorStyle: 'single', compartments: 1,
      devices: [dev('patch24', 42), dev('fiber', 41), dev('switch48', 40), dev('firewall', 39), dev('cable', 38), dev('server2', 30), dev('shelf', 20), dev('ups3', 2)] },
  },
  hpc: {
    name: 'HPC / KI', icon: 'bolt',
    state: { series: 'is1', width: 800, depth: 1200, he: 47, color: '9005', doorFront: 'perf', doorRear: 'perf', base: 'plinth',
      cooling: 'dlc', pdu: { cls: 'managed', supply: '3p32', count: 2, mount: '0U', outlets: 'c13x18c19x12' },
      rms: 'rms842', sensors: { temphum: 2, leakCable: 1, door: 2 }, lock: 'eWireless', fire: true, racksPerRow: 1, rows: 1, containment: 'none', sides: 'closed', doorStyle: 'double', compartments: 1,
      devices: [dev('switch48', 44), dev('core', 42), dev('patch24', 41), dev('gpu4', 33), dev('gpu4', 29), dev('gpu4', 25), dev('gpu4', 21), dev('gpu4', 17), dev('storage2', 13), dev('blank', 12), dev('blank', 11)] },
  },
};

const DEFAULT_STATE = {
  series: 'is1', width: 600, depth: 1200, he: 47, color: '9005',
  doorFront: 'perf', doorRear: 'perf', doorStyle: 'single', compartments: 1,
  sides: 'closed', base: 'feet', cooling: 'passive', lock: 'std',
  racksPerRow: 1, rows: 1, containment: 'none',
  pdu: { cls: 'metered', supply: '3p16', count: 2, mount: '0U', outlets: 'c13x24c19x6' },
  rms: 'rms442', sensors: { temp: 2, door: 2 }, fire: false,
  devices: [dev('patch24', 46), dev('cable', 45), dev('switch48', 44), dev('switch48', 43),
    dev('server1', 40), dev('server1', 39), dev('server1', 38), dev('server2', 35), dev('server2', 33),
    dev('storage2', 29), dev('ups3', 2)],
  preset: null,
};

/* ---------- Utilities ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
const nearest = (arr, v) => arr.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
const fmtEUR = (v, dec = 0) => v == null ? 'a. A.' : v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: dec, maximumFractionDigits: dec });
const fmtNum = (v, dec = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const fmtKW = w => fmtNum(w / 1000, w >= 10000 ? 1 : 2) + ' kW';
let _uid = 1;
const uid = () => 'd' + (_uid++) + Math.random().toString(36).slice(2, 6);

/* ---------- Normalisierung: Konfigurationsregeln ---------- */
function normalize(input) {
  const s = Object.assign(clone(DEFAULT_STATE), clone(input));
  s.pdu = Object.assign(clone(DEFAULT_STATE.pdu), s.pdu || {});
  s.sensors = Object.assign({}, s.sensors || {});
  const S = SERIES[s.series] || SERIES.is1;
  s.series = S.id;

  if (!S.widths.includes(s.width)) s.width = nearest(S.widths, s.width);
  if (!S.depths.includes(s.depth)) s.depth = nearest(S.depths, s.depth);
  if (!S.hes.includes(s.he)) s.he = nearest(S.hes, s.he);
  if (!S.colors.includes(s.color)) s.color = S.colors[0];
  if (!S.frontDoors.includes(s.doorFront)) s.doorFront = S.frontDoors[0];
  if (!S.rearDoors.includes(s.doorRear)) s.doorRear = S.rearDoors[0];
  if (!S.bases.includes(s.base)) s.base = S.id === 'nt' ? 'wall' : (s.base === 'plinthVent' ? 'plinth' : S.bases[0]);
  if (!S.cooling.includes(s.cooling)) s.cooling = 'passive';

  // Türausführung
  const canDouble = S.doubleDoor && s.width === 800 && s.he >= 43;
  if (s.doorStyle === 'double' && !canDouble) s.doorStyle = 'single';
  // Colocation-Abteile
  const maxComp = !S.compartments ? 1 : (s.he >= 47 ? 3 : s.he >= 43 ? 2 : 1);
  s.compartments = Math.max(1, Math.min(maxComp, s.compartments | 0));
  if (s.compartments > 1) s.doorStyle = 'single';

  // Reihen / Anreihung
  if (!S.bayable) { s.racksPerRow = 1; s.rows = 1; }
  s.racksPerRow = Math.max(1, Math.min(6, s.racksPerRow | 0));
  s.rows = s.rows === 2 ? 2 : 1;
  if (s.racksPerRow * s.rows === 1 && s.sides === 'bay') s.sides = 'closed';
  if (!['closed', 'bay'].includes(s.sides)) s.sides = 'closed';
  if (!S.containment || s.rows < 2 || s.racksPerRow < 2) s.containment = 'none';
  if (s.containment !== 'none' && s.base === 'castors') s.base = 'feet';

  // Strom
  if (!PDU_CLASSES[s.pdu.cls]) s.pdu.cls = 'metered';
  if (S.id === 'nt') { s.pdu.mount = '19'; if (s.pdu.supply !== '1p16') s.pdu.supply = '1p16'; s.pdu.count = Math.min(s.pdu.count, 1); }
  if (!PDU_SUPPLY[s.pdu.supply]) s.pdu.supply = '1p16';
  if (s.pdu.mount === '19' && s.pdu.supply !== '1p16') s.pdu.supply = '1p16';
  s.pdu.count = s.pdu.count === 2 ? 2 : 1;
  if (!PDU_OUTLETS[s.pdu.mount][s.pdu.outlets]) s.pdu.outlets = Object.keys(PDU_OUTLETS[s.pdu.mount])[0];

  if (!RMS_UNITS[s.rms]) s.rms = 'none';
  if (s.rms === 'none') s.sensors = {};
  for (const k in s.sensors) { if (!SENSORS[k] || s.sensors[k] <= 0) delete s.sensors[k]; else s.sensors[k] = Math.min(12, s.sensors[k] | 0); }
  if (!LOCKS[s.lock]) s.lock = 'std';
  if (S.id === 'nt') s.fire = false;

  // Geräte: gültige Typen, IDs, innerhalb der Höhe, ohne Überlappung
  const devs = (s.devices || []).filter(d => DEVICES[d.type] && !DEVICES[d.type].system)
    .map(d => ({ id: d.id || uid(), type: d.type, u: d.u | 0 }));
  s.devices = [];
  const occ = new Array(s.he + 2).fill(false);
  const place = (d) => {
    const U = DEVICES[d.type].u;
    const fits = (b) => b >= 1 && b + U - 1 <= s.he && !occ.slice(b, b + U).some(Boolean);
    let b = d.u;
    if (!fits(b)) b = findSlot(occ, s.he, U, DEVICES[d.type].pref, d.u);
    if (b == null) return false;
    for (let i = b; i < b + U; i++) occ[i] = true;
    s.devices.push({ ...d, u: b });
    return true;
  };
  // Systemkomponenten zuerst (oben), dann Nutzergeräte
  const sys = [];
  if (s.pdu.cls !== 'none' && s.pdu.mount === '19') for (let i = 0; i < s.pdu.count; i++) sys.push({ id: 'sys-pdu' + i, type: 'pdu19', u: s.he - i, system: true });
  if (s.rms !== 'none') sys.push({ id: 'sys-rms', type: 'rms', u: s.he - sys.length, system: true });
  if (s.fire) sys.push({ id: 'sys-fire', type: 'fire', u: s.he - sys.length - 1, system: true });
  // Nutzergeräte behalten Priorität an ihrer Position; Systemteile suchen freie Plätze oben
  const userFirst = [];
  devs.forEach(d => { if (!place(d)) userFirst.push(d); });
  s._sysDropped = 0;
  sys.forEach(d => { if (!place({ ...d, u: findSlot(occ, s.he, DEVICES[d.type].u, 'top', d.u) ?? d.u })) s._sysDropped++; });
  s.devices.sort((a, b) => b.u - a.u);
  s._dropped = userFirst.length;
  return s;
}

function findSlot(occ, he, U, pref = 'mid', near = null) {
  const free = b => b >= 1 && b + U - 1 <= he && !occ.slice(b, b + U).some(Boolean);
  const cands = [];
  for (let b = 1; b + U - 1 <= he; b++) if (free(b)) cands.push(b);
  if (!cands.length) return null;
  if (near != null && near > 0) return cands.reduce((a, b) => Math.abs(b - near) < Math.abs(a - near) ? b : a);
  if (pref === 'top') return cands[cands.length - 1];
  if (pref === 'bottom' || pref === 'fill') return cands[0];
  const mid = Math.round(he * 0.55);
  return cands.reduce((a, b) => Math.abs(b - mid) < Math.abs(a - mid) ? b : a);
}

function occupancy(s, exceptId) {
  const occ = new Array(s.he + 2).fill(false);
  s.devices.forEach(d => { if (d.id === exceptId) return; for (let i = d.u; i < d.u + DEVICES[d.type].u; i++) occ[i] = true; });
  return occ;
}

/* ---------- Kennzahlen ---------- */
function doorLeaves(s) {
  const f = s.compartments > 1 ? s.compartments : (s.doorStyle === 'double' ? 2 : 1);
  const r = s.doorRear === 'none' ? 0 : (s.compartments > 1 ? s.compartments : (s.doorStyle === 'double' ? 2 : 1));
  return { front: f, rear: r, total: f + r };
}

function rackEmptyKg(s) {
  const H = rackHeightMm(s), W = s.width, D = s.depth;
  if (s.series === 'nt') return 6 + s.he * 0.9 + D / 1000 * 6;
  let kg = 40 + H / 1000 * 28 + W / 1000 * 25 + D / 1000 * 35;
  if (s.series === 'px') kg *= 0.72;
  if (s.series === 'is1ip54') kg *= 1.08;
  if (s.doorFront === 'glass') kg += 6;
  if (s.compartments > 1) kg += 12 * (s.compartments - 1);
  return kg;
}

function coolingCapacityW(s) {
  const perfBoth = s.doorFront === 'perf' && (s.doorRear === 'perf');
  switch (s.cooling) {
    case 'dlc': return 150000;
    case 'filter': return 4000;
    case 'roof4': return perfBoth ? 7000 : 2200;
    case 'roof2': return perfBoth ? 6000 : (s.series === 'nt' ? 900 : 1100);
    default:
      if (s.containment !== 'none' && perfBoth) return 10000;
      if (perfBoth) return 5000;
      if (s.doorFront === 'perf' || s.doorRear === 'perf') return 2500;
      return s.series === 'nt' ? 400 : 800;
  }
}

function metrics(s) {
  const usedU = s.devices.reduce((a, d) => a + DEVICES[d.type].u, 0);
  const itW = s.devices.reduce((a, d) => a + DEVICES[d.type].w, 0);
  const devKg = s.devices.reduce((a, d) => a + DEVICES[d.type].kg, 0)
    + (s.pdu.cls !== 'none' && s.pdu.mount === '0U' ? s.pdu.count * 5.5 : 0)
    + (s.cooling === 'dlc' ? 38 : 0);
  const emptyKg = rackEmptyKg(s);
  const pduKW = s.pdu.cls === 'none' ? 0 : PDU_SUPPLY[s.pdu.supply].kw;
  const pduCapW = pduKW * 1000 * (s.pdu.count === 2 ? 1 : 1); // A/B: jede Seite muss Volllast tragen
  const coolW = coolingCapacityW(s);
  const S = SERIES[s.series];
  const loadKg = S.loadKg ?? S.wallLimitKg;
  const usableDepth = s.series === 'nt' ? s.depth - 70 : s.depth - (s.depth >= 1000 ? 200 : 170);
  const racks = s.racksPerRow * s.rows;
  return { usedU, freeU: s.he - usedU, itW, devKg, emptyKg, totalKg: emptyKg + devKg, pduCapW, coolW, loadKg, usableDepth, racks,
    btu: itW * 3.412 };
}

/* ---------- Preisberechnung / Stückliste ---------- */
function configTitle(s) {
  const S = SERIES[s.series];
  return `${S.name} · ${fmtNum(s.width)} × ${fmtNum(rackHeightMm(s))} × ${fmtNum(s.depth)} mm · ${s.he} HE`;
}

function rackPrice(s) {
  const P = PRICES.rack[s.series];
  if (s.series === 'nt') return P.base + ((s.he - 6) / 3) * P.perStep + (P.d[s.depth] || 0) + (P.front[s.doorFront] || 0);
  let p = P.base + (P.h[s.he] || 0) + (P.w[s.width] || 0) + (P.d[s.depth] || 0) + (P.front[s.doorFront] || 0) + (P.rear[s.doorRear] || 0);
  if (s.doorStyle === 'double') p += P.double * 2;
  p += P.comp[s.compartments] || 0;
  return p;
}

function bom(s) {
  const S = SERIES[s.series], m = metrics(s), n = m.racks;
  const lines = [];
  const add = (group, name, detail, qty, unit, code) => { if (qty > 0) lines.push({ group, name, detail, qty, unit, total: unit == null ? null : unit * qty, code }); };
  const H = rackHeightMm(s);
  const doorTxt = `Front: ${DOORS[s.doorFront].name}${s.doorRear !== 'none' ? ' · Rück: ' + DOORS[s.doorRear].name : ''}${s.doorStyle === 'double' ? ' · zweiflügelig' : ''}${s.compartments > 1 ? ` · ${s.compartments} Abteile` : ''}`;
  add('Schrank', `${S.name} ${fmtNum(s.width)} × ${fmtNum(H)} × ${fmtNum(s.depth)} mm, ${s.he} HE`, `${COLORS[s.color].ral} ${COLORS[s.color].name} · ${S.ip} · ${doorTxt}`, n, rackPrice(s), configCode(s));

  const P = PRICES;
  // Seitenwände bei Anreihung
  if (s.sides === 'bay' && n > 1) {
    const innerPairs = (s.racksPerRow - 1) * s.rows;
    add('Schrank', 'Anreihverbinder-Set', 'Verbindung benachbarter Schränke', innerPairs, P.bayKit);
    add('Schrank', 'Gutschrift Seitenwände (innen)', 'Entfall bei Anreihung', innerPairs, P.rack[s.series].noSides || -100);
  }
  // Sockel / Füße
  if (s.base === 'plinth') add('Aufstellung', `Sockel 100 mm, geschlossen, ${s.width} × ${fmtNum(s.depth)} mm`, COLORS[s.color].ral, n, Math.round(P.plinth(s.width, s.depth)));
  if (s.base === 'plinthVent') add('Aufstellung', `Sockel 100 mm, passiv belüftet, ${s.width} × ${fmtNum(s.depth)} mm`, COLORS[s.color].ral, n, Math.round(P.plinth(s.width, s.depth) + P.plinthVent));
  if (s.base === 'castors') add('Aufstellung', 'Lenkrollen-Set Ø 100 mm, M12', '4 Stück, davon 2 feststellbar', n, P.castors);
  if (s.base === 'rubber') add('Aufstellung', 'Gummifüße-Set für Standaufstellung', '', n, P.rubber);
  if (s.base === 'wall') add('Aufstellung', 'Wandbefestigungs-Set', 'Dübel & Schrauben, Untergrund prüfen', n, P.wallKit);
  // Klima
  if (s.cooling === 'roof2') add('Klimatisierung', 'Dachlüftereinheit 2-fach', '2 × 162 m³/h, Thermostat, vorverkabelt', n, P.roof2);
  if (s.cooling === 'roof4') add('Klimatisierung', 'Dachlüftereinheit 4-fach', '4 × 162 m³/h, Thermostat, vorverkabelt', n, P.roof4);
  if (s.cooling === 'filter') add('Klimatisierung', 'Filterlüfter-Einheit IP54', 'inkl. Austrittsfilter, Filtermatten', n, P.filter);
  if (s.cooling === 'dlc') add('Klimatisierung', 'DLC-Verteiler (Vor-/Rücklauf) + ProtectaCool Rack', 'Auslegung projektspezifisch, bis 150 kW/Rack', n, null);
  if (s.containment !== 'none') {
    const nm = s.containment === 'cold' ? 'Kaltgang' : 'Warmgang';
    add('Klimatisierung', `${nm}einhausung – Dachelemente`, `Gangbreite 1.200 mm, ${s.racksPerRow} Schrankbreiten`, s.racksPerRow, P.containment.roofPerRack);
    add('Klimatisierung', `${nm}einhausung – Schiebetür-Element`, 'Automatisch schließend, Sichtfenster', 2, P.containment.endDoor);
    add('Klimatisierung', 'Einhausung – Montage- & Dichtungskit', 'Bürstenleisten, Abdeckungen', 1, P.containment.kit);
  }
  // Strom
  if (s.pdu.cls !== 'none') {
    const C = PDU_CLASSES[s.pdu.cls], Sup = PDU_SUPPLY[s.pdu.supply], O = PDU_OUTLETS[s.pdu.mount][s.pdu.outlets];
    const unit = s.pdu.mount === '0U'
      ? Math.round(P.pdu0U[s.pdu.cls] * Sup.factor + O.add)
      : Math.round(P.pdu19[s.pdu.cls] + O.add);
    add('Stromverteilung', `xFlex Rack PDU ${C.name} ${s.pdu.mount === '0U' ? '0 HE vertikal' : '19" 1 HE'}`,
      `${Sup.name} (${Sup.sub}) · ${O.name}${s.pdu.count === 2 ? ' · A/B-Einspeisung' : ''}`, n * s.pdu.count, unit);
  }
  // Sicherheit
  const L = LOCKS[s.lock], leaves = doorLeaves(s).total;
  if (L.perDoor) add('Sicherheit', L.name, `${L.sub} · ${leaves} Tür${leaves > 1 ? 'en' : ''} je Schrank`, n * leaves, L.perDoor);
  if (L.hub) add('Sicherheit', L.hub.name, 'Zentrale Einheit je Installation', Math.max(1, Math.ceil(n * leaves / 32)), L.hub.price);
  if (s.fire) add('Sicherheit', 'Brandfrüherkennung mit Löschsystem (19")', 'Ansaugrauchmelder, Gaslöschung, Abschaltkontakt', n, P.fire);
  // Monitoring
  if (s.rms !== 'none') {
    add('Monitoring', `Rack Monitoring ${RMS_UNITS[s.rms].name}`, RMS_UNITS[s.rms].sub, n, RMS_UNITS[s.rms].price);
    for (const k in s.sensors) add('Monitoring', `Sensor ${SENSORS[k].name}`, SENSORS[k].sub, n * s.sensors[k], SENSORS[k].price);
  }
  // Rack-Zubehör aus Belegung
  const acc = {};
  s.devices.forEach(d => { const D = DEVICES[d.type]; if (D.rackAcc) acc[d.type] = (acc[d.type] || 0) + 1; });
  for (const k in acc) add('Innenausbau', DEVICES[k].name, `${DEVICES[k].u} HE`, n * acc[k], DEVICES[k].price);

  const net = lines.reduce((a, l) => a + (l.total || 0), 0);
  const rackLine = lines[0];
  const discount = n >= P.volumeDiscount.from ? Math.round(rackLine.total * P.volumeDiscount.pct) : 0;
  const netAfter = net - discount;
  const vat = netAfter * BRAND.vat;
  const onRequest = lines.some(l => l.unit == null);
  return { lines, net, discount, netAfter, vat, gross: netAfter + vat, onRequest, perRack: netAfter / n };
}

function delivery(s) {
  const project = s.cooling === 'dlc' || s.containment !== 'none' || s.he === 56 || s.compartments > 1 || s.fire;
  const custom = s.lock !== 'std' || s.pdu.cls !== 'none' || s.rms !== 'none' || s.cooling !== 'passive' || s.base !== (s.series === 'nt' ? 'wall' : 'feet');
  if (project) return { key: 'project', label: 'Projektausführung', days: '30–40 Arbeitstage' };
  if (custom) return { key: 'custom', label: 'Konfiguriert', days: '10–15 Arbeitstage' };
  return { key: 'std', label: 'Standard', days: '5–10 Arbeitstage' };
}

function configCode(s) {
  const map = { perf: 'P', glass: 'G', steel: 'S', none: 'W' };
  const base = { feet: 'F', plinth: 'S', plinthVent: 'SV', castors: 'R', wall: 'W', rubber: 'G' }[s.base];
  const cool = { passive: '', roof2: '-L2', roof4: '-L4', filter: '-FL', dlc: '-DLC' }[s.cooling];
  return `${SERIES[s.series].short.replace(/\s/g, '')}-${String(s.width / 10).padStart(2, '0')}${String(Math.round(rackHeightMm(s) / 100)).padStart(2, '0')}${String(s.depth / 10).padStart(3, '0')}-${map[s.doorFront]}${map[s.doorRear]}${s.doorStyle === 'double' ? '2' : ''}${s.compartments > 1 ? 'C' + s.compartments : ''}-${s.color}-${base}${cool}`;
}

/* ---------- Prüfungen ---------- */
function validate(s) {
  const out = [];
  const m = metrics(s), S = SERIES[s.series];
  const push = (level, text, fix, fixLabel, step) => out.push({ level, text, fix, fixLabel, step });

  if (s._sysDropped) push('err', `Kein Platz für ${s._sysDropped} Systemkomponente(n) (19"-PDU, Monitoring oder Brandschutz) – bitte Höheneinheiten freigeben.`, null, null, 'devices');
  if (s._dropped) push('warn', `${s._dropped} Gerät(e) passten nicht mehr in ${s.he} HE und wurden entfernt.`, null, null, 'devices');

  // Traglast
  if (m.loadKg) {
    if (s.series === 'nt' && s.base === 'wall' && m.totalKg > m.loadKg)
      push('warn', `Gesamtgewicht ca. ${fmtNum(m.totalKg)} kg – Tragfähigkeit von Wand und Befestigung prüfen (Richtwert ${m.loadKg} kg).`, { base: 'rubber' }, 'Als Standgehäuse aufstellen', 'dims');
    else if (m.devKg > m.loadKg)
      push('err', `Zuladung ${fmtNum(m.devKg)} kg überschreitet die statische Traglast von ${fmtNum(m.loadKg)} kg.`, s.series === 'px' ? { series: 'is1' } : null, s.series === 'px' ? 'Auf IS-1 (1.800 kg) wechseln' : null, 'devices');
    else if (m.devKg > m.loadKg * 0.8)
      push('warn', `Zuladung bei ${Math.round(m.devKg / m.loadKg * 100)} % der statischen Traglast.`, null, null, 'devices');
  }
  if (s.base === 'castors' && m.totalKg > 400)
    push('warn', `Mit Lenkrollen ca. ${fmtNum(m.totalKg)} kg Gesamtgewicht – für den Betrieb Stellfüße absenken, Tragkraft der Rollen beachten.`, null, null, 'housing');

  // Einbautiefe
  const deep = s.devices.filter(d => DEVICES[d.type].d > m.usableDepth);
  if (deep.length) {
    const need = s.series === 'nt' ? null : S.depths.find(D => D - (D >= 1000 ? 200 : 170) >= Math.max(...deep.map(d => DEVICES[d.type].d)));
    push('err', `${deep.length} Gerät(e) sind tiefer als die nutzbare Einbautiefe von ca. ${fmtNum(m.usableDepth)} mm (z. B. ${DEVICES[deep[0].type].name}, ${fmtNum(DEVICES[deep[0].type].d)} mm).`,
      need ? { depth: need } : null, need ? `Tiefe ${fmtNum(need)} mm wählen` : null, 'dims');
  }

  // Strom
  if (s.pdu.cls === 'none') {
    if (m.itW > 0) push('info', `Keine PDU gewählt – ${fmtKW(m.itW)} Geräteleistung müssen bauseits verteilt werden.`, { pdu: { ...s.pdu, cls: 'metered' } }, 'Metered PDU hinzufügen', 'power');
  } else {
    if (m.itW > m.pduCapW)
      push('err', `Geräteleistung ${fmtKW(m.itW)} übersteigt die PDU-Kapazität von ${fmtKW(m.pduCapW)}${s.pdu.count === 2 ? ' je Einspeisung (A/B-Redundanz)' : ''}.`,
        s.pdu.supply !== '3p32' && s.pdu.mount === '0U' ? { pdu: { ...s.pdu, supply: s.pdu.supply === '1p16' ? '3p16' : '3p32' } } : null,
        s.pdu.supply !== '3p32' && s.pdu.mount === '0U' ? 'Anschlussleistung erhöhen' : null, 'power');
    else if (m.itW > m.pduCapW * 0.8)
      push('warn', `PDU-Auslastung ${Math.round(m.itW / m.pduCapW * 100)} % – empfohlen sind max. 80 % Dauerlast.`, null, null, 'power');
    if (s.pdu.count === 1 && s.devices.some(d => ['compute', 'storage'].includes(DEVICES[d.type].cat)))
      push('info', 'Nur eine Einspeisung: Für Server mit redundanten Netzteilen A/B-Versorgung empfohlen.', { pdu: { ...s.pdu, count: 2 } }, 'A/B-Redundanz', 'power');
    if (s.pdu.mount === '0U' && s.pdu.count === 2 && s.width === 600 && s.series !== 'nt')
      push('info', 'Bei 600 mm Breite ist der Raum für zwei 0-HE-PDUs und Kabelführung knapp – 800 mm Breite erleichtert die Verkabelung.', { width: 800 }, 'Breite 800 mm', 'dims');
  }

  // Klima
  if (m.itW > m.coolW)
    push('err', `Wärmelast ${fmtKW(m.itW)} übersteigt die Kühlleistung der gewählten Lösung (${fmtKW(m.coolW)}).`, suggestCooling(s, m.itW), suggestCooling(s, m.itW) ? 'Passende Kühlung wählen' : null, 'cooling');
  else if (m.itW > m.coolW * 0.85)
    push('warn', `Kühlreserve gering: ${Math.round(m.itW / m.coolW * 100)} % der Kühlleistung genutzt.`, null, null, 'cooling');
  if (s.containment !== 'none' && (s.doorFront !== 'perf' || s.doorRear !== 'perf'))
    push('warn', 'Gangeinhausung arbeitet nur mit perforierten Front- und Rücktüren effizient.', { doorFront: 'perf', doorRear: 'perf' }, 'Perforierte Türen', 'doors');
  if (s.cooling === 'dlc' && s.width !== 800)
    push('warn', 'Für DLC-Verteiler und Schlauchführung wird 800 mm Breite empfohlen.', { width: 800 }, 'Breite 800 mm', 'dims');
  if (s.cooling === 'dlc' && !s.sensors.leak && !s.sensors.leakCable)
    push('info', 'Bei Flüssigkühlung wird eine Leckageüberwachung empfohlen.', { rms: s.rms === 'none' ? 'rms442' : s.rms, sensors: { ...s.sensors, leakCable: 1 } }, 'Leckage-Sensorkabel', 'security');
  if (s.series === 'is1ip54' && s.cooling === 'passive' && m.itW > 400)
    push('warn', 'IP54-Gehäuse sind abgedichtet – ohne aktive Kühlung staut sich die Wärme.', { cooling: 'filter' }, 'Filterlüfter IP54', 'cooling');

  // Luftführung
  const hasPerf = s.doorFront === 'perf';
  if (m.freeU > 0 && hasPerf && m.itW > 1500 && s.series !== 'nt')
    push('info', `${m.freeU} freie HE: Blindplatten verhindern Luftkurzschlüsse zwischen Kalt- und Warmseite.`, '__fillBlanks', 'Lücken schließen', 'devices');

  // Monitoring
  const sensCount = Object.values(s.sensors).reduce((a, b) => a + b, 0);
  if (s.rms === 'rms442' && sensCount > 4)
    push('info', `${sensCount} Sensoren je Schrank – RMS 842+ oder eine Erweiterungseinheit ist für größere Sensorzahlen ausgelegt.`, { rms: 'rms842' }, 'RMS 842+', 'security');
  if (['eWired', 'eWireless'].includes(s.lock) && s.rms === 'none')
    push('info', 'Vernetzte Schließsysteme lassen sich mit Rack-Monitoring (Türkontakt, Alarme) kombinieren.', null, null, 'security');

  if (!out.some(o => o.level === 'err' || o.level === 'warn'))
    out.unshift({ level: 'ok', text: 'Konfiguration technisch plausibel – Traglast, Einbautiefe, Strom und Kühlung im grünen Bereich.' });
  return out;
}

function suggestCooling(s, w) {
  const S = SERIES[s.series];
  const perfBoth = s.doorFront === 'perf' && s.doorRear === 'perf';
  if (w <= 4000 && S.cooling.includes('filter') && !perfBoth) return { cooling: 'filter' };
  if (w <= 5000 && S.frontDoors.includes('perf') && S.rearDoors.includes('perf') && !perfBoth) return { doorFront: 'perf', doorRear: 'perf', cooling: 'passive' };
  if (w <= 7000 && S.cooling.includes('roof4') && perfBoth) return { cooling: 'roof4' };
  if (S.cooling.includes('dlc')) return { cooling: 'dlc' };
  if (s.series !== 'is1') return { series: 'is1', cooling: 'dlc' };
  return null;
}

/* ---------- Teilen: Zustand <-> URL ---------- */
function encodeState(s) {
  const o = clone(s); delete o._dropped; delete o._sysDropped;
  o.devices = o.devices.filter(d => !DEVICES[d.type].system).map(d => [d.type, d.u]);
  const json = JSON.stringify(o);
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeState(str) {
  try {
    const json = decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))));
    const o = JSON.parse(json);
    o.devices = (o.devices || []).map(d => Array.isArray(d) ? { type: d[0], u: d[1] } : d);
    return o;
  } catch (e) { return null; }
}
