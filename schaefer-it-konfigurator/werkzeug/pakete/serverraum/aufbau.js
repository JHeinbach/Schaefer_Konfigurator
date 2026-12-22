/* Serverraum: Raumplan und Merkmale → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { raumBauen } from './bau/raum.js';
import { raumplaner } from './bau/raumplaner.js';
export default function (k) { const p = raumplaner(k); return paket(k, raumBauen, { schritte: [p.schritt, p.liste], extras: p.extras, anzeige: p.anzeige, titel: w => `Serverraum mit ${w.n_racks} Racks`, imTitel: k.def.characteristics.map(c => c.id).filter(id => id !== 'farbe'), texte: { oeffnen: 'Gangtüren öffnen', schliessen: 'Gangtüren schließen' } }); }
