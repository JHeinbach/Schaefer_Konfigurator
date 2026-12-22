/* =====================================================================
   PX Rack – Netzwerk- und Serverschrank mit innenliegenden Türen und Wänden
   Maße: masse.js (Gruppe px). schrankPx(b, o): { B, H (1200 | 1600 | 2000), T, vorn, hinten: 'glas' | 'loch' | 'zu' | 'wand', geteilt, seiten, ebenen: 1 | 2, abstand, luefter, sockel }
   ===================================================================== */
import { X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, kreuz } from './kern.js';
import { mass, N } from './masse.js';
import { griff, buerste, luefter, ebenen, fuesse, sockel, schlitzBogen } from './is1.js';
const M = n => mass('px', n);
const naht = (x0, y0, x1, y1) => { const s = 0.5, st = 10; return [langloch((x0 + x1) / 2, y0, x1 - x0 - st, s), langloch((x0 + x1) / 2, y1, x1 - x0 - st, s), langloch(x0, (y0 + y1) / 2, y1 - y0 - st, s, true), langloch(x1, (y0 + y1) / 2, y1 - y0 - st, s, true)]; };
export const PX_HE = { 1200: 25, 1600: 34, 2000: 43 };

export function schrankPx(b, o) {
  const { B, T, H } = o, g = b.gruppe('PX Rack', [0, 0, 0]), stoff = 'lack:7035', f = M('fuss'), y0 = f + (o.sockel ? 100 : 0), R = M('rahmen'), st = M('stufe'), P = M('profil'), t = M('blech'), K = M('kopf'), ba = (B - M('fussAbzug')) / 2, ta = (T - M('fussAbzug')) / 2;
  fuesse(b, g, [-ba, ba], [-ta, ta], f, { d: 36 }); if (o.sockel) sockel(b, g, { C: B - 3, F: T - 3, y: f, h: 100, stoff, belueftet: true, hoch: 0 });
  const l = H - 2 * t, nr = Math.floor((l - 100) / 25), r0 = (l - (nr - 1) * 25) / 2;
  // Vier Eckpfosten: geschlossene Ecke R × R, dahinter die Anschlagflächen für Tür und Wand mit 25-mm-Raster
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const ax = sx > 0 ? NX : X, az = sz > 0 ? NZ : Z, hoch = kreuz(ax, az)[1] > 0, pk = [[P, st], [R, st], [R, 0], [0, 0], [0, R], [st, R], [st, P]], ra = q => reihe(nr, r0, q, 25, 0, (a, c) => feldMitte(a, c, 9.5, 9.5));
    b.kant('Eckpfosten', stoff, { o: [sx * B / 2, y0 + t, sz * T / 2], u: hoch ? ax : az, v: hoch ? az : ax, laenge: l, punkte: hoch ? [...pk].reverse() : [...pk].reverse(), t, r: 1.5, loecher: hoch ? [ra(P - R - 10), null, null, null, null, []] : [null, null, null, null, null, ra(P - R - 12)], in: g }); }
  // Dach: Bürstenfeld hinten offen, Seitenfelder (ab Breite 800) und Lüfterfelder vorgelasert
  const LB = T === 600 ? 400 : 600, zh = -T / 2, felder = [], [fd, fr] = M('lueft'); void fr;
  for (const j of T === 600 ? [0] : [0, 1]) for (const i of [-1, 0, 1]) felder.push([T === 600 ? 60 : 95 - j * 190, i * 165]); if (T === 600) felder.splice(1, 1);
  const an = new Set([T === 600 ? [0, 1] : [1, 4, 0, 5, 2, 3]].flat().slice(0, o.luefter || 0)), dl = [rechteck(45, B / 2 - 200, 90, B / 2 + 200, 3)];
  if (B === 800) for (const s of [0, 1]) dl.push(...naht(T / 2 - LB / 2, s ? B - 95 : 50, T / 2 + LB / 2, s ? B - 50 : 95));
  felder.forEach(([z, x], i) => { const cz = z - zh, cx = x + B / 2; if (an.has(i)) { dl.push(kreis(cz, cx, 113)); for (const p of [-1, 1]) for (const q of [-1, 1]) dl.push(kreis(cz + p * 52.5, cx + q * 52.5, 4.5)); } else dl.push(...naht(cz - fd / 2, cx - fd / 2, cz + fd / 2, cx + fd / 2)); });
  b.wanne('Dach', stoff, { o: [-B / 2, y0 + H, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.5, kanten: { links: [K, 14], rechts: [K, 14], oben: [K, 14], unten: [K, 14] }, loecher: dl, in: g }); buerste(b, g, -200, 200, zh + 45, zh + 90, y0 + H - t); felder.forEach(([z, x], i) => { if (an.has(i)) luefter(b, g, [x, y0 + H - t - 0.2, z]); });
  // Boden: unter der 19-Zoll-Ebene offen, seitliche Felder vorgelasert
  const bl = [rechteck(110, B / 2 - 225, T - 60, B / 2 + 225, 4)]; if (B === 800) for (const s of [0, 1]) bl.push(...naht(T / 2 - LB / 2, s ? B - 95 : 50, T / 2 + LB / 2, s ? B - 50 : 95)); bl.push(rechteck(45, B / 2 - 200, 90, B / 2 + 200, 3));
  const bg = b.gruppe('Boden', [0, y0, 0], { dreh: [180, 0, 0], in: g }); b.wanne('Boden', stoff, { o: [-B / 2, 0, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.5, kanten: { links: [K, 14], rechts: [K, 14], oben: [K, 14], unten: [K, 14] }, loecher: bl.map(k => k.map(p => ({ x: T - p.x, y: p.y, b: -p.b })).reverse().map((p, i, a) => ({ ...p, b: a[(i + 1) % a.length].b }))), in: bg }); buerste(b, g, -200, 200, zh + 45, zh + 90, y0 + t + 7);
  const luft = 1.5, th = H - 2 * K - 2 * luft, ty = y0 + K + luft, w = B - 2 * R - 2 * luft, blech = M('wand');
  for (const [s, art] of [[1, o.vorn], [-1, o.hinten]]) { const q = s > 0 ? g : b.gruppe('Rückseite', [0, 0, 0], { dreh: [0, 180, 0], in: g }), id = s > 0 ? 'v' : 'h', nm = s > 0 ? 'Fronttür' : 'Rücktür';
    if (art === 'wand') { b.wanne('Rückwand', stoff, { o: [-w / 2, ty, T / 2 - 0.5], b: w, h: th, t: blech, r: 1, kanten: { links: [18, 10], rechts: [18, 10], oben: [18, 10], unten: [18, 10] }, loecher: [18, w - 18].flatMap(a => [100, th - 100].map(c => kreis(a, c, 6.5))), in: q }); for (const a of [18, w - 18]) for (const c of [100, th - 100]) b.schraube([-w / 2 + a, ty + c, T / 2 - 0.5], 'z', { d: 11, kopf: 2.2, in: q }); continue; }
    if (s < 0 && o.geteilt) { const w2 = (w - 1.5) / 2; tuerPx(b, q, { id: id + 'l', name: nm + ' links', art, x0: -w / 2, w: w2, y0: ty, h: th, z: T / 2 - 0.5, links: true, mitGriff: false }); tuerPx(b, q, { id: id + 'r', name: nm + ' rechts', art, x0: 0.75, w: w2, y0: ty, h: th, z: T / 2 - 0.5 }); }
    else tuerPx(b, q, { id, name: nm, art, x0: -w / 2, w, y0: ty, h: th, z: T / 2 - 0.5 }); }
  if (o.seiten) for (const s of [1, -1]) { const ws = T - 2 * R - 2 * luft, p = b.gruppe('Seitenwand', [s * (B / 2 - 0.5), ty, s * ws / 2], { dreh: [0, s > 0 ? 90 : -90, 0], in: g }), lo = [18, ws - 18].flatMap(a => [100, th / 2, th - 100].map(c => [a, c])); b.wanne('Seitenwand', stoff, { b: ws, h: th, t: blech, r: 1, kanten: { links: [18, 10], rechts: [18, 10], oben: [18, 10], unten: [18, 10] }, loecher: lo.map(([a, c]) => kreis(a, c, 6.5)), in: p }); for (const [a, c] of lo) b.schraube([a, c, 0], 'z', { d: 11, kopf: 2.2, in: p }); }
  const nh = M('nutz')[PX_HE[H]], yu = y0 + (H - nh) / 2, e = ebenen(b, { yu, yo: yu + nh, n: PX_HE[H], zv: T / 2 - M('vorn'), abstand: o.abstand || 0, traversen: B === 800 ? B - 2 * P : 0, br: M('winkel'), in: g });
  if (B === 600) for (const z of o.abstand ? [e.zv - 25, e.zh + 25] : [e.zv - 25]) for (const s of [-1, 1]) for (const y of [yu + 2, yu + nh - 32]) b.kasten('Befestigungswinkel', 'zink', Math.min(s * 245.4, s * (B / 2 - st)), Math.max(s * 245.4, s * (B / 2 - st)), y, y + 30, z - 1, z + 1, { in: g });
  b.dreh('Zentraler Erdungsbolzen M8', 'messing', [[17, 3], [8, 22]], [-B / 2 + P + 12, y0 + 18, -T / 2 + 130], 'y', { in: g });
  return { g, y0, D: B - 2 * P, ebenen: [e], stoff, th, ty };
}
function tuerPx(b, g, { id, name, art, x0, w, y0, h, z, links = false, mitGriff = true }) {
  const stoff = 'lack:7035', px = links ? x0 : x0 + w, d = b.gruppe(name, [px, y0, z - 10], { in: g, bewegung: { art: 'tuer', id, name, winkel: links ? 125 : -125 } }), lx = links ? 0 : -w, f = 10, t = M('wand'), lo = [], gx = links ? w - 26 : 26, gy = h / 2; let feld = null;
  if (art === 'glas') { const sb = Math.min(M('scheibe'), w - 100), r = M('glasRand'); lo.push(rechteck(w / 2 - sb / 2, r, w / 2 + sb / 2, h - r, 2)); b.kasten('Sichtscheibe ESG 3 mm', 'glas', lx + w / 2 - sb / 2 - 15, lx + w / 2 + sb / 2 + 15, r - 15, h - r + 15, f - t - 3.5, f - t - 0.5, { r: 3, in: d }); }
  if (art === 'loch') { const [a, c] = M('loch'); feld = { form: 'rund', loch: a, teilung: c, x: w / 2, y: h / 2, b: w - (w > 450 ? 120 : 110), h: h - 120 }; }
  if (mitGriff) lo.push(feldMitte(gx, gy, 22, 150, 3));
  b.wanne(`${name} Blech`, stoff, { o: [lx, 0, f], b: w, h, t, r: 1, kanten: { links: [18, 12], rechts: [18, 12], oben: [18, 12], unten: [18, 12] }, loecher: lo, feld, in: d });
  for (const [a0, a1, c0, c1] of [[6, w - 6, 4, 14], [6, w - 6, h - 14, h - 4], [4, 14, 14, h - 14], [w - 14, w - 4, 14, h - 14]]) b.kasten('Dichtung', 'schaum', lx + a0, lx + a1, c0, c1, f - 21, f - 17, { in: d, still: true });
  if (mitGriff) { const k = b.gruppe('Griff', [lx, 0, f], { in: d }); griff(b, k, gx, gy); b.kasten('Schlosskasten', 'zink', gx - 13, gx + 13, gy - 60, gy + 60, -26, -4, { r: 2, in: k, still: true }); b.kasten('Vorreiber', 'zink', links ? gx - 8 : gx - 34, links ? gx + 34 : gx + 8, gy - 44, gy - 26, -29, -26, { r: 3, achse: 'z', in: k }); }
  for (const y of [70, h - 70]) { b.zylinder('Scharnierstift', 'edelstahl', 6, 44, [links ? 6 : -6, y - 22, 0], 'y', { in: d }); b.kasten('Scharnier', 'zink', links ? 1 : -22, links ? 22 : -1, y - 18, y + 18, -7, -5, { r: 1.5, achse: 'z', in: d }); }
}
void Y; void N; void schlitzBogen;
