/* =====================================================================
   Konfigurator – Bildausschnitt: Produkt exakt mittig in der freien Fläche
   ---------------------------------------------------------------------
   Die Kamera richtet sich nach dem sichtbaren Umriss (Eckpunkte aller Teile, perspektivisch abgebildet), nicht nach
   der Mitte eines Kastens: Abstand links/rechts und oben/unten sind damit in jeder Fensterform gleich. Ränder sind
   Anteile des Bildes – unten z. B. der Platz der Werkzeugleiste.
   Inhalt
     1. umriss(gruppe): Eckpunkte aller sichtbaren Teile  2. pose(): Kamera für Blickrichtung, Format und Ränder
     3. rand(): Abstände des abgebildeten Umrisses (Prüfhilfe, nur lokal über window.__ks erreichbar)
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (umriss, pose für Kamera und Bildausschnitt; rand nur zum Prüfen über window.__ks auf localhost).
import * as THREE from 'three';

/* ---------- 1. Umriss ---------- */
/** Eckpunkte (Weltkoordinaten) der achsparallelen Kästen aller Netze – gedrehte Türen bleiben dadurch schmal
    @param {THREE.Object3D} gruppe */
export function umriss(gruppe) {
  const out = [];
  gruppe.updateMatrixWorld(true);
  gruppe.traverse(o => {
    if (!o.isMesh || !o.visible || o.userData.noFit) return;
    // Teile mit userData.beispiel (Beispielbestückung) zählen nicht zum Umriss
    for (let p = o; p && p !== gruppe; p = p.parent) if (p.userData.beispiel) return;   // Bestückung liegt innen
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push(new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld));
  });
  return out;
}

/* ---------- 2. Kamera ---------- */
function achsen(dir) {
  const d = dir.clone().normalize();
  const hoch = Math.abs(d.y) > 0.99999 ? new THREE.Vector3(0, 0, d.y > 0 ? -1 : 1) : new THREE.Vector3(0, 1, 0);
  const rechts = new THREE.Vector3().crossVectors(hoch, d).normalize();
  return { d, rechts, oben: new THREE.Vector3().crossVectors(d, rechts).normalize() };
}
/** Abgebildete Grenzen in −1…1 (x nach rechts, y nach oben) */
function grenzen(punkte, target, dist, ax, tx, ty) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of punkte) {
    const dx = p.x - target.x, dy = p.y - target.y, dz = p.z - target.z;
    // Punkte näher als 5 cm vor der Kamera werden so behandelt, als lägen sie 5 cm davor (keine Division durch null)
    const tiefe = Math.max(0.05, dist - (dx * ax.d.x + dy * ax.d.y + dz * ax.d.z));
    const x = (dx * ax.rechts.x + dy * ax.rechts.y + dz * ax.rechts.z) / (tiefe * tx), y = (dx * ax.oben.x + dy * ax.oben.y + dz * ax.oben.z) / (tiefe * ty);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x0, x1, y0, y1 };
}
/**
 * @param {THREE.Vector3[]} punkte Umriss
 * @param {THREE.Vector3} dir Blickrichtung (vom Ziel zur Kamera)
 * @param {{ fov: number, aspect: number, raender?: { links: number, rechts: number, oben: number, unten: number } }} o Ränder als Anteil (0…1) der Breite bzw. Höhe
 * @returns {{ position: THREE.Vector3, target: THREE.Vector3, dist: number }}
 */
// Standardränder 6 % je Seite; app.js übergibt eigene (raender(): Platz für Werkzeugleiste und Titel)
export function pose(punkte, dir, { fov, aspect, raender = { links: 0.06, rechts: 0.06, oben: 0.06, unten: 0.06 } }) {
  const ax = achsen(dir), ty = Math.tan(THREE.MathUtils.degToRad(fov) / 2), tx = ty * aspect;
  const target = new THREE.Box3().setFromPoints(punkte).getCenter(new THREE.Vector3());
  // Mitte und Größe der freien Fläche in −1…1
  const mx = raender.links - raender.rechts, my = raender.unten - raender.oben;
  const bx = Math.max(0.2, 2 - 2 * (raender.links + raender.rechts)), by = Math.max(0.2, 2 - 2 * (raender.oben + raender.unten));
  // Näherung in höchstens 24 Schritten: Abstand je Schritt um Faktor 0,6–1,8 anpassen, dann Mitte verschieben; Startabstand 4 m
  let dist = 4;
  for (let k = 0; k < 24; k++) {
    const g = grenzen(punkte, target, dist, ax, tx, ty);
    const f = Math.max((g.x1 - g.x0) / bx, (g.y1 - g.y0) / by);
    dist *= THREE.MathUtils.clamp(f, 0.6, 1.8);
    const h = grenzen(punkte, target, dist, ax, tx, ty);
    target.addScaledVector(ax.rechts, ((h.x0 + h.x1) / 2 - mx) * tx * dist).addScaledVector(ax.oben, ((h.y0 + h.y1) / 2 - my) * ty * dist);
    if (Math.abs(f - 1) < 1e-4 && Math.abs((h.x0 + h.x1) / 2 - mx) < 1e-4 && Math.abs((h.y0 + h.y1) / 2 - my) < 1e-4) break;
  }
  return { position: target.clone().addScaledVector(ax.d, dist), target, dist };
}

/* ---------- 3. Prüfung ---------- */
/** Abstände des abgebildeten Umrisses zum Bildrand als Anteile @param {THREE.PerspectiveCamera} camera @param {THREE.Vector3} target */
export function rand(punkte, camera, target) {
  const dir = camera.position.clone().sub(target), ty = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const g = grenzen(punkte, target, dir.length(), achsen(dir), ty * camera.aspect, ty);
  return { links: (g.x0 + 1) / 2, rechts: (1 - g.x1) / 2, oben: (1 - g.y1) / 2, unten: (g.y0 + 1) / 2 };
}
