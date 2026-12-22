/* xFlex Rack PDU: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { xflexBauen } from './bau/pdu-produkt.js';
export default function (k) { return paket(k, xflexBauen, { titel: () => 'xFlex Rack PDU' }); }
