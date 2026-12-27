/* =====================================================================
   Feld: Ergebnis der Simulation für die Anzeige aufbereiten
   ---------------------------------------------------------------------
   raster(N, T, fluss, { schritt })   gleichmäßiges Raster { nx, ny, nz, von, bis, T, tempo, maske } (Float32, x läuft am schnellsten, dann y, dann z)
   linien(N, T, fluss, raster, { … }) Stromlinien vom Kühler durch den Raum { anzahl, punkte, ort (x, y, z, T je Punkt), zeit (Lage zu gleichen Zeiten), dauer }
   flaecheBei(r, wert)                Isofläche der Temperatur als Dreiecke { ort, normale, index } (Verfahren: Surface Nets)
   wertBei(r, feld, x, y, z)          weich interpolierter Wert an einer Stelle
   Zwischen Zellen mit geschlossener Wand (Schrank, Dach der Einhausung) wird nicht gemittelt, damit Kalt und Warm scharf getrennt bleiben.
   ===================================================================== */
import { zelleBei } from './gitter.js';

export function raster(N, T = N.S.T, fluss = N.S.fluss, { schritt = 0.1, hoechstens = 700000 } = {}) {
  const { G, S, a } = N;
  const { raum } = a;
  const L = [raum.x1 - raum.x0, raum.h, raum.z1 - raum.z0];
  const d = Math.max(schritt, Math.cbrt(L[0] * L[1] * L[2] / hoechstens));
  const [nx, ny, nz] = L.map(l => Math.max(4, Math.min(256, Math.round(l / d))));
  const von = [raum.x0, 0, raum.z0];
  const bis = [raum.x1, raum.h, raum.z1];
  const aus = { nx, ny, nz, von, bis, T: new Float32Array(nx * ny * nz), tempo: new Float32Array(nx * ny * nz), maske: new Uint8Array(nx * ny * nz) };
  // Je Achse: Zelle, Nachbar auf der nahen Seite und Gewicht des Nachbarn
  const karte = [nx, ny, nz].map((n, q) => Array.from({ length: n }, (_, i) => {
    const X = G.achsen[q];
    const x = von[q] + (i + 0.5) * L[q] / n;
    const c = zelleBei(X, x);
    const seite = x >= X.M[c] ? 1 : -1;
    const nb = c + seite;
    const f = nb < 1 || nb > X.n ? 0 : Math.abs(x - X.M[c]) / Math.abs(X.M[nb] - X.M[c]);
    return [c, seite, f];
  }));
  const mitteU = [0, 1, 2].map(q => {
    const u = new Float32Array(G.n);
    const [b, e] = [[1, 2], [0, 2], [0, 1]][q];
    for (let k = 1; k <= G.nz; k++) for (let j = 1; j <= G.ny; j++) for (let i = 1; i <= G.nx; i++) {
      const c = G.nr(i, j, k);
      const p = [i, j, k];
      u[c] = (fluss[q][c] + fluss[q][c + G.schritt[q]]) / 2 / (G.achsen[b].D[p[b]] * G.achsen[e].D[p[e]]);
    }
    return u;
  });
  const { sy, sz } = G;
  const [ox, oy, oz] = S.offen;
  let q = 0;
  for (let k = 0; k < nz; k++) {
    const [ck, sk, fk] = karte[2][k];
    for (let j = 0; j < ny; j++) {
      const [cj, sj, fj] = karte[1][j];
      for (let i = 0; i < nx; i++, q++) {
        const [ci, si, fi] = karte[0][i];
        const c = ci + sy * cj + sz * ck;
        if (S.fest[c]) {
          aus.T[q] = NaN;
          continue;
        }
        aus.maske[q] = 1;
        const wx = ox[si > 0 ? c + 1 : c] ? fi : 0;
        const wy = oy[sj > 0 ? c + sy : c] ? fj : 0;
        const wz = oz[sk > 0 ? c + sz : c] ? fk : 0;
        let t = 0;
        let u = 0;
        let v = 0;
        let w = 0;
        let g = 0;
        for (let e = 0; e < 8; e++) {
          const gx = e & 1 ? wx : 1 - wx;
          const gy = e & 2 ? wy : 1 - wy;
          const gz = e & 4 ? wz : 1 - wz;
          const gew = gx * gy * gz;
          if (gew <= 0) continue;
          const n = c + (e & 1 ? si : 0) + (e & 2 ? sj * sy : 0) + (e & 4 ? sk * sz : 0);
          if (S.fest[n]) continue;
          g += gew;
          t += gew * T[n];
          u += gew * mitteU[0][n];
          v += gew * mitteU[1][n];
          w += gew * mitteU[2][n];
        }
        aus.T[q] = t / g;
        aus.tempo[q] = Math.sqrt(u * u + v * v + w * w) / g;
      }
    }
  }
  fuellenFest(aus);
  return aus;
}
/** Feste Körper mit den Werten der Umgebung füllen, damit Schnitte am Rand nicht ausfransen */
function fuellenFest(r) {
  const { nx, ny, nz, T } = r;
  let summe = 0;
  let zahl = 0;
  for (let q = 0; q < T.length; q++) if (r.maske[q]) {
    summe += T[q];
    zahl++;
  }
  const mittel = zahl ? summe / zahl : 20;
  const schritte = [1, nx, nx * ny];
  for (let lauf = 0; lauf < 2; lauf++) {
    const neu = [];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = i + nx * (j + ny * k);
      if (!Number.isNaN(T[q])) continue;
      let s = 0;
      let n = 0;
      [[i, nx], [j, ny], [k, nz]].forEach(([p, m], e) => {
        if (p > 0 && !Number.isNaN(T[q - schritte[e]])) {
          s += T[q - schritte[e]];
          n++;
        }
        if (p < m - 1 && !Number.isNaN(T[q + schritte[e]])) {
          s += T[q + schritte[e]];
          n++;
        }
      });
      if (n) neu.push(q, s / n);
    }
    for (let e = 0; e < neu.length; e += 2) T[neu[e]] = neu[e + 1];
  }
  for (let q = 0; q < T.length; q++) if (Number.isNaN(T[q])) T[q] = mittel;
}
export function wertBei(r, feld, x, y, z) {
  const lage = (v, q, n) => Math.min(n - 1, Math.max(0, (v - r.von[q]) / (r.bis[q] - r.von[q]) * n - 0.5));
  const [px, py, pz] = [lage(x, 0, r.nx), lage(y, 1, r.ny), lage(z, 2, r.nz)];
  const [i, j, k] = [Math.min(r.nx - 2, Math.floor(px)), Math.min(r.ny - 2, Math.floor(py)), Math.min(r.nz - 2, Math.floor(pz))];
  const [fx, fy, fz] = [px - i, py - j, pz - k];
  const c = i + r.nx * (j + r.ny * k);
  const m = (p, q, f) => p + (q - p) * f;
  const e = r.nx * r.ny;
  const reihe = n => m(feld[n], feld[n + 1], fx);
  return m(m(reihe(c), reihe(c + r.nx), fy), m(reihe(c + e), reihe(c + e + r.nx), fy), fz);
}

/* ---------- Stromlinien ---------- */
/** Eine Bahn Zelle für Zelle (Verfahren nach Pollock): in jeder Zelle ändert sich die Geschwindigkeit linear, Wände werden nie durchquert */
function bahn(G, fest, fluss, start, richtung, { zeitMax = 90, schritteMax = 1500 } = {}) {
  const lage = [...start.ort];
  const zelle = [...start.zelle];
  const punkte = [[lage[0], lage[1], lage[2], 0]];
  let t = 0;
  let ende = 'zeit';
  for (let s = 0; s < schritteMax && t < zeitMax; s++) {
    const c = G.nr(...zelle);
    if (fest[c]) {
      ende = 'geraet';
      break;
    }
    let dt = Infinity;
    let raus = -1;
    let seite = 0;
    const u = [];
    for (let a = 0; a < 3; a++) {
      const X = G.achsen[a];
      const [b, e] = [[1, 2], [0, 2], [0, 1]][a];
      const A = X.D[zelle[a]];
      const F = G.achsen[b].D[zelle[b]] * G.achsen[e].D[zelle[e]];
      const u1 = richtung * fluss[a][c] / F;
      const u2 = richtung * fluss[a][c + G.schritt[a]] / F;
      const x1 = X.L[zelle[a] - 1];
      const x = Math.min(x1 + A, Math.max(x1, lage[a]));
      const g = (u2 - u1) / A;
      const v = u1 + g * (x - x1);
      u[a] = { u1, u2, g, v, x1, A };
      if (Math.abs(v) < 1e-9) continue;
      const ziel = v > 0 ? u2 : u1;
      if (ziel * v <= 0) continue;
      const strecke = v > 0 ? x1 + A - x : x1 - x;
      const zeit = Math.abs(g) > 1e-7 ? Math.log(ziel / v) / g : strecke / v;
      if (zeit >= 0 && zeit < dt) {
        dt = zeit;
        raus = a;
        seite = v > 0 ? 1 : -1;
      }
    }
    if (raus < 0) {
      ende = 'still';
      break;
    }
    // Lange Wege in einer Zelle in Stücke teilen, damit die Bahn rund bleibt
    const teile = Math.min(6, Math.max(1, Math.ceil(dt / 0.4)));
    const anfang = [...lage];
    for (let n = 1; n <= teile; n++) {
      const d = dt * n / teile;
      for (let a = 0; a < 3; a++) {
        const { g, v, x1, A } = u[a];
        const neu = Math.abs(v) < 1e-9 ? anfang[a] : Math.abs(g) > 1e-7 ? anfang[a] + v * (Math.exp(g * d) - 1) / g : anfang[a] + v * d;
        lage[a] = Math.min(x1 + A, Math.max(x1, neu));
      }
      punkte.push([lage[0], lage[1], lage[2], t + d]);
    }
    t += dt;
    lage[raus] = seite > 0 ? u[raus].x1 + u[raus].A : u[raus].x1;
    zelle[raus] += seite;
    if (zelle[raus] < 1 || zelle[raus] > G.achsen[raus].n) break;
  }
  return { punkte, zeit: t, ende };
}
/** Zufall mit festem Anfang: gleiche Eingaben ergeben gleiche Bilder */
function zufall(saat = 7) {
  let s = saat >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function linien(N, T, fluss, r, { anzahl = 900, punkte: P = 128 } = {}) {
  const { G, S } = N;
  const wuerfel = zufall();
  const quellen = [];
  const zellenLage = c => {
    const i = c % G.sy;
    const k = Math.floor(c / G.sz);
    return [i, (c - i - k * G.sz) / G.sy, k];
  };
  for (const k of N.kuehler) if (k.v > 1e-3) for (const f of k.aus) quellen.push({ zelle: zellenLage(f.luft), achse: f.achse, richtung: 1, menge: k.v * f.A / k.aus_ });
  if (N.boden) for (const f of N.boden) if (f.platte) quellen.push({ zelle: zellenLage(f.c), achse: 1, richtung: 1, menge: Math.abs(fluss[1][f.c]) });
  // Dazu Bahnen rückwärts von den Geräten: zeigen, woher ihre Luft kommt
  for (const q of N.racks) for (const s of q.schicht) for (const e of s.elemente) if (e.vGeraet > 1e-5) {
    quellen.push({ zelle: zellenLage(e.vorn), richtung: -1, menge: 0.35 * e.vGeraet });
    quellen.push({ zelle: zellenLage(e.hinten), richtung: 1, menge: 0.25 * e.vGeraet });
  }
  const gesamt = quellen.reduce((s, q) => s + q.menge, 0);
  if (!(gesamt > 0)) return null;
  const ort = [];
  const zeit = [];
  const dauer = [];
  let rest = 0;
  for (const q of quellen) {
    rest += q.menge / gesamt * anzahl;
    while (rest >= 1) {
      rest--;
      const start = { zelle: q.zelle, ort: q.zelle.map((i, a) => G.achsen[a].L[i - 1] + (0.05 + 0.9 * wuerfel()) * G.achsen[a].D[i]) };
      const b = bahn(G, S.fest, fluss, start, q.richtung);
      if (b.punkte.length < 4) continue;
      if (q.richtung < 0) {
        b.punkte.reverse();
        for (const p of b.punkte) p[3] = b.zeit - p[3];
      }
      const weg = [0];
      for (let i = 1; i < b.punkte.length; i++) {
        const [p, v] = [b.punkte[i], b.punkte[i - 1]];
        weg.push(weg[i - 1] + Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]));
      }
      const L = weg.at(-1);
      if (L < 0.5) continue;
      // Punkte gleichmäßig über den Weg, Zeiten dazu als eigene Tabelle
      const knoten = [];
      let i = 1;
      for (let n = 0; n < P; n++) {
        const s = L * n / (P - 1);
        while (i < weg.length - 1 && weg[i] < s) i++;
        const f = weg[i] > weg[i - 1] ? Math.min(1, Math.max(0, (s - weg[i - 1]) / (weg[i] - weg[i - 1]))) : 0;
        knoten.push(b.punkte[i].map((v, a) => b.punkte[i - 1][a] + (v - b.punkte[i - 1][a]) * f));
      }
      for (let lauf = 0; lauf < 2; lauf++) for (let n = 1; n < P - 1; n++) for (let a = 0; a < 3; a++) knoten[n][a] = 0.25 * knoten[n - 1][a] + 0.5 * knoten[n][a] + 0.25 * knoten[n + 1][a];
      for (const k of knoten) ort.push(k[0], k[1], k[2], wertBei(r, r.T, k[0], k[1], k[2]));
      let e = 1;
      for (let n = 0; n < P; n++) {
        const t = knoten[0][3] + b.zeit * n / (P - 1);
        while (e < P - 1 && knoten[e][3] < t) e++;
        const f = knoten[e][3] > knoten[e - 1][3] ? Math.min(1, Math.max(0, (t - knoten[e - 1][3]) / (knoten[e][3] - knoten[e - 1][3]))) : 0;
        zeit.push((e - 1 + f) / (P - 1));
      }
      dauer.push(b.zeit);
    }
  }
  return { anzahl: dauer.length, punkte: P, ort: Float32Array.from(ort), zeit: Float32Array.from(zeit), dauer: Float32Array.from(dauer) };
}

/* ---------- Isofläche ---------- */
export function flaecheBei(r, wert) {
  const { nx, ny, nz, T, maske } = r;
  const d = [0, 1, 2].map(q => (r.bis[q] - r.von[q]) / [nx, ny, nz][q]);
  const heiss = (i, j, k) => {
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return wert - 1;
    const c = i + nx * (j + ny * k);
    return maske[c] ? T[c] : wert - 1;
  };
  const ort = [];
  const normale = [];
  const index = [];
  const nr = new Map();
  const e = nx + 1;
  const g = e * (ny + 1);
  const ecken = new Float32Array(8);
  for (let k = -1; k < nz; k++) for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
    let muster = 0;
    for (let q = 0; q < 8; q++) {
      ecken[q] = heiss(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)) - wert;
      if (ecken[q] > 0) muster |= 1 << q;
    }
    if (muster === 0 || muster === 255) continue;
    let x = 0;
    let y = 0;
    let z = 0;
    let n = 0;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) {
      if (q & b) continue;
      const [p, s] = [ecken[q], ecken[q | b]];
      if ((p > 0) === (s > 0)) continue;
      const f = p / (p - s);
      x += (q & 1) + (b === 1 ? f : 0);
      y += ((q >> 1) & 1) + (b === 2 ? f : 0);
      z += (q >> 2) + (b === 4 ? f : 0);
      n++;
    }
    const c = i + 1 + e * (j + 1) + g * (k + 1);
    nr.set(c, ort.length / 3);
    ort.push(r.von[0] + (i + 0.5 + x / n) * d[0], r.von[1] + (j + 0.5 + y / n) * d[1], r.von[2] + (k + 0.5 + z / n) * d[2]);
    const gx = ecken[1] + ecken[3] + ecken[5] + ecken[7] - ecken[0] - ecken[2] - ecken[4] - ecken[6];
    const gy = ecken[2] + ecken[3] + ecken[6] + ecken[7] - ecken[0] - ecken[1] - ecken[4] - ecken[5];
    const gz = ecken[4] + ecken[5] + ecken[6] + ecken[7] - ecken[0] - ecken[1] - ecken[2] - ecken[3];
    const l = Math.hypot(gx, gy, gz) || 1;
    normale.push(-gx / l, -gy / l, -gz / l);
    // Flächen an den drei Kanten, die von der Ecke 0 ausgehen
    const seite = (b, u, v) => {
      if ((ecken[0] > 0) === (ecken[b] > 0)) return;
      const l4 = [nr.get(c), nr.get(c - u), nr.get(c - u - v), nr.get(c - v)];
      if (l4.some(q => q === undefined)) return;
      if (ecken[0] > 0) index.push(l4[0], l4[1], l4[2], l4[0], l4[2], l4[3]);
      else index.push(l4[0], l4[2], l4[1], l4[0], l4[3], l4[2]);
    };
    seite(1, e, g);
    seite(2, g, 1);
    seite(4, 1, e);
  }
  return { ort: Float32Array.from(ort), normale: Float32Array.from(normale), index: Uint32Array.from(index) };
}
