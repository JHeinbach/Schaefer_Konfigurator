/* =====================================================================
   3D-Baukästen – Verzeichnis und Lader für hochgeladene GLB-Modelle
   ---------------------------------------------------------------------
   Inhalt
     1. BUILD: Liste der Baukästen (Schrank, Arbeitstisch, Spind, …)
     2. buildModel(def, auswahl): Modell zur aktuellen Auswahl erzeugen
     3. setGlbOptions({ quality, maxAnisotropy }): Qualitätsstufe des Konfigurators übernehmen
     4. loadGlb: hochgeladene Modelle (vom Server optimiert, Meshopt-komprimiert)
        • Qualität „Ultra“ lädt die Variante mit 4096-px-Texturen (model.urlUltra)
        • Bauteile ein-/ausblenden, Farben auf Materialien, Bewegungen, Animationen
   ===================================================================== */
import * as THREE from 'three';
import { buildCabinet } from './cabinet.js';
import { buildWorkbench } from './workbench.js';
import { loadDetailedWorkbench } from './workbench-detail.js';
import { buildLocker } from './locker.js';
import { buildContainer } from './container.js';
import { buildSheet } from './sheet.js';
import { buildDrawers } from './drawers.js';
import { buildBench } from './bench.js';
import { glbColor, repeatGlbNodes, sizeGlb } from './glb-options.js';
import { orientGlb } from './model-orientation.js';
import { attachJoint } from './model-bindings.js';
import { resolveModelParams, RAL_COLORS } from '/shared/builders-meta.js';
import { renderTemplate, condsHold } from '/shared/engine.js';

/* 1. Baukästen */
export const BUILD = { cabinet: buildCabinet, workbench: buildWorkbench, locker: buildLocker, container: buildContainer, sheet: buildSheet, drawers: buildDrawers, bench: buildBench };

/* 2. Modell zur aktuellen Auswahl erzeugen. Rückgabe: THREE.Group oder null (dann Bildergalerie) */
export async function buildModel(def, values) {
  const m = def.model || { type: 'none' };
  if (m.type === 'builder' && BUILD[m.builder]) {
    const params = resolveModelParams(def, values, renderTemplate);
    const detail = m.builder === 'workbench' && params.frame === 'elektrisch' ? await loadDetailedWorkbench(params) : null;
    const g = BUILD[m.builder](params, detail);
    g.userData.params = params;
    return g;
  }
  if (m.type === 'glb' && m.url) return loadGlb(def, values);
  return null;
}

/* 3. Qualitätsstufe (vom Konfigurator gesetzt) */
const glbOptions = { quality: 'high', maxAnisotropy: 8 };
export function setGlbOptions(o) { Object.assign(glbOptions, o || {}); }

/* 4. Hochgeladene 3D-Modelle (GLB)
   Einstellungen im Produkt-Assistenten (ohne Programmierung):
   • Maßstab (mm → m) und Drehung
   • Bauteile ein-/ausblenden je nach Auswahl:   nodes: [{ name: 'Tuer_links', showIf: [{ c: 'tuer', in: ['ja'] }] }]
   • Farben aus der Auswahl auf Materialien legen: materials: [{ name: 'Korpus', colorFrom: '{farbe.korpus}' }] */
const glbCache = new Map();
let loaderP = null;
function gltfLoader() {
  loaderP ||= (async () => {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
    await MeshoptDecoder.ready;
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  })();
  return loaderP;
}
async function loadGlb(def, values) {
  const m = def.model;
  const url = glbOptions.quality === 'ultra' && m.urlUltra ? m.urlUltra : m.url;
  if (!glbCache.has(url)) {
    glbCache.set(url, gltfLoader().then(loader => new Promise((res, rej) => loader.load(url, res, undefined, rej))).then(gltf => {
      // Texturen unter flachem Blickwinkel scharf halten (anisotrope Filterung, so hoch wie die Grafikkarte kann)
      gltf.scene.traverse(o => { if (o.isMesh) for (const mat of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (mat && mat[k]) { mat[k].anisotropy = glbOptions.maxAnisotropy; mat[k].needsUpdate = true; } });
      return gltf;
    }).catch(err => { glbCache.delete(url); throw new Error('Das 3D-Modell konnte nicht geladen werden (' + (err && err.message || 'Netzwerkfehler') + '). Bitte die Seite neu laden.'); }));
  }
  const gltf = await glbCache.get(url);
  gltf.scene.traverse(o => { const n = gltf.parser.associations.get(o)?.nodes; if (n !== undefined) o.userData.sourceNodeName = gltf.parser.json.nodes[n].name || o.name; });
  const g = gltf.scene.clone(true);
  const findNodes = name => { const found = []; g.traverse(o => { if ((o.userData.sourceNodeName || o.name) === name) found.push(o); }); return found; };
  const resolve = value => typeof value === 'string' ? renderTemplate(value, def, values) : value;
  g.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; o.castShadow = true; o.receiveShadow = true; o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); o.userData.ownMaterial = true; } });
  const s = Number(m.scale) || 1; g.scale.setScalar(s);
  repeatGlbNodes(THREE, g, m.repetitions, resolve);
  for (const n of m.nodes || []) for (const o of findNodes(n.name)) o.visible = o.visible && condsHold(n.showIf || [], values);
  for (const mm of m.materials || []) {
    const hex = glbColor(resolve(mm.colorFrom || ''), RAL_COLORS);
    if (!hex) continue;
    g.traverse(o => { if (o.isMesh) for (const mat of (Array.isArray(o.material) ? o.material : [o.material])) if (mat && mat.name === mm.name) mat.color.set(hex); });
  }
  // auf den Boden stellen und mittig ausrichten
  const { wrap } = orientGlb(THREE, g, m);
  const size = sizeGlb(THREE, wrap, m.dimensions, resolve);
  const anims = {};
  const clips = m.animations === undefined ? (gltf.animations || []).map(a => ({ id: a.name, clip: a.name, label: a.name.replace(/_/g,' ') })) : m.animations;
  const mixer = new THREE.AnimationMixer(g);
  for (const config of clips || []) {
    const a = (gltf.animations || []).find(a => a.name === config.clip); if (!a) continue;
    const act = mixer.clipAction(a); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play(); act.paused = true;
    anims[config.id] = { label: config.label || a.name, door: ['door', 'slide'].includes(config.kind), openWithView: ['door', 'slide'].includes(config.kind), value: 0, set: v => { act.time = a.duration * Math.max(0,Math.min(1,v)); mixer.update(0); } };
  }
  for (const motion of m.movements || []) {
    const joints = findNodes(motion.name).filter(node => node.parent).map(node => attachJoint(node, motion, THREE, 1 / s));
    if (joints.length) anims[motion.id] = { ...joints[0], set: progress => joints.forEach(joint => joint.set(progress)) };
  }
  wrap.userData.anims = anims;
  wrap.userData.dims = { w: Math.round(size.x * 1000), h: Math.round(size.y * 1000), d: Math.round(size.z * 1000) };
  return wrap;
}
