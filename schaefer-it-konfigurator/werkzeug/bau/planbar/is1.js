/* Planbar: IS-1 Rack und Sockelgestell. Vorbild für die übrigen Schränke (Aufbau eines Eintrags: ../planbar.js) */
import { Bau } from '../kern.js';
import { rackIn } from '../rack.js';
import { heFelder, platzTiefe } from '../belegung.js';
import { gestellBauen } from '../edge.js';

/** Freie Fläche der Türen: loch und loch2 = Lochblech 6,1/7 mm mit 86 % (Rack-Katalog S. 13) */
const FREI = { loch: 0.86, loch2: 0.86, glas: 0, zu: 0, zu2: 0, wand: 0, ohne: 1 }, frei = t => FREI[t] ?? 0;
export const IS1 = {
  'is1-rack': {
    name: 'IS-1 Rack', gruppe: 'schrank', aufstellung: 'boden', reihe: true,
    masse: v => ({ breite: +v.breite, hoehe: +v.hoehe + (+String(v.sockel || '0').split('-')[0] || 0), tiefe: +v.tiefe }),
    felder: heFelder, platzTiefe, traglast: () => 1800,   // Rack-Katalog S. 16
    luft: v => ({ vorn: frei(v.vorn), hinten: frei(v.hinten), seiten: v.seiten === 'nein' ? 1 : 0, oben: v.dach === 'zu' ? 0 : 0.03 + (+v.luefter || 0) * 0.04, unten: v.boden === 'zu' || v.art === 'ip54' ? 0 : v.boden === 'kabel' ? 0.05 : 0.4, getrennt: v.schottung === 'ja' }),
    bauen(v, { grob = false, tueren = 0 } = {}) { const b = new Bau('IS-1 Rack'); b.fern = grob; b.tuerStand = tueren || 0; const w = tueren === null ? { ...v, vorn: 'ohne', hinten: 'ohne' } : v, s = rackIn(b, b.wurzel, w, { grob }); b.masse = { breite: +v.breite, hoehe: +v.hoehe + s.sockel, tiefe: +v.tiefe }; return b; },
  },
  'is1-sockelgestell': { name: 'IS-1 Sockelgestell', gruppe: 'zubehoer', aufstellung: 'boden', masse: v => ({ breite: +v.breite * (+v.anzahl || 1), hoehe: +v.hoehe, tiefe: +v.tiefe }), traglast: () => 2000, bauen: v => gestellBauen({ ...v, ansicht: 'einzeln' }) },
};
