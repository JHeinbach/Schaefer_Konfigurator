/* =====================================================================
   OCP Rack nach Open Rack V3 (Rahmenbauart Meta V3): Rahmen, Stromschiene, Schienen, Einbauten, Flüssigkeitskühlung
   ---------------------------------------------------------------------
   Maße: masse.js, Gruppe ocp. Tiefe d zählt ab der Vorderfläche nach hinten, Breite a ab der Rackmitte nach außen.
   Aufbau einer Seite (Querschnitt von vorn nach hinten): Vorderpfosten · Kabelfeld mit Schlitzgruppen · vorderes Seitenblech mit
   Rastkante der Einschübe (Datum A) · offenes Feld · hinteres Seitenblech; innen vorn und hinten je ein Hutprofil mit Lochung im OU-Raster.
   Inhalt: rahmen, tueren, reduktion (19 Zoll), stromschiene, querstrebe, auflageschienen · ocpIn(b, ziel, w) · ocpBauen(w)
   ===================================================================== */
import { Bau, X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, vieleck } from './kern.js';
import { mass, N } from './masse.js';
import { tuer, tuerLage } from './is1.js';
import { backCooler } from './kuehler.js';
import { inRackDlc, manifold, schlauch } from './fluessig.js';
import { OCP_TECHNIK, belegungOcp, felderOcp, geraet21, einschub, lage, MISCH_HE, MISCH_OU } from './technik-ocp.js';

const M = n => mass('ocp', n), OU = M('ou'), [BREITE, HOEHE, TIEFE] = M('mass'), BASIS = M('basis'), FUSS = M('fuss'), A = BREITE / 2, INNEN = M('innen') / 2, [T2, T15] = M('blech');
const VORN = TIEFE / 2, zu = d => VORN - d, zA = zu(M('datum'));
/** Unterkante einer OpenU über dem Boden */
export const ouY = he => BASIS + M('ou1') + OU * (he - 1);
export const OCP_MASSE = { breite: BREITE, hoehe: HOEHE, tiefe: TIEFE };
/** Tiefe der Türen vor und hinter dem Rahmen */
export const OCP_TUER = 26;

/** Senkrechtes Kantprofil einer Seite (s = 1 rechts, −1 links). punkte: [d, a], Material links der Laufrichtung; loecher[i]: x = Höhe ab y0, y = Abstand vom Schenkelanfang */
function staender(b, g, name, stoff, { s, y0, y1, punkte, t = T2, r = 1.5, loecher = [], enden = [], felder }) {
  const l = y1 - y0, o = [0, y0, VORN];
  if (s < 0) return b.kant(name, stoff, { o, u: NZ, v: NX, laenge: l, punkte, t, r, loecher, enden, felder, in: g });
  const n = punkte.length - 1, laenge = i => Math.hypot(punkte[i + 1][0] - punkte[i][0], punkte[i + 1][1] - punkte[i][1]), um = i => (loecher[i] || []).map(k => k.map(p => ({ x: p.x, y: laenge(i) - p.y, b: -p.b })));
  return b.kant(name, stoff, { o, u: X, v: NZ, laenge: l, punkte: punkte.map(([d, a]) => [a, d]).reverse(), t, r, loecher: Array.from({ length: n }, (_, i) => um(n - 1 - i)), enden: Array.from({ length: n }, (_, i) => enden[n - 1 - i]), in: g });
}

/* ---------- Rahmen ---------- */
/** Schlitzgruppen im Kabelfeld; x = Abstand von der Vorderkante des Felds, y = Höhe im Blech ab yu */
function schlitze(yu, h) {
  const l = [], unten = FUSS - yu, ok = (y, m) => y - m > 12 && y + m < h - 12, x4 = [36, 49, 76, 90];
  for (const o of M('schlitzA')) { const y = o - 21 + unten; if (ok(y, 21)) for (const x of x4) l.push(langloch(x, y, 42, 7, true)); }
  for (const o of M('schlitzB')) { const y = o - 31 + unten; if (!ok(y, 31)) continue; for (const x of [39, 87]) for (const q of [-16, 16]) l.push(langloch(x, y + q, 24, 7, true)); for (const q of [-26, 0]) l.push(langloch(63, y + q, 22, 6)); }
  return l;
}
/** Lochung im OU-Raster für ein Innenprofil: x = Höhe ab yu, y = Lage im Steg */
function ouLoecher(yu, l, breit) {
  const [lb, lh, m1, m2, rund, spalt] = M('lochOu'), aus = [];
  for (let i = 1; i <= M('anzahl'); i++) {
    const y = ouY(i) - yu; if (y + 42 > l) break;
    aus.push(feldMitte(y + m1, breit / 2 - spalt / 2, lh, lb, 1.5), feldMitte(y + m2, breit / 2 + spalt / 2, lh, lb, 1.5), kreis(y + m1, breit / 2, rund), kreis(y + m2, breit / 2, rund));
  }
  return aus;
}
function rahmen(b, ziel, w, stoff) {
  const g = b.gruppe('Rahmen', [0, 0, 0], { in: ziel }), yb = BASIS + 0.5, yo = HOEHE - 12.5, l = yo - yb, fern = b.fern;
  const [p1, p2, lippe] = M('pfosten'), [f0, f1] = M('feld'), [v0, v1] = M('blechV'), [h0, h1] = M('blechH'), [hut0, hut1, hut2, hut3] = M('hut'), kopf = M('kopf'), dA = M('datum'), seite = M('lochSeite');
  const seitenLoch = (von, bis) => (fern ? [] : [...seite.m8[0].flatMap(d => seite.m8[1].map(y => [d, y, 9])), ...seite.klein[0].flatMap(d => seite.klein[1].map(y => [d, y, 5]))].filter(([d]) => d > von && d < bis).map(([d, y, q]) => [d - von, y + BASIS - yb, q]));
  for (const s of [-1, 1]) {
    // Vorderpfosten: Front mit M8-Gewinden, Außenlippe, Lasche hinter dem Kabelfeld
    const vorn = fern ? [] : M('lochVorn').map(y => kreis(y + BASIS - yb, 14, 9)).filter(k => k[0].x < HOEHE - kopf - yb - 10);
    staender(b, g, 'Vorderpfosten', stoff, { s, y0: yb, y1: HOEHE - kopf - 0.5, punkte: [[lippe, A], [0, A], [0, INNEN], [p1, INNEN], [p1, A - 8], [p2, A - 8]], loecher: [null, vorn] });
    // Kabelfeld: 4 mm zurückgesetzt, darüber die Eckblende
    const yk = yb + 2, hk = HOEHE - 62 - yk, bk = f1 - f0 - 1;
    b.wanne('Seitliches Kabelfeld', stoff, { o: [s * (A - 4), yk, s > 0 ? zu(f0) : zu(f1 - 1)], u: s > 0 ? NZ : Z, v: Y, b: bk, h: hk, t: T15, r: 1.5, kanten: { [s > 0 ? 'rechts' : 'links']: [14] }, loecher: (fern ? [] : schlitze(yk, hk)).map(k => (s > 0 ? k : k.map(p => ({ ...p, x: bk - p.x, b: -p.b })))), in: g });
    b.wanne('Eckblende', stoff, { o: [s * A, HOEHE - 61.5, s > 0 ? zu(lippe + 1) : zu(v0 - 1)], u: s > 0 ? NZ : Z, v: Y, b: v0 - lippe - 2, h: 49, t: T2, r: 1.5, kanten: { unten: [12] }, in: g });
    // Seitenblech vorn: innen die Rastkante der Einschübe (Datum A), hinten umgekantet
    const lv = seitenLoch(v0, v1).map(([d, y, q]) => kreis(y, v1 - v0 - d, q));
    staender(b, g, 'Seitenblech vorn', stoff, { s, y0: yb, y1: yo, punkte: [[v1 - 18, A - 25], [v1, A - 25], [v1, A], [v0, A], [v0, INNEN], [dA, INNEN]], loecher: [null, null, lv] });
    const hinten = fern ? [] : M('lochHinten').map(y => kreis(y + BASIS - yb, 14, 9)).filter(k => k[0].x < HOEHE - kopf - 0.5 - yb - 10), lh = seitenLoch(h0, h1).map(([d, y, q]) => kreis(y, h1 - h0 - d, q));
    staender(b, g, 'Seitenblech hinten', stoff, { s, y0: yb, y1: yo, enden: [[0, HOEHE - kopf - 0.5 - yb], [0, HOEHE - kopf - 0.5 - yb]] /* oben ausgeklinkt für die Kante des Dachs */, punkte: [[h1 - 28, INNEN], [h1, INNEN], [h1, A], [h0, A], [h0, A - 25], [h0 + 18, A - 25]], loecher: [null, hinten, lh] });
    // Innenprofile mit Lochung im OU-Raster
    for (const [d0, d1] of [[hut0, hut1], [hut2, hut3]]) staender(b, g, 'Innenprofil 21 Zoll', stoff, { s, y0: yb, y1: yo, punkte: [[d0 - 18, A - 4.2], [d0, A - 4.2], [d0, INNEN], [d1, INNEN], [d1, A - 4.2], [d1 + 18, A - 4.2]], loecher: [null, null, fern ? null : ouLoecher(yb, l, d1 - d0)] });
    // Träger oben im offenen Feld, auf Wunsch geschlossen
    const zf = [zu(h0 - 1), zu(v1 + 1)], feld = (name, y0, hh, k, rest) => b.wanne(name, stoff, { o: [s * A, y0, s > 0 ? zf[1] : zf[0]], u: s > 0 ? NZ : Z, v: Y, b: zf[1] - zf[0], h: hh, t: T15, r: 1.5, kanten: k, in: g, ...rest });
    feld('Seitenträger oben', HOEHE - 62, 49.5, { oben: [22], unten: [22, 10] });
    if (w.seiten === 'ja') feld('Seitenwand', yb + 1, HOEHE - 62 - yb - 2, { links: [12], rechts: [12], oben: [12], unten: [12] });
  }
  // Bodenrahmen und Dach als gekantete Bleche; Öffnungen nach der Norm
  const loch = (x0, x1, a) => rechteck(x0, A - a, x1, A + a, 12);
  b.wanne('Bodenrahmen', stoff, { o: [-A, BASIS, -VORN], u: Z, v: X, b: TIEFE, h: BREITE, t: T2, r: 2, kanten: { links: [BASIS - FUSS, 18], rechts: [BASIS - FUSS, 18], unten: [BASIS - FUSS, 18], oben: [BASIS - FUSS, 18] }, loecher: [loch(110, 330, 190), loch(380, 660, 190), loch(710, 930, 190)], kantLoecher: fern ? {} : { rechts: [[200, 400].map(x => kreis(x, 25, 13))], links: [[40, 300, 560].map(x => kreis(x, 25, 13))] }, in: g });
  dach(b, g, stoff);
  // Stellfüße und Rollen
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.dreh('Stellfuß', 'zink', [[50, 9], [30, 5], [16, FUSS - 14]], [sx * (A - 42), 0, sz * (VORN - 42)], 'y', { in: g });
    if (!fern) { for (const q of [-14, 14]) b.zylinder('Rolle', 'gummi', 40, 18, [sx * (A - 110) + q - 9, 21, sz * (VORN - 110)], 'x', { in: g }); b.kasten('Rollengabel', 'zink', sx * (A - 110) - 4, sx * (A - 110) + 4, 20, FUSS, sz * (VORN - 110) - 16, sz * (VORN - 110) + 16, { in: g }); }
  }
  return g;
}
function dach(b, g, stoff) {
  const { rund: [dr, tr, xr], eckig } = M('dach'), fern = b.fern, kopf = M('kopf'), aus = [];
  // Kabelausschnitte hinten: vorn schmal am Rand, hinten breit; q = Abstand vom Rand, d = Tiefe
  const [et, eb] = eckig, d0 = 943.7, form = [[d0 + 28, 4], [d0 + et, 4], [d0 + et, 32.8], [d0 + 60.1, 32.8], [d0 + 54.5, 38.4], [d0 + 54.5, 4 + eb], [d0, 4 + eb], [d0, 48.6], [d0 + 28, 20.6]];
  const q = s => vieleck(form.map(([d, a]) => [TIEFE - d, s > 0 ? BREITE - a - 6 : a + 6]));
  aus.push(q(1), q(-1), ...[-1, 1].map(s => kreis(TIEFE - tr, A + s * xr, dr)));
  if (!fern) for (const s of [-1, 1]) for (const d of [215, 262, 330, 850, 905]) aus.push(rechteck(TIEFE - d - 34, s > 0 ? BREITE - 8 : 5, TIEFE - d, s > 0 ? BREITE - 5 : 8));
  b.wanne('Dach', stoff, { o: [-A, HOEHE, -VORN], u: Z, v: X, b: TIEFE, h: BREITE, t: T2, r: 2, kanten: { links: [kopf, 20], rechts: [kopf, 20], unten: [12], oben: [12] }, loecher: aus, in: g });
  for (const s of [-1, 1]) {
    // Einsätze: vorn Kunststoffring mit Deckel, hinten Bürste
    b.dreh('Kabeltülle rund', 'schwarz', [[dr - 1, 5, dr - 9], [dr + 14, 2.4, dr - 9]], [s * xr, HOEHE - 5, zu(tr)], 'y', { in: g });
    if (!fern) b.zylinder('Deckel', 'matt', dr - 9.5, 2, [s * xr, HOEHE - 1, zu(tr)], 'y', { in: g });
    b.kasten('Bürste', 'buerste', s > 0 ? 184 : -289, s > 0 ? 289 : -184, HOEHE - 9, HOEHE - 4, zu(d0 + et - 1), zu(d0 + 1), { in: g });
    if (!fern) b.kasten('Bürstenleiste', 'alu', s > 0 ? 180 : -290, s > 0 ? 290 : -180, HOEHE - 3.9, HOEHE - 2.4, zu(d0 + 58), zu(d0 + 52), { in: g });
  }
}
/** Gelochte Türen, 26 mm vor dem Rahmen (Bauart wie IS-1); hinten auch als Kühltür */
function tueren(b, ziel, w, stoff, rueck) {
  const y0 = FUSS + 1, h = HOEHE - y0, l = tuerLage(h, 1, h - 1);
  for (const [seite, an] of [[1, w.tuer === 'beide'], [-1, w.tuer !== 'ohne' && !rueck]]) {
    if (!an) continue;
    const g = seite > 0 ? ziel : b.gruppe('Rückseite', [0, 0, 0], { dreh: [0, 180, 0], in: ziel });
    tuer(b, { g, lack: stoff }, { id: seite > 0 ? 'v' : 'h', name: seite > 0 ? 'Fronttür' : 'Rücktür', art: 'loch', x0: -A + 1, w: BREITE - 2, y0: y0 + l.u, h: l.h, z: VORN + OCP_TUER, band: 'rechts', griffY: l.griffY, scharnierY: l.scharnierY, schliessY: l.schliessY });
  }
}

/* ---------- Einbauten des Racks ---------- */
/** 19-Zoll-Ebenen zwischen den Innenprofilen: Lochwinkel vorn und hinten, n Höheneinheiten ab y */
function reduktion(b, ziel, { y, n, zv, zh }) {
  const g = b.gruppe('19-Zoll-Ebenen', [0, 0, 0], { in: ziel }), l = n * N.he + 8, a0 = N.oeffnung / 2, br = INNEN - 3 - a0;
  const loch = reihe(n, 4, 0, N.he, 0, x => [N.loch1, N.loch1 + N.loch2, N.loch1 + 2 * N.loch2].map(q => feldMitte(x + q, N.lochbreite / 2 - a0, N.vierkant, N.vierkant))).flat();
  for (const s of [-1, 1]) for (const [z, blick] of [[zv, 1], [zh, -1]]) {
    // Querschnitt: Vorderschenkel mit Vierkantlochung, Seitenschenkel am Innenprofil
    const d = VORN - z, tief = blick > 0 ? 96 : -45, pk = blick > 0 ? [[d + tief, INNEN - 5], [d, INNEN - 5], [d, a0]] : [[d, a0], [d, INNEN - 5], [d + tief, INNEN - 5]];
    staender(b, g, '19-Zoll-Lochwinkel', 'zink', { s, y0: y - 4, y1: y - 4 + l, punkte: pk, loecher: b.fern ? [] : blick > 0 ? [null, loch.map(k => k.map(p => ({ ...p, y: br - 2 - p.y, b: -p.b })))] : [loch, null] });
  }
  return g;
}
/** 48-V-Stromschiene: Erdungsgehäuse als U, zwei vernickelte Leiter mit Isolator, Halter oben, unten und an der Querstrebe */
function stromschiene(b, ziel, { y0, y1, halter }) {
  const { breite: B, tiefe: T, spalt, steg, isolator, erde: [ev, el] } = M('schiene'), dP = M('datum') + M('schieneP'), g = b.gruppe('48-V-Stromschiene', [0, y0, zu(dP)], { in: ziel }), h = y1 - y0, hin = -(T - isolator), leiter = 'pulver:#B9BCC0';
  b.kant('Schienengehäuse', 'schwarz', { o: [0, h, 0], u: X, v: Z, laenge: h, punkte: [[-B / 2, ev - el - 0.2], [-B / 2, hin], [B / 2, hin], [B / 2, ev - el - 0.2]], t: 2, r: 1.5, in: g });
  for (const s of [-1, 1]) b.kasten('Erdungsschenkel', leiter, s > 0 ? spalt / 2 : -B / 2, s > 0 ? B / 2 : -spalt / 2, 0, h, ev - el, ev, { r: 2, achse: 'y', in: g });
  b.kasten('Leiter 48 V', 'kupfer', 0.3, steg / 2, 6, h - 6, hin + 8, 0, { in: g });
  b.kasten('Leiter Rückleitung', leiter, -steg / 2, -0.3, 6, h - 6, hin + 8, -1.5, { in: g });
  b.kasten('Isolator', 'kunststoff:#C9423A', -steg / 2, steg / 2, 4, h - 4, 0.05, isolator, { r: 1.4, achse: 'y', in: g });
  for (const y of halter) {
    const q = y - y0;
    b.kasten('Schienenhalter', 'zink', -A + 32, A - 32, q - 16, q + 16, hin - 2.6, hin - 0.1, { r: 2, achse: 'z', in: g });
    if (b.fern) continue;
    for (const s of [-1, 1]) {
      b.dreh('Isolierbuchse', 'kunststoff:#1B1D20', [[18, 3], [14, 5]], [s * B / 2, q, hin / 2 - 4], s > 0 ? 'x' : '-x', { in: g });
      b.prisma('Schraube M8', 'zink', { o: [s > 0 ? B / 2 + 8 : -B / 2 - 13, q, hin / 2 - 4], u: Y, v: Z, t: 5, kontur: Array.from({ length: 6 }, (_, i) => ({ x: Math.cos(i * Math.PI / 3) * 7.5, y: Math.sin(i * Math.PI / 3) * 7.5, b: 0 })), in: g, still: true });
      b.schraube([s * 230, q, hin - 2.6], '-z', { d: 14, kopf: 5, in: g });
    }
  }
}
/** Querstrebe 1 OU hoch: versteift das Rack, trägt mittig die Stromschiene */
function querstrebe(b, ziel, he, stoff) {
  const y = ouY(he) + 2, h = 43, z0 = zu(970), z1 = zA - 4, br = M('auflage')[0] - 3;
  b.wanne('Querstrebe', stoff, { o: [-br / 2, y + h, z0], u: Z, v: X, b: z1 - z0, h: br, t: T2, r: 2, kanten: { links: [h, 14], rechts: [h, 14], unten: [h], oben: [h] }, loecher: [[60, 340], [390, 660]].map(([p, q]) => rechteck(p, 60, q, br - 60, 20)), in: ziel });
  if (!b.fern) for (const s of [-1, 1]) for (const z of [zu(310), zu(948)]) b.schraube([s * (br / 2), y + 22, z], s > 0 ? 'x' : '-x', { d: 13, kopf: 1.3, in: ziel });
}
/** Auflageschiene je Seite: Winkel mit 20 mm Auflage, vorn und hinten in die Lochung der Innenprofile gehängt, hinten Anschlag */
function auflageschiene(b, ziel, he) {
  const [weite, breit, t, auf] = M('auflage'), y = ouY(he) + auf, d0 = M('hut')[0] - 60, d1 = M('datum') + M('anschlag') - 2, a = weite / 2;
  for (const s of [-1, 1]) {
    b.kant('Auflageschiene 21 Zoll', 'zink', { o: [s * a, y - t, s > 0 ? zu(d1) : zu(d0)], u: s > 0 ? X : NX, v: Y, laenge: d1 - d0, punkte: s > 0 ? [[-breit, 0], [t, 0], [t, 12]] : [[-breit, 0], [t, 0], [t, 12]], t, r: 0.5, in: ziel });
    if (!b.fern) for (const [p0, p1] of [M('hut').slice(0, 2), M('hut').slice(2)]) b.kasten('Einhängelasche', 'zink', s > 0 ? a : -a - 1.8, s > 0 ? a + 1.8 : -a, y + 10.2, y + 38, zu(p1 - 4), zu(p0 + 4), { r: 2, in: ziel });
  }
}

/* ---------- Rack ---------- */
/** OCP Rack in eine Gruppe bauen. Rückgabe: { plan, anschluesse, wasser } für den Planer */
export function ocpIn(b, ziel, w, { weitere = {}, geraet19 = null } = {}) {
  const g = b.gruppe('OCP Rack', [0, 0, 0], { in: ziel }), stoff = 'lack:' + (w.farbe || 9005), misch = w.art === 'misch', dlc = w.kuehlung === 'dlc' || w.kuehlung === 'beide', back = w.kuehlung === 'back' || w.kuehlung === 'beide', mani = w.manifold === 'ja';
  const plan = belegungOcp(w, weitere), felder = felderOcp(w), strebe = M('strebe'), anschluesse = [];
  rahmen(b, g, w, stoff); tueren(b, g, w, stoff, back); querstrebe(b, g, strebe, stoff);
  // 19-Zoll-Bereich unten: für den InRack DLC oder im gemischten Rack; die Haube des Einschubs (110) schließt vorn mit dem Rahmen ab
  const zv = VORN - 112, zh = zu(925), n19 = misch ? MISCH_HE : dlc ? 6 : 0, y19 = BASIS + 4;
  if (n19) reduktion(b, g, { y: y19, n: n19, zv, zh });
  if (misch) b.wanne('Trennboden', 'zink', { o: [-INNEN + 2, ouY(MISCH_OU + 1) - 1, zu(970)], u: Z, v: X, b: 760, h: M('innen') - 4, t: T15, r: 1.5, kanten: { links: [12], rechts: [12] }, in: g });
  if (w.busbar === 'ja') { const yu = misch ? ouY(MISCH_OU + 1) + 6 : dlc ? ouY(7) - 4 : BASIS + 4; stromschiene(b, g, { y0: yu, y1: HOEHE - M('kopf') - 6, halter: [yu + 68 /* über der Tri-Clamp-Schelle des Manifolds */, ouY(strebe) + 24, HOEHE - M('kopf') - 40] }); }
  // Geräte auf ihren Schienen; das unterste Powershelf lässt sich ausziehen
  const schienen = new Set(), kopf = [], auszug = !b.fern && plan.plaetze.filter(p => p.id === 'op').at(-1); let frei = Math.max(0, (+w.schienen || 0));
  for (const p of plan.plaetze) {
    const f = felder[p.feld], y = f.y + p.unten * f.einheit;
    if (f.weite === 19) { if (geraet19) anschluesse.push({ ...geraet19(b, g, p.id, [0, y, zv]), platz: p }); continue; }
    const he = misch ? p.he - MISCH_HE + MISCH_OU : p.he, pos = [0, y + M('auflage')[3], zA]; let a;
    if (p.id !== 'o0') { auflageschiene(b, g, he); schienen.add(he); frei--; }
    if (p === auszug) { const q = b.gruppe(OCP_TECHNIK.op.name, pos, { in: g, bewegung: { art: 'auszug', id: 'ps', name: 'Powershelf', weg: 330 } }); a = lage(einschub(b, q), p.id, OCP_TECHNIK.op, pos); } else a = geraet21(b, g, p.id, pos);
    anschluesse.push({ ...a, platz: p }); if (a.wasser.length) kopf.push(a);
  }
  // Übrige Schienen in freie OpenU, von unten jede zweite
  const belegt = he => he === strebe || (dlc && !misch && he <= 6) || (misch && he <= MISCH_OU) || plan.plaetze.some(p => { const q = misch ? p.he - MISCH_HE + MISCH_OU : p.he; return p.feld === felder.length - 1 && he >= q && he < q + p.hoehe; });
  for (const schritt of [2, 1]) for (let he = 1; he <= M('anzahl') && frei > 0; he += schritt) if (!belegt(he) && !schienen.has(he)) { auflageschiene(b, g, he); schienen.add(he); frei--; }
  // Flüssigkeitskühlung: Einschub unten, Manifolds hinten beidseits, Schläuche zu den Geräten
  let kuehl = null; if (dlc) { kuehl = inRackDlc(b, g, { art: w.leistung, y: BASIS + 4, z: zv }); dlcAuflage(b, g); }
  const wasser = { dlc: kuehl, manifold: [] };
  if (mani) for (const s of [-1, 1]) {
    const m = manifold(b, g, { typ: 1800, uqd: w.uqd, x: s * M('verteilerX'), y: BASIS + 200, z: zu(M('datum') + M('verteilerZ')) - 25, kreis: s < 0 ? 'vor' : 'rueck', seite: -s }), belegtK = new Set(); wasser.manifold.push(m);
    if (!b.fern) for (const a of kopf) {
      const p = a.wasser[s < 0 ? 0 : 1], i = m.kupplungen.map((k, j) => [Math.abs(k[1] - p[1] - 4), j]).filter(([, j]) => !belegtK.has(j)).sort((x, y) => x[0] - y[0])[0]?.[1]; if (i === undefined) continue; belegtK.add(i);
      schlauch(b, g, { von: p, nach: m.kupplungen[i], s, kreis: s < 0 ? 'vor' : 'rueck', uqd: w.uqd });
    }
    if (kuehl) { const a = kuehl.L.find(l => l.name === (s < 0 ? 'Sekundär Vorlauf' : 'Sekundär Rücklauf')), [mx, my, mz] = m.anschluss; const xk = Math.abs(a.x) < 100 ? a.x : s * 85;
      b.rohr(`Verbindungsschlauch ${a.name}`, 'gummi', 38, [[a.x, a.y, a.z + 4], [a.x, a.y, mz], ...(xk === a.x ? [] : [[xk, a.y + 40, mz]]), [xk, my, mz], [mx, my, mz]], { ecke: 46, in: g }); }
  }
  if (back) { const r = b.gruppe('Rückseite', [0, 0, -VORN - 6], { dreh: [0, 180, 0], in: g }); backCooler(b, r, { B: BREITE, H: HOEHE - FUSS, farbe: String(w.farbe || 9005), anschlag: 'links', oben: false }, FUSS + 2); }
  return { gruppe: g, plan, anschluesse, wasser, felder, schienen: schienen.size };
}
/** Verzinkte Trageschienen des InRack DLC zwischen den Innenprofilen */
function dlcAuflage(b, g) {
  const a = mass('kuehl', 'dlc')[0] / 2 + 4;
  for (const s of [-1, 1]) b.kant('Trageschiene InRack DLC', 'zink', { o: [s * (INNEN - 7.3), BASIS + 1, s > 0 ? zu(922) : zu(262)], u: s > 0 ? X : NX, v: Y, laenge: 660 /* zwischen den 19-Zoll-Ebenen */, punkte: [[a - INNEN + 6 - 26, 0], [0, 0], [0, 62], [-12, 62]], t: 2, r: 1.5, loecher: b.fern ? [] : [null, reihe(8, 65, 31, 75, 0, (x, y) => langloch(x, y, 30, 9))], in: g });
}
export function ocpBauen(w, { grob = false, tueren: auf = 0, weitere, geraet19 } = {}) {
  const b = new Bau('OCP Rack'); b.fern = grob; b.tuerStand = auf || 0;
  const v = auf === null ? { ...w, tuer: 'ohne' } : w, r = ocpIn(b, b.wurzel, v, { weitere, geraet19 });
  b.plan = r.plan; b.anschluesse = r.anschluesse; b.masse = ocpMasse(v);
  b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3], offen: true }, { id: 'ps', name: 'Stromversorgung', richtung: [-0.45, 0.35, 1], ziel: [0, ouY(20), VORN - 100], groesse: 800, offen: true }, { id: 'raster', name: 'Lochung im OU-Raster', richtung: [-0.9, 0.2, 0.6], ziel: [INNEN, ouY(24), zu(330)], groesse: 420, offen: true }];
  if (w.busbar === 'ja') b.ansichten.push({ id: 'schiene', name: 'Stromschiene und Manifold', richtung: [-0.35, 0.25, -1], ziel: [0, ouY(23), zu(1000)], groesse: 620, offen: true });
  if (r.wasser.dlc) b.ansichten.push({ id: 'dlc', name: 'InRack DLC', richtung: [-0.5, 0.4, 1], ziel: [0, BASIS + 140, VORN], groesse: 760, offen: true });
  return b;
}
/** Außenmaß mit Türen und Kühltür, mittig um den Rahmen */
export function ocpMasse(w) { const back = w.kuehlung === 'back' || w.kuehlung === 'beide', hinten = back ? mass('kuehl', 'back') + 6 : w.tuer && w.tuer !== 'ohne' ? OCP_TUER : 0, vorn = w.tuer === 'beide' ? OCP_TUER : 0; return { breite: BREITE, hoehe: HOEHE, tiefe: TIEFE + vorn + hinten }; }
