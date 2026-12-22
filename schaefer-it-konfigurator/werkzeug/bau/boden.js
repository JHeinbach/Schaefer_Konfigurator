/* =====================================================================
   Doppelboden im Serverraum: Platten 600 × 600 mit Ausschnitten unter den Racks, Stützen, Lochplatten
   ---------------------------------------------------------------------
   Racks und Kühler stehen auf Sockelgestellen direkt auf dem Rohboden; dort liegen keine Platten und stehen keine Stützen.
   Stützen, die einer Rohrleitung im Weg stehen, rücken zur Seite. Lochplatten liegen nur in Kaltgängen ohne SideCooler: mit Kühlern in der Reihe
   kommt die Luft aus den Kühlern, dann bleibt der Boden dicht.
   ===================================================================== */
import { X, NZ } from './kern.js';
import { ecken, imRaum, masseReihe } from './raumplan.js';
export const PLATTE = 600, DICKE = 38;
/** Grundflächen der Racks und Kühler ohne Lücken: [x0, x1, z0, z1] */
export function standflaechen(plan, w) { const T = Number(w.tiefe) / 2, aus = []; for (const r of plan) { const { orte, breiten } = masseReihe(r, w); let a = null; const zu = e => { if (a === null) return; const p = imRaum(r, a, -T), q = imRaum(r, e, T); aus.push([Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])]); a = null; }; r.plaetze.forEach((p, i) => { const x0 = orte[i] - breiten[i] / 2; if (p === 'L') zu(x0); else a ??= x0; }); zu(orte.at(-1) + breiten.at(-1) / 2); } return aus; }
/** Rechteck ohne die Ausschnitte in Rechtecke zerlegen */
export function zerlegen([x0, x1, z0, z1], weg) { const zs = [...new Set([z0, z1, ...weg.flatMap(q => [q[2], q[3]])])].filter(z => z >= z0 && z <= z1).sort((a, b) => a - b), aus = []; for (let i = 0; i + 1 < zs.length; i++) { const [a, e] = [zs[i], zs[i + 1]], m = (a + e) / 2; let x = x0; for (const q of weg.filter(q => q[2] < m && q[3] > m).sort((p, o) => p[0] - o[0])) { if (q[0] > x) aus.push([x, Math.min(q[0], x1), a, e]); x = Math.max(x, q[1]); } if (x < x1) aus.push([x, x1, a, e]); } return aus; }
/** Lage der Stützen im Raster: nicht unter Racks, neben Rohren zur Seite gerückt */
export function stuetzenLage(w, stand, rohre) {
  const RB = Number(w.raumbreite), RT = Number(w.raumtiefe), nx = Math.round(RB / PLATTE), nz = Math.round(RT / PLATTE), l = [], voll = (x, z, f, r) => f.some(q => x > q[0] - r && x < q[1] + r && z > q[2] - r && z < q[3] + r);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = -RB / 2 + i * PLATTE + (i ? (i === nx ? -50 : 0) : 50), z = -RT / 2 + j * PLATTE + (j ? (j === nz ? -50 : 0) : 50); if (voll(x, z, stand, 45)) continue; if (!voll(x, z, rohre, 52)) { l.push([x, z]); continue; }
    let best = null; for (const d of [60, 110, 160, 210, 260]) { for (const [a, c] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const p = [x + a, z + c]; if (Math.abs(p[0]) > RB / 2 - 50 || Math.abs(p[1]) > RT / 2 - 50 || voll(...p, stand, 45) || voll(...p, rohre, 52)) continue; best = p; break; } if (best) break; } if (best) l.push(best); } return l;
}
/** Boden bauen. y = Oberkante des fertigen Bodens = hb. offen: nur Stützen und Rohboden */
export function doppelboden(b, g, w, { plan, gaenge, rohre = [], offen = false }) {
  const RB = Number(w.raumbreite), RT = Number(w.raumtiefe), hb = Number(w.doppelboden), nx = Math.round(RB / PLATTE), nz = Math.round(RT / PLATTE), x0 = -RB / 2, z0 = -RT / 2, stand = standflaechen(plan, w), rund = v => Math.round(v);
  if (!hb) { b.schild('Bodenbelag', `boden|${nx}|${nz}|f|`, { o: [x0, 2, -z0], u: X, v: NZ, b: RB, h: RT, in: g }); return; }
  const loch = []; for (const q of gaenge) { if ([q.a, q.b].some(i => plan[i].plaetze.includes('K'))) continue; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const cx = x0 + (i + 0.5) * PLATTE, cz = z0 + (j + 0.5) * PLATTE, [a, c] = q.laengs === 'x' ? [cx, cz] : [cz, cx]; if (a > q.von + 200 && a < q.bis - 200 && Math.abs(c - q.mitte) < q.gang / 2 + 1) loch.push(`${i},${j}`); } }
  if (offen) b.schild('Rohboden', `boden|${nx}|${nz}|f|`, { o: [x0, 2, -z0], u: X, v: NZ, b: RB, h: RT, in: g });
  else { b.schild('Bodenbelag', `boden|${nx}|${nz}|d|${loch.join(';')}|${stand.map(q => [q[0] - x0, q[2] - z0, q[1] - q[0], q[3] - q[2]].map(rund).join(',')).join(';')}`, { o: [x0, hb + 0.6, -z0], u: X, v: NZ, b: RB, h: RT, in: g }); for (const q of zerlegen([x0, -x0, z0, -z0], stand)) b.kasten('Doppelbodenplatten', 'kunststoff:#B9BDC1', q[0], q[1], hb - DICKE, hb - 9, q[2], q[3], { in: g, still: true }); } // 9 mm unter dem Belag, sonst flimmern beide Flächen aus der Ferne
  const stuetze = q => { b.kasten('Fußplatte', 'zink', -50, 50, 0, 3, -50, 50, { in: q }); b.zylinder('Doppelbodenstütze', 'zink', 28, hb - DICKE - 6, [0, 3, 0], 'y', { in: q }); b.dreh('Stellmutter', 'zink', [[42, 14]], [0, (hb - DICKE) * 0.72, 0], 'y', { in: q, still: true }); b.kasten('Kopfplatte', 'zink', -45, 45, hb - DICKE - 3, hb - DICKE, -45, 45, { in: q }); };
  for (const [x, z] of stuetzenLage(w, stand, rohre)) b.baustein(`stuetze|${hb}`, 'Doppelbodenstütze', stuetze, { pos: [x, 0, z], in: g });
}
