/* =====================================================================
   Lauf: führt die Simulation Schritt für Schritt aus (läuft im Worker, in Tests direkt)
   ---------------------------------------------------------------------
   stationaer(a, { stufen })          Generator: Dauerzustand, erst grob, dann fein. Liefert
                                      { art: 'weg', anteil, stufe } und je Stufe { art: 'stand', stufe, fertig, N, mess, fehler }
   verlauf(a, ausfall, { … })         Generator: Ausfall im Zeitverlauf. Liefert { art: 'weg' }, { art: 'bild', t, N, racks } und am Ende { art: 'ende', zeiten, … }
   Der Aufrufer hört auf zu fragen, wenn abgebrochen wird.
   ===================================================================== */
import { ANNAHME as A, KRITISCH } from './annahmen.js';
import { zelleBei } from './gitter.js';
import { netz, zellgroesse } from './netz.js';

/** Rechenstufen: Zellgröße in m, höchstens so viele Zellen, höchstens so viele Runden */
export const STUFEN = {
  grob: { h: 0.2, zellen: 40000, runden: 480, name: 'grob' },
  fein: { h: 0.11, zellen: 220000, runden: 400, name: 'fein' },
  sehrfein: { h: 0.1, zellen: 1200000, runden: 600, name: 'sehr fein' },
};
const RUNDE = { traegheit: 3, traegheitT: 30 };

/** Startwerte vom gröberen Gitter übernehmen */
function uebertragen(alt, neu) {
  const [g, G] = [alt.G, neu.G];
  const karte = [0, 1, 2].map(q => Array.from({ length: G.achsen[q].n + 2 }, (_, i) => zelleBei(g.achsen[q], G.achsen[q].M[i])));
  for (let k = 1; k <= G.nz; k++) for (let j = 1; j <= G.ny; j++) for (let i = 1; i <= G.nx; i++) {
    const c = G.nr(i, j, k);
    if (neu.S.fest[c]) continue;
    const d = g.nr(karte[0][i], karte[1][j], karte[2][k]);
    neu.S.T[c] = alt.S.T[d];
    neu.S.p[c] = alt.S.p[d];
    neu.S.nu[c] = alt.S.nu[d];
    for (let q = 0; q < 3; q++) if (neu.S.offen[q][c]) neu.S.u[q][c] = (alt.S.u[q][d] + alt.S.u[q][d + g.schritt[q]]) / 2;
  }
  neu.kuehler.forEach((k, i) => Object.assign(k, { v: alt.kuehler[i].v, zu: alt.kuehler[i].zu, rein: alt.kuehler[i].rein, schub: alt.kuehler[i].schub, stell: alt.kuehler[i].stell }));
}

/** Laufende Mittelwerte der Felder: die Strömung in offenen Räumen kommt nie ganz zur Ruhe */
function mittler(N) {
  const { S } = N;
  const summe = { T: new Float64Array(N.G.n), fluss: S.fluss.map(() => new Float64Array(N.G.n)) };
  const mess = [];
  return {
    dazu() {
      for (let c = 0; c < N.G.n; c++) summe.T[c] += S.T[c];
      for (let a = 0; a < 3; a++) for (let c = 0; c < N.G.n; c++) summe.fluss[a][c] += S.fluss[a][c];
      mess.push(N.messen());
    },
    fertig() {
      const n = mess.length;
      const T = Float32Array.from(summe.T, v => v / n);
      const fluss = summe.fluss.map(f => Float32Array.from(f, v => v / n));
      const schnitt = l => l.reduce((a, b) => a + b, 0) / n;
      const racks = mess[0].racks.map((r, i) => {
        const alle = mess.map(x => x.racks[i]);
        const unruhe = Math.max(...r.profil.map((_, q) => {
          const w = alle.map(x => x.profil[q].T);
          return Math.max(...w) - Math.min(...w);
        }));
        return {
          ...r, v: schnitt(alle.map(x => x.v)), ein: schnitt(alle.map(x => x.ein)), aus: schnitt(alle.map(x => x.aus)), spalt: schnitt(alle.map(x => x.spalt)), unruhe,
          profil: r.profil.map((q, j) => ({ y: q.y, v: schnitt(alle.map(x => x.profil[j].v)), T: schnitt(alle.map(x => x.profil[j].T)) })),
        };
      });
      const kuehler = mess[0].kuehler.map((k, i) => ({ ...k, ...Object.fromEntries(['v', 'zu', 'rein', 'kw', 'kwMax'].map(w => [w, schnitt(mess.map(x => x.kuehler[i][w]))])) }));
      return { T, fluss, mess: { racks, kuehler, waerme: mess[0].waerme, kuehlung: schnitt(mess.map(x => x.kuehlung)) } };
    },
  };
}

const profile = m => m.racks.flatMap(r => r.profil.filter(q => q.v > 0).map(q => q.T));

export function* stationaer(a, { stufen = ['grob', 'fein'], ruhe = 0.15 } = {}) {
  let vor = null;
  for (const [nr, name] of stufen.entries()) {
    const stufe = STUFEN[name];
    const h = zellgroesse(a, stufe.h, stufe.zellen);
    if (vor && h > vor.h * 0.95) break;   // sehr großer Raum: feiner geht es nicht
    const beginn = performance.now();
    const N = netz(a, h);
    N.h = h;
    if (a.fall.ausfall) N.ausfallen(a.fall.ausfall);
    if (vor) uebertragen(vor, N);
    const vorWaerme = () => N.regeln(0);
    const mindestens = vor ? 80 : 120;
    let alt = null;
    let unruhe = Infinity;
    let i = 0;
    while (i < stufe.runden) {
      N.S.runde({ ...RUNDE, vorWaerme });
      i++;
      if (i % 20 === 0) N.anheben();
      if (i % 10 === 0) yield { art: 'weg', stufe: name, nr, von: stufen.length, anteil: Math.min(0.9, Math.max(i / stufe.runden, unruhe < Infinity ? 0.9 * Math.min(1, ruhe / unruhe) : 0)) };
      if (i % 40 === 0) {
        const m = N.messen();
        const neu = profile(m);
        unruhe = alt ? Math.max(0, ...neu.map((v, q) => Math.abs(v - alt[q]))) : Infinity;
        alt = neu;
        if (i >= mindestens && unruhe < ruhe && Math.abs(m.waerme - m.kuehlung) < 0.02 * Math.max(0.5, m.waerme)) break;
      }
    }
    // Mittelwert über die letzten Runden: kurz, wenn alles ruhig ist
    const mitte = mittler(N);
    const runden = unruhe < ruhe ? 20 : 100;
    let bericht = null;
    for (let q = 0; q < runden; q++) {
      bericht = N.S.runde({ ...RUNDE, vorWaerme, genau: 0.02, hoechstens: 12 });
      if (q % 2 === 0) mitte.dazu();
      if (q % 10 === 9) yield { art: 'weg', stufe: name, nr, von: stufen.length, anteil: 0.9 + 0.1 * q / runden };
    }
    const e = mitte.fertig();
    const menge = Math.max(1e-6, e.mess.kuehler.reduce((s, k) => s + k.v, 0));
    vor = N;
    yield {
      art: 'stand', stufe: name, fertig: nr === stufen.length - 1, N, ...e,
      fehler: { masse: bericht.masse * bericht.druckrest / (2 * menge), energie: Math.abs(e.mess.waerme - e.mess.kuehlung) / Math.max(0.1, e.mess.waerme), unruhe: Math.max(0, ...e.mess.racks.map(r => r.unruhe)) },
      runden: i + runden, ms: performance.now() - beginn, zellen: N.G.zellen, h,
    };
  }
}

/** Ausfall im Zeitverlauf. dauer in s, dt Zeitschritt in s, bild = Abstand der Bilder in s */
export function* verlauf(a, ausfall, { dauer = 600, dt = 1, bild = 10, zellen = 26000, h: hWunsch = 0.2, N: fertig = null } = {}) {
  const normal = { ...a, fall: { ...a.fall, ausfall: null } };
  const beginn = performance.now();
  let N = fertig;
  if (!N) {
    N = netz(normal, zellgroesse(a, hWunsch, zellen));
    for (let i = 1; i <= 260; i++) {
      N.S.runde({ ...RUNDE, vorWaerme: () => N.regeln(0) });
      if (i % 20 === 0) {
        N.anheben();
        yield { art: 'weg', stufe: 'anlauf', anteil: 0.3 * i / 260 };
      }
    }
  }
  const punkt = t => {
    const m = N.messen();
    return { t, racks: m.racks.map(r => ({ id: r.id, ein: r.ein, max: Math.max(...(r.profil.some(q => q.v > 0) ? r.profil.filter(q => q.v > 0) : r.profil).map(q => q.T)) })), kuehlung: m.kuehlung };
  };
  const zeiten = [punkt(0)];
  yield { art: 'bild', t: 0, N, racks: zeiten[0].racks };
  N.ausfallen(ausfall);
  const innen = 2;
  let ende = false;
  let t = 0;
  while (t < dauer && !ende) {
    N.S.runde({ dt, innen, genau: 0.05, hoechstens: 8, vorWaerme: () => N.regeln(dt / innen) });
    t += dt;
    const voll = Math.abs(t / 5 - Math.round(t / 5)) < 1e-6;
    if (voll) {
      zeiten.push(punkt(t));
      const jetzt = zeiten.at(-1).racks.map(r => r.max);
      // Nach fünf Minuten aufhören, wenn sich nichts mehr tut oder alles längst zu heiß ist
      const vor = zeiten.find(z => z.t === t - 120)?.racks.map(r => r.max);
      ende = Math.min(...jetzt) > 50 || (t >= 300 && vor && Math.max(...jetzt.map((v, i) => Math.abs(v - vor[i]))) < 0.3);
      yield { art: 'weg', stufe: 'verlauf', t, anteil: 0.3 + 0.7 * t / dauer };
    }
    if (Math.abs(t / bild - Math.round(t / bild)) < 1e-6) yield { art: 'bild', t, N, racks: (voll ? zeiten.at(-1) : punkt(t)).racks };
  }
  yield { art: 'ende', zeiten, dauer: t, ms: performance.now() - beginn, zellen: N.G.zellen, dt, kritisch: kritischeZeiten(zeiten) };
}
/** Je Schrank: Sekunden bis der wärmste Eintritt die Grenze erreicht (null = nicht in der gerechneten Zeit) */
export function kritischeZeiten(zeiten, grenze = KRITISCH) {
  if (!zeiten.length) return {};
  return Object.fromEntries(zeiten[0].racks.map((r, i) => {
    for (let q = 0; q < zeiten.length; q++) {
      const v = zeiten[q].racks[i].max;
      if (v < grenze) continue;
      if (q === 0) return [r.id, 0];
      const vor = zeiten[q - 1].racks[i].max;
      return [r.id, zeiten[q - 1].t + (zeiten[q].t - zeiten[q - 1].t) * (grenze - vor) / (v - vor)];
    }
    return [r.id, null];
  }));
}
export const UNSICHER = A.unsicherheit;
