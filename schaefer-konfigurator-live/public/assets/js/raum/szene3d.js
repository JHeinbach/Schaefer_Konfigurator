/* =====================================================================
   Raumplaner – 3D-Bühne (3D, Seitenansicht, Draufsicht)
   ---------------------------------------------------------------------
   Grundriss (mm, x/y) ↔ Szene (m): x → x, y → z, Höhe → y. Die Bühne zeichnet nur bei Bedarf.
   Inhalt
     1. Renderer, Licht (Studio-Umgebung wie der Konfigurator), Kameras, Steuerung
     2. Raum aus bau3d.js (Wände, Türen, Fenster, Zwischenwände, Einbauten); vordere Wände senken sich ab,
        Wandhöhe ganz/halb/flach, Türen offen/zu
     3. Spinde als Instanzen je Spindart (modelle.js), Auswahl-, Hover- und Befundrahmen
     4. Ansichten und Kamerafahrten: 3D, Seite (vier Richtungen), Draufsicht, Einpassen
     5. Bedienung: Klick wählt, Ziehen verschiebt (mit Fangen über die App), Shift-Ziehen = Rahmenauswahl,
        Ablegen einer Spindart aus der Liste, Hover-Hinweis
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { typMasse, artVon, stellflaeche } from '/shared/raumplan.js';
import { bauRaum } from './bau3d.js';
import { spindVorlage, vorlagenSchluessel } from './modelle.js';
import { initKit, defineMaterials } from '../kit.js';

const M = v => v / 1000;

export function createSzene3D(host, app) {
  /* ---------- 1. Renderer, Licht, Kameras ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'rp-canvas';
  host.prepend(renderer.domElement);
  initKit(renderer); defineMaterials();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#E6EAED');
  // Studio-Umgebung: helle Softboxen für ruhige Reflexe auf dem Pulverlack
  {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: '#8f9294', side: THREE.BackSide })));
    const box = (w, h, x, y, z, rx, ry, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m); };
    box(8, 8, 0, 4.9, 0, Math.PI / 2, 0, 3.2); box(6, 4, -9.5, 3, 0, 0, Math.PI / 2, 1.6); box(6, 4, 9.5, 3, 2, 0, -Math.PI / 2, 1.1); box(10, 3, 0, 2, 9.5, 0, Math.PI, 1.3);
    scene.environment = pm.fromScene(s, 0.04).texture; scene.environmentIntensity = 0.62; pm.dispose();
  }
  scene.add(new THREE.HemisphereLight('#ffffff', '#dcd8d0', 1.05));
  const sonne = new THREE.DirectionalLight('#FFF8EF', 1.55);
  sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.02;
  scene.add(sonne, sonne.target);
  const persp = new THREE.PerspectiveCamera(36, 1, 0.05, 400);
  const ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, -200, 400);
  let camera = persp;
  const controls = new OrbitControls(persp, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.12, screenSpacePanning: true, maxPolarAngle: Math.PI / 2 - 0.03, minDistance: 1.2, maxDistance: 90, zoomToCursor: true });
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  const orthoControls = new OrbitControls(ortho, renderer.domElement);
  Object.assign(orthoControls, { enableRotate: false, enableDamping: true, dampingFactor: 0.15, screenSpacePanning: true, zoomToCursor: true, minZoom: 0.2, maxZoom: 12, enabled: false });
  orthoControls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  let dirty = true;
  const neu = () => { dirty = true; };
  controls.addEventListener('change', neu); orthoControls.addEventListener('change', neu);

  /* ---------- 2. Raum ---------- */
  const raumGruppe = new THREE.Group(); scene.add(raumGruppe);
  let waende = [], schriften = [], raumBox = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(8, 3, 6)), raumHoehe = 3000, raumStand = null;
  const einst = { wandhoehe: 'ganz', tuerenOffen: true, namen: true };
  function leeren(g) { for (const o of [...g.children]) { g.remove(o); o.traverse(x => { if (x.geometry && !x.geometry.userData.geteilt) x.geometry.dispose(); if (x.userData.einmal) { x.material.map?.dispose(); x.material.dispose(); } }); } }
  const umgebung = new THREE.Mesh(new THREE.CircleGeometry(90, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#DDE1E4', roughness: 1, envMapIntensity: 0.4 })); umgebung.receiveShadow = true; scene.add(umgebung);
  function setRaum(raum) {
    raumStand = raum; leeren(raumGruppe);
    raumHoehe = raum.hoehe || 3000;
    const bau = bauRaum(raum, { schnitt: { ganz: Infinity, halb: 1200, flach: 120 }[einst.wandhoehe], tuerenOffen: einst.tuerenOffen, namen: einst.namen }), { geo } = bau, H = raumHoehe;
    raumGruppe.add(bau.gruppe); waende = bau.waende; schriften = bau.schriften;
    umgebung.position.set(M((geo.box.x0 + geo.box.x1) / 2), -0.012, M((geo.box.y0 + geo.box.y1) / 2));
    raumBox = new THREE.Box3(new THREE.Vector3(M(geo.box.x0), 0, M(geo.box.y0)), new THREE.Vector3(M(geo.box.x1), M(H), M(geo.box.y1)));
    const c = raumBox.getCenter(new THREE.Vector3()), r = raumBox.getSize(new THREE.Vector3()).length() / 2 + 1;
    sonne.position.set(c.x - r * 0.5, r * 1.9, c.z + r * 0.55); sonne.target.position.copy(c);
    Object.assign(sonne.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: r * 4 }); sonne.shadow.camera.updateProjectionMatrix();
    neu();
  }

  /* ---------- 3. Spinde als Instanzen ---------- */
  const spindGruppe = new THREE.Group(); scene.add(spindGruppe);
  const rahmenGruppe = new THREE.Group(); scene.add(rahmenGruppe);
  /** je Vorlagenschlüssel: { meshes: InstancedMesh[], ids: string[] } */
  let instanzen = new Map(), stand = { elemente: [], typen: [] }, aufbauNr = 0;
  const matrix = (e, m) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -e.rot * Math.PI / 180);
    const off = new THREE.Vector3();
    return new THREE.Matrix4().compose(new THREE.Vector3(M(e.x) + off.x, 0, M(e.y) + off.z), q, new THREE.Vector3(1, 1, 1));
  };
  async function setElemente(elemente, typen) {
    stand = { elemente, typen };
    const nr = ++aufbauNr;
    const jeArt = new Map();
    for (const e of elemente) { const w = artVon(typen, e.typ), k = vorlagenSchluessel(w); if (!jeArt.has(k)) jeArt.set(k, { werte: w, els: [] }); jeArt.get(k).els.push(e); }
    // Gleiche Aufteilung wie bisher: nur Lagen nachführen (flüssiges Ziehen)
    const gleich = jeArt.size === instanzen.size && [...jeArt].every(([k, v]) => instanzen.get(k)?.ids.length === v.els.length);
    if (gleich) {
      for (const [k, v] of jeArt) { const ins = instanzen.get(k); ins.ids = v.els.map(e => e.id); v.els.forEach((e, i) => { const mx = matrix(e); for (const im of ins.meshes) im.setMatrixAt(i, mx); }); ins.meshes.forEach(im => { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }); }
      rahmen(); neu(); return;
    }
    const vorlagen = await Promise.all([...jeArt].map(async ([k, v]) => [k, v, await spindVorlage(v.werte)]));
    if (nr !== aufbauNr) return;
    for (const ins of instanzen.values()) for (const im of ins.meshes) { spindGruppe.remove(im); im.dispose(); }
    instanzen = new Map();
    for (const [k, v, vl] of vorlagen) {
      const meshes = vl.teile.map(t => { const im = new THREE.InstancedMesh(t.geometrie, t.material, v.els.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im; });
      v.els.forEach((e, i) => { const mx = matrix(e); meshes.forEach(im => im.setMatrixAt(i, mx)); });
      meshes.forEach(im => { im.instanceMatrix.needsUpdate = true; spindGruppe.add(im); });
      instanzen.set(k, { meshes, ids: v.els.map(e => e.id) });
    }
    rahmen(); neu();
  }
  // Rahmen: gewählt (blau), Hover (hellblau), Befund (rot), Ablage-Vorschau (gestrichelt)
  let auswahl = new Set(), hover = null, befundIds = new Set(), vorschau = null;
  const linienMat = { gewaehlt: new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true }), hover: new THREE.LineBasicMaterial({ color: '#7CCBEE', depthTest: false, transparent: true, opacity: 0.9 }),
    fehler: new THREE.LineBasicMaterial({ color: '#C23A30', depthTest: false, transparent: true }), vorschau: new THREE.LineBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.8 }) };
  const flaecheMat = { gewaehlt: new THREE.MeshBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.16, depthWrite: false }), fehler: new THREE.MeshBasicMaterial({ color: '#C23A30', transparent: true, opacity: 0.2, depthWrite: false }), vorschau: new THREE.MeshBasicMaterial({ color: '#009FE3', transparent: true, opacity: 0.12, depthWrite: false }) };
  function kasten(e, art) {
    const m = typMasse(artVon(stand.typen, e.typ)), f = stellflaeche(e, m), h = M(m.hoehe) + 0.01;
    const pts = [...f.ecken, f.ecken[0]].flatMap(p => [new THREE.Vector3(M(p.x), 0.006, M(p.y))]);
    const g = new THREE.Group();
    const unten = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), linienMat[art]); unten.renderOrder = 10; g.add(unten);
    if (art !== 'vorschau') { const oben = unten.clone(); oben.position.y = h; g.add(oben); for (const p of f.ecken) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(M(p.x), 0, M(p.y)), new THREE.Vector3(M(p.x), h, M(p.y))]), linienMat[art]); l.renderOrder = 10; g.add(l); } }
    if (flaecheMat[art]) { const s = new THREE.Shape(f.ecken.map(p => new THREE.Vector2(M(p.x), M(p.y)))); const fl = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), flaecheMat[art]); fl.position.y = 0.004; g.add(fl); }
    return g;
  }
  function rahmen() {
    leeren(rahmenGruppe);
    const byId = new Map(stand.elemente.map(e => [e.id, e]));
    for (const id of befundIds) if (byId.has(id) && !auswahl.has(id)) rahmenGruppe.add(kasten(byId.get(id), 'fehler'));
    for (const id of auswahl) if (byId.has(id)) rahmenGruppe.add(kasten(byId.get(id), 'gewaehlt'));
    if (hover && byId.has(hover) && !auswahl.has(hover)) rahmenGruppe.add(kasten(byId.get(hover), 'hover'));
    if (vorschau) rahmenGruppe.add(kasten(vorschau, 'vorschau'));
    neu();
  }

  /* ---------- 4. Ansichten ---------- */
  let ansicht = '3d', seite = 0;   // seite: 0 = Blick von Süden (unten im Grundriss) nach Norden, 1 = von Osten, 2 = Norden, 3 = Westen
  const fahrt = { aktiv: false };
  function groesse() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false); persp.aspect = w / h; persp.updateProjectionMatrix(); orthoFrustum(); neu();
  }
  function orthoFrustum() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1, a = w / h, s = ortho.userData.halbe || 6;
    Object.assign(ortho, { left: -s * a, right: s * a, top: s, bottom: -s }); ortho.updateProjectionMatrix();
  }
  function einpassen(sanft = true) {
    if (persp.fov !== 36) { persp.fov = 36; persp.updateProjectionMatrix(); }
    const c = raumBox.getCenter(new THREE.Vector3()), size = raumBox.getSize(new THREE.Vector3());
    if (ansicht === '3d') {
      // Alle acht Ecken des Raums müssen in die freie Fläche passen – gleich gut bei breiten, schmalen und kleinen Fenstern
      const dir = new THREE.Vector3(0.36, 0.86, 0.8).normalize(), probe = persp.clone(), ziel = c.clone().setY(size.y * 0.3), h = host.clientHeight || 1;
      const oben = Math.min(0.2, 70 / h), unten = Math.min(0.2, 64 / h), eck = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? raumBox.max.x + 0.3 : raumBox.min.x - 0.3, i & 2 ? raumBox.max.y : 0, i & 4 ? raumBox.max.z + 0.3 : raumBox.min.z - 0.3));
      let abstand = size.length() * 1.6;
      for (let k = 0; k < 14; k++) {
        probe.position.copy(ziel).addScaledVector(dir, abstand); probe.lookAt(ziel); probe.updateMatrixWorld(); probe.updateProjectionMatrix();
        const e = eck.map(p => p.clone().project(probe)), xs = e.map(p => p.x), ys = e.map(p => p.y), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2 - (unten - oben);
        const f = Math.max((Math.max(...xs) - Math.min(...xs)) / 2 / 0.93, (Math.max(...ys) - Math.min(...ys)) / 2 / (0.97 - oben - unten));
        // Ziel in der Bildebene nachführen, Abstand an den Füllgrad anpassen
        const r = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 0), u = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 1), halb = abstand * Math.tan(persp.fov * Math.PI / 360);
        ziel.addScaledVector(r, mx * halb * persp.aspect * 0.9).addScaledVector(u, my * halb * 0.9);
        abstand = Math.min(88, abstand * (1 + (f - 1) * 0.8));
      }
      const pos = ziel.clone().addScaledVector(dir, abstand);
      kamerafahrt(pos, ziel, sanft);
    } else {
      const top = ansicht === 'oben';
      const d = [[0, 1], [1, 0], [0, -1], [-1, 0]][seite];
      const breit = top ? Math.max(size.x, size.z * (host.clientWidth / host.clientHeight)) : (d[0] ? size.z : size.x);
      ortho.userData.halbe = top ? Math.max(size.z, size.x / (host.clientWidth / host.clientHeight)) * 0.58 : Math.max(M(raumHoehe) * 0.62, breit / (host.clientWidth / host.clientHeight) * 0.58);
      ortho.zoom = 1; orthoFrustum();
      if (top) { ortho.position.set(c.x, 60, c.z + 0.0001); ortho.up.set(0, 0, -1); orthoControls.target.set(c.x, 0, c.z); }
      else { ortho.up.set(0, 1, 0); ortho.position.set(c.x + d[0] * 60, M(raumHoehe) / 2, c.z + d[1] * 60); orthoControls.target.set(c.x, M(raumHoehe) / 2, c.z); }
      ortho.lookAt(orthoControls.target); orthoControls.update();
    }
    neu();
  }
  function kamerafahrt(pos, ziel, sanft) {
    if (!sanft || matchMedia('(prefers-reduced-motion: reduce)').matches) { persp.position.copy(pos); controls.target.copy(ziel); controls.update(); neu(); return; }
    Object.assign(fahrt, { aktiv: true, t0: performance.now(), dauer: 700, p0: persp.position.clone(), z0: controls.target.clone(), p1: pos, z1: ziel });
  }
  function setAnsicht(a, s = seite) {
    ansicht = a; seite = s;
    camera = a === '3d' ? persp : ortho;
    controls.enabled = a === '3d'; orthoControls.enabled = a !== '3d';
    einpassen(a === '3d');
  }
  /** Auf Augenhöhe in einen Raum stellen: in Richtung der längsten freien Sicht, möglichst weit hinten */
  function begehen(p, poly) {
    const hind = [...(raumStand?.pfeiler || []).map(x => ({ x: x.x, y: x.y, r: Math.max(x.b, x.t) * 0.7 })), ...(raumStand?.objekte || []).filter(o => (o.h || 0) > 1200).map(o => { const m = stellflaeche(o, { breite: o.b, tiefe: o.t }).mitte; return { x: m.x, y: m.y, r: Math.max(o.b, o.t) * 0.5 }; })];
    const sicht = (w, start = p) => {
      const d = { x: Math.cos(w), y: Math.sin(w) }; let best = 30000;
      poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], ex = b.x - a.x, ey = b.y - a.y, den = d.x * ey - d.y * ex; if (Math.abs(den) < 1e-9) return; const t = ((a.x - start.x) * ey - (a.y - start.y) * ex) / den, u = ((a.x - start.x) * d.y - (a.y - start.y) * d.x) / den; if (t > 1 && u >= 0 && u <= 1 && t < best) best = t; });
      for (const h of hind) { const t = (h.x - start.x) * d.x + (h.y - start.y) * d.y, q = Math.abs((h.x - start.x) * d.y - (h.y - start.y) * d.x); if (t > 0 && q < h.r && t - h.r < best) best = Math.max(0, t - h.r); }
      return best;
    };
    let wahl = null;
    for (let i = 0; i < 24; i++) { const w = i * Math.PI / 12 + 0.13, vor = sicht(w), hinten = sicht(w + Math.PI), g = vor + Math.min(hinten, 4000); if (!wahl || g > wahl.g) wahl = { g, w, vor, hinten }; }
    const d = { x: Math.cos(wahl.w), y: Math.sin(wahl.w) }, zurueck = Math.max(0, Math.min(wahl.hinten - 450, 5000));
    persp.fov = 62; persp.updateProjectionMatrix();
    kamerafahrt(new THREE.Vector3(M(p.x - d.x * zurueck), 1.62, M(p.y - d.y * zurueck)), new THREE.Vector3(M(p.x - d.x * (zurueck - 1200)), 1.5, M(p.y - d.y * (zurueck - 1200))), true);
  }
  function kameraVorgabe(art) {
    const c = raumBox.getCenter(new THREE.Vector3()), size = raumBox.getSize(new THREE.Vector3()), r = Math.max(size.x, size.z) * 0.5 + 1.2;
    if (persp.fov !== 36) { persp.fov = 36; persp.updateProjectionMatrix(); }
    if (art === 'oben') kamerafahrt(new THREE.Vector3(c.x, r * 2.6 + 3, c.z + 0.6), c.clone(), true);
    else einpassen(true);
  }
  // Vordere Wände: zwischen Kamera und Raum stehende Wände werden ausgeblendet (Puppenhaus-Ansicht)
  function waendeAusblenden() {
    const cam = camera.position, blick = new THREE.Vector3(); camera.getWorldDirection(blick);
    for (const s of schriften) { const an = cam.y > 2.4 && ansicht !== 'seite'; if (s.visible !== an) { s.visible = an; dirty = true; } }
    for (const g of waende) {
      let weg;
      if (ansicht === 'oben') weg = false;
      else if (ansicht === 'seite') weg = g.userData.n.dot(blick) > 0.3;
      else if (cam.y > M(raumHoehe) * 1.05) weg = einst.wandhoehe === 'ganz' && g.userData.n.x * blick.x + g.userData.n.z * blick.z > 0.1 * Math.hypot(blick.x, blick.z);
      else weg = einst.wandhoehe === 'ganz' && g.userData.n.dot(new THREE.Vector3().subVectors(cam, g.userData.mitte).setY(0)) < 0;
      const { voll, stumpf } = g.userData; if (voll.visible === weg) { voll.visible = !weg; stumpf.visible = weg; dirty = true; }
    }
  }
  function zeichnen() {
    requestAnimationFrame(zeichnen);
    if (fahrt.aktiv) {
      const k = Math.min(1, (performance.now() - fahrt.t0) / fahrt.dauer), e = 1 - Math.pow(1 - k, 3);
      persp.position.lerpVectors(fahrt.p0, fahrt.p1, e); controls.target.lerpVectors(fahrt.z0, fahrt.z1, e);
      if (k >= 1) fahrt.aktiv = false; dirty = true;
    }
    if (ansicht === '3d') controls.update(); else orthoControls.update();
    if (!host.offsetParent) return;
    waendeAusblenden();
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  }
  new ResizeObserver(groesse).observe(host);
  groesse(); requestAnimationFrame(zeichnen);

  /* ---------- 5. Bedienung ---------- */
  const ray = new THREE.Raycaster(), boden = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = ev => { const r = renderer.domElement.getBoundingClientRect(); return new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); };
  function bodenPunkt(ev) { ray.setFromCamera(ndc(ev), camera); const p = new THREE.Vector3(); return ray.ray.intersectPlane(boden, p) ? { x: p.x * 1000, y: p.z * 1000 } : null; }
  /** Treffer: Element unter dem Zeiger (Strahl gegen gedrehte Quader), nächstes zuerst */
  function treffer(ev) {
    ray.setFromCamera(ndc(ev), camera);
    let best = null;
    for (const e of stand.elemente) {
      const m = typMasse(artVon(stand.typen, e.typ));
      const inv = matrix(e).invert(), r = ray.ray.clone().applyMatrix4(inv);
      const box = new THREE.Box3(new THREE.Vector3(-M(m.breite / 2), 0, 0), new THREE.Vector3(M(m.breite / 2), M(m.hoehe), M(m.tiefe)));
      const p = r.intersectBox(box, new THREE.Vector3());
      if (p) { const d = p.distanceTo(r.origin); if (!best || d < best.d) best = { d, id: e.id }; }
    }
    return best?.id || null;
  }
  const el = renderer.domElement;
  let zug = null;      // laufendes Ziehen eines Elements oder Rahmenauswahl
  const rahmenEl = document.createElement('div'); rahmenEl.className = 'rp-lasso'; rahmenEl.hidden = true; host.append(rahmenEl);
  el.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    const id = treffer(ev);
    if (id) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      app.waehle(id, ev.shiftKey || ev.metaKey || ev.ctrlKey ? 'umschalten' : auswahl.has(id) ? 'behalten' : 'nur');
      const start = ansicht === 'seite' ? { x: ev.clientX, y: ev.clientY } : bodenPunkt(ev);
      zug = { art: 'element', id, start, bewegt: false, sx: ev.clientX, sy: ev.clientY };
      el.setPointerCapture(ev.pointerId);
      controls.enabled = orthoControls.enabled = false;
    } else if (ev.shiftKey) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      zug = { art: 'lasso', sx: ev.clientX, sy: ev.clientY }; el.setPointerCapture(ev.pointerId);
      controls.enabled = orthoControls.enabled = false;
    } else zug = { art: 'leer', sx: ev.clientX, sy: ev.clientY };
  }, { capture: true });
  el.addEventListener('pointermove', ev => {
    if (zug?.art === 'element') {
      if (!zug.bewegt && Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) < 4) return;
      if (!zug.bewegt) { zug.bewegt = true; app.ziehenStart(); }
      let dx, dy;
      if (ansicht === 'seite') {
        // In der Seitenansicht nur entlang der Blickebene verschieben
        const r = el.getBoundingClientRect(), mPerPx = (ortho.right - ortho.left) / ortho.zoom / r.width;
        const rechts = new THREE.Vector3().setFromMatrixColumn(ortho.matrixWorld, 0);
        const s = (ev.clientX - zug.start.x) * mPerPx * 1000; dx = rechts.x * s; dy = rechts.z * s;
      } else { const p = bodenPunkt(ev); if (!p || !zug.start) return; dx = p.x - zug.start.x; dy = p.y - zug.start.y; }
      app.ziehen(zug.id, dx, dy);
      return;
    }
    if (zug?.art === 'lasso') {
      const r = host.getBoundingClientRect(), x0 = Math.min(zug.sx, ev.clientX) - r.left, y0 = Math.min(zug.sy, ev.clientY) - r.top;
      Object.assign(rahmenEl.style, { left: x0 + 'px', top: y0 + 'px', width: Math.abs(ev.clientX - zug.sx) + 'px', height: Math.abs(ev.clientY - zug.sy) + 'px' }); rahmenEl.hidden = false;
      return;
    }
    if (!zug) { const id = treffer(ev); if (id !== hover) { hover = id; rahmen(); app.hover(id, ev); } else if (id) app.hover(id, ev); el.style.cursor = id ? 'grab' : ''; }
  });
  const ende = ev => {
    if (!zug) return;
    if (zug.art === 'element') { if (zug.bewegt) app.ziehenEnde(); controls.enabled = ansicht === '3d'; orthoControls.enabled = ansicht !== '3d'; }
    else if (zug.art === 'lasso') {
      rahmenEl.hidden = true; controls.enabled = ansicht === '3d'; orthoControls.enabled = ansicht !== '3d';
      const r = el.getBoundingClientRect(), x0 = Math.min(zug.sx, ev.clientX), x1 = Math.max(zug.sx, ev.clientX), y0 = Math.min(zug.sy, ev.clientY), y1 = Math.max(zug.sy, ev.clientY);
      const ids = stand.elemente.filter(e => {
        const m = typMasse(artVon(stand.typen, e.typ)), c = stellflaeche(e, m).mitte, v = new THREE.Vector3(M(c.x), M(m.hoehe / 2), M(c.y)).project(camera);
        const px = r.left + (v.x + 1) / 2 * r.width, py = r.top + (1 - v.y) / 2 * r.height; return px >= x0 && px <= x1 && py >= y0 && py <= y1;
      }).map(e => e.id);
      app.waehleViele(ids, true);
    } else if (zug.art === 'leer' && Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) < 4) app.waehleViele([], false);
    zug = null;
  };
  el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
  el.addEventListener('pointerleave', () => { if (hover && !zug) { hover = null; rahmen(); app.hover(null); } });
  el.addEventListener('dblclick', ev => { const id = treffer(ev); if (id) app.fokus(id); });
  // Spindart aus der Liste auf die Bühne ziehen
  host.addEventListener('dragover', ev => { if (!app.ablageArt()) return; ev.preventDefault(); const p = bodenPunkt(ev); if (p) app.ablageVorschau(p); });
  host.addEventListener('dragleave', () => app.ablageVorschau(null));
  host.addEventListener('drop', ev => { if (!app.ablageArt()) return; ev.preventDefault(); const p = bodenPunkt(ev); app.ablegen(p); });

  return {
    setRaum, setElemente, begehen,
    einstellung(k, v) { if (einst[k] === v) return; einst[k] = v; if (raumStand) setRaum(raumStand); }, get einst() { return { ...einst }; }, setAnsicht, einpassen, kameraVorgabe, groesse,
    get ansicht() { return ansicht; }, get seite() { return seite; },
    setAuswahl(ids) { auswahl = new Set(ids); rahmen(); },
    setBefunde(ids) { befundIds = new Set(ids); rahmen(); },
    setVorschau(e) { vorschau = e; rahmen(); },
    bild() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    zuElement(id) {
      const e = stand.elemente.find(x => x.id === id); if (!e || ansicht !== '3d') return;
      const m = typMasse(artVon(stand.typen, e.typ)), f = stellflaeche(e, m), c = new THREE.Vector3(M(f.mitte.x), M(m.hoehe / 2), M(f.mitte.y));
      const vor = new THREE.Vector3(f.v.x, 0, f.v.y);
      kamerafahrt(c.clone().addScaledVector(vor, 3.4).setY(1.7), c, true);
    },
  };
}
