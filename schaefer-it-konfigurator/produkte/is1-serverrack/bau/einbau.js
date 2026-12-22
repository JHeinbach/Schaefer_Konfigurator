/* =====================================================================
   19-Zoll-Zubehör und Kabelführung
   Alle Funktionen bauen in eine Gruppe mit Nullpunkt: Mitte des Einbaufelds, Unterkante der ersten HE, Vorderfläche der Lochwinkel (z nach vorn).
   Rückgabe: belegte HE. bestuecken() setzt eine Liste von oben nach unten in die Ebenen eines Schranks.
   ===================================================================== */
import { X, Y, Z, NX, NZ, rechteck, feldMitte, kreis, langloch, reihe, vieleck, schluesselloch } from './kern.js';
import { mass, N } from './masse.js';
import { pdu } from './pdu.js';
const M = n => mass('ein', n), HE = N.he, FB = N.front, LB = N.lochbreite;
const hoehe = he => he * HE - M('spiel'), schwarz = s => (s === 'lack:9005' ? 'schwarz' : 'grau');

/** Gekantete 19-Zoll-Frontplatte mit Langlöchern in den äußeren Rasterlöchern */
function platte(b, g, he, stoff, { t = 1.5, loecher = [], kante = 12, z = 0, snap = false, name = 'Frontplatte' } = {}) {
  const h = hoehe(he), y0 = M('spiel') / 2, ys = he === 1 ? [N.loch1, HE - N.loch1] : [N.loch1, he * HE - N.loch1], lo = [-1, 1].flatMap(s => ys.map(y => (snap ? kreis(FB / 2 + s * LB / 2, y - y0, 9) : langloch(FB / 2 + s * LB / 2, y - y0, 10.5, 6.8))));
  b.wanne(name, stoff, { o: [-FB / 2, y0, z + t], b: FB, h, t, r: 1, kanten: { oben: [kante], unten: [kante] }, loecher: [...lo, ...loecher.map(k => k.map(p => ({ ...p, x: p.x + FB / 2, y: p.y - y0 })))], einzug: 18, in: g });
  for (const s of [-1, 1]) for (const y of ys) snap ? verschluss(b, g, s * LB / 2, y, z + t) : b.dreh('Linsenschraube M6', 'zink', [[15, 1.2], [11, 2.4]], [s * LB / 2, y, z + t], 'z', { in: g, still: true });
  return h;
}
const verschluss = (b, g, x, y, z) => { b.dreh('SnapIn-Verschluss', 'schwarz', [[13, 1.4], [11, 1]], [x, y, z], 'z', { in: g }); b.kasten('Schlitz', 'matt', x - 4, x + 4, y - 0.6, y + 0.6, z + 2.4, z + 2.45, { achse: 'z', in: g, still: true }); b.kasten('SnapIn-Klammer', 'schwarz', x - 4.2, x + 4.2, y - 4.2, y + 4.2, z - 11, z - 1.6, { r: 1, achse: 'z', in: g, still: true }); };

export function blindblende(b, g, { he = 1, stoff }) { platte(b, g, he, stoff, { t: 1.25, snap: true, name: `Blindblende ${he} HE` }); return he; }
export function buerstenblende(b, g, { stoff }) {
  const y0 = M('spiel') / 2; platte(b, g, 1, stoff, { t: 1.5, snap: true, loecher: [rechteck(-200, 10, 200, 34, 2)], name: 'Kabeleinführblende 1 HE' });
  b.kasten('Bürstenträger', 'alu', -203, 203, 34, 39, -6, 0, { in: g, still: true }); b.kasten('Bürstenleiste', 'buerste', -200, 200, 9, 34.5, -4, -1, { achse: 'z', in: g, still: true }); void y0; return 1;
}
/** Rangierpanel. art: kunststoff (T 56) | stahl1 (T 70) | stahl2 (2 HE, T 110) | chrom75 | chrom110 */
export function rangierpanel(b, g, { art = 'kunststoff', stoff }) {
  const he = art === 'stahl2' ? 2 : 1, t = art.startsWith('stahl') ? 2 : 1.5, m = he * HE / 2, xs = [-180, -90, 0, 90, 180]; platte(b, g, he, stoff, { t, name: `Rangierpanel ${he} HE` });
  for (const x of xs) buegel(b, g, art, x, m, t, stoff); return he;
}
function buegel(b, g, art, x, m, t, stoff) {
  if (art === 'kunststoff') { const [T, H] = [56, 44], k = b.gruppe('Rangierbügel', [x, m, t], { in: g }); // offener Ring aus PA mit Schlitz an der Vorderseite
    b.prisma('Rangierbügel PA', 'schwarz', { o: [-6, 0, 0], u: Y, v: Z, t: 12, kontur: vieleck([[-H / 2, 0], [-H / 2 + 5, 0], [-H / 2 + 5, T - 5], [3, T - 5], [3, T], [-H / 2 + 6, T, 0], [-H / 2, T - 6]].reverse()), in: k }); b.prisma('Rangierbügel PA', 'schwarz', { o: [-6, 0, 0], u: Y, v: Z, t: 12, kontur: vieleck([[H / 2, 0], [H / 2, T - 6], [H / 2 - 6, T], [9, T], [9, T - 5], [H / 2 - 5, T - 5], [H / 2 - 5, 0]].reverse()), in: k }); b.kasten('Rastfuß', 'schwarz', -8, 8, -H / 2, H / 2, 0, 3, { r: 2, achse: 'z', in: k }); return; }
  if (art.startsWith('stahl')) { const [T, H] = art === 'stahl2' ? [110, 80] : [70, 40], br = 14;
    b.kant('Gekanteter Rangierbügel', stoff, { o: [x - br / 2, m, t], u: Y, v: Z, laenge: br, punkte: [[-H / 2, 0], [-H / 2, T], [4, T]], t: 2, r: 3, in: g }); b.kant('Gekanteter Rangierbügel', stoff, { o: [x - br / 2, m, t], u: Y, v: Z, laenge: br, punkte: [[14, T], [H / 2, T], [H / 2, 0]].map(([a, c]) => [a, c]), t: 2, r: 3, in: g }); return; }
  const T = art === 'chrom110' ? 110 : 75, H = 40, d = 5, ring = dx => b.rohr('Rangierbügel verchromt', 'chrom', d, [[x + dx, m - 4, t], [x + dx, m - H / 2, t + 12], [x + dx, m - H / 2, t + T - d / 2], [x + dx, m + H / 2, t + T - d / 2], [x + dx, m + H / 2, t + 14], [x + dx + 11, m + H / 2 - 8, t + 14]], { ecke: 8, in: g });
  if (art === 'chrom110') { ring(-9); ring(9); } else ring(0); b.kasten('Rastfuß', 'schwarz', x - 11, x + 11, m - 11, m + 11, t, t + 4, { r: 3, achse: 'z', in: g, still: true });
}
export function durchfuehrpanel(b, g, { stoff }) {
  platte(b, g, 1, stoff, { loecher: [rechteck(-170, 11, -20, 34, 2), rechteck(20, 11, 170, 34, 2)], name: 'Rangier-Durchführpanel 1 HE' }); for (const s of [-1, 1]) b.kasten('Bürstenleiste', 'buerste', Math.min(s * 20, s * 170), Math.max(s * 20, s * 170), 10.5, 34.5, -4, -1, { achse: 'z', in: g, still: true });
  for (const x of [-190, 0, 190]) buegel(b, g, 'chrom75', x, HE / 2, 1.5, stoff); return 1;
}
/** Horizontaler Kabelmanager mit L-Fingern, 1 oder 2 HE */
export function kabelmanager19(b, g, { he = 1, stoff }) {
  platte(b, g, he, stoff, { t: 1.25, loecher: [rechteck(-60, 11, 60, he * HE - 11, 2)], name: `Kabelmanager ${he} HE` }); b.kasten('Abdeckblech', stoff, -63, 63, 8, he * HE - 8, -1.25, 0, { in: g });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) finger(b, g, -200 + i * 100, s > 0 ? he * HE - 3 : 3, 1.25, s); b.wanne('Deckel', stoff, { o: [-222, 1.5, 84], b: 444, h: he * HE - 3, t: 1, r: 1, kanten: { oben: [12], unten: [12] }, in: g }); return he;
}
const finger = (b, g, x, y, z, s) => { b.kasten('Kabelfinger', 'schwarz', x - 9, x + 9, y - (s > 0 ? 3 : 0), y + (s > 0 ? 0 : 3), z, z + 78, { r: 6, achse: 'y', in: g }); b.kasten('Kabelfinger', 'schwarz', x - 14, x + 14, y - (s > 0 ? 14 : 0), y + (s > 0 ? 0 : 14), z + 75, z + 78, { r: 5, achse: 'z', in: g }); };

/* ---------- Fachböden ---------- */
/** Schräge Schlitze (45°), Reihen versetzt */
export const schraegSchlitze = (B, T, rand = 34) => { const [w, l, tx, ty] = M('schlitzB'), q = Math.SQRT1_2, r = w / 2, h = (l - w) / 2, k = Math.tan(Math.PI / 4), aus = [], nx = Math.floor((B - 2 * rand) / tx), ny = Math.floor((T - 2 * rand) / ty);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx - (j & 1); i++) { const x = B / 2 + (i - (nx - (j & 1)) / 2) * tx, y = T / 2 + (j - ny / 2) * ty, p = (a, c, b) => [x + (a - c) * q, y + (a + c) * q, b]; aus.push(vieleck([p(-h, -r, 0), p(h, -r, k), p(h, r, 0), p(-h, r, k)])); } return aus; };
/** Fachboden fest mit Frontbefestigung: 1 HE (445 × 250) oder 2 HE (445 × 400) */
export function fachbodenFront(b, g, { he = 1, stoff }) {
  const [B, T] = he === 1 ? [445, 250] : [445, 400], h = hoehe(he);
  b.wanne('Fachboden Tableau', stoff, { o: [-B / 2, 2, 0], u: X, v: NZ, b: B, h: T, t: 1.5, r: 1.5, kanten: { oben: [he === 1 ? 14 : 20], unten: [] }, in: g });
  for (const s of [-1, 1]) { const x = s * B / 2; b.prisma('Seitenwange', stoff, { o: [x - (s > 0 ? 1.5 : 0), 2, 0], u: Y, v: Z, t: 1.5, kontur: vieleck([[0, -T], [15, -T], [h - 2, -30], [h - 2, 0], [0, 0]]), in: g, blech: true }); b.prisma('Befestigungslasche', stoff, { o: [0, 0, 0], t: 1.5, kontur: rechteck(Math.min(x, s * FB / 2), 0.4, Math.max(x, s * FB / 2), h, 2), loecher: [N.loch1, he * HE - N.loch1].map(y => langloch(s * LB / 2, y, 10.5, 6.8)), in: g, blech: true }); for (const y of [N.loch1, he * HE - N.loch1]) b.dreh('Linsenschraube M6', 'zink', [[15, 1.2], [11, 2.4]], [s * LB / 2, y, 1.5], 'z', { in: g, still: true }); }
  b.kasten('Vorderkante', stoff, -B / 2, B / 2, 2, 14, -1.5, 0, { in: g }); return he;
}
/** Fachboden 1 HE an zwei Ebenen, fest oder mit Vollauszug. tiefe 400 | 500 | 600, abstand = Ebenenabstand */
export function fachboden(b, g, { tiefe = 500, abstand = 747, auszug = false, schwer = false, stoff, id = 'fb' }) {
  const t = schwer ? 2 : 1, B = schwer ? 410 : auszug ? 422 : 448, y = 8; const ziel = auszug ? b.gruppe('Auszug', [0, 0, 0], { in: g, bewegung: { art: 'auszug', id, name: 'Fachboden', weg: tiefe - 20 } }) : g;
  for (const s of [-1, 1]) { const x = s * 224.6; b.kant('Montageschiene', 'zink', { o: [x, y - 2, s > 0 ? 0 : -abstand], u: s > 0 ? NX : X, v: Y, laenge: abstand, punkte: s > 0 ? [[0, 34], [0, 0], [18, 0]].reverse() : [[0, 34], [0, 0], [18, 0]], t: 1.2, r: 1.2, loecher: [], in: g });
    for (const [z, bl] of [[0, 1], [-abstand, -1]]) { b.kasten('Schienenflansch', 'zink', Math.min(x, s * FB / 2), Math.max(x, s * FB / 2), 1, 42, bl > 0 ? 0 : z - 1.5, bl > 0 ? 1.5 : z, { r: 1.5, achse: 'z', loecher: [], in: g }); for (const yy of [N.loch1, HE - N.loch1]) b.dreh('Linsenschraube M6', 'zink', [[15, 1.2], [11, 2.4]], [s * LB / 2, yy, bl > 0 ? 1.5 : z - 1.5], bl > 0 ? 'z' : '-z', { in: g, still: true }); }
    if (auszug) for (const [w, h2] of [[4, 30], [8, 24], [12, 18]]) b.kasten('Teleskopschiene', 'zink', Math.min(x - s * w, x - s * (w + 3)), Math.max(x - s * w, x - s * (w + 3)), y + 20 - h2 / 2, y + 20 + h2 / 2, -tiefe - 10, -8, { in: w > 6 ? ziel : g }); }
  b.wanne('Tableau perforiert', stoff, { o: [-B / 2, y + 3, auszug ? -4 : -(abstand - tiefe) / 2], u: X, v: NZ, b: B, h: tiefe, t, r: 1.5, kanten: { links: [22], rechts: [22], oben: [22], unten: [22] }, loecher: schraegSchlitze(B, tiefe), in: ziel }); return schwer ? 2 : 1;
}
/** Dokumentenschublade 1 HE (485 tief) oder 2 HE (395 tief) */
export function schublade(b, g, { he = 1, stoff, id = 'sl' }) {
  const T = he === 1 ? 485 : 395, t = he === 1 ? 1.25 : 1.5, h = hoehe(he), B = 443, y = 2, z = b.gruppe('Schublade', [0, 0, 0], { in: g, bewegung: { art: 'auszug', id, name: 'Dokumentenschublade', weg: he === 1 ? 315 : 375 } }), iB = he === 1 ? 415 : 408, iT = he === 1 ? 420 : 387;
  b.wanne('Gehäuse Boden', stoff, { o: [-B / 2, y, 0], u: Z.map(v => -v), v: X, b: T, h: B, t, r: 1.5, kanten: { oben: [h - 6], unten: [h - 6], rechts: [h - 6] }, in: g }); b.kasten('Gehäuse Deckel', stoff, -B / 2, B / 2, h - 2, h - 2 + t, -T, 0, { in: g });
  for (const s of [-1, 1]) { b.prisma('Befestigungslasche', stoff, { o: [0, 0, 0], t: 1.5, kontur: rechteck(Math.min(s * B / 2, s * FB / 2), 0.4, Math.max(s * B / 2, s * FB / 2), h, 2), loecher: [N.loch1, he * HE - N.loch1].map(q => langloch(s * LB / 2, q, 10.5, 6.8)), in: g, blech: true }); b.kasten('Teleskopschiene', 'zink', Math.min(s * (iB / 2 + 3), s * (iB / 2 + 11)), Math.max(s * (iB / 2 + 3), s * (iB / 2 + 11)), 8, 30, -T + 10, -6, { in: g }); }
  b.wanne('Schubladenkasten', stoff, { o: [-iB / 2, 5, -2], u: X, v: NZ, b: iB, h: iT, t, r: 1.5, in: z }); const hh = he === 1 ? 33 : 74; for (const s of [-1, 1]) b.kasten('Schubladenwand', stoff, Math.min(s * iB / 2, s * (iB / 2 - t)), Math.max(s * iB / 2, s * (iB / 2 - t)), 5, 5 + hh, -2 - iT, -2, { in: z }); b.kasten('Schubladenrückwand', stoff, -iB / 2 + t, iB / 2 - t, 5, 5 + hh, -2 - iT, -2 - iT + t, { in: z });
  b.wanne('Schubladenfront', stoff, { o: [-B / 2 + 1, 1.5, 3], b: B - 2, h: h - 2, t, r: 1, kanten: { oben: [10], unten: [10], links: [10], rechts: [10] }, loecher: [kreis(B / 2 - 1, h / 2, 16)], in: z }); b.dreh('Zylinderschloss', 'chrom', [[20, 2], [16, 3]], [0, h / 2 + 1, 3], 'z', { in: z }); b.kasten('Schlüsselkanal', 'schwarz', -0.7, 0.7, h / 2 - 3, h / 2 + 5, 8, 8.05, { achse: 'z', in: z, still: true });
  b.kasten('Griffleiste', stoff, -60, 60, 3, 5, 3, 18, { in: z }); return he;
}
/** LED-Innenleuchte 0,5 HE: 448 × 54,5 × 26 */
export function leuchte(b, g) { b.kasten('Leuchtengehäuse', 'weiss', -224, 224, 9, 35, -54.5, 0, { r: 5, achse: 'x', in: g }); b.kasten('Lichtscheibe', 'led:#F4FAFF', -200, 200, 13, 31, 0, 1.2, { r: 4, achse: 'z', in: g }); b.kasten('Schalter', 'schwarz', 205, 219, 15, 27, 0, 3, { r: 1, achse: 'z', in: g }); for (const s of [-1, 1]) b.kasten('Haltewinkel', 'zink', Math.min(s * 224, s * FB / 2), Math.max(s * 224, s * FB / 2), 4, 40, -1.5, 0, { loecher: [], in: g }); return 1; }
/** Gleitschienen, Auflage 28 mm je Seite */
export function gleitschienen(b, g, { abstand = 747 }) { for (const s of [-1, 1]) { const x = s * 224.6; b.kant('Gleitschiene', 'zink', { o: [x, 2, s > 0 ? 0 : -abstand], u: s > 0 ? NX : X, v: Y, laenge: abstand, punkte: s > 0 ? [[28, 0], [0, 0], [0, 40]] : [[0, 40], [0, 0], [28, 0]], t: 1.5, r: 1.5, in: g }); for (const [z, bl] of [[0, 1], [-abstand, -1]]) { b.kasten('Schienenflansch', 'zink', Math.min(x, s * FB / 2), Math.max(x, s * FB / 2), 1, 42, bl > 0 ? 0 : z - 1.5, bl > 0 ? 1.5 : z, { in: g }); for (const y of [N.loch1, HE - N.loch1]) b.dreh('Linsenschraube M6', 'zink', [[15, 1.2], [11, 2.4]], [s * LB / 2, y, bl > 0 ? 1.5 : z - 1.5], bl > 0 ? 'z' : '-z', { in: g, still: true }); } } return 1; }
/** Lüftermodul 2-fach (7719300) */
export const TEILE = { blindblende, buerstenblende, rangierpanel, durchfuehrpanel, kabelmanager19, fachbodenFront, fachboden, schublade, leuchte, gleitschienen };

/** Liste [{ art, …Angaben }] von oben nach unten in die Ebenen setzen; was nicht passt, steht in b.hinweise */
export function bestuecken(b, ebenen, liste, stoff) {
  const frei = ebenen.map(e => e.n); let f = ebenen.length - 1, n = 0;
  for (const t of liste) { const he = t.art === 'fachboden' ? (t.schwer ? 2 : 1) : t.he || (t.variante === 'stahl2' ? 2 : 1); let k = f; while (k >= 0 && frei[k] < he) k--; if (k < 0) { b.hinweise.push(`${t.art}: kein Platz mehr`); continue; }
    const e = ebenen[k]; frei[k] -= he; const g = b.gruppe('Einbau', [e.x, e.y + frei[k] * HE, e.zv], { in: e.gruppe }); TEILE[t.art](b, g, { stoff, abstand: e.zv - e.zh, id: `e${n++}`, ...t, art: t.variante }); }
}
/** Größte lieferbare Fachbodentiefe für einen Ebenenabstand (Einschubtiefe laut Katalog S. 84) */
export const bodenTiefe = (abstand, auszug) => (auszug ? [[400, 422, 672], [500, 522, 772], [600, 522, 772]] : [[400, 447, 647], [500, 522, 747], [600, 622, 847]]).filter(([, a, c]) => abstand >= a && abstand <= c).map(z => z[0]).at(-1) || 0;

/* ---------- Kabelführung und Schottung im IS-1 ---------- */
/** Kabelrinne senkrecht: Breite 100 | 150 | 200, Finger alle 19 mm; Mitte x, Front z */
export function kabelrinne(b, ziel, { x, y, z, h, breite = 100, stoff }) {
  const l = h - 60, n = Math.floor(l / 25), sch = i => reihe(Math.floor(l / 100), 50, i, 100, 0, (a, c) => feldMitte(a, c, 12, 12)); b.kant('Kabelrinne', stoff, { o: [x, y + 30 + l, z], u: X, v: NZ.map(v => -v), laenge: l, punkte: [[-breite / 2, 50], [-breite / 2, 0], [breite / 2, 0], [breite / 2, 50]], t: 1.5, r: 1.5, loecher: [reihe(n, 12, 38, 25, 0, (a, c) => rechteck(a - 4.75, c - 14, a + 4.75, c + 8, 1.5)), [...sch(25), ...sch(breite - 25), ...reihe(n, 20, breite / 2, 25, 0, (a, c) => kreis(a, c, 6.5))], reihe(n, 12, 12, 25, 0, (a, c) => rechteck(a - 4.75, c - 8, a + 4.75, c + 14, 1.5))], in: ziel });
}
/** Vertikaler Kabelmanager 90 × 112 mit L-Fingern je HE und Deckel; s = Seite */
export function kabelmanager(b, ziel, { x, y, z, h, he, stoff }) {
  const l = he * HE, y0 = y + (h - l) / 2; b.kant('Kabelkanal', stoff, { o: [x, y0 + l, z], u: X, v: Z, laenge: l, punkte: [[-45, 0], [-45, -112], [45, -112], [45, 0]], t: 1.25, r: 1.25, loecher: [reihe(Math.floor(l / 180), 90, 56, 180, 0, (a, c) => rechteck(a - 40, c - 25, a + 40, c + 25, 4)), null, reihe(Math.floor(l / 180), 90, 56, 180, 0, (a, c) => rechteck(a - 40, c - 25, a + 40, c + 25, 4))], in: ziel });
  for (const s of [-1, 1]) for (let i = 0; i < Math.floor(he / 5); i++) { b.kasten('Fingerleiste 5-fach', 'schwarz', x + s * 44 - 3, x + s * 44 + 3, y0 + i * 5 * HE + 2, y0 + (i + 1) * 5 * HE - 2, z, z + 6, { in: ziel }); for (let j = 0; j < 5; j++) { const yy = y0 + (i * 5 + j) * HE + HE / 2; b.kasten('Kabelfinger', 'schwarz', x + s * 44 - 1.6, x + s * 44 + 1.6, yy - 7, yy + 7, z + 6, z + 78, { r: 5, achse: 'x', in: ziel }); b.kasten('Kabelfinger', 'schwarz', x + s * 44 - (s > 0 ? 14 : 1.6), x + s * 44 + (s > 0 ? 1.6 : 14), yy - 9, yy + 9, z + 75, z + 78, { r: 4, achse: 'z', in: ziel }); } }
}
/** Schottblenden links und rechts neben der 19-Zoll-Ebene mit SnapIn-Ausbrüchen, dazu Schottung oben und Schottboden */
export function schottung(b, ziel, { D, y, h, z, zVorn, x = 0, stoff, ausbruch = [2, 2] }) {
  const innen = N.oeffnung / 2 + 24, yo = y + 0.5, L = h - 1; for (const s of [-1, 1]) { const a = x + s * innen, e = s * D / 2, br = Math.abs(e - a) - 1; if (br < 12) continue; const x0 = Math.min(a, e) + 0.5, aus = br > 90 ? [0.25, 0.75].slice(0, ausbruch.length).map((q, i) => rechteck(br / 2 - ausbruch[i] * 0 - (ausbruch[i] * HE) / 2, L * q - 225, br / 2 + (ausbruch[i] * HE) / 2, L * q + 225, 1)) : [];
    b.wanne('Schottblende', stoff, { o: [x0, yo, z], b: br, h: L, t: 1.5, r: 1.5, kanten: { [s > 0 ? 'rechts' : 'links']: [Math.min(60, Math.max(20, zVorn - z > 0 ? 40 : 20))] }, loecher: [...aus, kreis(br / 2, 60, 28), kreis(br / 2, L - 60, 28)], in: ziel });
    for (const q of aus.length ? [0.25, 0.75] : []) for (let i = 0; i < 2; i++) { const xm = x0 + br / 2 + (i - 0.5) * HE; b.kasten('Blindblende 1 HE senkrecht', stoff, xm - HE / 2 + 0.4, xm + HE / 2 - 0.4, yo + L * q - 240, yo + L * q + 240, z, z + 1.25, { in: ziel }); for (const yy of [-232, 232]) verschluss(b, ziel, xm, yo + L * q + yy, z + 1.25); }
    for (const yy of [60, L - 60]) b.dreh('Durchführungsmembran', 'gummi', [[32, 2], [22, 3]], [x0 + br / 2, yo + yy, z], 'z', { in: ziel, still: true }); }
}
/** Bodenmodul IS-1: Auflageleisten und Bodenbleche, mit = mit Kabeleinführung */
export function bodenmodul(b, ziel, { D, G, y, mit, t = 1.5 }) {
  for (const s of [-1, 1]) b.kant('Bodenauflageleiste', 'zink', { o: [s * D / 2, y - 2, s > 0 ? G / 2 : -G / 2], u: s > 0 ? NX : X, v: Y, laenge: G, punkte: s > 0 ? [[25, 0], [0, 0], [0, 25]] : [[0, 25], [0, 0], [25, 0]], t: 2, r: 2, in: ziel });
  const n = Math.max(3, Math.round((G - (mit ? 60 : 0)) / 200)), l = (G - (mit ? 60 : 0)) / n; for (let i = 0; i < n; i++) b.wanne('Bodenblech', 'zink', { o: [-D / 2 + 1.5, y + t + 1, G / 2 - i * l - 0.4], u: X, v: NZ, b: D - 3, h: l - 0.8, t, r: 1.5, kanten: { oben: [12], unten: [12] }, in: ziel });
  if (mit) for (const s of [-1, 1]) b.kasten('Bürstenleiste', 'buerste', -D / 2 + 2, D / 2 - 2, y, y + 3, -G / 2 + 30 + (s < 0 ? -28 : 0.5), -G / 2 + 30 + (s < 0 ? -0.5 : 28), { in: ziel });
}
/** iFlex-PDU senkrecht neben der hinteren Ebene mit Montagewinkeln oben und unten */
export function pduSenkrecht(b, ziel, { x, y, z, art, s = 1 }) { const g = b.gruppe('PDU senkrecht', [x, y, z], { dreh: [0, 180, 90], in: ziel }); pdu(b, g, art); for (const q of [45, art.L - 45]) b.kant('Montagewinkel iFlex', 'zink', { o: [q - 15, 0, -M0 - 8], u: Y, v: NZ, laenge: 30, punkte: [[-40, 30 - 0], [-40, 0], [40, 0]].reverse(), t: 1.5, r: 1.5, in: g }); void s; return g; }
const M0 = 52.6; void schwarz; void schluesselloch;
