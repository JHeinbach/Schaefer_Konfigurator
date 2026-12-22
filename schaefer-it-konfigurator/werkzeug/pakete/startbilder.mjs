/* Bilder der Produktauswahl: je Produkt [Kennung, Beschriftung, Werte, { richtung, offen }]. Gerendert mit werkzeug/startbilder.mjs, eingetragen von werkzeug/produkte-bauen.mjs */
const VORN = [0.62, 0.2, 1], HINTEN = [-0.75, 0.2, -1], OBEN = [0.45, 0.55, 1];
export const STARTBILDER = {
  'is1-serverrack': [['licht', '800 × 2.200 × 1.200 mm', { breite: '800', hoehe: '2200', tiefe: '1200', farbe: '9005' }], ['hell', 'Lichtgrau, geteilte Türen', { breite: '800', hoehe: '2000', tiefe: '1000', farbe: '7035', tueren: '2' }], ['offen', 'mit PDUs und Fachböden', { breite: '800', hoehe: '2000', tiefe: '1000', farbe: '9005', pdus: '2', fachboeden: 2, auszugboeden: 1, rangier: 3 }, { offen: true }]],
  'is1-netzwerkrack': [['glas', 'Sichttür', {}], ['offen', 'mit Rangierpanels', { rangier: 4, buerstenblenden: 2, fachboeden: 1 }, { offen: true }]],
  'is1-schutzschrank': [['front', 'IP54', {}], ['hinten', 'Rückseite', {}, { richtung: HINTEN }]],
  'is1-colocation': [['zwei', '2 Abteile', { abteile: '2' }], ['drei', '3 Abteile', { abteile: '3', farbe: '9005' }]],
  'ocp-rack': [['dlc', 'mit InRack DLC', {}], ['hinten', 'Stromschiene und Manifolds', {}, { richtung: HINTEN }]],
  'px-rack': [['front', 'Standardausführung', {}], ['offen', 'geöffnet', {}, { offen: true }]],
  'is1-sockelgestell': [['rack', 'unter einem IS-1 Rack', {}], ['einzeln', '600 mm hoch', { ansicht: 'einzeln', hoehe: '600', farbe: '7035' }, { richtung: OBEN }]],
  'nt-box': [['front', 'Wandgehäuse', {}], ['offen', 'geöffnet', {}, { offen: true }]], 'nt-mini-rack': [['front', '18 HE', {}]], 'nt-slimline': [['front', 'an der Wand', {}]],
  'iflex-pdu': [['smart', 'Smart PDU', { }, { richtung: [0.35, 0.5, 1] }]], 'xflex-pdu': [['front', 'frei bestückbar', {}, { richtung: [0.35, 0.5, 1] }]], 'easynet-pdu': [['front', '19 Zoll', {}, { richtung: [0.35, 0.5, 1] }]],
  'sidecooler-enterprise': [['front', 'Vorderseite', {}], ['offen', 'geöffnet', {}, { offen: true }]], 'sidecooler-hpc': [['front', '60 kW', {}]], 'sidecooler-dx': [['front', 'mit Kältemittel', {}]],
  backcooler: [['front', 'Kühltür', { ansicht: 'einzeln' }], ['rack', 'am IS-1 Rack', { ansicht: 'rack' }, { richtung: HINTEN }]], 'slot-incooler': [['front', 'Kühler', { ansicht: 'einzeln' }], ['rack', 'im Rack', { ansicht: 'rack' }]],
  'inrack-dlc': [['einzeln', 'Einschub, 6 HE', { ansicht: 'einzeln' }, { richtung: OBEN }], ['rack', 'im Rack mit Manifolds', { ansicht: 'rack' }, { richtung: HINTEN }]], manifold: [['zwei', 'Vorlauf und Rücklauf', {}]], protectacool: [['offen', 'im IS-1 Rahmen', {}, { richtung: [-1, 0.2, 0.6] }]],
  kaltwassersatz: [['frei', 'mit Freikühlung', {}], ['inverter', 'Inverter', { art: 'inverter' }]], einhausung: [['zwei', 'zwei Rackreihen', {}, { richtung: [0.8, 0.45, 1] }]], filterluefter: [['gross', '250 × 250 mm', {}]],
  'micro-dc': [['10', '10 kW', { leistung: '10' }], ['2', '2 kW', { leistung: '2' }], ['50', '50 kW', { leistung: '50', farbe: '9005' }]], 'mini-dc': [['20', '20 kW', { leistung: '20' }], ['10', '10 kW', { leistung: '10', farbe: '9005' }]],
  filialschrank: [['palette', 'mit Rammschutzpalette', {}], ['glas', 'mit Glastür', { tuer: 'glas', palette: 'nein', farbe: '9005' }]],
  'e-lock': [['griff', 'Griff mit RFID', { teil: 'funk' }], ['tastatur', 'Tastatur', { teil: 'tastatur' }]], titanus: [['1', '1 HE', {}, { richtung: OBEN }], ['2', '2 HE mit Löschung', { he: '2' }, { richtung: OBEN }]],
  'monitoring-rms': [['842', 'RMS 842+ mit Sensoren', {}, { richtung: [0.3, 0.6, 1] }]], 'zubehoer-19-zoll': [['auszug', 'Fachboden Vollauszug', { teil: 'auszug500' }, { richtung: OBEN, offen: true }], ['rangier', 'Rangierpanel', { teil: 'chrom75' }, { richtung: OBEN }], ['schublade', 'Dokumentenschublade', { teil: 'schublade2' }, { richtung: OBEN, offen: true }]],
};
