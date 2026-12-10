/* =====================================================================
   Startseite – ältere geteilte Links weiterleiten
   ---------------------------------------------------------------------
   Bis Dezember 2026 lag der Kleiderspind-Konfigurator direkt unter „/“. Links von damals (/?abteilbreite=…, /?code=…)
   öffnen weiter genau die gespeicherte Ausführung: Sie gehen samt Angaben an /kl26.
   Läuft absichtlich sofort im Seitenkopf (kein Modul), damit die Produktauswahl nicht kurz aufblitzt.
   Inhalt: Prüfung der Adresse und Weiterleitung
   ===================================================================== */
(() => {
  if (location.pathname !== '/') return;
  const q = new URLSearchParams(location.search);
  if (['abteilbreite', 'anzahl-abteile', 'produktgruppe', 'innen', 'zub', 'code', 'raum'].some(k => q.has(k))) location.replace('/kl26' + location.search + location.hash);
})();
