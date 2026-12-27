/* =====================================================================
   Gitter: rechtwinkliges Rechengitter mit Linien an allen wichtigen Kanten
   ---------------------------------------------------------------------
   linien(von, bis, muss, h)   Gitterlinien in m. muss = Kanten [Lage, Gewicht]; zu nahe Kanten werden zusammengelegt, die wichtigere gewinnt
   neuesGitter(X, Y, Z)        X, Y, Z = Gitterlinien. Rückgabe G mit Zahl der Zellen, Breiten D, Abständen H der Mitten und Mitten M je Achse
   Zelle (i, j, k) mit i = 1 … nx hat die Nummer i + sy · j + sz · k; rundum liegt eine Randschicht (Wand).
   Seitenfläche c einer Achse liegt zwischen der Zelle davor und der Zelle c.
   ===================================================================== */

export function linien(von, bis, muss, h, { eng = 0.4 } = {}) {
  const kanten = [[von, 1e9], [bis, 1e9], ...muss.filter(([x]) => x > von + 1e-6 && x < bis - 1e-6)].sort((a, b) => a[0] - b[0]);
  const fest = [];
  for (const [x, g] of kanten) {
    const letzte = fest.at(-1);
    if (letzte && x - letzte[0] < h * eng) {
      if (g > letzte[1]) fest[fest.length - 1] = [x, g];
    } else fest.push([x, g]);
  }
  const l = [fest[0][0]];
  for (let i = 1; i < fest.length; i++) {
    const a = fest[i - 1][0];
    const b = fest[i][0];
    const n = Math.max(1, Math.round((b - a) / h));
    for (let q = 1; q <= n; q++) l.push(a + (b - a) * q / n);
  }
  return l;
}

function achse(linie) {
  const n = linie.length - 1;
  const D = new Float64Array(n + 2);
  const H = new Float64Array(n + 2);
  const M = new Float64Array(n + 2);
  for (let i = 1; i <= n; i++) {
    D[i] = linie[i] - linie[i - 1];
    M[i] = (linie[i] + linie[i - 1]) / 2;
  }
  D[0] = D[1];
  D[n + 1] = D[n];
  M[0] = linie[0] - D[0] / 2;
  M[n + 1] = linie[n] + D[n] / 2;
  for (let i = 1; i <= n + 1; i++) H[i] = (D[i - 1] + D[i]) / 2;
  H[0] = D[0];
  return { n, D, H, M, L: Float64Array.from(linie) };
}

export function neuesGitter(X, Y, Z) {
  const x = achse(X);
  const y = achse(Y);
  const z = achse(Z);
  const sy = x.n + 2;
  const sz = sy * (y.n + 2);
  const n = sz * (z.n + 2);
  return { nx: x.n, ny: y.n, nz: z.n, sy, sz, n, zellen: x.n * y.n * z.n, x, y, z, achsen: [x, y, z], schritt: [1, sy, sz], nr: (i, j, k) => i + sy * j + sz * k };
}
/** Zelle zu einer Lage in m, begrenzt auf das Gitter */
export function zelleBei(A, x) {
  let a = 1;
  let b = A.n;
  while (a < b) {
    const m = (a + b) >> 1;
    if (x < A.L[m]) b = m;
    else a = m + 1;
  }
  return a;
}
/** Nummer der Gitterlinie, die x am nächsten liegt (0 … n) */
export function linieBei(A, x) {
  let best = 0;
  for (let i = 1; i <= A.n; i++) if (Math.abs(A.L[i] - x) < Math.abs(A.L[best] - x)) best = i;
  return best;
}
