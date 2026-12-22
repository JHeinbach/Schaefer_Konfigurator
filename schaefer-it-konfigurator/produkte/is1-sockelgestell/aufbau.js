/* IS-1 Sockelgestell: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { gestellBauen } from './bau/edge.js';
export default function (k) { return paket(k, gestellBauen, { titel: w => `IS-1 Sockelgestell ${w.hoehe}` }); }
