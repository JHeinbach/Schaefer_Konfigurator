/* =====================================================================
   Bewegung – Systemeinstellung für notwendige Kamera- und Scrollübergänge
   Inhalt: 1. Reduzierte Bewegung respektieren
   ===================================================================== */
const Motion = { reduce: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches };
