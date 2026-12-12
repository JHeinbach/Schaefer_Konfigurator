/* Raumgestaltung für die vier mitgelieferten Modelle. Alle Maße in Metern, Koordinaten wie in der GLB bei 90 cm Produktbreite.
   Inhalt: Gruppen an den bestehenden Raumankern, gemeinsame Werkstoffe, Geometrie und Leuchten.
   Ein Möbelstück wird pro Werkstoff zu einem Netz zusammengefasst. Farben stehen an den Eckpunkten, so bleiben
   auch viele verschiedene Bücher, Leisten oder Fliesen wenige Zeichenaufrufe. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const schwarz = '#25282a', messing = '#c69a62', stahl = '#a4afb2', weiss = '#f3eee1';
export const warm = '#ffdb9c';
const oben = new THREE.Vector3(0, 1, 0);

export function ausbau(raum, holzName) {
  const teil = name => raum.getObjectByName(name);
  const material = name => {
    let treffer;
    raum.traverse(o => { if (o.material?.name === name) treffer = o.material; });
    return treffer;
  };
  const oberflaechen = {
    matt: new THREE.MeshStandardMaterial({ roughness: 0.74 }),
    metall: new THREE.MeshStandardMaterial({ roughness: 0.33, metalness: 0.62 }),
    holz: material(holzName).clone(),
    licht: new THREE.MeshBasicMaterial({ toneMapped: false }),
  };
  for (const [name, m] of Object.entries(oberflaechen)) {
    m.name = 'Ausbau ' + name;
    m.vertexColors = true;
  }
  // Mit dem ursprünglichen Möbel zusammen ausblenden, damit keine Gegenstände in der Luft bleiben.
  function gruppe(anker, name, sicht, bestand = []) {
    const parent = teil(anker), g = new THREE.Group();
    g.name = name;
    if (sicht) g.userData.sicht = sicht;
    g.position.x = -parent.position.x;
    parent.add(g);
    for (const o of [...parent.children]) {
      if (bestand.some(k => typeof k === 'string' ? k === o.name : k.test(o.name))) {
        o.position.x -= g.position.x;
        g.add(o);
      }
    }
    return g;
  }
  function bauen(g, zeichnen) {
    const stapel = new Map();
    function form(geo, x, y, z, farbe, art = 'matt') {
      geo.translate(x, y, z);
      const n = geo.attributes.position.count, rgb = new THREE.Color(farbe), farben = new Float32Array(3 * n);
      for (let i = 0; i < n; i++) rgb.toArray(farben, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(farben, 3));
      const m = typeof art === 'string' ? oberflaechen[art] : art;
      if (!stapel.has(m)) stapel.set(m, []);
      stapel.get(m).push(geo.index ? geo.toNonIndexed() : geo);
    }
    function brett(x, y, z, b, h, t, farbe, art, r = 0) {
      const geo = r ? new RoundedBoxGeometry(b, h, t, 1, r) : new THREE.BoxGeometry(b, h, t);
      if (art === 'holz') {
        // Maserung auf langen Brettern längs führen, gleicher Maßstab auch auf schmalen Latten.
        const { position: p, uv, normal } = geo.attributes;
        for (let i = 0; i < p.count; i++) {
          const u = Math.abs(normal.getX(i)) > 0.9 ? p.getZ(i) : p.getX(i);
          const v = Math.abs(normal.getY(i)) > 0.9 ? p.getZ(i) : p.getY(i);
          uv.setXY(i, (h > b ? u : v) + x, (h > b ? v : u) * 0.55 + y);
        }
      }
      form(geo, x, y, z, farbe, art);
    }
    function stab(a, b, r, farbe, art = 'metall', seg = 12) {
      const start = new THREE.Vector3(...a), ende = new THREE.Vector3(...b), d = ende.clone().sub(start);
      const geo = new THREE.CylinderGeometry(r, r, d.length(), seg);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(oben, d.normalize()));
      form(geo, ...start.lerp(ende, 0.5).toArray(), farbe, art);
    }
    // Profil von unten nach oben: Radius und Höhe. Für gedrehte Werkstücke, Lampenschirme und Geschirr.
    function drehen(x, y, z, profil, farbe, art, seg = 28) {
      form(new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), seg), x, y, z, farbe, art);
    }
    function bogen(punkte, r, farbe, art = 'metall') {
      const kurve = new THREE.CatmullRomCurve3(punkte.map(p => new THREE.Vector3(...p)));
      form(new THREE.TubeGeometry(kurve, punkte.length * 3, r, 7), 0, 0, 0, farbe, art);
    }
    zeichnen({ brett, form, stab, drehen, bogen });
    for (const [mat, teile] of stapel) {
      const netz = new THREE.Mesh(mergeGeometries(teile), mat);
      netz.name = g.name + ' · ' + mat.name;
      netz.userData.schatten = mat !== oberflaechen.licht;
      g.add(netz);
    }
    return g;
  }
  return { raum, teil, material, gruppe, bauen };
}

/** Oberfläche für Wandbilder und kleine Drucke, mit eigenem UV-Bereich. */
export function druck(name, w, h, malen) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  malen(c.getContext('2d'));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  m.name = name;
  return m;
}

export function buecher({ brett }, x, y, z, farben, liegend = false) {
  for (const [i, farbe] of farben.entries()) {
    const h = 0.194 + (i * 13 % 5) * 0.014, b = 0.023 + (i * 5 % 3) * 0.008;
    const t = 0.16 + (i % 3) * 0.006;
    if (liegend) {
      brett(x + i % 2 * 0.008, y + b / 2, z, h, b, t, farbe, 'matt', 0.002);
      brett(x, y + b / 2, z + t / 2, h - 0.007, b - 0.006, 0.001, weiss);
      y += b;
    } else {
      brett(x + b / 2, y + h / 2, z, b, h, t, farbe, 'matt', 0.002);
      for (const dy of [0.02, h - 0.025]) brett(x + b / 2, y + dy, z + t / 2, b * 0.74, 0.004, 0.001, messing);
      x += b + 0.002;
    }
  }
}

export function tasse({ drehen, bogen }, x, y, z, farbe, seite = 1) {
  drehen(x, y, z, [[0, 0], [0.032, 0], [0.041, 0.012], [0.044, 0.086], [0.04, 0.086], [0.036, 0.012], [0, 0.012]], farbe);
  bogen([[x + seite * 0.04, y + 0.068, z], [x + seite * 0.064, y + 0.066, z], [x + seite * 0.067, y + 0.038, z], [x + seite * 0.04, y + 0.018, z]], 0.006, farbe, 'matt');
}
