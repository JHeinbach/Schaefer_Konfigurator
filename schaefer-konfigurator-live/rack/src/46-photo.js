/* =====================================================================
   FOTOSTUDIO – fotorealistische Standbilder per GPU-Pathtracing
   Physikalisch basiertes Pathtracing (three-gpu-pathtracer, BVH aus
   three-mesh-bvh): globale Beleuchtung, weiche Schatten aus Flächenlichtern,
   echte Glasbrechung, Klarlack der Pulverbeschichtung, Tiefenschärfe für
   Detailaufnahmen, kantenerhaltende Entrauschung. Eigener WebGL-Kontext,
   Rechnung in Kacheln und Häppchen – die Oberfläche bleibt flüssig.
   Aufnahmeort: Fotostudio mit Hohlkehle, Softbox oben, Streiflichtern seitlich.
   ---------------------------------------------------------------------
   Inhalt (alles im Modul Photo)
     1. Fähigkeitsprüfung und Nachladen der Pathtracing-Bibliotheken (load)
     2. Materialien für den Pathtracer
     3. Fotostudio (Hohlkehle, Softbox, Streiflichter)
     4. Szene je Konfiguration einmal aufbauen
     5. Aufnahme (render): in Kacheln rechnen, entrauschen, Bild zurückgeben
   ===================================================================== */
// Kontrolle an die Ereignisschleife abgeben – ohne Zeitgeber-Drosselung in Hintergrund-Tabs
const yieldTask = () => new Promise(r => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
const Photo = (() => {
  let PT = null, BVH = null, FSQ = null, loading = null;
  let renderer = null, canvas = null, pt = null, denoise = null;
  let built = null;                 // { key, scene, root, doors, doorMode, box }
  let busy = false;
  // Fähigkeitsprüfung erst bei Bedarf und mit sofort freigegebenem Testkontext (jeder offene Kontext belegt Grafikspeicher)
  let supportedCache = null;
  const supportedNow = () => {
    if (supportedCache !== null) return supportedCache;
    try { const gl = document.createElement('canvas').getContext('webgl2'); supportedCache = !!(gl && gl.getExtension('EXT_color_buffer_float')); const lc = gl && gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext(); }
    catch (e) { supportedCache = false; }
    return supportedCache;
  };

  function load() {
    if (!loading) loading = Promise.all([import('three-gpu-pathtracer'), import('three-mesh-bvh'), import('three/addons/postprocessing/Pass.js')])
      .then(([a, b, c]) => { PT = a; BVH = b; FSQ = c.FullScreenQuad; });
    return loading;
  }
  let lost = false, fails = 0;
  const syncBuf = new Float32Array(4), syncHalf = new Uint16Array(4);
  function dropRenderer() {
    if (built) { built.scene.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); built = null; }
    try { renderer && renderer.dispose(); } catch (e) {}
    renderer = null; pt = null; canvas = null;
  }
  function ensure(w, h) {
    // Grafikkontext verloren/wiederhergestellt (GPU-Watchdog bei sehr langen Durchläufen) oder unplausibles Ergebnis
    // → Renderer samt Zeichenfläche komplett neu (die wiederhergestellten GPU-Tabellen des Pathtracers sind nicht verlässlich)
    if (renderer && (lost || renderer.getContext().isContextLost())) dropRenderer();
    lost = false;
    if (!renderer) {
      canvas = document.createElement('canvas');
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(1);
      renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const cvs = canvas;
      cvs.addEventListener('webglcontextlost', e => { e.preventDefault(); if (cvs === canvas) lost = true; });
      cvs.addEventListener('webglcontextrestored', () => { if (cvs === canvas) lost = true; });
      pt = newTracer();
      denoise = new FSQ(new PT.DenoiseMaterial({ map: null, blending: THREE.NoBlending, premultipliedAlpha: false }));
    }
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    // kurze GPU-Durchläufe je Kachel (≤ ~0,15 Mio. Pixel, nach Fehlern noch kleiner) – kein Watchdog-Abbruch
    const t = Math.min(8, Math.max(2, Math.ceil(Math.sqrt(w * h / (fails ? 50000 : 90000))))); pt.tiles.set(t, t);
  }
  // Plausibilität gegen das Echtzeit-Bild derselben Pose: Helligkeitsraster 24 × 10 – große dunkle Abweichungen
  // (schwarzer Korpus/Hintergrund nach GPU-Fehlern) werden verworfen
  function grid(cv) {
    const c = document.createElement('canvas'); c.width = 24; c.height = 10; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(cv, 0, 0, 24, 10); const d = x.getImageData(0, 0, 24, 10).data, g = new Float32Array(240);
    for (let i = 0; i < 240; i++) g[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
    return g;
  }
  function plausible(out, ref) {
    const a = grid(out); let mn = 255, mx = 0; for (const v of a) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    if (mx - mn < 6) return 'leer';
    if (!ref) return null;
    const b = grid(ref); let dark = 0; for (let i = 0; i < 240; i++) if (b[i] - a[i] > 70) dark++;
    return dark > 240 * 0.12 ? `dunkel (${dark}/240)` : null;
  }

  // Neuer Pathtracer im selben Grafikkontext (kein Kontextverlust – der Browser sperrt WebGL nach mehreren Verlusten)
  function newTracer() {
    const t = new PT.WebGLPathTracer(renderer);
    Object.assign(t, { minSamples: 1, renderDelay: 0, fadeDuration: 0, rasterizeScene: false, renderToCanvas: false, synchronizeRenderSize: true });
    t.bounces = 8; t.transmissiveBounces = 10; t.filterGlossyFactor = 0.5; t.tiles.set(2, 2);
    return t;
  }
  function freshTracer() {
    if (pt) for (const r of [pt._pathTracer, pt._lowResPathTracer]) { try { r.material && r.material.dispose && r.material.dispose(); r.dispose && r.dispose(); } catch (e) {} }
    pt = newTracer();
  }

  /* ---------- Materialien für den Pathtracer ---------- */
  const coverage = new Map();
  function perfCoverage(tex) {
    let t = coverage.get(tex); if (t) return t;
    const src = tex.image, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { const v = 255 - (255 - d.data[i + 1]) * 0.6; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.copy(tex.repeat); t.offset.copy(tex.offset); t.colorSpace = tex.colorSpace;
    coverage.set(tex, t); return t;
  }
  // gespiegelte Bauteile (negative Skalierung) drehen den Umlaufsinn → doppelseitig; Glas als echte Transmission;
  // Beschriftungen (unbeleuchtet) als matte Oberfläche; Lochbleche mit harter Alphamaske (kein Rauschen)
  function convert(m, cache) {
    let n = cache.get(m); if (n) return n;
    if (m.isMeshBasicMaterial) n = new THREE.MeshStandardMaterial({ name: m.name, map: m.map, color: m.color, alphaTest: 0.4, roughness: 0.7 });
    else if (m.transparent && !m.map && !m.alphaMap && m.opacity < 0.6) n = new THREE.MeshPhysicalMaterial({ name: m.name, color: '#f2f7f6', metalness: 0, roughness: 0.015, transmission: 1, ior: 1.52, thickness: 0.004, transparent: false });
    else if (m.alphaMap && /Lochung/.test(m.name)) {
      // Lochblech (Fernstufe): stochastische Transparenz statt harter Schwelle – eine gemittelte Lochmaske (81 % offen)
      // fiele sonst komplett unter 0,5 und die Tür verschwände. Wirksame Öffnung wie in der Echtzeitdarstellung
      // gedämpft (Blechstärke, Schrägsicht, dunkles Schrankinnere) → wirkt als Lochblech, nicht als Glas.
      n = m.clone(); n.onBeforeCompile = () => {}; n.alphaMap = perfCoverage(m.alphaMap); n.transparent = true; n.alphaTest = 0; n.opacity = 1; n.depthWrite = true;
    }
    else { n = m.clone(); if (n.alphaTest > 0 || n.alphaMap || (n.map && n.transparent)) { n.transparent = false; n.alphaTest = n.alphaTest || 0.5; } }
    n.side = THREE.DoubleSide;
    if ('attenuationDistance' in n) n.attenuationDistance = Infinity;
    // Klarlack-Schicht: three-gpu-pathtracer 0.0.23 liefert damit eine schwarze Grundschicht (hellgraue Pulverbeschichtung
    // erschiene schwarz und die Aufnahme würde verworfen) – im Pfadverfolger daher ohne Klarlack
    if (n.clearcoat) n.clearcoat = 0;
    n.onBeforeCompile = () => {};
    cache.set(m, n); return n;
  }
  // Geometrie vereinheitlichen (gleiche Attribute für das Zusammenführen)
  function sanitize(o) {
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const c = g.attributes.color, c4 = new Float32Array(n * 4).fill(1);
    if (c) for (let i = 0; i < n; i++) { c4[i * 4] = c.getX(i); c4[i * 4 + 1] = c.getY(i); c4[i * 4 + 2] = c.getZ(i); }
    g.setAttribute('color', new THREE.BufferAttribute(c4, 4));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    o.geometry = g;
  }

  /* ---------- Fotostudio ---------- */
  function studio(scene, box) {
    const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const r = Math.max(s.x, s.z) / 2, Rf = Math.max(6, r * 3 + 3), rc = Rf * 0.42, H = Rf * 1.1 + s.y;
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(Rf, 0)];
    for (let i = 1; i <= 20; i++) { const a = i / 20 * Math.PI / 2; pts.push(new THREE.Vector2(Rf + rc * Math.sin(a), rc - rc * Math.cos(a))); }
    pts.push(new THREE.Vector2(Rf + rc, H));
    const cyc = new THREE.Mesh(new THREE.LatheGeometry(pts, 160), new THREE.MeshStandardMaterial({ name: 'Hohlkehle', color: '#dfe1e4', roughness: 0.95, side: THREE.DoubleSide }));
    cyc.position.set(c.x, 0, c.z); cyc.name = 'Hohlkehle'; scene.add(cyc);
    const k = Math.max(1, r / 0.6);
    const light = (i, w, h, p, t) => { const l = new THREE.RectAreaLight(0xffffff, i, w, h); l.position.set(c.x + p[0], p[1], c.z + p[2]); l.lookAt(c.x + t[0], t[1], c.z + t[2]); scene.add(l); };
    light(7, 4 * k, 3 * k, [0.5 * k, s.y + 2.8 * k, 1.5 * k], [0, s.y * 0.4, 0]);          // Softbox oben
    light(5, 1.2 * k, 4 * k, [-(r + 3.4), s.y * 0.55 + 1, 1 * k], [0, s.y * 0.45, 0]);     // Streiflicht links
    light(4, 1.2 * k, 4 * k, [r + 3.4, s.y * 0.55 + 1, -1 * k], [0, s.y * 0.45, 0]);       // Streiflicht rechts
    light(2.2, 4 * k, 2 * k, [1.5 * k, s.y * 0.7 + 0.2, r + 4.4], [0, s.y * 0.45, 0]);      // Aufheller vorn
    const env = new PT.GradientEquirectTexture(); env.topColor.set('#ffffff'); env.bottomColor.set('#9a9da1'); env.update();
    scene.environment = env; scene.environmentIntensity = 0.7; scene.background = new THREE.Color('#e3e5e8');
  }

  /* ---------- Szene aufbauen (je Konfiguration einmal) ---------- */
  function build(state, key) {
    if (built) { built.scene.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); built = null; }
    // Große Aufstellungen: Schrauben in Fernstufe, Geräte nur in den ersten beiden Schränken (Grafikspeicher ≤ ~1,5 Mio. Dreiecke)
    const big = state.racksPerRow * state.rows > 2;
    const { root, doors } = Exporter.exportScene(state, { fastenerDetail: !big });
    if (big) {
      const drop = [];
      root.traverse(o => { if (o.userData && o.userData.art === 'device') { let p = o.parent; while (p && !p.userData.rackId) p = p.parent; if (p && !['R1.1', 'R1.2'].includes(p.userData.rackId)) drop.push(o); } });
      drop.forEach(o => o.parent && o.parent.remove(o));
    }
    const inst = []; root.traverse(o => { if (o.isInstancedMesh) inst.push(o); });
    for (const im of inst) { const m = new THREE.Matrix4(); for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); const mm = new THREE.Mesh(im.geometry, im.material); mm.applyMatrix4(m); mm.name = im.name; im.parent.add(mm); } im.parent.remove(im); }
    const scene = new THREE.Scene(); scene.add(root); root.updateMatrixWorld(true);
    const box = new THREE.Box3(); root.traverse(o => { if (o.isMesh) box.expandByObject(o); });
    const cache = new Map();
    root.traverse(o => { if (o.isMesh) { sanitize(o); o.material = convert(o.material, cache); } });
    studio(scene, box);
    scene.traverse(o => { if (o.isMesh && o.name === 'Hohlkehle') sanitize(o); });
    built = { key, scene, root, doors, doorMode: null, box, fresh: true };
  }
  function setDoors(mode) {
    if (built.doorMode === mode) return false;
    for (const d of built.doors) { const open = mode === 'all' || mode === d.side; d.pivot.rotation.y = open ? -d.leafDir * d.max : 0; }
    built.root.updateMatrixWorld(true); built.doorMode = mode; return true;
  }

  /* ---------- Aufnahme ----------
     state/key: Konfiguration, shot: Ansicht aus Stage.shots (Pose identisch zur Live-Kamera).
     samples: Durchläufe (Laufzeit ≈ 60 ms je Durchlauf bei 1280 × 720), final: SAH-BVH für Vorlagen-Bilder. */
  async function render(state, key, shot, { w = 1600, h = 900, samples = 128, final = false, gate = null, alive = () => true, onProgress = null, ref = null, gentle = 4 } = {}) {
    if (!supportedNow()) return null;
    await load();
    while (busy) await new Promise(r => setTimeout(r, 120));
    busy = true;
    try {
      ensure(w, h);
      pt._generator.bvhOptions = final ? { strategy: BVH.SAH, maxLeafTris: 1 } : { strategy: BVH.CENTER, maxLeafTris: 4 };
      if (!built || built.key !== key) {
        if (gate) await gate(); if (!alive()) return null;
        // neue Konfiguration: frischer Pathtracer (Material-/Texturtabellen werden sonst teilweise weiterverwendet)
        if (built) { built.scene.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); built = null; freshTracer(); pt._generator.bvhOptions = final ? { strategy: BVH.SAH, maxLeafTris: 1 } : { strategy: BVH.CENTER, maxLeafTris: 4 }; ensure(w, h); }
        build(state, key);
      }
      const sh = Stage.shots[shot]; if (!sh) return null;
      const doorsChanged = setDoors((Stage.shotDoors ? Stage.shotDoors(shot) : sh.doors) || 'closed');
      const pose = Stage.shotPose(shot, w / h); if (!pose) return null;
      const cam = new PT.PhysicalCamera(28, w / h, 0.004, 400);
      cam.position.copy(pose.position); cam.lookAt(pose.target); cam.updateMatrixWorld();
      // Tiefenschärfe nur bei Detailaufnahmen: Blendenöffnung in Metern (Makro wie Objektiv 100 mm, f/4)
      cam.focusDistance = pose.position.distanceTo(pose.target);
      if (sh.detail) { cam.bokehSize = cam.focusDistance * (shot === 'macro' ? 0.028 : 0.012); cam.apertureBlades = 7; } else cam.bokehSize = 0;
      // Szene bei jeder Aufnahme übergeben: ohne Geometrieänderung nur Abgleich (kein BVH-Neuaufbau), Türen → Refit
      if (gate) await gate(); if (!alive()) return null;
      pt.setScene(built.scene, cam); built.fresh = false;
      pt.reset();
      while (pt.isCompiling) await new Promise(r => setTimeout(r, 40));
      let last = 0;
      while (pt.samples < samples) {
        if (gate) await gate();
        if (!alive()) return null;
        if (lost || renderer.getContext().isContextLost()) { console.warn('Fotostudio: Grafikkontext verloren – Aufnahme wird wiederholt', shot); lost = true; fails++; return null; }
        pt.renderSample();
        // GPU schonen: auf das Ende der Kachel warten (1-Pixel-Rücklesen) und kurz pausieren – der Rechner bleibt bedienbar
        if (gentle) { try { renderer.readRenderTargetPixels(pt.target, 0, 0, 1, 1, pt.target.texture.type === THREE.HalfFloatType ? syncHalf : syncBuf); } catch (e) { renderer.getContext().finish(); } await new Promise(r => setTimeout(r, gentle)); }
        if (onProgress && pt.samples !== last) { last = pt.samples; onProgress(pt.samples / samples); }
        await yieldTask();
      }
      // kantenerhaltend entrauschen und in eine eigene 2D-Fläche kopieren
      if (lost || renderer.getContext().isContextLost()) { lost = true; fails++; return null; }
      denoise.material.map = pt.target.texture; denoise.material.sigma = final ? 1.6 : 2.4; denoise.material.threshold = final ? 0.05 : 0.08; denoise.material.kSigma = 1;
      renderer.setRenderTarget(null); renderer.autoClear = true; denoise.render(renderer);
      const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(canvas, 0, 0);
      const bad = plausible(out, ref);
      if (bad) { console.warn('Fotostudio: Aufnahme verworfen –', bad, shot); lost = true; fails++; return null; }
      fails = 0;
      return out;
    } finally { busy = false; }
  }
  return { render, get supported() { return supportedNow(); }, get busy() { return busy; }, get scene() { return built && built.scene; }, load, drop() { if (built) { built.scene.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); built = null; } } };
})();
