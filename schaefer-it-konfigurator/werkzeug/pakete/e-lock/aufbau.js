/* e-lock: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { elockBauen } from './bau/zubehoer-produkt.js';
export default function (k) { return paket(k, elockBauen, { titel: w => `e-lock ${w.teil}` }); }
