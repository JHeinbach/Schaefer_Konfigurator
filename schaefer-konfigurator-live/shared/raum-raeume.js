/* =====================================================================
   Raumplaner – Räume aus Außenkontur und Zwischenwänden erkennen
   ---------------------------------------------------------------------
   Läuft in Browser und Tests. Aus Kontur und Wandachsen entsteht ein ebenes Netz; jede geschlossene Masche ist ein Raum.
   Die Fläche ist das lichte Maß (halbe Wanddicke je Zwischenwand abgezogen).
   Inhalt
     1. Strecken sammeln und an Schnittpunkten teilen  2. Lose Enden entfernen, Maschen umlaufen
     3. Lichte Kontur, Fläche, Beschriftungspunkt  4. Namen und Beläge den Räumen zuordnen
   ===================================================================== */
import { raumGeometrie, imPolygon, abstandStrecke } from './raumplan.js';

const flaeche = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; } return a / 2; };
const VERLAENGERN = 130;      // Wandenden etwas verlängern, damit sie ihr Gegenüber sicher treffen (mm)

/* 1. Strecken */
function strecken(geo) {
  const out = geo.segmente.map(s => ({ a: s.a, b: s.b, h: 0 }));
  for (const w of geo.innen) out.push({ a: { x: w.a.x - w.dir.x * VERLAENGERN, y: w.a.y - w.dir.y * VERLAENGERN }, b: { x: w.b.x + w.dir.x * VERLAENGERN, y: w.b.y + w.dir.y * VERLAENGERN }, h: w.dicke / 2 });
  // Enden, die ihr Gegenüber um Haaresbreite verfehlen (z. B. an einer Außenecke), mit einem kurzen Stück verbinden
  for (const w of geo.innen) for (const p of [w.a, w.b]) {
    let best = null;
    for (const s of [...geo.segmente, ...geo.innen.filter(x => x.id !== w.id)]) {
      const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, u = Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / (dx * dx + dy * dy || 1))), q = { x: s.a.x + dx * u, y: s.a.y + dy * u }, d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d > 5 && d < w.dicke / 2 + 70 && (!best || d < best.d)) best = { d, q };
    }
    if (best) out.push({ a: p, b: best.q, h: w.dicke / 2 });
  }
  return out;
}
function netz(liste) {
  const knoten = [], id = p => {
    let i = knoten.findIndex(k => Math.hypot(k.x - p.x, k.y - p.y) < 12);
    if (i < 0) { i = knoten.length; knoten.push({ x: p.x, y: p.y }); }
    return i;
  };
  const kanten = new Map();
  liste.forEach((s, i) => {
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, L = Math.hypot(dx, dy) || 1, t = [0, 1];
    liste.forEach((o, j) => {
      if (i === j) return;
      const ex = o.b.x - o.a.x, ey = o.b.y - o.a.y, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-6 * L * Math.hypot(ex, ey)) {
        // gleiche Richtung: Endpunkte des anderen auf dieser Strecke teilen sie ebenfalls
        for (const p of [o.a, o.b]) { const u = ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / (L * L), ab = Math.abs((p.x - s.a.x) * dy - (p.y - s.a.y) * dx) / L; if (ab < 12 && u > 0 && u < 1) t.push(u); }
        return;
      }
      const wx = o.a.x - s.a.x, wy = o.a.y - s.a.y, u = (wx * ey - wy * ex) / den, v = (wx * dy - wy * dx) / den, tol = 8 / Math.hypot(ex, ey);
      if (u > -8 / L && u < 1 + 8 / L && v > -tol && v < 1 + tol) t.push(Math.max(0, Math.min(1, u)));
    });
    t.sort((x, y) => x - y);
    let vor = null;
    for (const u of t) {
      const k = id({ x: s.a.x + dx * u, y: s.a.y + dy * u });
      if (vor !== null && vor !== k) { const key = vor < k ? `${vor}-${k}` : `${k}-${vor}`; kanten.set(key, Math.max(kanten.get(key) ?? 0, s.h)); }
      vor = k;
    }
  });
  return { knoten, kanten };
}

/* 2. Maschen */
function maschen({ knoten, kanten }) {
  const nachbar = knoten.map(() => new Map());
  for (const [key, h] of kanten) { const [a, b] = key.split('-').map(Number); nachbar[a].set(b, h); nachbar[b].set(a, h); }
  for (let weg = true; weg;) { weg = false; nachbar.forEach((m, a) => { if (m.size === 1) { const [b] = m.keys(); m.delete(b); nachbar[b].delete(a); weg = true; } }); }
  const folge = nachbar.map((m, a) => [...m.keys()].sort((p, q) => Math.atan2(knoten[p].y - knoten[a].y, knoten[p].x - knoten[a].x) - Math.atan2(knoten[q].y - knoten[a].y, knoten[q].x - knoten[a].x)));
  const gesehen = new Set(), out = [];
  nachbar.forEach((m, a0) => { for (const b0 of m.keys()) {
    if (gesehen.has(`${a0}>${b0}`)) continue;
    const ring = []; let a = a0, b = b0;
    while (!gesehen.has(`${a}>${b}`)) {
      gesehen.add(`${a}>${b}`); ring.push({ p: knoten[a], h: nachbar[a].get(b) });
      const f = folge[b], k = f.indexOf(a), c = f[(k - 1 + f.length) % f.length];
      a = b; b = c;
    }
    out.push(ring);
  } });
  return out;
}

/* 3. Lichte Kontur */
function licht(ring) {
  const n = ring.length, linien = ring.map((r, i) => {
    const q = ring[(i + 1) % n].p, dx = q.x - r.p.x, dy = q.y - r.p.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;   // nach innen (Umlauf mit positiver Fläche)
    return { x: r.p.x + nx * r.h, y: r.p.y + ny * r.h, ex: q.x + nx * r.h, ey: q.y + ny * r.h, dx: dx / L, dy: dy / L };
  });
  const out = [];
  linien.forEach((l, i) => {
    const v = linien[(i - 1 + n) % n], den = v.dx * l.dy - v.dy * l.dx;
    if (Math.abs(den) < 0.02) { out.push({ x: v.ex, y: v.ey }); if (Math.hypot(v.ex - l.x, v.ey - l.y) > 1) out.push({ x: l.x, y: l.y }); return; }
    const u = ((l.x - v.x) * l.dy - (l.y - v.y) * l.dx) / den;
    out.push({ x: v.x + v.dx * u, y: v.y + v.dy * u });
  });
  return out;
}
/** Punkt im Raum, der am weitesten von den Wänden entfernt liegt (für die Beschriftung) */
function innenpunkt(poly) {
  const xs = poly.map(p => p.x), ys = poly.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, d: -1 };
  let cx = best.x, cy = best.y, sx = (x1 - x0) / 2, sy = (y1 - y0) / 2;
  for (let runde = 0; runde < 4; runde++) {
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
      const p = { x: cx + sx * i / 6, y: cy + sy * j / 6 }; if (!imPolygon(p, poly)) continue;
      const d = poly.reduce((m, q, k) => Math.min(m, abstandStrecke(p, q, poly[(k + 1) % poly.length])), Infinity);
      if (d > best.d + 1) best = { ...p, d };
    }
    cx = best.x; cy = best.y; sx /= 4; sy /= 4;
  }
  return best;
}

/* 4. Räume mit Namen */
/** @returns {{ poly: {x:number,y:number}[], flaeche: number, mitte: {x:number,y:number}, name: string, id: string|null, boden: string|null }[]} */
export function raeumeErkennen(raum, geo = raumGeometrie(raum)) {
  if (!geo.innen.length) {
    const m = innenpunkt(geo.umriss), l = (raum.raeume || []).find(x => imPolygon(x, geo.umriss));
    return [{ poly: geo.umriss, flaeche: geo.flaeche, mitte: { x: m.x, y: m.y }, name: l?.name || '', id: l?.id || null, boden: l?.boden || null }];
  }
  const ringe = maschen(netz(strecken(geo))), out = [], inseln = [];
  for (const ring of ringe) {
    const f = flaeche(ring.map(r => r.p));
    if (f > 2e5) out.push({ ring, roh: ring.map(r => r.p), poly: licht(ring) }); else if (f < -2e5) inseln.push({ roh: ring.map(r => r.p), f: -f });
  }
  const raeume = out.filter(r => imPolygon(innenpunkt(r.poly), geo.umriss)).map(r => {
    // frei stehende Einbauten aus Wänden (z. B. ein Kern in der Mitte) abziehen
    const insel = inseln.filter(i => i.roh.every(p => imPolygon(p, r.roh) && !r.roh.some(q => Math.hypot(p.x - q.x, p.y - q.y) < 15))).reduce((s, i) => s + i.f, 0);
    const m = innenpunkt(r.poly);
    return { poly: r.poly, flaeche: Math.max(0, Math.abs(flaeche(r.poly)) - insel), mitte: { x: m.x, y: m.y }, name: '', id: null, boden: null };
  });
  raeume.sort((a, b) => b.flaeche - a.flaeche);
  for (const l of raum.raeume || []) { const r = raeume.find(x => !x.id && imPolygon(l, x.poly)); if (r) Object.assign(r, { name: l.name || '', id: l.id, boden: l.boden || null }); }
  return raeume;
}
