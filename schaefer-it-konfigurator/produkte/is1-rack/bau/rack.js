/* IS-1 Rack: gewählte Werte → Schrank mit Unterbau, Kabelführung, Einbauten. Türen, Wände, Dach und Sockel sind frei kombiniert,
   die Schrankart (art) legt fest, was dazugehört: Bodenblech, Schutzart, Lüfter, Abteile */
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
/** Türwert (Ziffer der Artikelnummer) → Bauart und Flügelzahl */
const TUER = { loch: ['loch', 0], glas: ['glas', 0], zu: ['zu', 0], loch2: ['loch', 1], glas2: ['glas', 1], zu2: ['zu', 1], wand: ['wand', 0], ohne: ['ohne', 0] };
export const HE_JE_FACH = { 2: { 600: { 2000: 20, 2200: 22 }, 800: { 2000: 21, 2200: 23 } }, 3: { 600: { 2000: 13, 2200: 14 }, 800: { 2000: 13, 2200: 15 } } };
export function rackBauen(w) {
  const B = +w.breite, T = +w.tiefe, H = +w.hoehe, sockel = (w.sockel || '0').split('-'), b = new Bau('IS-1 Rack'), k = { colo2: 2, colo3: 3 }[w.art] || 1, ip = w.art === 'ip54', [vorn, gV] = TUER[w.vorn], [hinten, gH] = TUER[w.hinten];
  const o = { B, H, T, farbe: w.farbe, vorn, hinten, geteiltV: !!gV, geteiltH: !!gH, seiten: w.seiten !== 'nein', sockel: +sockel[0], sockelLuft: sockel[1] !== 'zu', luefter: w.dach === 'zu' ? 0 : (+w.luefter || 0) * 2 + (w.art === 'netzluft' ? 2 : 0), dachZu: w.dach === 'zu', wand54: ip, faecher: k, kanal: k > 1 ? KANAL(B) : null, heJeFach: k > 1 ? Array(k).fill(HE_JE_FACH[k][B][H]) : null, griff: !w.schloss || w.schloss === 'griff' ? 'standard' : w.schloss, rollen: w.stand === 'rollen' && w.sockel === '0', bodenblech: ip || k > 1, rahmenVorn: k > 1 && B === 600 && T === 1200 ? 162 : undefined };
  const s = schrank(b, o), { g, D, G, C, BH, p, y0, stoff } = s, F = s.F, e0 = s.ebenen[0], yi = y0 + p;
  if (w.boden && w.boden !== 'ohne' && !o.bodenblech) bodenmodul(b, g, { D, G, y: yi - 14, mit: w.boden === 'kabel' });
  if (k > 1) coloAusbau(b, g, s, { B, T, k });
  if (w.schottung === 'ja') schottung(b, g, { D, y: yi, h: BH, z: e0.zv, zVorn: F / 2, x: e0.x, stoff });
  if (w.kabel === 'manager') for (const q of B === 700 ? [-1] : [-1, 1]) kabelmanager(b, g, { x: q * (D / 2 - 47), y: yi, z: e0.zv, h: BH, he: { 1200: 25, 2000: 41, 2200: 45 }[H] || 41, stoff });
  if (w.kabel === 'rinne') for (const q of [-1, 1]) kabelrinne(b, g, { x: q * (D / 2 - 51), y: yi, z: -F / 2 + p + 4, h: BH, stoff });
  if (+w.pdus && k === 1) { const a = PDU_ARTEN[w.pduart]; for (let i = 0; i < +w.pdus; i++) { const q = i ? 1 : -1, eng = B < 800; pduSenkrecht(b, g, { x: q * (eng ? D / 2 - 36 : (D / 2 + 254) / 2), y: yi + Math.max(10, (BH - a.L) / 2), z: eng ? e0.zh - 64 : e0.zh + 14, art: { ...a, farbe: w.pdufarbe || a.farbe, leitung: null } }); } }
  bestuecken(b, s.ebenen, einbauListe(w, e0.zv - e0.zh), stoff);
  b.masse = { breite: B, hoehe: H + +sockel[0], tiefe: T };
  const gy = y0 + s.A / 2 + (k === 2 ? -s.A / 4 : 0), zu = vorn !== 'ohne' && vorn !== 'wand';
  b.ansichten = [{ id: 'hero', name: 'Perspektive', richtung: [-0.6, 0.2, 1.4] }, { id: 'offen', name: 'Innenraum', richtung: [-0.52, 0.2, 1.3], offen: true }, { id: 'hinten', name: 'Rückseite', richtung: [0.62, 0.22, -1.4] }, { id: 'hintenoffen', name: 'Rückseite offen', richtung: [0.5, 0.2, -1.4], offen: true }, ...(zu ? [{ id: 'griff', name: 'Griff', richtung: [-0.35, 0.12, 1], ziel: [(gV ? 24 : -C / 2 + 26), gy, F / 2], groesse: 260 }] : []), { id: 'ebene', name: '19-Zoll-Ebene', richtung: [-0.35, 0.2, 1], ziel: [B / 2 - 130, y0 + 170, F / 2 - 90], groesse: 330, offen: true }, { id: 'dach', name: 'Dach', richtung: [-0.5, 1.3, 1], ziel: [0, s.oben, 0], groesse: B * 1.1 }];
  return b;
}
const KANAL = B => [B >= 800 ? 96 : 60, 58];   // Breite und Tiefe eines Kabelkanals
/** Colocation: seitliche Luftschottung je Abteil (ab Breite 800) und getrennte Kabelkanäle mit Trennsteg von unten in jedes höhere Abteil */
function coloAusbau(b, g, s, { B, k }) {
  const { D, F, p, y0, BH, teilung } = s, grenzen = s.ebenen.map((e, i) => [i ? y0 + teilung.trenn[i - 1] + teilung.schicht / 2 + 1 : y0 + p + 1, i < k - 1 ? y0 + teilung.trenn[i] - teilung.schicht / 2 - 1 : y0 + p + BH - 1]);
  if (B >= 800) s.ebenen.forEach((e, i) => { const [a, c] = grenzen[i]; for (const q of [-1, 1]) { const x0 = q > 0 ? 254 : -D / 2 + 1; b.wanne('Luftschottung', 'zink', { o: [x0, a, e.zv - 4], b: D / 2 - 255, h: c - a, t: 1, r: 1, kanten: { [q > 0 ? 'rechts' : 'links']: [18] }, in: g }); } });
  const [bk, tk] = KANAL(B), z1 = -F / 2 + p + 10; for (let i = 1; i < k; i++) { const q = i === 1 ? -1 : 1, h = teilung.trenn[i - 1] - p + teilung.schicht / 2 - 2, x0 = q > 0 ? D / 2 - bk - 10 : -D / 2 + 10, k2 = b.gruppe('Kabelkanal', [x0, y0 + p + 1, z1 + tk], { in: g });
    b.wanne('Kabelkanal', 'zink', { b: bk, h, t: 1, r: 1, kanten: { links: [tk], rechts: [tk] }, in: k2 }); b.kasten('Trennsteg', 'zink', bk * 0.45, bk * 0.45 + 1, 0, h, -tk, -1.1, { in: k2 }); }
}
