/* =====================================================================
   Grenzwerte der Prüfung: Annahmen je Raum, im Bereich Prüfung änderbar
   ---------------------------------------------------------------------
   GRENZEN[id] = { name, wert (Vorgabe), min, max, schritt, einheit, klasse, quelle, hilfe, bereich, werte? (Auswahl) }
     klasse     K Katalog, N Norm, A Annahme, O offen (muss vor Ort oder vom Fachplaner kommen)
   grenzenVon(raum)   gültige Werte des Raums: Vorgaben und eigene Abweichungen
   geaendert(raum)    Kennungen mit eigenem Wert
   Nummern in eckigen Klammern: docs/recherche/NORMEN-UND-RECHENWERTE.md. Diese Datei hängt von nichts ab, sie wird auch beim Laden gebraucht.
   ===================================================================== */
export const GRENZEN = {
  fluchtweg: {
    name: 'Breite des Fluchtwegs', wert: 900, min: 600, max: 3000, schritt: 50, einheit: 'mm', klasse: 'N', bereich: 'platz',
    quelle: 'ASR A2.3 [19]: bis 5 Personen 900 mm, bis 20 Personen 1.000 mm, bis 50 Personen 1.200 mm', hilfe: 'Richtet sich nach der Zahl der Personen, die den Raum nutzen.',
  },
  fluchtlaenge: {
    name: 'Länge des Fluchtwegs', wert: 35, min: 5, max: 100, schritt: 1, einheit: 'm', klasse: 'N', bereich: 'platz',
    quelle: 'ASR A2.3 [19]: höchstens 35 m, bei erhöhter Brandgefahr ohne Löschanlage 25 m', hilfe: 'Vom entferntesten Punkt im Raum bis zur nächsten Raumtür.',
  },
  wartung: {
    name: 'Platz zum Warten von Kühlern', wert: 600, min: 300, max: 3000, schritt: 50, einheit: 'mm', klasse: 'N', bereich: 'platz',
    quelle: 'ASR A1.8 [20]: Gänge nur für Wartung 600 mm. Für SideCooler nennt die Bedienungsanleitung kein Maß', hilfe: 'Gilt vor und hinter Kühlern, die frei im Raum stehen und kein eigenes Maß in ihrer Anleitung haben.',
  },
  tuerhoehe: {
    name: 'Lichte Höhe der Raumtür', wert: 2000, min: 1800, max: 4000, schritt: 10, einheit: 'mm', klasse: 'A', bereich: 'einbringung',
    quelle: 'Annahme: Mindesthöhe von Fluchtwegen nach ASR A2.3 [19]. Bitte vor Ort messen', hilfe: 'Die niedrigste Tür auf dem ganzen Weg zählt, auch die des Aufzugs.',
  },
  spiel: {
    name: 'Luft beim Einbringen', wert: 50, min: 0, max: 300, schritt: 10, einheit: 'mm', klasse: 'A', bereich: 'einbringung',
    quelle: 'Annahme', hilfe: 'So viel muss die Tür breiter sein als der Schrank.',
  },
  bodenklasse: {
    name: 'Klasse des Doppelbodens', wert: 5, min: 1, max: 6, schritt: 1, einheit: '', klasse: 'A', bereich: 'last', werte: [1, 2, 3, 4, 5, 6],
    quelle: 'DIN EN 12825 [22]. Annahme: Klasse 5, für Rechenzentren üblich sind 5 und 6 [24]', hilfe: 'Steht in den Unterlagen des Doppelbodens.',
  },
  sicherheit: {
    name: 'Sicherheitsfaktor des Doppelbodens', wert: 2, min: 2, max: 3, schritt: 1, einheit: '', klasse: 'N', bereich: 'last', werte: [2, 3],
    quelle: 'DIN EN 12825 [22]: 2 oder 3', hilfe: 'Verhältnis von Bruchlast zu Nennlast.',
  },
  ungleich: {
    name: 'Zuschlag für ungleiche Last je Fuß', wert: 1.5, min: 1, max: 2.5, schritt: 0.05, einheit: '', klasse: 'A', bereich: 'last',
    quelle: 'Annahme: 1,25 bis 1,5, hier der vorsichtige Wert', hilfe: 'Selten tragen alle vier Füße gleich viel.',
  },
  leergewicht: {
    name: 'Leergewicht eines Schranks', wert: 110, min: 30, max: 1000, schritt: 5, einheit: 'kg', klasse: 'A', bereich: 'last',
    quelle: 'Annahme wie in der Klimasimulation. Für das IS-1 Rack nennen die Kataloge kein Gewicht', hilfe: 'Gilt nur für Schränke, deren Gewicht kein Katalog nennt.',
  },
  deckenlast: {
    name: 'Zulässige Last der Rohdecke', wert: 0, min: 0, max: 100, schritt: 0.5, einheit: 'kN/m²', klasse: 'O', bereich: 'last',
    quelle: 'Kommt vom Statiker des Gebäudes. 0 heißt: noch nicht bekannt', hilfe: 'Nutzlast der Decke unter dem Raum.',
  },
  kippen: {
    name: 'Sicherheit gegen Kippen', wert: 1.5, min: 1, max: 4, schritt: 0.1, einheit: '', klasse: 'A', bereich: 'sicherheit',
    quelle: 'Annahme', hilfe: 'So viel größer muss das haltende Moment sein als das kippende, wenn das schwerste Gerät ganz herausgezogen ist.',
  },
  reserve: {
    name: 'Reserve für Wachstum', wert: 20, min: 0, max: 90, schritt: 5, einheit: '%', klasse: 'A', bereich: 'reserve',
    quelle: 'Annahme', hilfe: 'So viel soll bei Höheneinheiten, Strom und Kühlung frei bleiben.',
  },
  jahre: {
    name: 'Planungszeitraum', wert: 5, min: 1, max: 20, schritt: 1, einheit: 'Jahre', klasse: 'A', bereich: 'reserve',
    quelle: 'Annahme', hilfe: 'So lange sollen Strom und Kühlung reichen, wenn die Last wächst.',
  },
};

export const grenzwert = (id, v) => {
  const g = GRENZEN[id];
  const n = Number(v);
  if (!g || v === null || v === '' || !Number.isFinite(n)) return null;
  return Math.min(g.max, Math.max(g.min, g.werte ? Math.round(n) : n));
};
export const grenzenVon = raum => Object.fromEntries(Object.entries(GRENZEN).map(([id, g]) => [id, raum?.pruefung?.grenzen?.[id] ?? g.wert]));
export const geaendert = raum => Object.keys(raum?.pruefung?.grenzen || {});

/** Nennlast je Fuß in kN nach DIN EN 12825 [22]: Bruchlast der Klasse durch den Sicherheitsfaktor */
export const BRUCHLAST = { 1: 4, 2: 6, 3: 8, 4: 9, 5: 10, 6: 12 };
