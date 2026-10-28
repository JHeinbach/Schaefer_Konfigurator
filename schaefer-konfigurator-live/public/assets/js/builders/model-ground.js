/* =====================================================================
   Bodenlinie – jedes Produkt steht auf dem Boden
   Inhalt
     1. visibleBounds: Begrenzung nur aus sichtbaren Bauteilen (ausgeblendete zählen nicht)
     2. groundModel: fertiges Modell so verschieben, dass die Unterkante genau auf y = 0 liegt
   Läuft als letzter Schritt von buildModel für alle Modellarten (Baukasten, GLB, Baugruppe, Rack).
   Grund: Wird ein Sockel niedriger oder ein unteres Teil per Regel ausgeblendet, darf nichts
   schweben oder im Boden versinken. Die Ausrichtung der Modelle selbst bleibt unverändert.
   ===================================================================== */
export function visibleBounds(THREE, root) {
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverseVisible(node => {
    if (!node.isMesh || !node.geometry) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    box.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));
  });
  return box;
}
export function groundModel(THREE, root, { dims = false } = {}) {
  const box = visibleBounds(THREE, root);
  if (box.isEmpty()) return 0;
  const shift = -box.min.y;
  // Unter 0,01 mm nichts verschieben – vermeidet Rauschen bei bereits korrekt aufgestellten Modellen
  if (Math.abs(shift) > 1e-5) { root.position.y += shift; root.updateMatrixWorld(true); }
  if (dims) { const size = box.getSize(new THREE.Vector3()); root.userData.dims = { ...(root.userData.dims || {}), w: Math.round(size.x * 1000), h: Math.round(size.y * 1000), d: Math.round(size.z * 1000) }; }
  root.userData.groundShift = shift;
  return shift;
}
