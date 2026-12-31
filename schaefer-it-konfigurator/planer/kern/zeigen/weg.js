/* =====================================================================
   Rundgang zu Fuß: ein Weg durch den Raum, der nirgends anstößt
   ---------------------------------------------------------------------
   hindernisse(p, raum)      → { kaesten: [{ x0, x1, z0, z1 }], x (halbe Breite), z (halbe Tiefe) }   alles in Metern ab Raummitte
   abstand(h, x, z)          kleinster Abstand zu Wänden und Kästen in Metern, negativ = darin
   schieben(h, von, nach, r) Schritt mit Hindernissen: wer schräg gegen ein Rack läuft, gleitet daran entlang
   rundgang(p, raum)         → { punkte: [[x, z]], schritt (m), laenge (m) } oder null
     Von der Raumtür durch die Gänge und hinter den Racks vorbei, kein Weg zweimal. Weg auf einem Raster (A*), der Engstellen meidet, danach geglättet.
   ===================================================================== */
import { gaenge } from '../../../werkzeug/bau/raumplan.js';
import { freieObjekte, grundflaeche, raumWerte } from '../bruecke.js';
import { platzMasse, platzMitte, punkt, reihenMasse } from '../geometrie.js';

const ZELLE = 0.1;
/** Halbe Schulterbreite: näher kommt niemand an ein Rack */
export const KOERPER = 0.28;
const LUFTIG = 0.65;
const SCHRITT = 0.1;

export function hindernisse(p, raum) {
  const kaesten = [];
  const dazu = f => kaesten.push({ x0: f.x0 / 1000, x1: f.x1 / 1000, z0: f.z0 / 1000, z1: f.z1 / 1000 });
  for (const q of raum.reihen) {
    q.plaetze.forEach((t, i) => {
      if (t.typ === 'L') return;
      const m = platzMasse(p, raum, t.typ);
      const [x, z] = platzMitte(p, raum, q, i);
      dazu(grundflaeche({ x, z, dreh: q.r * 90 }, m));
    });
  }
  for (const o of raum.objekte) if (o.art === 'saeule' || o.art === 'block') dazu(grundflaeche(o, o));
  for (const o of freieObjekte(p, raum)) if (!(o.objekt.y > 1800)) dazu(grundflaeche(o.objekt, o.masse));
  return { kaesten, x: raum.breite / 2000, z: raum.tiefe / 2000 };
}

export function abstand(h, x, z) {
  let d = Math.min(h.x - Math.abs(x), h.z - Math.abs(z));
  for (const k of h.kaesten) {
    const dx = Math.max(k.x0 - x, x - k.x1);
    const dz = Math.max(k.z0 - z, z - k.z1);
    d = Math.min(d, dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz));
  }
  return d;
}

export function schieben(h, von, nach, r = KOERPER) {
  if (abstand(h, nach[0], nach[1]) >= r) return nach;
  const nurX = [nach[0], von[1]];
  const nurZ = [von[0], nach[1]];
  // Steht jemand schon zu nah (nach einer Änderung am Raum), darf er sich entfernen
  const frei = q => abstand(h, q[0], q[1]) >= Math.min(r, abstand(h, von[0], von[1]) + 1e-6);
  if (frei(nurX)) return nurX;
  return frei(nurZ) ? nurZ : von;
}

/* ---------- Raster ---------- */
function raster(h) {
  const nx = Math.max(2, Math.floor(h.x * 2 / ZELLE));
  const nz = Math.max(2, Math.floor(h.z * 2 / ZELLE));
  const ort = i => [-h.x + (i % nx + 0.5) * ZELLE, -h.z + (Math.floor(i / nx) + 0.5) * ZELLE];
  const weit = new Float32Array(nx * nz);
  for (let i = 0; i < weit.length; i++) weit[i] = abstand(h, ...ort(i));
  return { nx, nz, ort, weit };
}
/** Nächste freie Zelle zu einem Punkt, höchstens grenze Meter entfernt */
function freieZelle(g, [x, z], grenze) {
  let best = -1;
  let weit = grenze;
  for (let i = 0; i < g.weit.length; i++) {
    if (g.weit[i] < KOERPER) continue;
    const [a, b] = g.ort(i);
    const d = Math.hypot(a - x, b - z);
    if (d < weit) {
      weit = d;
      best = i;
    }
  }
  return best;
}
/** Kleine Halde für A* */
function halde() {
  const l = [];
  const tausch = (a, b) => { [l[a], l[b]] = [l[b], l[a]]; };
  return {
    rein(wert, i) {
      l.push([wert, i]);
      let k = l.length - 1;
      while (k && l[(k - 1) >> 1][0] > l[k][0]) {
        tausch(k, (k - 1) >> 1);
        k = (k - 1) >> 1;
      }
    },
    raus() {
      if (!l.length) return null;
      const oben = l[0];
      const letzter = l.pop();
      if (l.length) {
        l[0] = letzter;
        for (let k = 0; ;) {
          let m = k;
          for (const c of [2 * k + 1, 2 * k + 2]) if (c < l.length && l[c][0] < l[m][0]) m = c;
          if (m === k) break;
          tausch(k, m);
          k = m;
        }
      }
      return oben;
    },
  };
}
function strecke(g, von, nach) {
  const kosten = new Float32Array(g.weit.length).fill(Infinity);
  const her = new Int32Array(g.weit.length).fill(-1);
  const h = halde();
  const [zx, zz] = g.ort(nach);
  const schaetzung = i => {
    const [x, z] = g.ort(i);
    return Math.hypot(x - zx, z - zz);
  };
  kosten[von] = 0;
  h.rein(schaetzung(von), von);
  for (let q = h.raus(); q; q = h.raus()) {
    const i = q[1];
    if (i === nach) {
      const l = [];
      for (let k = nach; k >= 0; k = her[k]) l.push(g.ort(k));
      return l.reverse();
    }
    if (q[0] > kosten[i] + schaetzung(i) + 1e-3) continue;
    const x = i % g.nx;
    const z = Math.floor(i / g.nx);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const a = x + dx;
        const b = z + dz;
        if ((!dx && !dz) || a < 0 || b < 0 || a >= g.nx || b >= g.nz) continue;
        const k = b * g.nx + a;
        if (g.weit[k] < KOERPER) continue;
        // Nah an Racks kostet ein Schritt mehr: der Weg läuft in der Gangmitte
        const eng = Math.max(0, LUFTIG - g.weit[k]) / LUFTIG;
        const neu = kosten[i] + Math.hypot(dx, dz) * ZELLE * (1 + 6 * eng * eng);
        if (neu < kosten[k] - 1e-6) {
          kosten[k] = neu;
          her[k] = i;
          h.rein(neu + schaetzung(k), k);
        }
      }
    }
  }
  return null;
}

/* ---------- Ziele ---------- */
const WAND = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function start(raum, h) {
  const t = raum.objekte.find(o => o.art === 'tuer');
  if (!t) return [-h.x + 0.8, h.z - 0.7];
  const [a, b] = WAND[t.wand];
  return [a ? a * (h.x - 0.6) : t.pos / 1000, b ? b * (h.z - 0.6) : t.pos / 1000];
}
/** Enden und Mitte eines Gangs, Enden ein Stück außerhalb der Türen */
function gangZiele(g, vor) {
  const p = laengs => (g.laengs === 'x' ? [laengs / 1000, g.mitte / 1000] : [g.mitte / 1000, laengs / 1000]);
  return [p(g.von - vor), p((g.von + g.bis) / 2), p(g.bis + vor)];
}
const weitVon = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function rundgang(p, raum) {
  if (!raum.reihen.length) return null;
  const h = hindernisse(p, raum);
  const g = raster(h);
  const w = raumWerte(p, raum);
  const anfang = freieZelle(g, start(raum, h), 4);
  if (anfang < 0) return null;
  const ziele = [];
  let hier = g.ort(anfang);
  const gangListe = gaenge(w.plan, w).filter(x => x.passt).slice(0, 3);
  for (const x of gangListe) {
    let l = gangZiele(x, 700);
    if (weitVon(hier, l[2]) < weitVon(hier, l[0])) l = l.reverse();
    ziele.push(...l);
    hier = l[2];
  }
  // An einer Reihe entlang, vor (1) oder hinter (-1) den Racks, so weit weg wie der Raum erlaubt
  const entlang = (q, seite) => {
    const { laenge } = reihenMasse(p, raum, q);
    for (const weg of [900, 650, 450]) {
      const l = [-1, 0, 1].map(k => punkt(q, k * (laenge / 2 - 200), seite * (Number(raum.w.tiefe) / 2 + weg)).map(x => x / 1000));
      if (abstand(h, ...l[1]) >= KOERPER + 0.05) return l;
    }
    return null;
  };
  if (!gangListe.length) {
    const l = entlang(raum.reihen[0], 1);
    if (l) {
      if (weitVon(hier, l[2]) < weitVon(hier, l[0])) l.reverse();
      ziele.push(...l);
      hier = l[2];
    }
  }
  // Hinter den Racks: dort sitzen Strom und Kabel. Höchstens zwei Reihen, die nächste zuerst, jeweils von einem Ende zum anderen
  const hinten = raum.reihen.slice(0, 12).map(q => entlang(q, -1)).filter(Boolean);
  for (let n = 0; n < 2 && hinten.length; n++) {
    const weit = l => Math.min(weitVon(hier, l[0]), weitVon(hier, l[2]));
    hinten.sort((a, b) => weit(a) - weit(b));
    const l = hinten.shift();
    if (weitVon(hier, l[2]) < weitVon(hier, l[0])) l.reverse();
    ziele.push(...l);
    hier = l[2];
  }
  let punkte = [g.ort(anfang)];
  let i = anfang;
  for (const z of ziele) {
    const k = freieZelle(g, z, 0.8);
    if (k < 0 || k === i) continue;
    const l = strecke(g, i, k);
    if (!l) continue;
    punkte = punkte.concat(l.slice(1));
    i = k;
  }
  if (punkte.length < 12) return null;
  punkte = glaetten(h, gleichmaessig(punkte));
  return { punkte, schritt: SCHRITT, laenge: (punkte.length - 1) * SCHRITT };
}

/** Punkte in gleichen Abständen */
function gleichmaessig(l) {
  const aus = [l[0]];
  let rest = SCHRITT;
  for (let i = 1; i < l.length; i++) {
    let a = l[i - 1];
    let d = weitVon(a, l[i]);
    while (d >= rest) {
      const t = rest / d;
      a = [a[0] + (l[i][0] - a[0]) * t, a[1] + (l[i][1] - a[1]) * t];
      aus.push(a);
      d -= rest;
      rest = SCHRITT;
    }
    rest -= d;
  }
  return aus;
}
/** Wie ein gespanntes Gummiband: jeder Punkt rückt zur Mitte seiner Nachbarn, bleibt aber weg von den Racks */
function glaetten(h, l) {
  let punkte = l.map(q => [...q]);
  const mindest = l.map(q => Math.min(0.45, abstand(h, q[0], q[1])));
  for (let n = 0; n < 260; n++) {
    for (let i = 1; i < punkte.length - 1; i++) {
      const a = punkte[Math.max(0, i - 3)];
      const b = punkte[Math.min(punkte.length - 1, i + 3)];
      const neu = [(punkte[i][0] * 2 + a[0] + b[0]) / 4, (punkte[i][1] * 2 + a[1] + b[1]) / 4];
      if (abstand(h, neu[0], neu[1]) >= mindest[i]) punkte[i] = neu;
    }
  }
  punkte = gleichmaessig(punkte);
  return punkte;
}
