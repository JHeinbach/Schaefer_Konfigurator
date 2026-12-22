/* IS-1 Schränke der Konfigurator-Pakete: gewählte Werte → Schrank mit Unterbau, Kabelführung, Einbauten.
   grund: feste Angaben des Produkts (Türarten, Sockel im Lieferumfang, Schutzart, Fächer) */
import { Bau } from './kern.js';
import { schrank } from './is1.js';
import { bestuecken, bodenTiefe, kabelrinne, kabelmanager, schottung, bodenmodul, pduSenkrecht } from './einbau.js';
import { PDU_ARTEN } from './pdu-arten.js';

/** Wahl der 19-Zoll-Einbauten aus den Merkmalen, von oben nach unten */
export function einbauListe(w, abstand) {
  const l = [], n = k => Number(w[k]) || 0, mal = (k, t) => { for (let i = 0; i < n(k); i++) l.push({ ...t }); };
  if (w.leuchte === 'ja') l.push({ art: 'leuchte' });
  for (let i = 0; i < Math.max(n('rangier'), n('buerstenblenden')); i++) { if (i < n('rangier')) l.push({ art: 'rangierpanel', variante: w.rangierart || 'kunststoff', he: w.rangierart === 'stahl2' ? 2 : 1 }); if (i < n('buerstenblenden')) l.push({ art: 'buerstenblende' }); }
  if (w.schublade && w.schublade !== 'ohne') l.push({ art: 'schublade', he: +w.schublade });
  mal('auszugboeden', { art: 'fachboden', auszug: true, tiefe: bodenTiefe(abstand, true) }); mal('fachboeden', { art: 'fachboden', tiefe: bodenTiefe(abstand, false) || 400 }); mal('blenden', { art: 'blindblende', he: 1 }); return l;
}
export function rackBauen(w, grund) {
  const B = +w.breite, T = +w.tiefe, H = grund.hoehe ? grund.hoehe(w) : +w.hoehe, geteilt = w.tueren === '2', sockel = (w.sockel || '0').split('-'), b = new Bau(grund.name), colo = +w.abteile || 0;
  const o = { B, H, T, farbe: w.farbe, vorn: grund.vorn, hinten: grund.hinten, geteiltV: geteilt, geteiltH: geteilt, seiten: w.seiten !== 'nein', sockel: +sockel[0], sockelLuft: sockel[1] !== 'zu', luefter: (+w.luefter || 0) * 2 + (grund.luefter?.(w) || 0), dachZu: grund.dachZu?.(w), wand54: grund.wand54, faecher: colo || 1, griff: (w.schloss || 'griff') === 'griff' ? 'standard' : 'elock', rollen: w.stand === 'rollen', bodenblech: grund.bodenblech, rahmenVorn: grund.rahmenVorn?.(w) };
  const s = schrank(b, o), { g, D, G, C, BH, p, y0, stoff } = s, F = s.F;
  if (w.boden && w.boden !== 'ohne') bodenmodul(b, g, { D, G, y: y0 + p - 14, mit: w.boden === 'kabel' });
  const e0 = s.ebenen[0], yi = y0 + p;
  if (w.schottung === 'ja') schottung(b, g, { D, y: yi, h: BH, z: e0.zv, zVorn: F / 2, x: e0.x, stoff });
  if (w.kabel === 'manager') for (const q of B === 700 ? [-1] : [-1, 1]) kabelmanager(b, g, { x: q * (D / 2 - 47), y: yi, z: e0.zv, h: BH, he: { 1200: 25, 2000: 41, 2200: 45 }[H] || 41, stoff });
  if (w.kabel === 'rinne') for (const q of [-1, 1]) kabelrinne(b, g, { x: q * (D / 2 - 51), y: yi, z: -F / 2 + p + 4, h: BH, stoff });
  if (+w.pdus) { const a = PDU_ARTEN[w.pduart]; for (let i = 0; i < +w.pdus; i++) { const q = i ? 1 : -1, eng = B < 800; pduSenkrecht(b, g, { x: q * (eng ? D / 2 - 36 : (D / 2 + 248) / 2) + (B === 700 ? 0 : 0), y: yi + Math.max(10, (BH - a.L) / 2), z: eng ? e0.zh - 58 : e0.zh + 14, art: { ...a, farbe: w.pdufarbe || a.farbe, leitung: null } }); } }
  bestuecken(b, s.ebenen, einbauListe(w, e0.zv - e0.zh), stoff);
  b.masse = { breite: B, hoehe: H + +sockel[0], tiefe: T };
  b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.62, 0.22, -1.4] }, { id: 'hintenoffen', name: 'Rückseite offen', richtung: [-0.5, 0.2, -1.4], offen: true }, { id: 'griff', name: 'Griff', richtung: [-0.35, 0.12, 1], ziel: [-C / 2 + 30, y0 + s.A / (colo || 2) * (colo ? 0.5 : 1), F / 2], groesse: 260 }, { id: 'ebene', name: 'Lochung', richtung: [0.35, 0.2, 1], ziel: [B / 2 - 60, y0 + 170, F / 2 - 60], groesse: 330, offen: true }, { id: 'dach', name: 'Dach', richtung: [-0.5, 1.3, 1], ziel: [0, s.oben, 0], groesse: B * 1.1 }];
  return b;
}
