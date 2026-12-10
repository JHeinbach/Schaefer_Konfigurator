/* =====================================================================
   Gemeinsamer Produktviewer für alle Produkte
   Inhalt: Cursorzoom, Kamerafahrten, Renderpfade, Schatten, Export und
   Animationspunkte. Produktadapter liefern ausschließlich Modelle,
   Ansichten, Bewegungen und Räume; keine eigene Kamerasteuerung.
   ===================================================================== */
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createInteractionIndex, visibleObject } from './interaction-index.js';
import { createProductControls } from './product-controls.js';
import { createModelButtonLayer } from './model-buttons.js';
import { elapsedProgress, createWheelMotion, sampleCameraPath, nearestAngle } from './camera-framing.js';
const mm = v => v / 1000;
// Verdeckter Tab: requestAnimationFrame ruht, ein Nachrichtenkanal gibt trotzdem kurz an den Browser ab
const yieldTask = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
// Umgebungsverdeckung (GTAO): Hilfsebenen am Boden (Schatten-, Kontaktschatten-, Umgebungsschattenebene) nicht einbeziehen –
// sonst entstehen bei flachem Blickwinkel konzentrische Ringe auf dem Boden
{ const ov = GTAOPass.prototype.overrideVisibility; GTAOPass.prototype.overrideVisibility = function () { ov.call(this); this.scene.traverse(o => { if (o.userData.noAO) o.visible = false; }); }; }
export function createProductStage({ host = document.getElementById('stage'), labelHost = document.getElementById('stageLabels'), GFX, getApp = () => ({}), setGlbOptions = () => {}, adapter = {} }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;   // hell und neutral wie die SCHÄFER-Produktfotografie
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '3D-Ansicht der Konfiguration');
  GFX.init(renderer); GFX.defineMaterials();
  const M = GFX.M;

  const labels = new CSS2DRenderer(labelHost ? { element: labelHost } : {});
  if (!labelHost) { labels.domElement.className = 'stage-labels'; host.append(labels.domElement); }
  const scene = new THREE.Scene();
  const BG = { studio: new THREE.Color('#ECEEF0'), werkstatt: new THREE.Color('#DADDDF'), buero: new THREE.Color('#E9E6E1'), umkleide: new THREE.Color('#E6E8E9'), beton: new THREE.Color('#C9CAC7'), room: new THREE.Color('#D9DCDF'), dc: new THREE.Color('#0A0F16') };
  const EIGEN = Object.fromEntries((adapter.umgebungen || []).map(u => [u.k, u])); for (const u of Object.values(EIGEN)) BG[u.k] = new THREE.Color(u.bg);   // Räume aus dem Produktpaket
  scene.background = BG.studio.clone();
  let envName = 'studio', materialRevision = 0;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.03, 200);
  camera.position.set(3.4, 2.1, 4.6);
  const controls = createProductControls(THREE, camera, renderer.domElement);
  Object.assign(controls, { minDistance: .08, maxDistance: 40, enablePan: true, minPolarAngle: .025, maxPolarAngle: Math.PI - .025, rotateSpeed: .55, zoomSpeed: .9, panSpeed: .8 });
  controls.target.set(0, 1, 0);
  /* Freies Drehen wie in Blender: linke (oder mittlere) Maustaste ziehen → stufenlos rundherum, auch über und unter
     den eingestellten Blickpunkt; rechte Maustaste bzw. Shift + Ziehen → verschieben; Mausrad, Trackpad-Pinch oder zwei Finger → zoomen
     (sonst scrollt das Mausrad die Seite; auf Touch-Geräten scrollt senkrechtes Wischen die Seite). Nachlauf mit Dämpfung. */

  /* ---------- Softbox-Studio als Umgebungslicht (HDR über PMREM) ---------- */
  function studioEnv(dc) {
    const s = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), new THREE.MeshBasicMaterial({ color: dc ? '#0a0e16' : '#909294', side: THREE.BackSide }));
    room.position.y = 3.5; s.add(room);
    const soft = (w, h, x, y, z, rx, ry, intensity, color = '#ffffff') => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.material.color.multiplyScalar(intensity); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m);
    };
    if (dc) {
      for (let i = -2; i <= 2; i++) soft(0.3, 8, i * 2.2, 7.9, 0, Math.PI / 2, 0, 3.2, '#dfe9ff');
      soft(6, 1.2, 0, 2, -7.9, 0, 0, 0.6, '#3d6bff');
    } else {
      soft(6, 4, 0, 7.9, 0, Math.PI / 2, 0, 4.2);            // Deckensoftbox
      soft(1.4, 6, -7.9, 3.5, 1, 0, Math.PI / 2, 3.0);       // Streiflicht links
      soft(2.4, 6, 7.9, 3.5, -1, 0, -Math.PI / 2, 2.8);      // Streiflicht rechts (Schattenseite: dunkle Lacke behalten Kanten)
      soft(5, 4, 4.5, 3.2, -7.9, 0, 0, 1.2);                 // Reflektorfläche hinten rechts
      soft(9, 4, 0, 3, 7.9, 0, Math.PI, 2.4);                // Aufheller vorn (Fotostudio: Fronten hell und gleichmäßig)
      soft(7, 1, 0, 0.4, -7.9, 0, 0, 0.8);                   // Horizont hinten
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(s, 0.02); pm.dispose();
    s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return rt;
  }
  // Umgebungslicht liegt nur im Grafikspeicher (PMREM) – nach einem Kontextverlust wird es neu erzeugt
  const ENV_RT = { studio: studioEnv(false) };
  const ENV = { get studio() { return ENV_RT.studio.texture; }, get dc() { return ENV_RT.studio.texture; } };
  // nach einem Kontextverlust gehören die alten Objekte nicht mehr zum Kontext – nur ersetzen, nicht freigeben
  function rebuildEnv() { for (const k of Object.keys(ENV_RT)) ENV_RT[k] = studioEnv(false); }
  scene.environment = ENV.studio; scene.environmentIntensity = 1.0;

  /* ---------- Licht ---------- */
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8bcc2', 0.35); scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffffff', 1.9);
  key.position.set(3, 7, 4.5); key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -0.00025; key.shadow.normalBias = 0.015; key.shadow.radius = 6;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#f4f6fa', 0.5); rim.position.set(-4, 3, -4); scene.add(rim);
  // Aufheller gegenüber dem Hauptlicht (wie ein Reflektor im Fotostudio), ohne Schatten: die abgewandten Seiten
  // dunkler Produkte (Tiefschwarz, Anthrazit) saufen nicht ab, helle Produkte werden nur weicher ausgeleuchtet.
  const fill = new THREE.DirectionalLight('#f2f5fa', 0.4); fill.position.set(5, 2.2, 1.5); scene.add(fill);

  /* ---------- Boden: Schatten + Kontaktschatten ---------- */
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floorShadow.rotation.x = -Math.PI / 2; floorShadow.receiveShadow = true; floorShadow.userData.noAO = true; floorShadow.name = 'Boden'; scene.add(floorShadow);
  const scenery = new THREE.Group(); scenery.name = 'Szene'; scenery.userData.noContactShadow = true; scene.add(scenery);
  // Ein realer Boden empfängt den Richtungsschatten. Keine gestapelten Schattenbilder oder Lichthöfe.
  const CS = { group: new THREE.Group(), fit() {}, mark() {}, render() {} }; CS.group.visible = false;
  const Scenery = adapter.createScenery({ container: scenery, maxAnisotropy: () => GFX.maxAniso(), onChange: () => {
    ++materialRevision; invalidate(true); window.dispatchEvent(new Event('stage-materials-ready'));
  } });

  /* ---------- Nachbearbeitung ----------
     Zwei getrennte Pfade, damit weder Bewegung noch Stillstand Kompromisse machen:
     • Live (Bewegung): MSAA, adaptive und bewusst niedrigere Auflösung. Das Bild wird auf die Leinwand
       skaliert – die Leinwand selbst ändert ihre Größe nie (kein Neuanlegen von Puffern, kein Stocken).
       Umgebungsverdeckung bei „Hoch“ und „Ultra“ auch hier: die weichen Schatten bleiben während Tür- und
       Kamerafahrten stehen, statt beim Losfahren zu verschwinden und in der Ruhe wieder einzublenden
      . Die Last dafür trägt die geringere Live-Auflösung; scharf wird es in der Ruhe.
     • Standbild (Ruhe): Umgebungsverdeckung in nativer Bildschirmauflösung (bis 2-fache Pixeldichte),
       Subpixel-Akkumulation, weich aus dem letzten Live-Bild überblendet – kein sichtbares Umschalten.
     Die Puffer des Standbild-Pfads entstehen erst beim ersten Stillstand im 3D-Modus.                      */
  let liveComp, stillComp, gtao, liveAo, W = 1, H = 1;
  let acc = 0, dirty = true;   // akkumulierte Standbild-Durchläufe / Live-Bild veraltet
  // Beide Pfade nutzen dieselbe Verdeckung (gleiche Werte), damit Live- und Standbild gleich verschattet sind
  // (Live mit halb so vielen Abtastungen – das Entrauschen glättet es, die Helligkeit der Schatten bleibt gleich)
  function aoPass(samples = 16) {
    const p = new GTAOPass(scene, camera, W, H);
    p.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples });
    p.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples });
    p.blendIntensity = 0.55;
    return p;
  }
  function buildComposer() {
    liveComp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    liveComp.renderToScreen = false;
    liveComp.addPass(new RenderPass(scene, camera));
    liveAo = aoPass(8); liveComp.addPass(liveAo);
    liveComp.addPass(new OutputPass());
    stillComp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 }));
    stillComp.renderToScreen = false;
    stillComp.addPass(new RenderPass(scene, camera));
    gtao = aoPass();
    stillComp.addPass(gtao);
    stillComp.addPass(new OutputPass());
    applyQuality();
  }
  // Umgebungsverdeckung mit dem Bildausschnitt skalieren: nah (Schraube, Griff) feine Kontaktschatten,
  // fern weiche Verschattung zwischen Baugruppen – ein fester Radius wäre nah fleckig und fern zu schwach
  function aoFor(comp, dist) {
    const g = comp.passes.find(p => p instanceof GTAOPass); if (!g) return;
    const r = THREE.MathUtils.clamp(dist * 0.045, 0.012, 0.12);
    g.updateGtaoMaterial({ radius: r, thickness: r * 10 });
  }
  /* Adaptive Auflösung (nur Live-Pfad): sinkt die Bildrate beim Drehen unter ~45 Bilder/s, wird die Live-
     Auflösung in kleinen Stufen gesenkt; läuft es länger flüssig, steigt sie wieder. Das Standbild bleibt
     davon unberührt und entsteht immer in voller Auflösung. */
  let pendingDyn = null, basePR = 1, stillPR = 1, dyn = 1, frameEma = 16.7, lastLiveT = 0, fastFrames = 0, lastDynUp = 0;
  function sizeComposers() {
    if (!liveComp) return;
    liveComp.setPixelRatio(basePR * dyn); liveComp.setSize(W, H);
    stillComp.setPixelRatio(stillPR); stillComp.setSize(W, H);
  }
  function setDyn(v) {
    v = Math.round(Math.max(0.6, Math.min(1, v)) * 100) / 100; if (v === dyn) return; dyn = v;
    if (liveComp) { liveComp.setPixelRatio(basePR * dyn); liveComp.setSize(W, H); }
  }
  function applyQuality() {
    const q = GFX.quality.level, dpr = window.devicePixelRatio || 1;
    // Live (Bewegung) sparsam: höchstens 1,25-fache Pixeldichte (Ultra 1,5-fach) – MSAA hält die Kanten ruhig,
    // die Umgebungsverdeckung kostet so kaum mehr als früher ohne. Das ruhende Bild in nativer Schärfe
    // (Ultra bis 3-fach – auf Retina-/4K-Bildschirmen gestochen scharf, dazu 4096-px-Texturen und 32 Glättungsdurchläufe)
    basePR = q === 'standard' ? 1 : q === 'ultra' ? Math.min(dpr, 1.5) : Math.min(dpr, 1.25);
    stillPR = q === 'standard' ? 1 : q === 'ultra' ? Math.min(dpr, 3) : Math.min(dpr, 2);
    setGlbOptions({ quality: q, maxAnisotropy: GFX.maxAniso() });
    renderer.setPixelRatio(stillPR); renderer.setSize(W, H, false);
    key.shadow.mapSize.set(q === 'ultra' ? 4096 : q === 'high' ? 2048 : 1024, q === 'ultra' ? 4096 : q === 'high' ? 2048 : 1024);
    if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    if (gtao) gtao.enabled = q !== 'standard';
    if (liveAo) liveAo.enabled = q !== 'standard';
    sizeComposers();
    renderer.shadowMap.needsUpdate = true; dirty = true; acc = 0;
  }

  /* ---------- Inhalt ---------- */
  const root = new THREE.Group(); root.name = 'Konfiguration'; scene.add(root);
  const helpers = new THREE.Group(); helpers.name = 'Hilfsgeometrie'; scene.add(helpers);
  const dimGroup = new THREE.Group(); dimGroup.name = 'Bemaßung'; helpers.add(dimGroup);
  const swingGroup = new THREE.Group(); swingGroup.name = 'Schwenkbereiche'; helpers.add(swingGroup);
  const selGroup = new THREE.Group(); helpers.add(selGroup);

  /* ---------- Bewegungen (Türen, Schubladen, Auszüge, Höhenverstellung) ----------
     Jede Bewegung des 3D-Baukastens (userData.anims: { id: { label, value, set(v), openWithView } })
     läuft als gedämpfte Feder auf ihr Ziel zu (0 = zu, 1 = auf). */
  const Doors = adapter.doors || (() => {
    let list = [];
    return {
      reset() { list = []; },
      snapshot() { return { list }; },
      restore(x) { list = x.list; },
      register(id, a) {
        const door = a.door !== undefined ? !!a.door : id !== 'hoehe';
        // opens: Bewegung gehört zum Tür-Knopf „Öffnen“ (alles außer Höhenverstellung, auch eigene GLB-Animationen)
        const opens = a.opens !== undefined ? !!a.opens : door;
        const d = { id, label: a.label || id, set: a.set, ang: a.value || 0, vel: 0, target: a.value || 0, max: 1, side: door ? 'front' : 'none', door, opens, openWithView: a.openWithView !== false && door, anim: a, range: a.range, limitReason: 'Anschlag' };
        try { a.set(d.ang); } catch (e) {}
        list.push(d); return d;
      },
      tip: () => [0, 0],
      finalize() {},
      get list() { return list; },
      setAll(side, open) { for (const d of list) if (d.door && (side === 'all' || side === 'front' || d.id === side)) d.target = open ? d.max : 0; },
      set(id, v) { const d = list.find(x => x.id === id); if (d) d.target = Math.max(0, Math.min(1, v)); return d; },
      toggle(d) { d.target = d.target > 0.01 ? 0 : d.max; },
      anyMoving: () => list.some(d => Math.abs(d.vel) > 1e-3 || Math.abs(d.target - d.ang) > 1e-3),
      step(dt) {
        const k = 34, c = 2 * Math.sqrt(k) * 0.9;
        for (const d of list) {
          if (Math.abs(d.target - d.ang) < 1e-4 && Math.abs(d.vel) < 1e-4) { if (d.ang !== d.target) { d.ang = d.target; d.vel = 0; d.anim.value = d.ang; try { d.set(d.ang); } catch (e) {} } continue; }
          const acc = k * (d.target - d.ang) - c * d.vel;
          let vel = d.vel + acc * dt, ang = d.ang + vel * dt;
          if (ang > d.max) { ang = d.max; vel = -vel * 0.18; }
          if (ang < 0) { ang = 0; vel = 0; }
          d.vel = vel; d.ang = ang; d.anim.value = ang;
          try { d.set(ang); } catch (e) {}
        }
      },
    };
  })();

  /* ---------- Bemaßung (technische Darstellung) ---------- */
  const Dims = (() => {
    const arrowGeo = new THREE.ConeGeometry(mm(9), mm(34), 14);
    const materials = new Map(); let opacity = 0, transition = null, wanted = false;
    function fadeMaterial(source) { if (!materials.has(source)) { const m = source.clone(); m.transparent = true; m.depthWrite = false; m.opacity = opacity; materials.set(source, m); } return materials.get(source); }
    function paint(value) { opacity = value; dimGroup.visible = value > .001; for (const m of materials.values()) m.opacity = value; dimGroup.children.forEach(o => { if (o.element) o.element.style.opacity = String(value); }); }
    function show(on, immediate = false) {
      if (wanted === on && !immediate) return; wanted = on;
      if (immediate || reduceMotion()) { transition = null; paint(on ? 1 : 0); }
      else { transition = { from: opacity, to: on ? 1 : 0, start: performance.now() }; if (on) dimGroup.visible = true; }
      invalidate();
    }
    function step(now) { if (!transition) return false; const t = elapsedProgress(transition.start, now, 280), k = t * t * (3 - 2 * t); paint(transition.from + (transition.to - transition.from) * k); if (t === 1) transition = null; return true; }
    function label(text, pos, cls = '') { const el = document.createElement('div'); el.className = 'dim-tag ' + cls; el.textContent = text; el.style.opacity = String(opacity); const o = new CSS2DObject(el); o.position.copy(pos); dimGroup.add(o); return o; }
    function line(pts, mat = M.dimLine) { const g = new THREE.BufferGeometry().setFromPoints(pts); const l = new THREE.Line(g, fadeMaterial(mat)); l.renderOrder = 20; l.userData.noContactShadow = true; dimGroup.add(l); return l; }
    function arrow(p, dir) { const m = new THREE.Mesh(arrowGeo, fadeMaterial(M.dimMesh)); m.position.copy(p).addScaledVector(dir, -mm(17)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.renderOrder = 21; dimGroup.add(m); }
    // Maßkette a→b, versetzt um off (Vektor), mit Hilfslinien
    function dim(a, b, off, text, cls, lage = 0.5) {   // lage: Stelle der Maßzahl auf der Linie (0…1)
      const A = a.clone().add(off), B = b.clone().add(off);
      line([a, A.clone().addScaledVector(off.clone().normalize(), mm(30))]); line([b, B.clone().addScaledVector(off.clone().normalize(), mm(30))]);
      line([A, B]);
      const d = B.clone().sub(A).normalize(); arrow(A, d.clone().negate()); arrow(B, d);
      label(text, A.clone().lerp(B, lage), cls);
    }
    function clear() { while (dimGroup.children.length) { const c = dimGroup.children[0]; dimGroup.remove(c); if (c.geometry && c.geometry !== arrowGeo) c.geometry.dispose(); } while (swingGroup.children.length) { const c = swingGroup.children[0]; swingGroup.remove(c); c.geometry && c.geometry.dispose(); } }
    function swings() { adapter.drawSwings?.({ Doors, swingGroup, M }); }
    return { dim, label, line, clear, swings, show, step };
  })();

  /* ---------- Kamera ---------- */
  const VIEWS = { front: [0, 0.08, 1], iso: [0.92, 0.46, 1.28], iso2: [-0.92, 0.46, 1.28], side: [1, 0.08, 0.0001], left: [-1, 0.08, 0.0001], rear: [0, 0.1, -1], top: [0.0001, 1, 0.0001], bottom: [0.0001, -1, 0.0001], detail: [0.55, 0.12, 1] };
  let tween = null, current = 'iso';
  function frameBox(box, view = current, dur = 900, pad = 1.08) {
    controls.stopMotion();
    if (typeof view === 'string') current = view;
    const p = poseForBox(box, view, pad, camera.aspect);
    const pos = p.position, c = p.target;
    if (!dur) { camera.position.copy(pos); controls.target.copy(c); controls.sync(); return; }
    tween = { t: 0, dur: dur / 1000, p0: camera.position.clone(), p1: pos, t0: controls.target.clone(), t1: c };
  }
  // Kameraposition, die die Box vollständig zeigt (Richtung als Ansichtsname oder Vektor)
  function poseForBox(box, view, pad = 1.08, aspect = camera.aspect) {
    const c = box.getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(...(typeof view === 'string' ? VIEWS[view] : view)).normalize();
    const vF = THREE.MathUtils.degToRad(camera.fov), hF = 2 * Math.atan(Math.tan(vF / 2) * aspect);
    // Projektion der Box-Ecken auf die Bildebene für engen, aber vollständigen Rahmen
    const up = Math.abs(dir.y) > 0.99 ? new THREE.Vector3(0, 0, dir.y > 0 ? -1 : 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, dir).normalize(), up2 = new THREE.Vector3().crossVectors(dir, right).normalize();
    let dist = 0;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).sub(c);
      const depth = p.dot(dir), px = Math.abs(p.dot(right)), py = Math.abs(p.dot(up2));
      dist = Math.max(dist, px / Math.tan(hF / 2) + depth, py / Math.tan(vF / 2) + depth);
    }
    dist *= pad;
    const pos = c.clone().addScaledVector(dir, dist);
    if (pos.y < 0.12 && dir.y > -0.5) pos.y = 0.12;   // Ansichten über dem Boden – außer ausdrücklich von unten
    return { position: pos, target: c };
  }
  // Kamerarahmen: nur Produkte, keine Hilfsobjekte (Wand, Boden)
  let baseBox = null, r0 = null, r0Box = null;
  function contentBox() {
    const b = new THREE.Box3(); root.updateMatrixWorld(true);
    root.traverse(o => { if (!o.isMesh && !o.isInstancedMesh) return; let p = o; while (p && p !== root) { if (p.userData.noFit) return; p = p.parent; } b.expandByObject(o, false); });
    return b;
  }
  // Freiraum für Titelblock (oben) und Werkzeugleiste (unten) der Bühne
  function fit(view = current, dur = 900, tight = false) { const b = contentBox(); if (b.isEmpty()) return; const h = b.max.y - b.min.y; if (view !== 'top' && !tight) { b.max.y += h * 0.05; b.min.y -= h * 0.05; } frameBox(b, view, dur, tight ? 1.04 : 1.08); }
  function focusObject(obj, dur = 900) { const b = new THREE.Box3().setFromObject(obj); b.expandByScalar(0.08); frameBox(b, 'detail', dur, 1.25); }

  /* ---------- Interaktion ---------- */
  const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.004; ray.layers.set(1);   // nur Trefferkörper (Geräte, Türen, Gangtüren, Kühlgeräte) – Mikrosekunden statt ~150 ms
  const ptr = new THREE.Vector2(), interactionIndex = createInteractionIndex();
  let onPick = () => {}, onHover = () => {}, down = null, hoverEvt = null;
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld(); root.updateMatrixWorld(true);
    ray.setFromCamera(ptr, camera);
    const tp = performance.now();
    const hits = interactionIndex.hits(ray);
    stats.pickMs = +(performance.now() - tp).toFixed(1);
    for (const h of hits) {
      let o = h.object, ok = true; while (o) { if (!o.visible) { ok = false; break; } o = o.parent; } if (!ok) continue;
      let n = h.object; while (n && !n.userData.pick) n = n.parent;
      if (n) return { obj: n, info: n.userData.pick, point: h.point };
    }
    return null;
  }
  const exact = new THREE.Raycaster();
  function frontMost(h, ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    exact.setFromCamera(ptr, camera); exact.far = camera.position.distanceTo(h.point) + .01;
    for (const x of exact.intersectObject(root, true)) {
      if (!x.object.isMesh || x.object.material?.visible === false || !visibleObject(x.object)) continue;
      for (let o = x.object; o; o = o.parent) if (o === h.obj) return true;
      return false;
    }
    return true;
  }
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; controls.autoRotate = false; });
  /* Zeigerverlust beendet die Geste zuverlässig, ohne alte Bewegungsimpulse. */
  function releaseControls() { controls.cancelInteraction(); }
  addEventListener('blur', () => { releaseControls(); wheelMotion.reset(); down = null; hoverEvt = null; });
  renderer.domElement.addEventListener('pointercancel', () => { down = null; hoverEvt = null; });
  renderer.domElement.addEventListener('pointermove', e => { if (!down) hoverEvt = e; else if (hoverEvt !== null) { hoverEvt = null; onHover(null); } });
  renderer.domElement.addEventListener('pointerleave', () => { hoverEvt = null; onHover(null); });
  /* ---------- Cursorzoom und bleibender Drehpunkt ----------
     Der getroffene Produktpunkt wird Drehpunkt, ohne die Blickrichtung oder
     seine Bildschirmposition zu ändern. Herauszoomen führt stufenlos zur Mitte. */
  let zoomReturn = null, wheelFocus = null;
  function orbitAnchor() { return baseBox && !baseBox.isEmpty() ? baseBox.getCenter(new THREE.Vector3()) : controls.target.clone(); }
  const focusRay = new THREE.Raycaster(), focusPointer = new THREE.Vector2(), focusPlane = new THREE.Plane();
  focusRay.layers.set(1);
  function cursorFocus(x, y) {
    const r = renderer.domElement.getBoundingClientRect();
    focusPointer.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2);
    camera.updateMatrixWorld(); root.updateMatrixWorld(true); focusRay.setFromCamera(focusPointer, camera);
    const hit = interactionIndex.hits(focusRay).find(h => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; });
    if (hit) return hit.point.clone();
    focusPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), controls.target);
    const point = focusRay.ray.intersectPlane(focusPlane, new THREE.Vector3()) || controls.target.clone();
    // Leere Bildbereiche bleiben erreichbar, aber der Drehpunkt nie weit neben dem Produkt.
    if (baseBox && !baseBox.isEmpty()) baseBox.clampPoint(point, point);
    return point;
  }
  function beginReturn() {
    if (zoomReturn) return;
    const distance = camera.position.distanceTo(controls.target);
    const dir = camera.position.clone().sub(controls.target).normalize();
    const fit = baseBox && !baseBox.isEmpty() ? fitFrame(baseBox, dir).dist : distance * 1.5;
    zoomReturn = { start: distance, finish: Math.max(distance * 1.35, fit * .92), weight: 0 };
  }
  renderer.domElement.addEventListener('pointerdown', () => {
    wheelMotion.reset(); zoomReturn = null; wheelFocus = null; cameraVelocity = null;
  }, { capture: true });
  // Alle Rad-/Trackpad-Impulse gehen durch denselben zeitbasierten Verlauf.
  // Eine einzige Eingabeintegration pro Bild, unabhängig von der Zeiger-Abtastrate.
  const wheelMotion = createWheelMotion();
  renderer.domElement.addEventListener('wheel', e => {
    e.preventDefault(); e.stopImmediatePropagation();
    if (!controls.enabled || !controls.enableZoom) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1) * (e.ctrlKey ? 10 : 1);
    tween = null; cameraVelocity = null; controls.autoRotate = false; if (!wheelMotion.active) controls.stopMotion();
    const now = performance.now();
    if (px < 0) {
      if (!wheelFocus || now - wheelFocus.time > 220 || Math.hypot(e.clientX - wheelFocus.x, e.clientY - wheelFocus.y) > 18) {
        wheelFocus = { x: e.clientX, y: e.clientY, point: cursorFocus(e.clientX, e.clientY), time: now };
      }
      wheelFocus.time = now; zoomReturn = null; controls.setPivot(wheelFocus.point);
    } else if (px > 0) { wheelFocus = null; beginReturn(); }
    wheelMotion.push(Math.max(-480, Math.min(480, px)), now);
    lastInput = performance.now(); invalidate();
  }, { capture: true, passive: false });
  const wrapEl = host.parentElement;
  // Überlagerungen der Bühne (Klickpunkte, Werkzeugleiste, Hinweise): Rad an das Modell weiterreichen statt an die Seite
  wrapEl.addEventListener('wheel', e => {
    if (e.target === renderer.domElement || e.__smooth || (e.target.closest && e.target.closest('.scene-panel'))) return;
    e.preventDefault();
    renderer.domElement.dispatchEvent(new WheelEvent('wheel', { deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, clientX: e.clientX, clientY: e.clientY, ctrlKey: e.ctrlKey, metaKey: e.metaKey, cancelable: true }));
  }, { passive: false });
  // Safari: Pinch-Geste über der Ansicht ist Modell-Zoom, kein Seitenzoom
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) wrapEl.addEventListener(t, e => e.preventDefault(), { passive: false });
  let overStage = false;
  wrapEl.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') overStage = true; });
  wrapEl.addEventListener('pointerleave', () => { overStage = false; });
  addEventListener('keydown', e => {
    if (!overStage || !(e.ctrlKey || e.metaKey) || !controls.enabled || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
    if (!['+', '=', '-', '0'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === '0') { applyShot(SHOTS[current] ? current : 'hero', { dur: 700 }); return; }
    zoomBy(e.key === '-' ? 1.18 : 0.85);
  }, { capture: true });
  const zoomCoefficient = -Math.log(.95) * .01;
  // Touch und Tastatur benutzen denselben zeitbasierten Zoom wie das Mausrad.
  controls.onZoom = (logFactor, x, y) => {
    const scale = zoomCoefficient * controls.zoomSpeed;
    renderer.domElement.dispatchEvent(new WheelEvent('wheel', { deltaY: logFactor / scale, clientX: x, clientY: y, cancelable: true }));
  };
  function stepWheel(now) {
    if (!wheelMotion.active) return false;
    const delta = wheelMotion.sample(now, reduceMotion());
    if (Math.abs(delta) < 1e-8) return true;
    const factor = Math.exp(delta * zoomCoefficient * controls.zoomSpeed);
    const ratio = controls.dolly(factor);
    if (delta > 0 && zoomReturn) {
      // Rückführung wächst mit dem tatsächlichen Herauszoomen. Ein kleiner
      // Radimpuls löst keine unabhängige seitliche 360-ms-Kamerafahrt mehr aus.
      const distance = camera.position.distanceTo(controls.target);
      const progress = THREE.MathUtils.clamp(Math.log(distance / zoomReturn.start) / Math.log(zoomReturn.finish / zoomReturn.start), 0, 1);
      const weight = progress * progress * (3 - 2 * progress);
      const step = (weight - zoomReturn.weight) / Math.max(1e-8, 1 - zoomReturn.weight);
      const shift = orbitAnchor().sub(controls.target).multiplyScalar(Math.max(0, step));
      controls.shift(shift);
      controls.pivot.lerp(orbitAnchor(), Math.max(0, step));
      zoomReturn.weight = weight;
    }
    if (Math.abs(ratio - 1) < 1e-10) wheelMotion.reset();
    return true;
  }
  function flyTo(point, dist, dur = 700) {
    controls.stopMotion();
    const dir = camera.position.clone().sub(controls.target).normalize();
    const p1 = point.clone().addScaledVector(dir, dist);
    tween = { t: 0, dur: dur / 1000, p0: camera.position.clone(), p1, t0: controls.target.clone(), t1: point.clone() };
    invalidate();
  }
  /* ---------- Klickpunkte (nur im 3D-Modus) ----------
     Der Baukasten meldet bewegliche Teile mit Punkt (userData.hotspots: { anim, obj, at, n, label }). Ein kleiner,
     ruhig pulsierender Punkt zeigt, was sich anklicken lässt; er folgt dem Teil (auch der aufschwingenden Tür) und
     verschwindet, wenn die Fläche von der Kamera abgewandt ist. Klick öffnet bzw. schließt. Keine Last im Ruhezustand:
     Positionen werden nur in Bildern berechnet, die ohnehin neu entstehen. */
  let onHotspot = () => {};
  const HS = createModelButtonLayer(THREE, host, camera, id => onHotspot({ anim: id }), id => Doors.list.find(d => d.id === id), () => root);
  HS.onHit = fn => { onHotspot = fn; };
  renderer.domElement.addEventListener('pointerup', e => {
    const d = down; down = null;
    if (!d || controls.dragged || e.button !== 0 || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return;
    let h = pick(e);
    // GLB-Bauteile: nur auslösen, wenn das Teil wirklich vorne liegt (kein Klick durch den Korpus hindurch)
    if (h?.info.kind === 'motion' && !frontMost(h, e)) h = null;
    // Bewegliche Teile reagieren direkt auf Klick – genau wie ihr Drückpunkt (Racktüren, Gangtüren)
    const door = h?.obj.userData.door;
    if (door && typeof door === 'object' && Doors.list.includes(door)) { Doors.toggle(door); invalidate(true); }
    else if (h?.info.kind === 'aisleDoor' && h.obj.userData.aisle && typeof h.obj.userData.aisle === 'object') { const a = h.obj.userData.aisle; a.target = a.target > 0.5 ? 0 : 1; invalidate(true); }
    onPick(h);
  });

  /* ---------- Größe & Loop ---------- */
  /* Fenster schmaler oder breiter ziehen: Modell und Blick bleiben, nur das Format ändert sich. Eine neue Leinwandgröße
     leert die Leinwand – deshalb wird das neue Bild noch in derselben Bildschirmaktualisierung gezeichnet (ResizeObserver
     läuft nach dem Layout und vor dem Malen), sonst blitzt bei jedem Schritt ein leeres Bild auf. Gleiche Größe: nichts tun
     (canvas.width neu setzen leert die Leinwand auch ohne Änderung). Das Standbild folgt wie sonst, sobald das Ziehen ruht.
     adapter.onResize: Bildausschnitt der Seite neu einpassen, bevor gezeichnet wird. */
  function resize(force = false) {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);   // Layoutgröße – unabhängig von Einblend-Animationen (transform)
    if (!force && w === W && h === H && liveComp) return false;
    W = w; H = h;
    renderer.setSize(W, H, false); labels.setSize(W, H);
    camera.aspect = W / H;
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    sizeComposers();
    dirty = true; acc = 0;
    if (liveComp) { try { adapter.onResize?.({ width: W, height: H }); } catch (e) { console.warn(e); } drawNow(); }
    return true;
  }
  // Sofort ein Live-Bild zeichnen (außerhalb der Schleife), wenn die Bühne gerade überhaupt zeichnet
  function drawNow() {
    if (!liveComp || paused || !live || document.hidden || ctxLost || exporting) return;
    dirty = true;
    try { frame(performance.now()); } catch (e) { recoverFrame(e); }
  }
  new ResizeObserver(() => resize()).observe(host);
  resize(); buildComposer();

  /* ---------- Schattenkarte: Ausschnitt folgt dem Zoom ----------
     Gesamtansicht: eine Karte über die ganze Aufstellung. Beim Heranzoomen konzentriert sich dieselbe Karte
     auf den Blickbereich (quantisiert, damit sie nur selten neu entsteht) → scharfe Schatten an Griff,
     Scharnier und Schrauben ohne größere Karte und ohne Mehrlast. */
  /* In Bewegung wird die (bis 4096 px große) Karte nie stufenweise neu berechnet – das war die Ursache der Ruckler
     beim Herauszoomen. Verlässt der Blick den Ausschnitt, wächst er in EINEM Schritt auf die Gesamtansicht;
     das Verdichten auf den Nahbereich folgt erst, wenn die Ansicht ruht. */
  let shadowFull = null, shadowKey = '', shadowE = 0;
  const shadowC = new THREE.Vector3();
  const SUN = new THREE.Vector3(-2.6, 8, 4.4);
  function fitShadow(pos = camera.position, tgt = controls.target, moving = false) {
    if (!shadowFull) return;
    let e = shadowFull.e, c = shadowFull.c;
    const want = Math.max(0.45, pos.distanceTo(tgt) * 1.5);
    if (want < e * 0.6) {
      e = Math.pow(1.4, Math.ceil(Math.log(want) / Math.log(1.4)));
      const q = e * 0.25; c = new THREE.Vector3(Math.round(tgt.x / q) * q, Math.round(tgt.y / q) * q, Math.round(tgt.z / q) * q);
    }
    if (moving && shadowKey) {
      if (want <= shadowE * 1.2 && Math.hypot(tgt.x - shadowC.x, tgt.z - shadowC.z) < shadowE * 0.6) return;
      e = shadowFull.e; c = shadowFull.c;
    }
    const k = `${c.x.toFixed(3)}|${c.y.toFixed(3)}|${c.z.toFixed(3)}|${e.toFixed(3)}`; if (k === shadowKey) return; shadowKey = k; shadowE = e; shadowC.copy(c);
    const sc = key.shadow.camera; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 0.5; sc.far = 40; sc.updateProjectionMatrix();
    key.position.copy(c).add(SUN); key.target.position.copy(c); key.target.updateMatrixWorld();
    key.shadow.normalBias = Math.max(0.0025, 0.015 * e / shadowFull.e);
    renderer.shadowMap.needsUpdate = true;
  }

  const spinners = [], aisleDoors = [];
  // Einhausungstüren: Schiebetür (Feder-Dämpfer auf dem Laufweg) bzw. Flügeltür (bis 85°)
  function stepAisle(dt) {
    let moving = false;
    for (const pv of aisleDoors) {
      const a = pv.userData.aisle; a.vel = a.vel || 0;
      if (Math.abs(a.target - a.open) < 1e-4 && Math.abs(a.vel) < 1e-4) continue;
      moving = true;
      const k = a.mode === 'slide' ? 22 : 30, c = 2 * Math.sqrt(k) * 0.95;
      a.vel += (k * (a.target - a.open) - c * a.vel) * dt; a.open = Math.min(1, Math.max(0, a.open + a.vel * dt));
      if (a.mode === 'slide') pv.position.z = a.base + a.dir * a.dist * a.open;
      else pv.rotation.y = a.dir * a.max * a.open;
    }
    return moving;
  }
  function setAisle(open) { for (const pv of aisleDoors) pv.userData.aisle.target = open ? 1 : 0; }
  /* Kamerafahrten auf einer Kreisbahn um das Objekt (Winkel, Höhe und Abstand werden getrennt interpoliert, der
     Abstand logarithmisch) – die Kamera schwebt um den Schrank herum, statt geradlinig hindurch oder daran vorbei. */
  let cameraVelocity = null;
  function tweenPose(tw, progress, now) {
    if (!tw.path0) {
      const a = new THREE.Spherical().setFromVector3(tw.p0.clone().sub(tw.t0));
      const b = new THREE.Spherical().setFromVector3(tw.p1.clone().sub(tw.t1));
      tw.path0 = [a.theta, a.phi, Math.log(Math.max(a.radius, 1e-4)), ...tw.t0.toArray()];
      tw.path1 = [nearestAngle(a.theta, b.theta), b.phi, Math.log(Math.max(b.radius, 1e-4)), ...tw.t1.toArray()];
      tw.velocity0 = cameraVelocity && now - cameraVelocity.time < 80 ? cameraVelocity.value : [];
    }
    const sample = sampleCameraPath(tw.path0, tw.path1, tw.velocity0, progress, tw.dur);
    const [theta, phi, radius, x, y, z] = sample.position;
    controls.target.set(x, y, z);
    camera.position.setFromSphericalCoords(Math.exp(radius), THREE.MathUtils.clamp(phi, 1e-5, Math.PI - 1e-5), theta).add(controls.target);
    cameraVelocity = { time: now, value: sample.velocity };
  }
  const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stepTo(p1, t1) {
    controls.stopMotion();
    if (!live || reduceMotion()) { tween = null; cameraVelocity = null; camera.position.copy(p1); controls.target.copy(t1); controls.sync(); invalidate(); return; }
    tween = { t: 0, dur: 0.28, p0: camera.position.clone(), p1, t0: controls.target.clone(), t1 }; invalidate();
  }
  function zoomBy(factor) {
    controls.userInput();
    tween = null; cameraVelocity = null; controls.stopMotion();
    if (factor > 1) beginReturn(); else zoomReturn = null;
    wheelMotion.push(Math.log(factor) / (zoomCoefficient * controls.zoomSpeed), performance.now());
    lastInput = performance.now(); invalidate();
  }
  let paused = false;

  /* ---------- Bildaufbau ----------
     Live-Bild während Bewegung (ohne Umgebungsverdeckung, volle Bildrate), danach
     Akkumulation: pro Bild ein Subpixel-versetzter Durchlauf (Halton 2/3) mit GTAO,
     gemittelt in einem Float-Puffer → rauschfreies, perfekt geglättetes Standbild.
     Ist das Standbild fertig, ruht die GPU bis zur nächsten Änderung.            */
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const REST_MS = 140;   // so lange ohne Änderung gilt die Ansicht als ruhend → Standbild wird verfeinert
  const FADE = 6;        // Standbild-Durchläufe, über die aus dem Live-Bild überblendet wird
  const accSamples = () => ({ standard: 4, high: 20, ultra: 32 }[GFX.quality.level] || 12);
  function invalidate(shadows = false) { dirty = true; acc = 0; if (shadows) { renderer.shadowMap.needsUpdate = true; CS.mark(); } }
  controls.addEventListener('change', () => invalidate());
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const blendMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uOpacity: { value: 1 } }, vertexShader: VS,
    fragmentShader: 'uniform sampler2D tSrc; uniform float uOpacity; varying vec2 vUv; void main() { gl_FragColor = texture2D(tSrc, vUv); }',
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor });
  const copyMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: VS, fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; void main() { gl_FragColor = texture2D(tSrc, vUv); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  // Überblendung Live → Standbild (weicher Übergang statt Aufspringen von Kantenglättung und Verschattung)
  const fadeMat = new THREE.ShaderMaterial({ uniforms: { tLive: { value: null }, tAcc: { value: null }, uMix: { value: 1 } }, vertexShader: VS,
    fragmentShader: 'uniform sampler2D tLive; uniform sampler2D tAcc; uniform float uMix; varying vec2 vUv; void main() { gl_FragColor = mix(texture2D(tLive, vUv), texture2D(tAcc, vUv), uMix); }',
    depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat); quad.frustumCulled = false;
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  let accRT = null;
  function accTarget(w, h) { if (!accRT || accRT.width !== w || accRT.height !== h) { if (accRT) accRT.dispose(); accRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); } return accRT; }
  // Ein Akkumulationsschritt: Composer mit Subpixel-Versatz rendern und gewichtet in den Akkumulator mischen
  function accumulate(comp, i, w, h, rt) {
    camera.setViewOffset(w, h, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, w, h);
    comp.renderToScreen = false; comp.render();
    camera.clearViewOffset();
    quad.material = blendMat; blendMat.uniforms.tSrc.value = comp.readBuffer.texture; blendMat.blendAlpha = 1 / (i + 1);   // gleitender Mittelwert: neu·1/(n+1) + alt·n/(n+1)
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(rt); renderer.render(quadScene, quadCam);
    renderer.autoClear = ac; renderer.setRenderTarget(null);
  }
  function present(tex, mat = copyMat) { quad.material = mat; if (mat === copyMat) copyMat.uniforms.tSrc.value = tex; renderer.setRenderTarget(null); renderer.render(quadScene, quadCam); }
  // Live-Bild: Composer in (adaptiver) Live-Auflösung, auf die Leinwand skaliert
  function renderLive(show = true) { liveComp.render(); if (show) present(liveComp.readBuffer.texture); }
  // Neue Ausstattung ist vor dem Tausch vollständig vorbereitet. Es bleibt genau
  // eine räumlich konsistente Live-Ansicht; kein altes Standbild über der Kamerafahrt.
  // Maßketten-Beschriftungen nur rechnen, wenn welche existieren (sonst kein Durchlauf durch die ganze Szene)
  function renderLabels() { if (dimGroup.children.length || swingGroup.children.length) labels.render(helpers, camera); }

  /* GPU-Schonung (der eigene Rechner soll kaum Last haben):
     • Galerie-Modus: die Live-Bühne rechnet überhaupt nicht – Szene und Shader liegen nur bereit.
     • 3D-Modus: ein Live-Bild nur, wenn sich etwas bewegt oder geändert hat, im Takt des Bildschirms.
       Ruht die Ansicht, wird sie in wenigen Durchläufen
       zum Standbild verfeinert; danach steht die GPU still. Verdeckter Tab: kein Rendern. */
  let live = false, lastRenderT = 0, lastChange = 0, liveSince = 0;
  // Ausschnitt-Zoom (Telefon: schwebendes Fenster zeigt nur das mittlere Band der Leinwand)
  // zoomKick: Ausschnitt hat sich durch Scrollen geändert – dieses Bild sofort zeichnen, auch während UI-Einblendungen
  let zoomAnim = null, zoomKick = false;
  function setViewZoom(z, dur = 0) {
    if (reduceMotion() || !dur || !live) { zoomAnim = null; if (camera.zoom === z) return; camera.zoom = z; camera.updateProjectionMatrix(); zoomKick = true; invalidate(); return; }
    zoomAnim = { from: camera.zoom, to: z, t0: performance.now(), dur }; invalidate();
  }
  let ctxLost = false, ctxEpoch = 0, exporting = false, errN = 0, errUntil = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (paused || !live || document.hidden || ctxLost || exporting || now < errUntil) return;
    // UI-Einblendungen haben Vorrang vor freiwilliger Standbildverfeinerung.
    // Eine echte Kamera- oder Türbewegung läuft weiterhin im Bildschirmtakt.
    if (now < (getApp().motionUntil || 0) && !tween && !zoomAnim && !zoomKick && !wheelMotion.active && !controls.interacting && !Doors.anyMoving()) return;
    // Ein fehlerhaftes Einzelbild darf die Bühne nie anhalten: Zustand bereinigen, kurz aussetzen, erneut versuchen
    try { frame(now); errN = 0; }
    catch (e) { recoverFrame(e); errUntil = now + Math.min(2000, 120 * errN); }
  }
  function recoverFrame(e) {
    errN++;
    if (errN <= 3 || errN % 50 === 0) console.error('3D-Ansicht: Bild konnte nicht berechnet werden', e);
    try { camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.setRenderTarget(null); } catch (_) {}
    renderer.autoClear = true; scene.overrideMaterial = null; helpers.visible = true;
    if (errN > 2) tween = null;
    dirty = true; acc = 0;
  }
  function frame(now) {
    // Jede verfügbare Bildschirmaktualisierung nutzen; die GPU ruht weiterhin ohne Änderungen.
    const inputDt = Math.min(.25, (now - (lastRenderT || now - 16.7)) / 1000);
    const dt = Math.min(inputDt, 1 / 20);
    lastRenderT = now;
    let moving = false;
    // Bildausschnitt des schwebenden Fensters: weicher Zoom um die Bildmitte, ohne Leinwand neu anzulegen
    zoomKick = false;
    if (zoomAnim) { const k = elapsedProgress(zoomAnim.t0, now, zoomAnim.dur), e = 1 - Math.pow(1 - k, 3); camera.zoom = zoomAnim.from + (zoomAnim.to - zoomAnim.from) * e; camera.updateProjectionMatrix(); if (k >= 1) zoomAnim = null; moving = true; }
    if (tween) { tween.started ??= now - dt * 1000; tween.t = elapsedProgress(tween.started, now, tween.dur * 1000); tweenPose(tween, tween.t, now); if (tween.t >= 1) { const th = tween.then; tween = null; cameraVelocity = null; controls.sync(); if (th) th(); } moving = true; }
    // Nachlauf der Kamera in Echtzeit statt je Bild – gleiches Gefühl bei 60, 75 oder 90 Bildern/s
    if (stepWheel(now)) moving = true;
    if (controls.update(inputDt, reduceMotion())) moving = true;
    if (Dims.step(now)) moving = true;
    // Nahbereich: Clipping-Ebenen mit dem Abstand mitführen (Makro bis 3 cm ohne Abschneiden, fern ohne Z-Flimmern)
    { const d = camera.position.distanceTo(controls.target); const n = THREE.MathUtils.clamp(d * 0.012, 0.0015, 0.05); if (Math.abs(n - camera.near) / camera.near > 0.1) { camera.near = n; camera.far = Math.max(60, d * 60); camera.updateProjectionMatrix(); } }
    if (Doors.anyMoving()) { Doors.step(dt); renderer.shadowMap.needsUpdate = true; CS.mark(); moving = true; }
    if (stepAisle(dt)) { renderer.shadowMap.needsUpdate = true; CS.mark(); moving = true; }
    if (hoverEvt) { onHover(pick(hoverEvt), hoverEvt); hoverEvt = null; }
    // Kulisse mit Sichtregeln (z. B. Räume des Kleiderspinds): Teile vor dem Produkt weich aus- und einblenden
    if (Scenery.blick) { const s = Scenery.blick(camera, dt * 1000); if (s) { moving = true; if (s > 1) { renderer.shadowMap.needsUpdate = true; CS.mark(); } } }
    if (moving) { invalidate(); if (!camMoving) { camMoving = true; camEvt('move'); } }
    if (dirty) {
      dirty = false; acc = 0;
      // Bildrate messen, solange ohne Pause gerendert wird; Live-Auflösung behutsam anpassen
      if (lastLiveT && now - lastLiveT < 80 && now - liveSince > 1500) {   // Anlaufphase (Shader, Uploads) nicht werten
        frameEma = frameEma * 0.85 + (now - lastLiveT) * 0.15;
        // Neue Puffergrößen nie mitten in einer Geste anlegen (sichtbares Stocken): erst in der nächsten Ruhepause –
        // außer die Bildrate ist so schlecht, dass das Stocken ohnehin sichtbar ist.
        const base = pendingDyn ?? dyn;
        if (frameEma > 24 && base > 0.6) { pendingDyn = Math.max(0.6, base - 0.15); if (frameEma > 40) { setDyn(pendingDyn); pendingDyn = null; } frameEma = 16.7; fastFrames = 0; }
        else if (frameEma < 18.5 && base < 1) { if (++fastFrames > 90 && now - lastDynUp > 2000) { pendingDyn = Math.min(1, base + 0.1); lastDynUp = now; fastFrames = 0; } }
        else fastFrames = 0;
      }
      lastLiveT = now; lastChange = now; stats.scale = dyn;
      for (const s of spinners) s.rotation.z += dt * s.userData.spin;
      fitShadow(undefined, undefined, moving); CS.render();
      if (liveAo?.enabled) aoFor(liveComp, camera.position.distanceTo(controls.target));
      renderLive(); renderLabels(); HS.update();
      stats.live++;
      return;
    }
    if (now - lastChange < REST_MS) return;   // Ruhe abwarten – bis dahin arbeitet die GPU nicht
    if (camMoving) { camMoving = false; camEvt('rest'); }
    // Ruhe: aufgeschobene Auflösungsstufe übernehmen und den Schattenausschnitt auf den Blick verdichten
    // (neue Live-Puffer sind leer → einmal unsichtbar füllen, damit die Überblendung nicht aus Schwarz startet)
    if (pendingDyn !== null && acc === 0) { setDyn(pendingDyn); pendingDyn = null; renderLive(false); }
    if (acc === 0) fitShadow();
    if (acc < accSamples()) {
      const size = renderer.getDrawingBufferSize(tmpSize);
      const rt = accTarget(size.x, size.y);
      if (acc === 0) { aoFor(stillComp, camera.position.distanceTo(controls.target)); CS.render(); HS.update(true); }
      accumulate(stillComp, acc, size.x, size.y, rt);
      acc++; stats.acc++;
      fadeMat.uniforms.tLive.value = liveComp.readBuffer.texture; fadeMat.uniforms.tAcc.value = rt.texture;
      fadeMat.uniforms.uMix.value = Math.min(1, acc / Math.min(FADE, accSamples()));
      present(null, fadeMat);
    }
  }
  const tmpSize = new THREE.Vector2();
  const stats = { live: 0, acc: 0 };
  let camMoving = false, camFns = [];
  const camEvt = st => { for (const f of camFns) try { f(st); } catch (e) { console.warn(e); } };

  /* ---------- Eingaben ----------
     Die 3D-Ansicht ist ausschließlich live und frei steuerbar – keine Ebene darüber fängt den Zeiger ab,
     und die Kamera rastet nie auf feste Stufen ein (feste Positionen gibt es nur über die Bildleiste). */
  let lastInput = 0;
  ['pointerdown', 'wheel', 'keydown'].forEach(t => host.addEventListener(t, () => { lastInput = performance.now(); }, { passive: true }));
  controls.addEventListener('input', () => { lastInput = performance.now(); getApp().lastInput = lastInput; });
  controls.addEventListener('start', () => { lastInput = performance.now(); tween = null; cameraVelocity = null; });   // eigenes Drehen/Zoomen beendet jede Kamerafahrt sofort
  // Umlaufbahn um die Aufstellung: Abstand, aus dem die Kulisse bemessen wird
  function orbit() {
    const b = baseBox && !baseBox.isEmpty() ? baseBox : contentBox(); if (b.isEmpty()) return null;
    const sph = b.getBoundingSphere(new THREE.Sphere());
    return { c: sph.center.clone(), dist: sph.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov) / 2) * 1.12 };
  }
  /* ---------- Ansichten: feste Kameraposen für vorberechnete Standbilder ----------
     Jede Ansicht legt Kamerarichtung, Bildausschnitt und Türstellung fest. Die Standbilder werden
     im Leerlauf in Häppchen berechnet (keine Ruckler) und von der Oberfläche überblendet; darunter
     steht die Live-Kamera exakt an derselben Stelle, sodass Ziehen/Zoomen nahtlos übernimmt. */
  const SHOT_ASPECT = 1.5;
  const BASE_SHOTS = {
    hero: { dir: [0.72, 0.23, 1.4], doors: 'closed', pad: 1.15, label: 'Perspektive' },
    front: { dir: [0, 0.06, 1], doors: 'closed', pad: 1.12, label: 'Front' },
    open: { dir: [0.52, 0.24, 1], doors: 'open', pad: 1.16, label: 'Innenraum' },
    side: { dir: [1, 0.1, 0.34], doors: 'closed', pad: 1.22, label: 'Seite' },
    top: { dir: [0.7, 0.78, 1], doors: 'closed', pad: 1.14, label: 'Von oben' },
    back: { dir: [-0.92, 0.42, -1.25], doors: 'closed', pad: 1.24, label: 'Rückseite' },
  };
  let SHOTS = { ...BASE_SHOTS }, SHOT_ORDER = ['hero', 'front', 'side', 'top', 'back'];
  /* Feste Positionen je Produkt: Perspektive, Front, Innenraum (wenn sich etwas öffnen lässt), die Detailansichten des
     Baukastens (z. B. Griff & Schloss, Arbeitsfläche, Verschluss), Seite, von oben, Rückseite. */
  function buildShots(group) {
    if (adapter.shots) { SHOTS = adapter.shots; SHOT_ORDER = Object.keys(SHOTS); return; }
    SHOTS = {}; SHOT_ORDER = [];
    const add = (id, sh) => { SHOTS[id] = sh; SHOT_ORDER.push(id); };
    const custom = (group && group.userData.views) || [], canOpen = Doors.list.some(d => d.door);
    add('hero', BASE_SHOTS.hero); add('front', BASE_SHOTS.front);
    const cOpen = custom.find(v => v.open);
    if (cOpen) add('open', { dir: cOpen.dir, doors: 'open', zoom: cOpen.zoom, dy: cOpen.dy || 0, pad: 1.16, label: cOpen.name || 'Innenraum' });
    else if (canOpen) add('open', BASE_SHOTS.open);
    for (const v of custom) if (v !== cOpen) add('v-' + v.id, { dir: v.dir, doors: v.open ? 'open' : 'closed', zoom: v.zoom, dy: v.dy || 0, target: v.target, span: v.span, pad: 1.16, label: v.name || v.id, detail: (v.zoom || 1) < 0.5 });
    add('side', BASE_SHOTS.side); add('top', BASE_SHOTS.top); add('back', BASE_SHOTS.back);
    SHOTS.finish = { dir: [0.78, 0.28, 1.7], doors: 'closed', pad: 1.16, label: 'Abschluss' };
  }
  function anchorPoint() { return null; }
  const mirrored = () => false;
  function shotDoors(id) { return adapter.shotDoors ? adapter.shotDoors(id) : SHOTS[id] && SHOTS[id].doors; }
  // Anteil der Bühnenhöhe, den die schwebende Werkzeugleiste unten verdeckt (0, wenn nicht sichtbar)
  function toolbarCover() {
    const wrap = host.closest('.stage-wrap, #stageWrap') || host.parentElement, bar = wrap?.querySelector('.pill-tools');
    if (!wrap || !bar || !bar.offsetParent) return 0;
    const w = wrap.getBoundingClientRect(), b = bar.getBoundingClientRect();
    return w.height > 0 ? Math.min(0.3, Math.max(0, (w.bottom - b.top) / w.height)) : 0;
  }
  function shotPose(id, aspect = camera.aspect) {
    if (adapter.shotPose) return adapter.shotPose(id, { aspect, baseBox, r0Box, r0, root, poseForBox });
    const sh = SHOTS[id]; if (!sh || !baseBox || baseBox.isEmpty()) return null;
    if (sh.target && sh.span) {
      const target = new THREE.Vector3(...sh.target), dir = new THREE.Vector3(...sh.dir).normalize();
      const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
      const dist = sh.span / (2 * Math.tan(Math.min(vf, hf) / 2));
      return { target, position: target.clone().addScaledVector(dir, dist) };
    }
    // Unten Platz für die schwebende Werkzeugleiste: so viel, wie sie die Bühne tatsächlich verdeckt (mind. 8 %)
    const cover = toolbarCover(), box = baseBox.clone(), hh = box.max.y - box.min.y;
    box.max.y += hh * 0.02; box.min.y -= hh * Math.max(0.08, cover / Math.max(0.5, 1 - cover) * 1.1);
    const p = poseForBox(box, sh.dir, sh.pad || 1.06, Math.min(SHOT_ASPECT, aspect));
    if (!sh.zoom && !sh.dy) return p;
    const dir = p.position.clone().sub(p.target), dist = dir.length(), target = p.target.clone(); target.y += sh.dy || 0;
    const pos = target.clone().addScaledVector(dir.normalize(), dist * (sh.zoom || 1));
    if (pos.y < 0.12) pos.y = 0.12;
    return { position: pos, target };
  }
  // Türen einer Ansicht: sofort (für Standbild/Übergabe) oder gedämpft animiert
  function setDoors(mode, instant, silent = false) {
    for (const d of Doors.list) {
      if (!d.door) continue;
      const open = mode === 'all' || mode === 'open' ? d.openWithView || !Doors.list.some(x => x.openWithView) : mode === d.side;
      d.target = open ? d.max : 0;
      if (instant) { d.ang = d.target; d.vel = 0; d.anim.value = d.ang; try { d.set(d.ang); } catch (e) {} }
    }
    renderer.shadowMap.needsUpdate = true; CS.mark(); if (!silent) invalidate();
  }
  // dur 'auto': Flugdauer nach Schwenkwinkel und Abstandsänderung (kurzer Schwenk zügig, Seitenwechsel ruhiger)
  // keepDoors: Türstellung des Nutzers behalten (z. B. beim Wechsel in die Großansicht)
  function applyShot(id, { dur = 900, keepDoors = false } = {}) {
    const sh = SHOTS[id]; if (!sh) return 0;
    wheelMotion.reset(); zoomReturn = null; wheelFocus = null; controls.stopMotion();
    const p = shotPose(id); if (!p) return 0;
    current = id;
    if (dur === 'auto') {
      const a = camera.position.clone().sub(controls.target), b = p.position.clone().sub(p.target);
      const ang = a.lengthSq() > 1e-10 ? a.angleTo(b) : 0, zoom = Math.abs(Math.log(Math.max(1e-4, b.length()) / Math.max(1e-4, a.length())));
      dur = Math.round(Math.min(1050, 480 + 360 * ang / Math.PI + 180 * Math.min(1, zoom)));
    }
    if (reduceMotion()) dur = 0;
    if (sh.doors && !keepDoors) setDoors(shotDoors(id), !dur);
    const destination = tween || { p1: camera.position, t1: controls.target };
    if (dur && p.position.distanceToSquared(destination.p1) < 1e-8 && p.target.distanceToSquared(destination.t1) < 1e-8) return 0;
    if (!dur) { tween = null; camera.position.copy(p.position); controls.target.copy(p.target); controls.sync(); invalidate(true); camMoving = true; }
    else { tween = { t: 0, dur: dur / 1000, p0: camera.position.clone(), p1: p.position, t0: controls.target.clone(), t1: p.target }; invalidate(); }
    return dur;
  }
  // Standbild einer Ansicht berechnen – in Häppchen zu wenigen Durchläufen je Bild, Zustand wird jeweils wiederhergestellt
  let shotQueue = Promise.resolve();
  function renderShot(...args) {
    const job = shotQueue.then(() => renderShotNow(...args)); shotQueue = job.catch(() => {}); return job;
  }
  // fov: eigene Optik nur für dieses Bild (z. B. lange Brennweite fürs Produktfoto) – gilt allein innerhalb der Rechenschritte,
  // die Bühnenkamera behält zwischen den Häppchen ihre Optik (Ansichtswechsel währenddessen rechnen richtig)
  async function renderShotNow(id, w, h, { samples = 24, chunk = 1, alive = () => true, gate = null, allowPaused = false, presentation = 'scene', fov = null } = {}) {
    const fov0 = camera.fov; if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    let pose; try { pose = shotPose(id, w / h); } finally { if (fov) { camera.fov = fov0; camera.updateProjectionMatrix(); } }
    if (!pose || !alive() || glLost() || exporting) return null;
    const editorial = presentation === 'editorial', ep = ctxEpoch;
    const out = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false });
    const mask = editorial ? new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false }) : null;
    const maskTmp = editorial ? new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }) : null;
    const maskMat = editorial ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : null;
    try {
      for (let i = 0; i < samples; i += chunk) {
        if (i) await new Promise(r => document.hidden ? yieldTask().then(r) : requestAnimationFrame(r));
        if (gate) await gate();
        if (!alive() || (paused && !allowPaused) || exporting || ep !== ctxEpoch || glLost()) return null;
        const prev = { pos: camera.position.clone(), tgt: controls.target.clone(), pivot: controls.pivot.clone(), aspect: camera.aspect, zoom: camera.zoom, near: camera.near, doors: Doors.list.map(d => [d.ang, d.target, d.vel]),
          helpers: helpers.visible, scenery: scenery.visible, contact: CS.group.visible, floor: floorShadow.visible, floorColor: floorShadow.material.color.clone(), floorOpacity: floorShadow.material.opacity, root: root.visible,
          bg: scene.background, environment: scene.environmentIntensity, exposure: renderer.toneMappingExposure, hemi: hemi.intensity, key: key.intensity, keyColor: key.color.clone(), rim: rim.intensity, rimColor: rim.color.clone(), fill: fill.intensity, sun: SUN.clone(), autoClear: renderer.autoClear };
        helpers.visible = false;
        const hidden = [];
        const sd = shotDoors(id), wantOpen = d => d.door && (sd === d.side || (sd === 'open' || sd === 'all') && (d.openWithView || !Doors.list.some(x => x.openWithView)));
        const doorsChange = sd && Doors.list.some(d => d.door && Math.abs(d.ang - (wantOpen(d) ? d.max : 0)) > 1e-3);
        try {
          if (doorsChange) setDoors(sd, true, true);
          if (editorial) {
            scenery.visible = false; CS.group.visible = false; floorShadow.visible = true; floorShadow.material.color.set('#000000'); floorShadow.material.opacity = .19; scene.background = new THREE.Color(0); scene.fog = null;
            root.traverse(o => { if (o.userData.noFit && o.visible) { hidden.push(o); o.visible = false; } });
            scene.environmentIntensity = .82; renderer.toneMappingExposure = 1; hemi.intensity = .25;
            key.intensity = 1.65; key.color.set('#ffffff'); rim.intensity = .35; rim.color.set('#f4f6fa'); fill.intensity = .4; // Große Studioleuchte: mehrere Lichtpositionen ergeben eine weiche, am Boden verankerte Halbschattenkante.
            SUN.set(-3 + (halton(i + 1, 2) - .5) * 5, 10, 4 + (halton(i + 1, 3) - .5) * 4); shadowKey = '';
          }
          if (fov) camera.fov = fov;
          camera.aspect = w / h; camera.zoom = 1; camera.position.copy(pose.position); controls.target.copy(pose.target); camera.lookAt(pose.target);
          camera.near = THREE.MathUtils.clamp(camera.position.distanceTo(pose.target) * .012, .0015, .05); camera.updateProjectionMatrix();
          Scenery.blick?.(camera, Infinity);
          if (doorsChange || i === 0 || editorial) renderer.shadowMap.needsUpdate = true;
          fitShadow(pose.position, pose.target);
          const comp = cachedComposer(w, h); aoFor(comp, pose.position.distanceTo(pose.target));
          for (let j = i; j < Math.min(samples, i + chunk); j++) {
            accumulate(comp, j, w, h, out);
            if (editorial) {
              // Produktmaske plus echter Schatten: Schatten bleibt an den Füßen verankert,
              // der große Schriftzug kann trotzdem hinter dem Produkt liegen.
              camera.setViewOffset(w,h,halton(j+1,2)-.5,halton(j+1,3)-.5,w,h);
              floorShadow.visible = false; scene.overrideMaterial = maskMat;
              renderer.setRenderTarget(maskTmp); renderer.setClearColor(0,1); renderer.clear(); renderer.render(scene,camera);
              scene.overrideMaterial = null; root.visible = false; floorShadow.visible = true; floorShadow.material.color.set('#ffffff');
              // Ein farbiger Szenenhintergrund erzwingt clear(), auch bei autoClear=false.
              const maskBackground = scene.background; scene.background = null;
              renderer.autoClear = false; renderer.render(scene,camera); renderer.autoClear = prev.autoClear;
              scene.background = maskBackground; root.visible = prev.root; floorShadow.material.color.set('#000000'); camera.clearViewOffset(); blendInto(maskTmp.texture,mask,j);
            }
          }
        } finally {
          camera.clearViewOffset(); renderer.setRenderTarget(null); scene.overrideMaterial = null; renderer.autoClear = prev.autoClear;
          helpers.visible = prev.helpers; scenery.visible = prev.scenery; CS.group.visible = prev.contact; floorShadow.visible = prev.floor; floorShadow.material.color.copy(prev.floorColor); floorShadow.material.opacity = prev.floorOpacity; root.visible = prev.root; hidden.forEach(o => { o.visible = true; });
          scene.background = prev.bg; scene.fog = fog; scene.environmentIntensity = prev.environment; renderer.toneMappingExposure = prev.exposure; hemi.intensity = prev.hemi;
          key.intensity = prev.key; key.color.copy(prev.keyColor); rim.intensity = prev.rim; rim.color.copy(prev.rimColor); fill.intensity = prev.fill; SUN.copy(prev.sun);
          if (doorsChange) Doors.list.forEach((d,k) => { if (!prev.doors[k]) return; [d.ang,d.target,d.vel] = prev.doors[k]; d.anim.value = d.ang; try { d.set(d.ang); } catch (_) {} });
          camera.fov = fov0; camera.position.copy(prev.pos); controls.target.copy(prev.tgt); controls.pivot.copy(prev.pivot); camera.aspect = prev.aspect; camera.zoom = prev.zoom; camera.near = prev.near; controls.orient(); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); root.updateMatrixWorld(true); Scenery.blick?.(camera, Infinity);
          if (editorial) shadowKey = ''; fitShadow(); if (editorial || doorsChange) renderer.shadowMap.needsUpdate = true;
        }
      }
      if (!alive() || ep !== ctxEpoch || glLost()) return null;
      out.alphaMask = mask;
      return targetToCanvas(out,w,h);
    } finally { out.dispose(); mask?.dispose(); maskTmp?.dispose(); maskMat?.dispose(); }
  }
  function anchors() { return adapter.anchors?.({ baseBox, r0Box, r0, root }) || []; }
  // Weltpunkte → Bildschirm (CSS-Pixel), mit Sichtbarkeit über die Flächennormale
  function project(list) {
    camera.updateMatrixWorld();
    return list.map(a => {
      if (!a.p) return { ...a, visible: false };
      const v = a.p.clone().project(camera), toCam = camera.position.clone().sub(a.p).normalize();
      const facing = !a.n || a.n.dot(toCam) > 0.12;
      return { ...a, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, visible: facing && v.z < 1 && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.9 };
    });
  }
  loop();

  /* ---------- Grafikkontext: Verlust und Wiederherstellung ----------
     Der Browser kann den WebGL-Kontext jederzeit entziehen (Neustart des Grafiktreibers, Speicherknappheit,
     Energiesparen). Die Bühne ruht dann mit einem Hinweis und baut nach der Wiederherstellung alles auf,
     was nur im Grafikspeicher lag (Umgebungslicht, Schatten, Puffer) – ohne Neuladen und ohne Datenverlust. */
  const ctxFns = [];
  const ctxEmit = st => { for (const f of ctxFns) try { f(st); } catch (e) { console.warn(e); } };
  const glNote = document.createElement('div'); glNote.className = 'gl-note'; glNote.setAttribute('role', 'status'); glNote.hidden = true;
  host.parentElement.appendChild(glNote);
  function showGlNote(st) {
    glNote.hidden = !st; glNote.classList.toggle('failed', st === 'failed');
    glNote.innerHTML = st === 'failed'
      ? '<div><b>3D-Darstellung angehalten</b><span>Der Browser hat die Grafikausgabe beendet. Ihre Auswahl bleibt auf dieser Seite erhalten. Bitte die 3D-Ansicht neu starten. Bei wiederholtem Fehler den Browser aktualisieren oder die Hardwarebeschleunigung prüfen. Fehlercode: grafik_kontext.</span><button class="btn primary sm" data-act="reloadApp">3D-Ansicht neu starten</button></div>'
      : st ? '<div><i class="spin"></i><b>3D-Ansicht wird wiederhergestellt …</b></div>' : '';
  }
  let lostTimer = null;
  renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();   // erlaubt dem Browser die Wiederherstellung
    ctxLost = true; ctxEpoch++;
    showGlNote('lost'); ctxEmit('lost');
    clearTimeout(lostTimer); lostTimer = setTimeout(() => { if (ctxLost) { showGlNote('failed'); ctxEmit('failed'); } }, 6000);
  }, false);
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    clearTimeout(lostTimer);
    try {
      rebuildEnv(); scene.environment = ENV.studio;
      accRT = null; key.shadow.map = null; cachedComps.length = 0;
      shadowKey = ''; fitShadow();
    } catch (e) { console.warn('3D-Ansicht: Wiederherstellung', e); }
    ctxLost = false; ctxEpoch++; errN = 0; errUntil = 0;
    renderer.shadowMap.needsUpdate = true; CS.mark(); dirty = true; acc = 0;
    showGlNote(null); ctxEmit('restored');
  }, false);
  const glLost = () => ctxLost || renderer.getContext().isContextLost();

  /* ---------- Öffentliche Funktionen ---------- */
  // Shader und Puffer im Hintergrund vorbereiten, bevor ein neues Modell angezeigt wird (kein Ruckeln beim Umschalten)
  const warmRT = new THREE.WebGLRenderTarget(4, 4);
  async function prepare(group, { upload = true } = {}) {
    if (glLost()) return;
    // compileAsync wartet ohne Zeitlimit auf den Shader-Status – bei Kontextverlust käme die Antwort nie.
    // Nach spätestens 4 s geht es weiter; offene Shader entstehen dann beim ersten Bild.
    try { await Promise.race([renderer.compileAsync(group, camera, scene), new Promise(r => setTimeout(r, 4000))]); } catch (e) { try { if (!glLost()) renderer.compile(group, camera, scene); } catch (_) {} }
    if (!upload || glLost()) return;
    // Geometrie inkl. aller LOD-Stufen vorab in den Grafikspeicher laden (unsichtbarer 4×4-Durchlauf)
    const lods = [], culled = [];
    group.traverse(o => { if (o.isLOD) lods.push(o); if ((o.isMesh || o.isInstancedMesh) && o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    lods.forEach(l => { l.autoUpdate = false; l.levels.forEach(v => { v.object.visible = true; }); });
    const others = root.visible; root.visible = false; scene.add(group);
    try { renderer.setRenderTarget(warmRT); renderer.render(scene, camera); }
    catch (e) { console.warn('3D-Ansicht: Vorbereitung', e); }
    finally {
      renderer.setRenderTarget(null);
      scene.remove(group); root.visible = others;
      culled.forEach(o => { o.frustumCulled = true; });
      lods.forEach(l => { l.autoUpdate = true; l.levels.forEach((v, i) => { v.object.visible = i === 0; }); });
    }
  }
  /* Grafikpuffer eines nicht mehr angezeigten Modells freigeben: zusammengefasste und einmalige Geometrien
     (Lochbleche, Leitungen, Trefferkörper …). Geteilte (zwischengespeicherte) und vom aktuellen Modell noch
     verwendete Geometrien bleiben erhalten – kein erneutes Hochladen, kein Stocken. */
  function geometriesIn(obj) { const set = new Set(); obj.traverse(o => { if (o.geometry) set.add(o.geometry); }); return set; }
  function disposeGroup(g, keep = geometriesIn(root)) {
    g.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.userData.ownMaterial) for (const mat of (Array.isArray(o.material) ? o.material : [o.material])) mat?.dispose();
      const geo = o.geometry; if (!geo || keep.has(geo)) return;
      if (o.userData.batch || o.userData.dispose || o.userData.instanced || !geo.userData.shared) geo.dispose();
    });
  }
  // Bezug für „Zoom beibehalten“: Einpass-Abstand und Mitte des bisherigen Inhalts in der aktuellen Blickrichtung
  const FIT_PAD = 1.24;
  let prevFit = null;
  function fitFrame(box, dir) {
    const b = box.clone(), h = b.max.y - b.min.y; b.max.y += h * 0.02; b.min.y -= h * 0.08;
    const p = poseForBox(b, dir.toArray(), FIT_PAD);
    return { dist: p.position.distanceTo(p.target), center: p.target.clone(), size: box.getSize(new THREE.Vector3()).length() };
  }
  function setContent(group) {
    { const base = tween ? tween.p1 : camera.position, t = tween ? tween.t1 : controls.target, dir = base.clone().sub(t);
      const ob = root.children.length ? contentBox() : null;
      prevFit = ob && !ob.isEmpty() && dir.lengthSq() > 1e-8 ? fitFrame(ob, dir.normalize()) : null; }
    const keep = geometriesIn(group);
    while (root.children.length) { const c = root.children[0]; root.remove(c); disposeGroup(c, keep); }
    root.add(group);
    spinners.length = 0; aisleDoors.length = 0;
    // Bewegungen des neuen Modells übernehmen; offene Türen/Schubladen bleiben offen
    const was = new Map(Doors.list.map(d => [d.id, d.target]));
    if (adapter.bindModel) adapter.bindModel(group);
    else {
    Doors.reset();
    for (const [id, a] of Object.entries(group.userData.anims || {})) { const d = Doors.register(id, a); if (was.has(id) && d.door) { d.target = was.get(id); d.ang = d.target; a.value = d.ang; try { a.set(d.ang); } catch (e) {} } }
    }
    root.traverse(o => { if (o.userData.spin) spinners.push(o); if (o.userData.aisle && typeof o.userData.aisle === "object") aisleDoors.push(o); });
    buildShots(group);
    interactionIndex.set(root);
    HS.set(group.userData.hotspots);
    const b = new THREE.Box3().setFromObject(root);
    CS.fit(b);
    baseBox = contentBox();
    const rs = group.userData.racks || []; r0 = rs.find(r => Math.abs(r.rotation.y) < 0.01) || rs[0] || null;
    r0Box = r0 ? new THREE.Box3().setFromObject(r0) : baseBox.clone();
    { const o = orbit(); Scenery.fit(baseBox, rs, o ? o.dist : 5); reach = o ? o.dist : 5; }
    controls.maxDistance = Math.max(3.5, reach * 2.4); updateFog();
    shadowFull = { e: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.8 + 2, c: b.getCenter(new THREE.Vector3()).setY(0) }; shadowKey = ''; fitShadow();
    invalidate(true);
  }
  /* Horizont: Nebel in der Hintergrundfarbe beginnt erst hinter der weitesten Kameraposition. Boden und Raum
     laufen dadurch weich in den Hintergrund aus – auch ganz herausgezoomt gibt es keine sichtbare Kante. */
  let reach = 5;
  const fog = new THREE.Fog(BG.studio.clone(), 20, 60); scene.fog = fog;
  function updateFog() {
    const near = controls.maxDistance + reach * 0.9;
    fog.color.copy(BG[envName] || BG.studio);   // nicht scene.background: das ist während freigestellter Renderings schwarz
    fog.near = near; fog.far = near + Math.max(8, reach * 3.2);
  }
  function setEnvironment(name) {
    envName = BG[name] ? name : 'studio';
    const room = envName !== 'studio';
    scene.environment = ENV.studio;
    scene.background = BG[envName].clone();
    const light = {
      studio: { env: 0.82, hemi: 0.3, key: 1.65, tint: '#ffffff', rim: '#f4f6fa', exposure: 1.0 },
      umkleide: { env: 0.8, hemi: 0.36, key: 1.9, tint: '#edf5ff', rim: '#ffffff', exposure: 1.04 },
      werkstatt: { env: 0.72, hemi: 0.32, key: 2.0, tint: '#fff5e6', rim: '#e3ecf7', exposure: 1.02 },
      buero: { env: 0.8, hemi: 0.35, key: 1.8, tint: '#fff3df', rim: '#eaf1ff', exposure: 1.06 },
      room: { env: .85, hemi: .32, key: 1.7, tint: '#ffffff', rim: '#e8efff', exposure: 1 },
      dc: { env: .7, hemi: .12, key: 1.1, tint: '#ffffff', rim: '#4f7bff', exposure: 1 },
      beton: { env: 0.75, hemi: 0.32, key: 1.9, tint: '#fff2df', rim: '#e7efff', exposure: 1.04 },
    }[envName] || { env: 0.78, hemi: 0.34, key: 1.85, tint: '#ffffff', rim: '#eef3ff', exposure: 1.03, ...EIGEN[envName]?.licht };
    scene.environmentIntensity = light.env; renderer.toneMappingExposure = light.exposure;
    SUN.set(room ? -3 : -2.6, 8, room ? 5 : 4.4); shadowKey = ''; fitShadow();
    hemi.intensity = light.hemi; key.intensity = light.key; key.color.set(light.tint);
    rim.intensity = room ? 0.42 : 0.35; rim.color.set(light.rim);
    fill.intensity = light.key * 0.25;
    floorShadow.visible = !room || !!adapter.createScenery; floorShadow.material.opacity = 0.2; CS.group.visible = false;
    Scenery.set(envName); updateFog();
    invalidate(true);
  }

    /* ---------- Hochauflösende Renderings ----------
     Eigener Offscreen-Composer ohne MSAA (die Akkumulation glättet), Auflösung bis 8K,
     64 Subpixel-Durchläufe mit Umgebungsverdeckung, Rücklesen in Streifen, Kodierung
     asynchron im Browser (mehrere Kerne).                                             */
  function makeComposer(w, h, { ao = false } = {}) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
    const c = new EffectComposer(renderer, rt); c.setPixelRatio(1); c.setSize(w, h);
    c.addPass(new RenderPass(scene, camera));
    if (ao || GFX.quality.level !== 'standard') { const g = new GTAOPass(scene, camera, w, h); g.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 24 }); g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 }); g.blendIntensity = 0.55; c.addPass(g); }
    c.addPass(new OutputPass());
    return c;
  }
  // Wiederverwendeter Offscreen-Composer für Serienbilder (Drehteller): keine Neuanlage je Bild
  // zwei Plätze: Drehteller und Ansichten rechnen abwechselnd in unterschiedlichen Größen
  const cachedComps = [];
  function cachedComposer(w, h) {
    const q = GFX.quality.level, i = cachedComps.findIndex(c => c.w === w && c.h === h && c.q === q);
    if (i >= 0) { const c = cachedComps.splice(i, 1)[0]; cachedComps.unshift(c); return c.c; }
    if (cachedComps.length >= 2) { const old = cachedComps.pop(); old.c.renderTarget1.dispose(); old.c.renderTarget2.dispose(); old.c.passes.forEach(p => p.dispose && p.dispose()); }
    const c = { w, h, q, c: makeComposer(w, h) }; cachedComps.unshift(c); return c.c;
  }
  function renderTarget(w, h, { view = null, transparent = false, samples = 16, pose = null, keepLive = false } = {}) {
    if (glLost()) throw new Error('3D-Darstellung ist gerade nicht verfügbar');
    if (exporting) throw new Error('Es wird gerade ein Rendering berechnet – bitte kurz warten');
    // laufende Kamerafahrt und aktuelle Ansicht merken (das Standbild entsteht synchron, die Fahrt läuft danach weiter)
    const prev = { pos: camera.position.clone(), tgt: controls.target.clone(), pivot: controls.pivot.clone(), aspect: camera.aspect, zoom: camera.zoom, bg: scene.background, near: camera.near, tween, current };
    const hid = helpers.visible; helpers.visible = false;
    // Freisteller: Farbe vor Schwarz + Deckungsmaske (gleicher Subpixel-Versatz) → Farbe/Alpha ohne Saum; Boden und Schatten ausgeblendet
    const hideForAlpha = transparent ? [floorShadow, scenery, CS.group].filter(o => o.visible) : [];
    if (transparent) root.traverse(o => { if (o.userData.noFit && o.visible) hideForAlpha.push(o); });   // Hilfsobjekte (z. B. Montagewand) nicht freistellen
    let comp = null, out = null, mask = null, maskTmp = null, maskMat = null, ok = false;
    try {
      camera.aspect = w / h; camera.zoom = 1; camera.updateProjectionMatrix();
      if (view) { tween = null; fit(view, 0, true); }
      if (pose) { tween = null; camera.position.copy(pose.position); controls.target.copy(pose.target); camera.lookAt(pose.target); }
      camera.near = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * 0.012, 0.0015, 0.05); camera.updateProjectionMatrix();
      Scenery.blick?.(camera, Infinity);
      fitShadow(); renderer.shadowMap.needsUpdate = true; CS.mark(); CS.render();
      hideForAlpha.forEach(o => { o.visible = false; });
      if (transparent) { scene.background = new THREE.Color(0x000000); scene.fog = null; }
      comp = keepLive ? cachedComposer(w, h) : makeComposer(w, h); aoFor(comp, camera.position.distanceTo(controls.target));
      out = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false });
      if (transparent) {
        mask = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false });
        maskTmp = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
        maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      }
      for (let i = 0; i < samples; i++) {
        accumulate(comp, i, w, h, out);
        if (transparent) {
          camera.setViewOffset(w, h, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, w, h);
          scene.overrideMaterial = maskMat; renderer.setRenderTarget(maskTmp); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); scene.overrideMaterial = null;
          camera.clearViewOffset();
          blendInto(maskTmp.texture, mask, i);
        }
      }
      ok = true;
    } finally {
      try { camera.clearViewOffset(); renderer.setRenderTarget(null); } catch (_) {}
      scene.overrideMaterial = null;
      if (comp && !keepLive) { try { comp.renderTarget1.dispose(); comp.renderTarget2.dispose(); comp.passes.forEach(p => p.dispose && p.dispose()); } catch (_) {} }
      if (maskTmp) { maskTmp.dispose(); maskMat.dispose(); }
      hideForAlpha.forEach(o => { o.visible = true; });
      scene.background = prev.bg; scene.fog = fog; helpers.visible = hid;
      camera.position.copy(prev.pos); controls.target.copy(prev.tgt); controls.pivot.copy(prev.pivot); camera.aspect = prev.aspect; camera.zoom = prev.zoom; camera.near = prev.near; controls.orient(); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); root.updateMatrixWorld(true); Scenery.blick?.(camera, Infinity); fitShadow();
      tween = prev.tween; current = prev.current;
      // Das sichtbare Bild bleibt gültig (eigene Puffer) – nur Schatten für die nächste Live-Ansicht neu berechnen, nicht neu verfeinern
      renderer.shadowMap.needsUpdate = true; CS.mark();
      if (!ok) { if (out) out.dispose(); if (mask) mask.dispose(); }
    }
    if (glLost()) { out.dispose(); if (mask) mask.dispose(); throw new Error('3D-Darstellung wurde unterbrochen'); }
    out.alphaMask = mask;
    return out;
  }
  function blendInto(tex, rt, i) {
    quad.material = blendMat; blendMat.uniforms.tSrc.value = tex; blendMat.blendAlpha = 1 / (i + 1);
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(rt); renderer.render(quadScene, quadCam);
    renderer.autoClear = ac; renderer.setRenderTarget(null);
  }
  const nextTask = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const px1 = new Float32Array(4);
  // GPU-Arbeit abschließen lassen, ohne den Hauptthread zu blockieren (wo möglich)
  async function syncGPU(rt) {
    if (renderer.readRenderTargetPixelsAsync) { try { await renderer.readRenderTargetPixelsAsync(rt, 0, 0, 1, 1, px1); return; } catch (e) {} }
    renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px1);
  }
  /* Große Renderings (Export 4K/8K, Freisteller) in Kacheln mit Überlappung, asynchron:
     Jede Kachel bleibt klein genug für jede Grafikkarte, nach wenigen Durchläufen wird synchronisiert und der
     Browser bedient – kein Einfrieren, kein Abbruch durch den GPU-Watchdog, Speicherbedarf unabhängig von der
     Zielgröße. Die Überlappung folgt dem Radius der Umgebungsverdeckung, damit an Kachelgrenzen keine Nähte entstehen. */
  /* Großes Rendering (4K/8K, Titelbild): unabhängig von der Darstellungsqualität immer mit voller Detailstufe,
     4096er-Schatten und Umgebungsverdeckung – sonst hätte ein 8K-Bild nur die Details der Live-Ansicht.
     framing: 'current' = Blickrichtung der Live-Ansicht, aber passend auf das Bildformat eingerahmt (nichts abgeschnitten). */
  async function renderLarge(w, h, { transparent = false, samples = 64, view = null, pose = null, framing = null, onProgress = null } = {}) {
    if (exporting) throw new Error('Es wird bereits ein Rendering berechnet');
    if (glLost()) throw new Error('3D-Darstellung ist gerade nicht verfügbar');
    exporting = true;
    const ep = ctxEpoch;
    const prev = { pos: camera.position.clone(), tgt: controls.target.clone(), pivot: controls.pivot.clone(), aspect: camera.aspect, zoom: camera.zoom, bg: scene.background, near: camera.near, tween, current, ctl: controls.enabled };
    const hid = helpers.visible; helpers.visible = false; controls.enabled = false;
    const hideForAlpha = transparent ? [floorShadow, scenery, CS.group].filter(o => o.visible) : [];
    if (transparent) root.traverse(o => { if (o.userData.noFit && o.visible) hideForAlpha.push(o); });
    let comp = null, out = null, mask = null, maskTmp = null, maskMat = null;
    const lods = [], shadowSize = key.shadow.mapSize.clone();
    if (framing === 'current' && !pose && baseBox && !baseBox.isEmpty()) pose = poseForBox(baseBox, camera.position.clone().sub(controls.target).normalize().toArray(), 1.06, w / h);
    root.traverse(o => { if (o.isLOD) { o.userData.buildNear?.(); lods.push([o, o.autoUpdate]); o.autoUpdate = false; o.levels.forEach((v, i) => { v.object.visible = i === 0; }); } });
    if (shadowSize.x < 4096) { key.shadow.mapSize.set(4096, 4096); key.shadow.map?.dispose(); key.shadow.map = null; }
    try {
      camera.aspect = w / h; camera.zoom = 1; camera.updateProjectionMatrix();
      if (view) { tween = null; fit(view, 0, true); }
      if (pose) { tween = null; camera.position.copy(pose.position); controls.target.copy(pose.target); camera.lookAt(pose.target); }
      const dist = camera.position.distanceTo(controls.target);
      camera.near = THREE.MathUtils.clamp(dist * 0.012, 0.0015, 0.05); camera.updateProjectionMatrix();
      Scenery.blick?.(camera, Infinity);
      fitShadow(); renderer.shadowMap.needsUpdate = true; CS.mark(); CS.render();
      hideForAlpha.forEach(o => { o.visible = false; });
      if (transparent) { scene.background = new THREE.Color(0x000000); scene.fog = null; }
      const cols = Math.ceil(w / 2048), rows = Math.ceil(h / 2048), cw = Math.ceil(w / cols), ch = Math.ceil(h / rows);
      const aoR = THREE.MathUtils.clamp(dist * 0.045, 0.012, 0.12), pxPerM = h / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      const pad = cols * rows > 1 ? Math.min(320, Math.max(48, Math.ceil(aoR * pxPerM * 1.4))) : 0;
      const tw = cw + 2 * pad, th = ch + 2 * pad;
      comp = makeComposer(tw, th, { ao: true }); aoFor(comp, dist);
      out = new THREE.WebGLRenderTarget(tw, th, { type: THREE.FloatType, depthBuffer: false });
      if (transparent) {
        mask = new THREE.WebGLRenderTarget(tw, th, { type: THREE.FloatType, depthBuffer: false });
        maskTmp = new THREE.WebGLRenderTarget(tw, th, { type: THREE.HalfFloatType, samples: 0 });
        maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      }
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx2 = cv.getContext('2d'), img = ctx2.createImageData(w, h), D = img.data;
      const buf = new Float32Array(cw * ch * 4), mbuf = transparent ? new Float32Array(cw * ch * 4) : null;
      const total = cols * rows * samples; let done = 0, lastYield = performance.now();
      for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) {
        const x0 = ix * cw, y0 = iy * ch, cwi = Math.min(cw, w - x0), chi = Math.min(ch, h - y0);
        if (cwi <= 0 || chi <= 0) continue;
        for (let i = 0; i < samples; i++) {
          camera.setViewOffset(w, h, x0 - pad + halton(i + 1, 2) - 0.5, y0 - pad + halton(i + 1, 3) - 0.5, tw, th);
          comp.renderToScreen = false; comp.render();
          blendInto(comp.readBuffer.texture, out, i);
          if (transparent) {
            scene.overrideMaterial = maskMat; renderer.setRenderTarget(maskTmp); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); scene.overrideMaterial = null;
            blendInto(maskTmp.texture, mask, i);
          }
          camera.clearViewOffset();
          done++;
          if (performance.now() - lastYield > 40 || i === samples - 1) {
            await syncGPU(out); if (onProgress) try { onProgress(done / total); } catch (e) {}
            await nextTask(); lastYield = performance.now();
            if (ep !== ctxEpoch || glLost()) throw new Error('Die Grafikausgabe wurde unterbrochen – bitte erneut versuchen');
          }
        }
        // Kernbereich zurücklesen (GL-Ursprung unten links) und seitenrichtig einsetzen
        const ry = th - pad - chi;
        renderer.readRenderTargetPixels(out, pad, ry, cwi, chi, buf);
        if (transparent) renderer.readRenderTargetPixels(mask, pad, ry, cwi, chi, mbuf);
        for (let r = 0; r < chi; r++) {
          const dst = ((y0 + chi - 1 - r) * w + x0) * 4, src = r * cwi * 4;
          for (let x = 0; x < cwi; x++) {
            const s = src + x * 4, d = dst + x * 4;
            if (!transparent) { D[d] = buf[s] * 255; D[d + 1] = buf[s + 1] * 255; D[d + 2] = buf[s + 2] * 255; D[d + 3] = 255; continue; }
            const a = Math.min(1, mbuf[s]), k = a > 0.002 ? 1 / a : 0;
            D[d] = Math.min(1, buf[s] * k) * 255; D[d + 1] = Math.min(1, buf[s + 1] * k) * 255; D[d + 2] = Math.min(1, buf[s + 2] * k) * 255; D[d + 3] = a * 255;
          }
        }
      }
      if (ep !== ctxEpoch || glLost()) throw new Error('Die Grafikausgabe wurde unterbrochen – bitte erneut versuchen');
      ctx2.putImageData(img, 0, 0);
      return cv;
    } finally {
      try { camera.clearViewOffset(); renderer.setRenderTarget(null); } catch (_) {}
      scene.overrideMaterial = null;
      if (comp) { try { comp.renderTarget1.dispose(); comp.renderTarget2.dispose(); comp.passes.forEach(p => p.dispose && p.dispose()); } catch (_) {} }
      [out, mask, maskTmp].forEach(t => t && t.dispose()); if (maskMat) maskMat.dispose();
      hideForAlpha.forEach(o => { o.visible = true; });
      scene.background = prev.bg; scene.fog = fog; helpers.visible = hid; controls.enabled = prev.ctl;
      camera.position.copy(prev.pos); controls.target.copy(prev.tgt); controls.pivot.copy(prev.pivot); camera.aspect = prev.aspect; camera.zoom = prev.zoom; camera.near = prev.near; controls.orient(); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); root.updateMatrixWorld(true); Scenery.blick?.(camera, Infinity);
      tween = prev.tween; current = prev.current;
      for (const [l, auto] of lods) l.autoUpdate = auto;
      if (!key.shadow.mapSize.equals(shadowSize)) { key.shadow.mapSize.copy(shadowSize); key.shadow.map?.dispose(); key.shadow.map = null; }
      fitShadow(); renderer.shadowMap.needsUpdate = true; CS.mark();
      exporting = false; dirty = true; acc = 0;
    }
  }
  // Float-Puffer → 8-Bit-Canvas (in Streifen gelesen, Y gespiegelt)
  function targetToCanvas(rt, w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); const img = ctx.createImageData(w, h);
    const band = Math.max(1, Math.floor(4e6 / w)); const buf = new Float32Array(w * band * 4);
    const mask = rt.alphaMask, mbuf = mask ? new Float32Array(w * band * 4) : null;
    for (let y0 = 0; y0 < h; y0 += band) {
      const bh = Math.min(band, h - y0);
      renderer.readRenderTargetPixels(rt, 0, y0, w, bh, buf);
      if (mask) renderer.readRenderTargetPixels(mask, 0, y0, w, bh, mbuf);
      for (let y = 0; y < bh; y++) {
        const src = y * w * 4, dst = (h - 1 - (y0 + y)) * w * 4;
        if (!mask) { for (let x = 0; x < w * 4; x++) img.data[dst + x] = buf[src + x] * 255 + 0.5; continue; }
        for (let x = 0; x < w; x++) {
          const i = src + x * 4, o = dst + x * 4, a = Math.min(1, mbuf[i]);
          const k = a > 0.002 ? 1 / a : 0;
          img.data[o] = Math.min(1, buf[i] * k) * 255 + 0.5; img.data[o + 1] = Math.min(1, buf[i + 1] * k) * 255 + 0.5; img.data[o + 2] = Math.min(1, buf[i + 2] * k) * 255 + 0.5; img.data[o + 3] = a * 255 + 0.5;
        }
      }
    }
    if (mask) mask.dispose();
    ctx.putImageData(img, 0, 0);
    return cv;
  }
  function render(w, h, opts = {}) {
    const rt = renderTarget(w, h, { samples: 8, ...opts });
    const cv = targetToCanvas(rt, w, h); rt.dispose();
    if (glLost()) throw new Error('3D-Darstellung wurde unterbrochen');
    return cv.toDataURL(opts.jpeg ? 'image/jpeg' : 'image/png', 0.9);
  }
  // Exportbilder (4K/8K/Freisteller): gekachelt und asynchron, mit Fortschritt
  async function renderBlob(w, h, opts = {}) {
    const cv = await renderLarge(w, h, opts);
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('Bild konnte nicht gespeichert werden'))), 'image/png'));
  }
  function snapshotSmall(w = 480, h = 360) { return render(w, h, {}); }


  return {
    scene, camera, controls, renderer, root, helpers, dimGroup, swingGroup, selGroup, Doors, Dims, CS,
    setContent, setAisle, prepare, disposeGroup, invalidate, renderBlob, get stats() { return stats; }, fit, frameBox, focusObject, setEnvironment, render, snapshotSmall, applyQuality, resize,
    setView(v) { controls.autoRotate = false; fit(v, 900); },
    get shots() { return SHOTS; }, get shotOrder() { return SHOT_ORDER; }, shotPose, shotDoors, applyShot, renderShot, anchors, project, setDoors,
    get contentBox() { return baseBox; },
    // einzelne Bewegung (z. B. Arbeitshöhe) auf einen Wert fahren, ohne das Modell neu aufzubauen
    setAnim(id, v) { const d = Doors.set(id, v); if (d) { renderer.shadowMap.needsUpdate = true; CS.mark(); invalidate(); } return !!d; },
    onCamera(fn) { camFns.push(fn); }, get cameraMoving() { return live && !paused && (camMoving || !!tween); }, get visible() { return !paused; },
    get env() { return envName; }, get size() { return [W, H]; }, get pixelRatio() { return renderer.getPixelRatio(); },
    // Freie 3D-Ansicht nach einem Umbau (z. B. andere Aufstellung): neu einpassen, die gewählte Blickrichtung bleibt
    // Der vom Nutzer gewählte Zoom und die Verschiebung bleiben im Verhältnis zum Inhalt erhalten –
    // die Kamera springt nach einer Änderung nie auf einen engen Standardausschnitt zurück.
    setViewZoom, get viewZoom() { return zoomAnim ? zoomAnim.to : camera.zoom; },
    /** Kamera zu einer fertigen Pose { position, target } (Seiten mit eigener Rahmung, z. B. Kleiderspind) */
    moveTo(p, dur = 700) {
      prevFit = null;
      const base = tween ? tween.p1 : camera.position, t = tween ? tween.t1 : controls.target;
      if (p.position.distanceTo(base) < 1e-3 && p.target.distanceTo(t) < 1e-3) return;
      wheelMotion.reset(); controls.stopMotion();
      if (!dur || !live || reduceMotion()) { tween = null; camera.position.copy(p.position); controls.target.copy(p.target); controls.sync(); invalidate(true); camMoving = true; return; }
      tween = { t: 0, dur: dur / 1000, p0: camera.position.clone(), p1: p.position.clone(), t0: controls.target.clone(), t1: p.target.clone() }; invalidate();
    },
    /** Ziel der laufenden Kamerafahrt bzw. aktuelle Kamera */
    get ziel() { return { position: (tween ? tween.p1 : camera.position).clone(), target: (tween ? tween.t1 : controls.target).clone() }; },
    reframe(dur = 700) {
      const b = contentBox(); if (b.isEmpty()) return;
      const base = tween ? tween.p1 : camera.position, t = tween ? tween.t1 : controls.target, dir = base.clone().sub(t);
      if (dir.lengthSq() < 1e-8) return;
      const cur = dir.length(); dir.normalize();
      const nf = fitFrame(b, dir), pf = prevFit; prevFit = null;
      const zoom = pf ? THREE.MathUtils.clamp(cur / pf.dist, 0.15, 8) : 1;
      const k = pf && pf.size > 1e-6 ? nf.size / pf.size : 1;
      const off = pf ? t.clone().sub(pf.center).multiplyScalar(k) : new THREE.Vector3();
      const half = b.getSize(new THREE.Vector3()).multiplyScalar(0.5); off.clamp(half.clone().negate(), half);   // Blickpunkt bleibt am Inhalt
      const target = nf.center.clone().add(off), pos = target.clone().addScaledVector(dir, nf.dist * zoom);
      if (pos.y < 0.12 && dir.y > -0.5) pos.y = 0.12;
      if (pos.distanceTo(base) < 1e-3 && target.distanceTo(t) < 1e-3) return;   // nichts zu tun
      if (!dur || !live) { tween = null; camera.position.copy(pos); controls.target.copy(target); controls.sync(); invalidate(true); return; }
      tween = { t: 0, dur: dur / 1000, p0: camera.position.clone(), p1: pos, t0: controls.target.clone(), t1: target }; invalidate();
    },
    onPick(fn) { onPick = fn; }, onHover(fn) { onHover = fn; }, onHotspot(fn) { HS.onHit(fn); }, hoverHotspot: a => HS.hover(a),
    set autoRotate(v) { controls.autoRotate = v; controls.autoRotateSpeed = 0.5; },
    pause(v) { paused = v; },
    // Ein einzelnes aktuelles Bild auf die Bühne (z. B. solange das geglättete Standbild noch entsteht) – ein Durchlauf, keine Dauerlast
    renderOnce() { if (paused || !W || exporting || glLost()) return; const hid = helpers.visible; helpers.visible = false; try { fitShadow(); renderer.shadowMap.needsUpdate = true; CS.mark(); CS.render(); renderLive(); } catch (e) { recoverFrame(e); } finally { helpers.visible = hid; } },
    flyTo, doors(side, open) { Doors.setAll(side, open); renderer.shadowMap.needsUpdate = true; CS.mark(); invalidate(); },
    // Tastatur (Pfeile, +/−): kurze, weich auslaufende Schritte – auch bei gehaltener Taste gleichmäßig
    zoomBy,
    orbitBy(az, el) { tween = null; cameraVelocity = null; controls.rotateBy(az, -el); lastInput = performance.now(); invalidate(); },
    // Galerie: Live-Bühne rechnet verdeckt mit (sofort bereit), Bedienung erst im 3D-Modus
    // '3d' frei steuerbar · 'fly' Kamerafahrt zwischen festen Ansichten (Bild läuft, Bedienung gesperrt) · 'gallery' GPU ruht
    setMode(m) { const on = m === '3d', run = on || m === 'fly'; if (run && !live) liveSince = performance.now(); live = run; controls.enabled = on;
      if (on) releaseControls(); else wheelMotion.reset();
      if (!run) { releaseControls(); if (tween) { camera.position.copy(tween.p1); controls.target.copy(tween.t1); const th = tween.then; tween = null; controls.sync(); th && th(); } camMoving = false; } host.classList.toggle('live', on); invalidate(); },
    get live() { return live; },
    // laufende Kamerafahrt an der aktuellen Stelle anhalten (Nutzer greift während des Flugs ein)
    halt() { tween = null; cameraVelocity = null; invalidate(); },
    // Grafikkontext: 'lost' · 'restored' · 'failed' (nicht wiederhergestellt)
    onContext(fn) { ctxFns.push(fn); }, get materialRevision() { return materialRevision; },
    get contextLost() { return glLost(); }, get contextEpoch() { return ctxEpoch; }, get exporting() { return exporting; },
    get idleMs() { return controls.interacting ? 0 : performance.now() - lastInput; },
    ready() { document.getElementById('stageLoader')?.classList.add('hide'); window.dispatchEvent(new Event('stage-ready')); },
  };
}
