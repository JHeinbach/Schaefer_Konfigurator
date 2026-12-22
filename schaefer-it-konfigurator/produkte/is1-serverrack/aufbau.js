import { paket } from './bau/paket.js';
import { Bau } from './bau/kern.js';
import { schrank } from './bau/is1.js';
export default function (k) { return paket(k, w => { const b = new Bau('IS-1'); schrank(b, { B: +w.breite, H: +w.hoehe, T: +w.tiefe, farbe: w.farbe, vorn: w.vorn, hinten: w.hinten, seiten: w.seiten === 'ja', sockel: +w.sockel, sockelLuft: true, luefter: 2 }); b.masse = { breite: +w.breite, hoehe: +w.hoehe + +w.sockel, tiefe: +w.tiefe }; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.2, -1.4] }]; return b; }, { titel: w => `IS-1 ${w.breite}` }); }
