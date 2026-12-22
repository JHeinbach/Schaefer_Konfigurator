/* IS-1 Netzwerkrack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { rackBauen } from './bau/rack.js';
const GRUND = { name: 'IS-1 Netzwerkrack', vorn: 'glas', hinten: 'zu', hoehe: w => +w.hoehe - 100, luefter: w => (w.belueftung === 'aktiv' ? 2 : 0) };
export default function (k) { return paket(k, w => rackBauen(w, GRUND), { titel: w => `IS-1 Netzwerkrack ${w.breite} × ${w.hoehe} × ${w.tiefe}` }); }
