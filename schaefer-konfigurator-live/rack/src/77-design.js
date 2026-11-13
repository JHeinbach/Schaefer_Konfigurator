/* =====================================================================
   GESTALTUNG – eine einheitliche Gestaltung für alle Konfiguratoren
   ---------------------------------------------------------------------
   Inhalt
     1. Design: fester Baustein ohne Umschalter
   Früher gab es hier eine zweite Gestaltungsebene mit eigenem Namen und Umschalter. Seit 13.11.2026
   sehen Rack-Konfigurator, Konfigurator Betriebseinrichtung, Raumplaner, Kundenportal und
   Mitarbeiterbereich gleich aus (Hausschrift Open Sans, gleiche Abstände und Bedienelemente).
   Die übrigen Bausteine fragen weiter Design.steps / Design.sync() ab; das bleibt bewusst als
   leere Schnittstelle bestehen, damit nichts anderes umgebaut werden muss.
   ===================================================================== */
const Design = (() => {
  // vor dem Umbau gespeicherte Wahl entfernen, damit kein Gerät in einer alten Darstellung hängen bleibt
  try { localStorage.removeItem('rk-design'); } catch (e) { /* ohne Speicher nichts zu tun */ }
  delete document.documentElement.dataset.design;
  return { init() {}, sync() {}, set() {}, steps: false };
})();
