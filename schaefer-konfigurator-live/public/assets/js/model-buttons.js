/* =====================================================================
   Verankerte Animationsbuttons für Kundenseite und Produktbearbeitung
   Inhalt
     1. Lokale Anker mit Kamera und bewegter Baugruppe projizieren
     2. Verborgene Ziele ausblenden; Maus und Tastatur ohne Drehgeste bedienen
   ===================================================================== */
export function visibleAnchor(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
export function createModelButtonLayer(THREE, host, camera, activate, state, root = () => null) {
  const layer = document.createElement('div'); layer.className = 'hp-layer'; host.append(layer);
  let items = [];
  const ray = new THREE.Raycaster(); ray.layers.set(1);
  const direction = new THREE.Vector3(); let lastOcclusion = 0;
  return {
    set(hotspots = []) {
      layer.replaceChildren();
      items = (hotspots || []).map(h => {
        const el = document.createElement('button'); el.type = 'button'; el.className = 'hp';
        el.innerHTML = '<i></i><span></span>';
        el.addEventListener('pointerdown', e => e.stopPropagation());
        el.addEventListener('click', e => { e.stopPropagation(); activate(h.anim); });
        layer.append(el); return { ...h, el, labelElement: el.querySelector('span') };
      });
    },
    update(force = false) {
      camera.updateMatrixWorld();
      camera.getWorldDirection(direction);
      const now = performance.now(), checkOcclusion = force || now - lastOcclusion > 150;
      if (checkOcclusion) lastOcclusion = now;
      for (const h of items) {
        h.obj.updateWorldMatrix(true, false);
        const world = h.obj.localToWorld(h.at.clone()), p = world.clone().project(camera);
        const toCamera = camera.position.clone().sub(world);
        const facing = -toCamera.dot(direction) > camera.near * 4 && (h.twoSided || h.n.clone().transformDirection(h.obj.matrixWorld).dot(toCamera.normalize()) > .12);
        const model = root();
        if (checkOcclusion && model && facing) {
          const towards = world.clone().sub(camera.position); ray.set(camera.position, towards.clone().normalize()); ray.far = towards.length() - .004;
          h.occluded = ray.intersectObject(model, true).some(hit => visibleAnchor(hit.object) && !(hit.object.material?.alphaTest > 0));
        }
        const visible = visibleAnchor(h.obj) && facing && !h.occluded && p.z > -1 && p.z < 1 && Math.abs(p.x) < .96 && Math.abs(p.y) < .94;
        h.el.classList.toggle('off', !visible); h.el.tabIndex = visible ? 0 : -1; h.el.setAttribute('aria-hidden', String(!visible));
        if (visible) h.el.style.transform = `translate3d(${((p.x + 1) * .5 * host.clientWidth).toFixed(1)}px, ${((1 - p.y) * .5 * host.clientHeight).toFixed(1)}px, 0)`;
        const animation = state(h.anim), open = (animation?.target ?? animation?.value ?? 0) > .5;
        h.el.classList.toggle('open', open);
        const label = `${h.label} ${animation?.door || animation?.kind === 'door' ? open ? 'schließen' : 'öffnen' : open ? 'zurücksetzen' : 'ausführen'}`;
        h.labelElement.textContent = label;
        h.el.setAttribute('aria-label', label); h.el.setAttribute('aria-pressed', String(open));
      }
    },
    hover(id) { for (const h of items) h.el.classList.toggle('hot', !!id && h.anim === id); },
    dispose() { items = []; layer.remove(); },
  };
}
