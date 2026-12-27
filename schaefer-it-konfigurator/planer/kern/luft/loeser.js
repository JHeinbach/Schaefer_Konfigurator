/* =====================================================================
   Löser: Luftströmung und Temperatur auf einem Gitter (gitter.js)
   ---------------------------------------------------------------------
   Gleichungen: unverdichtbare Luft, Auftrieb nach Boussinesq, Wirbelzähigkeit nach Chen und Xu 1998 (ν = 0,03874 · |u| · Wandabstand).
   Verfahren: versetztes Gitter, Transport stromaufwärts mit begrenzter Korrektur zweiter Ordnung (van Leer), Druckkorrektur nach SIMPLEC mit
   Mehrgitter. Stationär mit örtlichem Zeitschritt (traegheit), zeitabhängig mit festem dt. Druck p steht als p/ρ in m²/s².

   loeser(G, stoff) → S mit
     fest[c]        1 = Wand oder Schrank          offen[a][c]   1 = Luft strömt frei durch die Fläche (Achse a: 0 x, 1 y, 2 z)
     verlust[a][c]  halber Druckverlustbeiwert     u[a], fluss[a]  Geschwindigkeit (m/s) und Luftmenge (m³/s) je Fläche
     p, T, nu       Druck, Temperatur °C, Zähigkeit   tfest[c]   1 = Temperatur vorgegeben     pin[c] 1 = Druck 0 (Auslass)
     quelle[c]      Wärme in K · m³/s (= W / (ρ cp))    leit[c], leitT[c]   zusätzlicher Wärmeübergang an eine feste Temperatur (m³/s, °C)
     elemente       Flächen mit eigener Kennlinie (Gerätelüfter, Kühler, Undichtheiten), siehe elementNeu()
     umleitung      [{ achse, c, menge }] andere Luftmenge für den Wärmetransport als für die Masse (Gegenstrom in einem Schrank)
     fertigstellen()  nach dem Aufbau: Wandabstand rechnen     runde({ dt, traegheit, … })  ein Schritt → { masse }
   ===================================================================== */
import { mehrgitter } from './mehrgitter.js';

export const LUFT = { rho: 1.2, cp: 1006, nu: 1.51e-5, prandtl: 0.71, prandtlTurbulent: 0.9, beta: 1 / 300, g: 9.81 };
const CHEN_XU = 0.03874;

export function loeser(G, { nu0 = LUFT.nu, prandtl = LUFT.prandtl, prandtlTurbulent = LUFT.prandtlTurbulent, auftrieb = LUFT.g * LUFT.beta, tRef = 24, turbulent = true, rho = LUFT.rho } = {}) {
  const { nx, ny, nz, sy, sz, n, achsen, schritt } = G;
  const f32 = () => new Float32Array(n);
  const drei = () => [f32(), f32(), f32()];
  const S = {
    G, tRef, auftrieb, nu0,
    fest: new Uint8Array(n).fill(1), tfest: new Uint8Array(n), pin: new Uint8Array(n),
    offen: drei(), verlust: drei(), u: drei(), fluss: drei(),
    p: f32(), T: f32().fill(tRef), nu: f32().fill(nu0), abstand: f32(), quelle: f32(), leit: f32(), leitT: f32(),
    elemente: [], umleitung: [], alt: null, runden: 0,
  };
  for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) S.fest.fill(0, 1 + sy * j + sz * k, 1 + nx + sy * j + sz * k);
  const mg = mehrgitter(G);
  const koeff = [mg.ax, mg.ay, mg.az];
  const b = f32();
  const dp = f32();
  let richtung = 0;

  /* ---------- Aufbau ---------- */
  const flaeche = (a, i, j, k) => (a === 0 ? achsen[1].D[j] * achsen[2].D[k] : a === 1 ? achsen[0].D[i] * achsen[2].D[k] : achsen[0].D[i] * achsen[1].D[j]);
  S.flaeche = flaeche;
  /** Fläche mit Kennlinie. sinn 1 = Luft strömt in Richtung der Achse. v0 = Luftmenge ohne Gegendruck (m³/s), pa = Druck der Lüfter (Pa), leck = Spaltfläche / √(ζ/2) in m² */
  S.elementNeu = ({ achse, c, sinn = 1, v0 = 0, pa = 50, leck = 0, art = '' }) => {
    const e = { achse, c, sinn, v0, pa, leck, art, vGeraet: 0, vSpalt: 0, faktor: 1 };
    S.offen[achse][c] = 0;
    S.elemente.push(e);
    return e;
  };
  /** Vorgegebene Geschwindigkeit auf einer Fläche (Zuluft) */
  S.vorgabe = (achse, c, tempo, A) => {
    S.offen[achse][c] = 0;
    S.u[achse][c] = tempo;
    S.fluss[achse][c] = tempo * A;
  };
  /** Alle Flächen zwischen zwei Luftzellen öffnen, die nicht schon geschlossen wurden (zu[a][c] = 1) */
  S.oeffnen = zu => {
    for (let a = 0; a < 3; a++) {
      const s = schritt[a];
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
        const c = i + sy * j + sz * k;
        S.offen[a][c] = !S.fest[c] && !S.fest[c - s] && !zu?.[a][c] ? 1 : 0;
      }
    }
  };
  S.fertigstellen = () => {
    if (turbulent) wandabstand();
  };

  /** Wandabstand aus ∇²φ = −1 (Spalding): nahe an Flächen genau, in Raummitte etwas daneben */
  function wandabstand() {
    const phi = f32();
    mg.dg.fill(0);
    for (let a = 0; a < 3; a++) {
      const s = schritt[a];
      const K = koeff[a];
      K.fill(0);
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
        const c = i + sy * j + sz * k;
        if (S.fest[c]) continue;
        const q = a === 0 ? i : a === 1 ? j : k;
        const A = flaeche(a, i, j, k);
        if (S.offen[a][c]) K[c] = A / achsen[a].H[q];
        else mg.dg[c] += 2 * A / achsen[a].D[q];
        if (!S.offen[a][c + s]) mg.dg[c] += 2 * A / achsen[a].D[q];
      }
    }
    for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
      const c = i + sy * j + sz * k;
      b[c] = S.fest[c] ? 0 : achsen[0].D[i] * achsen[1].D[j] * achsen[2].D[k];
    }
    mg.vorbereiten();
    mg.loesen(b, phi, { genau: 1e-3, hoechstens: 40 });
    for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
      const c = i + sy * j + sz * k;
      if (S.fest[c]) continue;
      let g2 = 0;
      for (let a = 0; a < 3; a++) {
        const s = schritt[a];
        const q = a === 0 ? i : a === 1 ? j : k;
        const vor = S.offen[a][c] ? (phi[c] + phi[c - s]) / 2 : 0;
        const nach = S.offen[a][c + s] ? (phi[c] + phi[c + s]) / 2 : 0;
        g2 += ((nach - vor) / achsen[a].D[q]) ** 2;
      }
      S.abstand[c] = Math.max(0, Math.sqrt(g2 + 2 * phi[c]) - Math.sqrt(g2));
    }
  }

  /* ---------- Turbulenz ---------- */
  function zaehigkeit(gewicht) {
    const [u, v, w] = S.u;
    const { nu, abstand, fest } = S;
    for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) {
      let c = 1 + sy * j + sz * k;
      for (let i = 1; i <= nx; i++, c++) {
        if (fest[c]) continue;
        const a = u[c] + u[c + 1];
        const e = v[c] + v[c + sy];
        const o = w[c] + w[c + sz];
        const neu = nu0 + CHEN_XU * 0.5 * Math.sqrt(a * a + e * e + o * o) * abstand[c];
        nu[c] += gewicht * (neu - nu[c]);
      }
    }
  }

  /* ---------- Impuls ---------- */
  /** Eine Gauß-Seidel-Runde für die Geschwindigkeit längs Achse a. t1 läuft mit der inneren Schleife (x), außer bei a = 0 */
  function impuls(a, { dt, traegheit, dtMax, ordnung }, lauf) {
    const b1 = a === 0 ? 1 : 0;
    const b2 = a === 2 ? 1 : 2;
    const s = schritt[a];
    const t = schritt[b1];
    const q = schritt[b2];
    const u = S.u[a];
    const F0 = S.fluss[a];
    const F1 = S.fluss[b1];
    const F2 = S.fluss[b2];
    const O0 = S.offen[a];
    const O1 = S.offen[b1];
    const O2 = S.offen[b2];
    const Z = S.verlust[a];
    const D0 = achsen[a].D;
    const H0 = achsen[a].H;
    const D1 = achsen[b1].D;
    const H1 = achsen[b1].H;
    const D2 = achsen[b2].D;
    const H2 = achsen[b2].H;
    const { nu, p, T } = S;
    const alt = S.alt?.u[a];
    const K = koeff[a];
    const o1 = a === 0 ? 1 : 0;
    const p1 = a === 0 ? 0 : 1;
    const heben = a === 1 ? auftrieb : 0;
    const ri = lauf & 1;
    const rj = lauf & 2;
    const rk = lauf & 4;
    const ci = ri ? -1 : 1;
    for (let kk = 1; kk <= nz; kk++) {
      const k = rk ? nz + 1 - kk : kk;
      for (let jj = 1; jj <= ny; jj++) {
        const j = rj ? ny + 1 - jj : jj;
        const o0 = a === 1 ? j : a === 2 ? k : 0;
        const p0 = a === 0 ? j : 0;
        const q0 = a === 2 ? j : k;
        const w2 = D2[q0];
        const h2u = H2[q0];
        const h2o = H2[q0 + 1];
        let i = ri ? nx : 1;
        let c = i + sy * j + sz * k;
        for (let z = 0; z < nx; z++, i += ci, c += ci) {
          if (O0[c] === 0) continue;
          const oi = o0 + o1 * i;
          const ti = p0 + p1 * i;
          const dW = D0[oi - 1];
          const dE = D0[oi];
          const h = H0[oi];
          const w1 = D1[ti];
          const A = w1 * w2;
          const cw = c - s;
          const uc = u[c];
          const uw = u[cw];
          const ue = u[c + s];
          let korr = 0;
          // Längs der Achse: Flächen in der Mitte der Zellen
          const fe = 0.5 * (F0[c] + F0[c + s]);
          const fw = 0.5 * (F0[cw] + F0[c]);
          let ae = nu[c] * A / dE;
          let aw = nu[cw] * A / dW;
          if (fe >= 0) korr -= fe * begrenzt(uw, uc, ue);
          else {
            ae -= fe;
            korr -= fe * begrenzt(u[c + s + s], ue, uc);
          }
          if (fw >= 0) {
            aw += fw;
            korr += fw * begrenzt(u[cw - s], uw, uc);
          } else korr += fw * begrenzt(ue, uc, uw);
          // Quer: jede Fläche besteht aus zwei Hälften, geschlossene Hälften sind Wand mit u = 0
          const nm = 0.5 * (nu[cw] + nu[c]);
          let wand = 0;
          const A1 = h * w2;
          const un = u[c + t];
          const us = u[c - t];
          const f1o = 0.5 * (F1[cw + t] + F1[c + t]);
          const f1u = 0.5 * (F1[cw] + F1[c]);
          const g1o = (O1[cw + t] * dW + O1[c + t] * dE) / (dW + dE);
          const g1u = (O1[cw] * dW + O1[c] * dE) / (dW + dE);
          let an = A1 * g1o * 0.5 * (nm + 0.5 * (nu[cw + t] + nu[c + t])) / H1[ti + 1];
          let as = A1 * g1u * 0.5 * (nm + 0.5 * (nu[cw - t] + nu[c - t])) / H1[ti];
          wand += A1 * (2 - g1o - g1u) * nm * 2 / w1;
          if (f1o > 0) korr -= f1o * begrenzt(us, uc, un);
          else if (f1o < 0) {
            an -= f1o;
            korr -= f1o * begrenzt(u[c + t + t], un, uc);
          }
          if (f1u > 0) {
            as += f1u;
            korr += f1u * begrenzt(u[c - t - t], us, uc);
          } else if (f1u < 0) korr += f1u * begrenzt(un, uc, us);
          const A2 = h * w1;
          const uo = u[c + q];
          const uu = u[c - q];
          const f2o = 0.5 * (F2[cw + q] + F2[c + q]);
          const f2u = 0.5 * (F2[cw] + F2[c]);
          const g2o = (O2[cw + q] * dW + O2[c + q] * dE) / (dW + dE);
          const g2u = (O2[cw] * dW + O2[c] * dE) / (dW + dE);
          let ao = A2 * g2o * 0.5 * (nm + 0.5 * (nu[cw + q] + nu[c + q])) / h2o;
          let au = A2 * g2u * 0.5 * (nm + 0.5 * (nu[cw - q] + nu[c - q])) / h2u;
          wand += A2 * (2 - g2o - g2u) * nm * 2 / w2;
          if (f2o > 0) korr -= f2o * begrenzt(uu, uc, uo);
          else if (f2o < 0) {
            ao -= f2o;
            korr -= f2o * begrenzt(u[c + q + q], uo, uc);
          }
          if (f2u > 0) {
            au += f2u;
            korr += f2u * begrenzt(u[c - q - q], uu, uc);
          } else if (f2u < 0) korr += f2u * begrenzt(uo, uc, uu);

          const summe = ae + aw + an + as + ao + au;
          const V = A * h;
          let rhs = ae * ue + aw * uw + an * un + as * us + ao * uo + au * uu + ordnung * korr + (p[cw] - p[c]) * A;
          if (heben !== 0) rhs += heben * ((T[cw] * dE + T[c] * dW) / (dW + dE) - tRef) * V;
          let fest = wand;
          if (Z[c] !== 0) {
            const zv = Z[c] * Math.abs(uc) * A;
            fest += 2 * zv;
            rhs += zv * uc;
          }
          let traege;
          if (dt) {
            traege = V / dt;
            rhs += traege * alt[c];
          } else {
            traege = Math.max(summe / traegheit, V / dtMax);
            rhs += traege * uc;
          }
          u[c] = rhs / (summe + fest + traege);
          K[c] = A * A / (fest + traege);
        }
      }
    }
  }

  /* ---------- Flächen mit Kennlinie ---------- */
  function elementeVor() {
    for (const e of S.elemente) {
      const { achse, c, sinn, leck } = e;
      const s = schritt[achse];
      const pa = rho * (S.p[c - s] - S.p[c]) * sinn;
      const v0 = e.v0 * e.faktor;
      const roh = 1 + pa / (2 * e.pa);
      const stufe = Math.min(1.8, Math.max(0.05, roh));
      let menge = v0 * stufe;
      let steigung = stufe === roh ? v0 / (2 * e.pa) : 0;
      if (leck > 0) {
        const m = Math.abs(pa) + 0.02;
        const k = leck / Math.sqrt(rho);
        menge += k * pa / Math.sqrt(m);
        steigung += k / Math.sqrt(m);
      }
      S.fluss[achse][c] = sinn * menge;
      koeff[achse][c] = steigung * rho;
    }
  }
  function elementeNach() {
    for (const e of S.elemente) {
      const { achse, c, sinn, leck } = e;
      const s = schritt[achse];
      const gesamt = S.fluss[achse][c] * sinn;
      if (!(leck > 0)) {
        e.vGeraet = gesamt;
        e.vSpalt = 0;
        continue;
      }
      const pa = rho * (S.p[c - s] - S.p[c]) * sinn;
      e.vGeraet = e.v0 * e.faktor * Math.min(1.8, Math.max(0.05, 1 + pa / (2 * e.pa)));
      e.vSpalt = gesamt - e.vGeraet;
    }
  }

  /* ---------- Druck ---------- */
  function druck(genau, hoechstens) {
    const { u, fluss, fest, offen, pin, p } = S;
    mg.dg.fill(0);
    for (let a = 0; a < 3; a++) {
      const O = offen[a];
      const F = fluss[a];
      const U = u[a];
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) {
        let c = 1 + sy * j + sz * k;
        const A0 = a === 0 ? achsen[1].D[j] * achsen[2].D[k] : a === 1 ? achsen[2].D[k] : achsen[1].D[j];
        for (let i = 1; i <= nx; i++, c++) if (O[c] !== 0) F[c] = U[c] * (a === 0 ? A0 : A0 * achsen[0].D[i]);
      }
    }
    elementeVor();
    const [fx, fy, fz] = fluss;
    let groesste = 0;
    let summe = 0;
    for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) {
      let c = 1 + sy * j + sz * k;
      for (let i = 1; i <= nx; i++, c++) {
        if (fest[c]) {
          b[c] = 0;
          continue;
        }
        if (pin[c]) mg.dg[c] = 1e3 * (koeff[0][c] + koeff[1][c] + koeff[2][c] + koeff[0][c + 1] + koeff[1][c + sy] + koeff[2][c + sz] + 1e-6);
        const div = fx[c + 1] - fx[c] + fy[c + sy] - fy[c] + fz[c + sz] - fz[c];
        b[c] = pin[c] ? 0 : -div;
        if (!pin[c]) {
          summe += Math.abs(div);
          groesste = Math.max(groesste, Math.abs(div));
        }
      }
    }
    mg.vorbereiten();
    dp.fill(0);
    const r = mg.loesen(b, dp, { genau, hoechstens });
    let mittel = 0;
    let zahl = 0;
    for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) {
      let c = 1 + sy * j + sz * k;
      for (let i = 1; i <= nx; i++, c++) {
        if (fest[c]) continue;
        p[c] += dp[c];
        mittel += p[c];
        zahl++;
        const q0 = koeff[0][c];
        const q1 = koeff[1][c];
        const q2 = koeff[2][c];
        if (q0 !== 0) {
          fx[c] += q0 * (dp[c - 1] - dp[c]);
          if (offen[0][c]) u[0][c] = fx[c] / (achsen[1].D[j] * achsen[2].D[k]);
        }
        if (q1 !== 0) {
          fy[c] += q1 * (dp[c - sy] - dp[c]);
          if (offen[1][c]) u[1][c] = fy[c] / (achsen[0].D[i] * achsen[2].D[k]);
        }
        if (q2 !== 0) {
          fz[c] += q2 * (dp[c - sz] - dp[c]);
          if (offen[2][c]) u[2][c] = fz[c] / (achsen[0].D[i] * achsen[1].D[j]);
        }
      }
    }
    if (!S.hatPin) {
      mittel /= zahl;
      for (let c = 0; c < n; c++) if (!fest[c]) p[c] -= mittel;
    }
    for (const e of S.elemente) {
      const i = e.c % sy;
      const k = Math.floor(e.c / sz);
      const j = (e.c - i - k * sz) / sy;
      u[e.achse][e.c] = fluss[e.achse][e.c] / flaeche(e.achse, i, j, k);
    }
    elementeNach();
    return { masse: summe, druckrunden: r.runden, druckrest: r.rest };
  }

  /* ---------- Wärme ---------- */
  function waerme({ dt, traegheitT, dtMaxT, ordnung }, lauf) {
    const { T, nu, fest, tfest, quelle, leit, leitT, offen } = S;
    const [fx, fy, fz] = S.fluss;
    const alt = S.alt?.T;
    const gesichert = S.umleitung.map(q => S.fluss[q.achse][q.c]);
    for (const q of S.umleitung) S.fluss[q.achse][q.c] = q.menge;
    const DX = achsen[0].D;
    const HX = achsen[0].H;
    const { D: DY, H: HY } = achsen[1];
    const { D: DZ, H: HZ } = achsen[2];
    const lam = nu0 / prandtl;
    const tur = 1 / prandtlTurbulent;
    const ri = lauf & 1;
    const rj = lauf & 2;
    const rk = lauf & 4;
    const ci = ri ? -1 : 1;
    let groesste = 0;
    for (let kk = 1; kk <= nz; kk++) {
      const k = rk ? nz + 1 - kk : kk;
      for (let jj = 1; jj <= ny; jj++) {
        const j = rj ? ny + 1 - jj : jj;
        const Ax = DY[j] * DZ[k];
        let i = ri ? nx : 1;
        let c = i + sy * j + sz * k;
        for (let z = 0; z < nx; z++, i += ci, c += ci) {
          if (fest[c] || tfest[c]) continue;
          const Ay = DX[i] * DZ[k];
          const Az = DX[i] * DY[j];
          const tc = T[c];
          const leitung = nb => lam + (0.5 * (nu[c] + nu[nb]) - nu0) * tur;
          let summe = 0;
          let rhs = 0;
          let korr = 0;
          // Je Fläche: Luftmenge in die Zelle hinein (f > 0) bringt die Temperatur des Nachbarn mit
          let f = fx[c];
          let nb = c - 1;
          let t = T[nb];
          let q = offen[0][c] !== 0 ? leitung(nb) * Ax / HX[i] : 0;
          if (f > 0) {
            q += f;
            korr += f * begrenzt(T[nb - 1], t, tc);
          } else if (f < 0) korr += f * begrenzt(T[c + 1], tc, t);
          summe += q;
          rhs += q * t;
          f = -fx[c + 1];
          nb = c + 1;
          t = T[nb];
          q = offen[0][nb] !== 0 ? leitung(nb) * Ax / HX[i + 1] : 0;
          if (f > 0) {
            q += f;
            korr += f * begrenzt(T[nb + 1], t, tc);
          } else if (f < 0) korr += f * begrenzt(T[c - 1], tc, t);
          summe += q;
          rhs += q * t;
          f = fy[c];
          nb = c - sy;
          t = T[nb];
          q = offen[1][c] !== 0 ? leitung(nb) * Ay / HY[j] : 0;
          if (f > 0) {
            q += f;
            korr += f * begrenzt(T[nb - sy], t, tc);
          } else if (f < 0) korr += f * begrenzt(T[c + sy], tc, t);
          summe += q;
          rhs += q * t;
          f = -fy[c + sy];
          nb = c + sy;
          t = T[nb];
          q = offen[1][nb] !== 0 ? leitung(nb) * Ay / HY[j + 1] : 0;
          if (f > 0) {
            q += f;
            korr += f * begrenzt(T[nb + sy], t, tc);
          } else if (f < 0) korr += f * begrenzt(T[c - sy], tc, t);
          summe += q;
          rhs += q * t;
          f = fz[c];
          nb = c - sz;
          t = T[nb];
          q = offen[2][c] !== 0 ? leitung(nb) * Az / HZ[k] : 0;
          if (f > 0) {
            q += f;
            korr += f * begrenzt(T[nb - sz], t, tc);
          } else if (f < 0) korr += f * begrenzt(T[c + sz], tc, t);
          summe += q;
          rhs += q * t;
          f = -fz[c + sz];
          nb = c + sz;
          t = T[nb];
          q = offen[2][nb] !== 0 ? leitung(nb) * Az / HZ[k + 1] : 0;
          if (f > 0) {
            q += f;
            korr += f * begrenzt(T[nb + sz], t, tc);
          } else if (f < 0) korr += f * begrenzt(T[c - sz], tc, t);
          summe += q;
          rhs += q * t;

          rhs += ordnung * korr + quelle[c] + leit[c] * leitT[c];
          summe += leit[c];
          const V = Ax * DX[i];
          let traege;
          if (dt) {
            traege = V / dt;
            rhs += traege * alt[c];
          } else {
            traege = Math.max(summe / traegheitT, V / dtMaxT);
            rhs += traege * tc;
          }
          const neu = rhs / (summe + traege);
          const d = Math.abs(neu - tc);
          if (d > groesste) groesste = d;
          T[c] = neu;
        }
      }
    }
    S.umleitung.forEach((q, i) => { S.fluss[q.achse][q.c] = gesichert[i]; });
    return groesste;
  }

  /* ---------- Ein Schritt ---------- */
  /** dt = 0: auf den Dauerzustand zu. Sonst ein Zeitschritt in s mit innen Durchläufen */
  S.runde = ({ dt = 0, traegheit = 3, traegheitT = 30, dtMax = 4, dtMaxT = 60, ordnung = 1, ordnungT = ordnung, genau = 0.05, hoechstens = 8, innen = dt ? 2 : 1, nurWaerme = false, vorWaerme = null, laeufeT = 2 } = {}) => {
    if (dt) S.alt = { u: S.u.map(q => Float32Array.from(q)), T: Float32Array.from(S.T) };
    else S.alt = null;
    let bericht = { masse: 0, druckrunden: 0, druckrest: 0 };
    let dT = 0;
    for (let q = 0; q < innen; q++) {
      if (!nurWaerme) {
        if (turbulent) zaehigkeit(S.runden ? 0.5 : 1);
        for (let a = 0; a < 3; a++) impuls(a, { dt, traegheit, dtMax, ordnung }, richtung & 7);
        bericht = druck(genau, hoechstens);
      }
      vorWaerme?.();
      for (let l = 0; l < laeufeT; l++) dT = Math.max(dT, waerme({ dt, traegheitT, dtMaxT, ordnung: ordnungT }, (richtung + l * 7) & 7));
      richtung = (richtung + 3) & 7;
      S.runden++;
    }
    return { ...bericht, dT };
  };
  return S;
}

/** Korrektur zweiter Ordnung nach van Leer: a = weiter stromauf, b = stromauf, c = stromab. Null an Spitzen, dort bleibt es bei erster Ordnung */
function begrenzt(a, b, c) {
  const d1 = b - a;
  const d2 = c - b;
  const m = d1 * d2;
  return m > 0 ? m / (d1 + d2) : 0;
}
