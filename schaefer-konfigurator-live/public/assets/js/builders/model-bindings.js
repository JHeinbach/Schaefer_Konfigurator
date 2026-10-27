/* =====================================================================
   GLB-Bewegungen – Tür-/Schubladengelenke für hochgeladene Modelle
   ---------------------------------------------------------------------
   Inhalt
     1. attachJoint(node, spec): Gelenk um den echten Drehpunkt einfügen,
        Ruhelage erhalten, Weg in mm bzw. Grad, lokale Achse des Bauteils
     2. markMovableParts(): bewegliche Teile anklickbar, fester Korpus als Sichtschutz für Drückpunkte
   ===================================================================== */
export function attachJoint(node, spec, THREE, unitScale = 1) {
  const joint = new THREE.Group(); joint.name = 'Funktion: ' + (spec.label || spec.id);
  joint.userData.dynamic = true;
  // Klick auf das Teil selbst löst dieselbe Bewegung aus wie sein Drückpunkt (Einzelteil und Baugruppe gleich)
  joint.userData.pick = { kind: 'motion', anim: spec.id, label: spec.label || spec.id };
  const pivot = new THREE.Vector3(...(spec.pivot || [0,0,0])).multiplyScalar(0.001 * unitScale);
  const offset = pivot.clone().multiply(node.scale).applyQuaternion(node.quaternion);
  joint.position.copy(node.position).add(offset); joint.quaternion.copy(node.quaternion); joint.scale.copy(node.scale);
  node.parent.add(joint); joint.add(node);
  node.position.copy(pivot).negate(); node.quaternion.identity(); node.scale.set(1,1,1);
  const restPosition = joint.position.clone(), restRotation = joint.quaternion.clone();
  // Ruhelage merken: Der Assistent rechnet damit Punkte am Modell in Drehpunkt-Millimeter um
  joint.userData.rest = { position: restPosition.clone(), quaternion: restRotation.clone() };
  const axis = new THREE.Vector3(spec.axis === 'x' ? 1 : 0, spec.axis === 'y' ? 1 : 0, spec.axis === 'z' ? 1 : 0);
  return { label: spec.label || spec.id, door: spec.kind !== 'height' && spec.kind !== 'custom', opens: spec.kind !== 'height', openWithView: spec.kind === undefined || spec.kind === 'door' || spec.kind === 'slide', value: 0, set(progress) {
    const p = Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
    const value = Number(spec.from || 0) + (Number(spec.to) - Number(spec.from || 0))*p;
    if (spec.type === 'rotate') joint.quaternion.copy(restRotation).multiply(new THREE.Quaternion().setFromAxisAngle(axis,THREE.MathUtils.degToRad(value)));
    else joint.position.copy(restPosition).add(axis.clone().multiply(joint.scale).applyQuaternion(restRotation).multiplyScalar(value*0.001 * unitScale));
  } };
}

/* 2. Bewegliche Teile anklickbar machen und den festen Korpus als Sichtschutz-Quader für Drückpunkte merken.
   Bewegte Meshes kommen zusätzlich auf Ebene 1 (Trefferprüfung); feste Teile bleiben unverändert und
   werden nur als Quader im Modellrahmen gespeichert – keine Hilfsobjekte in der Szene. */
export function markMovableParts(THREE, wrap, anims) {
  const active = new Set(Object.keys(anims || {}));
  wrap.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(wrap.matrixWorld).invert(), boxes = [];
  wrap.traverse(o => {
    if (!o.isMesh) return;
    let hidden = false; for (let p = o; p && p !== wrap.parent; p = p.parent) if (!p.visible) { hidden = true; break; }
    let joint = null; for (let p = o.parent; p && p !== wrap; p = p.parent) if (p.userData.pick?.kind === 'motion' && active.has(p.userData.pick.anim)) { joint = p; break; }
    if (joint) { o.layers.enable(1); return; }
    if (hidden || boxes.length >= 4000) return;   // ausgeblendete Teile verdecken nichts
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!b.isEmpty()) boxes.push({ box: b, mesh: o });   // Mesh merken: später ausgeblendet (Montage ersetzt Teil) → verdeckt nicht mehr
  });
  // Bewegungen ohne Ziel (z. B. ausgeblendete Baugruppe) sind nicht anklickbar
  wrap.traverse(o => { if (o.userData.pick?.kind === 'motion' && !active.has(o.userData.pick.anim)) delete o.userData.pick; });
  wrap.userData.occluders = boxes;
}
