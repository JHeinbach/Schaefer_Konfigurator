/* =====================================================================
   3D-Baukästen – Verzeichnis und Lader für hochgeladene GLB-Modelle
   ---------------------------------------------------------------------
   Inhalt
     1. BUILD: Liste der Baukästen (Schrank, Arbeitstisch, Spind, …)
     2. buildModel(def, auswahl): Modell zur aktuellen Auswahl erzeugen, Einbauten in die Fächer setzen
        (model-inserts.js), zuletzt auf den Boden stellen (model-ground.js)
     3. setGlbOptions({ quality, maxAnisotropy }): Qualitätsstufe des Konfigurators übernehmen
     4. loadGlb: hochgeladene Modelle (vom Server optimiert, Meshopt-komprimiert)
        • Qualität „Ultra“ lädt die Variante mit 4096-px-Texturen (model.urlUltra)
        • Bauteile ein-/ausblenden, Farben auf Materialien, Bewegungen, Animationen
   ===================================================================== */
import { applySurfaceMapping } from './model-surfaces.js';
import { groundModel } from './model-ground.js';
import { placeInserts } from './model-inserts.js';
import { glbNodeCatalog, bindGlbNodeRefs, refContains, modelNodeMatches } from '/shared/model-node-refs.js';
import { nodeRuleNames } from '/shared/model-selection.js';
import { loadSurfaceLibrary } from '../surface-library.js';
import { TEXTURES } from '/shared/surface-library.js';
import { woodMaterial, waitForSurfaceTextures } from '../kit.js';
import * as THREE from 'three';
import { buildCabinet } from './cabinet.js';
import { buildWorkbench } from './workbench.js';
import { loadDetailedWorkbench } from './workbench-detail.js';
import { buildLocker } from './locker.js';
import { buildContainer } from './container.js';
import { buildSheet } from './sheet.js';
import { buildDrawers } from './drawers.js';
import { buildBench } from './bench.js';
import { mountComponent, finishAssembly } from './model-assembly.js';
import { activeComponents } from '/shared/model-assembly.js';
import { glbColor, repeatGlbNodes, sizeGlb } from './glb-options.js';
import { orientGlb } from './model-orientation.js';
import { transformGlbNodes } from './model-transforms.js';
import { attachJoint, markMovableParts } from './model-bindings.js';
import { buildGroups, movementPresentation, buildModelButtons, anchorPart } from './model-groups.js';
import { groupIssues } from '/shared/model-groups.js';
import { resolveModelParams, RAL_COLORS } from '/shared/builders-meta.js';
import { renderTemplate, condsHold, evaluate } from '/shared/engine.js';

/* 1. Baukästen */
export const BUILD = { cabinet: buildCabinet, workbench: buildWorkbench, locker: buildLocker, container: buildContainer, sheet: buildSheet, drawers: buildDrawers, bench: buildBench };

/* 2. Modell zur aktuellen Auswahl erzeugen. Rückgabe: THREE.Group oder null (dann Bildergalerie) */
// Beispielinhalte der Baukästen (nicht im Lieferumfang): lassen sich in der Anzeige ausblenden – wie die Beispielbestückung der Racks
export const EXAMPLE_PARAMS = { workbench: { bins: false, tools: false }, container: { exampleContents: false }, drawers: { exampleContents: false }, bench: { exampleContents: false }, cabinet: { contents: 'none' } };
/** Zeigt das Modell mit diesen Werten Beispielinhalt? @param {any} def @param {Record<string, any>} values */
export function hasExampleContent(def, values) {
  const m = def?.model; if (m?.type !== 'builder' || !EXAMPLE_PARAMS[m.builder]) return false;
  const params = resolveModelParams(def, values, renderTemplate);
  // Ist der Beispielinhalt schon ein Merkmal ({…}), wählt der Kunde ihn dort – kein zweiter Schalter
  return Object.entries(EXAMPLE_PARAMS[m.builder]).some(([k, off]) => !String(m.params?.[k] ?? '').includes('{') && params[k] !== undefined && params[k] !== off && params[k] !== '' && params[k] !== 'false');
}
export async function buildModel(def, values, options = {}) {
  const g = await buildModelRaw(def, values, options);
  // Zuletzt: auf den Boden stellen – nur sichtbare Teile zählen (z. B. niedrigerer Sockel, ausgeblendetes Unterteil)
  if (g) groundModel(THREE, g, { dims: def.model?.type === 'glb' && !def.model?.components?.length });
  return g;
}
async function buildModelRaw(def, values, { example = true } = {}) {
  await loadSurfaceLibrary();
  const m = def.model || { type: 'none' };
  if (m.type === 'rack') { const { buildRackModel } = await import('/rack/model-runtime.js'); return buildRackModel(def, values); }
  if (m.type === 'builder' && BUILD[m.builder]) {
    const params = resolveModelParams(def, values, renderTemplate);
    // Ausblenden betrifft nur fest eingestellten Beispielinhalt; als Merkmal gewählter bleibt, wie der Kunde ihn will
    if (!example) for (const [k, off] of Object.entries(EXAMPLE_PARAMS[m.builder] || {})) if (!String(m.params?.[k] ?? '').includes('{')) params[k] = off;
    const detail = m.builder === 'workbench' && params.frame === 'elektrisch' ? await loadDetailedWorkbench(params) : null;
    const g = BUILD[m.builder](params, detail);
    g.userData.params = params;
    await waitForSurfaceTextures();
    return g;
  }
  if (m.type === 'glb') {
    const root = m.components?.length ? await loadAssembly(def, values) : m.url ? await loadGlb(def, values) : null;
    // Einbauten (Fachböden, Schubladen, CAD-Teile) in die Fächer des Grundprodukts setzen
    if (root && m.inserts?.length) await placeInserts(THREE, root, def, values, {
      loadPart: (insert, i) => loadGlb({ ...def, model: { type: 'glb', ...insert.model } }, values, false, `model.inserts.${i}.model`),
      color: template => glbColor(renderTemplate(template, def, values), RAL_COLORS), resolve: v => renderTemplate(v, def, values), condsHold
    });
    return root;
  }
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
async function loadGlb(def, values, preserveOrigin = false, modelPath = 'model') {
  const m = def.model;
  const invalidGroups = groupIssues(m);
  if (invalidGroups.length) throw new Error(invalidGroups[0].message);
  const url = glbOptions.quality === 'ultra' && m.urlUltra ? m.urlUltra : m.url;
  if (!glbCache.has(url)) {
    glbCache.set(url, gltfLoader().then(loader => new Promise((res, rej) => loader.load(url, res, undefined, rej))).then(gltf => {
      // Texturen unter flachem Blickwinkel scharf halten (anisotrope Filterung, so hoch wie die Grafikkarte kann)
      gltf.scene.traverse(o => { if (o.isMesh) for (const mat of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (mat && mat[k]) { mat[k].anisotropy = glbOptions.maxAnisotropy; mat[k].needsUpdate = true; } });
      return gltf;
    }).catch(err => { glbCache.delete(url); throw new Error('Das 3D-Modell konnte nicht geladen werden (' + (err && err.message || 'Netzwerkfehler') + '). Bitte die Seite neu laden.'); }));
  }
  const gltf = await glbCache.get(url);
  const catalog = glbNodeCatalog(gltf.parser.json);
  await bindGlbNodeRefs(gltf.parser,catalog);
  const g = gltf.scene.clone(true);
  const findNodes = rule => { const found = []; g.traverse(o => { if (modelNodeMatches(rule, o)) found.push(o); }); return found; };
  const resolve = value => typeof value === 'string' ? renderTemplate(value, def, values) : value;
  g.traverse(o => { if (o.isMesh) { o.geometry.userData.shared = true; o.castShadow = true; o.receiveShadow = true; o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); o.userData.ownMaterial = true; } });
  const s = Number(m.scale) || 1; g.scale.setScalar(s);
  transformGlbNodes(THREE, g, m.transforms, resolve);
  repeatGlbNodes(THREE, g, m.repetitions, resolve);
  for (const rule of m.nodes || []) {
    const visible = condsHold(rule.showIf || [],values);
    g.traverse(o=>{ if (Array.isArray(rule.refs) ? rule.refs.includes(o.userData.sourceNodeRef) : nodeRuleNames(rule).includes(o.userData.sourceNodeName || o.name)) o.visible = o.visible && visible; });
  }
  for (const mm of m.materials || []) {
    const col = String(resolve(mm.colorFrom || '')).trim();
    const hex = glbColor(col, RAL_COLORS);
    const inScope = o => { if (!mm.nodeRef) return true; for (let p=o;p && p!==g.parent;p=p.parent) if (p.userData.sourceNodeRef && refContains(mm.nodeRef,p.userData.sourceNodeRef)) return true; return false; };
    if (TEXTURES[col]) {
      g.traverse(o => { if (!o.isMesh || !inScope(o)) return; const replace = mat => { if (mat.name !== mm.name) return mat; const result = woodMaterial(col).clone(); result.name = mat.name; applySurfaceMapping(THREE,o,result,mm.texture); mat.dispose(); return result; }; o.material = Array.isArray(o.material) ? o.material.map(replace) : replace(o.material); });
      continue;
    }
    if (!hex) continue;
    g.traverse(o => { if (o.isMesh && inScope(o)) for (const mat of (Array.isArray(o.material) ? o.material : [o.material])) if (mat && mat.name === mm.name) mat.color.set(hex); });
  }
  const groups = buildGroups(THREE, g, m.assemblies);
  // Einzelteil-Bewegungen jetzt (vor Ausrichtung/Maßanpassung) wie Baugruppen verankern – gleiches Verhalten für beide
  const partTargets = new Map();
  for (const motion of m.movements || []) if (!motion.assembly) partTargets.set(motion, findNodes(motion));
  for (const [motion, nodes] of partTargets) partTargets.set(motion, nodes.filter(n => n.parent).map(n => anchorPart(THREE, g, n)));
  // auf den Boden stellen und mittig ausrichten
  const { wrap } = orientGlb(THREE, g, m, { preserveOrigin });
  const size = sizeGlb(THREE, wrap, m.dimensions, resolve);
  const anims = {};
  const clips = m.animations === undefined ? (gltf.animations || []).map(a => ({ id: a.name, clip: a.name, label: a.name.replace(/_/g,' ') })) : m.animations;
  const mixer = new THREE.AnimationMixer(g);
  for (const config of clips || []) {
    const a = (gltf.animations || []).find(a => a.name === config.clip); if (!a) continue;
    const act = mixer.clipAction(a); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play(); act.paused = true;
    anims[config.id] = { label: config.label || a.name, menu: config.menu !== false, door: ['door', 'slide'].includes(config.kind), opens: config.kind !== 'height', openWithView: ['door', 'slide'].includes(config.kind), value: 0, set: v => { act.time = a.duration * Math.max(0,Math.min(1,v)); mixer.update(0); } };
  }
  for (const motion of m.movements || []) {
    const targets = motion.assembly ? [groups.get(motion.assembly)].filter(Boolean) : partTargets.get(motion) || [];
    const joints = targets.filter(node => node.parent).map(node => attachJoint(node, motion, THREE, 1 / s));
    if (joints.length) anims[motion.id] = { ...joints[0], ...movementPresentation(m, motion, catalog), set: progress => joints.forEach(joint => joint.set(progress)) };
  }
  markMovableParts(THREE, wrap, anims);
  wrap.userData.hotspots = buildModelButtons(THREE, g, m, groups, 1 / s);
  wrap.userData.nodeCatalog = catalog;
  wrap.userData.modelPath = modelPath;
  wrap.userData.anims = anims;
  wrap.userData.dims = { w: Math.round(size.x * 1000), h: Math.round(size.y * 1000), d: Math.round(size.z * 1000) };
  await waitForSurfaceTextures();
  return wrap;
}

/* Mehrere Dateien erst auswählen, dann an der definierten Montagehierarchie aufbauen. */
async function loadAssembly(def, values) {
  const model = def.model, assembly = new THREE.Group(), loaded = new Map(), models = [];
  const bom = model.components.some(p => p.positionId) ? evaluate(def, values).bom.lines : [];
  const selected = activeComponents(model, values, id => bom.some(line => line.pos === id && line.qty > 0 && !line.missing));
  if (!model.url && !selected.length) return null;
  try {
    if (model.url) { const base = await loadGlb(def, values); assembly.add(base); loaded.set('base', base); models.push(['base', base, 'Grundmodell']); }
    const byId = new Map(selected.map(p => [p.id, p]));
    async function build(part) {
      if (loaded.has(part.id)) return loaded.get(part.id);
      const parentId = part.mount?.parent;
      const parent = !parentId ? assembly : parentId === 'base' ? loaded.get('base') : await build(byId.get(parentId));
      const item = await loadGlb({ ...def, model: part.model }, values, (part.mount?.origin || 'file') === 'file', 'model.components.' + model.components.indexOf(part) + '.model');
      // Schon vor der Montage erfassen, damit fehlgeschlagene Verknüpfungen aufgeräumt werden.
      models.push([part.id, item, part.label || part.id]);
      mountComponent(THREE, assembly, parent, part, item);
      loaded.set(part.id, item); return item;
    }
    for (const part of selected) await build(part);
    return finishAssembly(THREE, assembly, models);
  } catch (error) {
    const disposed = new Set();
    for (const [, item] of models) item.traverse(node => { if (node.isMesh) for (const material of [].concat(node.material)) if (!disposed.has(material)) { disposed.add(material); material.dispose(); } });
    throw error;
  }
}
