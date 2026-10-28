/* =====================================================================
   Konfigurations-Studio – 3D-Bedienung
   ---------------------------------------------------------------------
   Inhalt
     1. createStudioViewport(host, hooks): Bühne (stage.js) mit Studio-Modell im Editor-Modus
     2. Auswahl und Hover: Rahmen um das Bauteil (alle Exemplare eines Rasters), Maßangabe, Griffe an den sechs Seiten
     3. Ziehen am Bauteil = verschieben, Ziehen an einem Griff = Größe ändern; jeweils mit Einrasten an Flächen
        anderer Bauteile (Hilfslinie + Text), sonst Raster in mm. Umschalt = nur eine Achse, Alt = ohne Einrasten
        bzw. bei Größen nur dieses Bauteil ändern
     4. Vorschlag statt Direktänderung: proposeMove / proposeSize liefern neue Angaben je Achse (mit Bezügen),
        die der Editor als Vorschau zeigt und beim Loslassen als ein Schritt übernimmt (Rückgängig möglich)
     5. Drag & Drop aus der Bibliothek: Ablagestelle (Bauteil, Fläche) per Strahl; Geisterbild der Einrast-Vorschau
     6. Ansichten, Bewegungen öffnen/schließen, Bild der Ansicht

   Regeln beim Verschieben (die Beziehung bleibt erhalten, wo es geht):
     • Seite mit Bezug („tuer.max - 40“) → Abstand ändert sich, Bezug bleibt („tuer.max - 55“)
     • Seite aus einer Größe („breite“) → die Größe ändert sich (alles, was daran hängt, folgt)
     • links UND rechts eingerastet → Achse gesperrt (Größe und Lage folgen den Nachbarn)
   ===================================================================== */
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Stage, disposeOwned } from '../stage.js';
import { buildStudio } from '../builders/studio.js';
import { AXES, axisMode, parseRef, refExpr, exprRefs, isRelation, snapTargets, paramForDrag, sideName, fmt } from '/shared/studio-model.js';

const MM = v => v / 1000;
const BRAND = '#009FE3', HOVER = '#72CDF4', LOCK = '#F0C16B';
const SNAP_PX = 10;

/** Angabe um delta verschieben – Bezug bleibt, nur der Abstand ändert sich */
export function shiftExpr(src, delta) {
  if (typeof src === 'number' || /^\s*-?\d+(\.\d+)?\s*$/.test(String(src))) return fmt(Number(src) + delta);
  const r = parseRef(src);
  if (r) return refExpr(r.axis ? `${r.part}.${r.axis}` : r.part, r.side, r.offset + delta);
  const m = /^(.*?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*$/.exec(String(src));
  if (m && m[1] && !/[*/]\s*$/.test(m[1])) { const n = (m[2] === '-' ? -1 : 1) * Number(m[3]) + delta; return Math.abs(n) < 1e-9 ? m[1] : `${m[1]} ${n < 0 ? '-' : '+'} ${fmt(Math.abs(n))}`; }
  return Math.abs(delta) < 1e-9 ? String(src) : `${src} ${delta < 0 ? '-' : '+'} ${fmt(Math.abs(delta))}`;
}
/** Hängt eine Angabe nur von Größen ab (nicht von Bauteilen)? Dann ändert Ziehen die Größe. */
export function paramOnly(src) {
  try { const r = exprRefs(src); return r.ids.length > 0 && r.ids.every(n => !n.includes('.')); } catch { return false; }
}
const has = (spec, k) => spec && spec[k] !== undefined && spec[k] !== null && spec[k] !== '';
/** Achse gesperrt (beide Seiten über Bezüge/Größen festgelegt) bzw. durch ein Raster bestimmt */
export function axisLock(part, axis) {
  if (part.repeat && part.repeat.axis === axis) return 'raster';
  const spec = part[axis]; const mode = axisMode(spec);
  if (!mode || mode.includes('size')) return '';
  const fixed = ['min', 'max', 'center'].filter(k => has(spec, k) && (isRelation(spec[k]) || paramOnly(spec[k])));
  if (fixed.length < 2) return '';
  return fixed.some(k => isRelation(spec[k])) ? 'beide' : 'groessen';
}

/* ---------------------------------------------------------------------
   4. Vorschläge
   --------------------------------------------------------------------- */
/**
 * Verschieben auf einer Achse um delta (mm). snap = { key: 'min'|'max'|'center', expr } wenn eingerastet.
 * @returns {{ spec?: any, param?: { id: string, value: number, merkmal: string }, locked?: string }}
 */
export function proposeMove(model, ctx, part, axis, box, delta, snap) {
  const lock = axisLock(part, axis); if (lock) return { locked: lock };
  const spec = part[axis], mode = axisMode(spec), k = AXES.indexOf(axis);
  if (!mode) return {};
  if (mode === 'min+max' || mode === 'min+center' || mode === 'max+center') {
    // beide Seiten fest (Zahlen oder ein Bezug): alles gemeinsam verschieben
    const out = {}; for (const key of ['min', 'max', 'center']) if (has(spec, key)) out[key] = shiftExpr(spec[key], delta);
    if (snap) { const size = box.max[k] - box.min[k]; return { spec: { [snap.key]: snap.expr, size: fmt(size) } }; }
    return { spec: out };
  }
  const pos = ['min', 'max', 'center'].find(key => has(spec, key));
  if (snap) return { spec: { [snap.key]: snap.expr, size: spec.size } };
  if (paramOnly(spec[pos])) {
    const at = pos === 'min' ? box.min[k] : pos === 'max' ? box.max[k] : (box.min[k] + box.max[k]) / 2;
    const p = paramForDrag(model, ctx, part.id, axis, pos, at + delta);
    if (p) return { param: { id: p.param, value: p.value, merkmal: p.merkmal } };
  }
  return { spec: { [pos]: shiftExpr(spec[pos], delta), size: spec.size } };
}
/**
 * Eine Seite (min/max) auf eine neue Lage ziehen. alt = nur dieses Bauteil (Größen nicht verändern).
 * @returns {{ spec?: any, param?: { id: string, value: number, merkmal: string }, locked?: string }}
 */
export function proposeSize(model, ctx, part, axis, side, box, target, snap, alt = false) {
  if (part.repeat && part.repeat.axis === axis && part.repeat.mode !== 'abstand') return { locked: 'raster' };
  const spec = part[axis], k = AXES.indexOf(axis), opp = side === 'min' ? 'max' : 'min';
  const oppValue = side === 'min' ? box.max[k] : box.min[k], now = side === 'min' ? box.min[k] : box.max[k];
  const delta = target - now;
  let expr;
  if (snap) expr = snap.expr;
  else if (has(spec, side) && paramOnly(spec[side]) && !alt) {
    const p = paramForDrag(model, ctx, part.id, axis, side, target);
    if (p) return { param: { id: p.param, value: p.value, merkmal: p.merkmal } };
    expr = fmt(target);
  } else if (has(spec, side)) expr = shiftExpr(spec[side], delta);
  else expr = fmt(target);
  if (has(spec, side) && has(spec, opp)) return { spec: { ...spec, [side]: expr } };
  if (has(spec, opp)) return { spec: { [opp]: spec[opp], [side]: expr } };
  if (has(spec, 'center') && !snap) return { spec: { center: spec.center, size: fmt(Math.max(1, 2 * Math.abs(target - (box.min[k] + box.max[k]) / 2))) } };
  // Gegenseite war abgeleitet: an ihrer Stelle festhalten
  return { spec: { [opp]: fmt(oppValue), [side]: expr } };
}

/* ---------------------------------------------------------------------
   1. Bühne
   --------------------------------------------------------------------- */
/**
 * @param {HTMLElement} host
 * @param {{ model: () => any, def: () => any, ctx: () => any, solved: () => any, snap: () => boolean, grid: () => number, tool: () => string,
 *   onSelect: (sel: any) => void, onPreview: (p: any) => void, onCommit: (p: any) => void, onCancel: () => void, onDrop: (entryId: string, hit: any) => void,
 *   ghost: (entryId: string, hit: any) => any }} hooks
 */
export function createStudioViewport(host, hooks) {
  const stage = new Stage(host, { quality: 'standard' });
  stage.controls.enableZoom = true;
  stage.controls.maxPolarAngle = Math.PI * 0.62;
  const scene = stage.scene, canvas = stage.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const overlay = new THREE.Group(); overlay.renderOrder = 20; scene.add(overlay);
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const lineMat = c => new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: .95 });
  const selLines = [], hoverBox = new THREE.LineSegments(edges, lineMat(HOVER)); hoverBox.visible = false; hoverBox.renderOrder = 21; overlay.add(hoverBox);
  const handleMat = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false }), handleMatLock = new THREE.MeshBasicMaterial({ color: LOCK, depthTest: false });
  const selMat = lineMat(BRAND), selMatOther = lineMat(HOVER);
  const handleGeo = new THREE.BoxGeometry(1, 1, 1), handles = [];
  for (const axis of AXES) for (const side of ['min', 'max']) {
    const h = new THREE.Mesh(handleGeo, handleMat); h.renderOrder = 30; h.visible = false; h.userData.handle = { axis, side };
    const rim = new THREE.LineSegments(edges, lineMat(BRAND)); rim.renderOrder = 31; h.add(rim);
    overlay.add(h); handles.push(h);
  }
  const guideMat = new THREE.LineDashedMaterial({ color: BRAND, dashSize: .02, gapSize: .012, depthTest: false, transparent: true });
  const guide = new THREE.Line(new THREE.BufferGeometry(), guideMat); guide.visible = false; guide.renderOrder = 25; overlay.add(guide);
  const ghostMat = new THREE.MeshBasicMaterial({ color: BRAND, transparent: true, opacity: .28, depthWrite: false });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostMat); ghost.visible = false; ghost.renderOrder = 22; overlay.add(ghost);
  const ghostEdge = new THREE.LineSegments(edges, lineMat(BRAND)); ghost.add(ghostEdge);
  const dimEl = document.createElement('div'); dimEl.className = 'stv-dim'; const dimObj = new CSS2DObject(dimEl); dimObj.visible = false; overlay.add(dimObj);
  const tip = document.createElement('div'); tip.className = 'stv-tip'; tip.hidden = true; host.append(tip);
  let model = null, sel = null, hover = null, drag = null, first = true;

  /* Modell zeigen. light = während des Ziehens: ohne Neuberechnung der Kamera/Schatten-Grenzen */
  function show(group, { light = false } = {}) {
    if (light && stage.model) {
      const prev = new Map(Object.entries(stage.anims || {}).map(([id, a]) => [id, a.value || 0]));
      scene.remove(stage.model); disposeOwned(stage.model);
      stage.model = group; scene.add(group); stage.anims = group.userData.anims || {};
      for (const [id, a] of Object.entries(stage.anims)) { a.value = prev.get(id) ?? 0; a.set(a.value); }
      stage.cs.dirty = true; stage.invalidate();
    } else { stage.setModel(group, { keepView: !first }); first = false; }
    model = group; paintSelection(); stage.invalidate();
  }
  function render({ light = false, overrides = {}, values, solved, showHidden = false } = {}) {
    show(buildStudio(hooks.def(), values, { editor: true, overrides, solved, showHidden }), { light });
  }

  /* 2. Auswahl */
  const boxOf = (id, n) => { const s = hooks.solved(); const it = s?.items.find(i => i.id === id && i.n === (n ?? 0)); return it ? { min: it.min, max: it.max } : s?.boxes.get(id); };
  const animOffset = (id, n) => {
    // Geöffnete Türen: Rahmen folgt dem Bauteil – Weltlage aus dem Netz lesen
    let found = null; model?.traverse(o => { if (!found && o.isMesh && o.userData.studio?.id === id && o.userData.studio.n === (n ?? 0)) found = o; });
    return found;
  };
  function placeBox(obj, b, grow = 0) {
    const s = [0, 1, 2].map(k => Math.max(.5, b.max[k] - b.min[k]) + grow), c = [0, 1, 2].map(k => (b.min[k] + b.max[k]) / 2);
    obj.position.set(MM(c[0]), MM(c[1]), MM(c[2])); obj.scale.set(MM(s[0]), MM(s[1]), MM(s[2])); obj.rotation.set(0, 0, 0);
  }
  function worldBox(id, n) {
    const mesh = animOffset(id, n); if (!mesh) return boxOf(id, n);
    const b = new THREE.Box3().setFromObject(mesh.parent || mesh); if (b.isEmpty()) return boxOf(id, n);
    // geöffnete Teile: tatsächliche Lage; geschlossene: exakte Maße aus dem Rechenwerk
    const exact = boxOf(id, n), moved = exact && Math.abs(b.min.z * 1000 - exact.min[2]) > 2;
    return moved ? { min: b.min.toArray().map(v => v * 1000), max: b.max.toArray().map(v => v * 1000) } : exact;
  }
  function paintSelection() {
    for (const l of selLines) { overlay.remove(l); } selLines.length = 0;
    const s = hooks.solved();
    if (!sel || !s) { handles.forEach(h => { h.visible = false; }); dimObj.visible = false; stage.invalidate(); return; }
    const items = s.items.filter(i => i.id === sel.id);
    for (const it of items) {
      const l = new THREE.LineSegments(edges, it.n === (sel.n ?? 0) ? selMat : selMatOther); l.renderOrder = 22; placeBox(l, worldBox(it.id, it.n) || it, 4); overlay.add(l); selLines.push(l);
    }
    const b = worldBox(sel.id, sel.n); const part = hooks.model().parts.find(p => p.id === sel.id);
    if (!b || !part) { handles.forEach(h => { h.visible = false; }); dimObj.visible = false; return; }
    for (const h of handles) {
      const { axis, side } = h.userData.handle, k = AXES.indexOf(axis);
      const locked = !!axisLock(part, axis) && (axisLock(part, axis) === 'raster' || has(part[axis], side) && (isRelation(part[axis][side])));
      h.visible = hooks.tool() === 'size' || hooks.tool() === 'move';
      const c = [0, 1, 2].map(j => (b.min[j] + b.max[j]) / 2); c[k] = side === 'min' ? b.min[k] : b.max[k];
      h.userData.face = c.map(MM); h.userData.k = k; h.userData.sign = side === 'min' ? -1 : 1;
      h.material = locked ? handleMatLock : handleMat;
      h.userData.locked = locked;
    }
    scaleHandles();
    const size = [0, 1, 2].map(k => Math.round((b.max[k] - b.min[k]) * 10) / 10);
    dimEl.textContent = `${part.name || part.id} · ${size.join(' × ')} mm`;
    dimObj.position.set(MM((b.min[0] + b.max[0]) / 2), MM(b.max[1]) + .04, MM((b.min[2] + b.max[2]) / 2)); dimObj.visible = true;
    stage.invalidate();
  }
  /** Griffe in Bildschirmgröße, etwas vor die Fläche gesetzt; Griffe der Blickachse ausblenden (nicht sinnvoll ziehbar) */
  function scaleHandles() {
    const dir = new THREE.Vector3(); stage.camera.getWorldDirection(dir);
    const along = [Math.abs(dir.x), Math.abs(dir.y), Math.abs(dir.z)];
    for (const h of handles) {
      if (!h.userData.face || !sel) continue;
      const f = new THREE.Vector3(...h.userData.face);
      const d = stage.camera.position.distanceTo(f), px = 2 * d * Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2)) / Math.max(1, host.clientHeight);
      const k = h.userData.k; f.setComponent(k, f.getComponent(k) + h.userData.sign * px * 13);
      h.position.copy(f); h.scale.setScalar(px * 11);
      h.visible = along[k] < 0.92;
    }
  }
  stage.controls.addEventListener('change', scaleHandles);
  function setHover(h) {
    hover = h;
    if (!h || (sel && h.id === sel.id && h.n === sel.n)) { hoverBox.visible = false; stage.invalidate(); return; }
    const b = worldBox(h.id, h.n); if (!b) { hoverBox.visible = false; return; }
    placeBox(hoverBox, b, 3); hoverBox.visible = true; stage.invalidate();
  }

  /* Strahl */
  function pointer(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, stage.camera); return r; }
  function pickAt(e, { handlesFirst = true } = {}) {
    pointer(e);
    if (handlesFirst) { const hh = ray.intersectObjects(handles.filter(h => h.visible), false)[0]; if (hh) return { handle: hh.object.userData.handle, locked: hh.object.userData.locked }; }
    if (!model) return null;
    const hit = ray.intersectObject(model, true).find(x => x.object.userData.studio && x.object.visible);
    if (!hit) return null;
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    const k = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)], a = k.indexOf(Math.max(...k)), normal = [0, 0, 0]; normal[a] = Math.sign([n.x, n.y, n.z][a]) || 1;
    return { part: hit.object.userData.studio, point: hit.point.toArray().map(v => v * 1000), normal };
  }
  const mmPerPx = at => { const d = stage.camera.position.distanceTo(new THREE.Vector3(MM(at[0]), MM(at[1]), MM(at[2]))); return 2 * d * Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2)) / Math.max(1, host.clientHeight) * 1000; };

  /* 3. Ziehen */
  function dragPlane(axes, at) {
    // Ebene durch den Griffpunkt; Normale = Blickachse, die am wenigsten in der Bewegung liegt
    const dir = new THREE.Vector3(); stage.camera.getWorldDirection(dir);
    let normal;
    if (axes.length === 1) {
      const a = new THREE.Vector3(...AXES.map(x => (x === axes[0] ? 1 : 0)));
      normal = dir.clone().sub(a.multiplyScalar(dir.dot(a))).normalize();
      if (normal.lengthSq() < 1e-6) normal.set(0, 1, 0);
    } else {
      const free = [0, 1, 2].find(k => !axes.includes(AXES[k]));
      normal = new THREE.Vector3(...[0, 1, 2].map(k => (k === free ? 1 : 0)));
    }
    return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, new THREE.Vector3(MM(at[0]), MM(at[1]), MM(at[2])));
  }
  function planePoint(e, plane) { pointer(e); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p.toArray().map(v => v * 1000) : null; }
  function viewAxes() {
    // Bewegungsebene: die beiden Achsen, die am meisten quer zur Blickrichtung liegen
    const dir = new THREE.Vector3(); stage.camera.getWorldDirection(dir);
    const k = [Math.abs(dir.x), Math.abs(dir.y), Math.abs(dir.z)], view = k.indexOf(Math.max(...k));
    return AXES.filter((_, i) => i !== view);
  }
  function findSnap(part, axis, box, delta, keys, tolMm) {
    if (!hooks.snap()) return null;
    const k = AXES.indexOf(axis), targets = drag.targets[axis] || [];
    let best = null;
    for (const key of keys) {
      const v = key === 'min' ? box.min[k] + delta : key === 'max' ? box.max[k] + delta : (box.min[k] + box.max[k]) / 2 + delta;
      for (const t of targets) { const d = Math.abs(t.v - v); if (d <= tolMm && (!best || d < best.d)) best = { d, key, expr: t.expr, text: t.text, v: t.v, axis }; }
    }
    return best;
  }
  const roundGrid = v => { const g = hooks.grid(); return g > 0 ? Math.round(v / g) * g : v; };
  function showGuide(snaps) {
    const s = hooks.solved(); const b = s?.bounds; if (!snaps.length || !b) { guide.visible = false; return; }
    const sn = snaps[0], k = AXES.indexOf(sn.axis), pts = [];
    const lo = b.min.map(v => v - 60), hi = b.max.map(v => v + 60);
    const a = [0, 1, 2].filter(j => j !== k);
    const p0 = [0, 0, 0], p1 = [0, 0, 0]; p0[k] = p1[k] = sn.v; p0[a[0]] = lo[a[0]]; p1[a[0]] = hi[a[0]]; p0[a[1]] = p1[a[1]] = hi[a[1]];
    pts.push(new THREE.Vector3(...p0.map(MM)), new THREE.Vector3(...p1.map(MM)));
    guide.geometry.dispose(); guide.geometry = new THREE.BufferGeometry().setFromPoints(pts); guide.computeLineDistances(); guide.visible = true;
  }
  function showTip(e, text, kind = '') {
    if (!text) { tip.hidden = true; return; }
    const r = host.getBoundingClientRect(); tip.hidden = false; tip.textContent = text; tip.dataset.kind = kind;
    tip.style.left = `${Math.min(r.width - 20, e.clientX - r.left + 16)}px`; tip.style.top = `${Math.max(8, e.clientY - r.top + 16)}px`;
  }
  function startDrag(e, hit) {
    const part = hooks.model().parts.find(p => p.id === hit.part?.id || p.id === sel?.id); if (!part) return false;
    const n = hit.part?.n ?? sel?.n ?? 0, box = hooks.solved().boxes.get(part.id), inst = boxOf(part.id, n) || box;
    if (!box) return false;
    const targets = Object.fromEntries(AXES.map(a => [a, snapTargets(hooks.model(), hooks.solved(), part.id, a)]));
    if (hit.handle) {
      const { axis, side } = hit.handle, k = AXES.indexOf(axis), at = [0, 1, 2].map(j => (inst.min[j] + inst.max[j]) / 2); at[k] = side === 'min' ? inst.min[k] : inst.max[k];
      drag = { kind: 'size', part, box, n, axis, side, plane: dragPlane([axis], at), start: null, targets, at };
    } else {
      const axes = viewAxes(), at = hit.point;
      drag = { kind: 'move', part, box, n, axes, plane: dragPlane(axes, at), start: null, targets, at };
    }
    drag.start = planePoint(e, drag.plane);
    if (!drag.start) { drag = null; return false; }
    stage.controls.enabled = false; canvas.setPointerCapture(e.pointerId); host.classList.add('stv-dragging');
    return true;
  }
  function moveDrag(e) {
    const p = planePoint(e, drag.plane); if (!p) return;
    const model = hooks.model(), ctx = hooks.ctx(), tol = (e.altKey ? 0 : SNAP_PX) * mmPerPx(drag.at);
    const prop = { partId: drag.part.id, specs: {}, param: null, texts: [], snaps: [] };
    if (drag.kind === 'size') {
      const k = AXES.indexOf(drag.axis), raw = (drag.side === 'min' ? drag.box.min[k] : drag.box.max[k]) + (p[k] - drag.start[k]);
      const snap = findSnap(drag.part, drag.axis, drag.box, raw - (drag.side === 'min' ? drag.box.min[k] : drag.box.max[k]), [drag.side], tol);
      const target = snap ? snap.v : roundGrid(raw);
      const r = proposeSize(model, ctx, drag.part, drag.axis, drag.side, drag.box, target, snap, e.altKey);
      if (r.locked) { showTip(e, r.locked === 'raster' ? 'Diese Seite ergibt sich aus dem Raster.' : 'Diese Seite ist eingerastet – zum Lösen im Bereich „Maße & Lage“ den Bezug entfernen.', 'lock'); return; }
      if (r.spec) prop.specs[drag.axis] = r.spec;
      if (r.param) prop.param = r.param;
      if (snap) prop.snaps.push(snap);
      prop.texts.push(snap ? `rastet ein: ${sideName(drag.axis, drag.side)} an ${snap.text}` : r.param ? `${r.param.merkmal ? 'Merkmal' : 'Größe'} „${r.param.id}“ → ${fmt(r.param.value)}${e.altKey ? '' : ' · Alt: nur dieses Bauteil'}` : `${sideName(drag.axis, drag.side)}: ${fmt(target)} mm`);
    } else {
      let axes = drag.axes;
      const d = Object.fromEntries(axes.map(a => [a, p[AXES.indexOf(a)] - drag.start[AXES.indexOf(a)]]));
      if (e.shiftKey) { const main = axes.reduce((x, y) => (Math.abs(d[x]) >= Math.abs(d[y]) ? x : y)); axes = [main]; }
      for (const a of axes) {
        const k = AXES.indexOf(a);
        if (axisLock(drag.part, a)) { prop.texts.push({ raster: `${a.toUpperCase()}: im Raster`, groessen: `${a.toUpperCase()}: über Größen festgelegt (Seite ziehen ändert die Größe)` }[axisLock(drag.part, a)] || `${a.toUpperCase()}: beidseitig eingerastet`); continue; }
        const snap = findSnap(drag.part, a, drag.box, d[a], ['min', 'max', 'center'], tol);
        const delta = snap ? snap.v - (snap.key === 'min' ? drag.box.min[k] : snap.key === 'max' ? drag.box.max[k] : (drag.box.min[k] + drag.box.max[k]) / 2) : roundGrid(drag.box.min[k] + d[a]) - drag.box.min[k];
        if (Math.abs(delta) < 1e-9 && !snap) continue;
        const r = proposeMove(model, ctx, drag.part, a, drag.box, delta, snap);
        if (r.spec) prop.specs[a] = r.spec;
        if (r.param) prop.param = r.param;
        if (snap) { prop.snaps.push(snap); prop.texts.push(`rastet ein: ${sideName(a, snap.key)} an ${snap.text}`); }
        else if (r.param) prop.texts.push(`${r.param.merkmal ? 'Merkmal' : 'Größe'} „${r.param.id}“ → ${fmt(r.param.value)}`);
      }
    }
    drag.last = prop;
    showGuide(prop.snaps); showTip(e, prop.texts.join(' · '), prop.snaps.length ? 'snap' : '');
    hooks.onPreview(prop);
  }
  function endDrag(e, cancel = false) {
    const d = drag; drag = null;
    stage.controls.enabled = true; host.classList.remove('stv-dragging'); guide.visible = false; tip.hidden = true;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* egal */ }
    if (cancel || !d?.last || (!Object.keys(d.last.specs).length && !d.last.param)) { hooks.onCancel(); return; }
    hooks.onCommit(d.last);
  }

  /* Zeiger: klicken = auswählen, ziehen = verschieben/Größe; leerer Bereich = Kamera drehen */
  let down = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const hit = pickAt(e);
    down = { x: e.clientX, y: e.clientY, hit, started: false, id: e.pointerId };
    if (hit && (hit.handle || (sel && hit.part && hit.part.id === sel.id))) { stage.controls.enabled = false; }
  });
  canvas.addEventListener('pointermove', e => {
    if (drag) { moveDrag(e); return; }
    if (down && !down.started && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4 && down.hit && (down.hit.handle || (sel && down.hit.part?.id === sel.id))) {
      if (down.hit.handle?.locked !== undefined && down.hit.locked) { showTip(e, 'Diese Seite ist eingerastet – zum Lösen den Bezug im Bereich „Maße & Lage“ entfernen.', 'lock'); return; }
      down.started = startDrag(e, down.hit);
      if (drag) moveDrag(e);
      return;
    }
    if (down) return;
    const h = pickAt(e, { handlesFirst: false });
    setHover(h?.part || null);
    const ph = pickAt(e);
    canvas.style.cursor = ph?.handle ? (ph.locked ? 'not-allowed' : 'ew-resize') : h?.part ? (sel && h.part.id === sel.id ? 'move' : 'pointer') : '';
    if (h?.part && !(sel && h.part.id === sel.id)) { const p = hooks.model().parts.find(x => x.id === h.part.id); showTip(e, p ? p.name || p.id : ''); } else tip.hidden = true;
  });
  canvas.addEventListener('pointerup', e => {
    if (drag) { endDrag(e); down = null; return; }
    stage.controls.enabled = true;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 4) {
      const hit = down.hit;
      if (hit?.part) hooks.onSelect({ id: hit.part.id, n: hit.part.n });
      else if (!hit?.handle) hooks.onSelect(null);
    }
    down = null;
  });
  canvas.addEventListener('pointerleave', () => { if (!drag) { setHover(null); tip.hidden = true; } });
  const onKey = e => { if (e.key === 'Escape' && drag) endDrag(e, true); };
  window.addEventListener('keydown', onKey);

  /* 5. Drag & Drop aus der Bibliothek */
  function dropHit(e) {
    const h = pickAt(e, { handlesFirst: false });
    if (h?.part) return { point: h.point, normal: h.normal, partId: h.part.id };
    pointer(e); const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return { point: p.toArray().map(v => v * 1000), normal: [0, 1, 0], partId: null };
    return null;
  }
  host.addEventListener('dragover', e => {
    if (!e.dataTransfer?.types.includes('application/x-studio-teil')) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
    const id = host.dataset.dragEntry || ''; const hit = dropHit(e);
    const b = hit && id ? hooks.ghost(id, hit) : null;
    if (b) { placeBox(ghost, b); ghost.visible = true; showTip(e, b.text || ''); } else { ghost.visible = false; tip.hidden = true; }
    stage.invalidate();
  });
  host.addEventListener('dragleave', e => { if (!host.contains(/** @type {Node} */ (e.relatedTarget))) { ghost.visible = false; tip.hidden = true; stage.invalidate(); } });
  host.addEventListener('drop', e => {
    const id = e.dataTransfer?.getData('application/x-studio-teil'); ghost.visible = false; tip.hidden = true;
    if (!id) return; e.preventDefault();
    const hit = dropHit(e); if (hit) hooks.onDrop(id, hit);
  });

  /* Ohne Studio-Modell: Bühne leeren (ohne Kamerawechsel) */
  function clear() {
    if (stage.model) { scene.remove(stage.model); disposeOwned(stage.model); stage.model = null; stage.anims = {}; }
    model = null; sel = null; paintSelection(); stage.invalidate();
  }

  /* 6. Ansichten, Bewegungen */
  return {
    stage, render, show, clear,
    select(s) { sel = s; paintSelection(); },
    refreshSelection: paintSelection,
    setView(id) { stage.setView(id); },
    focus(id, n) { const b = boxOf(id, n); if (!b) return; const c = new THREE.Vector3(...b.min.map((v, k) => MM((v + b.max[k]) / 2))); const dir = stage.camera.position.clone().sub(stage.controls.target).normalize(); const size = Math.max(...b.max.map((v, k) => v - b.min[k])); stage.flyTo(c.clone().add(dir.multiplyScalar(Math.max(.6, MM(size) * 2.6))), c, 500); },
    toggleAnims() { const list = Object.keys(stage.anims || {}); const open = list.some(id => (stage.anims[id].target ?? stage.anims[id].value ?? 0) < .5); for (const id of list) stage.animate(id, open ? 1 : 0); setTimeout(paintSelection, 950); return open; },
    hasAnims: () => Object.keys(stage.anims || {}).length > 0,
    snapshot: () => stage.snapshot({ width: 1200, height: 900, type: 'image/png' }),
    get dragging() { return !!drag; },
    dispose() { window.removeEventListener('keydown', onKey); stage.dispose(); },
  };
}
