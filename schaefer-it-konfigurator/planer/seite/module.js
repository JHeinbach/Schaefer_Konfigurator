/* Module des IT-Planers. Jedes wird erst beim Öffnen geladen: laden() → Modul mit default { Flaeche, Links?, Rechts? }.
   Die Hülle (app.js) setzt Links, Flaeche und Rechts nebeneinander. Der Assistent ist keine Seite, sondern eine Leiste rechts (assistent/modul.js: default { Leiste }). */
export const MODULE = [
  { id: 'projekt', name: 'Projekt', symbol: 'projekt', text: 'Übersicht, Kundendaten, Varianten', laden: () => import('./projekt/modul.js') },
  { id: 'raum', name: 'Raum', symbol: 'raum', text: 'Grundriss und 3D', laden: () => import('./plan/modul.js') },
  { id: 'schrank', name: 'Schränke', symbol: 'schrank', text: 'Schränke bestücken', laden: () => import('./schrank/modul.js') },
  { id: 'klima', name: 'Klima', symbol: 'klima', text: 'Luft und Temperatur simulieren', laden: () => import('./klima/modul.js') },
  { id: 'strom', name: 'Strom', symbol: 'strom', text: 'Einspeisung, USV, Energie, Kabel', laden: () => import('./strom/modul.js') },
  { id: 'pruefung', name: 'Prüfung', symbol: 'pruefung', text: 'Alle Hinweise', laden: () => import('./pruefung/modul.js') },
  { id: 'angebot', name: 'Angebot', symbol: 'angebot', text: 'Stückliste und Preise', laden: () => import('./angebot/modul.js') },
  { id: 'zeigen', name: 'Zeigen', symbol: 'zeigen', text: 'Kunden zeigen, PDF und Export', laden: () => import('./zeigen/modul.js') },
];
export const modulVon = id => MODULE.find(m => m.id === id) || MODULE[1];
