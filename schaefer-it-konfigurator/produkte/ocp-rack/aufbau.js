/* OCP Rack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { ocpBauen } from './bau/edge.js';
export default function (k) { return paket(k, ocpBauen, { titel: w => `OCP Rack ${w.hoehe}` }); }
