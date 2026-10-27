/* =====================================================================
   Bewegliche GLB-Baugruppen zur Laufzeit
   Inhalt
     1. CAD-Bauteile ohne Verschiebung oder Verlust ihrer lokalen Achsen gruppieren
     2. Verschachtelte Gruppen erlauben unabhängige Unterbewegungen
     3. Animationsbuttons lokal am beweglichen Ziel verankern
     4. anchorPart(): Einzelteile mit denselben Achsen/Millimetern wie Baugruppen bewegen
   ===================================================================== */
import { modelNodeMatches } from '../../../../shared/model-node-refs.js';
import { groupForTarget, rootGroup } from '../../../../shared/model-groups.js';
export function buildGroups(THREE, root, specs = []) {
  if (!specs.length) return new Map();
  const groups = new Map(), byRef = new Map(), visibility = new Map();
  root.updateWorldMatrix(true, true);
  root.traverse(node => { const ref = node.userData.sourceNodeRef; if (!ref) return; if (!byRef.has(ref)) byRef.set(ref, []); byRef.get(ref).push(node); let visible = true; for (let p = node.parent; p; p = p.parent) visible &&= p.visible; visibility.set(node, visible); });
  const depth = spec => { let d = 0, p = spec; const seen = new Set(); while (p?.parent && !seen.has(p.id)) { seen.add(p.id); d++; p = specs.find(x => x.id === p.parent); } return d; };
  const ordered = [...specs].sort((a, b) => depth(a) - depth(b));
  for (const spec of specs) {
    const group = new THREE.Group(); group.name = spec.label || spec.id;
    Object.assign(group.userData, { sourceAssemblyId: spec.id, sourceAssemblyLabel: spec.label });
    groups.set(spec.id, group);
  }
  for (const spec of ordered) {
    const parent = groups.get(spec.parent) || root, frame = new THREE.Group(); frame.matrixAutoUpdate = false;
    let origin = root.matrixWorld;
    if (spec.originRef) {
      const anchors = byRef.get(spec.originRef) || [];
      if (anchors.length !== 1) throw new Error('Der Baugruppen-Bezugspunkt fehlt oder wird vervielfältigt. Bitte einen eindeutigen Punkt wählen.');
      const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
      anchors[0].matrixWorld.decompose(position, rotation, scale);
      // CAD-Skalierung des Ankers nicht auf die Baugruppe übertragen; Millimeter bleiben physisch.
      root.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
      origin = new THREE.Matrix4().compose(position, rotation, scale);
    }
    parent.updateWorldMatrix(true, false); frame.matrix.copy(parent.matrixWorld).invert().multiply(origin);
    parent.add(frame); frame.add(groups.get(spec.id));
  }
  // Eltern zuerst: der feste Zwischenrahmen bewahrt auch Scherungen aus skalierten CAD-Eltern.
  // Die Originaltransformation des Bauteils bleibt für seine eigene Bewegung unverändert.
  for (const spec of ordered) {
    const group = groups.get(spec.id);
    for (const ref of spec.refs || []) for (const node of byRef.get(ref) || []) {
      if (!node.parent) continue;
      group.updateWorldMatrix(true, false); node.parent.updateWorldMatrix(true, false);
      const frame = new THREE.Group(); frame.matrixAutoUpdate = false;
      frame.visible = visibility.get(node);
      frame.matrix.copy(group.matrixWorld).invert().multiply(node.parent.matrixWorld);
      group.add(frame); frame.add(node);
    }
  }
  return groups;
}
/* Einzelteil-Bewegung wie eine Baugruppe mit dem Teil selbst als Bezugspunkt: Lage und Achsen des Teils,
   aber physische Millimeter (ohne CAD-Skalierung des Knotens). So verhalten sich Einzelteile und Baugruppen gleich. */
export function anchorPart(THREE, root, node) {
  const parent = node.parent; if (!parent) return node;
  root.updateWorldMatrix(true, true);
  const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
  node.matrixWorld.decompose(position, rotation, new THREE.Vector3());
  root.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
  const frame = new THREE.Group(); frame.matrixAutoUpdate = false;
  frame.matrix.copy(parent.matrixWorld).invert().multiply(new THREE.Matrix4().compose(position, rotation, scale));
  const group = new THREE.Group(); group.name = node.name || 'Bauteil';
  group.userData.sourcePartRef = node.userData.sourceNodeRef;
  parent.add(frame); frame.add(group); group.updateWorldMatrix(true, false);
  const keep = new THREE.Group(); keep.matrixAutoUpdate = false; keep.visible = node.visible;
  keep.matrix.copy(group.matrixWorld).invert().multiply(parent.matrixWorld);
  group.add(keep); keep.add(node);
  return group;
}
export function movementPresentation(model, motion, catalog) {
  const group = rootGroup(model, groupForTarget(model, motion, catalog));
  return { menu: motion.menu !== false, ...(group ? { assembly: group.id, assemblyLabel: group.label } : {}) };
}
export function buildModelButtons(THREE, root, model, groups, unitScale = 1) {
  const buttons = [];
  for (const b of model.buttons || []) {
    const targets = [];
    if (b.assembly) { if (groups.has(b.assembly)) targets.push(groups.get(b.assembly)); }
    else root.traverse(node => { if (modelNodeMatches(b, node)) targets.push(node); });
    for (const obj of targets) {
      if (b.assembly) { let visible = false; obj.traverseVisible(n => { if (n.isMesh) visible = true; }); if (!visible) continue; }
      let at;
      if (b.position) at = new THREE.Vector3(...b.position).multiplyScalar(.001 * unitScale);
      else {
        // Grenzen in lokalen Zielachsen bestimmen, auch bei gedrehten Gruppen.
        obj.updateWorldMatrix(true, true);
        const inv = obj.matrixWorld.clone().invert(), box = new THREE.Box3();
        obj.traverseVisible(n => { if (n.isMesh) { n.geometry.computeBoundingBox(); box.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld))); } });
        at = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
        if (!box.isEmpty()) at.z = box.max.z + .008 * unitScale;
        // Drehtüren: zusätzlich ein Punkt auf der Innenseite, sichtbar sobald die Tür offen ist
        const motion = (model.movements || []).find(x => x.id === b.animation);
        if (!box.isEmpty() && motion?.type === 'rotate' && (motion.kind ?? 'door') === 'door') buttons.push({ anim: b.animation, obj, at: new THREE.Vector3(at.x, at.y, box.min.z - .008 * unitScale), n: new THREE.Vector3(0, 0, -1), whenOpen: true, label: b.label });
      }
      // Ohne Vorgabe: Punkt auf der Vorderseite, verdeckt durch Teil und Korpus (Sichtschutz) – nicht durch das Modell hindurch
      buttons.push({ anim: b.animation, obj, at, n: new THREE.Vector3(...(b.normal || [0, 0, 1])).normalize(), twoSided: b.normal === undefined && !!b.position, label: b.label });
    }
  }
  return buttons;
}
