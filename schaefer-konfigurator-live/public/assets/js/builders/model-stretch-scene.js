/* =====================================================================
   Bauteile eines geladenen GLB für Dehnzonen, Rollen und Fächer vermessen
   Inhalt
     1. stretchNodes: jedes CAD-Bauteil (Knoten-Ref) mit Maßen, Ursprung und Achsen im Produktrahmen (mm)
     2. partBoxes: nur Bauteile mit Geometrie, als einfache Liste für Rollen-Erkennung und Fächer
   Produktrahmen = ausgerichtetes Modell (nach Hochachse/Drehung, auf dem Boden): x Breite, y Höhe, z Tiefe.
   Für die Dehnung immer im Ausgangszustand messen (ohne bereits erzeugte Dehnungsregeln).
   ===================================================================== */
export function stretchNodes(THREE, wrap) {
  wrap.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(wrap.matrixWorld).invert();
  const local = node => new THREE.Matrix4().multiplyMatrices(inv, node.matrixWorld);
  const axesOf = node => {
    const q = new THREE.Quaternion(); local(node).decompose(new THREE.Vector3(), q, new THREE.Vector3());
    return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => { const a = new THREE.Vector3(...v).applyQuaternion(q).normalize(); return [a.x, a.y, a.z].map(c => Math.abs(c) < 1e-9 ? 0 : c); });
  };
  const boxOf = node => {
    const box = new THREE.Box3();
    node.traverse(o => { if (!o.isMesh || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(local(o))); });
    return box;
  };
  const out = [];
  wrap.traverse(node => {
    const ref = node.userData?.sourceNodeRef; if (!ref) return;
    let parent = node.parent, parentRef = null;
    for (let p = parent; p && p !== wrap; p = p.parent) if (p.userData?.sourceNodeRef) { parentRef = p.userData.sourceNodeRef; break; }
    const origin = new THREE.Vector3().setFromMatrixPosition(local(node)).multiplyScalar(1000);
    const box = boxOf(node), empty = box.isEmpty();
    out.push({
      ref, parentRef, name: node.userData.sourceNodeName || node.name || '',
      kind: node.userData.sourceNodeKind || (empty ? 'point' : 'part'),
      origin: origin.toArray(),
      min: empty ? origin.toArray() : box.min.clone().multiplyScalar(1000).toArray(),
      max: empty ? origin.toArray() : box.max.clone().multiplyScalar(1000).toArray(),
      axes: axesOf(node), parentAxes: parent ? axesOf(parent) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    });
  });
  return out;
}
/** Nur Bauteile mit eigener Geometrie (Blätter), z. B. für Rollen und Fächer */
export const partBoxes = nodes => nodes.filter(n => n.kind === 'part').map(n => ({ ref: n.ref, name: n.name, min: n.min, max: n.max }));
