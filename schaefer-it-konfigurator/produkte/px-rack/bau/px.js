/* =====================================================================
   PX Rack – Netzwerk- und Serverschrank mit innenliegenden Türen und Wänden
   ---------------------------------------------------------------------
   Maße: masse.js (Gruppe px), aus Katalog, Datenblattzeichnung und entzerrten Produktfotos (docs/PX-NT-VERMESSUNG.md).
   Aufbau wie im Original: Dach und Boden sind Wannen mit 43,75 hoher Blende, dazwischen stehen vier Eckpfosten (sichtbar 38 breit).
   Türen und Wände liegen bündig zwischen Pfosten und Blenden. Die 19-Zoll-Lochwinkel sind die gleichen wie im IS-1; sie stehen zwischen
   zwei Längsträgern im Boden und im Dach und sind dort mit Befestigungswinkeln verschraubt.
   schrankPx(b, o) mit o = { B, H (1200 | 1600 | 2000), T, vorn, hinten: 'glas' | 'loch' | 'zu' | 'wand' | 'ohne', geteilt, seiten,
     abstand (0 = nur vordere Ebene), luefter (Anzahl), sockel, streben (Paare), cschienen (Paare), erdung }
   Rückgabe: Maße und Ebenen in der Form, die einsetzen() aus rack.js erwartet
   ===================================================================== */
import { X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, kreuz, vieleck } from './kern.js';
import { mass, N } from './masse.js';
import { griff, buerste, luefter, ebenen, fuesse, sockel } from './is1.js';

const M = n => mass('px', n);
const STOFF = 'lack:7035';
/** Höheneinheiten je Körperhöhe */
export const PX_HE = { 1200: 25, 1600: 34, 2000: 43 };
/** Außenkante des 19-Zoll-Lochwinkels ab Mitte: 225 + 26 */
const WINKEL_AUSSEN = N.oeffnung / 2 + mass('is1', 'winkel').front;

/** Fernansicht der 19-Zoll-Ebenen: Lochwinkel als glatte Winkel ohne Lochung, Rückgabe wie ebenen() in is1.js */
function ebenenFern(b, { yu, yo, n, zv, abstand, in: ziel }) {
  const g = b.gruppe('19-Zoll-Ebenen', [0, 0, 0], { in: ziel }), zh = zv - abstand, innen = N.oeffnung / 2, t = mass('is1', 'profil19'), tief = mass('is1', 'winkel').seite;
  for (const [z, blick] of abstand ? [[zv, 1], [zh, -1]] : [[zv, 1]]) for (const s of [-1, 1]) {
    const x0 = Math.min(s * innen, s * WINKEL_AUSSEN), x1 = Math.max(s * innen, s * WINKEL_AUSSEN), xs = s > 0 ? x1 - t : x0;
    b.kasten('19-Zoll-Lochwinkel', 'zink', x0, x1, yu, yo, Math.min(z, z - blick * t), Math.max(z, z - blick * t), { in: g });
    b.kasten('19-Zoll-Lochwinkel', 'zink', xs, xs + t, yu, yo, Math.min(z - blick * t, z - blick * tief), Math.max(z - blick * t, z - blick * tief), { in: g });
  }
  return { zv, zh, y: yu + Math.max(0.2, (yo - yu - n * N.he) / 2), n, x: 0, gruppe: g };
}

export function schrankPx(b, o) {
  const { B, T, H } = o, g = b.gruppe('PX Rack', [0, 0, 0]);
  const fuss = M('fuss'), y0 = fuss + (o.sockel ? 100 : 0), P = M('profil'), K = M('kopf');
  const m = { B, T, H, y0, K, P, R: M('rahmen'), t: M('blech'), stufe: M('stufe'), g };

  const xf = (B - M('fussAbzug')) / 2, zf = (T - M('fussAbzug')) / 2;
  fuesse(b, g, [-xf, xf], [-zf, zf], fuss, { d: 36 });
  if (o.sockel) sockel(b, g, { C: B, F: T - 4, y: fuss, h: 100, stoff: STOFF, belueftet: true, hoch: 0 });

  eckpfosten(b, m);
  dach(b, m, o.luefter || 0);
  boden(b, m);
  tuerenUndWaende(b, m, o);

  const nh = M('nutz')[PX_HE[H]], yu = y0 + K, zv = T / 2 - M('vorn');
  const lage = { yu, yo: yu + nh, n: PX_HE[H], zv, abstand: o.abstand || 0, in: g }, e = b.fern ? ebenenFern(b, lage) : ebenen(b, lage);
  for (const [z, blick] of o.abstand ? [[e.zv, 1], [e.zh, -1]] : [[e.zv, 1]]) befestigungswinkel(b, m, z, blick, yu, yu + nh);

  if (o.streben) systemstreben(b, m, o.streben);
  if (o.cschienen) cSchienen(b, m, o.cschienen);
  const xt = traegerLage(B);
  b.dreh('Zentraler Erdungsbolzen M8', 'messing', [[17, 2], [8, 20]], [-(xt[0] + xt[1]) / 2, y0 + K, -T / 2 + 70], 'y', { in: g });

  // Für die Ansicht: wie viel Licht in den Innenraum fällt (siehe schrank() in is1.js)
  const licht = { loch: 0.55, glas: 0.85, zu: 0, wand: 0, ohne: 1 }, tueren = {};
  if (!['wand', 'ohne'].includes(o.vorn)) tueren.v = 'vorn';
  if (!['wand', 'ohne'].includes(o.hinten)) for (const id of o.geteilt ? ['hl', 'hr'] : ['h']) tueren[id] = 'hinten';
  b.innen = { b: B / 2 + 1, t: T / 2 + 2, y0, y1: y0 + H + 1, vorn: licht[o.vorn] ?? 1, hinten: licht[o.hinten] ?? 1, seiten: o.seiten ? 0 : 1, boden: 1, tueren };

  return { g, C: B, F: T, A: H, D: B - 2 * P, G: T - 2 * P, BH: nh, p: K, y0, oben: y0 + H, ebenen: [e], stoff: STOFF, yBoden: y0 + K };
}

/* ---------- Rahmen ---------- */
/** Vier Eckpfosten zwischen Boden- und Dachblende: geschlossene Ecke, dahinter die Anschlagflächen für Tür und Wand mit 25-mm-Raster und Dichtung */
function eckpfosten(b, { B, T, H, y0, K, P, R, t, stufe, g }) {
  const l = H - 2 * K, n = Math.floor((l - 60) / 25), r0 = (l - (n - 1) * 25) / 2;
  const raster = y => (b.fern ? null : reihe(n, r0, y, 25, 0, (a, c) => feldMitte(a, c, 9.5, 9.5)));
  const punkte = [[stufe, P], [stufe, R], [0, R], [0, 0], [R, 0], [R, stufe], [P, stufe]], loch = 6.9;
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    const ax = sx > 0 ? NX : X, az = sz > 0 ? NZ : Z, hoch = kreuz(ax, az)[1] > 0;
    b.kant('Eckpfosten', STOFF, {
      o: [sx * B / 2, y0 + K, sz * T / 2], u: hoch ? ax : az, v: hoch ? az : ax, laenge: l, punkte, t, r: 1.5,
      loecher: [raster(loch), null, null, null, null, raster(P - R - loch)], in: g,
    });
    // Dichtung auf den Anschlagflächen: vorn und hinten für die Türen, seitlich für die Wände
    const x = d => sx * (B / 2 - d), z = d => sz * (T / 2 - d), von = R + 1.5, bis = R + 8.5;
    streifen(b, g, x(von), x(bis), y0 + K + 2, y0 + H - K - 2, z(stufe), z(stufe - 3));
    streifen(b, g, x(stufe), x(stufe - 3), y0 + K + 2, y0 + H - K - 2, z(von), z(bis));
  }
}
const streifen = (b, g, x0, x1, ya, ye, z0, z1) => {
  if (b.fern) return;
  b.kasten('Dichtung', 'schaum', Math.min(x0, x1), Math.max(x0, x1), ya, ye, Math.min(z0, z1), Math.max(z0, z1), { in: g, still: true });
};
/** Längsträger neben den Lochwinkeln: innere und äußere Kante ab Mitte */
const traegerLage = B => [WINKEL_AUSSEN + 0.5, WINKEL_AUSSEN + 0.5 + Math.min(45, B / 2 - M('stufe') - 2 - WINKEL_AUSSEN)];
/** Zwei Längsträger (U-Profil mit 25-mm-Raster) zwischen Blech und Oberkante der Blende. s: 1 im Dach, −1 im Boden */
function laengstraeger(b, { B, T, H, y0, K, t, g }, s) {
  const l = T - 2 * M('stufe') - 4, n = Math.floor((l - 30) / 25), r0 = (l - (n - 1) * 25) / 2, [xi, xa] = traegerLage(B), w = xa - xi;
  const blech = s > 0 ? y0 + H - t : y0 + t, innen = s > 0 ? y0 + H - K : y0 + K;
  const loecher = b.fern ? null : reihe(n, r0, w / 2, 25, 0, (a, c) => kreis(a, c, 6));
  for (const q of [-1, 1]) {
    const x0 = q > 0 ? xi : -xa, x1 = q > 0 ? xa : -xi;
    const punkte = s > 0 ? [[x0, blech], [x0, innen], [x1, innen], [x1, blech]] : [[x1, blech], [x1, innen], [x0, innen], [x0, blech]];
    b.kant('Längsträger', 'zink', { o: [0, 0, -l / 2], u: X, v: Y, laenge: l, punkte, t: 1.5, r: 1.5, loecher: [null, loecher, null], in: g });
  }
}

/* ---------- Dach und Boden ---------- */
const achteck = (cx, cy, d) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4, r = d / 2 / Math.cos(Math.PI / 8); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
/** Vorgelaserte Linien, 0,2 breit mit Stegen an den Ecken */
const laserlinien = p => p.map((a, i) => {
  const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), e = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], n = [-e[1] * 0.1, e[0] * 0.1], s = Math.min(4, l * 0.06);
  const q = (d, w) => [a[0] + e[0] * d + n[0] * w, a[1] + e[1] * d + n[1] * w];
  return vieleck([q(s, -1), q(l - s, -1), q(l - s, 1), q(s, 1)]);
});
/** Vorgelaserte Kabelfelder an den Seiten (ab Breite 800), Ecken als [Abstand ab Hinterkante, Abstand ab linker Kante] */
const seitenfelder = (B, T) => {
  if (B < 800) return [];
  const [a, e, i, w] = M('dachSeite'), ende = Math.min(e, T - 125);
  return [[i, w], [B - w, B - i]].map(([p, q]) => [[a, p], [ende, p], [ende, q], [a, q]]);
};
const linienbild = (B, T, linien) => `linien|${T.toFixed(1)}|${B.toFixed(1)}|${linien.map(p => p.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')).join(';')}|h`;
const blenden = K => ({ links: [K, M('stufe')], rechts: [K, M('stufe')], oben: [K, M('stufe')], unten: [K, M('stufe')] });

function dach(b, m, luefterZahl) {
  const { B, T, H, y0, K, t, g } = m, [b0, b1] = M('buersteLage'), hb = M('buerste') / 2, [spalt, r0, teilung, sw] = M('dachLuefter'), [ds, rs] = M('dachSchraube'), y = y0 + H;
  const reihen = T >= 800 ? 3 : 2, felder = Array.from({ length: reihen }, (_, i) => [-1, 1].map(s => [r0 + i * teilung, s * spalt / 2])).flat();
  const folge = (reihen === 3 ? [1, 0, 2] : [0, 1]).flatMap(i => [2 * i, 2 * i + 1]), besetzt = new Set(folge.slice(0, luefterZahl));
  const linien = [...seitenfelder(B, T), ...felder.filter((_, i) => !besetzt.has(i)).map(([r, x]) => achteck(r, x + B / 2, sw))];
  const loecher = [rechteck(b0, B / 2 - hb, b1, B / 2 + hb, 3)];
  felder.forEach(([r, x], i) => {
    if (besetzt.has(i)) loecher.push(vieleck(achteck(r, x + B / 2, sw)));
    if (!b.fern) for (const p of [-1, 1]) for (const q of [-1, 1]) loecher.push(kreis(r + p * 52.5, x + B / 2 + q * 52.5, besetzt.has(i) ? 9.4 : 4.5)); // bei eingebautem Lüfter liegt der Schraubenkopf im Blech
  });
  if (!b.fern) loecher.push(...linien.flatMap(laserlinien));
  b.wanne('Dach', STOFF, { o: [-B / 2, y, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.5, kanten: blenden(K), ecken: true, loecher, in: g });
  if (!b.fern) b.schild('Laserlinien', linienbild(B, T, linien), { o: [-B / 2, y + 0.04, -T / 2], u: Z, v: X, b: T, h: B, in: g });
  buerste(b, g, -hb, hb, -T / 2 + b0, -T / 2 + b1, y - t);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.dreh('Verschlussschraube M10', 'schwarz', [[ds, 1.4], [ds - 3, 1]], [sx * (B / 2 - rs), y, sz * (T / 2 - rs)], 'y', { in: g, still: true });
  laengstraeger(b, m, 1);
  felder.forEach(([r, x], i) => { if (besetzt.has(i)) luefter(b, g, [x, y - t - 3.2, -T / 2 + r]); });
  // Lüftermodul 2-fach: verzinkte Trägerwanne für je zwei Lüfter
  for (const i of new Set([...besetzt].map(n => n >> 1))) {
    const mw = 2 * WINKEL_AUSSEN - 4, mt = 138, z0 = -T / 2 + felder[2 * i][0];
    b.wanne('Lüftermodul Träger', 'zink', { o: [-mw / 2, y - t - 0.4, z0 - mt / 2], u: Z, v: X, b: mt, h: mw, t: 1, r: 1, kanten: { links: [36], rechts: [36], oben: [36], unten: [36] }, ecken: true, loecher: [-1, 1].map(s => kreis(mt / 2, mw / 2 + s * spalt / 2, 114)), in: g });
  }
}
function boden(b, m) {
  const { B, T, y0, K, t, g } = m, halb = M('bodenFeld') / 2, rand = M('stufe') + 5;
  const q = b.gruppe('Boden', [0, y0, 0], { dreh: [180, 0, 0], in: g }); // gleiche Wanne wie das Dach, auf den Kopf gestellt
  const linien = seitenfelder(B, T).map(f => f.map(([a, c]) => [T - a, c]));
  b.wanne('Boden', STOFF, {
    o: [-B / 2, 0, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.5, kanten: blenden(K), ecken: true,
    loecher: [rechteck(rand, B / 2 - halb, T - rand, B / 2 + halb, 4), ...(b.fern ? [] : linien.flatMap(laserlinien))], in: q,
  });
  laengstraeger(b, m, -1);
}

/* ---------- 19-Zoll-Ebene ---------- */
/** Verzinkte Befestigungswinkel an den Enden der Lochwinkel: nach außen verjüngter Steg, dahinter der Fußwinkel auf dem Längsträger. blick: 1 vorn, −1 hinten */
function befestigungswinkel(b, { g }, z, blick, yu, yo) {
  if (b.fern) return;
  const [h, fussB, endeB] = M('halter'), t = 2, tief = M('halterSeite'), kontur = vieleck([[0, 0], [fussB, 0], [fussB, h * 0.38], [endeB, h * 0.72], [endeB, h], [0, h]]);
  for (const s of [-1, 1]) for (const auf of [1, -1]) {
    const x = s * (WINKEL_AUSSEN + 0.3), y = auf > 0 ? yu : yo, u = s > 0 ? X : NX, v = auf > 0 ? Y : [0, -1, 0], vorn = kreuz(u, v)[2] > 0;
    b.prisma('Befestigungswinkel Steg', 'zink', { o: [x, y, blick > 0 ? (vorn ? z - t : z) : (vorn ? z : z + t)], u, v, t, kontur, loecher: [langloch(10, h * 0.2, 12, 6.5, true)], blech: true, in: g });
    // Fußwinkel: senkrechter Schenkel am Steg, waagerechter auf dem Träger; Querschnitt in y und z, Länge quer
    const zs = z - blick * t, w = fussB - 1, xs = s > 0 ? x : x - w, tiefe = [0, 0, -blick];
    b.kant('Befestigungswinkel Fuß', 'zink', { o: [kreuz(v, tiefe)[0] > 0 ? xs : xs + w, y, zs], u: v, v: tiefe, laenge: w, punkte: [[0, tief], [0, 0], [22, 0]], t, r: 1.5, in: g });
    b.dreh('Sechskantschraube M6', 'zink', [[12, 1.4], [10, 4]], [x + s * w / 2, y + auf * t, zs - blick * (tief - 10)], auf > 0 ? 'y' : '-y', { in: g, still: true });
  }
}

/* ---------- Zubehör im Rahmen ---------- */
/** Systemstreben 75 mm, gelocht im 25-mm-Raster, links und rechts zwischen vorderem und hinterem Pfosten */
function systemstreben(b, { B, T, H, y0, P, stufe, g }, paare) {
  const h = M('strebe'), l = T - 2 * P, n = Math.floor((l - 20) / 25), r0 = (l - (n - 1) * 25) / 2, tief = 14;
  const loecher = b.fern ? null : [[13, 5, 5], [25.5, 14, 7], [37.5, 5, 5], [49.5, 14, 7], [62, 5, 5]].flatMap(([q, w, d]) => reihe(n, r0, q, 25, 0, (a, c) => (w > d ? feldMitte(a, c, w, d, 1) : kreis(a, c, d))));
  for (const f of [[0.72], [0.72, 0.3], [0.8, 0.52, 0.24]][Math.min(3, paare) - 1]) for (const s of [-1, 1]) {
    const x = s * (B / 2 - stufe - 2 - tief), y = y0 + H * f, punkte = [[0, tief], [0, 0], [h, 0], [h, tief]];
b.kant('Systemstrebe 75 mm', 'zink', { o: [x, y, s * l / 2], u: Y, v: s > 0 ? X : NX, laenge: l, punkte, t: 1.5, r: 1.5, loecher: [null, loecher, null], in: g });
  }
}
/** C-Profilschienen quer an den hinteren Pfosten, zum Abfangen der Kabel mit Bügelschellen */
function cSchienen(b, { B, T, H, y0, P, stufe, g }, paare) {
  const [w, d, t] = M('cprofil'), l = B - 2 * P, z = -T / 2 + stufe + 2, n = 2 * Math.min(3, paare);
  for (let i = 0; i < n; i++) {
    const y = y0 + H * (0.08 + 0.84 * i / (n - 1)) - w / 2;
    b.kant('C-Profilschiene', 'zink', { o: [-l / 2, y, z], u: Y, v: Z, laenge: l, punkte: [[8, d], [0, d], [0, 0], [w, 0], [w, d], [w - 8, d]], t, r: 1.5, in: g });
  }
}

/* ---------- Türen und Wände ---------- */
function tuerenUndWaende(b, m, o) {
  const { B, T, H, y0, K, R, g } = m, [sx, sy] = M('spalt'), h = H - 2 * K - 2 * sy, y = y0 + K + sy, w = B - 2 * (R + sx), z = T / 2 - 0.5;
  for (const [s, art] of [[1, o.vorn], [-1, o.hinten]]) {
    if (!art || art === 'ohne') continue;
    const q = s > 0 ? g : b.gruppe('Rückseite', [0, 0, 0], { dreh: [0, 180, 0], in: g }), id = s > 0 ? 'v' : 'h', name = s > 0 ? 'Fronttür' : 'Rücktür';
    if (art === 'wand') { wand(b, b.gruppe('Rückwand', [-w / 2, y, z], { in: q }), 'Rückwand', w, h); continue; }
    if (s < 0 && o.geteilt) {
      const w2 = (w - 1.5) / 2;
      tuer(b, q, { id: `${id}l`, name: `${name} links`, art, x0: -w / 2, w: w2, y, h, z, links: true, mitGriff: false, erdung: o.erdung });
      tuer(b, q, { id: `${id}r`, name: `${name} rechts`, art, x0: 0.75, w: w2, y, h, z, erdung: o.erdung });
    } else tuer(b, q, { id, name, art, x0: -w / 2, w, y, h, z, erdung: o.erdung });
  }
  if (!o.seiten) return;
  const tief = T - 2 * (R + sx);
  for (const s of [1, -1]) {
    const q = b.gruppe('Seitenwand', [s * (B / 2 - 0.5), y, s * tief / 2], { dreh: [0, s > 0 ? 90 : -90, 0], in: g });
    wand(b, q, 'Seitenwand', tief, h);
    if (o.erdung) erdungsleitung(b, q, [[60, 90, -5], [60, 40, -26], [120, 20, -30], [160, 34, -32]]);
  }
}
/** Verschraubte Wand 0,75: Außenfläche in z = 0, untere linke Ecke im Nullpunkt */
function wand(b, q, name, w, h) {
  const k = [M('randTief')], [rand, hoch] = M('wandSchraube'), ys = [hoch - M('kopf') - M('spalt')[1], h / 2, h - hoch + M('kopf') + M('spalt')[1]], punkte = [rand, w - rand].flatMap(a => ys.map(c => [a, c]));
  b.wanne(name, STOFF, { b: w, h, t: M('wand'), r: 1, kanten: { links: k, rechts: k, oben: k, unten: k }, loecher: b.fern ? [] : punkte.map(([a, c]) => kreis(a, c, 6.5)), in: q });
  if (b.fern) return;
  for (const [a, c] of punkte) {
    b.schraube([a, c, 0], 'z', { d: 11, kopf: 2.2, in: q });
    b.zylinder('Distanzhülse', 'kunststoff:#E9E9E4', 10, 16, [a, c, -17], 'z', { in: q, still: true });
  }
}
/** Grün-gelbe Leitung des Erdungssets, 240 lang */
const erdungsleitung = (b, q, p) => b.rohr('Erdungsleitung 6 mm²', 'kabel:#8DB62A', 4.7, p, { ecke: 12, in: q });

/** Eine Tür: Blech 0,75 mit Umkantung, Griff und Vorreiber links, Scharniere oben und unten. x0/w: linke Kante und Breite; y/h: Unterkante und Höhe; z: Türfläche */
function tuer(b, q, { id, name, art, x0, w, y, h, z, links = false, mitGriff = true, erdung = false }) {
  // Drehachse an der Vorderkante: die innenliegende Tür schwenkt so am Pfosten vorbei
  const d = b.gruppe(name, [links ? x0 : x0 + w, y, z], { in: q, bewegung: { art: 'tuer', id, name, winkel: links ? 125 : -125 } });
  const lx = links ? 0 : -w, t = M('wand'), k = [M('randTief'), 10], ym = h / 2, xg = links ? w - M('griffX') : M('griffX'), loecher = [], rand = M('glasRand'), feldB = Math.min(M('scheibe'), w - 114);
  let feld = null;
  if (art === 'glas') {
    loecher.push(rechteck(w / 2 - feldB / 2, rand, w / 2 + feldB / 2, h - rand, 2));
    b.kasten('Sichtscheibe ESG 3 mm', 'glas', lx + w / 2 - feldB / 2 - 12, lx + w / 2 + feldB / 2 + 12, rand - 12, h - rand + 12, -t - 3.5, -t - 0.5, { r: 3, in: d });
  }
  if (art === 'loch') { const [loch, teilung] = M('loch'); feld = { form: 'rund', loch, teilung, x: w / 2, y: h / 2, b: feldB, h: h - 2 * rand }; }
  if (mitGriff) loecher.push(feldMitte(xg, ym, ...mass('is1', 'griffLoch'), 0.5));
  b.wanne(`${name} Blech`, STOFF, { o: [lx, 0, 0], b: w, h, t, r: 1, kanten: { links: k, rechts: k, oben: k, unten: k }, ecken: true, loecher, feld, in: d });
  if (mitGriff) verschluss(b, d, lx + xg, ym, links ? 1 : -1);
  // Scharniere: schwarze Blöcke nur oben und unten, in der Ecke der Umkantung
  const [bh, ba] = M('band'), s = links ? 1 : -1;
  for (const yy of [ba, h - ba - bh]) {
    b.kasten('Scharnier', 'schwarz', Math.min(s * 2, s * 15), Math.max(s * 2, s * 15), yy, yy + bh, -17, -t, { r: 2, achse: 'y', loecher: b.fern ? [] : [kreis(8, 6.5, 5.2)], in: d });
    if (!b.fern) b.zylinder('Scharnierstift', 'edelstahl', 5, bh + 8, [s * 8.5, yy - 4, -9], 'y', { in: d, still: true });
  }
  if (erdung) erdungsleitung(b, d, [[s * 60, 90, -4], [s * 60, 45, -24], [s * 26, 30, -30], [s * 6, 60, -28]]);
}
/** Griff außen, innen Vorreiber mit einer Zunge hinter dem Pfosten (1-Punkt-Verriegelung) und das Ende des Profilhalbzylinders. s: Richtung zur Türkante */
function verschluss(b, d, x, y, s) {
  const gg = b.gruppe('Griff', [0, 0, 0], { in: d });
  griff(b, gg, x, y, 'standard', { aufdruck: true });
  const yv = y + mass('is1', 'griffAchse');
  b.dreh('Vorreiber Gehäuse', 'zink', [[24, 12, 12], [30, 5.4, 21.6]], [x, yv, -20], 'z', { in: gg, still: true });
  b.kasten('Vorreiber Zunge', 'zink', Math.min(x + s * 45, x - s * 12), Math.max(x + s * 45, x - s * 12), yv - 9, yv + 9, -28, -25, { r: 3, achse: 'z', in: gg });
  if (b.fern) return;
  b.dreh('Sechskantmutter', 'zink', [[13, 5]], [x, yv, -33], 'z', { in: gg, still: true });
  b.zylinder('Vorreiber Welle', 'zink', 8, 3, [x, yv, -25], 'z', { in: gg, still: true });
}
