/* =====================================================================
   Netz: baut aus der Aufgabe (aufgabe.js) Gitter und Löser und regelt Schränke und Kühler während der Rechnung
   ---------------------------------------------------------------------
   netz(a, h) → N mit
     G, S         Gitter und Löser
     regeln(dt)   vor jeder Wärmerechnung aufrufen: Luft je Schrank, Rückströmung, Kühler, bei dt > 0 auch Wärmespeicher
     messen()     { racks, kuehler, waerme, kuehlung } mit den augenblicklichen Werten
     ausfallen(x) Kühler abschalten: { art: 'kuehler', ids } | { art: 'strom' } | { art: 'wasser' }
     anheben()    beschleunigt den Weg zum Gleichgewicht, wenn die Kühler an der Leistungsgrenze sind
   Schrank: Raum vor den Geräten, Geräteebene mit Lüfterkennlinie und Undichtheit, Kanal durch die Geräte, Raum dahinter.
   Kühler: Block, der hinten warme Luft ansaugt und vorn kalte ausbläst; Leistung aus werkzeug/bau/kuehldaten.js.
   ===================================================================== */
import { kuehler as kuehlerDaten, kuehlleistung } from '../../../werkzeug/bau/kuehldaten.js';
import { ANNAHME as A, lochblech } from './annahmen.js';
import { linien, neuesGitter } from './gitter.js';
import { LUFT, loeser } from './loeser.js';

const RHO_CP = LUFT.rho * LUFT.cp;
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const bereich = (X, a, b) => {
  const l = [];
  for (let i = 1; i <= X.n; i++) if (X.M[i] > a && X.M[i] < b) l.push(i);
  return l;
};
/** Zellgröße, mit der das Gitter höchstens so viele Zellen bekommt */
export function zellgroesse(a, h, hoechstens) {
  const { raum } = a;
  const V = (raum.x1 - raum.x0) * (raum.z1 - raum.z0) * raum.h;
  return Math.max(h, Math.cbrt(V / hoechstens));
}

export function netz(a, h) {
  /* ---------- Gitter ---------- */
  const { raum } = a;
  const kx = [];
  const ky = [];
  const kz = [];
  const kante = (r, o) => {
    const tief = r % 2 ? kx : kz;
    const quer = r % 2 ? kz : kx;
    const [mt, mq] = r % 2 ? [o.x, o.z] : [o.z, o.x];
    quer.push([mq - o.b / 2, 10], [mq + o.b / 2, 10]);
    tief.push([mt - o.t / 2, 10], [mt + o.t / 2, 10]);
    ky.push([o.h, 10]);
    return [tief, mt, r === 0 || r === 1 ? 1 : -1];
  };
  for (const q of a.racks) {
    const [tief, mt, s] = kante(q.r, q);
    const vorn = mt + s * q.t / 2;
    const geraet = Math.min(A.geraetetiefe, q.t - A.frontraum - 0.15);
    tief.push([vorn - s * A.frontraum, 8], [vorn - s * (A.frontraum + geraet), 5]);
  }
  for (const q of [...a.kuehler, ...a.umluft]) kante(q.r, q);
  for (const q of a.klotz) {
    kx.push([q.x0, 6], [q.x1, 6]);
    kz.push([q.z0, 6], [q.z1, 6]);
    ky.push([q.y1, 6]);
  }
  for (const q of a.gaenge) {
    kx.push([q.x0, 9], [q.x1, 9]);
    kz.push([q.z0, 9], [q.z1, 9]);
    ky.push([q.h, 9]);
  }
  for (const q of a.platten) {
    kx.push([q.x0, 3], [q.x1, 3]);
    kz.push([q.z0, 3], [q.z1, 3]);
  }
  const Y = linien(0, raum.h, ky, h);
  const boden = a.umluft.length > 0;
  const G = neuesGitter(linien(raum.x0, raum.x1, kx, h), boden ? [-0.2, -0.1, ...Y] : Y, linien(raum.z0, raum.z1, kz, h));
  const S = loeser(G, { tRef: a.zuluft });
  const { achsen, schritt } = G;
  S.T.fill(a.zuluft + 2);
  if (boden) for (let k = 1; k <= G.nz; k++) for (let i = 1; i <= G.nx; i++) for (const j of [1, 2]) S.fest[G.nr(i, j, k)] = 1;

  /* ---------- Lage eines Schranks oder Kühlers im Gitter ---------- */
  function lage(q) {
    const achse = q.r % 2 ? 0 : 2;
    const quer = achse === 0 ? 2 : 0;
    const [mt, mq] = achse === 0 ? [q.x, q.z] : [q.z, q.x];
    const plus = q.r === 0 || q.r === 1;
    const X = achsen[achse];
    const tief = bereich(X, mt - q.t / 2, mt + q.t / 2);
    if (plus) tief.reverse();
    const lat = bereich(achsen[quer], mq - q.b / 2, mq + q.b / 2);
    const hoch = bereich(G.y, 0, q.h);
    const vorn = mt + (plus ? 1 : -1) * q.t / 2;
    const zelle = (t, j, l) => (achse === 0 ? G.nr(t, j, l) : G.nr(l, j, t));
    /** Fläche zwischen zwei Zellen, die in der Tiefe hintereinander liegen */
    const zwischen = (t1, t2, j, l) => zelle(Math.max(t1, t2), j, l);
    const A2 = (j, l) => G.y.D[j] * achsen[quer].D[l];
    const aussen = plus ? 1 : -1;
    return { achse, quer, plus, X, tief, lat, hoch, vorn, zelle, zwischen, A2, aussen, breite: lat.reduce((s, l) => s + achsen[quer].D[l], 0) };
  }

  /* ---------- Feste Körper ---------- */
  const zu = [new Uint8Array(G.n), new Uint8Array(G.n), new Uint8Array(G.n)];
  const fuellen = q => {
    for (const k of bereich(G.z, q.z0, q.z1)) for (const j of bereich(G.y, q.y0, q.y1)) for (const i of bereich(G.x, q.x0, q.x1)) S.fest[G.nr(i, j, k)] = 1;
  };
  a.klotz.forEach(fuellen);
  const bloecke = [...a.kuehler, ...a.umluft].map(q => {
    const L = lage(q);
    const zellen = [];
    for (const t of L.tief) for (const j of L.hoch) for (const l of L.lat) {
      const c = L.zelle(t, j, l);
      S.fest[c] = 1;
      zellen.push(c);
    }
    return { q, L, zellen };
  });

  /* ---------- Schränke ---------- */
  const racks = a.racks.map(q => {
    const L = lage(q);
    const { tief, lat, hoch, zelle, quer, achse, X } = L;
    const abstand = t => Math.abs(X.M[t] - L.vorn);
    let nv = Math.max(1, tief.filter(t => abstand(t) < A.frontraum).length);
    if (nv > tief.length - 2) nv = Math.max(1, tief.length - 2);
    const nk = Math.max(1, Math.min(tief.length - nv - 1, tief.filter(t => abstand(t) < A.frontraum + A.geraetetiefe).length - nv));
    const vorraum = tief.slice(0, nv);
    const kanal = tief.slice(nv, nv + nk);
    const hinten = tief.slice(nv + nk);
    const niedrig = q.r === 0 || q.r === 3 ? q.links : q.rechts;
    const hoher = q.r === 0 || q.r === 3 ? q.rechts : q.links;
    const oben = hoch.at(-1);
    const sq = schritt[quer];
    tief.forEach(t => {
      const imKanal = kanal.includes(t);
      for (const j of hoch) {
        if (imKanal || !niedrig) zu[quer][zelle(t, j, lat[0])] = 1;
        if (imKanal || !hoher) zu[quer][zelle(t, j, lat.at(-1)) + sq] = 1;
        for (const l of lat) {
          const c = zelle(t, j, l);
          S.fest[c] = 0;
          if (imKanal) {
            if (l !== lat[0]) zu[quer][c] = 1;
            zu[1][c] = 1;
          }
        }
      }
      for (const l of lat) zu[1][zelle(t, oben, l) + G.sy] = 1;
    });
    return { q, L, vorraum, kanal, hinten, zellen: [], schicht: [], druck: 0 };
  });

  /* ---------- Einhausung ---------- */
  const spalte = [];
  for (const g of a.gaenge) {
    const X = bereich(G.x, g.x0, g.x1);
    const Z = bereich(G.z, g.z0, g.z1);
    const hoch = bereich(G.y, 0, g.h);
    const dach = hoch.at(-1);
    const menge = a.racks.filter(q => g.reihen.includes(q.reihe)).reduce((s, q) => s + q.v, 0);
    const F = X.reduce((s, i) => s + G.x.D[i], 0) * Z.reduce((s, k) => s + G.z.D[k], 0);
    const leck = A.leckEinhausung * Math.max(0.05, menge) / Math.sqrt(A.leckEinhausungPa / LUFT.rho);
    for (const k of Z) for (const i of X) spalte.push({ achse: 1, c: G.nr(i, dach, k) + G.sy, leck: leck * G.x.D[i] * G.z.D[k] / F });
    const wand = (achse, c) => { zu[achse][c] = 1; };
    for (const j of hoch) {
      if (g.laengs === 'x') for (const k of Z) {
        wand(0, G.nr(X[0], j, k));
        wand(0, G.nr(X.at(-1), j, k) + 1);
      } else for (const i of X) {
        wand(2, G.nr(i, j, Z[0]));
        wand(2, G.nr(i, j, Z.at(-1)) + G.sz);
      }
      // Seiten des Gangs: über niedrigeren Schränken und in Lücken geschlossen, vor Schränken bleibt die Tür offen
      const dicht = (achse, c, rueck) => { if (!racks.some(r => g.reihen.includes(r.q.reihe) && !rueck && imSchrank(r, c, achse))) zu[achse][c] = 1; };
      if (g.laengs === 'x') for (const i of X) {
        dicht(2, G.nr(i, j, Z[0]));
        dicht(2, G.nr(i, j, Z.at(-1)) + G.sz);
      } else for (const k of Z) {
        dicht(0, G.nr(X[0], j, k));
        dicht(0, G.nr(X.at(-1), j, k) + 1);
      }
    }
  }
  /** Liegt eine der beiden Zellen an der Fläche in diesem Schrank? */
  function imSchrank(r, c, achse) {
    r.menge ??= new Set(r.L.tief.flatMap(t => r.L.hoch.flatMap(j => r.L.lat.map(l => r.L.zelle(t, j, l)))));
    return r.menge.has(c) || r.menge.has(c - schritt[achse]);
  }
  S.oeffnen(zu);
  for (const s of spalte) if (!S.fest[s.c] && !S.fest[s.c - G.sy] && s.leck > 0) S.elementNeu({ achse: 1, c: s.c, sinn: 1, leck: s.leck, art: 'dach' });

  /* ---------- Schränke: Türen, Geräte, Undichtheit ---------- */
  for (const r of racks) {
    const { q, L, vorraum, kanal, hinten } = r;
    const { achse, aussen, lat, hoch, zelle, zwischen, A2, breite } = L;
    const zv = lochblech(q.loch.vorn) / 2;
    const zh = lochblech(q.loch.hinten) / 2;
    const t0 = vorraum[0];
    const t1 = hinten.at(-1);
    for (const j of hoch) for (const l of lat) {
      S.verlust[achse][zwischen(t0 + aussen, t0, j, l)] = zv;
      S.verlust[achse][zwischen(t1, t1 - aussen, j, l)] = zh;
    }
    const cv = vorraum.at(-1);
    const wege = [cv, ...kanal, hinten[0]];
    for (const j of hoch) {
      const [y0, y1] = [G.y.L[j - 1], G.y.L[j]];
      const s = { j, y: G.y.M[j], v: 0, w: 0, hinten: 0, vorn: 0, leck: 0, kg: 0, elemente: [], tGeraet: null };
      for (const z of q.he) {
        const anteil = Math.max(0, Math.min(y1, z.y1) - Math.max(y0, z.y0)) / (z.y1 - z.y0);
        if (anteil > 0) for (const name of ['v', 'w', 'hinten', 'vorn', 'leck', 'kg']) s[name] += z[name] * anteil;
      }
      for (const l of lat) {
        const teil = achsen[L.quer].D[l] / breite;
        const e = S.elementNeu({ achse, c: zwischen(cv, kanal[0], j, l), sinn: -aussen, v0: s.v * teil, pa: A.druckGeraet, leck: s.leck * teil, art: 'geraet' });
        e.teil = teil;
        e.vorn = zelle(cv, j, l);
        e.hinten = zelle(hinten[0], j, l);
        e.kanal = kanal.map(t => zelle(t, j, l));
        e.wege = wege.slice(1).map((t, i) => ({ achse, c: zwischen(wege[i], t, j, l), menge: 0 }));
        S.umleitung.push(...e.wege);
        S.quelle[e.hinten] += s.hinten * teil / RHO_CP;
        S.quelle[e.vorn] += s.vorn * teil / RHO_CP;
        s.elemente.push(e);
      }
      r.schicht.push(s);
    }
    // Kabelöffnung im Dach
    if (q.loch.oben > 0) for (const t of hinten) for (const l of lat) {
      const c = zelle(t, hoch.at(-1), l) + G.sy;
      if (!S.fest[c]) S.elementNeu({ achse: 1, c, sinn: 1, leck: q.loch.oben * L.X.D[t] * achsen[L.quer].D[l] / Math.sqrt(A.leckZeta / 2), art: 'kabel' });
    }
    if (q.rueck) {
      r.tuer = { ...q.rueck, daten: kuehlerDaten('backcooler', { ...q.rueck.werte, breite: q.b * 1000, hoehe: q.h * 1000 }), kw: 0, kwMax: 0, zu: 0, rein: 0, v: 0 };
      r.tuer.zellen = hoch.flatMap(j => lat.map(l => zelle(t1, j, l)));
      r.tuer.flaechen = hoch.flatMap(j => lat.map(l => zwischen(t1, t1 - aussen, j, l)));
    }
  }

  /* ---------- Kühler ---------- */
  const kuehler = bloecke.map(({ q, L, zellen }, nr) => {
    const { achse, aussen, lat, hoch, zelle, zwischen, A2 } = L;
    const umluft = nr >= a.kuehler.length;
    const aus = [];
    const an = [];
    if (umluft) {
      for (const t of L.tief) for (const l of lat) {
        const c = zelle(t, hoch.at(-1), l) + G.sy;
        if (!S.fest[c]) an.push({ achse: 1, c, luft: c, A: L.X.D[t] * achsen[L.quer].D[l], sinn: -1 });
      }
    } else for (const j of hoch) for (const l of lat) {
      const v = L.tief[0];
      const b = L.tief.at(-1);
      const cv = zelle(v + aussen, j, l);
      const ch = zelle(b - aussen, j, l);
      if (!S.fest[cv]) aus.push({ achse, c: zwischen(v + aussen, v, j, l), luft: cv, A: A2(j, l), sinn: aussen });
      if (!S.fest[ch]) an.push({ achse, c: zwischen(b, b - aussen, j, l), luft: ch, A: A2(j, l), sinn: aussen });
    }
    const daten = umluft ? null : kuehlerDaten(q.produkt, q.werte);
    const vMax = umluft ? q.v : (daten?.m3hLuft || 0) / 3600;
    return { q, umluft, daten, vMax, aus, an, zellen, an_: an.reduce((s, f) => s + f.A, 0), aus_: aus.reduce((s, f) => s + f.A, 0), v: 0, zu: a.zuluft, rein: a.zuluft + 10, kw: 0, kwMax: 0, schub: 0, tot: false };
  });
  const flaechenZu = [];
  if (boden) {
    const platte = (x, z) => a.platten.some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1);
    for (let k = 1; k <= G.nz; k++) for (let i = 1; i <= G.nx; i++) {
      const c = G.nr(i, 3, k);
      if (!S.fest[c]) flaechenZu.push({ c, wand: c - G.sy, A: G.x.D[i] * G.z.D[k], platte: platte(G.x.M[i], G.z.M[k]) });
    }
  }
  const platteA = flaechenZu.filter(f => f.platte).reduce((s, f) => s + f.A, 0);
  const bodenA = flaechenZu.filter(f => !f.platte).reduce((s, f) => s + f.A, 0);
  S.fertigstellen();

  /* ---------- Regelung ---------- */
  const { fall } = a;
  let ausfall = null;
  const soll = a.zuluft;
  function mengen() {
    const an = kuehler.filter(k => !k.tot && k.vMax > 0 && k.an_ > 0 && (k.umluft || k.aus_ > 0));
    const zonen = new Map();
    let rest = 0;
    for (const r of racks) {
      const v = r.schicht.reduce((s, q) => s + q.elemente.reduce((x, e) => x + (e.vGeraet || e.v0), 0), 0) * A.zuschlag;
      if (r.tuer) continue;
      if (an.some(k => !k.umluft && k.q.zone === r.q.zone && r.q.zone >= 0)) zonen.set(r.q.zone, (zonen.get(r.q.zone) || 0) + v);
      else rest += v;
    }
    const gesamt = an.reduce((s, k) => s + k.vMax, 0);
    for (const k of kuehler) k.soll = 0;
    for (const k of an) {
      const zone = an.filter(x => !x.umluft && x.q.zone === k.q.zone).reduce((s, x) => s + x.vMax, 0);
      k.soll = (k.umluft ? 0 : (zonen.get(k.q.zone) || 0) * k.vMax / zone) + rest * k.vMax / gesamt;
    }
    // Was einzelne Kühler nicht schaffen, übernehmen die anderen
    for (let i = 0; i < 2; i++) {
      const fehlt = an.reduce((s, k) => s + Math.max(0, k.soll - k.vMax), 0);
      const frei = an.reduce((s, k) => s + Math.max(0, k.vMax - k.soll), 0);
      for (const k of an) k.soll = k.soll > k.vMax ? k.vMax : k.soll + (frei > 0 ? Math.min(1, fehlt / frei) * (k.vMax - k.soll) : 0);
    }
    for (const k of an) {
      k.soll = fall.luefter ? k.vMax * fall.luefter / 100 : klemme(k.soll + k.schub * (k.vMax - k.soll), A.drehzahlMin * k.vMax, k.vMax);
    }
  }
  const mittelT = (l, menge) => {
    let s = 0;
    let w = 0;
    for (const f of l) {
      const g = menge ? menge(f) : f.A;
      s += g * S.T[f.luft];
      w += g;
    }
    return w > 0 ? s / w : a.zuluft;
  };
  const druckBei = l => l.reduce((s, f) => s + f.A * S.p[f.luft], 0) / (l.reduce((s, f) => s + f.A, 0) || 1);

  function kuehlen(dt) {
    mengen();
    let bodenV = 0;
    let bodenT = 0;
    for (const k of kuehler) {
      const gegen = k.umluft || !k.an.length || !k.aus.length ? 0 : LUFT.rho * (druckBei(k.an) - druckBei(k.aus));
      const ziel = k.soll * klemme(1 + gegen / (2 * A.druckKuehler), 0.2, 1.15);
      k.v += (dt ? Math.min(1, dt / 5) : 0.15) * (ziel - k.v);
      if (k.soll === 0 && k.v < 1e-4 * k.vMax) k.v = 0;
      if (k.tot && !dt) k.v = 0;
      k.rein += (dt ? 1 : 0.3) * (mittelT(k.an) - k.rein);
      const ohneKaelte = ausfall?.art === 'wasser';
      if (k.v > 1e-4) {
        const m3h = k.v * 3600;
        k.kwMax = ohneKaelte || k.tot ? 0 : k.umluft ? k.q.kw * klemme((k.rein - fall.wasser) / 16, 0, 1.5) * Math.min(1, (k.v / k.vMax) ** 0.6) : kuehlleistung(k.daten, { wasserEin: fall.wasser, aussen: fall.aussen, luftEin: k.rein, m3hLuft: m3h, kw: 999 }).kw;
        const kann = k.rein - k.kwMax * 1000 / (RHO_CP * k.v);
        if (fall.regel === 'rueckluft') k.stell = klemme((k.stell ?? soll) + (dt ? dt / 60 : 0.05) * (soll + 11 - k.rein), 12, 35);
        const wunsch = fall.regel === 'rueckluft' ? k.stell : soll;
        const zu = Math.min(k.rein, Math.max(wunsch, kann));
        k.zu += (dt ? Math.min(1, dt / 10) : 0.3) * (zu - k.zu);
        k.schub = klemme(k.schub + (kann > wunsch + 0.2 ? 0.02 : -0.01) * (dt || 1), 0, 1);
        k.kw = RHO_CP * k.v * (k.rein - k.zu) / 1000;
      } else {
        k.kw = 0;
        k.kwMax = 0;
      }
      for (const c of k.zellen) S.T[c] = k.v > 0 ? k.zu : S.T[k.an[0]?.luft ?? c];
      for (const f of k.aus) S.vorgabe(f.achse, f.c, f.sinn * k.v / k.aus_, f.A);
      for (const f of k.an) S.vorgabe(f.achse, f.c, f.sinn * k.v / k.an_, f.A);
      if (k.umluft) {
        bodenV += k.v;
        bodenT += k.v * k.zu;
      }
    }
    if (boden) {
      const t = bodenV > 0 ? bodenT / bodenV : a.zuluft;
      const vp = platteA > 0 ? bodenV * (1 - A.leckBoden) / platteA : 0;
      const vb = bodenA > 0 ? (bodenV - vp * platteA) / bodenA : 0;
      for (const f of flaechenZu) {
        S.T[f.wand] = t;
        S.T[f.wand - G.sy] = t;
        S.vorgabe(1, f.c, f.platte ? vp : vb, f.A);
      }
    }
  }

  function belueften(dt) {
    for (const r of racks) {
      for (const s of r.schicht) {
        let v = 0;
        let tv = 0;
        for (const e of s.elemente) {
          for (const w of e.wege) w.menge = e.sinn * e.vGeraet;
          S.leit[e.vorn] = 0;
          S.leit[e.hinten] = 0;
          if (e.vSpalt < 0) {
            S.leit[e.vorn] = -e.vSpalt;
            S.leitT[e.vorn] = S.T[e.hinten];
          } else if (e.vSpalt > 0) {
            S.leit[e.hinten] = e.vSpalt;
            S.leitT[e.hinten] = S.T[e.vorn];
          }
          v += e.vGeraet;
          tv += e.vGeraet * S.T[e.vorn];
        }
        s.fluss = v;
        s.ein = v > 1e-7 ? tv / v : s.elemente.reduce((x, e) => x + S.T[e.vorn] * e.teil, 0);
        let warm = s.w / RHO_CP;
        if (dt && s.kg > 0 && v > 1e-7) {
          s.tGeraet ??= s.ein + s.w / (RHO_CP * A.grad * v);
          const ab = A.grad * v * (s.tGeraet - s.ein);
          s.tGeraet += dt * (s.w - RHO_CP * ab) / (s.kg * A.speicherGeraet);
          warm = ab;
        }
        for (const e of s.elemente) for (const c of e.kanal) S.quelle[c] = warm * e.teil / e.kanal.length;
      }
      if (r.tuer) tuerKuehlen(r);
      if (dt) blech(r, dt);
    }
  }
  /** Blech und Rahmen speichern Wärme hinten im Schrank */
  function blech(r, dt) {
    const zellen = r.blech ??= r.schicht.flatMap(s => s.elemente.map(e => e.hinten));
    const luft = zellen.reduce((s, c) => s + S.T[c], 0) / zellen.length;
    r.tBlech ??= luft;
    const flaeche = 2 * r.q.h * (r.q.b + r.q.t);
    const g = A.blechUebergang * flaeche / RHO_CP;
    for (const c of zellen) {
      const alt = S.leit[c];
      const dazu = g / zellen.length;
      S.leitT[c] = (alt * S.leitT[c] + dazu * r.tBlech) / (alt + dazu);
      S.leit[c] = alt + dazu;
    }
    r.tBlech += dt * A.blechUebergang * flaeche * (luft - r.tBlech) / ((r.q.kgBlech || A.blechKg) * A.speicherBlech);
  }
  /** Kühler in der Hecktür: die Geräte drücken die Luft hindurch */
  function tuerKuehlen(r) {
    const t = r.tuer;
    const v = r.schicht.reduce((s, q) => s + q.fluss, 0);
    const rein = v > 1e-6 ? r.schicht.reduce((s, q) => s + q.fluss * q.ein, 0) / v + r.q.waerme / (RHO_CP * v) : a.zuluft;
    t.v = v;
    t.rein = rein;
    t.kwMax = t.tot || ausfall?.art === 'wasser' || v < 1e-6 ? 0 : kuehlleistung(t.daten, { wasserEin: fall.wasser, luftEin: rein, m3hLuft: v * 3600 }).kw;
    t.zu = Math.min(rein, Math.max(soll, rein - t.kwMax * 1000 / (RHO_CP * Math.max(1e-6, v))));
    t.kw = RHO_CP * v * (rein - t.zu) / 1000;
    const letzte = r.hinten.length > 1;
    t.zellen.forEach((c, i) => {
      const menge = Math.abs(S.fluss[r.L.achse][t.flaechen[i]]);
      if (letzte) S.leit[c] = 0;
      if (t.kwMax > 0) {
        const alt = S.leit[c];
        const dazu = 20 * menge + 1e-4;
        S.leitT[c] = (alt * S.leitT[c] + dazu * t.zu) / (alt + dazu);
        S.leit[c] = alt + dazu;
      }
    });
  }

  const N = {
    G, S, a, racks, kuehler, boden: boden ? flaechenZu : null,
    regeln: (dt = 0) => {
      kuehlen(dt);
      belueften(dt);
    },
    ausfallen(x) {
      ausfall = x;
      for (const k of kuehler) k.tot = x?.art === 'strom' || (x?.art === 'kuehler' && x.ids.includes(k.q.id));
      for (const r of racks) if (r.tuer) r.tuer.tot = x?.art === 'kuehler' && x.ids.includes(r.tuer.id);
    },
    anheben() {
      const waerme = a.racks.reduce((s, q) => s + q.waerme, 0) / 1000;
      const l = [...kuehler, ...racks.map(r => r.tuer).filter(Boolean)].filter(k => k.kwMax > 0);
      const kuehlung = l.reduce((s, k) => s + k.kw, 0);
      if (!l.some(k => k.kw > 0.97 * k.kwMax)) return 0;
      const leit = l.reduce((s, k) => s + RHO_CP * k.v / 1000, 0);
      const d = klemme(0.5 * (waerme - kuehlung) / Math.max(leit, 1e-3), -1.5, 1.5);
      for (let c = 0; c < G.n; c++) if (!S.fest[c]) S.T[c] += d;
      return d;
    },
    messen() {
      const liste = racks.map(r => {
        const profil = r.schicht.map(s => ({ y: s.y, T: s.ein ?? a.zuluft, v: s.fluss || 0 }));
        const v = r.schicht.reduce((s, q) => s + (q.fluss || 0), 0);
        const ein = v > 1e-7 ? profil.reduce((s, q) => s + q.v * q.T, 0) / v : profil.reduce((s, q) => s + q.T, 0) / profil.length;
        const spalt = r.schicht.reduce((s, q) => s + q.elemente.reduce((x, e) => x + Math.max(0, -e.vSpalt), 0), 0);
        const aus = r.schicht.flatMap(s => s.elemente).reduce((s, e) => [s[0] + Math.max(0, e.vGeraet) * S.T[e.hinten], s[1] + Math.max(0, e.vGeraet)], [0, 0]);
        return { id: r.q.id, profil, v, ein, aus: aus[1] > 0 ? aus[0] / aus[1] : ein, spalt, waerme: r.q.waerme };
      });
      const geraete = [...kuehler.map(k => ({ id: k.q.id, name: k.q.name, bauart: k.q.bauart, v: k.v, vMax: k.vMax, zu: k.zu, rein: k.rein, kw: k.kw, kwMax: k.kwMax, tot: k.tot })), ...racks.filter(r => r.tuer).map(r => ({ id: r.tuer.id, name: r.tuer.name, bauart: r.tuer.bauart, v: r.tuer.v, vMax: r.tuer.daten.m3hLuftNenn / 3600, zu: r.tuer.zu, rein: r.tuer.rein, kw: r.tuer.kw, kwMax: r.tuer.kwMax, tot: Boolean(r.tuer.tot) }))];
      return { racks: liste, kuehler: geraete, waerme: a.racks.reduce((s, q) => s + q.waerme, 0) / 1000, kuehlung: geraete.reduce((s, k) => s + k.kw, 0) };
    },
  };
  return N;
}
