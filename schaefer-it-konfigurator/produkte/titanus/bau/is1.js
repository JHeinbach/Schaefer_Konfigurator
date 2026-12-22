/* =====================================================================
   IS-1 – Rahmen, Verkleidung und Türen aller IS-1 Schränke (auch Grundlage für SideCooler, Edge und OCP)
   Maße: masse.js (Gruppe is1). Lage: Mitte des Schranks auf dem Boden; y0 = Unterkante des Rahmens.
   Inhalt: masse() · rahmen() · lochwinkel() · ebenen() · tuer() · griff() · scharnier() · seitenwand() · dach() · sockel() · fuesse() · schrank()
   ===================================================================== */
import { X, Y, Z, NX, NY, NZ, rechteck, feldMitte, kreis, langloch, reihe, kreuz, vieleck } from './kern.js';
import { mass, N } from './masse.js';
const M = n => mass('is1', n);
export const HE = N.he;
export const HE_ZAHL = { 1200: 25, 1800: 38, 2000: 43, 2200: 47 };

/** Hauptmaße eines Schranks: C, F, A außen, D, G, B licht */
export function masse(o) { const p = M('profil'), C = o.B - M('abzugB'), F = o.T - M('abzugT'), A = o.H - M('abzugH'); return { C, F, A, D: C - 2 * p, G: F - 2 * p, BH: A - 2 * p, p }; }

/* ---------- Rahmen ---------- */
// Profil: a und b sind die Abstände von den beiden Außenflächen; 19 × 19 mm Stufe an der Außenkante nimmt Tür- und Wandkante auf
const profilPunkte = () => { const p = M('profil'), s = M('stufe'), k = M('rueckkante'); return [[k, p], [0, p], [0, s], [s, s], [s, 0], [p, 0], [p, k]]; };
/** Ein Holm: Ecke o (Schnitt der Außenflächen, Anfang), Richtungen a und b nach innen, Länge l; dreier: Mitten der Dreiergruppen */
function holm(b, name, stoff, o, a, c, l, { dreier = [], raster = true, einzeln = [], in: ziel }) {
  // Biegelinie braucht das Material links: Achsen so wählen, dass a × c in Längsrichtung zeigt
  const s = M('dreierSchritt'), q = M('lochlinie') - M('stufe'), form = x => [kreis(x - s, q, M('dreierAussen')), kreis(x, q, M('dreierMitte')), kreis(x + s, q, M('dreierAussen'))];
  const flach = [...dreier.flatMap(form), ...einzeln.map(([x, d]) => kreis(x, q, d))], n = Math.floor((l - 30) / M('raster')), r0 = (l - (n - 1) * M('raster')) / 2, v = M('rasterloch');
  const rast = y => (raster ? reihe(n, r0, y, M('raster'), 0, (x, z) => feldMitte(x, z, v, v)) : []), pkt = profilPunkte(), t = M('blech');
  // Schenkel: 0 Rückkante, 1 Fläche b, 2/3 Stufe, 4 Fläche a, 5 Rückkante
  const spiegel = h => h.map(k => k.map(p => ({ x: p.x, y: 24.5 - p.y, b: -p.b })));
  return b.kant(name, stoff, { o, u: a, v: c, laenge: l, punkte: pkt, t, r: M('radius'), loecher: [rast(M('rueckkante') - M('lochlinie')), spiegel(flach), null, null, flach, rast(M('lochlinie'))], in: ziel });
}
export function rahmen(b, o, y0, stoff, ziel) {
  const { C, F, A, p, D, G, BH } = masse(o), x = C / 2, z = F / 2, g = b.gruppe('Grundrahmen', [0, y0, 0], { in: ziel }), opt = { in: g };
  const n = Math.floor((BH - 90) / M('dreierTeilung')) + 1, start = M('dreier0') - p, dreier = Array.from({ length: n }, (_, i) => start + i * M('dreierTeilung')).filter(v => v < BH - 40), einzeln = [[19.9, 4.5], [29.3, 4], [BH - 29.3, 4], [BH - 19.9, 4.5]];
  // Pfosten: a × c muss nach oben zeigen
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const ax = sx > 0 ? NX : X, az = sz > 0 ? NZ : Z, hoch = kreuz(az, ax)[1] > 0; holm(b, 'Pfosten', stoff, [sx * x, p, sz * z], hoch ? az : ax, hoch ? ax : az, BH, { dreier, einzeln, ...opt }); }
  const eck = l => { const e = M('eckloch'); return [...e.map((v, i) => [v, i === 1 ? 4 : 5]), ...e.map((v, i) => [l - v, i === 1 ? 4 : 5])]; };
  for (const h of [0, 1]) { const oy = h ? A : 0, ay = h ? NY : Y;
    for (const s of [1, -1]) { const az = s > 0 ? NZ : Z, vorn = kreuz(ay, az)[0] > 0; holm(b, 'Holm quer', stoff, [vorn ? -D / 2 : D / 2, oy, s * z], ay, az, D, { einzeln: eck(D), ...opt }); }
    for (const s of [1, -1]) { const ax = s > 0 ? NX : X, vor = kreuz(ay, ax)[2] > 0; holm(b, 'Holm tief', stoff, [s * x, oy, vor ? -G / 2 : G / 2], ay, ax, G, { einzeln: eck(G), ...opt }); }
    // Eckverbinder (Zukaufteil): Block mit gebrochener Kante und Gewinde M12
    const s0 = M('stufe') - 2.5, eckK = vieleck([[s0 + 4, s0], [p, s0], [p, p], [s0, p], [s0, s0 + 4]]);
    for (const sx of [1, -1]) for (const sz of [1, -1]) { const u = sx > 0 ? NX : X, v = sz > 0 ? NZ : Z, w = kreuz(u, v)[1]; b.prisma('Eckverbinder', stoff, { o: [sx * x, w > 0 ? (h ? A - p : 2) : (h ? A : p), sz * z], u, v, t: p - 2 + (h ? 2 : 0), kontur: eckK, loecher: [kreis(31.25, 31.25, 12)], ...opt }); }
  }
  return g;
}

/* ---------- 19-Zoll-Ebenen ---------- */
/** Lochung eines 19-Zoll-Winkels: drei Vierkantlöcher je HE ab y */
export const lochung = (n, q, von = 0) => { const l = [], v = N.vierkant; for (let i = 0; i < n; i++) for (const d of [N.loch1, N.loch1 + N.loch2, N.loch1 + 2 * N.loch2]) l.push(feldMitte(von + i * HE + d, q, v, v)); return l; };
/** Lochwinkel links (s = −1) oder rechts (s = 1); z = Vorderfläche, blick = 1 nach vorn, −1 nach hinten; y = Unterkante, u = Anfang der ersten HE ab Unterkante */
export function lochwinkel(b, { s, x = 0, y, l, u, n, z, blick, stoff = 'zink', t = M('profil19'), tiefe = M('winkelTiefe'), br = M('winkelBreite'), in: ziel }) {
  const innen = N.oeffnung / 2, aussen = innen + br, q = N.lochbreite / 2 - innen, u3 = s > 0 ? X : NX, v3 = blick > 0 ? Z : NZ, hoch = kreuz(u3, v3)[1] > 0;
  const seitlich = lochung(n, tiefe / 2, u), vorn = lochung(n, q, u), gem = { t, r: 2, laenge: l, in: ziel };
  // Winkel: Vorderschenkel mit Vierkantlochung, Seitenschenkel nach hinten; die Außenfläche ist die Bezugslinie, je nach Drehsinn vorwärts oder rückwärts
  if (hoch) b.kant('19-Zoll-Lochwinkel', stoff, { o: [x, y, z], u: u3, v: v3, punkte: [[aussen, -tiefe], [aussen, 0], [innen, 0]], loecher: [seitlich, vorn.map(k => k.map(p => ({ ...p, y: br - p.y, b: -p.b })))], ...gem });
  else b.kant('19-Zoll-Lochwinkel', stoff, { o: [x, y, z], u: v3, v: u3, punkte: [[0, innen], [0, aussen], [-tiefe, aussen]], loecher: [vorn, seitlich], ...gem });
}
export function traverse(b, { l, x, y, z, stoff = 'zink', in: ziel }) {
  const [h, d] = M('traverse'), t = M('traverseT'), n = Math.floor((l - 20) / 25), r0 = (l - (n - 1) * 25) / 2;
  b.kant('Traverse', stoff, { o: [x - l / 2, y, z], u: Y, v: Z, laenge: l, punkte: [[12, -d], [0, -d], [0, 0], [h, 0], [h, -d], [h - 12, -d]].reverse(), t, r: 2, loecher: [null, null, reihe(n, r0, h / 2, 25, 0, (a, c) => feldMitte(a, c, 9.5, 9.5))], in: ziel });
}
/** Vier Lochwinkel mit Traversen; yu/yo = lichter Bereich, n = HE. Rückgabe: Lage für Einbauten */
export function ebenen(b, { yu, yo, n, x = 0, zv, abstand, traversen = 0, br, t, tiefe, in: ziel }) {
  const l = yo - yu, u = Math.max(0.2, (l - n * HE) / 2), g = b.gruppe('19-Zoll-Ebenen', [0, 0, 0], { in: ziel }), zh = zv - abstand;
  for (const [z, blick] of abstand ? [[zv, 1], [zh, -1]] : [[zv, 1]]) { for (const s of [-1, 1]) { lochwinkel(b, { s, x, y: yu, l, u, n, z, blick, br, t, tiefe, in: g }); b.schild('HE-Skala', `he|${n}`, blick > 0 ? { o: [x + (s < 0 ? -225 - 22.6 : 225 + 12.2), yu + u, z + 0.05], b: 10, h: n * HE, in: g } : { o: [x + (s < 0 ? -225 - 12.2 : 225 + 22.6), yu + u, z - 0.05], u: NX, b: 10, h: n * HE, in: g }); }
    if (traversen) {
      const zt = z - blick * M('winkelTiefe'), aussen = N.oeffnung / 2 + (br || M('winkelBreite')), halb = traversen / 2;
      for (const y of [yu, yo - M('traverse')[0]]) { if (traversen > 560) traverse(b, { l: traversen, x: 0, y, z: zt + (blick > 0 ? 0 : M('traverse')[1]), in: g });
        for (const s of [-1, 1]) { const xa = x + s * aussen, h = M('traverse')[0]; if (traversen > 560) { const w = blick > 0 ? [zt, zt + 40] : [zt - 40, zt]; b.kasten('Befestigungswinkel', 'zink', Math.min(xa, xa + s * 2), Math.max(xa, xa + s * 2), y, y + h, ...w, { r: 3, in: g }); b.kasten('Befestigungswinkel', 'zink', Math.min(xa + s * 2, xa + s * 30), Math.max(xa + s * 2, xa + s * 30), y, y + h, blick > 0 ? zt : zt - 2, blick > 0 ? zt + 2 : zt, { r: 3, in: g }); b.schraube([xa + s * 17, y + h / 2, blick > 0 ? zt + 2 : zt - 2], blick > 0 ? 'z' : '-z', { d: 12, kopf: 4, in: g }); }
          else if (halb - s * x > aussen) b.kasten('Einbauwinkel', 'zink', Math.min(xa, s * halb), Math.max(xa, s * halb), y + 4, y + 34, Math.min(zt, z), Math.max(zt, z), { in: g }); } } } }
  return { zv, zh, y: yu + u, n, x, gruppe: g };
}

/* ---------- Türen ---------- */
/** Schwenkhebelgriff (Zukaufteil) in der Türebene: Mitte x, y, Fläche z = 0, nach vorn */
export function griff(b, ziel, x, y, art = 'standard') {
  const [B, H] = art === 'elock' ? [40, 240] : M('griff');
  b.prisma('Griffmulde', 'schwarz', { o: [x, y, 0], t: 5, kontur: langloch(0, 0, H, B, true), in: ziel }); b.prisma('Griffmulde', 'schwarz', { o: [x, y, 5], t: 4, kontur: langloch(0, 0, H - 3, B - 3, true), loecher: [langloch(0, art === 'elock' ? 0 : 4, H - 24, B - 11, true)], in: ziel, still: true });
  if (art === 'elock') { b.prisma('Hebel', 'schwarz', { o: [x, y, 5], t: 17, kontur: langloch(0, 0, H - 26, B - 13, true), in: ziel, still: true }); b.prisma('Hebelauflage', 'edelstahl', { o: [x, y, 22], t: 1, kontur: feldMitte(0, -18, B - 16, 128, 9), in: ziel, still: true }); b.zylinder('Leuchtring', 'led:#DFF6FF', 25, 0.8, [x, y + 78, 22], 'z', { innen: 20, in: ziel, still: true }); b.zylinder('Taster', 'edelstahl', 19, 1, [x, y + 78, 22], 'z', { in: ziel, still: true }); return; }
  b.prisma('Schwenkhebel', 'schwarz', { o: [x, y + 12, 5], t: 10, kontur: langloch(0, 0, H - 56, B - 13, true), in: ziel, still: true }); b.prisma('Schwenkhebel', 'schwarz', { o: [x, y + 12, 15], t: 2, kontur: langloch(0, 0, H - 60, B - 17, true), in: ziel, still: true });
  b.prisma('Zylinderabdeckung', 'matt', { o: [x, y - 62, 5], t: 8, kontur: feldMitte(0, 0, B - 14, 34, 9), in: ziel, still: true }); b.dreh('Profilhalbzylinder', 'messing', [[17, 0.8]], [x, y - 58, 13], 'z', { in: ziel, still: true }); b.kasten('Schlüsselkanal', 'schwarz', x - 0.6, x + 0.6, y - 62, y - 54, 13.8, 13.85, { in: ziel, still: true });
}
/** Scharnier außen an der Türkante (Zukaufteil); s = Bandseite (1 rechts), Türgruppe hat den Drehpunkt als Nullpunkt */
function scharnier(b, tuer, fest, s, y, dreh) {
  const h = M('scharnierH'), w = M('scharnierB'); // Drehpunkt im Nullpunkt der Türgruppe; Türfläche liegt bei −dreh.z
  const x0 = s > 0 ? -w + 5 : -5, f = -dreh.z; b.kasten('Scharnier Tür', 'schwarz', x0, x0 + w, y - h / 2, y + h / 2 - 20, f, f + 7, { r: 1.5, achse: 'z', in: tuer }); b.zylinder('Scharnierauge', 'schwarz', 13, h - 20, [0, y - h / 2, 0], 'y', { in: tuer, still: true });
  b.zylinder('Scharnierstift', 'edelstahl', 6, h + 2, [0, y - h / 2 - 1, 0], 'y', { in: tuer, still: true });
  const [px, py, pz] = dreh.welt; b.zylinder('Scharnier Rahmen', 'schwarz', 13, 19, [px, py + y + h / 2 - 19.5, pz], 'y', { in: fest, still: true }); b.kasten('Scharnier Rahmen', 'schwarz', px + (s > 0 ? -w + 5 : -5), px + (s > 0 ? 5 : w - 5), py + y + h / 2 - 19.5, py + y + h / 2 - 0.5, pz - 6 * Math.sign(dreh.z) - (dreh.z > 0 ? 20 : -14), pz, { r: 1, achse: 'z', in: fest, still: true });
}
/** Eine Tür. art: loch | glas | zu; y0/h Unterkante und Höhe, x0/w linke Kante und Breite von vorn gesehen; band: 'rechts' | 'links' */
export function tuer(b, ziel, { id, name, art, x0, w, y0, h, z, band = 'rechts', schwarz, griffArt = 'standard', griffY = null, mitGriff = true, scharniere = 3, vorsatz = null }) {
  void schwarz; const stoff = ziel.lack, r = band === 'rechts', dz = 7, px = r ? x0 + w + 2 : x0 - 2, g = b.gruppe(name, [px, y0, z + dz], { in: ziel.g, bewegung: { art: 'tuer', id, name, winkel: r ? -130 : 130 } });
  const lx = r ? -w - 2 : 2, t = M('tuerBlech'), f = -dz, rs = M('lochRandS'), rh = M('lochRandH'), cx = w / 2, cy = h / 2; let feld = null, loecher = [];
  const gx = r ? M('griffX') : w - M('griffX'), gy = griffY ?? h / 2;
  if (art === 'loch') feld = { form: 'sechseck', loch: N.sechs, teilung: N.teilung, x: cx, y: cy, b: w - 2 * rs, h: h - 2 * rh };
  const sb = Math.min(M('scheibe'), w - 2 * rs), sr = M('scheibeRand'); if (art === 'glas') loecher.push(rechteck(cx - sb / 2, sr, cx + sb / 2, h - sr, 2));
  if (mitGriff) loecher.push(feldMitte(gx, gy, 22, 150, 3));
  if (vorsatz) loecher.push(...(vorsatz.loecher || []));
  b.wanne(`${name} Blech`, stoff, { o: [lx, 0, f], b: w, h, t, r: 1.5, kanten: { links: M('tuerKante'), rechts: M('tuerKante'), oben: M('tuerKante'), unten: M('tuerKante') }, loecher, feld, in: g });
  if (art === 'glas') { const u = M('glasRand'); b.kasten('Sichtscheibe ESG', 'glas', lx + cx - sb / 2 - u, lx + cx + sb / 2 + u, sr - u, h - sr + u, f - t - M('glas') - 0.5, f - t - 0.5, { r: 3, in: g }); }
  // Umlaufende Dichtung und Versteifungsrahmen mit 25-mm-Raster auf der Rückseite
  const ds = 9, d1 = f - M('tuerKante')[0]; for (const [a0, a1, c0, c1] of [[16, w - 16, 16, 16 + ds], [16, w - 16, h - 16 - ds, h - 16], [16, 16 + ds, 16 + ds, h - 16 - ds], [w - 16 - ds, w - 16, 16 + ds, h - 16 - ds]]) b.kasten('Dichtung', 'schaum', lx + a0, lx + a1, c0, c1, d1 - 2, d1 + 7, { r: 0, in: g, still: true });
  const vr = 34, vb = 22; if (w > 260 && h > 260) for (const s of ['l', 'r', 'u', 'o']) { const senk = s === 'l' || s === 'r', l = (senk ? h : w - 2 * vb) - 2 * vr, n = Math.floor((l - 10) / 25), a0 = (l - (n - 1) * 25) / 2, loch = [null, reihe(n, a0, vb / 2, 25, 0, (a, c) => kreis(a, c, 5)), null], pk = [[0, 12], [0, 0], [vb, 0], [vb, 12]], q = f - t - 13;
    if (senk) b.kant('Versteifung', stoff, { o: [lx + (s === 'l' ? vr : w - vr - vb), h - vr, q], u: X, v: Z, laenge: l, punkte: pk, t: 1.5, r: 1.5, loecher: loch, in: g }); else b.kant('Versteifung', stoff, { o: [lx + vr + vb, s === 'u' ? vr : h - vr - vb, q], u: Y, v: Z, laenge: l, punkte: pk, t: 1.5, r: 1.5, loecher: loch, in: g }); }
  if (mitGriff) { const gg = b.gruppe('Griff', [lx, 0, f], { in: g }); griff(b, gg, gx, gy, griffArt); const xs = lx + (r ? 25 : w - 25);
    b.kasten('Schließstange', 'zink', xs - 8, xs + 8, 30, h - 30, f - 21, f - 18, { in: g, still: true }); b.kasten('Schlosskasten', 'zink', xs - 13, xs + 13, gy - 60, gy + 60, f - 26, f - 4, { r: 2, in: g, still: true });
    const ns = h > 1400 ? 4 : 2; for (let i = 0; i < ns; i++) { const y = 70 + i * (h - 140) / (ns - 1); b.kasten('Schließrolle', 'schwarz', xs - 9, xs + 9, y - 14, y + 14, f - 32, f - 21, { r: 2, in: g, still: true }); } }
  const rd = M('scharnierRand'); for (let i = 0; i < scharniere; i++) scharnier(b, g, ziel.g, r ? 1 : -1, rd + i * (h - 2 * rd) / (scharniere - 1), { z: dz, welt: [px, y0, z + dz] });
  if (vorsatz?.bauen) vorsatz.bauen(b, g, lx, f);
  return g;
}

/* ---------- Verkleidung ---------- */
export function seitenwand(b, ziel, s, { F, A, C, y0, blech = M('wandBlech'), teile = 1, stoff, vorsatz = null }) {
  const vor = M('wandVor'), k = vor + M('stufe') - 1.5, gap = 1, breite = (F - 2) / teile - (teile > 1 ? gap / 2 : 0);
  for (let i = 0; i < teile; i++) { const z0 = -F / 2 + 1 + i * ((F - 2) / teile + (teile > 1 ? gap / 2 : 0)), h = A - 2, xs = [18, breite - 18], ys = h > 1500 ? [120, h / 2, h - 120] : [120, h - 120], loecher = xs.flatMap(a => ys.map(c => kreis(a, c, 6.5)));
    const g = b.gruppe('Seitenwand', s > 0 ? [C / 2 + vor, y0 + 1, z0 + breite] : [-C / 2 - vor, y0 + 1, z0], { dreh: [0, s > 0 ? 90 : -90, 0], in: ziel });
    b.wanne('Seitenwand', stoff, { b: breite, h, t: blech, r: 1, kanten: { links: [k, 12], rechts: [k, 12], oben: [k, 12], unten: [k, 12] }, loecher: [...loecher, ...(vorsatz?.loecher(breite, h) || [])], in: g }); vorsatz?.bauen(b, g, breite, h);
    for (const a of xs) for (const c of ys) b.schraube([a, c, -0.1], 'z', { d: 11, kopf: 2.2, stoff: stoff === 'lack:9005' ? 'schwarz' : 'chrom', in: g }); }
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
/** Dach, zweiteilig (vorn geschlossen mit Lüfterfeld, hinten Kabeleinführung) oder geschlossen */
export function dach(b, ziel, { C, F, y, stoff, zu = false, luefterZahl = 0, T, B }) {
  const t = M('dachBlech'), h = M('dach'), f = F + 2 * M('tuerVor') - 1, k = [], g = b.gruppe('Dach', [0, y, 0], { in: ziel }), zt = zu ? null : -f / 2 + 236;
  // Blech liegt in der Ebene z/x (Sichtseite nach oben): u = z, v = x
  const teile = zu ? [[-f / 2, f / 2]] : [[-f / 2, zt - 0.5], [zt + 0.5, f / 2]], fd = 119;
  const felder = zu ? [] : [-1, 0, 1].flatMap(i => (T >= 800 ? [0.5, -0.5] : [0]).map(j => [zt + 40 + (f / 2 - zt - 40) / 2 + j * 175 - 10, i * Math.min(165, C / 3.6)])).slice(0, T <= 600 ? 3 : 6), an = felder.slice(0, 0); void an;
  // Reihenfolge der Lüfter: symmetrisch zur Mitte
  const folge = felder.length === 3 ? [1, 0, 2] : [2, 3, 0, 4, 1, 5], besetzt = new Set(folge.slice(0, luefterZahl));
  teile.forEach(([z0, z1], i) => { const loecher = [], b0 = z1 - z0;
    if (!zu && i === 0) loecher.push(rechteck(45, C / 2 - 200, 95, C / 2 + 200, 3));
    if (!zu && i === 1) felder.forEach(([fz, fx], n) => { const cx = fx + C / 2, cz = fz - z0; if (besetzt.has(n)) { loecher.push(kreis(cz, cx, 113)); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) loecher.push(kreis(cz + a * 52.5, cx + c * 52.5, 4.5)); } else for (let v = 0; v < 4; v++) { const a = v * Math.PI / 2; loecher.push(schlitzBogen(cz, cx, fd / 2, a + 0.06, a + Math.PI / 2 - 0.06)); } });
    if (!zu && i === 1 && B >= 700) for (const s of [0, 1]) for (const [p, q, r2, w] of [[b0 / 2 - 200, s ? C - 95 : 45, b0 / 2 + 200, s ? C - 45 : 95]]) loecher.push(langloch((p + r2) / 2, q, r2 - p - 12, 0.6), langloch((p + r2) / 2, w, r2 - p - 12, 0.6), langloch(p, (q + w) / 2, w - q - 12, 0.6, true), langloch(r2, (q + w) / 2, w - q - 12, 0.6, true));
    b.wanne(i ? 'Dach vorn' : zu ? 'Dach' : 'Dach hinten', stoff, { o: [-C / 2, h, z0], u: Z, v: X, b: b0, h: C, t, r: 1.5, kanten: { ...(i === 0 ? { links: [h + 12] } : {}), ...(i === teile.length - 1 ? { rechts: [h + 12] } : {}) }, loecher, in: g }); });
  // Befestigung M12 auf den Eckverbindern
  for (const sx of [1, -1]) for (const sz of [1, -1]) b.dreh('Dachbefestigung M12', 'zink', [[24, 1.5], [19, 4.5]], [sx * (C / 2 - 31.25), h, sz * (F / 2 - 31.25)], 'y', { in: g, still: true });
  if (!zu) buerste(b, g, -200, 200, -f / 2 + 45, -f / 2 + 95, h - t);
  felder.forEach(([fz, fx], n) => { if (besetzt.has(n)) luefter(b, g, [fx, h - t - 0.2, fz]); });
  return g;
}
export const schlitzBogen = (cx, cy, r, a0, a1) => { const b = Math.tan((a1 - a0) / 4), w = 0.3, q = (rr, a) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; return vieleck([[...q(r + w, a0), b], [...q(r + w, a1), 0], [...q(r - w, a1), -b], [...q(r - w, a0), 0]]); };
export function fuesse(b, ziel, xs, zs, h, { d = M('fussD'), rolle = false } = {}) {
  const g = b.gruppe('Füße', [0, 0, 0], { in: ziel });
  for (const x of xs) for (const z of zs) { if (rolle) { b.dreh('Lenkrolle', 'zink', [[0, h - 8], [60, 3], [70, 5]], [x, 0, z], 'y', { in: g }); b.zylinder('Rad', 'matt', 75, 24, [x - 12, 37.5, z - 18], 'x', { in: g, still: true }); b.zylinder('Radnabe', 'grau', 34, 26, [x - 13, 37.5, z - 18], 'x', { in: g, still: true }); for (const s of [-1, 1]) b.kasten('Gabel', 'zink', x + s * 17 - 1.5, x + s * 17 + 1.5, 28, h - 8, z - 30, z + 22, { r: 8, achse: 'x', in: g, still: true }); continue; }
    b.dreh('Nivellierfuß M12', 'zink', [[d, 2.5], [d * 0.8, 1.5], [22, 3], [12, Math.max(6, h - 7 + 12)]], [x, 0, z], 'y', { in: g }); b.zylinder('Schutzkappe', 'matt', d + 1, 1, [x, 0, z], 'y', { in: g, still: true }); }
}
/** Sockel 100 oder 200 mm: vier Ecken und vier Blenden; belueftet = Schlitze vorn und hinten */
export function sockel(b, ziel, { C, F, y, h = M('sockel'), stoff, belueftet, sf = 1 }) {
  const t = M('sockelBlech'), g = b.gruppe('Sockel', [0, y, 0], { in: ziel }), e = 120, q = 0.75; void sf;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const u = sx > 0 ? NX : X, v = sz > 0 ? NZ : Z, w = kreuz(u, v)[1] > 0, [u1, v1] = w ? [u, v] : [v, u]; b.kant('Sockelecke', stoff, { o: [sx * C / 2, 1, sz * F / 2], u: u1, v: v1, laenge: h - 2, punkte: [[0, e], [0, 0], [e, 0]], t: 2, r: 2, loecher: [[kreis(h / 2 - 1, 40, 7)], [kreis(h / 2 - 1, e - 40, 7)]], in: g }); }
  const blende = (l, luft) => { const lo = []; if (luft) { const [sl, sh, tl, th] = M('sockelSchlitz'), nr = h >= 150 ? 12 : 6; for (let r = 0; r < nr; r++) { const n = Math.floor((l - 140 - (r % 2) * tl) / tl); for (let i = 0; i < n; i++) lo.push(langloch(l / 2 + (i - (n - 1) / 2) * tl, h / 2 + (r - (nr - 1) / 2) * th, sl, sh)); } } for (const a of [38, l - 38]) lo.push(kreis(a, h / 2 - 1, 7)); return lo; };
  const front = C, seite = F - 4;
  for (const s of [1, -1]) { const p = b.gruppe('Sockelblende', [-s * front / 2, q, s * (F / 2 + 1.7)], { dreh: [0, s > 0 ? 0 : 180, 0], in: g }); b.wanne('Sockelblende vorn/hinten', stoff, { b: front, h: h - 2 * q, t, r: 1.5, kanten: { oben: [15], unten: [15] }, loecher: blende(front, belueftet), in: p }); for (const a of [38, front - 38]) b.schraube([a, h / 2 - 1, -0.1], 'z', { d: 12, kopf: 2.4, in: p }); }
  for (const s of [1, -1]) { const p = b.gruppe('Sockelblende', [s * (C / 2 + 1.7), q, s * seite / 2], { dreh: [0, s > 0 ? 90 : -90, 0], in: g }); b.wanne('Sockelblende seitlich', stoff, { b: seite, h: h - 2 * q, t, r: 1.5, kanten: { oben: [15], unten: [15] }, loecher: blende(seite, false), in: p }); for (const a of [38, seite - 38]) b.schraube([a, h / 2 - 1, -0.1], 'z', { d: 12, kopf: 2.4, in: p }); }
}
/** Ganzer Schrank. o: { B, H, T, farbe, vorn, hinten (loch | glas | zu | wand | ohne), geteiltV, geteiltH, seiten, sockel (0 | 100 | 200), sockelLuft, luefter, dachZu, wand54, faecher (1–3), bodenblech, griff }
    versatz: Lage in einer Schrankreihe. Rückgabe: Einbauebenen je Fach */
export function schrank(b, o, versatz = 0, wurzel = b.wurzel) {
  const g = b.gruppe('Schrank', [versatz, 0, 0], { in: wurzel }), m = masse(o), { C, F, A, D, BH, p } = m, stoff = 'lack:' + o.farbe, fuss = o.rollen ? 100 : M('fuss'), y0 = fuss + (o.sockel || 0), ziel = { g, lack: stoff }, id = o.id || '';
  fuesse(b, g, [-C / 2 + 31.25, C / 2 - 31.25], [-F / 2 + 31.25, F / 2 - 31.25], fuss, { rolle: o.rollen }); if (o.sockel) sockel(b, g, { C, F, y: fuss, h: o.sockel, stoff, belueftet: o.sockelLuft });
  rahmen(b, o, y0, stoff, g); if (o.dach !== false) dach(b, g, { C, F, y: y0 + A, stoff, zu: o.dachZu, luefterZahl: +o.luefter || 0, T: o.T, B: o.B });
  if (o.bodenblech) b.wanne('Bodenblech', 'zink', { o: [-C / 2 + p, y0 + 12, -F / 2 + p], u: Z, v: X, b: F - 2 * p, h: C - 2 * p, t: 1.5, r: 1.5, kanten: { links: [12], rechts: [12], oben: [12], unten: [12] }, in: g });
  const k = o.faecher || 1, l0 = M('tuerLuft'), th = A - 2 * l0, trenn = k === 1 ? [0, th] : k === 2 ? [0, th / 2, th] : [0, ...M('colo3').map(v => v * th / 1997), th];
  for (const [seite, art, geteilt] of [[1, o.vorn, o.geteiltV], [-1, o.hinten, o.geteiltH]]) { if (!art || art === 'ohne') continue; const seiteG = seite > 0 ? g : b.gruppe('Rückseite', [0, 0, 0], { dreh: [0, 180, 0], in: g }), z = F / 2 + M('tuerVor'), wo = seite > 0 ? 'Fronttür' : 'Rücktür', ids = seite > 0 ? 'v' : 'h', zl = { g: seiteG, lack: stoff };
    if (art === 'wand') { b.wanne('Rückwand', stoff, { o: [-C / 2 + l0, y0 + l0, z], b: C - 2 * l0, h: th, t: 1.5, r: 1.5, kanten: { links: [23, 14], rechts: [23, 14], oben: [23, 14], unten: [23, 14] }, in: seiteG }); continue; }
    for (let i = 0; i < k; i++) { const u = trenn[i] + (i ? 1.5 : 0), h = trenn[i + 1] - (i < k - 1 ? 1.5 : 0) - u, gem = { art, y0: y0 + l0 + u, h, z, griffArt: o.griff, scharniere: h > 900 ? 3 : 2 }, nm = k > 1 ? ` Fach ${i + 1}` : '';
      if (geteilt) { const w = (C - 2 * l0 - 1.5) / 2; tuer(b, zl, { ...gem, id: `${id}${ids}${i}l`, name: `${wo}${nm} links`, x0: -C / 2 + l0, w, band: 'links', mitGriff: false }); tuer(b, zl, { ...gem, id: `${id}${ids}${i}r`, name: `${wo}${nm} rechts`, x0: 0.75, w, band: 'rechts' }); }
      else tuer(b, zl, { ...gem, id: `${id}${ids}${i}`, name: wo + nm, x0: -C / 2 + l0, w: C - 2 * l0, band: 'rechts', vorsatz: seite > 0 ? o.vorsatz : null }); } }
  if (o.seiten) for (const s of o.seiten === 'links' ? [-1] : o.seiten === 'rechts' ? [1] : [-1, 1]) seitenwand(b, g, s, { F, A, C, y0, blech: o.wand54 ? M('wandBlech54') : M('wandBlech'), teile: o.T >= M('wandTeilung') ? 2 : 1, stoff, vorsatz: o.wandVorsatz });
  // 19-Zoll-Ebenen, bei Colocation je Fach mit geschlossenem Trennboden
  const zv = F / 2 - (o.rahmenVorn || M('vorn')), abstand = M('ebene')[o.T] || 747, x = o.B === 700 ? 50 : 0, l = [];
  for (let i = 0; i < k; i++) { const yu = i ? y0 + l0 + trenn[i] + 12 : y0 + p, yo = i < k - 1 ? y0 + l0 + trenn[i + 1] - 12 : y0 + p + BH, he = o.heJeFach?.[i] || Math.floor((yo - yu) / HE + 1e-6); if (o.ebenen !== false) l.push(ebenen(b, { yu, yo, n: k === 1 ? (HE_ZAHL[o.H] || he) : Math.min(he, Math.floor((yo - yu) / HE)), x, zv, abstand, traversen: D, in: g }));
    if (i) b.wanne('Trennboden', 'zink', { o: [-C / 2 + p + 1, y0 + l0 + trenn[i] + 9, -F / 2 + p + 1], u: Z, v: X, b: F - 2 * p - 2, h: C - 2 * p - 2, t: 1.5, r: 1.5, kanten: { links: [18, 12], rechts: [18, 12], oben: [18, 12], unten: [18, 12] }, in: g }); }
  return { g, ...m, y0, ebenen: l, oben: y0 + A, ziel, stoff };
}
