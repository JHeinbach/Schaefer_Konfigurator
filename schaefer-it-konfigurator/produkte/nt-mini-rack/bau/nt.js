/* =====================================================================
   NT Box, NT Mini Rack und NT Box Slimline – kleine Netzwerkgehäuse
   Maße: masse.js (Gruppe nt). Korpus: Dach und Boden gekantet, Rückwand mit Schlüssellöchern, zwei verzinkte Vertikalstreben, eingeschobene Seitenwände, rahmenlose Glastür.
   ===================================================================== */
import { X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, schluesselloch, lochMitten } from './kern.js';
import { mass, N } from './masse.js';
import { buerste, luefter, ebenen, lochwinkel, fuesse } from './is1.js';
const M = n => mass('nt', n), stoff = 'lack:7035';
const korb = (b, h) => ({ links: [h], rechts: [h], oben: [h], unten: [h] });

/** o: { he, T, art: 'montiert' | 'dreiteilig', tuer: 'glas' | 'loch', stand: 'wand' | 'gummi' | 'stell', schloss: 'vorreiber' | 'griff', luft: 'keine' | 'oben' | 'beide', ebene2, flansch } */
export function ntBox(b, o) {
  const B = M('breite'), H = o.hoehe || M('hoehe')[o.he], T = o.T, y0 = o.stand === 'gummi' ? 11 : o.stand === 'stell' ? M('stellfuss') : 0, k = M('dachkante'), t = M('korpus'), W = o.art === 'dreiteilig' ? 150 : 0, Z0 = (T + W) / 2, zh = Z0 - T;
  const wurzel = b.gruppe('NT Box', [0, y0, 0]); let g = wurzel, dz = 0;
  if (W) { wandteil(b, wurzel, { B, H, zv: zh, W }); g = b.gruppe('Mittelteil', [B / 2 - 4, 0, zh], { in: wurzel, bewegung: { art: 'tuer', id: 'mitte', name: 'Mittelteil schwenken', winkel: -95 } }); g = b.gruppe('Korpus', [-B / 2 + 4, 0, -zh], { in: g }); void dz; }
  if (o.stand === 'gummi') for (const x of [-1, 1]) for (const z of [-1, 1]) b.dreh('Gummifuß', 'gummi', [[22, 8], [26, 3]], [x * (B / 2 - 45), -11, (Z0 + zh) / 2 + z * (T / 2 - 45)], 'y', { in: wurzel });
  if (o.stand === 'stell') { const f = b.gruppe('Stellfüße', [0, -y0, (Z0 + zh) / 2], { in: wurzel }); fuesse(b, f, [-B / 2 + 40, B / 2 - 40], [-T / 2 + 40, T / 2 - 40], y0, { d: 40 }); }
  // Dach und Boden: Umkantung 28 hoch, Kabeleinführung 400 × 35 mit Bürste oder Flanschplatte
  const [bl, bt] = M('buerste'), za = 38;
  for (const oben of [true, false]) { const m = b.gruppe(oben ? 'Dach' : 'Boden', [0, oben ? H : 0, (Z0 + zh) / 2], { dreh: [oben ? 0 : 180, 0, 0], in: g }), mz = oben ? -T / 2 + za : T / 2 - za, fl = o.luft === 'beide' || (oben && o.luft === 'oben');
    const lo = fl ? [rechteck(oben ? za : T - za - 135, B / 2 - 200, oben ? za + 135 : T - za, B / 2 + 200, 2)] : [rechteck(oben ? za : T - za - bt, B / 2 - bl / 2, oben ? za + bt : T - za, B / 2 + bl / 2, 2)];
    b.wanne(oben ? 'Dach' : 'Boden', stoff, { o: [-B / 2, 0, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.25, kanten: korb(0, k), loecher: lo, in: m });
    const z0 = oben ? mz : mz - (fl ? 135 : bt), z1 = oben ? mz + (fl ? 135 : bt) : mz;
    if (fl) { b.prisma('Flanschplatte mit Aktivlüftern', stoff, { o: [-210, -t - 1.3, z0 - 6], u: Z, v: X, t: 1.25, kontur: rechteck(0, 0, 147, 420, 3), loecher: [-90, 90].flatMap(x => [kreis(73.5, 210 + x, 113), ...[-1, 1].flatMap(p => [-1, 1].map(q => kreis(73.5 + p * 52.5, 210 + x + q * 52.5, 4.5)))]), blech: true, in: m }); for (const x of [-90, 90]) luefter(b, m, [x, -t - 1.4, (z0 + z1) / 2], 'y', 120, 25); }
    else if (o.flansch) b.kasten('Flanschplatte geschlossen', stoff, -bl / 2 - 8, bl / 2 + 8, -t - 1.3, -t, z0 - 8, z1 + 8, { r: 2, in: m }); else buerste(b, m, -bl / 2, bl / 2, z0, z1, -t); }
  // Rückwand mit vier Schlüssellöchern nach Bohrbild
  const rh = H - 2 * k - 1, rw = B - 6, r = b.gruppe('Rückwand', [B / 2 - 3, k + 0.5, zh + 0.5], { dreh: [0, 180, 0], in: g }), [b1, b2] = M('bohrB'), hh = M('bohrH')[o.he] || H - 130, my = (H - hh) / 2 - k - 0.5, loch = [];
  if (!W) for (const s of [-1, 1]) for (const y of [my, my + hh]) loch.push(schluesselloch(rw / 2 + s * b1 / 2, y, 16, 8, 14, false), kreis(rw / 2 + s * b2 / 2, y, 7)); else loch.push(rechteck(rw / 2 - 200, 40, rw / 2 + 200, rh - 40, 6));
  b.wanne('Rückwand', stoff, { b: rw, h: rh, t, r: 1.25, kanten: { links: [16], rechts: [16], oben: [16], unten: [16] }, loecher: loch, in: r });
  b.kant('Kabelabfangschiene', 'zink', { o: [-200, H - k - 60, zh + 14], u: Y, v: Z, laenge: 400, punkte: [[0, 12], [0, 0], [24, 0], [24, 12]].reverse(), t: 1.25, r: 1.25, loecher: [null, reihe(15, 25, 12, 25, 0, (a, c) => langloch(a, c, 12, 5)), null], in: g });
  // Vertikalstreben und Lochwinkel vorn
  const li = H - 2 * k - 2, zs = Z0 - 24, n = o.he; for (const s of [-1, 1]) b.kasten('Vertikalstrebe', 'zink', Math.min(s * (B / 2 - 14), s * (B / 2 - 38)), Math.max(s * (B / 2 - 14), s * (B / 2 - 38)), k + 1, k + 1 + li, zs - 16, zs - 14.5, { in: g });
  const platz = Math.min(li, n * N.he + 6), ye = k + 1 + (li - platz) / 2, e = []; for (const z of o.ebene2 ? [zs - 18, zs - 18 - Math.min(347, T - 170)] : [zs - 18]) { for (const s of [-1, 1]) lochwinkel(b, { s, y: ye, l: platz, u: (platz - n * N.he) / 2, n, z, blick: 1, t: M('profil'), tiefe: 32, br: 20, in: g }); for (const s of [-1, 1]) b.schild('HE-Skala', `he|${n}`, { o: [s < 0 ? -241 : 236, ye + (platz - n * N.he) / 2, z + 0.05], b: 5, h: n * N.he, in: g }); } e.push({ x: 0, y: ye + (platz - n * N.he) / 2, zv: zs - 18, zh: zs - 18 - Math.min(347, T - 170), n, gruppe: g });
  // Seitenwände: nach vorn ausziehbar, Schlitzreihen oben und unten, ovales Lochfeld hinten
  const [sb, sh, sp, sn] = M('schlitz'), sw = T - 8, [ob, oh] = M('oval'), anz = Math.min(sn + Math.max(0, Math.floor((sw - 400) / 100) * 6), Math.floor((sw - 90) / sp));
  for (const s of [-1, 1]) { const h = H - 2 * k - 1, w = b.gruppe('Seitenwand', s > 0 ? [B / 2 - 1.2, k + 0.5, zh + 4 + sw] : [-B / 2 + 1.2, k + 0.5, zh + 4], { dreh: [0, s > 0 ? 90 : -90, 0], in: g }), lo = []; for (const y of h > 330 ? [36, h - 36] : [h - 30]) lo.push(...reihe(anz, sw / 2 - (anz - 1) * sp / 2, y, sp, 0, (a, c) => langloch(a, c, sh, sb, true)));
    if (h > 520) for (const y of o.stand === 'stell' ? [h - 190, 190] : [h - 190]) for (const [a, c] of lochMitten({ b: ob, h: oh, loch: 5, teilung: 9 })) if ((a / (ob / 2)) ** 2 + (Math.max(0, Math.abs(c) - (oh - ob) / 2) / (ob / 2)) ** 2 < 0.86) lo.push(kreis((s > 0 ? sw - 85 : 85) + a, y + c, 5));
    b.wanne('Seitenwand', stoff, { b: sw, h, t: M('wand'), r: 1, kanten: { links: [12], rechts: [12], oben: [12, 8], unten: [12, 8] }, loecher: lo, in: w }); }
  // Fronttür
  const rs = M('rahmenS'), tw = B - 2 * rs, thh = H - 2 * k - 3, d = b.gruppe('Tür', [B / 2 - rs, k + 1.5, Z0 - 6], { in: g, bewegung: { art: 'tuer', id: 'tuer', name: 'Tür', winkel: -110 } }), xl = -tw + M('schlossX'), ym = thh * 0.5;
  for (const s of [-1, 1]) b.kasten('Frontleiste', stoff, Math.min(s * (B / 2 - 1.5), s * (B / 2 - rs + 1)), Math.max(s * (B / 2 - 1.5), s * (B / 2 - rs + 1)), k + 0.5, H - k - 0.5, Z0 - 6, Z0 - 4.75, { in: g });
  if (o.tuer === 'loch') { b.wanne('Fronttür perforiert', stoff, { o: [-tw, 0, 6], b: tw, h: thh, t: 1.25, r: 1.25, kanten: { links: [16], rechts: [16], oben: [16], unten: [16] }, loecher: [kreis(M('schlossX'), ym, 22)], feld: { form: 'rund', loch: 6, teilung: 8, x: tw / 2, y: thh / 2, b: tw - 90, h: thh - 90 }, in: d }); }
  else b.kasten('Glastür ESG 4 mm', 'glas', -tw, 0, 0, thh, 1.5, 1.5 + M('glas'), { r: 4, achse: 'z', loecher: [kreis(M('schlossX'), ym, 22)], in: d });
  for (const y of [0, thh - 24]) { b.kasten('Scharnierbeschlag', 'schwarz', -52, 0, y, y + 24, o.tuer === 'loch' ? -2 : -1, 1.4, { r: 2, achse: 'z', in: d }); b.kasten('Scharnierbeschlag', 'schwarz', -52, 0, y, y + 24, 5.6, 8, { r: 2, achse: 'z', in: d }); b.zylinder('Scharnierstift', 'edelstahl', 5, 30, [-5, y - 3, 3.5], 'y', { in: d, still: true }); }
  b.kasten('Sicherungsring', 'kunststoff:#C3272B', -9, -1, 25, 28, -1, 8, { r: 2, achse: 'y', in: d });
  if (o.schloss === 'griff') { b.kasten('Griff für Profilhalbzylinder', 'schwarz', xl - 17, xl + 17, ym - 55, ym + 35, 6, 26, { r: 8, achse: 'z', in: d }); b.dreh('Profilhalbzylinder', 'messing', [[17, 0.8]], [xl, ym - 30, 26], 'z', { in: d, still: true }); } else { b.dreh('Vorreiber mit Schließung EK333', 'schwarz', [[28, 5], [24, 4]], [xl, ym, 5.6], 'z', { in: d }); b.dreh('Schließzylinder', 'chrom', [[14, 0.8]], [xl, ym, 14.6], 'z', { in: d, still: true }); b.kasten('Schlüsselkanal', 'schwarz', xl - 0.7, xl + 0.7, ym - 4, ym + 4, 15.4, 15.45, { achse: 'z', in: d, still: true }); } b.kasten('Vorreiberzunge', 'zink', xl - 30, xl + 8, ym - 9, ym + 9, -11, -8.5, { r: 4, achse: 'z', in: d }); b.zylinder('Schlosskörper', 'zink', 21, 13, [xl, ym, -8.5], 'z', { in: d, still: true });
  b.masse = { breite: B, hoehe: H + y0, tiefe: T + W }; return { ebenen: e, g, y0, H };
}
function wandteil(b, g, { B, H, zv, W }) {
  const r = b.gruppe('Wandteil', [B / 2, 0, zv - W], { dreh: [0, 180, 0], in: g }), [b1, b2] = M('bohrB'), hh = H - 130, lo = []; for (const s of [-1, 1]) for (const y of [65, 65 + hh]) lo.push(schluesselloch(B / 2 + s * b1 / 2, y, 16, 8, 14, false), kreis(B / 2 + s * b2 / 2, y, 7));
  b.wanne('Wandteil', stoff, { b: B, h: H, t: M('korpus'), r: 1.25, kanten: korb(0, W - 2), loecher: lo, kantLoecher: { links: [reihe(8, H / 2 - 35, 60, 10, 0, (a, c) => langloch(a, c, 40, 4, true))], rechts: [reihe(8, H / 2 - 35, 60, 10, 0, (a, c) => langloch(a, c, 40, 4, true))], oben: [[rechteck(B / 2 - 200, 50, B / 2 + 200, 85, 2)]] }, in: r });
  b.kasten('Borsten', 'buerste', -200, 200, H - 3, H - 1.5, zv - W + 50, zv - W + 85, { in: g, still: true }); b.dreh('Doppelbartschloss', 'edelstahl', [[22, 3], [18, 2]], [-B / 2, H / 2 + 70, zv - 24], '-x', { in: g }); for (const y of [50, H - 90]) b.zylinder('Scharnier', 'zink', 9, 40, [B / 2 - 4, y, zv], 'y', { in: g });
}

/** NT Box Slimline: Geräte stehen senkrecht, B 245 (4 HE) oder 350 (6 HE), H 600, T 600; Winkeltür hinten abnehmbar */
export function slimline(b, o) {
  const he = o.he, B = he === 4 ? 245 : 350, H = 600, T = 600, t = M('korpus'), g = b.gruppe('NT Box Slimline', [0, 0, 0]), k = M('dachkante');
  for (const oben of [true, false]) { const m = b.gruppe(oben ? 'Dach' : 'Boden', [0, oben ? H : 0, 0], { dreh: [oben ? 0 : 180, 0, 0], in: g }), q = oben ? 60 : T - 60 - 45; b.wanne(oben ? 'Dach' : 'Boden', stoff, { o: [-B / 2, 0, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.25, kanten: korb(0, k), loecher: [rechteck(q, B / 2 - 45, q + 45, B / 2 + 45, 2)], in: m }); const z = oben ? -T / 2 + 60 : T / 2 - 105; buerste(b, m, -45, 45, z, z + 45, -t); }
  // Links Rückwand zur Montagewand (Schlüssellöcher), rechts Winkeltür mit Schloss, belüftet
  const h = H - 2 * k - 1, sw = T - 8, w = b.gruppe('Wandseite', [-B / 2 + 1.2, k + 0.5, -T / 2 + 4], { dreh: [0, -90, 0], in: g }), lo = []; for (const x of [sw / 2 - 230, sw / 2 + 230]) for (const y of [70, h - 70]) lo.push(schluesselloch(x, y, 16, 8, 14, false)); b.wanne('Montageseite', stoff, { b: sw, h, t, r: 1.25, kanten: { links: [B * 0.0 + 14], rechts: [14], oben: [14], unten: [14] }, loecher: lo, in: w });
  const d = b.gruppe('Winkeltür', [B / 2 - 2, k + 0.5, -T / 2 + 2], { in: g, bewegung: { art: 'tuer', id: 'winkel', name: 'Winkeltür', winkel: 100 } }), [sb, sh, sp] = M('schlitz'), n = 34; const s1 = b.gruppe('Seite', [0.8, 0, sw - 2], { dreh: [0, 90, 0], in: d });
  b.wanne('Winkeltür Seite', stoff, { b: sw - 4, h, t, r: 1.25, kanten: { links: [12], oben: [12], unten: [12] }, loecher: [...reihe(n, sw / 2 - (n - 1) * sp / 2, 40, sp, 0, (a, c) => langloch(a, c, sh, sb, true)), ...reihe(n, sw / 2 - (n - 1) * sp / 2, h - 40, sp, 0, (a, c) => langloch(a, c, sh, sb, true)), kreis(sw - 60, h / 2, 22)], in: s1 }); b.kasten('Winkeltür Rückseite', stoff, -B + 6, 0, 0, h, -1.25, 0, { in: d }); b.dreh('Vorreiber mit Schließung EK333', 'schwarz', [[28, 5], [24, 4]], [0.8, h / 2, 62 - 2 - 4 + 2], 'x', { in: d });
  // 19-Zoll-Winkel oben und unten, waagerecht: Gruppe um 90° gedreht
  const e = b.gruppe('19-Zoll-Ebene senkrecht', [-(he * N.he) / 2 - 4 + 4, H / 2, T / 2 - 50], { dreh: [0, 0, -90], in: g }); for (const s of [-1, 1]) lochwinkel(b, { s, y: -4, l: he * N.he + 8, u: 4, n: he, z: 0, blick: 1, t: M('profil'), tiefe: 32, br: 20, in: e });
  const rs = 18, tw = B - 2 * rs, thh = h - 2, f = b.gruppe('Tür', [B / 2 - rs, k + 1.5, T / 2 - 6], { in: g, bewegung: { art: 'tuer', id: 'tuer', name: 'Glastür', winkel: -110 } }), xl = -tw + 22, ym = thh / 2;
  for (const s of [-1, 1]) b.kasten('Frontleiste', stoff, Math.min(s * (B / 2 - 2), s * (B / 2 - rs + 1)), Math.max(s * (B / 2 - 2), s * (B / 2 - rs + 1)), k + 0.5, H - k - 0.5, T / 2 - 6, T / 2 - 4.75, { in: g });
  b.kasten('Glastür ESG 4 mm', 'glas', -tw, 0, 0, thh, 1.5, 5.5, { r: 4, achse: 'z', loecher: [kreis(22, ym, 22)], in: f }); for (const y of [0, thh - 24]) { b.kasten('Scharnierbeschlag', 'schwarz', -52, 0, y, y + 24, 5.6, 8, { r: 2, achse: 'z', in: f }); b.kasten('Scharnierbeschlag', 'schwarz', -52, 0, y, y + 24, -1, 1.4, { r: 2, achse: 'z', in: f }); } b.dreh('Vorreiber mit Schließung EK333', 'schwarz', [[28, 5], [24, 4]], [xl, ym, 5.6], 'z', { in: f }); b.dreh('Schließzylinder', 'chrom', [[14, 0.8]], [xl, ym, 14.6], 'z', { in: f, still: true }); b.kasten('Vorreiberzunge', 'zink', xl - 28, xl + 8, ym - 9, ym + 9, -11, -8.5, { r: 4, achse: 'z', in: f });
  if (o.luefter) luefter(b, g, [0, H - 24, -40], 'y', 120, 20); b.masse = { breite: B, hoehe: H, tiefe: T }; return b;
}
void NX; void NZ; void feldMitte; void ebenen;
