/* Kaltwassersatz: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { kwsBauen } from './bau/fluessig-produkt.js';
export default function (k) { return paket(k, kwsBauen, { titel: w => `Kaltwassersatz` }); }
