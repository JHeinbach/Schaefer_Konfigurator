/* =====================================================================
   Gemeinsame Trefferprüfung im Produktviewer
   Inhalt: Einmal je Modell Trefferkörper sammeln, nur sichtbare Ziele prüfen.
   Detailgeometrie auf Render-Ebene 0 bleibt von Maus und Türpunkten unberührt.
   ===================================================================== */
export function visibleObject(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
export function createInteractionIndex() {
  let targets = [];
  return {
    set(root) {
      targets = [];
      root?.traverse(object => {
        if (object.isMesh && (object.layers.mask & 2)) targets.push(object);
      });
    },
    hits(ray) { return ray.intersectObjects(targets.filter(visibleObject), false); },
    get size() { return targets.length; },
  };
}
