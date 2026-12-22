/* Filterlüfter: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { filterBauen } from './bau/fluessig-produkt.js';
export default function (k) { return paket(k, filterBauen, { titel: w => `Filterlüfter` }); }
