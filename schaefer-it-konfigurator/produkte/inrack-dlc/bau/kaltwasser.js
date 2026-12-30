/* =====================================================================
   Kaltwassersätze mit Freikühlung (Außenaufstellung) und Filterlüfter
   ---------------------------------------------------------------------
   Außenmaße: masse.js (Gruppe kuehl). Aufteilung der Bleche und Lage der Technik nach den Fotos im Cooling-Katalog S. 66 und 68.
   Nicht gezeigt wird dort die rechte Längsseite: Das Verflüssigerregister sitzt hier als Annahme oben rechts und hinten.
   Fernansicht (b.fern): ohne Gitter, Griffe, Verschlüsse und Technik.
   ===================================================================== */
import { X, Z, rechteck, feldMitte, kreis, vieleck } from './kern.js';
import { mass } from './masse.js';
import { axialluefter, fluegelForm, tauscher } from './kuehler.js';

const M = n => mass('kuehl', n);
const LACK = 'lack:7035';
/** Breite der Umkantung an Front und Rückwand; dahinter beginnen die Seitenbleche */
const ECKE = 26;
const DAEMM = 'gummi:#1D1F21';

/** kw: 11 | 15 | 27 | 47. Länge in z, Schaltschrank vorn (+z), Anschlüsse links. technik = linke Bleche abgenommen (Foto Katalog S. 68) */
export function kaltwassersatz(b, ziel, { kw, master, technik = false }) {
  const [L, B, H] = M('kws')[kw];
  const g = b.gruppe('Kaltwassersatz', [0, 0, 0], { in: ziel });
  const n = kw >= 27 ? 2 : 1;
  const haube = { 47: 330, 27: 300 }[kw] || 190;   // Höhe der Lüfterhauben
  const fuss = 70;
  const dach = 45;
  const hb = H - haube;
  const hg = hb - dach - fuss;                     // Höhe der Bleche zwischen Fuß und Dach
  const k = {
    g,
    L,
    B,
    H,
    n,
    haube,
    fuss,
    dach,
    hb,
    hg,
    d: Math.min(B - 220, L / n - 160),
    tv: Math.min(520, L * 0.3),                    // Tiefe des Schaltschranks
    ym: hg * 0.6,                                  // Oberkante des Technikraums
    master,
    technik,
    zf: i => -L / 2 + L * (n > 1 ? 0.27 + i * 0.4 : 0.42),
  };
  const schienen = n > 1 ? [-L / 2 + 160, 0, L / 2 - 160] : [-L / 2 + 160, L / 2 - 160];
  for (const z of schienen) b.kasten('Fußschiene', 'schwarz', -B / 2 + 20, B / 2 - 20, 0, fuss - 3.4, z - 50, z + 50, { r: 3, in: g });
  b.kasten('Bodenblech', 'zink', -B / 2 + 24, B / 2 - 24, fuss - 3.2, fuss - 0.2, -L / 2 + 24, L / 2 - 24, { in: g });
  b.wanne('Dachblech', LACK, { o: [-B / 2, hb, -L / 2], u: Z, v: X, b: L, h: B, t: 1.5, r: 2, kanten: { links: [dach, 12], rechts: [dach, 12], oben: [dach, 12], unten: [dach, 12] }, loecher: Array.from({ length: n }, (_, i) => kreis(k.zf(i) + L / 2, B / 2, k.d)), in: g });
  kwsVentilatoren(b, k);
  kwsFront(b, k);
  kwsSeiten(b, k);
  kwsRegister(b, k);
  if (technik && !b.fern) kwsTechnik(b, k);
  return g;
}

/** Axialventilatoren in blanken Stahlhauben, nach oben weiter */
function kwsVentilatoren(b, k) {
  const { g, d, haube, hb } = k;
  for (let i = 0; i < k.n; i++) {
    const f = b.gruppe('Axialventilator', [0, hb, k.zf(i)], { in: g });
    const stufen = [[d + 60, 5, d], [d + 12, haube * 0.5, d + 2], [d + 30, 5, d + 4]];
    const rest = haube - haube * 0.5 - 16;
    for (let q = 0; q < (b.fern ? 1 : 6); q++) stufen.push([d + 14 + q * 5, rest / (b.fern ? 1 : 6), d + 4 + q * 5]);
    stufen.push([d + 86, 6, d + 32]);
    b.dreh('Lüfterhaube', 'edelstahl', stufen, [0, 0, 0], 'y', { in: f });
    if (b.fern) {
      b.zylinder('Lüfterfläche', 'matt', d, 4, [0, haube * 0.4, 0], 'y', { in: f });
      continue;
    }
    b.dreh('Außenläufermotor', 'schwarz', [[190, 90], [160, 30]], [0, 20, 0], 'y', { in: f });
    for (let q = 0; q < 5; q++) {
      const a = q * 2 * Math.PI / 5;
      const c = Math.cos(a);
      const s = Math.sin(a);
      b.prisma('Flügel', 'schwarz', { o: [c * 95, 70, s * 95], u: [c, 0, s], v: [-s * 0.87, 0.49, c * 0.87], t: 4, kontur: fluegelForm(95, d / 2 - 10, [-60, 60], [-112, 84]), in: f, still: true });
    }
    for (let q = 1; q <= 8; q++) {
      const r = d * 0.06 + q * (d * 0.44 + 8) / 8;
      b.rohr('Schutzgitter', 'zink', 3.5, Array.from({ length: 49 }, (_, j) => [Math.cos(j / 24 * Math.PI) * r, haube - 4, Math.sin(j / 24 * Math.PI) * r]), { ecke: 0.1, seiten: 5, in: f, still: true });
    }
    for (let q = 0; q < 4; q++) {
      const a = q * Math.PI / 4;
      const r = d * 0.51;
      b.rohr('Schutzgitter', 'zink', 5, [[-Math.cos(a) * r, haube - 8.2, -Math.sin(a) * r], [Math.cos(a) * r, haube - 8.2, Math.sin(a) * r]], { in: f, still: true });
    }
  }
}

const verschluesse = (b, ziel, punkte) => {
  if (!b.fern) for (const [x, y] of punkte) b.dreh('Vierkantverschluss', 'schwarz', [[22, 2], [13, 1]], [x, y, 0], 'z', { in: ziel, still: true });
};
const griffschale = (b, ziel, x, y) => {
  b.kasten('Griffschale', 'schwarz', x - 43, x + 43, y - 11, y + 11, -16, -1.6, { r: 3, achse: 'z', in: ziel });
};

/** Vorderseite: Schaltschranktür mit vier Filtern, Regler unter der Klappe und Hauptschalter, darunter das Griffblech */
function kwsFront(b, k) {
  const { g, B, L, fuss, hg } = k;
  const w = B - 40;
  const front = b.gruppe('Vorderseite', [-w / 2, fuss, L / 2 - 20], { in: g });
  const hu = hg * 0.17;
  const ho = hg - hu;
  const kanten = { links: [25], rechts: [25], oben: [20], unten: [20] };
  b.wanne('Frontblech unten', LACK, { b: w, h: hu - 4, t: 1.5, r: 2, kanten, loecher: [feldMitte(w * 0.48, hu * 0.6, 90, 24, 4)], in: front });
  griffschale(b, front, w * 0.48, hu * 0.6);
  verschluesse(b, front, [[40, hu * 0.5], [w - 40, hu * 0.5]]);
  const filter = [[0.26, 0.17], [0.72, 0.17], [0.26, 0.87], [0.72, 0.87]];
  const regler = [w * 0.5, hu + ho * 0.55];
  const schalter = [w * 0.17, hu + ho * 0.42];
  const loecher = b.fern ? [] : [...filter.map(([x, y]) => feldMitte(w * x, ho * y, 168, 168, 3)), feldMitte(regler[0], regler[1] - hu, 180, 92, 3), kreis(schalter[0], schalter[1] - hu, 30)];
  b.wanne('Schaltschranktür', LACK, { o: [0, hu, 0], b: w, h: ho - 2, t: 1.5, r: 2, kanten, loecher, in: front });
  verschluesse(b, front, [[26, hu + 60], [26, hu + ho / 2 + 60], [26, hu + ho - 60]]);
  for (const [x, y] of filter) filtergitter(b, b.gruppe('Filterlüfter', [w * x, hu + ho * y, 0], { in: front }), 200, '#6E7378');
  b.kasten('Reglergehäuse', 'grau', regler[0] - 104, regler[0] + 104, regler[1] - 60, regler[1] + 60, 0, 9, { r: 12, achse: 'z', in: front });
  b.kasten('Hauptschalterplatte', 'kunststoff:#F2C21A', schalter[0] - 36, schalter[0] + 36, schalter[1] - 36, schalter[1] + 36, 0, 3, { r: 4, achse: 'z', in: front });
  b.dreh('Hauptschalter', 'kunststoff:#C3202A', [[48, 8], [34, 22]], [schalter[0], schalter[1], 3], 'z', { in: front });
  if (b.fern) return;
  b.schild('Regler', `text|${k.master ? 'Master' : 'Slave'}  18.0 °C|#CFE9FF|#17232C`, { o: [regler[0] - 52, regler[1] - 22, 9.1], b: 104, h: 44, in: front });
  b.kasten('Klappe', 'klar', regler[0] - 100, regler[0] + 100, regler[1] - 56, regler[1] + 56, 24, 26, { r: 10, achse: 'z', in: front });
}

/** Längsseiten und Rückwand: vorn ein schmales Feld mit Lüftungsblech, dahinter unten Technik, oben Luftraum, dazwischen ein Profil */
function kwsSeiten(b, k) {
  const { g, B, L, fuss, hg, ym, tv, n } = k;
  const l = L - 42 - 2 * ECKE;
  for (const s of [1, -1]) {
    const q = b.gruppe('Seite', [s * (B / 2 - 20), fuss, s > 0 ? L / 2 - 21 - ECKE : -L / 2 + 21 + ECKE], { dreh: [0, s > 0 ? 90 : -90, 0], in: g });
    const ab = a => (s > 0 ? a : l - a);
    const blech = (name, a0, a1, y0, y1, loecher = []) => b.wanne(name, LACK, { o: [Math.min(ab(a0), ab(a1)), y0, 0], b: Math.abs(a1 - a0) - 3, h: y1 - y0 - 3, t: 1.5, r: 2, kanten: { links: [22], rechts: [22], oben: [18], unten: [18] }, loecher, in: q });
    blech('Seitenblech vorn', 0, tv, 0, hg);
    const kx = ab(tv * 0.42);
    b.kasten('Lüftungsblech', 'kunststoff:#6E7378', kx - 62, kx + 62, 90, 330, 0, 2, { achse: 'z', in: q });
    if (!b.fern) for (let i = 0; i < 18; i++) b.kasten('Kieme', 'schwarz', kx - 50, kx + 50, 102 + i * 12.4, 106 + i * 12.4, 2, 2.6, { achse: 'z', in: q, still: true });
    const felder = n > 1 ? [[tv, tv + (l - tv) / 2], [tv + (l - tv) / 2, l]] : [[tv, l]];
    // Rahmen hinter den Blechen: Pfosten und waagerechtes Profil
    for (const a of [tv + 14, ...felder.map(f => f[1] - 16)]) b.kasten('Rahmenpfosten', LACK, ab(a) - 14, ab(a) + 14, 4, hg - 2, -46, -24, { in: q });
    b.kasten('Rahmenprofil', 'alu', Math.min(ab(tv + 4), ab(l)), Math.max(ab(tv + 4), ab(l)), ym - 22, ym - 4, -23.6, 3, { in: q });
    if (s > 0 || !k.technik || b.fern) felder.forEach(([a0, a1]) => {
      const w = a1 - a0;
      const yo = ym - 24;
      const griffe = w > 700 ? [0.3, 0.7] : [0.5];
      const oben = s > 0 ? 0 : hg - ym;
      blech('Technikfeld', a0, a1, 0, yo, griffe.map(f => feldMitte(f * w, yo * 0.8, 88, 24, 4)));
      for (const f of griffe) griffschale(b, q, Math.min(ab(a0), ab(a1)) + w * f, yo * 0.8);
      verschluesse(b, q, [[ab(a0 + 30), 60], [ab(a1 - 30), 60], [ab(a0 + 30), yo - 60], [ab(a1 - 30), yo - 60]]);
      if (!oben) return;
      blech('Luftfeld', a0, a1, ym, hg);
      verschluesse(b, q, [[ab(a0 + 30), ym + 50], [ab(a1 - 30), ym + 50]]);
    });
    // Drei Anschlüsse links am oberen Rand des Technikfelds
    if (s < 0) {
      for (const i of [0, 1, 2]) {
        const m = ab(tv + 110 + i * 100);
        b.dreh(['Vorlauf', 'Rücklauf', 'Füllanschluss'][i], 'schwarz', [[78, 6, i < 2 ? 43 : 27.4], [60, 30, i < 2 ? 43 : 27.4], [50, 34, i < 2 ? 43 : 27.4]], [m, ym - 84, k.technik && !b.fern ? -8 : 0], 'z', { in: q });
        b.zylinder('Rohranschluss', 'messing', i < 2 ? 42.4 : 26.9, 86, [m, ym - 84, k.technik && !b.fern ? -8 : 0], 'z', { innen: i < 2 ? 35 : 21, in: q });
      }
    }
  }
  const w = B - 40;
  const r = b.gruppe('Rückseite', [w / 2, fuss, -L / 2 + 20], { dreh: [0, 180, 0], in: g });
  b.wanne('Rückwand unten', LACK, { b: w, h: ym - 4, t: 1.5, r: 2, kanten: { links: [25], rechts: [25], oben: [20], unten: [20] }, in: r });
  verschluesse(b, r, [[30, 60], [w - 30, 60], [30, ym - 60], [w - 30, ym - 60]]);
  for (const x of [16, w - 16]) b.kasten('Rahmenpfosten', LACK, x - 16, x + 16, ym, hg - 2, -26, 0, { in: r });
}

/** Verflüssiger mit Freikühlregister: oben an der rechten Längsseite und hinten, offen angeströmt (Annahme) */
function kwsRegister(b, k) {
  const { g, B, L, fuss, hg, ym, tv } = k;
  const h = hg - ym - 8;
  const y = fuss + ym + 2;
  const laenge = L - 42 - 2 * ECKE - tv - 64;
  const seite = b.gruppe('Verflüssiger rechts', [B / 2 - 136, y, L / 2 - 21 - ECKE - tv - 30], { dreh: [0, 90, 0], in: g });
  tauscher(b, seite, { b: laenge, h, t: 62, farbe: 'alu', linien: false, boegen: false });
  const hinten = b.gruppe('Verflüssiger hinten', [-B / 2 + 74, y, -L / 2 + 50], { in: g });
  tauscher(b, hinten, { b: B - 216, h, t: 62, farbe: 'alu', linien: false, boegen: false });
}

/** Technikraum: Pufferspeicher, Plattenwärmeübertrager, Verdichter, Pumpe und gedämmte Rohre (Foto Cooling-Katalog S. 68, Maße geschätzt nach dem Foto) */
function kwsTechnik(b, k) {
  const { g, B, L, fuss, ym, hg, tv } = k;
  const t = b.gruppe('Technikraum', [0, fuss + 3, 0], { in: g });
  const z1 = L / 2 - 21 - ECKE - tv;                       // Trennwand zum Schaltschrank
  const z0 = -L / 2 + 30;
  const l = z1 - z0;
  b.kasten('Trennwand Schaltschrank', 'zink', -B / 2 + 24, B / 2 - 24, 0, hg - 6, z1 + 2, z1 + 3.5, { in: t });
  // Wand und Tropfblech liegen innerhalb der Rahmenpfosten
  b.kasten('Wand rechts innen', 'zink', B / 2 - 69, B / 2 - 67.5, 0, ym - 4, z0 + 18, z1, { in: t });
  b.prisma('Tropfblech', 'edelstahl', { o: [-B / 2 + 70, ym - 10, z0 + 18], u: Z, v: [0.985, -0.17, 0], t: 1.5, kontur: rechteck(0, 0, l - 18, B - 145), in: t });
  // Liegender Pufferspeicher mit gewölbten Böden
  const d = Math.min(560, ym - 260);
  const ls = Math.min(980, l * 0.62);
  const zs = z0 + l * 0.18;
  const ys = 120 + d / 2;
  b.dreh('Pufferspeicher', 'edelstahl', [[d * 0.55, 8], [d * 0.78, 18], [d * 0.93, 28], [d, ls - 108], [d * 0.93, 28], [d * 0.78, 18], [d * 0.55, 8]], [80, ys, zs], 'z', { in: t });
  // Sattel mit der Rundung des Speichers
  for (const z of [zs + 160, zs + ls - 200]) b.prisma('Speicherfuß', 'zink', { o: [80, 0, z], t: 40, kontur: vieleck([[-d * 0.3, 0], [d * 0.3, 0], [d * 0.3, ys - d * 0.4, -1 / 3], [-d * 0.3, ys - d * 0.4]]), in: t });
  b.dreh('Ausdehnungsgefäß', 'edelstahl', [[40, 14], [150, 14], [250, 26], [270, 120], [250, 26], [150, 14]], [80, ys + d / 2, zs + ls * 0.55], 'y', { in: t });
  // Plattenwärmeübertrager, Pumpe, Verdichter
  const zp = z0 + l * 0.3;
  b.kasten('Plattenwärmeübertrager', 'edelstahl', -B / 2 + 90, -B / 2 + 200, 90, 90 + ym * 0.42, zp, zp + 130, { r: 10, achse: 'y', in: t });
  const dl = ym * 0.42 - 40;
  b.prisma('Dämmung', DAEMM, { o: [-B / 2 + 145, 110, zp + 90], u: Z, v: X, t: dl, kontur: vieleck([[0, -61], [54, -61], [54, 61], [0, 61], [0, 55.4], [40.4, 55.4], [40.4, -55.4], [0, -55.4]]), in: t });
  b.dreh('Umwälzpumpe', 'schwarz', [[150, 60], [110, 40], [160, 150], [130, 20]], [-B / 2 + 150, 130, z0 + 40], 'z', { in: t });
  const zv = z1 - 200;
  b.dreh('Verdichter', 'guss', [[230, 16], [300, 90], [250, 30], [280, 120], [240, 20]], [-B / 2 + 68, 165, zv], 'x', { in: t });
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    b.zylinder('Schraube', 'stahl', 14, 8, [-B / 2 + 60, 165 + Math.sin(a) * 100, zv + Math.cos(a) * 100], 'x', { in: t, still: true });
  }
  // Gedämmte Rohre mit Messingventilen
  const xr = -B / 2 + 150;
  const rohr = (name, punkte, dm = 44) => b.rohr(name, DAEMM, dm, punkte, { ecke: 60, in: t });
  rohr('Kaltwasser Vorlauf', [[xr, 211, z0 + 200], [xr, ym * 0.62, z0 + 200], [xr, ym * 0.62, zp + 60], [xr, ym * 0.6, z1]]);
  rohr('Kaltwasser Rücklauf', [[xr, ym * 0.3, zp + 145], [xr, ym * 0.3, zp + 200], [xr, ym * 0.43, zp + 280], [xr, ym * 0.43, z1]]); // über den Verdichter hinweg
  rohr('Sauggas', [[xr - 10, 130, zp + 145], [xr - 10, 130, zp + 200], [xr - 10, 165, zp + 260], [xr - 10, 165, zv - 150.5]], 34);
  for (const [y, z] of [[ym * 0.44, z0 + 200], [ym * 0.36, z0 + 200]]) b.dreh('Kugelhahn', 'messing', [[56, 16], [70, 44], [56, 16]], [xr, y, z], 'y', { in: t });
  b.dreh('Strangregulierventil', 'messing', [[48, 14], [62, 40], [40, 40]], [xr, ym * 0.43, zp + 350], 'z', { in: t });
  b.dreh('Füllventil', 'messing', [[40, 20], [54, 30], [30, 30]], [xr + 22, ym * 0.55, z0 + 200], 'x', { in: t });
}

/** Lamellengitter eines Filterlüfters, Mitte im Nullpunkt, Blick +z */
export function filtergitter(b, g, a, farbe = '#C9CBC8', matte = true) {
  const stoff = `kunststoff:${farbe}`;
  const h = a / 2;
  if (b.fern) {
    b.kasten('Filterrahmen', stoff, -h, h, -h, h, 0, 6, { achse: 'z', in: g });
    b.kasten('Lamellenfeld', 'matt', -h + 13, h - 13, -h + 13, h - 13, 6, 6.6, { achse: 'z', in: g });
    return;
  }
  b.prisma('Filterrahmen', stoff, { o: [0, 0, 0], t: 6, kontur: rechteck(-h, -h, h, h, a * 0.04), loecher: [feldMitte(0, 0, a - 26, a - 26, 4)], in: g });
  const n = Math.round((a - 30) / 10);
  for (let i = 0; i < n; i++) {
    const y = -h + 24 + i * (a - 43) / (n - 1);
    b.prisma('Lamelle', stoff, { o: [-h + 13.2, y, 0], u: X, v: [0, -0.77, 0.64], t: 1.6, kontur: rechteck(0, 0, a - 26.4, 9), in: g, still: true });
  }
  if (matte) b.kasten('Filtermatte', 'gummi:#D9DBD8', -h + 14, h - 14, -h + 14, h - 14, -7, -5, { in: g, still: true });
}
/** Filterlüfter oder Austrittsfilter als Einzelteil; Wandfläche bei z = 0. Größen und Einbautiefe: Produktdatenblatt */
export function filterluefter(b, ziel, { groesse, art }) {
  const [a, , T] = M('filter')[groesse];
  const g = b.gruppe(art === 'luefter' ? 'Filterlüfter' : 'Austrittsfilter', [0, a / 2, 0], { in: ziel });
  const vor = 8;
  const stoff = 'kunststoff:#D3D5D2';
  filtergitter(b, b.gruppe('Gitter', [0, 0, vor - 6], { in: g }), a, '#D3D5D2', false);
  const i = a - 24;
  b.kasten('Einbaurahmen', stoff, -i / 2, i / 2, -i / 2, i / 2, -22, 0, { r: 5, achse: 'z', loecher: [feldMitte(i / 2, i / 2, i - 12, i - 12, 3)], in: g });
  b.kasten('Filtermatte', 'gummi:#D9DBD8', -i / 2 + 6.4, i / 2 - 6.4, -i / 2 + 6.4, i / 2 - 6.4, -20, -9, { r: 3, achse: 'z', in: g, still: true });
  if (!b.fern) for (const x of [-1, 1]) for (const y of [-1, 1]) b.kasten('Rastfeder', stoff, Math.min(x * i / 2, x * (i / 2 + 3)), Math.max(x * i / 2, x * (i / 2 + 3)), y * i * 0.3 - 9, y * i * 0.3 + 9, -18, -3, { r: 1, in: g });
  if (art !== 'luefter') return T;
  // Lüfter hinten, Blick nach hinten
  const d = groesse === 'gross' ? 172 : 119;
  const tl = T - vor - 22;
  b.kasten('Lüftergehäuse', 'schwarz', -d / 2, d / 2, -d / 2, d / 2, -10 - tl, -22, { r: d * 0.06, achse: 'z', loecher: [kreis(d / 2, d / 2, d * 0.94)], in: g });
  axialluefter(b, g, [0, 0, -10 - tl], { d: d * 0.84, dreh: [0, 180, 0], fluegel: 7, ringe: 4, tiefe: tl - 14, gitter: 'stahl', name: 'Lüfter' });
  b.kasten('Klemmenblock', 'grau', d / 2, d / 2 + 14, -12, 12, -20 - tl, -40, { in: g });
  return T;
}
