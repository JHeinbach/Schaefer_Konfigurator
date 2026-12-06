/* =====================================================================
   AST31 – Grundteile (alle Maße in mm, Y oben, Vorderseite +Z)
   ---------------------------------------------------------------------
   quader(x0,x1,y0,y1,z0,z1) baut nach Außenkanten statt Mitte – so lesen sich die Konstruktionen wie eine
   Maßzeichnung. Lochplatte: gelochtes Feld mit glattem Rand und Kantung, Löcher ab 19 mm vom Feldrand im 38-mm-Raster.
   ===================================================================== */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lack, lochMaske, W } from './werkstoff.js';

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
export function lochplatte(w, h, ral, { rand = 20, kant = 15, dicke = 1.5, name = 'Lochplatte', ohneLoch = false, nx = 0, ny = 0, mitte = [0, 0], mat = null } = {}) {
  const gr = gruppe(name);
  const voll = mat || lack(ral), loch = mat ? lochMaterial(mat) : lack(ral, { loch: true });
  // gelochtes Feld: nx × ny Raster (sonst so viele ganze Raster, wie mit Rand hineinpassen), Mitte des Feldes bei „mitte“
  const fw = nx ? nx * 38 : Math.max(38, Math.floor((w - 2 * rand) / 38) * 38), fh = ny ? ny * 38 : Math.max(38, Math.floor((h - 2 * rand) / 38) * 38);
  if (ohneLoch) gr.add(quader(-w / 2, w / 2, -h / 2, h / 2, -dicke, 0, voll));
  else {
    const [mx, my] = mitte;
    const feld = netz(lochFeld(fw, fh, dicke), loch, `${name} Lochfeld`);
    feld.position.set(mx, my, -dicke / 2); feld.castShadow = true;
    gr.add(feld);
    const fx0 = mx - fw / 2, fx1 = mx + fw / 2, fy0 = my - fh / 2, fy1 = my + fh / 2;
    gr.add(quader(-w / 2, fx0, -h / 2, h / 2, -dicke, 0, voll), quader(fx1, w / 2, -h / 2, h / 2, -dicke, 0, voll),
      quader(fx0, fx1, -h / 2, fy0, -dicke, 0, voll), quader(fx0, fx1, fy1, h / 2, -dicke, 0, voll));
  }
  if (kant > 0) {
    gr.add(quader(-w / 2, w / 2, h / 2 - dicke, h / 2, -kant, 0, voll), quader(-w / 2, w / 2, -h / 2, -h / 2 + dicke, -kant, 0, voll),
      quader(-w / 2, -w / 2 + dicke, -h / 2, h / 2, -kant, 0, voll), quader(w / 2 - dicke, w / 2, -h / 2, h / 2, -kant, 0, voll));
  }
  return gr;
}
const lochMaterialCache = new Map();
function lochMaterial(m) {
  if (!lochMaterialCache.has(m)) { const k = m.clone(); k.map = lochMaske(); k.alphaTest = 0.5; k.side = THREE.DoubleSide; k.alphaToCoverage = true; k.name = `${m.name} gelocht`; lochMaterialCache.set(m, k); }
  return lochMaterialCache.get(m);
}

/**
 * Blech nach Umriss mit echten Ausschnitten (für Teile mit unregelmäßigem Lochbild, z. B. Konsolblech EL).
 * umriss: [[x, y], …] in der XY-Ebene; loecher: [{ x, y, w, h }] Rechtecke (Mitte, Größe) oder { x, y, r } Kreise;
 * Dicke entlang +Z ab 0.
 */
export function blech(umriss, loecher, dicke, mat, name) {
  const key = `bl${umriss.map(p => p.join(',')).join(';')}|${loecher.map(l => Object.values(l).join(',')).join(';')}|${dicke}`;
  const geom = g(key, () => {
    const s = new THREE.Shape(umriss.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const l of loecher) {
      const p = new THREE.Path();
      if (l.r) p.absarc(l.x, l.y, l.r, 0, Math.PI * 2, true);
      else { const x0 = l.x - l.w / 2, x1 = l.x + l.w / 2, y0 = l.y - l.h / 2, y1 = l.y + l.h / 2; p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.lineTo(x0, y0); }
      s.holes.push(p);
    }
    return new THREE.ExtrudeGeometry(s, { depth: dicke, bevelEnabled: false, curveSegments: 16 });
  });
  return netz(geom, mat, name);
}

// Kabeldurchlass (Kunststoff schwarz): Ring mit Deckel, Mitte im Ursprung, Normale +Z, Blech dahinter
export function kabeldurchlass(d = 72) {
  const r = d / 2, gr = gruppe('Kabeldurchlass');
  gr.add(zylinder(r, 3, 'z', 0, 0, 1.5, W_KS(), 'Kabeldurchlass Ring', 32));
  gr.add(zylinder(r - 7, 2.5, 'z', 0, 0, 3.6, W_KS2(), 'Kabeldurchlass Deckel', 32));
  gr.add(zylinder(r, 3, 'z', 0, 0, -3, W_KS(), 'Kabeldurchlass Ring innen', 32));
  return gr;
}
const W_KS = () => W.kunststoff(), W_KS2 = () => W.kunststoffMatt();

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
