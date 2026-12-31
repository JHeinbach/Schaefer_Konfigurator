/* =====================================================================
   IS-1 – Rahmen, 19-Zoll-Ebenen, Türen und Verkleidung aller IS-1 Schränke (auch Grundlage für SideCooler, Edge und OCP)
   Maße: masse.js (Gruppe is1), überwiegend aus den Produktfotos von SCHÄFER eingemessen (docs/IS1-VERMESSUNG.md).
   Lage: Mitte des Schranks auf dem Boden; y0 = Unterkante des Rahmens. Fast alle Anbauteile sitzen auf einem 125-mm-Raster ab Rahmenmitte (raster()).
   Inhalt: masse() · raster() · rahmen() · lochwinkel() · ebenen() · griff() · tuer() · seitenwand() · strebe() · dach() · fuesse() · sockel() · coloTeilung() · schrank()
   ===================================================================== */
import { X, Y, Z, NX, NY, NZ, rechteck, feldMitte, kreis, langloch, sechseck, reihe, kreuz, vieleck, umfang, biegeLaenge } from './kern.js';
import { mass, N } from './masse.js';
const M = n => mass('is1', n);
export const HE = N.he;
export const HE_ZAHL = { 1200: 25, 1800: 38, 2000: 43, 2200: 47 };

/** Hauptmaße eines Schranks: C, F, A außen, D, G, BH licht */
export function masse(o) { const p = M('profil'), C = o.B - M('abzugB'), F = o.T - M('abzugT'), A = o.H - M('abzugH'); return { C, F, A, D: C - 2 * p, G: F - 2 * p, BH: A - 2 * p, p }; }
/** Rasterpunkte A/2 + 125·k zwischen von und bis (Höhe über Rahmenunterkante) */
export const raster = (A, von, bis) => { const t = M('dreierTeilung'), l = []; for (let k = Math.ceil((von - A / 2) / t - 1e-6); A / 2 + k * t <= bis + 1e-6; k++) l.push(A / 2 + k * t); return l; };
const naechster = (l, y) => l.reduce((a, v) => (Math.abs(v - y) < Math.abs(a - y) ? v : a), Infinity);
/** Öffnungswinkel angereihter Schränke, wenn alle Türen zugleich offen stehen: vorn frei von den Auszügen des Nachbarn, hinten Band an Band bei geteilten Türen, im eingehausten Gang frei von den Türen am Gangende */
export const REIHE = { vorn: 95, hinten: 85, gang: 85 };
/** Höhen einer Tür zwischen unten und oben (über der Rahmenunterkante): Scharniere, Schließpunkte und Griff im 125er Raster des Rahmens, über der Türunterkante. Gilt auch für die Türen der SideCooler, damit in der Reihe alles fluchtet */
export function tuerLage(A, unten = M('tuerRand'), oben = A - M('tuerRand')) {
  const u = unten, h = oben - u, ra = raster(A, u + 60, oben - 60), sch = h > 900 ? [ra[0], naechster(ra, u + h / 2), ra[ra.length - 1]] : [ra[0], ra[ra.length - 1]], mitte = u + h / 2, gr = naechster(ra, mitte), schl = h > 1500 ? (v => [-v, -250, 250, v])(h > 1900 ? 875 : 750).map(v => A / 2 + v) : sch.filter((_, j, l) => j === 0 || j === l.length - 1);
  return { u, h, scharnierY: sch.map(v => v - u), schliessY: schl.map(v => v - u), griffY: (Math.abs(gr - mitte) < 35 ? gr : mitte) - u + M('griffY') };
}

/** Kantprofil mit vorgegebener Längsrichtung. Querschnitt in u/v (u, v dürfen gespiegelt liegen), Material links der Laufrichtung in diesem Bild;
    loecher[i]: x ab Anfang in Längsrichtung, y ab Schenkelanfang */
function profil(b, name, stoff, { o, u, v, lang, laenge, punkte, loecher = [], ...rest }) {
  const L = kreuz(u, v); if (L[0] * lang[0] + L[1] * lang[1] + L[2] * lang[2] > 0) return b.kant(name, stoff, { o, u, v, laenge, punkte, loecher, ...rest });
  const n = punkte.length - 1, len = i => Math.hypot(punkte[i + 1][0] - punkte[i][0], punkte[i + 1][1] - punkte[i][1]), um = (l, i) => l && l.map(k => k && k.map(p => ({ x: p.x, y: len(i) - p.y, b: -p.b })));
  return b.kant(name, stoff, { o, u: v, v: u, laenge, punkte: punkte.map(([p, q]) => [q, p]).reverse(), loecher: Array.from({ length: n }, (_, i) => um(loecher[n - 1 - i], n - 1 - i) || null), ...rest });
}

/* ---------- Ausklinken ---------- */
/** Vieleck auf einer Seite einer Geraden x = g behalten (nur gerade Konturen) */
function abschneiden(k, g, rechts) {
  const drin = p => (rechts ? p.x >= g - 1e-9 : p.x <= g + 1e-9);
  return k.flatMap((p, i) => {
    const q = k[(i + 1) % k.length];
    const l = drin(p) ? [p] : [];
    if (drin(p) !== drin(q)) l.push({ x: g, y: p.y + (q.y - p.y) * (g - p.x) / (q.x - p.x), b: 0 });
    return l;
  });
}
/** Umkantung einer Wanne (b.wanne mit u = x, v = y) von … bis längs der Seite ausklinken, damit sie an einem Nachbarteil vorbeigeht.
    Maße ab der unteren linken Ecke der Wanne. stufe: 1 = erste Umkantung, 2 = Rückkantung; ab: Tiefe im Schenkel, ab der alles bis zur freien Kante wegfällt.
    Ansicht, STEP und Abwicklung ändern sich gemeinsam. kanten, t und r wie beim Aufruf von b.wanne */
const LAGEN = new WeakMap(); // Prisma einer Wanne → { seite, i }, gilt auch nach dem Teilen durch eine frühere Kerbe
export function ausklinken(teil, { seite, kanten, von, bis, ab = 0, stufe = 1, t = 1.5, r = t }) {
  const quer = seite === 'oben' || seite === 'unten';
  const j = quer ? 0 : 1;
  const ecke = teil.prismen[0].o[j];
  if (!LAGEN.has(teil.prismen[0])) {
    // Reihenfolge je Seite in b.wanne: Biegung, Schenkel 1, Biegung, Schenkel 2 …
    let nr = 1;
    LAGEN.set(teil.prismen[0], { seite: '', i: -1 });
    for (const [s, k] of Object.entries(kanten)) for (let i = 0; i < 2 * (k?.length || 0); i++) LAGEN.set(teil.prismen[nr++], { seite: s, i });
  }
  // Tiefe je Schenkel für die Abwicklung, vor dem Kürzen gemessen
  const eigene = [];
  for (const p of teil.prismen) {
    const l = LAGEN.get(p);
    if (l?.seite === seite) eigene[l.i] ??= p;
  }
  const merken = (l, lage) => { for (const q of l) LAGEN.set(q, lage); return l; };
  const kuerzen = (p, i) => {
    const s = (i + 1) / 2;
    if (s < stufe) return [p];
    if (i % 2 === 0) {
      const w = kreuz(p.u, p.v)[j];
      const [a, c] = w > 0 ? [von, bis] : [-bis, -von];
      const start = w * (p.o[j] - ecke);
      const l = [];
      if (start < a - 0.05) l.push({ ...p, t: Math.min(p.t, a - start) });
      if (start + p.t > c + 0.05) {
        const vor = Math.max(0, c - start);
        l.push({ ...p, o: p.o.map((q, m) => q + (m === j ? w * vor : 0)), t: p.t - vor });
      }
      return l;
    }
    const w = p.u[j];
    const [a, c] = w > 0 ? [von - p.o[j] + ecke, bis - p.o[j] + ecke] : [p.o[j] - ecke - bis, p.o[j] - ecke - von];
    const { x0, x1, y0, y1 } = umfang(p.kontur);
    if (s === stufe && ab > y0 + 0.05 && a > x0 && c < x1) {
      const kontur = p.kontur.flatMap((q, m) => {
        const z = p.kontur[(m + 1) % p.kontur.length];
        if (Math.abs(q.y - y1) > 1e-6 || Math.abs(z.y - y1) > 1e-6 || Math.min(q.x, z.x) > a || Math.max(q.x, z.x) < c) return [q];
        const [e, f] = z.x > q.x ? [a, c] : [c, a];
        return [q, { x: e, y: y1, b: 0 }, { x: e, y: ab, b: 0 }, { x: f, y: ab, b: 0 }, { x: f, y: y1, b: 0 }];
      });
      return [{ ...p, kontur }];
    }
    return [[a, false], [c, true]].map(([g, rechts]) => ({ ...p, kontur: abschneiden(p.kontur, g, rechts) })).filter(q => q.kontur.length > 2 && umfang(q.kontur).x1 - umfang(q.kontur).x0 > 0.05)
      .map(q => ({ ...q, loecher: p.loecher.filter(h => umfang(h).x0 > umfang(q.kontur).x0 && umfang(h).x1 < umfang(q.kontur).x1) }));
  };
  teil.prismen = teil.prismen.flatMap(p => {
    const l = LAGEN.get(p);
    return l?.seite === seite ? merken(kuerzen(p, l.i), l) : [p];
  });
  // Abwicklung: Tiefe der Ausklinkung ab der freien Kante
  if (!teil.abw) return teil;
  let weg = 0;
  eigene.forEach((p, i) => {
    const s = (i + 1) / 2;
    const u = umfang(p.kontur);
    if (i % 2) weg += s < stufe ? 0 : s === stufe ? u.y1 - Math.max(ab, u.y0) : u.y1 - u.y0;
    else if (s > stufe) weg += biegeLaenge(90, r, t);
  });
  const [laengs, aussen] = quer ? ['x', 'y'] : ['y', 'x'];
  const plus = seite === 'oben' || seite === 'rechts' ? 1 : -1;
  const k = teil.abw.kontur;
  const rand = Math.max(...k.map(p => plus * p[aussen]));
  const tief = rand - weg;
  const imBereich = p => plus * p[aussen] > tief - 1e-6 && p[laengs] > von - 1e-6 && p[laengs] < bis + 1e-6;
  if (k.some(imBereich)) {
    // Ecke fällt weg: Punkte auf das innere Ende des Bereichs schieben
    const mitte = (Math.min(...k.map(p => p[laengs])) + Math.max(...k.map(p => p[laengs]))) / 2;
    const ziel = Math.abs(von - mitte) < Math.abs(bis - mitte) ? von : bis;
    teil.abw.kontur = k.map(p => (imBereich(p) ? { ...p, [laengs]: ziel } : p));
    return teil;
  }
  const punkt = (l, a) => ({ [laengs]: l, [aussen]: plus * a, b: 0 });
  teil.abw.kontur = k.flatMap((p, i) => {
    const q = k[(i + 1) % k.length];
    if (Math.abs(plus * p[aussen] - rand) > 1e-6 || Math.abs(plus * q[aussen] - rand) > 1e-6) return [p];
    const [a, c] = q[laengs] > p[laengs] ? [von, bis] : [bis, von];
    if (Math.min(p[laengs], q[laengs]) > von || Math.max(p[laengs], q[laengs]) < bis) return [p];
    return [p, punkt(a, rand), punkt(a, tief), punkt(c, tief), punkt(c, rand)];
  });
  return teil;
}

/* ---------- Rahmen ---------- */
// Querschnitt, Abstände a und b von den beiden Außenflächen: Hohlprofil 20 bis 43,5 mit zwei doppelt gelegten Dichtkanten nach außen.
// Es entsteht aus zwei Schalen: innen die Winkelschale mit Rasterlochung, außen die Schale mit Dreierlochung
function holm(b, name, stoff, { o, a, c, lang, laenge: l, dreier = [], einzeln = [], schlitze = [], in: ziel }) {
  const p = M('profil'), s = M('stufe'), i = p - M('lippe'), t = M('blech'), r = M('radius'), gem = { o, u: a, v: c, lang, laenge: l, t, r, in: ziel }, [rl, rq] = M('rasterloch'), n = Math.floor((l / 2 - 14) / M('raster')), T = M('raster'), q1 = M('rasterLinie');
  const rast = y => [...reihe(2 * n + 1, l / 2 - n * T, y, T, 0, (x, z) => feldMitte(x, z, rl, rq, 1)), ...reihe(2 * n, l / 2 - n * T + T / 2, y, T, 0, (x, z) => kreis(x, z, 6))];
  const h = M('dreierSchritt'), flach = y => [...dreier.flatMap(x => [kreis(x - h, y, M('dreierAussen')), kreis(x, y, M('dreierMitte')), kreis(x + h, y, M('dreierAussen'))]), ...einzeln.map(([x, d]) => kreis(x, y, d)), ...schlitze.map(x => feldMitte(x, y, 4.5, 15, 0.5))], lo = M('lochlinie');
  profil(b, `${name} innen`, stoff, { ...gem, punkte: [[p, 0], [p, p], [0, p]], loecher: [rast(q1), rast(p - q1)] });
  profil(b, `${name} außen`, stoff, { ...gem, punkte: [[0, i], [s, i], [s, s], [i, s], [i, 0]], loecher: [null, flach(i - lo), flach(lo - s), null] });
}
export function rahmen(b, o, y0, stoff, ziel) {
  const { C, F, A, p, D, G, BH } = masse(o), x = C / 2, z = F / 2, g = b.gruppe('Grundrahmen', [0, y0, 0], { in: ziel }), dreier = raster(A, p + 60, A - p - 60).map(y => y - p);
  for (const sx of [-1, 1]) for (const sz of [1, -1]) holm(b, 'Pfosten', stoff, { o: [sx * x, p, sz * z], a: sx > 0 ? NX : X, c: sz > 0 ? NZ : Z, lang: Y, laenge: BH, dreier, einzeln: [[17.5, 4.5], [27.6, 4], [BH - 27.6, 4], [BH - 17.5, 4.5]], schlitze: [8.5, BH - 8.5], in: g });
  const eck = l => M('eckloch').flatMap((v, i) => [[v, i === 1 ? 4 : 5], [l - v, i === 1 ? 4 : 5]]), mitte = l => (l > 700 ? [l / 2] : []);
  for (const h of [0, 1]) { const oy = h ? A : 0, a = h ? NY : Y;
    for (const s of [1, -1]) holm(b, 'Holm quer', stoff, { o: [-D / 2, oy, s * z], a, c: s > 0 ? NZ : Z, lang: X, laenge: D, einzeln: eck(D), in: g });
    for (const s of [1, -1]) holm(b, 'Holm tief', stoff, { o: [s * x, oy, -G / 2], a, c: s > 0 ? NX : X, lang: Z, laenge: G, einzeln: eck(G), dreier: mitte(G), in: g });
    for (const sx of [1, -1]) for (const sz of [1, -1]) eckverbinder(b, g, sx * x, oy, sz * z, sx, h ? -1 : 1, sz, stoff); }
  return g;
}
/** Eckverbinder (Gussteil, CAD-Körper) mit Haken für die Verkleidung, dazu Sechskantbolzen mit Gewinde M12: unten für den Fuß, oben bis unter das Dach */
function eckverbinder(b, g, x, y, z, sx, sy, sz, stoff) {
  // Teil: x und y nach innen, z ins Rahmeninnere; das Teil ist an seiner Diagonale gespiegelt gleich, so passt es mit einer Drehung in jede Ecke
  const ix = [-sx, 0, 0], iz = [0, 0, -sz], links = kreuz(ix, iz)[1] === sy, e = M('lochlinie'); b.zukauf('eckverbinder', { o: [x, y, z], u: links ? ix : iz, v: links ? iz : ix, stoffe: { Eckverbinder: stoff, 'Eckverbinder Bund': stoff }, ohne: sy > 0 ? ['Eckverbinder Bund'] : [], in: g, still: true });
  b.zukauf(sy > 0 ? 'bolzen-unten' : 'bolzen-oben', { o: [x - sx * e, y, z - sz * e], u: Z, v: sy > 0 ? X : NX, in: g, still: true });
}

/* ---------- 19-Zoll-Ebenen ---------- */
/** Lochung eines 19-Zoll-Winkels: drei Vierkantlöcher je HE ab y */
export const lochung = (n, q, von = 0) => { const l = [], v = N.vierkant; for (let i = 0; i < n; i++) for (const d of [N.loch1, N.loch1 + N.loch2, N.loch1 + 2 * N.loch2]) l.push(feldMitte(von + i * HE + d, q, v, v)); return l; };
/** Lochwinkel links (s = −1) oder rechts (s = 1); z = Vorderfläche, blick = 1 nach vorn, −1 nach hinten; y = Unterkante, u = Anfang der ersten HE ab Unterkante.
    Ohne tiefe/br entsteht das IS-1-Profil (Katalog S. 29): Front mit Vierkantlöchern, Seite mit Langlöchern, hinten versetzt mit seitlicher Vierkantlochung; sonst ein einfacher Winkel */
export function lochwinkel(b, { s, x = 0, y, l, u, n, z, blick, stoff = 'zink', t = M('profil19'), tiefe = 0, br = 0, in: ziel }) {
  const innen = N.oeffnung / 2, q = N.lochbreite / 2 - innen, gem = { o: [x, y, z], u: s > 0 ? X : NX, v: blick > 0 ? NZ : Z, lang: Y, laenge: l, t, in: ziel }, vorn = lochung(n, q, u);
  if (tiefe || br) { const T = tiefe || M('winkelTiefe'), w = innen + (br || M('winkelBreite')); profil(b, '19-Zoll-Lochwinkel', stoff, { ...gem, r: 2, punkte: [[innen, 0], [w, 0], [w, T]], loecher: [vorn, lochung(n, T / 2, u)] }); return; }
  const { lippe, front, seite, versatz, hinten } = M('winkel'), a = innen + front, [sl, sh, sd] = M('winkelSchlitz'), R = M('raster'), k = Math.floor((l - 24) / R), r0 = (l - (k - 1) * R) / 2, m = 24, hq = hinten / 2 + 0.4, v = N.vierkant;
  const seitlich = []; for (let i = 0; i < n; i++) seitlich.push(feldMitte(u + i * HE + N.loch1, hq, v, v - 1.5), kreis(u + i * HE + N.loch1 + N.loch2, hq, 6), feldMitte(u + i * HE + N.loch1 + 2 * N.loch2, hq, v, v - 1.5));
  profil(b, '19-Zoll-Lochwinkel', stoff, { ...gem, r: 0.6, punkte: [[innen, lippe], [innen, 0], [a, 0], [a, seite], [a - versatz, seite], [a - versatz, seite + hinten]], loecher: [null, vorn, [...reihe(k, r0, m, R, 0, (x1, y1) => langloch(x1, y1, sl, sh, true)), ...reihe(k - 1, r0 + R / 2, m, R, 0, (x1, y1) => kreis(x1, y1, sd))], null, seitlich] });
}
/** Einfache gelochte Schiene (Montageschienen anderer Produkte) */
export function traverse(b, { l, x, y, z, stoff = 'zink', in: ziel }) {
  const [h, d] = [30, 20], t = M('traverseT'), n = Math.floor((l - 20) / 25), r0 = (l - (n - 1) * 25) / 2;
  b.kant('Traverse', stoff, { o: [x - l / 2, y, z], u: Y, v: Z, laenge: l, punkte: [[12, -d], [0, -d], [0, 0], [h, 0], [h, -d], [h - 12, -d]].reverse(), t, r: 2, loecher: [null, null, reihe(n, r0, h / 2, 25, 0, (a, c) => feldMitte(a, c, 9.5, 9.5))], in: ziel });
}
/** IS-1 Querträger vor der Ebene z (blick: 1 vorn, −1 hinten), Unterkante y, zwischen den Holmen; an jedem Ende zwei Krallen (CAD-Körper), die in die Rasterlochung greifen */
function quertraeger(b, g, { l, y, z, blick }) {
  const [h, d] = M('traverse'), luft = M('traverseEnde')[0], L = l - 2 * luft, zf = z + blick * M('traverseVor'), xl = L / 2 - (M('traverseEnde')[1] - luft);
  profil(b, 'Querträger', 'zink', { o: [-L / 2, y, zf], u: Y, v: blick > 0 ? NZ : Z, lang: X, laenge: L, punkte: [[0, d], [0, 0], [h, 0], [h, d]], t: M('traverseT'), r: 2, loecher: [null, [L / 2 - xl, L / 2, L / 2 + xl].map(a => kreis(a, h / 2, 5)), null], in: g });
  for (const s of [-1, 1]) for (const q of [10, d - 8]) b.zukauf('kralle', { o: [s * l / 2, y, zf - blick * q], u: [-s, 0, 0], v: Y, in: g, still: true });
}
/** Einbauwinkel (CAD-Körper) an der Außenseite eines Lochwinkels: U-förmig, 60 hoch, unten (auf = 1) oder oben (−1) auf Querträger bzw. Rahmen verschraubt */
function einbauwinkel(b, g, { s, x, y, z, blick, auf }) {
  const a = x + s * (N.oeffnung / 2 + M('winkel').front), T = M('einbauwinkel')[1], u = [s, 0, 0], tief = [0, 0, -blick], passt = kreuz(u, tief)[1] === auf; // Tiefe beginnt vorn; muss das Teil gespiegelt werden, läuft es von hinten nach vorn
  b.zukauf('einbauwinkel', { o: [a, y, z - blick * 2 - (passt ? 0 : blick * T)], u, v: passt ? tief : [0, 0, blick], in: g, still: true });
}
/** Vier Lochwinkel mit Trägern; yu/yo = lichter Bereich, n = HE. Rückgabe: Lage für Einbauten.
    traversen: lichte Rahmenbreite D. Ab Breite 700 stehen die Winkel auf Querträgern, bei 600 sitzen Einbauwinkel direkt am Rahmen (Katalog S. 29) */
export function ebenen(b, { yu, yo, n, x = 0, zv, abstand, traversen = 0, traegerUnten = true, br, t, tiefe, in: ziel }) { // traegerUnten = false: der Winkel steht auf dem Trennboden, den der Querträger des unteren Abteils trägt
  const l = yo - yu, u = Math.max(0.2, (l - n * HE) / 2), g = b.gruppe('19-Zoll-Ebenen', [0, 0, 0], { in: ziel }), zh = zv - abstand, einfach = !!(br || tiefe), mitte = N.oeffnung / 2 + 18.4, sk = 9;
  for (const [z, blick] of abstand ? [[zv, 1], [zh, -1]] : [[zv, 1]]) {
    for (const s of [-1, 1]) { lochwinkel(b, { s, x, y: yu, l, u, n, z, blick, br, t, tiefe, in: g });
      b.schild('HE-Skala', `he|${n}`, blick > 0 ? { o: [x + s * mitte - sk / 2, yu + u, z + 0.05], b: sk, h: n * HE, in: g } : { o: [x + s * mitte + sk / 2, yu + u, z - 0.05], u: NX, b: sk, h: n * HE, in: g });
      if (traversen && !einfach) for (const auf of [1, -1]) einbauwinkel(b, g, { s, x, y: auf > 0 ? yu : yo, z, blick, auf }); }
    if (traversen > 560) for (const y of [...(traegerUnten ? [yu - M('traverse')[0]] : []), yo]) quertraeger(b, g, { l: traversen, y, z, blick });
  }
  return { zv, zh, y: yu + u, n, x, gruppe: g };
}

/* ---------- Türen ---------- */
/** Griffe (Zukaufteile, CAD-Körper aus werkzeug/cad). x, y = Mitte des Lochbilds („Mitte Tür“ in der EMKA-Zeichnung), Türfläche z = 0. Drehachse des Hebels 50 höher.
    art: standard (EMKA 1325 mit Profilhalbzylinder) · funk, kabel, allein (iQdata e-lock, EMKA Agent E) · basic (iQdata e-lock 1150)
    aufdruck: SCHÄFER IT-SYSTEMS auf dem Hebel, von unten nach oben zu lesen (wie auf den Produktfotos) */
export const GRIFF_KOERPER = { standard: 'griff', funk: 'elock', kabel: 'elock', allein: 'elock', basic: 'elock1150' };
// Höhe der gewölbten Hebelfläche unter dem Aufdruck, y = −28,5 bis 55,5 in 12 Schritten (aus werkzeug/cad/griff.py)
const HEBELFLAECHE = [22.89, 22.76, 22.59, 22.37, 22.12, 21.84, 21.51, 21.15, 20.72, 20.24, 19.68, 19.07, 18.41];
export function griff(b, ziel, x, y, art = 'standard', { aufdruck = false } = {}) {
  const id = GRIFF_KOERPER[art]; b.zukauf(id, { o: [x, y, 0], in: ziel, still: true });
  if (id === 'griff' && aufdruck) b.schild('Griffaufdruck', 'griffdruck', { o: [x + 8.6, y - 28.5, 0.05], u: Y, v: NX, b: 84, h: 20, hoehen: HEBELFLAECHE, in: ziel });
  if (id === 'elock') { b.schild('RFID-Zeichen', 'rfid', { o: [x + 6, y + 72.6, 0.06], u: Y, v: NX, b: 12, h: 12, hoehen: [24.98, 24.52], in: ziel }); b.schild('Data-Matrix-Etikett', 'datamatrix', { o: [x + 3.7, y - 88.2, 0.12], u: Y, v: NX, b: 7.4, h: 7.4, hoehen: [22.64, 23.06], in: ziel }); }
}
/** Scharnier (Zukaufteil, CAD-Körper): Türlappen mit zwei Rollen, dazwischen die Rolle des Rahmenteils. s = Bandseite (1 rechts); y über Türunterkante; Türgruppe hat die Drehachse als Nullpunkt */
function scharnier(b, tuer, fest, s, y, [px, py, pz]) {
  const lage = s > 0 ? { u: X, v: Y } : { u: NX, v: NY }; b.zukauf('scharnier', { o: [0, y, 0], ...lage, in: tuer, still: true });
  b.zukauf('scharnier-rahmen', { ...lage, in: b.gruppe('Scharnier Rahmenteil', [px, py + y, pz], { in: fest }), still: true });
}
/** Schließblech am Pfosten gegenüber der Bandseite (Zukaufteil, CAD-Körper): x = Außenkante des Rahmens, y = Mitte, z = Vorderkante des Rahmens */
function schliessblech(b, g, s, x, y, z) { b.zukauf('schliessblech', { ...(s < 0 ? { u: X, v: Y } : { u: NX, v: NY }), in: b.gruppe('Schließblech', [x - s * M('lochlinie'), y, z - M('stufe')], { in: g }), still: true }); }
/** Stangenverschluss innen an der Tür (Schlosskasten, zwei Flachstangen mit Nocken an den Schließpunkten, Führungen). kante = Türkante auf der Schlossseite, s = Richtung zur Türmitte (± 1),
    f = Außenfläche der Tür, y0 = Mitte des Lochbilds, punkte = Schließpunkte, h = Türhöhe */
function verschluss(b, g, { kante, s, f, y0, punkte, h, w, kabel = 0, band = null }) {
  const [am, ao, au, an] = M('stangeLage'), [br, t] = M('stange'), [df, af] = M('fuehrung'), [nl, nv] = M('nocken'), T = M('tuerBlech'), gem = { u: Y, v: s > 0 ? X : NX, lang: Z, o: [kante, 0, f - M('stangeTiefe') - br], laenge: br, t, r: 3, in: g }, innen = s > 0 ? { u: X, v: NY } : { u: NX, v: Y }, aussen = s > 0 ? { u: NX, v: Y } : { u: X, v: NY }, ya = y0 + M('griffAchse');
  b.zukauf('stangenschloss', { o: [kante + s * M('griffX'), ya, f - T], ...innen, ohne: ['Welle'], in: g, still: true }); // die Welle gehört zum Griff
  for (const q of [1, -1]) { const l = punkte.filter(p => q * (p - y0) > 60).sort((c, d) => q * (c - d)); if (!l.length) continue; const weit = Math.min(170, q * (l[0] - y0) - 34), halb = t / 2, ende = Math.min(q * (l[l.length - 1] - y0) + df + 36, h / 2 - 16);
    // Mittellinie: v = Höhe ab y0 in Richtung q, a = Abstand ab Türkante
    const p = q > 0 ? [[30, ao]] : [[-70, au]]; if (q < 0 && weit > 79) p.push([4, au], [12, an]); if (weit > 79) /* das Schloss reicht bis 77 über das Lochbild */ p.push([weit, q > 0 ? ao : an], [weit + (q > 0 ? 9 : 7), am]); else p[0][1] = am;
    for (const c of l) { const m = q * (c - y0); p.push([m - nl / 2, am], [m - nl / 2 + 5, am - nv], [m + nl / 2 - 5, am - nv], [m + nl / 2, am]); } p.push([ende, am]);
    const linie = p.map(([v, a]) => [y0 + q * v, a - halb]); profil(b, q > 0 ? 'Schließstange oben' : 'Schließstange unten', 'zink', { ...gem, punkte: q > 0 ? linie : linie.reverse() });
    for (const c of l) b.zukauf('fuehrung', { o: [kante + s * af, c + q * df, f - T], ...aussen, in: g, still: true }); }
  // Leitung der verkabelten Griffe (kabel = Austritt unter dem Lochbild): zwischen Türblech und Stange nach unten, zwischen Türkante und Dichtung zur Bandseite und am unteren Scharnier hinaus (Verlauf angenommen)
  if (kabel) { const zk = f - T - 1.95, px = a => kante + s * a, yb = Math.min(...band) - 38, ab = y0 - kabel; b.rohr('Anschlusskabel', 'kabel:#1C1D1F', 3.6, [[px(23.5), ab, zk], [px(23.5), ab - 16, zk], [px(9), ab - 34, zk], [px(9), 14, zk], [px(w - 12), 14, zk], [px(w - 12), yb, zk]], { ecke: 9, in: g }); }
}
/** Eine Tür. art: loch | glas | zu; y0/h Unterkante und Höhe, x0/w linke Kante und Breite von vorn gesehen; band: 'rechts' | 'links'; fluegel: Teil einer geteilten Tür.
    frei: Abstand der Anschlagleiste geteilter Türen von Unter- und Oberkante (dort steht die Dichtkante des Rahmens)
    oeffnung: Winkel der geöffneten Tür in der Ansicht. Möglich sind freistehend 240°, angereiht 180° (Rack-Katalog S. 14); gleichzeitig offene Nachbarn brauchen weniger (REIHE)
    scharnierY, schliessY, griffY: Höhen über der Türunterkante; kerben: [seite, von, bis] Ausklinkungen der Umkantung */
export function tuer(b, ziel, { id, name, art, x0, w, y0, h, z, band = 'rechts', griffArt = 'standard', griffY = null, mitGriff = true, fluegel = false, scharnierY = null, schliessY = null, vorsatz = null, kerben = [], oeffnung = 130, frei = [22, 22] }) {
  const stoff = ziel.lack, r = band === 'rechts', [ax, dz] = M('scharnierAchse'), px = r ? x0 + w + ax : x0 - ax, g = b.gruppe(name, [px, y0, z + dz], { in: ziel.g, bewegung: { art: 'tuer', id, name, winkel: r ? -oeffnung : oeffnung } });
  const lx = r ? -w - ax : ax, t = M('tuerBlech'), f = -dz, vomBand = (a, br) => (r ? w - a - br : a), vomSchloss = (a, br) => (r ? a : w - a - br); let feld = null; const loecher = [], gx = r ? M('griffX') : w - M('griffX'), gy = griffY ?? h / 2 + M('griffY'), [fb, fw, fg, fl] = M('fluegelFenster');
  if (art === 'loch') { const rs = M('lochRandS'), rh = fluegel ? fl : M('lochRandH'); feld = { form: 'sechseck', loch: N.sechs, teilung: N.teilung, x: fluegel ? vomBand(fb, fw) + fw / 2 : w / 2, y: h / 2, b: fluegel ? fw : w - 2 * rs, h: h - 2 * rh }; }
  const sb = fluegel ? fw : Math.min(M('scheibe'), w - 2 * 83), sx = fluegel ? vomBand(fb, fw) : (w - sb) / 2, sr = fluegel ? fg : M('scheibeRand'); if (art === 'glas') loecher.push(rechteck(sx, sr, sx + sb, h - sr, 2));
  if (mitGriff) loecher.push(feldMitte(gx, gy, ...M('griffLoch'), 0.5)); if (vorsatz) loecher.push(...(vorsatz.loecher || []));
  const k = [M('tuerKante')], kanten = { links: k, rechts: k, oben: k, unten: k }, blech = b.wanne(`${name} Blech`, stoff, { o: [lx, 0, f], b: w, h, t, r: 1.5, kanten, ecken: true, loecher, feld, in: g });
  for (const [seite, von, bis] of kerben) ausklinken(blech, { seite, kanten, von, bis, ab: M('tuerVor') - 1 });
  if (art === 'glas') { const u = M('glasRand'), d = f - t - 0.5; b.kasten('Sichtscheibe ESG', 'glas', lx + sx - u, lx + sx + sb + u, sr - u, h - sr + u, d - M('glas'), d, { r: 3, in: g }); }
  // Dichtung (geschäumt, oben gerundet) und Türinnenrahmen mit 25-mm-Lochung, Ecken mit Kunststoffverbindern
  const [dsS, dsB, dh, dt] = M('dichtung'), dl = mitGriff && r ? dsS : dsB, dr = mitGriff && !r ? dsS : dsB, dw = M('innenrahmen')[1] - dh, di = M('innenrahmen')[0] - 0.8; for (const [z0, z1, e] of [[0, dt - 4, 0], [dt - 4, dt - 1.4, 0.9], [dt - 1.4, dt, 2.8]]) b.prisma('Türdichtung', 'schaum', { o: [lx, 0, f - t - z1], t: z1 - z0, kontur: rechteck(dl + e, dh + e, w - dr - e, h - dh - e, 15 - e), loecher: [rechteck(di - e, dh + dw - e, w - di + e, h - dh - dw + e, 3 + e)], in: g, still: true });
  const [is, ir, ib, ih] = M('innenrahmen'), xl = is, xr = w - is, fz = f - t - ih; if (w > 200 && h > 260) {
    const leiste = (l, y) => { const n = Math.floor((l - 16) / 25); return [null, reihe(n, (l - (n - 1) * 25) / 2, y, 25, 0, (a, c) => kreis(a, c, 5)), null]; }, pk = [[0, ih], [0, 0], [ib, 0], [ib, ih]], gem = { punkte: pk, t: 1.5, r: 1, in: g }, lv = h - 2 * (ir + ib), lh = xr - xl - 2 * ib;
    for (const a of [xl, xr - ib]) profil(b, 'Türinnenrahmen senkrecht', 'zink', { o: [lx + a, ir + ib, fz], u: X, v: Z, lang: Y, laenge: lv, loecher: leiste(lv, ib / 2), ...gem }); for (const y of [ir, h - ir - ib]) profil(b, 'Türinnenrahmen waagerecht', 'zink', { o: [lx + xl + ib, y, fz], u: Y, v: Z, lang: X, laenge: lh, loecher: leiste(lh, ib / 2), ...gem });
    for (const a of [xl, xr - ib]) for (const y of [ir, h - ir - ib]) b.kasten('Eckverbinder Türrahmen', 'kunststoff:#2C2D2E', lx + a - 0.2, lx + a + ib + 0.2, y - 0.2, y + ib + 0.2, fz - 0.4, f - t, { r: 3, achse: 'z', loecher: [kreis(ib / 2 + 0.2, ib / 2 + 0.2, 11)], in: g, still: true }); }
  // Erdungsbolzen M6 an der Bandseite; bei hohen Türen liegt die Schweißstelle im Lochfeld und ist von vorn sichtbar
  // Kleine Türen: zwischen Innenrahmen und Lochfeld. Glastür mit Breite 600: neben der Scheibe ist kein Platz, der Bolzen sitzt auf dem Innenrahmen
  const aufRahmen = art === 'glas' && !fluegel && sx - M('glasRand') < 104, ex = lx + vomBand(aufRahmen ? is + ib / 2 : h > 1000 ? 96 : 78.5, 0); for (const y of [94, h - 94]) if (h > 500) { if (aufRahmen) { b.dreh('Erdungsbolzen M6', 'zink', [[12, 2], [6, 12]], [ex, y, fz], '-z', { in: g, still: true }); continue; }
    b.zylinder('Erdungsbolzen M6', 'zink', 6, 15.2, [ex, y, f - t - 16], 'z', { in: g, still: true }); b.zylinder('Erdungsbolzen Schweißstelle', 'zink', 14, art === 'loch' && !fluegel && h > 1000 ? 2.4 : 0.8, [ex, y, f - t - 0.8], 'z', { in: g, still: true }); }
  if (mitGriff) { const gg = b.gruppe('Griff', [lx, 0, f], { in: g }); griff(b, gg, gx, gy, griffArt, { aufdruck: true }); verschluss(b, g, { kante: r ? lx : lx + w, s: r ? 1 : -1, f, y0: gy, punkte: schliessY || (h > 1400 ? [-875, -250, 250, 875] : [90 - h / 2, h / 2 - 90]).map(v => h / 2 + v), h, w, kabel: { kabel: 76.8, basic: 80 }[griffArt] || 0, band: scharnierY || [112] }); }
  else if (fluegel) b.kasten('Anschlagleiste', stoff, ...(r ? [lx - 11, lx + 16] : [lx + w - 16, lx + w + 11]), frei[0], h - frei[1], f - M('tuerKante') - 1.5, f - M('tuerKante'), { in: g });
  const rd = 112; for (const y of scharnierY || (h > 900 ? [rd, h / 2, h - rd] : [rd, h - rd])) scharnier(b, g, ziel.g, r ? 1 : -1, y, [px, y0, z + dz]);
  if (vorsatz?.bauen) vorsatz.bauen(b, g, lx, f);
  return g;
}

/* ---------- Verkleidung ---------- */
/** Seitenwand, ab Tiefe 1000 senkrecht geteilt (teile = 2); Schrauben auf ± 875 und ± 250 mm ab Rahmenmitte */
export function seitenwand(b, ziel, s, { F, A, C, y0, blech = M('wandBlech'), teile = 1, stoff, vorsatz = null }) {
  const vor = M('wandVor'), k = vor + M('stufe') - 1.5, gap = teile > 1 ? 1 : 0, W = F - 2 * M('wandRand'), breite = (W - gap) / teile, rv = M('tuerRand'), h = A - 2 * rv, [sa, sf] = M('wandSchraube');
  const ys = (h > 1900 ? [-875, -250, 250, 875] : h > 1500 ? [-750, -250, 250, 750] : [-500, 0, 500]).map(v => h / 2 + v).filter(v => v > 20 && v < h - 20), dunkel = stoff === 'lack:9005';
  for (let i = 0; i < teile; i++) { const z0 = -W / 2 + i * (breite + gap), fuge = i === 0 ? breite - sf : sf, xsW = teile > 1 ? (i === 0 ? [sa, fuge] : [fuge, breite - sa]) : [sa, breite - sa], xs = s > 0 ? xsW.map(v => breite - v) : xsW, loecher = xs.flatMap(a => ys.map(c => kreis(a, c, 6)));
    const g = b.gruppe('Seitenwand', s > 0 ? [C / 2 + vor, y0 + rv, z0 + breite] : [-C / 2 - vor, y0 + rv, z0], { dreh: [0, s > 0 ? 90 : -90, 0], in: ziel });
    const kanten = { links: [k, 10], rechts: [k, 10], oben: [k, 10], unten: [k, 10] }, wand = b.wanne('Seitenwand', stoff, { b: breite, h, t: blech, r: 1, kanten, loecher: [...loecher, ...(vorsatz?.loecher(breite, h) || [])], in: g }); vorsatz?.bauen(b, g, breite, h);
    // Rückkantung an den Haken der Eckverbinder ausgeklinkt (Haken 27,5 bis 47,5 ab Rahmenecke, 15,4 bis 26 über der Kante); an der Fuge läuft die Kantung über die Dichtkante der Holme
    const klinke = (seite, von, bis, ab, stufe) => ausklinken(wand, { seite, kanten, von, bis, ab, stufe, t: blech, r: 1 }), amRahmen = teile === 1 ? ['links', 'rechts'] : [(i === 0) === (s > 0) ? 'rechts' : 'links'];
    for (const seite of amRahmen) { for (const q of ['unten', 'oben']) klinke(q, ...(seite === 'links' ? [0, 25] : [breite - 25, breite]), 0, 2); for (const [a, c] of [[0, 15.5], [h - 15.5, h]]) klinke(seite, a, c, 0, 2); }
    if (teile > 1) for (const m of [M('profil') - M('lippe') / 2 - rv]) for (const y of [m, h - m]) klinke(amRahmen[0] === 'links' ? 'rechts' : 'links', y - 2.7, y + 2.7, vor - 0.5, 1);
    for (const a of xs) for (const c of ys) b.zukauf('schnellverschluss', { o: [a, c, 0], stoffe: { Schnellverschluss: dunkel ? 'schwarz' : stoff }, in: g, still: true });
    // Dichtung innen an der Wand, sitzt auf der Dichtkante des Rahmens bzw. der Mittelstrebe
    const n0 = 41 - M('wandRand'), dw = 12, aussen = i === 0 ? (s > 0 ? 'rechts' : 'links') : (s > 0 ? 'links' : 'rechts'), innen = teile > 1 ? 12.5 : n0, xl = teile > 1 && aussen === 'rechts' ? innen : n0, xr = teile > 1 && aussen === 'links' ? innen : n0, yd = 41 - rv;
    b.prisma('Wanddichtung', 'schaum', { o: [0, 0, -blech - 3.6], t: 3.6, kontur: rechteck(xl === n0 ? xl - dw : blech + 1.2, yd - dw, xr === n0 ? breite - xr + dw : breite - blech - 1.2, h - yd + dw, 14), loecher: [rechteck(xl, yd, breite - xr, h - yd, 5), ...xs.filter(a => (a > xl - dw + 4 && a < xl - 4) || (a > breite - xr + 4 && a < breite - xr + dw - 4)).flatMap(a => ys.map(c => kreis(a, c, 6)))], in: g, still: true }); }
}
/** Mittelstrebe hinter der Fuge geteilter Seitenwände: Hutprofil zwischen oberem und unterem Holm, Dichtkanten in der Ebene des Rahmens */
export function strebe(b, ziel, s, { C, BH, p, y0, stoff }) {
  const [w, m] = M('strebe'), t = M('stufe'), d = p - M('lippe') - t; profil(b, 'Mittelstrebe', stoff, { o: [s * (C / 2 - t), y0 + p, 0], u: Z, v: s > 0 ? NX : X, lang: Y, laenge: BH, punkte: [[-w / 2, d], [-m / 2, d], [-m / 2, 0], [m / 2, 0], [m / 2, d], [w / 2, d]], t: 1.5, r: 1, in: ziel });
  for (const q of [-1, 1]) b.kasten('Dichtung Mittelstrebe', 'schaum', Math.min(s * (C / 2 - t - d + 4), s * (C / 2 - t - d)), Math.max(s * (C / 2 - t - d + 4), s * (C / 2 - t - d)), y0 + p, y0 + p + BH, q > 0 ? m / 2 + 4 : -w / 2, q > 0 ? w / 2 : -m / 2 - 4, { in: ziel, still: true });
}
/** Kabeleinführung mit Bürstenleiste: Rahmen und Borsten im Ausschnitt x0…x1, z0…z1 */
export function buerste(b, ziel, x0, x1, z0, z1, y) { b.kasten('Bürstenleiste', 'alu', x0 - 6, x1 + 6, y - 7, y, z1, z1 + 5, { in: ziel }); b.kasten('Bürstenleiste', 'alu', x0 - 6, x1 + 6, y - 7, y, z0 - 5, z0, { in: ziel }); const m = (z0 + z1) / 2; b.kasten('Borsten', 'buerste', x0, x1, y - 5, y - 1, z0, m - 0.4, { in: ziel, still: true }); b.kasten('Borsten', 'buerste', x0, x1, y - 5, y - 1, m + 0.4, z1, { in: ziel, still: true }); }
/** Axiallüfter 120 × 120 × 38 (Zukaufteil) mit Schutzgitter; Mitte x, z, Oberkante y */
export function luefter(b, ziel, [x, y, z], achse = 'y', d = 120, tiefe = 38, { gitter = true, farbe = 'schwarz' } = {}) {
  if (d === 120 && tiefe === 38 && gitter && farbe === 'schwarz') { const g0 = b.gruppe('Lüfter', [x, y, z], { dreh: { y: [0, 0, 0], '-y': [180, 0, 0], z: [90, 0, 0], '-z': [-90, 0, 0], x: [0, 0, -90], '-x': [0, 0, 90] }[achse], in: ziel }); b.zukauf('luefter', { u: Z, v: X, in: g0, still: true }); return g0; }
  const g = b.gruppe('Lüfter', [x, y, z], { dreh: { y: [0, 0, 0], '-y': [180, 0, 0], z: [90, 0, 0], '-z': [-90, 0, 0], x: [0, 0, -90], '-x': [0, 0, 90] }[achse], in: ziel }), r = d / 2;
  b.prisma('Lüfterrahmen', farbe, { o: [0, -tiefe, 0], u: Z, v: X, t: tiefe, kontur: rechteck(-r, -r, r, r, d * 0.05), loecher: [kreis(0, 0, d * 0.95), ...[-1, 1].flatMap(i => [-1, 1].map(j => kreis(i * r * 0.875, j * r * 0.875, d * 0.036)))], in: g });
  b.zylinder('Nabe', farbe, d * 0.38, tiefe * 0.85, [0, -tiefe * 0.93, 0], 'y', { in: g, still: true });
  for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), n = [c * 0, 0, 0]; void n; const u = [c, 0, s], q = [-s * 0.75, 0.66, c * 0.75]; b.prisma('Flügel', farbe, { o: [c * d * 0.185, -tiefe * 0.62, s * d * 0.185], u, v: q, t: 1.6, kontur: vieleck([[0, -tiefe * 0.3], [d * 0.27, -tiefe * 0.42], [d * 0.275, tiefe * 0.42], [0, tiefe * 0.3]]), in: g, still: true }); }
  if (gitter) { const klein = +gitter; for (let i = 1; i <= 5; i++) { const q = d * klein * (0.16 + i * 0.075), pk = Array.from({ length: 33 }, (_, j) => [Math.cos(j / 16 * Math.PI) * q, 3, Math.sin(j / 16 * Math.PI) * q]); b.rohr('Schutzgitter', 'stahl', 1.6, pk, { ecke: 0.1, in: g, still: true }); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.rohr('Schutzgitter', 'stahl', 1.8, [[Math.cos(a) * d * klein * 0.2, 2, Math.sin(a) * d * klein * 0.2], [Math.cos(a) * d * klein * 0.6, 2, Math.sin(a) * d * klein * 0.6]], { in: g, still: true }); } }
  return g;
}
// Vorgelaserte Ausbrüche: Linien 0,2 mm breit mit Stegen (Katalog S. 24). In der Ansicht zeichnet ein Bild die feinen Linien nach
const achteck = (cx, cy, d) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4, r = d / 2 / Math.cos(Math.PI / 8); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const laserlinien = p => p.map((a, i) => { const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), e = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], n = [-e[1] * 0.1, e[0] * 0.1], s = Math.min(4, l * 0.06), q = (d, w) => [a[0] + e[0] * d + n[0] * w, a[1] + e[1] * d + n[1] * w]; return vieleck([q(s, -1), q(l - s, -1), q(l - s, 1), q(s, 1)]); });
/** Dach (y = Oberkante des Rahmens). Zweiteilig: Trennfuge läuft durch die Bürstenöffnung hinten, davor bis zu 3 × 2 Lüfterausbrüche, ab Breite 700 seitliche Kabelausbrüche; zu = einteilig geschlossen.
    Lage aller Ausbrüche ab hinterer und seitlicher Dachkante aus zwei Katalogfotos entzerrt (docs/IS1-VERMESSUNG.md) */
export function dach(b, ziel, { C, F, y, stoff, zu = false, luefterZahl = 0, T, B, loecher: weitere = [], traeger = false }) {
  const t = M('dachBlech'), h = M('dach'), f = F + 2 * M('tuerVor'), W = C + 2, k = [h + M('dachRand')], g = b.gruppe('Dach', [0, y, 0], { in: ziel }), zh = -f / 2, [fuge, rand, b0, b1, halter] = M('dachBuerste'), [sp, r0, rt] = M('dachLuefter'), [s0, s1, l0, l1] = M('dachSeite'), eckX = C / 2 - M('lochlinie'), eckZ = F / 2 - M('lochlinie'), bx = W / 2 - rand;
  // Blech liegt in der Ebene z/x (Sichtseite nach oben): u = z, v = x
  const reihen = zu ? [] : Array.from({ length: T >= 800 ? 3 : 2 }, (_, i) => r0 + i * rt), felder = reihen.flatMap(r => [-1, 1].map(s => [r, s * sp / 2])), folge = (reihen.length === 3 ? [1, 0, 2] : [0, 1]).flatMap(i => [2 * i, 2 * i + 1]), besetzt = new Set(folge.slice(0, luefterZahl)), schr = (von, bis) => [-1, 1].flatMap(sx => [-1, 1].map(sz => [sz * eckZ - zh, sx * eckX + W / 2])).filter(([z]) => z > von && z < bis).map(([z, x]) => kreis(z - von, x, 13)), teil = (name, von, bis, kanten, rest) => b.wanne(name, stoff, { o: [-W / 2, h, zh + von], u: Z, v: X, b: bis - von, h: W, t, r: 1.5, ecken: true, kanten: { oben: k, unten: k, ...kanten }, in: g, ...rest });
  if (zu) teil('Dach', 0, f, { links: k, rechts: k }, { loecher: [...schr(0, f), ...weitere.map(([x, z, d]) => kreis(z - zh, x + W / 2, d))] });   // weitere: Kabelverschraubungen und Rohre [x, z, Durchmesser] ab Schrankmitte
  else {
    const linien = [], ausbruch = p => { linien.push(p); return laserlinien(p.map(([a, c]) => [a - fuge, c])); }, loecher = schr(fuge, f);
    felder.forEach(([r, x], n) => { const cx = x + W / 2; loecher.push(...(besetzt.has(n) ? [vieleck(achteck(r - fuge, cx, M('dachAchteck')))] : ausbruch(achteck(r, cx, M('dachAchteck'))))); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) loecher.push(kreis(r - fuge + a * 52.5, cx + c * 52.5, 4.5)); });
    if (B >= 700) { const i1 = Math.min(s1, W / 2 - sp / 2 - 69), i0 = i1 - (s1 - s0), z1 = Math.min(l1, f - 60); for (const q of [0, 1]) { const [p, r] = q ? [W - i1, W - i0] : [i0, i1]; loecher.push(...ausbruch([[l0, p], [z1, p], [z1, r], [l0, r]])); } }
    loecher.push(...weitere.filter(([, z]) => z - zh > fuge).map(([x, z, d]) => kreis(z - zh - fuge, x + W / 2, d)));
    teil('Dach hinten', 0, fuge - 0.2, { links: k }, { loecher: schr(0, fuge) });
    teil('Dach vorn', fuge, f, { rechts: k }, { loecher, kerbe: { von: rand + 6, bis: W - rand - 6, tiefe: b1 - fuge - 14 } });
    b.schild('Laserlinien', `linien|${f.toFixed(1)}|${W.toFixed(1)}|${linien.map(p => p.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')).join(';')}|${stoff === 'lack:9005' ? 'd' : 'h'}`, { o: [-W / 2, h + 0.04, zh], u: Z, v: X, b: f, h: W, in: g });
    // Bürstenleiste: zwei Halter mit Lamellenkamm, die sich in der Mitte treffen; der hintere gehört zum schmalen Dachteil
    const m = (b0 + b1) / 2, hg = 'kunststoff:#3E4042'; for (const s of [-1, 1]) { const a = s < 0 ? b0 : b1 - halter, kant = s < 0 ? [[0, 0], [halter, 0], [halter, 4.2], [halter - 3, 5.6], [2.6, 5.6], [0, 3.2]] : [[0, 0], [halter, 0], [halter, 3.2], [halter - 2.6, 5.6], [3, 5.6], [0, 4.2]]; b.prisma('Bürstenhalter', hg, { o: [bx, h, zh + a], u: Z, v: Y, t: 2 * bx, kontur: vieleck(kant), in: g });
      const [k0, k1] = s < 0 ? [b0 + halter, m - 0.4] : [m + 0.4, b1 - halter]; b.kasten('Lamellen', 'buerste', -bx, bx, h + 1.2, h + 3.4, zh + k0, zh + k1, { in: g, still: true }); b.schild('Lamellenkamm', `lamellen|${Math.round(2 * bx / 3)}`, { o: [-bx, h + 3.45, zh + k1], u: X, v: NZ, b: 2 * bx, h: k1 - k0, in: g }); }
    // Von oben: Dachblech, Gitter mit Schrauben, Trägerblech, Lüfter
    const yg = h - t - 5.4, lt = 1; felder.forEach(([r, x], n) => { if (!besetzt.has(n)) return; const q = b.gruppe('Lüfter', [x, yg, zh + r], { in: g }), oben = ['Schutzgitter', 'Schrauben']; b.zukauf('luefter', { u: Z, v: X, nur: oben, in: q, still: true }); b.zukauf('luefter', { o: [0, -lt, 0], u: Z, v: X, ohne: oben, in: q, still: true }); });
    // Lüftermodul: verzinkte Trägerwanne unter dem Dach für je zwei Lüfter
    for (const i of new Set([...besetzt].map(n => n >> 1))) { const mw = 505, mt = 121, z0 = zh + reihen[i]; b.wanne('Lüftermodul Träger', 'zink', { o: [-mw / 2, yg, z0 - mt / 2], u: Z, v: X, b: mt, h: mw, t: lt, r: 1, kanten: { links: [14], rechts: [14], oben: [36], unten: [36] }, loecher: [-1, 1].map(s => kreis(mt / 2, mw / 2 + s * sp / 2, 114)), in: g }); b.kasten('Kaltgerätestecker', 'schwarz', mw / 2, mw / 2 + 3, yg - 32, yg - 11, z0 - 14, z0 + 14, { r: 2, achse: 'x', in: g, still: true }); } // vorn und hinten niedrig, damit der Träger über den Querträgern bleibt
  }
  for (const sx of [1, -1]) for (const sz of [1, -1]) b.zukauf('dachschraube', { o: [sx * eckX, h + (traeger ? 1.5 : 0) /* klemmt den Fuß des Systemträgers */, sz * eckZ], u: Z, v: X, in: g, still: true });
  return g;
}
export const schlitzBogen = (cx, cy, r, a0, a1) => { const b = Math.tan((a1 - a0) / 4), w = 0.3, q = (rr, a) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; return vieleck([[...q(r + w, a0), b], [...q(r + w, a1), 0], [...q(r - w, a1), -b], [...q(r - w, a0), 0]]); };
/** Nivellierfüße (Teller, Mutter, Gewindestange M12) oder Doppelrollen; h = Höhe bis zur Unterkante des Rahmens. Vorn sitzen Rollen mit Feststeller */
/** gestell: Schrank steht auf dem Sockelgestell und ist ohne Fußteller mit ihm verschraubt */
export function fuesse(b, ziel, xs, zs, h, { d = M('fussD'), rolle = false, gestell = false } = {}) {
  const g = b.gruppe('Füße', [0, 0, 0], { in: ziel });
  for (const x of xs) for (const z of zs) { const lage = { o: [x, 0, z], u: X, v: NZ, in: g, still: true }; // Teil: z nach oben, y nach hinten
    if (gestell) { b.kasten('Auflage auf dem Sockelgestell', 'schwarz', x - 18, x + 18, 0, h, z - 18, z + 18, { r: 4, achse: 'y', in: g, still: true }); continue; }
    if (rolle) { b.zukauf('lenkrolle', { ...lage, v: Z, u: NX }); if (z > 0) b.zukauf('feststeller', { ...lage, v: Z, u: NX }); continue; } if (d === M('fussD') && h >= 18 && !b.fern) { b.zukauf('fuss', lage); continue; }
    const m = Math.min(8, h - 7.5); b.dreh('Nivellierfuß Teller', 'zink', [[d, 0.8], [d * 0.94, 1.1], [d * 0.55, 1.5], [d * 0.42, 1.4]], [x, 1, z], 'y', { in: g }); b.prisma('Nivellierfuß Mutter', 'zink', { o: [x, 5.8, z], u: Z, v: X, t: m, kontur: sechseck(0, 0, 19), in: g }); b.zylinder('Nivellierfuß Spindel M12', 'zink', 12, h - 5.8 - m + 9, [x, 5.8 + m, z], 'y', { in: g }); b.zylinder('Schutzkappe', 'matt', d + 1, 1, [x, 0, z], 'y', { in: g, still: true }); }
}
/** Sockel 100 oder 200 mm: vier Ecken und vier Blenden, die seitlichen laufen durch; belueftet = Rechteckschlitze vorn und hinten. y = Oberkante der Füße, hoch: Überstand über die Unterkante des Rahmens */
export function sockel(b, ziel, { C, F, y, h = M('sockel'), stoff, belueftet, hoch = M('sockelHoch') }) {
  const t = M('sockelBlech'), g = b.gruppe('Sockel', [0, y + hoch, 0], { in: ziel }), vor = 2, zf = F / 2 + vor, rk = 4, wf = C - 2 * rk - 1, e = 70, [rs, rf] = M('sockelRand'), gross = h >= 150, ym = h / 2, ys = gross ? [28, h - 28] : [ym], [sl, sh, tl, th] = M(gross ? 'sockelSchlitz200' : 'sockelSchlitz'), nr = gross ? 8 : 7;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) profil(b, 'Sockelecke', stoff, { o: [sx * (C / 2 - 6), 2, sz * (zf - t - 0.5)], u: sx > 0 ? NX : X, v: sz > 0 ? NZ : Z, lang: Y, laenge: h - 4, punkte: [[0, e], [0, 0], [e, 0]], t: 2, r: 2, loecher: [ys.map(c => kreis(c - 2, e - 53, 7)), ys.map(c => kreis(c - 2, rs - 1.5, 7))], in: g });
  const schlitze = l => { const n = Math.floor((l - 2 * rf + tl - sl + 4) / tl), x0 = l / 2 - (n * tl - (tl - sl)) / 2, halb = sl - tl / 2, lo = []; for (let r = 0; r < nr; r++) { const yy = ym - 1.6 + (r - (nr - 1) / 2) * th; if (r % 2 === 0) for (let i = 0; i < n; i++) lo.push(rechteck(x0 + i * tl, yy - sh / 2, x0 + i * tl + sl, yy + sh / 2)); else { lo.push(rechteck(x0, yy - sh / 2, x0 + halb, yy + sh / 2)); for (let i = 0; i < n - 1; i++) lo.push(rechteck(x0 + tl / 2 + i * tl, yy - sh / 2, x0 + tl / 2 + i * tl + sl, yy + sh / 2)); const x1 = x0 + n * tl - (tl - sl); lo.push(rechteck(x1 - halb, yy - sh / 2, x1, yy + sh / 2)); } } return lo; };
  const setzen = (p, l, name, luft, xsS) => { const xy = xsS.flatMap(a => ys.map(c => [a, c])); b.wanne(name, stoff, { b: l, h, t, r: 1.2, kanten: { oben: [15], unten: [15], ...(name.endsWith('seitlich') ? { links: [rk], rechts: [rk] } : {}) }, einzug: name.endsWith('seitlich') ? 0 : 13, loecher: [...xy.map(([a, c]) => kreis(a, c, 7)), ...(luft ? schlitze(l) : [])], in: p }); for (const [a, c] of xy) { b.dreh('Senkschraube M6', stoff === 'lack:9005' ? 'schwarz' : 'zink', [[11.6, 0.3], [10.6, 0.3]], [a, c, 0], 'z', { in: p, still: true }); b.prisma('Innensechskant', 'schwarz', { o: [a, c, 0.6], t: 0.05, kontur: sechseck(0, 0, 4), in: p, still: true }); } };
  for (const s of [1, -1]) setzen(b.gruppe('Sockelblende', [-s * wf / 2, 0, s * zf], { dreh: [0, s > 0 ? 0 : 180, 0], in: g }), wf, 'Sockelblende vorn/hinten', belueftet, [rs, wf - rs]);
  const L = 2 * zf; for (const s of [1, -1]) setzen(b.gruppe('Sockelblende', [s * C / 2, 0, s * L / 2], { dreh: [0, s > 0 ? 90 : -90, 0], in: g }), L, 'Sockelblende seitlich', false, [55, L - 55]);
}

/* ---------- Ganzer Schrank ---------- */
/** Aufteilung eines Colocation-Racks ab Rahmenunterkante: Trennungen (Mitte des Türspalts), Höhe der Schicht aus Träger und Trennboden, obere Blende.
    Die Lage folgt aus den Höheneinheiten je Abteil (Katalog S. 21); bei H 2200 dreifach ist sie im Foto eingemessen */
export function coloTeilung(B, H, k) {
  const p = M('profil'), A = H - M('abzugH'), eng = B < 700, schicht = M('coloSchicht')[eng ? 600 : 800], kopf = eng && H === 2200 ? M('kopfblende') : 0, oben = A - p - (kopf ? kopf - 12 : 0), licht = (oben - p - (k - 1) * schicht) / k;
  return { schicht, kopf, spalt: M('coloSpalt')[eng ? 600 : 800], trenn: H === 2200 && k === 3 ? M('colo3')[eng ? 600 : 800] : Array.from({ length: k - 1 }, (_, i) => p + (i + 1) * licht + (i + 0.5) * schicht), oben };
}
/** Ganzer Schrank. o: { B, H, T, farbe, vorn, hinten (loch | glas | zu | wand | ohne), geteiltV, geteiltH, seiten, sockel (0 | 100 | 200), sockelLuft, luefter, dachZu, wand54, faecher (1–3), bodenblech, griff,
    dachLoecher, bodenLoecher: [[x, z, Durchmesser] …] für Kabelverschraubungen, vorsatz, vorsatzH: Einbau in Front- und Rücktür, siehe tuer() }
    versatz: Lage in einer Schrankreihe. Rückgabe: Einbauebenen je Fach */
export function schrank(b, o, versatz = 0, wurzel = b.wurzel) {
  const g = b.gruppe('Schrank', [versatz, 0, 0], { in: wurzel }), m = masse(o), { C, F, A, D, G, BH, p } = m, stoff = 'lack:' + o.farbe, fuss = o.rollen ? 100 : M('fuss'), y0 = fuss + (o.sockel || 0), id = o.id || '', e = M('lochlinie');
  fuesse(b, g, [-C / 2 + e, C / 2 - e], [-F / 2 + e, F / 2 - e], fuss, { rolle: o.rollen, gestell: o.gestell }); if (o.sockel) sockel(b, g, { C, F, y: fuss, h: o.sockel, stoff, belueftet: o.sockelLuft });
  rahmen(b, o, y0, stoff, g); if (o.dach !== false) dach(b, g, { C, F, y: y0 + A, stoff, zu: o.dachZu, luefterZahl: +o.luefter || 0, T: o.T, B: o.B, loecher: o.dachLoecher, traeger: o.traeger });
  if (o.bodenblech) b.wanne('Bodenblech', 'zink', { o: [-D / 2, y0 + 12, -G / 2], u: Z, v: X, b: G, h: D, t: 1.5, r: 1.5, kanten: { links: [12], rechts: [12], oben: [12], unten: [12] }, loecher: (o.bodenLoecher || []).map(([x, z, d]) => kreis(z + G / 2, x + D / 2, d)), in: g });
  const k = o.faecher || 1, l0 = M('tuerLuft'), rv = M('tuerRand'), co = k > 1 ? coloTeilung(o.B, o.H, k) : { trenn: [], schicht: 0, kopf: 0, spalt: 0 }, wT = C - 2 * l0, unten = [rv, ...co.trenn.map(v => v + co.spalt / 2)], oben = [...co.trenn.map(v => v - co.spalt / 2), A - rv - (co.kopf ? co.kopf + co.spalt : 0)];
  // Zwischen den Abteilen kreuzen die Umkantungen der Türen die Dichtkanten der Pfosten: dort sind sie ausgeklinkt (Abstand ab Türkante)
  const klinke = [p - M('lippe') - l0 - 1, p - l0 + 1], schwenk = 8; // auf der Bandseite taucht die Umkantung beim Öffnen weiter ein
  for (const [seite, art, geteilt] of [[1, o.vorn, o.geteiltV], [-1, o.hinten, o.geteiltH]]) { if (!art || art === 'ohne') continue; const seiteG = seite > 0 ? g : b.gruppe('Rückseite', [0, 0, 0], { dreh: [0, 180, 0], in: g }), z = F / 2 + M('tuerVor'), wo = seite > 0 ? 'Fronttür' : 'Rücktür', ids = seite > 0 ? 'v' : 'h', zl = { g: seiteG, lack: stoff }, kante = [M('tuerKante')], blende = (name, y, h, ys) => { const w = b.gruppe(name, [-wT / 2, y0 + y, z], { in: seiteG }), xy = [wT / 2 - 125.3, wT / 2 + 125.3].flatMap(a => ys.map(c => [a, c])); const kanten = { links: kante, rechts: kante, oben: kante, unten: kante }, blech = b.wanne(name, stoff, { b: wT, h, t: 1.5, r: 1.5, kanten, ecken: true, loecher: xy.map(([a, c]) => kreis(a, c, 7)), in: w }); if (name === 'Kopfblende') for (const [von, bis] of [klinke, klinke.map(v => wT - v).reverse()]) ausklinken(blech, { seite: 'unten', kanten, von, bis, ab: M('tuerVor') - 1 }); for (const [a, c] of xy) { b.dreh('Senkschraube M6', stoff === 'lack:9005' ? 'schwarz' : 'zink', [[13, 0.4], [11, 0.4]], [a, c, 0], 'z', { in: w, still: true }); b.prisma('Innensechskant', 'schwarz', { o: [a, c, 0.8], t: 0.05, kontur: sechseck(0, 0, 4), in: w, still: true }); } };
    if (art === 'wand') { const h = A - 2 * rv; blende('Rückwand', rv, h, h > 1500 ? [h / 2 - 875, h / 2 - 250, h / 2 + 250, h / 2 + 875].filter(v => v > 20) : [h / 2 - 500, h / 2 + 500]); continue; }
    if (co.kopf) blende('Kopfblende', A - rv - co.kopf, co.kopf, [co.kopf / 2 + 2]);
    for (let i = 0; i < k; i++) { const lage = tuerLage(A, unten[i], oben[i]), gem = { art, y0: y0 + lage.u, h: lage.h, z, griffArt: o.griff, griffY: lage.griffY, scharnierY: lage.scharnierY, schliessY: lage.schliessY, oeffnung: (seite > 0 ? o.oeffnungV : o.oeffnungH) || 130 }, nm = k > 1 ? ` Fach ${i + 1}` : '', quer = [...(i < k - 1 || co.kopf ? ['oben'] : []), ...(i ? ['unten'] : [])], kerben = (w, l, r, band = 'rechts') => { const [dl, dr] = band === 'links' ? [schwenk, 0] : [0, schwenk]; return k > 1 ? quer.flatMap(q => [...(l ? [[q, klinke[0] - dl, klinke[1]]] : []), ...(r ? [[q, w - klinke[1], w - klinke[0] + dr]] : [])]) : []; };
      /* Die Umkantungen in der Mitte kreuzen unten und oben die Dichtkante des Rahmens: dort sind sie ausgeklinkt */
      const lippe = [i ? null : klinke.map(v => v + l0 - lage.u), i < k - 1 || co.kopf ? null : klinke.map(v => A - (v + l0) - lage.u).reverse()], mitte = s => lippe.filter(Boolean).map(([von, bis]) => [s, von, bis]), frei = lippe.map((q, j) => (!q ? 22 : j ? lage.h - q[0] : q[1]));
      if (geteilt) { const w = (wT - 1.5) / 2; tuer(b, zl, { ...gem, fluegel: true, id: `${id}${ids}${i}l`, name: `${wo}${nm} links`, x0: -wT / 2, w, band: 'links', mitGriff: false, frei, kerben: [...kerben(w, true, false, 'links'), ...mitte('rechts')] }); tuer(b, zl, { ...gem, fluegel: true, id: `${id}${ids}${i}r`, name: `${wo}${nm} rechts`, x0: 0.75, w, band: 'rechts', frei, kerben: [...kerben(w, false, true), ...mitte('links')] }); }
      else { tuer(b, zl, { ...gem, id: `${id}${ids}${i}`, name: wo + nm, x0: -wT / 2, w: wT, band: 'rechts', kerben: kerben(wT, true, true), vorsatz: (seite > 0 ? o.vorsatz : o.vorsatzH) || null }); for (const y of lage.schliessY) schliessblech(b, seiteG, -1, -C / 2, y0 + lage.u + y, F / 2); } } }
  const teile = o.T >= M('wandTeilung') ? 2 : 1; if (o.seiten) for (const s of o.seiten === 'links' ? [-1] : o.seiten === 'rechts' ? [1] : [-1, 1]) { seitenwand(b, g, s, { F, A, C, y0, blech: o.wand54 ? M('wandBlech54') : M('wandBlech'), teile, stoff, vorsatz: o.wandVorsatz }); if (teile > 1) strebe(b, g, s, { C, BH, p, y0, stoff }); }
  // 19-Zoll-Ebenen, bei Colocation je Fach mit geschlossenem Trennboden; Träger und Trennboden liegen in einer gemeinsamen Schicht
  const zv = F / 2 - (o.rahmenVorn || M('vorn')), abstand = M('ebene')[o.T] || 747, x = o.B === 700 ? 50 : 0, l = [], tr = M('traverse')[0];
  for (let i = 0; i < k; i++) { const yu = i ? y0 + co.trenn[i - 1] + co.schicht / 2 : y0 + p, yo = i < k - 1 ? y0 + co.trenn[i] - co.schicht / 2 : y0 + (k > 1 && co.kopf ? co.oben : p + BH), he = o.heJeFach?.[i] || Math.floor((yo - yu) / HE + 5e-3);
    if (o.ebenen !== false) l.push(ebenen(b, { yu, yo, n: k === 1 ? (HE_ZAHL[o.H] || he) : he, x, zv, abstand, traversen: D, traegerUnten: !i, in: g }));
    if (i) { const yb = yu, h = Math.min(12, co.schicht - tr - 1); b.wanne('Trennboden', stoff, { o: [-D / 2 + 1, yb, -G / 2 + 1], u: Z, v: X, b: G - 2, h: D - 2, t: 1.5, r: 1.5, kanten: { links: [h], rechts: [h], oben: [h], unten: [h] }, loecher: o.kanal ? [-1, 1].slice(i - 1).map(q => { const [kb, kt] = o.kanal, W = D - 2, x0 = q < 0 ? 8 : W - kb - 10; return rechteck(8, x0, 10 + kt, x0 + kb + 2, 2); }) : [], in: g }); } }
  // Für die Ansicht: wie viel Licht durch die Öffnungen in den Innenraum fällt (nur bei einem einzelnen Schrank)
  if (!versatz && (wurzel === b.wurzel || wurzel.baustein) && o.dach !== false) { const licht = { loch: 0.62, glas: 0.85, zu: 0, wand: 0, ohne: 1 }, tueren = {}; for (const [a, art] of [['v', o.vorn], ['h', o.hinten]]) if (art && !['wand', 'ohne'].includes(art)) for (let i = 0; i < k; i++) for (const q of (a === 'v' ? o.geteiltV : o.geteiltH) ? ['l', 'r'] : ['']) tueren[`${id}${a}${i}${q}`] = a === 'v' ? 'vorn' : 'hinten';
    (wurzel.baustein ? wurzel : b).innen = { b: C / 2 + 3, t: F / 2 + 4, y0, y1: y0 + A + 2, vorn: licht[o.vorn] ?? 1, hinten: licht[o.hinten] ?? 1, seiten: o.seiten === true ? 0 : o.seiten ? 0.5 : 1, boden: o.bodenblech ? 0 : 1, tueren }; }
  return { g, ...m, y0, ebenen: l, oben: y0 + A, ziel: { g, lack: stoff }, stoff, teilung: co };
}
