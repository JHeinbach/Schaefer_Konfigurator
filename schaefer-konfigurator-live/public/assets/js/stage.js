/* =====================================================================
   3D-Bühne: Studio-Licht, weiche Kontaktschatten, Umgebungsverdeckung,
   Kamerafahrten, Bewegungen (Türen, Schubladen, Tischhöhe), Bemaßung,
   Standbild- und GLB-Export. Rendert nur bei Bedarf (GPU ruht im Stillstand).
   ---------------------------------------------------------------------
   Inhalt
     1. Studio-Umgebung
     2. Stage: Renderer, Kamera, Steuerung
     3. Modell setzen, einpassen, Ansichten
     4. Bewegungen und Bemaßung
     5. Rendern nur bei Bedarf
     6. Standbild und GLB-Export
     7. disposeOwned: Speicher freigeben
   ===================================================================== */
import * as THREE from 'three';
import { createModelButtonLayer } from './model-buttons.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';
import { initKit, defineMaterials } from './kit.js';

const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function studioEnvironment() {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshStandardMaterial({ side: THREE.BackSide, color: '#5d6166', roughness: 1 }));
  room.position.y = 3.5; env.add(room);
  const panel = (w, h, x, y, z, k, lookAt = [0, 1, 0], col = [1, 1, 1]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(...lookAt); env.add(m);
  };
  panel(6, 4, 0, 7.2, 0.5, 3.2);                    // großes Deckenlicht
  panel(3, 3.4, -4.6, 3.2, 3.2, 7.5);               // Hauptlicht vorne links
  panel(2.2, 3, 4.8, 2.6, 2.4, 3.2, [0, 1, 0], [0.96, 0.98, 1]);   // Aufhellung rechts
  panel(5, 1.4, 0, 2.4, -5.6, 4.0);                 // Kante hinten
  panel(4, 0.5, 0, 0.3, 5.6, 1.6);                  // Bodenreflex vorne
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.56, 0.57) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.49; env.add(ground);
  return env;
}

export class Stage {
  constructor(host, { quality = 'hoch', onChange } = {}) {
    this.host = host; this.quality = quality; this.onChange = onChange;
    this.loop = this.loop.bind(this); this.running = false; this.disposed = false; this.needs = true;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'standard' ? 1.25 : 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.className = 'stage-canvas'; r.domElement.setAttribute('aria-label', '3D-Ansicht – mit der Maus ziehen zum Drehen, Mausrad zum Zoomen');
    host.append(r.domElement);
    initKit(r); defineMaterials();
    this.labels = new CSS2DRenderer(); this.labels.domElement.className = 'stage-labels'; host.append(this.labels.domElement);

    this.scene = new THREE.Scene();
    this.bg = new THREE.Color('#ECEEF0'); this.scene.background = this.bg;
    const pm = new THREE.PMREMGenerator(r); this.environmentTarget = pm.fromScene(this.studioScene = studioEnvironment(), 0.035); this.scene.environment = this.environmentTarget.texture; pm.dispose();
    this.scene.environmentIntensity = 0.95;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.02, 60);
    this.camera.position.set(2.6, 1.7, 3.6);
    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.085, rotateSpeed: 0.75, zoomSpeed: 0.9, panSpeed: 0.8, minDistance: 0.35, maxDistance: 14, maxPolarAngle: Math.PI * 0.495, screenSpacePanning: true });
    this.controls.addEventListener('change', () => this.invalidate());
    this.controls.addEventListener('start', () => { this.userMoved = true; this.flight = null; host.classList.add('grabbing'); });
    this.controls.addEventListener('end', () => host.classList.remove('grabbing'));

    // Licht: Umgebung + ein Schatten werfendes Hauptlicht
    this.key = new THREE.DirectionalLight('#ffffff', 1.55);
    this.key.position.set(-1.7, 6.2, 2.6); this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0003; this.key.shadow.normalBias = 0.018;
    this.scene.add(this.key, this.key.target);
    this.fill = new THREE.HemisphereLight('#ffffff', '#c9ccd0', 0.25); this.scene.add(this.fill);

    // Boden: Schattenfänger + weiche Kontaktschatten
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.11 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.initContactShadow();

    // Nachbearbeitung (Umgebungsverdeckung)
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.gtao = new GTAOPass(this.scene, this.camera, 512, 512);
    this.gtao.updateGtaoMaterial({ radius: 0.18, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    this.gtao.blendIntensity = 0.85;
    this.composer.addPass(this.gtao);
    this.composer.addPass(new OutputPass());
    this.useAO = quality !== 'standard';

    this.model = null; this.anims = {}; this.tweens = []; this.dims = null; this.showDims = false;
    this.modelButtons = createModelButtonLayer(THREE, host, this.camera, id => this.toggle(id), id => this.anims[id], () => this.model);
    this.needs = true; this.running = false; this.disposed = false;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.resize();
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; host.classList.add('lost'); });
    r.domElement.addEventListener('webglcontextrestored', () => { this.lost = false; host.classList.remove('lost'); this.invalidate(); });
    this.visibilityHandler = () => { if (!document.hidden) this.invalidate(); };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.invalidate();
  }

  setTheme(dark) { this.bg.set(dark ? '#1A1D21' : '#ECEEF0'); this.floor.material.opacity = dark ? 0.26 : 0.11; this.invalidate(); }

  initContactShadow() {
    const W = 6, H = 6, CAM_H = 0.6;
    this.cs = { W, H };
    const rt = new THREE.WebGLRenderTarget(512, 512); rt.texture.generateMipmaps = false;
    const rtBlur = new THREE.WebGLRenderTarget(512, 512); rtBlur.texture.generateMipmaps = false;
    const group = new THREE.Group(); group.position.y = 0.0006; this.scene.add(group);
    const geo = new THREE.PlaneGeometry(W, H).rotateX(Math.PI / 2);
    const plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture, opacity: 0.62, transparent: true, depthWrite: false }));
    plane.renderOrder = 1; plane.scale.y = -1; group.add(plane);
    const blurPlane = new THREE.Mesh(geo); blurPlane.visible = false; group.add(blurPlane);
    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0, CAM_H); cam.rotation.x = Math.PI / 2; group.add(cam);
    const depth = new THREE.MeshDepthMaterial(); depth.userData.darkness = { value: 1.25 };
    depth.onBeforeCompile = sh => { sh.uniforms.darkness = depth.userData.darkness; sh.fragmentShader = 'uniform float darkness;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );'); };
    depth.depthTest = false; depth.depthWrite = false;
    const hb = new THREE.ShaderMaterial(HorizontalBlurShader); hb.depthTest = false;
    const vb = new THREE.ShaderMaterial(VerticalBlurShader); vb.depthTest = false;
    Object.assign(this.cs, { rt, rtBlur, group, plane, blurPlane, cam, depth, hb, vb, dirty: true });
  }
  renderContactShadow() {
    const { rt, rtBlur, plane, blurPlane, cam, depth, hb, vb } = this.cs, r = this.renderer;
    const bg = this.scene.background; this.scene.background = null;
    const fv = this.floor.visible; this.floor.visible = false; plane.visible = false;
    const lv = this.dims ? this.dims.visible : false; if (this.dims) this.dims.visible = false;
    this.scene.overrideMaterial = depth; const cc = r.getClearAlpha(); r.setClearAlpha(0);
    r.setRenderTarget(rt); r.render(this.scene, cam); this.scene.overrideMaterial = null;
    const blur = amount => {
      blurPlane.visible = true;
      blurPlane.material = hb; blurPlane.material.uniforms.tDiffuse.value = rt.texture; hb.uniforms.h.value = amount / 256;
      r.setRenderTarget(rtBlur); r.render(blurPlane, cam);
      blurPlane.material = vb; blurPlane.material.uniforms.tDiffuse.value = rtBlur.texture; vb.uniforms.v.value = amount / 256;
      r.setRenderTarget(rt); r.render(blurPlane, cam); blurPlane.visible = false;
    };
    blur(2.2); blur(0.9);
    r.setRenderTarget(null); r.setClearAlpha(cc);
    plane.visible = true; this.floor.visible = fv; this.scene.background = bg; if (this.dims) this.dims.visible = lv;
    this.cs.dirty = false;
  }

  resize() {
    const w = Math.max(10, this.host.clientWidth), h = Math.max(10, this.host.clientHeight);
    this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = w + 'px'; this.renderer.domElement.style.height = h + 'px';
    this.labels.setSize(w, h); this.composer.setSize(w, h);
    const pr = this.renderer.getPixelRatio(); this.gtao.setSize(Math.round(w * pr), Math.round(h * pr));
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.invalidate();
  }

  /** Neues Modell zeigen. keepView: Blickrichtung und Abstand relativ beibehalten */
  setModel(group, { keepView = true } = {}) {
    const old = this.model, previous = new Map(Object.entries(this.anims || {}).map(([id, a]) => [id, a.value || 0]));
    if (old) { this.scene.remove(old); disposeOwned(old); }
    this.tweens = []; this.model = group; this.scene.add(group);
    group.traverse(o => { if (o.isMesh) { o.layers.enable(1); o.castShadow = o.castShadow !== false; o.receiveShadow = true; } });
    this.anims = group.userData.anims || {};
    this.modelButtons.set(group.userData.hotspots);
    for (const [id, a] of Object.entries(this.anims)) { a.value = previous.get(id) ?? a.value ?? 0; a.set(a.value); }
    const assemblyBounds = group.userData.assemblyBounds;
    const box = assemblyBounds ? new THREE.Box3(new THREE.Vector3(...assemblyBounds.min), new THREE.Vector3(...assemblyBounds.max)) : new THREE.Box3().setFromObject(group, true);
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    this.bounds = { box, size, center };
    // Schattenkamera eng um das Modell
    const R = Math.max(size.x, size.y, size.z) * 0.9 + 0.3;
    Object.assign(this.key.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.5, far: 16 }); this.key.shadow.camera.updateProjectionMatrix();
    this.key.target.position.copy(center); this.key.position.copy(center).add(new THREE.Vector3(-1.7, 6.2, 2.6));
    const sc = Math.max(1.2, Math.max(size.x, size.z) * 1.6 + 0.8); this.cs.group.scale.set(sc / this.cs.W, 1, sc / this.cs.H); this.cs.group.position.x = center.x; this.cs.group.position.z = center.z;
    this.cs.cam.far = Math.max(0.6, size.y * 0.35); this.cs.cam.updateProjectionMatrix();
    this.cs.dirty = true;
    if (!old || !keepView || !this.userMoved) this.setView(group.userData.defaultView || 'perspektive', { animate: !!old && !reduceMotion() });
    // keepView erhält Position und Ziel auch beim Austausch der Geometrie.
    this.updateDims();
    this.invalidate();
  }
  /** Nach Umbau: Ziel in die Modellmitte, Abstand an die neue Größe anpassen – Blickrichtung bleibt */
  refit() {
    const { center, size } = this.bounds; const ctl = this.controls;
    const dir = this.camera.position.clone().sub(ctl.target);
    const prevDist = dir.length(); dir.normalize();
    const target = new THREE.Vector3(center.x, Math.min(center.y, size.y * 0.5), center.z);
    const want = this.fitDistance(size, this.camera.fov, dir, target);
    const ratio = this.lastFit ? prevDist / this.lastFit : 1;
    this.lastFit = want;
    this.flyTo(target.clone().add(dir.multiplyScalar(want * Math.min(Math.max(ratio, 0.25), 2.5))), target, 420);
  }
  /** Abstand, bei dem alle Ecken des Modells mit Rand ins Bild passen (exakte Projektion, Binärsuche) */
  fitDistance(size, fov = this.camera.fov, dir, target, margin = 0.86) {
    if (!this.bounds) return 3;
    const box = this.bounds.box;
    dir = (dir || this.camera.position.clone().sub(this.controls.target)).clone().normalize();
    target = target || this.controls.target;
    const cam = this.camera.clone(); cam.fov = fov; cam.aspect = this.camera.aspect; cam.updateProjectionMatrix();
    const corners = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
    const fits = d => {
      cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld();
      return corners.every(c => { const p = c.clone().project(cam); return p.z < 1 && Math.abs(p.x) <= margin && Math.abs(p.y) <= margin; });
    };
    let lo = 0.2, hi = 40;
    for (let i = 0; i < 28; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  views() {
    const custom = (this.model && this.model.userData.views) || [];
    const base = [
      { id: 'perspektive', name: 'Perspektive', dir: [0.62, 0.32, 1] },
      { id: 'vorne', name: 'Vorne', dir: [0, 0.08, 1] },
      { id: 'seite', name: 'Seite', dir: [1, 0.12, 0.12] },
      { id: 'oben', name: 'Von oben', dir: [0.3, 1.3, 0.75] },
      { id: 'innen', name: 'Innen', dir: [0.25, 0.1, 1], zoom: 0.72, open: true },
    ];
    return [...base.filter(b => !custom.some(c => c.id === b.id)), ...custom];
  }
  setView(id, { animate = true } = {}) {
    if (!this.bounds) return;
    const v = this.views().find(x => x.id === id) || this.views()[0];
    const { center, size } = this.bounds;
    const target = v.target ? new THREE.Vector3(...v.target) : new THREE.Vector3(center.x, Math.min(center.y, size.y * 0.5) + (v.dy || 0), center.z);
    const dir = new THREE.Vector3(...v.dir).normalize();
    const full = this.fitDistance(size, this.camera.fov, dir, target);
    const dist = full * (v.zoom || 1); this.lastFit = full;
    const pos = target.clone().add(dir.multiplyScalar(v.dist || dist));
    if (v.open !== undefined) for (const [k, a] of Object.entries(this.anims)) if (a.openWithView) this.animate(k, v.open ? 1 : 0);
    this.userMoved = false;
    if (animate && !reduceMotion()) this.flyTo(pos, target, 750); else { this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); this.invalidate(); }
  }
  flyTo(pos, target, ms = 700) {
    this.flight = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos, t1: target, start: performance.now(), ms };
    this.invalidate();
  }

  /** Bewegung (0 = zu, 1 = auf) */
  animate(id, to, ms = 900) {
    const a = this.anims[id]; if (!a) return;
    if (reduceMotion()) { a.value = to; a.set(to); this.cs.dirty = true; this.invalidate(); return; }
    // Gleiche Feder wie in der Kundenansicht (product-stage): Einzelteile, Baugruppen und Baukästen bewegen sich identisch
    const old = this.tweens.find(t => t.id === id);
    this.tweens = this.tweens.filter(t => t.id !== id);
    this.tweens.push({ id, to, vel: old?.vel || 0, last: performance.now() });
    a.target = to;
    this.invalidate();
  }
  toggle(id) { const a = this.anims[id]; if (a) this.animate(id, (a.target ?? a.value ?? 0) > 0.5 ? 0 : 1); }

  /* ---------- Bemaßung ---------- */
  setDims(on) { this.showDims = on; this.updateDims(); this.invalidate(); }
  updateDims() {
    if (this.dims) { this.scene.remove(this.dims); this.dims.traverse(o => { if (o.element) o.element.remove(); if (o.geometry) o.geometry.dispose(); }); this.dims = null; }
    if (!this.showDims || !this.bounds) return;
    const d = this.model.userData.dims || {}; const { box } = this.bounds;
    const g = new THREE.Group(); const mat = new THREE.LineBasicMaterial({ color: '#009FE3', depthTest: false, transparent: true });
    const line = (a, b) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), mat); l.renderOrder = 10; g.add(l); };
    const label = (txt, p) => { const el = document.createElement('div'); el.className = 'dim-label'; el.textContent = txt; const o = new CSS2DObject(el); o.position.copy(p); g.add(o); };
    const off = 0.08, y0 = 0.002;
    const x0 = box.min.x, x1 = box.max.x, z1 = box.max.z, z0 = box.min.z, y1 = box.max.y;
    line(new THREE.Vector3(x0, y0, z1 + off), new THREE.Vector3(x1, y0, z1 + off)); label(`${(d.w ?? Math.round((x1 - x0) * 1000)).toLocaleString('de-DE')} mm`, new THREE.Vector3((x0 + x1) / 2, y0, z1 + off));
    line(new THREE.Vector3(x1 + off, y0, z0), new THREE.Vector3(x1 + off, y0, z1)); label(`${(d.d ?? Math.round((z1 - z0) * 1000)).toLocaleString('de-DE')} mm`, new THREE.Vector3(x1 + off, y0, (z0 + z1) / 2));
    line(new THREE.Vector3(x1 + off, 0, z1), new THREE.Vector3(x1 + off, y1, z1)); label(`${(d.h ?? Math.round(y1 * 1000)).toLocaleString('de-DE')} mm`, new THREE.Vector3(x1 + off, y1 / 2, z1));
    if (d.extra) for (const e of d.extra) { line(new THREE.Vector3(...e.a), new THREE.Vector3(...e.b)); label(e.text, new THREE.Vector3(...e.a).lerp(new THREE.Vector3(...e.b), 0.5)); }
    this.dims = g; this.scene.add(g);
  }

  invalidate() {
    this.needs = true;
    if (this.disposed) return;
    // Verdeckter Tab: Browser pausiert requestAnimationFrame → Endzustand sofort als Einzelbild zeichnen
    if (document.hidden) { clearTimeout(this.hiddenTimer); this.hiddenTimer = setTimeout(() => this.renderNow(), 30); return; }
    if (!this.running) { this.running = true; requestAnimationFrame(this.loop); }
  }
  renderNow() {
    if (this.disposed || this.lost) return;
    if (this.flight) { this.camera.position.copy(this.flight.p1); this.controls.target.copy(this.flight.t1); this.flight = null; }
    for (const tw of this.tweens) { const a = this.anims[tw.id]; if (a) { a.value = tw.to; a.set(tw.to); } }
    if (this.tweens.length) { this.tweens = []; this.cs.dirty = true; }
    this.controls.update();
    if (this.cs.dirty) this.renderContactShadow();
    if (this.useAO) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    this.needs = false; this.running = false;
  }
  loop(t) {
    if (this.disposed) return;
    if (document.hidden || this.lost) { this.running = false; return; }
    let busy = false;
    if (this.flight) {
      const f = this.flight; const k = Math.min(1, (t - f.start) / f.ms), e = ease(k);
      this.camera.position.lerpVectors(f.p0, f.p1, e); this.controls.target.lerpVectors(f.t0, f.t1, e);
      if (k >= 1) this.flight = null; busy = true;
    }
    if (this.tweens.length) {
      for (const tw of this.tweens) {
        const a = this.anims[tw.id]; if (!a) { tw.done = true; continue; }
        const dt = Math.min(.05, Math.max(0, (t - tw.last) / 1000)); tw.last = t;
        const k = 34, c = 2 * Math.sqrt(k) * 0.9, acc = k * (tw.to - (a.value || 0)) - c * tw.vel;
        tw.vel += acc * dt; a.value = Math.max(0, Math.min(1, (a.value || 0) + tw.vel * dt));
        if (Math.abs(tw.to - a.value) < 1e-3 && Math.abs(tw.vel) < 1e-3) { a.value = tw.to; tw.done = true; }
        a.set(a.value);
      }
      this.tweens = this.tweens.filter(x => !x.done); this.cs.dirty = true; busy = true;
    }
    const moved = this.controls.update();
    if (this.needs || busy || moved) {
      this.needs = false;
      if (this.cs.dirty) this.renderContactShadow();
      if (this.useAO && !busy && !moved) this.composer.render(); else this.renderer.render(this.scene, this.camera);
      this.labels.render(this.scene, this.camera);
      this.modelButtons.update();
      if (!busy && !moved && this.useAO === false) { /* fertig */ }
      requestAnimationFrame(this.loop);
      // Nach Bewegungsende noch ein Bild mit Umgebungsverdeckung
      if (busy || moved) this.needs = true;
      return;
    }
    this.running = false;
  }

  /** Standbild (PNG/JPEG) – optional größer als die Bühne */
  snapshot({ width = 1600, height = 1000, type = 'image/png', quality = 0.92, transparent = false } = {}) {
    const r = this.renderer, oldSize = r.getSize(new THREE.Vector2()), oldPR = r.getPixelRatio();
    const oldAspect = this.camera.aspect;
    r.setPixelRatio(1); r.setSize(width, height, false); this.composer.setSize(width, height); this.gtao.setSize(width, height);
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    const bg = this.scene.background; if (transparent) { this.scene.background = null; r.setClearColor(0x000000, 0); }
    if (this.dims) this.dims.visible = false;
    if (this.cs.dirty) this.renderContactShadow();
    if (this.useAO && !transparent) this.composer.render(); else r.render(this.scene, this.camera);
    const url = r.domElement.toDataURL(type, quality);
    this.scene.background = bg; if (this.dims) this.dims.visible = true;
    r.setPixelRatio(oldPR); r.setSize(oldSize.x, oldSize.y, false); this.camera.aspect = oldAspect; this.camera.updateProjectionMatrix(); this.resize();
    return url;
  }
  async exportGLB(name = 'modell') {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const ex = new GLTFExporter();
    const clone = this.model.clone(true); clone.name = name;
    return new Promise((resolve, reject) => ex.parse(clone, buf => resolve(new Blob([buf], { type: 'model/gltf-binary' })), reject, { binary: true, onlyVisible: true }));
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; clearTimeout(this.hiddenTimer); this.ro.disconnect(); this.controls.dispose();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    if (this.model) disposeOwned(this.model);
    if (this.dims) this.dims.traverse(o => {o.element?.remove();o.geometry?.dispose();o.material?.dispose();});
    for (const pass of this.composer.passes) pass.dispose?.();
    this.composer.dispose(); this.environmentTarget?.dispose();
    this.studioScene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    this.floor.geometry.dispose();this.floor.material.dispose();this.key.shadow.map?.dispose();
    this.cs.rt.dispose();this.cs.rtBlur.dispose();this.cs.plane.geometry.dispose();
    for (const mat of [this.cs.plane.material,this.cs.depth,this.cs.hb,this.cs.vb]) mat.dispose();
    this.modelButtons.dispose(); this.renderer.dispose();this.host.innerHTML = '';
  }
}

export function disposeOwned(root) {
  root.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.isMesh && o.name && o.name.startsWith('zusammengefasst:')) o.geometry.dispose();
    if (o.userData && o.userData.ownGeometry && o.geometry) o.geometry.dispose();
    if (o.userData?.ownMaterial) for (const mat of (Array.isArray(o.material) ? o.material : [o.material])) { for (const t of mat?.userData?.surfaceTextures || []) t.dispose(); mat?.dispose(); }
    if (o.element) o.element.remove();
  });
}
