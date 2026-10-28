/* =====================================================================
   Mitarbeiterbereich – Produkt-Assistent: Ziehen im 3D-Fenster (Modus „Ziehen“)
   ---------------------------------------------------------------------
   Inhalt
     1. Schritt „Grundprodukt“: Dehnbereiche als blaues Band; die gelben Griffe an den Rändern ziehen
        (rastet an Bauteilflächen ein) → Bereich „von–bis“ wird übernommen
     2. Schritt „Einbauten“: Einbau anklicken (Formular springt hin), hoch/runter ziehen (rastet im
        Lochraster ein) oder in ein anderes Fach ziehen; Griffe oben/rechts ändern Höhe bzw. Breite
     3. Pfeil-Griffe am Produkt: Breite/Höhe der Testauswahl ziehen – springt auf die Werte des Merkmals
     4. Zeiger, Strahl, Ebenen; Kamera dreht nur, wenn kein Griff/Einbau getroffen wurde
   Alle Änderungen landen in denselben Feldern wie im Formular (nichts Verstecktes) und gelten erst
   nach „Als Entwurf speichern“.
   Maße: Modellrahmen = gebautes Grundmodell (Meter); Anzeige und Speicherung in mm.
   ===================================================================== */
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const YELLOW = '#ffcc00', BLUE = '#009FE3';
const AXIS = { x: 0, y: 1, z: 2 };

/**
 * @param {{ THREE: any, stage: any, host: HTMLElement, E: any, step: string,
 *   setZone: (i: number, a: number, b: number) => void, commit: () => void, testValue: (charId: string, value: any) => void, openInsert: (i: number) => void }} ctx
 */
export function createDragEditor(ctx) {
  const { THREE, stage, host, E } = ctx;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let overlay = null, root = null, drag = null, selected = E.dragSelected || null;
  const handles = [];   // { mesh, kind, … }

  /* ---------- Hilfen ---------- */
  const mm = v => v * 1000, m = v => v / 1000;
  const toLocal = p => root.worldToLocal(p.clone()).multiplyScalar(1000).toArray();   // Weltpunkt → [x, y, z] in mm im Modellrahmen
  const fmt = v => Math.round(v).toLocaleString('de-DE');
  function label(text) { const el = document.createElement('div'); el.className = 'drag-label'; el.textContent = text; const o = new CSS2DObject(el); o.userData.el = el; return o; }
  function sphere(r, color = YELLOW) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 })); s.renderOrder = 999; return s; }
  function arrow(r, dir) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.4, 18), new THREE.MeshBasicMaterial({ color: YELLOW, depthTest: false })); c.renderOrder = 999; c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); return c; }
  const isOverlay = o => { for (let p = o; p && p !== root; p = p.parent) if (p.userData.dragOverlay) return true; return false; };
  const boundsOf = () => { const b = new THREE.Box3(); root.updateMatrixWorld(true); root.traverseVisible(o => { if (o.isMesh && !isOverlay(o)) b.union(new THREE.Box3().setFromObject(o)); }); return b; };
  const model = () => E.def.model;

  /* ---------- Aufbau der Griffe nach jedem neuen Modell ---------- */
  function refresh(newRoot) {
    root = newRoot || stage.model; clear();
    if (!root) return;
    // Griffe hängen am Modell (die Bühne zeichnet nur ihr Modell); Gegenverschiebung → Kinder in Weltkoordinaten
    root.updateMatrixWorld(true);
    overlay = new THREE.Group(); overlay.userData.dragOverlay = true; overlay.matrixAutoUpdate = false; overlay.matrix.copy(root.matrixWorld).invert(); root.add(overlay); overlay.updateMatrixWorld(true);
    const box = boundsOf(), size = box.getSize(new THREE.Vector3()), r = Math.max(size.x, size.y, size.z) * 0.016;
    if (ctx.step === 'darstellung') zoneHandles(box, r); else insertHandles(box, r);
    sizeHandles(box, r);
    stage.invalidate();
  }
  /** Objekte im Modellrahmen (Bänder, Griffe der Dehnbereiche) – werden mit dem Modell entfernt */
  const rootItems = [];
  function addToRoot(...items) { for (const o of items) { o.userData.dragOverlay = true; root.add(o); rootItems.push(o); } }
  function clear() {
    for (const o of rootItems.splice(0)) { o.parent?.remove(o); o.userData.el?.remove(); o.geometry?.dispose(); o.material?.dispose?.(); }
    if (overlay) { overlay.traverse(o => { o.userData.el?.remove(); o.geometry?.dispose(); o.material?.dispose?.(); }); overlay.parent?.remove(overlay); }
    overlay = null; handles.length = 0;
  }

  /* 1. Dehnbereiche (im Ausgangszustand des CAD; gleicher Rahmen wie die Vermessung E.base, in mm) */
  function zoneHandles(box, r) {
    const B = E.base?.bounds; if (!B) return;
    (model().stretch || []).forEach((z, i) => {
      const k = AXIS[z.axis], lo = B.min.map(m), hi = B.max.map(m);
      lo[k] = m(z.zone[0]); hi[k] = m(z.zone[1]);
      const pad = (j) => j === k ? 0 : m(8);
      const band = new THREE.Mesh(new THREE.BoxGeometry(...[0, 1, 2].map(j => Math.max(0.002, hi[j] - lo[j] + 2 * pad(j)))), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.16, depthWrite: false }));
      band.position.set(...[0, 1, 2].map(j => (lo[j] + hi[j]) / 2)); band.renderOrder = 998;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(band.geometry), new THREE.LineBasicMaterial({ color: BLUE, depthTest: false }));
      edges.position.copy(band.position); edges.renderOrder = 998;
      addToRoot(band, edges);
      for (const side of [0, 1]) {
        const h = sphere(r), p = [hi[0], hi[1] + r * 2, hi[2]];
        if (k === 1) { p[0] = hi[0] + r * 2; p[1] = side ? hi[1] : lo[1]; } else p[k] = side ? hi[k] : lo[k];
        h.position.set(...p);
        const l = label(`${z.label || z.axis}: ${side ? 'bis' : 'von'} ${fmt(z.zone[side] - B.min[k])} mm`); l.position.copy(h.position); l.position.y += r * 2.4;
        addToRoot(h, l);
        handles.push({ mesh: h, kind: 'zone', i, side, k, label: l });
      }
    });
  }
  /* 2. Einbauten: anklickbar, verschiebbar; ausgewählter Einbau bekommt Größen-Griffe */
  function insertHandles(box, r) {
    const holder = root.getObjectByName('Einbauten'); if (!holder) return;
    for (const o of holder.children) handles.push({ mesh: o, kind: 'insert', id: o.userData.insert?.id, zone: o.userData.insert?.zone, k: o.userData.insert?.k ?? 0 });
    const sel = selected && holder.children.find(o => o.userData.insert?.id === selected.id && o.userData.insert?.zone === selected.zone && (o.userData.insert?.k ?? 0) === selected.k);
    if (!sel) return;
    const b = new THREE.Box3().setFromObject(sel), helper = new THREE.Box3Helper(b, new THREE.Color(YELLOW)); helper.userData.dragOverlay = true; helper.renderOrder = 999; overlay.add(helper);
    const top = sphere(r * 0.8); top.position.set((b.min.x + b.max.x) / 2, b.max.y + r, b.max.z); overlay.add(top);
    const right = sphere(r * 0.8); right.position.set(b.max.x + r, (b.min.y + b.max.y) / 2, b.max.z); overlay.add(right);
    handles.push({ mesh: top, kind: 'insertHeight', id: selected.id }, { mesh: right, kind: 'insertWidth', id: selected.id });
  }
  /* 3. Breite/Höhe der Testauswahl ziehen (nur Achsen mit verknüpftem Merkmal; im Schritt „Einbauten“) */
  function sizeHandles(box, r) {
    if (ctx.step !== 'einbauten') return;
    const seen = new Set();
    for (const z of model().stretch || []) {
      if (seen.has(z.axis) || z.axis === 'z' || /sockel/i.test(z.label || '')) continue; seen.add(z.axis);
      const c = (E.def.characteristics || []).find(x => x.id === z.merkmal); if (!c) continue;
      const dir = z.axis === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const a = arrow(r * 1.5, dir), center = box.getCenter(new THREE.Vector3());
      if (z.axis === 'x') a.position.set(box.max.x + r * 3, center.y, box.max.z); else a.position.set(center.x, box.max.y + r * 3, box.max.z);
      overlay.add(a);
      const l = label(`↔ ${c.name || c.id} ziehen`); l.position.copy(a.position); l.position.y += r * 4; overlay.add(l);
      handles.push({ mesh: a, kind: 'size', axis: z.axis, zone: z, char: c, label: l });
    }
  }

  /* ---------- Zeiger ---------- */
  function hit(e) {
    const rect = stage.renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, stage.camera);
    const grips = handles.filter(h => h.kind !== 'insert');
    const g = ray.intersectObjects(grips.map(h => h.mesh), false)[0];
    if (g) return grips.find(h => h.mesh === g.object);
    const items = handles.filter(h => h.kind === 'insert');
    const i = ray.intersectObjects(items.map(h => h.mesh), true)[0];
    if (i) return items.find(h => { let o = i.object; while (o && o !== h.mesh) o = o.parent; return o === h.mesh; });
    return null;
  }
  /** Ebene durch den Punkt, die die Zugrichtung enthält und möglichst zur Kamera zeigt */
  function planeFor(point, axisVec) {
    const view = stage.camera.getWorldDirection(new THREE.Vector3());
    let n = view.clone().sub(axisVec.clone().multiplyScalar(view.dot(axisVec)));
    if (n.lengthSq() < 1e-6) n = new THREE.Vector3(0, 0, 1);
    return new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize(), point);
  }
  const pointOn = plane => { const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null; };

  function down(e) {
    if (e.button !== 0 || !root) return;
    const h = hit(e); if (!h) return;
    e.preventDefault(); e.stopPropagation(); stage.controls.enabled = false; host.setPointerCapture?.(e.pointerId);
    const start = h.mesh.getWorldPosition(new THREE.Vector3());
    if (h.kind === 'insert') {
      selected = { id: h.id, zone: h.zone, k: h.k }; E.dragSelected = selected;
      const i = model().inserts.findIndex(x => x.id === h.id); if (i >= 0) ctx.openInsert(i);
      const box = new THREE.Box3().setFromObject(h.mesh), plane = planeFor(start, new THREE.Vector3(0, 1, 0));
      drag = { h, plane, grab: pointOn(plane), startY: h.mesh.position.y, box, moved: false };
      showZones(true);
    } else {
      const axisVec = h.kind === 'zone' ? new THREE.Vector3().setComponent(h.k, 1).transformDirection(root.matrixWorld) : h.kind === 'insertHeight' || h.axis === 'y' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      drag = { h, plane: planeFor(start, axisVec), start, moved: false };
    }
    host.classList.add('dragging');
  }
  function move(e) {
    if (!drag) { const h = root && hit(e); host.style.cursor = h ? (h.kind === 'insert' ? 'grab' : 'ew-resize') : ''; return; }
    const rect = stage.renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, stage.camera);
    const p = pointOn(drag.plane); if (!p) return;
    drag.moved = true;
    const { h } = drag;
    if (h.kind === 'zone') dragZone(h, p);
    else if (h.kind === 'insert') dragInsert(h, p);
    else if (h.kind === 'insertHeight' || h.kind === 'insertWidth') dragInsertSize(h, p);
    else if (h.kind === 'size') dragSize(h, p);
    stage.invalidate();
  }
  function up() {
    if (!drag) return;
    const d = drag; drag = null; stage.controls.enabled = true; host.classList.remove('dragging'); showZones(false);
    if (d.moved && d.apply) d.apply(); else { refresh(root); stage.invalidate(); }
  }

  /* ---------- Ziehen: Dehnbereich ---------- */
  function dragZone(h, p) {
    const z = model().stretch[h.i], local = toLocal(p)[h.k];
    // An Bauteilflächen einrasten (8 mm), sonst auf ganze mm
    let v = Math.round(local); let snapped = '';
    for (const part of E.base?.parts || []) for (const face of [part.min[h.k], part.max[h.k]]) if (Math.abs(face - local) < 8 && Math.abs(face - local) < Math.abs(v - local) + 0.01) { v = Math.round(face * 10) / 10; snapped = ` (Fläche ${part.name || part.role})`; }
    const other = z.zone[1 - h.side]; v = h.side ? Math.max(v, other + 10) : Math.min(v, other - 10);
    h.mesh.position.setComponent(h.k, m(v)); h.label.position.setComponent(h.k, m(v));
    const lo = E.base?.bounds ? E.base.bounds.min[h.k] : 0;
    h.label.userData.el.textContent = `${z.label || z.axis}: ${h.side ? 'bis' : 'von'} ${fmt(v - lo)} mm${snapped}`;
    if (!Number.isFinite(v)) return;
    drag.apply = () => { const zone = [...z.zone]; zone[h.side] = v; ctx.setZone(h.i, zone[0], zone[1]); };
  }
  /* ---------- Ziehen: Einbau verschieben ---------- */
  function zonesNow() { return root.userData.zones || []; }
  function dragInsert(h, p) {
    const local = toLocal(p), grab = toLocal(drag.grab), dy = local[1] - grab[1];
    const zones = zonesNow(), target = zones.find(z => local[0] >= z.min[0] && local[0] <= z.max[0] && local[1] >= z.min[1] - 50 && local[1] <= z.max[1] + 50) || zones.find(z => z.id === h.zone);
    if (!target) return;
    const bottom = mm(drag.box.min.y) - mm(root.position.y) + dy;
    const pitch = Number(model().raster?.pitch) > 0 ? Number(model().raster.pitch) : 25, offset = Number(model().raster?.offset ?? pitch);
    // Im Fach bleiben: unterstes Loch 1, oberstes so, dass der Einbau noch unter die Fachdecke passt
    const height = mm(drag.box.max.y - drag.box.min.y), top = Math.max(1, Math.floor((target.max[1] - height - target.min[1] - offset) / pitch) + 1);
    const hole = Math.min(top, Math.max(1, Math.round((bottom - target.min[1] - offset) / pitch) + 1)), y = target.min[1] + offset + (hole - 1) * pitch;
    h.mesh.position.y = drag.startY + m(y - (mm(drag.box.min.y) - mm(root.position.y)));
    highlightZone(target.id);
    setHint(`${target.name || target.id} · Loch ${hole} · ${fmt(y - target.min[1])} mm über dem Fachboden${model().raster?.pitch ? '' : ' (25-mm-Schritte, kein Lochraster gesetzt)'}`);
    drag.apply = () => {
      const ins = model().inserts.find(x => x.id === h.id); if (!ins) return;
      const holder = root.getObjectByName('Einbauten');
      const sameZone = target.id === h.zone;
      const others = sameZone ? holder.children.filter(o => o !== h.mesh && o.userData.insert?.id === h.id && o.userData.insert?.zone === h.zone).map(o => { const b = new THREE.Box3().setFromObject(o); return Math.max(1, Math.round((mm(b.min.y) - mm(root.position.y) - target.min[1] - offset) / pitch) + 1); }) : [];
      const positions = [...new Set([...others, hole])].sort((a, b) => a - b);
      ins.height = { ...(ins.height || {}), mode: 'raster', positions };
      if (!sameZone && ins.zone !== 'alle') ins.zone = target.id;
      selected = { id: h.id, zone: target.id, k: positions.indexOf(hole) }; E.dragSelected = selected;
      ctx.commit();
    };
  }
  /* ---------- Ziehen: Einbau größer/kleiner ---------- */
  function dragInsertSize(h, p) {
    const ins = model().inserts.find(x => x.id === h.id); if (!ins) return;
    const holder = root.getObjectByName('Einbauten'), obj = holder?.children.find(o => o.userData.insert?.id === selected.id && o.userData.insert?.zone === selected.zone && (o.userData.insert?.k ?? 0) === selected.k); if (!obj) return;
    const b = new THREE.Box3().setFromObject(obj), local = toLocal(p), lmin = toLocal(b.min), zone = zonesNow().find(z => z.id === selected.zone);
    if (h.kind === 'insertHeight') {
      // Nicht über die Fachdecke hinaus
      const room = zone ? zone.max[1] - lmin[1] - 1 : Infinity, size = Math.min(Math.floor(room / 5) * 5, Math.max(5, Math.round((local[1] - lmin[1]) / 5) * 5));
      h.mesh.position.y = b.min.y + m(size); setHint(`Höhe ${fmt(size)} mm`);
      drag.apply = () => { ins.size = [ins.size?.[0] ?? null, size, ins.size?.[2] ?? null]; ctx.commit(); };
    } else {
      const max = zone ? zone.max[0] - lmin[0] - 1 : Infinity, width = Math.min(max, Math.max(20, Math.round((local[0] - lmin[0]) / 5) * 5));
      h.mesh.position.x = b.min.x + m(width); const full = width >= max - 1;
      setHint(full ? 'Füllt die Fachbreite' : `Breite ${fmt(width)} mm (links ausgerichtet)`);
      drag.apply = () => { if (full) { ins.fit = { ...(ins.fit || {}), x: 'fill' }; if (ins.size) ins.size[0] = null; } else { ins.fit = { ...(ins.fit || {}), x: 'left' }; ins.size = [width, ins.size?.[1] ?? null, ins.size?.[2] ?? null]; } ctx.commit(); };
    }
  }
  /* ---------- Ziehen: Breite/Höhe der Testauswahl ---------- */
  function dragSize(h, p) {
    const box = boundsOf(), center = box.getCenter(new THREE.Vector3());
    const want = h.axis === 'x' ? mm(2 * (p.x - center.x)) : mm(p.y - box.min.y);
    const c = h.char, attr = h.zone.attr;
    const options = c.type === 'quantity' ? null : (c.values || []).map(v => ({ id: v.id, mm: Number(attr ? v[attr] ?? v.attrs?.[attr] : v.id), name: v.name || v.id })).filter(o => Number.isFinite(o.mm));
    let pick;
    if (options) pick = options.reduce((best, o) => Math.abs(o.mm - want) < Math.abs(best.mm - want) ? o : best, options[0]);
    else { const step = c.step || 1, v = Math.min(c.max, Math.max(c.min, Math.round(want / step) * step)); pick = { id: v, mm: v, name: `${fmt(v)}` }; }
    if (!pick) return;
    h.mesh.position.setComponent(h.axis === 'x' ? 0 : 1, h.axis === 'x' ? center.x + m(want / 2) : box.min.y + m(want));
    h.label.position.copy(h.mesh.position); h.label.position.y += h.axis === 'x' ? Math.max(0.03, h.mesh.geometry.parameters.height * 1.6) : 0; h.label.userData.el.textContent = `${c.name || c.id}: ${pick.name}`;
    drag.apply = () => ctx.testValue(c.id, pick.id);
  }

  /* ---------- Fächer beim Ziehen zeigen ---------- */
  let zoneLines = [];
  function showZones(on) {
    for (const l of zoneLines) { root?.remove(l); l.geometry.dispose(); l.material.dispose(); }
    zoneLines = []; setHint('');
    if (!on || !root) return;
    for (const z of zonesNow()) {
      const g = new THREE.Box3(new THREE.Vector3(...z.min.map(m)), new THREE.Vector3(...z.max.map(m)));
      const l = new THREE.Box3Helper(g, new THREE.Color(BLUE)); l.userData.zone = z.id; l.userData.dragOverlay = true; l.renderOrder = 997; root.add(l); zoneLines.push(l);
    }
  }
  function highlightZone(id) { for (const l of zoneLines) l.material.color.set(l.userData.zone === id ? YELLOW : BLUE); }
  let hintEl = null;
  function setHint(text) {
    if (!hintEl) { hintEl = document.createElement('div'); hintEl.className = 'drag-hint'; host.append(hintEl); }
    hintEl.textContent = text; hintEl.hidden = !text;
  }

  const opts = { capture: true };
  host.addEventListener('pointerdown', down, opts); host.addEventListener('pointermove', move, opts); host.addEventListener('pointerup', up, opts); host.addEventListener('pointercancel', up, opts);
  // Prüfhilfe (Tests im Browser): Bildschirmlage und Sichtbarkeit aller Griffe
  host.dragProbe = () => { const rect = stage.renderer.domElement.getBoundingClientRect(); return handles.map(h => { const v = h.mesh.getWorldPosition(new THREE.Vector3()).project(stage.camera); return { kind: h.kind, id: h.id, x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height, visible: h.mesh.visible, inScene: !!h.mesh.parent }; }); };
  return {
    refresh,
    dispose() {
      host.removeEventListener('pointerdown', down, opts); host.removeEventListener('pointermove', move, opts); host.removeEventListener('pointerup', up, opts); host.removeEventListener('pointercancel', up, opts);
      showZones(false); clear(); hintEl?.remove();
    }
  };
}
