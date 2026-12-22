/* Slot-InCooler: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { slotBauen } from './bau/kuehler-produkt.js';
export default function (k) { return paket(k, w => slotBauen(w), { titel: w => `Slot-InCooler` }); }
