/* =====================================================================
   Wegnetz: Wohin kommt man von den Raumtüren auf einem Weg bestimmter Breite?
   ---------------------------------------------------------------------
   wegnetz(lage, breite) → { tueren (Zahl der Türen, durch die der Weg beginnt), laenge(x0, x1, z0, z1) kürzester Weg in mm zu einem Punkt in diesem Bereich oder null, weiteste }
   Gerechnet wird die Mitte einer Person: Jedes Hindernis wächst rundum um die halbe Wegbreite. Was übrig bleibt, ist frei. Das ist genau, ohne Raster, und verlangt
   deshalb keine Reihen auf ganzen 100 mm. Das Netz ist nur für die Weglänge auf höchstens 500 mm unterteilt.
   ===================================================================== */
const TEILUNG = 500;
const SPIEL = 1;   // mm: Ein Gang, der genau so breit ist wie verlangt, zählt als frei

function linien(werte, von, bis) {
  const l = [...new Set([von, bis, ...werte.filter(v => v > von && v < bis)])].sort((a, b) => a - b);
  const aus = [];
  l.forEach((v, i) => {
    if (i) {
      const n = Math.ceil((v - l[i - 1]) / TEILUNG);
      for (let k = 1; k < n; k++) aus.push(l[i - 1] + (v - l[i - 1]) * k / n);
    }
    aus.push(v);
  });
  return aus;
}

/** Kleiner Haufen für die Suche nach dem kürzesten Weg */
class Haufen {
  l = [];
  dazu(d, n) {
    const { l } = this;
    let i = l.push([d, n]) - 1;
    while (i && l[(i - 1) >> 1][0] > l[i][0]) {
      const j = (i - 1) >> 1;
      [l[i], l[j]] = [l[j], l[i]];
      i = j;
    }
  }
  kleinstes() {
    const { l } = this;
    const erstes = l[0];
    const letztes = l.pop();
    if (l.length) {
      l[0] = letztes;
      for (let i = 0; ;) {
        let j = 2 * i + 1;
        if (j >= l.length) break;
        if (j + 1 < l.length && l[j + 1][0] < l[j][0]) j++;
        if (l[i][0] <= l[j][0]) break;
        [l[i], l[j]] = [l[j], l[i]];
        i = j;
      }
    }
    return erstes;
  }
}

export function wegnetz(lage, breite) {
  const h = breite / 2 - SPIEL;
  const R = lage.raum;
  const [X0, X1, Z0, Z1] = [R.x0 + h, R.x1 - h, R.z0 + h, R.z1 - h];
  const leer = { tueren: 0, laenge: () => null, weiteste: null };
  if (X1 <= X0 || Z1 <= Z0) return leer;
  const zu = lage.dinge.filter(d => d.eintrag?.aufstellung !== 'aussen').map(({ kasten: k }) => ({ x0: k.x0 - h, x1: k.x1 + h, z0: k.z0 - h, z1: k.z1 + h }));
  const xs = linien(zu.flatMap(k => [k.x0, k.x1]), X0, X1);
  const zs = linien(zu.flatMap(k => [k.z0, k.z1]), Z0, Z1);
  const nx = xs.length - 1;
  const nz = zs.length - 1;
  const mx = i => (xs[i] + xs[i + 1]) / 2;
  const mz = j => (zs[j] + zs[j + 1]) / 2;
  const voll = new Uint8Array(nx * nz);
  for (const k of zu) {
    for (let i = 0; i < nx; i++) {
      if (mx(i) <= k.x0 || mx(i) >= k.x1) continue;
      for (let j = 0; j < nz; j++) if (mz(j) > k.z0 && mz(j) < k.z1) voll[j * nx + i] = 1;
    }
  }
  const weit = new Float64Array(nx * nz).fill(Infinity);
  const haufen = new Haufen();
  const feld = (l, n, v) => {
    if (v < l[0] - 1 || v > l[n] + 1) return -1;
    for (let i = 0; i < n; i++) if (v <= l[i + 1]) return i;
    return n - 1;
  };
  let tueren = 0;
  for (const t of lage.tueren) {
    let offen = false;
    const quer = Math.max(0, (t.objekt.breite - breite) / 2);
    for (const q of quer ? [0, -quer, quer, -quer / 2, quer / 2] : [0]) {
      const [x, z] = t.wand % 2 ? [t.x < 0 ? X0 : X1, t.z + q] : [t.x + q, t.z < 0 ? Z0 : Z1];
      const i = feld(xs, nx, x);
      const j = feld(zs, nz, z);
      if (i < 0 || j < 0 || voll[j * nx + i]) continue;
      offen = true;
      const d = h + Math.hypot(mx(i) - x, mz(j) - z);
      if (d < weit[j * nx + i]) {
        weit[j * nx + i] = d;
        haufen.dazu(d, j * nx + i);
      }
    }
    if (offen) tueren++;
  }
  const frei = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && !voll[j * nx + i];
  while (haufen.l.length) {
    const [d, n] = haufen.kleinstes();
    if (d > weit[n]) continue;
    const i = n % nx;
    const j = (n - i) / nx;
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        if ((!di && !dj) || !frei(i + di, j + dj) || (di && dj && (!frei(i + di, j) || !frei(i, j + dj)))) continue;
        const m = (j + dj) * nx + i + di;
        const neu = d + Math.hypot(mx(i + di) - mx(i), mz(j + dj) - mz(j));
        if (neu < weit[m] - 1e-6) {
          weit[m] = neu;
          haufen.dazu(neu, m);
        }
      }
    }
  }
  let weiteste = null;
  for (let n = 0; n < weit.length; n++) if (weit[n] < Infinity && (!weiteste || weit[n] > weiteste.mm)) weiteste = { mm: weit[n], x: mx(n % nx), z: mz(Math.floor(n / nx)) };
  return {
    tueren,
    weiteste,
    laenge(x0, x1, z0, z1) {
      let best = Infinity;
      for (let i = 0; i < nx; i++) {
        if (xs[i + 1] < x0 || xs[i] > x1) continue;
        for (let j = 0; j < nz; j++) if (zs[j + 1] >= z0 && zs[j] <= z1 && weit[j * nx + i] < best) best = weit[j * nx + i];
      }
      return best < Infinity ? best : null;
    },
  };
}
/** Kommt man vor die Seite r (0 bis 3) eines Kastens? In der Mitte der Seite, eine halbe Wegbreite davor */
export function vorSeite(netz, k, r, breite) {
  const h = breite / 2;
  const mitte = r % 2 ? (k.z0 + k.z1) / 2 : (k.x0 + k.x1) / 2;
  const [von, bis] = [h - 5, h + 100];
  const quer = 200;
  if (r === 0) return netz.laenge(mitte - quer, mitte + quer, k.z1 + von, k.z1 + bis);
  if (r === 2) return netz.laenge(mitte - quer, mitte + quer, k.z0 - bis, k.z0 - von);
  if (r === 1) return netz.laenge(k.x1 + von, k.x1 + bis, mitte - quer, mitte + quer);
  return netz.laenge(k.x0 - bis, k.x0 - von, mitte - quer, mitte + quer);
}
