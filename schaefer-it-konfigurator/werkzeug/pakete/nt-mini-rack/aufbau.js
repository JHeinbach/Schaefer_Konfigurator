/* NT Mini Rack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { ntMiniBauen } from './bau/schrank-produkt.js';
export default function (k) { return paket(k, ntMiniBauen, { titel: w => `NT Mini Rack 18 HE` }); }
