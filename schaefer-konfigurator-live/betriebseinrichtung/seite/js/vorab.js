/* =====================================================================
   Konfigurator Betriebseinrichtung – vor dem ersten Bild (klassisches Skript im <head>, kein Modul)
   ---------------------------------------------------------------------
   Eigene Datei statt Inline-Skript: so verbietet die Content-Security-Policy dieser Seite alle Inline-Skripte.
   Inhalt: Ansicht (?ansicht=liste|schritte, sonst gespeicherte Wahl), Kunden-/Vertriebsansicht, WebGL vorhanden?
   ===================================================================== */
/* Ansicht vor dem ersten Bild festlegen (kein Umspringen): ?ansicht=liste|schritte, sonst gespeicherte Wahl */
(function () {
  var a = (location.search.match(/[?&]ansicht=(liste|schritte)\b/) || [])[1];
  try { a = a || localStorage.getItem('ks-ansicht'); } catch (e) {}
  document.documentElement.setAttribute('data-design', a === 'liste' ? 'liste' : 'schaefer');
  /* Kunden- oder Vertriebsansicht (Umschalter im Fuß); Standard: Kundenansicht */
  var m = null; try { m = localStorage.getItem('ks-modus'); } catch (e) {}
  document.documentElement.setAttribute('data-modus', m === 'vertrieb' ? 'vertrieb' : 'kunde');
  var gl = false; try { var c = document.createElement('canvas'); gl = !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) {}
  window.__ksWebGL = gl;
})();
