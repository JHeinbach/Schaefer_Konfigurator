/* =====================================================================
   SCHÄFER Studio – 3D-Bühne
   ---------------------------------------------------------------------
   Vollbild-Bühne für den Studio-Konfigurator. Die Oberfläche liegt als
   Overlay darüber; die Bühne kennt deren Ränder (Insets) und hält das
   Produkt immer in der freien Bildmitte.
   Inhalt
     1. Renderer, Kamera, Steuerung
     2. Licht: eigenes Softbox-Umgebungslicht (PMREM), Führungs-, Kontur- und Fülllicht
     3. Boden: weich auslaufende Spiegelung, Schattenfänger, Kontaktschatten, Lichtkegel
     4. Themen „Nacht“ und „Tag“ (weich überblendet)
     5. Modell setzen: Übergang „Ausbreiten“ (Maske vom Produkt aus) oder „Blende“
     6. Kamera-Regie: Flüge zu Blickpunkten, Einpassen in die freie Fläche, Intro
     7. Bewegungen (Türen), Klickpunkte, Maßlinien
     8. Foto (hochauflösend) und AR-Export (USDZ)
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const ease = {
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 4),
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* Themen: alle Werte, die zwischen Nacht und Tag überblendet werden */
const THEMES = {
  night: { exposure: 1.0, env: 0.85, key: 2.6, rim: 2.2, fill: 0.22, shadow: 0.5, blob: 0.78, glow: 0.075, mirror: 0.26, line: new THREE.Color('#ffffff') },
  day: { exposure: 1.02, env: 1.05, key: 2.2, rim: 0.8, fill: 0.45, shadow: 0.2, blob: 0.42, glow: 0.0, mirror: 0.11, line: new THREE.Color('#0d0f12') },
};

export function createStage({ canvas, ghost, hotspotLayer, labelLayer, reducedMotion = () => false, onHover = () => {}, onDoorChange = () => {}, onUserMove = () => {} }) {
  /* ---------------------------------------------------------------
     1. Renderer, Kamera, Steuerung
     --------------------------------------------------------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;   // farbtreu: RAL-Töne bleiben, wie sie im Katalog stehen
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;   // weiche, auslaufende Schatten wie unter einer großen Softbox
  const maxDpr = () => Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(maxDpr());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.02, 400);
  camera.position.set(3, 1.6, 6);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.075, rotateSpeed: 0.62, zoomSpeed: 0.85, enablePan: false, zoomToCursor: true, minPolarAngle: 0.12, maxPolarAngle: Math.PI / 2 - 0.035, autoRotateSpeed: 0.55 });
  controls.addEventListener('start', () => { flight = null; userMoving = true; onUserMove(); dirty = 2; });
  controls.addEventListener('end', () => { userMoving = false; setTimeout(() => { dirty = 2; }, 120); });
  controls.addEventListener('change', () => { dirty = Math.max(dirty, 1); });

  const ctx2d = ghost.getContext('2d');
  let W = 1, H = 1, dirty = 2, userMoving = false;

  /* ---------------------------------------------------------------
     2. Licht
     --------------------------------------------------------------- */
  function softboxEnvironment() {
    // Kleines HDR-Studio: dunkler Raum, eine große Deckensoftbox, zwei Streifenlichter, warmer Aufheller.
    // Daraus entstehen ruhige, lange Glanzkanten auf der Pulverbeschichtung.
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.035, 0.037, 0.04), side: THREE.BackSide }));
    room.position.y = 4; env.add(room);
    const box = (w, h, x, y, z, ry, rx, rgb) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    box(9, 6, 0, 9.5, 0, 0, Math.PI / 2, [3.2, 3.2, 3.3]);          // Decke
    box(1.4, 7, -7.5, 4, 2.5, Math.PI / 2.4, 0, [4.5, 4.5, 4.6]);    // Streifen links vorn
    box(1.4, 7, 7.5, 4, -2.5, -Math.PI / 1.7, 0, [3.0, 3.25, 3.7]);  // Streifen rechts hinten (kühl)
    box(8, 3.2, 0, 2.4, 9.5, Math.PI, 0, [1.25, 1.18, 1.08]);        // warmer Aufheller vorn
    box(20, 2, 0, -1.9, 0, 0, -Math.PI / 2, [0.12, 0.12, 0.13]);     // Boden
    return env;
  }
  let envRT = null;
  function buildEnvironment() {
    const pm = new THREE.PMREMGenerator(renderer);
    const env = softboxEnvironment();
    envRT?.dispose(); envRT = pm.fromScene(env, 0.035);
    scene.environment = envRT.texture;
    env.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    pm.dispose();
  }
  buildEnvironment();
  canvas.addEventListener('webglcontextrestored', () => { buildEnvironment(); dirty = 2; });

  const key = new THREE.DirectionalLight(0xfff8ef, 2.4);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 14; key.shadow.blurSamples = 24;
  const rim = new THREE.DirectionalLight(0xc6d8ff, 1.6);
  const fill = new THREE.HemisphereLight(0xffffff, 0x30343a, 0.25);
  scene.add(key, key.target, rim, rim.target, fill);

  /* ---------------------------------------------------------------
     3. Boden
     --------------------------------------------------------------- */
  const floor = new THREE.Group(); floor.name = 'Boden'; scene.add(floor);
  function radialTexture(stops, size = 256) {
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, size, size);   // Alpha-Karten lesen den Grünkanal: Verlauf als Graustufe auf Schwarz
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [o, a] of stops) gr.addColorStop(o, `rgba(255,255,255,${a})`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
  }
  // Spiegelung: eigener Spiegel mit schräger Schnittebene, weichgezeichnet und zum Rand hin auslaufend
  const mirrorRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 4 });
  const mirrorCam = new THREE.PerspectiveCamera();
  const mirrorMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tMirror: { value: mirrorRT.texture }, textureMatrix: { value: new THREE.Matrix4() }, strength: { value: 0.26 }, radius: { value: 3 }, texel: { value: new THREE.Vector2(1 / 512, 1 / 512) } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vPos;
      void main(){ vUv = textureMatrix * vec4(position, 1.0); vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tMirror; uniform float strength; uniform float radius; uniform vec2 texel; varying vec4 vUv; varying vec2 vPos;
      void main(){
        vec2 uv = vUv.xy / vUv.w; vec4 acc = vec4(0.0); float wsum = 0.0;
        for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { float w = 1.0 / (1.0 + float(x*x + y*y)); acc += texture2D(tMirror, uv + vec2(float(x), float(y)) * texel * 2.2) * w; wsum += w; }
        acc /= wsum;
        float fade = 1.0 - smoothstep(radius * 0.18, radius, length(vPos));
        gl_FragColor = vec4(acc.rgb, acc.a * fade * strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mirrorMat);
  mirror.rotation.x = -Math.PI / 2; mirror.renderOrder = 1; floor.add(mirror);
  {
    const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), n = new THREE.Vector3(), p = new THREE.Vector3(), cp = new THREE.Vector3(), view = new THREE.Vector3(), look = new THREE.Vector3(), target = new THREE.Vector3(), rot = new THREE.Matrix4();
    mirror.onBeforeRender = (r, sc, cam) => {
      if (mirrorMat.uniforms.strength.value < 0.005) return;
      p.setFromMatrixPosition(mirror.matrixWorld); cp.setFromMatrixPosition(cam.matrixWorld);
      rot.extractRotation(mirror.matrixWorld); n.set(0, 0, 1).applyMatrix4(rot);
      view.subVectors(p, cp); if (view.dot(n) > 0) return;
      view.reflect(n).negate().add(p);
      rot.extractRotation(cam.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(cp);
      target.subVectors(p, look).reflect(n).negate().add(p);
      mirrorCam.position.copy(view); mirrorCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); mirrorCam.lookAt(target);
      mirrorCam.far = cam.far; mirrorCam.updateMatrixWorld(); mirrorCam.projectionMatrix.copy(cam.projectionMatrix);
      const tm = mirrorMat.uniforms.textureMatrix.value;
      tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse).multiply(mirror.matrixWorld);
      plane.setFromNormalAndCoplanarPoint(n, p).applyMatrix4(mirrorCam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = mirrorCam.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.003; e[14] = clip.w;
      const prevRT = r.getRenderTarget(), prevShadow = r.shadowMap.autoUpdate, prevXr = r.xr.enabled;
      mirror.visible = false; overlays.visible = false;
      r.xr.enabled = false; r.shadowMap.autoUpdate = false;
      r.setRenderTarget(mirrorRT); r.state.buffers.depth.setMask(true); r.clear();
      r.render(sc, mirrorCam);
      r.xr.enabled = prevXr; r.shadowMap.autoUpdate = prevShadow; r.setRenderTarget(prevRT);
      const vp = cam.viewport; if (vp !== undefined) r.state.viewport(vp);
      mirror.visible = true; overlays.visible = true;
    };
  }
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.6, depthWrite: false }));
  shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.y = 0.0006; shadowCatcher.receiveShadow = true; shadowCatcher.renderOrder = 3; floor.add(shadowCatcher);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, alphaMap: radialTexture([[0, 1], [0.35, 0.82], [0.7, 0.25], [1, 0]]), opacity: 0.78 }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.0003; blob.renderOrder = 2; floor.add(blob);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: radialTexture([[0, 1], [0.45, 0.45], [1, 0]]), opacity: 0.075, toneMapped: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.0001; glow.renderOrder = 0; floor.add(glow);

  // Overlays in der Szene (Maßlinien) – werden nicht gespiegelt
  const overlays = new THREE.Group(); overlays.name = 'Overlays'; scene.add(overlays);

  /* ---------------------------------------------------------------
     4. Themen
     --------------------------------------------------------------- */
  const look = { ...THEMES.night, line: THEMES.night.line.clone() };
  let themeAnim = null, themeName = 'night', intro = 1;
  function setTheme(name, { instant = false } = {}) {
    themeName = THEMES[name] ? name : 'night';
    const from = { ...look, line: look.line.clone() }, to = THEMES[themeName];
    themeAnim = { from, to, t0: performance.now(), dur: instant || reducedMotion() ? 1 : 900 };
    dirty = 2;
  }
  function applyLook() {
    const k = intro;
    renderer.toneMappingExposure = look.exposure;
    scene.environmentIntensity = look.env * (0.25 + 0.75 * k);
    key.intensity = look.key * k; rim.intensity = look.rim * k; fill.intensity = look.fill;
    shadowCatcher.material.opacity = look.shadow * k; blob.material.opacity = look.blob; glow.material.opacity = look.glow * k;
    mirrorMat.uniforms.strength.value = look.mirror;
    for (const l of measure.lines) l.material.color.copy(look.line);
  }
  function stepTheme(now) {
    if (!themeAnim) return false;
    const t = clamp((now - themeAnim.t0) / themeAnim.dur, 0, 1), e = ease.inOutSine(t), { from, to } = themeAnim;
    for (const k of Object.keys(to)) { if (k === 'line') look.line.copy(from.line).lerp(to.line, e); else look[k] = lerp(from[k], to[k], e); }
    if (t >= 1) themeAnim = null;
    return true;
  }

  /* ---------------------------------------------------------------
     5. Modell
     --------------------------------------------------------------- */
  const stageRoot = new THREE.Group(); stageRoot.name = 'Produkt'; scene.add(stageRoot);
  let model = null, modelBox = new THREE.Box3(), center = new THREE.Vector3(), size = new THREE.Vector3(1, 1, 1), fitDist = 5;
  const doors = new Map();   // id → { anim, value, from, to, t0, dur }
  function disposeModel(g) {
    g.traverse(o => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.userData.ownMaterial) for (const m of [].concat(o.material)) m?.dispose();
    });
  }
  function measureModel(g) {
    const box = new THREE.Box3();
    g.updateMatrixWorld(true);
    g.traverse(o => {
      if (!o.isMesh || !o.visible || o.userData.noFit || o.layers.mask === 2) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    });
    return box;
  }
  function placeFloor() {
    const s = Math.max(size.x, size.z, size.y * 0.6);
    blob.scale.set(size.x * 1.25 + 0.25, size.z * 1.35 + 0.25, 1); blob.position.set(center.x, 0.0003, center.z);
    glow.scale.setScalar(s * 7); glow.position.set(center.x, 0.0001, center.z);
    const span = Math.max(30, s * 30);
    shadowCatcher.scale.set(span, span, 1); mirror.scale.set(span, span, 1);
    mirrorMat.uniforms.radius.value = Math.max(2.2, s * 2.6) / span;   // Radius in Ebenen-Koordinaten (Ebene 1 × 1)
    mirror.position.set(center.x, 0, center.z); shadowCatcher.position.x = center.x; shadowCatcher.position.z = center.z;
    // Schatten-Kamera eng um das Produkt
    const r = Math.max(size.x, size.y, size.z) * 1.6 + 0.8, sc = key.shadow.camera;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.1; sc.far = r * 6; sc.updateProjectionMatrix();
    key.target.position.copy(center); rim.target.position.copy(center);
    const d = Math.max(4, r * 3);
    key.position.set(center.x - d * 0.42, d * 1.45, center.z + d * 0.5);
    rim.position.set(center.x + d * 0.8, d * 0.7, center.z - d * 0.9);
  }
  /** Modell tauschen. mode: 'spread' (vom Produkt aus), 'fade' (Blende), 'instant' */
  function setModel(g, { mode = 'spread', keepCamera = true, dispose = true } = {}) {
    const old = model;
    if (old && mode !== 'instant' && !reducedMotion()) captureGhost();
    if (old) { stageRoot.remove(old); if (dispose && old !== g) disposeModel(old); }
    model = g;
    const prevDoors = new Map([...doors].map(([id, d]) => [id, d.to]));
    doors.clear(); clearHotspots();
    if (g) {
      stageRoot.add(g);
      const box = measureModel(g);
      // Grundfläche mittig, Unterkante auf dem Boden
      const c = box.getCenter(new THREE.Vector3());
      g.position.x -= c.x; g.position.z -= c.z; g.position.y -= box.min.y;
      modelBox = measureModel(g); modelBox.getCenter(center); modelBox.getSize(size);
      for (const [id, a] of Object.entries(g.userData.anims || {})) {
        const v = prevDoors.has(id) ? prevDoors.get(id) : (a.value || 0);
        doors.set(id, { anim: a, value: v, from: v, to: v, t0: 0, dur: 1 }); try { a.set(v); } catch (e) {}
      }
      buildHotspots(g);
      placeFloor(); updateFit();
      if (measure.on) buildMeasure();
      renderer.shadowMap.needsUpdate = true;
    }
    if (ghostAnim) { ghostAnim.mode = old ? mode : 'instant'; ghostAnim.t0 = performance.now(); ghostAnim.origin = screenOf(center.clone().setY(size.y * 0.5)); }
    if (!keepCamera) frame('hero', { instant: true });
    dirty = 2; onDoorChange(openCount());
  }

  /* Übergang: Standbild des alten Modells über der Bühne, das sich auflöst */
  let ghostAnim = null;
  function captureGhost() {
    renderNow();
    if (ghost.width !== canvas.width || ghost.height !== canvas.height) { ghost.width = canvas.width; ghost.height = canvas.height; }
    ctx2d.clearRect(0, 0, ghost.width, ghost.height);
    ctx2d.drawImage(canvas, 0, 0);
    ghost.style.opacity = '1'; ghost.style.webkitMaskImage = ghost.style.maskImage = 'none';
    ghostAnim = { mode: 'spread', t0: performance.now(), origin: { x: W / 2, y: H / 2 } };
  }
  function stepGhost(now) {
    if (!ghostAnim) return false;
    const a = ghostAnim, dur = a.mode === 'spread' ? 820 : a.mode === 'fade' ? 260 : 1;
    const t = clamp((now - a.t0) / dur, 0, 1);
    if (a.mode === 'spread') {
      const e = ease.inOut(t), maxR = Math.hypot(Math.max(a.origin.x, W - a.origin.x), Math.max(a.origin.y, H - a.origin.y)) + 120;
      const r = e * maxR, feather = 90 + 160 * (1 - e);
      const m = `radial-gradient(circle at ${a.origin.x.toFixed(1)}px ${a.origin.y.toFixed(1)}px, transparent ${Math.max(0, r - feather).toFixed(1)}px, #000 ${r.toFixed(1)}px)`;
      ghost.style.webkitMaskImage = ghost.style.maskImage = m;
    } else ghost.style.opacity = String(1 - ease.out(t));
    if (t >= 1) { ghostAnim = null; ghost.style.opacity = '0'; ctx2d.clearRect(0, 0, ghost.width, ghost.height); }
    return true;
  }

  /* ---------------------------------------------------------------
     6. Kamera-Regie
     --------------------------------------------------------------- */
  const insets = { cur: { top: 0, right: 0, bottom: 0, left: 0 }, to: { top: 0, right: 0, bottom: 0, left: 0 } };
  function setInsets(next, { instant = false } = {}) {
    Object.assign(insets.to, next);
    if (instant) Object.assign(insets.cur, insets.to);
    dirty = 2;
  }
  function stepInsets() {
    let moving = false;
    for (const k of ['top', 'right', 'bottom', 'left']) {
      const d = insets.to[k] - insets.cur[k];
      if (Math.abs(d) > 0.4) { insets.cur[k] += d * (reducedMotion() ? 1 : 0.12); moving = true; } else insets.cur[k] = insets.to[k];
    }
    applyViewOffset();
    return moving;
  }
  function applyViewOffset() {
    const i = insets.cur, ox = (i.right - i.left) / 2, oy = (i.bottom - i.top) / 2;
    camera.setViewOffset(W, H, ox, oy, W, H);
  }
  /** Abstand, in dem das Produkt die freie Fläche (ohne Overlays) gut füllt */
  function fitDistance(dir = new THREE.Vector3(0.5, 0.3, 1).normalize(), fill = 0.84) {
    const i = insets.to, uw = Math.max(120, W - i.left - i.right), uh = Math.max(120, H - i.top - i.bottom);
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect;
    const tvE = tv * (uh / H) * fill, thE = th * (uw / W) * fill;
    const az = Math.atan2(dir.x, dir.z), horiz = Math.abs(size.x * Math.cos(az)) + Math.abs(size.z * Math.sin(az));
    const depth = Math.abs(size.x * Math.sin(az)) + Math.abs(size.z * Math.cos(az));
    return Math.max((size.y / 2) / tvE, (horiz / 2) / thE) + depth / 2;
  }
  function updateFit() {
    fitDist = fitDistance();
    controls.minDistance = Math.max(0.25, Math.min(size.x, size.y, size.z) * 0.45);
    controls.maxDistance = fitDist * 3.2;
    camera.near = Math.max(0.01, fitDist / 400); camera.far = fitDist * 40; camera.updateProjectionMatrix();
  }
  const VIEWS = {
    hero: { dir: [0.62, 0.3, 1], open: false },
    front: { dir: [0.1, 0.12, 1], open: false },
    side: { dir: [1, 0.2, 0.42], open: false },
    low: { dir: [0.95, 0.1, 1], dyRel: -0.04, zoom: 1, open: false },
    colour: { dir: [-0.42, 0.2, 1], open: false },
    open: { dir: [0.28, 0.16, 1], open: true, zoom: 0.84 },
    back: { dir: [-0.7, 0.35, -1] },
    top: { dir: [0.3, 1.6, 0.9] },
    summary: { dir: [0.75, 0.26, 1], open: false },
  };
  let flight = null;
  const sph = new THREE.Spherical();
  /** Kamera zu einem Blickpunkt fliegen: name aus VIEWS oder Baukasten-Ansicht { dir, zoom, target, span, dy, open } */
  function frame(view = 'hero', { instant = false, dur = 1300, keepDoors = false } = {}) {
    const v = typeof view === 'string' ? (VIEWS[view] || VIEWS.hero) : view;
    const dir = new THREE.Vector3(...(v.dir || VIEWS.hero.dir)).normalize();
    const target = new THREE.Vector3();
    let dist;
    if (v.target && model) { target.fromArray(v.target); model.localToWorld(target); }
    else target.set(center.x, center.y + (v.dy || 0) + (v.dyRel || 0) * size.y, center.z);
    if (v.span) { const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), i = insets.to, uh = Math.max(120, H - i.top - i.bottom) / H; dist = (v.span / 2) / (tv * uh * 0.5); }
    else dist = fitDistance(dir) * (v.zoom ? Math.max(0.28, v.zoom) : 1);
    if (typeof v.open === 'boolean' && model && !keepDoors) setDoors(v.open, { onlyView: true });
    const to = { target, radius: dist, theta: Math.atan2(dir.x, dir.z), phi: Math.acos(clamp(dir.y, -1, 1)) };
    to.phi = clamp(to.phi, controls.minPolarAngle, controls.maxPolarAngle);
    sph.setFromVector3(camera.position.clone().sub(controls.target));
    const from = { target: controls.target.clone(), radius: sph.radius, theta: sph.theta, phi: sph.phi };
    let dTheta = to.theta - from.theta; dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta)); to.theta = from.theta + dTheta;
    flight = { from, to, t0: performance.now(), dur: instant || reducedMotion() ? 1 : dur, ease: ease.inOut };
    dirty = 2;
  }
  function stepFlight(now) {
    if (!flight) return false;
    const t = clamp((now - flight.t0) / flight.dur, 0, 1), e = flight.ease(t), { from, to } = flight;
    controls.target.lerpVectors(from.target, to.target, e);
    sph.set(Math.exp(lerp(Math.log(from.radius), Math.log(to.radius), e)), lerp(from.phi, to.phi, e), lerp(from.theta, to.theta, e));
    camera.position.setFromSpherical(sph).add(controls.target);
    camera.lookAt(controls.target);
    if (t >= 1) { flight = null; dirty = 2; }
    return true;
  }
  /** Intro: Kamera kommt aus der Tiefe, Licht blendet auf */
  function playIntro() {
    const dir = new THREE.Vector3(...VIEWS.hero.dir).normalize();
    const d = fitDistance(dir);
    controls.target.copy(center);
    sph.set(d * 2.4, 1.05, Math.atan2(dir.x, dir.z) + 1.1);
    camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target);
    intro = reducedMotion() ? 1 : 0; introT0 = performance.now();
    frame('hero', { dur: reducedMotion() ? 1 : 2600 });
    if (flight) flight.ease = ease.outExpo;
  }
  let introT0 = 0;
  function stepIntro(now) {
    if (intro >= 1) return false;
    intro = clamp((now - introT0) / 1800, 0, 1); intro = ease.inOutSine(intro);
    return true;
  }
  // Herauszoomen führt den Drehpunkt weich zum Produkt zurück, damit es nie aus dem Bild läuft
  function recenter() {
    if (flight || !model) return false;
    const dist = camera.position.distanceTo(controls.target);
    const k = clamp((dist - fitDist * 1.05) / (fitDist * 0.6), 0, 1);
    if (k <= 0) return false;
    const d = controls.target.distanceTo(center);
    if (d < 0.0005) return false;
    const off = center.clone().sub(controls.target).multiplyScalar(0.12 * k);
    controls.target.add(off); camera.position.add(off);
    return true;
  }

  /* ---------------------------------------------------------------
     7. Bewegungen, Klickpunkte, Maßlinien
     --------------------------------------------------------------- */
  const openCount = () => [...doors.values()].filter(d => d.to > 0.5).length;
  function animateDoor(id, to) {
    const d = doors.get(id); if (!d) return;
    d.from = d.value; d.to = to; d.t0 = performance.now(); d.dur = reducedMotion() ? 1 : 950 + Math.abs(to - d.value) * 150;
    dirty = 2;
  }
  function setDoors(open, { onlyView = false } = {}) {
    let i = 0;
    for (const [id, d] of doors) {
      if (onlyView && !d.anim.openWithView && open) continue;
      if (onlyView && !open && d.to < 0.5) continue;
      const delay = open ? i++ * 110 : 0;
      setTimeout(() => animateDoor(id, open ? 1 : 0), delay);
    }
    setTimeout(() => onDoorChange(open ? doors.size : 0), 30);
  }
  const toggleDoors = () => setDoors(openCount() === 0);
  function toggleDoor(id) { const d = doors.get(id); if (d) { animateDoor(id, d.to > 0.5 ? 0 : 1); setTimeout(() => onDoorChange(openCount()), 20); } }
  function stepDoors(now) {
    let moving = false;
    for (const d of doors.values()) {
      if (d.value === d.to) continue;
      const t = clamp((now - d.t0) / d.dur, 0, 1);
      d.value = t >= 1 ? d.to : lerp(d.from, d.to, ease.inOut(t));
      try { d.anim.set(d.value); } catch (e) {}
      moving = true;
    }
    if (moving) renderer.shadowMap.needsUpdate = true;
    return moving;
  }

  // Klickpunkte (Baukasten: userData.hotspots = [{ anim, at, n, label }])
  let hotspots = [];
  function clearHotspots() { hotspotLayer.textContent = ''; hotspots = []; }
  function buildHotspots(g) {
    for (const h of g.userData.hotspots || []) {
      if (!h.anim || !doors.has(h.anim)) continue;
      const el = document.createElement('button');
      el.className = 'hs'; el.type = 'button'; el.setAttribute('aria-label', `${h.label || 'Bewegung'} öffnen oder schließen`);
      el.innerHTML = `<span class="hs-dot"></span><span class="hs-tip">${String(h.label || '').replace(/[<>&]/g, '')}</span>`;
      el.addEventListener('click', e => { e.stopPropagation(); toggleDoor(h.anim); });
      hotspotLayer.appendChild(el);
      // Punkt im Koordinatensystem des bewegten Teils ablegen, damit er mit der Tür mitschwenkt
      const host = h.obj && h.obj.isObject3D ? h.obj : g;
      g.updateMatrixWorld(true);
      const local = host.worldToLocal(g.localToWorld(h.at.clone()));
      const nW = (h.n || new THREE.Vector3(0, 0, 1)).clone().transformDirection(g.matrixWorld);
      const nL = nW.transformDirection(new THREE.Matrix4().copy(host.matrixWorld).invert());
      hotspots.push({ el, host, at: local, n: nL, anim: h.anim });
    }
  }
  const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3(), camDir = new THREE.Vector3();
  function screenOf(world) { tmpV.copy(world).project(camera); return { x: (tmpV.x * 0.5 + 0.5) * W, y: (-tmpV.y * 0.5 + 0.5) * H, z: tmpV.z }; }
  function placeHotspots() {
    if (!model) return;
    const moving = !!flight || userMoving;
    for (const h of hotspots) {
      const w = h.host.localToWorld(tmpV.copy(h.at)); const s = screenOf(w);
      tmpN.copy(h.n).transformDirection(h.host.matrixWorld); camDir.copy(camera.position).sub(w).normalize();
      const facing = tmpN.dot(camDir) > 0.18 && s.z < 1;
      const open = (doors.get(h.anim)?.to || 0) > 0.5;
      h.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`;
      h.el.classList.toggle('off', !facing || moving || hotspotsHidden);
      h.el.classList.toggle('open', open);
    }
  }
  let hotspotsHidden = false;
  const setHotspotsHidden = v => { hotspotsHidden = !!v; dirty = 1; };

  // Maßlinien: Breite vorn am Boden, Höhe rechts vorn, Tiefe rechts am Boden
  const measure = { on: false, lines: [], labels: [], t0: 0 };
  function buildMeasure() {
    clearMeasure();
    if (!model) return;
    const dims = model.userData.dims || { w: size.x * 1000, h: size.y * 1000, d: size.z * 1000 };
    const b = modelBox, off = Math.max(0.06, Math.max(size.x, size.z) * 0.08), tick = off * 0.35;
    const mat = () => new THREE.LineBasicMaterial({ color: look.line, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false });
    const seg = (a, c, ticks) => {
      const pts = [a, c]; for (const [p, d] of ticks) pts.push(p.clone().sub(d), p.clone().add(d));
      const geo = new THREE.BufferGeometry().setFromPoints(pts.flatMap((p, i) => i < 2 ? [p] : [p]));
      const idx = [0, 1]; for (let i = 2; i < pts.length; i += 2) idx.push(i, i + 1); geo.setIndex(idx);
      const l = new THREE.LineSegments(geo, mat()); l.renderOrder = 10; overlays.add(l); measure.lines.push(l); return l;
    };
    const y0 = 0.002, zf = b.max.z + off, xr = b.max.x + off;
    const tx = new THREE.Vector3(0, 0, tick), ty = new THREE.Vector3(tick, 0, 0);
    const W0 = new THREE.Vector3(b.min.x, y0, zf), W1 = new THREE.Vector3(b.max.x, y0, zf);
    const H0 = new THREE.Vector3(xr, 0, b.max.z), H1 = new THREE.Vector3(xr, b.max.y, b.max.z);
    const D0 = new THREE.Vector3(xr, y0, b.min.z), D1 = new THREE.Vector3(xr, y0, b.max.z);
    seg(W0, W1, [[W0, tx], [W1, tx]]);
    seg(H0, H1, [[H0, ty], [H1, ty]]);
    seg(D0, D1, [[D0, ty], [D1, ty]]);
    const fmt = v => Math.round(v).toLocaleString('de-DE');
    const lab = (txt, p, kind) => { const el = document.createElement('div'); el.className = `ml ml-${kind}`; el.innerHTML = `<b>${txt}</b><i>mm</i>`; labelLayer.appendChild(el); measure.labels.push({ el, p }); };
    lab(fmt(dims.w), W0.clone().lerp(W1, 0.5), 'w'); lab(fmt(dims.h), H0.clone().lerp(H1, 0.5), 'h'); lab(fmt(dims.d), D0.clone().lerp(D1, 0.5), 'd');
    measure.t0 = performance.now();
    dirty = 2;
  }
  function clearMeasure() {
    for (const l of measure.lines) { overlays.remove(l); l.geometry.dispose(); l.material.dispose(); }
    measure.lines = []; measure.labels = []; labelLayer.textContent = '';
  }
  function setMeasure(on) { measure.on = !!on; if (measure.on) buildMeasure(); else clearMeasure(); labelLayer.classList.toggle('on', measure.on); dirty = 2; }
  function stepMeasure(now) {
    if (!measure.on || !measure.lines.length) return false;
    const t = clamp((now - measure.t0) / 700, 0, 1), e = ease.out(t);
    for (const l of measure.lines) l.material.opacity = 0.85 * e;
    for (const m of measure.labels) { const s = screenOf(m.p); m.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(0.9 + 0.1 * e).toFixed(3)})`; m.el.style.opacity = String(e); }
    return t < 1;
  }
  function placeMeasureLabels() { if (measure.on) for (const m of measure.labels) { const s = screenOf(m.p); m.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%)`; } }

  // Zeigen und Klicken im 3D-Fenster: Trefferkörper der Baukästen liegen auf Ebene 1
  const ray = new THREE.Raycaster(); ray.layers.set(1);
  const ndc = new THREE.Vector2();
  let hoverPick = null, downAt = null;
  function pickAt(x, y) {
    if (!model) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(model, true).find(h => h.object.userData.pick);
    return hit ? hit.object.userData.pick : null;
  }
  canvas.addEventListener('pointermove', e => {
    if (e.buttons) return;
    const p = pickAt(e.clientX, e.clientY);
    if ((p && p.anim) !== (hoverPick && hoverPick.anim)) { hoverPick = p; canvas.style.cursor = p ? 'pointer' : ''; onHover(p, e); }
    else if (p) onHover(p, e);
  });
  canvas.addEventListener('pointerleave', () => { if (hoverPick) { hoverPick = null; canvas.style.cursor = ''; onHover(null); } });
  canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y), quick = performance.now() - downAt.t < 450; downAt = null;
    if (moved > 5 || !quick) return;
    const p = pickAt(e.clientX, e.clientY);
    if (p && p.anim) toggleDoor(p.anim);
  });
  // Doppelklick: auf den Punkt fokussieren
  canvas.addEventListener('dblclick', e => {
    if (!model) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, camera);
    const hit = rc.intersectObject(model, true).find(h => h.object.visible);
    if (!hit) { frame('hero'); return; }
    const dir = camera.position.clone().sub(controls.target).normalize();
    const dist = Math.max(controls.minDistance * 1.2, camera.position.distanceTo(hit.point) * 0.5);
    const p = hit.point.clone(); model.worldToLocal(p);
    frame({ dir: dir.toArray(), target: p.toArray(), span: dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 2 * 0.5 }, { dur: 900 });
  });

  /* ---------------------------------------------------------------
     Größe, Schleife
     --------------------------------------------------------------- */
  function resize() {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(maxDpr()); renderer.setSize(W, H, false);
    camera.aspect = W / H; applyViewOffset(); camera.updateProjectionMatrix();
    const mw = Math.round(W * renderer.getPixelRatio() * 0.5), mh = Math.round(H * renderer.getPixelRatio() * 0.5);
    mirrorRT.setSize(mw, mh); mirrorMat.uniforms.texel.value.set(1 / mw, 1 / mh);
    if (model) updateFit();
    dirty = 2;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function renderNow() { applyLook(); renderer.render(scene, camera); }
  let last = performance.now(), running = true, frameHooks = [];
  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    let active = false;
    active = stepTheme(now) || active;
    active = stepIntro(now) || active;
    active = stepFlight(now) || active;
    active = stepInsets() || active;
    active = stepDoors(now) || active;
    active = stepMeasure(now) || active;
    if (!flight) { controls.autoRotate = autoRotate && !userMoving; if (controls.update(dt)) active = true; if (controls.autoRotate) active = true; }
    active = recenter() || active;
    const ghosting = stepGhost(now);
    if (active || ghosting || dirty > 0) {
      renderNow(); dirty = Math.max(0, dirty - 1);
      placeHotspots(); placeMeasureLabels();
      for (const f of frameHooks) f();
    }
  }
  requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); dirty = 2; } });
  let autoRotate = false;

  /* ---------------------------------------------------------------
     8. Foto und AR
     --------------------------------------------------------------- */
  /** Hochauflösendes Bild mit Bühnenhintergrund. paint(ctx, w, h) zeichnet den Hintergrund. */
  function photo({ scale = 2, paint, caption } = {}) {
    const prev = renderer.getPixelRatio();
    const target = Math.min(4, prev * scale);
    hotspotsHidden = true;
    renderer.setPixelRatio(target); renderer.setSize(W, H, false);
    renderNow();
    const out = document.createElement('canvas'); out.width = canvas.width; out.height = canvas.height;
    const g = out.getContext('2d');
    paint?.(g, out.width, out.height);
    g.drawImage(canvas, 0, 0);
    caption?.(g, out.width, out.height, target);
    renderer.setPixelRatio(prev); renderer.setSize(W, H, false); hotspotsHidden = false; dirty = 2;
    return out;
  }
  async function exportUSDZ() {
    if (!model) throw new Error('Kein Modell geladen.');
    const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
    const clone = model.clone(true);
    clone.traverse(o => { if (o.isMesh && o.layers.mask === 2) o.visible = false; });
    const wrap = new THREE.Scene(); wrap.add(clone);
    const buf = await new USDZExporter().parseAsync(wrap);
    return new Blob([buf], { type: 'model/vnd.usdz+zip' });
  }

  return {
    renderer, scene, camera, controls,
    setModel, disposeGroup: disposeModel, setTheme, setInsets, frame, playIntro, setMeasure, setDoors, toggleDoors, toggleDoor, setHotspotsHidden,
    setAutoRotate(v) { autoRotate = !!v; dirty = 2; },
    get theme() { return themeName; },
    get doorCount() { return doors.size; },
    get openDoors() { return openCount(); },
    get hasModel() { return !!model; },
    get views() { return (model && model.userData.views) || []; },
    get dims() { return model && model.userData.dims; },
    screenOfProduct() { return screenOf(center.clone().setY(size.y * 0.55)); },
    onFrame(f) { frameHooks.push(f); },
    invalidate() { dirty = 2; },
    photo, exportUSDZ,
    dispose() { running = false; renderer.dispose(); },
  };
}
