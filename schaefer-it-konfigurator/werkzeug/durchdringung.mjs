/* Durchdringungen suchen: Kabel gegen Bauteile und Kabel gegen Kabel.
   node werkzeug/durchdringung.mjs rack|raum [json mit Merkmalen]   –   Einsatz im Test: pruefen(bau) → { teile: [...], kabel: [...], lose: [...] }
   Jedes Kabel (b.kabel) wird entlang der Mittellinie abgetastet. Ein Punkt im Werkstoff eines Teils zählt als Durchdringung, auch wenn das Kabel nur mit dem Rand
   eintaucht (Rand · TIEF). Stecker am Kabelende, Bürsten und Dichtungen zählen nicht. „lose“ sind Kabelenden, an denen weder ein Stecker noch ein Bauteil noch ein anderes Kabel liegt. */
import { kreuz, umfang, lageVon, anwenden, leitungsPunkte } from './bau/kern.js';
import { koerper } from './bau/koerper.js';
const RASTER = 60, TIEF = 0.72, OHNE = /Bürste|Borsten|Lamellen|Klettband|Stecker|stecker|Verschraubung|Buchse|innen$|Zugentlastung|Dachdurchführung|Membran|LC-|Aufteiler|Kabelbinder|CEE|Klappdeckel|Hutmutter|Brandschott|Luft/;
const dreh = (m, v) => [0, 1, 2].map(i => m.x[i] * v[0] + m.y[i] * v[1] + m.z[i] * v[2]);
const einheit = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, mal = (m, g) => { const l = lageVon(g); return { o: anwenden(m, l.o), x: dreh(m, l.x), y: dreh(m, l.y), z: dreh(m, l.z) }; };
/** Kreisbogen der Kontur in Geraden auflösen */
const linie = k => k.flatMap((a, i) => { const c = k[(i + 1) % k.length]; if (!a.b) return [[a.x, a.y]]; const w = 4 * Math.atan(a.b), dx = c.x - a.x, dy = c.y - a.y, l = Math.hypot(dx, dy) || 1e-9, r = l / 2 / Math.sin(w / 2), h = r * Math.cos(w / 2), mx = (a.x + c.x) / 2 - dy / l * h, my = (a.y + c.y) / 2 + dx / l * h, w0 = Math.atan2(a.y - my, a.x - mx), n = Math.max(2, Math.ceil(Math.abs(w) / 0.4)); return Array.from({ length: n }, (_, j) => [mx + Math.abs(r) * Math.cos(w0 + w * j / n), my + Math.abs(r) * Math.sin(w0 + w * j / n)]); });
const drin = (l, x, y) => { let d = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [c, e] = l[j]; if ((b > y) !== (e > y) && x < (c - a) * (y - b) / (e - b) + a) d = !d; } return d; };
class Gitter { constructor(r = RASTER) { this.r = r; this.m = new Map(); } key(a, b, c) { return (a + 5000) * 1e8 + (b + 5000) * 1e4 + c + 5000; }
  dazu(lo, hi, w) { const [a, b, c] = lo.map(v => Math.floor(v / this.r)), [d, e, f] = hi.map(v => Math.floor(v / this.r)); for (let i = a; i <= d; i++) for (let j = b; j <= e; j++) for (let k = c; k <= f; k++) { const q = this.key(i, j, k); let l = this.m.get(q); if (!l) this.m.set(q, l = []); l.push(w); } }
  bei(p) { return this.m.get(this.key(...p.map(v => Math.floor(v / this.r)))) || []; } }
/** Alle Teile und Kabel eines Baus in Raumlage. nur: Gruppen auslassen; je Baustein wird nur das erste Exemplar geprüft (alle: jedes). rohre: statt der Kabel die Rohre mit diesem Namen abtasten */
export function sammeln(bau, { alle = false, ohne = OHNE, rohre = null } = {}) {
  const teile = [], kabel = [], stecker = [], weitere = [], gesehen = new Set();
  const gang = (g, m, weg, innen) => { if (g.muster && !alle) { const s = g.muster.split('|')[0]; if (['rack', 'gestell', 'kuehler', 'wand'].includes(s) || !innen) { if (gesehen.has(g.muster)) innen = 'zweit'; gesehen.add(g.muster); } } const w = [...weg, g.name];
    for (const t of g.teile) { if (t.rohr) { const p = leitungsPunkte(t.rohr.punkte, t.rohr.ecke, 4).map(q => anwenden(m, q)); if (rohre ? rohre.test(t.name) : t.rohr.teile) { (innen !== 'zweit' ? kabel : weitere).push({ name: t.name, d: t.rohr.d, p, weg: w.join(' › ') }); } else (ohne.test(t.name) ? stecker : teile).push({ name: t.name, rohr: p, d: t.rohr.d, weg: w.join(' › ') }); continue; }
      const ziel = ohne.test(t.name) ? stecker : teile; if (t.cad) { const k = koerper(t.cad.id)?.[t.cad.i]; if (!k?.pos) continue; const { o, u, v } = t.cad, n = kreuz(u, v), P = []; for (let i = 0; i < k.pos.length; i += 3) P.push(anwenden(m, [0, 1, 2].map(j => o[j] + u[j] * k.pos[i] + v[j] * k.pos[i + 1] + n[j] * k.pos[i + 2]))); ziel.push({ name: t.name, netz: { P, idx: k.idx }, weg: w.join(' › ') }); continue; }
      for (const p of t.prismen || []) ziel.push({ name: t.name, prisma: p, o: anwenden(m, p.o), u: dreh(m, p.u), v: dreh(m, p.v), n: dreh(m, kreuz(p.u, p.v)), t: p.t, weg: w.join(' › ') }); }
    for (const c of g.kinder) gang(c, mal(m, c), w, innen || (g.muster ? 'ja' : '')); };
  gang(bau.wurzel, einheit, [], ''); return { teile, kabel, stecker, weitere };
}
const kasten = l => [[0, 1, 2].map(i => Math.min(...l.map(p => p[i]))), [0, 1, 2].map(i => Math.max(...l.map(p => p[i])))];
function tasten(p, schritt) { const aus = [], zahl = []; let s = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(l / schritt)); for (let j = 0; j < n; j++) { aus.push([0, 1, 2].map(q => a[q] + (b[q] - a[q]) * j / n)); zahl.push(s + l * j / n); } s += l; } aus.push(p.at(-1)); zahl.push(s); return { q: aus, s: zahl, l: s }; }
function gitterAus(teile) { const G = new Gitter(); for (const t of teile) { if (t.rohr) { const q = tasten(t.rohr, 12).q; t.q = q; for (const p of q) G.dazu(p.map(v => v - t.d / 2 - 4), p.map(v => v + t.d / 2 + 4), t); continue; }
  if (t.netz) { [t.lo, t.hi] = kasten(t.netz.P); G.dazu(t.lo.map(v => v - 4), t.hi.map(v => v + 4), t); continue; }
  const u = umfang(t.prisma.kontur), e = [[u.x0, u.y0], [u.x1, u.y0], [u.x1, u.y1], [u.x0, u.y1]].flatMap(([a, b]) => [0, t.t].map(c => [0, 1, 2].map(i => t.o[i] + t.u[i] * a + t.v[i] * b + t.n[i] * c))); t.k = linie(t.prisma.kontur); t.lo2 = t.prisma.loecher.map(linie); [t.lo, t.hi] = kasten(e); G.dazu(t.lo.map(v => v - 4), t.hi.map(v => v + 4), t); } return G; }
/** Liegt p näher als r im oder am Werkstoff? */
function trifft(t, p, r) {
  if (t.rohr) return t.q.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < t.d / 2 + r);
  if (p.some((v, i) => v < t.lo[i] - r || v > t.hi[i] + r)) return false;
  if (t.netz) { let n = 0; const { P, idx } = t.netz; for (let i = 0; i < idx.length; i += 3) { const a = P[idx[i]], b = P[idx[i + 1]], c = P[idx[i + 2]], y = p[1] + 0.0137, z = p[2] + 0.0191, d = (b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2]); if (Math.abs(d) < 1e-12) continue; const s = ((y - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (z - a[2])) / d, q = ((b[1] - a[1]) * (z - a[2]) - (y - a[1]) * (b[2] - a[2])) / d; if (s < 0 || q < 0 || s + q > 1) continue; if (a[0] + s * (b[0] - a[0]) + q * (c[0] - a[0]) > p[0]) n++; } return n % 2 === 1; }
  const e = [p[0] - t.o[0], p[1] - t.o[1], p[2] - t.o[2]], w = e[0] * t.n[0] + e[1] * t.n[1] + e[2] * t.n[2]; if (w < -r || w > t.t + r) return false; const x = e[0] * t.u[0] + e[1] * t.u[1] + e[2] * t.u[2], y = e[0] * t.v[0] + e[1] * t.v[1] + e[2] * t.v[2], imLoch = (a, b) => t.lo2.some(l => drin(l, a, b)), fest = (a, b) => drin(t.k, a, b) && !imLoch(a, b);
  if (w >= 0 && w <= t.t) return fest(x, y) || (r > 0.5 && [[r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => fest(x + a, y + b))); return fest(x, y);
}
export function pruefen(bau, o = {}) {
  const { teile, kabel, stecker, weitere } = sammeln(bau, o), G = gitterAus(teile), S = gitterAus(stecker), aus = { zahl: kabel.length, teile: [], kabel: [], lose: [] }, K = new Gitter(24);
  kabel.forEach((k, i) => { const r = k.d / 2 * TIEF, { q, s, l } = tasten(k.p, 5), rand = Math.min(l * 0.2, 14); k.q = q; k.s = s; k.l = l; const treffer = new Map(); q.forEach((p, j) => { K.dazu(p, p, [i, j]); if (s[j] < rand || s[j] > l - rand) return; const offen = S.bei(p).some(t => t.name === 'Dachdurchführung' && trifft(t, p, 22)); if (offen) return; for (const t of G.bei(p)) if (trifft(t, p, r)) { const e = treffer.get(t.name) || { n: 0, p, weg: t.weg }; e.n++; treffer.set(t.name, e); } });
    for (const [name, e] of treffer) if (name !== 'Gitterrinne' || e.n > 3) aus.teile.push({ kabel: k.name, an: name, laenge: e.n * 5, p: e.p.map(Math.round), weg: k.weg, teil: e.weg }); });
  const paare = new Map(); kabel.forEach((k, i) => k.q.forEach((p, j) => { if (k.s[j] < 24 || k.s[j] > k.l - 24) return; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const [n, m] of K.bei([p[0] + a * 24, p[1] + b * 24, p[2] + c * 24])) { if (n <= i) continue; const o2 = kabel[n], q = o2.q[m]; if (o2.s[m] < 24 || o2.s[m] > o2.l - 24) continue; const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), soll = (k.d + o2.d) / 2; if (d < soll * TIEF) { const key = i + '|' + n, e = paare.get(key) || { a: k.name, b: o2.name, n: 0, p: p.map(Math.round), weg: k.weg }; e.n++; paare.set(key, e); } } }));
  aus.kabel = [...paare.values()];
  for (const k of kabel) for (const [e, name] of [[k.p[0], 'Anfang'], [k.p.at(-1), 'Ende']]) { const nah = [...G.bei(e), ...S.bei(e)].some(t => trifft(t, e, 5)) || [...kabel, ...weitere].some(q => q !== k && [q.p[0], q.p.at(-1)].some(p => Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) < 12)); if (!nah) aus.lose.push({ kabel: k.name, ende: name, p: e.map(Math.round), weg: k.weg }); }
  return aus;
}
/** Kurzfassung: gleiche Fälle zusammengezählt */
export const kurz = a => { const z = (l, f) => { const m = new Map(); for (const e of l) { const k = f(e), q = m.get(k) || { n: 0, e }; q.n++; m.set(k, q); } return [...m].sort((p, q) => q[1].n - p[1].n).map(([k, q]) => `${String(q.n).padStart(5)} × ${k}   z. B. ${q.e.p.join(', ')}`); }; return [`${a.zahl} Kabel`, `Kabel in Bauteilen: ${a.teile.length}`, ...z(a.teile, e => `${e.kabel} → ${e.an} (${e.teil.split(' › ').slice(-1)})`), `Kabel in Kabeln: ${a.kabel.length}`, ...z(a.kabel, e => [e.a, e.b].sort().join(' ↔ ')), `lose Enden: ${a.lose.length}`, ...z(a.lose, e => `${e.kabel} ${e.ende}`)].join('\n'); };
