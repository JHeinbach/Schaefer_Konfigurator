/* =====================================================================
   NT Box, NT Mini Rack und NT Box Slimline – kleine Netzwerkgehäuse
   ---------------------------------------------------------------------
   Maße: masse.js (Gruppe nt), aus Katalog, Montageanleitung und entzerrten Produktfotos (docs/PX-NT-VERMESSUNG.md).
   Aufbau wie im Original: Dach und Boden als Wannen, dazwischen die Rückwand (umgreift die Ecken 25 mm) und zwei Seitenwände mit Schlitzen
   und Lüfterfeld. Innen je Seite ein Rahmen mit 25-mm-Quadratlochung, davor eine verzinkte Vertikalstrebe; der Lochwinkel sitzt 55 hinter der Front.
   ntBox(b, o)     o: { he, T, hoehe, art: 'montiert' | 'flat' | 'dreiteilig', tuer: 'glas' | 'loch' | 'ohne', stand: 'wand' | 'set' | 'gummi' | 'stell',
                        schloss: 'vorreiber' | 'griff', luft: 'keine' | 'zu' | 'oben' | 'beide', ebene2, abfang (Anzahl), seitluefter (0–2), schild: 'hell' | 'schwarz' }
   slimline(b, o)  o: { he: 4 | 6, tuer, luefter }: Geräte stehen senkrecht
   Rückgabe beider: Maße und Ebenen in der Form, die einsetzen() aus rack.js erwartet
   ===================================================================== */
import { X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, kreuz, vieleck, schluesselloch, umkehren } from './kern.js';
import { mass, N } from './masse.js';
import { buerste, luefter, lochung } from './is1.js';

const M = n => mass('nt', n);
const STOFF = 'lack:7035', KLAR = 'kunststoff:#E6EBEA';
const HALB = N.oeffnung / 2;
/** Innenseite der Rahmen neben den Lochwinkeln, ab Mitte */
const rahmenX = () => HALB + M('winkel')[0] + 1.5;
const sortiert = (a, c) => [Math.min(a, c), Math.max(a, c)];

/** Kantprofil mit vorgegebener Längsrichtung; Querschnitt in u/v, Material links der Laufrichtung (wie profil() in is1.js) */
function profil(b, name, stoff, { o, u, v, lang, laenge, punkte, loecher: vorgabe, ...rest }) {
  const loecher = vorgabe || [];
  const L = kreuz(u, v);
  if (L[0] * lang[0] + L[1] * lang[1] + L[2] * lang[2] > 0) return b.kant(name, stoff, { o, u, v, laenge, punkte, loecher, ...rest });
  const n = punkte.length - 1, len = i => Math.hypot(punkte[i + 1][0] - punkte[i][0], punkte[i + 1][1] - punkte[i][1]);
  const um = (l, i) => l && l.map(k => k && k.map(p => ({ x: p.x, y: len(i) - p.y, b: -p.b })));
  return b.kant(name, stoff, { o, u: v, v: u, laenge, punkte: punkte.map(([p, q]) => [q, p]).reverse(), loecher: Array.from({ length: n }, (_, i) => um(loecher[n - 1 - i], n - 1 - i) || null), ...rest });
}
/** Schlüsselloch mit Schlitz nach oben und unten: das Gehäuse lässt sich um 180° gedreht aufhängen */
function doppelschluesselloch(x, y, D, s, l) {
  const a = Math.asin(s / D), dy = Math.cos(a) * D / 2, q = Math.tan((Math.PI - 2 * a) / 4), h = s / 2;
  return vieleck([[x + h, y - dy, q], [x + h, y + dy], [x + h, y + l, 1], [x - h, y + l], [x - h, y + dy, q], [x - h, y - dy], [x - h, y - l, 1], [x + h, y - l]]);
}

/* ---------- NT Box und NT Mini Rack ---------- */
export function ntBox(b, o) {
  const B = M('breite'), H = o.hoehe || M('hoehe')[o.he], T = o.T, W = o.art === 'dreiteilig' ? 150 : 0, abstand = o.stand === 'set' ? 13 : 0;
  const y0 = o.stand === 'gummi' ? 11 : o.stand === 'stell' ? M('stellfuss') : 0, k = M('dachkante');
  const zv = (T + W + abstand) / 2, zh = zv - T; // Vorder- und Hinterkante des Korpus
  const wurzel = b.gruppe('NT Box', [0, y0, 0]);
  let g = wurzel;
  if (W) {
    wandteil(b, wurzel, { B, H, W, zv: zh, he: o.he });
    const achse = [B / 2 + 3.5, 0, zh - 0.75], schwenk = b.gruppe('Mittelteil', achse, { in: wurzel, bewegung: { art: 'tuer', id: 'mitte', name: 'Mittelteil schwenken', winkel: -95 } });
    g = b.gruppe('Korpus', achse.map(v => -v), { in: schwenk });
  }
  const m = { B, H, T, k, zv, zh, g, o, y0 };
  aufstellung(b, wurzel, m);
  dachUndBoden(b, m);
  rueckwand(b, m, W > 0);
  seitenwaende(b, m);
  seitenrahmen(b, m);
  const e = lochwinkelEbenen(b, m);
  if (o.tuer !== 'ohne') (o.tuer === 'loch' ? lochtuer : glastuer)(b, g, { B, H, k, zv, schloss: o.schloss, schild: o.schild });
  b.masse = { breite: B, hoehe: H + y0, tiefe: T + W + abstand };
  b.innen = { b: B / 2 + 1, t: b.masse.tiefe / 2 + 2, y0, y1: y0 + H + 1, vorn: { glas: 0.85, loch: 0.5, ohne: 1 }[o.tuer || 'glas'], hinten: 0, seiten: 0.06, boden: 0, tueren: o.tuer === 'ohne' ? {} : { tuer: 'vorn' } };
  return { g, C: B, F: T, A: H, D: 2 * rahmenX(), G: T, BH: H - 2 * k, p: k, y0, oben: y0 + H, ebenen: [e], stoff: STOFF };
}

/** Füße, Stellfüße oder Wandabstandshalter */
function aufstellung(b, g, { B, H, T, zv, zh, y0, o }) {
  const zm = (zv + zh) / 2, ecken = (dx, dz) => [-1, 1].flatMap(x => [-1, 1].map(z => [x * (B / 2 - dx), zm + z * (T / 2 - dz)]));
  if (o.stand === 'gummi') for (const [x, z] of ecken(45, 45)) b.dreh('Gummifuß', 'gummi', [[22, 8], [26, 3]], [x, -y0, z], 'y', { in: g });
  if (o.stand === 'stell') for (const [x, z] of ecken(32, 32)) {
    b.dreh('Stellfuß Teller', 'schwarz', [[36, 6], [30, 4], [17, 5]], [x, -y0, z], 'y', { in: g });
    b.zylinder('Stellfuß Spindel M10', 'messing', 10, y0 - 13, [x, -y0 + 15, z], 'y', { in: g });
  }
  if (o.stand === 'set') {
    const hh = M('bohrH')[o.he] || H - 130;
    for (const s of [-1, 1]) for (const y of [(H - hh) / 2, (H + hh) / 2]) b.dreh('Wandabstandshalter', KLAR, [[34, 4, 6], [38, 9, 6]], [s * M('bohrB')[0] / 2, y, zh - 13], 'z', { in: g });
  }
}

/** Dach und Boden: Umkantung ringsum, hinten die Kabeleinführung mit Bürste oder eine Flanschplatte (geschlossen oder mit zwei Lüftern) */
function dachUndBoden(b, { B, H, T, k, zv, zh, g, o }) {
  const t = M('korpus'), [bb, bt] = M('buerste'), weit = M('buersteTeil')[1], za = 34, [ld, lt, lx] = M('flanschLuefter'), kante = [k, 12], drei = o.art === 'dreiteilig';
  for (const oben of [true, false]) {
    const q = b.gruppe(oben ? 'Dach' : 'Boden', [0, oben ? H : 0, (zv + zh) / 2], { dreh: [oben ? 0 : 180, 0, 0], in: g });
    const mitLuefter = o.luft === 'beide' || (oben && o.luft === 'oben'), tief = mitLuefter ? weit : bt;
    // u läuft im Dach von hinten nach vorn, im gedrehten Boden von vorn nach hinten
    const feld = (a, e) => (oben ? [a, e] : [T - e, T - a]), [a, e] = feld(za, za + tief), za0 = -T / 2 + a, za1 = -T / 2 + e;
    const loecher = drei ? [] : [rechteck(a, B / 2 - bb / 2, e, B / 2 + bb / 2, 2)];
    if (!b.fern) { const [r] = feld(28, 28), n = Math.floor((B - 60) / 14); loecher.push(...reihe(n, r, B / 2 - (n - 1) * 7, 0, 14, (x, y) => rechteck(x - 0.5, y - 4.5, x + 0.5, y + 4.5))); } // perforierte Trennlinie
    b.wanne(oben ? 'Dach' : 'Boden', STOFF, { o: [-B / 2, 0, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.25, kanten: { links: kante, rechts: kante, oben: kante, unten: kante }, ecken: true, loecher, in: q });
    if (oben) for (const x of [-1, 1]) for (const z of [-1, 1]) b.dreh('Verschlussstopfen', 'schwarz', [[15, 1]], [x * (B / 2 - 26), 0, z * (T / 2 - 26)], 'y', { in: q, still: true });
    if (drei) continue;
    if (mitLuefter || o.luft === 'zu') {
      const rand = 9, tp = 1.25;
      b.prisma(mitLuefter ? 'Flanschplatte mit Aktivlüftern' : 'Flanschplatte geschlossen', STOFF, {
        o: [-bb / 2 - rand, -t - tp - 0.1, za0 - rand], u: Z, v: X, t: tp, kontur: rechteck(0, 0, tief + 2 * rand, bb + 2 * rand, 3), blech: true, in: q,
        loecher: mitLuefter ? [-1, 1].flatMap(s => [kreis(tief / 2 + rand, bb / 2 + rand + s * lx, ld - 4), ...[-1, 1].flatMap(p => [-1, 1].map(r => kreis(tief / 2 + rand + p * ld * 0.446, bb / 2 + rand + s * lx + r * ld * 0.446, 4.5)))]) : [],
      });
      if (!b.fern) for (const x of [-190, -65, 65, 190]) for (const z of [za0 - 5, za1 + 5]) b.dreh('Linsenschraube', 'zink', [[7, 0.5]], [x, 0, z], 'y', { in: q, still: true });
      if (mitLuefter) for (const s of [-1, 1]) luefter(b, q, [s * lx, -t - tp - 0.4, (za0 + za1) / 2], 'y', ld, lt, { gitter: 0.78 }); // das Gitter sitzt in der Öffnung der Platte
    } else buerste(b, q, -bb / 2, bb / 2, za0, za1, -t);
  }
}

/** Rückwand mit Schlüssellöchern nach Bohrbild, bei der 3-teiligen Box nur ein Rahmen; dazu Bolzen und Kabelabfangschienen */
function rueckwand(b, { B, H, k, zh, g, o }, rahmen) {
  const h = H - 2 * k - 1, q = b.gruppe('Rückwand', [B / 2, k + 0.5, zh], { dreh: [0, 180, 0], in: g }), [b1, b2] = M('bohrB'), hh = M('bohrH')[o.he] || H - 130, yu = (H - hh) / 2 - k - 0.5, loecher = [];
  if (rahmen) loecher.push(rechteck(28, 14, B - 28, h - 14, 4));
  else for (const s of [-1, 1]) for (const y of [yu, yu + hh]) loecher.push(doppelschluesselloch(B / 2 + s * b1 / 2, y, 14, 7, 14), langloch(B / 2 + s * b2 / 2, y, 12, 9, true));
  const seite = [M('rueckKante'), 10];
  b.wanne(rahmen ? 'Rahmen hinten' : 'Rückwand', STOFF, { b: B, h, t: M('korpus'), r: 1.25, kanten: { links: seite, rechts: seite, ...(rahmen ? {} : { oben: [16], unten: [16] }) }, loecher, in: q });
  if (rahmen) return;
  const schienen = Math.min(o.abfang || 0, H > 400 ? 2 : 1), ys = [H - k - 62, k + 62];
  if (!b.fern) for (const s of [-1, 1]) for (const y of ys) { b.zylinder('Schweißbolzen M6', 'zink', 6, 16, [s * 185, y, zh + 1.5], 'z', { in: g, still: true }); b.dreh('Kunststoffmutter', KLAR, [[16, 6, 6.1]], [s * 185, y, zh + (ys.indexOf(y) < schienen ? 6.1 : 4)], 'z', { in: g, still: true }); }
  for (let i = 0; i < schienen; i++) abfangschiene(b, g, ys[i], zh + 6, i ? -1 : 1);
}
/** Kabelabfangschiene 7110150: Leiste an der Rückwand, davor ein Kamm mit T-förmigen Zähnen für Kabelbinder. auf: Zähne nach oben (1) oder unten (−1) */
function abfangschiene(b, g, y, z, auf) {
  const l = 410, t = 1.25, n = 20, d = l / n, v = auf > 0 ? Y : [0, -1, 0], h = 16;
  profil(b, 'Kabelabfangschiene', 'zink', { o: [-l / 2, y, z], u: v, v: Z, lang: X, laenge: l, punkte: [[-15, 0], [13, 0], [13, 14], [20, 14]].reverse(), t, r: 1.25, loecher: [null, null, [-185, 185].map(x => kreis(l / 2 + x, 13, 7))], in: g });
  const p = [[0, 0], [l, 0]];
  for (let i = n - 1; i >= 0; i--) { const m = (i + 0.5) * d; p.push([m + 4, 3], [m + 4, h - 5], [m + 7.5, h - 5], [m + 7.5, h], [m - 7.5, h], [m - 7.5, h - 5], [m - 4, h - 5], [m - 4, 3]); }
  const kontur = [[0, 0], [l, 0], [l, 3], ...p.slice(2), [0, 3]];
  b.prisma('Kabelabfangkamm', 'zink', { o: [auf > 0 ? -l / 2 : l / 2, y + auf * 20, z + 14 - (auf > 0 ? t : t)], u: auf > 0 ? X : NX, v, t, kontur: vieleck(kontur), blech: true, in: g });
}

/** Seitenwände 0,75, nach vorn ausziehbar: Schlitzreihen oben und unten, hinten das Schlitzfeld für einen Slimline Lüfter */
function seitenwaende(b, { B, H, T, k, zv, zh, g, o }) {
  const rk = M('rueckKante'), w = T - rk - 0.4, h = H - 2 * k - 1, [sb, sl, st] = M('schlitz'), [d0, ys] = M('schlitzLage'), n = Math.round((T - 100) / st), [fd, fy, fb] = M('luefterfeld');
  const drei = o.art === 'dreiteilig' || o.stand === 'stell';
  for (const s of [-1, 1]) {
    // gedrehte Gruppe: links beginnt x an der Hinterkante, rechts an der Vorderkante
    const q = b.gruppe('Seitenwand', s > 0 ? [B / 2, k + 0.5, zv] : [-B / 2, k + 0.5, zv - w], { dreh: [0, s > 0 ? 90 : -90, 0], in: g });
    const x = ab => (s > 0 ? w - (ab - rk - 0.4) : ab - rk - 0.4), y = hoehe => hoehe - k - 0.5, loecher = [];
    if (!b.fern) for (const hoehe of [ys + sl / 2, H - ys - sl / 2]) loecher.push(...reihe(n, x(d0), y(hoehe), s > 0 ? -st : st, 0, (a, c) => langloch(a, c, sl, sb, true)));
    // NT Box: links oben und rechts unten, sonst umgekehrt (dasselbe Blech gedreht)
    const oben = drei ? s > 0 : s < 0, ym = oben ? H - fy : fy;
    if (b.fern) loecher.push(kreis(x(fd), y(ym), 60)); else loecher.push(...luefterfeld(x(fd), y(ym), fb));
    b.wanne('Seitenwand', STOFF, { b: w, h, t: M('wand'), r: 1, kanten: { [s > 0 ? 'links' : 'rechts']: [M('flansch')], [s > 0 ? 'rechts' : 'links']: [10], oben: [12], unten: [12] }, loecher, in: q });
    if ((o.seitluefter || 0) > (s > 0 ? 0 : 1)) luefter(b, g, [s * (B / 2 - M('wand') - 4), ym, zh + fd], s > 0 ? 'x' : '-x', 120, 20);
  }
}
/** Schlitzfeld für einen Lüfter, Umriss 116 × 118: neun Spalten mit 3 oder 5 Schlitzen, dazwischen zehn versetzte Spalten mit 2 oder 4 */
function luefterfeld(x, y, bohr) {
  const l = [], spalte = (dx, n) => l.push(...reihe(n, x + dx, y - (n - 1) * 12, 0, 24, (a, c) => langloch(a, c, 21.5, 3.5, true)));
  for (let i = -4; i <= 4; i++) spalte(i * 12.5, Math.abs(i) === 4 ? 3 : 5);
  for (let i = 0; i < 10; i++) spalte((i - 4.5) * 12.5, i === 0 || i === 9 ? 2 : 4);
  for (const p of [-1, 1]) for (const q of [-1, 1]) l.push(kreis(x + p * bohr / 2, y + q * bohr / 2, 4.5));
  return l;
}

/** Abstand der Vertikalstrebe von der Front: hinter der Umkantung der perforierten Tür und hinter der Kante der offenen Glastür (Lage angenommen) */
const STREBE_VOR = 18;
/** So weit hinter der Vorderkante der Strebe greift die Vorreiberzunge */
const ZUNGE = 3.5;
/** Je Seite: Rahmen aus oberem und unterem Tiefenprofil und hinterem Stiel, vorn die verzinkte Vertikalstrebe */
function seitenrahmen(b, { H, k, zv, zh, g }) {
  const t = M('korpus'), x0 = rahmenX(), [sb, st] = M('strebe'), za = zh + 17, l = zv - STREBE_VOR - st - 1 - za, n = Math.floor((l - 24) / 25), h = 34, yu = k + 1, yo = H - k - 1, ls = yo - yu;
  const raster = (z, y) => (b.fern ? null : reihe(z, 0, y, 25, 0, (a, c) => a).map(a => feldMitte((l - (z - 1) * 25) / 2 + a, y, 9.5, 9.5)));
  for (const s of [-1, 1]) {
    const u = s > 0 ? X : NX, x = s * x0;
    for (const auf of [1, -1]) profil(b, 'Tiefenprofil', STOFF, { o: [x, auf > 0 ? yu : yo, za], u, v: auf > 0 ? Y : [0, -1, 0], lang: Z, laenge: l, punkte: [[14, 0], [0, 0], [0, h]].reverse(), t, r: 1.25, loecher: [raster(n, h - 26), null], in: g });
    const schlitze = b.fern ? null : [20, 40, ls - 2 * h - 40, ls - 2 * h - 20].map(a => langloch(a, 15, 12, 6));
    profil(b, 'Rahmenstiel hinten', STOFF, { o: [x, yu + h, za], u, v: Z, lang: Y, laenge: ls - 2 * h, punkte: [[14, 0], [0, 0], [0, 28]].reverse(), t, r: 1.25, loecher: [schlitze, null], in: g });
    profil(b, 'Vertikalstrebe', 'zink', { // in der Mitte ein Schlitz für die Vorreiberzunge
      o: [x, yu, zv - STREBE_VOR], u, v: NZ, lang: Y, laenge: ls, punkte: [[0, st], [0, 0], [sb, 0], [sb, st]], t, r: 1.25, in: g,
      loecher: b.fern ? null : [[feldMitte(ls / 2, st - ZUNGE - 1.25, 26, 5)], [22, ls / 2, ls - 22].map(a => kreis(a, sb / 2, 5)), [feldMitte(ls / 2, ZUNGE + 1.25, 26, 5)]],
    });
  }
}
/** Lochwinkel 1,5 mit Quadratlochung vorn, einem Fenster je HE an der Seite und Langlöchern an den Enden */
function ntLochwinkel(b, g, { s, y, l, u, n, z, blick = 1, br = M('winkel')[0], tiefe = M('winkel')[1] }) {
  const q = N.lochbreite / 2 - HALB, fenster = Array.from({ length: n }, (_, i) => feldMitte(u + (i + 0.5) * N.he, tiefe * 0.46, 11, 8));
  if (u > 18 && tiefe > 20) fenster.push(langloch(u / 2, tiefe * 0.46, 14, 6.5, true), langloch(l - u / 2, tiefe * 0.46, 14, 6.5, true));
  profil(b, '19-Zoll-Lochwinkel', 'zink', { o: [0, y, z], u: s > 0 ? X : NX, v: blick > 0 ? NZ : Z, lang: Y, laenge: l, t: M('profil'), r: 1.5, punkte: [[HALB, 0], [HALB + br, 0], [HALB + br, tiefe]], loecher: [lochung(n, q, u), b.fern ? null : fenster], in: g });
  if (!b.fern) b.schild('HE-Skala', `he|${n}`, blick > 0 ? { o: [s < 0 ? -HALB - 17.5 : HALB + 13, y + u, z + 0.05], b: 5, h: n * N.he, in: g } : { o: [s < 0 ? -HALB - 12.5 : HALB + 18, y + u, z - 0.05], u: NX, b: 5, h: n * N.he, in: g });
}
/** 19-Zoll-Ebene 55 hinter der Front, auf Wunsch eine zweite dahinter. Rückgabe: Lage für Einbauten */
function lochwinkelEbenen(b, { H, T, k, zv, g, o }) {
  const n = o.he, y = k + 2, l = H - 2 * k - 4, u = (l - n * N.he) / 2, z = zv - M('nutzT'), abstand = o.ebene2 ? Math.min(347, T - 170) : 0;
  for (const [ze, blick] of abstand ? [[z, 1], [z - abstand, -1]] : [[z, 1]]) for (const s of [-1, 1]) ntLochwinkel(b, g, { s, y, l, u, n, z: ze, blick });
  return { x: 0, y: y + u, zv: z, zh: z - abstand, n, gruppe: g };
}

/* ---------- Türen ---------- */
/** Klemmscharnier der Glastür: U-förmiges Klemmstück mit Endkappe, Klemmschraube und Drehstift (Produktfoto NT Boxen). y = Glaskante, s = Richtung nach außen, Bandseite bei x = 0 */
function klemmscharnier(b, d, { y, s, za, t, ax, az }) {
  const [bw, bh] = M('band'), kappe = M('bandKappe'), steg = 0.9, spanne = (a, c) => [Math.min(y + s * a, y + s * c), Math.max(y + s * a, y + s * c)];
  for (const [name, x0, x1, vor] of b.fern ? [['Klemmscharnier', -bw, 0, 0]] : [['Klemmscharnier', -bw + kappe, 0, 0], ['Klemmscharnier Endkappe', -bw, -bw + kappe, 0.5]]) {
    const [y0, y1] = spanne(-bh - vor, steg + vor / 2), rand = { r: vor ? 0.4 : 1, achse: 'z', in: d };
    b.kasten(name, 'schwarz', x0, x1, y0, y1, za + 0.05, za + 3 + vor, rand);
    b.kasten(name, 'schwarz', x0, x1, y0, y1, za - t - 7 - vor, za - t - 0.05, rand);
    b.kasten(name, 'schwarz', x0, x1, ...spanne(0.05, steg + vor / 2), za - t - 0.05, za + 0.05, { in: d, still: true });
  }
  if (b.fern) return;
  const achse = s > 0 ? 'y' : '-y', oben = y + s * steg;
  b.dreh('Klemmschraube', 'schwarz', [[4.6, 0.5], [3.4, 0.5]], [-bw + 6.5, oben, az], achse, { in: d, still: true });
  b.dreh('Klemmschraube', 'schwarz', [[4.6, 0.5], [3.4, 0.5]], [-18, oben, az], achse, { in: d, still: true });
  b.dreh('Drehstift', 'stahl', [[9, 0.4], [5, 1]], [-ax, oben, az], achse, { in: d, still: true });
}
/** Rahmenlose Glastür zwischen den Seitenflanschen, Band rechts: Klemmscharniere oben und unten, Schloss links auf halber Höhe. Drehachse ist der Stift der Scharniere */
function glastuer(b, g, { B, H, k, zv, schloss, schild = 'hell', name = 'Tür' }) {
  const [rand, spalt] = M('tuerRand'), w = B - 2 * rand, h = H - 2 * k - 2 * spalt, t = M('glas'), za = 2, xs = M('schloss') - rand, ym = h / 2, [ax, az] = [M('bandStift'), za - t - 3.5];
  const dreh = b.gruppe(name, [B / 2 - rand - ax, k + spalt, zv - 0.5 - za + az], { in: g, bewegung: { art: 'tuer', id: 'tuer', name, winkel: -96 } }), d = b.gruppe('Türblatt', [ax, 0, -az], { in: dreh });
  b.kasten('Glastür ESG 4 mm', 'glas', -w, 0, 0, h, za - t, za, { r: 4, achse: 'z', loecher: [kreis(xs, ym, 22)], in: d });
  for (const s of [1, -1]) {
    klemmscharnier(b, d, { y: s > 0 ? h : 0, s, za, t, ax, az });
    // Lagerblech am Korpus, der Stift steht darin
    const l = b.gruppe('Lagerblech', [B / 2 - rand, s > 0 ? H - k : k, zv - 0.5 - za], { in: g });
    b.kasten('Lagerblech', 'schwarz', -21, 4, Math.min(0, -s * 1), Math.max(0, -s * 1), az - 6, za + 1, { r: 1.5, achse: 'y', in: l, still: true });
  }
  // Klare Türpuffer am Korpus auf der Schlossseite
  const [px, py] = M('puffer');
  for (const y of [py, H - py]) b.dreh('Türpuffer', KLAR, [[11, 1.6], [8, 1.6]], [-B / 2 + px, y, zv - 8], 'z', { in: g, still: true });
  verschluss(b, d, -w + xs, ym, za, { schloss, schild, s: -1, innen: za - t, zunge: STREBE_VOR + ZUNGE - 0.5 - t });
}
/** Perforierte Tür des Mini Racks, Band links wie im Katalogbild: Quadratlochung 6 im Raster 8, 52 × 93 Löcher */
function lochtuer(b, g, { B, H, k, zv, schloss, schild = 'schwarz' }) {
  const [rs, ru] = M('miniTuer'), w = B - rs - M('tuerRand')[0], h = H - 2 * ru, t = M('korpus'), [loch, teilung, nx, ny] = M('miniLoch'), [fx, fy] = M('miniFeld');
  const d = b.gruppe('Tür', [-B / 2 + rs, ru, zv - 0.5], { in: g, bewegung: { art: 'tuer', id: 'tuer', name: 'Tür', winkel: 110 } }), xs = w - (M('schloss') - M('tuerRand')[0]), ym = h / 2, kante = [16, 10];
  const x0 = fx - rs, y0 = fy - ru, bf = (nx - 1) * teilung + loch, hf = (ny - 1) * teilung + loch, steg = teilung - loch, fenster = rechteck(x0, y0, x0 + bf, y0 + hf);
  const gem = { b: w, h, t, r: 1.25, kanten: { links: kante, rechts: kante, oben: kante, unten: kante }, ecken: true, in: d };
  if (b.fern) b.wanne('Fronttür perforiert', STOFF, { ...gem, loecher: [kreis(xs, ym, 22)], feld: { form: 'sechseck', loch, teilung, x: x0 + bf / 2, y: y0 + hf / 2, b: bf, h: hf } });
  else {
    // Die Stege zwischen den Löchern entstehen als Stäbe (wenige Flächen), der Zuschnitt bekommt die einzelnen Löcher
    const teil = b.wanne('Fronttür perforiert', STOFF, { ...gem, loecher: [kreis(xs, ym, 22), fenster] }), stab = (a, c, e, f) => ({ o: [0, 0, -t], u: X, v: Y, t, kontur: rechteck(a, c, e, f), loecher: [], feld: null });
    for (let i = 1; i < nx; i++) teil.prismen.push(stab(x0 + i * teilung - steg, y0, x0 + i * teilung, y0 + hf));
    for (let i = 1; i < ny; i++) teil.prismen.push(stab(x0, y0 + i * teilung - steg, x0 + bf, y0 + i * teilung));
    teil.abw.loecher = [umkehren(kreis(xs, ym, 22)), ...Array.from({ length: nx * ny }, (_, i) => { const a = x0 + (i % nx) * teilung, c = y0 + Math.floor(i / nx) * teilung; return umkehren(rechteck(a, c, a + loch, c + loch)); })];
  }
  for (const y of [22, h - 62]) b.kasten('Scharnier', 'zink', 2, 14, y, y + 40, -14, -t, { r: 2, achse: 'y', in: d });
  verschluss(b, d, xs, ym, 0, { schloss, schild, s: 1, innen: -t, zunge: STREBE_VOR + ZUNGE - 0.5 - t });
}
/** Vorreiber mit Schließung EK333 oder Griff für Profilhalbzylinder (7100010). z: Außenfläche der Tür, innen: Innenfläche, s: Richtung zur Türkante */
function verschluss(b, d, x, y, z, { schloss, schild, s, innen, zunge = 9.5 }) { // zunge: Abstand der Vorreiberzunge von der Innenfläche der Tür
  if (schloss === 'griff') {
    b.kasten('Griff für Profilhalbzylinder', 'schwarz', x - 17, x + 17, y - 47, y + 17, z, z + 33, { r: 7, achse: 'z', loecher: [schluesselloch(17, 45, 17, 10.4, 28, true)], in: d });
    b.prisma('Griffgrund', 'matt', { o: [x, y - 2, z + 0.1], t: 6, kontur: schluesselloch(0, 0, 16.8, 10.2, 27.9, true), in: d, still: true });
  } else {
    const [bw, bh, o] = schild === 'schwarz' ? M('schild') : [22, 31, 16];
    b.kasten('Schild am Schloss', schild === 'schwarz' ? 'schwarz' : 'kunststoff:#D9DCDB', x - bw / 2, x + bw / 2, y + o - bh, y + o, z + 0.05, z + 1.2, { r: 1.5, achse: 'z', in: d });
    b.dreh('Vorreiber mit Schließung EK333', 'schwarz', [[27, 7], [25, 2], [22, 2]], [x, y, z + 1.2], 'z', { in: d });
    b.dreh('Schließzylinder', 'chrom', [[13, 0.6]], [x, y, z + 12.2], 'z', { in: d, still: true });
    b.kasten('Schlüsselkanal', 'schwarz', x - 0.7, x + 0.7, y - 4, y + 4, z + 12.8, z + 12.86, { achse: 'z', in: d, still: true });
  }
  b.zylinder('Schlosskörper', 'zink', 20, zunge, [x, y, innen - zunge], 'z', { in: d, still: true });
  const [x0, x1] = sortiert(x - s * 8, x + s * 34);
  b.kasten('Vorreiberzunge', 'zink', x0, x1, y - 9, y + 9, innen - zunge - 2.5, innen - zunge, { r: 4, achse: 'z', in: d });
}

/* ---------- 3-teilige Box ---------- */
/** Wandteil 150 tief: hängt an der Wand, trägt Band und Schloss des Mittelteils, oben und unten die Kabeleinführung */
function wandteil(b, g, { B, H, W, zv, he }) {
  const q = b.gruppe('Wandteil', [B / 2, 0, zv - W], { dreh: [0, 180, 0], in: g }), [b1, b2] = M('bohrB'), hh = M('bohrH')[he] || H - 130, yu = (H - hh) / 2, t = M('korpus'), [bb, bt] = M('buerste'), loecher = [];
  for (const s of [-1, 1]) for (const y of [yu, yu + hh]) loecher.push(doppelschluesselloch(B / 2 + s * b1 / 2, y, 14, 7, 14), langloch(B / 2 + s * b2 / 2, y, 12, 9, true));
  const tief = [W - 1.5, 12], auge = [[rechteck(B / 2 - bb / 2, 60, B / 2 + bb / 2, 60 + bt, 2)]];
  b.wanne('Wandteil', STOFF, { b: B, h: H, t, r: 1.25, kanten: { links: tief, rechts: tief, oben: tief, unten: tief }, ecken: true, loecher, kantLoecher: { oben: auge, unten: auge }, in: q });
  // Rahmenblech vorn mit abgeschrägten Ecken
  const [a, c] = [26, 110], x1 = B - a, y1 = H - a, eck = Math.min(c, H / 3.2);
  b.prisma('Rahmenblech', STOFF, { o: [-B / 2, 0, zv - 5], t, kontur: rechteck(3, 3, B - 3, H - 3, 2), loecher: [vieleck([[a + eck, a], [x1 - eck, a], [x1, a + eck], [x1, y1 - eck], [x1 - eck, y1], [a + eck, y1], [a, y1 - eck], [a, a + eck]])], blech: true, in: g });
  for (const y of [H - t, t + 7]) buerste(b, g, -bb / 2, bb / 2, zv - W + 60, zv - W + 60 + bt, y);
  b.dreh('Doppelbartschloss', 'chrom', [[24, 2], [20, 3], [9, 0.5]], [-B / 2, H / 2, zv - W + 50], '-x', { in: g });
  for (const y of [55, H - 95]) b.zylinder('Scharnier', 'zink', 7, 40, [B / 2 + 3.5, y, zv - 0.75], 'y', { in: g }); // Drehachse außen an der Ecke, sonst stößt der Korpus beim Schwenken an
}

/* ---------- NT Box Slimline ---------- */
/** Gehäuse H 600, T 600, B 245 (4 HE) oder 350 (6 HE). Die rechte Seite hängt an der Wand; links schließt eine abnehmbare Winkeltür
    die Seite und die Rückseite. Die Geräte stehen senkrecht in zwei waagerechten Lochwinkeln */
export function slimline(b, o) {
  const he = +o.he, B = M('slim')[he], H = 600, T = 600, t = M('korpus'), k = M('dachkante'), g = b.gruppe('NT Box Slimline', [0, 0, 0]), kante = [k, 12];
  const [bb, bt] = M('slimBuerste'), xb = B / 2 - 30 - bb / 2, za = 30, h = H - 2 * k - 1, y = k + 0.5;
  for (const oben of [true, false]) {
    const q = b.gruppe(oben ? 'Dach' : 'Boden', [0, oben ? H : 0, 0], { dreh: [oben ? 0 : 180, 0, 0], in: g }), a = oben ? za : T - za - bt, n = Math.floor((B - 40) / 14);
    const loecher = [rechteck(a, B / 2 + xb - bb / 2, a + bt, B / 2 + xb + bb / 2, 2)];
    if (!b.fern) { const l = Math.floor((T - 220) / 14); loecher.push(...reihe(l, oben ? 100 : T - 100 - (l - 1) * 14, B - 34, 14, 0, (p, r) => rechteck(p - 4.5, r - 0.5, p + 4.5, r + 0.5))); void n; }
    b.wanne(oben ? 'Dach' : 'Boden', STOFF, { o: [-B / 2, 0, -T / 2], u: Z, v: X, b: T, h: B, t, r: 1.25, kanten: { links: kante, rechts: kante, oben: kante, unten: kante }, ecken: true, loecher, in: q });
    const z0 = -T / 2 + a; buerste(b, q, xb - bb / 2, xb + bb / 2, z0, z0 + bt, -t);
  }
  // Montageseite rechts: vier Schlüssellöcher, hinten ein breiter Flansch mit 25-mm-Quadratlochung und Schlitz für den Riegel
  const [lz, ly] = M('slimLoch'), wand = b.gruppe('Montageseite', [B / 2, y, T / 2], { dreh: [0, 90, 0], in: g }), nq = Math.floor((h - 60) / 25), fl = 40;
  b.wanne('Montageseite', STOFF, {
    b: T - t - 0.8, h, t, r: 1.25, kanten: { links: [M('flansch')], rechts: [fl], oben: [12], unten: [12] }, in: wand,
    loecher: [T / 2 - lz / 2, T / 2 + lz / 2].flatMap(a => [h / 2 - ly / 2, h / 2 + ly / 2].map(c => schluesselloch(a, c, 14, 7, 14, false))),
    kantLoecher: { rechts: [[...(b.fern ? [] : reihe(nq, h / 2 - (nq - 1) * 12.5, 27, 25, 0, (a, c) => feldMitte(a, c, 9.5, 9.5))), langloch(h / 2, 12, 46, 3)]] },
  });
  // Links vorn ein festes Stück, dahinter die Winkeltür
  const fest = Math.round(T * M('slimTuer')), q = b.gruppe('Seitenstück', [-B / 2, y, T / 2 - fest], { dreh: [0, -90, 0], in: g });
  b.wanne('Seitenstück', STOFF, { b: fest, h, t, r: 1.25, kanten: { rechts: [M('flansch')], links: [16], oben: [12], unten: [12] }, in: q });
  winkeltuer(b, g, { B, T, h, y, fest, o });

  // Waagerechte 19-Zoll-Winkel oben und unten: Gruppe um 90° gedreht, 1 HE liegt links
  const n = he * N.he, ebene = b.gruppe('19-Zoll-Ebene senkrecht', [0, H / 2, T / 2 - M('slimEbene')], { dreh: [0, 0, -90], in: g }), l = B - 34, br = H / 2 - k - HALB - 2;
  for (const s of [-1, 1]) ntLochwinkel(b, ebene, { s, y: -l / 2, l, u: (l - n) / 2, n: he, z: 0, br, tiefe: 16 });
  abfangwinkel(b, g, { x: B / 2 - fl + 4, y: H - k - 74, z: -T / 2 + 6 });
  if (o.tuer !== 'ohne') glastuer(b, g, { B, H, k, zv: T / 2, schloss: 'vorreiber', schild: 'schwarz', name: 'Glastür' });
  b.masse = { breite: B, hoehe: H, tiefe: T };
  b.innen = { b: B / 2 + 1, t: T / 2 + 2, y0: 0, y1: H + 1, vorn: o.tuer === 'ohne' ? 1 : 0.85, hinten: 0, seiten: 0.06, boden: 0, tueren: o.tuer === 'ohne' ? {} : { tuer: 'vorn' } };
  return { g, C: B, F: T, A: H, D: B - 30, G: T, BH: H - 2 * k, p: k, y0: 0, oben: H, stoff: STOFF, ebenen: [{ x: 0, y: -n / 2, zv: 0, zh: 0, n: he, gruppe: ebene }] };
}
/** Winkeltür: hinteres Stück der linken Seite und Rückseite in einem Teil, Band an der senkrechten Fuge, Schloss hinten neben der Wandseite */
function winkeltuer(b, g, { B, T, h, y, fest, o }) {
  const t = M('korpus'), zf = T / 2 - fest - 1, w = T - fest - 1, bh = B - 3, [sl, sb, st, n] = M('slimSchlitz');
  const d = b.gruppe('Winkeltür', [-B / 2, y, zf], { in: g, bewegung: { art: 'tuer', id: 'winkel', name: 'Winkeltür', winkel: -110 } });
  const seite = b.gruppe('Seite', [0, 0, -w], { dreh: [0, -90, 0], in: d }), hinten = b.gruppe('Rückseite', [bh, 0, -w], { dreh: [0, 180, 0], in: d });
  // Die Ecke ist gekantet: das Seitenblech trägt die Biegung, die Rückseite schließt stumpf an
  const loch = b.fern ? [] : reihe(n, bh - 36, h / 2 - (n - 1) * st / 2, 0, st, (a, c) => langloch(a, c, sl, sb)), xs = 48, ym = h / 2; // Schloss neben dem 40 mm breiten Flansch der Montageseite, die Zunge greift dahinter
  b.wanne('Winkeltür Seite', STOFF, { b: w, h, t, r: 1.25, kanten: { links: [10], rechts: [16], oben: [14], unten: [14] }, in: seite });
  b.wanne('Winkeltür Rückseite', STOFF, { b: bh - 16.6, h, t, r: 1.25, loecher: [kreis(xs, ym, 22), ...loch], in: hinten }); // glatt neben der Fuge, sie liegt auf dem Flansch der Montageseite
  for (const yy of [0, h - t]) b.kasten('Winkeltür Rückseite', STOFF, 44, bh - 18, yy, yy + t, -t - 12.6, -t, { in: hinten });
  verschluss(b, hinten, xs, ym, 0, { schloss: 'vorreiber', schild: 'schwarz', s: -1, innen: -t });
  for (const yy of [40, h - 70]) b.zylinder('Scharnierstift', 'zink', 7, 30, [5, yy, -5], 'y', { in: d, still: true });
  if (o.luefter) luefter(b, d, [66, h * 0.72, -w + t + 4], '-z', 120, 20);
  if (!b.fern) b.rohr('Erdungsleitung', 'kabel:#8DB62A', 3.6, [[30, 40, -4 - t], [40, 26, -40], [60, 22, -80], [30, 30, -110], [6, 40, -120]], { ecke: 14, in: d, still: true });
}
/** Kleiner Kabelabfangwinkel mit Kamm hinten oben an der Montageseite */
function abfangwinkel(b, g, { x, y, z }) {
  const l = 98, h = 30, n = 9, schlitze = reihe(n, 14, 12, 8, 0, (a, c) => langloch(a, c, 12, 4, true));
  b.prisma('Kabelabfangwinkel', STOFF, { o: [x - l, y, z], t: 1.25, kontur: rechteck(0, 0, l, h, 5), loecher: [...schlitze, kreis(l - 6, 8, 5), kreis(l - 6, 22, 5)], blech: true, in: g });
}
