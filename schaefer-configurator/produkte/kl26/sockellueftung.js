/* =====================================================================
   Kleiderspind KL26 – Lüftungslochung in der Bodenblende, mittig unter jeder Tür
   ---------------------------------------------------------------------
   Im CAD-Teil sitzt die Lochung fest und wandert beim Verbreitern aus der Mitte. Deshalb wird der gelochte Bereich
   einmalig aus der Blende ausgeschnitten und je Abteilbreite durch ein Blech mit passender Lochung ersetzt:
   gleiche Spalten wie die Lochung der Tür darüber, gleiche Lochgröße und Reihen wie im CAD-Modell.
   Inhalt
     1. fensterAusschneiden(geo): Öffnung in das vordere Blech schneiden  2. lochblech(breite): Einsatz mit Löchern
   ===================================================================== */
import * as THREE from 'three';

// Vorderes Blech der Blende (Meter): Außen- und Innenseite, Öffnung, Lochraster aus dem CAD-Modell
/* Alles in Metern aus dem CAD: Z_AUSSEN/Z_INNEN Vorder- und Rückseite des Blechs (0,8 mm dick), HALB halbe Breite der Öffnung
   bei 300 mm Abteil (128 mm), Y0/Y1 Unter- und Oberkante der Öffnung. REIHEN Höhe der drei Lochreihen, RADIUS Lochradius
   3,35 mm, RASTER Spaltenabstand 15 mm. Geändertes CAD → hier neu abmessen, sonst liegen Löcher neben der Tür-Lochung. */
const Z_AUSSEN = 0.24725, Z_INNEN = 0.24645, HALB = 0.128, Y0 = 0.0052, Y1 = 0.0478;
const REIHEN = [0.0107, 0.0257, 0.0407], RADIUS = 0.00335, RASTER = 0.015;

/* ---------- 1. Öffnung ---------- */
/** Dreiecke des vorderen Blechs am Rechteck [−HALB…HALB] × [Y0…Y1] beschneiden und den Innenteil entfernen @param {THREE.BufferGeometry} geo */
export function fensterAusschneiden(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, pos = [], nrm = [];
  const ecke = i => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)];
  // Vieleck auf einer Seite einer Ebene behalten (Achse a, Grenze g, vz = +1: Wert ≤ g)
  const schneiden = (poly, a, g, vz) => {
    const out = [];
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length], dp = (p[a] - g) * vz, dq = (q[a] - g) * vz;
      if (dp <= 0) out.push(p);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); out.push(p.map((v, c) => v + (q[c] - v) * t)); }
    });
    return out;
  };
  const ablegen = poly => { for (let k = 1; k + 1 < poly.length; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) { pos.push(v[0], v[1], v[2]); nrm.push(v[3], v[4], v[5]); } };
  for (let t = 0; t < I.count; t += 3) {
    const d = [ecke(I.getX(t)), ecke(I.getX(t + 1)), ecke(I.getX(t + 2))];
    const imBlech = d.every(v => v[2] > Z_INNEN - 0.0003);
    const trifft = imBlech && Math.max(...d.map(v => v[0])) > -HALB && Math.min(...d.map(v => v[0])) < HALB && Math.max(...d.map(v => v[1])) > Y0 && Math.min(...d.map(v => v[1])) < Y1;
    if (!trifft) { ablegen(d); continue; }
    ablegen(schneiden(d, 0, -HALB, 1)); ablegen(schneiden(d, 0, HALB, -1));
    const mitte = schneiden(schneiden(d, 0, -HALB, -1), 0, HALB, 1);
    if (mitte.length > 2) { ablegen(schneiden(mitte, 1, Y0, 1)); ablegen(schneiden(mitte, 1, Y1, -1)); }
  }
  const neu = new THREE.BufferGeometry();
  neu.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); neu.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  neu.computeBoundingBox(); neu.computeBoundingSphere(); neu.userData.shared = true;
  return neu;
}

/* ---------- 2. Einsatz ---------- */
// Einsätze je Breite und Spaltenlage, einmal erzeugt
const bleche = new Map();
/** Lochblech für ein Abteil; spalten: Lage der Türlochung relativ zur Abteilmitte (Meter, im Doppel-Abteil zur Fuge versetzt) @param {number} breite Abteilbreite in m @param {number[]} spalten */
export function lochblech(breite, spalten) {
  const key = breite.toFixed(3) + '|' + spalten.map(x => x.toFixed(4)).join(',');
  if (bleche.has(key)) return bleche.get(key);
  const halb = HALB + (breite - 0.3) / 2, s = new THREE.Shape();
  s.moveTo(-halb, Y0); s.lineTo(halb, Y0); s.lineTo(halb, Y1); s.lineTo(-halb, Y1); s.closePath();
  for (const x of spalten) for (const y of REIHEN) { const h = new THREE.Path(); h.absarc(x, y, RADIUS, 0, Math.PI * 2, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: Z_AUSSEN - Z_INNEN, bevelEnabled: false, curveSegments: 16 });   // genug Segmente: Löcher rund, keine Vielecke
  g.translate(0, 0, Z_INNEN); g.deleteAttribute('uv'); g.userData.shared = true;
  bleche.set(key, g); return g;
}
/** Spalten der Türlochung relativ zur Abteilmitte – aus dem CAD der Tür (300: 12 Spalten, 400: 18 Spalten im 15-mm-Raster) */
export const lochspalten = breite => {
  // rechts −0,045 m: Lage der rechten Lochspalte relativ zur Türmitte (CAD der Tür)
  const n = breite > 0.35 ? 18 : 12, mitteTuer = breite > 0.35 ? 0.178 : 0.128, rechts = -0.045;
  return Array.from({ length: n }, (_, i) => rechts - (n - 1 - i) * RASTER + mitteTuer);
};
