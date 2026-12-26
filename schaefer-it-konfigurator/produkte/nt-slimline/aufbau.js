/* NT Box Slimline: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { slimBauen } from './bau/schrank-produkt.js';
export default function (k) { return paket(k, slimBauen, { titel: w => `NT Box Slimline ${w.he} HE` }); }
