/* Filialschrank: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { filialeBauen } from './bau/edge.js';
export default function (k) { return paket(k, filialeBauen, { titel: w => `Filialschrank ${w.breite} × ${w.hoehe} × ${w.tiefe}` }); }
