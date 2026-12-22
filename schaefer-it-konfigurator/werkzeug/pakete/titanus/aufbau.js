/* TITANUS RACK·SENS: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { titanusBauen } from './bau/zubehoer-produkt.js';
export default function (k) { return paket(k, titanusBauen, { titel: w => `TITANUS RACK·SENS ${w.he} HE` }); }
