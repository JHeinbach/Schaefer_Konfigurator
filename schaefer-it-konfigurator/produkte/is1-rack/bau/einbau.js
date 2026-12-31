/* =====================================================================
   19-Zoll-Zubehör und Kabelführung
   Alle Funktionen bauen in eine Gruppe mit Nullpunkt: Mitte des Einbaufelds, Unterkante der ersten HE, Vorderfläche der Lochwinkel (z nach vorn).
   Rückgabe: belegte HE. bestuecken() setzt eine Liste von oben nach unten in die Ebenen eines Schranks.
   ===================================================================== */
import { X, Y, Z, NX, NY, NZ, rechteck, feldMitte, kreis, langloch, reihe, vieleck, schluesselloch } from './kern.js';
import { mass, N } from './masse.js';
import { pdu } from './pdu.js';
const M = n => mass('ein', n), HE = N.he, FB = N.front, LB = N.lochbreite;
const hoehe = he => he * HE - M('spiel'), schwarz = s => (s === 'lack:9005' ? 'schwarz' : 'grau');

/** Gekantete 19-Zoll-Frontplatte mit Langlöchern in den äußeren Rasterlöchern */
function platte(b, g, he, stoff, { t = 1.5, loecher = [], kante = 12, z = 0, snap = false, name = 'Frontplatte', unten = true, kerbe = null } = {}) {
  const h = hoehe(he), y0 = M('spiel') / 2, ys = he === 1 ? (snap ? [HE / 2] : [N.loch1, HE - N.loch1]) : [N.loch1, he * HE - N.loch1], // SnapIn: 1 HE ein Verschluss je Seite in der Mitte (Katalog S. 82)
    lo = [-1, 1].flatMap(s => ys.map(y => (snap ? kreis(FB / 2 + s * LB / 2, y - y0, 9) : langloch(FB / 2 + s * LB / 2, y - y0, 10.5, 6.8))));
  b.wanne(name, stoff, { o: [-FB / 2, y0, z + t], b: FB, h, t, r: 1, kanten: { oben: [kante], ...(unten ? { unten: [kante] } : {}) }, kerbe, loecher: [...lo, ...loecher.map(k => k.map(p => ({ ...p, x: p.x + FB / 2, y: p.y - y0 })))], einzug: 18, in: g });
  for (const s of [-1, 1]) for (const y of ys) snap ? verschluss(b, g, s * LB / 2, y, z + t) : schraubeM6(b, g, s * LB / 2, y, z + t);
  return h;
}
/** SnapIn-Verschluss und Befestigungsset M6 (CAD-Körper); blick −1: von hinten verschraubt */
const verschluss = (b, g, x, y, z) => { b.zukauf('snapin', { o: [x, y, z], in: g, still: true }); };
const schraubeM6 = (b, g, x, y, z, blick = 1) => { b.zukauf('schraube-m6', { o: [x, y, z], u: blick > 0 ? X : NX, v: Y, in: g, still: true }); };

export function blindblende(b, g, { he = 1, stoff }) { platte(b, g, he, stoff, { t: 1.25, snap: true, name: `Blindblende ${he} HE` }); return he; }
export function buerstenblende(b, g, { stoff }) { // unten offen: Halter mit Lamellen hängt in der Ausklinkung und reicht bis zur Unterkante (Katalog S. 83)
  const y0 = M('spiel') / 2, B = FB / 2 - 34; platte(b, g, 1, stoff, { t: 1.5, snap: true, unten: false, kerbe: { seite: 'unten', von: 34, bis: FB - 34, tiefe: 37 }, name: 'Kabeleinführblende 1 HE' });
  b.prisma('Bürstenhalter', 'kunststoff:#6E7170', { o: [B - 0.5, y0, 0], u: Z, v: Y, t: 2 * B - 1, kontur: vieleck([[-3, 24], [1.2, 24], [2.6, 26], [2.2, 40.5], [1.55, 40.5], [1.55, 36.9], [-0.05, 36.9], [-0.05, 40.5], [-3, 40.5]]), in: g }); b.kasten('Lamellen', 'buerste', -B + 1, B - 1, y0 + 0.4, y0 + 24, -2.4, 0.4, { achse: 'z', in: g, still: true }); b.schild('Lamellenkamm', 'lamellen|138', { o: [-B + 1, y0 + 0.4, 0.45], b: 2 * B - 2, h: 23.6, in: g }); return 1;
}
/** Rangierpanel. art: kunststoff (T 56) | stahl1 (T 70) | stahl2 (2 HE, T 110) | chrom75 | chrom110 */
export function rangierpanel(b, g, { art = 'kunststoff', stoff }) {
  const he = art === 'stahl2' ? 2 : 1, t = art.startsWith('stahl') ? 2 : 1.5, m = he * HE / 2, xs = [-180, -90, 0, 90, 180]; platte(b, g, he, stoff, { t, name: `Rangierpanel ${he} HE` });
  for (const x of xs) buegel(b, g, art, x, m, t, stoff); return he;
}
function buegel(b, g, art, x, m, t, stoff) {
  if (art === 'kunststoff' || art.startsWith('chrom')) { b.zukauf({ kunststoff: 'buegel-pa', chrom75: 'buegel-75', chrom110: 'buegel-110' }[art], { o: [x, m, t], in: g, still: true }); return; }
  { const [T, H] = art === 'stahl2' ? [110, 80] : [70, 40], br = 25; // Flachstahl 25 × 2: oben am Panel, unten zurück mit offenem Spalt (Katalog S. 78)
    b.kant('Gekanteter Rangierbügel', stoff, { o: [x - br / 2, m, t], u: Y, v: Z, laenge: br, punkte: [[H / 2, 0], [H / 2, T], [-H / 2, T], [-H / 2, 14]].reverse(), t: 2, r: 3, in: g }); }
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
const finger = (b, g, x, y, z, s) => { b.kasten('Kabelfinger', 'schwarz', x - 9, x + 9, y - (s > 0 ? 3 : 0), y + (s > 0 ? 0 : 3), z, z + 75, { r: 6, achse: 'y', in: g }); b.kasten('Kabelfinger', 'schwarz', x - 14, x + 14, y - (s > 0 ? 14 : 0), y + (s > 0 ? 0 : 14), z + 75, z + 78, { r: 5, achse: 'z', in: g }); };

/* ---------- Fachböden ---------- */
/** Schräge Schlitze (45°) im Raster 52 × 49,4; erste und letzte Reihe ohne die äußeren Schlitze (Produktfoto entzerrt) */
export const schraegSchlitze = (B, T, rand = 30) => { const [w, l, tx, ty] = M('schlitzB'), q = Math.SQRT1_2, r = w / 2, h = (l - w) / 2, k = Math.tan(Math.PI / 4), aus = [], nx = Math.floor((B / 2 - 24) / tx - 0.5) * 2 + 2, ny = Math.floor((T - 2 * rand) / ty);
  for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) { if ((j === 0 || j === ny) && (i === 0 || i === nx - 1)) continue; const x = B / 2 + (i - (nx - 1) / 2) * tx, y = T / 2 + (j - ny / 2) * ty, p = (a, c, b) => [x + (a - c) * q, y + (a + c) * q, b]; aus.push(vieleck([p(-h, -r, 0), p(h, -r, k), p(h, r, 0), p(-h, r, k)])); } return aus; };
/** Fachboden fest mit Frontbefestigung: 1 HE (445 × 250) oder 2 HE (445 × 400) */
export function fachbodenFront(b, g, { he = 1, stoff }) {
  const [B, T] = he === 1 ? [445, 250] : [445, 400], h = hoehe(he);
  b.wanne('Fachboden Tableau', stoff, { o: [-B / 2, 2, 0], u: X, v: NZ, b: B, h: T, t: 1.5, r: 1.5, kanten: { oben: [he === 1 ? 14 : 20], unten: [] }, in: g });
  for (const s of [-1, 1]) { const x = s * B / 2; b.prisma('Seitenwange', stoff, { o: [x - (s > 0 ? 1.5 : 0), 2, 0], u: Y, v: Z, t: 1.5, kontur: vieleck([[0, -T], [15, -T], [h - 2, -30], [h - 2, 0], [0, 0]]), in: g, blech: true }); b.prisma('Befestigungslasche', stoff, { o: [0, 0, 0], t: 1.5, kontur: rechteck(Math.min(x, s * FB / 2), 0.4, Math.max(x, s * FB / 2), h, 2), loecher: [N.loch1, he * HE - N.loch1].map(y => langloch(s * LB / 2, y, 10.5, 6.8)), in: g, blech: true }); for (const y of [N.loch1, he * HE - N.loch1]) schraubeM6(b, g, s * LB / 2, y, 1.5); }
  b.kasten('Vorderkante', stoff, -B / 2 + 1.5, B / 2 - 1.5, 2, 14, -1.5, 0, { in: g }); return he;
}
/** Außenseite der Montagewinkel: genau die 450 mm der 19-Zoll-Öffnung; mit dem 448 mm breiten Tableau bleibt für das Blech 1 mm */
const XW = 225;
/** Fachboden 1 HE an zwei Ebenen, fest oder mit Vollauszug. tiefe 400 | 500 | 600, abstand = Ebenenabstand */
export function fachboden(b, g, { tiefe = 500, abstand = 747, auszug = false, schwer = false, stoff, id = 'fb' }) {
  const t = schwer ? 2 : 1, B = schwer ? 410 : auszug ? 422 : 448, y = 1, hk = schwer ? 44 : 42, kante = hk - (auszug ? 0.2 : 1.2) /* steht auf dem Schenkel der Montagewinkel */; const ziel = auszug ? b.gruppe('Auszug', [0, 0, 0], { in: g, bewegung: { art: 'auszug', id, name: 'Fachboden', weg: tiefe - 20 } }) : g, z0 = auszug ? -4 : -(abstand - tiefe) / 2;
  for (const s of [-1, 1]) { const x = s * XW, tw = auszug ? 1.5 : 1, seite = p => ({ u: s > 0 ? NX : X, punkte: p }); // Material liegt immer innen
    // Montagewinkel mit Langloch, vorn und hinten Laschen mit vier Löchern
    b.kant('Montagewinkel', 'zink', { o: [x, y, s > 0 ? 0 : -abstand], v: Y, laenge: abstand, ...seite([[0, 42], [0, 0], [auszug ? 14 : 20, 0]]), t: tw, r: 1.5, loecher: [[langloch(abstand / 2, 18, abstand * 0.62, 6.5)], null], in: g });
    for (const [z, bl] of [[0, 1], [-abstand, -1]]) { const xa = Math.min(x, s * FB / 2), br = Math.abs(s * FB / 2 - x); b.prisma('Befestigungslasche', 'zink', { o: [xa, 1, bl > 0 ? 0 : z - 1.5], t: 1.5, kontur: rechteck(0, 0, br, 42, 1.5), loecher: [N.loch1, HE / 2, HE - N.loch1].map(q => kreis(s * LB / 2 - xa, q - 1, 6.6)), in: g, blech: true }); for (const yy of [N.loch1, HE - N.loch1]) schraubeM6(b, g, s * LB / 2, yy, bl > 0 ? 1.5 : z - 1.5, bl); }
    // Vollauszug: drei ineinander laufende C-Schienen mit Kugelkäfig; die innere trägt das Tableau
    if (auszug) { const innen = B / 2, frei = XW - 2.75 - innen, ts = frei / 3.4, ym = 22, schiene = (n, a, h, ziel2, l, zv) => { const xa = s * (XW - 2.75 - a); b.kant(`Teleskopschiene ${n}`, 'zink', { o: [xa, ym, s > 0 ? zv : zv - l], v: Y, laenge: l, ...seite([[ts * 1.05, -h / 2], [0, -h / 2], [0, h / 2], [ts * 1.05, h / 2]]), t: 1.2, r: 0.8, loecher: [null, [0.12, 0.38, 0.64, 0.88].map(q => kreis(l * q, h / 2, 5)), null], in: ziel2 }); };
      const ls = Math.min(tiefe + 6, abstand - 6); schiene('außen', 0, 35, g, ls, -3); schiene('mitte', ts * 1.1, 27, g, ls, -3); schiene('innen', ts * 2.2, 19, ziel, ls, -3); for (const q of [-1, 1]) b.kasten('Kugelkäfig', 'stahl', Math.min(s * (XW - 4.05 - ts * 0.5), s * (XW - 4.05 - ts)), Math.max(s * (XW - 4.05 - ts * 0.5), s * (XW - 4.05 - ts)), ym + q * 14.6 - 0.8, ym + q * 14.6 + 0.8, -ls * 0.7, -ls * 0.1, { in: g, still: true }); } }
  b.wanne('Tableau perforiert', stoff, { o: [-B / 2, y + hk, z0], u: X, v: NZ, b: B, h: tiefe, t, r: schwer ? 1.5 : 1, kanten: { links: [kante], rechts: [kante], oben: [kante], unten: [kante] }, ecken: true, loecher: schraegSchlitze(B, tiefe), in: ziel }); return schwer ? 2 : 1;
}
/** Dokumentenschublade 1 HE (485 tief) oder 2 HE (395 tief) */
export function schublade(b, g, { he = 1, stoff, id = 'sl' }) {
  const T = he === 1 ? 485 : 395, t = he === 1 ? 1.25 : 1.5, h = hoehe(he), B = 443, y = 1, z = b.gruppe('Schublade', [0, 0, 0], { in: g, bewegung: { art: 'auszug', id, name: 'Dokumentenschublade', weg: he === 1 ? 315 : 375 } }), iB = he === 1 ? 415 : 408, iT = he === 1 ? 420 : 387, deckel = he === 1 ? 'zink' : stoff;
  // Gehäuse: Deckel und Seiten aus einem Blech (1 HE verzinkt, 2 HE lackiert), Boden getrennt
  b.wanne('Gehäuse', deckel, { o: [-B / 2, y + h - 1, -0.5], u: X, v: NZ, b: B, h: T - 0.5, t, r: 1.5, kanten: { links: [h - 3], rechts: [h - 3], oben: [h - 3] }, ecken: true, in: g }); b.wanne('Gehäuse Boden', 'zink', { o: [B / 2 - 2, y + 1, -4], u: NX, v: NZ, b: B - 4, h: T - 8, t: 1, r: 1, in: g });
  for (const s of [-1, 1]) { const xa = Math.min(s * B / 2, s * FB / 2); b.prisma('Befestigungslasche', deckel, { o: [xa, 0.4, 0], t: 1.5, kontur: rechteck(0, 0, FB / 2 - B / 2, h, 2), loecher: [N.loch1, he * HE - N.loch1].map(q => langloch(s * LB / 2 - xa, q - 0.4, 10.5, 6.8)), in: g, blech: true }); for (const q of [N.loch1, he * HE - N.loch1]) schraubeM6(b, g, s * LB / 2, q, 1.5);
    const a = B / 2 - t, i = iB / 2 + t, m = he * HE / 2, hs = he === 1 ? 26 : 35, schiene = (n, x, hh, ziel) => b.kant(`Teleskopschiene ${n}`, 'zink', { o: [s * x, m, s > 0 ? -3 : -3 - (iT - 6)], u: s > 0 ? NX : X, v: Y, laenge: iT - 6, punkte: [[4, hh / 2], [0, hh / 2], [0, -hh / 2], [4, -hh / 2]], t: 1.1, r: 0.8, in: ziel }); schiene('außen', a, hs, g); schiene('innen', i + 5, hs - 9, z); }
  const hh = he === 1 ? 35 : 78, wand = [hh]; b.wanne('Schubladenkasten', stoff, { o: [iB / 2 + t, 3, -2], u: NX, v: NZ, b: iB + 2 * t, h: iT, t, r: 1.5, kanten: { links: wand, rechts: wand, oben: wand }, ecken: true, in: z });
  b.wanne('Schubladenfront', stoff, { o: [-B / 2 + 1, 1.5, 3.4], b: B - 2, h: h - 2, t, r: 1, kanten: { oben: [3.7], unten: [3.7], links: [3.7], rechts: [3.7] } /* Front schließt bündig vor dem Gehäuse */, ecken: true, loecher: [kreis(he === 1 ? B - 26 : B / 2 - 1, h / 2, 16)], in: z });
  if (he === 1) { b.zukauf('buegelgriff', { o: [0, he * HE / 2 - 1, 3.4], in: z, still: true }); b.zukauf('zylinderschloss', { o: [B / 2 - 25, h / 2 + 1.5, 3.4], in: z, still: true }); } else b.zukauf('hebelschloss', { o: [0, h / 2 + 1.5, 3.4], in: z, still: true });
  return he;
}
/** LED-Innenleuchte 0,5 HE: 448 × 54,5 × 26 */
export function leuchte(b, g) { b.zukauf('leuchte', { o: [0, 9, 0], in: g, still: true }); for (const s of [-1, 1]) { b.kant('Haltewinkel', 'zink', { o: [s > 0 ? 203 : -241, 0, 0], u: Y, v: Z, laenge: 38, punkte: [[41, 1.5], [7.5, 1.5], [7.5, -30]], t: 1.5, r: 1.5, loecher: [[langloch(s > 0 ? LB / 2 - 203 : 241 - LB / 2, 41 - HE / 2, 10.5, 6.8)], null], enden: [null, s > 0 ? [0, 20.5] : [17.5, 38]], in: g }); schraubeM6(b, g, s * LB / 2, HE / 2, 1.5); } return 1; } // Winkel vor dem Lochwinkel, Schenkel unter dem Gehäuse
/** Gleitschienen, Auflage 28 mm je Seite */
export function gleitschienen(b, g, { abstand = 747 }) { for (const s of [-1, 1]) { const x = s * 224.6; b.kant('Gleitschiene', 'zink', { o: [x, 2, s > 0 ? 0 : -abstand], u: s > 0 ? NX : X, v: Y, laenge: abstand, punkte: [[0, 40], [0, 0], [28, 0]], t: 1.5, r: 1.5, in: g }); for (const [z, bl] of [[0, 1], [-abstand, -1]]) { b.kasten('Schienenflansch', 'zink', Math.min(x, s * FB / 2), Math.max(x, s * FB / 2), 1, 42, bl > 0 ? 0 : z - 1.5, bl > 0 ? 1.5 : z, { in: g }); for (const y of [N.loch1, HE - N.loch1]) b.dreh('Linsenschraube M6', 'zink', [[15, 1.2], [11, 2.4]], [s * LB / 2, y, bl > 0 ? 1.5 : z - 1.5], bl > 0 ? 'z' : '-z', { in: g, still: true }); } } return 1; }
/** Lüftermodul 2-fach (7719300) */
export const TEILE = { blindblende, buerstenblende, rangierpanel, durchfuehrpanel, kabelmanager19, fachbodenFront, fachboden, schublade, leuchte, gleitschienen };

/** Liste [{ art, …Angaben }] von oben nach unten in die Ebenen setzen; was nicht passt, steht in b.hinweise */
export function bestuecken(b, ebenen, liste, stoff) {
  const frei = ebenen.map(e => e.n); let f = ebenen.length - 1, n = 0;
  for (const t of liste) { const he = t.art === 'fachboden' ? (t.schwer ? 2 : 1) : t.he || (t.variante === 'stahl2' ? 2 : 1); let k = f; while (k >= 0 && frei[k] < he) k--; if (k < 0) { b.hinweise.push(`${t.art}: kein Platz mehr`); continue; }
    const e = ebenen[k]; frei[k] -= he; const g = b.gruppe('Einbau', [e.x, e.y + frei[k] * HE, e.zv], { in: e.gruppe }); TEILE[t.art](b, g, { stoff, abstand: e.zv - e.zh, id: `e${n++}`, ...t, art: t.variante }); }
}
/** Wahl der 19-Zoll-Einbauten aus den Merkmalen, von oben nach unten */
export function einbauListe(w, abstand) {
  const l = [], n = k => Number(w[k]) || 0, mal = (k, t) => { for (let i = 0; i < n(k); i++) l.push({ ...t }); };
  if (w.leuchte === 'ja') l.push({ art: 'leuchte' });
  for (let i = 0; i < Math.max(n('rangier'), n('buerstenblenden')); i++) { if (i < n('rangier')) l.push({ art: 'rangierpanel', variante: w.rangierart || 'kunststoff', he: w.rangierart === 'stahl2' ? 2 : 1 }); if (i < n('buerstenblenden')) l.push({ art: 'buerstenblende' }); }
  if (w.schublade && w.schublade !== 'ohne') l.push({ art: 'schublade', he: +w.schublade });
  mal('auszugboeden', { art: 'fachboden', auszug: true, tiefe: bodenTiefe(abstand, true) }); mal('fachboeden', { art: 'fachboden', tiefe: bodenTiefe(abstand, false) || 400 }); mal('blenden', { art: 'blindblende', he: 1 }); return l;
}
/** Größte lieferbare Fachbodentiefe für einen Ebenenabstand (Einschubtiefe laut Katalog S. 84) */
export const bodenTiefe = (abstand, auszug) => (auszug ? [[400, 422, 672], [500, 522, 772], [600, 522, 772]] : [[400, 447, 647], [500, 522, 747], [600, 622, 847]]).filter(([, a, c]) => abstand >= a && abstand <= c).map(z => z[0]).at(-1) || 0;

/* ---------- Kabelführung und Schottung im IS-1 ---------- */
/** Kabelrinne senkrecht: Breite 100 | 150 | 200, Finger alle 19 mm; Mitte x, Front z */
export function kabelrinne(b, ziel, { x, y, z, h, breite = 100, stoff }) {
  // Je 100 mm: Kamm für Kabelbinder (Finger alle 19 mm), darunter Rundlöcher 6,5, Quadratlöcher 12 und 9,5, Rundlöcher 4,8 (Katalog S. 32)
  const l = h - 60, n = Math.floor(l / 100), a0 = (l - n * 100) / 2 + 12, nf = Math.floor((breite - 16) / 19), q0 = (breite - nf * 19) / 2, kamm = a => { const p = [[a, q0], [a, breite - q0], [a + 5, breite - q0]]; for (let i = nf - 1; i >= 0; i--) { const m = q0 + (i + 0.5) * 19; p.push([a + 5, m + 2.6], [a + 24, m + 2.6], [a + 24, m - 2.6], [a + 5, m - 2.6]); } p.push([a + 5, q0]); return vieleck(p); };
  const quer = (a, d, form) => { const k = Math.max(2, Math.round((breite - 30) / 38)); return reihe(k, a, breite / 2 - (k - 1) * 19, 0, 38, form); }, grund = []; for (let i = 0; i < n; i++) { const a = a0 + i * 100; grund.push(kamm(a), ...quer(a + 36, 0, (p, q) => kreis(p, q, 6.5)), ...quer(a + 50, 0, (p, q) => feldMitte(p, q, 12, 12)), ...quer(a + 66, 0, (p, q) => feldMitte(p, q, 9.5, 9.5)), ...quer(a + 79, 0, (p, q) => kreis(p, q, 4.8))); }
  b.kant('Kabelrinne', stoff, { o: [x, y + 30 + l, z], u: X, v: Z, laenge: l, punkte: [[-breite / 2, 30], [-breite / 2, 0], [breite / 2, 0], [breite / 2, 30]], t: 1.5, r: 1.5, loecher: [null, grund, null], in: ziel });
  for (const yy of [y + 60, y + h - 60]) b.kant('Montagewinkel', 'zink', { o: [x - 20, yy, z], u: Y, v: NZ, laenge: 40, punkte: [[14, 0], [0, 0], [0, 18]].reverse(), t: 1.5, r: 1.5, in: ziel });
}
/** Vertikaler Kabelmanager 90 × 112 mit L-Fingern je HE und Deckel; s = Seite */
export function kabelmanager(b, ziel, { x, y, z, h, he, stoff }) {
  const l = he * HE, y0 = y + (h - l) / 2, n = Math.floor(l / 180), aus = reihe(n, l / 2 - (n - 1) * 90, 56, 180, 0, (a, c) => rechteck(a - 40, c - 25, a + 40, c + 25, 4)), linie = k => k.flatMap(f => { const p = f.filter((_, i) => i % 2 === 0); void p; return []; }); void linie;
  b.kant('Kabelkanal', stoff, { o: [x, y0 + l, z], u: X, v: Z, laenge: l, punkte: [[-45, 0], [-45, -112], [45, -112], [45, 0]], t: 1.25, r: 1.25, loecher: [aus, reihe(n, l / 2 - (n - 1) * 90, 45, 180, 0, (a, c) => rechteck(a - 40, c - 25, a + 40, c + 25, 4)), aus], in: ziel });
  if (b.fern) for (const s of [-1, 1]) for (let i = 0; i < he; i++) { const xf = x + s * 45, yf = y0 + (i + 0.5) * HE; b.kasten('Finger', 'kunststoff:#232426', xf - 3, xf + 3, yf - 5.5, yf + 5.5, z, z + 78, { in: ziel, still: true }); b.kasten('Finger', 'kunststoff:#232426', s > 0 ? xf - 28 : xf - 3, s > 0 ? xf + 3 : xf + 28, yf - 5.5, yf + 5.5, z + 78, z + 84.4, { in: ziel, still: true }); } // Fernansicht im Raum
  else for (const s of [-1, 1]) for (let i = 0; i < Math.floor(he / 5); i++) b.zukauf('kabelfinger', { o: [x + s * 45, y0 + (i + (s > 0 ? 1 : 0)) * 5 * HE, z], u: s > 0 ? NX : X, v: s > 0 ? NY : Y, in: ziel, still: true });
  // Geteilter Deckel vor den Fingern, je Hälfte vier Klammern
  for (const q of [0, 1]) { const hd = l / 2 - 2; b.wanne('Deckel', stoff, { o: [x - 44, y0 + q * (l / 2) + 1, z + 91], b: 88, h: hd, t: 1.25, r: 1.25, kanten: { links: [10], rechts: [10] }, loecher: [0.02, 0.98].map(f => kreis(44, hd * f + (f < 0.5 ? 8 : -8), 5)), in: ziel }); for (const s of [-1, 1]) for (const f of [0.22, 0.78]) b.prisma('Deckelklammer', 'kunststoff:#232426', { o: [x, y0 + Math.round((q * (l / 2) + hd * f) / HE) * HE + 11, z], u: X, v: Z, t: 22, kontur: vieleck([[44.1, 80], [47, 80], [47, 93], [38, 93], [38, 91.1], [44.1, 91.1]].map(([p, r]) => [s * p, r])), in: ziel, still: true }); } // greift zwischen zwei Fingern um die Deckelkante
}
/** Schottblenden links und rechts neben der 19-Zoll-Ebene mit SnapIn-Ausbrüchen, dazu Schottung oben und Schottboden */
/** manager: Seiten (±1) mit vertikalem Kabelmanager; dort sitzt die Blende hinter dem Kanal und schließt seitlich an ihn an (Rack-Katalog S. 35) */
export function schottung(b, ziel, { D, y, h, z, zVorn, x = 0, stoff, ausbruch = [2, 2], manager = [] }) {
  const innen = N.oeffnung / 2 + 24, yo = y + 0.5, L = h - 1; for (const s of [-1, 1]) { const a = x + s * innen, e = s * D / 2, br = Math.abs(e - a) - 3.2 /* außen Platz für die Kante des Schottbodens */; if (br < 12) continue; const x0 = Math.min(a, e) + (s > 0 ? 0.5 : 2.7);
    if (manager.includes(s)) { const zm = z - 114; b.wanne('Schottblende für Kabelmanager', stoff, { o: [x0 + br, yo, zm], u: NX, b: br, h: L, t: 1.5, r: 1.5, kanten: { [s > 0 ? 'rechts' : 'links']: [71.8] /* bis an den Rücken des Lochwinkels */, [s > 0 ? 'links' : 'rechts']: [40] }, loecher: [0.2, 0.5, 0.8].map(q => feldMitte(br / 2, L * q, Math.min(46, br - 34), 150, 4)), in: ziel }); for (const q of [0.2, 0.5, 0.8]) for (const r of [-1, 1]) b.kasten('Bürstenleiste', 'buerste', x0 + br / 2 + (r < 0 ? -Math.min(23, br / 2 - 17) : 0.3), x0 + br / 2 + (r < 0 ? -0.3 : Math.min(23, br / 2 - 17)), yo + L * q - 75, yo + L * q + 75, zm - 2, zm - 0.4, { in: ziel, still: true }); continue; }
    const aus = br > 90 ? [0.25, 0.75].slice(0, ausbruch.length).map((q, i) => rechteck(br / 2 - ausbruch[i] * 0 - (ausbruch[i] * HE) / 2, L * q - 225, br / 2 + (ausbruch[i] * HE) / 2, L * q + 225, 1)) : [];
    b.wanne('Schottblende', stoff, { o: [x0, yo, z], b: br, h: L, t: 1.5, r: 1.5, kanten: { [s > 0 ? 'rechts' : 'links']: [Math.min(60, Math.max(20, zVorn - z > 0 ? 40 : 20))] }, loecher: [...aus, kreis(br / 2, 60, 28), kreis(br / 2, L - 60, 28), ...(aus.length ? [0.25, 0.75] : []).flatMap(q => [-0.5, 0.5].flatMap(i => [-232, 232].map(d => feldMitte(br / 2 + i * HE, L * q + d, 9.5, 9.5))))], in: ziel });
    for (const q of aus.length ? [0.25, 0.75] : []) for (let i = 0; i < 2; i++) { const xm = x0 + br / 2 + (i - 0.5) * HE; b.prisma('Blindblende 1 HE senkrecht', stoff, { o: [xm - HE / 2 + 0.4, yo + L * q - 240, z], t: 1.25, kontur: rechteck(0, 0, HE - 0.8, 480, 1), loecher: [8, 472].map(a => kreis(HE / 2 - 0.4, a, 9)), in: ziel, blech: true }); for (const yy of [-232, 232]) verschluss(b, ziel, xm, yo + L * q + yy, z + 1.25); }
    for (const yy of [60, L - 60]) b.dreh('Durchführungsmembran', 'gummi', [[32, 2], [22, 3]], [x0 + br / 2, yo + yy, z], 'z', { in: ziel, still: true }); }
}
/** Schottboden (400 tief, vor dem kürzeren Bodenmodul) und Blechstreifen über der vorderen Ebene (Katalog S. 30). vorn = vordere Rahmeninnenkante, zf = Front des Querträgers, quer: Rahmen mit Querträgern */
export function schottBlech(b, ziel, { D, x = 0, vorn, oben, yo, zf, quer }) {
  const [T, hoch] = M('schottboden'), seite = quer ? hoch : hoch - 5 /* unter dem Einbauwinkel am Rahmen */, [h, kuerzer] = M('schottOben'), B = D - 1, l = T - 0.4, L = quer ? D - kuerzer : D - 1, a = vorn - zf, platz = s => !quer || D / 2 - s * x > 270 /* sonst sitzt dort der Einbauwinkel am Rahmen */, fenster = (von, bis) => (quer ? [[rechteck(von, 3.2, bis, seite - 3.8, 1)]] : []); // Fenster für die Krallen des Querträgers
  b.wanne('Schottboden', 'zink', { o: [B / 2, oben - 1.5, vorn - 0.2], u: NX, v: NZ, b: B, h: l, t: 1.5, r: 1.5, kanten: { ...(platz(1) ? { links: [seite] } : {}), ...(platz(-1) ? { rechts: [seite] } : {}) }, kantLoecher: { links: fenster(l - a - 45, l - a + 3), rechts: fenster(a - 3, a + 45) }, in: ziel });
  b.prisma('Schottung oben', 'zink', { o: [-L / 2, yo + 0.3, zf], t: 1.5, kontur: rechteck(0, 0, L, h), loecher: quer ? [-1, 0, 1].map(s => kreis(L / 2 + s * (D / 2 - 55), 11.2, 5)) : [], in: ziel, blech: true });
}
/** Bodenmodul IS-1: Auflageleisten und Bodenbleche, mit = mit Kabeleinführung */
/** oben = Oberkante der Auflageleisten; G = Länge ab der hinteren Rahmeninnenkante zh (neben einem Schottboden 400 kürzer) */
export function bodenmodul(b, ziel, { D, G, zh = -G / 2, oben, mit, t = 1.5 }) { // Breiten und Teilung aus dem Produktfoto entzerrt; Anzahl der Bleche 3 bis 6 je nach Tiefe (Katalog S. 27)
  const [bl, hinten, buerste, steg] = M('boden'), n = G < 600 ? 2 : G < 750 ? 3 : G < 1000 ? 4 : 5, zi = zh + G, lasche = M('bodenLasche'), innen = 2.3 /* hinter der Stirnlasche */, rest = G - 2 * innen - (mit ? buerste + steg : 0) - hinten, teile = [...Array(n).fill(rest / n), hinten];
  for (const s of [-1, 1]) { const x0 = s < 0 ? -D / 2 : D / 2 - bl; b.wanne('Bodenauflageleiste', 'zink', { o: [x0, oben, zi], u: X, v: NZ, b: bl, h: G, t: 2, r: 2, kanten: { [s < 0 ? 'links' : 'rechts']: [lasche], oben: [lasche], unten: [lasche] }, kantLoecher: { oben: [[kreis(bl / 2, lasche / 2, 6.5)]], unten: [[kreis(bl / 2, lasche / 2, 6.5)]] }, ecken: true, loecher: [16.5, G - 16.5].map(a => kreis(s < 0 ? 17.5 : bl - 17.5, a, 8)), in: ziel }); }
  let a = innen; for (const l of teile) { b.wanne('Bodenblech', 'zink', { o: [D / 2 - bl + 18, oben - 14, zi - a - 0.4], u: NX, v: NZ, b: D - 2 * bl + 36, h: l - 0.8, t, r: 1.5, kanten: { unten: [12], oben: [12] }, in: ziel }); a += l; }
  if (mit) { const zr = zh + innen + 1.6, z1 = zi - a, z0 = zr + steg + 1.5, bx = D / 2 - bl, m = (z0 + z1) / 2; b.kant('Abschlussleiste', 'zink', { o: [-bx - 6, oben - 3.8, zr], u: Y, v: Z, laenge: 2 * bx + 12, punkte: [[-12, steg], [0, steg], [0, 0], [-12, 0]], t: 1.5, r: 1.5, in: ziel });
    for (const s of [-1, 1]) { const h0 = s < 0 ? z0 + 0.2 : z1 - 20.2; b.kasten('Bürstenhalter', 'kunststoff:#2E3032', -bx, bx, oben - 12, oben - 5.6, h0, h0 + 20, { r: 2, achse: 'x', in: ziel }); const [k0, k1] = s < 0 ? [z0 + 20, m - 0.4] : [m + 0.4, z1 - 20]; b.kasten('Lamellen', 'buerste', -bx, bx, oben - 10, oben - 8, k0, k1, { in: ziel, still: true }); b.schild('Lamellenkamm', `lamellen|${Math.round(2 * bx / 3)}`, { o: [-bx, oben - 7.95, k1], u: X, v: NZ, b: 2 * bx, h: k1 - k0, in: ziel }); } }
}
/** iFlex-PDU senkrecht neben der hinteren Ebene mit Montagewinkeln oben und unten */
/** PDU senkrecht, Steckdosen nach hinten. y = Unterkante; kopf: Einspeisung und Bedienfeld 'oben' oder 'unten' */
export function pduSenkrecht(b, ziel, { x, y, z, art, kopf = 'oben' }) { const ab = kopf === 'unten', g = b.gruppe('PDU senkrecht', [x, ab ? y + art.L : y, z], { dreh: [0, 180, ab ? -90 : 90], in: ziel }); g.dosen = pdu(b, g, art).dosen; for (const q of [45, art.L - 45]) b.kant('Montagewinkel iFlex', 'zink', { o: [q - 15, 0, -M0 - 8], u: Y, v: NZ, laenge: 30, punkte: [[-40, 30 - 0], [-40, 0], [40, 0]].reverse(), t: 1.5, r: 1.5, in: g }); return g; }
const M0 = 52.6; void schwarz; void schluesselloch;
