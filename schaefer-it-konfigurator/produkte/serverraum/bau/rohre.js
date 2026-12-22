/* =====================================================================
   Kaltwasser und Kältemittel im Serverraum: Leitungen je Reihe, Hauptleitung zur Wand, Anschluss je SideCooler
   ---------------------------------------------------------------------
   Zwei Ebenen: Ebene 1 trägt die Leitungen längs der Reihen und die Hauptleitung, Ebene 2 die Abzweige zu den Kühlern und die Stellen, an denen der Rücklauf
   den Vorlauf kreuzt. Mit Doppelboden liegt Ebene 1 auf dem Rohboden und Ebene 2 darüber; ohne Doppelboden hängt Ebene 1 unter der Decke und Ebene 2 darunter.
   Je Kühler wie im Handbuch SideCooler CW (S. 26) und im Anschluss-Set (Cooling-Katalog S. 41): Kugelhahn, Strangregulierventil, zwei Schläuche 1 1/2".
   DX: je Kühler ein eigenes Kupferpaar (Flüssigkeit und Gas, Cooling-Katalog S. 49) zum Außengerät.
   netz(plan, w) → reine Lage (auch für die Stützen des Doppelbodens), leitungen(b, ziel, plan, w) baut sie.
   Koordinaten: Raum in x und z, y = Höhe über dem fertigen Boden.
   ===================================================================== */
import { mass } from './masse.js';
import { masse } from './is1.js';
import { STICH, kuehlerDaten, rohrFuer } from './auslegung.js';
import { ecken, imRaum, masseReihe, platzVor } from './raumplan.js';
const I = n => mass('is1', n), PLATTE = 600, DAEMM = 'gummi:#1E2022', VL = 'kunststoff:#1F7FD0', RL = 'kunststoff:#D2452F', ABSTAND = 30;
const CU = { 25: [12, 28] };

/** Mitte einer Bodenplatte, die der gewünschten Lage am nächsten kommt und zwischen lo und hi liegt; sonst die gewünschte Lage */
const mitteFeld = (soll, lo, hi, raum) => { const n = Math.round(raum / PLATTE); let best = null; for (let i = 0; i < n; i++) { const c = -raum / 2 + (i + 0.5) * PLATTE; if (c >= lo && c <= hi && (best === null || Math.abs(c - soll) < Math.abs(best - soll))) best = c; } return best ?? Math.min(hi, Math.max(lo, soll)); };

/** Freie Höhen zwischen den Riegeln des Sockelgestells (über dem Rohboden) und die nächste, in der ein Schlauch Platz hat */
const FENSTER = { 200: [[65, 160]], 300: [[65, 260]], 400: [[65, 160], [240, 360]], 500: [[65, 260], [340, 460]], 600: [[65, 260], [340, 560]] };
const fenster = (hb, y) => { for (const [u, o] of FENSTER[hb] || []) if (y <= o - 28) return Math.max(y, u + 28); return y; };
/** Lage aller Leitungen. Rückgabe null ohne Kühler, sonst { art, y1, y2, r, linien: [{ laengs, c, kuehler: [{ x, z, dir }], rohr, von, bis }], kreuz } */
export function netz(plan, w) {
  const dx = w.kuehlerart === 'dx', hb = Number(w.doppelboden), RB = Number(w.raumbreite), RT = Number(w.raumtiefe), m = masse({ B: 300, H: Number(w.hoehe), T: Number(w.tiefe) }), q = kuehlerDaten(w).m3h, port = hb ? 14 : I('fuss') + m.A + I('dach') + 62, rz = -m.F / 2 + 150, T2 = Number(w.tiefe) / 2;
  const zahl = plan.reduce((n, r) => n + r.plaetze.filter(p => p === 'K').length, 0); if (!zahl) return null;
  const haupt = dx ? null : rohrFuer(zahl * q), linien = [];
  plan.forEach((r, i) => { const n = r.plaetze.filter(p => p === 'K').length; if (!n) return; const band = dx ? n * 70 : 2 * rohrFuer(n * q).aussen + ABSTAND, e = ecken(r, w), laengs = r.r % 2 ? 'z' : 'x', k = laengs === 'x' ? 1 : 0, { mm, was } = platzVor(plan, i, w, false), dir = [-1, -1, 1, 1][r.r], kante = [e.z0, e.x0, e.z1, e.x1][r.r], raum = k ? RT : RB, nah = band / 2 + 170, weit = Math.max(nah, mm - (was === 'Wand' ? band / 2 + 25 : 150)), geteilt = typeof was === 'number' && plan[was].plaetze.includes('K') && platzVor(plan, was, w, false).was === i, soll = geteilt ? mm / 2 : Math.min(weit, nah + 120), [lo, hi] = dir > 0 ? [kante + nah, kante + weit] : [kante - weit, kante - nah], c = geteilt ? kante + dir * mm / 2 : hb ? mitteFeld(kante + dir * soll, lo, hi, raum) : kante + dir * soll;
    const { orte } = masseReihe(r, w), kuehler = r.plaetze.flatMap((p, j) => { if (p !== 'K') return []; const [x, z] = imRaum(r, orte[j], rz), [xv] = [imRaum(r, orte[j] - 48, rz), 0]; return [{ x, z, ab: laengs === 'x' ? x : z, port: laengs === 'x' ? z : x, vl: Math.sign((laengs === 'x' ? xv[0] - x : xv[1] - z) || 1), dir }]; });
    const da = linien.find(l => l.laengs === laengs && Math.abs(l.c - c) < 40); if (da) { da.kuehler.push(...kuehler); da.a = Math.min(da.a, k ? e.x0 : e.z0); da.e = Math.max(da.e, k ? e.x1 : e.z1); } else linien.push({ laengs, c, kuehler, a: k ? e.x0 : e.z0, e: k ? e.x1 : e.z1, kante: dir > 0 ? kante : kante }); });
  for (const l of linien) { l.rohr = dx ? null : rohrFuer(l.kuehler.length * q); l.kuehler.sort((p, o) => p.ab - o.ab); }
  // Ebenen: Vorlauf und Rücklauf nebeneinander, Dämmung mitgerechnet
  // Ebene 2 führt unter den Racks zwischen den Riegeln des Sockelgestells hindurch. Kältemittel: Gas- und Flüssigkeitsleitung liegen übereinander, dafür 86 mm Abstand der Ebenen
  const D1 = dx ? 40 : haupt.aussen, D2 = dx ? 40 : Math.max(STICH.aussen, ...linien.map(l => l.rohr.aussen)), y2 = hb ? -hb + fenster(hb, dx ? (hb > 200 ? 170 : 118) : 60 + D1 + 20 + D2 / 2) : port + 170 + D2 / 2, y1 = hb ? -hb + (dx ? (hb > 200 ? 80 : 32) : 60 + D1 / 2) : dx ? y2 + 90 : port + 170 + D2 + 20 + D1 / 2;
  // Hauptleitung quer am Kopf der Reihen, getrennt für Reihen längs und quer im Raum
  const kreuz = []; for (const L of ['x', 'z']) { const l = linien.filter(o => o.laengs === L).sort((p, o) => p.c - o.c); if (!l.length) continue; const gr = L === 'x' ? RB : RT, qr = L === 'x' ? RT : RB, n = l.reduce((s, o) => s + o.kuehler.length, 0), rohr = dx ? null : rohrFuer(n * q), band = dx ? n * 70 : 2 * rohr.aussen + ABSTAND, e = Math.max(...l.map(o => o.e)), a = Math.min(...l.map(o => o.a)), platz = { '-1': a + gr / 2, 1: gr / 2 - e }, tuer = /T\.1\./.test(w.objekte || '') ? 1 : -1, s = platz['-1'] >= band + 80 && (tuer > 0 || platz['1'] < band + 80) ? -1 : 1, rand = s < 0 ? a : e, lo = rand + s * (band / 2 + 40), hi = s * (gr / 2 - band / 2 - 25), c = hb ? mitteFeld((lo + hi) / 2, Math.min(lo, hi), Math.max(lo, hi), gr) : (lo + hi) / 2, ziel = Math.abs(l[0].c + qr / 2) <= Math.abs(qr / 2 - l.at(-1).c) ? -qr / 2 : qr / 2;
    kreuz.push({ laengs: L, linien: l, s, c, ziel, rohr, band, n }); }
  return { art: dx ? 'dx' : 'wasser', hb, y1, y2, port, linien, kreuz, haupt, q };
}
/** Grundflächen der Leitungen auf Ebene 1 und 2 im Raum: [x0, x1, z0, z1], damit Stützen ausweichen */
export function rohrFlaechen(n) {
  if (!n) return []; const aus = [], f = (L, c, halb, a, e) => aus.push(L === 'x' ? [Math.min(a, e), Math.max(a, e), c - halb, c + halb] : [c - halb, c + halb, Math.min(a, e), Math.max(a, e)]);
  for (const k of n.kreuz) { const quer = k.laengs === 'x' ? 'z' : 'x', c = k.linien.map(l => l.c); f(quer, k.c, k.band / 2, Math.min(k.ziel, ...c), Math.max(k.ziel, ...c)); for (const l of k.linien) { const halb = l.rohr ? l.rohr.aussen + ABSTAND / 2 : l.kuehler.length * 35, ab = l.kuehler.map(q => q.ab); f(k.laengs, l.c, halb, Math.min(k.c, ...ab), Math.max(k.c, ...ab)); for (const q of l.kuehler) f(quer, q.ab + (n.art !== 'dx' && q.dir !== l.kuehler[0].dir ? 96 : 0), n.art === 'dx' ? 45 : (q.dir !== l.kuehler[0].dir ? 144 : 48) + STICH.aussen / 2, l.c, q.port); } } return aus;
}

/* ---------- Bauteile ---------- */
const ring = (b, g, farbe, p, achse, d, l = 26) => b.zylinder('Kennring', farbe, d + 3, l, p.map((v, i) => v - (i === { x: 0, y: 1, z: 2 }[achse] ? l / 2 : 0)), achse, { in: g, still: true });
/** Kugelhahn mit Hebel, Achse waagerecht: Mitte p, Richtung achse ('x' | 'z') */
function kugelhahn(b, g, p, achse, farbe, d = 48) { const q = achse === 'x' ? [1, 0, 0] : [0, 0, 1], um = a => p.map((v, i) => v + q[i] * a); b.zylinder('Kugelhahn', 'messing', d + 16, 64, um(-32), achse, { in: g }); for (const s of [-46, 30]) b.zylinder('Verschraubung', 'messing', d + 10, 16, um(s), achse, { in: g, still: true }); b.zylinder('Spindel', 'edelstahl', 14, 30, [p[0], p[1] + d / 2 + 4, p[2]], 'y', { in: g, still: true }); const y = p[1] + d / 2 + 30; b.kasten('Hebel', farbe, p[0] - (achse === 'x' ? 14 : 9), p[0] + (achse === 'x' ? 96 : 9), y, y + 7, p[2] - (achse === 'x' ? 9 : 14), p[2] + (achse === 'x' ? 9 : 96), { r: 3, in: g }); }
/** Strangregulierventil: Schrägsitzgehäuse mit Handrad und zwei Messnippeln */
function regulierventil(b, g, p, achse, farbe, d = 48) { const q = achse === 'x' ? [1, 0, 0] : [0, 0, 1], um = a => p.map((v, i) => v + q[i] * a); b.zylinder('Strangregulierventil', 'messing', d + 14, 90, um(-45), achse, { in: g }); for (const s of [-60, 44]) b.zylinder('Verschraubung', 'messing', d + 10, 16, um(s), achse, { in: g, still: true }); b.dreh('Handrad', farbe, [[26, 20], [58, 26], [50, 6]], [p[0], p[1] + d / 2 + 2, p[2]], 'y', { in: g }); for (const s of [-24, 24]) { const c = um(s); b.zylinder('Messnippel', 'messing', 9, 26, [c[0], c[1] + d / 2, c[2]], 'y', { in: g, still: true }); } }
/** Absperrklappe zwischen zwei Flanschen mit seitlichem Handhebel, vor der Wand; Achse 'x' | 'z', aussen = Seite des Hebels */
function klappe(b, g, p, achse, rohr, farbe, aussen) { const q = achse === 'x' ? [1, 0, 0] : [0, 0, 1], um = a => p.map((v, i) => v + q[i] * a), D = rohr.da + 84; for (const s of [-46, 28]) b.zylinder('Flansch', 'stahl', D, 18, um(s), achse, { in: g }); b.zylinder('Absperrklappe', 'guss:#2C6FA8', D - 26, 56, um(-28), achse, { in: g }); const w = achse === 'x' ? 2 : 0, seite = D / 2 - 14, von = p.map((v, i) => v + (i === w ? (aussen > 0 ? seite : -seite - 46) : 0)); b.zylinder('Klappenwelle', 'edelstahl', 20, 46, von, w ? 'z' : 'x', { in: g, still: true }); const h0 = p[w] + aussen * (seite + 40), [m0, m1] = [h0, h0 + aussen * 9].sort((c, d) => c - d), k = p[1] + 11; b.kasten('Klappenhebel', farbe, ...(w ? [p[0] - 11, p[0] + 11, k - 160, k, m0, m1] : [m0, m1, k - 160, k, p[2] - 11, p[2] + 11]), { r: 4, in: g }); }
/** Bauschutz- und Futterrohr mit Dichteinsatz in der Wand */
const wandfutter = (b, g, p, achse, d) => { b.zylinder('Ringraumdichtung', 'gummi', d + 14, 14, p, achse, { in: g }); b.zylinder('Rosette', 'edelstahl', d + 26, 5, p, achse, { innen: d + 14, in: g }); };
/** Rohrschelle: im Boden auf Stützfuß, sonst an Gewindestangen von der Decke */
function halter(b, g, { x, y, z, laengs, breite, d, decke, hb }) { const h = breite / 2 + 40, [ax, az] = laengs === 'x' ? [20, h] : [h, 20]; if (hb) { const yo = y - d / 2; b.kasten('Montageschiene', 'zink', x - ax, x + ax, yo - 22, yo, z - az, z + az, { in: g, still: true }); for (const s of [-1, 1]) b.kasten('Schienenfuß', 'zink', x + (laengs === 'x' ? 0 : s * (h - 20)) - 18, x + (laengs === 'x' ? 0 : s * (h - 20)) + 18, -hb, yo - 22, z + (laengs === 'x' ? s * (h - 20) : 0) - 18, z + (laengs === 'x' ? s * (h - 20) : 0) + 18, { in: g, still: true }); }
  else { const yo = y - d / 2; b.kasten('Montageschiene', 'zink', x - ax, x + ax, yo - 30, yo, z - az, z + az, { in: g, still: true }); for (const s of [-1, 1]) b.zylinder('Gewindestange', 'zink', 10, decke - yo + 30, [x + (laengs === 'x' ? 0 : s * (h - 8)), yo - 30, z + (laengs === 'x' ? s * (h - 8) : 0)], 'y', { in: g, still: true }); } }

/** Alle Leitungen bauen. ziel liegt auf dem fertigen Boden (y = 0) */
export function leitungen(b, ziel, plan, w, n = netz(plan, w)) {
  if (!n) return null; const g = b.gruppe(n.art === 'dx' ? 'Kältemittelleitungen' : 'Kaltwasserleitungen', [0, 0, 0], { in: ziel }), decke = Number(w.raumhoehe); g.beiwerk = true;
  const P = (L, a, c, y) => (L === 'x' ? [a, y, c] : [c, y, a]), quer = L => (L === 'x' ? 'z' : 'x'), rohr = (name, d, p, ecke) => b.rohr(name, DAEMM, d, p, { ecke, in: g, still: true });
  for (const k of n.kreuz) (n.art === 'dx' ? kupfer : wasser)(k);

  function wasser(k) {
    const { laengs: L, s, linien } = k, Q = quer(L), D = k.rohr.aussen, halb = (D + ABSTAND) / 2, cs = linien.map(l => l.c), nahe = Math.sign(k.ziel); // Vorlauf liegt zur Reihe hin, Rücklauf außen
    const cV = k.c - s * halb, cR = k.c + s * halb;
    [[cV, VL, 'Vorlauf', 1], [cR, RL, 'Rücklauf', -1]].forEach(([c, farbe, name, v]) => {
      // Lage der Reihenleitung zu diesem Strang: Vorlauf auf der Seite zur Reihe
      const zu = l => { const d = (l.rohr.aussen + ABSTAND) / 2, r = l.kuehler[0].dir; return l.c - r * v * d; };
      const start = zu(linien[k.ziel < 0 ? linien.length - 1 : 0]);
      rohr(`${name} Hauptleitung`, D, [P(Q, start, c, n.y1), P(Q, k.ziel - nahe * 2, c, n.y1)], D);
      for (const l of linien) { const lc = zu(l), d = l.rohr.aussen, abs = l.kuehler.map(q => q.ab), ende = (s < 0 ? Math.max(...abs) : Math.min(...abs)) - s * 130, kreuzt = v < 0; // Rücklauf überquert den Vorlauf auf Ebene 2
        const vor = cV + -s * (D / 2 + d / 2 + 60); rohr(`${name} Reihe`, d, kreuzt ? [P(L, ende, lc, n.y1), P(L, vor - s * d * 0.6, lc, n.y1), P(L, vor - s * 0.1, lc, n.y2), P(L, c, lc, n.y2), P(L, c, lc, n.y1)] : [P(L, ende, lc, n.y1), P(L, c, lc, n.y1)], d * 0.75);
        b.zylinder('Endkappe', DAEMM, d, 8, P(L, Math.min(ende, ende - s * 8), lc, n.y1), L, { in: g, still: true });
        for (const q of l.kuehler) abzweig(L, q, lc, farbe, name, v, q.dir !== l.kuehler[0].dir ? 192 : 0); const lang = Math.abs(ende - c), an = Math.max(1, Math.round(lang / 1500)); for (let i = 0; i < an; i++) { const a = ende + (c - ende) * (i + 0.5) / an; if (Math.abs(a - c) < D + 80) continue; ring(b, g, farbe, P(L, a + 60 * v, lc, n.y1), L, d); if (v > 0) { const [x, y, z] = P(L, a, l.c, n.y1); if (!l.kuehler.some(q => Math.abs(q.ab - a) < 130)) halter(b, g, { x, y, z, laengs: L, breite: 2 * d + ABSTAND, d, decke, hb: n.hb }); } } }
      // Absperrklappe und Wanddurchführung
      const av = k.ziel - nahe * 260; klappe(b, g, P(Q, av, c, n.y1), Q, k.rohr, farbe, -s * v); ring(b, g, farbe, P(Q, av - nahe * 130, c, n.y1), Q, D, 40); wandfutter(b, g, P(Q, k.ziel - (nahe > 0 ? 14 : 0), c, n.y1), Q, D); });
    const l0 = Math.min(...cs, k.ziel), l1 = Math.max(...cs, k.ziel), an = Math.max(1, Math.round((l1 - l0) / 1600)); for (let i = 0; i < an; i++) { const a = l0 + (l1 - l0) * (i + 0.5) / an; if (cs.some(c => Math.abs(c - a) < 260) || Math.abs(a - k.ziel) < 420) continue; const [x, y, z] = P(Q, a, k.c, n.y1); halter(b, g, { x, y, z, laengs: Q, breite: 2 * D + ABSTAND, d: D, decke, hb: n.hb }); }
  }
  /** Abzweig auf Ebene 2, Armatur, dann Schlauch zum Anschluss des Kühlers */
  // versatz: stehen Kühler von zwei Seiten an derselben Leitung, laufen die Abzweige der zweiten Reihe daneben und knicken erst kurz vor der Armatur zum Anschluss
  function abzweig(L, q, lc, farbe, name, v, versatz = 0) {
    const Q = quer(L), a = q.ab + q.vl * v * 48, d = STICH.aussen, r = -q.dir, rand = q.port - r * 235, arm = rand - r * 75, yp = n.port, unten = n.hb ? 1 : -1, knick = arm - r * (q.vl * v > 0 ? 190 : 290), W = (c, y) => P(L, a, c, y); // r = Richtung von der Leitung zum Kühler
    b.rohr(`${name} Abzweig`, DAEMM, d, versatz ? [P(L, a + versatz, lc, n.y1), P(L, a + versatz, lc, n.y2), P(L, a + versatz, knick, n.y2), W(knick, n.y2), W(arm - r * 60, n.y2)] : [W(lc, n.y1), W(lc, n.y2), W(arm - r * 60, n.y2)], { ecke: 62, in: g, still: true }); const p = W(arm, n.y2); if (v > 0) kugelhahn(b, g, p, Q, farbe); else regulierventil(b, g, p, Q, farbe); ring(b, g, farbe, W(arm - r * 86, n.y2), Q, d, 20);
    b.rohr(`Anschlussschlauch ${name}`, 'edelstahl', 52, [W(arm + r * 58, n.y2), W(q.port, n.y2), W(q.port, yp - unten * 22)], { ecke: 105, in: g, still: true }); b.zylinder('Überwurfmutter', 'messing', 66, 26, [W(q.port, 0)[0], n.hb ? yp - 24 : yp - 2, W(q.port, 0)[2]], 'y', { in: g, still: true }); void q.z;
  }
  function kupfer(k) {
    const { laengs: L, s, linien, n: zahl } = k, Q = quer(L), nahe = Math.sign(k.ziel), folge = k.ziel < 0 ? [...linien].reverse() : linien; let spur = 0; const [df, dg] = CU[25], tl = df + 18, tg = dg + 26;
    for (const l of folge) { const m = l.kuehler.length, sort = [...l.kuehler].sort((p, o) => (p.ab - o.ab) * s); // der Kühler am fernen Ende bekommt die äußere Spur
      sort.forEach((q, i) => { const lc = l.c - nahe * ((m - 1) / 2 - i) * 70, c = k.c + s * ((zahl - 1) / 2 - spur++) * 70, unten = n.hb ? 1 : -1;
        const seite = x => q.ab + q.vl * (x < 0 ? 1 : -1) * 48, fern = Math.abs(seite(-48) - c) > Math.abs(seite(48) - c); // wer weiter weg liegt, läuft unten, sonst stößt er an den Bogen der anderen Leitung
        for (const [name, d, x, dy, farbe] of [['Flüssigkeitsleitung', tl, -48, fern ? (tl - tg) / 2 : tg / 2 + tl / 2, 'gummi:#E8E9EA'], ['Gasleitung', tg, 48, fern ? tl + 2 : 0, DAEMM]]) { const a = q.ab + q.vl * (x < 0 ? 1 : -1) * 48, y1 = n.y1 + dy * unten, y2 = n.y2 + (x < 0 ? 10 * unten : 0); b.rohr(name, farbe, d, [P(L, a, q.port, n.port - unten * 6), P(L, a, q.port, y2), P(L, a, lc, y2), P(L, a, lc, y1), P(L, c, lc, y1), P(Q, k.ziel - nahe * 2, c, y1)], { ecke: 60, in: g, still: true }); } }); }
    const breite = zahl * 70 + 30, p = P(Q, k.ziel - (nahe > 0 ? 16 : 0), k.c, n.y1 + (n.hb ? 12 : -12)); b.kasten('Wanddurchführung', 'gummi', p[0] - (Q === 'z' ? breite / 2 : 0), p[0] + (Q === 'z' ? breite / 2 : 16), p[1] - 50, p[1] + 56, p[2] - (Q === 'z' ? 0 : breite / 2), p[2] + (Q === 'z' ? 16 : breite / 2), { r: 4, achse: Q, in: g });
  }
  return n;
}
