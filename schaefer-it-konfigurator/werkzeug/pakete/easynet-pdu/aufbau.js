/* EasyNet Rack PDU: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { easynetBauen } from './bau/pdu-produkt.js';
export default function (k) { return paket(k, easynetBauen, { titel: () => 'EasyNet Rack PDU' }); }
