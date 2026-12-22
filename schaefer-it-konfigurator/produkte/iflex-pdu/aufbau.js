/* iFlex Rack PDU: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { iflexBauen } from './bau/pdu-produkt.js';
export default function (k) { return paket(k, iflexBauen, { titel: () => 'iFlex Rack PDU' }); }
