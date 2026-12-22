/* InRack DLC: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { dlcBauen } from './bau/fluessig-produkt.js';
export default function (k) { return paket(k, dlcBauen, { titel: w => `InRack DLC ${w.art === 'extreme' ? 'Extreme' : 'Standard'}` }); }
