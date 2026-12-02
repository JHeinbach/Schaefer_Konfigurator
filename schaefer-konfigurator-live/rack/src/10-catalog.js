/* =====================================================================
   KATALOG & REGELWERK – SCHÄFER IT-Systems Rack-Konfigurator
   Quellen (alle öffentlich auf schaefer-it-systems.de, Mediathek, abgerufen 01.10.2026):
   Katalog IT-Rack (Dr.-Nr. 0109/05.24), IT-Cooling (0112/03.24), IT-Power (0106/04.24),
   IT-Monitoring/-Security (12.21), Produktseiten der Website. Öffentliche Preise:
   SCHÄFER Shop (schaefer-shop.de, Marke „Schäfer ITS“), netto zzgl. USt. Maße in mm.
   ---------------------------------------------------------------------
   Grundlage für alle anderen Rack-Bausteine: WAS es gibt (Baureihen, Maße, Optionen) und wie ein
   Zustand „s“ (die aktuelle Konfiguration) in sich stimmig gemacht wird.
   Inhalt
     1. CONFIG: Einsatz-Einstellungen (eingebettet, intern, Anfrage-Ziel, Rechtstexte), BRAND, HE_MM
     2. Hilfsfunktionen: Zahlen-, Preis- und Leistungsformat, esc(), uid()
     3. Farben, Türen, Baureihen (SERIES) samt Höhe und Außenmaßen
     4. Grundmodelle (MODELS) und Komplettschrank-Portfolio (welche Maße es fertig gibt)
     5. Aufstellung, Kühlung, Schließsysteme, Stromverteilung, Monitoring
     6. Einbaugeräte (Kunden-IT als Stellvertreter, SCHÄFER-Zubehör mit Artikelnummer)
     7. Vorlagen: je Grundmodell 3–5 geprüfte Konfigurationen (PX, NT Box mit Shop-Preisen)
     8. PDU-Auswahl
     9. Normalisierung: Zustand vervollständigen und auf gültige Werte bringen
     10. Kennzahlen (metrics): Belegung, Gewicht, Leistung, Wärme
     11. Preise: nur öffentlich genannte
   ===================================================================== */
/* ---------- Einsatz-Einstellungen (Veröffentlichung) ----------
   Vor dem App-Skript überschreibbar, z. B. in der Seite von schaefer-it-systems.de:
     window.RK_CONFIG = { embed: true, requestEndpoint: '/api/rack-anfrage' };   (in einem eigenen Skript-Tag vor der App)
   oder per Adresse: ?embed=1 (ohne eigene Kopf-/Fußzeile, für iFrame) · ?intern=1 (Vertriebsfunktionen).
   • internal: Preisliste einlesen und CAD-Abgleich – lokal (localhost/Datei) automatisch an, öffentlich aus.
   • requestEndpoint: Anfragen per POST (JSON) an eine eigene Schnittstelle; leer = E-Mail-Programm.
   • legal: Impressum, Datenschutz, Kontakt (relativ zu site oder absolut). */
const CONFIG = (() => {
  const q = new URLSearchParams(location.search);
  const local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const c = Object.assign({ embed: false, internal: local, local, requestEndpoint: '', site: 'https://www.schaefer-it-systems.de',
    legal: { imprint: '/de/impressum/', privacy: '/de/datenschutz/', contact: '/de/kontakt/' } }, window.RK_CONFIG || {});
  c.editorPreview = q.get('editorVorschau') === '1';
  if (q.has('embed')) c.embed = q.get('embed') !== '0';
  if (q.has('intern')) c.internal = q.get('intern') !== '0';
  c.url = key => { const u = (c.legal && c.legal[key]) || ''; return /^https?:/.test(u) ? u : c.site.replace(/\/$/, '') + u; };
  return c;
})();
// Ohne WebGL 2 kann die 3D-Anwendung nicht laufen: die Startprüfung im Seitenkopf zeigt dann einen Hinweis mit Kontakt
if (window.__rkWebGL === false) throw new Error('Rack-Konfigurator: WebGL 2 nicht verfügbar – Hinweis wird angezeigt');
const BRAND = {
  name: 'SCHÄFER IT-Systems', product: 'Rack-Konfigurator',
  phone: '+49 2741 283-770', email: 'beratung@schaefer-it-systems.de',
  requestEmail: '',           // Empfänger für Anfragen (leer = E-Mail-Programm mit beratung@…)
  vat: 0.19, dataDate: '01.10.2026',
};
const HE_MM = 44.45;

/* ---------- Hilfsfunktionen ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
const nearest = (arr, v) => arr.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
// Zahlen deutsch formatiert; ungültige Werte erscheinen als „–“ statt „NaN“. Die Nachkommastellen sind auf 0–3 begrenzt
// (Schutz gegen versehentliche Übergabe eines Array-Index, z. B. arr.map(fmtNum)).
const fmtDec = d => (Number.isInteger(d) && d >= 0 && d <= 3 ? d : 0);
const fmtNum = (v, dec = 0) => { const n = Number(v); if (v == null || v === '' || !isFinite(n)) return '–'; return n.toLocaleString('de-DE', { minimumFractionDigits: fmtDec(dec), maximumFractionDigits: fmtDec(dec) }); };
const fmtEUR = (v, dec = 0) => { if (v == null) return 'auf Anfrage'; const n = Number(v); if (!isFinite(n)) return 'auf Anfrage'; return n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: fmtDec(dec), maximumFractionDigits: fmtDec(dec) }); };
// Preis mit Cent nur, wenn er welche hat (Shop-Preise wie 26,99 €)
const fmtPrice = v => { const n = Number(v); if (v == null || !isFinite(n)) return 'auf Anfrage'; return fmtEUR(n, Math.abs(n - Math.round(n)) < 0.005 ? 0 : 2); };
// Preisdifferenz mit Vorzeichen, einheitlich „+ 1.234 €“ / „− 1.234 €“ (geschütztes Leerzeichen: kein Umbruch nach dem Vorzeichen)
const fmtDelta = v => { const n = Math.round(Number(v) || 0); return `${n < 0 ? '−' : '+'}\u00A0${fmtEUR(Math.abs(n))}`; };
const fmtKW = w => fmtNum(w / 1000, w >= 10000 ? 1 : w >= 1000 ? 2 : 2) + ' kW';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let _uid = 1;
const uid = () => 'd' + (_uid++).toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- Farben ---------- */
const COLORS = {
  '7035': { name: 'Lichtgrau', ral: 'RAL 7035', hex: '#C5C7C4' },
  '9005': { name: 'Tiefschwarz', ral: 'RAL 9005', hex: '#0E0E10' },
};

/* ---------- Türen ---------- */
const DOORS = {
  perf:     { name: 'Passiv belüftet', sub: 'Wabenlochung, 81 % freier Querschnitt', code: '3' },
  glass:    { name: 'Sichttür', sub: 'Einscheibensicherheitsglas 3 mm', code: '1' },
  steel:    { name: 'Geschlossen', sub: 'Stahlblech 1,50 mm', code: '2' },
  backwall: { name: 'Rückwand', sub: 'verschraubt, innenliegend (Wandaufstellung)', code: '7' },
  none:     { name: 'Rückwand', sub: 'wandseitig geschlossen', code: '0' },
};

/* ---------- Baureihen ---------- */
const SERIES = {
  is1: {
    id: 'is1', name: 'IS-1 Serverschrank', short: 'IS-1', family: 'iQdata Rack',
    tagline: 'Server-, Netzwerk- und Colocation-Racks für Serverraum und Rechenzentrum',
    widths: [600, 700, 800], depths: [600, 800, 900, 1000, 1200], hes: [25, 43, 47], projectHes: [],
    heightMm: { 25: 1200, 43: 2000, 47: 2200 },
    colors: ['7035', '9005'], ip: 'IP20', loadKg: 1800,
    frontDoors: ['perf', 'glass', 'steel'], rearDoors: ['perf', 'glass', 'steel'],
    doubleDoor: true, compartments: true, sidesSplitRule: true,
    openAngle: '240° freistehend / 180° angereiht', openMax: 240, hingeRight: true, frameOffset: 112,
    doorOutside: true, perf: { type: 'hex', pitch: 6.7, flat: 6.0, open: 81 },
    cooling: ['passive', 'roof2', 'roof4', 'roof6', 'slotIn', 'wallCooler', 'sideCooler', 'backCooler'], containment: true, bayable: true,
    bases: ['feet', 'plinth', 'plinthVent', 'plinth200', 'plinth200Vent', 'castors'],
    lockStd: 'Schwenkhebelgriff EK333, 4-Punkt-Verriegelung (bei 1.200 mm 2-Punkt)',
    material: 'Grundgestell 1,50 mm · Türen/Dach 1,50 mm · Seitenteile 0,75 mm · 19"-Lochwinkel 2,00 mm verzinkt',
    delivery: 'komplett montiert, stehend auf Palette',
  },
  is1ip54: {
    id: 'is1ip54', name: 'IS-1 Schutzschrank IP54', short: 'IS-1 IP54', family: 'iQdata Rack',
    tagline: 'Staub- und spritzwassergeschützt nach DIN EN 60529 für Produktion und Industrie',
    widths: [600, 800], depths: [800, 900, 1000], hes: [25, 43], projectHes: [],
    heightMm: { 25: 1200, 43: 2000 },
    colors: ['7035', '9005'], ip: 'IP54', loadKg: 1800,
    frontDoors: ['glass', 'steel'], rearDoors: ['steel'],
    doubleDoor: false, compartments: false, sidesSplitRule: true,
    openAngle: '240° freistehend / 180° angereiht', openMax: 240, hingeRight: true, frameOffset: 112,
    doorOutside: true, perf: null,
    cooling: ['passive', 'filter', 'filterL'], containment: false, bayable: true,
    bases: ['plinth'],
    lockStd: 'Schwenkhebelgriff mit Profilhalbzylinder 30/10, Schließung EK333, 4-Punkt-Verriegelung (bei H 1.200 mm 2-Punkt)',
    material: 'Grundgestell, Türen, Dach, Sockelblenden 1,50 mm · Seitenteile 0,75 mm · Sichtglas ESG 3 mm · Dach einteilig geschlossen, Bodenblech, Sockel H 100 geschlossen',
    delivery: 'komplett montiert, stehend auf Palette',
  },
  px: {
    id: 'px', name: 'PX Rack', short: 'PX', family: 'Netzwerktechnik',
    tagline: 'Standardisierter Netzwerk- und Serverschrank – kurzfristig lieferbar, von einer Person montierbar',
    widths: [600, 800], depths: [600, 800, 1000, 1200], hes: [25, 34, 43], projectHes: [],
    heightMm: { 25: 1210, 34: 1610, 43: 2010 },
    colors: ['7035'], ip: 'IP20', loadKg: 750,
    frontDoors: ['glass', 'perf'], rearDoors: ['steel', 'perf', 'backwall'],
    doubleDoor: 'rear', compartments: false, sidesSplitRule: false,
    openAngle: '180°', openMax: 180, hingeRight: true, frameOffset: 115,
    doorOutside: false, perf: { type: 'round', pitch: 4.5, dia: 3.8, open: 64.7 },
    cooling: ['passive', 'roof2', 'roof4', 'roof6'], containment: false, bayable: false,
    bases: ['feet', 'plinth'],
    lockStd: 'Schwenkhebelgriff EK333, 1-Punkt-Verriegelung (Vorreiber)',
    material: 'Grundgestell 1,50 mm · Türen/Seiten 0,75 mm innenliegend · 19"-Lochwinkel 2,00 mm · RAL 7035 glatt pulverbeschichtet',
    delivery: 'Komplettschrank – durch eine Person montierbar, komplett zerlegbar',
  },
  nt: {
    id: 'nt', name: 'NT Box', short: 'NT Box', family: 'Netzwerktechnik',
    tagline: 'Wandgehäuse und Kleingehäuse für Etagen- und Unterverteiler, 6–21 HE',
    widths: [570], depths: [400, 500, 600], hes: [6, 9, 12, 15, 18, 21], projectHes: [],
    heightMm: { 6: 350, 9: 475, 12: 625, 15: 750, 18: 875, 21: 1025 },
    colors: ['7035'], ip: 'IP20', loadKg: null, loadPerHE: 3,
    frontDoors: ['glass'], rearDoors: ['none'],
    doubleDoor: false, compartments: false, sidesSplitRule: false,
    openAngle: '110°', openMax: 110, hingeRight: false, frameOffset: 45,
    doorOutside: true, perf: null,
    cooling: ['passive', 'ntFan'], containment: false, bayable: false,
    bases: ['wall', 'rubber'],
    lockStd: 'Vorreiber mit Schließung EK333',
    material: 'Korpus Stahlblech 1,25 mm · Glastür ESG 4 mm · Seitenwände 0,75 mm passiv belüftet · 19"-Lochwinkel 1,50 mm',
    delivery: 'vormontiert, Flat-Pack oder 3-teilig',
    variants: {
      std: { name: 'NT Box vormontiert', depths: [400, 500, 600] },
      flat: { name: 'NT Box Flat-Pack', depths: [500] },
      '3part': { name: 'NT Box 3-teilig (schwenkbar)', depths: [650], hes: [6, 9, 12, 15, 18] },
      mini: { name: 'NT Mini Rack 18 HE', depths: [600], hes: [18], heightMm: 910 },
      slim: { name: 'NT Box Slimline', depths: [600], hes: [4, 6], heightMm: 600, loadPerHE: 5, usable: 480, widthByHe: { 4: 245, 6: 350 } },
    },
  },
};
function rackHeightMm(s) {
  const S = SERIES[s.series];
  if (s.series === 'nt' && s.ntVariant === 'mini') return 910;
  if (s.series === 'nt' && s.ntVariant === 'slim') return 600;
  return S.heightMm[s.he] ?? Math.round(s.he * HE_MM + 88);
}
// Exakte Außenmaße nach Katalog (Zuschläge: Tür +6, Seitenwand +4,5, Dach +4,5 / +10,5 mit Schrauben, Stellfuß ≥ 16)
function outerDims(s) {
  const S = SERIES[s.series];
  // NT Box Slimline hängt mit der 600 × 600-Fläche an der Wand: Aufbautiefe 245/350 mm (Katalog: „Breite“ in 19"-Einbaurichtung)
  if (s.series === 'nt' && s.ntVariant === 'slim') return { w: 600, h: 600, d: s.width, frameW: 600, frameH: 600, frameD: s.width };
  if (s.series === 'nt') return { w: s.width, h: rackHeightMm(s), d: s.ntVariant === '3part' ? 650 : s.depth, frameW: s.width, frameH: rackHeightMm(s), frameD: s.depth };
  if (s.series === 'px') return { w: s.width, h: rackHeightMm(s), d: s.depth, frameW: s.width, frameH: rackHeightMm(s) - 10, frameD: s.depth };
  const fw = s.width - 3, fh = rackHeightMm(s) - 1, fd = s.depth - 3;
  const doors = (s.doorFront !== 'none' ? 6 : 0) + (s.doorRear !== 'none' && s.doorRear !== 'backCooler' ? 6 : 0);
  return { w: fw + (s.sides === 'none' ? 0 : 9), h: fh + 10.5, d: fd + doors + (s.cooling === 'backCooler' ? 114 : 0), frameW: fw, frameH: fh, frameD: fd };
}

/* ---------- Grundmodelle und Komplettschrank-Portfolio ----------
   Gliederung wie auf schaefer-it-systems.de (Serverrack, Netzwerkrack, Colocation-Rack, Schutzschrank IP54,
   PX Rack, NT Box). Wählbar sind ausschließlich die Komplettschränke der Bestelltabellen im Katalog IT-Rack
   (Dr.-Nr. 0109/05.24): IS-1 S. 17, 19, 21, 23 · PX S. 55, 57, 59 · NT Box S. 66, 68, 70, 72.
   Jede Konfiguration entspricht damit genau einer Bestellnummer aus dem Katalog. */
const MODELS = {
  is1server:  { series: 'is1', name: 'Serverrack IS-1', kind: 'server', line: 'Für Serverraum und Rechenzentrum, Front- und Rücktür perforiert', src: 'Katalog IT-Rack 05/2024, S. 18–19', url: 'https://www.schaefer-it-systems.de/de/angebot/rack/serverrack-is1/' },
  is1network: { series: 'is1', name: 'Netzwerkrack IS-1', kind: 'network', line: 'Sichttür vorne, geschlossene Rücktür, Sockel passiv belüftet', src: 'Katalog IT-Rack 05/2024, S. 16–17', url: 'https://www.schaefer-it-systems.com/en/offer/rack/network-rack-is-1/' },
  is1colo:    { series: 'is1', name: 'Colocation-Rack IS-1', kind: 'colo', line: 'Zwei oder drei getrennt verschließbare Abteile', src: 'Katalog IT-Rack 05/2024, S. 20–21', url: 'https://www.schaefer-it-systems.de/de/angebot/rack/colocation-rack-is1/' },
  is1ip54:    { series: 'is1ip54', name: 'Schutzschrank IS-1 IP54', kind: 'ip54', line: 'Staub- und spritzwassergeschützt für Industrie und Produktion', src: 'Katalog IT-Rack 05/2024, S. 22–23', url: 'https://www.schaefer-it-systems.de/de/angebot/rack/schutzschrank-ip-54/' },
  px:         { series: 'px', name: 'PX Rack', kind: null, line: 'Standardisierter Netzwerk- und Serverschrank, 750 kg Traglast', src: 'Katalog IT-Rack 05/2024, S. 52–61', url: 'https://www.schaefer-it-systems.com/en/offer/network-technology/px-rack/' },
  nt:         { series: 'nt', name: 'NT Box', kind: null, line: 'Wand- und Kleingehäuse für Unter- und Etagenverteiler', src: 'Katalog IT-Rack 05/2024, S. 62–77', url: 'https://www.schaefer-it-systems.com/en/offer/network-technology/nt-box/' },
};
const MODEL_ORDER = ['is1server', 'is1network', 'is1colo', 'is1ip54', 'px', 'nt'];
// Serienausstattung laut „Ausstattung“ der Bestellseiten im Katalog IT-Rack 05/2024
function modelEquipment(s) {
  const is1 = ['Grundrahmen zerlegbar, mit umlaufender 25-mm-Rasterlochung', '4 verzinkte 19"-Lochwinkel nach IEC 60297 / EIA 310-D mit HE-Beschriftung'];
  const lockIS1 = 'Schwenkhebelgriff mit Profilhalbzylinder 30/10, Schließung EK333, 4-Punkt-Verriegelung (bei 1.200 mm Höhe 2-Punkt)';
  switch (s.model) {
    case 'is1server': return [...is1, `Front- und Rücktür passiv belüftet (Wabenlochung, 81 % freier Querschnitt), ${lockIS1}`, '2 Seitenwände, verschraubt (Ausführung mit Seitenwänden)', 'Dach zweiteilig mit Kabeleinführung hinten und seitlich (nicht bei 600 mm Breite), vorbereitet für bis zu 6 Lüfter', 'Offener Bodenrahmen, 4 Nivellierfüße mit Schutzkappen', 'Erdungsset montiert, Erdung nach DIN VDE 0100-540', 'Schutzart IP20 · Rahmenabstand vorne 112 mm · statische Belastbarkeit bis 1.800 kg', 'Grundgestell, Türen und Dach Stahlblech 1,50 mm, Seitenteile 0,75 mm, 19"-Lochwinkel 2,00 mm; pulverbeschichtet, Innenausbau verzinkt'];
    case 'is1network': return [...is1, `Fronttür mit Einscheibensicherheitsglas 3 mm, ${lockIS1}`, 'Rücktür geschlossen, gleiche Schließung', '2 Seitenwände, verschraubt (Ausführung mit Seitenwänden)', 'Dach zweiteilig mit Kabeleinführungen, vorbereitet für bis zu 6 Lüfter', ...(s.cooling === 'roof2' ? ['2 Aktivlüfter im Dach mit Anschlusskabel'] : []), 'Offener Bodenrahmen, Sockel H 100 passiv belüftet (bei 47 HE lose beigelegt)', '4 Nivellierfüße mit Schutzkappen', 'Schutzart IP20 · Rahmenabstand vorne 112 mm · statische Belastbarkeit bis 1.800 kg'];
    case 'is1colo': return ['Grundrahmen zerlegbar, mit umlaufender 25-mm-Rasterlochung', 'Je Abteil 4 verzinkte 19"-Lochwinkel mit HE-Beschriftung und seitliche Luftschottung vorne', 'Je Abteil eine Front- und eine Rücktür, passiv belüftet (81 %), Schwenkhebelgriff vorbereitet für Profilhalbzylinder 30/10, 2-Punkt-Verriegelung', '2 Seitenwände, zweiteilig, verschraubt', s.width === 600 ? 'Dach einteilig geschlossen' : 'Dach mit Kabeleinführung', `${s.compartments === 3 ? '2' : '1'} geschlossene${s.compartments === 3 ? '' : 'r'} Trennb${s.compartments === 3 ? 'öden' : 'oden'}, Bodenblech mit Kabeleinführungen, getrennte Kabelkanäle je Abteil`, '4 Nivellierfüße, Erdungsset montiert', 'Schutzart IP20 · statische Belastbarkeit bis 25 kg je HE'];
    case 'is1ip54': return [...is1, `Fronttür aus Stahlblech mit Einscheibensicherheitsglas 3 mm, ${lockIS1}`, 'Rücktür geschlossen, gleiche Schließung', '2 Seitenwände verschraubt, Dach einteilig geschlossen, Bodenblech', 'Sockel H 100 geschlossen, 4 Nivellierfüße', 'Erdungsset montiert', 'Schutzart IP54 · Rahmenabstand vorne 112 mm · statische Belastbarkeit 1.800 kg'];
    case 'px': { const k = pxKind(s); return ['Grundrahmen zerlegbar, mit seitlicher 25-mm-Rasterlochung', `${k === 'backwall' && s.planes === 1 ? '2' : '4'} verzinkte 19"-Lochwinkel nach IEC 60297 / EIA 310-D mit HE-Beschriftung`,
      k === 'server' ? 'Front- und Rücktür passiv belüftet (Rundlochung, 64,7 % freier Querschnitt), innenliegend, 1-Punkt-Verriegelung (Vorreiber), Schwenkhebel, Schließung EK333' : 'Fronttür innenliegend mit Einscheibensicherheitsglas 3 mm, Schwenkhebelgriff, Profilhalbzylinder 30/10, Schließung EK333, 1-Punkt-Verriegelung',
      k === 'backwall' ? 'Rückwand verschraubt, innenliegend' : k === 'network' ? (s.doorStyle === 'double' ? 'Rücktür zweiflügelig, geschlossen, 2-Punkt-Verriegelung' : 'Rücktür geschlossen, 1-Punkt-Verriegelung') : (s.doorStyle === 'double' ? 'Rücktür zweiteilig, 2-Punkt-Verriegelung' : ''),
      '2 Seitenwände innenliegend, verschraubt (Ausführung mit Seitenwänden)', 'Dach mit Kabeleinführung hinten (Bürstenleiste) und seitlich (nur 800 mm Breite), Vorlaserungen für bis zu 6 Lüfter', 'Boden mit Kabeleinführungen, 4 Nivellierfüße, zentraler Erdungspunkt', 'Schutzart IP20 · Rahmenabstand vorne 115 mm · statische Belastbarkeit 750 kg · RAL 7035'].filter(Boolean); }
    case 'nt': {
      const v = s.ntVariant;
      if (v === 'slim') return ['Korpus Stahlblech 1,25 mm mit 2 Bürstenleisten (Dach und Boden)', 'Glastür ESG 4 mm, Vorreiber mit Schließung EK333', 'Winkeltür hinten, abnehmbar, passiv belüftet, mit Schloss', '2 × 19"-Lochwinkel vorne, Erdungssatz beigelegt', 'Belastbarkeit 5 kg je HE · nutzbare Tiefe 480 mm · RAL 7035'];
      if (v === 'mini') return ['Korpus Stahlblech 1,25 mm mit 2 Bürstenleisten', `${s.doorFront === 'perf' ? 'Stahltür perforiert' : 'Glastür ESG 4 mm'}, Vorreiber mit Schließung EK333`, '2 Seitenwände passiv belüftet, nach vorne herausziehbar', '2 × 19"-Lochwinkel vorne, Stellfüße, Erdungssatz beigelegt', 'Belastbarkeit 3 kg je HE · nutzbares Innenmaß 545 mm · RAL 7035'];
      if (v === '3part') return ['Wandteil (150 mm) mit Bürstenleiste, perforiert, mit Doppelbartschloss', 'Korpus mit 2 Bürstenleisten, Mittelteil (500 mm) schwenkbar', 'Glastür ESG 4 mm, Vorreiber mit Schließung EK333', '2 Seitenwände passiv belüftet, 2 × 19"-Lochwinkel vorne, Erdungssatz montiert', 'Belastbarkeit 3 kg je HE · Einbautiefe Mittelteil 445 mm · RAL 7035'];
      return [`${v === 'flat' ? 'Lieferung zerlegt (Flat-Pack) · ' : ''}Korpus Stahlblech 1,25 mm mit 2 Bürstenleisten`, 'Glastür ESG 4 mm mit Schloss, werkzeuglos abnehmbar, Türöffnungswinkel 110°', '2 Seitenwände passiv belüftet, nach vorne herausziehbar', '2 × 19"-Lochwinkel vorne, Kabelabfangschiene in der Rückwand, Erdungssatz montiert', `Belastbarkeit 3 kg je HE · nutzbare Tiefe ${fmtNum(s.depth - 55)} mm · RAL 7035`];
    }
  }
  return [];
}
// Ausprägung des PX Rack aus den Türen (Katalog S. 52: Netzwerkrack, Netzwerkrack mit Rückwand, Serverrack)
const PX_KINDS = { network: { name: 'Netzwerkschrank', d: 'Sichttür vorne, geschlossene Rücktür', doorFront: 'glass', doorRear: 'steel' }, backwall: { name: 'Netzwerkschrank mit Rückwand', d: 'Sichttür vorne, verschraubte Rückwand – für die Aufstellung an der Wand', doorFront: 'glass', doorRear: 'backwall' }, server: { name: 'Serverschrank', d: 'Front- und Rücktür passiv belüftet (64,7 % frei)', doorFront: 'perf', doorRear: 'perf' } };
const pxKind = s => s.doorRear === 'backwall' ? 'backwall' : s.doorFront === 'perf' ? 'server' : 'network';
function deriveModel(s) {
  if (s.series === 'is1ip54') return 'is1ip54';
  if (s.series === 'px') return 'px';
  if (s.series === 'nt') return 'nt';
  if (s.compartments > 1) return 'is1colo';
  return s.doorFront === 'glass' ? 'is1network' : 'is1server';
}
const modelKind = s => s.model === 'px' ? pxKind(s) : (MODELS[s.model] || {}).kind || null;
// Einträge: Breite, HE, Tiefe; dbl = geteilte Türen (PX: geteilte Rücktür), open = auch ohne Seitenwände bestellbar,
// fans = Netzwerkschrank mit 2 Aktivlüftern im Dach, comp = Anzahl Abteile
const PORTFOLIO = (() => {
  const L = [], put = (m, k, w, he, d, o = {}) => L.push({ m, k, w, he, d, dbl: false, open: false, fans: false, comp: 1, ...o });
  // Serverrack IS-1 (S. 19)
  const SV = { 600: [[25, 900], [43, 900], [25, 1000], [43, 1000], [47, 1000], [43, 1200], [47, 1200]], 700: [[43, 1000], [43, 1200], [47, 1000], [47, 1200]], 800: [[25, 900], [43, 900], [47, 900], [25, 1000], [43, 1000], [47, 1000], [43, 1200], [47, 1200]] };
  for (const [w, l] of Object.entries(SV)) for (const [he, d] of l) put('is1server', 'server', +w, he, d, { open: true });
  for (const [he, d] of [[43, 1000], [47, 1000], [43, 1200], [47, 1200]]) put('is1server', 'server', 800, he, d, { dbl: true, open: true });
  // Netzwerkrack IS-1 (S. 17): ohne Belüftung (mit/ohne Seitenwände) und mit 2 Aktivlüftern im Dach
  for (const [w, he, d] of [[600, 25, 600], [600, 43, 600], [600, 43, 800], [600, 47, 800], [800, 25, 800], [800, 43, 800], [800, 47, 800]]) put('is1network', 'network', w, he, d, { open: true });
  for (const [he, d] of [[43, 800], [47, 800]]) put('is1network', 'network', 800, he, d, { dbl: true, open: true });
  for (const [w, he, d] of [[600, 25, 600], [800, 43, 800], [800, 43, 900], [800, 43, 1000], [800, 43, 1200]]) put('is1network', 'network', w, he, d, { fans: true });
  for (const d of [800, 1000, 1200]) put('is1network', 'network', 800, 43, d, { fans: true, dbl: true });
  // Colocation-Rack IS-1 (S. 21)
  for (const comp of [2, 3]) for (const w of [600, 800]) for (const he of [43, 47]) for (const d of [1000, 1200]) put('is1colo', 'colo', w, he, d, { comp });
  // Schutzschrank IS-1 IP54 (S. 23)
  for (const [w, he, d] of [[600, 25, 1000], [600, 43, 1000], [800, 25, 800], [800, 43, 800], [800, 43, 900], [800, 43, 1000]]) put('is1ip54', 'ip54', w, he, d);
  // PX Netzwerkschrank (S. 55), mit Rückwand (S. 57), Serverschrank (S. 59)
  for (const w of [600, 800]) { for (const he of [25, 43]) for (const d of [600, 800, 1000]) put('px', 'network', w, he, d, { open: w === 800 && he === 43 && d >= 800 }); put('px', 'network', w, 34, 800); }
  for (const d of [800, 1000]) put('px', 'network', 800, 43, d, { dbl: true, open: true });
  for (const w of [600, 800]) for (const he of [25, 43]) for (const d of [600, 800]) put('px', 'backwall', w, he, d);
  for (const [w, he, d, open] of [[600, 25, 1000, false], [600, 43, 1000, true], [800, 25, 1000, false], [800, 43, 800, false], [800, 43, 1000, true], [800, 43, 1200, true]]) put('px', 'server', w, he, d, { open });
  for (const d of [1000, 1200]) put('px', 'server', 800, 43, d, { dbl: true, open: true });
  return L;
})();
// Portfolio-Einträge, die zur aktuellen Ausprägung passen (Colocation: Anzahl Abteile; Netzwerkrack: Lüfter ja/nein)
function portfolioFor(s, { anyFans = false, anyComp = false } = {}) {
  const k = modelKind(s);
  // allowedEntry: Einschränkungen des gewählten Produkts (13-produkte.js)
  return PORTFOLIO.filter(e => e.m === s.model && e.k === k && (anyComp || s.model !== 'is1colo' || e.comp === s.compartments) && (anyFans || s.model !== 'is1network' || e.fans === (s.cooling === 'roof2')) && allowedEntry(s, e));
}
const portfolioEntry = s => portfolioFor(s).find(e => e.w === s.width && e.he === s.he && e.d === s.depth && e.dbl === (s.doorStyle === 'double')) || null;
// Werte, die es für die Ausprägung überhaupt gibt (für die Auswahl in „Maße“)
function portfolioValues(s) {
  const L = portfolioFor(s, { anyFans: true, anyComp: true }), uniq = a => [...new Set(a)].sort((x, y) => x - y);
  return { widths: uniq(L.map(e => e.w)), hes: uniq(L.map(e => e.he)), depths: uniq(L.map(e => e.d)), dbl: L.some(e => e.dbl), open: L.some(e => e.open) };
}
// Nächstgelegener Katalogschrank: Breite hat Vorrang, dann Höhe, dann Tiefe, dann Türteilung
function snapToPortfolio(s) {
  let L = portfolioFor(s); if (!L.length) L = portfolioFor(s, { anyFans: true });
  if (!L.length) return;
  const score = e => (e.w !== s.width) * 1000 + Math.abs(e.he - s.he) * 2 + Math.abs(e.d - s.depth) / 100 + (e.dbl !== (s.doorStyle === 'double')) * 0.5;
  const e = L.reduce((a, b) => (score(b) < score(a) ? b : a));
  s.width = e.w; s.he = e.he; s.depth = e.d; s.doorStyle = e.dbl ? 'double' : 'single';
  if (s.model === 'is1network') s.cooling = e.fans ? 'roof2' : 'passive';
  return e;
}

// Aufstellung je Grundmodell: Netzwerkrack mit Sockel H 100 belüftet, Schutzschrank mit Sockel H 100 geschlossen (beides Serie);
// PX mit PX-Sockel (S. 61); NT Box an der Wand oder auf Standfüßen (S. 76), Mini Rack auf Stellfüßen, 3-teilig mit festem Wandteil
function baseOptions(s) {
  switch (s.model) {
    case 'is1network': return ['plinthVent'];
    case 'is1ip54': return ['plinth'];
    case 'px': return ['feet', 'plinth'];
    case 'nt': return s.ntVariant === 'mini' ? ['feet'] : s.ntVariant === 'slim' || s.ntVariant === '3part' ? ['wall'] : ['wall', 'rubber'];
    default: return SERIES.is1.bases;
  }
}
// Kühlung je Grundmodell (Produktseiten Cooling, Katalog IT-Rack S. 77, 80–81)
function coolingOptions(s) {
  switch (s.model) {
    case 'is1network': return ['passive', 'roof2'];
    case 'is1colo': return ['passive'];
    case 'nt': return s.ntVariant === 'slim' ? ['passive'] : ['passive', 'ntFan'];
    default: return SERIES[s.series].cooling;
  }
}

/* ---------- Aufstellung ---------- */
const BASES = {
  feet:          { name: 'Nivellierfüße', sub: 'Serienausstattung · Ø 60 mm, M12 × 25 mm', h: 16 },
  plinth:        { name: 'Sockel H 100 geschlossen', sub: 'abnehmbare Sockelblenden, nivellierbar', h: 100 },
  plinthVent:    { name: 'Sockel H 100 passiv belüftet', sub: 'abnehmbare, belüftete Sockelblenden', h: 100 },
  plinth200:     { name: 'Sockel H 200 geschlossen', sub: 'Platz für Kabelführung oder Verrohrung', h: 200 },
  plinth200Vent: { name: 'Sockel H 200 passiv belüftet', sub: 'belüftete Sockelblenden', h: 200 },
  castors:       { name: 'Lenkrollen', sub: '2 mit Totalfeststeller · 300 kg je Rack · Bodenfreiheit 100 mm', h: 100 },
  wall:          { name: 'Wandmontage', sub: 'Montageset 7100900 · Wandabstand 13 mm', h: 0 },
  rubber:        { name: 'Bodenaufstellung', sub: 'Standfüße 7110500 · 4 Gummifüße, H 11 mm', h: 11 },
};

/* ---------- Kühlung ---------- */
const COOLING = {
  passive:    { name: 'Ohne aktive Kühlung', sub: 'Luftführung über Türen, Sockel und Dach (Raumklima)', cap: null },
  roof2:      { name: 'Aktivlüfter im Dach, 2 Lüfter', sub: '1 Lüftermodul 2-fach (7719300) · je Lüfter 162/195 m³/h', art: '7719300', qty: 1 },
  roof4:      { name: 'Aktivlüfter im Dach, 4 Lüfter', sub: '2 Lüftermodule 2-fach (7719300) · je Lüfter 162/195 m³/h', art: '7719300', qty: 2 },
  roof6:      { name: 'Aktivlüfter im Dach, 6 Lüfter', sub: '3 Lüftermodule 2-fach (7719300) · je Lüfter 162/195 m³/h', art: '7719300', qty: 3 },
  filter:     { name: 'Filterlüfter 148 × 148 mm', sub: '7680000 mit Austrittsfilter · 63 m³/h · IP54', art: '7680000', cap: 1200 },
  filterL:    { name: 'Filterlüfter 250 × 250 mm', sub: '7680500 mit Austrittsfilter · 250 m³/h · IP54', art: '7680500', cap: 4000 },
  ntFan:      { name: 'Flanschplatte mit 2 Aktivlüftern', sub: '7100700 · je Lüfter 50/60 m³/h', art: '7100700', cap: 450 },
  slotIn:     { name: 'Slot-InCooler 10 kW', sub: 'Kaltwasser · zwischen 19"-Ebene und Seitenwand, 105 mm breit', cap: 10000 },
  wallCooler: { name: 'WallCooler 4 kW', sub: 'Kaltwasser · seitlich am Rack, 300 × 1.500 × 800 mm', cap: 4000 },
  sideCooler: { name: 'SideCooler', sub: 'Economy 10/30 · Enterprise 30/40 · HPC 60 · DX bis 28 kW · 300 mm breit', cap: null },
  backCooler: { name: 'BackCooler', sub: 'Rücktürkühler ohne Ventilatoren · 19/23/30 kW je Breite 600/700/800', cap: null },
  dlc:        { name: 'InRack DLC', sub: 'Direct Liquid Cooling · Standard bis 50 kW, Extreme bis 150 kW', cap: null },
};
// Kühlleistungen und Maße laut Produktseiten SideCooler Economy, Enterprise/HPC und DX (schaefer-it-systems.de)
const SIDECOOLERS = {
  eco10: { name: 'SideCooler Economy 10 kW', kw: 10, fans: 3 }, eco30: { name: 'SideCooler Economy 30 kW', kw: 30, fans: 4 },
  ent30: { name: 'SideCooler Enterprise 30 kW', kw: 30, fans: 5 }, ent40: { name: 'SideCooler Enterprise 40 kW', kw: 40, fans: 6 },
  hpc60: { name: 'SideCooler HPC 60 kW', kw: 60, fans: 5, hpc: true },
  dx28: { name: 'SideCooler DX (Kältemittel) bis 28 kW', kw: 28, fans: 6, dx: true },
};

/* ---------- Schließsysteme ---------- */
const LOCKS = {
  std:         { name: 'Schwenkhebelgriff (Serie)', sub: 'Profilhalbzylinder 30/10 mit Schließung EK333' },
  cyl:         { name: 'Eigene Schließanlage', sub: 'Serienzylinder gegen bauseitigen Profilhalbzylinder 30/10 (DIN 18252) tauschen' },
  eBasic:      { name: 'iQdata e-lock Basic (1150)', sub: 'Freigabe über Spannungssignal, Locking Unit 1150', art: '7809030' },
  eStandalone: { name: 'iQdata e-lock Stand-Alone', sub: 'RFID 13,56 MHz, batteriebetrieben, ohne Verkabelung', art: '7809020' },
  eWired:      { name: 'iQdata e-lock Wired', sub: 'RFID 13,56 MHz, kabelgebunden über Access Unit', art: '7809000', hub: '7809100', perHub: 2, ctrl: '7809130' },
  eWireless:   { name: 'iQdata e-lock Wireless', sub: 'RFID 13,56 MHz, Funk zur Access Unit Wireless', art: '7809010', hub: '7809120', perHub: 1200, ctrl: '7809130' },
};

/* ---------- Stromverteilung ---------- */
const PDU_CLASSES = {
  none: { name: 'Ohne PDU', sub: 'Stromverteilung bauseits' },
  B: { name: 'Basic', sub: 'Verteilung ohne Messung' },
  I: { name: 'Input Metered', sub: 'Messung am Eingang, Display, Netzwerk' },
  O: { name: 'Output Metered', sub: 'Messung je Ausgang' },
  S: { name: 'Switched', sub: 'Messung Eingang, schaltbar je Ausgang' },
  M: { name: 'Managed', sub: 'Messung und Schalten je Ausgang' },
};
function pduProduct(s) { return s.pdu && s.pdu.id ? productById(s.pdu.id) : null; }

/* ---------- Monitoring ---------- */
const RMS_UNITS = {
  none:   { name: 'Kein Monitoring' },
  rms442: { name: 'iQdata RMS 442', sub: '4 Sensoreingänge, 4 potentialfreie Eingänge, 2 Alarmkontakte', art: '7808010', u: 1, bracket: '7808600' },
  rms842: { name: 'iQdata RMS 842+', sub: '8 Sensoreingänge, 4 + 8 potentialfreie Eingänge, 2 Alarmkontakte', art: '7808020', u: 1 },
};
const SENSORS = {
  temp:      { name: 'Temperatursensor', art: '7808200', sub: 'iQdata RMS temp. probe' },
  hum:       { name: 'Feuchtesensor', art: '7808210', sub: 'iQdata RMS humidity probe' },
  door:      { name: 'Türkontakt', art: '7808220', sub: 'iQdata RMS door probe (Reedsensor)' },
  leak:      { name: 'Leckagesensor', art: '7808230', sub: 'iQdata RMS leak probe, punktuell' },
  leakCable: { name: 'Leckage-Sensorkabel', art: '7808240', sub: 'iQdata RMS leak cable probe mit Kabel 10 m (7808248)', extra: '7808248' },
  smoke:     { name: 'Rauchmelder', art: '7808250', sub: 'iQdata RMS smoke probe, Ø 100 mm' },
  vibration: { name: 'Vibrationssensor', art: '7808260', sub: 'iQdata RMS vibration probe' },
  pir:       { name: 'Bewegungsmelder', art: '7808270', sub: 'iQdata RMS IR probe (Passiv-Infrarot)' },
};

/* ---------- Einbaugeräte (Kunden-IT als Stellvertreter, SCHÄFER-Zubehör mit Artikelnummer) ---------- */
const DEVICE_CATS = {
  net: { name: 'Netzwerk', color: '#2F7FD0' }, compute: { name: 'Server', color: '#5D6B7E' }, storage: { name: 'Storage', color: '#7F66C4' },
  power: { name: 'Energie', color: '#E0A23C' }, passive: { name: 'SCHÄFER Zubehör', color: '#9AA3AD' }, system: { name: 'System', color: '#1FA89A' },
};
const DEVICES = {
  patch24:   { name: 'Patchpanel 24 × Cat.6A', short: 'Patchpanel', u: 1, w: 0, kg: 1.6, d: 120, cat: 'net', pref: 'top', psu: 0 },
  fiber:     { name: 'LWL-Spleißbox 12 × LC-Duplex', short: 'LWL-Spleißbox', u: 1, w: 0, kg: 2.4, d: 260, cat: 'net', pref: 'top', psu: 0 },
  switch48:  { name: 'Switch 48 Port + 4 SFP+', short: 'Switch 48 Port', u: 1, w: 150, kg: 6, d: 420, cat: 'net', pref: 'top', psu: 2 },
  core:      { name: 'Core-Switch 48 × SFP28', short: 'Core-Switch', u: 2, w: 650, kg: 16, d: 560, cat: 'net', pref: 'top', psu: 2 },
  firewall:  { name: 'Firewall 1 HE', short: 'Firewall', u: 1, w: 120, kg: 7, d: 450, cat: 'net', pref: 'top', psu: 1 },
  server1:   { name: 'Server 1 HE (8 × 2,5")', short: 'Server', u: 1, w: 350, kg: 18, d: 750, cat: 'compute', pref: 'mid', psu: 2 },
  server2:   { name: 'Server 2 HE (24 × 2,5")', short: 'Server', u: 2, w: 650, kg: 28, d: 760, cat: 'compute', pref: 'mid', psu: 2 },
  gpu4:      { name: 'GPU-Server 4 HE', short: 'GPU-Server', u: 4, w: 3200, kg: 58, d: 900, cat: 'compute', pref: 'bottom', psu: 4 },
  storage2:  { name: 'Storage 2 HE (12 × 3,5")', short: 'Storage', u: 2, w: 450, kg: 27, d: 720, cat: 'storage', pref: 'mid', psu: 2 },
  storage4:  { name: 'Storage 4 HE JBOD (24 × 3,5")', short: 'JBOD-Storage', u: 4, w: 900, kg: 52, d: 820, cat: 'storage', pref: 'bottom', psu: 2 },
  ups2:      { name: 'USV 2 HE 1,5 kVA', short: 'USV 1,5 kVA', u: 2, w: 60, kg: 24, d: 480, cat: 'power', pref: 'bottom', psu: 1 },
  ups3:      { name: 'USV 3 HE 3 kVA', short: 'USV 3 kVA', u: 3, w: 120, kg: 38, d: 600, cat: 'power', pref: 'bottom', psu: 1 },
  kvm:       { name: 'KVM-Konsole 1 HE', short: 'KVM-Konsole', u: 1, w: 25, kg: 14, d: 620, cat: 'compute', pref: 'mid', psu: 1 },
  cable:     { name: '19"-Rangierpanel 1 HE mit Kunststoffrangierbügeln', short: 'Rangierpanel', u: 1, w: 0, kg: 1.2, d: 80, cat: 'passive', pref: 'top', psu: 0, art: '7970000' },
  hcm1:      { name: '19"-Kabelmanager 1 HE', short: 'Kabelmanager', u: 1, w: 0, kg: 1.4, d: 100, cat: 'passive', pref: 'top', psu: 0, art: '506005000' },
  blank:     { name: '19"-Blindblende SnapIn 1 HE', short: 'Blindblende', u: 1, w: 0, kg: 0.6, d: 15, cat: 'passive', pref: 'fill', psu: 0, art: '507976000', ve: 10 },
  blank2:    { name: '19"-Blindblende SnapIn 2 HE', short: 'Blindblende', u: 2, w: 0, kg: 1.1, d: 15, cat: 'passive', pref: 'fill', psu: 0, art: '507976500', ve: 5 },
  brushPanel:{ name: '19"-Kabeleinführblende mit Bürste 1 HE', short: 'Bürstenblende', u: 1, w: 0, kg: 0.5, d: 15, cat: 'passive', pref: 'top', psu: 0, art: '507977600', ve: 2 },
  shelf:     { name: '19"-Fachboden fest 1 HE, T 400 (120 kg)', short: 'Fachboden', u: 1, w: 0, kg: 4.5, d: 400, cat: 'passive', pref: 'bottom', psu: 0, art: '6550400', autoDepth: true, planes: 2 },
  shelfFront:{ name: '19"-Fachboden fest mit Frontbefestigung 2 HE (40 kg)', short: 'Fachboden 2 HE', u: 2, w: 0, kg: 4, d: 400, cat: 'passive', pref: 'bottom', psu: 0, art: '6750000' },
  shelfPull: { name: '19"-Fachboden Vollauszug mit Frontbefestigung 2 HE (40 kg)', short: 'Fachboden Auszug', u: 2, w: 0, kg: 6.5, d: 400, cat: 'passive', pref: 'mid', psu: 0, art: '6750500' },
  drawer1:   { name: '19"-Dokumentenschublade 1 HE', short: 'Schublade', u: 1, w: 0, kg: 5, d: 485, cat: 'passive', pref: 'mid', psu: 0, art: '7963500', planes: 2 },
  fanTray:   { name: '19"-Lüftereinschub 1 HE (6 Lüfter)', short: 'Lüftereinschub', u: 1, w: 124, kg: 4.5, d: 375, cat: 'passive', pref: 'top', psu: 1, art: '6670520' },
  // System (automatisch aus Optionen)
  pdu19:     { name: '19"-PDU', short: 'PDU 19"', u: 1, w: 0, kg: 2.2, d: 200, cat: 'system', pref: 'top', system: true, psu: 0 },
  rms:       { name: 'iQdata RMS 842+', short: 'RMS 842+', u: 1, w: 10, kg: 1.2, d: 80, cat: 'system', pref: 'top', system: true, psu: 1 },
  rms442:    { name: 'iQdata RMS 442 im 19"-Kit', short: 'RMS 442', u: 1, w: 8, kg: 0.9, d: 80, cat: 'system', pref: 'top', system: true, psu: 0 },
  fire:      { name: 'TITANUS RACK·SENS 2 HE (Löschung)', short: 'Brandschutz', u: 2, w: 7, kg: 16, d: 670, cat: 'system', pref: 'top', system: true, psu: 1 },
  fire1:     { name: 'TITANUS RACK·SENS 1 HE (Detektion)', short: 'Brandfrüherkennung', u: 1, w: 5, kg: 6.4, d: 300, cat: 'system', pref: 'top', system: true, psu: 1 },
  dlcUnit:   { name: 'InRack DLC Wärmeübertrager 6 HE', short: 'InRack DLC', u: 6, w: 2000, kg: 95, d: 1002, cat: 'system', pref: 'bottom', system: true, psu: 2, heatless: true },
};
// Beispielbestückung = Stellvertreter für Kundengeräte (ohne SCHÄFER-Artikelnummer, keine Systemteile).
// Sie lässt sich in der Anzeige ausblenden; Zubehör mit Artikelnummer und Systemteile bleiben immer sichtbar.
const isExampleDevice = type => !!DEVICES[type] && !DEVICES[type].art && !DEVICES[type].system;
const PALETTE = [
  { cat: 'net', items: ['patch24', 'switch48', 'core', 'firewall', 'fiber'] },
  { cat: 'compute', items: ['server1', 'server2', 'gpu4', 'kvm'] },
  { cat: 'storage', items: ['storage2', 'storage4'] },
  { cat: 'power', items: ['ups2', 'ups3'] },
  { cat: 'passive', items: ['cable', 'hcm1', 'brushPanel', 'blank', 'blank2', 'shelf', 'shelfFront', 'shelfPull', 'drawer1', 'fanTray'] },
];

/* ---------- Vorlagen: je Grundmodell 3–5 geprüfte Konfigurationen für typische Einsatzzwecke ----------
   Schränke ausschließlich aus den Bestelltabellen des Katalogs; Server, Switches, USV sind Platzhalter
   für Kundengeräte (typische Maße und Leistungen). */
const dev = (type, u) => ({ type, u });
const BASE_STATE = {
  v: 3, model: 'is1server', series: 'is1', width: 600, depth: 1200, he: 47, color: '9005',
  doorFront: 'perf', doorRear: 'perf', doorStyle: 'single', compartments: 1,
  sides: 'closed', base: 'feet', roof: 'entry', cooling: 'passive', sideCooler: 'ent30', dlcType: 'std', backCoolerIVU: false,
  lock: 'std', racksPerRow: 1, rows: 1, containment: 'none', aisleDoor: 'slideMech', aisleWidth: 1200, ntVariant: 'std',
  pdu: { cls: 'S', count: 2, id: '7860216' }, frontSpace: null, planeGap: null, planes: 2,
  rms: 'rms842', sensors: { temp: 2, door: 2 }, fire: 'none',
  accessories: {}, devices: [], preset: null,
};
const NONE_EXTRAS = { pdu: { cls: 'none', count: 1, id: null }, rms: 'none', sensors: {}, fire: 'none', lock: 'std', cooling: 'passive', racksPerRow: 1, rows: 1, containment: 'none', sides: 'closed' };
const PRESETS = {
  /* Serverrack IS-1 */
  srvRoom: { model: 'is1server', name: 'Serverraum', text: 'Einzelner Serverschrank mit 47 HE, Switched-PDUs für A/B-Einspeisung und Rack-Monitoring.',
    state: { model: 'is1server', width: 600, he: 47, depth: 1200, color: '9005', doorStyle: 'single', base: 'feet', roof: 'entry', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed', containment: 'none',
      pdu: { cls: 'S', count: 2, id: '7860216' }, rms: 'rms842', sensors: { temp: 2, door: 2 }, lock: 'std', fire: 'none',
      devices: [dev('patch24', 46), dev('hcm1', 45), dev('switch48', 44), dev('switch48', 43), dev('server1', 40), dev('server1', 39), dev('server1', 38), dev('server2', 35), dev('server2', 33), dev('storage2', 29), dev('ups3', 1)] } },
  srvRow: { model: 'is1server', name: 'Rechenzentrum mit Kaltgang', text: 'Zwei Reihen mit je vier Serverracks, Kaltgangeinhausung mit Schiebetüren und e-lock Wired.',
    state: { model: 'is1server', width: 600, he: 47, depth: 1200, color: '9005', doorStyle: 'single', base: 'feet', roof: 'entry', cooling: 'passive',
      racksPerRow: 4, rows: 2, containment: 'cold', sides: 'bay', aisleDoor: 'slideMech', aisleWidth: 1200,
      pdu: { cls: 'S', count: 2, id: '7860216' }, rms: 'rms842', sensors: { temp: 2, hum: 1, door: 2, leak: 1 }, lock: 'eWired', fire: 'none',
      devices: [dev('patch24', 46), dev('switch48', 45), dev('switch48', 44), dev('hcm1', 43), dev('server1', 40), dev('server1', 39), dev('server1', 38), dev('server1', 37), dev('server1', 36), dev('server1', 35),
        dev('server2', 32), dev('server2', 30), dev('server2', 28), dev('storage2', 24), dev('storage2', 22)] } },
  srvBack: { model: 'is1server', name: 'Kaltraum mit BackCooler', text: 'BackCooler 30 kW ersetzt die Rücktür – die Abwärme gelangt nicht in den Raum. Mit Inside Ventilation-Unit.',
    state: { model: 'is1server', width: 800, he: 43, depth: 1200, color: '7035', doorStyle: 'single', base: 'feet', roof: 'entry', cooling: 'backCooler', backCoolerIVU: true,
      racksPerRow: 1, rows: 1, sides: 'closed', containment: 'none', pdu: { cls: 'M', count: 2, id: '7860228' }, rms: 'rms842', sensors: { temp: 2, hum: 1, leak: 1, door: 2 }, lock: 'std', fire: 'none',
      devices: [dev('patch24', 42), dev('switch48', 41), dev('switch48', 40), dev('server2', 36), dev('server2', 34), dev('server2', 32), dev('server2', 30), dev('server2', 28), dev('server2', 26), dev('storage2', 22), dev('storage2', 20)] } },
  srvHpc: { model: 'is1server', name: 'KI / GPU mit SideCooler', text: 'GPU-Server mit hoher Wärmelast, SideCooler Enterprise 30 kW direkt neben dem Rack, zweiflügelige Türen und Brandfrüherkennung mit Löschung.',
    state: { model: 'is1server', width: 800, he: 47, depth: 1200, color: '9005', doorStyle: 'double', base: 'feet', roof: 'entry', cooling: 'sideCooler', sideCooler: 'ent30',
      racksPerRow: 1, rows: 1, sides: 'closed', containment: 'none', pdu: { cls: 'M', count: 2, id: '7860228' }, rms: 'rms842', sensors: { temp: 2, hum: 1, leakCable: 1, door: 2 }, lock: 'eWireless', fire: 'fire',
      devices: [dev('switch48', 44), dev('core', 42), dev('patch24', 41), dev('gpu4', 32), dev('gpu4', 28), dev('gpu4', 24), dev('gpu4', 20), dev('gpu4', 16), dev('storage2', 12)] } },
  srvLab: { model: 'is1server', name: 'Labor und Test (fahrbar)', text: 'Kompaktes Serverrack mit 25 HE auf Lenkrollen – für Labor, Werkstatt und wechselnde Standorte.',
    state: { model: 'is1server', width: 600, he: 25, depth: 1000, color: '7035', doorStyle: 'single', base: 'castors', roof: 'entry', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed', containment: 'none',
      pdu: { cls: 'I', count: 1, id: '7860202' }, rms: 'none', sensors: {}, lock: 'std', fire: 'none',
      devices: [dev('patch24', 24), dev('switch48', 23), dev('kvm', 20), dev('server1', 17), dev('server1', 16), dev('server2', 13), dev('ups2', 1)] } },
  /* Netzwerkrack IS-1 */
  netFloor: { model: 'is1network', name: 'Etagenverteiler', text: 'Netzwerkrack mit 43 HE für Patchfelder und Switches, Kabelmanager zwischen den Feldern.',
    state: { model: 'is1network', width: 800, he: 43, depth: 800, color: '7035', doorStyle: 'single', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed',
      pdu: { cls: 'I', count: 1, id: '7860202' }, rms: 'none', sensors: {}, lock: 'std', fire: 'none',
      devices: [dev('patch24', 43), dev('hcm1', 42), dev('switch48', 41), dev('patch24', 40), dev('hcm1', 39), dev('switch48', 38), dev('patch24', 37), dev('hcm1', 36), dev('switch48', 35), dev('fiber', 33), dev('firewall', 31), dev('ups2', 1)] } },
  netVent: { model: 'is1network', name: 'Netzwerk belüftet', text: 'Netzwerkrack mit zwei Aktivlüftern im Dach – für aktive Netzwerktechnik mit spürbarer Abwärme.',
    state: { model: 'is1network', width: 800, he: 43, depth: 1000, color: '9005', doorStyle: 'single', cooling: 'roof2', racksPerRow: 1, rows: 1, sides: 'closed',
      pdu: { cls: 'S', count: 2, id: '7860216' }, rms: 'rms442', sensors: { temp: 2, door: 2 }, lock: 'std', fire: 'none',
      devices: [dev('patch24', 43), dev('hcm1', 42), dev('switch48', 41), dev('patch24', 40), dev('hcm1', 39), dev('switch48', 38), dev('switch48', 37), dev('fiber', 35), dev('firewall', 33), dev('ups3', 1)] } },
  netCompact: { model: 'is1network', name: 'Kompaktverteiler', text: 'Netzwerkrack mit 25 HE und 600 mm Tiefe für kleine Technikräume.',
    state: { model: 'is1network', width: 600, he: 25, depth: 600, color: '7035', doorStyle: 'single', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed',
      pdu: { cls: 'B', count: 1, id: '7805102' }, rms: 'none', sensors: {}, lock: 'std', fire: 'none',
      devices: [dev('patch24', 23), dev('cable', 22), dev('switch48', 21), dev('patch24', 20), dev('cable', 19), dev('switch48', 18)] } },
  netDouble: { model: 'is1network', name: 'Zweiflügelig für schmale Gänge', text: 'Netzwerkrack mit 47 HE und zweiteiligen Türen – halber Schwenkradius vor dem Schrank.',
    state: { model: 'is1network', width: 800, he: 47, depth: 800, color: '9005', doorStyle: 'double', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed',
      pdu: { cls: 'I', count: 2, id: '7860206' }, rms: 'rms442', sensors: { temp: 1, door: 2 }, lock: 'std', fire: 'none',
      devices: [dev('patch24', 46), dev('hcm1', 45), dev('switch48', 44), dev('patch24', 43), dev('hcm1', 42), dev('switch48', 41), dev('patch24', 40), dev('hcm1', 39), dev('switch48', 38), dev('core', 35), dev('fiber', 33), dev('ups2', 1)] } },
  /* Colocation-Rack IS-1 */
  colo2: { model: 'is1colo', name: 'Colocation 2 Abteile', text: 'Zwei Mieter in einem Rack: getrennte Abteile mit eigenen Türen und e-lock Stand-Alone.',
    state: { model: 'is1colo', compartments: 2, width: 600, he: 47, depth: 1200, color: '9005', base: 'feet', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed', containment: 'none',
      pdu: { cls: 'I', count: 2, id: '7860206' }, rms: 'none', sensors: {}, lock: 'eStandalone', fire: 'none',
      devices: [dev('patch24', 46), dev('switch48', 45), dev('server1', 43), dev('server2', 41), dev('server2', 38), dev('patch24', 22), dev('switch48', 21), dev('server2', 19), dev('storage2', 16)] } },
  colo3: { model: 'is1colo', name: 'Colocation 3 Abteile', text: 'Drei Abteile je 15 HE für kleine Mieteinheiten, Zutritt mit e-lock Wireless.',
    state: { model: 'is1colo', compartments: 3, width: 800, he: 47, depth: 1200, color: '9005', base: 'feet', cooling: 'passive', racksPerRow: 1, rows: 1, sides: 'closed', containment: 'none',
      pdu: { cls: 'M', count: 2, id: '7860226' }, rms: 'rms842', sensors: { temp: 3, door: 6 }, lock: 'eWireless', fire: 'none',
      devices: [dev('patch24', 46), dev('switch48', 45), dev('server2', 42), dev('patch24', 30), dev('switch48', 29), dev('server2', 26), dev('patch24', 14), dev('switch48', 13), dev('server2', 10)] } },
  coloRow: { model: 'is1colo', name: 'Colocation-Reihe mit Kaltgang', text: 'Zwei Reihen mit je drei Colocation-Racks und Kaltgangeinhausung – serienmäßige Luftschottung je Abteil.',
    state: { model: 'is1colo', compartments: 2, width: 600, he: 43, depth: 1000, color: '9005', base: 'feet', cooling: 'passive', racksPerRow: 3, rows: 2, sides: 'bay', containment: 'cold', aisleDoor: 'slideMech', aisleWidth: 1200,
      pdu: { cls: 'I', count: 2, id: '7860206' }, rms: 'rms842', sensors: { temp: 2, door: 4 }, lock: 'eWired', fire: 'none',
      devices: [dev('patch24', 42), dev('switch48', 41), dev('server2', 38), dev('server2', 35), dev('patch24', 20), dev('switch48', 19), dev('server2', 16), dev('server2', 13)] } },
  /* Schutzschrank IS-1 IP54 */
  ipProd: { model: 'is1ip54', name: 'Produktionshalle', text: 'Schutzschrank IP54 mit Filterlüfter 250 m³/h und Sensoren für Temperatur, Feuchte, Rauch und Tür.',
    state: { model: 'is1ip54', width: 800, he: 43, depth: 1000, color: '7035', cooling: 'filterL', racksPerRow: 1, rows: 1, sides: 'closed',
      pdu: { cls: 'I', count: 2, id: '7860202' }, rms: 'rms442', sensors: { temp: 1, hum: 1, door: 2, smoke: 1 }, lock: 'std', fire: 'none',
      devices: [dev('patch24', 43), dev('fiber', 42), dev('switch48', 41), dev('firewall', 40), dev('hcm1', 39), dev('shelf', 20), dev('ups3', 1)] } },
  ipCompact: { model: 'is1ip54', name: 'Maschinennah, 25 HE', text: 'Kompakter Schutzschrank mit 25 HE und Filterlüfter für Netzwerktechnik direkt an der Anlage.',
    state: { model: 'is1ip54', width: 600, he: 25, depth: 1000, color: '7035', cooling: 'filterL', racksPerRow: 1, rows: 1, sides: 'closed',
      pdu: { cls: 'B', count: 1, id: '7805102' }, rms: 'none', sensors: {}, lock: 'std', fire: 'none',
      devices: [dev('patch24', 23), dev('switch48', 22), dev('firewall', 21), dev('ups2', 1)] } },
  ipNet: { model: 'is1ip54', name: 'Netzwerkverteiler Halle', text: 'Schutzschrank 800 × 800 mm für Patchfelder und Switches in staubiger Umgebung, mit kleinem Filterlüfter.',
    state: { model: 'is1ip54', width: 800, he: 43, depth: 800, color: '7035', cooling: 'filter', racksPerRow: 1, rows: 1, sides: 'closed',
      pdu: { cls: 'B', count: 1, id: '7805102' }, rms: 'rms442', sensors: { temp: 1, door: 1 }, lock: 'std', fire: 'none',
      devices: [dev('patch24', 42), dev('hcm1', 41), dev('patch24', 40), dev('switch48', 39), dev('patch24', 37), dev('hcm1', 36), dev('fiber', 35)] } },
  /* PX Rack – Ausführungen und Preise wie im SCHÄFER Shop */
  pxNet: { model: 'px', name: 'Netzwerkschrank 43 HE', text: 'PX Netzwerkschrank mit Sichttür, 800 × 2.000 × 800 mm.',
    state: { model: 'px', ...NONE_EXTRAS, width: 800, he: 43, depth: 800, doorFront: 'glass', doorRear: 'steel', doorStyle: 'single', base: 'feet',
      devices: [dev('patch24', 42), dev('switch48', 41), dev('patch24', 40), dev('switch48', 39), dev('patch24', 38), dev('switch48', 37), dev('firewall', 35), dev('ups2', 1)] } },
  pxServer: { model: 'px', name: 'Serverschrank 43 HE', text: 'PX Serverschrank mit perforierten Türen vorne und hinten, 800 × 2.000 × 1.000 mm.',
    state: { model: 'px', ...NONE_EXTRAS, width: 800, he: 43, depth: 1000, doorFront: 'perf', doorRear: 'perf', doorStyle: 'single', base: 'feet',
      devices: [dev('patch24', 42), dev('switch48', 41), dev('server1', 38), dev('server1', 37), dev('server2', 34), dev('server2', 32), dev('storage2', 28), dev('ups3', 1)] } },
  pxWall: { model: 'px', name: 'An der Wand mit Rückwand', text: 'PX Netzwerkschrank mit verschraubter Rückwand für die Aufstellung direkt an der Wand.',
    state: { model: 'px', ...NONE_EXTRAS, width: 600, he: 43, depth: 800, doorFront: 'glass', doorRear: 'backwall', planes: 2, doorStyle: 'single', base: 'feet',
      devices: [dev('patch24', 42), dev('switch48', 41), dev('patch24', 40), dev('switch48', 39), dev('ups2', 1)] } },
  pxSmall: { model: 'px', name: 'Kompakt 25 HE mit Sockel', text: 'PX Netzwerkschrank 600 × 1.200 × 800 mm auf PX Sockel.',
    state: { model: 'px', ...NONE_EXTRAS, width: 600, he: 25, depth: 800, doorFront: 'glass', doorRear: 'steel', doorStyle: 'single', base: 'plinth',
      devices: [dev('patch24', 24), dev('switch48', 23), dev('patch24', 22), dev('switch48', 21), dev('firewall', 19)] } },
  /* NT Box – Ausführungen und Preise wie im SCHÄFER Shop */
  ntOffice: { model: 'nt', name: 'Büro-Unterverteiler', text: 'NT Box vormontiert, 12 HE, 500 mm tief, an der Wand.',
    state: { model: 'nt', ...NONE_EXTRAS, ntVariant: 'std', he: 12, depth: 500, doorFront: 'glass', base: 'wall',
      devices: [dev('patch24', 12), dev('switch48', 11), dev('patch24', 9), dev('switch48', 8), dev('fiber', 6)] } },
  ntFlat: { model: 'nt', name: 'Flat-Pack zur Selbstmontage', text: 'NT Box Flat-Pack, 9 HE – zerlegt geliefert, platzsparend gelagert.',
    state: { model: 'nt', ...NONE_EXTRAS, ntVariant: 'flat', he: 9, depth: 500, doorFront: 'glass', base: 'wall',
      devices: [dev('patch24', 9), dev('switch48', 8), dev('patch24', 6)] } },
  ntMini: { model: 'nt', name: 'Mini Rack 18 HE', text: 'NT Mini Rack als Standgehäuse mit Glastür für Patchfelder und Switches.',
    state: { model: 'nt', ...NONE_EXTRAS, ntVariant: 'mini', he: 18, depth: 600, doorFront: 'glass', base: 'feet',
      devices: [dev('patch24', 18), dev('switch48', 17), dev('patch24', 15), dev('switch48', 14), dev('fiber', 12)] } },
  ntSlim: { model: 'nt', name: 'Slimline 6 HE', text: 'NT Box Slimline mit nur 350 mm Wandaufbau – für Flure und enge Räume.',
    state: { model: 'nt', ...NONE_EXTRAS, ntVariant: 'slim', he: 6, depth: 600, doorFront: 'glass', base: 'wall',
      devices: [dev('patch24', 6), dev('switch48', 5), dev('patch24', 3)] } },
  nt3: { model: 'nt', name: '3-teilig schwenkbar', text: 'NT Box 3-teilig mit 15 HE – der Mittelteil schwenkt nach vorne, ideal für die Rückseitenverkabelung.',
    state: { model: 'nt', ...NONE_EXTRAS, ntVariant: '3part', he: 15, depth: 500, doorFront: 'glass', base: 'wall',
      devices: [dev('patch24', 15), dev('switch48', 14), dev('patch24', 12), dev('switch48', 11), dev('fiber', 9)] } },
};
// Vorlagen je Produkt (Produkt-ID) bzw. je Grundmodell; nach installProducts() stammen sie aus der Datenbank
const presetsFor = id => Object.entries(PRESETS).filter(([, p]) => (PRODUCT_MAP.has(id) ? p.product === id : p.model === id));
const presetState = k => ({ ...clone(BASE_STATE), ...clone(PRESETS[k].state), preset: k, model: PRESETS[k].model, product: PRESETS[k].product || null });
const DEFAULT_STATE = { ...clone(BASE_STATE), ...clone(PRESETS.srvRoom.state), preset: null };

/* ---------- PDU-Auswahl ---------- */
// PDU-Auswahl: IS-1 auch vertikal (0 HE, Länge passend zur Schrankhöhe); PX und NT Box nur als 19"-Leiste
function pduCandidates(s, cls = s.pdu.cls) {
  if (cls === 'none') return [];
  const only19 = s.series === 'nt' || s.series === 'px', maxLen = rackHeightMm(s) - 150;
  return P.filter(p => p.pdu && p.pdu.cls === cls && !p.pdu.rcm && (p.pdu.mount === '19' || (!only19 && p.pdu.len <= maxLen)))
    .sort((a, b) => a.pdu.kw - b.pdu.kw || (a.pdu.c13 + a.pdu.c19 + a.pdu.sch) - (b.pdu.c13 + b.pdu.c19 + b.pdu.sch));
}
function pduOutletTotal(p) { return p ? p.pdu.c13 + p.pdu.c19 + p.pdu.sch : 0; }

/* ---------- Normalisierung ---------- */
/** opts.roh: ohne Einschränkung auf echte Daten (für die Prüfung einzelner Auswahlen in anterosOption) */
function normalize(input, opts = {}) {
  const s = Object.assign(clone(BASE_STATE), clone(input));
  // beschädigte oder veraltete Daten (Projektdatei, Link) dürfen nie zum Absturz führen
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  s.pdu = Object.assign(clone(BASE_STATE.pdu), obj(s.pdu));
  s.sensors = Object.assign({}, obj(s.sensors));
  s.accessories = Object.assign({}, obj(s.accessories));
  // Grundmodell bestimmt die Baureihe; ältere Projekte/Links ohne Modell: aus Baureihe, Türen und Abteilen ableiten
  if (!SERIES[s.series]) s.series = 'is1';
  // Produkt (Datenbank) bestimmt das Grundmodell; ohne gültiges Produkt: Grundmodell wie bisher, dann dessen erstes Produkt
  const chosen = PRODUCT_MAP.get(s.product);
  if (chosen) s.model = chosen.model;
  else if (!(input && MODELS[input.model])) s.model = deriveModel(s);
  if (!chosen) { const first = RACK_PRODUCTS.find(x => x.model === s.model) || RACK_PRODUCTS[0]; if (first) s.model = first.model; s.product = first ? first.id : null; }
  s.series = MODELS[s.model].series;
  const S = SERIES[s.series];
  const colors = allowedColors(s);
  if (!colors.includes(s.color)) s.color = colors[0];
  if (!['entry', 'closed', 'closedRaised'].includes(s.roof)) s.roof = 'entry';
  if (!['single', 'double'].includes(s.doorStyle)) s.doorStyle = 'single';
  if (!SIDECOOLERS[s.sideCooler]) s.sideCooler = 'ent30';
  if (!['std', 'ext'].includes(s.dlcType)) s.dlcType = 'std';
  if (![1, 2].includes(s.planes)) s.planes = 2;
  // Feste Ausstattung je Grundmodell (Katalog-Komplettschrank)
  switch (s.model) {
    case 'is1server': s.doorFront = 'perf'; s.doorRear = 'perf'; s.compartments = 1; break;
    case 'is1network': s.doorFront = 'glass'; s.doorRear = 'steel'; s.compartments = 1; s.base = 'plinthVent'; s.roof = 'entry'; if (!['passive', 'roof2'].includes(s.cooling)) s.cooling = 'passive'; break;
    case 'is1colo': s.doorFront = 'perf'; s.doorRear = 'perf'; s.compartments = [2, 3].includes(s.compartments) ? s.compartments : 2; s.doorStyle = 'single'; break;
    case 'is1ip54': s.doorFront = 'glass'; s.doorRear = 'steel'; s.compartments = 1; s.base = 'plinth'; s.roof = 'closed'; s.doorStyle = 'single'; break;
    case 'px': { const k = PX_KINDS[pxKind(s)]; s.doorFront = k.doorFront; s.doorRear = k.doorRear; s.compartments = 1; s.roof = 'entry'; if (pxKind(s) !== 'backwall') s.planes = 2; break; }
    case 'nt': s.compartments = 1; s.doorStyle = 'single'; s.roof = 'entry'; break;
  }
  // Maße: NT nach Variante, sonst nächstgelegener Komplettschrank aus der Bestelltabelle
  let entry = null;
  if (S.id === 'nt') {
    const variants = allowedNt(s, Object.keys(S.variants), 'variant');
    if (!variants.includes(s.ntVariant)) s.ntVariant = variants.includes('std') ? 'std' : variants[0];
    const V = S.variants[s.ntVariant];
    const hes = allowedNt(s, V.hes || S.hes, 'he'); if (!hes.includes(s.he)) s.he = nearest(hes, s.he);
    const depths = allowedNt(s, V.depths, 'depth');
    if (!depths.includes(s.depth)) s.depth = depths[0] === 650 ? 500 : nearest(depths, s.depth);
    if (s.ntVariant === '3part') s.depth = 500;
    if (s.ntVariant === 'mini') { s.he = 18; s.depth = 600; }
    s.width = V.widthByHe ? V.widthByHe[s.he] : 570;
    s.doorFront = s.ntVariant === 'mini' && s.doorFront === 'perf' ? 'perf' : 'glass'; s.doorRear = 'none';
  } else entry = snapToPortfolio(s);
  // Aufstellung und Kühlung: nur, was es für dieses Grundmodell gibt
  const bases = baseOptions(s);
  if (!bases.includes(s.base)) s.base = bases[0];
  if (!coolingOptions(s).includes(s.cooling)) s.cooling = 'passive';
  if (s.model === 'is1colo') s.roof = s.width === 600 ? 'closed' : 'entry';   // Katalog S. 21: Dach einteilig geschlossen bei B 600, mit Kabeleinführung bei B 800
  if (s.model !== 'is1server' && s.model !== 'is1ip54' && s.model !== 'is1colo') s.roof = 'entry';
  // Seitenwände: „ohne“ nur, wo der Katalog den Schrank ohne Seitenwände führt
  if (!['closed', 'bay', 'none'].includes(s.sides)) s.sides = 'closed';
  if (s.sides === 'none' && !(entry && entry.open) && !anterosSeiten(s).includes('none')) s.sides = 'closed';
  // Reihen / Anreihung / Einhausung
  if (!S.bayable) { s.racksPerRow = 1; s.rows = 1; }
  s.racksPerRow = Math.max(1, Math.min(8, s.racksPerRow | 0));
  s.rows = s.rows === 2 ? 2 : 1;
  if (!['closed', 'bay', 'none'].includes(s.sides)) s.sides = 'closed';
  if (s.racksPerRow * s.rows === 1 && s.sides === 'bay') s.sides = 'closed';
  if (!['none', 'cold', 'hot'].includes(s.containment)) s.containment = 'none';
  if (![1000, 1200, 1800].includes(s.aisleWidth)) s.aisleWidth = 1200;
  if (!['slideMech', 'slideElec', 'swing'].includes(s.aisleDoor)) s.aisleDoor = 'slideMech';
  // Strom
  if (!PDU_CLASSES[s.pdu.cls]) s.pdu.cls = 'I';
  if (s.pdu.cls !== 'none') {
    const cand = pduCandidates(s);
    if (!cand.some(p => p.id === s.pdu.id)) s.pdu.id = (cand[0] || {}).id || null;
    if (!s.pdu.id) s.pdu.cls = 'none';
  } else s.pdu.id = null;
  s.pdu.count = s.pdu.count === 2 && S.id !== 'nt' ? 2 : 1;
  // Monitoring, Brandschutz, Schloss
  if (!RMS_UNITS[s.rms]) s.rms = 'none';
  if (s.rms === 'none') s.sensors = {};
  for (const k in s.sensors) { const q = s.sensors[k] | 0; if (!SENSORS[k] || q <= 0) delete s.sensors[k]; else s.sensors[k] = Math.min(16, q); }
  if (!['none', 'fire1', 'fire'].includes(s.fire)) s.fire = 'none';
  if (S.id === 'nt') s.fire = 'none';
  if (!LOCKS[s.lock]) s.lock = 'std';
  if (S.id === 'nt' && !['std', 'cyl'].includes(s.lock)) s.lock = 'std';
  for (const k in s.accessories) { const q = s.accessories[k] | 0; if (!productById(k) || q <= 0) delete s.accessories[k]; else s.accessories[k] = Math.min(999, q); }

  // Echte Daten (ANTEROS): nur, was importiert ist. Ausstattung aus dem Grundmodell (Türvarianten, Dach, Sockel, Kühlung,
  // Stromverteilung, Monitoring, Schloss, Brandschutz, Anreihung, Bestückung) gibt es im Export nicht – Serienstand, keine Extras.
  // Seitenwände: so, wie es Artikel gibt (beidseitig oder ohne). Gilt auch auf dem Server (Stückliste, Preise).
  // Auswahlen des Grundmodells bleiben, wenn ihr Artikel als ANTEROS-Zubehör des Schranks vorliegt (Sockel, Rollen, Lüfter …).
  // Im Browser erst prüfen, wenn das Zubehör des Schranks geladen ist – sonst ginge eine gespeicherte Auswahl verloren.
  if (!opts.roh && nurAnteros(s)) {
    Object.assign(s, { frontSpace: null, planeGap: null, devices: [] });
    if (s.sides !== 'bay') { const seiten = anterosSeiten(s), wunsch = input && input.sides === 'none' ? 'none' : 'closed'; s.sides = seiten.includes(wunsch) ? wunsch : seiten[0] || 'closed'; }
    let bereit = true; try { bereit = typeof PIM === 'undefined' || PIM.geladen(articleNumber(s)); } catch (e) { bereit = true; }
    if (bereit) for (const g of ECHT_GRUPPEN) {
      if (g.every(k => JSON.stringify(s[k]) === JSON.stringify(ECHT_GRUND[k]))) continue;
      // Mehrere Schränke nur angereiht (Anreihsatz aus ANTEROS); Seitenwände beidseitig/ohne regelt anterosSeiten()
      if (g.includes('sides') && s.sides !== 'bay') { s.racksPerRow = 1; s.rows = 1; continue; }
      if (!anterosOption(s, Object.fromEntries(g.map(k => [k, s[k]])))) for (const k of g) s[k] = clone(ECHT_GRUND[k]);
    }
    if (s.sides === 'closed' && !anterosSeiten(s).includes('closed') && anterosSeiten(s).includes('none')) s.sides = 'none';
  }
  // Regelwerk (Kühlung, Dach, Schloss, Einhausung, Zubehör) – mit Begründungen in s._fixed
  applyRules(s);
  if (s.cooling === 'backCooler') s.doorRear = 'perf';
  // Geräte platzieren (nur Geräte, die in diese Ausführung passen)
  const devs = (Array.isArray(s.devices) ? s.devices : []).filter(d => {
    if (!d || typeof d !== 'object' || !DEVICES[d.type] || DEVICES[d.type].system) return false;
    const st = deviceStatus(d.type, s);
    if (!st.ok) { if (!s._fixed.some(x => x.id === 'dev:' + d.type)) s._fixed.push({ id: 'dev:' + d.type, text: `${DEVICES[d.type].short} entfernt – ${st.reason}` }); return false; }
    return true;
  }).map(d => ({ id: d.id || uid(), type: d.type, u: d.u | 0 }));
  s.devices = [];
  const occ = new Array(s.he + 2).fill(false);
  const place = d => {
    const U = DEVICES[d.type].u;
    const fits = b => b >= 1 && b + U - 1 <= s.he && !occ.slice(b, b + U).some(Boolean);
    let b = d.u; if (!fits(b)) b = findSlot(occ, s.he, U, DEVICES[d.type].pref, d.u);
    if (b == null) return false;
    for (let i = b; i < b + U; i++) occ[i] = true;
    s.devices.push({ ...d, u: b }); return true;
  };
  const sys = [];
  const pp = pduProduct(s);
  if (pp && pp.pdu.mount === '19') for (let i = 0; i < s.pdu.count; i++) sys.push({ id: 'sys-pdu' + i, type: 'pdu19', u: s.he - i, pref: 'top' });
  if (s.rms === 'rms842') sys.push({ id: 'sys-rms', type: 'rms', u: s.he, pref: 'top' });
  if (s.rms === 'rms442' && S.id !== 'nt') sys.push({ id: 'sys-rms', type: 'rms442', u: s.he, pref: 'top' });
  if (s.fire !== 'none') sys.push({ id: 'sys-fire', type: s.fire, u: s.he, pref: 'top' });
  if (s.cooling === 'dlc') sys.push({ id: 'sys-dlc', type: 'dlcUnit', u: 1, pref: 'bottom' });
  // Systemteile mit Ankerpositionen zuerst (DLC unten), dann Nutzergeräte, dann restliche Systemteile oben
  s._sysDropped = 0;
  const anchored = sys.filter(d => d.type === 'dlcUnit');
  anchored.forEach(d => { if (!place({ ...d, u: findSlot(occ, s.he, DEVICES[d.type].u, 'bottom', 1) ?? 1 })) s._sysDropped++; });
  let dropped = 0;
  devs.forEach(d => { if (!place(d)) dropped++; });
  sys.filter(d => !anchored.includes(d)).forEach(d => { if (!place({ ...d, u: findSlot(occ, s.he, DEVICES[d.type].u, 'top', d.u) ?? d.u })) s._sysDropped++; });
  s.devices.sort((a, b) => b.u - a.u);
  s._dropped = dropped;
  applyFrontSpace(s);
  const definition = productOf(s)?.definition;
  if (definition) {
    const ev = ProductEngine.evaluate(definition, s); Object.assign(s, ev.values);
    for (const a of ev.adjustments) (s._fixed ||= []).push({ id: `feature:${a.c}`, text: a.reason || `${a.c} wurde passend angepasst.` });
  }
  return s;
}
function findSlot(occ, he, U, pref = 'mid', near = null) {
  const free = b => b >= 1 && b + U - 1 <= he && !occ.slice(b, b + U).some(Boolean);
  const c = []; for (let b = 1; b + U - 1 <= he; b++) if (free(b)) c.push(b);
  if (!c.length) return null;
  if (near != null && near > 0) return c.reduce((a, b) => Math.abs(b - near) < Math.abs(a - near) ? b : a);
  if (pref === 'top') return c[c.length - 1];
  if (pref === 'bottom' || pref === 'fill') return c[0];
  const mid = Math.round(he * 0.55); return c.reduce((a, b) => Math.abs(b - mid) < Math.abs(a - mid) ? b : a);
}
function occupancy(s, exceptId) {
  const occ = new Array(s.he + 2).fill(false);
  s.devices.forEach(d => { if (d.id === exceptId) return; for (let i = d.u; i < d.u + DEVICES[d.type].u; i++) occ[i] = true; });
  return occ;
}

/* ---------- Kennzahlen ---------- */
function doorLeaves(s) {
  const n = s.compartments > 1 ? s.compartments : (s.doorStyle === 'double' ? 2 : 1);
  const r = ['none', 'backwall'].includes(s.doorRear) || s.cooling === 'backCooler' ? (s.cooling === 'backCooler' ? 1 : 0) : (s.compartments > 1 ? s.compartments : (s.doorStyle === 'double' ? 2 : 1));
  return { front: n, rear: r, total: n + r };
}
function rackEmptyKg(s) {
  const H = rackHeightMm(s), W = s.width, D = s.depth;
  if (s.series === 'nt') return 6 + s.he * 0.95 + D / 1000 * 6;
  let kg = 38 + H / 1000 * 26 + W / 1000 * 24 + D / 1000 * 34;
  if (s.series === 'px') kg *= 0.7;
  if (s.series === 'is1ip54') kg *= 1.08;
  if (s.doorFront === 'glass') kg += 6;
  if (s.compartments > 1) kg += 12 * (s.compartments - 1);
  return kg;
}
function usableDepthMm(s) {
  if (s.series === 'nt') return s.ntVariant === 'slim' ? 480 : s.ntVariant === 'mini' ? 545 : s.ntVariant === '3part' ? 445 : s.depth - 55;
  const fs = s.frontSpace ?? SERIES[s.series].frameOffset;
  if (s.series === 'px') return s.depth - 37.5 - fs - 60;
  return s.depth - 40 - fs;   // Türaußenseite → Innenseite Rücktür, abzüglich Rangierraum vorn und Steckerraum hinten
}
/* Kühlleistung je Schrank: Herstellerangaben (Produktseiten, Katalog Cooling); Lüfter rechnerisch aus dem freiblasenden
   Luftvolumenstrom bei ΔT = 10 K (Q = V · ρ · cp · ΔT). Ohne aktive Kühlung hängt die Wärmeabfuhr von der
   Raumklimatisierung ab (null) – außer bei Gangeinhausung (Produktseite: Kühlleistung < 10 kW je Rack). */
const airW = m3h => Math.round(m3h / 3600 * 1.2 * 1005 * 10);
function coolingCapacityW(s) {
  switch (s.cooling) {
    case 'sideCooler': return Math.round(SIDECOOLERS[s.sideCooler].kw * 1000 * sideCoolerCount(s) / Math.max(1, s.racksPerRow * s.rows));
    case 'backCooler': return ({ 600: 19, 700: 23, 800: 30 }[s.width] || 19) * 1000;
    case 'slotIn': return 10000;
    case 'wallCooler': return 4000;
    case 'filterL': return airW(250);
    case 'filter': return airW(63);
    case 'ntFan': return airW(2 * 50);
    case 'roof2': case 'roof4': case 'roof6': return airW(COOLING[s.cooling].qty * 2 * 162);
    default: return s.containment !== 'none' && s.doorFront === 'perf' && s.doorRear === 'perf' ? 10000 : null;
  }
}
function metrics(s) {
  const usedU = s.devices.reduce((a, d) => a + DEVICES[d.type].u, 0);
  const itW = s.devices.reduce((a, d) => a + (DEVICES[d.type].heatless ? 0 : DEVICES[d.type].w), 0);
  const pp = pduProduct(s);
  const devKg = s.devices.reduce((a, d) => a + DEVICES[d.type].kg, 0) + (pp && pp.pdu.mount === '0U' ? s.pdu.count * (2 + pp.pdu.len / 1000 * 3.2) : 0);
  const emptyKg = rackEmptyKg(s);
  const pduCapW = pp ? pp.pdu.kw * 1000 : 0;
  const coolW = coolingCapacityW(s);
  const S = SERIES[s.series];
  const perHE = s.series === 'nt' ? (S.variants[s.ntVariant]?.loadPerHE ?? S.loadPerHE) : S.loadPerHE;
  // Colocation-Rack: statische Belastbarkeit bis 25 kg je HE (Katalog IT-Rack S. 20)
  const loadKg = s.model === 'is1colo' ? 25 * s.he : S.loadKg ?? (perHE ? perHE * s.he : null);
  return { usedU, freeU: s.he - usedU, itW, devKg, emptyKg, totalKg: emptyKg + devKg, pduCapW, coolW, loadKg, usableDepth: Math.round(usableDepthMm(s)), racks: s.racksPerRow * s.rows, btu: itW * 3.412 };
}
// Kleinste zulässige Kühlung, deren Leistung für die Wärmelast reicht
function suggestCooling(s, w) {
  const cand = [];
  for (const c of coolingOptions(s)) { if (c === 'passive') continue; if (c === 'sideCooler') Object.keys(SIDECOOLERS).forEach(k => cand.push({ cooling: c, sideCooler: k })); else cand.push({ cooling: c }); }
  const ok = cand.map(p => { const n = normalize(Object.assign(clone(s), p)); return n.cooling === p.cooling ? { p, cap: coolingCapacityW(n) } : null; }).filter(x => x && x.cap != null && x.cap >= w);
  ok.sort((a, b) => a.cap - b.cap);
  return ok.length ? ok[0].p : null;
}
// Bezeichnung wie im Katalog: Grundmodell und Ausprägung
function configTitleShort(s) {
  if (s.series === 'nt') return SERIES.nt.variants[s.ntVariant].name;
  if (s.model === 'px') return `PX ${PX_KINDS[pxKind(s)].name}`;
  if (s.model === 'is1colo') return `Colocation-Rack IS-1, ${s.compartments} Abteile`;
  if (s.model === 'is1network' && s.cooling === 'roof2') return 'Netzwerkrack IS-1 belüftet';
  return MODELS[s.model].name;
}
// Katalogmaß B × H × T wie in den Bestelltabellen (Nennmaß, unter dem der Schrank verkauft wird);
// das Außenmaß mit Türen und Seitenwänden steht getrennt in den technischen Daten (outerDims)
function nominalDims(s) {
  if (s.series === 'nt') { const od = outerDims(s); return { w: od.w, h: od.h, d: od.d }; }
  return { w: s.width, h: rackHeightMm(s) + (s.model === 'is1network' || s.model === 'is1ip54' ? 100 : 0), d: s.depth };
}
const fmtDims = d => `${fmtNum(d.w)} × ${fmtNum(d.h)} × ${fmtNum(d.d)} mm`;
function configTitle(s) { return `${configTitleShort(s)} · ${fmtDims(nominalDims(s))} · ${s.he} HE`; }
const AISLE_DETAIL = { slideMech: 'Schiebetür mechanisch, selbstschließend', slideElec: 'Schiebetür automatisch', swing: 'Flügeltür mit Türschließer' };
function configCode(s) { return articleNumber(s); }
// Lieferzeit nur, wo sie öffentlich angegeben ist: IS-1 laut FAQ der Produktseiten, PX/NT laut SCHÄFER Shop
function delivery(s) {
  const system = ['dlc', 'sideCooler', 'backCooler', 'slotIn', 'wallCooler'].includes(s.cooling) || s.containment !== 'none' || s.fire !== 'none';
  if (system) return { key: 'project', label: 'Systemlösung', days: 'Lieferzeit auf Anfrage' };
  if (s.series === 'is1' || s.series === 'is1ip54') return { key: 'std', label: 'Standard-Komplettschrank', days: '5–10 Werktage' };
  const sp = publicPrice(articleNumber(s));
  if (sp) return { key: 'shop', label: 'Im SCHÄFER Shop', days: sp.lead };
  return { key: 'req', label: 'Katalogartikel', days: 'Lieferzeit auf Anfrage' };
}

/* ---------- Preise: nur öffentlich genannte ----------
   Öffentliche Preise gibt es ausschließlich im SCHÄFER Shop (Marke „Schäfer ITS“ bzw. „Schäfer Shop Select“) für
   NT Box, NT Mini Rack, NT Box Slimline, ausgewählte PX Racks und Zubehör. Zuordnung Shop-Artikel → Bestellnummer
   aus dem Katalog über Ausführung und Maße. Alle anderen Positionen: „auf Anfrage“ (kein Schätzpreis).
   Eine eigene Preisliste kann per CSV eingelesen werden (PRICE_OVERRIDES). */
const SHOP_SRC = 'SCHÄFER Shop, Stand 01.10.2026 · netto zzgl. USt. und Verpackungspauschale';
const PUBLIC_PRICES = (() => {
  const P4 = 'innerhalb 4 Wochen', P5 = 'ca. 5 Wochen', out = {};
  const put = (art, price, shop, lead, url) => { out[art] = { price, shop, lead, url }; };
  const U = 'https://www.schaefer-shop.de/p/';
  // NT Box vormontiert (Katalog S. 66) – „NT-Box® von SCHÄFER“
  for (const [he, d, pr, id] of [[6, 400, 309, '190061'], [9, 400, 359, '190062'], [12, 400, 409, '190063'], [15, 400, 429, '190064'], [18, 400, 469, '190065'],
    [6, 500, 289, '39859'], [9, 500, 339, '39860'], [12, 500, 379, '39861'], [15, 500, 389, '39862'], [18, 500, 429, '39867'], [21, 500, 469, '194482'],
    [6, 600, 319, '190066'], [9, 600, 349, '190067'], [12, 600, 499, '190068'], [15, 600, 499, '190069'], [18, 600, 549, '190070'], [21, 600, 549, '194483']])
    put(`73${String(he).padStart(2, '0')}${d / 100}00`, pr, id, P4, U + 'nt-box-von-schaefer');
  // NT Box Flat-Pack (S. 66)
  for (const [he, pr, id] of [[6, 229, '39868'], [9, 249, '39869'], [12, 279, '39870'], [15, 309, '39871'], [18, 329, '39872'], [21, 369, '39565']])
    put(`74${String(he).padStart(2, '0')}500`, pr, id, P4, U + 'nt-box-flat-pack-von-schaefer');
  // NT Box Slimline (S. 72), NT Mini Rack 18 HE (S. 70)
  put('7317000', 259, '39805', P4, U + 'nt-box-slimline-von-schaefer'); put('7318000', 279, '39879', P4, U + 'nt-box-slimline-von-schaefer');
  put('7318680', 529, '39800', P4, U + 'nt-mini-rack-18-mit-sichttuer'); put('7318690', 629, '39801', P4, U + 'nt-mini-rack-18-mit-stahlblechtuer');
  put('7100900', 26.99, '190059', P4, U + 'montageset-fuer-wandbefestigung-fuer-server-schrank');
  // PX Rack (S. 55, 57, 59) – mit Seitenwänden, 4 Lochwinkel
  for (const [art, pr, id] of [['B75612081222', 829, '195560'], ['B75612101222', 929, '195561'], ['B75812081222', 949, '195562'], ['B75820101222', 1099, '195563'], ['B75820081222', 1049, '195564']])
    put(art, pr, id, P5, U + 'px-netzwerkschrank-stahlblech-pulverbeschichtet-verzinkt-mit-sichtglas-versch-groessen');
  for (const [art, id] of [['B75620081722', '195565'], ['B75820081722', '195566']]) put(art, 879, id, P5, U + 'px-netzwerkschrank-mit-rueckwand-stahlblech-pulverbeschichtet-verzinkt-b-600-800-x-t-800-x-h-2000-mm');
  for (const [art, id] of [['B70620103322', '195567'], ['B70820103322', '195568']]) put(art, 1049, id, P5, U + 'px-serverschrank-stahlblech-pulverbeschichtet-verzinkt-b-600-800-x-t-1000-x-h-2000-mm');
  // PX Sockel (S. 61): 4 Sockelecken, 2 Blenden geschlossen, 2 Blenden perforiert, 4 Stellfüße
  for (const [art, pr, id] of [['703060800', 77.99, '195569'], ['703061000', 82.99, '195570'], ['703080800', 87.99, '195571'], ['703081000', 87.99, '195572']])
    put(art, pr, id, P4, U + 'px-sockel-stahlblech-pulverbeschichtet-verzinkt-b-600-800-x-t-600-800-1000-mm');
  return out;
})();
const PRICE_OVERRIDES = {};   // Bestellnummer → Preis netto (aus eingelesener Preisliste)
const artKey = id => String(id || '').replace(/\s+/g, '');
function publicPrice(id) { return PUBLIC_PRICES[artKey(id)] || null; }
// Preis je Bestellnummer: eingelesene Preisliste (nur ohne Server) → Preisliste des Produkts (Datenbank) → öffentlicher Shop-Preis
function priceOf(id, s = typeof App === "undefined" ? null : App.state) {
  const k = artKey(id); if (k in PRICE_OVERRIDES) return PRICE_OVERRIDES[k];
  const p = productOf(s); if (p) return k in p.prices ? p.prices[k] : null;
  const pp = PUBLIC_PRICES[k]; return pp ? pp.price : null;
}
