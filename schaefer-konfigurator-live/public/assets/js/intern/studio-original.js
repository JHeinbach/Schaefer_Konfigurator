/* =====================================================================
   Konfigurations-Studio – Ursprüngliches 3D-Modell: Bauteile erkennen und als Vorlage einblenden
   ---------------------------------------------------------------------
   Inhalt
     1. originalInfo: Welches Original gibt es (GLB, Baukasten) und was kann das Studio damit?
     2. recognizeOriginal: Original im Browser laden, Netze vermessen und als Studio-Bauteile anlegen –
        Name, Bauteilart, Form (Platte/Stange), Oberfläche (RAL-Farbe am nächsten, Metall, Glas, Holz);
        Kleinteile (Schrauben) zusammengefasst übersprungen, danach Beziehungen an berührenden Flächen
     3. toggleOriginal: Original halbdurchsichtig über das Studio-Modell legen (zum Nachbauen und Vergleichen)

   Das Original bleibt unter modelAlternatives erhalten und lässt sich im Produkt-Assistenten
   jederzeit wieder einschalten. Erkannt wird ein Nachbau aus einfachen Formen – zum Weiterbearbeiten.
   ===================================================================== */
import * as THREE from 'three';
import { toast, fail } from './app.js';
import { suggestRelations, applyRelations, solveStudio, recognizeRole, uniqueId, ROLES } from '/shared/studio-model.js';
import { RAL_COLORS } from '/shared/builders-meta.js';

/* ---------- 1. ---------- */
export function originalInfo(def) {
  const m = def?.model, alts = def?.modelAlternatives || {};
  const original = m && m.type !== 'studio' && ['glb', 'builder'].includes(m.type) ? m : alts.glb || alts.builder || null;
  const kind = original?.type === 'glb' ? 'GLB-Modell' : original?.type === 'builder' ? `Baukasten „${original.builder}“` : '';
  const text = !original ? (m?.type === 'images' ? 'Das Produkt zeigt nur Bilder. Mit „Leer beginnen“ ein Studio-Modell aufbauen oder per KI anlegen lassen.' : 'Mit „Leer beginnen“ ein Studio-Modell aufbauen, Bauteile aus der Bibliothek hineinziehen oder per KI anlegen lassen.')
    : `Das Produkt nutzt ein ${kind}. Das Studio kann daraus einfache Bauteile erkennen (Platten, Stangen, Türen …) und Beziehungen an berührenden Flächen setzen. Das Original bleibt erhalten.${original.type === 'builder' ? ' Bei zusammengefassten Baukasten-Netzen entsteht ein grober Nachbau.' : ''}`;
  return { original, kind, canRecognize: !!original && (original.type === 'glb' ? !!(original.url || original.components?.length) : true), text };
}

/* ---------- 2. ---------- */
const ralList = Object.entries(RAL_COLORS).filter(([, c]) => c?.hex).map(([code, c]) => [code, new THREE.Color(c.hex)]);
function nearestRal(color) {
  let best = '7035', d = Infinity;
  for (const [code, c] of ralList) { const x = (c.r - color.r) ** 2 + (c.g - color.g) ** 2 + (c.b - color.b) ** 2; if (x < d) { d = x; best = code; } }
  return best;
}
function finishOf(mat) {
  if (!mat) return { finish: 'pulver', color: '7035' };
  if (mat.transparent && mat.opacity < .6) return { finish: 'glas' };
  if (mat.map) return { finish: 'holz', color: 'buche' };
  if (mat.metalness > .85 && mat.roughness < .15) return { finish: 'chrom' };
  if (mat.metalness > .6) return { finish: mat.color && mat.color.getHSL({ h: 0, s: 0, l: 0 }).l > .7 ? 'edelstahl' : 'verzinkt' };
  if (mat.color && mat.color.r + mat.color.g + mat.color.b < .12) return { finish: 'kunststoff' };
  return { finish: 'pulver', color: mat.color ? nearestRal(mat.color) : '7035' };
}
const cleanName = n => String(n || '').replace(/^zusammengefasst:/, '').replace(/[_]+/g, ' ').replace(/\.\d+$/, '').replace(/\s+/g, ' ').trim();
async function loadOriginal(def, original, values) {
  const { buildModel } = await import('../builders/index.js');
  return buildModel({ ...def, model: original }, values, { example: false });
}
export async function recognizeOriginal(E) {
  const S = E.S, info = originalInfo(S.def);
  if (!info.original) { toast('Kein ursprüngliches 3D-Modell vorhanden.', { kind: 'err' }); return; }
  toast('Original wird geladen und vermessen …');
  let group;
  try { group = await loadOriginal(S.def, info.original, S.values); } catch (e) { fail(e); return; }
  if (!group) { toast('Das Original konnte nicht geladen werden.', { kind: 'err' }); return; }
  group.updateMatrixWorld(true);
  const all = new THREE.Box3().setFromObject(group), origin = all.min.clone();
  const raw = [];
  group.traverse(o => {
    if (!o.isMesh || o.layers.mask === 2 || o.userData.noFit) return;
    for (let p = o; p; p = p.parent) if (p.visible === false) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material; if (mat && mat.visible === false) return;
    const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) return;
    const min = b.min.clone().sub(origin).multiplyScalar(1000), max = b.max.clone().sub(origin).multiplyScalar(1000);
    raw.push({ name: cleanName(o.userData.sourceNodeName || o.name || o.parent?.name), min: min.toArray(), max: max.toArray(), mat });
  });
  const vol = b => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);
  const total = raw.reduce((s, b) => s + vol(b), 0) || 1;
  // gleiche Namen, die sich berühren: zusammenfassen (aus mehreren Netzen gebaute Teile)
  const merged = [];
  for (const b of raw.sort((x, y) => vol(y) - vol(x))) {
    const m = merged.find(x => x.name && x.name === b.name && [0, 1, 2].every(k => x.min[k] <= b.max[k] + 1 && b.min[k] <= x.max[k] + 1));
    if (m) for (const k of [0, 1, 2]) { m.min[k] = Math.min(m.min[k], b.min[k]); m.max[k] = Math.max(m.max[k], b.max[k]); } else merged.push({ ...b, min: [...b.min], max: [...b.max] });
  }
  const small = merged.filter(b => vol(b) < total * 0.0004 && Math.max(...b.max.map((v, k) => v - b.min[k])) < 25);
  const keep = merged.filter(b => !small.includes(b)).slice(0, 150);
  if (!keep.length) { toast('Im Original wurden keine Bauteile gefunden.', { kind: 'err' }); return; }
  const dims = all.getSize(new THREE.Vector3()).multiplyScalar(1000);
  const model = { type: 'studio', version: 1, params: [{ id: 'breite', name: 'Breite', value: Math.round(dims.x), unit: 'mm' }, { id: 'hoehe', name: 'Höhe', value: Math.round(dims.y), unit: 'mm' }, { id: 'tiefe', name: 'Tiefe', value: Math.round(dims.z), unit: 'mm' }], parts: [] };
  const bounds = { min: [0, 0, 0], max: [dims.x, dims.y, dims.z] }, counter = new Map();
  for (const b of keep) {
    const s = b.max.map((v, k) => v - b.min[k]), sorted = [...s].sort((x, y) => x - y);
    const rod = sorted[2] > 5 * sorted[1] && sorted[1] < 1.4 * sorted[0] && sorted[1] < 80;
    const role = recognizeRole({ name: b.name, shape: rod ? 'rod' : 'box' }, b, bounds).role;
    const base = b.name || ROLES[role]; counter.set(base, (counter.get(base) || 0) + 1);
    const name = b.name && counter.get(base) === 1 ? b.name : `${base} ${counter.get(base)}`;
    const r2 = v => String(Math.round(v * 10) / 10);
    model.parts.push({ id: uniqueId(model, name), name, role, shape: rod ? 'rod' : 'box', material: finishOf(b.mat), x: { min: r2(b.min[0]), size: r2(s[0]) }, y: { min: r2(b.min[1]), size: r2(s[1]) }, z: { min: r2(b.min[2]), size: r2(s[2]) },
      ...(role === 'tuer' ? { motion: { type: 'door', hinge: b.min[0] < dims.x / 2 ? 'left' : 'right', angle: 105 } } : role === 'schublade' ? { motion: { type: 'drawer', distance: Math.round(dims.z * 0.7) } } : {}) });
  }
  // Außenkanten an den Größen festmachen (rechts = breite, oben = hoehe, vorne = tiefe), dann Beziehungen
  for (const p of model.parts) for (const [a, k, param] of [['x', 0, 'breite'], ['y', 1, 'hoehe'], ['z', 2, 'tiefe']]) {
    const min = Number(p[a].min), size = Number(p[a].size);
    if (Math.abs(min + size - bounds.max[k]) < 0.6 && min > 0.6) p[a] = { max: param, size: p[a].size };
  }
  const solved = solveStudio(model);
  const n = applyRelations(model, suggestRelations(model, solved));
  E.change((m, def) => {
    def.modelAlternatives = { ...(def.modelAlternatives || {}), [info.original.type]: info.original };
    def.model = model;
  }, 'Bauteile aus dem Original erkannt', { stand: 'manuell', notiz: `Aus dem Original erkannt: ${model.parts.length} Bauteile, ${n} Beziehungen` });
  toast(`${model.parts.length} Bauteile erkannt, ${n} Beziehungen gesetzt${small.length ? `, ${small.length} Kleinteile übersprungen` : ''}. Mit „Original“ in der Werkzeugleiste vergleichen.`, { kind: 'ok', ms: 8000 });
}

/* ---------- 3. ---------- */
let ghost = null;
export async function toggleOriginal(E, viewport, on) {
  const scene = viewport.stage.scene;
  if (ghost) { scene.remove(ghost); ghost.traverse(o => { if (o.isMesh && o.userData.ghostMat) o.material.dispose(); }); ghost = null; }
  if (!on) { viewport.stage.invalidate(); return; }
  const info = originalInfo(E.S.def); if (!info.original) return;
  try {
    const g = await loadOriginal(E.S.def, info.original, E.S.values); if (!g) return;
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g), sb = E.S.solved?.bounds;
    const wrap = new THREE.Group(); wrap.add(g);
    // gleiche Ecke links unten hinten wie das Studio-Modell
    wrap.position.set((sb ? sb.min[0] / 1000 : 0) - box.min.x, (sb ? sb.min[1] / 1000 : 0) - box.min.y, (sb ? sb.min[2] / 1000 : 0) - box.min.z);
    g.traverse(o => { if (!o.isMesh) return; const m = (Array.isArray(o.material) ? o.material[0] : o.material).clone(); m.transparent = true; m.opacity = .28; m.depthWrite = false; o.material = m; o.userData.ghostMat = true; o.castShadow = false; o.raycast = () => {}; });
    ghost = wrap; scene.add(wrap); viewport.stage.invalidate();
  } catch (e) { fail(e); }
}
