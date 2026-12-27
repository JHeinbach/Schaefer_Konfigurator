/* =====================================================================
   Vergleichsfälle: der Löser gegen veröffentlichte Werte (docs/recherche/SIMULATION-VERGLEICHSFAELLE.md, Ergebnisse: docs/SIMULATION.md)
   ---------------------------------------------------------------------
   kanal({ laminar })    Druckgefälle zwischen zwei Platten             nische(ra, n)   beheizter Hohlraum nach de Vahl Davis
   deckenstrahl(h)       Raum mit Deckenstrahl, IEA Annex 20 (Nielsen)  serverraumA(h)  10 Schränke mit Doppelboden (de Boer u. a. 2018)
   serverraumB(h)        Raum mit Messwerten (Wibron u. a. 2018)
   Jede Funktion baut das Gitter, rechnet bis zur Ruhe und liefert Rechenwert, Vergleichswert und Abweichung.
   ===================================================================== */
import { linien, neuesGitter, zelleBei } from './gitter.js';
import { loeser } from './loeser.js';

const gleich = (von, bis, n) => Array.from({ length: n + 1 }, (_, i) => von + (bis - von) * i / n);

/* ---------- Kanal ---------- */
export function kanal({ laminar = true, n = 10, runden = 1500 } = {}) {
  const h = laminar ? 0.02 : 0.5;
  const U = laminar ? 0.5 : 2;
  const L = laminar ? h * 300 : h * 60;
  const G = neuesGitter([-0.05 * h, ...gleich(0, L, 40), L + 0.05 * h], gleich(0, h, n), gleich(0, 1, 1));
  const S = loeser(G, { auftrieb: 0, turbulent: !laminar });
  const zu = [new Uint8Array(G.n), new Uint8Array(G.n), new Uint8Array(G.n)];
  for (let j = 1; j <= n; j++) S.fest[G.nr(1, j, 1)] = 1;
  S.oeffnen(zu);
  for (let j = 1; j <= n; j++) {
    S.vorgabe(0, G.nr(2, j, 1), U, S.flaeche(0, 2, j, 1));
    S.pin[G.nr(G.nx, j, 1)] = 1;
  }
  S.hatPin = true;
  // Boden und Decke sind Wand, vorn und hinten gleitet die Luft (zweidimensional): dafür ist die Zelle dort 1 m breit
  S.fertigstellen();
  for (let i = 0; i < runden; i++) S.runde({ traegheit: 4, dtMax: 100 });
  const mittel = i => {
    let s = 0;
    for (let j = 1; j <= n; j++) s += S.p[G.nr(i, j, 1)] / n;
    return s;
  };
  const a = zelleBei(G.x, L * 0.6);
  const b = zelleBei(G.x, L * 0.9);
  // Vergleichswert gilt für ausgebildete Strömung, deshalb nur die hintere Hälfte
  const gefaelle = 1.2 * (mittel(a) - mittel(b)) / (G.x.M[b] - G.x.M[a]);
  const re = U * h / 1.51e-5;
  const soll = laminar ? 12 * 1.51e-5 * 1.2 * U / h ** 2 : 0.073 * re ** -0.25 * 1.2 * U ** 2 / h;
  return { gefaelle, soll, abweichung: gefaelle / soll - 1, S };
}

/* ---------- Beheizter Hohlraum ---------- */
/** Dimensionslos: Kante 1, Temperaturleitfähigkeit 1. Rückgabe Nu im Mittel an der warmen Wand, größte Geschwindigkeiten auf den Mittellinien */
export function nische(ra, { n = 40, runden = 800 } = {}) {
  const pr = 0.71;
  // zur Wand hin feiner
  const l = Array.from({ length: n + 1 }, (_, i) => 0.5 - 0.5 * Math.tanh(1.8 * (1 - 2 * i / n)) / Math.tanh(1.8));
  const G = neuesGitter(l, l, [0, 1000]);
  const S = loeser(G, { nu0: pr, prandtl: pr, prandtlTurbulent: pr, auftrieb: ra * pr, tRef: 0.5, turbulent: false });
  S.oeffnen();
  S.T.fill(0.5);
  for (let j = 1; j <= n; j++) {
    for (const [i, t] of [[1, 1], [n, 0]]) {
      const c = G.nr(i, j, 1);
      S.leit[c] = G.y.D[j] * G.z.D[1] / (G.x.D[i] / 2);
      S.leitT[c] = t;
    }
  }
  for (let i = 0; i < runden; i++) S.runde({ traegheit: 2, traegheitT: 8, dtMax: 1, dtMaxT: 10, genau: 0.02 });
  let nu = 0;
  for (let j = 1; j <= n; j++) nu += G.y.D[j] * (1 - S.T[G.nr(1, j, 1)]) / (G.x.D[1] / 2);
  const m = n / 2 + 1;
  let uMax = 0;
  let wMax = 0;
  for (let q = 1; q <= n; q++) {
    uMax = Math.max(uMax, Math.abs(S.u[0][G.nr(m, q, 1)]));
    wMax = Math.max(wMax, Math.abs(S.u[1][G.nr(q, m, 1)]));
  }
  return { nu, uMax, wMax, S };
}
export const NISCHE = { 1e3: { nu: 1.118, uMax: 3.649, wMax: 3.697 }, 1e4: { nu: 2.243, uMax: 16.178, wMax: 19.617 }, 1e5: { nu: 4.519, uMax: 34.73, wMax: 68.59 }, 1e6: { nu: 8.8, uMax: 64.63, wMax: 219.36 } };

/* ---------- Hilfen für Räume ---------- */
const kasten = (S, G, [x0, x1], [y0, y1], [z0, z1], fn) => {
  for (let k = 1; k <= G.nz; k++) for (let j = 1; j <= G.ny; j++) for (let i = 1; i <= G.nx; i++) {
    const x = G.x.M[i];
    const y = G.y.M[j];
    const z = G.z.M[k];
    if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) fn(G.nr(i, j, k), i, j, k);
  }
};
const fuellen = (S, G, x, y, z) => kasten(S, G, x, y, z, c => { S.fest[c] = 1; });
/** Alle Flächen zwischen Luft und fester Zelle in einem dünnen Kasten um die Ebene: [{ c, luft, wand, A, sinn }]. sinn 1 = Luftzelle liegt in Achsrichtung hinter der Fläche */
function flaechen(S, G, achse, ebene, von1, bis1, von2, bis2) {
  const l = [];
  const A0 = G.achsen[achse];
  let nr = 1;
  for (let i = 0; i <= A0.n; i++) if (Math.abs(A0.L[i] - ebene) < Math.abs(A0.L[nr - 1] - ebene)) nr = i + 1;
  const [b, d] = [[1, 2], [0, 2], [0, 1]][achse];
  for (let p = 1; p <= G.achsen[b].n; p++) for (let q = 1; q <= G.achsen[d].n; q++) {
    const m1 = G.achsen[b].M[p];
    const m2 = G.achsen[d].M[q];
    if (m1 < von1 || m1 > bis1 || m2 < von2 || m2 > bis2) continue;
    const lage = achse === 0 ? [nr, p, q] : achse === 1 ? [p, nr, q] : [p, q, nr];
    const c = G.nr(...lage);
    const vor = c - G.schritt[achse];
    if (S.fest[c] === S.fest[vor]) continue;
    l.push({ c, luft: S.fest[c] ? vor : c, wand: S.fest[c] ? c : vor, A: S.flaeche(achse, ...lage), sinn: S.fest[c] ? -1 : 1 });
  }
  return l;
}
/** Luftmenge V gleichmäßig durch Flächen: hinein (raus = false) oder hinaus */
function strom(S, achse, l, V, raus = false) {
  const A = l.reduce((a, f) => a + f.A, 0);
  for (const f of l) S.vorgabe(achse, f.c, (raus ? -1 : 1) * f.sinn * V / A, f.A);
}
/** Bis zur Ruhe rechnen: hört auf, wenn sich die Prüfwerte über 40 Runden um weniger als ruhe ändern */
function rechnen(S, vorWaerme, pruefen, { hoechstens = 800, ruhe = 0.02, ...einstellung } = {}) {
  let alt = pruefen();
  let i = 0;
  let unruhe = 0;
  while (i < hoechstens) {
    for (let q = 0; q < 40; q++, i++) S.runde({ ...einstellung, vorWaerme });
    const neu = pruefen();
    unruhe = Math.max(...neu.map((v, q) => Math.abs(v - alt[q])));
    alt = neu;
    if (unruhe < ruhe) break;
  }
  return { runden: i, unruhe };
}
const mittel = l => l.reduce((a, b) => a + b, 0) / l.length;

/* ---------- Deckenstrahl, IEA Annex 20 ---------- */
export const STRAHL = {
  einH: [[0.024, 0.768], [0.044, 0.782], [0.063, 0.753], [0.088, 0.628], [0.109, 0.504], [0.147, 0.342], [0.187, 0.231], [0.295, 0.075], [0.424, -0.007], [0.507, -0.043], [0.653, -0.098], [0.793, -0.113], [0.885, -0.121], [0.952, -0.114], [0.974, -0.109]],
  zweiH: [[0.01, 0.591], [0.036, 0.635], [0.067, 0.615], [0.097, 0.55], [0.166, 0.403], [0.282, 0.179], [0.422, 0.041], [0.498, -0.032], [0.642, -0.158], [0.776, -0.248], [0.878, -0.286], [0.944, -0.317], [0.96, -0.322], [0.974, -0.309]],
};
export function deckenstrahl({ h = 0.1, hoechstens = 1500 } = {}) {
  const H = 3;
  const schlitz = 0.168;
  const u0 = 0.455;
  const fein = Math.min(h, 0.056);
  const Y = [...linien(0, H - schlitz, [[0.48, 1]], h), ...gleich(H - schlitz, H, Math.round(schlitz / fein)).slice(1)];
  const G = neuesGitter([-0.05, ...linien(0, 9, [], h), 9.05], Y, [0, 1000]);
  const S = loeser(G, { auftrieb: 0 });
  fuellen(S, G, [-1, 0], [0, H], [0, 1000]);
  fuellen(S, G, [9, 10], [0.48, H], [0, 1000]);
  S.oeffnen();
  strom(S, 0, flaechen(S, G, 0, 0, H - schlitz, H, 0, 1000), u0 * schlitz * 1000);
  for (let j = 1; j <= G.ny; j++) {
    const c = G.nr(G.nx, j, 1);
    if (!S.fest[c]) S.pin[c] = 1;
  }
  S.hatPin = true;
  S.fertigstellen();
  const wert = (xq, yq) => {
    const i = zelleBei(G.x, xq);
    const y = H - yq;
    const m = j => (S.u[0][G.nr(i, j, 1)] + S.u[0][G.nr(i + 1, j, 1)]) / 2;
    let j = zelleBei(G.y, y);
    if (y < G.y.M[j]) j--;
    const a = j < 1 ? 0 : m(j);
    const b = j + 1 > G.ny ? 0 : m(j + 1);
    const ya = j < 1 ? 0 : G.y.M[j];
    const yb = j + 1 > G.ny ? H : G.y.M[j + 1];
    return (a + (b - a) * (y - ya) / (yb - ya)) / u0;
  };
  const alle = () => [...STRAHL.einH.map(([y]) => wert(H, y * H)), ...STRAHL.zweiH.map(([y]) => wert(2 * H, y * H))];
  const lauf = rechnen(S, null, alle, { hoechstens, ruhe: 0.003, traegheit: 4, dtMax: 20, laeufeT: 0 });
  const soll = [...STRAHL.einH, ...STRAHL.zweiH].map(([, v]) => v);
  const ist = alle();
  return { ist, soll, abweichung: mittel(ist.map((v, i) => Math.abs(v - soll[i]))), ...lauf, zellen: G.zellen, S };
}

/* ---------- Fall A: 10 Schränke mit Doppelboden ---------- */
/** [links/rechts, oben, Platz 1–5, kW, Mittel der drei Rechnungen] */
export const FALL_A = [
  [0, 0, 1, 2, 16.2], [0, 0, 2, 1, 16.3], [0, 0, 3, 2, 16.3], [0, 0, 4, 0, 19], [0, 0, 5, 1, 18.9], [0, 1, 1, 0, 23.9], [0, 1, 2, 1, 23], [0, 1, 3, 2, 24.8], [0, 1, 4, 0, 29], [0, 1, 5, 1, 27.1],
  [1, 0, 1, 0, 17.1], [1, 0, 2, 2, 16.2], [1, 0, 3, 1, 16.3], [1, 0, 4, 0, 18.8], [1, 0, 5, 0, 20.2], [1, 1, 1, 4, 23.6], [1, 1, 2, 0, 23], [1, 1, 3, 1, 24.4], [1, 1, 4, 1, 27.5], [1, 1, 5, 1, 27.4],
];
export function serverraumA({ h = 0.15, ...einstellung } = {}) {
  const [rho, cp, zu, V] = [1.23, 1010, 15.85, 1.134];
  const menge = { 4: 0.221, 2: 0.133, 1: 0.083 };
  const m = l => l.map(x => [x, 10]);
  const G = neuesGitter(linien(0, 4.8, m([0.8, 1.8, 3, 4, 1.4, 3.4]), h), linien(-0.5, 2.8, m([-0.1, 0, 1, 1.8, 2]), h), linien(0, 6, m([0.6, 1.2, 1.8, 2.4, 3, 3.6, 5]), h));
  const S = loeser(G, { rho, tRef: zu, auftrieb: 9.81 * 3.43e-3 });
  // Doppelboden: Platten 100 mm, offen nur im Kaltgang
  kasten(S, G, [0, 4.8], [-0.1, 0], [0, 6], (c, i, j, k) => { if (!(G.x.M[i] > 1.8 && G.x.M[i] < 3 && G.z.M[k] > 0.6 && G.z.M[k] < 3.6)) S.fest[c] = 1; });
  fuellen(S, G, [0.8, 1.8], [0, 2], [0.6, 3.6]);
  fuellen(S, G, [3, 4], [0, 2], [0.6, 3.6]);
  fuellen(S, G, [1.4, 3.4], [0, 1.8], [5, 6]);
  S.oeffnen();
  S.T.fill(20);
  // Klimagerät: Zuluft nach unten in den Hohlraum, Rückluft oben
  const zuluft = flaechen(S, G, 1, -0.1, 1.4, 3.4, 5, 6);
  strom(S, 1, zuluft, V);
  for (const f of zuluft) S.T[f.wand] = zu;
  const rueck = flaechen(S, G, 1, 1.8, 1.4, 3.4, 5, 6);
  const raus = [];
  for (const f of rueck) {
    S.fest[f.wand] = 0;
    S.pin[f.wand] = 1;
    S.offen[1][f.c] = 1;
    raus.push(f);
  }
  S.hatPin = true;
  const halb = FALL_A.map(([rechts, oben, platz, kw, soll]) => {
    const z = [0.6 + 0.6 * (platz - 1), 0.6 * platz + 0.6];
    const y = [oben, oben + 1];
    const vorn = flaechen(S, G, 0, rechts ? 3 : 1.8, ...y, ...z);
    const hinten = flaechen(S, G, 0, rechts ? 4 : 0.8, ...y, ...z);
    if (kw) {
      strom(S, 0, vorn, menge[kw], true);
      strom(S, 0, hinten, menge[kw]);
    }
    return { vorn, hinten, kw, soll, V: menge[kw] || 0 };
  });
  S.fertigstellen();
  const ein = q => q.vorn.reduce((a, f) => a + f.A * S.T[f.luft], 0) / q.vorn.reduce((a, f) => a + f.A, 0);
  const vorWaerme = () => {
    for (const q of halb) if (q.kw) {
      const t = ein(q) + q.kw * 1000 / (rho * cp * q.V);
      for (const f of q.hinten) S.T[f.wand] += 0.7 * (t - S.T[f.wand]);
    }
  };
  const lauf = rechnen(S, vorWaerme, () => halb.map(ein), { hoechstens: 1200, ruhe: 0.05, ...einstellung });
  const ist = halb.map(ein);
  const offen = halb.map((q, i) => i).filter(i => halb[i].kw);
  let strom0 = 0;
  let warm = 0;
  for (const f of raus) {
    const v = -S.fluss[1][f.c];
    strom0 += v;
    warm += v * S.T[f.luft];
  }
  return {
    ist, soll: halb.map(q => q.soll), alle: mittel(ist.map((v, i) => Math.abs(v - halb[i].soll))), aktiv: mittel(offen.map(i => Math.abs(ist[i] - halb[i].soll))),
    rueckluft: warm / strom0, rueckluftSoll: zu + 20000 / (rho * cp * V), menge: strom0 / V, ...lauf, zellen: G.zellen, S,
  };
}

/* ---------- Fall B: Raum mit Messwerten ---------- */
export const FALL_B = {
  // Schrank: [Reihe, Mitte x, Geschwindigkeit m/s, W, hinten gemessen, hinten Rechnung der Autoren]
  R1: [1, 2.7, 0.4, 5180, null, 34.8], R2: [1, 2.1, 0.46, 5194, 34.5, 32.8], R3: [1, 1.5, 0.47, 5161, 35, 32.3], R4: [1, 0.9, 0.45, 5152, 33.7, 32.8], R5: [1, 0.3, 0.26, 0, null, 19.8],
  R6: [0, 0.3, 0.41, 1762, null, 33.9], R7: [0, 0.9, 0.38, 5194, 35.9, 35.5], R8: [0, 1.5, 0.43, 5266, 34.2, 33.9], R9: [0, 2.1, 0.42, 5326, 35.1, 34.4], R10: [0, 2.7, 0.39, 5198, 34.8, 35.1],
};
export function serverraumB({ h = 0.12, ...einstellung } = {}) {
  const [rho, cp] = [1.2, 1004.4];
  const geraete = [[0.6, 1.83, 0, 0.62, 20], [2.24, 3.46, 0, 0.61, 19.7], [0.6, 1.83, 1, 0.62, 19.9], [2.24, 3.46, 1, 0.59, 19.8]];
  const m = (l, g = 10) => l.map(x => [x, g]);
  const oeffnung = [[0.075, 0.525], [0.675, 1.125], [1.275, 1.725], [1.875, 2.325], [2.475, 2.925]].flat();
  const G = neuesGitter(linien(0, 5.084, [...m([3, 0.6, 1.83, 2.24, 3.46]), ...m(oeffnung, 5), ...m([4.48, 4.78], 1)], h), linien(0, 3.15, [...m([2.15, 2.56]), ...m([0.07, 1.66, 1.89], 5)], h), linien(0, 6.484, [...m([0.61, 1.79, 2.79, 3.69, 4.69, 5.88]), ...m([2.4], 1)], h));
  const S = loeser(G, { rho, tRef: 24 });
  fuellen(S, G, [0, 3], [0, 2.15], [1.79, 2.79]);
  fuellen(S, G, [0, 3], [0, 2.15], [3.69, 4.69]);
  fuellen(S, G, [4.78, 5.1], [0, 2], [0.6, 2.4]);
  fuellen(S, G, [4.48, 5.1], [0, 2], [3.64, 4.69]);
  for (const [x0, x1, hinten] of geraete) fuellen(S, G, [x0, x1], [0, 2.56], hinten ? [5.88, 6.5] : [0, 0.61]);
  S.oeffnen();
  S.T.fill(22);
  let zuluft = 0;
  for (const [x0, x1, hinten, v, t] of geraete) {
    const mx = (x0 + x1) / 2;
    const l = flaechen(S, G, 2, hinten ? 5.88 : 0.61, mx - 0.505, mx + 0.505, 0.08, 1.89);
    strom(S, 2, l, v * 1.01 * 1.81);
    zuluft += v * 1.01 * 1.81;
    for (const f of l) S.T[f.wand] = t;
    for (const f of flaechen(S, G, 1, 2.56, x0, x1, hinten ? 5.88 : 0, hinten ? 6.484 : 0.61)) {
      S.fest[f.wand] = 0;
      S.pin[f.wand] = 1;
      S.offen[1][f.c] = 1;
    }
  }
  S.hatPin = true;
  const racks = Object.entries(FALL_B).map(([name, [reihe, x, v, watt, gemessen, autoren]]) => {
    const [b, u, o] = name === 'R6' ? [0.45, 0.48, 1.05] : name === 'R5' ? [0.44, 0.08, 0.25] : [0.45, 0.06, 1.66];
    const V = v * b * (o - u);
    // Warmgang bei z 2,79 bis 3,69: Reihe 0 hat die Front bei 1,79, Reihe 1 bei 4,69
    const q = [x - b / 2, x + b / 2, u, o];
    const vorn = flaechen(S, G, 2, reihe ? 4.69 : 1.79, ...q);
    const hinten = flaechen(S, G, 2, reihe ? 3.69 : 2.79, ...q);
    strom(S, 2, vorn, V, true);
    strom(S, 2, hinten, V);
    return { name, vorn, hinten, V, watt, gemessen, autoren };
  });
  S.fertigstellen();
  const ein = q => q.vorn.reduce((a, f) => a + f.A * S.T[f.luft], 0) / q.vorn.reduce((a, f) => a + f.A, 0);
  const vorWaerme = () => {
    for (const q of racks) for (const f of q.hinten) S.T[f.wand] += 0.7 * (ein(q) + q.watt / (rho * cp * q.V) - S.T[f.wand]);
  };
  const lauf = rechnen(S, vorWaerme, () => racks.map(ein), { hoechstens: 1200, ruhe: 0.05, ...einstellung });
  const vorn = racks.map(ein);
  const hinten = racks.map(q => S.T[q.hinten[0].luft]);
  const mess = racks.map((q, i) => i).filter(i => racks[i].gemessen);
  return {
    namen: racks.map(q => q.name), vorn, hinten, gemessen: racks.map(q => q.gemessen), autoren: racks.map(q => q.autoren), abweichungHinten: mittel(mess.map(i => Math.abs(hinten[i] - racks[i].gemessen))), abweichungVorn: mittel(vorn.map(v => Math.abs(v - 20.15))), zuluft, ...lauf, zellen: G.zellen, S,
  };
}
