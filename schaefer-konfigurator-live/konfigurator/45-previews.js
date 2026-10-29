/* =====================================================================
   VORSCHAUBILDER – echte 3D-Freisteller je Option, Vorlage und Produkt
   Jedes Bild entsteht aus demselben 3D-Baukasten wie die Bühne: die Auswahl
   mit der jeweiligen Option wird gebaut und freigestellt gerendert.
   Eigener kleiner Grafikkontext (nach kurzer Ruhe wieder freigegeben),
   Warteschlange, Zwischenspeicher – wie im Rack-Konfigurator.
   ---------------------------------------------------------------------
   Inhalt
     1. Eigener kleiner Grafikkontext für Vorschaubilder
     2. Warteschlange und Zwischenspeicher
     3. Freigestellte Bilder je Option, Vorlage und Produkt
   ===================================================================== */
const Previews = (() => {
  // Passende Pixeldichte für kleine Vorlagen- und Optionsbilder, ohne unnötig große Renderflächen
  const W = 480, H = 360, PR = 1.5;
  let renderer = null, scene = null, camera = null, envRT = null, lost = false, idleT = null;
  const cache = new Map(), states = new Map(), waiting = new Map(), queue = [];
  let running = false;
  const isLost = () => lost || !renderer || renderer.getContext().isContextLost();
  function release() {
    clearTimeout(idleT);
    if (!renderer) return;
    try { if (envRT) envRT.dispose(); renderer.dispose(); renderer.forceContextLoss(); } catch (e) {}
    renderer = null; scene = null; camera = null; envRT = null;
  }
  function init() {
    clearTimeout(idleT);
    if (renderer && !isLost()) return;
    release(); lost = false;
    const c = document.createElement('canvas'); c.width = W * PR; c.height = H * PR;
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }, false);
    renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(PR); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: '#7d8186', side: THREE.BackSide })));
    const soft = (w, h, x, y, z, ry, rx, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    soft(5, 2.4, 0, 3.4, 0, 0, Math.PI / 2, 5.5); soft(3, 3, -5.5, 1.6, 2, Math.PI / 2, 0, 3.2); soft(3, 3, 5.5, 1.8, -1, -Math.PI / 2, 0, 1.8); soft(6, 1.2, 0, 1.2, 5.5, Math.PI, 0, 1.4);
    const pm = new THREE.PMREMGenerator(renderer); envRT = pm.fromScene(env, 0.03); scene.environment = envRT.texture; pm.dispose();
    env.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    scene.add(new THREE.HemisphereLight('#ffffff', '#9aa0a6', 0.4));
    const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(3, 5, 4); scene.add(key);
    camera = new THREE.PerspectiveCamera(26, W / H, 0.005, 60);
  }
  // Schlüssel je Auswahl (gleiche Auswahl → gleiches Bild, auch über Kacheln, Dialoge und Vorlagen hinweg)
  function keyFor(values, feature = '') { const k = 'pv7' + fnv(JSON.stringify([P.id, P.preview ? 1 : 0, values, feature])); if (!states.has(k)) states.set(k, { values: clone(values), feature }); return k; }
  async function renderKey(k) {
    const spec = states.get(k); if (!spec || !DEF) return null;
    const { values, feature } = spec;
    init();
    // '@preset-alt': zweite Perspektive für den Hover auf Vorlagen – andere Seite, die Tür bzw. Schublade der Öffnen-Ansicht offen
    const alt = feature === '@preset-alt', editorial = feature === '@preset' || alt;
    renderer.setPixelRatio(editorial ? 2 : PR); renderer.setSize(W, H, false);
    scene.environmentIntensity = editorial ? .9 : 1;
    const g = await buildModel(DEF, values); if (!g) return null;
    // Türen und Schubladen geschlossen, Live-Bewegungen auf ihrem Wert
    for (const a of Object.values(g.userData.anims || {})) try { a.set(alt && a.openWithView ? 1 : (a.value || 0)); } catch (e) {}
    scene.add(g);
    try {
      g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
      const dir = (alt ? new THREE.Vector3(-.95, .34, 1.45) : editorial ? new THREE.Vector3(.72, .3, 1.7) : new THREE.Vector3(.9, .34, 1.3)).normalize();
      const vF = THREE.MathUtils.degToRad(camera.fov), hF = 2 * Math.atan(Math.tan(vF / 2) * camera.aspect);
      const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up, dir).normalize(), up2 = new THREE.Vector3().crossVectors(dir, right).normalize();
      let dist = 0;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        const p = new THREE.Vector3(x, y, z).sub(c); const depth = p.dot(dir);
        dist = Math.max(dist, Math.abs(p.dot(right)) / Math.tan(hF / 2) + depth, Math.abs(p.dot(up2)) / Math.tan(vF / 2) + depth);
      }
      const ch = charById(feature), custom = g.userData.views || [];
      let shot = null;
      if (/verschluss|schloss|lock|riegel/i.test(`${feature} ${ch?.name || ''}`)) shot = custom.find(v => /verschluss|schloss|griff|detail/i.test(`${v.id} ${v.name}`));
      else if (/bank|unterbau|base/i.test(`${feature} ${ch?.name || ''}`)) shot = custom.find(v => /bank/i.test(`${v.id} ${v.name}`));
      const target = shot?.target ? new THREE.Vector3(...shot.target) : c.clone();
      if (shot?.target && shot.span) {
        dir.set(...shot.dir).normalize(); dist = shot.span / (2 * Math.tan(Math.min(vF, hF) / 2));
      } else if (shot) { target.y += shot.dy || 0; dir.set(...shot.dir).normalize(); dist *= shot.zoom || 1; }
      camera.position.copy(target).addScaledVector(dir, dist * 1.06); camera.lookAt(target);
      camera.near = Math.max(0.005, dist * 0.01); camera.far = dist * 10 + size.length() * 4; camera.updateProjectionMatrix();
      renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
      // Daten-Adresse: bleibt gültig, auch wenn der Vorschau-Speicher geleert wird, während ein Bild sie noch zeigt
      return renderer.domElement.toDataURL('image/webp', 0.92);
    } finally {
      scene.remove(g);
      g.traverse(o => { const geo = o.geometry; if (geo && !geo.userData.shared) geo.dispose(); });
    }
  }
  async function pump() {
    if (running) return; running = true;
    try {
      while (queue.length) {
        if (document.hidden) { await new Promise(r => setTimeout(r, 400)); continue; }
        while (App.entering || App.building || (App.view === 'config' && Stage.cameraMoving) || performance.now() < (App.motionUntil || 0) || Stage.idleMs < 300 || performance.now() - (App.lastInput || 0) < 200) await new Promise(r => setTimeout(r, 120));
        const k = queue.shift(); if (cache.has(k)) { flush(k); continue; }
        let url = null; try { url = await renderKey(k); } catch (e) { console.warn('Vorschaubild', e); }
        if (url && !isLost()) cache.set(k, url); else if (isLost()) { lost = false; release(); }
        flush(k);
        await new Promise(r => window.requestIdleCallback ? window.requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 32));
      }
    } finally { running = false; clearTimeout(idleT); idleT = setTimeout(release, 12000); }
  }
  // Freisteller ohne transparente Ränder (für Stellen, an denen das Produkt den Rahmen füllen soll, z. B. Empfehlungskarte)
  const trimmed = new Map();
  function trim(url) {
    if (trimmed.has(url)) return trimmed.get(url);
    const p = new Promise(res => {
      const im = new Image(); im.onerror = () => res(url);
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
        for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) if (d[(y * c.width + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) { res(url); return; }
        const m = 6, w = Math.min(c.width, x1 - x0 + 2 * m), h = Math.min(c.height, y1 - y0 + 2 * m), o = document.createElement('canvas'); o.width = w; o.height = h;
        o.getContext('2d').drawImage(c, Math.max(0, x0 - m), Math.max(0, y0 - m), w, h, 0, 0, w, h); res(o.toDataURL('image/webp', 0.92));
      };
      im.src = url;
    });
    trimmed.set(url, p); return p;
  }
  function flush(k) {
    const url = cache.get(k); if (!url) return;
    document.querySelectorAll(`[data-pv="${k}"]`).forEach(el => {
      if (el.hasAttribute('data-pv-trim')) { trim(url).then(t => { if (!el.isConnected || el.dataset.pv !== k) return; const im = el.querySelector('img'); if (im && im.getAttribute('src') === t) return; el.innerHTML = `<img src="${t}" alt="" draggable="false">`; el.classList.add('pv-on'); }); return; }
      const im = el.querySelector('img'); if (im && im.getAttribute('src') === url) return; el.innerHTML = `<img src="${url}" alt="" draggable="false">`; el.classList.add('pv-on');
    });
    for (const cb of waiting.get(k) || []) try { cb(url); } catch (e) {}
    waiting.delete(k);
  }
  function request(k, cb) {
    if (cache.has(k)) { if (cb) cb(cache.get(k)); flush(k); return; }
    if (cb) { if (!waiting.has(k)) waiting.set(k, []); waiting.get(k).push(cb); }
    if (!queue.includes(k)) queue.push(k);
    pump();
  }
  // Sichtbare Platzhalter füllen: was im Bild ist, zuerst
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); request(e.target.dataset.pv); } }, { rootMargin: '400px 0px' });
  function observe(root = document) { root.querySelectorAll('[data-pv]').forEach(el => { const k = el.dataset.pv; if (cache.has(k)) flush(k); else if (!el.dataset.pvObs || el.dataset.pvObs !== k) { el.dataset.pvObs = k; io.observe(el); } }); }
  return { keyFor, request, observe, url: k => cache.get(k) || null, clear() { for (const url of cache.values()) if (url.startsWith('blob:')) URL.revokeObjectURL(url); cache.clear(); states.clear(); trimmed.clear(); } };
})();
