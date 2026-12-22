/* Manifold: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { manifoldBauen } from './bau/fluessig-produkt.js';
export default function (k) { return paket(k, manifoldBauen, { titel: w => `Manifold ${w.laenge}` }); }
