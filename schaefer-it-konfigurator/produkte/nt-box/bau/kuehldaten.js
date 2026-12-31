/* =====================================================================
   Kühldaten: technische Daten und Rechenmodelle der Kühlprodukte
   ---------------------------------------------------------------------
   Reine Rechnung ohne three.js und ohne DOM, läuft auch im Worker (Klimasimulation, Kälteauslegung).
   Jede Zahl steht als [Wert, Klasse, Beleg]. Klassen wie in masse.js: K Katalog oder Anleitung · N Norm · F Foto · A Annahme

   Kühler im Raum und im Rack
     kuehler(id, v)                 Merkmale des Produkts → Rechendaten { kw, m3h, kpa, m3hLuft, watt, ventilatoren, oeffnungen, schall, gewicht, grenzen … }
     kuehlleistung(k, betrieb)      { wasserEin, wasserAus | m3h, luftEin, drehzahl | m3hLuft } → { kw, luftAus, watt, m3h, wasserAus, m3hLuft, kpa }
     drehzahlFuer(k, betrieb)       kleinste Drehzahl, die betrieb.kw abführt
     grenzenPruefen(k, betrieb)     Liste der verletzten Betriebsgrenzen (Kühler oder Kaltwassersatz)
     vorlaufHoechstens(kws)         höchster Vorlauf, bei dem der Rücklauf die Grenze des Kaltwassersatzes einhält
   Kaltwassersätze
     kaltwassersatz(id)             '11' | '15' | '27' | '47' (mit Freikühlung), '5' … '26' (Inverter)
     kwsLeistung(kws, betrieb)      { aussen, vorlauf, ruecklauf, kw } → { kw, kwMax, watt, eer, modus: 'frei' | 'misch' | 'verdichter', kwFrei, ausserhalb, zuWarm }
     freiAb(kws, { kw, vorlauf })   Außentemperatur, ab der die freie Kühlung allein reicht
     jahresenergie({ kw, kws, vorlauf, ort })  Strom im Jahr aus der Häufigkeit der Außentemperatur (ORTE)

   Rechenweg Luft und Wasser: Der Katalog nennt je Gerät einen Nennpunkt. Von dort wird mit dem Wirkungsgrad des Wärmeübertragers
   (epsilon-NTU, Kreuzstrom) auf andere Temperaturen, Luft- und Wassermengen umgerechnet. Nur trockene Kühlung, ohne Entfeuchtung.
   Geprüft an der Tabelle der Anleitung S. 37 und am Diagramm des Datenblatts S. 6 (tests/planbar-kuehlung.test.mjs).
   ===================================================================== */
import { mass } from './masse.js';

const KAT = 'Cooling-Katalog';
const CW = 'Bedienungsanleitung SideCooler CW (2022)';
const DXA = 'Bedienungsanleitung SideCooler DX (2022)';
const CW60 = 'Bedienungsanleitung SideCooler CW 60 kW (11/2023)';
const WUE = 'Produktdatenblatt SideCooler CW mit vergrößerter Wärmeübertragerfläche (2017)';
const BACK = 'Bedienungsanleitung BackCooler';
const IVU = 'Bedienungsanleitung Inside Ventilation-Unit';

/** Mehrere Werte mit gleicher Klasse und gleichem Beleg */
const reihe = (klasse, beleg, werte) => Object.fromEntries(Object.entries(werte).map(([name, wert]) => [name, [wert, klasse, beleg]]));

/* ---------- Stoffwerte und Annahmen der Rechnung ---------- */
export const RECHNUNG = {
  ...reihe('N', 'Trockene Luft bei 20 °C und 1.013 hPa: 1,2 kg/m³ × 1,006 kJ/(kg·K), umgerechnet in kW je m³/h und K', { luft: 1.2 * 1.006 / 3600 }),
  ...reihe('N', 'Wasser bei 20 °C: 998 kg/m³ × 4,184 kJ/(kg·K), umgerechnet in kWh je m³ und K', { wasser: 998 * 4.184 / 3600 }),
  ...reihe('K', `${CW} S. 36: Temperaturdifferenz zwischen Vorlauf und Zuluft 5 K. Damit liegt die Zuluft am Nennpunkt (Vorlauf 18 °C) bei 23 °C`, { annaeherung: 5 }),
  // Dieselben 5 K rechnet das Modell für BackCooler und Slot-InCooler, dort nennt keine Unterlage einen Wert (siehe ANNAEHERUNG_ANNAHME)
  ...reihe('A', 'Anteil des luftseitigen Widerstands am Wärmedurchgang im Nennpunkt, üblich für Lamellenpakete 0,7 bis 0,8', { luftAnteil: 0.75 }),
  ...reihe('A', 'Luftseitiger Wärmeübergang steigt mit Luftmenge hoch 0,6 (Lamellenpaket)', { luftHoch: 0.6 }),
  ...reihe('A', 'Wasserseitiger Wärmeübergang steigt mit Wassermenge hoch 0,8 (Rohrströmung, turbulent)', { wasserHoch: 0.8 }),
  ...reihe('K', `${CW} S. 37: aus acht Betriebspunkten folgt Druckverlust ~ Wassermenge hoch 1,8 bis 2,2`, { druckHoch: 2 }),
  ...reihe('K', `${CW} S. 37: höchster dokumentierter Druckverlust 150 kPa, darüber rechnet das Modell nicht`, { druckHoechstens: 150 }),
  ...reihe('A', 'Größte Wassermenge gegenüber dem Nennpunkt', { wasserHoechstens: 1.5 }),
  ...reihe('K', `${DXA} S. 44: 240 bis 735 W bei 900 bis 5.600 m³/h folgen auf 2 % genau 238 W + 2,83 W × (Luftmenge in 1.000 m³/h)³`, { grundlast: 238 }),
  // Kälteerzeugung
  ...reihe('A', 'Verdampfung unter dem Austritt und Verflüssigung über der Außenluft bei Volllast in K, bei Teillast anteilig kleiner', { verdampfer: 5, verfluessiger: 12 }),
  ...reihe('A', 'Verflüssigung nie unter 25 °C und mindestens 15 K über der Verdampfung (Druckregelung im Winter)', { verfluessigungMin: 25, hubMin: 15 }),
  ...reihe('A', 'Kälteleistung sinkt um 1 % je K wärmerer Außenluft und steigt um 3 % je K wärmeren Wassers', { jeAussen: 0.01, jeVorlauf: 0.03 }),
  ...reihe('A', 'Höchste Verdichterleistung gegenüber dem Nennpunkt', { verdichterMax: 1.15 }),
  ...reihe('N', 'EN 14825: Taktverlust 0,1 (Cd) unterhalb der kleinsten Regelstufe', { takt: 0.1 }),
  ...reihe('A', 'Anteil der Ventilatoren an der Nebenleistung (Rest: Pumpe und Regelung)', { ventilatorAnteil: 0.5 }),
};
const R = Object.fromEntries(Object.entries(RECHNUNG).map(([name, eintrag]) => [name, eintrag[0]]));

/* ---------- Kühler: Daten mit Beleg ---------- */
const wasserkuehler = { wasserEin: 18, wasserAus: 24 };
const GRENZEN_CW = {
  ...reihe('K', `${CW} S. 15: Vorlauf 4 bis 30 °C, Aufstellort 10 bis 35 °C, empfohlen höchstens 8 g Wasser je kg Luft`, { vorlauf: [4, 30], raum: [10, 35], feuchte: 8 }),
  ...reihe('K', `${CW} S. 36: Zuluft 20 bis 27 °C`, { zuluft: [20, 27] }),
};
const SCHALL_OFFEN = reihe('K', `${CW} S. 36: offene Ausführung, 1 m Abstand, 50 und 100 % Drehzahl`, { schallHalb: 65, schallVoll: 83 });
const SCHALL_HPC = {
  O: reihe('K', `${CW60} S. 41: offene Ausführung, 1 m Abstand, 50 und 100 % Drehzahl`, { schallHalb: 82, schallVoll: 93 }),
  C: reihe('K', `${CW60} S. 41: geschlossene Ausführung, 1 m Abstand, 50 und 100 % Drehzahl`, { schallHalb: 69, schallVoll: 76 }),
};
const SCHALL_ZU = reihe('K', `${CW} S. 36: geschlossene Ausführung, 1 m Abstand, 50 und 100 % Drehzahl`, { schallHalb: 54, schallVoll: 67 });

export const REGISTER_KUEHLER = {
  'sidecooler-enterprise': {
    2000: {
      ...reihe('K', `${KAT} S. 41`, { kw: 30, ...wasserkuehler, m3h: 4.5, kpa: 72, m3hLuft: 5000, watt: 850, ventilatoren: 5, bar: 10, anschluss: '1 1/4 Zoll', volt: 230, phasen: 1, ampere: 16 }),
      ...reihe('K', `${CW} S. 19: Gewicht mit Ventilatoren je Tiefe`, { gewicht: { 1000: 158, 1200: 168 } }),
      ...reihe('K', `${CW} S. 19: Gewicht ohne Ventilatoren je Tiefe`, { gewichtOhne: { 1000: 145, 1200: 155 } }),
    },
    2200: {
      ...reihe('K', `${KAT} S. 41`, { kw: 40, ...wasserkuehler, m3h: 5.8, kpa: 92, m3hLuft: 6000, watt: 1020, ventilatoren: 6, bar: 10, anschluss: '1 1/4 Zoll', volt: 230, phasen: 1, ampere: 16 }),
      ...reihe('K', `${CW} S. 19: Gewicht mit Ventilatoren je Tiefe`, { gewicht: { 1000: 175, 1200: 182 } }),
      ...reihe('K', `${CW} S. 19: Gewicht ohne Ventilatoren je Tiefe`, { gewichtOhne: { 1000: 160, 1200: 167 } }),
    },
    alle: {
      ...reihe('K', `${CW} S. 36`, { wattVentilator: 170, ampereVentilator: 1.4 }),
      ...GRENZEN_CW,
    },
  },
  'sidecooler-hpc': {
    2200: {
      ...reihe('K', `${KAT} S. 45`, { kw: 60, ...wasserkuehler, m3h: 8.5, kpa: 96, m3hLuft: 8000, watt: 2650, ventilatoren: 5, bar: 6, anschluss: '1 1/2 Zoll', volt: 230, phasen: 1, ampere: 16 }),
      ...reihe('K', `${KAT} S. 45: 210 kg bei Tiefe 1.200; ${CW60} S. 22: Tiefe 1.400 wiegt 15 kg mehr`, { gewicht: { 1200: 210, 1400: 225 } }),
      ...reihe('K', `${CW60} S. 42: Druckverlust 82 kPa bei Tiefe 1.200 und 150 kPa bei Tiefe 1.400, jeweils 8,8 m³/h`, { kpaTief: { 1400: 150 } }),
    },
    alle: {
      ...reihe('K', `${CW60} S. 16: Vorlauf 4 bis 30 °C, Aufstellort 10 bis 35 °C, empfohlen höchstens 8 g Wasser je kg Luft`, { vorlauf: [4, 30], raum: [10, 35], feuchte: 8 }),
      ...reihe('K', `${CW60} S. 41: Zuluft 20 bis 27 °C`, { zuluft: [20, 27] }),
    },
  },
  'sidecooler-dx': {
    // Nennleistung für die Rechnung: Katalog S. 49 unten, bei 35 °C außen und 35 °C Rückluft
    4.5: dxZeile(4.5, 4.5, 1400, 300, 2, [150, 160], 79, 0.89, 4.01, 1, 44, 46),
    8: dxZeile(8, 8, 2500, 300, 2, [150, 160], 79, 1.89, 8.04, 1, 47, 71),
    10: dxZeile(10, 11, 3500, 470, 3, [154, 168], 85, 2.5, 12.53, 1, 49, 121),
    15: dxZeile(15, 14, 4600, 650, 4, [160, 170], 85, 4.06, 6.49, 3, 50, 129),
    20: dxZeile(20, 22, 6200, 820, 5, [160, 170], 87, 6.21, 10, 3, 58, 129),
    25: dxZeile(28, 28, 7200, 1050, 5, [165, 175], 90, 7.26, 11.5, 3, 58, 135),
    alle: {
      ...reihe('K', `${KAT} S. 49: Regelung 40 bis 100 %, Außenluft −15 bis +43 °C, Leitung bis 50 m, Höhenunterschied bis 30 m`, { regelMin: 0.4, aussen: [-15, 43], leitung: 50, hoehenunterschied: 30 }),
      ...reihe('K', `${DXA} S. 18: Zuluft 15 bis 27 °C`, { zuluft: [15, 27] }),
      ...reihe('A', 'Verdampfung im Nennpunkt 14 °C, üblich für Rechnerraumgeräte ohne Entfeuchtung', { verdampfung: 14 }),
      ...reihe('K', `${KAT} S. 49: Luftdurchsatz bei voller Ventilatorbestückung 6.300 m³/h (H 2.000) und 7.000 m³/h (H 2.200). Die 7.200 m³/h in der Zeile Nennleistung DX 25 liegen darüber, gerechnet wird mit dem kleineren Wert`, { m3hLuftMax: { 2000: 6300, 2200: 7000 } }),
      ...reihe('K', `${KAT} S. 49: Innengerät`, { volt: 230, phasen: 1, ampere: 16 }),
    },
  },
  backcooler: {
    600: backZeile(19, 3, 19, 4000, 53),
    700: backZeile(23, 3.6, 18, 5000, 54),
    800: backZeile(30, 4.7, 29, 6000, 55),
    alle: {
      ...reihe('K', `${KAT} S. 54`, { bar: 10, anschluss: '1 1/4 Zoll', feuchte: 8 }),
      ...reihe('K', `${BACK}: Betrieb oberhalb des Taupunkts, die Server drücken die Luft durch den Wärmeübertrager`, { watt: 0, ventilatoren: 0 }),
    },
  },
  ivu: {
    ...reihe('K', `${KAT} S. 57 und ${IVU} S. 12: 4 EC-Axialventilatoren, je 1.125 m³/h bei 100 Pa`, { ventilatoren: 4, m3hLuft: 4500, watt: 570, schallVoll: 76, gewicht: 20, volt: 230, phasen: 1, ampere: 10 }),
  },
  'slot-incooler': {
    alle: {
      ...reihe('K', `${KAT} S. 35`, { kw: 7, ...wasserkuehler, m3h: 1.1, kpa: 40, m3hLuft: 1500, watt: 650, ventilatoren: 4, bar: 10, anschluss: '1 Zoll', gewicht: 85, volt: 230, phasen: 1 }),
    },
  },
  filterluefter: {
    klein: reihe('K', 'Produktdatenblatt Filterlüfter (2019): 148 × 148, freiblasend, 50 Hz', { m3hLuft: 63, watt: 19, ampere: 0.11, schallVoll: 42, umgebung: [-10, 50] }),
    gross: reihe('K', 'Produktdatenblatt Filterlüfter (2019): 250 × 250, freiblasend, 50 Hz', { m3hLuft: 250, watt: 45, ampere: 0.3, schallVoll: 52, umgebung: [-10, 50] }),
  },
};
/** SideCooler DX: Nennkühlleistung, Leistung bei 35/35 °C, Luft, Strom innen, Ventilatoren, Gewicht je Höhe, Schall, Außengerät (kW, A, Phasen, Schall, kg) */
function dxZeile(kw, kw35, m3hLuft, watt, ventilatoren, gewicht, schallVoll, aussenKw, aussenAmpere, aussenPhasen, aussenSchall, aussenGewicht) {
  return {
    ...reihe('K', `${KAT} S. 49`, { kw, m3hLuft, watt, ventilatoren, gewicht: { 2000: gewicht[0], 2200: gewicht[1] }, schallVoll }),
    ...reihe('K', `${KAT} S. 49: Kühlleistung bei Außenluft 35 °C, Rückluft 35 °C und 25 % Feuchte`, { kw35 }),
    ...reihe('K', `${KAT} S. 49: Außengerät`, { aussenKw, aussenAmpere, aussenPhasen, aussenSchall, aussenGewicht }),
  };
}
function backZeile(kw, m3h, kpa, m3hLuft, gewicht) {
  return reihe('K', `${KAT} S. 54: höchste Luftmenge`, { kw, ...wasserkuehler, m3h, kpa, m3hLuft, gewicht });
}

/* ---------- Kaltwassersätze: Daten mit Beleg ---------- */
const FREI = { ...reihe('K', `${KAT} S. 69`, { ein: 24, aus: 18, freiEin: 24, freiAussen: 4, volt: 400, phasen: 3 }), ...reihe('K', `${KAT} S. 67`, { aussen: [-20, 45], einHoechstens: 25 }), ...reihe('A', 'Außenluft zur Kühlleistung nennt der Katalog nicht, angenommen 35 °C', { aussenNenn: 35 }), ...reihe('A', 'Kleinste Regelstufe des Inverterverdichters, nicht veröffentlicht', { regelMin: 0.3 }) };
const INV = { ...reihe('K', `${KAT} S. 71: Außenluft 35 °C, Wasser 12/7 °C, ohne Glykol`, { ein: 12, aus: 7, aussenNenn: 35 }), ...reihe('K', `${KAT} S. 71`, { aussen: [-15, 45], vorlauf: [-15, 25] }), ...reihe('A', 'Ventilatoren und Regelung sind im EER enthalten und sinken mit der Last', { nebenAnteil: 0 }) };
export const REGISTER_KWS = {
  11: freiZeile('11,3 kW', 11.3, 3.62, 9.33, 6211, 1.806, 11, 74, 42, 30, 1.1, 2.1, 600),
  15: freiZeile('14,9 kW', 14.9, 4.26, 9.89, 12361, 2.364, 14, 78, 46, 60, 1.37, 2.5, 650),
  27: freiZeile('26,9 kW', 26.9, 8.64, 18, 11481, 4.247, 22, 80, 48, 60, 2.41, 4.1, 850),
  47: freiZeile('47,0 kW', 47, 14.8, 27.9, 22958, 7.474, 40, 83, 51, 160, 2.41, 4.1, 950),
  5: invZeile('Inverter 5 kW', 6, [2.1, 7.4], 5, 1.9, 8.3, 18.7, 1, 66, 35, 1, 65, 3000, 1, 148),
  8: invZeile('Inverter 8 kW', 8, [2.8, 9.8], 5, 2.7, 11.7, 19.1, 1, 68, 37, 1.4, 50, 4000, 1, 150),
  13: invZeile('Inverter 13 kW', 11, [3.9, 13], 5.2, 3.7, 5.6, 11.1, 3, 69, 38, 1.9, 49, 5500, 1, 190),
  18: invZeile('Inverter 18 kW', 15, [5.4, 18], 5.2, 5, 7.6, 11.7, 3, 70, 39, 2.6, 75, 7000, 2, 208),
  22: invZeile('Inverter 22 kW', 19, [7.6, 21], 5, 6.3, 9.6, 15.2, 3, 72, 40, 3.3, 150, 12000, 2, 281),
  26: invZeile('Inverter 26 kW', 23, [8.2, 26], 4.4, 8.5, 12.9, 16.7, 3, 74, 42, 4, 100, 13000, 2, 291),
};
function freiZeile(name, kw, kwEl, ampere, m3hLuft, m3h, freiKw, schallLeistung, schall10, puffer, nebenKw, nebenAmpere, gewicht) {
  return {
    name: [name, 'K', `${KAT} S. 69`], bauart: ['frei', 'K', `${KAT} S. 69`], ...FREI,
    ...reihe('K', `${KAT} S. 69`, { kw, kwEl, ampere, m3hLuft, m3h, freiKw, schallLeistung, schall10, puffer, gewicht }),
    ...reihe('A', `${KAT} S. 69 nennt nach dem Pufferspeicher eine zweite „Maximale Leistungsaufnahme“. Hier als Ventilatoren und Pumpe gelesen, also als Strom bei freier Kühlung`, { nebenKw, nebenAmpere }),
  };
}
function invZeile(name, kw, bereich, seer, kwEl, ampere, ampereMax, phasen, schallLeistung, schall10, m3h, kpaVerfuegbar, m3hLuft, ventilatoren, gewicht) {
  return {
    name: [name, 'K', `${KAT} S. 71`], bauart: ['inverter', 'K', `${KAT} S. 71`], ...INV,
    ...reihe('K', `${KAT} S. 71`, { kw, bereich, seer, kwEl, ampere, ampereMax, phasen, volt: phasen === 1 ? 230 : 400, schallLeistung, schall10, m3h, kpaVerfuegbar, m3hLuft, ventilatoren, gewicht, regelMin: bereich[0] / kw }),
  };
}

/* ---------- Kühler zusammenstellen ---------- */
/** Register → { Werte, belege: { Name: [Klasse, Beleg] }, annahmen: [Beleg …] } */
function auspacken(...register) {
  const eintraege = Object.assign({}, ...register);
  const werte = {};
  const belege = {};
  for (const [name, [wert, klasse, beleg]] of Object.entries(eintraege)) {
    werte[name] = wert;
    belege[name] = [klasse, beleg];
  }
  const annahmen = [...new Set(Object.values(belege).filter(([klasse]) => klasse === 'A').map(([, beleg]) => beleg))];
  return { ...werte, belege, annahmen };
}
const NAMEN = { 'sidecooler-enterprise': 'SideCooler Enterprise', 'sidecooler-hpc': 'SideCooler HPC', 'sidecooler-dx': 'SideCooler DX', backcooler: 'BackCooler', 'slot-incooler': 'Slot-InCooler', filterluefter: 'Filterlüfter' };
export const KUEHLER_IDS = Object.keys(NAMEN);

/** Lage der Ventilatormodule im SideCooler (mm, Produkt-Koordinaten): gleiche Rechnung wie in kuehler.js */
export function ventilatorLage({ hoehe = 2200, tiefe = 1200, sockel = 0, module = 5 }) {
  const profil = mass('is1', 'profil');
  const modul = mass('kuehl', 'modul');
  const rahmenH = hoehe - mass('is1', 'abzugH');
  const rahmenT = tiefe - mass('is1', 'abzugT');
  const oben = mass('is1', 'fuss') + sockel + rahmenH - profil - mass('kuehl', 'elektro') - 12;
  const vorn = rahmenT / 2 - mass('kuehl', 'ventiLage')[0];
  const plaetze = hoehe <= 2000 ? 5 : 6;
  return Array.from({ length: Math.min(module, plaetze) }, (_, i) => [0, oben - modul / 2 - i * modul, vorn]);
}
/** Öffnungen des SideCoolers für die Simulation: Rechtecke mit Mitte (mm), art 'aus' = kalte Zuluft, 'an' = warme Rückluft */
function oeffnungenSide({ hoehe, tiefe, sockel, module, bauform, blasen }) {
  const lage = ventilatorLage({ hoehe, tiefe, sockel, module });
  const modul = mass('kuehl', 'modul');
  const [fensterB, fensterH] = mass('kuehl', 'fenster');
  const schlitz = mass('kuehl', 'schlitz');
  const vorn = tiefe / 2;
  const rahmen = (tiefe - mass('is1', 'abzugT')) / 2 - mass('is1', 'profil') - 1;
  const mitte = mass('is1', 'fuss') + sockel + hoehe / 2;
  const seiten = blasen === 'links' ? ['links'] : blasen === 'rechts' ? ['rechts'] : ['links', 'rechts'];
  const x = { links: -150, rechts: 150 };
  const liste = [];
  const vornZu = 'CY'.includes(bauform);
  const hintenZu = 'CH'.includes(bauform);
  for (const [, y] of lage) {
    if (!vornZu) liste.push({ art: 'aus', seite: 'vorn', x: 0, y, z: vorn, b: 135, h: modul });
    else for (const s of seiten) liste.push({ art: 'aus', seite: s, x: x[s], y, z: rahmen - 26 - fensterB / 2, b: fensterB, h: fensterH });
  }
  if (!hintenZu) liste.push({ art: 'an', seite: 'hinten', x: 0, y: mitte, z: -vorn, b: 135, h: hoehe - 170 });
  else for (const s of seiten) liste.push({ art: 'an', seite: s, x: x[s], y: mitte, z: -rahmen + 26 + schlitz / 2, b: schlitz, h: hoehe - 350 });
  return liste;
}

/** Rechendaten eines Kühlers. id = Produkt, v = Merkmale des Produkts. blasen: 'links' | 'rechts' | 'beide' (geschlossene Bauformen) */
export function kuehler(id, v = {}) {
  if (id.startsWith('sidecooler-')) return sideKuehler(id, v);
  if (id === 'backcooler') return backKuehler(v);
  if (id === 'slot-incooler') return slotKuehler(v);
  if (id === 'filterluefter') return filterKuehler(v);
  return null;
}
function sideKuehler(id, v) {
  const dx = id === 'sidecooler-dx';
  const register = REGISTER_KUEHLER[id];
  const hoehe = Number(v.hoehe || 2200);
  const tiefe = Number(v.tiefe || 1200);
  const sockel = Number(v.sockel || 0);
  const bauform = v.bauform || 'O';
  const zeile = dx ? register[v.kw || 15] : register[hoehe] || register[2200];
  const offen = bauform === 'O';
  const schall = id === 'sidecooler-hpc' ? SCHALL_HPC[offen ? 'O' : 'C'] : offen ? SCHALL_OFFEN : SCHALL_ZU;
  const daten = auspacken(register.alle, dx ? {} : schall, zeile);
  if (dx) daten.m3hLuft = Math.min(daten.m3hLuft, daten.m3hLuftMax[hoehe] || daten.m3hLuftMax[2200]);
  if (daten.kpaTief?.[tiefe]) daten.kpa = daten.kpaTief[tiefe];
  const voll = daten.ventilatoren;
  const module = v.module === undefined || v.module === null || v.module === '' ? voll : Math.min(Number(v.module), hoehe <= 2000 ? 5 : 6);
  if (!dx && !register[hoehe]) daten.annahmen.push(`Für die Höhe ${hoehe} mm gibt es keine Katalogdaten, gerechnet wie 2.200 mm`);
  if (id === 'sidecooler-enterprise' && tiefe === 1000) daten.annahmen.push(`Katalog S. 41 nennt für Tiefe 1.000 und 1.200 mm dieselbe Leistung. Die Anleitung von 2022 nennt bei 1.000 mm nur ${hoehe <= 2000 ? 25 : 26} kW`);
  if (id === 'sidecooler-enterprise' && tiefe === 1400) daten.annahmen.push('Für Tiefe 1.400 mm gibt es keine Katalogdaten, gerechnet wie 1.200 mm');
  if (!dx && module < voll) daten.annahmen.push('Weniger Ventilatormodule: Luftmenge anteilig gerechnet');
  // Weniger Module als im Katalog: Luftmenge und Strom anteilig. DX: die Luftmenge gehört zur Leistung, mehr Module laufen nur langsamer
  const anteil = dx ? Math.min(1, module / voll) : module / voll;
  const grundlast = Math.min(R.grundlast, daten.watt);
  const gewicht = dx ? daten.gewicht[hoehe] : (module === 0 && daten.gewichtOhne?.[tiefe]) || daten.gewicht[tiefe];
  return fertig({
    ...daten,
    id,
    name: NAMEN[id],
    art: dx ? 'dx' : 'wasser',
    kwNenn: daten.kw,
    m3hLuftNenn: daten.m3hLuft,
    m3hLuft: daten.m3hLuft * anteil,
    grundlast,
    watt: grundlast + (daten.watt - grundlast) * anteil,
    module,
    ventilatorLage: ventilatorLage({ hoehe, tiefe, sockel, module }),
    bauform,
    kreis: bauform === 'C' ? 'rack' : 'raum',
    oeffnungen: oeffnungenSide({ hoehe, tiefe, sockel, module, bauform, blasen: v.blasen || 'beide' }),
    gewicht: gewicht ?? null,
  });
}
function backKuehler(v) {
  const breite = Number(v.breite || 800);
  const hoehe = Number(v.hoehe || 2000);
  const ivu = v.ivu === 'ja';
  const daten = auspacken(REGISTER_KUEHLER.backcooler.alle, REGISTER_KUEHLER.backcooler[breite]);
  const luefter = auspacken(REGISTER_KUEHLER.ivu);
  const rand = mass('kuehl', 'backRand');
  const flaeche = { x: 0, y: hoehe / 2, b: breite - 2 * rand, h: hoehe - 2 * rand };
  return fertig({
    ...daten,
    ...(ivu ? { watt: luefter.watt, ventilatoren: 4, schallVoll: luefter.schallVoll, volt: 230, phasen: 1, ampere: luefter.ampere } : {}),
    id: 'backcooler',
    name: NAMEN.backcooler,
    art: 'wasser',
    passiv: true,
    kwNenn: daten.kw,
    m3hLuftNenn: daten.m3hLuft,
    m3hLuftIvu: ivu ? luefter.m3hLuft : 0,   // die IVU hilft den Servern, sie begrenzt die Luftmenge nicht
    grundlast: 0,
    module: ivu ? 4 : 0,
    kreis: 'rack',
    oeffnungen: [{ art: 'an', seite: 'innen', z: 0, ...flaeche }, { art: 'aus', seite: 'hinten', z: -mass('kuehl', 'back'), ...flaeche }],
    gewicht: daten.gewicht + (ivu ? luefter.gewicht : 0),
  });
}
function slotKuehler(v) {
  const daten = auspacken(REGISTER_KUEHLER['slot-incooler'].alle);
  const seite = v.seite || 'rechts';
  const [breite, hoehe] = mass('kuehl', 'slot');
  const tiefe = mass('kuehl', 'slotT')[v.tiefe] || mass('kuehl', 'slotT')[1200];
  return fertig({
    ...daten,
    id: 'slot-incooler',
    name: NAMEN['slot-incooler'],
    art: 'wasser',
    kwNenn: daten.kw,
    m3hLuftNenn: daten.m3hLuft,
    grundlast: 0,
    module: daten.ventilatoren,
    kreis: 'rack',
    // Saugt hinten zur Rackmitte hin an und bläst vorn vor die 19-Zoll-Ebene aus
    oeffnungen: [{ art: 'an', seite: seite === 'rechts' ? 'links' : 'rechts', x: 0, y: hoehe / 2, z: -tiefe / 2 + 130, b: 190, h: 1400 }, { art: 'aus', seite: 'vorn', x: 0, y: hoehe / 2, z: tiefe / 2, b: breite - 18, h: 1300 }],
  });
}
function filterKuehler(v) {
  const daten = auspacken(REGISTER_KUEHLER.filterluefter[v.groesse || 'gross']);
  return fertig({ ...daten, id: 'filterluefter', name: NAMEN.filterluefter, art: 'luft', kw: 0, kwNenn: 0, m3hLuftNenn: daten.m3hLuft, grundlast: 0, module: 1, kreis: 'raum', oeffnungen: [] });
}
/** BackCooler und Slot-InCooler: Zuluft am Nennpunkt */
const ANNAEHERUNG_ANNAHME = ['A', 'Zuluft 5 K über dem Vorlauf, übernommen vom SideCooler; für dieses Gerät nicht veröffentlicht'];
/** Kennwerte des Wärmeübertragers am Nennpunkt: Wärmedurchgang UA in kW/K */
function fertig(k) {
  if (k.art === 'wasser') {
    const luft = R.luft * k.m3hLuftNenn;
    k.luftEin = k.wasserEin + R.annaeherung + k.kwNenn / luft;
    k.luftAusNenn = k.wasserEin + R.annaeherung;
    if (['backcooler', 'slot-incooler'].includes(k.id)) {
      k.belege = { ...k.belege, luftAusNenn: ANNAEHERUNG_ANNAHME };
      k.annahmen = [...k.annahmen, ANNAEHERUNG_ANNAHME[1]];
    }
    k.ua = uaAusNennpunkt(k.kwNenn, luft, R.wasser * k.m3h, k.luftEin - k.wasserEin);
    k.m3hMax = k.m3h * Math.min(R.wasserHoechstens, (R.druckHoechstens / k.kpa) ** (1 / R.druckHoch));
    k.kw = k.m3hLuft > 0 ? kuehlleistung(k, {}).kw : 0;
  }
  if (k.art === 'dx') {
    const luft = R.luft * k.m3hLuftNenn;
    k.luftEin = 35;
    k.aussenNenn = 35;
    k.ua = -Math.log(1 - k.kw35 / luft / (k.luftEin - k.verdampfung)) * luft;
  }
  return k;
}

/* ---------- Kühlleistung ---------- */
/** Wirkungsgrad eines Kreuzstrom-Wärmeübertragers, beide Ströme unvermischt (Näherungsformel aus Incropera, Grundlagen der Wärmeübertragung). ntu = UA / kleinerer Kapazitätsstrom, verhaeltnis = kleiner / großer Kapazitätsstrom */
export function wirkungsgrad(ntu, verhaeltnis) {
  if (!(ntu > 0)) return 0;
  if (verhaeltnis < 1e-6) return 1 - Math.exp(-ntu);
  return 1 - Math.exp((Math.exp(-verhaeltnis * ntu ** 0.78) - 1) * ntu ** 0.22 / verhaeltnis);
}
/** Übertragene Leistung in kW. luft und wasser: Kapazitätsströme in kW/K, abstand = Lufteintritt − Wassereintritt in K */
function uebertragen(ua, luft, wasser, abstand) {
  const klein = Math.min(luft, wasser);
  const gross = Math.max(luft, wasser);
  if (!(klein > 0)) return 0;
  return wirkungsgrad(ua / klein, klein / gross) * klein * abstand;
}
/** UA so, dass der Wärmeübertrager im Nennpunkt genau kw überträgt */
function uaAusNennpunkt(kw, luft, wasser, abstand) {
  let unten = 0;
  let oben = 200;
  for (let i = 0; i < 60; i++) {
    const mitte = (unten + oben) / 2;
    if (uebertragen(mitte, luft, wasser, abstand) < kw) unten = mitte;
    else oben = mitte;
  }
  return (unten + oben) / 2;
}
/** UA bei anderer Luft- und Wassermenge */
function uaBei(k, m3hLuft, m3h) {
  const luft = R.luftAnteil * (m3hLuft / k.m3hLuftNenn) ** -R.luftHoch;
  const wasser = (1 - R.luftAnteil) * (m3h / k.m3h) ** -R.wasserHoch;
  return k.ua / (luft + wasser);
}
const grenze = (wert, min, max) => Math.min(max, Math.max(min, wert));

/** Leistung eines Kühlers in einem Betriebspunkt.
    k         aus kuehler()
    wasserEin Vorlauf in °C (Vorgabe: Nennpunkt)
    wasserAus Rücklauf in °C: das Regelventil stellt die Wassermenge danach ein. Oder m3h: feste Wassermenge in m³/h. Ohne beides gilt die Nennmenge
    luftEin   Temperatur der angesaugten Rückluft in °C
    drehzahl  0 bis 1. m3hLuft statt drehzahl: Luftmenge aus der Simulation (nötig beim BackCooler, dort drücken die Server die Luft)
    aussen    nur DX: Außenluft in °C (Vorgabe 35), kw = angeforderte Leistung (der Verdichter regelt danach)
    Rückgabe  { kw, luftAus, watt, m3h, wasserAus, m3hLuft, kpa }, bei DX zusätzlich { wattAussen, kwMax } */
export function kuehlleistung(k, { wasserEin, wasserAus, m3h, luftEin, drehzahl = 1, m3hLuft, aussen, kw } = {}) {
  const stufe = m3hLuft === undefined ? grenze(drehzahl, 0, 1) : k.m3hLuft > 0 ? m3hLuft / k.m3hLuft : 0;
  const menge = m3hLuft === undefined ? stufe * k.m3hLuft : Math.max(0, m3hLuft);
  const zuluft = luftEin ?? k.luftEin;
  const watt = stromVentilatoren(k, stufe);
  if (k.art === 'luft') return { kw: 0, luftAus: zuluft, watt, m3h: 0, wasserAus: null, m3hLuft: menge, kpa: 0 };
  if (k.art === 'dx') return leistungDx(k, { menge, zuluft, watt, aussen, kw });
  const ein = wasserEin ?? k.wasserEin;
  const luft = R.luft * menge;
  const abstand = zuluft - ein;
  const still = { kw: 0, luftAus: zuluft, watt, m3h: 0, wasserAus: ein, m3hLuft: menge, kpa: 0 };
  if (!(luft > 0) || abstand <= 0) return still;
  // Mehr als die Nennleistung sagt kein Hersteller zu, auch wenn die Rechnung bei sehr heißer Rückluft darüber läge
  const leistung = m => Math.min(k.kwNenn, uebertragen(uaBei(k, menge, m), luft, R.wasser * m, abstand));
  let wassermenge = m3h ?? k.m3h;
  if (m3h === undefined && wasserAus !== undefined) {
    if (wasserAus <= ein || wasserAus >= zuluft) return still;
    wassermenge = wassermengeFuer(leistung, wasserAus - ein, k.m3hMax);
  }
  if (!(wassermenge > 0)) return still;
  const geliefert = leistung(wassermenge);
  return {
    kw: geliefert,
    luftAus: zuluft - geliefert / luft,
    watt,
    m3h: wassermenge,
    wasserAus: ein + geliefert / (R.wasser * wassermenge),
    m3hLuft: menge,
    kpa: k.kpa * (wassermenge / k.m3h) ** R.druckHoch,
  };
}
/** Wassermenge, bei der das Wasser sich genau um spreizung K erwärmt; höchstens die zulässige Menge */
function wassermengeFuer(leistung, spreizung, hoechstens) {
  if (leistung(hoechstens) >= R.wasser * hoechstens * spreizung) return hoechstens;
  let unten = 1e-4;
  let oben = hoechstens;
  for (let i = 0; i < 40; i++) {
    const mitte = (unten + oben) / 2;
    if (leistung(mitte) > R.wasser * mitte * spreizung) unten = mitte;
    else oben = mitte;
  }
  return (unten + oben) / 2;
}
/** Strom der Ventilatoren und der Steuerung in W: Grundlast + Rest × Drehzahl³ (Ähnlichkeitsgesetz, an der Tabelle der DX-Anleitung geprüft) */
export function stromVentilatoren(k, drehzahl) {
  if (!k.watt) return 0;
  return k.grundlast + (k.watt - k.grundlast) * grenze(drehzahl, 0, 1) ** 3;
}
/** SideCooler DX: Verdampfer (epsilon-NTU) und Verdichter im Gleichgewicht, darunter Leistungsregelung 40 bis 100 %, noch tiefer Taktbetrieb */
function leistungDx(k, { menge, zuluft, watt, aussen = k.aussenNenn, kw }) {
  const luft = R.luft * menge;
  const still = { kw: 0, luftAus: zuluft, watt, m3h: 0, wasserAus: null, m3hLuft: menge, kpa: 0, wattAussen: 0, kwMax: 0 };
  if (!(luft > 0)) return still;
  const ua = k.ua * (menge / k.m3hLuftNenn) ** R.luftHoch;
  const verdampfer = wirkungsgrad(ua / luft, 0) * luft;
  const nenn = k.kw35 * (1 - R.jeAussen * (aussen - k.aussenNenn));
  // verdampfer · (Luft − Tv) = nenn · (1 + jeVorlauf · (Tv − Tv im Nennpunkt)), nach Tv aufgelöst
  const tv = (verdampfer * zuluft - nenn * (1 - R.jeVorlauf * k.verdampfung)) / (verdampfer + nenn * R.jeVorlauf);
  const kwMax = Math.max(0, Math.min(k.kw35 * R.verdichterMax, verdampfer * (zuluft - tv)));
  const geliefert = kw === undefined ? kwMax : grenze(kw, 0, kwMax);
  if (!(geliefert > 0)) return { ...still, kwMax };
  const last = geliefert / k.kw35;
  const eer = k.kw35 / k.aussenKw * carnotVerhaeltnis({ verdampfung: tv, verdampfungNenn: k.verdampfung, aussen, aussenNenn: k.aussenNenn, last: Math.max(last, k.regelMin) });
  return { kw: geliefert, luftAus: zuluft - geliefert / luft, watt, m3h: 0, wasserAus: null, m3hLuft: menge, kpa: 0, wattAussen: geliefert / eer * 1000 * taktFaktor(last / k.regelMin), kwMax };
}
/** Arbeitszahl gegenüber dem Nennpunkt nach Carnot, Temperaturabstände der Wärmeübertrager anteilig zur Last */
function carnotVerhaeltnis({ verdampfung, verdampfungNenn, aussen, aussenNenn, last }) {
  const zahl = (kalt, warm) => (kalt + 273.15) / Math.max(R.hubMin, warm - kalt);
  const warm = Math.max(R.verfluessigungMin, aussen + R.verfluessiger * last);
  return zahl(verdampfung, warm) / zahl(verdampfungNenn, aussenNenn + R.verfluessiger);
}
/** Mehrverbrauch durch Takten, wenn die Last unter der kleinsten Regelstufe liegt (anteil = Last / Regelstufe) */
const taktFaktor = anteil => (anteil >= 1 ? 1 : (1 - R.takt) + R.takt / Math.max(anteil, 0.05));

/** Kleinste Drehzahl (0 bis 1), mit der der Kühler betrieb.kw abführt. passt = false, wenn auch volle Drehzahl nicht reicht */
export function drehzahlFuer(k, betrieb) {
  const { kw, ...rest } = betrieb;
  const voll = kuehlleistung(k, { ...rest, drehzahl: 1 });
  if (voll.kw < kw) return { drehzahl: 1, passt: false, ...voll };
  let unten = 0;
  let oben = 1;
  for (let i = 0; i < 30; i++) {
    const mitte = (unten + oben) / 2;
    if (kuehlleistung(k, { ...rest, drehzahl: mitte }).kw < kw) unten = mitte;
    else oben = mitte;
  }
  return { drehzahl: oben, passt: true, ...kuehlleistung(k, { ...rest, drehzahl: oben }) };
}
/** Schalldruck in dB(A) bei einer Drehzahl. Zwei Messpunkte der Anleitung (50 und 100 %), sonst Ähnlichkeitsgesetz 50 · lg(n) */
export function schall(k, drehzahl = 1) {
  if (!k.schallVoll || !(drehzahl > 0)) return null;
  const steigung = k.schallHalb ? (k.schallVoll - k.schallHalb) / Math.log10(2) : 50;
  return k.schallVoll + steigung * Math.log10(grenze(drehzahl, 0.2, 1));
}
/** Taupunkt in °C zu einer Feuchte in g Wasser je kg trockener Luft (Magnus-Formel, 1.013 hPa) */
export function taupunkt(gKg) {
  const druck = 1013.25 * gKg / (621.98 + gKg);
  const l = Math.log(druck / 6.112);
  return 243.12 * l / (17.62 - l);
}
/** Verletzte Betriebsgrenzen als kurze Sätze; leer = alles in Ordnung */
export function grenzenPruefen(k, { wasserEin, luftAus, raum, feuchte, aussen, ruecklauf } = {}) {
  const liste = [];
  const pruefen = (name, wert, bereich) => {
    if (wert === undefined || wert === null || !bereich) return;
    if (wert < bereich[0] || wert > bereich[1]) liste.push(`${name} ${zahl(wert)} °C, zulässig sind ${bereich[0]} bis ${bereich[1]} °C.`);
  };
  pruefen('Vorlauf', wasserEin, k.vorlauf);
  pruefen('Zuluft', luftAus, k.zuluft);
  pruefen('Raumluft', raum, k.raum);
  pruefen('Außenluft', aussen, k.aussen);
  if (ruecklauf !== undefined && k.einHoechstens && ruecklauf > k.einHoechstens + 1e-9) liste.push(`Rücklauf ${zahl(ruecklauf)} °C, der Kaltwassersatz nimmt höchstens ${k.einHoechstens} °C an.`);
  if (feuchte !== undefined && k.feuchte && feuchte > k.feuchte) liste.push(`Luftfeuchte ${zahl(feuchte)} g/kg, zulässig sind höchstens ${k.feuchte} g/kg.`);
  if (feuchte !== undefined && wasserEin !== undefined && wasserEin < taupunkt(feuchte)) liste.push(`Vorlauf liegt unter dem Taupunkt von ${zahl(taupunkt(feuchte))} °C, es fällt Kondensat an.`);
  return liste;
}
const zahl = wert => (Math.round(wert * 10) / 10).toLocaleString('de-DE');

/* ---------- Kaltwassersätze ---------- */
/** Rechendaten eines Kaltwassersatzes, id wie im Produkt (kw oder kwi) */
export function kaltwassersatz(id) {
  const zeile = REGISTER_KWS[id];
  if (!zeile) return null;
  const k = { id: String(id), ...auspacken(zeile) };
  if (k.bauart === 'inverter') k.nebenKw = k.kwEl * k.nebenAnteil;
  k.eer = k.kw / k.kwEl;
  k.verdichterEer = k.kw / (k.kwEl - k.nebenKw);
  // Freie Kühlung: Leistung je K zwischen warmem Rücklauf und Außenluft
  k.freiJeK = k.freiKw ? k.freiKw / (k.freiEin - k.freiAussen) : 0;
  return k;
}
const alsKws = kws => (typeof kws === 'object' ? kws : kaltwassersatz(kws));

/** Größte Verdichterleistung in kW bei Außenluft und Vorlauf */
export function verdichterMax(kws, { aussen, vorlauf }) {
  const k = alsKws(kws);
  const hoechstens = k.bereich ? k.bereich[1] : k.kw * R.verdichterMax;
  return grenze(k.kw * (1 - R.jeAussen * (aussen - k.aussenNenn)) * (1 + R.jeVorlauf * (vorlauf - k.aus)), 0, hoechstens);
}
/** Leistung der freien Kühlung in kW (0 ohne Freikühlung oder bei zu warmer Außenluft) */
export const freieKuehlung = (kws, { aussen, ruecklauf }) => Math.max(0, alsKws(kws).freiJeK * (ruecklauf - aussen));

/** Ein Kaltwassersatz in einem Betriebspunkt.
    aussen = Außenluft, vorlauf = Wasser zum Kühler, ruecklauf = Wasser vom Kühler (Vorgabe vorlauf + 6 K), kw = Kältebedarf an diesem Gerät (ohne: Volllast)
    Zuerst freie Kühlung, der Rest über den Verdichter (Mischbetrieb: Annahme, im Katalog nicht beschrieben) */
export function kwsLeistung(kws, { aussen, vorlauf, ruecklauf, kw }) {
  const k = alsKws(kws);
  const kalt = vorlauf ?? k.aus;
  const warm = ruecklauf ?? kalt + 6;
  const frei = freieKuehlung(k, { aussen, ruecklauf: warm });
  const verdichter = verdichterMax(k, { aussen, vorlauf: kalt });
  const kwMax = Math.max(frei, verdichter);
  const bedarf = kw === undefined ? kwMax : grenze(kw, 0, kwMax);
  const zuWarm = !!k.einHoechstens && warm > k.einHoechstens + 1e-9;
  const ausserhalb = aussen < k.aussen[0] || aussen > k.aussen[1];
  if (!(bedarf > 0)) return { kw: 0, kwMax, watt: 0, eer: 0, modus: 'aus', kwFrei: 0, kwVerdichter: 0, ausserhalb, zuWarm };
  const kwFrei = Math.min(frei, bedarf);
  const kwVerdichter = bedarf - kwFrei;
  // Nebenleistung: Pumpe läuft durch, Ventilatoren nach Luftbedarf (dritte Potenz)
  const luftstufe = kwVerdichter > 0 ? 1 : kwFrei / frei;
  const neben = k.nebenKw * (1 - R.ventilatorAnteil + R.ventilatorAnteil * luftstufe ** 3);
  let strom = neben;
  if (kwVerdichter > 1e-9) {
    const last = kwVerdichter / k.kw;
    const x = Math.max(last, k.regelMin);
    const verhaeltnis = carnotVerhaeltnis({ verdampfung: kalt - R.verdampfer * x, verdampfungNenn: k.aus - R.verdampfer, aussen, aussenNenn: k.aussenNenn, last: x });
    strom += kwVerdichter / (k.verdichterEer * verhaeltnis) * taktFaktor(last / k.regelMin);
  }
  const modus = kwVerdichter > 1e-9 ? (kwFrei > 0 ? 'misch' : 'verdichter') : 'frei';
  return { kw: bedarf, kwMax, watt: strom * 1000, eer: bedarf / strom, modus, kwFrei, kwVerdichter, ausserhalb, zuWarm };
}
/** Höchster Vorlauf in °C, bei dem der Rücklauf die Grenze des Kaltwassersatzes noch einhält (Geräte mit freier Kühlung: 25 °C, Cooling-Katalog S. 67); null ohne Grenze */
export function vorlaufHoechstens(kws, spreizung = 6) {
  const k = alsKws(kws);
  return k.einHoechstens ? k.einHoechstens - spreizung : null;
}
/** Außentemperatur in °C, bei der die freie Kühlung die ganze Last gerade noch allein deckt; null ohne Freikühlung. kw = Last je Gerät */
export function freiAb(kws, { kw, vorlauf, ruecklauf } = {}) {
  const k = alsKws(kws);
  if (!k.freiJeK) return null;
  const warm = ruecklauf ?? (vorlauf ?? k.aus) + 6;
  return warm - (kw ?? k.kw) / k.freiJeK;
}
/** SEER eines Inverter-Kaltwassersatzes nach der europäischen Kühlsaison (Verordnung (EU) 2016/2281, Tabelle 27), Wasser 12/7 °C. Dient nur zur Prüfung des Teillastmodells */
export function seer(kws) {
  const k = alsKws(kws);
  let kaelte = 0;
  let strom = 0;
  KUEHLSAISON.forEach((stunden, i) => {
    const aussen = 17 + i;
    const bedarf = k.kw * (aussen - 16) / (35 - 16);
    const p = kwsLeistung(k, { aussen, vorlauf: 7, ruecklauf: 12, kw: bedarf });
    kaelte += stunden * p.kw;
    strom += stunden * p.watt / 1000;
  });
  return kaelte / strom;
}
const KUEHLSAISON = [205, 227, 225, 225, 216, 215, 218, 197, 178, 158, 137, 109, 88, 63, 39, 31, 24, 17, 13, 9, 4, 3, 1, 0];

/* ---------- Jahresrechnung ---------- */
/** Strom der Kälteerzeugung in einem Jahr bei gleichbleibender Last.
    kw       Kältebedarf in kW (Dauerlast der IT mit Zuschlägen)
    kws      Größe des Kaltwassersatzes ('11' … '26') oder Objekt aus kaltwassersatz()
    anzahl   laufende Geräte, Vorgabe: so viele, dass sie den Bedarf am heißesten Tag decken. Die Last verteilt sich gleichmäßig
    vorlauf, ruecklauf  Wassertemperaturen in °C · ort: Schlüssel aus ORTE · nebenWatt: Ventilatoren der Kühler in W (laufen das ganze Jahr)
    Rückgabe { kwh, kwhVerdichterbetrieb, kwhFreiBetrieb, kwhNeben, waerme, eer, stundenFrei, stundenMisch, stundenVerdichter, freiAb, anzahl, fehltKwh, fehltStunden, anteilFrei, klassen } */
export function jahresenergie({ kw, kws, vorlauf = 18, ruecklauf = vorlauf + 6, ort = 'deutschland', anzahl, nebenWatt = 0 }) {
  const k = alsKws(kws);
  const klima = ORTE[ort];
  if (!k || !klima) throw new Error(`Unbekannt: ${k ? `Ort ${ort}` : `Kaltwassersatz ${kws}`}`);
  const heiss = klima.ab + klima.stunden.length - 1;
  const geraete = anzahl ?? Math.max(1, Math.ceil(kw / verdichterMax(k, { aussen: heiss, vorlauf }) - 1e-9));
  const jeGeraet = kw / geraete;
  const summe = { kwhFreiBetrieb: 0, kwhVerdichterbetrieb: 0, waerme: 0, waermeFrei: 0, stundenFrei: 0, stundenMisch: 0, stundenVerdichter: 0, fehltKwh: 0, fehltStunden: 0 };
  const klassen = klima.stunden.map((stunden, i) => {
    const aussen = klima.ab + i;
    const p = kwsLeistung(k, { aussen, vorlauf, ruecklauf, kw: jeGeraet });
    const kwh = p.watt / 1000 * geraete * stunden;
    const fehlt = jeGeraet - p.kw;
    summe.waerme += p.kw * geraete * stunden;
    summe.waermeFrei += p.kwFrei * geraete * stunden;
    if (p.modus === 'frei') {
      summe.stundenFrei += stunden;
      summe.kwhFreiBetrieb += kwh;
    } else {
      summe[p.modus === 'misch' ? 'stundenMisch' : 'stundenVerdichter'] += stunden;
      summe.kwhVerdichterbetrieb += kwh;
    }
    if (fehlt > 1e-6) {
      summe.fehltKwh += fehlt * geraete * stunden;
      summe.fehltStunden += stunden;
    }
    return { aussen, stunden, modus: p.modus, kwh };
  });
  const kwhNeben = nebenWatt / 1000 * STUNDEN;
  const kaelte = summe.kwhFreiBetrieb + summe.kwhVerdichterbetrieb;
  return {
    kwh: kaelte + kwhNeben,
    kwhKaelteerzeugung: kaelte,
    zuWarm: !!k.einHoechstens && ruecklauf > k.einHoechstens + 1e-9,
    kwhNeben,
    ...summe,
    eer: kaelte > 0 ? summe.waerme / kaelte : 0,
    anteilFrei: summe.waerme > 0 ? summe.waermeFrei / summe.waerme : 0,
    freiAb: freiAb(k, { kw: jeGeraet, vorlauf, ruecklauf }),
    anzahl: geraete,
    ort: klima.name,
    klassen,
  };
}

/* ---------- Häufigkeit der Außentemperatur ---------- */
export const STUNDEN = 8760;
export const KLIMA_QUELLE = 'Deutscher Wetterdienst, Climate Data Center: stündliche Stationsmessungen der Lufttemperatur 2006 bis 2025 (opendata.dwd.de), eigene Auszählung in Klassen von 1 K, auf 8.760 Stunden im Jahr umgerechnet';
/** stunden[i] = Stunden im Jahr mit einer Außentemperatur von ab + i °C (± 0,5 K); mittel = Jahresmittel */
export const ORTE = {
  hamburg: {
    name: 'Hamburg',
    station: 'Hamburg-Fuhlsbüttel (01975)',
    mittel: 10.17,
    ab: -14,
    stunden: [
      1, 2, 3, 5, 6, 10, 15, 22, 28, 44, 61, 82, 121, 159, 195, 269, 279, 337, 359, 417,
      442, 461, 438, 418, 400, 402, 404, 395, 415, 401, 373, 341, 296, 250, 214, 164, 129, 104, 80, 60,
      46, 33, 28, 18, 13, 9, 5, 3, 2, 0, 1,
    ],
  },
  hannover: {
    name: 'Hannover',
    station: 'Hannover (02014)',
    mittel: 10.52,
    ab: -16,
    stunden: [
      1, 1, 2, 2, 3, 6, 9, 13, 17, 25, 32, 45, 63, 85, 115, 153, 195, 236, 266, 320,
      357, 395, 406, 431, 428, 411, 407, 399, 401, 393, 399, 385, 364, 344, 306, 261, 228, 186, 153, 129,
      101, 79, 57, 46, 33, 23, 18, 13, 8, 6, 2, 2,
    ],
  },
  berlin: {
    name: 'Berlin und Potsdam',
    station: 'Potsdam (03987)',
    mittel: 10.42,
    ab: -18,
    stunden: [
      1, 1, 1, 2, 3, 5, 7, 9, 12, 18, 24, 31, 40, 53, 75, 104, 144, 194, 273, 287,
      294, 321, 357, 384, 389, 372, 367, 368, 360, 348, 344, 346, 351, 359, 345, 326, 296, 276, 228, 206,
      170, 148, 119, 97, 79, 61, 46, 36, 28, 20, 13, 9, 6, 4, 2, 1,
    ],
  },
  essen: {
    name: 'Ruhrgebiet',
    station: 'Essen-Bredeney (01303)',
    mittel: 11.01,
    ab: -13,
    stunden: [
      1, 1, 2, 3, 4, 7, 10, 15, 29, 45, 62, 81, 114, 185, 221, 265, 302, 348, 375, 398,
      441, 451, 436, 413, 411, 422, 419, 423, 415, 411, 370, 321, 280, 234, 192, 158, 128, 101, 75, 56,
      40, 31, 21, 15, 11, 8, 5, 2, 1, 1,
    ],
  },
  koeln: {
    name: 'Köln und Bonn',
    station: 'Köln/Bonn (02667)',
    mittel: 11.19,
    ab: -15,
    stunden: [
      1, 1, 1, 2, 3, 4, 6, 9, 14, 22, 31, 43, 64, 94, 123, 179, 219, 257, 297, 335,
      371, 392, 411, 427, 437, 431, 410, 413, 405, 404, 398, 376, 359, 326, 277, 237, 197, 173, 147, 114,
      92, 70, 53, 40, 29, 20, 16, 11, 9, 5, 3, 1, 1,
    ],
  },
  leipzig: {
    name: 'Leipzig und Halle',
    station: 'Leipzig/Halle (02932)',
    mittel: 10.47,
    ab: -20,
    stunden: [
      1, 1, 1, 1, 2, 3, 5, 5, 7, 10, 14, 17, 19, 31, 40, 62, 72, 102, 132, 183,
      253, 272, 300, 324, 349, 377, 377, 373, 378, 368, 378, 365, 352, 351, 349, 368, 345, 333, 294, 268,
      235, 205, 176, 147, 118, 96, 80, 59, 48, 36, 26, 17, 14, 9, 6, 3, 2, 1,
    ],
  },
  frankfurt: {
    name: 'Frankfurt am Main',
    station: 'Frankfurt/Main (01420)',
    mittel: 11.49,
    ab: -15,
    stunden: [
      1, 2, 2, 3, 3, 3, 5, 8, 14, 25, 34, 49, 77, 115, 153, 197, 244, 264, 301, 335,
      359, 379, 391, 389, 390, 377, 370, 359, 362, 353, 358, 370, 340, 322, 293, 265, 224, 194, 166, 143,
      123, 100, 80, 61, 47, 34, 25, 17, 13, 9, 6, 3, 2, 1,
    ],
  },
  nuernberg: {
    name: 'Nürnberg',
    station: 'Nürnberg (03668)',
    mittel: 10.21,
    ab: -19,
    stunden: [
      1, 0, 1, 2, 2, 3, 4, 6, 7, 11, 13, 20, 29, 42, 63, 84, 116, 160, 214, 275,
      320, 337, 351, 351, 366, 361, 378, 368, 354, 345, 346, 352, 349, 348, 344, 323, 309, 285, 246, 219,
      190, 167, 145, 122, 100, 82, 69, 53, 38, 29, 21, 14, 11, 7, 4, 2, 1,
    ],
  },
  stuttgart: {
    name: 'Stuttgart',
    station: 'Stuttgart-Echterdingen (04931)',
    mittel: 10.39,
    ab: -15,
    stunden: [
      1, 3, 4, 5, 6, 9, 13, 20, 22, 36, 53, 82, 113, 151, 197, 255, 299, 323, 342, 346,
      352, 374, 376, 362, 375, 353, 363, 366, 367, 372, 365, 337, 318, 304, 261, 225, 189, 165, 145, 119,
      102, 79, 60, 46, 35, 24, 18, 12, 8, 5, 2, 1,
    ],
  },
  muenchen: {
    name: 'München',
    station: 'München-Flughafen (01262)',
    mittel: 9.58,
    ab: -20,
    stunden: [
      1, 0, 1, 2, 3, 4, 5, 7, 8, 12, 17, 19, 23, 33, 55, 81, 109, 154, 197, 263,
      309, 341, 329, 350, 343, 344, 349, 350, 349, 346, 335, 349, 354, 365, 351, 342, 319, 305, 266, 226,
      203, 178, 153, 132, 113, 95, 77, 59, 45, 33, 23, 15, 9, 5, 3, 1,
    ],
  },
};
/** Mittel der zehn Stationen, jede gleich gewichtet */
ORTE.deutschland = (() => {
  const orte = Object.values(ORTE);
  const ab = Math.min(...orte.map(o => o.ab));
  const bis = Math.max(...orte.map(o => o.ab + o.stunden.length - 1));
  const stunden = Array.from({ length: bis - ab + 1 }, (_, i) => orte.reduce((summe, o) => summe + (o.stunden[ab + i - o.ab] || 0), 0) / orte.length);
  return { name: 'Deutschland, Mittel', station: `Mittel aus ${orte.length} Stationen`, mittel: Math.round(orte.reduce((summe, o) => summe + o.mittel, 0) / orte.length * 100) / 100, ab, stunden };
})();
/** Ort mit dem Jahresmittel, das der gegebenen Temperatur am nächsten kommt */
export const ortZuMittel = temperatur => Object.keys(ORTE).reduce((a, b) => (Math.abs(ORTE[b].mittel - temperatur) < Math.abs(ORTE[a].mittel - temperatur) ? b : a));
