/* =====================================================================
   PRODUKTSTEUERUNG – ein Eingabeverlauf je Bildschirmbild
   Inhalt
     1. Bildratenunabhängige kurze Eingabedämpfung ohne künstlichen Nachlauf
     2. Getrennter Drehpunkt und Blickpunkt: Cursorzoom ohne automatische Kamerafahrt
     3. Maus, Stift, Touch, Zeigerverlust und unterbrechbare Bedienung
   Ereignisse (addEventListener): start, end, change (Kamera bewegt), input (Nutzereingabe).
   Zoom per Mausrad und Pinch rechnet product-stage.js (onZoom, dolly).
   ===================================================================== */
// Aufgerufen von: app/buehne/product-stage.js (createProductControls). Eigene Steuerung statt OrbitControls von three.js.
import { dampedStep } from './camera-framing.js';

// Rückgabe: api (unten); Einstellungen sind Felder von api und werden von product-stage.js nach dem Anlegen überschrieben.
export function createProductControls(THREE, camera, element) {
  const listeners = new Map(), pointers = new Map();
  // Gedämpfte Eingabeachsen: 0 Drehen waagrecht, 1 Drehen senkrecht, 2/3 Verschieben x/y (in Pixeln)
  const axes = Array.from({ length: 4 }, () => ({ value: 0, velocity: 0, goal: 0 }));
  const pivot = new THREE.Vector3(), target = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), q = new THREE.Quaternion();
  let moved = false, touchMode = null;
  const emit = type => { for (const fn of listeners.get(type) || []) fn({ type }); };
  const orient = () => { camera.lookAt(target); camera.updateMatrixWorld(); };
  const clearMotion = () => { for (const a of axes) a.value = a.velocity = a.goal = 0; };
  const api = {
    /* Standardwerte (product-stage.js setzt eigene: minDistance 0,08, maxDistance 40 …):
       autoRotateSpeed 0,5 → 0,5 × π/30 rad/s = 3°/s. rotateSpeed 0,55: Bühnenhöhe ziehen = 0,55 × 360°. panSpeed 0,8: Verschieben je Pixel
       im Verhältnis zur Bildebene. zoomSpeed 0,9: Faktor für Rad und Pinch. minDistance/maxDistance in m. Polwinkel in rad (0,025 ≈ 1,4°).
       touchScroll: senkrechtes Wischen auf dem Handy scrollt die Seite statt zu drehen. */
    target, pivot, enabled: true, enableZoom: true, enablePan: true, autoRotate: false, autoRotateSpeed: .5,
    rotateSpeed: .55, panSpeed: .8, touchScroll: true, zoomSpeed: .9, minDistance: .06, maxDistance: 40,
    minPolarAngle: .025, maxPolarAngle: Math.PI - .025,
    get dragged() { return moved; },
    get interacting() { return pointers.size > 0 || axes.some(a => Math.abs(a.goal - a.value) > 1e-6 || Math.abs(a.velocity) > 1e-5); },
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    orient,
    sync() { clearMotion(); pivot.copy(target); orient(); },
    setPivot(point) { pivot.copy(point); },
    shift(delta) { camera.position.add(delta); target.add(delta); pivot.add(delta); orient(); },
    rotateBy(yaw, pitch) { axes[0].goal += yaw; axes[1].goal += pitch; emit('input'); },
    panBy(x, y) { axes[2].goal += x; axes[3].goal += y; emit('input'); },
    userInput() { emit('input'); },
    stopMotion: clearMotion,
    // Zoom um den Punkt focus: factor < 1 = näher. Rückgabe: tatsächliches Verhältnis neu/alt (1 = nichts geändert).
    dolly(factor, focus = pivot) {
      const distance = camera.position.distanceTo(focus);
      let next = distance * factor;
      // Weiches Ende statt harter Anschlag: im letzten Drittel vor der Höchstweite läuft das Herauszoomen
      // quadratisch aus – die Kamera kommt sanft zum Stehen, das Produkt bleibt im Bild. Steht die Kamera
      // (z. B. nach einer festen Ansicht) schon weiter weg, springt sie nie nach innen.
      // Ab 62 % der Höchstweite bremst das Herauszoomen quadratisch ab
      const soft = api.maxDistance * .62;
      if (factor > 1 && distance > soft) { const k = Math.max(0, (api.maxDistance - distance) / (api.maxDistance - soft)); next = distance + (next - distance) * k * k; }
      next = Math.max(api.minDistance, Math.min(Math.max(api.maxDistance, distance), next));
      const ratio = next / Math.max(1e-8, distance);
      // Kamera und Blickpunkt skalieren um denselben Weltpunkt. Sein Bildpunkt
      // bleibt exakt unter dem Cursor; der Drehpunkt wechselt ohne sichtbaren Sprung.
      pivot.copy(focus);
      camera.position.sub(focus).multiplyScalar(ratio).add(focus);
      target.sub(focus).multiplyScalar(ratio).add(focus);
      orient(); emit('change'); return ratio;
    },
    // Einmal je Bild aufrufen (seconds = Bildzeit). Rückgabe true, wenn sich die Kamera bewegt hat.
    update(seconds = 1 / 60, immediate = false) {
      if (!api.enabled) { orient(); return false; }
      const ds = axes.map(a => {
        const prev = a.value;
        // Steifigkeit 65 (camera-framing.js): Eingaben folgen in wenigen Hundertstelsekunden; kleiner = weicher, mehr Nachlauf
        const step = dampedStep(a.value, a.velocity, a.goal, Math.max(0, seconds), 65);
        a.value = step.position; a.velocity = step.velocity;
        if (immediate || (Math.abs(a.goal - a.value) < 1e-7 && Math.abs(a.velocity) < 1e-5)) { a.value = a.goal; a.velocity = 0; }
        return a.value - prev;
      });
      if (api.autoRotate && !pointers.size) ds[0] -= seconds * api.autoRotateSpeed * Math.PI / 30;
      if (!ds.some(d => Math.abs(d) > 1e-10)) { orient(); return false; }
      if (ds[0]) {
        q.setFromAxisAngle(up, ds[0]);
        camera.position.sub(pivot).applyQuaternion(q).add(pivot);
        target.sub(pivot).applyQuaternion(q).add(pivot);
      }
      if (ds[1]) {
        orient(); right.setFromMatrixColumn(camera.matrixWorld, 0);
        const dir = camera.position.clone().sub(target).normalize();
        const phi = Math.acos(Math.max(-1, Math.min(1, dir.y)));
        const angle = Math.max(api.minPolarAngle, Math.min(api.maxPolarAngle, phi + ds[1])) - phi;
        q.setFromAxisAngle(right, angle);
        camera.position.sub(pivot).applyQuaternion(q).add(pivot);
        target.sub(pivot).applyQuaternion(q).add(pivot);
      }
      if (api.enablePan && (ds[2] || ds[3])) {
        orient();
        const scale = 2 * camera.position.distanceTo(pivot) * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, element.clientHeight);
        const shift = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(-ds[2] * scale * api.panSpeed);
        shift.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), ds[3] * scale * api.panSpeed);
        camera.position.add(shift); target.add(shift); pivot.add(shift);
      }
      orient(); emit('change'); return true;
    },
    cancelInteraction() {
      const ids = [...pointers.keys()]; pointers.clear(); clearMotion(); touchMode = null;
      for (const id of ids) try { element.releasePointerCapture(id); } catch (_) {}
      if (ids.length) emit('end');
    },
    onZoom: null,
  };
  // Senkrechtes Wischen bleibt beim Browser (Seite scrollen), alles andere übernimmt die Bühne
  element.style.touchAction = 'pan-y';
  // Zeigerdaten merken; Verschieben mit rechter Taste, Shift, Strg oder Cmd
  function point(e) { return { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, type: e.pointerType, button: e.button, pan: e.button === 2 || e.shiftKey || e.ctrlKey || e.metaKey }; }
  // Mitte und Abstand zweier Finger (Pinch)
  function pair() { const [a, b] = [...pointers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }; }
  element.addEventListener('pointerdown', e => {
    if (!api.enabled || (e.pointerType !== 'touch' && ![0, 1, 2].includes(e.button))) return;
    if (!pointers.size) { clearMotion(); moved = false; touchMode = null; }
    if (pointers.size === 1 && e.pointerType === 'touch') clearMotion();
    pointers.set(e.pointerId, point(e));
    try { element.setPointerCapture(e.pointerId); } catch (_) {}
    emit('start');
  });
  element.addEventListener('pointermove', e => {
    const prev = pointers.get(e.pointerId); if (!prev || !api.enabled) return;
    const before = pointers.size > 1 ? pair() : null;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    prev.x = e.clientX; prev.y = e.clientY;
    // Ab 4 px Bewegung gilt es als Ziehen (kein Klick); auf Touch entscheidet die Richtung erst ab 5 px
    if (Math.hypot(prev.x - prev.startX, prev.y - prev.startY) > 4) moved = true;
    if (before) {
      touchMode = 'pinch'; const after = pair();
      api.onZoom?.(Math.log(before.distance / after.distance), after.x, after.y);
      api.panBy(after.x - before.x, after.y - before.y);
    } else {
      if (prev.type === 'touch' && !touchMode) {
        if (Math.hypot(prev.x - prev.startX, prev.y - prev.startY) < 5) return;
        // Senkrechtes Wischen scrollt die Seite nur, solange die Bühne in der Seite liegt (touchScroll)
        touchMode = api.touchScroll && Math.abs(prev.y - prev.startY) >= Math.abs(prev.x - prev.startX) ? 'scroll' : 'rotate';
      }
      if (touchMode === 'scroll') return;
      const sensitivity = 2 * Math.PI / Math.max(1, element.clientHeight) * api.rotateSpeed;
      if (prev.pan) api.panBy(dx, dy); else api.rotateBy(-dx * sensitivity, -dy * sensitivity);
    }
    e.preventDefault();
  });
  // Zeiger loslassen; ohne Zeiger endet die Geste
  function end(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    try { element.releasePointerCapture(e.pointerId); } catch (_) {}
    if (pointers.size < 2) touchMode = null;
    if (!pointers.size) emit('end');
  }
  element.addEventListener('pointerup', end);
  element.addEventListener('pointercancel', e => { end(e); clearMotion(); });
  element.addEventListener('lostpointercapture', e => { if (pointers.has(e.pointerId)) { pointers.delete(e.pointerId); clearMotion(); emit('end'); } });
  element.addEventListener('contextmenu', e => e.preventDefault());
  // Ein Ziehen endet nie als Tür-Klick, auch wenn der Zeiger wieder am Start endet.
  element.addEventListener('click', e => { if (moved) e.stopImmediatePropagation(); }, true);
  return api;
}
