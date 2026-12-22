/* SideCooler DX: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { sideBauen } from './bau/kuehler-produkt.js';
export default function (k) { return paket(k, w => sideBauen(w, 'dx'), { titel: w => `SideCooler DX ${w.kw} kW` }); }
