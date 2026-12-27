/* =====================================================================
   Mehrgitter: löst die Druckgleichung auf dem Rechengitter
   ---------------------------------------------------------------------
   Gesucht ist x mit Σ a · (x − x Nachbar) + dg · x = b. a steht je Seitenfläche in ax, ay, az (Fläche zwischen der Zelle und ihrem Vorgänger).
   Verfahren: konjugierte Gradienten, vorkonditioniert mit einem V-Zyklus. Grobe Gitter fassen je 2 × 2 × 2 Zellen zusammen, geglättet wird
   mit Gauß-Seidel (vorwärts, danach rückwärts). Zellen ohne offene Fläche (Wände, Schränke) werden übersprungen.
   mehrgitter(G) → { ax, ay, az, dg, vorbereiten(), loesen(b, x, { genau, hoechstens }) → { runden, rest } }
   ===================================================================== */

function stufe(nx, ny, nz) {
  const mx = nx + 2;
  const my = ny + 2;
  const n = mx * my * (nz + 2);
  const neu = () => new Float32Array(n);
  return { nx, ny, nz, sy: mx, sz: mx * my, n, ax: neu(), ay: neu(), az: neu(), dg: neu(), inv: neu(), x: neu(), b: neu(), r: neu() };
}

/** Kehrwert der Hauptdiagonale */
function diagonale(S) {
  const { nx, ny, nz, sy, sz, ax, ay, az, dg, inv } = S;
  for (let k = 1; k <= nz; k++) {
    for (let j = 1; j <= ny; j++) {
      let c = 1 + sy * j + sz * k;
      for (let i = 1; i <= nx; i++, c++) {
        const d = ax[c] + ax[c + 1] + ay[c] + ay[c + sy] + az[c] + az[c + sz] + dg[c];
        inv[c] = d > 1e-20 ? 1 / d : 0;
      }
    }
  }
}

/** Koeffizienten des groben Gitters: Flächen summieren, der Abstand verdoppelt sich */
function vergroebern(F, C) {
  const hx = C.nx < F.nx;
  const hy = C.ny < F.ny;
  const hz = C.nz < F.nz;
  C.ax.fill(0);
  C.ay.fill(0);
  C.az.fill(0);
  C.dg.fill(0);
  for (let k = 1; k <= F.nz; k++) {
    const K = hz ? (k + 1) >> 1 : k;
    for (let j = 1; j <= F.ny; j++) {
      const J = hy ? (j + 1) >> 1 : j;
      let c = 1 + F.sy * j + F.sz * k;
      const grund = C.sy * J + C.sz * K;
      for (let i = 1; i <= F.nx; i++, c++) {
        const C0 = grund + (hx ? (i + 1) >> 1 : i);
        if (!hx) C.ax[C0] += F.ax[c];
        else if (i & 1) C.ax[C0] += 0.5 * F.ax[c];
        if (!hy) C.ay[C0] += F.ay[c];
        else if (j & 1) C.ay[C0] += 0.5 * F.ay[c];
        if (!hz) C.az[C0] += F.az[c];
        else if (k & 1) C.az[C0] += 0.5 * F.az[c];
        C.dg[C0] += F.dg[c];
      }
    }
  }
}

function vorwaerts(S, x, b) {
  const { nx, ny, nz, sy, sz, ax, ay, az, inv } = S;
  for (let k = 1; k <= nz; k++) {
    for (let j = 1; j <= ny; j++) {
      let c = 1 + sy * j + sz * k;
      for (let i = 1; i <= nx; i++, c++) {
        const d = inv[c];
        if (d === 0) continue;
        x[c] = (b[c] + ax[c] * x[c - 1] + ax[c + 1] * x[c + 1] + ay[c] * x[c - sy] + ay[c + sy] * x[c + sy] + az[c] * x[c - sz] + az[c + sz] * x[c + sz]) * d;
      }
    }
  }
}
function rueckwaerts(S, x, b) {
  const { nx, ny, nz, sy, sz, ax, ay, az, inv } = S;
  for (let k = nz; k >= 1; k--) {
    for (let j = ny; j >= 1; j--) {
      let c = nx + sy * j + sz * k;
      for (let i = nx; i >= 1; i--, c--) {
        const d = inv[c];
        if (d === 0) continue;
        x[c] = (b[c] + ax[c] * x[c - 1] + ax[c + 1] * x[c + 1] + ay[c] * x[c - sy] + ay[c + sy] * x[c + sy] + az[c] * x[c - sz] + az[c + sz] * x[c + sz]) * d;
      }
    }
  }
}
/** r = b − A x, bei b = null r = A x */
function anwenden(S, x, b, r) {
  const { nx, ny, nz, sy, sz, ax, ay, az, inv } = S;
  let summe = 0;
  for (let k = 1; k <= nz; k++) {
    for (let j = 1; j <= ny; j++) {
      let c = 1 + sy * j + sz * k;
      for (let i = 1; i <= nx; i++, c++) {
        const d = inv[c];
        if (d === 0) {
          r[c] = 0;
          continue;
        }
        const a = x[c] / d - (ax[c] * x[c - 1] + ax[c + 1] * x[c + 1] + ay[c] * x[c - sy] + ay[c + sy] * x[c + sy] + az[c] * x[c - sz] + az[c + sz] * x[c + sz]);
        const q = b ? b[c] - a : a;
        r[c] = q;
        summe += q * q;
      }
    }
  }
  return summe;
}
function abwaerts(F, C) {
  const hx = C.nx < F.nx;
  const hy = C.ny < F.ny;
  const hz = C.nz < F.nz;
  C.b.fill(0);
  for (let k = 1; k <= F.nz; k++) {
    const K = hz ? (k + 1) >> 1 : k;
    for (let j = 1; j <= F.ny; j++) {
      const J = hy ? (j + 1) >> 1 : j;
      let c = 1 + F.sy * j + F.sz * k;
      const grund = C.sy * J + C.sz * K;
      for (let i = 1; i <= F.nx; i++, c++) C.b[grund + (hx ? (i + 1) >> 1 : i)] += F.r[c];
    }
  }
}
function aufwaerts(C, F, x) {
  const hx = C.nx < F.nx;
  const hy = C.ny < F.ny;
  const hz = C.nz < F.nz;
  for (let k = 1; k <= F.nz; k++) {
    const K = hz ? (k + 1) >> 1 : k;
    for (let j = 1; j <= F.ny; j++) {
      const J = hy ? (j + 1) >> 1 : j;
      let c = 1 + F.sy * j + F.sz * k;
      const grund = C.sy * J + C.sz * K;
      for (let i = 1; i <= F.nx; i++, c++) if (F.inv[c] !== 0) x[c] += C.x[grund + (hx ? (i + 1) >> 1 : i)];
    }
  }
}

export function mehrgitter({ nx, ny, nz }) {
  const stufen = [stufe(nx, ny, nz)];
  while (Math.max(stufen.at(-1).nx, stufen.at(-1).ny, stufen.at(-1).nz) > 2) {
    const s = stufen.at(-1);
    const halb = q => (q > 2 ? (q + 1) >> 1 : q);
    stufen.push(stufe(halb(s.nx), halb(s.ny), halb(s.nz)));
  }
  const fein = stufen[0];
  const { n } = fein;
  const z = new Float32Array(n);
  const p = new Float32Array(n);
  const q = new Float32Array(n);
  const rest = new Float32Array(n);

  function zyklus(nr, x, b) {
    const S = stufen[nr];
    x.fill(0);
    if (nr === stufen.length - 1) {
      for (let i = 0; i < 12; i++) {
        vorwaerts(S, x, b);
        rueckwaerts(S, x, b);
      }
      return;
    }
    vorwaerts(S, x, b);
    anwenden(S, x, b, S.r);
    const C = stufen[nr + 1];
    abwaerts(S, C);
    zyklus(nr + 1, C.x, C.b);
    aufwaerts(C, S, x);
    rueckwaerts(S, x, b);
  }
  const mal = (a, b) => {
    let s = 0;
    for (let c = 0; c < n; c++) s += a[c] * b[c];
    return s;
  };
  return {
    ax: fein.ax,
    ay: fein.ay,
    az: fein.az,
    dg: fein.dg,
    stufen: stufen.length,
    /** Nach jeder Änderung der Koeffizienten aufrufen */
    vorbereiten() {
      diagonale(fein);
      for (let i = 1; i < stufen.length; i++) {
        vergroebern(stufen[i - 1], stufen[i]);
        diagonale(stufen[i]);
      }
    },
    loesen(b, x, { genau = 0.05, hoechstens = 20 } = {}) {
      const r0 = Math.sqrt(anwenden(fein, x, b, rest));
      if (!(r0 > 1e-14)) return { runden: 0, rest: 0 };
      let rho = 0;
      let r = r0;
      for (let runde = 1; runde <= hoechstens; runde++) {
        zyklus(0, z, rest);
        const neu = mal(rest, z);
        const beta = runde === 1 ? 0 : neu / rho;
        rho = neu;
        for (let c = 0; c < n; c++) p[c] = z[c] + beta * p[c];
        anwenden(fein, p, null, q);
        const nenner = mal(p, q);
        if (!(nenner > 0)) return { runden: runde, rest: r / r0 };
        const alpha = rho / nenner;
        let summe = 0;
        for (let c = 0; c < n; c++) {
          x[c] += alpha * p[c];
          const w = rest[c] - alpha * q[c];
          rest[c] = w;
          summe += w * w;
        }
        r = Math.sqrt(summe);
        if (r < genau * r0) return { runden: runde, rest: r / r0 };
      }
      return { runden: hoechstens, rest: r / r0 };
    },
  };
}
