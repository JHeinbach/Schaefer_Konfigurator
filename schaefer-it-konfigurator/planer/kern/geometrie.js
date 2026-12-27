/* =====================================================================
   Geometrie der Reihen im Raum. Rechnet direkt aus dem Modell, ohne gemerkte Werte: auch innerhalb von Befehlen verwendbar
   ---------------------------------------------------------------------
   platzMasse(p, raum, typ) · reihenMasse(p, raum, reihe) → { laenge, breiten, orte } (orte = Mitte je Platz ab Reihenmitte)
   punkt(reihe, laengs, vor) Reihenkoordinaten → Raum · lokal(reihe, x, z) Raum → Reihe { laengs, vor } · eckenReihe(p, raum, reihe) · platzMitte(p, raum, reihe, i)
   RICHTUNG[r] = [dx, dz] der Front · laengsAchse(r) 'x' | 'z'
   ===================================================================== */
import { fertig } from './produkte.js';
import { planbar } from '../../werkzeug/bau/planbar.js';

export const KUEHLER_BREITE = 300, LUECKE = 600;
export const RICHTUNG = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const laengsAchse = r => (r % 2 ? 'z' : 'x');

export function platzMasse(p, raum, typ) {
  if (typ === 'K') return { breite: KUEHLER_BREITE, tiefe: Number(raum.w.tiefe), hoehe: Number(raum.w.hoehe) };
  if (typ === 'L') return { breite: LUECKE, tiefe: Number(raum.w.tiefe), hoehe: 0 };
  const s = p.schraenke.find(x => x.id === typ); if (!s) return { breite: 800, tiefe: Number(raum.w.tiefe), hoehe: Number(raum.w.hoehe) };
  const v = fertig(s.produkt, s.werte);
  if (s.produkt === 'is1-rack') return { breite: Number(v.breite), tiefe: Number(v.tiefe), hoehe: Number(v.hoehe) };
  return planbar(s.produkt).masse(v);
}
export function reihenMasse(p, raum, reihe) {
  const breiten = reihe.plaetze.map(t => platzMasse(p, raum, t.typ).breite), laenge = breiten.reduce((a, b) => a + b, 0);
  let x = -laenge / 2; const orte = breiten.map(b => (x += b) - b / 2);
  return { laenge, breiten, orte };
}
export function punkt(reihe, laengs, vor = 0) {
  const { x, z } = reihe;
  return [[x + laengs, z + vor], [x + vor, z - laengs], [x - laengs, z - vor], [x - vor, z + laengs]][reihe.r];
}
export function lokal(reihe, x, z) {
  const dx = x - reihe.x, dz = z - reihe.z;
  return [{ laengs: dx, vor: dz }, { laengs: -dz, vor: dx }, { laengs: -dx, vor: -dz }, { laengs: dz, vor: -dx }][reihe.r];
}
export function eckenReihe(p, raum, reihe) {
  const { laenge } = reihenMasse(p, raum, reihe), t = Number(raum.w.tiefe) / 2, [ax, az] = punkt(reihe, -laenge / 2, -t), [bx, bz] = punkt(reihe, laenge / 2, t);
  return { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
}
export const platzMitte = (p, raum, reihe, i) => punkt(reihe, reihenMasse(p, raum, reihe).orte[i], 0);
/** Reihe so verschieben, dass ein Ende („links“ oder „rechts“, von vorn gesehen) dort bleibt, wo es vorher war */
export function endeHalten(p, raum, reihe, ende, vorher) {
  const neu = reihenMasse(p, raum, reihe).laenge, d = (neu - vorher) / 2 * (ende === 'links' ? 1 : -1);
  [reihe.x, reihe.z] = punkt(reihe, d, 0);
}
