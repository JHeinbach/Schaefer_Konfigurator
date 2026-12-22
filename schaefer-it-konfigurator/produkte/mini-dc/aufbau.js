/* Mini DC: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { edgeBauen } from './bau/edge.js';
export default function (k) { return paket(k, w => edgeBauen(w, 'mini'), { titel: w => `Mini DC ${w.leistung} kW` }); }
