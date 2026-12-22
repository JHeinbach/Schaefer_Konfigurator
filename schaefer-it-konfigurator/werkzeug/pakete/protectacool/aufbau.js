/* ProtectaCool Rack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { protectaBauen } from './bau/fluessig-produkt.js';
export default function (k) { return paket(k, protectaBauen, { titel: w => `ProtectaCool Rack` }); }
