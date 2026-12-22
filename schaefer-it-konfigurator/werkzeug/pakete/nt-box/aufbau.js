/* NT Box: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { Bau } from './bau/kern.js';
import { ntBox } from './bau/nt.js';
function bauen(w) { const b = new Bau('NT Box'); ntBox(b, { he: +w.he, T: w.bauart === 'dreiteilig' ? 500 : +w.tiefe, art: w.bauart, stand: w.stand, schloss: w.schloss, luft: w.luft, flansch: w.luft === 'zu', ebene2: w.ebene2 === 'ja' }); const M = b.masse; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.7, 0.25, -1.3] }, { id: 'schloss', name: 'Verschluss', richtung: [-0.4, 0.15, 1], ziel: [-M.breite / 2 + 50, M.hoehe / 2, M.tiefe / 2], groesse: 180 }, { id: 'oben', name: 'Kabeleinführung', richtung: [-0.4, 1.2, -0.8], ziel: [0, M.hoehe, -M.tiefe / 4], groesse: 460 }]; return b; }
export default function (k) { return paket(k, bauen, { titel: w => `NT Box ${w.he} HE` }); }
