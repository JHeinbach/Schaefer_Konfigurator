/* =====================================================================
   Raumplaner – aus der KI-Erkennung eines Grundrisses wird ein maßhaltiger Raum
   ---------------------------------------------------------------------
   Die KI liefert Lagen in 0–1000 (x nach rechts, y nach unten) und abgelesene Maße. Hier wird daraus gerechnet, nicht geraten:
   Maßstab aus allen Maßangaben, Schräglage ausgleichen, Wände rechtwinklig und fluchtend ausrichten, Wandenden anschließen
   und die abgelesenen Maße als Bedingungen einsetzen (kleinste Quadrate je Achse). Läuft in Browser und Tests.
   Inhalt
     1. Hilfen, erkennungBereinigen() (Grenzen für alles, was von der KI kommt; auch der Server nutzt das)
     2. Maßstab  3. Schräglage  4. Wände ausrichten (Linien bündeln, Enden anschließen, Maße einsetzen)
     5. Öffnungen ihren Wänden zuordnen  6. Pfeiler, Einbauten, Raumnamen
     7. raumAusErkennung(): alles zusammen; Ergebnis Raum, Bildlage, Bericht
   ===================================================================== */
import { raumGeometrie, oeffnungenGeometrie, imPolygon, abstandStrecke, rotFuerFront, TUERARTEN } from './raumplan.js';
import { raeumeErkennen } from './raum-raeume.js';
import { EINBAUTEN } from './raum-einbauten.js';

/* 1. Hilfen */
const zahl = v => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const median = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const koord = v => { const n = zahl(v); return n === null ? null : Math.max(-20, Math.min(1020, n)); };
const mm = (v, lo, hi) => { const n = zahl(v); return n !== null && n >= lo && n <= hi ? n : null; };
const liste = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const strecke = o => { const x1 = koord(o?.x1), y1 = koord(o?.y1), x2 = koord(o?.x2), y2 = koord(o?.y2); return x1 === null || y1 === null || x2 === null || y2 === null ? null : { x1, y1, x2, y2 }; };
export const OEFFNUNGSARTEN = ['tuer', 'doppeltuer', 'schiebetuer', 'tor', 'fenster', 'durchgang'];
export const WANDARTEN = ['wand', 'leicht', 'glas', 'halbhoch'];
/** Antwort der KI auf den vereinbarten Umfang zurechtstutzen; wirft nie */
export function erkennungBereinigen(d) {
  const o = d && typeof d === 'object' ? d : {};
  const punkte = liste(o.aussenkontur, 120).flatMap(p => { const x = koord(p?.x), y = koord(p?.y); return x === null || y === null ? [] : [{ x, y }]; });
  return {
    erkannt: o.erkannt !== false && punkte.length >= 3, aussenkontur: punkte,
    aussenwand_mm: mm(o.aussenwand_mm, 50, 1000), raumhoehe_mm: mm(o.raumhoehe_mm, 2000, 10000),
    innenwaende: liste(o.innenwaende, 160).flatMap(w => { const s = strecke(w); return s ? [{ ...s, dicke_mm: mm(w.dicke_mm, 40, 800), art: WANDARTEN.includes(w.art) ? w.art : 'wand' }] : []; }),
    oeffnungen: liste(o.oeffnungen, 160).flatMap(w => { const s = strecke(w); return s ? [{ ...s, art: OEFFNUNGSARTEN.includes(w.art) ? w.art : 'tuer', breite_mm: mm(w.breite_mm, 300, 20000), hoehe_mm: mm(w.hoehe_mm, 300, 9000), bruestung_mm: mm(w.bruestung_mm, 0, 5000),
      band_x: koord(w.band_x), band_y: koord(w.band_y), schwenk_x: koord(w.schwenk_x), schwenk_y: koord(w.schwenk_y) }] : []; }),
    pfeiler: liste(o.pfeiler, 100).flatMap(w => { const s = strecke(w); return s ? [{ ...s, rund: !!w.rund }] : []; }),
    einbauten: liste(o.einbauten, 100).flatMap(w => { const s = strecke(w); return s && EINBAUTEN[w.art] ? [{ ...s, art: w.art }] : []; }),
    raeume: liste(o.raeume, 60).flatMap(w => { const x = koord(w?.x), y = koord(w?.y); return x === null || y === null ? [] : [{ name: text(w?.name, 60), x, y, flaeche_m2: mm(w?.flaeche_m2, 0.3, 20000) }]; }),
    masse: liste(o.masse, 200).flatMap(w => { const s = strecke(w), m = mm(w?.mm, 100, 500000); return s && m ? [{ ...s, mm: m }] : []; }),
    hinweise: liste(o.hinweise, 12).map(h => text(h, 240)).filter(Boolean),
  };
}

/* 2. Maßstab (mm je Bildpunkt) */
function massstab(e, P, fest) {
  if (fest > 0) return { s: fest, quelle: 'vorgabe', sicher: 1 };
  const m = e.masse.map(x => ({ L: len(P(x.x1, x.y1), P(x.x2, x.y2)), mm: x.mm })).filter(x => x.L > 12).map(x => ({ ...x, f: x.mm / x.L }));
  if (m.length) {
    // gewichteter Median: lange Maße zählen mehr; Ausreißer (falsch gelesene Zahl) fallen heraus
    const sort = [...m].sort((a, b) => a.f - b.f), summe = sort.reduce((s, x) => s + x.L, 0);
    let lauf = 0, mitte = sort[0].f; for (const x of sort) { lauf += x.L; if (lauf >= summe / 2) { mitte = x.f; break; } }
    const gut = m.filter(x => Math.abs(x.f / mitte - 1) < 0.06);
    const s = gut.reduce((a, x) => a + x.mm, 0) / gut.reduce((a, x) => a + x.L, 0);
    return { s, quelle: 'masse', sicher: gut.length / m.length, anzahl: gut.length };
  }
  return null;
}
function massstabErsatz(e, P, roh) {
  // ohne Maßketten: angegebene Raumflächen, sonst übliche Türbreite, sonst grob
  const mitFlaeche = e.raeume.filter(r => r.flaeche_m2);
  if (mitFlaeche.length) {
    const raeume = raeumeErkennen(roh(10)), f = mitFlaeche.map(r => { const p = P(r.x, r.y), z = raeume.find(x => imPolygon({ x: p.x * 10, y: p.y * 10 }, x.poly)); return z && z.flaeche > 0 ? Math.sqrt(r.flaeche_m2 * 1e6 / (z.flaeche / 100)) : null; }).filter(Boolean);
    if (f.length) return { s: median(f), quelle: 'flaechen', sicher: 0.8 };
  }
  const t = e.oeffnungen.filter(o => o.art === 'tuer').map(o => len(P(o.x1, o.y1), P(o.x2, o.y2))).filter(L => L > 4);
  if (t.length) return { s: 885 / median(t), quelle: 'tueren', sicher: 0.5 };
  return null;
}

/* 3. Schräglage: Hauptrichtung aller Wände (längengewichtet, modulo 90°) */
function schraeglage(segs) {
  const w = segs.map(([a, b]) => { let g = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; g = ((g % 90) + 90) % 90; if (g > 45) g -= 90; return { g, L: len(a, b) }; }).filter(x => x.L > 1);
  const summe = w.reduce((s, x) => s + x.L, 0); if (!summe) return 0;
  w.sort((a, b) => a.g - b.g); let lauf = 0, m = 0; for (const x of w) { lauf += x.L; if (lauf >= summe / 2) { m = x.g; break; } }
  const nah = w.filter(x => Math.abs(x.g - m) < 3); if (nah.reduce((s, x) => s + x.L, 0) < summe * 0.55) return 0;
  const g = nah.reduce((s, x) => s + x.g * x.L, 0) / nah.reduce((s, x) => s + x.L, 0);
  return Math.abs(g) > 0.25 && Math.abs(g) < 15 ? g : 0;
}

/* 4. Wände ausrichten. Jede Koordinate ist eine Variable; gleiche Linien teilen sich eine (Union-Find). */
function variablen() {
  const v = [];       // { wert, gewicht, eltern }
  const wurzel = i => { while (v[i].eltern !== i) i = v[i].eltern; return i; };
  return {
    neu(wert, gewicht = 1) { v.push({ wert, gewicht, eltern: v.length, fest: wert }); return v.length - 1; },
    verbinden(a, b) { a = wurzel(a); b = wurzel(b); if (a === b) return; const A = v[a], B = v[b], g = A.gewicht + B.gewicht; A.wert = (A.wert * A.gewicht + B.wert * B.gewicht) / g; A.gewicht = g; B.eltern = a; },
    anschliessen(klein, gross) { klein = wurzel(klein); gross = wurzel(gross); if (klein !== gross) { v[klein].eltern = gross; } },   // übernimmt den Wert des Ziels
    wert: i => v[wurzel(i)].wert, setzen(i, x) { v[wurzel(i)].wert = x; }, wurzel, alle: () => v.map((_, i) => i).filter(i => wurzel(i) === i), gewicht: i => v[wurzel(i)].gewicht,
  };
}
/** Maße als Bedingungen: x_j − x_i = ziel; die gemessenen Lagen halten nur schwach fest. Widersprüche fliegen einzeln heraus. */
function masseEinsetzen(V, bed) {
  let aktiv = [...bed], max = 0;
  for (let runde = 0; runde < 12; runde++) {
    const ids = V.alle(), n = ids.length, idx = new Map(ids.map((id, k) => [id, k]));
    const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
    ids.forEach((id, k) => { A[k][k] += 1; b[k] += V.wert(id); });
    for (const c of aktiv) { const i = idx.get(V.wurzel(c.i)), j = idx.get(V.wurzel(c.j)), W = 4000; if (i === j) continue; A[i][i] += W; A[j][j] += W; A[i][j] -= W; A[j][i] -= W; b[i] -= W * c.ziel; b[j] += W * c.ziel; }
    for (let k = 0; k < n; k++) {      // Gauß mit Spaltenpivot
      let p = k; for (let r = k + 1; r < n; r++) if (Math.abs(A[r][k]) > Math.abs(A[p][k])) p = r;
      [A[k], A[p]] = [A[p], A[k]]; [b[k], b[p]] = [b[p], b[k]];
      if (Math.abs(A[k][k]) < 1e-9) continue;
      for (let r = k + 1; r < n; r++) { const f = A[r][k] / A[k][k]; if (!f) continue; for (let q = k; q < n; q++) A[r][q] -= f * A[k][q]; b[r] -= f * b[k]; }
    }
    const x = new Float64Array(n); for (let k = n - 1; k >= 0; k--) { let s = b[k]; for (let q = k + 1; q < n; q++) s -= A[k][q] * x[q]; x[k] = s / (A[k][k] || 1); }
    const rest = aktiv.map(c => ({ c, r: Math.abs(x[idx.get(V.wurzel(c.j))] - x[idx.get(V.wurzel(c.i))] - c.ziel) })).sort((p, q) => q.r - p.r);
    if (rest.length && rest[0].r > 30) { const weg = rest[0].c; aktiv = aktiv.filter(c => c !== weg); continue; }
    max = rest[0]?.r || 0;
    ids.forEach((id, k) => V.setzen(id, x[k]));
    break;
  }
  return { genutzt: aktiv.length, max };
}

function ausrichten({ kontur, waende, masse, t, gerade }) {
  const X = variablen(), Y = variablen(), n = kontur.length;
  const knoten = kontur.map(p => ({ x: X.neu(p.x, 1), y: Y.neu(p.y, 1) }));
  const art = (a, b) => { const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y); return dy < dx * 0.13 ? 'h' : dx < dy * 0.13 ? 'v' : ''; };
  const sinn = kontur.reduce((s, p, i) => { const q = kontur[(i + 1) % n]; return s + p.x * q.y - q.x * p.y; }, 0) > 0 ? 1 : -1;
  const linienX = [], linienY = [];      // { v, von, bis, dicke, aussen, sinn }
  kontur.forEach((p, i) => {
    const q = kontur[(i + 1) % n], a = gerade ? art(p, q) : '', L = len(p, q), j = (i + 1) % n;
    if (a === 'v') { X.verbinden(knoten[i].x, knoten[j].x); linienX.push({ v: knoten[i].x, von: Math.min(p.y, q.y), bis: Math.max(p.y, q.y), kante: i, aussen: (q.y > p.y ? 1 : -1) * sinn, L }); }
    if (a === 'h') { Y.verbinden(knoten[i].y, knoten[j].y); linienY.push({ v: knoten[i].y, von: Math.min(p.x, q.x), bis: Math.max(p.x, q.x), kante: i, aussen: (q.x > p.x ? -1 : 1) * sinn, L }); }
  });
  const inn = waende.map(w => {
    const a = gerade ? art(w.a, w.b) : '', k = { w, a: { x: X.neu(w.a.x), y: Y.neu(w.a.y) }, b: { x: X.neu(w.b.x), y: Y.neu(w.b.y) }, art: a };
    if (a === 'v') { X.verbinden(k.a.x, k.b.x); linienX.push({ v: k.a.x, von: Math.min(w.a.y, w.b.y), bis: Math.max(w.a.y, w.b.y), innen: k, L: len(w.a, w.b) }); }
    if (a === 'h') { Y.verbinden(k.a.y, k.b.y); linienY.push({ v: k.a.y, von: Math.min(w.a.x, w.b.x), bis: Math.max(w.a.x, w.b.x), innen: k, L: len(w.a, w.b) }); }
    return k;
  });
  // Fluchten: fast gleich liegende Linien derselben Sorte zusammenlegen (Außenkontur und Zwischenwände getrennt)
  const buendeln = (V, linien, sorte, tol) => { const l = linien.filter(sorte).sort((p, q) => V.wert(p.v) - V.wert(q.v)); for (let i = 1; i < l.length; i++) if (Math.abs(V.wert(l[i].v) - V.wert(l[i - 1].v)) < tol) V.verbinden(l[i].v, l[i - 1].v); };
  for (const [V, l] of [[X, linienX], [Y, linienY]]) { buendeln(V, l, x => !x.innen, 70); buendeln(V, l, x => x.innen, 75); }
  // Eine Zwischenwand, die eine Außenkante in gleicher Flucht fortsetzt, liegt genau auf deren Linie
  for (const [V, l] of /** @type {[any, any[]][]} */ ([[X, linienX], [Y, linienY]])) for (const i of l.filter(x => x.innen)) { const k = l.filter(x => !x.innen && Math.abs(V.wert(x.v) - V.wert(i.v)) < 60 && (Math.abs(x.von - i.bis) < 350 || Math.abs(x.bis - i.von) < 350)).sort((p, q) => Math.abs(V.wert(p.v) - V.wert(i.v)) - Math.abs(V.wert(q.v) - V.wert(i.v)))[0]; if (k) V.verbinden(k.v, i.v); }
  // Wandenden anschließen: an Außenkontur oder andere Zwischenwand, die das Ende trifft (sonst bleibt es frei stehen)
  const FANG = 380;
  inn.forEach(k => {
    for (const ende of ['a', 'b']) {
      const p = k.w[ende];
      if (k.art) {
        const V = k.art === 'v' ? Y : X, linien = k.art === 'v' ? linienY : linienX, achse = k.art === 'v' ? 'y' : 'x', quer = k.art === 'v' ? 'x' : 'y';
        let best = null;
        for (const l of linien) {
          if (l.innen === k || p[quer] < l.von - 300 || p[quer] > l.bis + 300) continue;
          const d = Math.abs(V.wert(l.v) - p[achse]) - (l.innen ? (l.innen.w.dicke || 115) / 2 : 0); if (d < FANG && (!best || d < best.d)) best = { d, l };
        }
        if (best) { V.anschliessen(k[ende][achse], best.l.v); k['an' + ende] = true; }
      }
    }
  });
  // Maße: Endpunkte einer Maßlinie den passendsten Wandlinien zuordnen (Innenkante, Außenkante, Wandseite)
  const seiten = l => (l.innen ? [0, -(l.innen.w.dicke || 115) / 2, (l.innen.w.dicke || 115) / 2] : [0, l.aussen * t]);
  const bedX = [], bedY = [];
  for (const m of masse) {
    const a = art(m.a, m.b); if (!a || !gerade) continue;
    const V = a === 'h' ? X : Y, linien = a === 'h' ? linienX : linienY, achse = a === 'h' ? 'x' : 'y', ziel = Math.abs(m.mm), L = Math.abs(m.b[achse] - m.a[achse]);
    if (Math.abs(L / ziel - 1) > 0.15 && Math.abs(L - ziel) > 400) continue;
    const [p, q] = m.a[achse] < m.b[achse] ? [m.a, m.b] : [m.b, m.a];
    const kand = r => linien.flatMap(l => seiten(l).map(o => ({ l, o, d: Math.abs(V.wert(l.v) + o - r[achse]) }))).filter(c => c.d < Math.max(260, ziel * 0.03));
    let best = null;
    for (const c of kand(p)) for (const e of kand(q)) {
      if (V.wurzel(c.l.v) === V.wurzel(e.l.v)) continue;
      const fehler = Math.abs((V.wert(e.l.v) + e.o) - (V.wert(c.l.v) + c.o) - ziel), g = fehler + 0.5 * (c.d + e.d) + (c.l.innen && !c.o ? 40 : 0) + (e.l.innen && !e.o ? 40 : 0);
      if (fehler < Math.max(120, ziel * 0.03) && (!best || g < best.g)) best = { g, i: c.l.v, j: e.l.v, ziel: ziel - e.o + c.o };
    }
    if (best) (a === 'h' ? bedX : bedY).push(best);
  }
  const vorher = { x: X.alle().map(i => [i, X.wert(i)]), y: Y.alle().map(i => [i, Y.wert(i)]) };
  const rx = masseEinsetzen(X, bedX), ry = masseEinsetzen(Y, bedY);
  const rund = v => Math.round(v);
  const warp = (V, alt) => { const s = alt.map(([i, w]) => [w, V.wert(i)]).sort((p, q) => p[0] - q[0]); return v => { if (!s.length) return v; if (v <= s[0][0]) return v + s[0][1] - s[0][0]; for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const u = (v - s[i - 1][0]) / Math.max(1e-6, s[i][0] - s[i - 1][0]); return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * u; } const e = s.at(-1); return v + e[1] - e[0]; }; };
  return {
    kontur: knoten.map(k => ({ x: rund(X.wert(k.x)), y: rund(Y.wert(k.y)) })),
    waende: inn.map(k => ({ ...k.w, a: { x: rund(X.wert(k.a.x)), y: rund(Y.wert(k.a.y)) }, b: { x: rund(X.wert(k.b.x)), y: rund(Y.wert(k.b.y)) }, ana: k.ana, anb: k.anb, frei: !k.art })),
    warp: { x: warp(X, vorher.x), y: warp(Y, vorher.y) }, masse: { genutzt: rx.genutzt + ry.genutzt, gefunden: bedX.length + bedY.length, max: Math.max(rx.max, ry.max) },
  };
}
/** Überflüssige Ecken (auf einer Geraden, doppelt) entfernen */
function konturSaeubern(p) {
  let l = p.filter((q, i) => len(q, p[(i + 1) % p.length]) > 40);
  for (let weg = true; weg && l.length > 3;) {
    weg = false;
    for (let i = 0; i < l.length; i++) {
      const a = l[(i - 1 + l.length) % l.length], b = l[i], c = l[(i + 1) % l.length], L = len(a, c);
      if (L < 1 || Math.abs((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / L < 25) { l.splice(i, 1); weg = true; break; }
    }
  }
  return l;
}
function schneidetSich(p) {
  const kreuz = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), n = p.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const [a, b, c, d] = [p[i], p[(i + 1) % n], p[j], p[(j + 1) % n]];
    if (kreuz(a, b, c) * kreuz(a, b, d) < 0 && kreuz(c, d, a) * kreuz(c, d, b) < 0) return true;
  }
  return false;
}

/* 5. Öffnungen: Wand suchen (vor dem Ausrichten), Lage als Anteil der Wandlänge merken */
function oeffnungenZuordnen(e, P, raum, wandIds) {
  const geo = raumGeometrie(raum), t = raum.wandstaerke, offen = [];
  for (const o of e.oeffnungen) {
    const a = P(o.x1, o.y1), b = P(o.x2, o.y2), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, L = len(a, b);
    let best = null;
    for (const w of [...geo.wande, ...geo.innen]) {
      const rel = { x: m.x - w.a.x, y: m.y - w.a.y }, s = rel.x * w.dir.x + rel.y * w.dir.y, q = rel.x * w.n.x + rel.y * w.n.y;
      if (s < -200 || s > w.laenge + 200) continue;
      const innen = typeof w.i !== 'number', d = Math.max(0, innen ? Math.abs(q) - w.dicke / 2 : q > 0 ? q : Math.max(0, -q - t));
      const schraeg = L > 60 ? Math.abs((b.x - a.x) * w.n.x + (b.y - a.y) * w.n.y) / L : 0;
      if (schraeg > 0.5) continue;
      const g = d + schraeg * 300 + (s < 0 || s > w.laenge ? 250 : 0);
      if (d < 420 && (!best || g < best.g)) best = { g, w, s };
    }
    if (!best) { offen.push({ o, fehlt: true }); continue; }
    const w = best.w, band = o.band_x !== null && o.band_y !== null ? P(o.band_x, o.band_y) : null, tip = o.schwenk_x !== null && o.schwenk_y !== null ? P(o.schwenk_x, o.schwenk_y) : null;
    offen.push({ o, wand: typeof w.i === 'number' ? w.i : w.id, anteil: Math.max(0, Math.min(1, best.s / w.laenge)), L,
      anschlag: band && (band.x - m.x) * w.dir.x + (band.y - m.y) * w.dir.y > 0 ? 'rechts' : 'links',
      richtung: tip && (tip.x - m.x) * w.n.x + (tip.y - m.y) * w.n.y < 0 ? 'aussen' : 'innen' });
  }
  return offen;
}
const TUERBREITEN = [635, 760, 885, 1010, 1135, 1260, 1510, 1760, 2010];
function oeffnungBauen(z, raum, geo, i) {
  const o = z.o, w = typeof z.wand === 'number' ? geo.wande[z.wand] : geo.innen.find(x => x.id === z.wand); if (!w) return null;
  const typ = { doppeltuer: 'doppel', schiebetuer: 'schiebe', tor: 'tor', tuer: 'dreh' }[o.art], art = typ ? 'tuer' : o.art;
  let breite = o.breite_mm && o.breite_mm > z.L * 0.55 && o.breite_mm < z.L * 1.8 ? o.breite_mm : Math.round(z.L / 10) * 10;
  if (!o.breite_mm && art === 'tuer' && typ !== 'tor') { const std = TUERBREITEN.find(x => Math.abs(x - breite) < 65); if (std) breite = std; }
  breite = Math.max(400, Math.min(breite, Math.floor(w.laenge)));
  if (w.laenge < 400) return null;
  const bruestung = art === 'fenster' ? Math.min(o.bruestung_mm ?? 900, raum.hoehe - 300) : 0;
  const hoehe = Math.min(o.hoehe_mm || (art === 'fenster' ? 1200 : TUERARTEN[typ || 'dreh'].hoehe), raum.hoehe - bruestung);
  const pos = Math.round(Math.max(breite / 2, Math.min(w.laenge - breite / 2, z.anteil * w.laenge)));
  return { id: 'o' + (i + 1), art, ...(typ ? { typ } : {}), wand: z.wand, pos, breite: Math.round(breite), hoehe: Math.round(hoehe), bruestung: Math.round(bruestung), anschlag: z.anschlag, richtung: z.richtung };
}

/* 7. Alles zusammen */
/**
 * @param {any} roh Antwort der KI  @param {{ breite: number, hoehe: number, gerade?: boolean, mmProPx?: number|null }} bild Bildgröße in Punkten
 * @returns {{ raum: any, bild: { x: number, y: number, breite: number, hoehe: number, rot: number }, bericht: any }}
 */
export function raumAusErkennung(roh, { breite, hoehe, gerade = true, mmProPx = null }) {
  const e = erkennungBereinigen(roh);
  if (!e.erkannt) throw new Error('Auf dem Bild wurde kein Grundriss erkannt.');
  const px = (x, y) => ({ x: x / 1000 * breite, y: y / 1000 * hoehe });
  const hinweise = [...e.hinweise];
  const rohRaum = (s, dreh = p => p) => ({ punkte: e.aussenkontur.map(p => { const q = dreh(px(p.x, p.y)); return { x: q.x * s, y: q.y * s }; }), wandstaerke: 240, hoehe: 3000,
    innenwaende: e.innenwaende.map((w, i) => { const a = dreh(px(w.x1, w.y1)), b = dreh(px(w.x2, w.y2)); return { id: 'iw' + (i + 1), a: { x: a.x * s, y: a.y * s }, b: { x: b.x * s, y: b.y * s }, dicke: w.dicke_mm || 115, art: w.art }; }), oeffnungen: [], pfeiler: [] });
  // Maßstab
  const ms = massstab(e, px, mmProPx) || massstabErsatz(e, px, rohRaum) || { s: 12000 / breite, quelle: 'geschaetzt', sicher: 0 };
  // Schräglage (z. B. Foto): alles um die Bildmitte zurückdrehen
  const pts = e.aussenkontur.map(p => px(p.x, p.y));
  const grad = gerade ? schraeglage([...pts.map((p, i) => [p, pts[(i + 1) % pts.length]]), ...e.innenwaende.map(w => [px(w.x1, w.y1), px(w.x2, w.y2)])]) : 0;
  const r = -grad * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), mx = breite / 2, my = hoehe / 2;
  const dreh = p => ({ x: mx + (p.x - mx) * c - (p.y - my) * sn, y: my + (p.x - mx) * sn + (p.y - my) * c });
  const P = (x, y) => { const q = dreh(px(x, y)); return { x: q.x * ms.s, y: q.y * ms.s }; };
  // Außenwanddicke
  const t = Math.round(e.aussenwand_mm || 240);
  let raum0 = { ...rohRaum(ms.s, dreh), wandstaerke: t };
  // Zwischenwände, die in Wahrheit die Außenwand sind, oder Striche ohne Länge weglassen
  const umriss = raum0.punkte;
  raum0.innenwaende = raum0.innenwaende.filter(w => {
    if (len(w.a, w.b) < 180) return false;
    const m = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
    const kante = umriss.some((p, i) => { const q = umriss[(i + 1) % umriss.length]; return [w.a, m, w.b].every(z => abstandStrecke(z, p, q) < Math.max(140, t * 0.75)); });
    if (kante) return false;
    return imPolygon(m, umriss) || umriss.some((p, i) => abstandStrecke(m, p, umriss[(i + 1) % umriss.length]) < 250);
  });
  if (schneidetSich(umriss)) {
    const xs = umriss.map(p => p.x), ys = umriss.map(p => p.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    raum0.punkte = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    hinweise.unshift('Der Außenumriss war nicht eindeutig und wurde als Rechteck übernommen. Bitte die Ecken prüfen.');
  }
  const offen = oeffnungenZuordnen(e, P, raum0);
  const masse = e.masse.map(m => ({ a: P(m.x1, m.y1), b: P(m.x2, m.y2), mm: m.mm }));
  const g = ausrichten({ kontur: raum0.punkte, waende: raum0.innenwaende, masse, t, gerade });
  // Kontur säubern – danach verweisen Öffnungen auf die neuen Wandnummern
  const alt = { ...raum0, punkte: g.kontur }, sauber = konturSaeubern(g.kontur);
  if (sauber.length < 3) throw new Error('Der Umriss des Grundrisses ließ sich nicht schließen.');
  const geoAlt = raumGeometrie(alt);
  const x0 = Math.min(...sauber.map(p => p.x)), y0 = Math.min(...sauber.map(p => p.y)), v = p => ({ x: Math.round(p.x - x0), y: Math.round(p.y - y0) });
  const W = (x, y) => { const p = P(x, y); return v({ x: g.warp.x(p.x), y: g.warp.y(p.y) }); };
  /** @type {any} */
  const raum = { name: 'Grundriss', hoehe: Math.round(e.raumhoehe_mm || 3000), wandstaerke: t, punkte: sauber.map(v),
    innenwaende: g.waende.map(w => ({ id: w.id, a: v(w.a), b: v(w.b), dicke: Math.round(w.dicke), art: w.art || 'wand' })).filter(w => len(w.a, w.b) > 150), oeffnungen: [], pfeiler: [], objekte: [], raeume: [] };
  // schräge Zwischenwände geometrisch anschließen (sie haben keine gemeinsame Linie)
  { const gg = raumGeometrie(raum);
    for (const w of raum.innenwaende) for (const ende of ['a', 'b']) {
      if (!g.waende.find(x => x.id === w.id)?.frei) continue;
      let best = null;
      for (const s of [...gg.segmente, ...gg.innen.filter(x => x.id !== w.id)]) { const d = Math.max(0, abstandStrecke(w[ende], s.a, s.b)); if (d < 350 && (!best || d < best.d)) best = { d, s }; }
      if (best && best.d > 1) { const s = best.s, u = Math.max(0, Math.min(s.laenge, (w[ende].x - s.a.x) * s.dir.x + (w[ende].y - s.a.y) * s.dir.y)); w[ende] = { x: Math.round(s.a.x + s.dir.x * u), y: Math.round(s.a.y + s.dir.y * u) }; }
    } }
  const geo = raumGeometrie(raum);
  let ohneWand = 0;
  offen.forEach((z, i) => {
    if (z.fehlt) { ohneWand++; return; }
    if (typeof z.wand === 'number') {
      const w = geoAlt.wande[z.wand]; if (!w) { ohneWand++; return; }
      const m = v({ x: w.a.x + w.dir.x * w.laenge * z.anteil, y: w.a.y + w.dir.y * w.laenge * z.anteil });
      const neu = geo.wande.map(x => ({ x, d: abstandStrecke(m, x.a, x.b) })).sort((p, q) => p.d - q.d)[0].x;
      z = { ...z, wand: neu.i, anteil: ((m.x - neu.a.x) * neu.dir.x + (m.y - neu.a.y) * neu.dir.y) / neu.laenge };
    }
    const o = oeffnungBauen(z, raum, geo, i); if (!o) { ohneWand++; return; }
    if (raum.oeffnungen.some(p => p.wand === o.wand && Math.abs(p.pos - o.pos) < (p.breite + o.breite) / 2 - 20)) return;   // doppelt erkannt
    raum.oeffnungen.push(o);
  });
  if (ohneWand) hinweise.push(`${ohneWand} Öffnung${ohneWand > 1 ? 'en' : ''} ließ${ohneWand > 1 ? 'en' : ''} sich keiner Wand zuordnen und fehl${ohneWand > 1 ? 'en' : 't'}.`);
  /* 6. Pfeiler, Einbauten, Raumnamen */
  const kasten = o => { const a = W(o.x1, o.y1), b = W(o.x2, o.y2); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, b: Math.abs(a.x - b.x), t: Math.abs(a.y - b.y) }; };
  e.pfeiler.forEach((p, i) => { const k = kasten(p); if (!imPolygon(k, geo.umriss) || Math.max(k.b, k.t) < 60) return; const b = Math.min(3000, Math.max(80, Math.round(k.b / 10) * 10)), tt = Math.min(3000, Math.max(80, Math.round(k.t / 10) * 10)); raum.pfeiler.push({ id: 'p' + (i + 1), form: p.rund ? 'rund' : 'rechteck', x: Math.round(k.x), y: Math.round(k.y), b: p.rund ? Math.round((b + tt) / 2) : b, t: p.rund ? Math.round((b + tt) / 2) : tt, rot: 0 }); });
  e.einbauten.forEach((o, i) => {
    const k = kasten(o); if (!imPolygon(k, geo.umriss)) return;
    // Rückseite = Seite mit der nächsten Wand; ohne Wand in der Nähe bleibt die Lage wie gezeichnet
    const seiten = [{ x: k.x, y: k.y - k.t / 2, n: { x: 0, y: 1 }, b: k.b, t: k.t }, { x: k.x, y: k.y + k.t / 2, n: { x: 0, y: -1 }, b: k.b, t: k.t }, { x: k.x - k.b / 2, y: k.y, n: { x: 1, y: 0 }, b: k.t, t: k.b }, { x: k.x + k.b / 2, y: k.y, n: { x: -1, y: 0 }, b: k.t, t: k.b }];
    const abst = s => Math.min(...geo.wandflaechen.map(w => abstandStrecke(s, w.a, w.b)));
    const s = EINBAUTEN[o.art].wand ? [...seiten].sort((p, q) => abst(p) - abst(q))[0] : seiten[0], std = EINBAUTEN[o.art], gr = (w, m) => Math.round(Math.max(m * 0.5, Math.min(m * 3, w)));
    raum.objekte.push({ id: 'e' + (i + 1), art: o.art, x: Math.round(s.x), y: Math.round(s.y), rot: rotFuerFront(s.n), b: gr(s.b, std.b), t: gr(s.t, std.t), h: std.h });
  });
  e.raeume.forEach((q, i) => { if (!q.name) return; const p = W(q.x, q.y); if (imPolygon(p, geo.umriss)) raum.raeume.push({ id: 'r' + (i + 1), name: q.name, x: p.x, y: p.y }); });
  oeffnungenGeometrie(raum, geo);
  const erkannt = raeumeErkennen(raum, geo);
  if (ms.quelle === 'geschaetzt') hinweise.unshift('Im Plan waren keine Maße lesbar. Bitte eine Wandlänge eintragen, damit der Maßstab stimmt.');
  if (ms.quelle === 'tueren') hinweise.unshift('Ohne Maßangaben im Plan wurde der Maßstab aus üblichen Türbreiten geschätzt. Bitte eine Wandlänge prüfen.');
  return { raum, bild: { x: -x0, y: -y0, breite: breite * ms.s, hoehe: hoehe * ms.s, rot: -grad },
    bericht: { massstab: ms.quelle, mmProPx: ms.s, sicher: ms.sicher, masseGelesen: e.masse.length, masseGenutzt: g.masse.genutzt, abweichung: Math.round(g.masse.max), drehung: grad, raeume: erkannt.length,
      waende: raum.punkte.length, innenwaende: raum.innenwaende.length, tueren: raum.oeffnungen.filter(o => o.art === 'tuer').length, fenster: raum.oeffnungen.filter(o => o.art === 'fenster').length, hinweise: [...new Set(hinweise)] } };
}
