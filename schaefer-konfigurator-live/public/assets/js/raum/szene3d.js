/* =====================================================================
   Raumplaner – 3D-Bühne (3D, Seitenansicht, Draufsicht)
   ---------------------------------------------------------------------
   Grundriss (mm, x/y) ↔ Szene (m): x → x, y → z, Höhe → y. Die Bühne zeichnet nur bei Bedarf.
   Inhalt
     1. Renderer, Licht (Studio-Umgebung wie der Konfigurator), Kameras, Steuerung
     2. Raum: Boden, Wände mit Tür- und Fensteröffnungen, Pfeiler; vordere Wände blenden sich aus
     3. Spinde als Instanzen je Spindart (modelle.js), Auswahl-, Hover- und Befundrahmen
     4. Ansichten und Kamerafahrten: 3D, Seite (vier Richtungen), Draufsicht, Einpassen
     5. Bedienung: Klick wählt, Ziehen verschiebt (mit Fangen über die App), Shift-Ziehen = Rahmenauswahl,
        Ablegen einer Spindart aus der Liste, Hover-Hinweis
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { raumGeometrie, oeffnungenGeometrie, typMasse, artVon, stellflaeche, KORPUS_TIEFE } from '/shared/raumplan.js';
import { spindVorlage, vorlagenSchluessel } from './modelle.js';
import { initKit, defineMaterials } from '../kit.js';

const M = v => v / 1000;
const TUER_HOEHE = 2100, FENSTER_UNTEN = 1000, FENSTER_OBEN = 2300;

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
  scene.background = new THREE.Color('#E3E7EB');
  // Studio-Umgebung: helle Softboxen für ruhige Reflexe auf dem Pulverlack
  {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: '#8f9294', side: THREE.BackSide })));
    const box = (w, h, x, y, z, rx, ry, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m); };
    box(8, 8, 0, 4.9, 0, Math.PI / 2, 0, 3.2); box(6, 4, -9.5, 3, 0, 0, Math.PI / 2, 1.6); box(6, 4, 9.5, 3, 2, 0, -Math.PI / 2, 1.1); box(10, 3, 0, 2, 9.5, 0, Math.PI, 1.3);
    scene.environment = pm.fromScene(s, 0.04).texture; scene.environmentIntensity = 0.9; pm.dispose();
  }
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9c4bc', 0.9));
  const sonne = new THREE.DirectionalLight('#ffffff', 1.6);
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
  const matWand = new THREE.MeshStandardMaterial({ color: '#F7F6F3', roughness: 0.92 });
  const matWandKante = new THREE.MeshStandardMaterial({ color: '#5F676F', roughness: 0.8 });
  const matPfeiler = new THREE.MeshStandardMaterial({ color: '#D9DBDC', roughness: 0.85 });
  const matBoden = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, map: bodenTextur() });
  const matGlas = new THREE.MeshStandardMaterial({ color: '#BFD8E6', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.35 });
  const matTuer = new THREE.MeshStandardMaterial({ color: '#B8BDC2', roughness: 0.55, metalness: 0.2 });
  let waende = [], raumBox = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(8, 3, 6)), raumHoehe = 3000;
  function bodenTextur() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#D9D5CD'; g.fillRect(0, 0, 512, 512);
    // Fliesen 50 × 50 cm mit feiner Fuge, leicht unruhig wie Feinsteinzeug
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${120 + Math.random() * 60},${118 + Math.random() * 60},${112 + Math.random() * 60},.05)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
    g.strokeStyle = 'rgba(120,118,112,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(2, 2);
    return t;
  }
  function leeren(g) { for (const o of [...g.children]) { g.remove(o); o.traverse(x => { if (x.geometry && !x.geometry.userData.geteilt) x.geometry.dispose(); }); } }
  function quader(mat, x0, x1, y0, y1, t0, t1, w) {
    // Quader entlang einer Wand: x = Lauf (mm), y = Höhe, t = nach außen (mm)
    const g = new THREE.BoxGeometry(M(x1 - x0), M(y1 - y0), M(t1 - t0));
    // Wände werfen keinen Schatten (sonst läge der Raum im Dunkeln), Spinde schon
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
    const mx = (x0 + x1) / 2, mt = (t0 + t1) / 2;
    m.position.set(M(w.a.x + w.dir.x * mx - w.n.x * mt), M((y0 + y1) / 2), M(w.a.y + w.dir.y * mx - w.n.y * mt));
    m.rotation.y = -Math.atan2(w.dir.y, w.dir.x);
    return m;
  }
  function setRaum(raum) {
    leeren(raumGruppe); waende = [];
    const geo = raumGeometrie(raum), oe = oeffnungenGeometrie(raum, geo), H = raumHoehe = raum.hoehe || 3000, t = raum.wandstaerke || 240;
    // Boden
    const shape = new THREE.Shape(geo.umriss.map(p => new THREE.Vector2(M(p.x), M(p.y))));
    const fg = new THREE.ShapeGeometry(shape); fg.rotateX(Math.PI / 2);
    const uv = fg.attributes.uv, pos = fg.attributes.position; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
    const boden = new THREE.Mesh(fg, matBoden); boden.receiveShadow = true; boden.name = 'Boden'; raumGruppe.add(boden);
    const umgebung = new THREE.Mesh(new THREE.CircleGeometry(80, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#DADDE0', roughness: 1 }));
    umgebung.position.set(M((geo.box.x0 + geo.box.x1) / 2), -0.004, M((geo.box.y0 + geo.box.y1) / 2)); umgebung.receiveShadow = true; raumGruppe.add(umgebung);
    // Wände je Teilstrecke, mit Öffnungen; jede Wand ist eine eigene Gruppe (blendet sich aus, wenn sie vor der Kamera steht)
    const wandOffset = new Map();
    geo.segmente.forEach((s, si) => {
      const offset=wandOffset.get(s.wand)||0;wandOffset.set(s.wand,offset+s.laenge);
      const g = new THREE.Group(); g.userData.n = new THREE.Vector3(s.n.x, 0, s.n.y); g.userData.mitte = new THREE.Vector3(M((s.a.x + s.b.x) / 2), 0, M((s.a.y + s.b.y) / 2));
      const w = { a: s.a, dir: s.dir, n: s.n };
      // Außenecken schließen: die Wand, die dort endet, läuft um die Wandstärke weiter (Innenecken nicht – sonst ragte sie in den Raum)
      const naechste = geo.segmente[(si + 1) % geo.segmente.length], aussenEcke = naechste.dir.x * s.n.x + naechste.dir.y * s.n.y > 1e-6;
      const ext = 0, extEnde = aussenEcke ? (s.bogen ? 40 : t) : 0;
      const auf = oe.filter(o => o.wand === s.wand).map(o => ({ o, a: Math.max(0,o.pos - o.breite / 2-offset), b: Math.min(s.laenge,o.pos + o.breite / 2-offset) })).filter(o=>o.b>o.a).sort((p, q) => p.a - q.a);
      let x = -ext;
      for (const { o, a, b } of auf) {
        if (a > x) g.add(quader(matWand, x, a, 0, H, 0, t, w));
        if (o.art === 'fenster') {
          const unten = o.bruestung ?? FENSTER_UNTEN, oben = Math.min(H, unten + (o.hoehe || FENSTER_OBEN - FENSTER_UNTEN));
          if (unten > 0) g.add(quader(matWand, a, b, 0, unten, 0, t, w));
          if (oben < H) g.add(quader(matWand, a, b, oben, H, 0, t, w));
          g.add(quader(matGlas, a, b, unten, oben, t / 2 - 6, t / 2 + 6, w));
        } else {
          const oh = Math.min(H, o.hoehe || TUER_HOEHE); if (oh < H) g.add(quader(matWand, a, b, oh, H, 0, t, w));
          if (o.art === 'tuer') { const blatt = quader(matTuer, a + 30, b - 30, 0, Math.min(H, o.hoehe || TUER_HOEHE) - 20, t - 10, t + 30, w); g.add(blatt); }
        }
        x = b;
      }
      g.add(quader(matWand, x, s.laenge + extEnde, 0, H, 0, t, w));
      // Wandkrone als dunklere Schnittkante (wie im Grundriss)
      g.add(quader(matWandKante, -ext, s.laenge + extEnde, H, H + 20, -2, t + 2, w));
      g.traverse(o => { if (o.isMesh) o.userData.wand = true; });
      raumGruppe.add(g); waende.push(g);
    });
    for (const p of raum.pfeiler || []) {
      const geoP = p.form === 'rund' ? new THREE.CylinderGeometry(M(p.b / 2), M(p.b / 2), M(H), 40) : new THREE.BoxGeometry(M(p.b), M(H), M(p.t));
      const m = new THREE.Mesh(geoP, matPfeiler); m.position.set(M(p.x), M(H / 2), M(p.y)); m.rotation.y = -(p.rot || 0) * Math.PI / 180; m.castShadow = m.receiveShadow = true;
      raumGruppe.add(m);
    }
    raumBox = new THREE.Box3(new THREE.Vector3(M(geo.box.x0), 0, M(geo.box.y0)), new THREE.Vector3(M(geo.box.x1), M(H), M(geo.box.y1)));
    const c = raumBox.getCenter(new THREE.Vector3()), r = raumBox.getSize(new THREE.Vector3()).length() / 2 + 1;
    sonne.position.set(c.x - r * 0.45, r * 1.6, c.z + r * 0.8); sonne.target.position.copy(c);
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
    const c = raumBox.getCenter(new THREE.Vector3()), size = raumBox.getSize(new THREE.Vector3());
    if (ansicht === '3d') {
      // Raum als Kugel in den kleineren Öffnungswinkel einpassen – gleich gut bei breiten, hohen und schmalen Flächen („Beides“, Handy)
      const radius = size.length() / 2, vfov = persp.fov * Math.PI / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * persp.aspect);
      const abstand = Math.min(85, radius / Math.sin(Math.min(vfov, hfov) / 2) * 0.92), ziel = c.clone().setY(Math.min(0.6, size.y * 0.2));
      const pos = ziel.clone().add(new THREE.Vector3(0.38, 0.72, 0.9).normalize().multiplyScalar(abstand));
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
  function kameraVorgabe(art) {
    const c = raumBox.getCenter(new THREE.Vector3()), size = raumBox.getSize(new THREE.Vector3()), r = Math.max(size.x, size.z) * 0.5 + 1.2;
    if (art === 'oben') kamerafahrt(new THREE.Vector3(c.x, r * 2.6 + 3, c.z + 0.6), c.clone(), true);
    else if (art === 'auge') kamerafahrt(new THREE.Vector3(c.x, 1.65, raumBox.max.z - 0.6), new THREE.Vector3(c.x, 1.2, c.z), true);
    else einpassen(true);
  }
  // Vordere Wände: zwischen Kamera und Raum stehende Wände werden ausgeblendet (Puppenhaus-Ansicht)
  function waendeAusblenden() {
    const cam = camera.position, blick = new THREE.Vector3(); camera.getWorldDirection(blick);
    for (const g of waende) {
      let weg;
      if (ansicht === 'oben') weg = false;
      else if (ansicht === 'seite') weg = g.userData.n.dot(blick) > 0.3;
      else weg = g.userData.n.dot(new THREE.Vector3().subVectors(cam, g.userData.mitte).setY(0)) < 0;
      const ziel = weg ? 0.06 : 1;
      if (Math.abs(g.scale.y - ziel) > 0.002) { g.scale.y += (ziel - g.scale.y) * 0.25; dirty = true; } else g.scale.y = ziel;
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
      const box = new THREE.Box3(new THREE.Vector3(-M(m.breite / 2), 0, -M(KORPUS_TIEFE / 2)), new THREE.Vector3(M(m.breite / 2), M(m.hoehe), M(m.tiefe - KORPUS_TIEFE / 2)));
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
    setRaum, setElemente, setAnsicht, einpassen, kameraVorgabe, groesse,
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
