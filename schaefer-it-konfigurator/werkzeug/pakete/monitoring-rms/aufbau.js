/* Monitoring RMS: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { rmsBauen } from './bau/zubehoer-produkt.js';
export default function (k) { return paket(k, rmsBauen, { titel: w => `RMS ${w.geraet}` }); }
