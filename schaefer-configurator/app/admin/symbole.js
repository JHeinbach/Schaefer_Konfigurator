/* Admin – gemeinsame Symbole. Inhalt: Konturen für die Navigation und die Teileverwaltung. */
// Aufgerufen von: app/admin/admin.js, teile.js, konfiguration.js. Pfade im Raster 24 × 24, nur Linien (stroke).
const formen = {
  box: 'M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2Zm0 20V12l9-5M3 7l9 5M7.5 4.5l9 5',
  teile: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  bild: 'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M15 8.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',
  suche: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  hoch: 'M12 16V3m-6 6 6-6 6 6M3 15v5h18v-5',
  laden: 'M12 3v13m-6-6 6 6 6-6M3 16v5h18v-5',
  zeit: 'M3 11a9 9 0 1 1 1.7 6M3 5v6h6M12 7v5l3 2',
  links: 'm15 6-6 6 6 6', rechts: 'm9 6 6 6-6 6', unten: 'm6 9 6 6 6-6',
  aus: 'M11 5H4v15h15v-7M10 14 21 3m-8 0h8v8', ok: 'm4 12 5 5L20 6',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  team: 'M2 20v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M5.5 7a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M16 4a3.5 3.5 0 0 1 0 6.5m2 3a5 5 0 0 1 4 5V20',
  licht: 'M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  voll: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  schliessen: 'm6 6 12 12M6 18 18 6', reset: 'M3 4v6h6M3 10a9 9 0 1 1 1.6 7',
  optionen: 'M4 6h6m4 0h6M4 12h11m4 0h1M4 18h1m4 0h11M10 4v4m5 2v4M9 16v4',
  ordner: 'M2 5h8l2 2h10v13H2zM2 10h20',
};
// Symbol als SVG-Text (Farbe aus currentColor, Strich 1,7)
export const icon = key => `<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${formen[key]}"/></svg>`;
