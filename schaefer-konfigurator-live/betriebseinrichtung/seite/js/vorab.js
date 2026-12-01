/* =====================================================================
   Konfigurator Betriebseinrichtung – vor dem ersten Bild (klassisches Skript im <head>, kein Modul)
   ---------------------------------------------------------------------
   Eigene Datei statt Inline-Skript: so verbietet die Content-Security-Policy dieser Seite alle Inline-Skripte.
   Inhalt: Ansicht (immer „Schritt für Schritt“), Kundenansicht als Start (Vertrieb schaltet app.js nach Serverprüfung frei), WebGL vorhanden?
   ===================================================================== */
/* Ansicht vor dem ersten Bild festlegen (kein Umspringen): ?ansicht=liste|schritte, sonst gespeicherte Wahl */
(function () {
  document.documentElement.setAttribute('data-design', 'schaefer');
  /* Immer als Kundenansicht starten; die Vertriebsansicht gibt es nur nach Passwort (Server, /api/vertrieb) */
  document.documentElement.setAttribute('data-modus', 'kunde');
  var gl = false; try { var c = document.createElement('canvas'); gl = !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) {}
  window.__ksWebGL = gl;
})();
