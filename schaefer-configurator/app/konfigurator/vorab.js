/* =====================================================================
   Konfigurator – vor dem ersten Bild (klassisches Skript im <head>, kein Modul)
   ---------------------------------------------------------------------
   Eigene Datei statt Inline-Skript, weil die Content-Security-Policy dieser Seite alle Inline-Skripte verbietet.
   Läuft, bevor der 3D-Code geladen ist, und holt deshalb schon jetzt, was das erste Bild braucht.
   Inhalt: 1. WebGL-Prüfung  2. Produktdaten vorab anfragen
   ===================================================================== */
// Eingebunden in app/konfigurator.html (<script src>), app.js liest window.__ksWebGL und window.__ksProdukt.
(function () {
  /* 1. Kann der Browser WebGL 2? app.js zeigt sonst die Fehlerseite (window.__ksWebGL) */
  var gl = false; try { var c = document.createElement('canvas'); gl = !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) {}
  window.__ksWebGL = gl;
  if (!gl || !window.fetch) return;

  /* 2. Produktdaten gleich anfragen statt erst nach dem 3D-Code (app.js übernimmt die Antwort, gleiche Adresse wie dort).
        Sobald sie da sind, auch den 3D-Aufbau des Pakets vorab holen. */
  var adresse = decodeURIComponent(location.pathname.split('/')[1] || '').toLowerCase();
  if (!adresse) return;
  var url = '/api/produkt/' + encodeURIComponent(adresse) + (new URLSearchParams(location.search).get('entwurf') === '1' ? '?entwurf=1' : '');
  var antwort = fetch(url, { credentials: 'same-origin', headers: { 'Accept': 'application/json' } }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (d) {
      if (r.ok && d.produkt && d.produkt.basis) {
        // Module erst nach der Import-Map anstoßen, sonst gälte sie nicht
        var vorladen = function () { var l = document.createElement('link'); l.rel = 'modulepreload'; l.href = d.produkt.basis + 'aufbau.js'; document.head.appendChild(l); };
        if (document.querySelector('script[type="importmap"]')) vorladen(); else document.addEventListener('DOMContentLoaded', vorladen);
      }
      return { r: r, d: d };
    });
  });
  antwort.catch(function () {});   // Fehler behandelt app.js
  window.__ksProdukt = { url: url, antwort: antwort };
})();
