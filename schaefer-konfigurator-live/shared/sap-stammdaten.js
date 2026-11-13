/* =====================================================================
   SCHÄFER Konfigurator Live – SAP-Stammdaten: Benennung und Merkmalsbewertung (Browser und Server)
   ---------------------------------------------------------------------
   Inhalt
     1. Namenskonvention (Längen und Zeichen wie in SAP: Merkmal 30, Klasse 18, Material 18/40) und prüfeSapName()
     2. Produkthierarchie und Kategorien (Sparte IT-Systems → Racks → Serie IS-1 → Serverrack)
     3. IS-1 Serverrack: konfigurierbares Material (KMAT), Klasse (Klassenart 300), Merkmale mit Datentyp, Einheit,
        erlaubten Werten und Zuordnung zu den Feldern der Rack-Konfiguration, Variantentabellen, Beziehungswissen
     4. Materialnummern der ANTEROS-Artikel: materialnummerZerlegen() / materialnummerBilden()
     5. sapBewertung(werte): gespeicherte Rack-Auswahl (quotes.ui_config_state.values) → SAP-Merkmalsbewertung
        sapBewertungAusMerkmalen(merkmale): dasselbe aus der gespeicherten Merkmalsbewertung eines Exportpakets
     6. sapProduktangaben(modell): kurzer SAP-Block für die Produktdefinition (definition.sap)

   Alles hier ist ein VORSCHLAG für die Anlage in SAP (Stand 13.11.2026), abgestimmt auf die echten ANTEROS-Artikel.
   Plan und Begründungen: docs/SAP-KONFIGURATOR-GRUNDLAGE.md. Kein SQL, keine Abhängigkeiten: läuft im Browser und auf dem Server.
   Annahmen sind mit „annahme: true“ bzw. im Text als Annahme gekennzeichnet.
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. Namenskonvention
   --------------------------------------------------------------------- */
/** Präfix aller Merkmale, Klassen, Tabellen und Beziehungen von SCHÄFER IT-Systems (SIT), damit nichts mit Betriebseinrichtung kollidiert */
export const SAP_PRAEFIX = 'SIT';
/** Grenzen laut SAP: Merkmal (ATNAM) 30, Klasse (KLASSE) 18, Variantentabelle/Beziehung 30, Wert (ATWRT) 30, Material 18 (ECC) bzw. 40 (S/4HANA) */
export const SAP_NAMENSKONVENTION = /** @type {const} */ ({
  merkmal: { max: 30, muster: /^[A-Z][A-Z0-9_]{0,29}$/, beispiel: 'SIT_BREITE_MM', regel: 'SIT_ + Fachbegriff ohne Umlaute (AE, OE, UE) + bei Maßen die Einheit (_MM, _HE)' },
  klasse: { max: 18, muster: /^[A-Z][A-Z0-9_]{0,17}$/, beispiel: 'SIT_IS1_SERVER', regel: 'SIT_ + Serie + Schranktyp; Klassenart 300 (Variantenklasse)' },
  tabelle: { max: 30, muster: /^[A-Z][A-Z0-9_]{0,29}$/, beispiel: 'SIT_IS1_MATNR', regel: 'SIT_ + Serie + Inhalt' },
  beziehung: { max: 30, muster: /^[A-Z][A-Z0-9_]{0,29}$/, beispiel: 'SIT_IS1_P_HOEHE_MM', regel: 'SIT_ + Serie + Art (V Vorbedingung, S Auswahlbedingung, P Prozedur, C Constraint) + Zweck' },
  wert: { max: 30, muster: /^[A-Z0-9][A-Z0-9_]{0,29}$/, beispiel: 'SO1L', regel: 'Kürzel wie im Konfigurationscode des Rack-Konfigurators; Maße als Zahl in mm' },
  material: { max: 18, muster: /^[A-Z0-9][A-Z0-9_-]{0,17}$/, beispiel: 'B50822123320', regel: 'Bestellnummer aus ANTEROS unverändert übernehmen (18 Zeichen genügen für ECC und S/4HANA)' },
});
/** @param {string} name @param {keyof typeof SAP_NAMENSKONVENTION} art @returns {string} leer = in Ordnung, sonst Begründung */
export function pruefeSapName(name, art) {
  const k = SAP_NAMENSKONVENTION[art];
  if (!k) return `Unbekannte Art „${art}“.`;
  const n = String(name ?? '');
  if (!n) return 'Der Name fehlt.';
  if (n.length > k.max) return `„${n}“ ist ${n.length} Zeichen lang, SAP erlaubt höchstens ${k.max}.`;
  if (!k.muster.test(n)) return `„${n}“ enthält Zeichen, die SAP hier nicht erlaubt (nur Großbuchstaben, Ziffern, Unterstrich; ${k.regel}).`;
  return '';
}

/* ---------------------------------------------------------------------
   2. Produkthierarchie und Kategorien
   SAP-Produkthierarchie (PRODH, Standard 18 Zeichen in drei Stufen 5 + 5 + 8). Die Stufe „Ausführung“ sind die Materialvarianten.
   --------------------------------------------------------------------- */
export const PRODUKTHIERARCHIE = [
  { stufe: 1, schluessel: 'ITSYS', name: 'SCHÄFER IT-Systems', konfigurator: 'Bereich IT-Racks (products.area = rack)', annahme: true },
  { stufe: 2, schluessel: 'ITSYSRACKS', name: 'Racks', konfigurator: 'Kategorie „IT-Racks“ (definition.category)', annahme: true },
  { stufe: 3, schluessel: 'ITSYSRACKSIS1SERVR', name: 'IS-1 Serverrack', konfigurator: 'Produkt rack-is1-anteros, Grundmodell is1server', annahme: true },
];

/* ---------------------------------------------------------------------
   3. IS-1 Serverrack
   --------------------------------------------------------------------- */
/** Außenhöhe (mm) je Höheneinheiten laut Katalog IT-Rack 05/2024 (IS-1) */
export const IS1_HOEHE_MM = /** @type {Record<number, number>} */ ({ 25: 1200, 43: 2000, 47: 2200 });
const HE_AUS_MM = /** @type {Record<number, number>} */ ({ 1200: 25, 2000: 43, 2200: 47 });

/**
 * @typedef {{ code: string, text: string, wert: string | number, ziffer?: string, hinweis?: string }} SapWert
 * @typedef {{ sapName: string, bezeichnung: string, gruppe: string, feld: string | null, datentyp: 'CHAR' | 'NUM', laenge: number, dezimalen?: number,
 *   einheit?: string, quelle: 'auswahl' | 'abgeleitet' | 'fest', pflicht: boolean, standard?: string | number, werte: SapWert[], hinweis?: string }} SapMerkmal
 */

/** @type {SapMerkmal[]} */
const IS1_MERKMALE = [
  { sapName: 'SIT_BAUREIHE', bezeichnung: 'Baureihe', gruppe: 'Schrank', feld: 'series', datentyp: 'CHAR', laenge: 4, quelle: 'fest', pflicht: true,
    werte: [{ code: 'IS1', text: 'IS-1', wert: 'is1', ziffer: '5' }], hinweis: 'Fest in der Klasse; zweite Stelle der Materialnummer (5 = IS-1).' },
  { sapName: 'SIT_SCHRANKTYP', bezeichnung: 'Schranktyp', gruppe: 'Schrank', feld: 'model', datentyp: 'CHAR', laenge: 8, quelle: 'fest', pflicht: true,
    werte: [{ code: 'SERVER', text: 'Serverrack', wert: 'is1server', ziffer: '0' }], hinweis: 'Fest in der Klasse; dritte Stelle der Materialnummer (0 = Serverrack).' },
  { sapName: 'SIT_BREITE_MM', bezeichnung: 'Breite', gruppe: 'Maße', feld: 'width', datentyp: 'NUM', laenge: 4, dezimalen: 0, einheit: 'MM', quelle: 'auswahl', pflicht: true,
    werte: [{ code: '700', text: '700 mm', wert: 700, ziffer: '7' }, { code: '800', text: '800 mm', wert: 800, ziffer: '8' }] },
  { sapName: 'SIT_HOEHE_HE', bezeichnung: 'Höhe in Höheneinheiten', gruppe: 'Maße', feld: 'he', datentyp: 'NUM', laenge: 2, dezimalen: 0, quelle: 'auswahl', pflicht: true,
    werte: [{ code: '25', text: '25 HE', wert: 25 }, { code: '43', text: '43 HE', wert: 43 }, { code: '47', text: '47 HE', wert: 47 }],
    hinweis: 'SAP kennt keine Einheit „HE“: Merkmal ohne Einheit, Bezeichnung „HE“ im Werttext.' },
  { sapName: 'SIT_HOEHE_MM', bezeichnung: 'Höhe', gruppe: 'Maße', feld: null, datentyp: 'NUM', laenge: 4, dezimalen: 0, einheit: 'MM', quelle: 'abgeleitet', pflicht: true,
    werte: [{ code: '1200', text: '1.200 mm', wert: 1200, ziffer: '12' }, { code: '2000', text: '2.000 mm', wert: 2000, ziffer: '20' }, { code: '2200', text: '2.200 mm', wert: 2200, ziffer: '22' }],
    hinweis: 'Wird per Prozedur SIT_IS1_P_HOEHE_MM aus SIT_HOEHE_HE gesetzt (25 → 1.200, 43 → 2.000, 47 → 2.200). Höhencode in der Materialnummer: 21 statt 20 bei Tiefe 900 (Katalog S. 19).' },
  { sapName: 'SIT_TIEFE_MM', bezeichnung: 'Tiefe', gruppe: 'Maße', feld: 'depth', datentyp: 'NUM', laenge: 4, dezimalen: 0, einheit: 'MM', quelle: 'auswahl', pflicht: true,
    werte: [{ code: '900', text: '900 mm', wert: 900, ziffer: '09' }, { code: '1000', text: '1.000 mm', wert: 1000, ziffer: '10' }, { code: '1200', text: '1.200 mm', wert: 1200, ziffer: '12' }] },
  { sapName: 'SIT_FARBE_RAL', bezeichnung: 'Farbe', gruppe: 'Farbe', feld: 'color', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true,
    werte: [{ code: '7035', text: 'RAL 7035 Lichtgrau', wert: '7035', ziffer: '0' }, { code: '9005', text: 'RAL 9005 Tiefschwarz', wert: '9005', ziffer: '5' }] },
  { sapName: 'SIT_TUER_VORNE', bezeichnung: 'Fronttür', gruppe: 'Türen', feld: 'doorFront', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true, standard: 'perf',
    werte: [{ code: 'P', text: 'passiv belüftet (Wabenlochung, 81 % frei)', wert: 'perf', ziffer: '3' }],
    hinweis: 'Beim Serverrack fest. Weitere Werte für andere IS-1-Klassen: G Sichttür (Ziffer 1), S geschlossen (Ziffer 2).' },
  { sapName: 'SIT_TUER_HINTEN', bezeichnung: 'Rücktür', gruppe: 'Türen', feld: 'doorRear', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true, standard: 'perf',
    werte: [{ code: 'P', text: 'passiv belüftet (Wabenlochung, 81 % frei)', wert: 'perf', ziffer: '3' }] },
  { sapName: 'SIT_TUER_TEILUNG', bezeichnung: 'Türteilung', gruppe: 'Türen', feld: 'doorStyle', datentyp: 'CHAR', laenge: 6, quelle: 'auswahl', pflicht: true, standard: 'single',
    werte: [{ code: 'EINFL', text: 'einflügelig', wert: 'single' }, { code: 'ZWEIFL', text: 'zweiflügelig', wert: 'double', hinweis: 'Katalog: nur 800 mm breit; im ANTEROS-Bestand derzeit kein Artikel (Türziffer 6).' }] },
  { sapName: 'SIT_SEITENWAND', bezeichnung: 'Seitenwände', gruppe: 'Gehäuse', feld: 'sides', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true, standard: 'closed',
    werte: [{ code: 'SW2', text: 'beidseitig, verschraubt', wert: 'closed', ziffer: '2' }, { code: 'OS', text: 'ohne Seitenwände', wert: 'none', ziffer: '0' },
      { code: 'AR', text: 'angereiht (Anreihsatz statt innerer Seitenwand)', wert: 'bay', ziffer: '2' }] },
  { sapName: 'SIT_AUFSTELLUNG', bezeichnung: 'Aufstellung', gruppe: 'Aufstellung', feld: 'base', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true, standard: 'feet',
    werte: [{ code: 'FUSS', text: 'Nivellierfüße (Serie)', wert: 'feet' }, { code: 'SO1', text: 'Sockel H 100 geschlossen', wert: 'plinth' }, { code: 'SO1L', text: 'Sockel H 100 passiv belüftet', wert: 'plinthVent' },
      { code: 'SO2', text: 'Sockel H 200 geschlossen', wert: 'plinth200' }, { code: 'SO2L', text: 'Sockel H 200 passiv belüftet', wert: 'plinth200Vent' }, { code: 'LR', text: 'Lenkrollen', wert: 'castors' }],
    hinweis: 'Sockel und Rollen sind eigene Materialien (Zubehör). In SAP als Position der Super-Stückliste mit Auswahlbedingung bzw. als Zubehörposition.' },
  { sapName: 'SIT_DACH', bezeichnung: 'Dach', gruppe: 'Gehäuse', feld: 'roof', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true, standard: 'entry',
    werte: [{ code: 'DK', text: 'Dach mit Kabeleinführung (Serie)', wert: 'entry' }, { code: 'DG', text: 'Dach geschlossen', wert: 'closed' }, { code: 'DGE', text: 'Dach geschlossen, erhöht', wert: 'closedRaised' }] },
  { sapName: 'SIT_KUEHLUNG', bezeichnung: 'Kühlung', gruppe: 'Klima', feld: 'cooling', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true, standard: 'passive',
    werte: [{ code: 'OHNE', text: 'ohne aktive Kühlung', wert: 'passive' }, { code: 'DL2', text: 'Aktivlüfter im Dach, 2 Lüfter', wert: 'roof2' }, { code: 'DL4', text: 'Aktivlüfter im Dach, 4 Lüfter', wert: 'roof4' },
      { code: 'DL6', text: 'Aktivlüfter im Dach, 6 Lüfter', wert: 'roof6' }],
    hinweis: 'SideCooler, BackCooler, Slot-In und WallCooler des Grundmodells sind eigene Produkte (IT-Cooling) und kein Merkmal des Schranks.' },
  { sapName: 'SIT_SCHLOSS', bezeichnung: 'Schließsystem', gruppe: 'Sicherheit', feld: 'lock', datentyp: 'CHAR', laenge: 4, quelle: 'auswahl', pflicht: true, standard: 'std',
    werte: [{ code: 'STD', text: 'Schwenkhebelgriff (Serie)', wert: 'std' }, { code: 'ZY', text: 'eigene Schließanlage', wert: 'cyl' }, { code: 'ELB', text: 'iQdata e-lock Basic', wert: 'eBasic' },
      { code: 'ELS', text: 'iQdata e-lock Stand-Alone', wert: 'eStandalone' }, { code: 'ELW', text: 'iQdata e-lock Wired', wert: 'eWired' }, { code: 'ELF', text: 'iQdata e-lock Wireless', wert: 'eWireless' }] },
  { sapName: 'SIT_MATERIALVARIANTE', bezeichnung: 'Materialvariante (Bestellnummer)', gruppe: 'Schrank', feld: null, datentyp: 'CHAR', laenge: 18, quelle: 'abgeleitet', pflicht: false, werte: [],
    hinweis: 'Informativ: per Variantentabelle SIT_IS1_MATNR aus Breite, Höhe, Tiefe, Türen, Seitenwänden und Farbe. SAP findet die Materialvariante zusätzlich selbst (Variantenabgleich).' },
];

export const IS1_SERVER = {
  grundmodell: 'is1server',
  produktId: 'rack-is1-anteros',
  name: 'IS-1 Serverrack',
  kmat: {
    material: 'B50000000000', annahme: true,
    alternative: 'IS1-SERVERRACK-KMAT (falls SCHÄFER alphanumerische externe Nummern ohne Ziffernschema nutzt)',
    kurztext: 'IS-1 Serverrack konfigurierbar', materialart: 'KMAT', positionstypengruppe: '0002', basismengeneinheit: 'ST',
    allgemeinePositionstypengruppe: '0002', strategiegruppe: '25', dispomerkmal: 'PD', beschaffungsart: 'E',
    begruendung: 'Gleiches Schema wie die 48 Ausführungen (B5 = IS-1, 0 = Serverrack), Rest 0 = „noch nicht festgelegt“. Sortiert in SAP direkt neben den Varianten.',
  },
  klasse: { name: 'SIT_IS1_SERVER', klassenart: '300', bezeichnung: 'IS-1 Serverrack (Variantenklasse)' },
  produkthierarchie: 'ITSYSRACKSIS1SERVR',
  materialgruppe: { schluessel: 'RACK-IS1', name: 'Racks IS-1', annahme: true },
  sparte: { schluessel: '', name: 'IT-Systems', hinweis: 'Schlüssel bei der SAP-Vertriebsabteilung erfragen (SAP_SPARTE).' },
  merkmale: IS1_MERKMALE,
  variantentabellen: [
    { name: 'SIT_IS1_MASSE', zweck: 'gültige Maßkombinationen (12 Zeilen, = rack.allowed.combos)', spalten: ['SIT_BREITE_MM', 'SIT_HOEHE_HE', 'SIT_TIEFE_MM'] },
    { name: 'SIT_IS1_MATNR', zweck: 'Merkmale → Bestellnummer der Materialvariante (48 Zeilen, = rack.articles)',
      spalten: ['SIT_BREITE_MM', 'SIT_HOEHE_HE', 'SIT_TIEFE_MM', 'SIT_TUER_VORNE', 'SIT_TUER_HINTEN', 'SIT_SEITENWAND', 'SIT_FARBE_RAL', 'SIT_MATERIALVARIANTE'] },
  ],
  beziehungen: [
    { name: 'SIT_IS1_C_MASSE', art: 'Constraint', text: 'TABLE SIT_IS1_MASSE (SIT_BREITE_MM, SIT_HOEHE_HE, SIT_TIEFE_MM) – nur Kombinationen aus der Tabelle', konfigurator: 'rack.allowed.combos + Katalogregeln (snapToPortfolio)' },
    { name: 'SIT_IS1_P_HOEHE_MM', art: 'Prozedur', text: "$SELF.SIT_HOEHE_MM = 1200 IF SIT_HOEHE_HE = 25, = 2000 IF SIT_HOEHE_HE = 43, = 2200 IF SIT_HOEHE_HE = 47", konfigurator: 'rackHeightMm() in rack/src/10-catalog.js' },
    { name: 'SIT_IS1_P_MATNR', art: 'Prozedur', text: 'TABLE SIT_IS1_MATNR (…, SIT_MATERIALVARIANTE = $SELF.SIT_MATERIALVARIANTE)', konfigurator: 'articleNumber() in rack/src/11-products.js' },
    { name: 'SIT_IS1_V_ZWEIFL', art: 'Vorbedingung', text: "SIT_TUER_TEILUNG = 'ZWEIFL' nur wenn SIT_BREITE_MM = 800 AND SIT_HOEHE_HE IN (43, 47) AND SIT_TIEFE_MM IN (1000, 1200)", konfigurator: 'PORTFOLIO (dbl) in rack/src/10-catalog.js' },
    { name: 'SIT_IS1_V_ROLLEN', art: 'Vorbedingung', text: "SIT_AUFSTELLUNG = 'LR' nur ohne Anreihung (SIT_SEITENWAND <> 'AR')", konfigurator: 'Regelwerk rack/src/12-rules.js' },
    { name: 'SIT_IS1_S_SOCKEL', art: 'Auswahlbedingung', text: "Stücklistenposition Sockel: SIT_AUFSTELLUNG IN ('SO1', 'SO1L', 'SO2', 'SO2L'); Material per Tabelle aus Breite, Tiefe, Farbe", konfigurator: 'bom() Aufstellung in rack/src/20-engine.js' },
    { name: 'SIT_IS1_S_ROLLEN', art: 'Auswahlbedingung', text: "Stücklistenposition 506790300: SIT_AUFSTELLUNG = 'LR'", konfigurator: 'bom() Aufstellung in rack/src/20-engine.js' },
    { name: 'SIT_IS1_S_LUEFTER', art: 'Auswahlbedingung', text: "Stücklistenposition 7719300 (Lüftermodul 2-fach), Menge 1/2/3 bei SIT_KUEHLUNG = 'DL2'/'DL4'/'DL6'", konfigurator: 'COOLING in rack/src/10-catalog.js' },
    { name: 'SIT_IS1_P_VKOND', art: 'Prozedur', text: "$SELF.SIT_VK_ZUSCHLAG = 'IS1_SO1' IF SIT_AUFSTELLUNG = 'SO1' … (Variantenkonditionen VA00)", konfigurator: 'rack.prices je Bestellnummer' },
  ],
  preise: { konditionsart: 'VA00', merkmal: 'SIT_VK_ZUSCHLAG', referenz: 'SDCOM-VKOND', hinweis: 'Grundpreis über PR00 je Materialvariante oder KMAT; Zuschläge je Ausstattung als Variantenkondition.' },
};

/** Merkmale und Klasse je Grundmodell (bisher nur IS-1 Serverrack festgelegt) */
export const SAP_KLASSEN = /** @type {Record<string, typeof IS1_SERVER>} */ ({ is1server: IS1_SERVER });

/* ---------------------------------------------------------------------
   4. Materialnummern der ANTEROS-Artikel (IS-1)
   B · 5 · Typ · Breite/100 · Höhencode · Tiefe/100 · Fronttür · Rücktür · Seitenwände · Farbe – z. B. B50822123320
   (vgl. articleNumber in rack/src/11-products.js und ARTIKEL_SCHEMA in server/lib/import/anteros-rack.js)
   --------------------------------------------------------------------- */
export const IS1_TYPEN = /** @type {Record<string, { modell: string, name: string }>} */ ({
  0: { modell: 'is1server', name: 'Serverrack' }, 1: { modell: 'is1ip54', name: 'Schutzschrank IP54' }, 2: { modell: 'is1colo', name: 'Colocation, 2 Abteile' },
  3: { modell: 'is1colo', name: 'Colocation, 3 Abteile' }, 5: { modell: 'is1network', name: 'Netzwerkrack' }, 6: { modell: 'is1network', name: 'Netzwerkrack mit 2 Lüftern' },
});
/** Türziffer → Tür und Teilung (3/6 passiv belüftet, 1/4 Sichttür, 2/5 geschlossen; 4–6 = zweiflügelig; 0 ohne, 7 Rückwand) */
export const IS1_TUERZIFFERN = /** @type {Record<string, { tuer: string, teilung: 'single' | 'double' }>} */ ({
  0: { tuer: 'none', teilung: 'single' }, 1: { tuer: 'glass', teilung: 'single' }, 2: { tuer: 'steel', teilung: 'single' }, 3: { tuer: 'perf', teilung: 'single' },
  4: { tuer: 'glass', teilung: 'double' }, 5: { tuer: 'steel', teilung: 'double' }, 6: { tuer: 'perf', teilung: 'double' }, 7: { tuer: 'backwall', teilung: 'single' },
});
const IS1_MUSTER = /^B5([0-6])([678])(\d\d)(\d\d)([0-7])([0-7])([02])([05])$/;

/**
 * Bestellnummer eines IS-1-Schranks in ihre Bestandteile zerlegen (ohne Katalogprüfung)
 * @param {string} code
 * @returns {{ code: string, typ: string, modell: string, typName: string, breite: number, hoeheCode: string, hoeheMm: number, he: number | null, tiefe: number,
 *   tuerVorne: string, tuerHinten: string, teilung: 'single' | 'double', seitenwand: 'closed' | 'none', farbe: '7035' | '9005' } | null}
 */
export function materialnummerZerlegen(code) {
  const x = IS1_MUSTER.exec(String(code || '').trim().toUpperCase());
  if (!x) return null;
  const t = IS1_TYPEN[x[1]];
  if (!t) return null;
  const hoeheMm = x[3] === '21' ? 2000 : Number(x[3]) * 100;
  const v = IS1_TUERZIFFERN[x[5]], h = IS1_TUERZIFFERN[x[6]];
  return { code: x[0], typ: x[1], modell: t.modell, typName: t.name, breite: Number(x[2]) * 100, hoeheCode: x[3], hoeheMm, he: HE_AUS_MM[hoeheMm] ?? null, tiefe: Number(x[4]) * 100,
    tuerVorne: v.tuer, tuerHinten: h.tuer, teilung: v.teilung === 'double' || h.teilung === 'double' ? 'double' : 'single', seitenwand: x[7] === '0' ? 'none' : 'closed', farbe: x[8] === '5' ? '9005' : '7035' };
}

/**
 * Bestellnummer des IS-1 Serverracks aus der Auswahl bilden (gleiches Schema wie der Rack-Konfigurator)
 * @param {Record<string, any>} w Auswahl (width, he, depth, doorFront, doorRear, doorStyle, sides, color)
 * @returns {string} leer, wenn die Auswahl nicht zum IS-1 Serverrack passt
 */
export function materialnummerBilden(w) {
  if (!w || (w.model && w.model !== 'is1server')) return '';
  const hoeheMm = IS1_HOEHE_MM[Number(w.he)];
  if (!hoeheMm || ![600, 700, 800].includes(Number(w.width)) || ![600, 800, 900, 1000, 1200].includes(Number(w.depth))) return '';
  const hc = hoeheMm === 2000 && Number(w.depth) === 900 ? '21' : String(hoeheMm / 100).padStart(2, '0');
  const dbl = w.doorStyle === 'double';
  const ziffer = (/** @type {string} */ t) => ({ none: '0', glass: dbl ? '4' : '1', steel: dbl ? '5' : '2', perf: dbl ? '6' : '3', backwall: '7' }[t] ?? '');
  const v = ziffer(w.doorFront || 'perf'), h = ziffer(w.doorRear || 'perf');
  if (!v || !h) return '';
  return `B50${Number(w.width) / 100}${hc}${String(Number(w.depth) / 100).padStart(2, '0')}${v}${h}${w.sides === 'none' ? '0' : '2'}${w.color === '9005' ? '5' : '0'}`;
}

/* ---------------------------------------------------------------------
   5. Merkmalsbewertung
   --------------------------------------------------------------------- */
/**
 * @typedef {{ merkmal: string, bezeichnung: string, gruppe: string, wert: string, text: string, einheit: string, feld: string | null, quelle: 'auswahl' | 'abgeleitet' | 'fest' | 'standard' }} SapBewertungsZeile
 * @typedef {{ unterstuetzt: boolean, modell: string, klasse: string, klassenart: string, kmat: string, materialvariante: string, werte: SapBewertungsZeile[], probleme: string[], hinweise: string[] }} SapBewertung
 */

/**
 * Gespeicherte Rack-Auswahl (quotes.ui_config_state.values bzw. evaluateRack(...).ev.values) → SAP-Merkmalsbewertung.
 * Ändert nichts; unbekannte Grundmodelle liefern unterstuetzt = false mit Hinweis.
 * @param {Record<string, any> | null | undefined} werte
 * @returns {SapBewertung}
 */
export function sapBewertung(werte) {
  const s = werte && typeof werte === 'object' ? werte : {};
  const modell = String(s.model || '');
  const k = SAP_KLASSEN[modell];
  if (!k) return { unterstuetzt: false, modell, klasse: '', klassenart: '', kmat: '', materialvariante: '', werte: [], probleme: [],
    hinweise: [`Für das Grundmodell „${modell || 'unbekannt'}“ ist noch keine SAP-Klasse festgelegt (bisher nur IS-1 Serverrack).`] };
  /** @type {string[]} */ const probleme = [];
  /** @type {string[]} */ const hinweise = [];
  /** @type {SapBewertungsZeile[]} */ const out = [];
  const matnr = materialnummerBilden(s);
  for (const m of k.merkmale) {
    const zeile = (/** @type {SapWert} */ w, /** @type {SapBewertungsZeile['quelle']} */ quelle) => out.push({ merkmal: m.sapName, bezeichnung: m.bezeichnung, gruppe: m.gruppe, wert: w.code, text: w.text, einheit: m.einheit || '', feld: m.feld, quelle });
    if (m.quelle === 'fest') { zeile(m.werte[0], 'fest'); continue; }
    if (m.sapName === 'SIT_HOEHE_MM') {
      const w = m.werte.find(x => Number(x.wert) === IS1_HOEHE_MM[Number(s.he)]);
      if (w) zeile(w, 'abgeleitet'); else probleme.push(`Höhe: ${s.he ?? '–'} HE hat beim IS-1 keine Katalog-Außenhöhe.`);
      continue;
    }
    if (m.sapName === 'SIT_MATERIALVARIANTE') {
      if (matnr) zeile({ code: matnr, text: `Bestellnummer ${matnr}`, wert: matnr }, 'abgeleitet');
      continue;
    }
    const roh = m.feld ? s[m.feld] : undefined;
    if (roh === undefined || roh === null || roh === '') {
      const std = m.werte.find(x => String(x.wert) === String(m.standard));
      if (std) { zeile(std, 'standard'); hinweise.push(`${m.bezeichnung}: nicht gespeichert – Serienausstattung „${std.text}“ angenommen.`); }
      else probleme.push(`${m.bezeichnung} fehlt in der Konfiguration.`);
      continue;
    }
    const w = m.werte.find(x => String(x.wert) === String(roh));
    if (w) zeile(w, 'auswahl');
    else probleme.push(`${m.bezeichnung}: Wert „${roh}“ ist für ${k.klasse.name} nicht vorgesehen (erlaubt: ${m.werte.map(x => x.text).join(', ')}).`);
  }
  return { unterstuetzt: true, modell, klasse: k.klasse.name, klassenart: k.klasse.klassenart, kmat: k.kmat.material, materialvariante: matnr, werte: out, probleme, hinweise };
}

/** Schlüssel der gespeicherten Merkmalsbewertung (rackSummary in rack/src/13-produkte.js, quote_characteristic_values.char_key) → Feld der Rack-Auswahl */
export const RACK_MERKMAL_ZU_FELD = /** @type {Record<string, string>} */ ({
  modell: 'model', breite: 'width', hoehe: 'he', tiefe: 'depth', farbe: 'color', tuer_vorne: 'doorFront', tuer_hinten: 'doorRear', tuer_teilung: 'doorStyle',
  aufstellung: 'base', kuehlung: 'cooling', schloss: 'lock',
});

/**
 * Wie sapBewertung, aber aus der gespeicherten Merkmalsbewertung eines Exportpakets (exporters.exportPacket → merkmale).
 * Seitenwände stehen dort nicht als eigenes Merkmal; sie kommen aus der Bestellnummer (Code des Merkmals „modell“).
 * @param {Array<{ merkmal: string, wert?: unknown, code?: unknown }>} merkmale
 * @returns {SapBewertung}
 */
export function sapBewertungAusMerkmalen(merkmale) {
  /** @type {Record<string, any>} */
  const s = {};
  for (const m of Array.isArray(merkmale) ? merkmale : []) {
    const feld = RACK_MERKMAL_ZU_FELD[m.merkmal];
    if (feld && m.wert !== undefined && m.wert !== null && m.wert !== '') s[feld] = m.wert;
    if (m.merkmal === 'modell') {
      const nr = materialnummerZerlegen(String(m.code ?? ''));
      if (nr) { s.sides = nr.seitenwand; s.series = 'is1'; }
    }
  }
  return sapBewertung(s);
}

/* ---------------------------------------------------------------------
   6. Kurzer SAP-Block für die Produktdefinition (definition.sap)
   --------------------------------------------------------------------- */
/**
 * @param {string} modell Grundmodell (rack.model)
 * @returns {{ status: 'vorschlag', kmat: string, klasse: string, klassenart: string, produkthierarchie: string, materialgruppe: string, variantentabelle: string, merkmale: string[] } | null}
 */
export function sapProduktangaben(modell) {
  const k = SAP_KLASSEN[modell];
  if (!k) return null;
  return { status: 'vorschlag', kmat: k.kmat.material, klasse: k.klasse.name, klassenart: k.klasse.klassenart, produkthierarchie: k.produkthierarchie,
    materialgruppe: k.materialgruppe.schluessel, variantentabelle: 'SIT_IS1_MATNR', merkmale: k.merkmale.map(m => m.sapName) };
}
