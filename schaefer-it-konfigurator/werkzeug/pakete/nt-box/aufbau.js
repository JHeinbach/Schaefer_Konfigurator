/* NT Box: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { ntBoxBauen } from './bau/schrank-produkt.js';
export default function (k) { return paket(k, ntBoxBauen, { titel: w => `NT Box ${w.he} HE` }); }
