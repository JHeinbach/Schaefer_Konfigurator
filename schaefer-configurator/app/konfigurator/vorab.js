/* =====================================================================
   Konfigurator – vor dem ersten Bild (klassisches Skript im <head>, kein Modul)
   ---------------------------------------------------------------------
   Eigene Datei statt Inline-Skript, weil die Content-Security-Policy dieser Seite alle Inline-Skripte verbietet.
   Prüft, ob der Browser WebGL 2 kann; app.js zeigt sonst die Fehlerseite (window.__ksWebGL).
   Inhalt: WebGL-Prüfung
   ===================================================================== */
(function () {
  var gl = false; try { var c = document.createElement('canvas'); gl = !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) {}
  window.__ksWebGL = gl;
})();
