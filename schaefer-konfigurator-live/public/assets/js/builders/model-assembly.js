/* =====================================================================
   GLB-Baugruppen – Montage mehrerer Dateien
   Inhalt
     1. Benannte Verbindungspunkte eindeutig finden
     2. Dateiursprung/eigenen Montagepunkt an Zielpunkt mit mm-/Grad-Versatz montieren
     3. Varianten ersetzen Originalteile; Animationen und Maße der Baugruppe sammeln
   ===================================================================== */
export function assemblyNode(root, name) {
  if (!name) return root;
  const found = [];
  function visit(node) { if (node !== root && node.userData.componentRoot) return; if (!node.userData.sourceAssemblyId && (node.userData.sourceNodeName || node.name) === name) found.push(node); for (const child of node.children) visit(child); }
  visit(root);
  if (found.length !== 1) throw new Error(`Verbindungspunkt „${name}“ fehlt oder ist nicht eindeutig.`);
  return found[0];
}
export function mountComponent(THREE, assembly, parent, part, component) {
  const spec = part.mount || {}, target = assemblyNode(parent, spec.targetNode);
  const source = spec.sourceNode ? assemblyNode(component, spec.sourceNode) : component;
  component.updateMatrixWorld(true);
  const relative = new THREE.Matrix4().copy(source.matrixWorld);
  const point = new THREE.Vector3(), rotation = new THREE.Quaternion(), ignoredScale = new THREE.Vector3();
  relative.decompose(point, rotation, ignoredScale);
  const offset = new THREE.Group();
  offset.matrix.copy(new THREE.Matrix4().compose(point, rotation, new THREE.Vector3(1, 1, 1)).invert()); offset.matrixAutoUpdate = false;
  offset.add(component);
  const mount = new THREE.Group(); mount.name = part.label || part.id; mount.userData.componentRoot = part.id;
  mount.add(offset);
  target.updateWorldMatrix(true, false);
  const targetPosition = new THREE.Vector3(), targetRotation = new THREE.Quaternion(), targetScale = new THREE.Vector3();
  target.matrixWorld.decompose(targetPosition, targetRotation, targetScale);
  const frame = new THREE.Group(); frame.userData.componentRoot = part.id;
  frame.matrix.copy(target.matrixWorld).invert().multiply(new THREE.Matrix4().compose(targetPosition, targetRotation, new THREE.Vector3(1, 1, 1))); frame.matrixAutoUpdate = false;
  const factor = Number(spec.scale ?? 1); mount.scale.setScalar(factor);
  mount.position.set(...(spec.position || [0, 0, 0]).map(n => Number(n) * .001));
  mount.rotation.set(...(spec.rotation || [0, 0, 0]).map(n => THREE.MathUtils.degToRad(Number(n))), 'ZYX');
  // Der feste Bezug der gesamten Baugruppe bleibt unabhängig von den aktiven Varianten.
  frame.add(mount); target.add(frame);
  if (spec.replaceNode) {
    const replaced = assemblyNode(parent, spec.replaceNode);
    for (let p = target; p; p = p.parent) if (p === replaced) throw new Error('Der Montagepunkt darf nicht im ausgeblendeten Bauteil liegen.');
    replaced.visible = false;
  }
  return mount;
}
export function finishAssembly(THREE, assembly, models) {
  const anims = {};
  const hotspots = [];
  for (const [id, item, label] of models) {
    const prefix = id === 'base' ? '' : id + ':';
    for (const [key, animation] of Object.entries(item.userData.anims || {})) anims[prefix + key] = { ...animation, ...(animation.assembly ? { assembly: prefix + animation.assembly, assemblyLabel: prefix ? `${label}: ${animation.assemblyLabel}` : animation.assemblyLabel } : {}), label: prefix ? `${label}: ${animation.label || key}` : animation.label };
    for (const h of item.userData.hotspots || []) hotspots.push({ ...h, anim: prefix + h.anim });
    // Nur die eigenen Gelenke umbenennen – darin montierte Komponenten haben ihr eigenes Präfix
    if (prefix) { const visit = node => { if (node !== item && node.userData.componentRoot) return; if (node.userData.pick?.kind === 'motion') node.userData.pick = { ...node.userData.pick, anim: prefix + node.userData.pick.anim }; node.children.forEach(visit); }; visit(item); }
  }
  assembly.userData.anims = anims;
  assembly.userData.hotspots = hotspots;
  const box = new THREE.Box3();
  assembly.updateMatrixWorld(true);
  assembly.traverseVisible(node => { if (node.isMesh) { node.geometry.computeBoundingBox(); box.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld)); } });
  if (box.isEmpty()) { assembly.userData.assemblyBounds = { min: [0, 0, 0], max: [0, 0, 0] }; assembly.userData.dims = { w: 0, h: 0, d: 0 }; return assembly; }
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const shift = new THREE.Vector3(-center.x, -box.min.y, -center.z);
  assembly.position.add(shift); box.translate(shift); assembly.updateMatrixWorld(true);
  assembly.userData.assemblyBounds = { min: box.min.toArray(), max: box.max.toArray() };
  assembly.userData.dims = { w: Math.round(size.x * 1000), h: Math.round(size.y * 1000), d: Math.round(size.z * 1000) };
  return assembly;
}
