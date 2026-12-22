/* IS-1 Rack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { rackBauen } from './bau/rack.js';
import { piktogramm } from './bau/piktogramme.js';
export default function (k) { return paket(k, rackBauen, { titel: w => `IS-1 ${k.def.characteristics.find(c => c.id === 'art').values.find(v => v.id === w.art)?.name || 'Rack'} ${w.breite} × ${w.hoehe} × ${w.tiefe}`, imTitel: ['art', 'breite', 'hoehe', 'tiefe'], piktogramm }); }
