/* =====================================================================
   Werte für Strom, Leitungen und Trassen, jeder mit Beleg (docs/recherche/NORMEN-UND-RECHENWERTE.md)
   ---------------------------------------------------------------------
   Klassen: N Norm oder Gesetz · K Katalog · C eigene Rechnung · A Annahme
   ===================================================================== */
const zwischen = (tabelle, x) => {
  if (x <= tabelle[0][0]) return tabelle[0][1];
  for (let i = 1; i < tabelle.length; i++) {
    const [x0, y0] = tabelle[i - 1];
    const [x1, y1] = tabelle[i];
    if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return tabelle.at(-1)[1];
};

/** N: Belastbarkeit in A, Kupfer, PVC 70 °C, drei belastete Adern, 30 °C. Nach DIN VDE 0298-4 über ABB 2CDC401002D0102 */
export const BELASTBARKEIT = {
  B2: { 1.5: 15, 2.5: 20, 4: 27, 6: 34, 10: 46, 16: 62, 25: 80, 35: 99, 50: 118, 70: 149 },
  C: { 1.5: 17.5, 2.5: 24, 4: 32, 6: 41, 10: 57, 16: 76, 25: 96, 35: 119, 50: 144, 70: 184 },
  E: { 1.5: 18.5, 2.5: 25, 4: 34, 6: 43, 10: 60, 16: 80, 25: 101, 35: 126, 50: 153, 70: 196 },
};
export const QUERSCHNITTE = Object.keys(BELASTBARKEIT.E).map(Number).sort((a, b) => a - b);
/** N: Umrechnung für die Umgebungstemperatur */
export const faktorTemperatur = grad => zwischen([[20, 1.12], [25, 1.06], [30, 1], [35, 0.94], [40, 0.87], [45, 0.79], [50, 0.71]], grad);
/** N: Umrechnung für mehrere Kabel nebeneinander in einer gelochten Rinne; über neun Kabel bleibt es bei 0,73 (A) */
export const faktorHaeufung = kabel => zwischen([[1, 1], [2, 0.88], [3, 0.82], [4, 0.79], [6, 0.76], [9, 0.73]], kabel);
/** N: Leitfähigkeit Kupfer in m/(Ω mm²) */
export const KAPPA = 56;
/** A: Grenze für den Spannungsfall von der Hauptverteilung bis zum Schrank, üblicher Planungswert */
export const SPANNUNGSFALL_MAX = 3;
/** Übliche Nennströme von Leitungsschutzschaltern (bis 63 A) und Sicherungen gG */
export const NENNSTROEME = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600];
/** N: gG zu gG ist ab dieser Abstufung selektiv (Siemens Technikfibel Sicherungssysteme) */
export const SELEKTIV = 1.6;
/** A: ab dieser Schieflast gibt es einen Hinweis (%) */
export const SCHIEFLAST_MAX = 20;
/** A: Leistung eines Leistungsmoduls der modularen USV (Gerät „uv“) in kW */
export const USV_MODUL_KW = 25;
/** Batterien: ub Blei, ul Lithium. kwh je Modul; nutzbar = Anteil, der bei schneller Entladung ankommt; alt = Alterung bis 80 % */
export const BATTERIEN = {
  ub: { name: 'Blei', kwh: 2, nutzbar: 0.55, beleg: 'Annahme: 62 kg je Modul bei etwa 33 Wh je kg. Blei gibt bei schneller Entladung nur einen Teil ab, es gilt die Tabelle des Herstellers' },
  ul: { name: 'Lithium', kwh: 5, nutzbar: 0.9, beleg: 'Gerätedaten: 48 V, 100 Ah. Nutzbarer Anteil 90 % ist eine Annahme' },
};
export const ALTERUNG = 1.25;
/** C: Richtwert für den Wirkungsgrad einer Doppelwandler-USV, Mindestwert nach ENERGY STAR. kw = Leistung der USV */
export const usvRichtwert = kw => { const watt = Math.max(1500, kw * 1000); return watt <= 10000 ? 0.0145 * Math.log(watt) + 0.8 : 0.0058 * Math.log(watt) + 0.886; };
/** A: Verluste in Leitungen und PDUs als Anteil der IT-Leistung */
export const VERTEILVERLUST = 0.005;

/** N: Nutzquerschnitt von Kabelrinnen in mm² (OBO Leitfaden Kabeltragsysteme) bei 60 und 110 mm Höhe, dazwischen gerade Linie (C) */
const RINNEN = { 60: [[100, 5800], [200, 11800], [300, 17800], [400, 23800], [500, 29800]], 110: [[100, 10800], [200, 21800], [300, 32800], [400, 43800], [500, 54800]] };
export const nutzquerschnitt = (breite, hoehe) => {
  const [a, b] = [zwischen(RINNEN[60], breite), zwischen(RINNEN[110], breite)];
  return Math.round(a + (b - a) * (Math.min(110, Math.max(60, hoehe)) - 60) / 50);
};
/** N: 30 % Reserve in der Rinne (OBO) */
export const TRASSE_VOLL = 0.7;
/** Außendurchmesser der Zuleitungen in mm: 13 und 17 mm wie im 3D-Modell, die übrigen Annahme */
export const LEITUNG_D = a => zwischen([[1.5, 11], [2.5, 13], [4, 15], [6, 17], [10, 21], [16, 25], [25, 31], [35, 35], [50, 40], [70, 46]], a);

/** Quellen für die Anzeige: Kürzel → [Titel, Adresse] */
export const QUELLEN = {
  iz: ['ABB: Verlegearten und Strombelastbarkeit nach DIN VDE 0298-4', 'https://mikrocontroller.net/attachment/147171/2CDC401002D0102.pdf'],
  dimension: ['ABB ElektroSpicker 16: Kabel- und Leitungsdimensionierung', 'https://library.e.abb.com/public/6983e9b09999403e8fc73a64422e87cd/9AKK107991A7511_Rev_C_16_Kabel_und_Leitungsdimensionierung_DE_ElektroSpicker_032021.pdf'],
  sicherung: ['Siemens: Technikfibel Sicherungssysteme', 'https://cache.industry.siemens.com/dl/files/303/109482303/att_866615/v1/Sicherungssysteme_TechnikFibel_DE_201601250853045758.pdf'],
  trasse: ['OBO Bettermann: Leitfaden Kabeltragsysteme', 'https://www.obo.ch/out/media/Leitfaden%20Kabeltragsysteme.pdf'],
  usv: ['ENERGY STAR: Kriterien für USV-Anlagen', 'https://www.energystar.gov/products/uninterruptible_power_supplies/key_product_criteria'],
  enefg: ['Energieeffizienzgesetz, geltende Fassung', 'https://www.gesetze-im-internet.de/enefg/BJNR1350B0023.html'],
  novelle: ['Bundesrat, Drucksache 733/26 (Beschluss vom 10.12.2026)', 'https://www.bundesrat.de/SharedDocs/drucksachen/2026/0701-0800/733-26.pdf'],
  co2: ['Umweltbundesamt: Strommix Deutschland, Climate Change 16/2026', 'https://www.umweltbundesamt.de/system/files/medien/11850/publikationen/2026-03/16_2026_CC.pdf'],
  strompreis: ['Destatis: Strompreise für Nicht-Haushalte, September 2026', 'https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/09/PD26_345_61243.html'],
};
