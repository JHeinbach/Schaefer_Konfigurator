/* PX Rack: gewählte Werte → Baugruppe. Bauteile und Maße: ./bau/ */
import { paket } from './bau/paket.js';
import { Bau } from './bau/kern.js';
import { schrankPx } from './bau/px.js';
import { bestuecken, bodenmodul } from './bau/einbau.js';
import { einbauListe } from './bau/rack.js';
const ABSTAND = { 600: 347, 800: 547, 1000: 747, 1200: 747 };
function bauen(w) {
  const B = +w.breite, H = +w.hoehe, T = +w.tiefe, b = new Bau('PX Rack'), tuer = w.art === 'server' ? 'loch' : 'glas', abstand = w.ebenen === '1' ? 0 : ABSTAND[T];
  const s = schrankPx(b, { B, H, T, vorn: tuer, hinten: w.rueck === 'wand' ? 'wand' : w.art === 'server' ? 'loch' : 'zu', geteilt: w.rueck === '2', seiten: w.seiten !== 'nein', abstand, luefter: (+w.luefter || 0) * 2, sockel: w.sockel === 'ja' });
  if (w.boden === 'ja') bodenmodul(b, s.g, { D: s.D, G: T - 109, y: s.y0 + 34, mit: true }); bestuecken(b, s.ebenen, einbauListe(w, abstand), s.stoff);
  b.masse = { breite: B, hoehe: H + 10 + (w.sockel === 'ja' ? 100 : 0), tiefe: T }; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.62, 0.22, -1.4] }, { id: 'griff', name: 'Griff', richtung: [-0.35, 0.12, 1], ziel: [-B / 2 + 58, s.y0 + H / 2, T / 2], groesse: 260 }, { id: 'ebene', name: 'Lochung', richtung: [0.35, 0.2, 1], ziel: [B / 2 - 90, s.y0 + 190, T / 2 - 60], groesse: 330, offen: true }, { id: 'dach', name: 'Dach', richtung: [-0.5, 1.3, 1], ziel: [0, s.y0 + H, 0], groesse: B * 1.1 }]; return b;
}
export default function (k) { return paket(k, bauen, { titel: w => `PX Rack ${w.breite} × ${w.hoehe} × ${w.tiefe}` }); }
