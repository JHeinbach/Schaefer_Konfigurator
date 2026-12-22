/* BackCooler: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { backBauen } from './bau/kuehler-produkt.js';
export default function (k) { return paket(k, w => backBauen(w), { titel: w => `BackCooler ${w.breite} × ${w.hoehe}` }); }
