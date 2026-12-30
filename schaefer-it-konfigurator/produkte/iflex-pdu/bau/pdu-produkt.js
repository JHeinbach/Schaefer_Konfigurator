/* Aufstellung einer Steckdosenleiste als einzelnes Produkt: lange Typen stehen senkrecht, 19-Zoll-Typen liegen mit der Front nach vorn */
import { Bau, X, Y, NZ } from './kern.js';
import { pdu, easynet } from './pdu.js';
import { PDU_ARTEN } from './pdu-arten.js';
import { EASYNET } from './easynet-arten.js';
import { mass } from './masse.js';
export const PDU_FARBE = { schwarz: '#1B1C1F', blau: '#0F6FC0', rot: '#D92B1C', gelb: '#D9C514', gruen: '#2E8B4A', orange: '#E07A1C', silber: '#C6C9CC' };
const U = 70; // Abstand vom Boden bei stehender Leiste: kleine Standfläche nur für die Ansicht, kein Lieferteil
function stellen(b, L, T, bauen, hoch = 60) { // hoch: Höhe der Mitte über dem Boden, wenn die PDU liegt
  if (L < 700) { const g = b.gruppe('Lage', [-L / 2, hoch, 0], {}), u = 14 - hoch; bauen(g, [[L + 120, -20, -T / 2 - 30], [L + 130, u, -T / 2 - 120], [L - 60, u, -T / 2 - 190], [L - 260, -15, -T / 2 - 200]]); b.masse = { breite: L, hoehe: hoch + 33, tiefe: T }; return; }
  const g = b.gruppe('Lage', [0, U + 90 + L, 0], { dreh: [0, 0, -90] }); bauen(g, [[L + 62, 0, -T / 2], [L + 112, 20, -T / 2 - 20], [L + 114, 120, -T / 2 - 20], [L + 104, 330, -T / 2 + 40]]); b.masse = { breite: T === 44 ? 44.4 : 65, hoehe: U + 90 + L, tiefe: T };
}
const ansichten = (b, L) => { b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.7, 0.2, -1.2] }, { id: 'dosen', name: 'Steckdosen', richtung: [0.5, 0.25, 1], ziel: L < 700 ? [0, 60, 0] : [0, 130 + L * 0.6, 0], groesse: 260 }, { id: 'feld', name: 'Anschlussfeld', richtung: [0.45, 0.2, 1], ziel: L < 700 ? [L / 2 - 60, 60, 0] : [0, 190, 0], groesse: 230 }]; return b; };
/** Merkmale des Produkts → Typ aus dem Katalog (pdu-arten.js, easynet-arten.js) */
export const iflexTyp = w => Object.values(PDU_ARTEN).find(x => x.art === w.art && x.rcm === (w.rcm === 'ja') && x.eingang === w.eingang && `${x.c13}-${x.c19}-${x.schuko}` === w.dosen) || PDU_ARTEN['7860206'];
export const easynetTyp = w => Object.values(EASYNET).find(x => x.eingang === w.eingang && `${x.c13}-${x.c19}-${x.schuko}` === w.dosen && (x.zusatz.join('-') || 'ohne') === w.zusatz) || EASYNET['7805100'];
export function iflexBauen(w) {
  const a = iflexTyp(w), b = new Bau('iFlex Rack PDU');
  stellen(b, a.L, a.doppelt ? 105 : 52.6, (g, leitung) => { const p = pdu(b, g, { ...a, farbe: PDU_FARBE[w.farbe], usv: w.ueberspannung === 'ja', speisung: 'A', leitung });
    if (w.winkel !== 'ohne' && a.L > 460) for (const q of [45, a.L - 45]) { const br = w.winkel === 'doppelt' ? 150 : 80; b.kant('Montagewinkel iFlex', 'zink', { o: [q - 15, 0, -60.6], u: Y, v: NZ, laenge: 30, punkte: [[40, 0], [40 - br, 0], [40 - br, 30]].reverse(), t: 1.5, r: 1.5, in: p }); }
    if (w.sensor === 'ja') { const q = a.L - 190; b.kasten('Temperatur- und Feuchtesensor', 'schwarz', q, q + 55, 40, 58, -32, -8, { r: 2, achse: 'z', in: p }); for (let i = 0; i < 5; i++) b.kasten('Lüftungsschlitz', 'matt', q + 8 + i * 7, q + 11 + i * 7, 43, 55, -8, -7.9, { achse: 'z', in: p, still: true }); b.rohr('Sensorleitung', 'kabel:#C9CBCC', 4, [[q + 55, 49, -20], [q + 80, 49, -16], [q + 110, 34, 12], [q + 116, 8, 14], [q + 116, 8, 2]], { ecke: 10, in: p }); } }, w.winkel === 'doppelt' && a.L > 460 ? 112 : 60);
  return ansichten(b, a.L);
}
/** xFlex: Ausgangsgruppen je Einspeisung, Grenzen nach Datenblatt 0220/04.25 (S. 1: Gehäuse 209 bis 2.400 mm, S. 2: Zahl der Steckdosen) */
const XFLEX_GRUPPEN = { c20: 1, cee1: 1, cee1gross: 2, cee3: 3, cee3gross: 6 };
export const XFLEX = { min: 209, max: 2400, dosen: { basic: 108, eingang: 108, ausgang: 60, schalten: 60, alles: 60 } };
/** Länge des Gehäuses in mm: Teilungen aus dem Maßregister (Gruppe pdu), dazu Sicherungen, Kommunikationsmodul und Schutzmodul. Die Länge steht in keiner Unterlage, sie ist aus den iFlex-Längen abgeleitet */
export function xflexLaenge(w) {
  const gruppen = XFLEX_GRUPPEN[w.eingang];
  const dosen = +w.c13 * mass('pdu', 'teilung13') + +w.c19 * mass('pdu', 'teilung19') + +w.schuko * mass('pdu', 'teilungS');
  const module = (w.eingang.endsWith('gross') ? gruppen * 26 : 0) + (w.art !== 'basic' ? 160 : 0) + (w.ueberspannung === 'ja' ? 60 : 0);
  return Math.max(XFLEX.min, Math.round((dosen + module + 60 + gruppen * 12) / 5) * 5);
}
export function xflexBauen(w) {
  const e = XFLEX_GRUPPEN[w.eingang], L = xflexLaenge(w), T = w.tiefe === '105' ? 105 : 52.6, usv = w.ueberspannung === 'ja', b = new Bau('xFlex Rack PDU');
  stellen(b, L, T, (g, leitung) => pdu(b, g, { L, c13: +w.c13, c19: +w.c19, schuko: +w.schuko, gruppen: e, sicherung: w.eingang.endsWith('gross'), phasen3: e % 3 === 0, art: w.art, modul: w.art !== 'basic', usv, versatzModul: usv ? 58 : 0, rcm: w.rcm === 'ja', doppelt: T > 60, farbe: PDU_FARBE[w.farbe], eingang: w.eingang, leitung })); b.laenge = L; return ansichten(b, L);
}
export function easynetBauen(w) {
  const a = easynetTyp(w), b = new Bau('EasyNet Rack PDU');
  const bauen = (g, leitung) => { const q = b.gruppe('PDU', [22, 0, 0], { in: g }); easynet(b, q, { ...a, leitung: leitung.map(([x, y, z]) => [x - 40, y, z]) }); }; stellen(b, a.L, 44, bauen); return ansichten(b, a.L);
}
void X;
