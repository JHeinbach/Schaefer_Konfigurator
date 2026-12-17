/* =====================================================================
   Materialschrank (Beispiel) – 3D-Aufbau
   ---------------------------------------------------------------------
   Das Modell ist ein Schrank mit 1000 mm Breite, wie ihn ein CAD-Programm ausgibt: Millimeter, z zeigt nach oben. Daraus entstehen alle
   Ausführungen: andere Breiten durch Strecken an glatten Stellen, Fachböden durch Wiederholen, Farben über die Werkstoffnamen.
   Inhalt: laden · aufbauen(modell, werte) · titel und Anzeige
   ===================================================================== */
// Maße des Modells in mm: gebaute Breite, Tiefe, Höhe, Wandstärke
const GEBAUT = 1000, TIEFE = 420, HOEHE = 1950, WAND = 20;

export default function (k) {
  return {
    // massstab 0.001: Datei in mm → Meter; oben 'z': CAD-Hochachse z wird zu y
    laden: () => k.modell('modelle/schrank.glb', { massstab: 0.001, oben: 'z' }),

    aufbauen(modell, werte) {
      const b = k.bau(), breite = Number(werte.breite), mehr = breite - GEBAUT;
      const farben = { Lack_Korpus: k.lack(werte.korpusfarbe), Lack_Tuer: k.lack(werte.tuerfarbe), Kunststoff_schwarz: k.schwarz };
      // Breiter oder schmaler: rechte Hälfte rückt um „mehr“, danach das Ganze zurück zur Mitte
      const mitte = { farben, x: -mehr / 2, strecken: [{ achse: 'x', ebene: 0, um: mehr }] };
      b.teil(modell, 'Korpus', mitte);

      // Fachböden gleichmäßig zwischen Boden (80) und Deckel
      const n = Number(werte.boeden);
      for (let i = 1; i <= n; i++) b.teil(modell, 'Fachboden', { ...mitte, y: 80 + (HOEHE - 120) * i / (n + 1) });

      // Türen: Gruppe sitzt am Scharnier, das Teil darin wird um dieselbe Strecke zurückgeschoben
      const band = breite / 2 - WAND - 2, vorn = TIEFE / 2 - 20;
      for (const [seite, name, ebene] of [[-1, 'Tuer_links', -250], [1, 'Tuer_rechts', 250]]) {
        const g = b.gruppe(`Tür ${seite < 0 ? 'links' : 'rechts'}`, seite * band, 0, vorn);
        b.teil(modell, name, { in: g, farben, x: -seite * band + (seite < 0 ? -mehr / 2 : 0), z: -vorn, strecken: [{ achse: 'x', ebene, um: mehr / 2 }] });
        // Öffnungswinkel 105° (negativ = Anschlag rechts, öffnet andersherum)
        b.tuer(g, { id: seite < 0 ? 'links' : 'rechts', name: g.name, winkel: seite < 0 ? 105 : -105 });
      }
      return b.fertig({ masse: { breite, hoehe: HOEHE, tiefe: TIEFE } });
    },

    titel: w => `Materialschrank · ${w.breite} mm · ${w.boeden} Fachböden`,
    imTitel: ['breite', 'boeden'],
    ausschnitt: { boeden: 'innen' },
    texte: { oeffnen: 'Türen öffnen', schliessen: 'Türen schließen' },
  };
}
