/* =====================================================================
   Parametrische GLB-Bauteile
   Inhalt
     1. Position als Versatz in mm entlang der lokalen Elternachsen
     2. Drehung in Grad und Skalierungsfaktoren relativ zum exportierten Zustand
     3. Vor Raster, Sichtbarkeit und Gelenken anwenden; Quelldatei bleibt unverändert
   ===================================================================== */
import { modelNodeMatches, modelNodeTarget } from '../../../../shared/model-node-refs.js';
import { modelNumber } from '../../../../shared/model-expressions.js';
export function transformGlbNodes(THREE, scene, transforms, resolve) {
  const nodes = []; scene.traverse(node => nodes.push(node));
  // Eltern zuerst, damit mm-Versätze auch unter skalierten Baugruppen stimmen.
  const depth = node => { let n = 0; for (let p = node.parent; p; p = p.parent) n++; return n; };
  const rules = (transforms || []).map(t => {
    const found = nodes.filter(n => modelNodeMatches(t, n));
    if (found.length !== 1) throw new Error(`Bauteil „${modelNodeTarget(t)}“ für Transformation fehlt oder ist nicht eindeutig.`);
    return { t, node: found[0] };
  }).sort((a, b) => depth(a.node) - depth(b.node));
  for (const { t, node } of rules) {
    const vector = (key, min, max) => {
      if (!Array.isArray(t[key]) || t[key].length !== 3) throw new Error(`„${modelNodeTarget(t)}“: ${key} benötigt drei Werte.`);
      return t[key].map(raw => { const n = modelNumber(resolve(raw)); if (n < min || n > max) throw new Error(`„${modelNodeTarget(t)}“: ${key} außerhalb des zulässigen Bereichs.`); return n; });
    };
    if (t.position) {
      node.parent.updateWorldMatrix(true, false);
      const scale = node.parent.getWorldScale(new THREE.Vector3());
      const offset = vector('position', -100000, 100000);
      for (const [i, axis] of ['x', 'y', 'z'].entries()) node.position[axis] += offset[i] * .001 / (Math.abs(scale[axis]) || 1);
    }
    if (t.rotation) node.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...vector('rotation', -3600, 3600).map(THREE.MathUtils.degToRad), 'XYZ')));
    if (t.scale) node.scale.multiply(new THREE.Vector3(...vector('scale', .001, 1000)));
    node.updateMatrix();
  }
}
