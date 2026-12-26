/* =====================================================================
   OCP Rack (Open Rack V3) auf Basis des IS-1 Rahmens: 21-Zoll-Profile im OU-Raster, 48-V-Stromschiene, Powershelf, InRack DLC, Manifold
   Außenmaße, die nicht veröffentlicht sind, stehen in masse.js als offen (Klasse O)
   ===================================================================== */
import { Bau, X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe } from './kern.js';
import { mass, N } from './masse.js';
import { schrank, ebenen, masse } from './is1.js';
import { backCooler } from './kuehler.js';
import { inRackDlc, manifold, dlcVerteilung } from './fluessig.js';




const M = n => mass('edge', n), I = n => mass('is1', n), HE = N.he;

/* ---------- OCP Rack ---------- */
/** Senkrechtes 21-Zoll-Profil: L-Winkel mit Rechtecklochung im OU-Raster (48 mm); lichte Weite 538 mm */
function pfosten21(b, g, { y, l, n, z, blick }) { const ou = M('ou'), inn = M('oeffnung21') / 2, u = (l - n * ou) / 2; for (const s of [-1, 1]) { const vorn = reihe(n, u + ou / 2, 11, ou, 0, (a, c) => feldMitte(c, a, 9.5, 9.5)); b.prisma('21-Zoll-Profil, Vorderschenkel', 'schwarz', { o: [s > 0 ? inn : -inn - 24, y, blick > 0 ? z - 2 : z], t: 2, kontur: rechteck(0, 0, 24, l, 0.5), loecher: s > 0 ? vorn : vorn.map(k => k.map(p => ({ ...p, x: 24 - p.x, b: -p.b }))), blech: true, in: g });
  b.prisma('21-Zoll-Profil, Seitenschenkel', 'schwarz', { o: [s > 0 ? inn + 22 : -inn - 24, y, blick > 0 ? z - 2 : z + 50], u: NZ, v: Y, t: 2, kontur: rechteck(0, 0, 48, l, 0.5), loecher: reihe(n, u + ou / 2, 24, ou, 0, (a, c) => langloch(c, a, 20, 7)), blech: true, in: g }); } return y + u; }
/** Powershelf 1 OU mit sechs Netzteilen und Überwachungsmodul, ausziehbar */
function powershelf(b, ziel, { y, z }) { const B = M('itB'), H = M('ou') - 2, T = 600, g = b.gruppe('Powershelf 1 OU', [0, y, z], { in: ziel, bewegung: { art: 'auszug', id: 'ps', name: 'Powershelf', weg: 320 } }); b.wanne('Powershelf-Gehäuse', 'zink', { o: [-B / 2, 0, -T], u: X, v: Z, b: B, h: T, t: 1.2, r: 1.2, kanten: { links: [H], rechts: [H] }, in: g }); b.kasten('Deckblech', 'zink', -B / 2 + 1.4, B / 2 - 1.4, H - 1.4, H - 0.2, -T, -30, { in: g });
  const w = (B - 62) / 6; for (let i = 0; i < 6; i++) { const x = -B / 2 + 4 + i * w, m = b.gruppe('Netzteil', [x, 2, 0], { in: g }); b.wanne('Netzteilfront', 'edelstahl', { o: [0, 0, 0], b: w - 2, h: H - 5, t: 1, r: 1, kanten: { links: [300], rechts: [300] }, feld: { form: 'sechseck', loch: 4, teilung: 5.2, x: w * 0.42, y: (H - 5) / 2, b: w * 0.62, h: H - 13 }, in: m }); b.kasten('Netzteilkörper', 'zink', 2, w - 4, 1, H - 7, -540, -16, { in: m }); b.rohr('Griff', 'kunststoff:#2E9B4F', 6, [[w - 17, 7, 0], [w - 17, 7, 26], [w - 17, H - 13, 26], [w - 17, H - 13, 0]], { ecke: 7, in: m }); b.kasten('Entriegelung', 'kunststoff:#2E9B4F', w - 12, w - 6, 12, 28, 0, 8, { r: 1.5, in: m }); b.zylinder('Status-LED', 'led:#5BE04B', 3, 0.6, [w - 8, 36, 0], 'z', { in: m, still: true }); }
  b.kasten('Überwachungsmodul', 'schwarz', B / 2 - 54, B / 2 - 4, 2, H - 3, -260, 0, { r: 1, in: g }); for (const q of [-40, -22]) b.kasten('RJ45', 'grau', B / 2 + q - 7, B / 2 + q + 7, 14, 28, 0, 0.8, { in: g, still: true }); }
/** 48-V-Stromschiene hinten, senkrecht mittig */
function stromschiene(b, ziel, { y, h, z }) { const [br, t] = M('busbar'), g = b.gruppe('48-V-Stromschiene', [0, y, z], { in: ziel }); b.kant('Schienengehäuse', 'schwarz', { o: [0, h, -t], u: X, v: Z, laenge: h, punkte: [[-br / 2 + 20, t], [-br / 2, t], [-br / 2, 0], [br / 2, 0], [br / 2, t], [br / 2 - 20, t]], t: 2, r: 1.5, in: g }); for (const s of [-1, 1]) b.kasten(s > 0 ? 'Leiter 48 V' : 'Leiter Rückleitung', 'kupfer', s * 5 - 1.6, s * 5 + 1.6, 20, h - 20, -t + 3, 4, { r: 0.6, in: g }); b.kasten('Isolator', 'kunststoff:#D8D5CC', -2.6, 2.6, 16, h - 16, -t + 2.2, 3, { in: g }); for (const q of [60, h / 2, h - 60]) { b.kasten('Schienenhalter', 'zink', -293, 293, q - 20, q + 20, -t - 3, -t, { r: 3, achse: 'z', in: g }); for (const s of [-1, 1]) b.kasten('Abstandsstück', 'zink', s * 281 - 11, s * 281 + 11, q - 20, q + 20, -t, 5.9, { in: g }); for (const s of [-90, 90]) b.schraube([s, q, -t], 'z', { d: 13, kopf: 5, in: g }); } }
/** Seitliche Kabelschotts mit Schlitzgruppen, je Seite vorn und hinten */
function kabelfeld(b, g, { x, y, h, z, br, s }) { const lo = []; for (let q = 0; q < Math.floor((h - 80) / 160); q++) { const c = 70 + q * 160; for (const a of [0.2, 0.34]) lo.push(langloch(br * a, c, 90, 9)); for (const d of [-32, -12, 12, 32]) lo.push(langloch(br * 0.68, c + d, 70, 8)); } const hoch = lo.map((k, i) => (i % 6 < 2 ? k.map(p => { const cx = br * [0.2, 0.34][i % 6], cy = 70 + Math.floor(i / 6) * 160; return { ...p, x: cx - (p.y - cy), y: cy + (p.x - cx) }; }) : k)); b.wanne('Seitliches Kabelfeld', 'schwarz', { o: [x, y, s > 0 ? z + br : z], u: s > 0 ? NZ : Z, v: Y, b: br, h, t: 1.5, r: 1.5, kanten: { links: [18], rechts: [18] }, loecher: hoch, in: g }); }

export function ocpBauen(w) {
  const b = new Bau('OCP Rack'), H = +w.hoehe, T = +w.tiefe, B = 800, dlc = w.kuehlung === 'dlc' || w.kuehlung === 'beide', back = w.kuehlung === 'back' || w.kuehlung === 'beide', misch = w.art === 'misch', farbe = w.farbe;
  const s = schrank(b, { B, H, T, farbe, vorn: w.tuer === 'mit' ? 'loch' : 'ohne', hinten: back || w.tuer !== 'mit' ? 'ohne' : 'loch', seiten: w.seiten === 'ja', dachZu: false, ebenen: false, griff: 'standard', ...(dlc ? { rahmenVorn: mass('kuehl', 'dlcVorn') } : {}) }), { g, D, F, p, y0, BH } = s, yi = y0 + p, n19 = (dlc ? 7 : 0) + (misch ? 16 : 0), h19 = n19 * HE + (n19 ? 20 : 0), zv = F / 2 - (dlc ? mass('kuehl', 'dlcVorn') : I('vorn')), ab = 747;
  let e = null; if (n19) e = ebenen(b, { yu: yi, yo: yi + h19, n: n19, zv, abstand: ab, traversen: D, in: g }); if (n19) b.wanne('Trennboden', 'zink', { o: [-D / 2 + 1, yi + h19 + 1.5, -F / 2 + p + 190], u: Z, v: X, b: F - 2 * p - 200, h: D - 2, t: 1.5, r: 1.5, kanten: { links: [18], rechts: [18] }, loecher: [], in: g });
  const y1 = yi + h19 + (n19 ? 4 : 0), l = yi + BH - y1, n = Math.floor(l / M('ou')), q = b.gruppe('21-Zoll-Ebenen', [0, 0, 0], { in: g }), yo = pfosten21(b, q, { y: y1, l, n, z: zv, blick: 1 }); pfosten21(b, q, { y: y1, l, n, z: zv - ab, blick: -1 });
  for (const z of [zv - 52, zv - ab + 50]) for (const y of [y1, y1 + l - 30]) { const inn = M('oeffnung21') / 2 + 24; for (const k of [-1, 1]) b.wanne('Querhalter', 'zink', { o: [Math.min(k * inn, k * D / 2), y, z + 2], b: D / 2 - inn, h: 30, t: 2, r: 2, kanten: { oben: [12], unten: [12] }, loecher: [langloch((D / 2 - inn) / 2, 15, 18, 9)], in: q }); }
  if (w.kabelfeld === 'ja') for (const k of [-1, 1]) for (const [z, br] of [[zv - 52 - 240, 236], [zv - ab + 56, 236]]) kabelfeld(b, q, { x: k * (M('oeffnung21') / 2 + 40), y: y1 + 34, h: l - 68, z, br, s: k });
  // Tragschienen je OU-Paar als Auflage für Einschübe
  const nT = Math.min(+w.schienen || 0, n - 2); for (let i = 0; i < nT; i++) for (const k of [-1, 1]) { const xs = k * (M('oeffnung21') / 2 + 21); b.kant('Tragschiene 21 Zoll', 'zink', { o: [xs, yo + (i * 2 + 1) * M('ou') + 2, k > 0 ? zv - 2 : zv - ab + 2], u: k > 0 ? NX : X, v: Y, laenge: ab - 4, punkte: k > 0 ? [[38, 0], [0, 0], [0, 36]] : [[0, 36], [0, 0], [38, 0]], t: 1.5, r: 1.5, in: q }); }
  if (w.busbar === 'ja') stromschiene(b, g, { y: y1 + 20, h: l - 40, z: zv - ab - 6 }); if (w.powershelf === 'ja') powershelf(b, q, { y: yo + Math.floor(n * 0.55) * M('ou'), z: zv + 4 });
  if (dlc) { const yd = e.y, d = inRackDlc(b, g, { art: w.leistung, y: yd, z: zv }); if (w.manifold === 'ja') dlcVerteilung(b, g, s, d, { manifold: '1500', uqd: w.uqd, y: yd }); }
  else if (w.manifold === 'ja') [-1, 1].forEach((k, i) => manifold(b, g, { typ: H === 2200 ? 1800 : 1500, uqd: w.uqd, x: k * (D / 2 - 62), y: yi + 40, z: -F / 2 + 175, kreis: i ? 'rueck' : 'vor' }));
  if (back) { const r = b.gruppe('Rückseite', [0, 0, -F / 2 - 4], { dreh: [0, 180, 0], in: g }); backCooler(b, r, { B, H, farbe, anschlag: 'links', oben: false }, y0 + 2); }
  b.masse = { breite: B, hoehe: H, tiefe: T + (back ? mass('kuehl', 'back') : 0) }; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3], offen: true }, { id: 'ps', name: 'Powershelf', richtung: [0.45, 0.35, 1], ziel: [0, yo + n * 0.55 * M('ou'), F / 2 - 100], groesse: 800, offen: true }, { id: 'raster', name: 'OU-Raster', richtung: [0.5, 0.2, 1], ziel: [M('oeffnung21') / 2, y1 + 260, zv], groesse: 320 }]; return b;
}

