/* Luftführung als Pfeile: Blau ist Zuluft vor der Front, Rot ist Abluft hinter dem Schrank. Nur Ansicht */
import { X, Z, vieleck } from './kern.js';
export const LUFT = { kalt: 'luft:#2E9BEA', warm: 'luft:#E8502E' };
/** Flacher Pfeil in Richtung +z oder −z ab [x, y, z], l lang */
export function pfeil(b, g, art, [x, y, z], l, r = 1, br = 70) { const h = br / 2, s = l - br * 1.1; b.prisma('Luftpfeil', LUFT[art], { o: [x, y, z], u: Z, v: X, t: 10, kontur: vieleck([[0, -h * 0.45], [r * s, -h * 0.45], [r * s, -h], [r * l, 0], [r * s, h], [r * s, h * 0.45], [0, h * 0.45]]), in: g, still: true }); }
/** Pfeile eines Racks: vorn hinein, hinten hinaus. kuehler: umgekehrt, kalte Luft vorn heraus */
export function luftPfeile(b, ziel, { T, y0, H, kuehler = false, breite = 800 }) {
  const g = b.gruppe('Luftführung', [0, 0, 0], { in: ziel }), xs = kuehler ? [0] : breite < 700 ? [-120, 120] : [-170, 170]; g.beiwerk = true;
  for (const f of [0.24, 0.52, 0.8]) for (const x of xs) { const y = y0 + H * f; if (kuehler) { pfeil(b, g, 'kalt', [x, y, T / 2 + 60], 330, 1, 110); pfeil(b, g, 'warm', [x, y, -T / 2 - 400], 330, 1, 110); } else { pfeil(b, g, 'kalt', [x, y, T / 2 + 380], 320, -1); pfeil(b, g, 'warm', [x, y, -T / 2 - 60], 320, -1); } }
}
