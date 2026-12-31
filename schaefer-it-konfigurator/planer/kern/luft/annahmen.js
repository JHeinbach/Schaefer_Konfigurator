/* =====================================================================
   Annahmen der Klimasimulation: jeder Wert als [Wert, Klasse, Beleg]
   ---------------------------------------------------------------------
   Klassen: K Katalog · N Norm · A Annahme oder Wert aus der Literatur. Nummern in eckigen Klammern: docs/recherche/NORMEN-UND-RECHENWERTE.md
   ANNAHME.<name> liefert nur den Wert, REGISTER_KLIMA alles für die Anzeige und docs/SIMULATION.md
   ===================================================================== */
export const REGISTER_KLIMA = {
  zuschlag: [1.1, 'A', 'Regelung der Kühler: 10 % mehr Luft als die IT-Geräte ansaugen (Messwerte zur Undichtheit der Einhausung [43])'],
  drehzahlMin: [0.3, 'A', 'Kleinste Drehzahl der Kühlerlüfter'],
  druckGeraet: [50, 'A', 'Höchster Druck der Gerätelüfter in Pa, bei halber Luftmenge'],
  druckKuehler: [150, 'A', 'Höchster Druck der Kühlerlüfter in Pa'],
  luftMin: [0.4, 'A', 'Gerätelüfter fördern auch ohne Last 40 % ihrer Luftmenge, dazwischen linear'],
  frontraum: [0.115, 'A', 'Abstand Tür bis 19-Zoll-Ebene in m'],
  geraetetiefe: [0.7, 'A', 'Mittlere Tiefe der Geräte in m'],
  leckOffen: [0.45 * 0.04445, 'N', 'Offene Höheneinheit: 450 × 44,45 mm (EIA-310), Strömung mit Druckverlustbeiwert 1,5'],
  leckZeta: [1.5, 'A', 'Druckverlustbeiwert einer offenen Höheneinheit'],
  leckDicht: [0.019, 'A', 'Restliche Spaltfläche je Schrank mit Schottung in m², aus [43]: 54 bis 62 % weniger als ohne'],
  leckUeblich: [0.048, 'A', 'Restliche Spaltfläche je Schrank ohne Schottung in m², aus [43]: 20 % der Luft bei 12 kW'],
  leckEinhausung: [0.1, 'A', 'Undichtheit der Einhausung: 10 % der Gangluft bei 6,2 Pa [43]'],
  leckEinhausungPa: [6.2, 'A', 'Bezugsdruck zur Undichtheit der Einhausung in Pa [43]'],
  leckBoden: [0.15, 'A', 'Undichtheit des Doppelbodens: 15 % der Luft kommt nicht durch die Lochplatten [42]'],
  grad: [0.9, 'A', 'Wirkungsgrad des Wärmeübergangs vom Gerät an die durchströmende Luft'],
  speicherGeraet: [700, 'A', 'Wärmekapazität der IT-Geräte in J je kg und K (Mischung aus Stahl, Kupfer, Aluminium, Kunststoff)'],
  speicherBlech: [460, 'N', 'Wärmekapazität von Stahl in J je kg und K'],
  blechKg: [110, 'A', 'Gewicht eines leeren Schranks in kg, wenn der Planer keines kennt'],
  blechUebergang: [6, 'A', 'Wärmeübergang Luft an Schrankblech in W je m² und K'],
  unsicherheit: [2, 'A', 'Typische Abweichung der Eintrittstemperatur aus den Vergleichsfällen in K (docs/SIMULATION.md)'],
};
export const ANNAHME = Object.fromEntries(Object.entries(REGISTER_KLIMA).map(([name, [wert]]) => [name, wert]));

/** Druckverlust eines Lochblechs mit freiem Anteil 0 bis 1, bezogen auf die Anströmgeschwindigkeit [31] */
export function lochblech(frei) {
  const b = Math.min(0.999, Math.max(0.02, frei));
  return (1 + 0.5 * (1 - b) ** 0.75 + 1.414 * (1 - b) ** 0.375) / (b * b);
}

/** Eintrittstemperatur nach ASHRAE TC 9.9 (2021): empfohlen für alle Klassen, erlaubt je Klasse [28] */
/** Umluftgerät am Doppelboden, Außenmaße in mm (Annahme, gilt für Rechnung, Grundriss und 3D) */
export const UMLUFT = { breite: 1000, tiefe: 900, hoehe: 1950 };
export const EMPFOHLEN = [18, 27];
export const KLASSEN = { A1: [15, 32], A2: [10, 35], A3: [5, 40], A4: [5, 45] };
/** Ab hier gilt ein Eintritt beim Ausfall als kritisch (obere Grenze der Klasse A1) */
export const KRITISCH = 32;
