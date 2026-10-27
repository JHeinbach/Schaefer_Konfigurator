/* =====================================================================
   SCHÄFER Atelier – Bühne
   ---------------------------------------------------------------------
   Bildqualität wie in der Produktfotografie:
   • Licht aus echtem Studio-HDRI (Oktabox-Softboxen) + Führungslicht mit weichem Schatten
   • Umgebungsverdeckung (GTAO) auf dem Produkt
   • Bodenschatten aus vielen zufälligen Lichtrichtungen aufsummiert (weich wie unter einer Hohlkehle)
   • dezente, weichgezeichnete Spiegelung im Boden
   • Konfigurationswechsel als „Materialisieren“: eine Lichtebene fährt am echten Modell
     von unten nach oben, darunter steht die neue Ausführung (Schnittebenen, kein Standbild)
   Inhalt
     1. Renderer, Nachbearbeitung, Kamera, Steuerung
     2. Licht und Stimmungen (Studio, Nacht, Tageslicht, Räume)
     3. Boden: aufsummierter Schatten, Spiegelung
     4. Modell: Einsetzen, Materialisieren, Freigeben
     5. Kamera-Regie: Einpassen in die freie Fläche, Flüge, Intro
     6. Türen, Klickpunkte, Maßlinien, Zeigen und Klicken
     7. Schleife (zeichnet nur bei Bedarf)
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createRoomScenery } from '/assets/js/room-scenes.js';
import { loadEnvironment } from './env.js';

export const ease = {
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => 1 - Math.pow(1 - t, 3),
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t)),
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ENV_URL = name => `/atelier/env/${name}.rgbe.png`;

/* Stimmungen. bg: [Mitte, Rand] des Hintergrundverlaufs */
export const MOODS = {
  studio: { name: 'Studio', env: 'studio_small_09', envRot: 4.1, envInt: 0.82, exposure: 0.9, key: 1.25, bg: ['#f4f3f0', '#d9d7d2'], shadow: 0.82, mirror: 0.08, line: '#15171a' },
  nacht: { name: 'Nacht', env: 'studio_small_09', envRot: 4.3, envInt: 0.55, exposure: 0.95, key: 1.6, bg: ['#34363b', '#0d0e10'], shadow: 0.9, mirror: 0.2, line: '#f4f4f2' },
  licht: { name: 'Tageslicht', env: 'photo_studio_01', envRot: -0.6, envInt: 1.0, exposure: 0.95, key: 0.7, bg: ['#f6f5f1', '#e2dfd8'], shadow: 0.72, mirror: 0.06, line: '#15171a' },
  umkleide: { name: 'Umkleide', room: 'umkleide', env: 'photo_studio_01', envRot: 0.3, envInt: 0.75, exposure: 0.95, key: 1.5, line: '#15171a' },
  werkhalle: { name: 'Werkhalle', room: 'werkstatt', env: 'photo_studio_01', envRot: 0.3, envInt: 0.7, exposure: 0.95, key: 1.6, line: '#15171a' },
  personal: { name: 'Personalraum', room: 'buero', env: 'photo_studio_01', envRot: 0.3, envInt: 0.75, exposure: 0.95, key: 1.4, line: '#15171a' },
};

export function createStage({ canvas, hotspotLayer, labelLayer, reducedMotion = () => false, onHover = () => {}, onDoors = () => {}, onUserMove = () => {}, onReady = () => {} }) {
  /* ---------------------------------------------------------------
     1. Renderer, Nachbearbeitung, Kamera, Steuerung
     --------------------------------------------------------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 200);
  camera.position.set(3.2, 1.7, 5.4);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.55, zoomSpeed: 0.8, enablePan: false, zoomToCursor: true, minPolarAngle: 0.18, maxPolarAngle: Math.PI / 2 - 0.04, autoRotateSpeed: 0.45 });
  let userMoving = false;
  controls.addEventListener('start', () => { flight = null; userMoving = true; onUserMove(); dirty = 3; });
  controls.addEventListener('end', () => { userMoving = false; setTimeout(() => { dirty = 3; }, 140); });
  controls.addEventListener('change', () => { dirty = Math.max(dirty, 1); });

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 4, 4, undefined, { radius: 0.18, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 16 }, { radius: 6, rings: 2, samples: 16 });
  gtao.blendIntensity = 0.9;
  // Boden, Spiegelung und Overlays tragen nichts zur Verdeckung bei (sonst entsteht ein grauer Horizont)
  const baseOverride = gtao.overrideVisibility.bind(gtao);
  // Der Hintergrund würde im Normalen-Pass als 2 × 2 m große Fläche im Ursprung mitgezeichnet (Ersatzmaterial) – solange ausblenden
  const baseRestore = gtao.restoreVisibility.bind(gtao);
  let savedBg = null;
  gtao.overrideVisibility = function () { baseOverride(); scene.traverse(o => { if (o.userData.noAO) o.visible = false; }); savedBg = scene.background; scene.background = null; renderer.state.buffers.depth.setMask(true); renderer.state.buffers.color.setMask(true); };
  gtao.restoreVisibility = function () { baseRestore(); scene.background = savedBg; };
  composer.addPass(gtao);
  composer.addPass(new OutputPass());

  let W = 1, H = 1, dirty = 3;

  /* ---------------------------------------------------------------
     2. Licht und Stimmungen
     --------------------------------------------------------------- */
  const key = new THREE.DirectionalLight(0xfffaf2, 1.1);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.015; key.shadow.radius = 3;
  scene.add(key, key.target);
  const envCache = new Map();
  const envFor = name => { if (!envCache.has(name)) envCache.set(name, loadEnvironment(renderer, ENV_URL(name))); return envCache.get(name); };
  let mood = MOODS.studio, moodName = 'studio';
  const bgCanvas = document.createElement('canvas'); bgCanvas.width = 1024; bgCanvas.height = 640;
  const bgTex = new THREE.CanvasTexture(bgCanvas); bgTex.colorSpace = THREE.SRGBColorSpace;
  let bgCenter = { x: 0.5, y: 0.45 }, bgColors = { from: null, to: null, t: 1 };
  function paintBackground(cA, cB) {
    const g = bgCanvas.getContext('2d'), w = bgCanvas.width, h = bgCanvas.height;
    const cx = bgCenter.x * w, cy = bgCenter.y * h, r = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r * 1.05);
    gr.addColorStop(0, cA); gr.addColorStop(0.55, mixHex(cA, cB, 0.42)); gr.addColorStop(1, cB);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    bgTex.needsUpdate = true;
  }
  function mixHex(a, b, t) { const A = new THREE.Color(a), B = new THREE.Color(b); return '#' + A.lerp(B, t).getHexString(); }
  scene.background = bgTex;
  const scenery = new THREE.Group(); scenery.name = 'Räume'; scenery.visible = false; scene.add(scenery);
  const rooms = createRoomScenery({ container: scenery, maxAnisotropy: () => renderer.capabilities.getMaxAnisotropy(), onChange: () => { dirty = 3; mainShadowDirty = true; } });
  let moodAnim = null;
  async function setMood(name, { instant = false } = {}) {
    const next = MOODS[name] ? name : 'studio';
    const m = MOODS[next];
    const env = await envFor(m.env);
    const from = { envInt: scene.environmentIntensity ?? 1, exposure: renderer.toneMappingExposure, key: key.intensity, shadow: floorMat.uniforms.opacity.value, mirror: mirrorMat.uniforms.strength.value, bg: bgColors.to || m.bg || ['#ddd', '#ccc'] };
    moodName = next; mood = m;
    scene.environment = env.texture;
    scene.environmentRotation.set(0, m.envRot || 0, 0);
    const isRoom = !!m.room;
    scenery.visible = isRoom; floor.visible = !isRoom;
    if (isRoom) { rooms.set(m.room); if (model) rooms.fit(modelBox.clone()); scene.background = new THREE.Color(roomBg(m.room)); }
    else scene.background = bgTex;
    moodAnim = { from, to: m, t0: performance.now(), dur: instant || reducedMotion() ? 1 : 900 };
    for (const l of measure.lines) l.material.color.set(m.line);
    mainShadowDirty = true; dirty = 3;
  }
  const roomBg = r => ({ umkleide: '#e2e6e5', werkstatt: '#d9dddd', buero: '#e7e4dd' }[r] || '#dddddd');
  function stepMood(now) {
    if (!moodAnim) return false;
    const t = clamp((now - moodAnim.t0) / moodAnim.dur, 0, 1), e = ease.sine(t), { from, to } = moodAnim;
    scene.environmentIntensity = lerp(from.envInt, to.envInt, e) * introLight;
    renderer.toneMappingExposure = lerp(from.exposure, to.exposure, e);
    key.intensity = lerp(from.key, to.key, e) * introLight;
    floorMat.uniforms.opacity.value = lerp(from.shadow, to.shadow ?? 0, e);
    mirrorMat.uniforms.strength.value = lerp(from.mirror, to.mirror ?? 0, e);
    if (to.bg) { paintBackground(mixHex(from.bg[0], to.bg[0], e), mixHex(from.bg[1], to.bg[1], e)); if (t >= 1) bgColors.to = to.bg; }
    if (t >= 1) moodAnim = null;
    return true;
  }

  /* ---------------------------------------------------------------
     3. Boden: aufsummierter Schatten und Spiegelung
     --------------------------------------------------------------- */
  const floor = new THREE.Group(); floor.name = 'Boden'; scene.add(floor);
  const ACC = 1024;
  const accRT = [0, 1].map(() => new THREE.WebGLRenderTarget(ACC, ACC, { type: THREE.HalfFloatType, depthBuffer: false }));
  const sampleRT = new THREE.WebGLRenderTarget(ACC, ACC, { type: THREE.HalfFloatType });
  let accRead = 0, accCount = 0, accTarget = 0, accMode = 'idle';
  const capScene = new THREE.Scene();
  const capLight = new THREE.DirectionalLight(0xffffff, 1); capLight.castShadow = true; capLight.shadow.mapSize.set(1024, 1024); capLight.shadow.bias = -0.0005; capLight.shadow.radius = 2;
  capScene.add(capLight, capLight.target);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x000000, opacity: 1, depthWrite: false }));
  catcher.receiveShadow = true; capScene.add(catcher);
  const capCam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 100); capCam.up.set(0, 0, -1);
  const blendQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tPrev: { value: null }, tCur: { value: null }, weight: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tPrev, tCur; uniform float weight; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tPrev, vUv), texture2D(tCur, vUv), weight); }',
    depthTest: false, depthWrite: false,
  }));
  const floorMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tAcc: { value: accRT[0].texture }, opacity: { value: 0.82 }, tint: { value: new THREE.Color('#1a1712') }, texel: { value: 1 / ACC } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tAcc; uniform float opacity, texel; uniform vec3 tint; varying vec2 vUv;
      void main(){
        float s = 0.0;   // 3 × 3 weichzeichnen: glättet Stufen zwischen den einzelnen Lichtproben
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture2D(tAcc, vUv + vec2(float(x), float(y)) * texel * 2.5).a * (x == 0 && y == 0 ? 0.25 : (x == 0 || y == 0 ? 0.125 : 0.0625));
        float fade = 1.0 - smoothstep(0.36, 0.5, length(vUv - 0.5));
        gl_FragColor = vec4(tint, clamp(pow(s, 0.72) * 1.45, 0.0, 1.0) * opacity * fade);
        #include <colorspace_fragment>
      }`,
  });
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), floorMat);
  floorShadow.position.y = 0.0008; floorShadow.renderOrder = 2; floorShadow.userData.noAO = true; floor.add(floorShadow);
  const rnd = (() => { let a = 1234567; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const keyDir = new THREE.Vector3(-0.45, 1, 0.55).normalize();
  function jitterLight() {
    const v = new THREE.Vector3();
    if (rnd() < 0.62) {   // Himmel: kosinusgewichtet um die Senkrechte – ergibt die weiche Kontaktverdunklung
      const u = rnd(), phi = rnd() * Math.PI * 2, r = Math.sqrt(u) * 0.58;
      v.set(Math.cos(phi) * r, Math.sqrt(1 - r * r), Math.sin(phi) * r);
    } else {              // Führungslicht: gerichteter, weicher Schlagschatten
      const phi = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.22;
      v.copy(keyDir).add(new THREE.Vector3(Math.cos(phi) * r, 0, Math.sin(phi) * r)).normalize();
    }
    const d = shadowSpan * 2.2 + 6;
    capLight.position.copy(center).addScaledVector(v, d); capLight.target.position.copy(center);
  }
  let shadowSpan = 3;
  function placeCapture() {
    const s = Math.max(size.x, size.z) * 2.6 + size.y * 1.6 + 1.2;
    shadowSpan = s;
    catcher.scale.set(s, 1, s); catcher.position.set(center.x, 0, center.z);
    floorShadow.scale.set(s, 1, s); floorShadow.position.set(center.x, 0.0008, center.z);
    capCam.left = -s / 2; capCam.right = s / 2; capCam.top = s / 2; capCam.bottom = -s / 2; capCam.near = 0.1; capCam.far = 60; capCam.updateProjectionMatrix();
    capCam.position.set(center.x, 30, center.z); capCam.lookAt(center.x, 0, center.z);
    const sc = capLight.shadow.camera, r = Math.max(size.x, size.y, size.z) * 1.4 + 0.5;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.1; sc.far = s * 3 + 20; sc.updateProjectionMatrix();
  }
  function resetShadows(mode = 'progressive') { accMode = mode; accCount = 0; accTarget = mode === 'progressive' ? 192 : 0; dirty = 3; }
  function stepShadows() {
    if (!model || scenery.visible || accMode === 'idle') return false;
    const samples = accMode === 'live' ? 4 : 6;
    const mats = model.userData.atelierMats || [];
    const prevParent = model.parent, prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha(), prevTM = renderer.toneMapping;
    capScene.add(model);
    for (const m of mats) { m.userData.cw = m.colorWrite; m.userData.dw = m.depthWrite; m.colorWrite = false; m.depthWrite = false; }
    renderer.toneMapping = THREE.NoToneMapping;
    for (let i = 0; i < samples; i++) {
      jitterLight();
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(sampleRT); renderer.setClearColor(0x000000, 0); renderer.clear();
      renderer.render(capScene, capCam);
      // live: gleitend aus dem bisherigen Schatten überblenden; danach fortschreitend mitteln (aus dem gleitenden Stand weiter)
      const w = accMode === 'live' ? 0.1 : (accCount === 0 ? 0.5 : 1 / (accCount + 2));
      const read = accRT[accRead], write = accRT[1 - accRead];
      blendQuad.material.uniforms.tPrev.value = read.texture; blendQuad.material.uniforms.tCur.value = sampleRT.texture; blendQuad.material.uniforms.weight.value = w;
      renderer.setRenderTarget(write); blendQuad.render(renderer);
      accRead = 1 - accRead; accCount++;
    }
    for (const m of mats) { m.colorWrite = m.userData.cw; m.depthWrite = m.userData.dw; }
    renderer.state.buffers.color.setMask(true); renderer.state.buffers.depth.setMask(true);   // Masken für folgende Löschvorgänge wiederherstellen
    prevParent.add(model);
    renderer.toneMapping = prevTM; renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha);
    floorMat.uniforms.tAcc.value = accRT[accRead].texture;
    mainShadowDirty = true;
    if (accMode === 'progressive' && accCount >= accTarget) accMode = 'idle';
    return true;
  }

  // Spiegelung: eigener Spiegel mit schräger Schnittebene, weichgezeichnet und zum Rand auslaufend
  const mirrorRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 4 });
  const mirrorCam = new THREE.PerspectiveCamera();
  const mirrorMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tMirror: { value: mirrorRT.texture }, textureMatrix: { value: new THREE.Matrix4() }, strength: { value: 0.08 }, radius: { value: 0.2 }, texel: { value: new THREE.Vector2(1 / 512, 1 / 512) } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vPos; void main(){ vUv = textureMatrix * vec4(position, 1.0); vPos = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tMirror; uniform float strength, radius; uniform vec2 texel; varying vec4 vUv; varying vec2 vPos;
      void main(){
        vec2 uv = vUv.xy / vUv.w; vec4 acc = vec4(0.0); float ws = 0.0;
        for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { float w = 1.0 / (1.0 + float(x * x + y * y)); acc += texture2D(tMirror, uv + vec2(float(x), float(y)) * texel * 2.6) * w; ws += w; }
        acc /= ws;
        float fade = 1.0 - smoothstep(radius * 0.15, radius, length(vPos));
        gl_FragColor = vec4(acc.rgb, acc.a * fade * strength);
      }`,
  });
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mirrorMat);
  mirror.renderOrder = 1; mirror.userData.noAO = true; floor.add(mirror);
  {
    const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), n = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), cp = new THREE.Vector3(), view = new THREE.Vector3(), look = new THREE.Vector3(), target = new THREE.Vector3(), rot = new THREE.Matrix4();
    mirror.onBeforeRender = (r, sc, cam) => {
      if (mirrorMat.uniforms.strength.value < 0.004 || cam !== camera) return;
      p.setFromMatrixPosition(mirror.matrixWorld); cp.setFromMatrixPosition(cam.matrixWorld);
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
      const prevRT = r.getRenderTarget(), prevBg = sc.background, prevClear = r.getClearColor(new THREE.Color()), prevAlpha = r.getClearAlpha();
      floor.visible = false; overlays.visible = false; sc.background = null;
      r.setRenderTarget(mirrorRT); r.setClearColor(0x000000, 0); r.clear();
      r.render(sc, mirrorCam);
      r.setRenderTarget(prevRT); r.setClearColor(prevClear, prevAlpha);
      sc.background = prevBg; floor.visible = true; overlays.visible = true;
    };
  }
  const overlays = new THREE.Group(); overlays.name = 'Overlays'; scene.add(overlays);

  /* ---------------------------------------------------------------
     4. Modell
     --------------------------------------------------------------- */
  const stageRoot = new THREE.Group(); stageRoot.name = 'Produkt'; scene.add(stageRoot);
  let model = null, modelBox = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.25), new THREE.Vector3(0.5, 1.8, 0.25));
  const center = new THREE.Vector3(0, 0.9, 0), size = new THREE.Vector3(1, 1.8, 0.5);
  let fitDist = 6, mainShadowDirty = true, introLight = 1;
  const doors = new Map();

  /** Eigene Materialien je Modell mit dauerhaft einer Schnittebene (kein Neukompilieren beim Materialisieren) */
  function prepare(g) {
    if (g.userData.atelierMats) return;
    const map = new Map(), clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4);
    g.traverse(o => {
      if (!o.isMesh || o.layers.mask === 2) return;
      const wasOwn = !!o.userData.ownMaterial;
      const conv = m => {
        if (!m) return m;
        let c = map.get(m);
        if (!c) {
          c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
          c.clippingPlanes = [clip]; c.clipShadows = true;
          if (/Pulverbeschichtung/.test(c.name || '')) { c.roughness *= 0.86; c.clearcoat = Math.max(c.clearcoat || 0, 0.36); c.clearcoatRoughness = 0.32; }   // seidiger Glanz wie lackiertes Blech im Studio
          map.set(m, c); if (wasOwn) m.dispose();
        }
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
      o.userData.ownMaterial = true;
    });
    g.userData.atelierMats = [...map.values()];
    g.userData.clip = clip;
  }
  function disposeGroup(g) {
    g.traverse(o => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.userData.ownMaterial) for (const m of [].concat(o.material)) m?.dispose();
    });
  }
  function measureGroup(g) {
    const box = new THREE.Box3();
    g.updateMatrixWorld(true);
    g.traverse(o => {
      if (!o.isMesh || !o.visible || o.userData.noFit || o.layers.mask === 2) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    });
    return box;
  }
  function placeLights() {
    const r = Math.max(size.x, size.y, size.z) * 1.1 + 0.4, sc = key.shadow.camera;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.1; sc.far = r * 8; sc.updateProjectionMatrix();
    const d = Math.max(4, r * 3.2);
    key.position.copy(center).addScaledVector(keyDir, d); key.target.position.copy(center);
    const s = Math.max(size.x, size.z, size.y * 0.7);
    mirror.scale.set(40, 1, 40); mirror.position.set(center.x, 0, center.z);
    mirrorMat.uniforms.radius.value = Math.max(1.6, s * 2.2) / 40;
  }

  let sweep = null;   // { old, neu, t0, dur, top }
  const scan = (() => {
    const g = new THREE.Group(); g.visible = false; g.userData.noAO = true;
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, toneMapped: false, depthTest: true, blending: THREE.AdditiveBlending });
    const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 0, -0.5), new THREE.Vector3(0.5, 0, 0.5), new THREE.Vector3(-0.5, 0, 0.5)]), lineMat);
    const sheetTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sheetTex, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
    g.add(loop, sheet); overlays.add(g);
    return { g, loop, sheet, lineMat };
  })();

  /** Modell setzen. mode: 'sweep' (materialisieren), 'instant' */
  function setModel(g, { mode = 'sweep', dispose = true } = {}) {
    const old = model;
    if (g === old) return;
    if (sweep) finishSweep();
    prepare(g);
    const prevDoors = new Map([...doors].map(([id, d]) => [id, d.to]));
    doors.clear(); clearHotspots();
    stageRoot.add(g);
    const box0 = measureGroup(g), c0 = box0.getCenter(new THREE.Vector3());
    g.position.x -= c0.x; g.position.z -= c0.z; g.position.y -= box0.min.y;
    for (const [id, a] of Object.entries(g.userData.anims || {})) {
      const v = prevDoors.has(id) ? prevDoors.get(id) : (a.value || 0);
      doors.set(id, { anim: a, value: v, from: v, to: v, t0: 0, dur: 1 }); try { a.set(v); } catch { /* Baukasten */ }
    }
    modelBox = measureGroup(g); modelBox.getCenter(center); modelBox.getSize(size);
    model = g;
    buildHotspots(g); placeLights(); placeCapture(); updateFit();
    if (scenery.visible) rooms.fit(modelBox.clone());
    if (measure.on) buildMeasure();
    const top = Math.max(modelBox.max.y, old ? measureGroup(old).max.y : 0) + 0.02;
    if (mode === 'sweep' && !reducedMotion()) {
      g.userData.clip.set(new THREE.Vector3(0, -1, 0), -0.001);
      if (old) old.userData.clip.set(new THREE.Vector3(0, 1, 0), 0.001);
      sweep = { old, neu: g, t0: performance.now(), dur: 760 + top * 220, top, dispose };
      const b = modelBox.clone(); if (old) b.union(measureGroup(old));
      const pad = 0.05, sx = b.max.x - b.min.x + pad * 2, sz = b.max.z - b.min.z + pad * 2;
      scan.loop.scale.set(sx, 1, sz); scan.loop.position.set((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2);
      scan.sheet.scale.set(sx * 1.9, 1, sz * 2.6); scan.sheet.position.copy(scan.loop.position);
      scan.g.visible = true;
      resetShadows('live');
    } else {
      g.userData.clip.set(new THREE.Vector3(0, -1, 0), 1e4);
      if (old) { stageRoot.remove(old); if (dispose) disposeGroup(old); }
      resetShadows('progressive');
    }
    mainShadowDirty = true; dirty = 3; onDoors(openCount(), doors.size);
  }
  function stepSweep(now) {
    if (!sweep) return false;
    const t = clamp((now - sweep.t0) / sweep.dur, 0, 1), e = ease.inOut(t);
    const h = -0.01 + (sweep.top + 0.02) * e;
    sweep.neu.userData.clip.constant = h;
    if (sweep.old) sweep.old.userData.clip.constant = -h;
    scan.g.position.y = h;
    const fadeIn = clamp(t * 8, 0, 1), fadeOut = clamp((1 - t) * 6, 0, 1);
    scan.lineMat.opacity = 0.85 * fadeIn * fadeOut; scan.sheet.material.opacity = 0.16 * fadeIn * fadeOut;
    mainShadowDirty = true;
    if (t >= 1) finishSweep();
    return true;
  }
  function finishSweep() {
    if (!sweep) return;
    sweep.neu.userData.clip.set(new THREE.Vector3(0, -1, 0), 1e4);
    if (sweep.old) { stageRoot.remove(sweep.old); sweep.old.userData.clip.set(new THREE.Vector3(0, -1, 0), 1e4); if (sweep.dispose) disposeGroup(sweep.old); }
    scan.g.visible = false; sweep = null;
    resetShadows('progressive'); dirty = 3;
  }

  /* ---------------------------------------------------------------
     5. Kamera-Regie
     --------------------------------------------------------------- */
  const insets = { cur: { top: 0, right: 0, bottom: 0, left: 0 }, to: { top: 0, right: 0, bottom: 0, left: 0 } };
  function setInsets(next, { instant = false } = {}) { Object.assign(insets.to, next); if (instant) Object.assign(insets.cur, insets.to); dirty = 3; }
  function stepInsets() {
    let moving = false;
    for (const k of ['top', 'right', 'bottom', 'left']) {
      const d = insets.to[k] - insets.cur[k];
      if (Math.abs(d) > 0.4) { insets.cur[k] += d * (reducedMotion() ? 1 : 0.11); moving = true; } else insets.cur[k] = insets.to[k];
    }
    const i = insets.cur;
    camera.setViewOffset(W, H, (i.right - i.left) / 2, (i.bottom - i.top) / 2, W, H);
    if (moving) { bgCenter = { x: (i.left + (W - i.right)) / 2 / W, y: (i.top + (H - i.bottom)) / 2 / H * 0.94 }; if (!moodAnim && mood.bg) paintBackground(mood.bg[0], mood.bg[1]); }
    return moving;
  }
  function fitDistance(dir = new THREE.Vector3(0.6, 0.3, 1).normalize(), fill = 0.8) {
    const i = insets.to, uw = Math.max(160, W - i.left - i.right), uh = Math.max(160, H - i.top - i.bottom);
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect;
    const az = Math.atan2(dir.x, dir.z), horiz = Math.abs(size.x * Math.cos(az)) + Math.abs(size.z * Math.sin(az));
    const depth = Math.abs(size.x * Math.sin(az)) + Math.abs(size.z * Math.cos(az));
    const el = Math.asin(clamp(dir.y, -1, 1)), vert = size.y * Math.cos(el) + depth * Math.sin(Math.abs(el));
    return Math.max((vert / 2) / (tv * (uh / H) * fill), (horiz / 2) / (th * (uw / W) * fill)) + depth / 2;
  }
  function updateFit() {
    fitDist = fitDistance();
    controls.minDistance = Math.max(0.35, Math.min(size.x, size.y, size.z) * 0.6);
    controls.maxDistance = fitDist * 2.6;
    camera.near = Math.max(0.02, fitDist / 300); camera.far = fitDist * 40; camera.updateProjectionMatrix();
  }
  const VIEWS = {
    hero: { dir: [0.62, 0.26, 1], open: false },
    front: { dir: [0.0, 0.1, 1], open: false },
    side: { dir: [1, 0.16, 0.38], open: false },
    low: { dir: [0.9, 0.06, 1], dyRel: -0.03, open: false },
    colour: { dir: [-0.5, 0.18, 1], open: false },
    open: { dir: [0.3, 0.14, 1], open: true, zoom: 0.9 },
    lock: { dir: [0.32, 0.04, 1], zoom: 0.58, open: false },
    top: { dir: [0.4, 1.3, 1], open: false },
    summary: { dir: [0.7, 0.2, 1], open: false },
  };
  let flight = null;
  const sph = new THREE.Spherical();
  function frame(view = 'hero', { instant = false, dur = 1400, keepDoors = false } = {}) {
    const v = typeof view === 'string' ? (VIEWS[view] || VIEWS.hero) : view;
    const dir = new THREE.Vector3(...(v.dir || VIEWS.hero.dir)).normalize();
    const target = new THREE.Vector3();
    let dist;
    if (v.target && model) { target.fromArray(v.target); model.localToWorld(target); }
    else target.set(center.x, center.y + (v.dy || 0) + (v.dyRel || 0) * size.y, center.z);
    if (v.span) { const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), i = insets.to, uh = Math.max(160, H - i.top - i.bottom) / H; dist = (v.span / 2) / (tv * uh * 0.26); }
    else dist = fitDistance(dir) * (v.zoom ? Math.max(0.3, v.zoom) : 1);
    if (typeof v.open === 'boolean' && model && !keepDoors) setDoors(v.open, { onlyView: true });
    const to = { target, radius: dist, theta: Math.atan2(dir.x, dir.z), phi: clamp(Math.acos(clamp(dir.y, -1, 1)), controls.minPolarAngle, controls.maxPolarAngle) };
    sph.setFromVector3(camera.position.clone().sub(controls.target));
    const from = { target: controls.target.clone(), radius: sph.radius, theta: sph.theta, phi: sph.phi };
    to.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    flight = { from, to, t0: performance.now(), dur: instant || reducedMotion() ? 1 : dur, ease: ease.inOut };
    dirty = 3;
  }
  function stepFlight(now) {
    if (!flight) return false;
    const t = clamp((now - flight.t0) / flight.dur, 0, 1), e = flight.ease(t), { from, to } = flight;
    controls.target.lerpVectors(from.target, to.target, e);
    sph.set(Math.exp(lerp(Math.log(from.radius), Math.log(to.radius), e)), lerp(from.phi, to.phi, e), lerp(from.theta, to.theta, e));
    camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target);
    if (t >= 1) { flight = null; dirty = 3; }
    return true;
  }
  let introT0 = 0, introOn = false;
  function playIntro() {
    const dir = new THREE.Vector3(...VIEWS.hero.dir).normalize();
    controls.target.copy(center);
    sph.set(fitDistance(dir) * 1.9, 1.2, Math.atan2(dir.x, dir.z) + 0.9);
    camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target);
    introOn = !reducedMotion(); introT0 = performance.now(); introLight = introOn ? 0 : 1;
    frame('hero', { dur: reducedMotion() ? 1 : 3000 });
    if (flight) flight.ease = ease.outExpo;
  }
  function stepIntro(now) {
    if (!introOn) return false;
    const t = clamp((now - introT0) / 1600, 0, 1); introLight = ease.sine(t);
    scene.environmentIntensity = mood.envInt * (0.15 + 0.85 * introLight); key.intensity = mood.key * introLight;
    if (t >= 1) introOn = false;
    return true;
  }
  function recenter() {
    if (flight || !model) return false;
    const dist = camera.position.distanceTo(controls.target);
    const k = clamp((dist - fitDist * 1.05) / (fitDist * 0.6), 0, 1);
    if (k <= 0 || controls.target.distanceTo(center) < 0.0005) return false;
    const off = center.clone().sub(controls.target).multiplyScalar(0.12 * k);
    controls.target.add(off); camera.position.add(off);
    return true;
  }

  /* ---------------------------------------------------------------
     6. Türen, Klickpunkte, Maßlinien, Zeigen und Klicken
     --------------------------------------------------------------- */
  const openCount = () => [...doors.values()].filter(d => d.to > 0.5).length;
  function animateDoor(id, to) {
    const d = doors.get(id); if (!d) return;
    d.from = d.value; d.to = to; d.t0 = performance.now(); d.dur = reducedMotion() ? 1 : 1050 + Math.abs(to - d.value) * 150;
    dirty = 3;
  }
  function setDoors(open, { onlyView = false } = {}) {
    let i = 0;
    for (const [id, d] of doors) {
      if (onlyView && open && !d.anim.openWithView) continue;
      if (!open && d.to < 0.5) continue;
      const delay = open ? i++ * 120 : 0;
      setTimeout(() => animateDoor(id, open ? 1 : 0), delay);
    }
    setTimeout(() => onDoors(openCount(), doors.size), 40);
  }
  const toggleDoors = () => setDoors(openCount() === 0);
  function toggleDoor(id) { const d = doors.get(id); if (d) { animateDoor(id, d.to > 0.5 ? 0 : 1); setTimeout(() => onDoors(openCount(), doors.size), 20); } }
  function stepDoors(now) {
    let moving = false;
    for (const d of doors.values()) {
      if (d.value === d.to) continue;
      const t = clamp((now - d.t0) / d.dur, 0, 1);
      d.value = t >= 1 ? d.to : lerp(d.from, d.to, ease.inOut(t));
      try { d.anim.set(d.value); } catch { /* Baukasten */ }
      moving = true;
      if (t >= 1 && ![...doors.values()].some(x => x.value !== x.to)) resetShadows('progressive');
    }
    if (moving) { mainShadowDirty = true; if (accMode !== 'live') resetShadows('live'); }
    return moving;
  }

  let hotspots = [], hotspotsHidden = false;
  function clearHotspots() { hotspotLayer.textContent = ''; hotspots = []; }
  function buildHotspots(g) {
    g.updateMatrixWorld(true);
    for (const h of g.userData.hotspots || []) {
      if (!h.anim || !doors.has(h.anim)) continue;
      const el = document.createElement('button');
      el.className = 'hs'; el.type = 'button'; el.setAttribute('aria-label', `${h.label || 'Bewegung'} öffnen oder schließen`);
      el.innerHTML = `<i></i><span>${String(h.label || '').replace(/[<>&]/g, '')}</span>`;
      el.addEventListener('click', e => { e.stopPropagation(); toggleDoor(h.anim); });
      hotspotLayer.appendChild(el);
      const host = h.obj && h.obj.isObject3D ? h.obj : g;
      const local = host.worldToLocal(g.localToWorld(h.at.clone()));
      const nW = (h.n || new THREE.Vector3(0, 0, 1)).clone().transformDirection(g.matrixWorld);
      const nL = nW.transformDirection(new THREE.Matrix4().copy(host.matrixWorld).invert());
      hotspots.push({ el, host, at: local, n: nL, anim: h.anim });
    }
  }
  const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3(), camDir = new THREE.Vector3();
  function screenOf(world) { tmpV.copy(world).project(camera); return { x: (tmpV.x * 0.5 + 0.5) * W, y: (-tmpV.y * 0.5 + 0.5) * H, z: tmpV.z }; }
  function placeHotspots() {
    const moving = !!flight || userMoving || !!sweep;
    for (const h of hotspots) {
      const w = h.host.localToWorld(tmpV.copy(h.at)), s = screenOf(w);
      tmpN.copy(h.n).transformDirection(h.host.matrixWorld); camDir.copy(camera.position).sub(w).normalize();
      const facing = tmpN.dot(camDir) > 0.2 && s.z < 1;
      h.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`;
      h.el.classList.toggle('off', !facing || moving || hotspotsHidden);
      h.el.classList.toggle('open', (doors.get(h.anim)?.to || 0) > 0.5);
    }
  }

  const measure = { on: false, lines: [], labels: [], t0: 0 };
  function buildMeasure() {
    clearMeasure();
    if (!model) return;
    const dims = model.userData.dims || { w: size.x * 1000, h: size.y * 1000, d: size.z * 1000 };
    const b = modelBox, off = Math.max(0.07, Math.max(size.x, size.z) * 0.09), tick = off * 0.32;
    const add = pts => { const geo = new THREE.BufferGeometry().setFromPoints(pts); const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: mood.line, transparent: true, opacity: 0, depthTest: false, toneMapped: false })); l.renderOrder = 10; overlays.add(l); measure.lines.push(l); };
    const seg = (a, c, d) => add([a, c, a.clone().sub(d), a.clone().add(d), c.clone().sub(d), c.clone().add(d)]);
    const zf = b.max.z + off, xr = b.max.x + off, y0 = 0.002;
    const W0 = new THREE.Vector3(b.min.x, y0, zf), W1 = new THREE.Vector3(b.max.x, y0, zf);
    const H0 = new THREE.Vector3(xr, 0, b.max.z), H1 = new THREE.Vector3(xr, b.max.y, b.max.z);
    const D0 = new THREE.Vector3(xr, y0, b.min.z), D1 = new THREE.Vector3(xr, y0, b.max.z);
    seg(W0, W1, new THREE.Vector3(0, 0, tick)); seg(H0, H1, new THREE.Vector3(tick, 0, 0)); seg(D0, D1, new THREE.Vector3(tick, 0, 0));
    const fmt = v => Math.round(v).toLocaleString('de-DE');
    const lab = (txt, p, k) => { const el = document.createElement('div'); el.className = 'ml'; el.innerHTML = `<b>${txt}</b><i>${k}</i>`; labelLayer.appendChild(el); measure.labels.push({ el, p }); };
    lab(fmt(dims.w), W0.clone().lerp(W1, 0.5), 'Breite'); lab(fmt(dims.h), H0.clone().lerp(H1, 0.5), 'Höhe'); lab(fmt(dims.d), D0.clone().lerp(D1, 0.5), 'Tiefe');
    measure.t0 = performance.now(); dirty = 3;
  }
  function clearMeasure() { for (const l of measure.lines) { overlays.remove(l); l.geometry.dispose(); l.material.dispose(); } measure.lines = []; measure.labels = []; labelLayer.textContent = ''; }
  function setMeasure(on) { measure.on = !!on; if (measure.on) buildMeasure(); else clearMeasure(); dirty = 3; }
  function stepMeasure(now) {
    if (!measure.on || !measure.lines.length) return false;
    const t = clamp((now - measure.t0) / 650, 0, 1), e = ease.out(t);
    for (const l of measure.lines) l.material.opacity = 0.9 * e;
    for (const m of measure.labels) m.el.style.opacity = String(e);
    return t < 1;
  }
  function placeLabels() { for (const m of measure.labels) { const s = screenOf(m.p); m.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%)`; } }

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
    if ((p && p.anim) !== (hoverPick && hoverPick.anim)) { hoverPick = p; canvas.style.cursor = p ? 'pointer' : ''; }
    onHover(p, e);
  });
  canvas.addEventListener('pointerleave', () => { hoverPick = null; canvas.style.cursor = ''; onHover(null); });
  canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y), quick = performance.now() - downAt.t < 450; downAt = null;
    if (moved > 5 || !quick) return;
    const p = pickAt(e.clientX, e.clientY); if (p && p.anim) toggleDoor(p.anim);
  });
  canvas.addEventListener('dblclick', e => {
    if (!model) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, camera);
    const hit = rc.intersectObject(model, true).find(h => h.object.visible && h.object.layers.mask !== 2);
    if (!hit) { frame('hero'); return; }
    const dir = camera.position.clone().sub(controls.target).normalize();
    const p = hit.point.clone(); model.worldToLocal(p);
    frame({ dir: dir.toArray(), target: p.toArray(), span: Math.max(0.25, Math.min(size.y, size.x) * 0.45) }, { dur: 1000, keepDoors: true });
  });

  /* ---------------------------------------------------------------
     7. Größe und Schleife
     --------------------------------------------------------------- */
  function resize() {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(dpr()); renderer.setSize(W, H, false);
    composer.setPixelRatio(dpr()); composer.setSize(W, H);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const mw = Math.round(W * dpr() * 0.5), mh = Math.round(H * dpr() * 0.5);
    mirrorRT.setSize(mw, mh); mirrorMat.uniforms.texel.value.set(1 / mw, 1 / mh);
    const bh = Math.max(64, Math.round(1024 * H / W));
    if (bgCanvas.height !== bh) { bgCanvas.height = bh; bgTex.dispose(); }   // neue Größe: Textur neu anlegen (unveränderlicher Speicher)
    if (mood.bg) paintBackground(...(bgColors.to || mood.bg));
    if (model) updateFit();
    dirty = 3;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let autoRotate = false, last = performance.now(), frames = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    let active = false;
    active = stepMood(now) || active;
    active = stepIntro(now) || active;
    active = stepFlight(now) || active;
    active = stepInsets() || active;
    active = stepDoors(now) || active;
    active = stepSweep(now) || active;
    active = stepMeasure(now) || active;
    if (!flight) { controls.autoRotate = autoRotate && !userMoving; if (controls.update(dt)) active = true; if (controls.autoRotate) active = true; }
    active = recenter() || active;
    const shadowsWorking = stepShadows();
    if (active || shadowsWorking || dirty > 0) {
      if (mainShadowDirty) { renderer.shadowMap.needsUpdate = true; mainShadowDirty = false; }
      composer.render(dt);
      dirty = Math.max(0, dirty - 1);
      placeHotspots(); placeLabels();
      if (++frames === 2) onReady();
    }
  }

  return {
    renderer, scene, camera, controls, composer, key,
    async init(moodKey = 'studio') { await setMood(moodKey, { instant: true }); requestAnimationFrame(loop); },
    setModel, disposeGroup, setMood, setInsets, frame, playIntro, setMeasure, setDoors, toggleDoors, toggleDoor,
    setHotspotsHidden(v) { hotspotsHidden = !!v; dirty = 3; },
    setAutoRotate(v) { autoRotate = !!v; dirty = 3; },
    get mood() { return moodName; },
    get views() { return (model && model.userData.views) || []; },
    get dims() { return model && model.userData.dims; },
    get doorCount() { return doors.size; },
    get openDoors() { return openCount(); },
    get busy() { return !!sweep || !!flight || accMode !== 'idle'; },
    invalidate() { dirty = 3; },
    /** Standbild der Bühne in voller Qualität (für Teilen-Vorschau und Anfrage) */
    snapshot(maxSide = 640) {
      composer.render(0);
      const s = maxSide / Math.max(canvas.width, canvas.height), c = document.createElement('canvas');
      c.width = Math.round(canvas.width * s); c.height = Math.round(canvas.height * s);
      c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
      return c;
    },
    envFor,
  };
}
