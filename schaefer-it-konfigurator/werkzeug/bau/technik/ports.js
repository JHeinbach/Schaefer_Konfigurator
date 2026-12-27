/* =====================================================================
   Portfelder von Switches, Firewalls und Routern
   ---------------------------------------------------------------------
   Jede Funktion zeichnet eine Frontplatte mit Ausschnitten, Buchsenrahmen und Portleuchten in eine Höheneinheit ab y0
   und gibt die Mitten der Buchsen zurück: dort setzen die Kabel an. Reihenfolge: Spalte für Spalte, oben vor unten.
   Buchsenmaße: RJ45 11,8 × 10,4, SFP 14,4 × 9,4, QSFP 19,4 × 10, OSFP 23 × 13 mm (sichtbare Öffnung, gerundet)
   ===================================================================== */
import { H, S } from './blatt.js';
import { buchsenrahmen } from './teile.js';

const OBEN = 1, REIHEN = [OBEN, 0];
const yVon = j => 11.5 + j * 17.5;

/** Frontplatte mit Buchsen: felder [{ x, y, b, h }] (y ab y0), gruppen für die Fernansicht [[x0, x1] …] */
export function portplatte(bl, y0, stoff, felder, { x0 = -214, x1 = 214, rahmen = S.port, gruppen = [], he = 1 } = {}) {
  const h = H(he), l = felder.map(f => [f.x, y0 + f.y, f.b, f.h]);
  bl.blech('Portfeld', stoff, x0, x1, y0 + 1, y0 + h - 0.4, 0, 2, { r: 1, loecher: bl.flach ? [] : l });
  buchsenrahmen(bl, l.filter(f => f[2] < 13), 2, rahmen);
  buchsenrahmen(bl, l.filter(f => f[2] >= 13), 2, rahmen === S.gold ? S.port : rahmen);
  // Fernansicht: je Reihe ein Streifen für die Ports und einer für die Uplinks
  const fern = gruppen.length > 3 ? [[gruppen[0][0], gruppen.at(-2)[1]], gruppen.at(-1)] : gruppen;
  if (bl.fern) for (const [a, c] of fern) for (const j of REIHEN) bl.platte('Ports', S.tief, a, c, y0 + yVon(j) - 6.4, y0 + yVon(j) + 4.4, 2, 2.2);
  else if (!bl.flach) for (const f of felder) if (f.b < 13) bl.platte('RJ45 Kontakte', S.gold, f.x - 4, f.x + 4, y0 + f.y + 2.6, y0 + f.y + 3.8, 0, 0.5);
}
/** 48 oder 24 × RJ45 und bis zu 6 Uplinks. Rückgabe { vorn, uplink } */
export function rj45Feld(bl, y0 = 0, { stoff = S.dunkel, spalten = 24, uplinks = 6, versatz = 0, rahmen } = {}) {
  const vorn = [], uplink = [], felder = [], xb = i => -207 + versatz + i * 14 + Math.floor(i / 6) * 4;
  for (let i = 0; i < spalten; i++) for (const j of REIHEN) {
    const x = xb(i) + 7, y = yVon(j);
    felder.push({ x, y: y - 1, b: 11.8, h: 10.4 });
    vorn.push([x, y0 + y, bl.dz + 2]);
  }
  for (let i = 0; i < Math.ceil(uplinks / 2); i++) for (const j of REIHEN) {
    const x = 156 + i * 21, y = yVon(j);
    felder.push({ x, y: y - 1, b: 17.6, h: 9.4 });
    uplink.push([x, y0 + y, bl.dz + 2]);
  }
  const gruppen = Array.from({ length: spalten / 6 }, (_, k) => [xb(k * 6) + 1, xb(k * 6 + 5) + 13]);
  if (uplinks) gruppen.push([147, 147 + Math.ceil(uplinks / 2) * 21]);
  portplatte(bl, y0, stoff, felder, { gruppen, rahmen });
  bl.leds(`ports|${spalten}`, -207 + versatz, y0 + 18.4, spalten * 14.5, 3.2, 2);
  return { vorn, uplink };
}
/** 48 × SFP28 und 6 × QSFP28 */
export function sfpFeld(bl, y0 = 0, { stoff = S.dunkel, spalten = 24, uplinks = 6 } = {}) {
  const vorn = [], uplink = [], felder = [], xb = i => -209 + i * 14.9 + Math.floor(i / 12) * 3;
  for (let i = 0; i < spalten; i++) for (const j of REIHEN) {
    const x = xb(i) + 7.45, y = yVon(j);
    felder.push({ x, y: y - 1, b: 13.1, h: 9.4 });
    vorn.push([x, y0 + y, bl.dz + 2]);
  }
  for (let i = 0; i < Math.ceil(uplinks / 2); i++) for (const j of REIHEN) {
    const x = 162 + i * 19.6, y = yVon(j);
    felder.push({ x, y: y - 1, b: 18.4, h: 9.8 });
    uplink.push([x, y0 + y, bl.dz + 2]);
  }
  const gruppen = Array.from({ length: spalten / 6 }, (_, k) => [xb(k * 6) + 1, xb(k * 6 + 5) + 14]);
  portplatte(bl, y0, stoff, felder, { gruppen: [...gruppen, [153, 152 + Math.ceil(uplinks / 2) * 19.6]] });
  bl.leds(`ports|${spalten}`, -209, y0 + 18.4, spalten * 14.9 + 3, 3.2, 2);
  return { vorn, uplink };
}
/** 32 große Käfige (QSFP, OSFP); die letzten vier gelten als Uplink */
export function qsfpFeld(bl, y0 = 0, { stoff = S.dunkel, breit = 19.4, hoch = 10 } = {}) {
  const vorn = [], uplink = [], felder = [], xm = i => -194 + i * 23.6 + Math.floor(i / 4) * 3;
  for (let i = 0; i < 16; i++) for (const j of REIHEN) {
    const x = xm(i), y = yVon(j);
    felder.push({ x, y: y - 1, b: breit, h: hoch });
    (j === OBEN && i > 13 ? uplink : vorn).push([x, y0 + y, bl.dz + 2]);
  }
  portplatte(bl, y0, stoff, felder, { gruppen: Array.from({ length: 4 }, (_, k) => [xm(k * 4) - 10, xm(k * 4 + 3) + 10]) });
  bl.leds('ports|16', -206, y0 + 18.4, 386, 3.2, 2);
  return { vorn, uplink };
}
