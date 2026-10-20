/* =====================================================================
   Baukasten-Metadaten (Browser und Server)
   ---------------------------------------------------------------------
   Inhalt
     1. RAL-Farben (Name, Farbwert)
     2. BUILDERS: Baukästen und ihre Einstellgrößen (für den Produkt-Assistenten)
     3. builderById, resolveModelParams: Einstellgrößen aus der Auswahl berechnen
   ===================================================================== */
import { calc } from './engine.js';

/* Baukasten-Modelle (parametrische 3D-Modelle) und ihre Einstellgrößen.
   Der Mitarbeiterbereich zeigt diese Liste im Schritt „Bilder & 3D“: Für jede Einstellgröße wird festgelegt,
   ob sie fest ist oder aus einer Auswahlmöglichkeit (Merkmal) kommt – ganz ohne Programmierung. */

export const RAL_COLORS = {
  '1004': { name: 'Goldgelb', hex: '#E2A70B' }, '1021': { name: 'Rapsgelb', hex: '#EEB200' }, '1023': { name: 'Verkehrsgelb', hex: '#F0B400' }, '2004': { name: 'Reinorange', hex: '#E25303' },
  '3000': { name: 'Feuerrot', hex: '#A72920' }, '3003': { name: 'Rubinrot', hex: '#9B1B24' }, '3020': { name: 'Verkehrsrot', hex: '#C1121C' },
  '5010': { name: 'Enzianblau', hex: '#0E4C92' }, '5012': { name: 'Lichtblau', hex: '#3B83BD' }, '5015': { name: 'Himmelblau', hex: '#1E6FB0' },
  '6011': { name: 'Resedagrün', hex: '#587F40' }, '6018': { name: 'Gelbgrün', hex: '#57A639' }, '6016': { name: 'Türkisgrün', hex: '#00694C' }, '6024': { name: 'Verkehrsgrün', hex: '#008754' },
  '7016': { name: 'Anthrazitgrau', hex: '#3A3E41' }, '7021': { name: 'Schwarzgrau', hex: '#2F3234' }, '7035': { name: 'Lichtgrau', hex: '#CDCFCC' },
  '7012': { name: 'Basaltgrau', hex: '#575D5E' }, '7024': { name: 'Graphitgrau', hex: '#45494E' }, '9003': { name: 'Signalweiß', hex: '#ECECE7' },
  '9005': { name: 'Tiefschwarz', hex: '#0E0E10' }, '9006': { name: 'Weißaluminium', hex: '#C4C7C8', metallic: true }, '9007': { name: 'Graualuminium', hex: '#8F8F8C', metallic: true },
  '9010': { name: 'Reinweiß', hex: '#F1EDE1' }, '9016': { name: 'Verkehrsweiß', hex: '#F1F0EA' },
};

const ral = (id, label, def, help) => ({ id, label, type: 'ral', default: def, help });
const mm = (id, label, def, help) => ({ id, label, type: 'mm', default: def, help });
const num = (id, label, def, help, min = 0, max = 20) => ({ id, label, type: 'number', default: def, help, min, max });
const en = (id, label, options, def, help) => ({ id, label, type: 'enum', options: options.map(o => Array.isArray(o) ? { v: o[0], label: o[1] } : { v: o, label: o }), default: def, help });
const bool = (id, label, def, help) => ({ id, label, type: 'bool', default: def, help });
const text = (id, label, def, help) => ({ id, label, type: 'text', default: def, help });

export const BUILDERS = [
  {
    id: 'cabinet', name: 'Schrank / Regalschrank', icon: 'schrank',
    description: 'Stahlschränke aller Art: offenes Regal, Flügeltüren (Vollblech oder Sichtfenster), Schiebe- und Rollladentüren, Schwerlast-, Material-, Magazin-, Putzmittel-, Umwelt- und Gefahrstoffschränke, Büroschränke.',
    examples: ['Werkstattschrank FS', 'Flügeltürenschrank MS', 'Umweltschrank', 'Büroschrank'],
    params: [
      mm('width', 'Breite', 1055), mm('height', 'Höhe', 1950), mm('depth', 'Tiefe', 520),
      ral('bodyColor', 'Farbe Korpus', '7035'), ral('frontColor', 'Farbe Türen', '7035'),
      en('front', 'Front', [['open', 'offen (Regal)'], ['doors', 'Flügeltüren Vollblech'], ['window', 'Flügeltüren mit Sichtfenster'], ['glass', 'Glastüren'], ['sliding', 'Schiebetüren'], ['roller', 'Rollladen (quer)'], ['hr', 'Hängeregistratur-Auszüge']], 'doors'),
      en('lower', 'Unterteil (Kombischrank)', [['none', 'ohne – eine Front über die ganze Höhe'], ['doors', 'Flügeltüren'], ['hr', 'Hängeregistratur-Auszüge'], ['open', 'offen']], 'none'),
      num('lowerFrac', 'Anteil Unterteil an der Fronthöhe', 0.4, 'z. B. 0,4 = 2 von 5 Ordnerhöhen', 0.1, 0.9),
      num('hrDrawers', 'Anzahl Hängeregistratur-Auszüge', 2, '', 1, 4),
      en('frontDecor', 'Dekor der Fronten', [['ral', 'RAL-Farbe (Farbe Türen)'], ['weiss', 'Weiß'], ['lichtgrau', 'Lichtgrau'], ['buche', 'Buche-Dekor'], ['ahorn', 'Ahorn-Dekor'], ['eiche', 'Eiche-Dekor'], ['kirsche', 'Kirsche-Dekor'], ['silber', 'Silber']], 'ral'),
      en('topPlate', 'Abdeckplatte', [['none', 'ohne'], ['weiss', 'Weiß'], ['lichtgrau', 'Lichtgrau'], ['buche', 'Buche-Dekor'], ['ahorn', 'Ahorn-Dekor'], ['eiche', 'Eiche-Dekor'], ['kirsche', 'Kirsche-Dekor']], 'none'),
      mm('topThickness', 'Stärke Abdeckplatte', 19),
      en('doorStyle', 'Türanschlag', [['inset', 'innenliegend (Betrieb)'], ['overlay', 'aufliegend (Büro)']], 'inset'),
      en('doorCount', 'Anzahl Türflügel', [['auto', 'automatisch nach Breite'], ['1', '1 Flügel'], ['2', '2 Flügel']], 'auto'),
      en('handle', 'Griff', [['drehmuschel', 'Drehmuschelgriff'], ['buegel', 'Bügelgriffe'], ['knauf', 'Drehknauf']], 'drehmuschel'),
      en('lock', 'Schloss', [['zylinder', 'Zylinderschloss'], ['code', 'Zahlenschloss (QLEO.Code)'], ['rfid', 'RFID-Schloss (QLEO.RFID)'], ['none', 'ohne']], 'zylinder'),
      en('base', 'Unterbau', [['sockel-lueftung', 'Sockel mit Lüftungslöchern'], ['sockel', 'Sockel geschlossen'], ['sockelblende', 'Sockelblende zurückgesetzt'], ['fuesse', 'Füße'], ['none', 'ohne']], 'sockel-lueftung'),
      mm('baseHeight', 'Sockelhöhe', '', 'leer = Standard der Unterbau-Art (FS 75 mm, MS 55 mm)'),
      mm('frameSide', 'Rahmen seitlich (sichtbar)', '', 'leer = 8 mm (FS); MS ca. 40 mm'),
      mm('frameTop', 'Rahmen oben (sichtbar)', '', 'leer = 14 mm (FS); MS ca. 22 mm'),
      num('shelves', 'Anzahl Fachböden', 4, 'Ohne Auffangwannen und Schubladen', 0, 12),
      en('shelfType', 'Fachboden-Art', [['verzinkt', 'verzinkt'], ['profiliert', 'profiliert (Schwerlast)'], ['lackiert', 'lackiert'], ['gitterrost', 'Gitterrost']], 'verzinkt'),
      num('drawers', 'Schubladen', 0, 'Schubladen im unteren Bereich', 0, 12),
      en('drawerType', 'Schubladen-Art', [['ecoschub', 'EcoSchub verzinkt'], ['fs', 'Schublade FS (H100)'], ['fs200', 'Schublade FS (H200)']], 'ecoschub'),
      en('pullout', 'Tablarauszug', [['none', 'ohne'], ['stahl', 'Stahl'], ['holz', 'Buche']], 'none'),
      bool('divider', 'Mitteltrennwand', false), bool('perforatedBack', 'Lochrasterwand hinten/seitlich', false), bool('perforatedDoors', 'Lochraster an Türinnenseiten', false),
      bool('hangingRail', 'Kleiderstange', false), num('sumps', 'Auffangwannen', 0, '', 0, 6), en('sumpColor', 'Farbe Auffangwannen', [['zink', 'verzinkt'], ['gfk', 'GFK grau']], 'zink'),
      bool('t30', 'Sicherheitsfach Typ 30 (oben)', false), en('warning', 'Warnschild', [['none', 'ohne'], ['gefahrstoff', 'Gefahrstoffe'], ['umwelt', 'Umwelt / Chemikalien'], ['oel', 'Öl']], 'none'),
      en('ventDoor', 'Lüftungsschlitze in Türen', [['none', 'ohne'], ['unten', 'unten'], ['oben-unten', 'oben und unten']], 'none'),
      num('bins', 'Sichtlagerkästen (Anzahl)', 0, '', 0, 60),
      en('contents', 'Beispiel-Inhalt (nur Darstellung)', [['none', 'leer'], ['werkzeug', 'Werkzeug & Material'], ['material', 'Kartons & Koffer'], ['ordner', 'Ordner'], ['chemie', 'Kanister & Flaschen'], ['putz', 'Reinigung'], ['kleidung', 'Kleidung']], 'none'),
      bool('nameplate', 'Typenschild', true),
    ],
  },
  {
    id: 'locker', name: 'Kleiderspind / Garderobenschrank', icon: 'spind',
    description: 'Spinde mit 1–5 Abteilen, ein- oder zweistöckig, auf Füßen, Sockel oder mit Sitzbank; Türen mit Lüftungsschlitzen, Lochfeld oder Lochstreifen.',
    examples: ['Kleiderspind 3 Abteile', 'Garderobenschrank mit Sitzbank'],
    params: [
      num('compartments', 'Anzahl Abteile (nebeneinander)', 3, '', 1, 6), en('compWidth', 'Abteilbreite', [['300', '300 mm'], ['400', '400 mm']], '300'),
      en('tiers', 'Etagen', [['1', 'einstöckig'], ['2', 'zweistöckig (2 Türen übereinander)']], '1'),
      mm('height', 'Korpushöhe', 1800), mm('depth', 'Tiefe', 500),
      en('base', 'Unterbau', [['fuesse', 'Füße'], ['sockel', 'Sockel'], ['sitzbank', 'Sitzbank davor']], 'fuesse'),
      en('doorStyle', 'Türausführung', [['schlitze', 'Lüftungsschlitze oben und unten'], ['lochfeld', 'Lochfelder oben und unten'], ['lochstreifen', 'gelochter Streifen']], 'schlitze'),
      en('lock', 'Verschluss', [['drehriegel', 'Drehriegel (Vorhängeschloss)'], ['sicherheitsdrehriegel', 'Sicherheits-Drehriegel'], ['zylinder', 'Zylinderschloss'], ['code', 'Zahlenschloss'], ['rfid', 'RFID']], 'drehriegel'),
      ral('bodyColor', 'Farbe Korpus', '7035'), ral('doorColor', 'Farbe Türen', '7035'), ral('baseColor', 'Farbe Sockel/Füße', '9005'),
      bool('nameplate', 'Namensschildhalter', true), bool('openDemo', 'mittlere Tür geöffnet zeigen', false),
    ],
  },
  {
    id: 'workbench', name: 'Arbeitstisch / Werkbank', icon: 'tisch',
    description: 'Arbeitstische mit manuell oder elektrisch höhenverstellbarem Gestell, Aufbauportal, Lochwänden, Verstellböden, Laufschienen, Leuchte, Energieleiste, Unterbau-Schubladen und Halterungen (z. B. AST31).',
    examples: ['Arbeitstisch AST31', 'AST31-EL'],
    params: [
      mm('width', 'Breite', 1500), mm('depth', 'Tiefe', 800), mm('workHeight', 'Arbeitshöhe', 900),
      en('frame', 'Gestell', [['manuell', 'manuell höhenverstellbar (Rohr-in-Rohr)'], ['elektrisch', 'elektrisch (T-Fuß)']], 'manuell'),
      ral('frameColor', 'Farbe Gestell', '9006'),
      en('top', 'Arbeitsplatte', [['melamin', 'Melaminharz lichtgrau'], ['melamin-weiss', 'Melaminharz weiß'], ['multiplex', 'Multiplex Buche']], 'melamin'),
      en('sidePanels', 'Seitenblenden', [['none', 'ohne'], ['left', 'links'], ['right', 'rechts'], ['both', 'links + rechts']], 'none'), ral('sidePanelColor', 'Farbe Seitenblenden', '7016'),
      en('portal', 'Aufbauportal', [['none', 'ohne'], ['1000', 'niedrig (H 1.000)'], ['1600', 'hoch (H 1.600)']], 'none'),
      ral('panelColor', 'Farbe Lochwände', '7035'), num('perfPanels', 'Lochwände', 0, '', 0, 3), num('shelves', 'Verstellböden', 0, '', 0, 4), num('rails', 'Laufschienen', 0, '', 0, 2),
      bool('energy', 'Energieleiste', false), bool('light', 'LED-Leuchte', false),
      en('bottomShelf', 'Ablageboden unten', [['none', 'ohne'], ['multiplex', 'Multiplex'], ['melamin', 'Melamin']], 'none'),
      en('drawerUnit', 'Schubladenblock', [['none', 'ohne'], ['left', 'links'], ['right', 'rechts'], ['both', 'links + rechts']], 'none'), ral('drawerColor', 'Farbe Schubladenfronten', '7016'),
      en('monitor', 'Monitorhalter', [['none', 'ohne'], ['monitor', 'Monitorhalter'], ['monitor-tastatur', 'mit Tastaturablage']], 'none'),
      bool('tablet', 'Tablethalter', false), bool('phone', 'Smartphonehalter', false), en('cup', 'Becherhalter', [['none', 'ohne'], ['offen', 'offen'], ['geschlossen', 'geschlossen']], 'none'),
      bool('cart', 'Rollwagen daneben', false), bool('bins', 'Sichtlagerkästen (nur Beispielinhalt)', false), bool('tools', 'Werkzeug an Lochwand (nur Beispielinhalt)', false),
    ],
  },
  {
    id: 'container', name: 'Büro-Container / Registratur', icon: 'container',
    description: 'Roll-, Stand- und Hochcontainer, Hängeregistraturschränke: Schubladenaufteilung, Abdeckplatte, Griffe, Rollen.',
    examples: ['Rollcontainer 3 Schübe + Utensilienauszug', 'Hängeregistraturschrank'],
    params: [
      en('type', 'Art', [['roll', 'Rollcontainer'], ['stand', 'Standcontainer'], ['hoch', 'Hochcontainer (Apothekerauszug)'], ['registratur', 'Hängeregistraturschrank']], 'roll'),
      mm('width', 'Breite', 430), mm('depth', 'Tiefe', 600), mm('height', 'Höhe', 600),
      en('drawers', 'Schubladen', [['u3', 'Utensilienauszug + 3 Schübe'], ['4', '4 Schübe'], ['3', '3 Schübe'], ['u2h', 'Utensilienauszug + 1 Schub + Hängeregister'], ['h2', '2 Hängeregister'], ['h3', '3 Hängeregister-Schubladen'], ['h4', '4 Hängeregister-Schubladen']], 'u3'),
      en('bahnen', 'Registratur', [['1', 'einbahnig'], ['2', 'zweibahnig']], '1'),
      ral('bodyColor', 'Farbe Korpus', '9016'), ral('frontColor', 'Farbe Fronten', '9016'),
      en('topDecor', 'Abdeckplatte', [['none', 'ohne (Stahl)'], ['eiche', 'Eiche-Dekor'], ['ahorn', 'Ahorn-Dekor'], ['buche', 'Buche-Dekor'], ['weiss', 'Weiß'], ['grau', 'Lichtgrau']], 'eiche'),
      en('handle', 'Griffe', [['buegel', 'Bügelgriffe'], ['griffnut', 'grifflos mit Griffnut']], 'buegel'),
      bool('lock', 'Zentralverschluss', true), bool('exampleContents', 'Beispielinhalt (nicht im Lieferumfang)', false),
    ],
  },
  {
    id: 'drawers', name: 'Schubladenschrank', icon: 'schublade',
    description: 'Werkstatt-Schubladenschränke: ein- oder zweireihig, Schubladenhöhen frei (z. B. „2 x 75, 4 x 100, 1 x 150“), Aluminium-Griffleisten oder Etikettengriffe, Zentralverriegelung, auf Sockel oder fahrbar mit Gummimatte.',
    examples: ['Schubladenschrank 36-36', 'WSK 18-27 mit Rollen', 'SF 120'],
    params: [
      mm('width', 'Breite', 717), mm('depth', 'Tiefe', 725), mm('height', 'Höhe', 800),
      en('columns', 'Schubladenreihen', [['1', 'einreihig'], ['2', 'zweireihig']], '1'),
      num('drawers', 'Anzahl Schubladen', 4, 'nur wenn keine Höhen angegeben sind', 1, 24),
      text('drawerHeights', 'Schubladenhöhen', '', 'z. B. „2 x 75, 4 x 100, 1 x 150“ (von oben nach unten aufsteigend)'),
      ral('bodyColor', 'Farbe Korpus', '7035'), ral('frontColor', 'Farbe Fronten', '7035'),
      en('handle', 'Griff', [['leiste', 'Aluminium-Griffleiste (durchgehend)'], ['etikett', 'Griff mit Etikettenfeld']], 'leiste'),
      en('base', 'Unterbau', [['sockel', 'Sockel'], ['rollen', 'Lenkrollen (fahrbar)']], 'sockel'),
      en('top', 'Abdeckung', [['blech', 'Stahl'], ['gummimatte', 'Stahlwanne mit Gummimatte'], ['multiplex', 'Multiplexplatte Buche']], 'blech'),
      bool('lock', 'Zentralverriegelung', true), bool('nameplate', 'Typenschild', true), bool('exampleContents', 'Beispielinhalt (nicht im Lieferumfang)', false),
    ],
  },
  {
    id: 'bench', name: 'Kastenwerkbank', icon: 'werkbank',
    description: 'Kasten- und mobile Werkbänke: Arbeitsplatte (Multiplex, mit Stahlkante/-abdeckung, MDF) mit Aufkantung, Unterbau aus Türschränken, Schubladen und offenen Fächern, auf Stellfüßen oder Lenkrollen.',
    examples: ['Kastenwerkbank PW 200-3', 'Mobile Werkbank PWi 150-1'],
    params: [
      mm('width', 'Breite', 2000), mm('depth', 'Tiefe', 700), mm('height', 'Höhe', 840), mm('unitWidth', 'Breite Unterbau', 1840),
      text('layout', 'Aufteilung Unterbau', 'T,T,T', 'von links: T = Türschrank, ST = Schublade + Tür, S3 = 3 Schubladen, S9 = Schubladen 90/180/270, O = offenes Fach'),
      en('top', 'Arbeitsplatte', [['multiplex', 'Buche-Multiplex'], ['stahlkante', 'Multiplex mit Stahlkante'], ['stahlabdeckung', 'Multiplex mit Stahlabdeckung'], ['mdf', 'MDF']], 'multiplex'),
      ral('frameColor', 'Farbe Gestell/Korpus', '7035'), ral('frontColor', 'Farbe Fronten', '7035'),
      bool('mobile', 'fahrbar (Lenkrollen)', false), bool('exampleContents', 'Beispielinhalt (nicht im Lieferumfang)', false),
    ],
  },
  {
    id: 'sheet', name: 'Lochblech / Platte', icon: 'blech',
    description: 'Ebene Bleche mit Lochung (rund, quadratisch, Langloch) in versetzter oder gerader Teilung – z. B. für SCHÄFER Lochbleche.',
    examples: ['Lochblech Rv 5-8'],
    params: [
      mm('width', 'Breite', 1000), mm('length', 'Länge', 2000), num('thickness', 'Blechdicke (mm)', 1.5, '', 0.5, 10),
      en('shape', 'Lochform', [['rund', 'Rundloch'], ['quadrat', 'Quadratloch'], ['langloch', 'Langloch']], 'rund'),
      num('hole', 'Lochgröße (mm)', 5, '', 1, 50), num('pitch', 'Teilung (mm)', 8, '', 2, 100),
      en('pattern', 'Anordnung', [['versetzt', 'versetzt 60°'], ['gerade', 'gerade']], 'versetzt'),
      en('material', 'Werkstoff', [['stahl', 'Stahl (blank)'], ['verzinkt', 'verzinkt'], ['edelstahl', 'Edelstahl'], ['alu', 'Aluminium']], 'verzinkt'),
      mm('margin', 'ungelochter Rand', 20),
    ],
  },
];
export const builderById = id => BUILDERS.find(b => b.id === id) || null;

/** Modellparameter aus der Konfiguration auflösen (Platzhalter wie in der Engine) */
export function resolveModelParams(def, values, renderTemplate) {
  if (def.model?.type === 'glb') {
    const out = {};
    for (const key of ['width', 'height', 'depth']) {
      const raw = def.model.dimensions?.[key];
      if (raw === undefined || raw === null || raw === '') continue;
      const value = Number(typeof raw === 'string' ? renderTemplate(raw, def, values) : raw);
      if (Number.isFinite(value) && value > 0 && value <= 100000) out[key] = value;
    }
    return out;
  }
  const b = builderById(def.model && def.model.builder);
  const raw = (def.model && def.model.params) || {};
  const out = {};
  for (const p of (b ? b.params : [])) {
    let v = raw[p.id];
    if (v === undefined || v === null || v === '') v = p.default;
    else if (typeof v === 'string' && v.includes('{')) v = renderTemplate(v, def, values);
    if (p.type === 'mm' || p.type === 'number') {
      // einfache Rechnung erlaubt, z. B. „{fachboeden} + {zusatzboeden}“ (sicher, ohne Codeausführung)
      const n = calc(v); v = Number.isFinite(n) ? n : p.default;
    }
    if (p.type === 'bool') v = v === true || v === 'true' || v === '1' || v === 'ja' || v === 1;
    if (p.type === 'ral') v = String(v || p.default).replace(/^RAL\s*/i, '').trim();
    if (p.type === 'enum' && !p.options.some(o => String(o.v) === String(v))) v = p.default;
    out[p.id] = v;
  }
  return out;
}
