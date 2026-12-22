/* IS-1 Colocationrack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { rackBauen } from './bau/rack.js';
const GRUND = { name: 'IS-1 Colocationrack', vorn: 'loch', hinten: 'loch', dachZu: w => w.breite === '600', wand54: true, bodenblech: true, rahmenVorn: w => (w.breite === '600' && w.tiefe === '1200' ? 162 : undefined) };
export default function (k) { return paket(k, w => rackBauen(w, GRUND), { titel: w => `IS-1 Colocationrack ${w.breite} × ${w.hoehe} × ${w.tiefe}` }); }
