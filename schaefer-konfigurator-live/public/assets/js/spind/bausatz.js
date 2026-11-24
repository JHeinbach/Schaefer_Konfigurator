/* =====================================================================
   Kleiderspind BA26 – 3D-Aufbau aus dem CAD-Bausatz
   ---------------------------------------------------------------------
   Der Bausatz (/assets/modelle/ba26-bausatz.glb, erzeugt von tools/ba26-bausatz.mjs) enthält echte CAD-Teile:
   Abteilstücke von Boden, Deckel und Rückwand, Seiten- und Mittelwände, vier Türvarianten (300/400 mm,
   durchgehend/halb), Innenleben, Sitzbank und Fuß. aufbauen() setzt daraus jede Ausführung zusammen.
   Verbreitert wird nur an den mitgelieferten Ebenen (dort ist das Blech eben) – Löcher und Kanten bleiben exakt.
   Inhalt
     1. Bausatz laden  2. Materialien (Pulverbeschichtung nach RAL, verzinkt, Buche)  3. Teile platzieren
     4. aufbauen(auswahl) → THREE.Group mit Türbewegungen (userData.anims) und Maßen
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { powder, woodMaterial, M, defineMaterials } from '/assets/js/kit.js';

/* ---------- 1. Bausatz laden ---------- */
const URL_BAUSATZ = '/assets/modelle/ba26-bausatz.glb?v=3';
let laden = null;
/** Bausatz einmal laden: Name → { teile: [{ geo, mat }], extras } */
export function bausatzLaden(onProgress) {
  laden ||= new Promise((resolve, reject) => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.load(URL_BAUSATZ, gltf => {
      const out = { teile: {}, extras: gltf.scene.userData || {} };
      for (const node of gltf.scene.children) {
        const liste = [];
        node.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; liste.push({ geo: o.geometry, mat: o.material.name }); } });
        out.teile[node.name] = { liste, extras: node.userData || {} };
      }
      resolve(out);
    }, e => { if (onProgress && e.total) onProgress(e.loaded / e.total); }, () => { laden = null; reject(new Error('Das 3D-Modell konnte nicht geladen werden.')); });
  });
  return laden;
}

/* ---------- 2. Materialien ---------- */
const holz = () => woodMaterial('buche');
function material(name, farben) {
  defineMaterials();
  switch (name) {
    case 'gehaeuse': return powder(farben.gehaeuse);
    case 'tuer': return powder(farben.tuer);
    case 'zink': return M.zinc;
    case 'schwarz': return M.plasticBlack;
    case 'gummi': return M.rubber;
    case 'schloss-hell': return M.plastic('#DADCDD');
    case 'schloss': return M.plastic('#5C6368');
    case 'buche': return holz();
    case 'kunststoff': return M.plasticMatte;
    default: return M.steel;
  }
}
// Buche: Texturkoordinaten aus der Lage (Maserung längs der Latte), einmal je Geometrie
function holzUV(geo) {
  if (geo.userData.holzUV) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), oben = Math.abs(n.getY(i)) > 0.5;
    uv[i * 2] = x / 0.9; uv[i * 2 + 1] = (oben ? z : y) / 0.18;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.userData.holzUV = true;
  return geo;
}

/* ---------- 3. Teile platzieren ---------- */
// Geometrie an einer Ebene dehnen: Eckpunkte jenseits der Ebene verschieben (Ebene liegt in einem ebenen Bereich)
const gedehnt = new Map();
function dehnen(geo, ebene, links, rechts, key) {
  const k = key + '|' + links + '|' + rechts;
  if (gedehnt.has(k)) return gedehnt.get(k);
  const g = geo.clone(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x + (x > ebene ? rechts : -links)); }
  p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.shared = true;
  gedehnt.set(k, g); return g;
}
function netz(eintrag, farben, geo = eintrag.geo) {
  const mat = material(eintrag.mat, farben);
  const m = new THREE.Mesh(eintrag.mat === 'buche' ? holzUV(geo) : geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
/** Teil als Gruppe; dehnen: { um, mitte } verbreitert um „um“ Meter an der Bausatz-Ebene (mitte: Verschiebung zurück zur Mitte) */
function teil(B, name, farben, { x = 0, y = 0, z = 0, um = 0, symmetrisch = false, werkstoff = null } = {}) {
  const t = B.teile[name];
  if (!t) throw new Error('Bausatzteil fehlt: ' + name);
  const g = new THREE.Group(); g.name = name; g.position.set(x, y, z);
  for (const e of t.liste) {
    let geo = e.geo;
    if (um) geo = symmetrisch ? dehnen(geo, t.extras.dehnung, um / 2, um / 2, name + e.mat) : dehnen(geo, t.extras.dehnung, 0, um, name + e.mat);
    const m = netz(werkstoff ? { ...e, mat: werkstoff } : e, farben, geo);
    if (um && !symmetrisch) m.position.x = -um / 2;
    g.add(m);
  }
  return g;
}

/* ---------- 4. Aufbau ---------- */
export const UNTERBAU_HOEHE = { bodenstehend: 0, sockel: 0.1, fuesse: 0.15 };
const SOCKEL = 0.1, TUER_WINKEL = THREE.MathUtils.degToRad(100);
/**
 * @param {{ teile: Record<string, any>, extras: any }} B geladener Bausatz
 * @param {{ breite: number, anzahl: number, unterbau: string, fach: string, gehaeuse: string, tuer: string }} a Auswahl (Breite in mm)
 */
export function aufbauen(B, a) {
  const farben = { gehaeuse: a.gehaeuse, tuer: a.tuer };
  const w = a.breite / 1000, n = a.anzahl, W = w * n, plus = w - B.extras.abteilbreite;
  const bank = B.teile.sitzbank.extras;
  const y0 = a.unterbau === 'sitzbank' ? bank.hoehe : (UNTERBAU_HOEHE[a.unterbau] || 0);
  const root = new THREE.Group(); root.name = 'Kleiderspind BA26';
  const korpus = new THREE.Group(); korpus.name = 'Korpus'; korpus.position.y = y0; root.add(korpus);
  const mitte = i => -W / 2 + w * (i + 0.5);

  // Boden, Deckel, Rückwand aus Abteilstücken; Seiten- und Mittelwände, Kabeltüllen
  for (let i = 0; i < n; i++) {
    const lage = i === 0 ? 'links' : i === n - 1 ? 'rechts' : 'mitte';
    for (const t of ['boden', 'deckel', 'rueckwand']) korpus.add(teil(B, `${t}-${lage}`, farben, { x: mitte(i), um: plus }));
  }
  korpus.add(teil(B, 'seite-links', farben, { x: -W / 2 }), teil(B, 'seite-rechts', farben, { x: W / 2 }));
  for (let i = 1; i < n; i++) korpus.add(teil(B, 'mittelwand', farben, { x: -W / 2 + w * i }), teil(B, 'kabeltuelle', farben, { x: -W / 2 + w * i }));

  // Innenleben je Abteil
  const halb = a.fach === 'halb';
  const fach = B.teile.fachboden.extras, stange = B.teile.kleiderstange.extras;
  const stangeY = (stange.min[1] + stange.max[1]) / 2;
  const haken = B.teile.haken.extras.abstaende || [-0.06, 0, 0.06];
  const kleiderstange = (x, dy) => {
    const g = new THREE.Group(); g.position.set(x, dy, 0);
    g.add(teil(B, 'kleiderstange', farben, { um: plus }), teil(B, 'stangenhalter-links', farben, { x: -plus / 2 }), teil(B, 'stangenhalter-rechts', farben, { x: plus / 2 }));
    for (const hx of haken) g.add(teil(B, 'haken', farben, { x: hx * (w / B.extras.abteilbreite) }));
    return g;
  };
  const fachY = (fach.min[1] + fach.max[1]) / 2;
  for (let i = 0; i < n; i++) {
    if (!halb) {
      korpus.add(teil(B, 'fachboden', farben, { x: mitte(i), um: plus }), kleiderstange(mitte(i), 0));
    } else {
      // Zwischenboden auf halber Höhe, darüber und darunter je eine Kleiderstange
      const zb = 0.883;
      korpus.add(teil(B, 'fachboden', farben, { x: mitte(i), y: zb - fachY, um: plus, werkstoff: 'gehaeuse' }));
      // Stangen unterhalb der oberen Lochfelder der Türen, sonst schimmern sie durch die Lochung
      korpus.add(kleiderstange(mitte(i), 1.44 - stangeY), kleiderstange(mitte(i), 0.62 - stangeY));
    }
  }

  // Türen: Drehpunkt an der Bandseite, öffnen nach außen
  const anims = {};
  const variante = `tuer-${a.breite}${halb ? '-halb' : ''}`;
  const tv = B.teile[variante].extras, voll = B.teile[`tuer-${a.breite}`].extras;
  const unten = voll.unterkante, oben = voll.unterkante + voll.hoehe;
  const lagen = halb ? [{ y: unten + tv.hoehe / 2, n: 'unten' }, { y: oben - tv.hoehe / 2, n: 'oben' }] : [{ y: unten + voll.hoehe / 2, n: '' }];
  const richtung = tv.band === 'rechts' ? 1 : -1;
  for (let i = 0; i < n; i++) {
    for (const l of lagen) {
      const pivot = new THREE.Group(); pivot.name = `Tür ${i + 1}${l.n ? ' ' + l.n : ''}`;
      pivot.position.set(mitte(i) - tv.mitteX, l.y, tv.z);
      pivot.add(teil(B, variante, farben));
      korpus.add(pivot);
      const id = `tuer${i + 1}${l.n}`;
      anims[id] = { label: pivot.name, value: 0, door: true, set: v => { pivot.rotation.y = richtung * v * TUER_WINKEL; } };
    }
  }

  // Unterbau
  if (a.unterbau === 'sitzbank') {
    const um = W - 0.9;
    if (Math.abs(um) * 1.02 > bank.spiel) throw new Error('Diese Breite passt nicht zur Sitzbank.');
    root.add(teil(B, 'sitzbank', farben, { y: y0, um, symmetrisch: true }));
  } else if (a.unterbau === 'fuesse') {
    const fx = W / 2 - 0.0235, fz = 0.215, xs = [-fx, fx];
    if (W > 1.0) for (let i = 1; i < n; i++) { const x = -W / 2 + w * i; if (Math.abs(x) < 0.25) xs.push(x); }
    for (const x of xs) for (const z of [-fz, fz]) root.add(teil(B, 'fuss', farben, { x, y: y0, z }));
  } else if (a.unterbau === 'sockel') {
    // Sockel 100 mm, Blende vorn 25 mm zurückgesetzt, in Gehäusefarbe
    const tief = 0.5 - 0.025 - 0.006, geo = new RoundedBoxGeometry(W - 0.01, SOCKEL, tief, 3, 0.002);
    const s = new THREE.Mesh(geo, material('gehaeuse', farben)); s.position.set(0, SOCKEL / 2, -0.25 + 0.003 + tief / 2);
    s.castShadow = true; s.receiveShadow = true; s.userData.dispose = true; s.name = 'Sockel';
    root.add(s);
  }

  // Maße außen (für Zusammenfassung und Bemaßung)
  const box = new THREE.Box3().setFromObject(root);
  root.userData.anims = anims;
  // Innenansicht fast frontal, leicht von links oben: die Türen stehen nach 100° als schmale Kanten und verdecken kein Abteil
  root.userData.views = [{ id: 'innen', name: 'Innenraum', open: true, dir: [-0.2, 0.14, 1] }];
  root.userData.masse = { breite: Math.round(W * 1000), hoehe: Math.round(box.max.y * 1000), tiefe: Math.round((a.unterbau === 'sitzbank' ? box.max.z - box.min.z : 0.5) * 1000) };
  return root;
}
