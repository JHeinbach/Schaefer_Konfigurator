/* IS-1 Schutzschrank IP54: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { rackBauen } from './bau/rack.js';
const GRUND = { name: 'IS-1 Schutzschrank IP54', vorn: 'glas', hinten: 'zu', hoehe: w => +w.hoehe - 100, dachZu: () => true, wand54: true, bodenblech: true };
export default function (k) { return paket(k, w => rackBauen(w, GRUND), { titel: w => `IS-1 Schutzschrank ${w.breite} × ${w.hoehe} × ${w.tiefe}` }); }
