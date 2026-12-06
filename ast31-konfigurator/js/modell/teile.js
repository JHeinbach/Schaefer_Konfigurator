/* =====================================================================
   AST31 – Grundteile (alle Maße in mm, Y oben, Vorderseite +Z)
   ---------------------------------------------------------------------
   quader(x0,x1,y0,y1,z0,z1) baut nach Außenkanten statt Mitte – so lesen sich die Konstruktionen wie eine
   Maßzeichnung. Lochplatte: gelochtes Feld mit glattem Rand und Kantung, Löcher ab 19 mm vom Feldrand im 38-mm-Raster.
   ===================================================================== */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lack } from './werkstoff.js';

const geo = new Map();
const g = (key, fn) => { if (!geo.has(key)) geo.set(key, fn()); return geo.get(key); };
const r1 = v => Math.round(v * 10) / 10;

export function netz(geometrie, material, name) {
  const m = new THREE.Mesh(geometrie, material);
  m.castShadow = true; m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}
export function gruppe(name, ...kinder) { const gr = new THREE.Group(); gr.name = name; for (const k of kinder.flat()) if (k) gr.add(k); return gr; }

export function quader(x0, x1, y0, y1, z0, z1, mat, name) {
  const w = r1(Math.abs(x1 - x0)), h = r1(Math.abs(y1 - y0)), d = r1(Math.abs(z1 - z0));
  const m = netz(g(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), mat, name);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}
export function rundQuader(x0, x1, y0, y1, z0, z1, radius, mat, name) {
  const w = r1(Math.abs(x1 - x0)), h = r1(Math.abs(y1 - y0)), d = r1(Math.abs(z1 - z0)), r = Math.min(radius, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  const m = netz(g(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r)), mat, name);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}
// Zylinder entlang einer Achse ('x' | 'y' | 'z'), Mitte (x, y, z), Länge l
export function zylinder(r, l, achse, x, y, z, mat, name, segmente = 24, r2 = r) {
  const m = netz(g(`c${r}|${r2}|${l}|${segmente}`, () => new THREE.CylinderGeometry(r2, r, l, segmente)), mat, name);
  if (achse === 'x') m.rotation.z = -Math.PI / 2; else if (achse === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}
// Rechteckrohr mit Wandstärke (offene Enden sichtbar): außen b × h, Wand s, Länge entlang Achse
export function rohr(achse, a0, a1, mitte, b, h, s, mat, name) {
  const gr = gruppe(name || 'Rohr');
  const [u, v] = mitte;                 // Lage der Rohrmitte in den beiden anderen Achsen
  const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
  const seiten = [[-b / 2, -b / 2 + s, -h / 2, h / 2], [b / 2 - s, b / 2, -h / 2, h / 2], [-b / 2 + s, b / 2 - s, -h / 2, -h / 2 + s], [-b / 2 + s, b / 2 - s, h / 2 - s, h / 2]];
  for (const [p0, p1, q0, q1] of seiten) {
    if (achse === 'y') gr.add(quader(u + p0, u + p1, lo, hi, v + q0, v + q1, mat));
    else if (achse === 'x') gr.add(quader(lo, hi, u + q0, u + q1, v + p0, v + p1, mat));
    else gr.add(quader(u + p0, u + p1, v + q0, v + q1, lo, hi, mat));
  }
  return gr;
}

// Gelochtes Feld: dünne Platte, Löcher über Texturkoordinaten (1 Kachel = 38 mm)
function lochFeld(w, h, dicke) {
  return g(`lf${r1(w)}|${r1(h)}|${dicke}`, () => {
    const geo = new THREE.BoxGeometry(w, h, dicke);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 38, uv.getY(i) * h / 38);
    return geo;
  });
}
/**
 * Lochplatte in der XY-Ebene (Normale ±Z), Außenmaß w × h, Mitte (x, y), Vorderfläche bei z.
 * rand: glatter Rand bis zum ersten Loch, kant: Tiefe der umlaufenden Kantung nach hinten (0 = keine)
 * Für Platten in der ZY-Ebene (Seitenblende) die zurückgegebene Gruppe um Y drehen.
 */
export function lochplatte(w, h, ral, { rand = 20, kant = 15, dicke = 1.5, name = 'Lochplatte', ohneLoch = false } = {}) {
  const gr = gruppe(name);
  const voll = lack(ral), loch = lack(ral, { loch: true });
  // gelochtes Feld auf ganze Raster gekürzt und mittig – die Ränder werden gleich breit
  const fw = Math.max(38, Math.floor((w - 2 * rand) / 38) * 38), fh = Math.max(38, Math.floor((h - 2 * rand) / 38) * 38);
  if (ohneLoch) gr.add(quader(-w / 2, w / 2, -h / 2, h / 2, -dicke, 0, voll));
  else {
    const feld = netz(lochFeld(fw, fh, dicke), loch, `${name} Lochfeld`);
    feld.position.set(0, 0, -dicke / 2); feld.castShadow = true;
    gr.add(feld);
    const rx = (w - fw) / 2, ry = (h - fh) / 2;
    gr.add(quader(-w / 2, -w / 2 + rx, -h / 2, h / 2, -dicke, 0, voll), quader(w / 2 - rx, w / 2, -h / 2, h / 2, -dicke, 0, voll),
      quader(-w / 2 + rx, w / 2 - rx, -h / 2, -h / 2 + ry, -dicke, 0, voll), quader(-w / 2 + rx, w / 2 - rx, h / 2 - ry, h / 2, -dicke, 0, voll));
  }
  if (kant > 0) {
    gr.add(quader(-w / 2, w / 2, h / 2 - dicke, h / 2, -kant, 0, voll), quader(-w / 2, w / 2, -h / 2, -h / 2 + dicke, -kant, 0, voll),
      quader(-w / 2, -w / 2 + dicke, -h / 2, h / 2, -kant, 0, voll), quader(w / 2 - dicke, w / 2, -h / 2, h / 2, -kant, 0, voll));
  }
  return gr;
}

// Linsenkopfschraube mit Innensechskant (ISO 7380, M6): Kopf Ø10,5 × 3,3
export function schraube(x, y, z, richtung = 'z', mat) {
  return zylinder(5.25, 3.3, richtung, x, y, z, mat, 'Schraube ISO 7380 M6', 16, 4.2);
}

// Sechseck-Profil (Mutter) entlang Y
export function mutter(x, y, z, sw, h, mat) {
  return zylinder(sw / Math.sqrt(3), h, 'y', x, y, z, mat, 'Mutter', 6);
}

// Profil aus einem 2D-Umriss extrudiert (Punkte in XY, Tiefe entlang Z ab z0)
export function profil(punkte, tiefe, mat, name) {
  const key = `p${punkte.map(p => p.join(',')).join(';')}|${tiefe}`;
  const geom = g(key, () => { const s = new THREE.Shape(punkte.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: tiefe, bevelEnabled: false }); });
  return netz(geom, mat, name);
}
