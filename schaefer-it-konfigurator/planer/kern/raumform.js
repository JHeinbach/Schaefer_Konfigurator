/* =====================================================================
   Raumform: Umriss und Fläche des Raums ohne die abgezogenen Ecken
   ---------------------------------------------------------------------
   formVon(raum) → { schleifen: [[[x, z], …]], ecken: Set der abgezogenen Objekte, flaeche in m² }
   ===================================================================== */
import { merken } from './merken.js';

const drehKasten = (x, z, breite, tiefe, dreh = 0) => {
  const w = dreh * Math.PI / 180, c = Math.abs(Math.cos(w)), s = Math.abs(Math.sin(w)), hb = (breite * c + tiefe * s) / 2, ht = (breite * s + tiefe * c) / 2;
  return { x0: x - hb, x1: x + hb, z0: z - ht, z1: z + ht };
};

const gerade = o => Math.abs(((o.dreh || 0) % 90 + 90) % 90) < 0.01;
/** Umriss des Raums ohne die raumhohen Flächen an den Wänden („Ecke abziehen“).
    { schleifen: [[[x, z], …]], ecken: Set der abgezogenen Objekte, flaeche in m² } */
export const raumForm = merken((objekte, breite, tiefe, hoehe) => {
  const w = { x0: -breite / 2, x1: breite / 2, z0: -tiefe / 2, z1: tiefe / 2 };
  const kandidaten = objekte.filter(o => o.art === 'block' && gerade(o) && o.hoehe >= hoehe - 1).map(o => ({ id: o.id, k: drehKasten(o.x, o.z, o.breite, o.tiefe, o.dreh) }));
  const beruehrt = (a, b) => a.x0 <= b.x1 + 1 && a.x1 >= b.x0 - 1 && a.z0 <= b.z1 + 1 && a.z1 >= b.z0 - 1;
  const an = kandidaten.filter(({ k }) => k.x0 <= w.x0 + 1 || k.x1 >= w.x1 - 1 || k.z0 <= w.z0 + 1 || k.z1 >= w.z1 - 1);
  for (let neu = true; neu;) {
    neu = false;
    for (const c of kandidaten) if (!an.includes(c) && an.some(a => beruehrt(a.k, c.k))) { an.push(c); neu = true; }
  }
  const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
  const xs = [...new Set([w.x0, w.x1, ...an.flatMap(c => [klemme(c.k.x0, w.x0, w.x1), klemme(c.k.x1, w.x0, w.x1)])])].sort((a, b) => a - b);
  const zs = [...new Set([w.z0, w.z1, ...an.flatMap(c => [klemme(c.k.z0, w.z0, w.z1), klemme(c.k.z1, w.z0, w.z1)])])].sort((a, b) => a - b);
  const innen = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const x = (xs[i] + xs[i + 1]) / 2;
    const z = (zs[j] + zs[j + 1]) / 2;
    return !an.some(({ k }) => x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1);
  };
  // Randkanten so gerichtet, dass der Raum rechts liegt (im Plan im Uhrzeigersinn)
  const kanten = new Map();
  let flaeche = 0;
  const kante = (a, b) => { const key = a.join(); kanten.set(key, [...(kanten.get(key) || []), b]); };
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      if (!innen(i, j)) continue;
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
      flaeche += (x1 - x0) * (z1 - z0);
      if (!innen(i, j - 1)) kante([x0, z0], [x1, z0]);
      if (!innen(i + 1, j)) kante([x1, z0], [x1, z1]);
      if (!innen(i, j + 1)) kante([x1, z1], [x0, z1]);
      if (!innen(i - 1, j)) kante([x0, z1], [x0, z0]);
    }
  }
  const schleifen = [];
  while (kanten.size) {
    const [start] = kanten.keys();
    const l = [];
    let jetzt = start;
    do {
      const ziele = kanten.get(jetzt);
      if (!ziele) break;
      const naechster = ziele.pop();
      if (!ziele.length) kanten.delete(jetzt);
      l.push(jetzt.split(',').map(Number));
      jetzt = naechster.join();
    } while (jetzt !== start);
    schleifen.push(l.filter((c, i) => {
      const a = l[(i - 1 + l.length) % l.length];
      const b = l[(i + 1) % l.length];
      return !((a[0] === c[0] && b[0] === c[0]) || (a[1] === c[1] && b[1] === c[1]));
    }));
  }
  return { schleifen, ecken: new Set(an.map(c => c.id)), flaeche: flaeche / 1e6 };
}, 3);
export const formVon = raum => raumForm(raum.objekte, raum.breite, raum.tiefe, raum.hoehe);
