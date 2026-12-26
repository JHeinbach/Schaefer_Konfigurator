/* Planbar: PX Rack, NT Box, NT Mini Rack, NT Slimline (Aufbau eines Eintrags: ../planbar.js) */
import { pxBauen, ntBoxBauen, ntMiniBauen, slimBauen } from '../schrank-produkt.js';
import { PX_HE } from '../px.js';
const steht = (bauen, v, { grob = false, tueren = 0 } = {}) => { const b = bauen(v); b.tuerStand = tueren || 0; void grob; return b; };
export const SCHRAENKE = {
  'px-rack': { name: 'PX Rack', gruppe: 'schrank', masse: v => ({ breite: +v.breite, hoehe: +v.hoehe + 10 + (v.sockel === 'ja' ? 100 : 0), tiefe: +v.tiefe }), felder: v => [PX_HE[v.hoehe] || 43], platzTiefe: v => +v.tiefe - 160,
    luft: v => ({ vorn: v.art === 'server' ? 0.86 : 0, hinten: v.art === 'server' && v.rueck !== 'wand' ? 0.86 : 0, seiten: v.seiten === 'nein' ? 1 : 0, oben: 0.03 + (+v.luefter || 0) * 0.04, unten: 0.4, getrennt: false }), bauen: (v, o) => steht(pxBauen, v, o) },
  'nt-box': { name: 'NT Box', gruppe: 'wand', aufstellung: 'wand', masse: v => ntBoxBauen(v).masse, felder: v => [+v.he], platzTiefe: v => (v.bauart === 'dreiteilig' ? 500 : +v.tiefe) - 80, bauen: (v, o) => steht(ntBoxBauen, v, o) },
  'nt-mini-rack': { name: 'NT Mini Rack', gruppe: 'schrank', masse: v => ntMiniBauen(v).masse, felder: () => [18], platzTiefe: () => 520, bauen: (v, o) => steht(ntMiniBauen, v, o) },
  'nt-slimline': { name: 'NT Slimline', gruppe: 'wand', aufstellung: 'wand', masse: v => slimBauen(v).masse, felder: v => [+v.he], platzTiefe: () => 450, bauen: (v, o) => steht(slimBauen, v, o) },
};
