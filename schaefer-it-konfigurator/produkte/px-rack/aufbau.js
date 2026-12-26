/* PX Rack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { pxBauen } from './bau/schrank-produkt.js';
export default function (k) { return paket(k, pxBauen, { titel: w => `PX Rack ${w.breite} × ${w.hoehe} × ${w.tiefe}` }); }
