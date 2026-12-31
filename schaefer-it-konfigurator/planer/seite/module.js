/* Module des IT-Planers. Jedes wird erst beim Öffnen geladen: laden() → Modul mit default { Flaeche, Links?, Rechts? }.
   Nur Bereiche mit fertig: true stehen in der Kopfzeile, in der Suche und auf den Zifferntasten; der Rest erscheint, sobald er gebaut ist.
   links, rechts: Namen der Spalten; in schmalen Fenstern öffnen Knöpfe mit diesen Namen sie als Schublade (Fußzeile).
   Die Hülle (app.js) setzt Links, Flaeche und Rechts nebeneinander. Der Assistent ist keine Seite, sondern eine Leiste rechts (assistent/modul.js: default { Leiste }). */
export const MODULE = [
  { id: 'projekt', fertig: true, rechts: 'Projektdaten', name: 'Projekt', symbol: 'projekt', text: 'Übersicht, Kundendaten, Varianten', laden: () => import('./projekt/modul.js') },
  { id: 'raum', fertig: true, links: 'Bibliothek', rechts: 'Eigenschaften', name: 'Raum', symbol: 'raum', text: 'Grundriss und 3D', laden: () => import('./plan/modul.js') },
  { id: 'schrank', fertig: true, links: 'Geräte', rechts: 'Eigenschaften', name: 'Schränke', symbol: 'schrank', text: 'Schränke bestücken', laden: () => import('./schrank/modul.js') },
  { id: 'klima', fertig: true, links: 'Lastfall', rechts: 'Ergebnis', name: 'Klima', symbol: 'klima', text: 'Luft und Temperatur simulieren', laden: () => import('./klima/modul.js') },
  { id: 'strom', fertig: true, links: 'Einstellungen', rechts: 'Ergebnis', name: 'Strom', symbol: 'strom', text: 'Einspeisung, USV, Energie, Kabel', laden: () => import('./strom/modul.js') },
  { id: 'pruefung', fertig: true, links: 'Bereiche', rechts: 'Hinweis', name: 'Prüfung', symbol: 'pruefung', text: 'Alle Hinweise', laden: () => import('./pruefung/modul.js') },
  { id: 'angebot', fertig: true, links: 'Gliederung', rechts: 'Summen', name: 'Angebot', symbol: 'angebot', text: 'Stückliste und Preise', laden: () => import('./angebot/modul.js') },
  { id: 'zeigen', fertig: true, links: 'Szenen', rechts: 'Szene', name: 'Zeigen', symbol: 'zeigen', text: 'Kunden zeigen, PDF und Export', laden: () => import('./zeigen/modul.js') },
];
export const FERTIG = MODULE.filter(m => m.fertig);
export const modulVon = id => FERTIG.find(m => m.id === id) || FERTIG[0];
