/* =====================================================================
   GLB-Bewegungen – Tür-/Schubladengelenke für hochgeladene Modelle
   ---------------------------------------------------------------------
   Inhalt
     1. attachJoint(node, spec): Gelenk um den echten Drehpunkt einfügen,
        Ruhelage erhalten, Weg in mm bzw. Grad, lokale Achse des Bauteils
   ===================================================================== */
export function attachJoint(node, spec, THREE, unitScale = 1) {
  const joint = new THREE.Group(); joint.name = 'Funktion: ' + (spec.label || spec.id);
  joint.userData.dynamic = true;
  const pivot = new THREE.Vector3(...(spec.pivot || [0,0,0])).multiplyScalar(0.001 * unitScale);
  const offset = pivot.clone().multiply(node.scale).applyQuaternion(node.quaternion);
  joint.position.copy(node.position).add(offset); joint.quaternion.copy(node.quaternion); joint.scale.copy(node.scale);
  node.parent.add(joint); joint.add(node);
  node.position.copy(pivot).negate(); node.quaternion.identity(); node.scale.set(1,1,1);
  const restPosition = joint.position.clone(), restRotation = joint.quaternion.clone();
  const axis = new THREE.Vector3(spec.axis === 'x' ? 1 : 0, spec.axis === 'y' ? 1 : 0, spec.axis === 'z' ? 1 : 0);
  return { label: spec.label || spec.id, door: spec.kind !== 'height' && spec.kind !== 'custom', opens: spec.kind !== 'height', openWithView: spec.kind === undefined || spec.kind === 'door' || spec.kind === 'slide', value: 0, set(progress) {
    const p = Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
    const value = Number(spec.from || 0) + (Number(spec.to) - Number(spec.from || 0))*p;
    if (spec.type === 'rotate') joint.quaternion.copy(restRotation).multiply(new THREE.Quaternion().setFromAxisAngle(axis,THREE.MathUtils.degToRad(value)));
    else joint.position.copy(restPosition).add(axis.clone().multiply(joint.scale).applyQuaternion(restRotation).multiplyScalar(value*0.001 * unitScale));
  } };
}
