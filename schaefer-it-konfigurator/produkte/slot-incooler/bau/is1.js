/* =====================================================================
   IS-1 – Rahmen, 19-Zoll-Ebenen, Türen und Verkleidung aller IS-1 Schränke (auch Grundlage für SideCooler, Edge und OCP)
   Maße: masse.js (Gruppe is1), überwiegend aus den Produktfotos von SCHÄFER eingemessen (docs/IS1-VERMESSUNG.md).
   Lage: Mitte des Schranks auf dem Boden; y0 = Unterkante des Rahmens. Fast alle Anbauteile sitzen auf einem 125-mm-Raster ab Rahmenmitte (raster()).
   Inhalt: masse() · raster() · rahmen() · lochwinkel() · ebenen() · griff() · tuer() · seitenwand() · strebe() · dach() · fuesse() · sockel() · coloTeilung() · schrank()
   ===================================================================== */
import { X, Y, Z, NX, NY, NZ, rechteck, feldMitte, kreis, langloch, sechseck, reihe, kreuz, vieleck } from './kern.js';
import { mass, N } from './masse.js';
const M = n => mass('is1', n);
export const HE = N.he;
export const HE_ZAHL = { 1200: 25, 1800: 38, 2000: 43, 2200: 47 };

/** Hauptmaße eines Schranks: C, F, A außen, D, G, BH licht */
export function masse(o) { const p = M('profil'), C = o.B - M('abzugB'), F = o.T - M('abzugT'), A = o.H - M('abzugH'); return { C, F, A, D: C - 2 * p, G: F - 2 * p, BH: A - 2 * p, p }; }
/** Rasterpunkte A/2 + 125·k zwischen von und bis (Höhe über Rahmenunterkante) */
export const raster = (A, von, bis) => { const t = M('dreierTeilung'), l = []; for (let k = Math.ceil((von - A / 2) / t - 1e-6); A / 2 + k * t <= bis + 1e-6; k++) l.push(A / 2 + k * t); return l; };
const naechster = (l, y) => l.reduce((a, v) => (Math.abs(v - y) < Math.abs(a - y) ? v : a), Infinity);

/** Kantprofil mit vorgegebener Längsrichtung. Querschnitt in u/v (u, v dürfen gespiegelt liegen), Material links der Laufrichtung in diesem Bild;
    loecher[i]: x ab Anfang in Längsrichtung, y ab Schenkelanfang */
function profil(b, name, stoff, { o, u, v, lang, laenge, punkte, loecher = [], ...rest }) {
  const L = kreuz(u, v); if (L[0] * lang[0] + L[1] * lang[1] + L[2] * lang[2] > 0) return b.kant(name, stoff, { o, u, v, laenge, punkte, loecher, ...rest });
  const n = punkte.length - 1, len = i => Math.hypot(punkte[i + 1][0] - punkte[i][0], punkte[i + 1][1] - punkte[i][1]), um = (l, i) => l && l.map(k => k && k.map(p => ({ x: p.x, y: len(i) - p.y, b: -p.b })));
  return b.kant(name, stoff, { o, u: v, v: u, laenge, punkte: punkte.map(([p, q]) => [q, p]).reverse(), loecher: Array.from({ length: n }, (_, i) => um(loecher[n - 1 - i], n - 1 - i) || null), ...rest });
}

/* ---------- Rahmen ---------- */
// Querschnitt, Abstände a und b von den beiden Außenflächen: Hohlprofil 20 bis 43,5 mit zwei doppelt gelegten Dichtkanten nach außen.
// Es entsteht aus zwei Schalen: innen die Winkelschale mit Rasterlochung, außen die Schale mit Dreierlochung
function holm(b, name, stoff, { o, a, c, lang, laenge: l, dreier = [], einzeln = [], schlitze = [], in: ziel }) {
  const p = M('profil'), s = M('stufe'), i = p - M('lippe'), t = M('blech'), r = M('radius'), gem = { o, u: a, v: c, lang, laenge: l, t, r, in: ziel }, [rl, rq] = M('rasterloch'), n = Math.floor((l / 2 - 14) / M('raster')), T = M('raster'), q1 = M('rasterLinie');
  const rast = y => [...reihe(2 * n + 1, l / 2 - n * T, y, T, 0, (x, z) => feldMitte(x, z, rl, rq, 1)), ...reihe(2 * n, l / 2 - n * T + T / 2, y, T, 0, (x, z) => kreis(x, z, 6))];
  const h = M('dreierSchritt'), flach = y => [...dreier.flatMap(x => [kreis(x - h, y, M('dreierAussen')), kreis(x, y, M('dreierMitte')), kreis(x + h, y, M('dreierAussen'))]), ...einzeln.map(([x, d]) => kreis(x, y, d)), ...schlitze.map(x => feldMitte(x, y, 4.5, 15, 0.5))], lo = M('lochlinie');
  profil(b, `${name} innen`, stoff, { ...gem, punkte: [[p, 0], [p, p], [0, p]], loecher: [rast(q1), rast(p - q1)] });
  profil(b, `${name} außen`, stoff, { ...gem, punkte: [[0, i], [s, i], [s, s], [i, s], [i, 0]], loecher: [null, flach(i - lo), flach(lo - s), null] });
}
export function rahmen(b, o, y0, stoff, ziel) {
  const { C, F, A, p, D, G, BH } = masse(o), x = C / 2, z = F / 2, g = b.gruppe('Grundrahmen', [0, y0, 0], { in: ziel }), dreier = raster(A, p + 60, A - p - 60).map(y => y - p);
  for (const sx of [-1, 1]) for (const sz of [1, -1]) holm(b, 'Pfosten', stoff, { o: [sx * x, p, sz * z], a: sx > 0 ? NX : X, c: sz > 0 ? NZ : Z, lang: Y, laenge: BH, dreier, einzeln: [[20.2, 4.5], [30.4, 4], [BH - 30.4, 4], [BH - 20.2, 4.5]], schlitze: [8.5, BH - 8.5], in: g });
  const eck = l => M('eckloch').flatMap((v, i) => [[v, i === 1 ? 4 : 5], [l - v, i === 1 ? 4 : 5]]), mitte = l => (l > 700 ? [l / 2] : []);
  for (const h of [0, 1]) { const oy = h ? A : 0, a = h ? NY : Y;
    for (const s of [1, -1]) holm(b, 'Holm quer', stoff, { o: [-D / 2, oy, s * z], a, c: s > 0 ? NZ : Z, lang: X, laenge: D, einzeln: eck(D), in: g });
    for (const s of [1, -1]) holm(b, 'Holm tief', stoff, { o: [s * x, oy, -G / 2], a, c: s > 0 ? NX : X, lang: Z, laenge: G, einzeln: eck(G), dreier: mitte(G), in: g });
    for (const sx of [1, -1]) for (const sz of [1, -1]) eckverbinder(b, g, sx * x, oy, sz * z, sx, h ? -1 : 1, sz, stoff); }
  return g;
}
/** Eckverbinder (Gussteil): Block hinter der Dichtkante, zwei Haken für die Verkleidung, Sechskantbolzen mit Gewinde M12 bis zum Außenmaß */
function eckverbinder(b, g, x, y, z, sx, sy, sz, stoff) {
  const p = M('profil'), s = M('stufe') - 0.4, e = M('lochlinie'), k = (n, st, a0, a1, h0, h1, c0, c1, r = {}) => { const f = (o, v, q0, q1) => (v > 0 ? [o - q1, o - q0] : [o + q0, o + q1]); b.kasten(n, st, ...f(x, sx, a0, a1), ...(sy > 0 ? [y + h0, y + h1] : [y - h1, y - h0]), ...f(z, sz, c0, c1), { in: g, ...r }); };
  k('Eckverbinder', stoff, s, p, 16, p, s, p, { r: 2.5, achse: 'y' });
  for (const [a0, a1, c0, c1] of [[s + 3, p + 8, 15, s], [15, s, s + 3, p + 8]]) k('Eckverbinder Haken', stoff, a0, a1, 25, 28, c0, c1, { r: 0.8, still: true });
  const h = sy > 0 ? 19.5 : 10.4, o = [x - sx * e, sy > 0 ? y : y - h, z - sz * e]; b.prisma('Sechskantbolzen M12', 'zink', { o, u: Z, v: X, t: h, kontur: sechseck(0, 0, 24), loecher: [kreis(0, 0, 10.4)], in: g }); if (sy < 0) b.zylinder('Bolzenhals', 'zink', 16, 5.6, [o[0], y - 16, o[2]], 'y', { in: g, still: true });
}

/* ---------- 19-Zoll-Ebenen ---------- */
/** Lochung eines 19-Zoll-Winkels: drei Vierkantlöcher je HE ab y */
export const lochung = (n, q, von = 0) => { const l = [], v = N.vierkant; for (let i = 0; i < n; i++) for (const d of [N.loch1, N.loch1 + N.loch2, N.loch1 + 2 * N.loch2]) l.push(feldMitte(von + i * HE + d, q, v, v)); return l; };
/** Lochwinkel links (s = −1) oder rechts (s = 1); z = Vorderfläche, blick = 1 nach vorn, −1 nach hinten; y = Unterkante, u = Anfang der ersten HE ab Unterkante.
    Ohne tiefe/br entsteht das IS-1-Profil (Katalog S. 29): Front mit Vierkantlöchern, Seite mit Langlöchern, hinten versetzt mit seitlicher Vierkantlochung; sonst ein einfacher Winkel */
export function lochwinkel(b, { s, x = 0, y, l, u, n, z, blick, stoff = 'zink', t = M('profil19'), tiefe = 0, br = 0, in: ziel }) {
  const innen = N.oeffnung / 2, q = N.lochbreite / 2 - innen, gem = { o: [x, y, z], u: s > 0 ? X : NX, v: blick > 0 ? NZ : Z, lang: Y, laenge: l, t, in: ziel }, vorn = lochung(n, q, u);
  if (tiefe || br) { const T = tiefe || M('winkelTiefe'), w = innen + (br || M('winkelBreite')); profil(b, '19-Zoll-Lochwinkel', stoff, { ...gem, r: 2, punkte: [[innen, 0], [w, 0], [w, T]], loecher: [vorn, lochung(n, T / 2, u)] }); return; }
  const { lippe, front, seite, versatz, hinten } = M('winkel'), a = innen + front, [sl, sh, sd] = M('winkelSchlitz'), R = M('raster'), k = Math.floor((l - 24) / R), r0 = (l - (k - 1) * R) / 2, m = 24, hq = hinten / 2 + 0.4, v = N.vierkant;
  const seitlich = []; for (let i = 0; i < n; i++) seitlich.push(feldMitte(u + i * HE + N.loch1, hq, v, v - 1.5), kreis(u + i * HE + N.loch1 + N.loch2, hq, 6), feldMitte(u + i * HE + N.loch1 + 2 * N.loch2, hq, v, v - 1.5));
  profil(b, '19-Zoll-Lochwinkel', stoff, { ...gem, r: 0.6, punkte: [[innen, lippe], [innen, 0], [a, 0], [a, seite], [a - versatz, seite], [a - versatz, seite + hinten]], loecher: [null, vorn, [...reihe(k, r0, m, R, 0, (x1, y1) => langloch(x1, y1, sl, sh, true)), ...reihe(k - 1, r0 + R / 2, m, R, 0, (x1, y1) => kreis(x1, y1, sd))], null, seitlich] });
}
/** Einfache gelochte Schiene (Montageschienen anderer Produkte) */
export function traverse(b, { l, x, y, z, stoff = 'zink', in: ziel }) {
  const [h, d] = [30, 20], t = M('traverseT'), n = Math.floor((l - 20) / 25), r0 = (l - (n - 1) * 25) / 2;
  b.kant('Traverse', stoff, { o: [x - l / 2, y, z], u: Y, v: Z, laenge: l, punkte: [[12, -d], [0, -d], [0, 0], [h, 0], [h, -d], [h - 12, -d]].reverse(), t, r: 2, loecher: [null, null, reihe(n, r0, h / 2, 25, 0, (a, c) => feldMitte(a, c, 9.5, 9.5))], in: ziel });
}
/** IS-1 Querträger vor der Ebene z (blick: 1 vorn, −1 hinten), Unterkante y, zwischen den Holmen; Enden mit Lasche am Rasterloch verschraubt */
function quertraeger(b, g, { l, y, z, blick }) {
  const [h, d] = M('traverse'), L = l - 4, zf = z + blick * M('traverseVor');
  profil(b, 'Querträger', 'zink', { o: [-L / 2, y, zf], u: Y, v: blick > 0 ? NZ : Z, lang: X, laenge: L, punkte: [[0, d], [0, 0], [h, 0], [h, d]], t: M('traverseT'), r: 2, loecher: [null, [L / 2 - 205, L / 2 + 205].map(a => kreis(a, h / 2, 5)), null], in: g });
  for (const s of [-1, 1]) { const x0 = s * l / 2, zq = [zf + blick * 1, zf + blick * 15].sort((p, q) => p - q); b.kasten('Querträger Lasche', 'zink', Math.min(x0, x0 - s * 2), Math.max(x0, x0 - s * 2), y + 1, y + h - 1, ...zq, { r: 1.5, achse: 'x', in: g }); b.schraube([x0 - s * 2, y + h / 2, zf + blick * 8], s > 0 ? '-x' : 'x', { d: 9, kopf: 3, stoff: 'zink', in: g }); }
}
/** Einbauwinkel an der Außenseite eines Lochwinkels: U-förmig, 60 hoch, unten (auf = 1) oder oben (−1) auf Querträger bzw. Rahmen verschraubt */
function einbauwinkel(b, g, { s, x, y, z, blick, auf }) {
  const [H, T] = M('einbauwinkel'), a = x + s * (N.oeffnung / 2 + M('winkel').front), y0 = auf > 0 ? y : y - H, k = b.gruppe('Einbauwinkel', [a, y0, z - blick * 2], { in: g }), t = 2, zr = q => (blick > 0 ? [-q[1], -q[0]] : q);
  const X2 = (n, st, x0, x1, y1, y2, q, r = {}) => b.kasten(n, st, Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), y1, y2, ...zr(q), { in: k, ...r });
  X2('Einbauwinkel', 'zink', 0, t, 0, H, [0, T], { r: 3, achse: 'x' }); const f = auf > 0 ? [0, t] : [H - t, H]; X2('Einbauwinkel Fuß', 'zink', t, 18, ...f, [2, T - 2], { r: 2, achse: 'y' });
  for (const q of [[0, t], [T - t, T]]) X2('Einbauwinkel Rippe', 'zink', t, 9, ...(auf > 0 ? [t, 40] : [H - 40, H - t]), q, {});
  for (const i of [0, 2]) { const yy = auf > 0 ? H - 8 - i * 8.4 : 8 + i * 8.4; b.schraube([s * t, yy, blick > 0 ? -24 : 24], s > 0 ? 'x' : '-x', { d: 9, kopf: 3, stoff: 'zink', in: k }); }
}
/** Vier Lochwinkel mit Trägern; yu/yo = lichter Bereich, n = HE. Rückgabe: Lage für Einbauten.
    traversen: lichte Rahmenbreite D. Ab Breite 700 stehen die Winkel auf Querträgern, bei 600 sitzen Einbauwinkel direkt am Rahmen (Katalog S. 29) */
export function ebenen(b, { yu, yo, n, x = 0, zv, abstand, traversen = 0, br, t, tiefe, in: ziel }) {
  const l = yo - yu, u = Math.max(0.2, (l - n * HE) / 2), g = b.gruppe('19-Zoll-Ebenen', [0, 0, 0], { in: ziel }), zh = zv - abstand, einfach = !!(br || tiefe), mitte = N.oeffnung / 2 + 18.4, sk = 9;
  for (const [z, blick] of abstand ? [[zv, 1], [zh, -1]] : [[zv, 1]]) {
    for (const s of [-1, 1]) { lochwinkel(b, { s, x, y: yu, l, u, n, z, blick, br, t, tiefe, in: g });
      b.schild('HE-Skala', `he|${n}`, blick > 0 ? { o: [x + s * mitte - sk / 2, yu + u, z + 0.05], b: sk, h: n * HE, in: g } : { o: [x + s * mitte + sk / 2, yu + u, z - 0.05], u: NX, b: sk, h: n * HE, in: g });
      if (traversen && !einfach) for (const auf of [1, -1]) einbauwinkel(b, g, { s, x, y: auf > 0 ? yu : yo, z, blick, auf }); }
    if (traversen > 560) for (const y of [yu - M('traverse')[0], yo]) quertraeger(b, g, { l: traversen, y, z, blick });
  }
  return { zv, zh, y: yu + u, n, x, gruppe: g };
}

/* ---------- Türen ---------- */
/** Schwenkhebelgriff (Zukaufteil) in der Türebene: Mitte x, y, Fläche z = 0, nach vorn. Bautiefe 18, der Hebel steigt nach unten an, die Zylinderabdeckung schließt unten ab.
    aufdruck: SCHÄFER IT-SYSTEMS auf dem Hebel, von unten nach oben zu lesen (wie auf den Produktfotos) */
export function griff(b, ziel, x, y, art = 'standard', { aufdruck = false } = {}) {
  const [B, H] = art === 'elock' ? [40, 240] : M('griff'), opt = { in: ziel, still: true }, S = (st, h, br, z, t, o = {}) => b.prisma('Griffmulde', st, { o: [x, y + (o.y || 0), z], t, kontur: langloch(0, 0, h, br, true), loecher: o.loch || [], in: ziel, still: !o.haupt });
  if (art === 'elock') { S('schwarz', H, B, 0, 5, { haupt: true }); S('schwarz', H - 3, B - 3, 5, 4, { loch: [langloch(0, 0, H - 24, B - 11, true)] }); b.prisma('Hebel', 'schwarz', { o: [x, y, 5], t: 17, kontur: langloch(0, 0, H - 26, B - 13, true), ...opt }); b.prisma('Hebelauflage', 'eloxal:#A9ADB0', { o: [x, y, 22], t: 1, kontur: feldMitte(0, -18, B - 16, 128, 9), ...opt }); b.zylinder('Leuchtring', 'led:#DFF6FF', 25, 0.8, [x, y + 78, 22], 'z', { innen: 20, ...opt }); b.zylinder('Taster', 'edelstahl', 19, 1, [x, y + 78, 22], 'z', opt); return; }
  S('kunststoff:#26282A', H, B, 0, 2.6, { haupt: true }); S('kunststoff:#26282A', H - 2.2, B - 2.2, 2.6, 1.2); S('kunststoff:#2B2D2F', H - 5, B - 5, 3.8, 0.8, { loch: [langloch(0, 0, H - 13, B - 13, true)] });
  // Griffmulde oben: flache Schräge, darunter Hebel mit ansteigender Fläche und Zylinderabdeckung
  const schraeg = (name, st, y0, z0, grad, t, kontur) => { const w = grad * Math.PI / 180; b.prisma(name, st, { o: [x, y + y0, z0], u: X, v: [0, Math.cos(w), -Math.sin(w)], t, kontur, ...opt }); }, r = 12.8, bogen = (L, R) => vieleck([[-R, 0], [R, 0], [R, L - R, 1], [-R, L - R]]);
  schraeg('Muldengrund', 'kunststoff:#4A4D50', 36, 3.9, 0, 0.9, vieleck([[-12.4, 0], [12.4, 0], [14.8, 14], [14.8, 32.7, 1], [-14.8, 32.7], [-14.8, 14]]));
  schraeg('Schwenkhebel', 'kunststoff:#2B2D2F', -27.5, 5.4, 4, 8.6, bogen(95, r)); schraeg('Schwenkhebel Deckfläche', 'kunststoff:#3E4144', -27, 13.95, 4, 0.6, bogen(93, r - 1.2));
  const unten = (R, L, y1) => vieleck([[-R, y1], [-R, y1 - L + R, 1], [R, y1 - L + R], [R, y1]]);
  b.prisma('Zylinderabdeckung', 'kunststoff:#2B2D2F', { o: [x, y, 4], t: 12.4, kontur: unten(13, 42, -28.4), ...opt }); b.prisma('Zylinderabdeckung', 'kunststoff:#4A4D50', { o: [x, y, 16.4], t: 1.6, kontur: unten(11.8, 34, -29.4), ...opt });
  b.zylinder('Zylinderabdeckung Mulde', 'kunststoff:#2B2D2F', 12, 0.1, [x, y - 46.5, 17.98], 'z', { innen: 10.4, ...opt });
  if (aufdruck) { const w = 4 * Math.PI / 180, c = Math.cos(w), q = Math.sin(w), t0 = 1.5, n = 0.66, s0 = 8.6; b.schild('Griffaufdruck', 'griffdruck', { o: [x + s0, y - 27 + t0 * c + n * q, 13.95 - t0 * q + n * c], u: [0, c, -q], v: NX, b: 84, h: 20, in: ziel }); }
}
/** Scharnier (Zukaufteil): Türlappen mit zwei Rollen, dazwischen die Rolle des Rahmenteils. s = Bandseite (1 rechts); y über Türunterkante; Türgruppe hat die Drehachse als Nullpunkt */
function scharnier(b, tuer, fest, s, y, welt) {
  const h = M('scharnierH'), [ax, az, d] = M('scharnierAchse'), w = M('scharnierB') + ax, q = (x0, x1) => [Math.min(s * x0, s * x1), Math.max(s * x0, s * x1)];
  b.kasten('Scharnier Türlappen', 'kunststoff:#303234', ...q(-w, -3), y - h / 2, y + h / 2, -az, -az + 8, { r: 1.2, achse: 'y', in: tuer });
  for (const y0 of [-h / 2, 14.5]) b.zylinder('Scharnierrolle', 'kunststoff:#303234', d, h / 2 - 14.5, [0, y + y0, 0], 'y', { in: tuer }); b.zylinder('Scharnierstift', 'edelstahl', 6, h - 4, [0, y - h / 2 + 2, 0], 'y', { in: tuer, still: true });
  const [px, py, pz] = welt, g = b.gruppe('Scharnier Rahmenteil', [px, py + y, pz], { in: fest }), tief = az + M('tuerVor') + M('stufe'), k = l => { const p = l.map(([a, c]) => [c, s * a]); return vieleck(s > 0 ? p : p.reverse()); };
  b.zylinder('Scharnierrolle Rahmen', 'kunststoff:#303234', d, 22, [0, -11, 0], 'y', { innen: 6.2, in: g }); // Kontur in z/x, Dicke nach oben
  b.prisma('Scharnierarm', 'kunststoff:#303234', { o: [0, -11, 0], u: Z, v: X, t: 22, kontur: k([[1.2, -4], [1.2, -tief + 3.6], [6.6, -tief + 3.6], [6.6, -4]]), in: g }); b.prisma('Scharnierplatte', 'schwarz', { o: [0, -24.5, 0], u: Z, v: X, t: 49, kontur: k([[-31, -tief + 3.8], [-31, -tief], [6.6, -tief], [6.6, -tief + 3.8]]), in: g }); b.schraube([-s * 22, 0, -tief + 3.8], 'z', { d: 9, kopf: 2, stoff: 'zink', in: g });
}
/** Schließblech am Pfosten gegenüber der Bandseite (Zukaufteil): x = Außenkante des Rahmens, y = Mitte, z = Vorderkante des Rahmens */
function schliessblech(b, g, s, x, y, z) {
  const [h, w] = M('schliessblech'), t = M('stufe'), k = b.gruppe('Schließblech', [x, y, z - t], { in: g }), q = (a0, a1) => [Math.min(-s * a0, -s * a1), Math.max(-s * a0, -s * a1)];
  b.kasten('Schließblech', 'schwarz', ...q(14, 14 + w), -h / 2, h / 2, 0, 3.5, { r: 1, achse: 'z', loecher: [], in: k }); for (const v of [-1, 1]) b.kasten('Schließblech Auflauf', 'schwarz', ...q(28, 40), v > 0 ? 7 : -17, v > 0 ? 17 : -7, 3.5, 11, { r: 2, achse: 'x', in: k, still: true }); b.kasten('Schließblech Kante', 'schwarz', ...q(38.5, 42), -h / 2, h / 2, 3.5, 9, { in: k, still: true }); b.schraube([-s * 31.25, 0, 3.5], 'z', { d: 9, kopf: 2.5, stoff: 'zink', in: k });
}
/** Eine Tür. art: loch | glas | zu; y0/h Unterkante und Höhe, x0/w linke Kante und Breite von vorn gesehen; band: 'rechts' | 'links'; fluegel: Teil einer geteilten Tür.
    scharnierY, schliessY, griffY: Höhen über der Türunterkante */
export function tuer(b, ziel, { id, name, art, x0, w, y0, h, z, band = 'rechts', griffArt = 'standard', griffY = null, mitGriff = true, fluegel = false, scharnierY = null, schliessY = null, vorsatz = null }) {
  const stoff = ziel.lack, r = band === 'rechts', [ax, dz] = M('scharnierAchse'), px = r ? x0 + w + ax : x0 - ax, g = b.gruppe(name, [px, y0, z + dz], { in: ziel.g, bewegung: { art: 'tuer', id, name, winkel: r ? -130 : 130 } });
  const lx = r ? -w - ax : ax, t = M('tuerBlech'), f = -dz, vomBand = (a, br) => (r ? w - a - br : a), vomSchloss = (a, br) => (r ? a : w - a - br); let feld = null; const loecher = [], gx = r ? M('griffX') : w - M('griffX'), gy = griffY ?? h / 2 + M('griffY'), [fb, fw, fg, fl] = M('fluegelFenster');
  if (art === 'loch') { const rs = M('lochRandS'), rh = fluegel ? fl : M('lochRandH'); feld = { form: 'sechseck', loch: N.sechs, teilung: N.teilung, x: fluegel ? vomBand(fb, fw) + fw / 2 : w / 2, y: h / 2, b: fluegel ? fw : w - 2 * rs, h: h - 2 * rh }; }
  const sb = fluegel ? fw : Math.min(M('scheibe'), w - 2 * 83), sx = fluegel ? vomBand(fb, fw) : (w - sb) / 2, sr = fluegel ? fg : M('scheibeRand'); if (art === 'glas') loecher.push(rechteck(sx, sr, sx + sb, h - sr, 2));
  if (mitGriff) loecher.push(feldMitte(gx, gy, 22, 150, 3)); if (vorsatz) loecher.push(...(vorsatz.loecher || []));
  const k = [M('tuerKante')]; b.wanne(`${name} Blech`, stoff, { o: [lx, 0, f], b: w, h, t, r: 1.5, kanten: { links: k, rechts: k, oben: k, unten: k }, loecher, feld, in: g });
  if (art === 'glas') { const u = M('glasRand'), d = f - t - 0.5; b.kasten('Sichtscheibe ESG', 'glas', lx + sx - u, lx + sx + sb + u, sr - u, h - sr + u, d - M('glas'), d, { r: 3, in: g }); }
  // Dichtung (geschäumt) und Türinnenrahmen mit 25-mm-Lochung, Ecken mit Kunststoffverbindern
  const [ds, dw, dt] = M('dichtung'); b.prisma('Türdichtung', 'schaum', { o: [lx, 0, f - t - dt], t: dt, kontur: rechteck(ds, ds, w - ds, h - ds, 24), loecher: [rechteck(ds + dw, ds + dw, w - ds - dw, h - ds - dw, 12)], in: g, still: true });
  const [ir, is, ib, ih] = M('innenrahmen'), iS = mitGriff ? is : ir, xl = r ? iS : ir, xr = w - (r ? ir : iS), fz = f - t - ih; if (w > 200 && h > 260) {
    const leiste = (l, y) => { const n = Math.floor((l - 16) / 25); return [null, reihe(n, (l - (n - 1) * 25) / 2, y, 25, 0, (a, c) => kreis(a, c, 5)), null]; }, pk = [[0, ih], [0, 0], [ib, 0], [ib, ih]], gem = { punkte: pk, t: 1.5, r: 1, in: g }, lv = h - 2 * (ir + ib), lh = xr - xl - 2 * ib;
    for (const a of [xl, xr - ib]) profil(b, 'Türinnenrahmen senkrecht', stoff, { o: [lx + a, ir + ib, fz], u: X, v: Z, lang: Y, laenge: lv, loecher: leiste(lv, ib / 2), ...gem }); for (const y of [ir, h - ir - ib]) profil(b, 'Türinnenrahmen waagerecht', stoff, { o: [lx + xl + ib, y, fz], u: Y, v: Z, lang: X, laenge: lh, loecher: leiste(lh, ib / 2), ...gem });
    for (const a of [xl, xr - ib]) for (const y of [ir, h - ir - ib]) b.kasten('Eckstück', 'schwarz', lx + a - 0.3, lx + a + ib + 0.3, y - 0.3, y + ib + 0.3, fz - 0.6, f - t, { r: 4, achse: 'z', in: g }); }
  // Erdungsbolzen M6 an der Bandseite; bei hohen Türen liegt die Schweißstelle im Lochfeld und ist von vorn sichtbar
  const ex = lx + vomBand(h > 1000 ? 96 : 68, 0); for (const y of [94, h - 94]) if (h > 500) { b.zylinder('Erdungsbolzen M6', 'zink', 6, 16, [ex, y, f - t - 16], 'z', { in: g, still: true }); b.zylinder('Erdungsbolzen Schweißstelle', 'zink', 14, art === 'loch' && !fluegel && h > 1000 ? 2.4 : 0.8, [ex, y, f - t - 0.8], 'z', { in: g, still: true }); }
  if (mitGriff) { const gg = b.gruppe('Griff', [lx, 0, f], { in: g }); griff(b, gg, gx, gy, griffArt, { aufdruck: true }); const xs = lx + vomSchloss(47, 0), rollen = schliessY || [h / 2 - (h > 1400 ? 875 : h / 2 - 90), ...(h > 1400 ? [h / 2 - 250, h / 2 + 250] : []), h / 2 + (h > 1400 ? 875 : h / 2 - 90)];
    // Stangenverschluss: Flachstange, Führungen, Rollen an den Schließblechen, Schlosskasten hinter dem Griff
    b.kasten('Schließstange', 'zink', xs - 5, xs + 5, 34, h - 34, f - 15, f - 12, { in: g, still: true }); b.kasten('Schlosskasten', 'zink', xs - 9, xs + 9, gy - 78, gy + 78, f - 17, f - 4, { r: 1.5, achse: 'z', in: g, still: true }); b.kasten('Schlosskasten Deckel', 'schwarz', xs - 9.5, xs + 9.5, gy - 34, gy + 34, f - 19, f - 16.5, { r: 1.5, achse: 'z', in: g, still: true });
    for (const y of rollen) { const v = Math.sign(h / 2 - y) || 1; b.kasten('Schließrolle Halter', 'schwarz', xs - 9.5, xs + 9.5, y - 14, y + 14, f - 21, f - 8, { r: 2, achse: 'z', in: g, still: true }); b.zylinder('Schließrolle', 'zink', 9, 4, [xs, y, f - 25], 'z', { in: g, still: true }); b.kasten('Stangenführung', 'zink', xs - 6.5, xs + 6.5, y + v * 40 - 9, y + v * 40 + 9, f - 16.5, f - 9, { r: 1, achse: 'z', in: g, still: true }); } }
  else if (fluegel) b.kasten('Anschlagleiste', stoff, ...(r ? [lx - 14, lx + 16] : [lx + w - 16, lx + w + 14]), 22, h - 22, f - M('tuerKante') - 1.5, f - M('tuerKante'), { in: g });
  const rd = 112; for (const y of scharnierY || (h > 900 ? [rd, h / 2, h - rd] : [rd, h - rd])) scharnier(b, g, ziel.g, r ? 1 : -1, y, [px, y0, z + dz]);
  if (vorsatz?.bauen) vorsatz.bauen(b, g, lx, f);
  return g;
}

/* ---------- Verkleidung ---------- */
/** Seitenwand, ab Tiefe 1000 senkrecht geteilt (teile = 2); Schrauben auf ± 875 und ± 250 mm ab Rahmenmitte */
export function seitenwand(b, ziel, s, { F, A, C, y0, blech = M('wandBlech'), teile = 1, stoff, vorsatz = null }) {
  const vor = M('wandVor'), k = vor + M('stufe') - 1.5, gap = teile > 1 ? 1 : 0, W = F - 2 * M('wandRand'), breite = (W - gap) / teile, rv = M('tuerRand'), h = A - 2 * rv, [sa, sf] = M('wandSchraube');
  const ys = (h > 1900 ? [-875, -250, 250, 875] : h > 1500 ? [-750, -250, 250, 750] : [-500, 0, 500]).map(v => h / 2 + v).filter(v => v > 20 && v < h - 20), dunkel = stoff === 'lack:9005';
  for (let i = 0; i < teile; i++) { const z0 = -W / 2 + i * (breite + gap), fuge = i === 0 ? breite - sf : sf, xsW = teile > 1 ? (i === 0 ? [sa, fuge] : [fuge, breite - sa]) : [sa, breite - sa], xs = s > 0 ? xsW.map(v => breite - v) : xsW, loecher = xs.flatMap(a => ys.map(c => kreis(a, c, 6)));
    const g = b.gruppe('Seitenwand', s > 0 ? [C / 2 + vor, y0 + rv, z0 + breite] : [-C / 2 - vor, y0 + rv, z0], { dreh: [0, s > 0 ? 90 : -90, 0], in: ziel });
    b.wanne('Seitenwand', stoff, { b: breite, h, t: blech, r: 1, kanten: { links: [k, 10], rechts: [k, 10], oben: [k, 10], unten: [k, 10] }, loecher: [...loecher, ...(vorsatz?.loecher(breite, h) || [])], in: g }); vorsatz?.bauen(b, g, breite, h);
    for (const a of xs) for (const c of ys) { b.dreh('Schnellverschluss', dunkel ? 'schwarz' : stoff, [[7.6, 0.5], [6.6, 0.4]], [a, c, 0], 'z', { in: g, still: true }); b.kasten('Schlitz', 'schwarz', a - 0.6, a + 0.6, c - 2.6, c + 2.6, 0.9, 0.96, { achse: 'z', in: g, still: true }); b.zylinder('Schnellverschluss Bolzen', 'zink', 5, 22, [a, c, -22], 'z', { in: g, still: true }); } }
}
/** Mittelstrebe hinter der Fuge geteilter Seitenwände: Hutprofil zwischen oberem und unterem Holm, Dichtkanten in der Ebene des Rahmens */
export function strebe(b, ziel, s, { C, BH, p, y0, stoff }) {
  const [w, m] = M('strebe'), t = M('stufe'), d = p - M('lippe') - t; profil(b, 'Mittelstrebe', stoff, { o: [s * (C / 2 - t), y0 + p, 0], u: Z, v: s > 0 ? NX : X, lang: Y, laenge: BH, punkte: [[-w / 2, d], [-m / 2, d], [-m / 2, 0], [m / 2, 0], [m / 2, d], [w / 2, d]], t: 1.5, r: 1, in: ziel });
  for (const q of [-1, 1]) b.kasten('Dichtung Mittelstrebe', 'schaum', Math.min(s * (C / 2 - t - d + 4), s * (C / 2 - t - d)), Math.max(s * (C / 2 - t - d + 4), s * (C / 2 - t - d)), y0 + p, y0 + p + BH, q > 0 ? m / 2 + 4 : -w / 2, q > 0 ? w / 2 : -m / 2 - 4, { in: ziel, still: true });
}
/** Kabeleinführung mit Bürstenleiste: Rahmen und Borsten im Ausschnitt x0…x1, z0…z1 */
export function buerste(b, ziel, x0, x1, z0, z1, y) { b.kasten('Bürstenleiste', 'alu', x0 - 6, x1 + 6, y - 7, y, z1, z1 + 5, { in: ziel }); b.kasten('Bürstenleiste', 'alu', x0 - 6, x1 + 6, y - 7, y, z0 - 5, z0, { in: ziel }); const m = (z0 + z1) / 2; b.kasten('Borsten', 'buerste', x0, x1, y - 5, y - 1, z0, m - 0.4, { in: ziel, still: true }); b.kasten('Borsten', 'buerste', x0, x1, y - 5, y - 1, m + 0.4, z1, { in: ziel, still: true }); }
/** Axiallüfter 120 × 120 × 38 (Zukaufteil) mit Schutzgitter; Mitte x, z, Oberkante y */
export function luefter(b, ziel, [x, y, z], achse = 'y', d = 120, tiefe = 38, { gitter = true, farbe = 'schwarz' } = {}) {
  const g = b.gruppe('Lüfter', [x, y, z], { dreh: { y: [0, 0, 0], '-y': [180, 0, 0], z: [90, 0, 0], '-z': [-90, 0, 0], x: [0, 0, -90], '-x': [0, 0, 90] }[achse], in: ziel }), r = d / 2;
  b.prisma('Lüfterrahmen', farbe, { o: [0, -tiefe, 0], u: Z, v: X, t: tiefe, kontur: rechteck(-r, -r, r, r, d * 0.05), loecher: [kreis(0, 0, d * 0.95), ...[-1, 1].flatMap(i => [-1, 1].map(j => kreis(i * r * 0.875, j * r * 0.875, d * 0.036)))], in: g });
  b.zylinder('Nabe', farbe, d * 0.38, tiefe * 0.85, [0, -tiefe * 0.93, 0], 'y', { in: g, still: true });
  for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), n = [c * 0, 0, 0]; void n; const u = [c, 0, s], q = [-s * 0.75, 0.66, c * 0.75]; b.prisma('Flügel', farbe, { o: [c * d * 0.185, -tiefe * 0.62, s * d * 0.185], u, v: q, t: 1.6, kontur: vieleck([[0, -tiefe * 0.3], [d * 0.27, -tiefe * 0.42], [d * 0.275, tiefe * 0.42], [0, tiefe * 0.3]]), in: g, still: true }); }
  if (gitter) { for (let i = 1; i <= 5; i++) { const q = d * (0.16 + i * 0.075), pk = Array.from({ length: 33 }, (_, j) => [Math.cos(j / 16 * Math.PI) * q, 3, Math.sin(j / 16 * Math.PI) * q]); b.rohr('Schutzgitter', 'stahl', 1.6, pk, { ecke: 0.1, in: g, still: true }); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.rohr('Schutzgitter', 'stahl', 1.8, [[Math.cos(a) * d * 0.2, 2, Math.sin(a) * d * 0.2], [Math.cos(a) * d * 0.6, 2, Math.sin(a) * d * 0.6]], { in: g, still: true }); } }
  return g;
}
// Achteckiger Ausbruch für einen Lüfter: gelaserte Linien mit Stegen (Katalogfoto S. 24)
const achteck = (cx, cy, d) => Array.from({ length: 8 }, (_, i) => { const r = d / 2 / Math.cos(Math.PI / 8), P = (k, q) => { const a = (k + 0.5) * Math.PI / 4; return [cx + q * Math.cos(a), cy + q * Math.sin(a)]; }, misch = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], a = P(i, r), c = P(i + 1, r), a2 = P(i, r - 0.5), c2 = P(i + 1, r - 0.5); return vieleck([misch(a, c, 0.05), misch(a, c, 0.95), misch(a2, c2, 0.95), misch(a2, c2, 0.05)]); });
/** Dach: zweiteilig (hinten Kabeleinführung mit Bürsten, vorn Lüfterausbrüche, ab Breite 700 seitliche Kabelausbrüche) oder einteilig geschlossen (zu); y = Oberkante des Rahmens */
export function dach(b, ziel, { C, F, y, stoff, zu = false, luefterZahl = 0, T, B }) {
  const t = M('dachBlech'), h = M('dach'), f = F + 2 * M('tuerVor'), W = C + 2, k = [h + M('dachRand')], g = b.gruppe('Dach', [0, y, 0], { in: ziel }), zt = zu ? null : -f / 2 + 236;
  // Blech liegt in der Ebene z/x (Sichtseite nach oben): u = z, v = x
  const teile = zu ? [[-f / 2, f / 2]] : [[-f / 2, zt - 0.4], [zt + 0.4, f / 2]], eckX = C / 2 - M('lochlinie'), eckZ = F / 2 - M('lochlinie'), felder = zu ? [] : (T >= 800 ? [-1, 0, 1] : [-0.62, 0.62]).flatMap(i => [0.5, -0.5].map(j => [zt + 40 + (f / 2 - zt - 40) / 2 + j * (T >= 800 ? 175 : 150) - 10, i * Math.min(165, C / 3.6)]));
  // Reihenfolge der Lüfter: symmetrisch zur Mitte
  const folge = felder.length === 4 ? [0, 2, 1, 3] : [2, 3, 0, 4, 1, 5], besetzt = new Set(folge.slice(0, luefterZahl)), bz = [-f / 2 + 45, -f / 2 + 100], bx = Math.min(200, C / 2 - 90);
  teile.forEach(([z0, z1], i) => { const loecher = [], b0 = z1 - z0, vorn = i === teile.length - 1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (zu || (sz > 0) === vorn) loecher.push(kreis(sz * eckZ - z0, sx * eckX + W / 2, 13));
    if (!zu && i === 0) loecher.push(rechteck(bz[0] - z0, W / 2 - bx, bz[1] - z0, W / 2 + bx, 3));
    if (!zu && i === 1) felder.forEach(([fz, fx], n) => { const cx = fx + W / 2, cz = fz - z0; if (besetzt.has(n)) loecher.push(kreis(cz, cx, 113)); else loecher.push(...achteck(cz, cx, 116)); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) loecher.push(kreis(cz + a * 52.5, cx + c * 52.5, 4.5)); });
    if (!zu && i === 1 && B >= 700) for (const s of [0, 1]) for (const [p, q, r2, w] of [[b0 / 2 - Math.min(200, b0 / 2 - 30), s ? W - 95 : 45, b0 / 2 + Math.min(200, b0 / 2 - 30), s ? W - 45 : 95]]) loecher.push(langloch((p + r2) / 2, q, r2 - p - 12, 0.5), langloch((p + r2) / 2, w, r2 - p - 12, 0.5), langloch(p, (q + w) / 2, w - q - 12, 0.5, true), langloch(r2, (q + w) / 2, w - q - 12, 0.5, true));
    b.wanne(i ? 'Dach vorn' : zu ? 'Dach' : 'Dach hinten', stoff, { o: [-W / 2, h, z0], u: Z, v: X, b: b0, h: W, t, r: 1.5, kanten: { oben: k, unten: k, ...(i === 0 ? { links: k } : {}), ...(vorn ? { rechts: k } : {}) }, loecher, in: g }); });
  for (const sx of [1, -1]) for (const sz of [1, -1]) b.dreh('Dachschraube M12', 'schwarz', [[22, 3.6], [19, 1.6], [15, 0.8]], [sx * eckX, h, sz * eckZ], 'y', { in: g, still: true });
  if (!zu) { const m = (bz[0] + bz[1]) / 2; for (const [z0, z1] of [[bz[0] - 13, bz[0] + 5], [bz[1] - 5, bz[1] + 13]]) b.kasten('Bürstenträger', 'schwarz', -bx - 7, bx + 7, h, h + 7, z0, z1, { r: 2, achse: 'x', in: g }); for (const [z0, z1] of [[bz[0] + 2, m - 0.4], [m + 0.4, bz[1] - 2]]) b.kasten('Borsten', 'buerste', -bx, bx, h + 1.5, h + 5, z0, z1, { in: g, still: true }); }
  felder.forEach(([fz, fx], n) => { if (besetzt.has(n)) luefter(b, g, [fx, h - t - 0.2, fz]); });
  return g;
}
export const schlitzBogen = (cx, cy, r, a0, a1) => { const b = Math.tan((a1 - a0) / 4), w = 0.3, q = (rr, a) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; return vieleck([[...q(r + w, a0), b], [...q(r + w, a1), 0], [...q(r - w, a1), -b], [...q(r - w, a0), 0]]); };
/** Nivellierfüße (Teller, Mutter, Gewindestange M12) oder Doppelrollen; h = Höhe bis zur Unterkante des Rahmens. Vorn sitzen Rollen mit Feststeller */
export function fuesse(b, ziel, xs, zs, h, { d = M('fussD'), rolle = false } = {}) {
  const g = b.gruppe('Füße', [0, 0, 0], { in: ziel });
  for (const x of xs) for (const z of zs) { if (rolle) { const q = z - 20; b.dreh('Lenkrolle', 'zink', [[0, h - 14], [46, 5], [24, 9]], [x, 0, z], 'y', { in: g }); for (const s of [-1, 1]) { b.dreh('Rad', 'matt', [[69, 3], [75, 14], [69, 3]], [x + (s > 0 ? 6 : -26), 37.5, q], 'x', { in: g, still: true }); b.zylinder('Radkappe', 'grau', 44, 1.2, [x + (s > 0 ? 26 : -27.2), 37.5, q], 'x', { in: g, still: true }); }
      b.prisma('Rollengehäuse', 'zink', { o: [x - 5, 0, 0], u: Y, v: Z, t: 10, kontur: vieleck([[30, q - 12], [h - 14, z - 20], [h - 14, z + 22], [44, z + 18]]), in: g, still: true }); b.prisma('Rollenhaube', 'zink', { o: [x - 23, 0, 0], u: Y, v: Z, t: 46, kontur: vieleck([[h - 17, z - 22], [h - 13, z - 22], [h - 13, z + 22], [h - 22, z + 24], [h - 26, z + 24], [h - 20, z + 16]]), in: g, still: true }); if (z > 0) b.kasten('Feststeller', 'zink', x - 14, x + 14, 40, 46, z + 14, z + 44, { r: 2, achse: 'y', in: g, still: true }); continue; }
    const m = Math.min(8, h - 7.5); b.dreh('Nivellierfuß Teller', 'zink', [[d, 1.8], [d * 0.94, 1.1], [d * 0.55, 1.5], [d * 0.42, 1.4]], [x, 0, z], 'y', { in: g }); b.prisma('Nivellierfuß Mutter', 'zink', { o: [x, 5.8, z], u: Z, v: X, t: m, kontur: sechseck(0, 0, 19), in: g }); b.zylinder('Nivellierfuß Spindel M12', 'zink', 12, h - 5.8 - m + 9, [x, 5.8 + m, z], 'y', { in: g }); b.zylinder('Schutzkappe', 'matt', d + 1, 1, [x, 0, z], 'y', { in: g, still: true }); }
}
/** Sockel 100 oder 200 mm: vier Ecken und vier Blenden, die seitlichen laufen durch; belueftet = Rechteckschlitze vorn und hinten. y = Oberkante der Füße, hoch: Überstand über die Unterkante des Rahmens */
export function sockel(b, ziel, { C, F, y, h = M('sockel'), stoff, belueftet, hoch = M('sockelHoch') }) {
  const t = M('sockelBlech'), g = b.gruppe('Sockel', [0, y + hoch, 0], { in: ziel }), vor = 2, zf = F / 2 + vor, wf = C - 9, e = 70, [rs, rf] = M('sockelRand'), gross = h >= 150, [sl, sh, tl, th] = M(gross ? 'sockelSchlitz200' : 'sockelSchlitz'), nr = gross ? 8 : 7, ym = h / 2;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) profil(b, 'Sockelecke', stoff, { o: [sx * (C / 2 - 6), 1, sz * (zf - t - 0.5)], u: sx > 0 ? NX : X, v: sz > 0 ? NZ : Z, lang: Y, laenge: h - 2, punkte: [[0, e], [0, 0], [e, 0]].reverse(), t: 2, r: 2, loecher: [[kreis(ym - 1, e - rs + 2, 7)], [kreis(ym - 1, 40, 7)]], in: g });
  const ys = gross ? [28, h - 28] : [ym], schlitze = l => { const n = Math.floor((l - 2 * rf + tl - sl + 4) / tl), x0 = l / 2 - (n * tl - (tl - sl)) / 2, halb = sl - tl / 2, lo = []; for (let r = 0; r < nr; r++) { const yy = ym - 1.6 + (r - (nr - 1) / 2) * th; if (r % 2 === 0) for (let i = 0; i < n; i++) lo.push(rechteck(x0 + i * tl, yy - sh / 2, x0 + i * tl + sl, yy + sh / 2)); else { lo.push(rechteck(x0, yy - sh / 2, x0 + halb, yy + sh / 2)); for (let i = 0; i < n - 1; i++) lo.push(rechteck(x0 + tl / 2 + i * tl, yy - sh / 2, x0 + tl / 2 + i * tl + sl, yy + sh / 2)); const x1 = x0 + n * tl - (tl - sl); lo.push(rechteck(x1 - halb, yy - sh / 2, x1, yy + sh / 2)); } } return lo; };
  const setzen = (p, l, name, luft, xsS) => { const xy = xsS.flatMap(a => ys.map(c => [a, c])); b.wanne(name, stoff, { b: l, h, t, r: 1.2, kanten: { oben: [15], unten: [15], ...(name.endsWith('seitlich') ? { links: [14], rechts: [14] } : {}) }, loecher: [...xy.map(([a, c]) => kreis(a, c, 7)), ...(luft ? schlitze(l) : [])], in: p }); for (const [a, c] of xy) { b.dreh('Senkschraube M6', stoff === 'lack:9005' ? 'schwarz' : 'zink', [[11.6, 0.3], [10.6, 0.3]], [a, c, 0], 'z', { in: p, still: true }); b.prisma('Innensechskant', 'schwarz', { o: [a, c, 0.6], t: 0.05, kontur: sechseck(0, 0, 4), in: p, still: true }); } };
  for (const s of [1, -1]) setzen(b.gruppe('Sockelblende', [-s * wf / 2, 0, s * zf], { dreh: [0, s > 0 ? 0 : 180, 0], in: g }), wf, 'Sockelblende vorn/hinten', belueftet, [rs, wf - rs]);
  const L = 2 * zf; for (const s of [1, -1]) setzen(b.gruppe('Sockelblende', [s * C / 2, 0, s * L / 2], { dreh: [0, s > 0 ? 90 : -90, 0], in: g }), L, 'Sockelblende seitlich', false, [55, L - 55]);
}

/* ---------- Ganzer Schrank ---------- */
/** Aufteilung eines Colocation-Racks ab Rahmenunterkante: Trennungen (Mitte des Türspalts), Höhe der Schicht aus Träger und Trennboden, obere Blende.
    Die Lage folgt aus den Höheneinheiten je Abteil (Katalog S. 21); bei H 2200 dreifach ist sie im Foto eingemessen */
export function coloTeilung(B, H, k) {
  const p = M('profil'), A = H - M('abzugH'), eng = B < 700, schicht = M('coloSchicht')[eng ? 600 : 800], kopf = eng && H === 2200 ? M('kopfblende') : 0, oben = A - p - (kopf ? kopf - 12 : 0), licht = (oben - p - (k - 1) * schicht) / k;
  return { schicht, kopf, spalt: M('coloSpalt')[eng ? 600 : 800], trenn: H === 2200 && k === 3 ? M('colo3')[eng ? 600 : 800] : Array.from({ length: k - 1 }, (_, i) => p + (i + 1) * licht + (i + 0.5) * schicht), oben };
}
/** Ganzer Schrank. o: { B, H, T, farbe, vorn, hinten (loch | glas | zu | wand | ohne), geteiltV, geteiltH, seiten, sockel (0 | 100 | 200), sockelLuft, luefter, dachZu, wand54, faecher (1–3), bodenblech, griff }
    versatz: Lage in einer Schrankreihe. Rückgabe: Einbauebenen je Fach */
export function schrank(b, o, versatz = 0, wurzel = b.wurzel) {
  const g = b.gruppe('Schrank', [versatz, 0, 0], { in: wurzel }), m = masse(o), { C, F, A, D, G, BH, p } = m, stoff = 'lack:' + o.farbe, fuss = o.rollen ? 100 : M('fuss'), y0 = fuss + (o.sockel || 0), id = o.id || '', e = M('lochlinie');
  fuesse(b, g, [-C / 2 + e, C / 2 - e], [-F / 2 + e, F / 2 - e], fuss, { rolle: o.rollen }); if (o.sockel) sockel(b, g, { C, F, y: fuss, h: o.sockel, stoff, belueftet: o.sockelLuft });
  rahmen(b, o, y0, stoff, g); if (o.dach !== false) dach(b, g, { C, F, y: y0 + A, stoff, zu: o.dachZu, luefterZahl: +o.luefter || 0, T: o.T, B: o.B });
  if (o.bodenblech) b.wanne('Bodenblech', 'zink', { o: [-D / 2, y0 + 12, -G / 2], u: Z, v: X, b: G, h: D, t: 1.5, r: 1.5, kanten: { links: [12], rechts: [12], oben: [12], unten: [12] }, in: g });
  const k = o.faecher || 1, l0 = M('tuerLuft'), rv = M('tuerRand'), co = k > 1 ? coloTeilung(o.B, o.H, k) : { trenn: [], schicht: 0, kopf: 0, spalt: 0 }, wT = C - 2 * l0, unten = [rv, ...co.trenn.map(v => v + co.spalt / 2)], oben = [...co.trenn.map(v => v - co.spalt / 2), A - rv - (co.kopf ? co.kopf + co.spalt : 0)];
  for (const [seite, art, geteilt] of [[1, o.vorn, o.geteiltV], [-1, o.hinten, o.geteiltH]]) { if (!art || art === 'ohne') continue; const seiteG = seite > 0 ? g : b.gruppe('Rückseite', [0, 0, 0], { dreh: [0, 180, 0], in: g }), z = F / 2 + M('tuerVor'), wo = seite > 0 ? 'Fronttür' : 'Rücktür', ids = seite > 0 ? 'v' : 'h', zl = { g: seiteG, lack: stoff }, kante = [M('tuerKante')], blende = (name, y, h, ys) => { const w = b.gruppe(name, [-wT / 2, y0 + y, z], { in: seiteG }), xy = [wT / 2 - 125.3, wT / 2 + 125.3].flatMap(a => ys.map(c => [a, c])); b.wanne(name, stoff, { b: wT, h, t: 1.5, r: 1.5, kanten: { links: kante, rechts: kante, oben: kante, unten: kante }, loecher: xy.map(([a, c]) => kreis(a, c, 7)), in: w }); for (const [a, c] of xy) { b.dreh('Senkschraube M6', stoff === 'lack:9005' ? 'schwarz' : 'zink', [[13, 0.4], [11, 0.4]], [a, c, 0], 'z', { in: w, still: true }); b.prisma('Innensechskant', 'schwarz', { o: [a, c, 0.8], t: 0.05, kontur: sechseck(0, 0, 4), in: w, still: true }); } };
    if (art === 'wand') { const h = A - 2 * rv; blende('Rückwand', rv, h, h > 1500 ? [h / 2 - 875, h / 2 - 250, h / 2 + 250, h / 2 + 875].filter(v => v > 20) : [h / 2 - 500, h / 2 + 500]); continue; }
    if (co.kopf) blende('Kopfblende', A - rv - co.kopf, co.kopf, [co.kopf / 2 + 2]);
    for (let i = 0; i < k; i++) { const u = unten[i], h = oben[i] - u, ra = raster(A, u + 60, oben[i] - 60), sch = h > 900 ? [ra[0], naechster(ra, u + h / 2), ra[ra.length - 1]] : [ra[0], ra[ra.length - 1]], mitte = u + h / 2, gr = naechster(ra, mitte), schl = h > 1500 ? [-875, -250, 250, 875].map(v => A / 2 + v) : sch.filter((_, j, l) => j === 0 || j === l.length - 1), gem = { art, y0: y0 + u, h, z, griffArt: o.griff, griffY: (Math.abs(gr - mitte) < 35 ? gr : mitte) - u + M('griffY'), scharnierY: sch.map(v => v - u), schliessY: schl.map(v => v - u) }, nm = k > 1 ? ` Fach ${i + 1}` : '';
      if (geteilt) { const w = (wT - 1.5) / 2; tuer(b, zl, { ...gem, fluegel: true, id: `${id}${ids}${i}l`, name: `${wo}${nm} links`, x0: -wT / 2, w, band: 'links', mitGriff: false }); tuer(b, zl, { ...gem, fluegel: true, id: `${id}${ids}${i}r`, name: `${wo}${nm} rechts`, x0: 0.75, w, band: 'rechts' }); }
      else { tuer(b, zl, { ...gem, id: `${id}${ids}${i}`, name: wo + nm, x0: -wT / 2, w: wT, band: 'rechts', vorsatz: seite > 0 ? o.vorsatz : null }); for (const y of schl) schliessblech(b, seiteG, -1, -C / 2, y0 + y, F / 2); } } }
  const teile = o.T >= M('wandTeilung') ? 2 : 1; if (o.seiten) for (const s of o.seiten === 'links' ? [-1] : o.seiten === 'rechts' ? [1] : [-1, 1]) { seitenwand(b, g, s, { F, A, C, y0, blech: o.wand54 ? M('wandBlech54') : M('wandBlech'), teile, stoff, vorsatz: o.wandVorsatz }); if (teile > 1) strebe(b, g, s, { C, BH, p, y0, stoff }); }
  // 19-Zoll-Ebenen, bei Colocation je Fach mit geschlossenem Trennboden; Träger und Trennboden liegen in einer gemeinsamen Schicht
  const zv = F / 2 - (o.rahmenVorn || M('vorn')), abstand = M('ebene')[o.T] || 747, x = o.B === 700 ? 50 : 0, l = [], tr = M('traverse')[0];
  for (let i = 0; i < k; i++) { const yu = i ? y0 + co.trenn[i - 1] + co.schicht / 2 : y0 + p, yo = i < k - 1 ? y0 + co.trenn[i] - co.schicht / 2 : y0 + (k > 1 && co.kopf ? co.oben : p + BH), he = o.heJeFach?.[i] || Math.floor((yo - yu) / HE + 5e-3);
    if (o.ebenen !== false) l.push(ebenen(b, { yu, yo, n: k === 1 ? (HE_ZAHL[o.H] || he) : he, x, zv, abstand, traversen: D, in: g }));
    if (i) { const yb = yu, h = Math.min(12, co.schicht - tr - 1); b.wanne('Trennboden', stoff, { o: [-D / 2 + 1, yb, -G / 2 + 1], u: Z, v: X, b: G - 2, h: D - 2, t: 1.5, r: 1.5, kanten: { links: [h], rechts: [h], oben: [h], unten: [h] }, loecher: o.kanal ? [-1, 1].slice(i - 1).map(q => { const [kb, kt] = o.kanal, W = D - 2, x0 = q < 0 ? 8 : W - kb - 10; return rechteck(8, x0, 10 + kt, x0 + kb + 2, 2); }) : [], in: g }); } }
  // Für die Ansicht: wie viel Licht durch die Öffnungen in den Innenraum fällt (nur bei einem einzelnen Schrank)
  if (!versatz && wurzel === b.wurzel && o.dach !== false) { const licht = { loch: 0.62, glas: 0.85, zu: 0, wand: 0, ohne: 1 }, tueren = {}; for (const [a, art] of [['v', o.vorn], ['h', o.hinten]]) if (art && !['wand', 'ohne'].includes(art)) for (let i = 0; i < k; i++) for (const q of (a === 'v' ? o.geteiltV : o.geteiltH) ? ['l', 'r'] : ['']) tueren[`${id}${a}${i}${q}`] = a === 'v' ? 'vorn' : 'hinten';
    b.innen = { b: C / 2 + 3, t: F / 2 + 4, y0, y1: y0 + A + 2, vorn: licht[o.vorn] ?? 1, hinten: licht[o.hinten] ?? 1, seiten: o.seiten === true ? 0 : o.seiten ? 0.5 : 1, boden: o.bodenblech ? 0 : 1, tueren }; }
  return { g, ...m, y0, ebenen: l, oben: y0 + A, ziel: { g, lack: stoff }, stoff, teilung: co };
}
