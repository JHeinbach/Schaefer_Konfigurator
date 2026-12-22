/* Kühler als einzelne Produkte: gewählte Werte → Baugruppe */
import { Bau } from './kern.js';
import { schrank } from './is1.js';
import { sideCooler, aussengeraet, backCooler, slotIn } from './kuehler.js';
import { mass } from './masse.js';
const M = n => mass('kuehl', n), DX_AUSSEN = M('dxAussen');
export function sideBauen(w, art) {
  const b = new Bau('SideCooler'), H = +(w.hoehe || 2200), T = +(w.tiefe || 1200), s = sideCooler(b, { art, H, T, farbe: w.farbe, bauform: w.bauform, module: +(w.module || 5), anschluss: w.anschluss, sockel: +w.sockel, pumpe: w.pumpe === 'ja', zaehler: w.zaehler === 'ja', kw: w.kw });
  if (art === 'dx' && w.aussen === 'ja') { const g = b.gruppe('Außengerät', [900, 0, 0]); g.beiwerk = true; aussengeraet(b, g, DX_AUSSEN[w.kw]); }
  b.masse = { breite: 300, hoehe: H + +w.sockel, tiefe: T }; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.8, 0.22, -1.2] }, { id: 'offen', name: 'Ventilatoren', richtung: [0.45, 0.1, 1], ziel: [0, H * 0.7, T / 2], groesse: 700, offen: true }, { id: 'hintenoffen', name: 'Wärmeübertrager', richtung: [-0.4, 0.15, -1], ziel: [0, H * 0.5, -T / 2], groesse: 900, offen: true }, { id: 'seite', name: 'Seite', richtung: [1.3, 0.2, 0.3] }]; void s; return b;
}
export function backBauen(w) {
  const b = new Bau('BackCooler'), B = +w.breite, H = +w.hoehe, o = { B, H, farbe: w.farbe, anschlag: w.anschlag, oben: w.anschluss === 'oben', ivu: w.ivu === 'ja' }, T = 1200;
  if (w.ansicht === 'rack') { const r = b.gruppe('IS-1 Rack (nur Ansicht)', [0, 0, 0]), s = schrank(b, { B, H, T, farbe: w.farbe, vorn: 'loch', hinten: 'ohne', seiten: true, griff: 'standard' }, 0, r), q = b.gruppe('Rückseite', [0, 0, -s.F / 2 - 4], { dreh: [0, 180, 0] }); backCooler(b, q, o, s.y0 + 2); b.masse = { breite: B, hoehe: H, tiefe: T + M('back') }; }
  else { const q = b.gruppe('Lage', [0, 0, -M('back') / 2]); backCooler(b, q, o, 40); b.masse = { breite: B, hoehe: H, tiefe: M('back') + (o.ivu ? M('ivuT') : 0) }; }
  const v = w.ansicht === 'rack' ? -1 : 1, z = w.ansicht === 'rack' ? -T / 2 - 100 : 0; b.ansichten = [{ id: 'aussen', name: 'Kühler außen', richtung: [0.5 * v, 0.2, v] }, { id: 'innen', name: 'Kühler innen', richtung: w.ansicht === 'rack' ? [0.9, 0.2, -1] : [-0.5, 0.2, -1], offen: w.ansicht === 'rack' }, { id: 'anschluss', name: 'Anschluss', richtung: [0.5 * v, o.oben ? 0.7 : 0.2, v], ziel: [0, o.oben ? H : 120, z], groesse: 700 }]; return b;
}
export function slotBauen(w) {
  const b = new Bau('Slot-InCooler'), H = +w.hoehe, T = +w.tiefe, o = { T, seite: w.seite, oben: w.anschluss === 'oben' };
  if (w.ansicht === 'rack') { const r = b.gruppe('IS-1 Rahmen (nur Ansicht)', [0, 0, 0]), s = schrank(b, { B: 800, H, T, farbe: '7035', seiten: false, dach: false }, 0, r); slotIn(b, b.wurzel, { ...o, x0: s.D / 2 - 1, y: s.y0 + 60 }); b.masse = { breite: 800, hoehe: H, tiefe: T }; }
  else { slotIn(b, b.wurzel, { ...o, x0: M('slot')[0] / 2, y: 20 }); b.masse = { breite: M('slot')[0], hoehe: 20 + M('slot')[1], tiefe: M('slotT')[T] }; }
  b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.7, 0.2, -1.2] }, { id: 'innen', name: 'Innenseite', richtung: [w.seite === 'rechts' ? -1.2 : 1.2, 0.2, 0.5] }]; return b;
}
