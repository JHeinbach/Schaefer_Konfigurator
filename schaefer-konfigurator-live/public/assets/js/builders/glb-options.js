/* =====================================================================
   GLB-Einstellgrößen – Farben, Raster und Außenmaße
   Inhalt
     1. Farben aus RAL oder Hex bestimmen
     2. Bauteile samt Unterteilen in einem Raster vervielfältigen
     3. Fertig ausgerichtete Geometrie auf gewünschte Außenmaße skalieren
   ===================================================================== */
import { modelNodeMatches } from '../../../../shared/model-node-refs.js';
import { modelNumber } from '../../../../shared/model-expressions.js';
export function glbColor(value, palette) {
  const color = String(value ?? '').replace(/^RAL\s*/i, '').trim();
  return palette[color]?.hex || (/^#?[0-9a-f]{6}$/i.test(color) ? (color.startsWith('#') ? color : '#' + color) : null);
}
export function repeatGlbNodes(THREE, scene, repetitions, resolve) {
  const sources = [];
  scene.traverse(node => sources.push(node));
  const groups = (repetitions || []).map(rule => ({ rule, node: sources.find(node => modelNodeMatches(rule, node)) }));
  for (const { node } of groups) {
    if (!node?.parent) continue;
    for (const other of groups) if (other.node && other.node !== node) {
      for (let parent = node.parent; parent; parent = parent.parent) if (parent === other.node) throw new Error('Vervielfältigungen dürfen keine übergeordneten und untergeordneten Bauteile gleichzeitig enthalten.');
    }
    if (node.isSkinnedMesh || sources.some(child => { if (!child.isSkinnedMesh) return false; for (let p = child; p; p = p.parent) if (p === node) return true; return false; })) throw new Error('Bauteile mit Skelettanimation bitte im 3D-Programm vervielfältigen.');
  }
  scene.updateMatrixWorld(true);
  for (const { rule, node } of groups) {
    if (!node?.parent) continue;
    const count = modelNumber(resolve(rule.count ?? 1)), step = modelNumber(resolve(rule.step ?? 0));
    if (!Number.isInteger(count) || count < 0 || count > 100 || !Number.isFinite(step) || Math.abs(step) > 10000 || !['x', 'y', 'z'].includes(rule.axis)) throw new Error('Bitte Anzahl (0–100), Abstand (maximal 10.000 mm) und Achse der Vervielfältigung prüfen.');
    if (!count) { node.visible = false; continue; }
    const scale = node.parent.getWorldScale(new THREE.Vector3());
    const offset = new THREE.Vector3(); offset[rule.axis] = step * .001 / (Math.abs(scale[rule.axis]) || 1);
    for (let i = 1; i < count; i++) { const copy = node.clone(true); copy.position.addScaledVector(offset, i); node.parent.add(copy); }
  }
}
export function sizeGlb(THREE, wrap, dimensions, resolve) {
  const original = new THREE.Box3().setFromObject(wrap).getSize(new THREE.Vector3());
  for (const [key, axis] of [['width', 'x'], ['height', 'y'], ['depth', 'z']]) {
    const raw = dimensions?.[key]; if (raw === undefined || raw === null || raw === '') continue;
    const mm = modelNumber(resolve(raw));
    if (!Number.isFinite(mm) || mm <= 0 || mm > 100000) throw new Error('Die GLB-Außenmaße müssen zwischen 0 und 100.000 mm liegen.');
    if (original[axis] <= 0) throw new Error('Das Modell hat auf einer gewünschten Maßachse keine Ausdehnung.');
    wrap.scale[axis] = mm * .001 / original[axis];
  }
  return new THREE.Box3().setFromObject(wrap).getSize(new THREE.Vector3());
}
