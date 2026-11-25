/* =====================================================================
   Raumplaner – Raummodell, Stellflächen der Spinde, Fangen, Reihen, Prüfungen
   ---------------------------------------------------------------------
   Läuft unverändert im Browser (public/shared/) und in den Tests. Einheiten: Millimeter.
   Grundriss: x nach rechts, y nach unten (Blick von oben). Ein Element steht mit der Mitte seiner
   Rückseite auf (x, y); „rot“ (Grad) dreht es im Uhrzeigersinn, bei 0 zeigt die Front nach +y.
   Inhalt
     1. Grundwerte und Vektorhilfen
     2. Raumvorlagen (Rechteck, L, U, T, Schräge, Rundung, abgerundete Ecke, Trapez, Pfeiler, Nische)
     3. Raumgeometrie: Außenwände (gerade und Bogen), Zwischenwände mit zwei Seiten, Umriss, Fläche, Punkt im Raum,
        Öffnungen (Türen, Tore, Fenster, Durchgänge) in Außen- und Zwischenwänden
     4. Spindarten: Maße wie der 3D-Baukasten (lockerLayout), Bezeichnung, Kennbuchstabe
     5. Stellfläche eines Elements (Ecken, Mittelpunkt, Vorderkante)
     6. Fangen: Wand (dreht automatisch mit dem Rücken zur Wand), Nachbar, Rücken an Rücken, Raster
     7. Reihen erkennen, nach Maßänderung neu packen, Wand füllen, Doppelreihe (Insel)
     8. Prüfungen: Überschneidung, Wand, Pfeiler, Einbauten, Tür, Raumhöhe, freier Gang vor der Front
     9. Zusammenfassung: Abteile, Stückliste, Nummerierung, Maßketten
   ===================================================================== */
import { lockerLayout } from './model-dimensions.js';
import { einbau } from './raum-einbauten.js';

/* ---------------------------------------------------------------------
   1. Grundwerte und Vektorhilfen
   --------------------------------------------------------------------- */
export const KORPUS_HOEHE = 1700;
export const KORPUS_TIEFE = 500;
export const STANDARD_GANG = 1200;       // Richtwert freie Fläche vor der Front (einstellbar)
export const RASTER = 50;
const EPS = 2;                           // Toleranz für Berührung (mm)
const rad = g => g * Math.PI / 180;
const norm = g => ((Math.round(g * 1000) / 1000) % 360 + 360) % 360;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a, s) => ({ x: a.x * s, y: a.y * s });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = a => Math.hypot(a.x, a.y);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const neueId = (p = 'e') => p + Math.random().toString(36).slice(2, 9);
/** Achsen eines Elements: u = Breite (von vorn gesehen nach rechts), v = zur Front */
export function achsen(rotGrad) {
  const r = rad(rotGrad), c = Math.cos(r), s = Math.sin(r);
  return { u: { x: c, y: s }, v: { x: -s, y: c } };
}
/** Drehwinkel, bei dem die Front in Richtung n zeigt */
export const rotFuerFront = n => norm(Math.atan2(-n.x, n.y) * 180 / Math.PI);
const gleicheRichtung = (a, b, tol = 1) => { const d = Math.abs(norm(a) - norm(b)); return Math.min(d, 360 - d) <= tol; };

/* ---------------------------------------------------------------------
   2. Raumvorlagen – jede Vorlage hat Maße als Parameter und liefert einen Raum
   --------------------------------------------------------------------- */
const P = (x, y, b) => (b ? { x, y, b } : { x, y });
const tuerUnten = (wand, pos, breite = 1010) => [{ id: neueId('o'), art: 'tuer', wand, pos, breite, anschlag: 'links' }];
/** @param {{ punkte: any[], pfeiler?: any[], oeffnungen?: any[] }} r */
const raum = (r, vorlage) => ({ name: 'Umkleide', hoehe: 3000, wandstaerke: 240, pfeiler: [], oeffnungen: [], innenwaende: [], objekte: [], raeume: [], vorlage, ...r });

export const VORLAGEN = [
  { id: 'rechteck', name: 'Rechteck', params: [['B', 'Breite', 8000], ['T', 'Tiefe', 6000]],
    bauen: ({ B, T }) => raum({ punkte: [P(0, 0), P(B, 0), P(B, T), P(0, T)], oeffnungen: tuerUnten(2, B / 2) }, 'rechteck') },
  { id: 'l', name: 'L-Form', params: [['B', 'Breite', 10000], ['T', 'Tiefe', 8000], ['a', 'Ausschnitt Breite', 4000], ['c', 'Ausschnitt Tiefe', 3500]],
    bauen: ({ B, T, a, c }) => raum({ punkte: [P(0, 0), P(B - a, 0), P(B - a, c), P(B, c), P(B, T), P(0, T)], oeffnungen: tuerUnten(4, B / 2) }, 'l') },
  { id: 'u', name: 'U-Form', params: [['B', 'Breite', 11000], ['T', 'Tiefe', 8000], ['a', 'Nische Breite', 4000], ['c', 'Nische Tiefe', 4000]],
    bauen: ({ B, T, a, c }) => { const x0 = (B - a) / 2; return raum({ punkte: [P(0, 0), P(x0, 0), P(x0, c), P(x0 + a, c), P(x0 + a, 0), P(B, 0), P(B, T), P(0, T)], oeffnungen: tuerUnten(6, B / 2) }, 'u'); } },
  { id: 't', name: 'T-Form', params: [['B', 'Breite oben', 12000], ['T', 'Tiefe oben', 4500], ['a', 'Breite Steg', 5000], ['c', 'Tiefe Steg', 4500]],
    bauen: ({ B, T, a, c }) => { const x0 = (B - a) / 2; return raum({ punkte: [P(0, 0), P(B, 0), P(B, T), P(x0 + a, T), P(x0 + a, T + c), P(x0, T + c), P(x0, T), P(0, T)], oeffnungen: tuerUnten(4, a / 2) }, 't'); } },
  { id: 'schraege', name: 'Abgeschrägte Ecke', params: [['B', 'Breite', 9000], ['T', 'Tiefe', 7000], ['s', 'Schräge', 2500]],
    bauen: ({ B, T, s }) => raum({ punkte: [P(0, 0), P(B - s, 0), P(B, s), P(B, T), P(0, T)], oeffnungen: tuerUnten(3, B / 2) }, 'schraege') },
  { id: 'rundung', name: 'Runde Wand', params: [['B', 'Breite', 9000], ['T', 'Tiefe', 7000], ['s', 'Ausbuchtung', 1600]],
    bauen: ({ B, T, s }) => raum({ punkte: [P(0, 0), P(B, 0, s), P(B, T), P(0, T)], oeffnungen: tuerUnten(2, B / 2) }, 'rundung') },
  { id: 'rundecke', name: 'Abgerundete Ecke', params: [['B', 'Breite', 9000], ['T', 'Tiefe', 7000], ['r', 'Radius', 2500]],
    bauen: ({ B, T, r }) => raum({ punkte: [P(0, 0), P(B - r, 0, r * (1 - Math.SQRT1_2)), P(B, r), P(B, T), P(0, T)], oeffnungen: tuerUnten(3, B / 2) }, 'rundecke') },
  { id: 'trapez', name: 'Schräge Wand', params: [['B', 'Breite', 9000], ['T', 'Tiefe links', 7000], ['t', 'Tiefe rechts', 4500]],
    bauen: ({ B, T, t }) => raum({ punkte: [P(0, 0), P(B, 0), P(B, t), P(0, T)], oeffnungen: tuerUnten(3, 2000) }, 'trapez') },
  { id: 'pfeiler', name: 'Halle mit Pfeilern', params: [['B', 'Breite', 14000], ['T', 'Tiefe', 9000], ['p', 'Pfeiler (Kante)', 400]],
    bauen: ({ B, T, p }) => raum({ punkte: [P(0, 0), P(B, 0), P(B, T), P(0, T)], oeffnungen: tuerUnten(2, B / 2),
      pfeiler: [{ id: neueId('p'), form: 'rechteck', x: B / 3, y: T / 2, b: p, t: p, rot: 0 }, { id: neueId('p'), form: 'rechteck', x: 2 * B / 3, y: T / 2, b: p, t: p, rot: 0 }] }, 'pfeiler') },
  { id: 'nische', name: 'Unregelmäßig', params: [['B', 'Breite', 10000], ['T', 'Tiefe', 7500]],
    bauen: ({ B, T }) => raum({ punkte: [P(0, 0), P(B * 0.55, 0), P(B * 0.62, 900), P(B, 900), P(B, T - 1800), P(B - 1400, T), P(1200, T), P(1200, T - 1500), P(0, T - 1500)],
      oeffnungen: tuerUnten(5, 2400), pfeiler: [{ id: neueId('p'), form: 'rund', x: B * 0.45, y: T * 0.55, b: 500, t: 500, rot: 0 }] }, 'nische') },
];
/** Raum aus Vorlage mit Parametern (fehlende Parameter = Standard) */
export function raumAusVorlage(id, werte = {}) {
  /** @type {any} */
  const v = VORLAGEN.find(x => x.id === id) || VORLAGEN[0];
  const p = Object.fromEntries(v.params.map(([k, , d]) => [k, Number(werte[k]) > 0 ? Number(werte[k]) : d]));
  const r = v.bauen(p);
  r.vorlageWerte = p;
  return r;
}

/* ---------------------------------------------------------------------
   3. Raumgeometrie
   --------------------------------------------------------------------- */
/** Vorzeichenbehaftete Fläche der Eckpunkte (ohne Bögen) */
function rohFlaeche(pts) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.y - q.x * p.y; } return a / 2; }
/** Normale ins Rauminnere für eine Kante mit Richtung d */
function innen(d, ori) { return ori > 0 ? { x: -d.y, y: d.x } : { x: d.y, y: -d.x }; }
/** Bogenpunkte einer Kante (a → b, Stich s nach außen), ohne Endpunkt b */
function bogenPunkte(a, b, s, ori, schritte) {
  const d = sub(b, a), L = len(d), dir = mul(d, 1 / L), n = innen(dir, ori);
  const m = add(mul(add(a, b), 0.5), mul(n, -s));            // Scheitel liegt außen
  // Kreis durch a, b, m: Radius aus Sehne und Stich
  const h = Math.abs(s), R = (L * L / 4 + h * h) / (2 * h);
  const c = add(m, mul(n, s > 0 ? R : -R));
  const wa = Math.atan2(a.y - c.y, a.x - c.x), wb = Math.atan2(b.y - c.y, b.x - c.x), wm = Math.atan2(m.y - c.y, m.x - c.x);
  // Laufrichtung so wählen, dass der Scheitel überstrichen wird
  let dw = wb - wa; const tm = (w) => { let x = w - wa; while (x < 0) x += 2 * Math.PI; return x; };
  const ccw = tm(wm) < tm(wb);
  dw = ccw ? tm(wb) : tm(wb) - 2 * Math.PI;
  const n2 = schritte || Math.max(8, Math.ceil(Math.abs(dw) * R / 180));
  const out = [];
  for (let i = 0; i < n2; i++) { const w = wa + dw * i / n2; out.push({ x: c.x + R * Math.cos(w), y: c.y + R * Math.sin(w) }); }
  return { punkte: out, mitte: c, radius: R, laenge: Math.abs(dw) * R };
}
/** Umriss als Punktliste (Bögen aufgelöst) und Wände mit Länge, Richtung, Innennormale */
export function raumGeometrie(r) {
  const pts = r.punkte || [], ori = Math.sign(rohFlaeche(pts)) || 1;
  const wande = [], umriss = [], segmente = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], d = sub(b, a), L = len(d) || 1, dir = mul(d, 1 / L), n = innen(dir, ori);
    if (a.b) {
      const bg = bogenPunkte(a, b, a.b, ori);
      const w = { i, a, b, bogen: true, stich: a.b, laenge: bg.laenge, sehne: L, dir, n, mitte: bg.mitte, radius: bg.radius, punkte: [...bg.punkte, b] };
      wande.push(w); umriss.push(...bg.punkte);
      bg.punkte.forEach((p, k) => { const q = k + 1 < bg.punkte.length ? bg.punkte[k + 1] : b, dd = sub(q, p), l = len(dd) || 1; segmente.push({ a: p, b: q, laenge: l, dir: mul(dd, 1 / l), n: innen(mul(dd, 1 / l), ori), wand: i, bogen: true }); });
    } else {
      wande.push({ i, a, b, bogen: false, laenge: L, sehne: L, dir, n, punkte: [a, b] });
      umriss.push(a); segmente.push({ a, b, laenge: L, dir, n, wand: i, bogen: false });
    }
  });
  const flaeche = Math.abs(rohFlaeche(umriss));
  const xs = umriss.map(p => p.x), ys = umriss.map(p => p.y);
  const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const zwischen = innenwandGeometrie(r);
  // Alles, woran ein Produkt mit dem Rücken stehen kann: Innenseite der Außenwände und beide Seiten jeder Zwischenwand
  const wandflaechen = [...segmente, ...zwischen.flatMap(w => w.seiten)];
  return { wande, umriss, segmente, innen: zwischen, wandflaechen, flaeche, box, ori };
}
/** Zwischenwände: Achse a → b, Dicke; n zeigt auf die Seite „+“. Jede Seite ist eine eigene Wandfläche (wand = „id:+“ bzw. „id:-“). */
export function innenwandGeometrie(r) {
  return (r.innenwaende || []).flatMap(w => {
    const d = sub(w.b, w.a), L = len(d); if (L < 1) return [];
    const dir = mul(d, 1 / L), n = { x: -dir.y, y: dir.x }, dicke = w.dicke || 115, h = dicke / 2;
    const ecke = (p, s) => add(p, mul(n, s * h));
    const seite = s => ({ a: ecke(w.a, s), b: ecke(w.b, s), laenge: L, sehne: L, dir, n: mul(n, s), wand: `${w.id}:${s > 0 ? '+' : '-'}`, i: `${w.id}:${s > 0 ? '+' : '-'}`, bogen: false, innenwand: w.id });
    return [{ ...w, i: w.id, dicke, laenge: L, sehne: L, dir, n, bogen: false, punkte: [w.a, w.b],
      poly: [ecke(w.a, 1), ecke(w.b, 1), ecke(w.b, -1), ecke(w.a, -1)], seiten: [seite(1), seite(-1)] }];
  });
}
/** Wand zu einem Verweis: Nummer = Außenwand, „id“ = Zwischenwand (Achse), „id:+“/„id:-“ = eine Seite davon */
export function wandVon(geo, ref) {
  if (typeof ref === 'number') return geo.wande[ref];
  const [id, s] = String(ref).split(':'), w = geo.innen.find(x => x.id === id);
  return w && s ? w.seiten[s === '+' ? 0 : 1] : w;
}
/** Bezeichnung einer Wand für die Oberfläche */
export function wandName(r, ref) {
  if (typeof ref === 'number') return `Wand ${ref + 1}`;
  const i = (r.innenwaende || []).findIndex(w => w.id === String(ref).split(':')[0]);
  return i < 0 ? 'Wand' : `Zwischenwand ${i + 1}`;
}
/** Punkt im Polygon (Strahlverfahren) */
export function imPolygon(p, poly) {
  let inn = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inn = !inn;
  }
  return inn;
}
/** Abstand Punkt–Strecke */
export function abstandStrecke(p, a, b) {
  const d = sub(b, a), l2 = dot(d, d) || 1, t = clamp(dot(sub(p, a), d) / l2, 0, 1);
  return len(sub(p, add(a, mul(d, t))));
}
/** Position eines Punkts auf einer Wand (pos = mm ab Wandanfang) – Bögen über ihre Teilstrecken */
export function punktAufWand(w, pos) {
  if (!w.bogen) return { p: add(w.a, mul(w.dir, pos)), dir: w.dir, n: w.n };
  let rest = pos; const pts = w.punkte;
  for (let k = 0; k < pts.length - 1; k++) {
    const d = sub(pts[k + 1], pts[k]), l = len(d) || 1;
    if (rest <= l || k === pts.length - 2) { const dir = mul(d, 1 / l); return { p: add(pts[k], mul(dir, clamp(rest, 0, l))), dir, n: normaleZu(dir, w) }; }
    rest -= l;
  }
  return { p: w.b, dir: w.dir, n: w.n };
}
function normaleZu(dir, w) { const n1 = { x: -dir.y, y: dir.x }; return dot(n1, w.n) >= 0 ? n1 : { x: dir.y, y: -dir.x }; }
/** Öffnungen mit Endpunkten. Die Wand liegt entlang n zwischen „von“ und „bis“ (Außenwand: −Dicke … 0, Zwischenwand: ±Dicke/2). */
export function oeffnungenGeometrie(r, geo = raumGeometrie(r)) {
  return (r.oeffnungen || []).map(o => {
    const w = wandVon(geo, o.wand); if (!w) return null;
    const pos = clamp(o.pos, o.breite / 2, Math.max(o.breite / 2, w.laenge - o.breite / 2));
    const m = punktAufWand(w, pos), a = add(m.p, mul(m.dir, -o.breite / 2)), b = add(m.p, mul(m.dir, o.breite / 2));
    const innen = typeof o.wand !== 'number', t = innen ? w.dicke : (r.wandstaerke || 240);
    return { ...o, pos, mitte: m.p, a, b, dir: m.dir, n: m.n, innen, dicke: t, von: innen ? -t / 2 : -t, bis: innen ? t / 2 : 0, wandLaenge: w.laenge };
  }).filter(Boolean);
}
/** Türarten mit Anzeigenamen und üblichen Maßen (mm) */
export const TUERARTEN = {
  dreh: { name: 'Drehtür', breite: 1010, hoehe: 2100 }, doppel: { name: 'Doppeltür', breite: 2010, hoehe: 2100 },
  schiebe: { name: 'Schiebetür', breite: 1200, hoehe: 2100 }, tor: { name: 'Tor', breite: 3500, hoehe: 3000 },
};
export const tuerTyp = o => (TUERARTEN[o.typ] ? o.typ : 'dreh');
export const oeffnungName = o => (o.art === 'tuer' ? TUERARTEN[tuerTyp(o)].name : o.art === 'fenster' ? 'Fenster' : 'Durchgang');
export const oeffnungHoehe = o => o.hoehe || (o.art === 'fenster' ? 1200 : o.art === 'tuer' ? TUERARTEN[tuerTyp(o)].hoehe : 2100);
export const oeffnungUnten = o => (o.art === 'fenster' ? o.bruestung ?? 900 : 0);
/** Flächen, die vor einer Öffnung frei bleiben müssen: Schwenkbereich der Tür und ein Durchgangsstreifen je begehbarer Seite */
export function freiflaechen(o) {
  if (o.art === 'fenster') return [];
  const typ = o.art === 'tuer' ? tuerTyp(o) : '', auf = o.richtung === 'aussen' ? -1 : 1;
  const schwenk = typ === 'dreh' ? o.breite : typ === 'doppel' ? o.breite / 2 : 0, gang = 600;
  return (o.innen ? [1, -1] : [1]).map(s => {
    const basis = s > 0 ? o.bis : -o.von, tiefe = Math.max(s === auf ? schwenk : 0, gang), n = mul(o.n, s);
    const a = add(o.a, mul(n, basis)), b = add(o.b, mul(n, basis));
    return [a, b, add(b, mul(n, tiefe)), add(a, mul(n, tiefe))];
  });
}
/** Konvexes Vieleck auf einen Streifen vor einer Wandfläche zuschneiden; Ergebnis: belegter Abschnitt entlang der Wand */
function anstoss(w, poly, tiefe = 30) {
  let pts = poly.map(p => { const r = sub(p, w.a); return { t: dot(r, w.dir), d: dot(r, w.n) }; });
  for (const [grenze, s] of [[0, 1], [tiefe, -1]]) {
    const out = [];
    pts.forEach((p, k) => {
      const q = pts[(k + 1) % pts.length], pi = s * (p.d - grenze) >= -0.01, qi = s * (q.d - grenze) >= -0.01;
      if (pi) out.push(p);
      if (pi !== qi) { const u = (grenze - p.d) / (q.d - p.d); out.push({ t: p.t + (q.t - p.t) * u, d: grenze }); }
    });
    pts = out; if (!pts.length) return null;
  }
  const t = pts.map(p => p.t); return [Math.min(...t), Math.max(...t)];
}

/* ---------------------------------------------------------------------
   4. Spindarten
   --------------------------------------------------------------------- */
export const STANDARD_WERTE = { abteile: '3', abteilbreite: '300', unterbau: 'sockel', verschluss: 'zylinder', korpus: '7035', tuer: '5010' };
/** Außenmaße einer Spindart – gleiche Rechnung wie der 3D-Baukasten */
export function spindMasse(werte = {}) {
  const w = { ...STANDARD_WERTE, ...werte };
  const l = lockerLayout({ compartments: Number(w.abteile), compWidth: Number(w.abteilbreite), base: w.unterbau, height: KORPUS_HOEHE, depth: KORPUS_TIEFE });
  return { breite: l.dims.w, tiefe: l.dims.d, korpusTiefe: l.depth, hoehe: l.dims.h, abteile: l.compartments, abteilbreite: l.compartmentWidth, sitzbank: l.bench, bankTiefe: l.bench ? l.benchDepth : 0 };
}
/** Maße und Name einer vollständigen Produktkonfiguration; alte Spindpläne bleiben lesbar. */
export function typMasse(typ) { return typ?.masse ? { ...typ.masse, abteile: typ.masse.abteile || 0, korpusTiefe: typ.masse.korpusTiefe || typ.masse.tiefe } : spindMasse(typ?.werte); }
/** Farben (RAL) einer Ausführung, unabhängig davon, wie das Produkt seine Merkmale nennt */
export const typFarben = typ => { const w = typ?.werte || {}; return { korpus: w.korpus || w.gehaeusefarbe || '7035', tuer: w.tuer || w.tuerfarbe || '7035' }; };
export const typName = typ => typ?.name || spindName(typ?.werte);
export const KENNBUCHSTABEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
/** Kurze, verständliche Bezeichnung einer Spindart */
export function spindName(werte = {}) {
  const w = { ...STANDARD_WERTE, ...werte };
  return `${w.abteile} Abteile à ${w.abteilbreite} mm${w.unterbau === 'sitzbank' ? ' mit Sitzbank' : ''}`;
}
/** Spindart nachschlagen (unbekannte Art = Standard, damit nie etwas verschwindet) */
export function artVon(typen, id) { return typen.find(t => t.id === id) || { id, werte: STANDARD_WERTE }; }

/* ---------------------------------------------------------------------
   5. Stellfläche eines Elements
   --------------------------------------------------------------------- */
/** @param {{ x: number, y: number, rot: number }} el @param {{ breite: number, tiefe: number }} m */
export function stellflaeche(el, m) {
  const { u, v } = achsen(el.rot), o = { x: el.x, y: el.y }, hw = m.breite / 2;
  const at = (du, dv) => add(o, add(mul(u, du), mul(v, dv)));
  const ecken = [at(-hw, 0), at(hw, 0), at(hw, m.tiefe), at(-hw, m.tiefe)];
  return { ecken, mitte: at(0, m.tiefe / 2), u, v, hw, tiefe: m.tiefe, vorne: [at(-hw, m.tiefe), at(hw, m.tiefe)], at };
}
const flaecheVon = (el, typen) => stellflaeche(el, typMasse(artVon(typen, el.typ)));

/* ---------------------------------------------------------------------
   6. Fangen – Ergebnis enthält Hilfslinien für die Anzeige
   --------------------------------------------------------------------- */
/**
 * @param {{ raum: any, elemente: any[], typen: any[], geo?: any }} ctx  elemente = alle ANDEREN Elemente
 * @param {{ x: number, y: number, rot: number, typ: string }} kand  gewünschte Lage
 * @param {{ fang?: number, drehen?: boolean, raster?: number }} opt
 */
export function fangen(ctx, kand, opt = {}) {
  const T = opt.fang ?? 300, geo = ctx.geo || raumGeometrie(ctx.raum), m = typMasse(artVon(ctx.typen, kand.typ));
  const hw = m.breite / 2, drehen = opt.drehen !== false;
  let best = null;
  /* a) Wand: Rücken an die Wand, Front ins Rauminnere */
  for (const s of geo.wandflaechen) {
    if (s.bogen || s.laenge < m.breite * 0.5) continue;
    const rot = rotFuerFront(s.n), passend = gleicheRichtung(rot, kand.rot);
    if (!drehen && !passend) continue;
    // Maßgeblich ist die Mitte der Stellfläche: an der Wand läge sie eine halbe Tiefe vor der Wand.
    // Steht der Spind noch quer, reicht es, ihn mit der Seite an die Wand zu bringen.
    const c = stellflaeche(kand, m).mitte, rel = sub(c, s.a), dist = dot(rel, s.n), t = dot(rel, s.dir);
    if (s.innenwand && dist < 0) continue;      // die andere Seite der Zwischenwand ist zuständig
    const abw = Math.abs(dist - m.tiefe / 2), grenze = T + (passend ? 0 : Math.max(0, (m.breite - m.tiefe) / 2));
    // in Ecken gewinnt die Wand, zu der der Spind schon passt
    const d = abw + (passend ? 0 : 60);
    if (abw > grenze || t < -hw || t > s.laenge + hw) continue;
    const tt = s.laenge >= m.breite ? clamp(t, hw, s.laenge - hw) : s.laenge / 2;
    if (!best || d < best.d) best = { d, x: s.a.x + s.dir.x * tt, y: s.a.y + s.dir.y * tt, rot, linien: [{ art: 'wand', a: s.a, b: s.b }], wand: s.wand };
  }
  /** @type {any} */
  let res = best ? { x: best.x, y: best.y, rot: best.rot, linien: best.linien, wand: best.wand } : { x: kand.x, y: kand.y, rot: kand.rot, linien: [] };
  /* b) Nachbarn: Seite an Seite in gleicher Richtung, Rücken an Rücken in Gegenrichtung */
  let nb = null;
  for (const o of ctx.elemente) {
    const om = typMasse(artVon(ctx.typen, o.typ)), ow = om.breite / 2, ax = achsen(o.rot);
    const rel = sub(res, o), du = dot(rel, ax.u), dv = dot(rel, ax.v);
    if (gleicheRichtung(o.rot, res.rot)) {
      if (Math.abs(dv) > T) continue;
      for (const seite of [1, -1]) {
        const ziel = seite * (ow + hw), d = Math.abs(du - ziel);
        if (d <= T && (!nb || d + Math.abs(dv) * 0.5 < nb.d)) nb = { d: d + Math.abs(dv) * 0.5, x: o.x + ax.u.x * ziel, y: o.y + ax.u.y * ziel, rot: o.rot, mit: o.id };
      }
    } else if (gleicheRichtung(o.rot + 180, res.rot)) {
      if (Math.abs(dv) > T || Math.abs(du) > ow + hw) continue;
      // Rücken an Rücken: gleiche Rückenlinie, Enden bündig oder mittig
      const ziele = [0, ow - hw, hw - ow].map(z => ({ z, d: Math.abs(du - z) })).sort((a, b) => a.d - b.d);
      const z = ziele[0].d <= T ? ziele[0].z : du, d = Math.abs(dv) + Math.min(ziele[0].d, T);
      if (!nb || d < nb.d) nb = { d, x: o.x + ax.u.x * z, y: o.y + ax.u.y * z, rot: res.rot, mit: o.id, ruecken: true };
    }
  }
  if (nb) {
    // Liegt der Spind schon an der Wand, darf der Nachbar ihn nur entlang der Wand verschieben
    res = { ...res, x: nb.x, y: nb.y, rot: nb.rot, linien: [...res.linien, { art: nb.ruecken ? 'ruecken' : 'nachbar', mit: nb.mit }] };
  }
  /* c) Raster, wenn nichts gefangen hat */
  if (!best && !nb && opt.raster) { res.x = Math.round(res.x / opt.raster) * opt.raster; res.y = Math.round(res.y / opt.raster) * opt.raster; }
  return res;
}
/** Gruppe verschieben: Versatz des führenden Elements fangen, Drehung bleibt */
export function gruppeFangen(ctx, fuehrend, dx, dy, opt = {}) {
  const ziel = { ...fuehrend, x: fuehrend.x + dx, y: fuehrend.y + dy };
  const f = fangen(ctx, ziel, { ...opt, drehen: false });
  return { dx: f.x - fuehrend.x, dy: f.y - fuehrend.y, linien: f.linien };
}

/* ---------------------------------------------------------------------
   7. Reihen
   --------------------------------------------------------------------- */
/** Benachbarte Spinde gleicher Richtung, die Seite an Seite stehen, bilden eine Reihe (links → rechts) */
export function reihen(elemente, typen) {
  const info = elemente.map(e => ({ e, m: typMasse(artVon(typen, e.typ)) }));
  const eltern = info.map((_, i) => i);
  const wurzel = i => (eltern[i] === i ? i : (eltern[i] = wurzel(eltern[i])));
  for (let i = 0; i < info.length; i++) for (let j = i + 1; j < info.length; j++) {
    const a = info[i], b = info[j];
    if (!gleicheRichtung(a.e.rot, b.e.rot)) continue;
    const ax = achsen(a.e.rot), rel = sub(b.e, a.e);
    if (Math.abs(dot(rel, ax.v)) > EPS * 2) continue;
    if (Math.abs(Math.abs(dot(rel, ax.u)) - (a.m.breite + b.m.breite) / 2) <= EPS * 2) eltern[wurzel(i)] = wurzel(j);
  }
  const gruppen = new Map();
  info.forEach((x, i) => { const w = wurzel(i); if (!gruppen.has(w)) gruppen.set(w, []); gruppen.get(w).push(x); });
  return [...gruppen.values()].map(g => {
    const ax = achsen(g[0].e.rot), o = g[0].e;
    g.sort((a, b) => dot(sub(a.e, o), ax.u) - dot(sub(b.e, o), ax.u));
    const erst = g[0], letzt = g[g.length - 1];
    const start = add(erst.e, mul(ax.u, -erst.m.breite / 2)), ende = add(letzt.e, mul(ax.u, letzt.m.breite / 2));
    return { ids: g.map(x => x.e.id), rot: o.rot, start, ende, laenge: g.reduce((s, x) => s + x.m.breite, 0),
      abteile: g.reduce((s, x) => s + x.m.abteile, 0), tiefe: Math.max(...g.map(x => x.m.tiefe)), u: ax.u, v: ax.v };
  });
}
/** Nach einer Maßänderung: jede Reihe behält ihren Anfang und wird lückenlos neu gepackt.
    Reihen ergeben sich aus dem alten Stand (elemente + typenAlt); „nachher“ darf andere Spindarten je Element tragen. */
export function reihenNeuPacken(elemente, typenAlt, typenNeu, nachher = elemente) {
  const rs = reihen(elemente, typenAlt), neu = new Map(nachher.map(e => [e.id, { ...e }]));
  for (const r of rs) {
    let pos = 0;
    for (const id of r.ids) {
      const e = neu.get(id); if (!e) continue;
      const b = typMasse(artVon(typenNeu, e.typ)).breite;
      const p = add(r.start, mul(r.u, pos + b / 2)); e.x = Math.round(p.x * 10) / 10; e.y = Math.round(p.y * 10) / 10; pos += b;
    }
  }
  return nachher.map(e => neu.get(e.id));
}
/** Freie Abschnitte einer Wandfläche (ohne Türen und Durchgänge samt Zarge, ohne anstoßende Zwischenwände) */
export function freieAbschnitte(raum, wand, { abstandTuer = 100 } = {}) {
  const geo = raumGeometrie(raum), w = wandVon(geo, wand); if (!w || w.bogen) return [];
  const basis = typeof wand === 'number' ? wand : String(wand).split(':')[0];
  const sperren = (raum.oeffnungen || []).filter(o => o.wand === basis && o.art !== 'fenster')
    .map(o => [o.pos - o.breite / 2 - abstandTuer, o.pos + o.breite / 2 + abstandTuer]);
  for (const x of geo.innen) { if (x.id === basis) continue; const s = anstoss(w, x.poly); if (s && s[1] - s[0] > 1) sperren.push(s); }
  // Teile einer Zwischenwand, die außerhalb des Raums oder in der Außenwand liegen, gibt es nicht
  sperren.sort((a, b) => a[0] - b[0]);
  const out = []; let von = 0;
  for (const [a, b] of sperren) { if (a > von) out.push([von, Math.min(a, w.laenge)]); von = Math.max(von, b); }
  if (von < w.laenge) out.push([von, w.laenge]);
  return out.filter(([a, b]) => b - a > 0);
}
/**
 * Wand mit Spinden einer Art füllen. ausrichtung: 'start' | 'mitte' | 'ende'
 * @returns {any[]} neue Elemente (ohne die bestehenden)
 */
export function wandFuellen(raum, wandIndex, typ, typen, { ausrichtung = 'start', anzahl = Infinity, abstandEcke = 0 } = {}) {
  const geo = raumGeometrie(raum), w = wandVon(geo, wandIndex); if (!w || w.bogen) return [];
  const m = typMasse(artVon(typen, typ)), rot = rotFuerFront(w.n), out = [];
  // Innenecken: an einer Nachbarwand, die ins Rauminnere ragt, braucht der Spind Platz für die Tiefe der Nachbarreihe nicht – Abstand frei wählbar
  for (const [a0, b0] of freieAbschnitte(raum, wandIndex)) {
    const a = a0 + (a0 === 0 ? abstandEcke : 0), b = b0 - (b0 === w.laenge ? abstandEcke : 0);
    const passt = Math.min(anzahl - out.length, Math.floor((b - a + EPS) / m.breite)); if (passt <= 0) continue;
    const rest = b - a - passt * m.breite, off = ausrichtung === 'mitte' ? rest / 2 : ausrichtung === 'ende' ? rest : 0;
    for (let k = 0; k < passt; k++) {
      const t = a + off + m.breite * (k + 0.5), p = add(w.a, mul(w.dir, t));
      out.push({ id: neueId(), typ, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, rot });
    }
  }
  return out;
}
/** Alle Wandflächen, an denen sich Produkte aufreihen lassen (längste zuerst) */
export function aufstellWaende(raum) {
  const geo = raumGeometrie(raum);
  return [...geo.wande.filter(w => !w.bogen).map(w => ({ ref: w.i, laenge: w.laenge })), ...geo.innen.flatMap(w => w.seiten.map(s => ({ ref: s.wand, laenge: s.laenge })))].sort((a, b) => b.laenge - a.laenge);
}
/** Reihe ab einem Punkt in Richtung der Breite (frei im Raum) */
export function reiheAb(start, rot, typ, typen, anzahl) {
  const m = typMasse(artVon(typen, typ)), ax = achsen(rot);
  return Array.from({ length: anzahl }, (_, k) => { const p = add(start, mul(ax.u, m.breite * (k + 0.5))); return { id: neueId(), typ, x: p.x, y: p.y, rot }; });
}
/** Doppelreihe Rücken an Rücken (Insel), Mitte (x, y), Längsrichtung über rot */
export function doppelreihe(mitte, rot, typ, typen, anzahlJeSeite) {
  const m = typMasse(artVon(typen, typ)), ax = achsen(rot), L = m.breite * anzahlJeSeite;
  const a = add(mitte, mul(ax.u, -L / 2)), b = add(mitte, mul(ax.u, L / 2));
  // Seite 1 zeigt nach +v, Seite 2 (gedreht) nach −v; beide Rückseiten auf der Mittellinie
  return [...reiheAb(a, rot, typ, typen, anzahlJeSeite), ...reiheAb(b, norm(rot + 180), typ, typen, anzahlJeSeite)];
}
/** Wie viele Spinde/Abteile passen an diese Wand? (für den Breitenvergleich) */
export function kapazitaetWand(raum, wandIndex, werte) {
  const typen = [{ id: 'x', werte }], n = wandFuellen(raum, wandIndex, 'x', typen).length, m = spindMasse(werte);
  return { spinde: n, abteile: n * m.abteile };
}

/* ---------------------------------------------------------------------
   8. Prüfungen
   --------------------------------------------------------------------- */
/** Trennende-Achsen-Test für zwei konvexe Polygone (Berührung zählt nicht) */
export function ueberlappen(A, B, eps = EPS) {
  for (const poly of [A, B]) for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], ax = { x: q.y - p.y, y: p.x - q.x }, l = len(ax); if (!l) continue;
    const n = mul(ax, 1 / l);
    const pa = A.map(x => dot(x, n)), pb = B.map(x => dot(x, n));
    if (Math.max(...pa) <= Math.min(...pb) + eps || Math.max(...pb) <= Math.min(...pa) + eps) return false;
  }
  return true;
}
const pfeilerPoly = p => { const ax = achsen(p.rot || 0), c = { x: p.x, y: p.y }, b = p.b / 2, t = p.t / 2;
  return [[-b, -t], [b, -t], [b, t], [-b, t]].map(([du, dv]) => add(c, add(mul(ax.u, du), mul(ax.v, dv)))); };
function kreisTrifftPoly(c, r, poly) {
  if (imPolygon(c, poly)) return true;
  return poly.some((p, i) => abstandStrecke(c, p, poly[(i + 1) % poly.length]) < r - EPS);
}
/** Strahl von p in Richtung d: Abstand bis zum ersten Hindernis (Wand, Pfeiler, anderes Element) */
function strahl(p, d, hindernisse) {
  let best = Infinity;
  for (const h of hindernisse) {
    if (h.kreis) {
      const f = sub(p, h.c), b = dot(f, d), c = dot(f, f) - h.r * h.r, disk = b * b - c;
      if (disk >= 0) { const t = -b - Math.sqrt(disk); if (t > 0.5 && t < best) best = t; }
      continue;
    }
    const pts = h.poly, n = h.offen ? pts.length - 1 : pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], e = sub(b, a), den = d.x * e.y - d.y * e.x; if (Math.abs(den) < 1e-9) continue;
      const w = sub(a, p), t = (w.x * e.y - w.y * e.x) / den, s = (w.x * d.y - w.y * d.x) / den;
      if (t > 0.5 && s >= 0 && s <= 1 && t < best) best = t;
    }
  }
  return best;
}
/**
 * Alle Befunde einer Variante. schwere: 'fehler' (geht so nicht) | 'hinweis' (prüfen)
 * @returns {{ befunde: any[], gaenge: Map<string, { frei: number, a: any, b: any }> }}
 */
export function pruefen(raum, elemente, typen, { gang = STANDARD_GANG } = {}) {
  const geo = raumGeometrie(raum), befunde = [], gaenge = new Map();
  const fl = elemente.map(e => ({ e, m: typMasse(artVon(typen, e.typ)), f: flaecheVon(e, typen) }));
  const oeffnungen=oeffnungenGeometrie(raum,geo), objekte = (raum.objekte || []).map(o => ({ o, ecken: stellflaeche(o, { breite: o.b, tiefe: o.t }).ecken }));
  const tueren = oeffnungen.filter(o => o.art === 'tuer' || o.art === 'durchgang');
  fl.forEach(({ e, m, f }, i) => {
    // Wand / außerhalb
    const aussen = f.ecken.some(p => !imPolygon(p, geo.umriss) && geo.segmente.every(s => abstandStrecke(p, s.a, s.b) > EPS));
    const wandSchnitt = geo.segmente.some(s => ueberlappen(f.ecken, [s.a, s.b], EPS)) || geo.innen.some(w => ueberlappen(f.ecken, w.poly, EPS));
    if (aussen || wandSchnitt) befunde.push({ art: 'wand', schwere: 'fehler', ids: [e.id], text: 'Steht in der Wand oder außerhalb des Raums.' });
    for (const p of raum.pfeiler || []) {
      const trifft = p.form === 'rund' ? kreisTrifftPoly(p, p.b / 2, f.ecken) : ueberlappen(f.ecken, pfeilerPoly(p));
      if (trifft) befunde.push({ art: 'pfeiler', schwere: 'fehler', ids: [e.id], text: 'Stößt an einen Pfeiler.' });
    }
    for (const o of objekte) {
      if (!ueberlappen(f.ecken, o.ecken)) continue;
      const name = einbau(o.o.art).name;
      befunde.push({ art: 'objekt', schwere: einbau(o.o.art).weich ? 'hinweis' : 'fehler', ids: [e.id], text: einbau(o.o.art).weich ? `Steht vor „${o.o.name || name}“. Zugang prüfen.` : `Steht auf „${o.o.name || name}“.` });
    }
    for (const t of tueren) if (freiflaechen(t).some(sw => ueberlappen(f.ecken, sw))) befunde.push({ art: 'tuer', schwere: 'fehler', ids: [e.id], text: t.art === 'durchgang' ? 'Versperrt einen Durchgang.' : tuerTyp(t) === 'tor' ? 'Versperrt ein Tor.' : 'Versperrt eine Tür.' });
    for(const fens of oeffnungen.filter(o=>o.art==='fenster')){const sill=fens.bruestung??900;if(m.hoehe>sill && (fens.innen ? [1,-1] : [1]).some(sd=>{const b=sd>0?fens.bis:-fens.von,n=mul(fens.n,sd);return ueberlappen(f.ecken,[add(fens.a,mul(n,b)),add(fens.b,mul(n,b)),add(fens.b,mul(n,b+100)),add(fens.a,mul(n,b+100))]);}))befunde.push({art:'fenster',schwere:'hinweis',ids:[e.id],text:'Steht vor einem Fenster. Öffnung und Zugang zum Fenster prüfen.'});}
    if (m.hoehe > (raum.hoehe || 3000)) befunde.push({ art: 'hoehe', schwere: 'fehler', ids: [e.id], text: `Höher als der Raum (${m.hoehe} mm).` });
    for (let j = i + 1; j < fl.length; j++) if (ueberlappen(f.ecken, fl[j].f.ecken)) befunde.push({ art: 'kollision', schwere: 'fehler', ids: [e.id, fl[j].e.id], text: 'Zwei Produkte überschneiden sich.' });
  });
  // Freier Gang vor der Front: drei Strahlen je Element, kürzester zählt
  const hind = [{ poly: geo.umriss }, ...(raum.pfeiler || []).map(p => p.form === 'rund' ? { kreis: true, c: p, r: p.b / 2 } : { poly: pfeilerPoly(p) }),
    ...geo.innen.map(w => ({ poly: w.poly })), ...objekte.filter(x => !einbau(x.o.art).flach).map(x => ({ poly: x.ecken }))];
  fl.forEach(({ e, f }) => {
    const andere = [...hind, ...fl.filter(x => x.e.id !== e.id).map(x => ({ poly: x.f.ecken }))];
    let frei = Infinity, beiA = null;
    for (const k of [0.15, 0.5, 0.85]) {
      const p = add(f.vorne[0], mul(sub(f.vorne[1], f.vorne[0]), k)), t = strahl(p, f.v, andere);
      if (t < frei) { frei = t; beiA = p; }
    }
    if (Number.isFinite(frei)) {
      gaenge.set(e.id, { frei, a: beiA, b: add(beiA, mul(f.v, frei)) });
      if (frei < gang - EPS) befunde.push({ art: 'gang', schwere: frei < 600 ? 'fehler' : 'hinweis', ids: [e.id], frei, text: `Vor der Front nur ${(frei / 1000).toFixed(2).replace('.', ',')} m frei (empfohlen ${(gang / 1000).toFixed(2).replace('.', ',')} m).` });
    }
  });
  return { befunde, gaenge };
}

/* ---------------------------------------------------------------------
   9. Zusammenfassung
   --------------------------------------------------------------------- */
/** Stückliste je Spindart und Summen */
export function zusammenfassung(elemente, typen) {
  const je = typen.map((t, i) => {
    const m = typMasse(t), anzahl = elemente.filter(e => e.typ === t.id).length;
    return { id: t.id, kenn: KENNBUCHSTABEN[i] || String(i + 1), name: typName(t), produktId: t.produktId || 'spind', bereich: t.bereich || 'betrieb', werte: t.werte, masse: m, anzahl, abteile: anzahl * m.abteile };
  });
  return { je, spinde: elemente.length, abteile: je.reduce((s, x) => s + x.abteile, 0), laenge: elemente.reduce((s, e) => s + typMasse(artVon(typen, e.typ)).breite, 0) };
}
/** Abteilnummern: Reihen von oben links nach unten rechts, in jeder Reihe von links nach rechts (von vorn gesehen) */
export function nummerierung(elemente, typen) {
  const rs = reihen(elemente, typen).sort((a, b) => (Math.round(Math.min(a.start.y, a.ende.y) / 500) - Math.round(Math.min(b.start.y, b.ende.y) / 500)) || (Math.min(a.start.x, a.ende.x) - Math.min(b.start.x, b.ende.x)));
  const byId = new Map(elemente.map(e => [e.id, e])), out = new Map(); let n = 1;
  for (const r of rs) {
    // Wer vor der Reihe steht, hat u zur rechten Hand: Nr. 1 steht von vorn gesehen links
    for (const id of r.ids) { const k = typMasse(artVon(typen, byId.get(id).typ)).abteile; if (k > 0) out.set(id, [n, n + k - 1]); n += k; }
  }
  return out;
}
/** Kennbuchstabe einer Spindart */
export const kennVon = (typen, id) => KENNBUCHSTABEN[Math.max(0, typen.findIndex(t => t.id === id))] || '?';
