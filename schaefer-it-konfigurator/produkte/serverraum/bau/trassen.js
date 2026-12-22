/* =====================================================================
   Kabeltrassen über den Racks: Systemträger für Kabeltrassen und das Kabelmanagementsystem (Rack-Katalog S. 32 und 38–41)
   ---------------------------------------------------------------------
   Alle Kanäle laufen in x oder z auf Höhe y (Unterkante des Kanals). Breiten 30 bis 600, Höhe bis 100; Farben Gelb, Orange, Schwarz.
   Inhalt: systemtraeger · kanal · kreuzung (auch T-Stück und Bogen über die offenen Seiten) · auslass („Wasserfall“) · endkappe
   ===================================================================== */
import { X, Y, Z, NX, rechteck, kreis, vieleck, reihe } from './kern.js';
import { mass } from './masse.js';
const M = n => mass('trasse', n), RAD = Math.PI / 180;
export const TRASSENFARBE = { gelb: 'kunststoff:#F0BE00', orange: 'kunststoff:#E95B0C', schwarz: 'kunststoff:#3A3C3F' };

/** Systemträger 100 mm hoch, Stahlblech 1,5 verzinkt: läuft über die Schranktiefe von Dachschraube zu Dachschraube. x = Lage, y = Dachfläche, l = Abstand der Dachschrauben, z = Mitte */
export function systemtraeger(b, ziel, { x, y, l, z = 0 }) {
  const [h, t, fuss, schraeg, fl] = M('traeger'), g = b.gruppe('Systemträger', [x, y, z], { in: ziel }), a = l / 2 - fuss, o = a - schraeg, n = l > 1000 ? 4 : 3, [lb, lh] = M('traegerLoch'), teilung = 2 * o / n;
  const loch = m => { const x0 = m - lb / 2, x1 = m + lb / 2, y0 = h * 0.24, y1 = y0 + lh, q = Math.tan(Math.PI / 8), r = 14; return vieleck([[x0 + r, y0, 0], [x1 - r, y0, q], [x1, y0 + r, 0], [x1, y1 - r, q], [x1 - r, y1, 0], [x0 + r + 10, y1, q], [x0, y1 - r - 6, 0], [x0, y0 + r, q]]); };
  b.prisma('Systemträger Steg', 'zink', { o: [0, 0, 0], u: Z, v: Y, t, kontur: vieleck([[-a, 0], [a, 0], [o, h], [-o, h]]), loecher: reihe(n, -o + teilung / 2, 0, teilung, 0, loch), in: g });
  b.prisma('Systemträger Auflage', 'zink', { o: [-fl, h - t, 0], u: Z, v: X, t, kontur: rechteck(-o, 0, o, fl, 1), loecher: reihe(Math.floor((2 * o - 30) / 25), -Math.floor((2 * o - 30) / 25 - 1) * 12.5, fl * 0.42, 25, 0, (p, q) => kreis(p, q, 7)), in: g });
  for (const s of [-1, 1]) { b.prisma('Systemträger Fuß', 'zink', { o: [-28, 0, 0], u: Z, v: X, t, kontur: s > 0 ? vieleck([[a - 40, 0], [l / 2 + 12, 0], [l / 2 + 12, 9], [l / 2 - 8, 9], [l / 2 - 8, 19], [l / 2 + 12, 19], [l / 2 + 12, 28], [a - 40, 28]]) : vieleck([[-l / 2 - 12, 0], [40 - a, 0], [40 - a, 28], [-l / 2 - 12, 28], [-l / 2 - 12, 19], [-l / 2 + 8, 19], [-l / 2 + 8, 9], [-l / 2 - 12, 9]]), in: g }); }
  return y + h;
}
/** Achsen eines Kanals: richtung 'x' oder 'z'; längs, quer */
const achsen = r => (r === 'z' ? { L: Z, Q: NX, von: (a, q, y) => [-q, y, a] } : { L: X, Q: Z, von: (a, q, y) => [a, y, q] });
/** Gerader Kanal von a bis e (längs) mit Mitte m (quer), Unterkante y; Elemente 2 m lang mit Verbindungsschlitzen, Verbinder über den Stößen */
export function kanal(b, ziel, { r = 'x', a, e, m, y, breite, hoehe = 100, farbe = 'gelb' }) {
  const stoff = TRASSENFARBE[farbe], t = M('wand'), [L0, sl, sb, luft] = M('element'), g = b.gruppe('Kabeltrasse', [0, 0, 0], { in: ziel }), ax = achsen(r), q0 = r === 'z' ? -m : m, w = breite / 2;
  for (let s = a; s < e - 1; s += L0) { const l = Math.min(L0, e - s) - luft, p = ax.von(s + luft / 2, q0, y), enden = l > 160 ? [30, l - 30] : [], sch = (c, d) => enden.flatMap(i => d.map(k => rechteck(i - sb / 2, k - sl / 2, i + sb / 2, k + sl / 2, sb / 2 - 0.1)));
    // Querschnitt in (quer, hoch), Länge in Richtung quer × hoch
    const Lr = r === 'z' ? [0, 0, -1] : NX, o = [0, 1, 2].map(i => p[i] + (Lr[i] ? -Lr[i] * l : 0));
    b.kant('Trassenelement', stoff, { o, u: ax.Q, v: Y, laenge: l, punkte: [[-w, hoehe], [-w, 0], [w, 0], [w, hoehe]], t, r: 4, loecher: [sch(0, [hoehe * 0.42]), sch(0, breite > 180 ? [breite * 0.25, breite * 0.75] : [breite / 2]), sch(0, [hoehe * 0.58])], in: g, still: true });
    if (s > a) for (const k of [-1, 1]) { const c = ax.von(s, q0 + k * (w + 2.4), y + hoehe * 0.5); b.kasten('Verbinder', 'schwarz', c[0] - (r === 'x' ? 44 : 2.2), c[0] + (r === 'x' ? 44 : 2.2), c[1] - 26, c[1] + 26, c[2] - (r === 'x' ? 2.2 : 44), c[2] + (r === 'x' ? 2.2 : 44), { in: g, still: true }); } }
  return g;
}
/** Viertelrohr als senkrechte Wand (Biegeradiusbegrenzung): Mitte (cx, cz), Radius r, Winkel a0 bis a1 in Grad in der Draufsicht (x nach rechts, z nach vorn) */
function bogenwand(b, g, stoff, cx, cz, r, a0, a1, y, h, t) { const w = (a1 - a0) * RAD, q = Math.tan(w / 4), P = (rr, a) => [cz + rr * Math.sin(a * RAD), cx + rr * Math.cos(a * RAD)]; b.prisma('Biegeradiusbegrenzung', stoff, { o: [0, y, 0], u: Z, v: X, t: h, kontur: vieleck([[...P(r, a0), -q], [...P(r, a1), 0], [...P(r + t, a1), q], [...P(r + t, a0), 0]]), in: g, still: true }); }
/** Kreuzung, T-Stück oder Bogen: offen = Seiten, an denen Kanäle anschließen ('x+', 'x-', 'z+', 'z-'); bx = Breite der Kanäle in x-Richtung, bz = in z-Richtung. Rückgabe: halbe Baulänge [in x, in z] */
export function kreuzung(b, ziel, { x, z, y, bx, bz, offen, hoehe = 100, farbe = 'gelb' }) {
  const stoff = TRASSENFARBE[farbe], t = M('wand'), R = M('bogen'), hx = bz / 2 + R, hz = bx / 2 + R, g = b.gruppe('Kabeltrasse Verbindung', [x, 0, z], { in: ziel }), hat = s => offen.includes(s);
  // Boden: Kreuzform mit gerundeten Innenecken
  const q = Math.tan(Math.PI / 8), p = [], ex = [hat('x-') ? hx : bz / 2, hat('x+') ? hx : bz / 2], ez = [hat('z-') ? hz : bx / 2, hat('z+') ? hz : bx / 2], ecke = (sx, sz) => { const ox = hat(sx > 0 ? 'x+' : 'x-'), oz = hat(sz > 0 ? 'z+' : 'z-'), cx = sx * (bz / 2), cz = sz * (bx / 2), X1 = sx * (sx > 0 ? ex[1] : ex[0]), Z1 = sz * (sz > 0 ? ez[1] : ez[0]); return { ox, oz, cx, cz, X1, Z1, sx, sz }; };
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const e = ecke(sx, sz); // im Uhrzeigersinn in der Ebene (z, x)
    const a = [e.cz, e.X1], c = [e.Z1, e.cx]; if (e.ox && e.oz) { p.push(...(sx * sz > 0 ? [[a[0], a[1], q], [c[0], c[1], 0]] : [[c[0], c[1], q], [a[0], a[1], 0]])); bogenwand(b, g, stoff, sx * (bz / 2 + R), sz * (bx / 2 + R), R, sx > 0 ? (sz > 0 ? 180 : 90) : (sz > 0 ? 270 : 0), sx > 0 ? (sz > 0 ? 270 : 180) : (sz > 0 ? 360 : 90), y, hoehe, t); }
    else p.push([e.oz ? e.Z1 : e.cz, e.ox ? e.X1 : e.cx, 0]); }
  b.prisma('Trassenboden', stoff, { o: [0, y, 0], u: Z, v: X, t, kontur: vieleck(p), in: g, still: true });
  // Geschlossene Seiten
  const wand = (n, x0, x1, z0, z1) => b.kasten(n, stoff, x0, x1, y, y + hoehe, z0, z1, { in: g, still: true }); if (!hat('x+')) wand('Seitenwand', bz / 2 - t, bz / 2, -ez[0], ez[1]); if (!hat('x-')) wand('Seitenwand', -bz / 2, -bz / 2 + t, -ez[0], ez[1]); if (!hat('z+')) wand('Seitenwand', -ex[0], ex[1], bx / 2 - t, bx / 2); if (!hat('z-')) wand('Seitenwand', -ex[0], ex[1], -bx / 2, -bx / 2 + t);
  return [hx, hz];
}
/** Endkappe am Ende eines Kanals; s = Richtung nach außen */
export function endkappe(b, ziel, { r = 'x', a, m, y, breite, hoehe = 100, farbe = 'gelb', s = 1 }) { const t = M('wand'), c = [a, a + s * t].sort((p, q) => p - q), w = breite / 2; if (r === 'x') b.kasten('Endkappe', TRASSENFARBE[farbe], c[0], c[1], y, y + hoehe, m - w, m + w, { in: ziel, still: true }); else b.kasten('Endkappe', TRASSENFARBE[farbe], m - w, m + w, y, y + hoehe, c[0], c[1], { in: ziel, still: true }); }
/** Seitenauslass „Wasserfall“: gebogene Rutsche von der Oberkante der Seitenwand nach unten. Kanal läuft in x; s = Seite (±1 in z), zw = Außenfläche der Seitenwand, y = Unterkante des Kanals, tief = Länge nach unten */
export function auslass(b, ziel, { x, zw, y, s, breite = 110, hoehe = 100, farbe = 'gelb', tief = 60 }) {
  const stoff = TRASSENFARBE[farbe], t = M('wand'), R = M('auslass'), g = b.gruppe('Seitenauslass', [x - breite / 2, y + hoehe - 34, zw + s * 1], { in: ziel }), q = Math.tan(Math.PI / 8), S = s > 0 ? 1 : -1, P = ([a, h, bu = 0]) => [h, a * S, bu * -S]; // Umriss in (hoch, nach außen)
  // Rücken: Viertelbogen (Mitte unten innen) und gerades Stück
  const rueck = [[-18, 0, 0], [0, 0, -q], [R, -R, 0], [R, -R - tief, 0], [R + t, -R - tief, 0], [R + t, -R, q], [0, t, 0], [-18, t, 0]]; b.prisma('Seitenauslass Rutsche', stoff, { o: [0, 0, 0], u: Y, v: Z, t: breite, kontur: vieleck(rueck.map(P)), in: g, still: true });
  const lippe = [[-18, 0, 0], [0, 0, -q], [R, -R, 0], [R, -R - tief, 0], [R + 34, -R - tief, 0], [R + 34, -R, q], [0, 34, 0], [-18, 34, 0]]; for (const xl of [0, breite - t]) b.prisma('Seitenauslass Wange', stoff, { o: [xl, 0, 0], u: Y, v: Z, t, kontur: vieleck(lippe.map(P)), in: g, still: true });
  return { y: y + hoehe - 34, R };
}
/** Gitterrinne aus verzinktem Draht, 60 mm hoch, für Kabel im Doppelboden: Längsdrähte und Bügel alle 100 mm. Lage wie bei kanal() */
export function gitterrinne(b, ziel, { r = 'x', a, e, m, y, breite, hoehe = 60 }) {
  const g = b.gruppe('Gitterrinne', [0, 0, 0], { in: ziel }), d = 4, w = breite / 2, quer = (x0, x1, y0, y1, q0, q1) => (r === 'x' ? b.kasten('Gitterrinne', 'zink', x0, x1, y0, y1, q0, q1, { in: g, still: true }) : b.kasten('Gitterrinne', 'zink', q0, q1, y0, y1, x0, x1, { in: g, still: true }));
  for (const q of [m - w, m - w / 3, m + w / 3, m + w - d]) quer(a, e, y, y + d, q, q + d); for (const q of [m - w, m + w - d]) quer(a, e, y + hoehe - d, y + hoehe, q, q + d); for (let s = a + 20; s < e; s += 100) { quer(s, s + d, y - d, y, m - w, m + w); for (const q of [m - w - d, m + w]) quer(s, s + d, y - d, y + hoehe, q, q + d); } return g;
}
