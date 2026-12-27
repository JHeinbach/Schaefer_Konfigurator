/* =====================================================================
   Einrasten im Grundriss (reine Rechnung): Fluchten, Wände, Gangbreiten, Raster
   ---------------------------------------------------------------------
   einrasten({ kasten, r, andere, raum, raster, tol, achsen }) → { dx, dz, linien: [{ x0, z0, x1, z1 }], fest: { x, z } }
     kasten  Lage des bewegten Teils ohne Einrasten        r       Richtung seiner Front oder null
     andere  hindernisse() ohne das Bewegte                raster  Schrittweite in mm (0 = frei, auf ganze 10 mm)
     tol     Fangweite in mm (aus Bildpunkten gerechnet)
   Reihenfolge: Gangbreite vor Flucht vor Wand vor Raster; bei gleicher Art gewinnt der kleinste Weg.
   ===================================================================== */
import { GANGBREITEN, raumKasten } from './geo.js';

const FRONT = [['z', 1], ['x', 1], ['z', -1], ['x', -1]];
/** Abstände hinter einer Reihe: 900 mm Fluchtweg (wie raumplan.js PLATZ.hinten), 1.200 mm */
const HINTEN = [900, 1200];

function besser(best, weg, rang, tol) {
  if (Math.abs(weg) > tol) return best;
  const wert = Math.abs(weg) - rang * tol * 0.5;
  return !best || wert < best.wert ? { weg, wert, rang } : best;
}

export function einrasten({ kasten: k, r = null, andere = [], raum, raster = 100, tol = 60, achsen = 'xz' }) {
  const w = raumKasten(raum);
  const aus = { dx: 0, dz: 0, linien: [], fest: { x: false, z: false } };
  for (const achse of ['x', 'z']) {
    if (!achsen.includes(achse)) continue;
    const quer = achse === 'x' ? 'z' : 'x';
    const [a, b] = [k[`${achse}0`], k[`${achse}1`]];
    const m = (a + b) / 2;
    const [w0, w1] = [w[`${achse}0`], w[`${achse}1`]];
    let best = null;
    const versuche = (ziel, ist, rang) => { best = besser(best, ziel - ist, rang, tol); };
    for (const h of andere) {
      const q = h.kasten;
      const [c, d] = [q[`${achse}0`], q[`${achse}1`]];
      const ueber = Math.min(k[`${quer}1`], q[`${quer}1`]) - Math.max(k[`${quer}0`], q[`${quer}0`]);
      for (const ist of [a, b]) for (const ziel of [c, d]) versuche(ziel, ist, 1);
      versuche((c + d) / 2, m, 0.9);
      if (r == null || ueber < 300) continue;
      const vorn = FRONT[r];
      const hinten = FRONT[(r + 2) % 4];
      const gang = (richtung, weiten) => {
        if (richtung[0] !== achse) return;
        for (const g of weiten) versuche(richtung[1] > 0 ? c - g : d + g, richtung[1] > 0 ? b : a, 2);
      };
      if (h.art === 'reihe' && h.r === (r + 2) % 4) {
        const davor = vorn[0] === achse && (vorn[1] > 0 ? c > m : d < m);
        gang(davor ? vorn : hinten, davor ? GANGBREITEN : [...HINTEN, 1800]);
      } else gang(hinten, HINTEN);
    }
    versuche(w0, a, 1);
    versuche(w1, b, 1);
    versuche((w0 + w1) / 2, m, 0.7);
    if (r != null && FRONT[r][0] === achse) {
      const s = FRONT[r][1];
      for (const g of HINTEN) versuche(s > 0 ? w0 + g : w1 - g, s > 0 ? a : b, 1.4);
    }
    let weg;
    if (best) weg = best.weg;
    else if (raster) weg = Math.round((a - w0) / raster) * raster + w0 - a;
    else weg = Math.round((a - w0) / 10) * 10 + w0 - a;
    aus[`d${achse}`] = weg;
    aus.fest[achse] = !!best;
  }
  // Hilfslinien: alles, was nach dem Einrasten genau fluchtet
  const n = { x0: k.x0 + aus.dx, x1: k.x1 + aus.dx, z0: k.z0 + aus.dz, z1: k.z1 + aus.dz };
  const linie = (achse, lage, q) => {
    const quer = achse === 'x' ? 'z' : 'x';
    const von = Math.min(n[`${quer}0`], q[`${quer}0`]);
    const bis = Math.max(n[`${quer}1`], q[`${quer}1`]);
    const alt = aus.linien.find(l => l.achse === achse && Math.abs(l.lage - lage) < 0.6);
    if (alt) Object.assign(alt, { von: Math.min(alt.von, von), bis: Math.max(alt.bis, bis) });
    else aus.linien.push({ achse, lage, von, bis });
  };
  for (const achse of ['x', 'z']) {
    if (!aus.fest[achse]) continue;
    const meine = [n[`${achse}0`], n[`${achse}1`], (n[`${achse}0`] + n[`${achse}1`]) / 2];
    for (const h of [...andere, { kasten: w, wand: true }]) {
      const [c, d] = [h.kasten[`${achse}0`], h.kasten[`${achse}1`]];
      for (const lage of [c, d]) if (meine.slice(0, 2).some(v => Math.abs(v - lage) < 0.6)) linie(achse, lage, h.kasten);
      if (Math.abs(meine[2] - (c + d) / 2) < 0.6) linie(achse, meine[2], h.kasten);
    }
  }
  aus.linien = aus.linien.map(l => (l.achse === 'x' ? { x0: l.lage, x1: l.lage, z0: l.von, z1: l.bis } : { z0: l.lage, z1: l.lage, x0: l.von, x1: l.bis }));
  return aus;
}

/** Einen einzelnen Punkt einrasten (Messen, Rechteck aufziehen, Wand): Ecken und Kanten, sonst Raster */
export function punktEinrasten({ x, z, andere = [], raum, raster = 100, tol = 60 }) {
  const w = raumKasten(raum);
  const fange = (v, achse) => {
    let best = null;
    for (const q of [...andere.map(h => h.kasten), w]) for (const kante of ['0', '1']) best = besser(best, q[achse + kante] - v, 1, tol);
    if (best) return v + best.weg;
    const s = raster || 10;
    return Math.round((v - w[`${achse}0`]) / s) * s + w[`${achse}0`];
  };
  return { x: fange(x, 'x'), z: fange(z, 'z') };
}
