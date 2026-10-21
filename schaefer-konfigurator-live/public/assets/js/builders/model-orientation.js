/* =====================================================================
   Ausrichtung importierter 3D-Modelle
   Inhalt
     1. Modellhochachse auf Welt-Y abbilden, danach um Welt-X, -Y und -Z drehen
     2. Gedrehtes Modell zentrieren und auf den Boden stellen; Quelldaten erhalten
   ===================================================================== */
export function orientGlb(THREE, scene, model, { preserveOrigin = false } = {}) {
  const axes = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], '-x': [-1, 0, 0], '-y': [0, -1, 0], '-z': [0, 0, -1] };
  const upright = new THREE.Group();
  upright.quaternion.setFromUnitVectors(new THREE.Vector3(...(axes[model.upAxis] || axes.y)), new THREE.Vector3(0, 1, 0));
  upright.add(scene);
  const rotated = new THREE.Group();
  const radians = axis => THREE.MathUtils.degToRad(Number(model['rotate' + axis]) || 0);
  rotated.rotation.set(radians('X'), radians('Y'), radians('Z'), 'ZYX');
  rotated.add(upright);
  const box = new THREE.Box3().setFromObject(rotated), center = box.getCenter(new THREE.Vector3());
  if (!preserveOrigin) rotated.position.set(-center.x, -box.min.y, -center.z);
  const wrap = new THREE.Group(); wrap.add(rotated);
  return { wrap, size: box.getSize(new THREE.Vector3()) };
}
