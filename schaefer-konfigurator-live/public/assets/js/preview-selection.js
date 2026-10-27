/* =====================================================================
   Direkte Auswahl in der Produktvorschau
   Inhalt
     1. Sichtbare Modellflächen treffen; gezogene Gesten sind keine Auswahl
     2. Ursprünglichen Bauteil- und Materialnamen samt GLB-Dateizuordnung ermitteln
   ===================================================================== */
const catalogMaps = new WeakMap();
export function selectionIdentity(object, materialIndex = 0) {
  let node = object, name = '', path = 'model', ref = '', label = '', catalog = null;
  const ancestors = [], assemblies = [];
  for (let p = object; p; p = p.parent) {
    if (p.userData.sourceAssemblyId) assemblies.push({ id: p.userData.sourceAssemblyId, label: p.userData.sourceAssemblyLabel || p.name });
    if (p.userData.sourceNodeRef && !ancestors.some(a=>a.ref === p.userData.sourceNodeRef)) ancestors.push({ref:p.userData.sourceNodeRef,name:p.userData.sourceNodeName || p.name,label:p.userData.sourceNodeLabel || p.name,kind:p.userData.sourceNodeKind});
    if (!name && p.userData.sourceNodeName) { name = p.userData.sourceNodeName; node = p; }
    if (!ref && p.userData.sourceNodeRef) { ref = p.userData.sourceNodeRef; label = p.userData.sourceNodeLabel || p.name; }
    if (p.userData.modelPath) { path = p.userData.modelPath; catalog = p.userData.nodeCatalog; break; }
  }
  // Logische Gruppen ändern die Laufzeithierarchie. Die ursprünglichen CAD-Eltern bleiben auswählbar.
  if (ref && catalog) {
    if (!catalogMaps.has(catalog)) catalogMaps.set(catalog, new Map(catalog.map(n => [n.ref, n])));
    const byRef = catalogMaps.get(catalog); let parentRef = byRef.get(ref)?.parentRef;
    const seen = new Set();
    while (parentRef && !seen.has(parentRef)) {
      seen.add(parentRef); const parent = byRef.get(parentRef); if (!parent) break;
      if (!ancestors.some(a => a.ref === parentRef)) ancestors.push({ ref: parentRef, name: parent.name, label: parent.label, kind: parent.kind });
      parentRef = parent.parentRef;
    }
    ancestors.sort((a, b) => b.ref.split('/').length - a.ref.split('/').length);
  }
  const material = Array.isArray(object.material) ? object.material[materialIndex] : object.material;
  return { path, name: name || node.name, ref, label:label || name || node.name, ancestors, assemblies, material: material?.name || '', object };
}
export function pickPreview(THREE, model, camera, rect, x, y) {
  if (!model || !rect.width || !rect.height) return null;
  model.updateWorldMatrix(true,true); camera.updateMatrixWorld();
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x-rect.left)/rect.width*2-1, -(y-rect.top)/rect.height*2+1),camera);
  const meshes = []; model.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  const hit = ray.intersectObjects(meshes,false)[0];
  return hit ? { ...selectionIdentity(hit.object,hit.face?.materialIndex || 0), point: hit.point.toArray() } : null;
}
export function bindPreviewPicking(canvas, pick) {
  let down = null;
  const start = e => { if (e.button !== 0 || down) { down = null; return; } down = { x:e.clientX, y:e.clientY, id:e.pointerId }; };
  const move = e => { if (down && (down.id !== e.pointerId || Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)) down = null; };
  const end = e => { const from = down; down = null; if (from && from.id === e.pointerId && Math.hypot(e.clientX-from.x,e.clientY-from.y)<=5) pick(e); };
  const cancel = () => { down = null; };
  for (const [event,fn] of [['pointerdown',start],['pointermove',move],['pointerup',end],['pointercancel',cancel]]) canvas.addEventListener(event,fn);
  return () => { for (const [event,fn] of [['pointerdown',start],['pointermove',move],['pointerup',end],['pointercancel',cancel]]) canvas.removeEventListener(event,fn); };
}
