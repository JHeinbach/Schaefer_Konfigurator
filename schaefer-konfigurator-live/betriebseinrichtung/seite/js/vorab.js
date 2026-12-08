/* =====================================================================
   Konfigurator Betriebseinrichtung – vor dem ersten Bild (klassisches Skript im <head>, kein Modul)
   ---------------------------------------------------------------------
   Eigene Datei statt Inline-Skript: so verbietet die Content-Security-Policy dieser Seite alle Inline-Skripte.
   Inhalt: Ansicht (immer Schritt für Schritt, Kundenansicht), WebGL vorhanden?
   ===================================================================== */
/* Nur noch „Schritt für Schritt“ und nur die Kundenansicht (Jakob, 01.12.2026) */
(function () {
  document.documentElement.setAttribute('data-design', 'schaefer');
  document.documentElement.setAttribute('data-modus', 'kunde');
  var gl = false; try { var c = document.createElement('canvas'); gl = !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) {}
  window.__ksWebGL = gl;
})();
