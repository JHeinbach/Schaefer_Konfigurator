/* Planbar: IS-1 Rack und Sockelgestell. Vorbild für die übrigen Schränke (Aufbau eines Eintrags: ../planbar.js) */
import { Bau } from '../kern.js';
import { rackIn } from '../rack.js';
import { heFelder, platzTiefe } from '../belegung.js';
import { gestellBauen } from '../edge.js';
import { mass } from '../masse.js';

/** Freie Fläche einer Tür geteilt durch die ganze Schrankfläche. Lochblech 6,1/7 mm mit 81 % (Rack-Katalog S. 18, 19 und 25), Lochfeld nach dem Maßregister */
const M = n => mass('is1', n), LOCH = 0.81;
function frei(art, v) {
  const B = +v.breite, H = +v.hoehe, [ab, breit, , rand] = M('fluegelFenster');
  if (art === 'ohne') return 1;
  if (art === 'loch') return LOCH * (1 - 2 * M('lochRandS') / B) * (1 - 2 * M('lochRandH') / H);
  if (art === 'loch2') return LOCH * 2 * Math.min(breit, B / 2 - ab) / B * (1 - 2 * rand / H);
  return 0;
}
/** Erlaubte Last der Einbauten in kg, Rack-Katalog: 1.800 (S. 16 und 18), auf Lenkrollen 300 je Rack (S. 28), Colocation 25 je Höheneinheit (S. 20) */
const LAST = { rack: 1800, rollen: 300, coloJeHe: 25 };
function traglast(v) {
  const steht = v.stand === 'rollen' && String(v.sockel || '0') === '0' ? LAST.rollen : LAST.rack;
  if (!String(v.art).startsWith('colo')) return steht;
  return Math.min(steht, LAST.coloJeHe * heFelder(v).reduce((a, n) => a + n, 0));
}
export const IS1 = {
  'is1-rack': {
    name: 'IS-1 Rack', gruppe: 'schrank', aufstellung: 'boden', reihe: true,
    masse: v => ({ breite: +v.breite, hoehe: +v.hoehe + (+String(v.sockel || '0').split('-')[0] || 0) + (v.stand === 'rollen' && !+String(v.sockel || '0').split('-')[0] ? 78 : 0),   /* Lenkrollen: 100 statt 22 mm Fuß */ tiefe: +v.tiefe }),
    felder: heFelder, platzTiefe, traglast,
    luft: v => ({ vorn: frei(v.vorn, v), hinten: frei(v.hinten, v), seiten: v.seiten === 'nein' ? 1 : 0, oben: v.dach === 'zu' ? 0 : 0.03 + (+v.luefter || 0) * 0.04, unten: v.boden === 'zu' || v.art === 'ip54' ? 0 : v.boden === 'kabel' ? 0.05 : 0.4, getrennt: v.schottung === 'ja' }),
    bauen(v, { grob = false, tueren = 0 } = {}) { const b = new Bau('IS-1 Rack'); b.fern = grob; b.tuerStand = tueren || 0; const w = tueren === null ? { ...v, vorn: 'ohne', hinten: 'ohne' } : v, s = rackIn(b, b.wurzel, w, { grob }); b.masse = { breite: +v.breite, hoehe: +v.hoehe + s.sockel, tiefe: +v.tiefe }; return b; },
  },
  'is1-sockelgestell': { name: 'IS-1 Sockelgestell', gruppe: 'zubehoer', aufstellung: 'boden', masse: v => ({ breite: +v.breite * (+v.anzahl || 1), hoehe: +v.hoehe, tiefe: +v.tiefe }), traglast: () => 2000, bauen: v => gestellBauen({ ...v, ansicht: 'einzeln' }) },
};
