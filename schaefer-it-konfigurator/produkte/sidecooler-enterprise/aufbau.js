/* SideCooler Enterprise: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { sideBauen } from './bau/kuehler-produkt.js';
export default function (k) { return paket(k, w => sideBauen(w, 'enterprise'), { titel: w => `SideCooler Enterprise ${w.hoehe} × ${w.tiefe}` }); }
