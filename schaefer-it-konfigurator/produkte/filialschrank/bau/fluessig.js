/* =====================================================================
   Flüssigkeitskühlung: InRack DLC (Standard, Extreme), Manifold, Schläuche, ProtectaCool Rack
   ---------------------------------------------------------------------
   Maße: masse.js (Gruppe kuehl). InRack DLC nach der Maßzeichnung der Bedienungsanleitung S. 16 und den Bildern S. 13 bis 26,
   Manifold nach Cooling-Katalog S. 63 und Produktfoto, ProtectaCool nach den Produktfotos (Cooling-Katalog S. 64/65).
   Inhalt: inRackDlc · manifold · schlauch · dlcVerteilung · protecta
   ===================================================================== */
import { X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, vieleck, lageVon, anwenden } from './kern.js';
import { mass } from './masse.js';
const M = n => mass('kuehl', n);
const VOR = '#2F7FD0', RUECK = '#C8372D';

/* ---------- InRack DLC ---------- */
/** Lüftungsfeld aus 4 × 4 schrägen Langlöchern um x, y (Breite × Höhe b × h) */
function schlitzfeld(x, y, b, h) {
  const l = [], c = Math.SQRT1_2, dreh45 = (k, mx, my) => k.map(p => ({ x: mx + (p.x + p.y) * c, y: my + (p.y - p.x) * c, b: p.b }));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) l.push(dreh45(langloch(0, 0, 11, 4.6), x + (i - 1.5) * b / 3.9 + (j % 2 ? 1.6 : -1.6), y + (j - 1.5) * h / 3.9));
  return l;
}
/** Einschub 6 HE. z = 0 ist die 19-Zoll-Ebene, y = Unterkante; die Haube steht 110 mm vor. klar = Gehäuse durchsichtig, innen = Innenleben bauen.
    Rückgabe: L = Anschlüsse in Schranklage [{ x, y, z, name }], z = Ende des Stutzens */
export function inRackDlc(b, ziel, { art, x = 0, y, z, klar = false, innen = true }) {
  const [B, H, T] = M('dlc'), ex = art === 'extreme', g = b.gruppe(`InRack DLC ${ex ? 'Extreme' : 'Standard'}`, [x, y, z], { in: ziel }), fern = b.fern;
  const zf = 110, zr = zf - T, [st, sx, hSt, hEx] = M('dlcStufe'), tiefer = ex ? sx : st, hs = ex ? hEx : hSt, F = M('dlcFront'), A = B / 2, haut = klar ? 'acryl:#AEB9C4' : 'lack:9005';
  const aus = anschluesse(ex).map(a => ({ ...a, z: a.y > hs ? zr : zr + tiefer, lang: ex && a.y > hs ? 38 : 24.5 }));
  gehaeuse(b, g, { B, H, A, zr, tiefer, hs, haut, ex, fern });
  haube(b, g, { B, H, A, zf, F, haut, ex, fern });
  // Rückseite: Stutzen, Anschlussfeld, Entlüftung
  for (const a of aus) {
    b.dreh(`Stutzen ${a.name}`, 'messing', [[43, a.lang, 32]], [a.x, a.y, a.z], '-z', { in: g });
    if (fern) continue;
    b.dreh('Dichtring', 'gummi:#1F6B3A', [[52, 3, 43.4]], [a.x, a.y, a.z], '-z', { in: g });
    b.dreh(`Rohr ${a.name}`, 'kupfer', [[35, 70, 32]], [a.x, a.y, a.z + 1.6], 'z', { in: g });
  }
  if (!fern) { rueckseite(b, g, { H, zr, tiefer, ex }); halterung(b, g, { A, H }); if (innen) innenleben(b, g, { A, zr, ex, aus, klar }); }
  return { g, L: aus.map(a => ({ x: x + a.x, y: y + a.y, z: z + a.z - a.lang, name: a.name })) };
}
/** Anschlüsse in Geräteansicht von vorn (x nach rechts). Beim Standard liegen die Paare symmetrisch, die Zuordnung links Vorlauf ist angenommen */
function anschluesse(ex) {
  const namen = ex ? ['Sekundär Rücklauf', 'Sekundär Vorlauf', 'Primär Vorlauf', 'Primär Rücklauf'] : ['Primär Rücklauf', 'Primär Vorlauf', 'Sekundär Rücklauf', 'Sekundär Vorlauf'];
  return M(ex ? 'dlcExtreme' : 'dlcStandard').map(([px, py], i) => ({ x: px, y: py, name: namen[i] }));
}
function gehaeuse(b, g, { B, H, A, zr, tiefer, hs, haut, ex, fern }) {
  const t = 1.5, stufe = hs + 22, zu = -1, seite = [[zr + tiefer + 1.6, 1.6], [zu, 1.6], [zu, H - 1.6], [zr + 1.6, H - 1.6], [zr + 1.6, stufe + 1.8], [zr + tiefer + 1.6, hs + 1.8]];
  // Seitenbleche mit abgesetzter Rückseite; Lüftungsfelder hinter der Haube, beim Standard dazu ein Lüfter
  for (const s of [-1, 1]) {
    const loecher = fern ? [] : [-70, -122].flatMap(px => [H - 62, H - 112].flatMap(py => schlitzfeld(px, py, 38, 38)));
    if (!fern && !ex && s < 0) loecher.push(...[0, 1, 2, 3].flatMap(r => reihe(r ? r * 7 : 1, 0, 0, 0, 0, (_, __, i) => { const w = i / (r * 7 || 1) * 2 * Math.PI; return kreis(-410 + Math.cos(w) * r * 16, 150 + Math.sin(w) * r * 16, 10); })));
    b.prisma('Seitenblech', haut, { o: [s > 0 ? A : -A + t, 0, 0], u: Z, v: Y, t, kontur: vieleck(seite), loecher, blech: true, in: g });
  }
  b.wanne('Deckel', haut, { o: [-A, H, zr], u: Z, v: X, b: zu - zr, h: B, t, r: 1.5, kanten: fern ? {} : { links: [12] }, loecher: [], in: g });
  b.kasten('Bodenblech', haut, -A + t, A - t, 0, t, zr + tiefer + 1.6, zu, { in: g });
  // Rückwand oben, Schräge und untere Rückwand mit Ausklinkung in der Mitte
  const rund = (von, bis, dy) => anschluesse(ex).filter(a => a.y > von && a.y < bis).map(a => kreis(A - a.x, a.y - dy, 47));
  b.prisma('Rückwand oben', haut, { o: [A, stufe + 1.8, zr + t], u: NX, v: Y, t, kontur: rechteck(0, 0, B, H - stufe - (fern ? 3.4 : 15)), loecher: rund(hs, H, stufe + 1.8), blech: true, in: g });
  b.prisma('Rückwand unten', haut, { o: [A, 1.6, zr + tiefer + t], u: NX, v: Y, t, kontur: vieleck([[0, 0], [A - 36, 0], [A - 18, 17], [A + 18, 17], [A + 36, 0], [B, 0], [B, hs - 1.6], [0, hs - 1.6]]), loecher: rund(0, hs, 1.6), blech: true, in: g });
  const l = Math.hypot(22, tiefer); b.prisma('Rückwand Schräge', haut, { o: [-A, hs, zr + tiefer + t], u: X, v: [0, 22 / l, -tiefer / l], t, kontur: rechteck(0, 0, B, l), blech: true, in: g });
}
function haube(b, g, { B, H, A, zf, F, haut, ex, fern }) {
  const t = 1.5, [ab, ah] = F.anzeige, [sb, sh] = F.schirm, [gb, gh, gp, gn] = M('dlcGitter'), rand = ex ? { l: 6, o: 13, u: 1.5 } : { l: 10, o: 12, u: 11 };
  const ax = ex ? F.links[0] : (B - ab) / 2, ay = H - F.links[1] - ah, x0 = (B - (gn - 1) * gp) / 2, mitten = ex && !fern ? Array.from({ length: gn }, (_, i) => [x0 + i * gp, 24]) : [];
  b.wanne('Fronthaube', haut, { o: [-A, 0, zf], b: B, h: H, t, r: 1.5, kanten: { links: [zf + 1], rechts: [zf + 1], oben: [zf + 1], unten: [zf + 1] }, ecken: true, loecher: [feldMitte(ax + ab / 2, ay + ah / 2, ab - 18, ah - 18, 3), ...mitten.map(([mx, my]) => feldMitte(mx, my, gb + 4, gh, 2))], in: g });
  // Frontplatte mit Schräge oben rechts: dort sitzen zwei Taster
  const pb = B - 2 * rand.l, ph = H - rand.o - rand.u, f = F.fase, r = 7, q = Math.tan(Math.PI / 8), oben = [pb - f, ph], recht = [pb, ph - f];
  const kontur = vieleck([[r, 0], [pb - r, 0, q], [pb, r], recht, oben, [r, ph], [0, ph - r], [0, r, q]].map((p, i) => (i === 5 ? [r, ph, q] : p)));
  const ox = -A + rand.l, oy = rand.u, schrauben = [[14, 14], [pb - 14, 14], [14, ph / 2], [14, ph - 12], [pb / 2, ph - 12], [pb - f - 12, ph - 12], [pb - 12, ph - f - 14], ...(ex ? [] : [[pb / 2, 14]])];
  b.prisma('Frontplatte', klarOder(haut, 'pulver:#D3D6D9'), { o: [ox, oy, zf + 0.05], t: 2, kontur, loecher: [feldMitte(ax - rand.l + ab / 2, ay - rand.u + ah / 2, ab - 18, ah - 18, 3), ...mitten.flatMap(([mx, my]) => schlitzfeld(mx - rand.l, my - rand.u, gb, gh))], blech: true, in: g });
  if (mitten.length && !haut.startsWith('acryl')) b.kasten('Schacht', 'schwarz', -A + 20, A - 20, 3, 46, zf - 14, zf - 13, { in: g, still: true });
  b.prisma('Bedienteil', 'schwarz', { o: [-A + ax, ay, zf + 2.05], t: 6, kontur: rechteck(0, 0, ab, ah, 3), in: g });
  b.schild('Anzeige', 'bildschirm', { o: [-A + ax + (ab - sb) / 2, ay + (ah - sh) / 2 - 4, zf + 8.15], b: sb, h: sh, in: g });
  if (fern) return;
  for (const [px, py] of schrauben) b.schraube([ox + px, oy + py, zf + 2], 'z', { d: 7, kopf: 2, in: g });
  for (const [px, py] of [[B - 48, H - 27.5], [B - 23, H - 53]]) b.dreh('Taster', 'edelstahl', [[17, 2], [13, 3.5]], [-A + px, py, zf], 'z', { in: g });
}
const klarOder = (haut, stoff) => (haut.startsWith('acryl') ? 'pulver:#D9DCDF' : stoff);
/** 19-Zoll-Befestigung vorn und hinten, Auszugschienen */
/** Senkrechtes Kantprofil an einer Seite: punkte [z, Abstand nach außen], Material links der Laufrichtung; loecher[i]: x = Höhe, y = Abstand vom Schenkelanfang */
function seitlich(b, g, name, { s, o: [a, y, z], laenge, punkte, loecher = [] }) {
  if (s > 0) return b.kant(name, 'zink', { o: [a, y, z], u: Z, v: X, laenge, punkte, t: 2, r: 1.5, loecher, in: g });
  const n = punkte.length - 1, lang = i => Math.hypot(punkte[i + 1][0] - punkte[i][0], punkte[i + 1][1] - punkte[i][1]);
  return b.kant(name, 'zink', { o: [-a, y, z], u: NX, v: Z, laenge, punkte: punkte.map(([p, q]) => [q, p]).reverse(), t: 2, r: 1.5, loecher: Array.from({ length: n }, (_, i) => (loecher[n - 1 - i] || []).map(k => k.map(p => ({ x: p.x, y: lang(n - 1 - i) - p.y, b: -p.b })))), in: g });
}
function halterung(b, g, { A, H }) {
  const f = 482.6 / 2, L = mass('norm', 'lochbreite') / 2;
  for (const s of [-1, 1]) {
    for (const [pz, y0] of [[2, 6], [2, H - 66], [-747, 6], [-747, H - 66]]) { // vor der vorderen, hinter der hinteren 19-Zoll-Ebene
      seitlich(b, g, 'Befestigungswinkel', { s, o: [A, y0, pz], laenge: 60, punkte: [[-34, 0], [0, 0], [0, f - A]], loecher: [null, [12, 48].map(v => langloch(v, L - A, 10, 6.4))] });
    }
    b.kant('Auszugschiene', 'zink', { o: [s * (A + 2.2), 26, s > 0 ? -712 : -12], u: s > 0 ? X : NX, v: Y, laenge: 700, punkte: [[12, 44], [0, 44], [0, 0], [12, 0]], t: 1.8, r: 1.5, in: g });
  }
}
function rueckseite(b, g, { H, zr, tiefer, ex }) {
  const r = b.gruppe('Rückseite', [0, 0, zr], { dreh: [0, 180, 0], in: g }), feld = (name, stoff, px, py, w, h, z = 2, rr = 1.5) => b.kasten(name, stoff, px - w / 2, px + w / 2, py - h / 2, py + h / 2, ex && name !== 'Anschlussplatte' ? 1 : 0, z, { r: rr, achse: 'z', in: r });
  const stecker = (px, py) => { feld('Netzanschluss C14', 'schwarz', px, py, 28, 48, 2.4); b.kasten('Steckeröffnung', 'kunststoff:#050607', px - 10, px + 10, py - 14, py + 8, 2.4, 2.5, { in: r, still: true }); };
  if (ex) {
    feld('Anschlussplatte', 'pulver:#33363B', -92, 193, 150, 120, 1, 2);
    stecker(-140, 224); stecker(-140, 164);
    for (const [px, py, name] of [[-43, 234, 'RJ45'], [-43, 204, 'USB']]) { feld(name, 'schwarz', px, py, 24, 26, 2.4); b.kasten('Buchse', 'edelstahl', px - 6, px + 6, py - 6, py + 6, 2.4, 2.8, { in: r, still: true }); }
    feld('Klemmleiste 3-polig', 'kunststoff:#4CB25A', -43, 180, 24, 13, 9); feld('Klemmleiste 8-polig', 'kunststoff:#4CB25A', -44, 158, 40, 13, 9);
    for (const [py, stoff] of [[233, 'edelstahl'], [210, 'edelstahl'], [186, 'messing']]) b.dreh('Entlüftungsventil', stoff, [[13, 6], [9, 14]], [50, py, 0], 'z', { in: r });
  } else {
    for (const q of [0, 1, 2]) b.dreh('Kabelverschraubung M20', 'schwarz', [[26, 5], [22, 10], [12, 4]], [[130, 158, 187][q], H - 33, 0], 'z', { in: r });
    for (const q of [0, 1]) b.dreh('Entlüftungsventil', 'messing', [[13, 6], [9, 14]], [-187, H - 27 - q * 48, 0], 'z', { in: r });
  }
  b.dreh('Erdungspunkt M8', 'messing', [[17, 2], [8, 14]], [0, 34, -tiefer], 'z', { in: r });
  if (!ex) { // Steuerungseinheit: Netzanschlüsse und Klemmen an der Seite der Haube
    const s = b.gruppe('Steuerungsanschlüsse', [M('dlc')[0] / 2, 0, 0], { dreh: [0, 90, 0], in: g });
    for (const py of [176, 104]) { b.kasten('Netzanschluss C14', 'schwarz', -88, -60, py - 24, py + 24, 0, 2.4, { r: 2, achse: 'z', in: s }); b.kasten('Steckeröffnung', 'kunststoff:#050607', -84, -64, py - 14, py + 8, 2.4, 2.5, { in: s, still: true }); }
    const l = b.gruppe('Steuerungsklemmen', [-M('dlc')[0] / 2, 0, 0], { dreh: [0, -90, 0], in: g });
    for (const [py, w] of [[70, 22], [44, 42]]) b.kasten('Klemmleiste', 'kunststoff:#4CB25A', 66 - w / 2, 66 + w / 2, py - 7, py + 7, 0, 8, { r: 1, achse: 'z', in: l });
  }
}
/** Pumpen, Wärmeübertrager, Verrohrung, Steuerung */
function innenleben(b, g, { A, zr, ex, aus, klar }) {
  const ku = 'kupfer', d = 54, von = n => aus.find(a => a.name === n), fitting = (p, achse, l = 46) => b.dreh('Pressfitting', ku, [[d + 7, 7], [d + 3, l - 14], [d + 7, 7]], p, achse, { in: g });
  const leitung = (name, p, e = 60, q = d) => b.rohr(name, ku, q, p, { ecke: e, in: g });
  // Steuerung in der Haube und drei Pumpen dahinter
  b.kasten('Netzteil', 'zink', 40, 190, 20, 90, -18, 70, { in: g }); b.kasten('Steuerung', 'pulver:#C9CCCF', -190, 20, 70, 200, 34, 80, { r: 3, in: g });
  for (let i = 0; i < 3; i++) { const px = ex ? -176.5 + i * 84.5 : -130 + i * 84.5; b.dreh('Pumpe', 'schwarz', [[64, 24], [84, 66], [72, 30]], [px, ex ? 150 : 74, -140], 'z', { in: g }); b.kasten('Pumpenelektronik', 'matt', px - 26, px + 26, ex ? 193 : 117, ex ? 219 : 145, -132, -60, { r: 5, in: g }); }
  if (ex) {
    // Plattenwärmeübertrager längs, Rohre links daneben
    b.kasten('Plattenwärmeübertrager', 'pulver:#2A2F37', 36, 200, 40, 236, -700, -150, { r: 26, achse: 'z', in: g }); b.kant('Tragwinkel', 'zink', { o: [204, 34, -704], u: X, v: Y, laenge: 574, punkte: [[-170, 0], [10, 0], [10, 28]], t: 2, r: 2, in: g });
    const pv = von('Primär Vorlauf'), pr = von('Primär Rücklauf'), sv = von('Sekundär Vorlauf'), sr = von('Sekundär Rücklauf'), z0 = zr + 70;
    leitung('Primär Rücklauf', [[pr.x, pr.y, z0], [pr.x, pr.y, -640], [36, pr.y, -640]]);
    leitung('Primär Vorlauf', [[pv.x, pv.y, z0], [pv.x, pv.y, -330], [-40, pv.y, -330], [36, pv.y, -330]]);
    leitung('Sekundär Vorlauf', [[sv.x, sv.y, zr + 104], [sv.x, sv.y, -200], [-176.5, 150, -200], [-176.5, 150, -140.5]], 45); // vom Wärmeübertrager unten durch zu den Pumpen
    leitung('Sekundär Rücklauf', [[sr.x, sr.y, zr + 104], [sr.x, sr.y, -735], [-7.5, sr.y, -735], [-7.5, sr.y, -200], [-7.5, 150, -200], [-7.5, 150, -140.5]], 45);
    for (const [px, py, pz, a] of [[pr.x, pr.y, -780, 'z'], [pr.x, pr.y, -725, 'z'], [-40, pr.y, -640, 'x'], [pv.x, pv.y, -600, 'z'], [pv.x, pv.y, -420, 'z'], [-34, pv.y, -330, 'x'], [sv.x, sv.y, -520, 'z']]) fitting([px, py, pz], a);
    for (const [px, py, pz] of [[pv.x + 26, pv.y, -470], [-70, pr.y, -668]]) { b.dreh('Drucksensor', 'edelstahl', [[20, 12], [26, 26], [16, 14]], [px, py, pz], pz < -600 ? '-z' : 'x', { in: g }); b.rohr('Sensorkabel', 'kabel:#17181A', 5, Array.from({ length: 26 }, (_, i) => [px + (pz < -600 ? 0 : 72) + Math.cos(i * 0.7) * 17, Math.min(py + 34, 232) + i * 0.7, pz - (pz < -600 ? 72 : 0) + Math.sin(i * 0.7) * 17]), { ecke: 4, in: g, still: true }); }
    b.kasten('Kabelkanal', 'grau', -A + 6, -A + 26, 196, 226, -640, -240, { in: g });
    if (klar) b.rohr('Spiralkabel', 'kabel:#1C1E21', 4, Array.from({ length: 300 }, (_, i) => [-A + 40 + Math.cos(i * 0.9) * 9, 236 + Math.sin(i * 0.9) * 9, -200 - i * 1.4]), { ecke: 2, in: g, still: true });
  } else {
    // Flaches Ausdehnungsgefäß hinten, gedämmter Wärmeübertrager quer, Edelstahlschlauch
    b.dreh('Ausdehnungsgefäß', 'pulver:#BFC3C7', [[300, 12], [372, 26], [392, 44], [372, 26], [300, 12]], [0, 128, -560], 'y', { in: g }); b.dreh('Füllventil', 'messing', [[22, 8], [12, 9]], [120, 248.2, -500], 'y', { in: g });
    b.kasten('Wärmeübertrager, gedämmt', 'schaum', -190, 150, 24, 170, -330, -210, { r: 10, achse: 'x', in: g }); b.kasten('Regelventil', 'kunststoff:#2F8FB8', 160, 206, 100, 190, -330, -250, { r: 6, in: g });
    const sv = von('Sekundär Vorlauf'), sr = von('Sekundär Rücklauf'), pv = von('Primär Vorlauf'), pr = von('Primär Rücklauf'), z0 = zr + 130;
    for (const [a, px] of [[sv, -150], [sr, 60], [pv, -90], [pr, 120]]) leitung(a.name, [[a.x, a.y, z0], [a.x, a.y, z0 + 60], [px, a.y, z0 + 130], [px, a.y, -330]], 40, 35);
    b.rohr('Wellschlauch', 'edelstahl', 30, [[-150, 190, -300], [-40, 236, -360], [90, 226, -300], [183, 226, -290], [183, 190, -290]], { ecke: 30, in: g });
  }
}

/* ---------- Manifold ---------- */
/** Verteilrohr 50 × 50 mit Haltern oben und unten, Gesamtlänge 1.601 oder 1.906 mm. x, y, z: Rohrmitte, Unterkante des unteren Halters; seite: 1 = Kupplungen nach rechts, −1 = nach links;
    dreh: Drehung um die Hochachse in Grad, anschluss: Tri-Clamp unten oder oben. Rückgabe: { g, kupplungen: [[x, y, z] …] Spitzen von unten nach oben, anschluss: Tri-Clamp, richtung } in der Lage von „ziel“ */
export function manifold(b, ziel, { typ, uqd, x, y, z, kreis: kr = 'vor', anschluss = 'unten', seite = 1, dreh = 0 }) {
  const [B] = M('manifold'), L = M('manifoldH')[typ], L0 = M('manifoldRohr')[typ], n = M('manifoldN')[typ], p = M('manifoldP'), hh = (L - L0) / 2, [c1, c2] = M('clamp'), h = B / 2, st = 'edelstahl', farbe = kr === 'vor' ? VOR : RUECK, fern = b.fern;
  const g = b.gruppe(`Manifold ${typ}`, [x, y, z], { dreh: [0, dreh, 0], in: ziel }), oben = anschluss === 'oben', ab = v => hh + (oben ? L0 - v : v), hoehen = Array.from({ length: n }, (_, i) => ab(M('manifoldUnten') + i * p)).sort((a, c) => a - c), [uq, ul] = M('uqd')[uqd], tip = ul * 0.78, s = seite;
  // Quadratrohr mit Naht auf der Rückseite der Kupplungen, Endplatten
  const loch = fern ? null : [...hoehen.map(v => kreis(v - hh, h, uq * 0.62)), kreis(ab(M('manifoldTri')) - hh, h, 38)];
  b.kant('Verteilrohr', st, { o: [0, hh, 0], u: Z, v: X, laenge: L0, punkte: s > 0 ? [[0, -h], [h, -h], [h, h], [-h, h], [-h, -h], [-0.3, -h]] : [[0, h], [-h, h], [-h, -h], [h, -h], [h, h], [0.3, h]], t: 2, r: 2, loecher: [null, null, loch], in: g });
  for (const q of [hh, hh + L0 - 3]) b.kasten('Endplatte', st, -h + 2.2, h - 2.2, q, q + 3, -h + 2.2, h - 2.2, { in: g });
  // Halter: Kantblech mit Schräge, vorn Lasche mit zwei Schlitzen
  const schraeg = [feldMitte(h, Math.hypot(h + 4, hh - 16) / 2, 37, Math.hypot(h + 4, hh - 16) - 5, 4)]; // Durchgang der Entleerung in der unteren Schräge
  for (const u of [1, -1]) {
    const y0 = u > 0 ? hh + L0 : hh, pk = [[47, 9], [47, hh], [4, hh], [-h, 16], [-h, 0.2]].map(([a, c]) => [a * s, c * u]), um = s * u < 0;
    b.kant('Halter', 'zink', { o: [0, y0, -h], u: X, v: Y, laenge: 2 * h, punkte: um ? pk.reverse() : pk, t: 3, r: 3, loecher: u < 0 && !fern ? (um ? [null, schraeg] : [null, null, schraeg]) : [], in: g });
    b.prisma('Halter Lasche', 'zink', { o: [0, y0, h - 3], t: 3, kontur: vieleck([[-h + 3.2, 0.2], [h, 0.2], [43.8, 9], [43.8, hh - 6.4], [40.6, hh - 3.2], [7, hh - 3.2], [-h + 5.6, 16.5], [-h + 3.2, 11]].map(([a, c]) => [a * s, c * u])), loecher: fern ? [] : [16, 33].map(a => langloch(a * s, u * (hh - 20), 20, 7, true)), in: g });
  }
  // Kupplungen
  for (const v of hoehen) b.baustein(`uqd|${uqd}|${kr}|${fern ? 1 : 0}`, `UQD${uqd} Kupplung`, (q, b) => kupplung(b, q, { d: uq, l: tip, farbe }), { pos: [s * h, v, 0], dreh: [0, s > 0 ? 0 : 180, 0], in: g, grob: fern });
  // Wasseranschluss Tri-Clamp, Kugelhahn mit Entleerung unten, Entlüftung oben
  const yt = ab(M('manifoldTri')), rx = s > 0 ? 'x' : '-x';
  b.dreh('Tri-Clamp-Stutzen', st, [[c1, 20, 38], [c2, 5, 38]], [s * h, yt, 0], rx, { in: g }); b.dreh('Klemmring', 'schwarz', [[c2 + 3, 3, c2 + 0.4], [c2 + 15, 13, c2 + 0.4], [c2 + 3, 3, c2 + 0.4]], [s * (h + 17), yt, 0], rx, { in: g });
  if (!fern) {
    b.dreh('Entlüftung G 1/2', 'messing', [[26, 8], [20, 9], [12, 8]], [0, hh + L0 - 22, h], 'z', { in: g });
    b.dreh('Entleerung 3/4"', st, [[27, 18], [31, 20], [18, 22]], [-s * 7.5, hh, 0], '-y', { in: g }); b.kasten('Kugelhahnhebel', 'schwarz', Math.min(-s * 24.5, -s * 33), Math.max(-s * 24.5, -s * 33), hh - 62, hh - 18, -7, 7, { r: 3, achse: 'x', in: g }); b.zylinder('Hebelachse', st, 10, 2, [-s * 22.6, hh - 25, 0], s > 0 ? '-x' : 'x', { in: g });
  }
  const m = lageVon(g), wo = q => anwenden(m, q);
  return { g, kupplungen: hoehen.map(v => wo([s * (h + tip), v, 0])), anschluss: wo([s * (h + 36), yt, 0]), richtung: wo([s * (h + 37), yt, 0]).map((v, i) => v - wo([s * (h + 36), yt, 0])[i]) };
}
/** Unterhalb des unteren Halters steht die Entleerung so weit vor */
export const MANIFOLD_UNTEN = 12;
/** Kupplungsdose UQD, Achse +x: Schaft aus Messing, Kopf aus Edelstahl, farbiger Ring für Vor- und Rücklauf */
function kupplung(b, g, { d, l, farbe }) {
  if (b.fern) { b.zylinder('Kupplung', 'edelstahl', d * 0.8, l, [0, 0, 0], 'x', { in: g, still: true }); return; }
  b.dreh('Kupplungsschaft', 'messing', [[d * 0.78, 4], [d * 0.5, l * 0.34]], [0, 0, 0], 'x', { in: g }); const q = 4 + l * 0.34;
  b.dreh('Kupplungskopf', 'edelstahl', [[d * 0.84, l * 0.22], [d * 0.74, 1.5], [d * 0.84, l - q - l * 0.22 - 1.5, d * 0.54]], [q, 0, 0], 'x', { in: g });
  b.zylinder('Kennring', `kunststoff:${farbe}`, d * 0.82, 1.4, [q + l * 0.22 + 0.05, 0, 0], 'x', { innen: d * 0.75, in: g, still: true });
  b.zylinder('Ventilkegel', 'schwarz', d * 0.52, 1, [l - 5, 0, 0], 'x', { in: g, still: true });
}
/** Außendurchmesser der Geräteschläuche je Kupplungsgröße (Annahme: Nennweite der Kupplung in Achtelzoll und 3 mm Wand) */
const SCHLAUCH = { '02': 12, '04': 16, '06': 19, '08': 25 };
/** Schlauch von einem Gerät (Stutzen nach hinten) zu einer Kupplung (Achse quer, s = Seite des Manifolds) mit Stecker und Kennring */
export function schlauch(b, g, { von, nach, s, kreis: kr, uqd }) {
  const d = SCHLAUCH[uqd], [x0, y0, z0] = von, [x1, y1, z1] = nach, sl = 26, farbe = kr === 'vor' ? VOR : RUECK, xe = x1 - s * sl, xm = (x0 + xe) / 2;
  b.dreh('Stecker UQD', 'edelstahl', [[d * 0.6, 6], [d + 3, sl - 6]], [x1 + s * 4, y1, z1], s > 0 ? '-x' : 'x', { in: g }); b.zylinder('Kennring', `kunststoff:${farbe}`, d + 4, 3, [x1 - s * 12, y1, z1], s > 0 ? '-x' : 'x', { in: g, still: true });
  b.rohr(kr === 'vor' ? 'Schlauch Vorlauf' : 'Schlauch Rücklauf', 'gummi:#1D1F22', d, [[x0, y0, z0 + 4], [x0, y0, z1], [xm, y0, z1], [xm + s * 8, y1, z1], [xe + s * 2, y1, z1]], { ecke: Math.min(24, Math.abs(z1 - z0)), in: g });
}
/** Zwei Manifolds seitlich im IS-1 Rack, Kupplungen nach hinten, mit Wellschläuchen an die Sekundärseite des InRack DLC angeschlossen (wie im Produktbild); w: { manifold, uqd, y } */
export function dlcVerteilung(b, r, s, d, w) {
  const typ = +w.manifold, zm = s.ebenen?.[0] ? s.ebenen[0].zh + 150 : -s.F / 2 + 260, y0 = w.y + M('dlc')[1] + MANIFOLD_UNTEN + 26;
  return [-1, 1].map(q => {
    const a = d.L.find(p => p.name === (q < 0 ? 'Sekundär Vorlauf' : 'Sekundär Rücklauf')), m = manifold(b, r, { typ, uqd: w.uqd, x: q * (s.D / 2 - 52), y: y0, z: zm, kreis: q < 0 ? 'vor' : 'rueck', seite: 1, dreh: 90 }), [mx, my, mz] = m.anschluss, xs = q * (M('dlc')[0] / 2 + 62), zu = mz - 60;
    b.rohr(`Verbindungsschlauch ${a.name}`, 'edelstahl', 40, [[a.x, a.y, a.z + 2], [a.x, a.y, a.z - 62], [xs, a.y + 10, a.z - 62], [xs, a.y + 40, zu + 40], [mx, my - 60, zu], [mx, my, zu], [mx, my, mz]], { ecke: 58, in: r }); return m;
  });
}

/* ---------- ProtectaCool ---------- */
/** Breite Montageschiene mit zwei Reihen Vierkant- und einer Reihe Rundlöchern, 60 hoch; Nullpunkt links unten, Lochseite nach +z der Gruppe */
function lochschiene(b, g, { l, x, y, z, u = X }) {
  const n = Math.floor((l - 24) / 25), r0 = (l - (n - 1) * 25) / 2, v = [-u[2], 0, u[0]], h = 60, d = 18;
  const loecher = b.fern ? [] : [...reihe(n, r0, 0, 25, 0, (a, _, i) => feldMitte(a, i % 2 ? 16 : 14, 11, 11)), ...reihe(n, r0, 0, 25, 0, a => kreis(a, 30, 7)), ...reihe(n, r0, 0, 25, 0, a => feldMitte(a, 45, 11, 11))];
  b.kant('Montageschiene', 'zink', { o: [x, y, z], u: Y, v: v.map(w => w || 0), laenge: l, punkte: [[12, -d], [0, -d], [0, 0], [h, 0], [h, -d], [h - 12, -d]].reverse(), t: 2, r: 2, loecher: [null, null, loecher], in: g });
}
/** Mitte des Vakuumentgasers: links der Steigleitungen, so wie im Produktfoto */
const ENTGASER = -108;
/** Wasseraufbereitung im IS-1 Rahmen, linke Wand und Rückwand geschlossen: s = Rückgabe von schrank(). Lage der Komponenten nach Produktfoto (± 30), alle sind Zukaufteile */
export function protecta(b, ziel, { D, G, y, h }) {
  const g = b.gruppe('Wasseraufbereitung', [0, y, 0], { in: ziel }), fern = b.fern, wl = -D / 2, wh = -G / 2, ku = 'kupfer', gelb = 'kunststoff:#F0B411', dr = 28;
  // Montageschienen: zwei an der linken Wand, vier an der Rückwand, eine vorn rechts über die offene Seite
  for (const q of [1290, 1790]) lochschiene(b, g, { l: G, x: wl + 22, y: q, z: -wh, u: NZ });
  for (const q of [250, 610, 1228, 1590]) lochschiene(b, g, { l: D, x: wl, y: q, z: wh + 22 });
  lochschiene(b, g, { l: G, x: D / 2 - 17 /* innen an der Mittelstrebe vorbei */, y: 185, z: wh, u: Z });
  nachspeisung(b, b.gruppe('Entsalzungseinheit', [wl + 24, 1330, -70], { dreh: [0, 90, 0], in: g }), fern);
  entgaser(b, b.gruppe('Vakuumentgaser', [ENTGASER, 0, 0], { in: g }), { gelb, fern });
  // Rohrführung: Ring um die Entsalzungseinheit, zwei Steigleitungen an der Rückwand
  const zr = wh + 88, xw = wl + 78, lochX = x => { const r = (D - (Math.floor((D - 24) / 25) - 1) * 25) / 2; return -D / 2 + r + Math.round((x + D / 2 - r) / 25) * 25; }, lochZ = z => { const r = (G - (Math.floor((G - 24) / 25) - 1) * 25) / 2; return G / 2 - r - Math.round((G / 2 - z - r) / 25) * 25; } /* Schellen sitzen in der Lochung der Schienen */, x1 = lochX(70), x2 = lochX(170), y1 = 1305, y2 = 1835, zv = 290;
  b.rohr('Vorlauf', ku, dr, [[x2, 6, zr], [x2, y2, zr], [xw, y2, zr], [xw, y2, zv], [xw, y1, zv], [xw, y1, zr], [x1, y1, zr], [x1, 6, zr]], { ecke: 34, in: g });
  const fitting = (p, achse, l = 34) => b.dreh('Pressfitting', ku, [[dr + 5, 6], [dr + 2, l - 12], [dr + 5, 6]], p, achse, { in: g });
  if (!fern) {
    for (const p of [[x2, 1720, zr], [x2, 1180, zr], [x2, 1062, zr], [x2, 760, zr], [x2, 360, zr], [x1, 1220, zr], [x1, 360, zr], [xw, 1700, zv], [xw, 1350, zv]]) fitting(p, 'y');
    for (const p of [[x2 - 90, y2, zr], [x1 - 90, y1, zr], [-60, y2, zr]]) fitting(p, 'x');
    for (const p of [[xw, y2, 220], [xw, y1, 220], [xw, y2, -300], [xw, y1, -300]]) fitting(p, 'z');
    for (const q of [295, 655, 1273, 1635]) for (const px of q > 1200 ? [x2] : [x1, x2]) schelle(b, g, [px, q, zr], 'y', [0, 0, -1], dr);
    for (const [q, z] of [[y2, 180], [y2, -250], [y1, 100]]) schelle(b, g, [xw, q, lochZ(z)], 'z', [-1, 0, 0], dr);
  }
  // Steigleitungen: Kugelhähne unten, Schlamm- und Magnetitabscheider, Sicherheitsventil
  for (const px of [x1, x2]) { b.dreh('Kugelhahn', 'messing', [[42, 12], [52, 44], [42, 12]], [px, 90, zr], 'y', { in: g }); b.kasten('Hebel', 'kunststoff:#C3202A', px - 8, px + 8, 104, 170, zr + 30, zr + 36, { r: 3, in: g }); b.zylinder('Hebelachse', 'messing', 12, 10, [px, 112, zr + 20], 'z', { in: g }); }
  b.dreh('Abscheider Anschluss', 'messing', [[46, 16], [58, 26], [50, 14], [74, 96], [50, 14], [58, 26], [46, 16]], [x2, 800, zr], 'y', { in: g });
  b.dreh('Schlamm- und Magnetitabscheider', 'messing', [[70, 6], [98, 12], [104, 74], [96, 6]], [x2, 912, zr + 36.8], 'z', { in: g });
  b.dreh('Magneteinsatz', 'schwarz', [[78, 50], [84, 18]], [x2, 790, zr + 84], 'y', { in: g }); b.dreh('Entleerung', 'messing', [[46, 40], [30, 26], [20, 18]], [x2, 790, zr + 84], '-y', { in: g });
  b.dreh('Sicherheitsventil', 'messing', [[30, 20], [38, 34]], [x2 + 14, 1130, zr], 'x', { in: g }); b.dreh('Kappe Sicherheitsventil', 'kunststoff:#C3202A', [[40, 34], [34, 5]], [x2 + 68, 1130, zr], 'x', { in: g });
  // Anbindung des Entgasers: Teilstrom aus der Steigleitung, zwei Kugelhähne
  const xe = ENTGASER + 175; b.rohr('Verbindungsleitung', ku, 28, [[x2, 340, zr], [x2 + 44, 340, zr], [x2 + 58, 340, -196], [xe + 66, 340, -140], [xe + 40, 340, -140]], { ecke: 26, in: g });
  b.dreh('Kugelhahn', 'messing', [[34, 16], [44, 40], [34, 16]], [xe - 24, 340, -140], 'x', { in: g }); b.kasten('Hebel', 'kunststoff:#C3202A', xe - 5, xe + 49, 372, 377, -150, -130, { r: 4, in: g }); b.zylinder('Hebelachse', 'messing', 12, 12, [xe + 4, 360, -140], 'y', { in: g });
  // Nachspeisung: Harzflasche, Wasserzähler, Stellantrieb, Panzerschlauch, Ventil mit Handrad
  const xh = D / 2 - 118, zh = G / 2 - 118, yh = 460;
  b.dreh('Flaschenfuß', 'schwarz', [[178, 118]], [xh, 4, zh], 'y', { in: g }); b.dreh('Harzflasche', gelb, [[168, 250], [166, 16], [150, 16], [122, 14], [80, 12]], [xh, 122, zh], 'y', { in: g }); b.dreh('Flaschenkopf', 'pulver:#4A4E53', [[92, 50], [70, 10], [36, 22]], [xh, 430, zh], 'y', { in: g }); b.dreh('Prüfanschluss', 'messing', [[18, 12], [12, 20]], [xh, 512, zh], 'y', { in: g });
  b.schild('Hinweisfeld', 'text|Harzpatrone|#F0B411|#1D1F22', { o: [xh + 85, 210, zh + 34], u: NZ, b: 68, h: 24, in: g });
  b.dreh('Zuleitung', 'messing', [[24, 40], [30, 18]], [xh, yh, zh + 45.8], 'z', { in: g });
  b.dreh('Verschraubung', 'messing', [[24, 24], [32, 22], [26, 26], [34, 14], [22, 60], [34, 16], [22, 70], [32, 16]], [xh, yh, zh - 45.8], '-z', { in: g });
  b.kasten('Hebel', 'kunststoff:#C3202A', xh - 20, xh + 20, yh + 20, yh + 27, zh - 104, zh - 88, { r: 4, in: g });
  b.dreh('Wasserzähler', 'messing', [[60, 34]], [xh, yh - 14, zh - 178], 'y', { in: g }); b.dreh('Zählwerk', 'klar', [[58, 20, 50], [54, 4]], [xh, yh + 20, zh - 178], 'y', { in: g }); b.zylinder('Zifferblatt', 'weiss', 48, 2, [xh, yh + 21, zh - 178], 'y', { in: g });
  b.kasten('Stellantrieb', 'kunststoff:#2F56B0', xh - 26, xh + 26, yh + 18, yh + 62, zh - 288, zh - 222, { r: 7, achse: 'y', in: g }); b.zylinder('Antriebswelle', 'messing', 20, 18, [xh, yh, zh - 254], 'y', { in: g });
  b.rohr('Panzerschlauch', 'edelstahl', 21, [[xh, yh, zh - 290], [xh, yh, zh - 330], [xh + 14, yh - 90, zh - 400], [xh + 20, yh - 60, -235], [xh + 6, yh + 60, -240], [xe + 124, 520, -98], [xe + 50, 520, -98]], { ecke: 55, in: g });
  b.dreh('Ventil', 'messing', [[30, 14], [40, 34], [30, 12]], [xe - 7, 520, -98], 'x', { in: g }); b.zylinder('Ventilspindel', 'messing', 18, 34, [xe + 24, 530, -98], 'y', { in: g }); b.dreh('Handrad', 'kunststoff:#1E7A3E', [[52, 5], [40, 6], [16, 4]], [xe + 24, 564, -98], 'y', { in: g });
  // Schaltschrankteile an der Rückwand, Leuchten am Dach
  b.kasten('Messkasten', 'pulver:#E9EAE6', -180, -50, 1555, 1685, wh + 24, wh + 94, { r: 6, achse: 'z', in: g }); b.schild('Messwert', 'text|0,1 µS/cm  21 °C|#1C3B57|#BFE0EA', { o: [-160, 1638, wh + 94.2], b: 74, h: 26, in: g });
  if (!fern) { for (let i = 0; i < 5; i++) b.kasten('Taste', 'kunststoff:#3E6FB8', -166 + i * 22, -150 + i * 22, 1606, 1620, wh + 94, wh + 95.4, { r: 2, achse: 'z', in: g }); for (const q of [-140, -96]) b.dreh('Kabelverschraubung', 'grau', [[24, 7], [20, 14]], [q, 1555, wh + 60], '-y', { in: g }); for (const q of [0, 1]) b.rohr('Leitung', 'kabel:#1A1B1E', 8, [[-140 + q * 44, 1540, wh + 60], [-138 + q * 34, 1440, wh + 56], [-110 + q * 20, 1330, wh + 44], [-40, 1322, wh + 40]], { ecke: 40, in: g, still: true }); }
  const dose = b.gruppe('Steckdosenleiste', [wl + 48, 1330, wh + 52], { in: g }); b.kasten('Leistenprofil', 'weiss', -22, 22, 0, 420, -26, 18, { r: 3, achse: 'y', in: dose }); if (!fern) for (let i = 0; i < 6; i++) { b.zylinder('Schutzkontaktdose', 'pulver:#D9DBDC', 40, 0.8, [0, 50 + i * 62, 18], 'z', { in: dose }); b.zylinder('Doseneinsatz', 'kunststoff:#C4C7C9', 34, 0.6, [0, 50 + i * 62, 18.8], 'z', { in: dose, still: true }); if (i < 3) { b.kasten('Stecker', 'schwarz', -15, 15, 35 + i * 62, 65 + i * 62, 19, 52, { r: 6, achse: 'z', in: dose }); b.rohr('Netzleitung', 'kabel:#141518', 7, [[0, 50 + i * 62, 52], [0, 50 + i * 62, 68 + i * 9], [4, -160 - i * 30, 68 + i * 9]] /* zwischen Wandschiene und Rohr nach unten */, { ecke: 14, in: dose, still: true }); } }
  for (const [x0, x3, z0, z3] of [[-170, 210, wh + 70, wh + 120], [150, 200, -140, G / 2 - 60]]) { b.kasten('LED-Leuchte', 'alu', x0, x3, h - 34, h - 8, z0, z3, { r: 3, achse: x3 - x0 > 100 ? 'x' : 'z', in: g }); b.kasten('Lichtaustritt', 'led:#FFFFFF', x0 + 6, x3 - 6, h - 36, h - 34, z0 + 6, z3 - 6, { in: g, still: true }); }
}
/** Rohrschelle mit grüner Einlage; achse = Rohrrichtung, zur = Richtung zur Wand */
function schelle(b, g, p, achse, zur, d) {
  const n = { y: [0, 1, 0], z: [0, 0, 1] }[achse], ab = q => p.map((v, i) => v - n[i] * q);
  b.dreh('Schelleneinlage', 'gummi:#17714E', [[d + 7, 23, d + 0.4]], ab(11.5), achse, { in: g, still: true }); b.dreh('Rohrschelle', 'zink', [[d + 11, 18, d + 7]], ab(9), achse, { in: g });
  const w = { '0,0,-1': '-z', '-1,0,0': '-x' }[zur.join()]; b.zylinder('Gewindestange M8', 'zink', 8, 40, p.map((v, i) => v + zur[i] * (d / 2 + 5)), w, { in: g }); b.zylinder('Schellenmutter', 'zink', 15, 7, p.map((v, i) => v + zur[i] * (d / 2 + 5)), w, { innen: 8.4, in: g, still: true });
}
/** Entsalzungseinheit an der Wand: schwarze Schaumhaube mit gelbem Mittelstreifen und Bedienfeld; Front nach +z der Gruppe, Unterkante y = 0 */
function nachspeisung(b, g, fern) {
  const w = 390, h = 480;
  b.kasten('Wandhalter', 'schwarz', -w / 2 + 24, w / 2 - 24, 30, h - 30, 0, 60, { r: 10, achse: 'z', in: g });
  // Haube aus Schichten mit wachsender Rundung
  for (const [z0, z1, e, r] of [[60, 214, 0, 72], [214, 236, 5, 70], [236, 252, 14, 64], [252, 262, 26, 56]]) b.kasten('Entsalzungseinheit', 'schaum', -w / 2 + e, w / 2 - e, e, h - e, z0, z1, { r, achse: 'z', in: g });
  b.prisma('Frontstreifen', 'kunststoff:#F0B411', { o: [6, 18, 262], t: 7, kontur: rechteck(0, 0, 142, h - 36, 64), in: g });
  b.kasten('Bedienfeld', 'schwarz', 34, 120, 300, 402, 269, 272, { r: 12, achse: 'z', in: g }); b.schild('Anzeige', 'text|0.0|#F4F7F8|#0E1012', { o: [48, 362, 272.2], b: 58, h: 28, in: g });
  if (!fern) { for (const [px, py] of [[77, 346], [54, 332], [100, 332], [77, 318]]) b.zylinder('Taste', 'pulver:#C9CDD0', 12, 1.2, [px, py, 272], 'z', { in: g, still: true }); b.dreh('Verschluss', 'messing', [[18, 3], [10, 4]], [77, 52, 269], 'z', { in: g }); }
}
/** Vakuumentgaser: schwarze Haube vorn mit schräger Bedienfläche, gelbes Gehäuse, stehender Behälter mit Flanschdeckel. Nullpunkt Boden, x quer, z nach vorn */
function entgaser(b, g, { gelb, fern }) {
  const x0 = -165, x1 = 165, zm = -8, h = 1060;
  for (const [a, c] of [[x0 + 12, x0 + 72], [x1 - 72, x1 - 12]]) b.kasten('Gerätefuß', 'schwarz', a, c, 2, 20, -330, 230, { in: g });
  // Gelbes Gehäuse als gekantetes Blech, rechte Seite mit Serviceausschnitt und Anschlüssen
  const seite = rechteck(0, 0, 330, h - 20), loch = [feldMitte(262, 640, 46, 250, 8), kreis(132, 320, 46), kreis(132, 210, 46), kreis(60, 150, 26), kreis(100, 120, 26)];
  b.prisma('Entgasergehäuse Seite', gelb, { o: [x1 + 1.5, 20, zm], u: NZ, v: Y, t: 1.5, kontur: seite, loecher: fern ? [] : loch, blech: true, in: g }); b.prisma('Entgasergehäuse Seite', gelb, { o: [x0, 20, zm - 330], u: Z, v: Y, t: 1.5, kontur: seite, blech: true, in: g });
  b.kasten('Entgasergehäuse Rückwand', gelb, x0 + 0.2, x1 - 0.2, 20, h, zm - 330, zm - 328.5, { in: g }); b.kasten('Entgasergehäuse Deckel', gelb, x0 + 0.2, x1 - 0.2, h - 1.5, h, zm - 328, zm, { in: g });
  b.schild('Typenschild', 'text|Vakuumentgaser|#33373B|#D9DDE0', { o: [x1 + 1.8, 900, zm - 190], u: NZ, b: 78, h: 116, in: g });
  // Schwarze Haube: Querschnitt von oben gerundet, Oberseite schräg nach vorn
  const q = Math.tan(Math.PI / 8), haube = vieleck([[x0, 0], [x1, 0], [x1, 190, q], [x1 - 96, 278], [x0 + 96, 278, q], [x0, 190]]);
  b.prisma('Entgaserhaube', 'pulver:#25272B', { o: [0, 940, zm + 1], u: X, v: Z, t: 920, kontur: haube, in: g });
  // schräge Kappe: Keil über die Breite, Bedienfläche mit Bildschirm
  b.prisma('Entgaserhaube Kappe', 'pulver:#25272B', { o: [x1, 940, zm + 1], u: Z, v: Y, t: x1 - x0, kontur: vieleck([[0, 0], [276, 0], [262, 44, 0.2], [226, 74], [30, 126, 0.12], [0, 128]]), in: g });
  const l = Math.hypot(196, 52), v = [0, 52 / l, -196 / l]; b.schild('Bedienbildschirm', 'bildschirm', { o: [-62, 940 + 74 + 14, zm + 1 + 226 - 50], u: X, v, b: 150, h: 104, in: g });
  if (!fern) for (const py of [150, 930]) b.kasten('Haubenverschluss', 'schwarz', x1 + 3.1, x1 + 10, py, py + 26, zm - 24, zm + 26, { r: 3, achse: 'x', in: g });
  // Behälter: Zylinder mit gewölbter Schulter, Flanschdeckel mit acht Schrauben, Drucksensor
  const bz = zm - 190, by = h + 0.5; b.dreh('Entgaserbehälter', gelb, [[284, 78], [276, 12], [260, 10], [236, 9], [206, 5]], [0, by, bz], 'y', { in: g }); const yf = by + 114;
  b.dreh('Behälterflansch', 'schwarz', [[214, 6], [218, 4], [214, 6], [150, 6]], [0, yf, bz], 'y', { in: g }); if (!fern) for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; b.prisma('Schraube M10', 'zink', { o: [Math.cos(a) * 94, yf + 16, bz + Math.sin(a) * 94], u: Z, v: X, t: 8, kontur: Array.from({ length: 6 }, (_, j) => ({ x: Math.cos(j * Math.PI / 3) * 8.5, y: Math.sin(j * Math.PI / 3) * 8.5, b: 0 })), in: g, still: true }); }
  b.dreh('Drucksensor', 'edelstahl', [[26, 14], [18, 10], [26, 26], [22, 10]], [0, yf + 22, bz], 'y', { in: g }); b.kasten('Sensorstecker', 'schwarz', -17, 17, yf + 82, yf + 122, bz - 17, bz + 17, { r: 4, achse: 'y', in: g });
  if (!fern) {
    b.rohr('Entgaserschlauch', 'gummi:#121315', 15, [[18, yf + 62, bz], [70, yf + 74, bz], [180, yf + 40, bz - 14], [214, yf - 20, bz - 30], [214, yf - 90, bz - 30]], { ecke: 60, in: g, still: true }); b.rohr('Entgaserschlauch', 'gummi:#121315', 15, [[-18, yf + 60, bz], [-80, yf + 66, bz], [-150, yf + 20, bz], [-160, yf - 60, bz]], { ecke: 50, in: g, still: true });
    b.dreh('Ablauftrichter', 'schwarz', [[36, 50], [44, 12], [58, 16], [78, 40, 66]], [214, yf - 190, bz - 30], 'y', { in: g }); b.kasten('Trichterhalter', gelb, 168.1, 175, yf - 134, yf - 60, bz - 40, bz - 20, { in: g });
  }
}
