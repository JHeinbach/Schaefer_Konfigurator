/* =====================================================================
   Körper messen: Welche Teile eines Baus stecken ineinander?
   ---------------------------------------------------------------------
   Jedes Teil besteht aus Körpern: Prisma (Blech, Profil, Drehteil), Netz (Zukaufteil aus CAD) oder Rohrstück. Für jedes Paar, dessen Hüllen
   sich überdecken, wird nur der gemeinsame Bereich fein abgetastet. Ein Punkt zählt, wenn er in beiden Körpern mindestens RAND unter der
   Oberfläche liegt. Flächen, die sich nur berühren, zählen also nicht. Kabel prüft durchdringung.mjs.
   koerperAus(bau, o)      alle Körper in Raumlage. o: { tueren 0–1, auszuege 0–1, genau: Bausteine in voller Fassung, ohne: Muster-Filter }
   ueberschneidungen(l, o) Liste { a, b, tiefe, ort, wegA, wegB, n }. o: { nur(a, b): Vorauswahl der Paare }
   passend: Alle Berührstellen des Paares liegen auf einer gemeinsamen Achse oder die Achsen schneiden sich (Rohr im Fitting, Abzweig).
   Der Aufruf für alle Produkte steht in koerper-pruefen.mjs, die erlaubten Paare in koerper-erlaubt.mjs.
   ===================================================================== */
import { kreuz, umfang, lageVon, anwenden, leitungsPunkte } from './bau/kern.js';
import { koerper } from './bau/koerper.js';

const RAND = 0.35;
const KEIN_KOERPER = /^Luftpfeil|^Strömung/; // reine Darstellung
const ZELLE = 120;
const EINS = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const drehen = (m, v) => [0, 1, 2].map(i => m.x[i] * v[0] + m.y[i] * v[1] + m.z[i] * v[2]);
const mal = (m, l) => ({ o: anwenden(m, l.o), x: drehen(m, l.x), y: drehen(m, l.y), z: drehen(m, l.z) });

/* ---------- Formen: innen(x, y, z, rand) in eigenen Achsen ---------- */

/** Kreisbögen einer Kontur in kurze Geraden auflösen */
function linie(kontur) {
  return kontur.flatMap((a, i) => {
    const c = kontur[(i + 1) % kontur.length];
    if (!a.b) return [[a.x, a.y]];
    const w = 4 * Math.atan(a.b);
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const l = Math.hypot(dx, dy) || 1e-9;
    const r = l / 2 / Math.sin(w / 2);
    const h = r * Math.cos(w / 2);
    const mx = (a.x + c.x) / 2 - dy / l * h;
    const my = (a.y + c.y) / 2 + dx / l * h;
    const w0 = Math.atan2(a.y - my, a.x - mx);
    const n = Math.max(2, Math.ceil(Math.abs(w) / Math.min(0.5, 2 * Math.acos(1 - 0.12 / Math.max(0.3, Math.abs(r)))))); // höchstens 0,12 mm neben dem Bogen
    return Array.from({ length: n }, (_, j) => [mx + Math.abs(r) * Math.cos(w0 + w * j / n), my + Math.abs(r) * Math.sin(w0 + w * j / n)]);
  });
}
function drin(l, x, y) {
  let d = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const a = l[i];
    const c = l[j];
    if ((a[1] > y) !== (c[1] > y) && x < (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) + a[0]) d = !d;
  }
  return d;
}
const formen = new WeakMap();
function prismaForm(p) {
  let f = formen.get(p);
  if (f) return f;
  const u = umfang(p.kontur);
  const aussen = linie(p.kontur);
  const loecher = (p.loecher || []).map(k => ({ u: umfang(k), l: linie(k) }));
  const fest = (x, y) => drin(aussen, x, y) && !loecher.some(q => x > q.u.x0 && x < q.u.x1 && y > q.u.y0 && y < q.u.y1 && drin(q.l, x, y));
  f = {
    lo: [u.x0, u.y0, 0],
    hi: [u.x1, u.y1, p.t],
    innen(x, y, z, rand) {
      const r = Math.min(rand, p.t / 2 - 0.02);
      return z >= r && z <= p.t - r && fest(x, y) && fest(x + rand, y) && fest(x - rand, y) && fest(x, y + rand) && fest(x, y - rand);
    },
  };
  formen.set(p, f);
  return f;
}
/** Geschlossenes Netz: Strahl in x-Richtung, ungerade Zahl von Schnitten = innen. Dreiecke liegen nach y und z in Fächern */
function netzForm(k) {
  let f = formen.get(k);
  if (f) return f;
  const { pos, idx } = k;
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], pos[i]);
    hi[i % 3] = Math.max(hi[i % 3], pos[i]);
  }
  const N = 40;
  const gy = (hi[1] - lo[1]) / N || 1;
  const gz = (hi[2] - lo[2]) / N || 1;
  const fach = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const y = [pos[a + 1], pos[b + 1], pos[c + 1]];
    const z = [pos[a + 2], pos[b + 2], pos[c + 2]];
    for (let m = Math.floor((Math.min(...y) - lo[1]) / gy); m <= Math.floor((Math.max(...y) - lo[1]) / gy); m++) {
      for (let n = Math.floor((Math.min(...z) - lo[2]) / gz); n <= Math.floor((Math.max(...z) - lo[2]) / gz); n++) {
        const key = m * 1000 + n;
        if (!fach.has(key)) fach.set(key, []);
        fach.get(key).push(a, b, c);
      }
    }
  }
  const punkt = (x, y0, z0) => {
    const y = y0 + 0.00137;
    const z = z0 + 0.00191;
    const l = fach.get(Math.floor((y - lo[1]) / gy) * 1000 + Math.floor((z - lo[2]) / gz));
    if (!l) return false;
    let n = 0;
    for (let i = 0; i < l.length; i += 3) {
      const [a, b, c] = [l[i], l[i + 1], l[i + 2]];
      const by = pos[b + 1] - pos[a + 1];
      const bz = pos[b + 2] - pos[a + 2];
      const cy = pos[c + 1] - pos[a + 1];
      const cz = pos[c + 2] - pos[a + 2];
      const d = by * cz - cy * bz;
      if (Math.abs(d) < 1e-12) continue;
      const s = ((y - pos[a + 1]) * cz - cy * (z - pos[a + 2])) / d;
      const r = (by * (z - pos[a + 2]) - (y - pos[a + 1]) * bz) / d;
      if (s < 0 || r < 0 || s + r > 1) continue;
      if (pos[a] + s * (pos[b] - pos[a]) + r * (pos[c] - pos[a]) > x) n++;
    }
    return n % 2 === 1;
  };
  f = {
    lo,
    hi,
    innen: (x, y, z, r) => punkt(x, y, z) && punkt(x + r, y, z) && punkt(x - r, y, z) && punkt(x, y + r, z) && punkt(x, y - r, z) && punkt(x, y, z + r) && punkt(x, y, z - r),
  };
  formen.set(k, f);
  return f;
}
const rohrForm = (d, l, innen) => ({
  lo: [-d / 2, -d / 2, 0],
  hi: [d / 2, d / 2, l],
  innen(x, y, z, rand) {
    const r = Math.hypot(x, y);
    return z >= 0 && z <= l && r <= d / 2 - rand && (!innen || r >= innen / 2 + rand);
  },
});

/** Mittelachse eines runden Körpers in eigenen Achsen: [x, y] oder null */
function mitteVon(p) {
  const u = umfang(p.kontur);
  const rund = Math.abs(u.x1 - u.x0 - u.y1 + u.y0) < 0.6 && p.kontur.every(q => q.b) || p.kontur.length === 6;
  return rund ? [(u.x0 + u.x1) / 2, (u.y0 + u.y1) / 2] : null;
}
/** Liegen zwei runde Körper auf einer Achse, oder schneiden sich ihre Achsen? */
function passend(a, b) {
  if (!a.achse || !b.achse) return false;
  const d = a.achse.map((q, i) => b.achse[i] - q);
  const n = kreuz(a.n, b.n);
  const s = Math.hypot(...n);
  const abstand = s < 0.03 ? Math.hypot(...kreuz(d, a.n)) : Math.abs(d.reduce((w, q, i) => w + q * n[i], 0)) / s;
  return abstand < 2.5;
}

/* ---------- Körper sammeln ---------- */

export function koerperAus(bau, { tueren = 0, auszuege = 0, genau = false, ohne = null } = {}) {
  const l = [];
  let teilNr = 0;
  const setzen = (form, o, u, v, info, mitte = null) => {
    const n = kreuz(u, v);
    const achse = mitte && o.map((q, i) => q + u[i] * mitte[0] + v[i] * mitte[1]);
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    for (const a of [form.lo[0], form.hi[0]]) for (const b of [form.lo[1], form.hi[1]]) for (const c of [form.lo[2], form.hi[2]]) {
      for (let i = 0; i < 3; i++) {
        const w = o[i] + u[i] * a + v[i] * b + n[i] * c;
        lo[i] = Math.min(lo[i], w);
        hi[i] = Math.max(hi[i], w);
      }
    }
    l.push({ ...info, form, o, u, v, n, lo, hi, achse });
  };
  const gang = (g0, m, weg, eigen) => {
    if (g0.muster && ohne?.test(g0.muster)) return;
    const g = genau && g0.muster && g0.grob ? bau.genau(g0.muster) || g0 : g0;
    const wege = [...weg, g0.name];
    const hier = { ...eigen, gruppe: `${eigen.gruppe}/${eigen.nr}`, wege };
    if (g0.muster) hier.muster = eigen.muster || g0.muster;
    if (g0.muster) hier.bausteine = [...eigen.bausteine, g0.muster];
    if (g0.muster && !eigen.muster) hier.einheit = hier.gruppe;
    if (g0.bewegung) {
      const { art, winkel = 0, weg: strecke = 0, achse = 'z' } = g0.bewegung;
      const tuer = art === 'tuer';
      const stand = tuer ? tueren : auszuege;
      if (stand) hier.bewegt = `${eigen.bewegt}/${hier.gruppe}`;
      if (tuer) hier.tuer ||= hier.gruppe; // gleiche Tür in jeder Stellung
      const schub = [0, 0, 0];
      schub[{ x: 0, y: 1, z: 2 }[achse]] = tuer ? 0 : strecke * stand;
      m = mal(m, lageVon(tuer ? { pos: [0, 0, 0], dreh: [0, -winkel * stand, 0] } : { pos: schub, dreh: [0, 0, 0] }));
    }
    for (const t of g.teile) {
      if (t.schild || KEIN_KOERPER.test(t.name)) continue;
      const info = { teil: ++teilNr, name: t.name, stoff: t.stoff, still: t.still, weg: wege.join(' › '), gruppe: hier.gruppe, einheit: hier.einheit || '', bewegt: hier.bewegt, tuer: hier.tuer || '', bausteine: hier.bausteine };
      if (t.rohr) {
        if (t.rohr.teile) continue;
        const p = leitungsPunkte(t.rohr.punkte, t.rohr.ecke, 4).map(q => anwenden(m, q));
        for (let i = 1; i < p.length; i++) {
          const d = p[i].map((q, j) => q - p[i - 1][j]);
          const s = Math.hypot(...d);
          if (s < 0.01) continue;
          const n = d.map(q => q / s);
          const hilf = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
          const roh = kreuz(n, hilf);
          const u = roh.map(q => q / Math.hypot(...roh));
          setzen(rohrForm(t.rohr.d, s, t.rohr.innen), p[i - 1], u, kreuz(n, u), { ...info, rohr: true }, [0, 0]);
        }
        continue;
      }
      if (t.cad) {
        const k = koerper(t.cad.id)?.[t.cad.i];
        if (k?.pos) setzen(netzForm(k), anwenden(m, t.cad.o), drehen(m, t.cad.u), drehen(m, t.cad.v), info);
        continue;
      }
      for (const p of t.prismen || []) setzen(prismaForm(p), anwenden(m, p.o), drehen(m, p.u), drehen(m, p.v), info, mitteVon(p));
    }
    g.kinder.forEach((k, i) => gang(k, mal(m, lageVon(k)), wege, { ...hier, nr: i }));
  };
  gang(bau.wurzel, EINS, [], { gruppe: '', nr: 0, bewegt: '', einheit: '', muster: '', bausteine: [] });
  return l;
}

/* ---------- Paare messen ---------- */

/** Gemeinsamer Bereich der Hüllen in den Achsen von k: [lo, hi] oder null */
function bereich(k, lo, hi) {
  const a = [...k.form.lo];
  const b = [...k.form.hi];
  [k.u, k.v, k.n].forEach((achse, i) => {
    let kl = 0;
    let gr = 0;
    for (let j = 0; j < 3; j++) {
      const p = (lo[j] - k.o[j]) * achse[j];
      const q = (hi[j] - k.o[j]) * achse[j];
      kl += Math.min(p, q);
      gr += Math.max(p, q);
    }
    a[i] = Math.max(a[i], kl);
    b[i] = Math.min(b[i], gr);
  });
  return b.every((q, i) => q > a[i]) ? [a, b] : null;
}
function messen(a, b) {
  const lo = a.lo.map((q, i) => Math.max(q, b.lo[i]));
  const hi = a.hi.map((q, i) => Math.min(q, b.hi[i]));
  let [p, q] = [a, b];
  let r = bereich(a, lo, hi);
  const r2 = bereich(b, lo, hi);
  if (!r || !r2) return null;
  const inhalt = ([c, d]) => d.reduce((s, w, i) => s * (w - c[i]), 1);
  if (inhalt(r2) < inhalt(r) * 0.98) [p, q, r] = [b, a, r2];
  const laenge = r[1].map((w, i) => w - r[0][i]);
  if (laenge.some(w => w < 0.05)) return null;
  // Abstand der Punkte: fein bei kleinen Bereichen, höchstens 30.000 Punkte
  let schritt = 1.2;
  let zahl;
  for (;;) {
    zahl = laenge.map(w => Math.max(3, Math.ceil(w / schritt)));
    if (zahl[0] * zahl[1] * zahl[2] <= 30000) break;
    schritt *= 1.25;
  }
  const m0 = [1e9, 1e9, 1e9];
  const m1 = [-1e9, -1e9, -1e9];
  let n = 0;
  let ort = null;
  const rand = RAND;
  for (let i = 0; i < zahl[0]; i++) for (let j = 0; j < zahl[1]; j++) for (let k = 0; k < zahl[2]; k++) {
    const x = r[0][0] + laenge[0] * (i + 0.5) / zahl[0];
    const y = r[0][1] + laenge[1] * (j + 0.5) / zahl[1];
    const z = r[0][2] + laenge[2] * (k + 0.5) / zahl[2];
    const w0 = p.o[0] + p.u[0] * x + p.v[0] * y + p.n[0] * z;
    const w1 = p.o[1] + p.u[1] * x + p.v[1] * y + p.n[1] * z;
    const w2 = p.o[2] + p.u[2] * x + p.v[2] * y + p.n[2] * z;
    const e0 = w0 - q.o[0];
    const e1 = w1 - q.o[1];
    const e2 = w2 - q.o[2];
    const c = e0 * q.n[0] + e1 * q.n[1] + e2 * q.n[2];
    if (c < q.form.lo[2] || c > q.form.hi[2]) continue;
    const d0 = e0 * q.u[0] + e1 * q.u[1] + e2 * q.u[2];
    const d1 = e0 * q.v[0] + e1 * q.v[1] + e2 * q.v[2];
    if (d0 < q.form.lo[0] || d0 > q.form.hi[0] || d1 < q.form.lo[1] || d1 > q.form.hi[1]) continue;
    if (!p.form.innen(x, y, z, rand) || !q.form.innen(d0, d1, c, rand)) continue;
    n++;
    ort ||= [w0, w1, w2];
    [x, y, z].forEach((w, s) => {
      m0[s] = Math.min(m0[s], w);
      m1[s] = Math.max(m1[s], w);
    });
  }
  if (!n) return null;
  const tiefe = Math.min(...m1.map((w, i) => Math.min(laenge[i], w - m0[i] + laenge[i] / zahl[i] + 2 * RAND)));
  return { n, tiefe, ort };
}
/** Alle Paare, die ineinanderstecken, je Paar von Teilen nur einmal */
export function ueberschneidungen(l, { nur = null } = {}) {
  const gitter = new Map();
  const f = q => Math.floor(q / ZELLE);
  const paare = new Map();
  l.forEach((k, nr) => {
    k.nr = nr;
    for (let a = f(k.lo[0]); a <= f(k.hi[0]); a++) for (let b = f(k.lo[1]); b <= f(k.hi[1]); b++) for (let c = f(k.lo[2]); c <= f(k.hi[2]); c++) {
      const key = (a + 500) * 1e6 + (b + 500) * 1e3 + c + 500;
      const liste = gitter.get(key);
      if (!liste) {
        gitter.set(key, [k]);
        continue;
      }
      for (const q of liste) {
        if (q.teil === k.teil) continue;
        // Jedes Paar nur in der Zelle, in der der gemeinsame Bereich beginnt
        if (f(Math.max(k.lo[0], q.lo[0])) !== a || f(Math.max(k.lo[1], q.lo[1])) !== b || f(Math.max(k.lo[2], q.lo[2])) !== c) continue;
        if (Math.min(k.hi[0], q.hi[0]) - Math.max(k.lo[0], q.lo[0]) < 0.05 || Math.min(k.hi[1], q.hi[1]) - Math.max(k.lo[1], q.lo[1]) < 0.05 || Math.min(k.hi[2], q.hi[2]) - Math.max(k.lo[2], q.lo[2]) < 0.05) continue;
        if (nur && !nur(q, k)) continue;
        const e = messen(q, k);
        if (!e) continue;
        const s = `${q.teil}|${k.teil}`;
        const alt = paare.get(s);
        if (alt) {
          alt.n += e.n;
          alt.passend &&= passend(q, k);
          alt.tiefe = Math.max(alt.tiefe, e.tiefe);
        } else paare.set(s, { a: q.name, b: k.name, wegA: q.weg, wegB: k.weg, ...e, passend: passend(q, k), k: [q, k] });
      }
      liste.push(k);
    }
  });
  return [...paare.values()];
}
