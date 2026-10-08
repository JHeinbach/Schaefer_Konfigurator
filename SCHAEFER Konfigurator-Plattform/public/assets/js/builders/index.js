/* Verzeichnis der 3D-Baukästen + Lader für hochgeladene Modelle (GLB) und Bild-Produkte */
import * as THREE from 'three';
import { buildCabinet } from './cabinet.js';
import { buildWorkbench } from './workbench.js';
import { buildLocker } from './locker.js';
import { buildContainer } from './container.js';
import { buildSheet } from './sheet.js';
import { buildDrawers } from './drawers.js';
import { buildBench } from './bench.js';
import { resolveModelParams } from '/shared/builders-meta.js';
import { renderTemplate, condsHold } from '/shared/engine.js';
import { RAL_COLORS } from '/shared/builders-meta.js';

export const BUILD = { cabinet: buildCabinet, workbench: buildWorkbench, locker: buildLocker, container: buildContainer, sheet: buildSheet, drawers: buildDrawers, bench: buildBench };

/** Modell zur aktuellen Auswahl erzeugen. Rückgabe: THREE.Group oder null (dann Bildergalerie) */
export async function buildModel(def, values) {
  const m = def.model || { type: 'none' };
  if (m.type === 'builder' && BUILD[m.builder]) {
    const params = resolveModelParams(def, values, renderTemplate);
    const g = BUILD[m.builder](params);
    g.userData.params = params;
    return g;
  }
  if (m.type === 'glb' && m.url) return loadGlb(def, values);
  return null;
}

/* ---------- Hochgeladene 3D-Modelle (GLB) ----------
   Einstellungen im Mitarbeiterbereich (ohne Programmierung):
   • Maßstab (mm → m) und Drehung
   • Bauteile ein-/ausblenden je nach Auswahl:   nodes: [{ name: 'Tuer_links', showIf: [{ c: 'tuer', in: ['ja'] }] }]
   • Farben aus der Auswahl auf Materialien legen: materials: [{ name: 'Korpus', colorFrom: '{farbe.korpus}' }] */
const glbCache = new Map();
async function loadGlb(def, values) {
  const m = def.model;
  if (!glbCache.has(m.url)) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    glbCache.set(m.url, new Promise((res, rej) => new GLTFLoader().load(m.url, res, undefined, rej)));
  }
  const gltf = await glbCache.get(m.url);
  const g = gltf.scene.clone(true);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); } });
  const s = Number(m.scale) || 1; g.scale.setScalar(s);
  if (m.rotateY) g.rotation.y = THREE.MathUtils.degToRad(Number(m.rotateY));
  for (const n of m.nodes || []) { const o = g.getObjectByName(n.name); if (o) o.visible = condsHold(n.showIf || [], values); }
  for (const mm of m.materials || []) {
    const col = renderTemplate(mm.colorFrom || '', def, values).replace(/^RAL\s*/i, '');
    const hex = RAL_COLORS[col] ? RAL_COLORS[col].hex : (/^#?[0-9a-f]{6}$/i.test(col) ? (col[0] === '#' ? col : '#' + col) : null);
    if (!hex) continue;
    g.traverse(o => { if (o.isMesh && o.material && o.material.name === mm.name) o.material.color.set(hex); });
  }
  // auf den Boden stellen und mittig ausrichten
  const box = new THREE.Box3().setFromObject(g); const c = box.getCenter(new THREE.Vector3());
  const wrap = new THREE.Group(); g.position.sub(new THREE.Vector3(c.x, box.min.y, c.z)); wrap.add(g);
  const anims = {};
  for (const a of gltf.animations || []) {
    const mixer = new THREE.AnimationMixer(g); const act = mixer.clipAction(a); act.play(); act.paused = true;
    anims[a.name] = { label: a.name.replace(/_/g, ' '), value: 0, set: v => { act.time = a.duration * v; mixer.update(0); } };
  }
  wrap.userData.anims = anims;
  const size = box.getSize(new THREE.Vector3());
  wrap.userData.dims = { w: Math.round(size.x * 1000), h: Math.round(size.y * 1000), d: Math.round(size.z * 1000) };
  return wrap;
}
