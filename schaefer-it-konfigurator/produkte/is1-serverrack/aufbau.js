/* IS-1 Serverrack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { rackBauen } from './bau/rack.js';
const GRUND = { name: 'IS-1 Serverrack', vorn: 'loch', hinten: 'loch' };
export default function (k) { return paket(k, w => rackBauen(w, GRUND), { titel: w => `IS-1 Serverrack ${w.breite} × ${w.hoehe} × ${w.tiefe}` }); }
