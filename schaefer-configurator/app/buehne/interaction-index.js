/* =====================================================================
   TREFFERPRÜFUNG – welche Teile des Modells Maus und Klickpunkte treffen
   Inhalt
     1. visibleObject: sichtbar nur, wenn das Objekt und alle Eltern sichtbar sind
     2. createInteractionIndex: einmal je Modell alle Trefferkörper sammeln
        (Meshes auf Ebene 1, siehe clickTarget in kit.js) und nur sichtbare prüfen.
   Detailgeometrie auf Ebene 0 wird nie geprüft; das hält Klicks schnell.
   ===================================================================== */
// Aufgerufen von: app/buehne/product-stage.js und model-buttons.js.
export function visibleObject(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
// set(root): Trefferkörper des Modells sammeln; hits(ray): Treffer auf sichtbare; size: Anzahl
export function createInteractionIndex() {
  let targets = [];
  return {
    set(root) {
      targets = [];
      root?.traverse(object => {
        if (object.isMesh && (object.layers.mask & 2)) targets.push(object);   // Bit 2 = Ebene 1
      });
    },
    // Treffer des Strahls auf sichtbare Trefferkörper, nach Abstand sortiert (three.js Raycaster)
    hits(ray) { return ray.intersectObjects(targets.filter(visibleObject), false); },
    get size() { return targets.length; },
  };
}
