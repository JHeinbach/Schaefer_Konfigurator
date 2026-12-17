/* =====================================================================
   KLICKPUNKTE AUF DEM MODELL – runde Knöpfe an beweglichen Teilen
   Jeder Punkt (userData.hotspots des Modells: { anim, obj, at, n, label })
   hängt an einem Teil, folgt ihm bei jeder Bewegung und öffnet bzw.
   schließt es per Klick. Aussehen: model-buttons.css.
   Inhalt
     1. Sichtschutz-Quader: Korpus verdeckt Punkte dahinter
     2. set: Knöpfe für ein neues Modell anlegen
     3. update: Punkte auf den Bildschirm projizieren, Verdeckte ausblenden, Beschriftung
   ===================================================================== */
// Aufgerufen von: app/buehne/product-stage.js (createModelButtonLayer). Die Punkte selbst legt das Produktpaket an (z. B. über clickTarget in kit.js).
import { createInteractionIndex, visibleObject } from './interaction-index.js';
// activate(anim): Klick auf einen Punkt · state(anim): aktueller Stand der Bewegung · root(): aktuelles Modell
export function createModelButtonLayer(THREE, host, camera, activate, state, root = () => null) {
  const layer = document.createElement('div'); layer.className = 'hp-layer'; host.append(layer);
  let items = [];
  const ray = new THREE.Raycaster(); ray.layers.set(1);
  const index = createInteractionIndex();
  const direction = new THREE.Vector3(); let lastOcclusion = 0, occluders = [];
  // Sichtschutz-Quader (userData.occluders im Rahmen ihres Objekts): Korpus verdeckt Punkte dahinter.
  // Ein Quader, der den Punkt selbst enthält, zählt nicht – sonst wären Punkte innen liegender Teile nie sichtbar.
  const local = new THREE.Ray(), inv = new THREE.Matrix4(), hit = new THREE.Vector3(), anchor = new THREE.Vector3();
  // Liegt ein Sichtschutz-Quader zwischen Kamera (from) und Punkt (world)?
  function boxBlocks(world, from) {
    for (const { frame, boxes } of occluders) {
      if (!visibleObject(frame)) continue;
      inv.copy(frame.matrixWorld).invert();
      anchor.copy(world).applyMatrix4(inv);
      local.origin.copy(from).applyMatrix4(inv); local.direction.copy(anchor).sub(local.origin);
      const len = local.direction.length(); if (len < 1e-6) continue; local.direction.divideScalar(len);
      for (const entry of boxes) {
        const box = entry.box || entry; if (entry.mesh && !visibleObject(entry.mesh)) continue;
        // 4 mm Toleranz vor dem Punkt, damit die eigene Oberfläche nicht als Hindernis zählt
        if (!box.containsPoint(anchor) && local.intersectBox(box, hit) && hit.distanceTo(local.origin) < len - .004) return true;
      }
    }
    return false;
  }
  return {
    set(hotspots = []) {
      layer.replaceChildren();
      index.set(root()); lastOcclusion = 0; occluders = [];
      root()?.traverse(o => { if (Array.isArray(o.userData.occluders) && o.userData.occluders.length) occluders.push({ frame: o, boxes: o.userData.occluders }); });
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
      // Verdeckung höchstens alle 150 ms prüfen (Strahlen kosten Zeit); kleiner = genauer beim schnellen Drehen
      const now = performance.now(), checkOcclusion = force || now - lastOcclusion > 150;
      const width = host.clientWidth, height = host.clientHeight;
      if (checkOcclusion) lastOcclusion = now;
      for (const h of items) {
        // Bewegungen mit eigenem Höchstwert (max) auf 0…1 umrechnen; ang ist der laufende, target der Zielwert
        const animation = state(h.anim), max = animation?.max || 1;
        const progress = (animation?.ang ?? animation?.value ?? 0) / max, open = (animation?.target ?? animation?.value ?? 0) / max > .5;
        h.obj.updateWorldMatrix(true, false);
        const world = h.obj.localToWorld(h.at.clone()), p = world.clone().project(camera);
        const toCamera = camera.position.clone().sub(world);
        // Punkt sichtbar, wenn er mehr als 4 × near vor der Kamera liegt und seine Fläche der Kamera zugewandt ist (Kosinus > 0,12 ≈ unter 83°)
        const facing = -toCamera.dot(direction) > camera.near * 4 && (h.twoSided || h.n.clone().transformDirection(h.obj.matrixWorld).dot(toCamera.normalize()) > .12);
        const model = root();
        // Innenpunkt einer Tür erst zeigen, wenn sie spürbar offen ist (geschlossen liegt er im Korpus)
        // Innenpunkt erst ab 25 % Öffnung; Rand des Bildes (4 % links/rechts, 6 % oben/unten) bleibt frei
        const inView = visibleObject(h.obj) && facing && (!h.whenOpen || progress > .25) && p.z > -1 && p.z < 1 && Math.abs(p.x) < .96 && Math.abs(p.y) < .94;
        // Verdeckung höchstens alle 150 ms prüfen (Strahl zur Kamera); durchsichtige Lochbleche zählen nicht
        if (checkOcclusion && model && inView) {
          const towards = world.clone().sub(camera.position); ray.set(camera.position, towards.clone().normalize()); ray.far = towards.length() - .004;
          h.occluded = index.hits(ray).some(hit => !(hit.object.material?.alphaTest > 0)) || boxBlocks(world, camera.position);
        }
        const visible = inView && !h.occluded;
        h.el.classList.toggle('off', !visible); h.el.tabIndex = visible ? 0 : -1; h.el.setAttribute('aria-hidden', String(!visible));
        if (visible) h.el.style.transform = `translate3d(${((p.x + 1) * .5 * width).toFixed(1)}px, ${((1 - p.y) * .5 * height).toFixed(1)}px, 0)`;
        h.el.classList.toggle('open', open);
        const label = animation?.texte ? animation.texte[open ? 1 : 0] : `${h.label} ${animation?.door || animation?.kind === 'door' ? open ? 'schließen' : 'öffnen' : open ? 'zurücksetzen' : 'ausführen'}`;
        if (h.lastLabel !== label) { h.labelElement.textContent = label; h.el.setAttribute('aria-label', label); h.lastLabel = label; }
        h.el.setAttribute('aria-pressed', String(open));
      }
    },
    hover(id) { for (const h of items) h.el.classList.toggle('hot', !!id && h.anim === id); },
    dispose() { items = []; layer.remove(); },
  };
}
