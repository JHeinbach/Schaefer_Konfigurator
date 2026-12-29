/* =====================================================================
   IT-Bauteile – Kern: Maßgenaue Beschreibung aller Teile (ohne three.js)
   ---------------------------------------------------------------------
   Ein Teil besteht aus Prismen: ebene Kontur (Geraden und Kreisbögen) mit Löchern, dazu eine Dicke. Daraus entstehen
   das Bild im Konfigurator (anzeige.js) und die Fertigungsdaten (cad.js) – es gibt je Maß nur diese eine Stelle.
   Einheiten: Millimeter. Nullpunkt Mitte des Produkts auf dem Boden; x rechts, y oben, z vorn.
   Inhalt
     1. Konturen: Punkte { x, y, b }; b = Bogenmaß „bulge“ wie in DXF: tan(Winkel / 4) bis zum nächsten Punkt
     2. Baugruppe: gruppe, baustein (mehrfach verwendete Baugruppe), prisma, kasten, zylinder, kant (abgekantetes Profil), wanne (Blech mit Umkantungen), rohr, schild, zukauf (CAD-Körper)
     3. Biegen: Verkürzung nach DIN 6935, Abwicklung mit allen Löchern und Biegelinien
   ===================================================================== */

import { koerper } from './koerper.js';
/* ---------- 1. Konturen ---------- */
const RAD = Math.PI / 180;
export const rechteck = (x0, y0, x1, y1, r = 0) => {
  if (!(r > 0)) return [{ x: x0, y: y0, b: 0 }, { x: x1, y: y0, b: 0 }, { x: x1, y: y1, b: 0 }, { x: x0, y: y1, b: 0 }];
  const q = Math.tan(Math.PI / 8); r = Math.min(r, (x1 - x0) / 2 - 1e-3, (y1 - y0) / 2 - 1e-3);
  return [{ x: x0 + r, y: y0, b: 0 }, { x: x1 - r, y: y0, b: q }, { x: x1, y: y0 + r, b: 0 }, { x: x1, y: y1 - r, b: q }, { x: x1 - r, y: y1, b: 0 }, { x: x0 + r, y: y1, b: q }, { x: x0, y: y1 - r, b: 0 }, { x: x0, y: y0 + r, b: q }];
};
/** Rechteck um einen Mittelpunkt */
export const feldMitte = (x, y, b, h, r = 0) => rechteck(x - b / 2, y - h / 2, x + b / 2, y + h / 2, r);
export const kreis = (x, y, d) => [{ x: x - d / 2, y, b: 1 }, { x: x + d / 2, y, b: 1 }];
/** Langloch: Gesamtlänge l, Breite b; hoch = senkrecht */
export const langloch = (x, y, l, b, hoch = false) => { const m = (l - b) / 2, r = b / 2;
  return hoch ? [{ x: x + r, y: y - m, b: 0 }, { x: x + r, y: y + m, b: 1 }, { x: x - r, y: y + m, b: 0 }, { x: x - r, y: y - m, b: 1 }]
    : [{ x: x - m, y: y - r, b: 0 }, { x: x + m, y: y - r, b: 1 }, { x: x + m, y: y + r, b: 0 }, { x: x - m, y: y + r, b: 1 }]; };
/** Sechseck mit Schlüsselweite sw; flach = waagerechte Kanten oben und unten */
export const sechseck = (x, y, sw, flach = true) => Array.from({ length: 6 }, (_, i) => { const a = (i * 60 + (flach ? 0 : 30)) * RAD, r = sw / Math.sqrt(3); return { x: x + r * Math.cos(a), y: y + r * Math.sin(a), b: 0 }; });
export const vieleck = p => p.map(([x, y, b = 0]) => ({ x, y, b }));
/** Schlüsselloch zum Einhängen: Kopf oben Ø D, Schlitz nach unten Breite s, Länge l ab Mitte */
export const schluesselloch = (x, y, D, s, l, unten = true) => { const a = Math.asin(s / D), v = unten ? -1 : 1, dy = Math.cos(a) * D / 2;
  const p = [{ x: x - s / 2, y: y + v * dy, b: 0 }, { x: x - s / 2, y: y + v * l, b: v < 0 ? 1 : -1 }, { x: x + s / 2, y: y + v * l, b: 0 }, { x: x + s / 2, y: y + v * dy, b: (v < 0 ? 1 : -1) * Math.tan((2 * Math.PI - 2 * a) / 4) }]; return p; };
export const flaeche = k => { let s = 0; for (let i = 0; i < k.length; i++) { const a = k[i], c = k[(i + 1) % k.length]; s += (a.x * c.y - c.x * a.y) / 2; if (a.b) { const w = 4 * Math.atan(a.b), l = Math.hypot(c.x - a.x, c.y - a.y), r = l / 2 / Math.sin(w / 2); s += r * r * (w - Math.sin(w)) / 2; } } return s; };
export const umkehren = k => k.map((_, i) => { const n = k.length, p = k[(n - i) % n], v = k[(2 * n - i - 1) % n]; return { x: p.x, y: p.y, b: v.b ? -v.b : 0 }; });
const gegenUhr = k => (flaeche(k) < 0 ? umkehren(k) : k), imUhr = k => (flaeche(k) > 0 ? umkehren(k) : k);
export const verschieben = (k, dx, dy) => k.map(p => ({ x: p.x + dx, y: p.y + dy, b: p.b }));
export const tauschen = k => k.map(p => ({ x: p.y, y: p.x, b: p.b ? -p.b : 0 }));   // x und y vertauscht (Spiegelung an der Diagonale)
export const umfang = k => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of k) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  // Kreise und Halbkreise reichen über ihre Stützpunkte hinaus
  k.forEach((p, i) => { if (Math.abs(p.b) > 0.9) { const c = k[(i + 1) % k.length], r = Math.hypot(c.x - p.x, c.y - p.y) / 2, mx = (p.x + c.x) / 2, my = (p.y + c.y) / 2; x0 = Math.min(x0, mx - r); x1 = Math.max(x1, mx + r); y0 = Math.min(y0, my - r); y1 = Math.max(y1, my + r); } }); return { x0, y0, x1, y1 }; };
/** Löcher in gleichem Abstand: n Stück ab x, y mit Schritt dx, dy */
export const reihe = (n, x, y, dx, dy, form) => Array.from({ length: Math.max(0, n) }, (_, i) => form(x + i * dx, y + i * dy, i));

/* ---------- Vektoren ---------- */
export const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], mal = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NX = [-1, 0, 0], NY = [0, -1, 0], NZ = [0, 0, -1];

/* ---------- 3. Biegen ---------- */
/** Lage der neutralen Faser nach DIN 6935: k = 0,65 + 0,5 · lg(r/t), höchstens 1 */
export const biegeLaenge = (winkel, r, t) => { const k = Math.min(1, 0.65 + 0.5 * Math.log10(r / t)); return Math.abs(winkel) * RAD * (r + k * t / 2); };

/* ---------- 2. Baugruppe ---------- */
let nummer = 0;
const musterGruppe = (name, beiwerk) => ({ name, pos: [0, 0, 0], dreh: [0, 0, 0], bewegung: null, kinder: [], teile: [], beiwerk, baustein: true });
export class Bau {
  constructor(name) { this.name = name; this.wurzel = { name, pos: [0, 0, 0], dreh: [0, 0, 0], kinder: [], teile: [] }; this.masse = null; this.ansichten = []; this.hinweise = []; }
  /** Gruppe mit eigenem Nullpunkt (= Drehpunkt). bewegung: { art: 'tuer' | 'auszug', id, name, winkel | weg, hinter } */
  gruppe(name, pos = [0, 0, 0], { dreh = [0, 0, 0], in: ziel = this.wurzel, bewegung = null } = {}) { const g = { name, pos, dreh, bewegung, kinder: [], teile: [], beiwerk: ziel.beiwerk }; ziel.kinder.push(g); return g; }
  /** Mehrfach verwendete Baugruppe (Server, Rack im Raum …): bauen(gruppe, bau) läuft je Schlüssel nur einmal, alle Exemplare teilen sich Teile und Geometrie. Der Schlüssel muss alles nennen,
      was die Form oder den Werkstoff bestimmt. Türen und Auszüge im Baustein stehen fest (b.tuerStand 0 zu bis 1 auf). grob: Fernansicht ohne Schrauben und kleine Löcher.
      Setzt bauen() g.innen, wird der Innenraum abgedunkelt wie bei einem einzelnen Schrank. Rückgabe: Ergebnis von bauen(); die Gruppe des Exemplars steht in b.letzte */
  baustein(key, name, bauen, { pos = [0, 0, 0], dreh = [0, 0, 0], in: ziel = this.wurzel, grob = false } = {}) {
    this.bausteine ||= new Map(); let m = this.bausteine.get(key); if (!m) { const g = musterGruppe(name, ziel.beiwerk), vor = this.fern; this.fern = grob; try { m = { g, bauen, wert: bauen(g, this) }; } finally { this.fern = vor; } this.bausteine.set(key, m); }
    ziel.kinder.push(this.letzte = { name, pos, dreh, bewegung: null, beiwerk: ziel.beiwerk, muster: key, grob, innen: m.g.innen, kinder: m.g.kinder, teile: m.g.teile }); return m.wert;
  }
  /** Derselbe Baustein in voller Genauigkeit (Nahansicht im IT-Planer): entsteht beim ersten Aufruf. bauen() bekommt dafür diesen Bau als zweiten Wert und liest b.fern; Hinweise und Pläne bleiben unverändert */
  genau(key) {
    const m = this.bausteine?.get(key); if (!m) return null; if (m.genau) return m.genau;
    const { fern, plan, kabelzahl, letzte, tuerStand } = this, hinweise = this.hinweise; this.hinweise = []; this.fern = false; const g = musterGruppe(m.g.name, m.g.beiwerk);
    try { m.bauen(g, this); m.genau = g; } finally { Object.assign(this, { fern, plan, kabelzahl, letzte, tuerStand, hinweise }); } return m.genau;
  }
  teil(name, stoff, prismen, { in: ziel = this.wurzel, abw = null, still = false, naht = false, sach = '' } = {}) { const t = { nr: ++nummer, name, stoff, prismen, abw, still, naht, sach }; ziel.teile.push(t); return t; }
  /** Ebenes Teil: Nullpunkt o, Achsen u und v der Kontur; die Dicke t liegt in Richtung u × v */
  prisma(name, stoff, { o = [0, 0, 0], u = X, v = Y, t, kontur, loecher = [], feld = null, ...rest }) {
    const p = prismaRoh(o, u, v, t, kontur, loecher, feld);
    return this.teil(name, stoff, [p], { abw: rest.blech ? { t, kontur: p.kontur, loecher: p.loecher, feld, biege: [] } : null, ...rest });
  }
  /** Quader; r rundet die Kanten in Richtung der Achse */
  kasten(name, stoff, x0, x1, y0, y1, z0, z1, { r = 0, achse, loecher = [], ...rest } = {}) {
    const d = [x1 - x0, y1 - y0, z1 - z0]; if (d.some(v => !(v > 0))) throw new Error(`${name}: Maß muss größer als 0 sein (${d.map(v => v.toFixed(2)).join(' × ')})`);
    achse ||= ['x', 'y', 'z'][d.indexOf(Math.min(...d))];
    const [o, u, v, a, b, t] = achse === 'x' ? [[x0, y0, z0], Y, Z, d[1], d[2], d[0]] : achse === 'y' ? [[x0, y0, z0], Z, X, d[2], d[0], d[1]] : [[x0, y0, z0], X, Y, d[0], d[1], d[2]];
    return this.prisma(name, stoff, { o, u, v, t, kontur: rechteck(0, 0, a, b, r), loecher, ...rest });
  }
  /** Zylinder ab Punkt p in Richtung achse (x, y, z oder −x …), innen = Bohrung */
  zylinder(name, stoff, d, l, p, achse = 'y', { innen = 0, ...rest } = {}) {
    const [u, v] = { x: [Y, Z], y: [Z, X], z: [X, Y], '-x': [Z, Y], '-y': [X, Z], '-z': [Y, X] }[achse];
    return this.prisma(name, stoff, { o: p, u, v, t: l, kontur: kreis(0, 0, d), loecher: innen ? [kreis(0, 0, innen)] : [], ...rest });
  }
  /** Drehteil aus Scheiben: stufen [[Durchmesser, Länge, Bohrung?] …] ab Punkt p */
  dreh(name, stoff, stufen, p, achse = 'y', rest = {}) {
    const n = { x: X, y: Y, z: Z, '-x': NX, '-y': NY, '-z': NZ }[achse], [u, v] = { x: [Y, Z], y: [Z, X], z: [X, Y], '-x': [Z, Y], '-y': [X, Z], '-z': [Y, X] }[achse]; let h = 0; const pr = [];
    for (const [d, l, i = 0] of stufen) { if (d > 0) pr.push(prismaRoh(plus(p, n, h), u, v, l, kreis(0, 0, d), i ? [kreis(0, 0, i)] : [])); h += l; }
    return this.teil(name, stoff, pr, rest);
  }
  /** Abgekantetes Profil. Querschnitt als Linie der Bezugsfläche (scharfe Ecken) in u/v ab o; Dicke t links der Laufrichtung.
      Länge in Richtung u × v. loecher[i]: Löcher im Schenkel i als Konturen (x = Länge, y = Abstand vom Schenkelanfang, scharfes Maß).
      enden[i]: [von, bis] kürzt den Schenkel i in der Länge (Klinkung). r = Innenradius */
  kant(name, stoff, { o = [0, 0, 0], u = X, v = Y, laenge, punkte, t, r = t, loecher = [], enden = [], felder = [], ...rest }) {
    const L = kreuz(u, v), lage = (a, b) => plus(plus(o, u, a), v, b), S = kantSchenkel(punkte, t, r), pr = [], abw = { t, r, kontur: null, loecher: [], biege: [], felder: [] }; let q = 0; const streifen = [];
    S.forEach((s, i) => {
      const [e0, e1] = enden[i] || [0, laenge], d3 = plus(mal(u, s.d[0]), v, s.d[1]), k = schenkelKontur(e0, e1, s.q0, s.q1, i && enge(enden[i - 1] || [0, laenge], [e0, e1]), s.w && enge(enden[i + 1] || [0, laenge], [e0, e1])), l = (loecher[i] || []).filter(Boolean);
      pr.push(prismaRoh(lage(...s.p), L, d3, t, k, l, felder[i] || null));
      const dq = q - s.q0; for (const h of l) abw.loecher.push(verschieben(h, 0, dq)); if (felder[i]) abw.felder.push({ ...felder[i], y: felder[i].y + dq });
      streifen.push([e0, e1, q, q + s.q1 - s.q0]); q += s.q1 - s.q0;
      if (s.w) { const n0 = enden[i + 1] || [0, laenge], a = Math.max(e0, n0[0]), b = Math.min(e1, n0[1]), ba = biegeLaenge(s.w, r, t);
        pr.push(prismaRoh(plus(lage(0, 0), L, a), u, v, b - a, bogenStueck(s, t))); streifen.push([a, b, q, q + ba]); abw.biege.push({ x0: a, x1: b, y: q + ba / 2, winkel: s.w, r }); q += ba; }
    });
    abw.kontur = streifenKontur(streifen); abw.loecher = abw.loecher.map(h => imUhr(h)); abw.feld = abw.felder[0] || null;
    return this.teil(name, stoff, pr, { abw, ...rest });
  }
  /** Blech mit Umkantungen: Außenmaß b × h in der Ebene u/v ab der unteren linken Ecke o, Sichtseite in Richtung u × v.
      kanten: { links, rechts, unten, oben }: Außenmaße der Umkantungen nach hinten, z. B. [25, 12]. luft: Abstand an den Ecken.
      einzug: ohne seitliche Umkantungen beginnen die Umkantungen oben und unten erst nach diesem Maß, das Blech bleibt dort eben.
      ecken: verschweißte, verschliffene Ecken zwischen zwei Umkantungen. kerbe: { von, bis, tiefe, seite } Ausklinkung an der linken oder unteren (seite: 'unten') Seite ohne Umkantung.
      loecher: im Grundblech; kantLoecher: { links: [[…], …] } je Umkantung (x = Länge der Seite, y = Abstand von der Außenkante) */
  wanne(name, stoff, { o = [0, 0, 0], u = X, v = Y, b, h, t, r = t, kanten = {}, luft = 0.5, einzug = 0, loecher = [], kantLoecher = {}, feld = null, kontur = null, ecken = false, kerbe = null, ...rest }) {
    const n = kreuz(u, v), R = r + t, pr = [], abwL = [], biege = [], seiten = { links: 0, rechts: 0, unten: 0, oben: 0 }, hat = s => (kanten[s] || []).length > 0;
    for (const s of Object.keys(seiten)) if (hat(s)) seiten[s] = R;
    const X0 = seiten.links, X1 = b - seiten.rechts, Y0 = seiten.unten, Y1 = h - seiten.oben, a = luft;
    // Grundblech: Punkte an den Enden der Umkantungen, damit Biegung und Blech Kante an Kante liegen
    const ecke = { x0: hat('unten') || hat('oben') ? (hat('links') ? X0 + a : 0) : X0, x1: hat('rechts') ? X1 - a : b, y0: hat('unten') ? Y0 + a : 0, y1: hat('oben') ? Y1 - a : h };
    const ohr = einzug && !hat('links') && !hat('rechts') ? einzug : 0; ecke.x0 = hat('links') ? X0 + a : ohr && ohr + 1; if (ohr) ecke.x1 = b - ohr - 1; // 1 mm Freischnitt neben der Biegung
    const kl = kerbe && kerbe.seite !== 'unten' ? [[X0, kerbe.bis], [kerbe.tiefe, kerbe.bis], [kerbe.tiefe, kerbe.von], [X0, kerbe.von]] : [], ku = kerbe?.seite === 'unten' ? [[kerbe.von, 0], [kerbe.von, kerbe.tiefe], [kerbe.bis, kerbe.tiefe], [kerbe.bis, 0]] : [], umriss = (ohr ? [[0, 0], [ohr, 0], [ohr, Y0], [ohr + 1, Y0], ...ku, [b - ohr - 1, Y0], [b - ohr, Y0], [b - ohr, 0], [b, 0], [b, h], [b - ohr, h], [b - ohr, Y1], [b - ohr - 1, Y1], [ohr + 1, Y1], [ohr, Y1], [ohr, h], [0, h]] : [[X0, Y0], [ecke.x0, Y0], ...ku, [ecke.x1, Y0], [X1, Y0], [X1, ecke.y0], [X1, ecke.y1], [X1, Y1], [ecke.x1, Y1], [ecke.x0, Y1], [X0, Y1], [X0, ecke.y1], ...kl, [X0, ecke.y0]]).filter((p, i, l) => { const q = l[(i + l.length - 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
    const o0 = plus(o, n, -t); pr.push(prismaRoh(o0, u, v, t, kontur || vieleck(umriss), loecher, feld)); for (const l of loecher) abwL.push(l);
    const S = { // je Seite: Eckpunkt, Richtung nach außen, Längsrichtung, Bereich, Abbildung der Abwicklung
      unten: { p: [0, 0], aus: mal(v, -1), lang: u, von: ecke.x0, bis: ecke.x1, ab: (s, q) => [s, Y0 - q] }, oben: { p: [0, h], aus: v, lang: mal(u, -1), von: b - ecke.x1, bis: b - ecke.x0, start: b, ab: (s, q) => [b - s, Y1 + q] },
      links: { p: [0, 0], aus: mal(u, -1), lang: mal(v, -1), von: h - ecke.y1, bis: h - ecke.y0, start: h, ab: (s, q) => [X0 - q, h - s] }, rechts: { p: [b, 0], aus: u, lang: v, von: ecke.y0, bis: ecke.y1, ab: (s, q) => [X1 + q, s] } };
    const arme = {};
    for (const [seite, k] of Object.entries(kanten)) { if (!k || !k.length) continue; const s = S[seite], ber = [];
      // Querschnitt in Achsen „aus“ (a) und −n (c): Linie der Außenfläche; Material innen
      const pkt = [[-200, 0], [0, 0]]; let d = [0, -1], x = 0, y = 0; for (const m of k) { x += d[0] * m; y += d[1] * m; pkt.push([x, y]); d = [d[1], -d[0]]; }
      // Achsen (aus, n): Material muss innen liegen, also rechts der Laufrichtung → gespiegelt über (n, aus)
      const U = n, V = s.aus, L = kreuz(U, V), o1 = plus(plus(o, u, s.p[0]), v, s.p[1]), zu = seite === 'oben' || seite === 'rechts', sch = kantSchenkel(pkt.map(([p, q]) => [q, p]), t, r);
      const lang0 = (seite === 'unten' || seite === 'rechts') ? 0 : (seite === 'oben' ? b : h); void zu;
      // Richtung L gegen die Längsrichtung der Seite prüfen
      const gleich = L[0] * s.lang[0] + L[1] * s.lang[1] + L[2] * s.lang[2] > 0, basis = plus(o1, (seite === 'oben') ? u : (seite === 'links') ? v : u, (seite === 'oben' || seite === 'links') ? lang0 : 0);
      const bereich = i => (i <= 1 ? [s.von, s.bis] : [Math.max(s.von, k[0] * 0 + s.von + (i - 1) * (t + 1)), s.bis - (i - 1) * (t + 1)]);
      let q = 0; arme[seite] = [];
      sch.forEach((g, i) => { const [e0, e1] = bereich(i), d3 = plus(mal(U, g.d[0]), V, g.d[1]), lo = plus(plus(basis, U, g.p[0]), V, g.p[1]);
        if (i > 0) { const l = ((kantLoecher[seite] || [])[i - 1] || []).filter(Boolean);
          pr.push(gleich ? prismaRoh(lo, L, d3, t, schenkelKontur(e0, e1, g.q0, g.q1, enge(bereich(i - 1), [e0, e1]), g.w && enge(bereich(i + 1), [e0, e1])), l) : prismaRoh(plus(lo, s.lang, 0), L, d3, t, rechteck(-e1, g.q0, -e0, g.q1), l.map(spiegelX)));
          arme[seite].push([e0, e1, q, q + g.q1 - g.q0]); for (const h0 of l) abwL.push(h0.map(p => ({ ...p, y: p.y + q - g.q0 })).map(p => { const [x2, y2] = s.ab(p.x, p.y); return { x: x2, y: y2, b: seite === 'unten' || seite === 'oben' ? -p.b * (seite === 'unten' ? 1 : 1) : p.b * (seite === 'rechts' ? -1 : -1) }; })); q += g.q1 - g.q0; }
        if (g.w) { const n0 = bereich(i + 1), a0 = i === 0 ? s.von : Math.max(e0, n0[0]), b0 = i === 0 ? s.bis : Math.min(e1, n0[1]), ba = biegeLaenge(g.w, r, t);
          pr.push(prismaRoh(plus(basis, L, gleich ? a0 : -b0), U, V, b0 - a0, bogenStueck(g, t))); arme[seite].push([a0, b0, q, q + ba]);
          const [bx0, by0] = s.ab(a0, q + ba / 2), [bx1, by1] = s.ab(b0, q + ba / 2); biege.push({ x0: bx0, y0: by0, x1: bx1, y1: by1, winkel: g.w, r }); q += ba; } });
    }
    // Abwicklung: Grundblech mit angesetzten Streifen, gegen den Uhrzeigersinn
    const k2 = []; const arm = (seite, vor, nach) => { const l = arme[seite]; if (!l) { k2.push(...vor, ...nach); return; } const s = S[seite], um = seite === 'unten' || seite === 'rechts', hin = [], her = [];
      for (const [e0, e1, q0, q1] of l) { hin.push(s.ab(um ? e0 : e0, q0), s.ab(e0, q1)); her.unshift(s.ab(e1, q1), s.ab(e1, q0)); } k2.push(...vor, ...hin, ...her, ...nach); };
    const E0 = ohr && hat('unten') ? [[0, 0], [ohr, 0], [ohr, Y0]] : [[X0, Y0]], E1 = ohr && hat('unten') ? [[b - ohr, Y0], [b - ohr, 0], [b, 0]] : [[X1, Y0]], E2 = ohr && hat('oben') ? [[b, h], [b - ohr, h], [b - ohr, Y1]] : [[X1, Y1]], E3 = ohr && hat('oben') ? [[ohr, Y1], [ohr, h], [0, h]] : [[X0, Y1]];
    if (ku.length) k2.push(...E0, ...ku, ...E1); else arm('unten', E0, E1); arm('rechts', E1.slice(-1), E2.slice(0, 1)); arm('oben', E2, E3); if (kl.length) k2.push(...E3.slice(-1), ...kl, ...E0.slice(0, 1)); else arm('links', E3.slice(-1), E0.slice(0, 1));
    const abw = { t, r, kontur: gegenUhr(vieleck(entdoppeln(k2))), loecher: abwL.map(imUhr), biege, feld };
    if (ecken) this.schweissecken({ o, u, v, n, b, h, t, R, a, kanten, stoff, in: rest.in });
    return this.teil(name, stoff, pr, { abw, ...rest });
  }
  /** Ecken einer Wanne, an denen zwei Umkantungen zusammenstoßen: Viertelrohr entlang der Kante, dazu die Kugelecke (CAD-Körper bei t = 1,5 und R = 3, sonst Scheiben) */
  schweissecken({ o, u, v, n, b, h, t, R, a, kanten, stoff, in: ziel }) {
    const g = { in: ziel, still: true, naht: true }, q = Math.tan(Math.PI / 8), l = R + a; const form = (e, s) => { const r = R - e, i = r - s; return vieleck([[e, l], [e, R, q], [R, e], [l, e], [l, e + s], [R, e + s, i > 0 ? -q : 0], ...(i > 0 ? [[e + s, R]] : []), [e + s, l]]); };
    for (const [sx, sy] of [['links', 'unten'], ['rechts', 'unten'], ['links', 'oben'], ['rechts', 'oben']]) { const k0 = kanten[sx]?.[0], k1 = kanten[sy]?.[0]; if (!k0 || !k1) continue; const tief = Math.min(k0, k1), p = plus(plus(o, u, sx === 'links' ? 0 : b), v, sy === 'unten' ? 0 : h), iu = mal(u, sx === 'links' ? 1 : -1), iv = mal(v, sy === 'unten' ? 1 : -1), hin = mal(n, -1), gl = kreuz(iu, iv)[0] * hin[0] + kreuz(iu, iv)[1] * hin[1] + kreuz(iu, iv)[2] * hin[2] > 0, [U, V] = gl ? [iu, iv] : [iv, iu];
      if (tief > l) this.prisma('Schweißecke', stoff, { o: plus(p, hin, l), u: U, v: V, t: tief - l, kontur: form(0, t), ...g });
      if (t === 1.5 && Math.abs(R - 3) < 1e-6 && a === 0.5) this.zukauf('schweissecke', { o: p, u: U, v: V, stoffe: { Schweißecke: stoff }, ...g });
      else { const m = 5; for (let i = 0; i < m; i++) { const d0 = R * i / m, d1 = R * (i + 1) / m, e = R - Math.sqrt(R * R - (R - (d0 + d1) / 2) ** 2); this.prisma('Schweißecke', stoff, { o: plus(p, hin, d0), u: U, v: V, t: d1 - d0, kontur: vieleck([[e, l], [e, R, q], [R, e], [l, e], [l, l]]), ...g }); } this.prisma('Schweißecke', stoff, { o: plus(p, hin, R), u: U, v: V, t: l - R, kontur: form(0, t), ...g }); } }
  }
  /** Rohr, Kabel oder Draht entlang von Punkten; ecke = Biegeradius der Mittellinie */
  rohr(name, stoff, d, punkte, { ecke = d, innen = 0, seiten = 0, ...rest } = {}) { const t = this.teil(name, stoff, [], rest); t.rohr = { d, punkte, ecke, innen, seiten }; return t; }
  /** Kabel in fester Spur: gerade Strecken mit gerundeten Ecken (ecke = Biegeradius). fein: Stützstellen je Ecke, seiten: Ecken im Querschnitt. Nur Ansicht */
  kabel(name, stoff, d, punkte, { ecke = d * 3, fein = 6, seiten = 9, ...rest } = {}) { const t = this.teil(name, stoff, [], { still: true, ...rest }); t.rohr = { d, punkte: punkte.filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1], p[2] - l[i - 1][2]) > 0.4), ecke, teile: fein, seiten }; return t; }
  /** Beschriftung oder Anzeige als Bild: bild = Kennung aus anzeige.js. hoehen: Abstände nach vorn (u × v) in gleichen Schritten entlang u, für gewölbte Flächen */
  schild(name, bild, { o, u = X, v = Y, b, h, hoehen = null, ...rest }) { const t = this.teil(name, 'bild', [], rest); t.schild = { bild, o, u, v, b, h, hoehen }; return t; }
  /** Zukaufteil als CAD-Körper aus koerper/ (werkzeug/cad): Nullpunkt o, Achsen u (x) und v (y) des Teils, z = u × v. ohne / nur: Namen einzelner Teile; stoffe: { Name: Werkstoff } */
  zukauf(id, { o = [0, 0, 0], u = X, v = Y, ohne = [], nur = null, stoffe = {}, ...rest } = {}) {
    const l = koerper(id) || [{ name: id, stoff: 'schwarz', huelle: null }];
    return l.flatMap((k, i) => (ohne.includes(k.name) || (nur && !nur.includes(k.name)) ? [] : [Object.assign(this.teil(k.name, stoffe[k.name] || k.stoff, [], rest), { cad: { id, i, o, u, v, huelle: k.huelle } })]));
  }
  /** Senkkopf- oder Linsenschraube mit Kreuzschlitz (Zukaufteil, nur Ansicht) */
  schraube(p, achse, { d = 9, kopf = 2.4, stoff = 'chrom', in: ziel } = {}) { const n = { x: X, y: Y, z: Z, '-x': NX, '-y': NY, '-z': NZ }[achse]; this.dreh('Schraube', stoff, [[d, kopf * 0.55], [d * 0.8, kopf * 0.45]], p, achse, { in: ziel, still: true });
    const [u, v] = { x: [Y, Z], y: [Z, X], z: [X, Y], '-x': [Z, Y], '-y': [X, Z], '-z': [Y, X] }[achse], q = plus(p, n, kopf - 0.02), l = d * 0.52, s = d * 0.13;
    this.prisma('Antrieb', 'schwarz', { o: q, u, v, t: 0.06, kontur: vieleck([[-s / 2, -l / 2], [s / 2, -l / 2], [s / 2, -s / 2], [l / 2, -s / 2], [l / 2, s / 2], [s / 2, s / 2], [s / 2, l / 2], [-s / 2, l / 2], [-s / 2, s / 2], [-l / 2, s / 2], [-l / 2, -s / 2], [-s / 2, -s / 2]]), in: ziel, still: true }); }
}
const enge = (a, b) => [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
/** Rechteckiger Schenkel; vor/nach: Bereich der Biegung an der Unter- bzw. Oberkante (kürzere Biegung = Freischnitt an den Enden) */
const schenkelKontur = (e0, e1, q0, q1, vor, nach) => vieleck(entdoppeln([[e0, q0], ...(vor ? [[vor[0], q0], [vor[1], q0]] : []), [e1, q0], [e1, q1], ...(nach ? [[nach[1], q1], [nach[0], q1]] : []), [e0, q1]]));
const spiegelX = k => k.map(p => ({ x: -p.x, y: p.y, b: -p.b }));
const entdoppeln = l => l.filter((p, i) => { const q = l[(i + l.length - 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
function prismaRoh(o, u, v, t, kontur, loecher = [], feld = null) { if (!(t > 0)) throw new Error('Dicke muss größer als 0 sein'); return { o, u, v, t, kontur: gegenUhr(kontur), loecher: loecher.filter(Boolean).map(imUhr), feld }; }

/** Schenkel eines Kantprofils: p = Nullpunkt (scharfe Ecke), d = Richtung, q0/q1 = gerader Bereich, w = folgende Biegung in Grad (+ links), m = Bogenmitte */
export function kantSchenkel(punkte, t, r) {
  const n = punkte.length - 1, l = []; let vor = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = punkte[i], [bx, by] = punkte[i + 1], len = Math.hypot(bx - ax, by - ay), d = [(bx - ax) / len, (by - ay) / len]; let w = 0, sb = 0, R = 0;
    if (i < n - 1) { const [cx, cy] = punkte[i + 2], e = [cx - bx, cy - by]; w = Math.atan2(d[0] * e[1] - d[1] * e[0], d[0] * e[0] + d[1] * e[1]) / RAD; R = w > 0 ? r + t : r; sb = Math.abs(w) > 1e-6 ? R * Math.tan(Math.abs(w) * RAD / 2) : 0; }
    const s = { p: [ax, ay], d, q0: vor, q1: len - sb, w, r }; if (s.q1 - s.q0 < 0.05) throw new Error(`Schenkel ${i + 1} ist zu kurz für den Biegeradius (${len.toFixed(1)} mm)`);
    if (w) { const li = [-d[1], d[0]], c = [ax + d[0] * s.q1, ay + d[1] * s.q1], z = w > 0 ? 1 : -1; s.R = R; s.c = c; s.m = [c[0] + li[0] * z * R, c[1] + li[1] * z * R]; s.li = li; }
    vor = sb; l.push(s);
  }
  return l;
}
// Querschnitt einer Biegung: Ringstück zwischen Innen- und Außenradius
function bogenStueck(s, t) {
  const w = s.w * RAD, z = s.w > 0 ? 1 : -1, dreh = (p, a) => { const x = p[0] - s.m[0], y = p[1] - s.m[1]; return [s.m[0] + x * Math.cos(a) - y * Math.sin(a), s.m[1] + x * Math.sin(a) + y * Math.cos(a)]; };
  const a0 = s.c, a1 = dreh(a0, w), b0 = [s.c[0] + s.li[0] * t, s.c[1] + s.li[1] * t], b1 = dreh(b0, w), b = Math.tan(Math.abs(w) / 4) * z;
  return vieleck([[a0[0], a0[1], b], [a1[0], a1[1], 0], [b1[0], b1[1], -b], [b0[0], b0[1], 0]]);
}
const streifenKontur = s => { const hin = [], her = []; for (const [e0, e1, q0, q1] of s) { hin.unshift([e0, q1], [e0, q0]); her.push([e1, q0], [e1, q1]); } // links hinunter, rechts hinauf
  const l = entdoppeln([...hin, ...her]); return gegenUhr(vieleck(l.filter((p, i) => { const a = l[(i + l.length - 1) % l.length], c = l[(i + 1) % l.length]; return Math.abs((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) > 1e-7; }))); };

/** Mittelpunkte eines versetzten Lochfelds (60°), nur ganze Löcher innerhalb b × h um den Nullpunkt; flach: Sechseck mit waagerechter Ober- und Unterkante */
export function lochMitten({ b, h, loch, teilung }) {
  const sx = teilung * Math.sqrt(3) / 2, m = [], rx = loch / Math.sqrt(3), nx = Math.floor((b / 2 - rx) / sx + 1e-6), ny = Math.floor(h / 2 / teilung) + 2;
  for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) { const x = i * sx, y = (j + (i & 1 ? 0.5 : 0)) * teilung; if (Math.abs(y) + loch / 2 <= h / 2 + 1e-6) m.push([x, y]); }
  return m;
}
/** Alle Teile mit Lage in der Welt durchlaufen: fn(teil, matrix 4×3 als { o, x, y, z }) */
export function jedesTeil(bau, fn) {
  const geh = (g, m) => { const n = verketten(m, g); for (const t of g.teile) fn(t, n, g); for (const k of g.kinder) geh(k, n); };
  geh(bau.wurzel, { o: [0, 0, 0], x: X, y: Y, z: Z });
}
/** Fehler einer Baugruppe, die in der Ansicht oder im Zuschnitt Löcher verschwinden lassen: Loch außerhalb der Fläche oder zwei Löcher übereinander */
export function lochFehler(bau) {
  const l = new Set(), innen = (k, x, y) => { let drin = false; for (let i = 0, j = k.length - 1; i < k.length; j = i++) if ((k[i].y > y) !== (k[j].y > y) && x < (k[j].x - k[i].x) * (y - k[i].y) / (k[j].y - k[i].y) + k[i].x) drin = !drin; return drin; };
  jedesTeil(bau, t => { for (const p of t.prismen) { if (!p.loecher.length) continue; const rund = p.kontur.some(q => q.b), a = umfang(p.kontur), u = p.loecher.map(umfang);
    u.forEach((q, i) => { const m = `x ${q.x0.toFixed(1)}–${q.x1.toFixed(1)}, y ${q.y0.toFixed(1)}–${q.y1.toFixed(1)}`; if (q.x0 < a.x0 - 1e-6 || q.y0 < a.y0 - 1e-6 || q.x1 > a.x1 + 1e-6 || q.y1 > a.y1 + 1e-6 || (!rund && !p.loecher[i].every(e => innen(p.kontur, e.x + (q.x0 + q.x1 - 2 * e.x) * 1e-4, e.y + (q.y0 + q.y1 - 2 * e.y) * 1e-4)))) l.add(`${t.name}: Loch liegt nicht ganz im Blech (${m}; Fläche x ${a.x0.toFixed(1)}–${a.x1.toFixed(1)}, y ${a.y0.toFixed(1)}–${a.y1.toFixed(1)})`); });
    const voll = i => { const q = u[i]; return Math.abs(flaeche(p.loecher[i])) > 0.35 * (q.x1 - q.x0) * (q.y1 - q.y0); }, s = u.map((q, i) => i).filter(voll).sort((i, j) => u[i].x0 - u[j].x0); for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length && u[s[j]].x0 < u[s[i]].x1 - 1e-6; j++) { const q = u[s[i]], w = u[s[j]]; const beide = p.loecher[s[i]].length + p.loecher[s[j]].length, kr = beide === 4 && Math.hypot((q.x0 + q.x1 - w.x0 - w.x1) / 2, (q.y0 + q.y1 - w.y0 - w.y1) / 2) > (q.x1 - q.x0 + w.x1 - w.x0) / 2; if (!kr && w.y0 < q.y1 - 1e-6 && w.y1 > q.y0 + 1e-6 && beide <= 8 && Math.min(q.x1 - q.x0, q.y1 - q.y0, w.x1 - w.x0, w.y1 - w.y0) > 1) l.add(`${t.name}: Löcher überschneiden sich bei x ${w.x0.toFixed(1)}, y ${w.y0.toFixed(1)}`); } } });
  return [...l];
}
/** Punkte einer Leitung mit Bögen in den Ecken (Radius r) */
export function leitungsPunkte(p, r, teile = 8) { const l = [p[0]], V = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = a => Math.hypot(...a);
  for (let i = 1; i < p.length - 1; i++) { const a = V(p[i], p[i - 1]), b = V(p[i], p[i + 1]), la = L(a), lb = L(b), e = a.map(v => v / la), f = b.map(v => v / lb), c = e[0] * f[0] + e[1] * f[1] + e[2] * f[2], w = Math.acos(Math.max(-1, Math.min(1, c))); if (Math.PI - w < 0.02) continue;
    const s = Math.min(r / Math.tan(w / 2), la * 0.49, lb * 0.49), A = p[i].map((v, j) => v + e[j] * s), B = p[i].map((v, j) => v + f[j] * s); for (let j = 0; j <= teile; j++) { const t = j / teile; l.push([0, 1, 2].map(q => (1 - t) ** 2 * A[q] + 2 * t * (1 - t) * p[i][q] + t * t * B[q])); } }
  l.push(p[p.length - 1]); return l; }
export const anwenden = (m, p) => [0, 1, 2].map(i => m.o[i] + m.x[i] * p[0] + m.y[i] * p[1] + m.z[i] * p[2]);
export const richtung = (m, p) => [0, 1, 2].map(i => m.x[i] * p[0] + m.y[i] * p[1] + m.z[i] * p[2]);
/** Lage einer Gruppe im Raum ihrer Elterngruppe: anwenden(lageVon(g), punkt) */
export const lageVon = g => verketten({ o: [0, 0, 0], x: X, y: Y, z: Z }, g);
function verketten(m, g) { // Drehung wie three.js: Reihenfolge XYZ (R = Rx · Ry · Rz)
  const [a, b, c] = g.dreh.map(w => w * RAD), A = Math.cos(a), B = Math.sin(a), C = Math.cos(b), D = Math.sin(b), E = Math.cos(c), F = Math.sin(c);
  const x = [C * E, A * F + B * E * D, B * F - A * E * D], y = [-C * F, A * E - B * F * D, B * E + A * F * D], z = [D, -B * C, A * C];
  return { o: anwenden(m, g.pos), x: richtung(m, x), y: richtung(m, y), z: richtung(m, z) };
}
