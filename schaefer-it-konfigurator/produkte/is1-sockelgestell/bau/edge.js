/* =====================================================================
   Komplettlösungen auf Basis IS-1: Sockelgestell, Filialschrank, Micro und Mini DC
   Außenmaße, die nicht veröffentlicht sind, stehen in masse.js als offen (Klasse O)
   ===================================================================== */
import { Bau, X, Y, Z, NZ, rechteck, feldMitte, kreis } from './kern.js';
import { mass, N } from './masse.js';
import { schrank, seitenwand, ebenen, fuesse, masse, HE_ZAHL } from './is1.js';
import { sideCooler, slotIn } from './kuehler.js';
import { inRackDlc } from './fluessig.js';
import { filterluefter } from './kaltwasser.js';
import { usvModul, meldefeld, verteilfeld, rms, titanus } from './geraete.js';
import { TEILE, pduSenkrecht } from './einbau.js';
import { PDU_ARTEN } from './pdu-arten.js';
const M = n => mass('edge', n), I = n => mass('is1', n), HE = N.he;

/* ---------- Sockelgestell ---------- */
export const GESTELL = { 200: [200], 300: [300], 400: [200, 200], 500: [300, 200], 600: [300, 300] };
export function gestell(b, ziel, { B, T, hoehe, x = 0, farbe, enden = [true, true], blenden: mitBlenden = true }) {
  const { C, F } = masse({ B, H: 2000, T }), g = b.gruppe('Sockelgestell', [x, 0, 0], { in: ziel }), st = 'lack:' + farbe, [r, t] = M('gestellRohr'), fu = 25; let y = fu; const blenden = [], xs = [-C / 2 + 1.5 + r / 2, C / 2 - 1.5 - r / 2], zs = [-F / 2 + 1.5 + r / 2, 0, F / 2 - 1.5 - r / 2], ri = r - 2 * t, profil = (name, o, u, v, l) => b.prisma(`${name} Quadratrohr ${r} × ${r} × ${t}`, st, { o, u, v, t: l, kontur: feldMitte(0, 0, r, r, 4), loecher: [feldMitte(0, 0, ri, ri, 1)], in: g });
  fuesse(b, g, xs, zs, fu); for (const h0 of GESTELL[hoehe]) { const h = h0 - (y === fu ? fu : 0); for (const xx of xs) for (const z of zs) profil('Stütze', [xx, y + r, z], X, NZ, h - 2 * r);
    for (const q of [y, y + h - r]) { for (const z of zs) profil('Querriegel', [-C / 2 + 1.5, q + r / 2, z], Y, Z, C - 3); for (const xx of xs) for (const [a, c] of [[zs[0], zs[1]], [zs[1], zs[2]]]) profil('Längsriegel', [xx, q + r / 2, a + r / 2], X, Y, c - a - r); }
    blenden.push([y, h]); y += h; }
  // Abnehmbare Blenden auf allen Seiten, je Aufbaustufe eine Reihe
  if (mitBlenden) for (const [q, h] of blenden) { for (const s of [1, -1]) { const m = b.gruppe('Blende', [-s * C / 2, q + 1.5, s * (F / 2 + 1.5)], { dreh: [0, s > 0 ? 0 : 180, 0], in: g }); b.wanne('Blende vorn/hinten', st, { b: C, h: h - 3, t: 1.5, r: 1.5, in: m }); for (const a of [30, C - 30]) for (const c of [22, h - 25]) b.schraube([a, c, 0], 'z', { d: 12, kopf: 2.4, in: m }); }
    [-1, 1].forEach((s, i) => { if (!enden[i]) return; const m = b.gruppe('Blende', [s * (C / 2 + 1.5), q + 1.5, s * (F / 2)], { dreh: [0, s > 0 ? 90 : -90, 0], in: g }); b.wanne('Blende seitlich', st, { b: F, h: h - 3, t: 1.5, r: 1.5, in: m }); for (const a of [30, F - 30]) for (const c of [22, h - 25]) b.schraube([a, c, 0], 'z', { d: 12, kopf: 2.4, in: m }); }); }
  return y;
}
export function gestellBauen(w) {
  const b = new Bau('IS-1 Sockelgestell'), n = +w.anzahl, B = +w.breite, T = +w.tiefe, h = +w.hoehe, H = 2000; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * B; gestell(b, b.wurzel, { B, T, hoehe: h, x, farbe: w.farbe, enden: [i === 0, i === n - 1] });
    if (w.ansicht === 'rack') { const g = b.gruppe('IS-1 Rack (nur Ansicht)', [0, h, 0]); schrank(b, { B, H, T, farbe: w.farbe, vorn: 'loch', hinten: 'loch', seiten: n === 1 ? true : i === 0 ? 'links' : i === n - 1 ? 'rechts' : false, griff: 'standard', id: `r${i}` }, x, g); } }
  b.masse = { breite: B * n, hoehe: h + (w.ansicht === 'rack' ? H : 0), tiefe: T }; b.ansichten = [{ id: 'unten', name: 'Gestell', richtung: [0.6, 0.3, 1], ziel: [0, h / 2, 0], groesse: Math.max(B * n, T) * 1.1 }, { id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] }]; return b;
}

/* ---------- Tür mit Filterlüfter und Fenster ---------- */
const kuehlTuer = (w, h, { fenster, luefter }) => { const ff = 226, ly = 150, fb = w - 220, fy0 = ly + 420, fy1 = h - 150, loecher = []; if (luefter) loecher.push(feldMitte(w / 2, ly + 125, ff, ff, 3)); if (fenster) loecher.push(rechteck(110, fy0, 110 + fb, fy1, 3));
  return { loecher, bauen: (b, g, lx, f) => { if (luefter) filterluefter(b, b.gruppe('Lage', [lx + w / 2, ly, f], { in: g }), { groesse: 'gross', art: 'luefter' }); if (fenster) b.kasten('Sichtscheibe ESG', 'glas', lx + 92, lx + 128 + fb, fy0 - 18, fy1 + 18, f - 5, f - 2, { r: 3, in: g }); } }; };
const austritt = oben => ({ loecher: (br, h) => [feldMitte(br / 2, h - oben, 226, 226, 3)], bauen: (b, g, br, h) => filterluefter(b, b.gruppe('Lage', [br / 2, h - oben - 125, 0], { in: g }), { groesse: 'gross', art: 'austritt' }) });
const tuerMass = (B, H) => { const m = masse({ B, H, T: 1000 }), l0 = I('tuerLuft'); return [m.C - 2 * l0, m.A - 2 * l0]; };

/* ---------- Filialschrank ---------- */
export function filialeBauen(w) {
  const b = new Bau('Filialschrank'), B = +w.breite, H = +w.hoehe, T = +w.tiefe, pal = w.palette === 'ja', [ph, pb, bh] = M('palette'), yp = pal ? ph : 0, r = pal ? b.gruppe('Lage', [0, yp, 0]) : b.wurzel, ip = w.schutzart === '54', [tw, th] = tuerMass(B, H), C = B - 3, F = T - 3;
  const s = schrank(b, { B, H, T, farbe: w.farbe, vorn: w.tuer === 'glas' ? 'glas' : 'zu', hinten: 'zu', seiten: true, dachZu: true, wand54: ip, bodenblech: true, griff: w.schloss === 'griff' ? 'standard' : w.schloss, vorsatz: w.tuer === 'glas' ? null : kuehlTuer(tw, th, { luefter: true, fenster: false }), wandVorsatz: w.tuer === 'glas' ? null : austritt(170) }, 0, r), g = s.g, yi = s.y0 + s.p;
  if (w.daemmung === 'ja') { for (const k of [-1, 1]) b.kasten('Akustikmatte 20 mm', 'schaum', k > 0 ? s.D / 2 - 22 : -s.D / 2 + 2, k > 0 ? s.D / 2 - 2 : -s.D / 2 + 22, yi + 10, yi + s.BH - 420, -s.G / 2 + 10, s.G / 2 - 60, { in: g }); b.kasten('Akustikmatte 20 mm', 'schaum', -s.D / 2 + 24, s.D / 2 - 24, yi + 10, yi + s.BH - 10, -s.G / 2 + 4, -s.G / 2 + 24, { in: g }); }
  const e = s.ebenen[0], platz = u => b.gruppe('Einbau', [e.x, e.y + u * HE, e.zv], { in: e.gruppe }); if (w.monitoring === 'ja') { rms(b, platz(e.n - 1), '842'); } if (w.usv === 'ja') usvModul(b, platz(0), { he: 3, anzeige: true, T: Math.min(600, e.zv - e.zh - 60) });
  if (pal) { const gelb = 'lack:1023', p = b.gruppe('Rammschutzpalette', [0, 0, 0]), ueber = 110, zt = F / 2 + ueber; b.wanne('Palettenplatte', gelb, { o: [-C / 2, ph, -F / 2], u: Z, v: X, b: F + ueber - 20, h: C, t: 3, r: 3, kanten: { links: [18], rechts: [18], oben: [18], unten: [18] }, in: p }); for (const x of [-C / 2 + 60, 0, C / 2 - 60]) for (const z of [-F / 2 + 70, 0, F / 2 - 30]) b.kasten('Palettenfuß', gelb, x - 40, x + 40, 0, ph - 20, z - 55, z + 55, { r: 4, in: p }); for (const x of [-C / 2 + 60, 0, C / 2 - 60]) b.kasten('Kufe', gelb, x - 40, x + 40, ph - 20, ph - 3.2, -F / 2 + 3.4, F / 2 + ueber - 24, { in: p });
    for (const k of [-1, 1]) { b.kasten('Seitenschiene', 'zink', k > 0 ? C / 2 : -C / 2 - 4, k > 0 ? C / 2 + 4 : -C / 2, ph - 78, ph - 18, -F / 2, F / 2 + ueber - 20, { r: 4, in: p }); for (const z of [-F / 2 + 70, F / 2 - 30]) for (const dz of [-22, 22]) b.schraube([k * (C / 2 + 4), ph - 48, z + dz], k > 0 ? 'x' : '-x', { d: 19, kopf: 8, in: p }); }
    b.kant('Rammschutzbügel', 'zink', { o: [0, 12 + bh, zt], u: X, v: Z, laenge: bh, punkte: [[C / 2 + 4, -ueber + 30], [C / 2 + 4, pb - 40], [C / 2 - 40, pb], [-C / 2 + 40, pb], [-C / 2 - 4, pb - 40], [-C / 2 - 4, -ueber + 30]], t: 4, r: 6, in: p }); b.masse = { breite: B, hoehe: H + ph, tiefe: T + ueber + pb + 2 }; } else b.masse = { breite: B, hoehe: H, tiefe: T };
  b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] }, { id: 'unten', name: pal ? 'Rammschutz' : 'Filterlüfter', richtung: [0.6, 0.4, 1], ziel: [0, 240, T / 2], groesse: 900 }, { id: 'innen', name: 'Innenraum', richtung: [0.3, 0.15, 1], offen: true }]; return b;
}

/* ---------- Micro DC und Mini DC ---------- */
const MICRO = { 2: { teile: ['r'], art: 'filter', frei: 34 }, 6: { teile: ['r'], art: 'slot', frei: 34 }, 10: { teile: ['r', 's'], art: 'side', frei: 30 }, 50: { teile: ['r', 's'], art: 'dlc', frei: 38 } };
const MINI = { 10: { teile: ['r', 'r'], art: 'slot', frei: 77 }, 15: { teile: ['r', 's', 'r'], art: 'side', frei: 71 }, 20: { teile: ['r', 's', 'r', 'r'], art: 'side', frei: 115 }, 30: { teile: ['r', 'r', 's', 'r', 'r'], art: 'side', frei: 156 } };
/** Belegung so, dass die im Katalog genannten freien Höheneinheiten übrig bleiben: [Meldefeld, Verteiler, USV, Batterien, Rangierpanel] */
const BELEGT = { 9: [1, 1, 1, 0, 0], 13: [1, 1, 1, 1, 1], 14: [1, 1, 1, 1, 2], 15: [1, 1, 1, 2, 0], 16: [1, 1, 1, 2, 1] };
export function edgeBauen(w, art) {
  const S = (art === 'mini' ? MINI : MICRO)[w.leistung], H = w.leistung === '50' ? 2200 : 2000, [B] = M('mdcMass'), T = +w.tiefe, sock = w.leistung === '2' ? 0 : 100, sb = mass('kuehl', 'side'), n = S.teile.filter(t => t === 'r').length, dlc = S.art === 'dlc', b = new Bau(art === 'mini' ? 'Mini DC' : 'Micro DC'), breiten = S.teile.map(t => (t === 'r' ? B : sb)), ges = breiten.reduce((a, c) => a + c, 0); let x = -ges / 2, nr = 0; const racks = [];
  const [tw, th] = tuerMass(B, H), belegt = HE_ZAHL[H] * n - S.frei - (dlc ? 6 : 0);
  S.teile.forEach((t, i) => { const mitte = x + breiten[i] / 2; x += breiten[i]; if (t === 's') { const k = sideCooler(b, { art: 'enterprise', H, T, farbe: w.farbe, bauform: 'C', module: H === 2200 ? 6 : 5, anschluss: 'U', sockel: sock }, b.wurzel, mitte, 'k'); if (i === S.teile.length - 1) seitenwand(b, k.g, 1, { F: k.F, A: k.A, C: k.C, y0: k.y0, teile: 2, stoff: 'lack:' + w.farbe }); return; }
    const seiten = i === 0 && S.teile.length === 1 ? true : i === 0 ? 'links' : i === S.teile.length - 1 ? 'rechts' : false, s = schrank(b, { B, H, T, farbe: w.farbe, vorn: S.art === 'filter' ? 'zu' : 'glas', hinten: 'zu', seiten, sockel: sock, sockelLuft: false, dachZu: true, bodenblech: true, griff: w.schloss === 'griff' ? 'standard' : w.schloss, id: `r${nr}`, ...(dlc ? { rahmenVorn: mass('kuehl', 'dlcVorn') } : {}), vorsatz: S.art === 'filter' ? kuehlTuer(tw, th, { luefter: true, fenster: true }) : null, wandVorsatz: S.art === 'filter' ? austritt(170) : null }, mitte), e = s.ebenen[0]; racks.push({ s, e, mitte }); nr++;
    if (S.art === 'slot') slotIn(b, s.g, { T, seite: i ? 'links' : 'rechts', oben: false, x0: s.D / 2 - 1, y: s.y0 + 60 });
    const pdu = PDU_ARTEN[w.pdu]; for (let k = 0; k < 2; k++) { const q = S.art === 'slot' ? (i ? 1 : -1) : k ? 1 : -1, zz = S.art === 'slot' ? e.zh + 14 - k * 70 : e.zh + 14; pduSenkrecht(b, s.g, { x: q * (s.D / 2 + 248) / 2, y: s.y0 + s.p + Math.max(10, (s.BH - pdu.L) / 2), z: zz, art: { ...pdu, leitung: null } }); }
    if (dlc) inRackDlc(b, s.g, { art: 'standard', y: e.y, z: e.zv }); });
  const { s, e } = racks[0], platz = (u, r = e) => b.gruppe('Einbau', [r.x, r.y + u * HE, r.zv], { in: r.gruppe }); let oben = e.n, unten = dlc ? 6 : 0;
  if (dlc) usvModul(b, platz(unten), { he: 3, anzeige: true, T: 690 }); else { const [m, v, u, ba, ra] = BELEGT[belegt]; if (m) { oben -= 2; meldefeld(b, platz(oben), ['#5BE04B', '#F2C21A', '#D8231F']); } for (let i = 0; i < ra; i++) { oben--; TEILE.rangierpanel(b, platz(oben), { stoff: s.stoff }); } for (let i = 0; i < ba; i++) { usvModul(b, platz(unten), { he: 3 }); unten += 3; } if (u) { usvModul(b, platz(unten), { he: 3, anzeige: true }); unten += 3; } if (v) { verteilfeld(b, platz(unten)); unten += 4; } }
  const e2 = racks[racks.length - 1].e; let o2 = e2.n - (racks.length > 1 ? 0 : 3); const zusatz = []; if (w.monitoring === 'ja') zusatz.push(g => rms(b, g, '842')); if (w.brand !== 'ohne') zusatz.push(g => titanus(b, g, { he: +w.brand })); zusatz.forEach((f, i) => { const he = i === zusatz.length - 1 && w.brand === '2' ? 2 : 1; o2 -= he; f(platz(o2, e2)); });
  let ho = H + sock; if (art === 'mini') { const [ah, at] = M('schiene'), yd = s.oben + I('dach') + 2, g = b.gruppe('Stromschienensystem', [0, yd, -T / 2 + 320]), l = ges - 120; ho += ah + 100; for (const r of racks) for (const k of [-1, 1]) b.kant('Schienenträger', 'schwarz', { o: [r.mitte + k * 300 + 20, 0, 0], u: Z, v: Y, laenge: 40, punkte: [[-60, 46], [-60, 0], [60, 0], [60, 46]].reverse(), t: 3, r: 3, in: g });
    b.kasten('Stromschiene', 'grau', -l / 2, l / 2, 46, 46 + ah * 0.62, -34, 34, { r: 3, achse: 'x', in: g }); for (const k of [-1, 1]) b.kasten('Schienenkante', 'alu', -l / 2, l / 2, 46 + ah * 0.28, 46 + ah * 0.34, k > 0 ? 34 : -36, k > 0 ? 36 : -34, { in: g }); b.kasten('Einspeisekasten', 'grau', -l / 2 - 40, -l / 2 + 210, 30, 30 + ah + 20, -at / 2 - 20, at / 2 + 20, { r: 4, in: g }); b.dreh('Kabelverschraubung', 'schwarz', [[62, 8], [54, 24], [40, 14]], [-l / 2 - 40, 30 + ah / 2, 0], '-x', { in: g }); b.kasten('Endkappe', 'schwarz', l / 2, l / 2 + 12, 44, 48 + ah * 0.62, -38, 38, { r: 3, in: g });
    for (const r of racks) { const k = b.gruppe('Abgangskasten', [r.mitte + 90, 46 + ah * 0.62, 0], { in: g }); b.kasten('Abgangskasten', 'grau', -110, 110, 0, 86, -at / 2, at / 2, { r: 4, in: k }); b.kasten('Schalterplatte', 'kunststoff:#F2C21A', -76, -24, 17, 69, at / 2, at / 2 + 3, { r: 4, achse: 'z', in: k }); b.dreh('Drehschalter', 'kunststoff:#D8231F', [[40, 8], [26, 18]], [-50, 43, at / 2 + 3], 'z', { in: k }); b.kasten('Klappe', 'glas', 6, 92, 16, 70, at / 2, at / 2 + 4, { r: 3, achse: 'z', in: k }); b.rohr('Abgangsleitung', 'gummi', 17, [[60, 43, -at / 2], [60, 43, -at / 2 - 60], [60, -110, -at / 2 - 60]], { ecke: 35, in: k }); } }
  b.masse = { breite: ges, hoehe: ho, tiefe: T }; b.ansichten = [{ id: 'hinten', name: 'Rückseite', richtung: [-0.6, 0.25, -1.3] }, { id: 'innen', name: 'Innenraum', richtung: [0.25, 0.12, 1], ziel: [racks[0].mitte, H * 0.5, T / 2], groesse: H, offen: true }, ...(art === 'mini' ? [{ id: 'dach', name: 'Stromschiene', richtung: [0.4, 0.6, 1], ziel: [0, s.oben, 0], groesse: ges * 0.8 }] : [])]; return b;
}
void kreis;
