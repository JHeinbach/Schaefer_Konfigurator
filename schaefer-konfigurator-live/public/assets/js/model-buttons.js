/* =====================================================================
   Verankerte Animationsbuttons in der Produktvorschau
   Inhalt
     1. Lokale Anker mit Kamera und bewegter Baugruppe projizieren
     2. Verborgene Ziele ausblenden; Maus und Tastatur ohne Drehgeste bedienen
   ===================================================================== */
export function visibleAnchor(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
export function createModelButtonLayer(THREE, host, camera, activate, state) {
  const layer = document.createElement('div'); layer.className = 'model-button-layer'; host.append(layer);
  let items = [];
  return {
    set(hotspots = []) {
      layer.replaceChildren();
      items = hotspots.map(h => {
        const el = document.createElement('button'); el.type = 'button'; el.className = 'model-anchor-button';
        el.addEventListener('pointerdown', e => e.stopPropagation());
        el.addEventListener('click', e => { e.stopPropagation(); activate(h.anim); });
        layer.append(el); return { ...h, el };
      });
    },
    update() {
      camera.updateMatrixWorld();
      for (const h of items) {
        h.obj.updateWorldMatrix(true, false);
        const world = h.obj.localToWorld(h.at.clone()), p = world.clone().project(camera);
        const facing = h.twoSided || h.n.clone().transformDirection(h.obj.matrixWorld).dot(camera.position.clone().sub(world).normalize()) > .12;
        h.el.hidden = !visibleAnchor(h.obj) || !facing || p.z < -1 || p.z > 1 || Math.abs(p.x) > .95 || Math.abs(p.y) > .95;
        h.el.style.left = `${(p.x + 1) * 50}%`; h.el.style.top = `${(1 - p.y) * 50}%`;
        const open = (state(h.anim)?.value || 0) > .5;
        h.el.textContent = open ? '−' : '+'; h.el.title = h.label;
        h.el.setAttribute('aria-label', `${h.label} ${open ? 'zurücksetzen' : 'ausführen'}`); h.el.setAttribute('aria-pressed', String(open));
      }
    },
    dispose() { items = []; layer.remove(); },
  };
}
