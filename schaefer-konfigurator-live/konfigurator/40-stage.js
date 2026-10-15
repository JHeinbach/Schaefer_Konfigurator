/* =====================================================================
   STAGE – Renderer, Studio, Nachbearbeitung, Kamera, Bewegungen, Maße
   (übernommen aus dem Rack-Konfigurator; Rack-spezifisches – Türkinematik mit
   Kollisionsprüfung, Serverraum-Kulissen, Ankerpunkte – ersetzt durch
   allgemeine Bewegungen aus dem 3D-Baukasten und Werkstatt-/Büro-Szenen)
   ---------------------------------------------------------------------
   Inhalt
     1. Renderer und Studio-Umgebungslicht
     2. Licht, Boden, Kontaktschatten
     3. Szenen (Studio, Werkstatt, Büro …)
     4. Nachbearbeitung und Qualitätsstufen (applyQuality: Pixeldichte bis 3-fach bei Ultra, Schattenkarte 4096 px)
     5. Inhalt und Bewegungen (Türen, Schubladen, Höhenverstellung)
     6. Bemaßung
     7. Kamera, Interaktion, Kamera bleibt vor dem Objekt
     8. Größe, Schattenausschnitt, Bildaufbau (Glättung über mehrere Durchläufe)
     9. Feste Ansichten, Wiederherstellung nach Grafikkontext-Verlust
     10. Öffentliche Funktionen
   ===================================================================== */
// Umgebungsverdeckung (GTAO): Hilfsebenen am Boden (Schatten-, Kontaktschatten-, Umgebungsschattenebene) nicht einbeziehen –
// sonst entstehen bei flachem Blickwinkel konzentrische Ringe auf dem Boden
{ const ov = GTAOPass.prototype.overrideVisibility; GTAOPass.prototype.overrideVisibility = function () { ov.call(this); this.scene.traverse(o => { if (o.userData.noAO) o.visible = false; }); }; }
const Stage = (() => {
  const host = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;   // hell und neutral wie die SCHÄFER-Produktfotografie
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '3D-Ansicht der Konfiguration');
  GFX.init(renderer); GFX.defineMaterials();
  const M = GFX.M;

  const labels = new CSS2DRenderer({ element: document.getElementById('stageLabels') });
  const scene = new THREE.Scene();
  const BG = { studio: new THREE.Color('#ECEEF0'), werkstatt: new THREE.Color('#DADDDF'), buero: new THREE.Color('#E9E6E1'), umkleide: new THREE.Color('#E6E8E9'), beton: new THREE.Color('#C9CAC7') };
  scene.background = BG.studio.clone();
  let envName = 'studio', materialRevision = 0;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.03, 200);
  camera.position.set(3.4, 2.1, 4.6);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.075, minDistance: 0.08, maxDistance: 40, zoomToCursor: true, enablePan: true, minPolarAngle: 0, maxPolarAngle: Math.PI, rotateSpeed: 0.55, zoomSpeed: 0.9, panSpeed: 0.8, screenSpacePanning: true });
  controls.target.set(0, 1, 0);
  /* Freies Drehen wie in Blender: linke (oder mittlere) Maustaste ziehen → stufenlos rundherum, auch über und unter
     das Objekt; rechte Maustaste bzw. Shift + Ziehen → verschieben; Strg/⌘ + Mausrad, Trackpad-Pinch, zwei Finger oder Vollbild → zoomen
     (sonst scrollt das Mausrad die Seite; auf Touch-Geräten scrollt senkrechtes Wischen die Seite). Nachlauf mit Dämpfung. */
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  /* ---------- Softbox-Studio als Umgebungslicht (HDR über PMREM) ---------- */
  function studioEnv(dc) {
    const s = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), new THREE.MeshBasicMaterial({ color: dc ? '#0a0e16' : '#8a8b8c', side: THREE.BackSide }));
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
      soft(1.4, 6, 7.9, 3.5, -1, 0, -Math.PI / 2, 2.2);      // Streiflicht rechts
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

  /* ---------- Boden: Schatten + Kontaktschatten ---------- */
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floorShadow.rotation.x = -Math.PI / 2; floorShadow.receiveShadow = true; floorShadow.userData.noAO = true; floorShadow.name = 'Boden'; scene.add(floorShadow);
  const scenery = new THREE.Group(); scenery.name = 'Szene'; scenery.userData.noContactShadow = true; scene.add(scenery);
  // Kontaktschatten (Tiefenrendering von unten, zweifach weichgezeichnet)
  const CS = (() => {
    const size = 10, res = 1024;
    const rt = new THREE.WebGLRenderTarget(res, res), rtB = new THREE.WebGLRenderTarget(res, res);
    rt.texture.generateMipmaps = rtB.texture.generateMipmaps = false;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true, opacity: 0.85, depthWrite: false }));
    plane.scale.y = -1; plane.position.y = 0.0015; plane.renderOrder = 1; plane.userData.noAO = true; plane.name = 'Kontaktschatten';
    const blurPlane = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(Math.PI / 2)); blurPlane.visible = false;   // liegend, der Tiefenkamera zugewandt
    const cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, 0.6); cam.rotation.x = Math.PI / 2;
    const group = new THREE.Group(); group.add(plane, blurPlane, cam); scene.add(group);
    const depthMat = new THREE.MeshDepthMaterial(); depthMat.userData.darkness = { value: 6 };
    depthMat.onBeforeCompile = sh => { sh.uniforms.darkness = depthMat.userData.darkness; sh.fragmentShader = `uniform float darkness;\n${sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );')}`; };
    depthMat.depthTest = depthMat.depthWrite = false;
    const hb = new THREE.ShaderMaterial(HorizontalBlurShader); hb.depthTest = false;
    const vb = new THREE.ShaderMaterial(VerticalBlurShader); vb.depthTest = false;
    let dirty = true;
    function blur(amount) {
      blurPlane.visible = true;
      blurPlane.material = hb; hb.uniforms.tDiffuse.value = rt.texture; hb.uniforms.h.value = amount / 256;
      renderer.setRenderTarget(rtB); renderer.render(blurPlane, cam);
      blurPlane.material = vb; vb.uniforms.tDiffuse.value = rtB.texture; vb.uniforms.v.value = amount / 256;
      renderer.setRenderTarget(rt); renderer.render(blurPlane, cam);
      blurPlane.visible = false;
    }
    return {
      group, plane,
      fit(box) { const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); const e = Math.max(s.x, s.z) + 1.6; group.position.set(c.x, 0, c.z); group.scale.set(e / size, 1, e / size); dirty = true; },
      mark() { dirty = true; },
      render() {
        if (!dirty || !group.visible) return; dirty = false;
        const bg = scene.background; scene.background = null; const ov = scene.overrideMaterial; scene.overrideMaterial = depthMat;
        const vis = []; scene.traverse(o => { if ((o.isLine || o.isSprite || o.userData.noContactShadow) && o.visible) { vis.push(o); o.visible = false; } });
        plane.visible = false; const fsv = floorShadow.visible; floorShadow.visible = false;
        renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
        scene.overrideMaterial = ov; blur(5); blur(3); blur(1.5);   // weicher, sichtbarer Bodenschatten (ca. 10 cm Auslauf)
        renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1);
        plane.visible = true; floorShadow.visible = fsv; scene.background = bg; vis.forEach(o => o.visible = true);
      },
    };
  })();

  /* ---------- Szenen ----------
     Studio: heller Lichtkegel auf nahtlosem Boden. Werkstatt: geschliffener Betonboden mit Fugen,
     hellgraue Wände mit Sockel und Deckenleuchten. Büro: Holzboden (Eiche), weiße Wände.
     Alle Texturen prozedural; der Raum wächst mit dem Produkt. */
  const Scenery = (() => {
    const rnd = (seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; })(7);
    function speckle(x, w, h, n, dark, light) { for (let i = 0; i < n; i++) { x.fillStyle = rnd() < 0.5 ? dark : light; const r = rnd() * 1.4 + 0.4; x.fillRect(rnd() * w, rnd() * h, r, r); } }
    // Betonboden: Wolken, Körnung, Fugenschnitt alle 3 m (Textur = 1,5 m)
    const concrete = GFX.canvasTex('werkFloor', 2048, 2048, (x, w, h) => {
      x.fillStyle = '#B9BCBD'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const g = x.createRadialGradient(rnd() * w, rnd() * h, 0, rnd() * w, rnd() * h, 60 + rnd() * 260); const a = 0.03 + rnd() * 0.05; g.addColorStop(0, rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
      speckle(x, w, h, 120000, 'rgba(0,0,0,.08)', 'rgba(255,255,255,.18)');
      x.strokeStyle = 'rgba(40,44,48,.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(w - 1, 0); x.lineTo(w - 1, h); x.moveTo(0, h - 1); x.lineTo(w, h - 1); x.stroke();
    }, { repeat: true });
    // Eichendielen 180 mm breit, versetzte Stöße
    const oak = GFX.canvasTex('bueroFloor', 2048, 2048, (x, w, h) => {
      const rows = 16, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        let xx = -rnd() * w * 0.5;
        while (xx < w) {
          const len = w * (0.35 + rnd() * 0.4), base = 160 + rnd() * 30, tone = `rgb(${base + 34},${base + 6},${base - 38})`;
          x.fillStyle = tone; x.fillRect(xx, r * rh, len, rh);
          for (let g = 0; g < 26; g++) { x.strokeStyle = `rgba(90,60,30,${0.05 + rnd() * 0.07})`; x.lineWidth = 0.6 + rnd() * 1.6; x.beginPath(); const yy = r * rh + rnd() * rh; x.moveTo(xx, yy); x.bezierCurveTo(xx + len * 0.3, yy + (rnd() - 0.5) * 8, xx + len * 0.7, yy + (rnd() - 0.5) * 8, xx + len, yy + (rnd() - 0.5) * 6); x.stroke(); }
          x.fillStyle = 'rgba(60,40,20,.35)'; x.fillRect(xx, r * rh, 2, rh);
          xx += len;
        }
        x.fillStyle = 'rgba(60,40,20,.28)'; x.fillRect(0, r * rh, w, 2);
      }
    }, { repeat: true });
    function wallTex(key, base, line) {
      return GFX.canvasTex(key, 1024, 1024, (x, w, h) => {
        x.fillStyle = base; x.fillRect(0, 0, w, h);
        speckle(x, w, h, 30000, 'rgba(0,0,0,.03)', 'rgba(255,255,255,.035)');
        if (line) { x.fillStyle = line; x.fillRect(0, h * 0.62, w, h * 0.012); }
      }, { repeat: true });
    }
    const spotTex = GFX.canvasTex('studioSpot', 1024, 1024, (x, w, h) => {
      const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, '#F9FAFB'); g.addColorStop(0.45, '#F2F3F5'); g.addColorStop(1, '#ECEEF0');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ECEEF0', roughness: 0.72, metalness: 0, envMapIntensity: 0.6 }));
    spot.position.y = -0.002; spot.receiveShadow = true; spot.renderOrder = -1; spot.name = 'Studioboden'; scenery.add(spot);
    // Umkleide: Wandfliesen 600 × 300 mm weiß (Textur = 2,4 × 2,4 m), Bodenfliesen 600 × 600 mm anthrazit (Textur = 2,4 m)
    const tilesWall = GFX.canvasTex('umkWall', 2048, 2048, (x, w, h) => {
      const tw = w / 4, th = h / 8, gr = 1.6;
      x.fillStyle = '#D2D6D8'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
        const off = r % 2 ? tw / 2 : 0, v = 236 + Math.round(rnd() * 8), g = x.createLinearGradient(0, r * th, 0, (r + 1) * th);
        g.addColorStop(0, `rgb(${v + 3},${v + 4},${v + 4})`); g.addColorStop(1, `rgb(${v - 4},${v - 3},${v - 2})`);
        for (const dx of [0, -w]) { x.fillStyle = g; x.fillRect(c * tw + off + dx + gr, r * th + gr, tw - 2 * gr, th - 2 * gr); }
      }
      speckle(x, w, h, 14000, 'rgba(0,0,0,.025)', 'rgba(255,255,255,.05)');
    }, { repeat: true });
    const tilesFloor = GFX.canvasTex('umkFloor', 2048, 2048, (x, w, h) => {
      const t = w / 4, gr = 4;
      x.fillStyle = '#2E3133'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const v = 74 + Math.round((rnd() - 0.5) * 8); x.fillStyle = `rgb(${v},${v + 3},${v + 5})`; x.fillRect(c * t + gr, r * t + gr, t - 2 * gr, t - 2 * gr);
        for (let i = 0; i < 40; i++) { const gg = x.createRadialGradient(c * t + rnd() * t, r * t + rnd() * t, 0, c * t + rnd() * t, r * t + rnd() * t, 30 + rnd() * 90); gg.addColorStop(0, `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + rnd() * 0.03})`); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(c * t + gr, r * t + gr, t - 2 * gr, t - 2 * gr); }
      }
      speckle(x, w, h, 60000, 'rgba(0,0,0,.08)', 'rgba(255,255,255,.07)');
    }, { repeat: true });
    // Sichtbeton: Schaltafeln 2,5 × 1,25 m mit Stößen und Ankerlöchern (Textur = eine Tafel), Wolken und Lunker
    const betonWall = GFX.canvasTex('betonWall', 2048, 1024, (x, w, h) => {
      x.fillStyle = '#BDBEBB'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 380; i++) { const cx0 = rnd() * w, cy0 = rnd() * h, g = x.createRadialGradient(cx0, cy0, 0, cx0, cy0, 60 + rnd() * 300); const a = 0.012 + rnd() * 0.026; g.addColorStop(0, rnd() < 0.5 ? `rgba(60,58,54,${a})` : `rgba(255,255,250,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
      speckle(x, w, h, 90000, 'rgba(0,0,0,.07)', 'rgba(255,255,255,.12)');
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(40,40,38,${0.25 + rnd() * 0.4})`; x.beginPath(); x.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.8, 0, Math.PI * 2); x.fill(); }   // Lunker
      x.strokeStyle = 'rgba(70,70,66,.45)'; x.lineWidth = 2.5; x.strokeRect(1, 1, w - 2, h - 2);
      for (const fx of [0.125, 0.375, 0.625, 0.875]) for (const fy of [0.25, 0.75]) { const g = x.createRadialGradient(fx * w, fy * h, 2, fx * w, fy * h, 15); g.addColorStop(0, '#3E3F3D'); g.addColorStop(0.55, '#5B5C59'); g.addColorStop(1, 'rgba(150,150,146,0)'); x.fillStyle = g; x.beginPath(); x.arc(fx * w, fy * h, 15, 0, Math.PI * 2); x.fill(); }
    }, { repeat: true });
    const rooms = {};
    // Raumarten: Boden, Wand, Höhe, Leuchtenraster; der Spind steht immer direkt vor der Rückwand
    const KINDS = {
      werkstatt: { name: 'Werkstatt', floor: () => concrete, tile: 3, fr: 0.48, wall: () => wallTex('werkWall', '#E4E6E7', 'rgba(0,0,0,0)'), wallTile: [2.4, 0], skirt: '#5E6469', band: '#C9CDD0', H: 4.2, light: [0.25, 2.4], step: 3 },
      buero: { name: 'Büro', floor: () => oak, tile: 2.9, fr: 0.55, wall: () => wallTex('bueroWall', '#F3F2EF', null), wallTile: [2.4, 0], skirt: '#FFFFFF', band: null, H: 3.0, light: [0.62, 0.62], step: 2.4 },
      umkleide: { name: 'Umkleide', floor: () => tilesFloor, tile: 2.4, fr: 0.32, wall: () => tilesWall, wallTile: [2.4, 2.4], wallRough: 0.22, skirt: '#2E3133', band: null, H: 3.0, light: [1.2, 0.3], step: 2.4 },
      beton: { name: 'Sichtbeton', floor: () => oak, tile: 2.9, fr: 0.5, wall: () => betonWall, wallTile: [2.5, 1.25], wallRough: 0.86, skirt: null, band: null, H: 3.4, light: [0.12, 1.6], step: 2.2 },
    };
    function room(kind) {
      if (rooms[kind]) return rooms[kind];
      const k = KINDS[kind] || KINDS.werkstatt;
      const g = new THREE.Group(); g.name = k.name;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'Boden', map: k.floor(), roughness: k.fr, metalness: 0, envMapIntensity: 0.7 }));
      floor.position.y = -0.001; floor.name = 'Boden'; g.add(floor);
      // Fotografische CC0-Materialien von Poly Haven, lokal ausgeliefert (Quellen in sources.json).
      const asset = kind === 'werkstatt' ? 'concrete_floor_02' : ['buero', 'beton'].includes(kind) ? 'laminate_floor_02' : null;
      if (asset) {
        const loader = new THREE.TextureLoader(), material = floor.material;
        const loadMap = (role, slot, color = false) => loader.load(`/assets/materials/rooms/${asset}_${role}.jpg`, tex => {
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = GFX.maxAniso();
          if (color) tex.colorSpace = THREE.SRGBColorSpace;
          const map = material.map; tex.repeat.copy(map.repeat); tex.offset.copy(map.offset);
          material[slot] = tex; material.needsUpdate = true; invalidate(true);
          ++materialRevision; window.dispatchEvent(new Event('stage-materials-ready'));
        }, undefined, () => {});
        loadMap('Rough', 'roughnessMap'); loadMap('nor_gl', 'normalMap'); loadMap('Diffuse', 'map', true);
        material.normalScale = new THREE.Vector2(0.35, 0.35); material.roughness = 0.9;
      }
      const wallMap = k.wall(); const wallMat = new THREE.MeshStandardMaterial({ name: 'Wand', map: wallMap, roughness: k.wallRough ?? 0.93, envMapIntensity: k.wallRough != null && k.wallRough < 0.4 ? 0.9 : 0.6 });
      const skirt = k.skirt ? new THREE.MeshStandardMaterial({ name: 'Sockelleiste', color: k.skirt, roughness: 0.6 }) : null;
      const band = k.band ? new THREE.MeshStandardMaterial({ name: 'Wandband', color: k.band, roughness: 0.85 }) : null;
      const ceilMat = new THREE.MeshStandardMaterial({ name: 'Decke', color: '#F1F2F3', roughness: 0.95 });
      const lightMat = new THREE.MeshBasicMaterial({ name: 'Leuchte', color: new THREE.Color('#FFFFFF').multiplyScalar(1.6) });
      const walls = new THREE.Group(); walls.name = 'Wände'; g.add(walls);
      const lights = new THREE.Group(); lights.name = 'Deckenleuchten'; g.add(lights);
      g.userData = { floor, walls, lights, wallMat, skirt, band, ceilMat, lightMat, k };
      rooms[kind] = g; return g;
    }
    // Umgebungsschatten an der Wand hinter dem Produkt (weicher Übergang Spind → Wand)
    const wallAoCanvas = document.createElement('canvas'); wallAoCanvas.width = wallAoCanvas.height = 256;
    const wallAoTex = new THREE.CanvasTexture(wallAoCanvas);
    const wallAo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, alphaMap: wallAoTex, opacity: 0.25 }));
    wallAo.name = 'Wandschatten'; wallAo.userData.noAO = true; wallAo.renderOrder = 1;
    function fitRoom(g, box, dist) {
      const u = g.userData, k = u.k, c = box.getCenter(new THREE.Vector3());
      const layoutKey = [...box.min.toArray(), ...box.max.toArray(), dist].map(v => v.toFixed(3)).join('|');
      if (u.layoutKey === layoutKey) return; u.layoutKey = layoutKey;
      const R = Math.max(4.5, Math.ceil((dist * 1.1 + 0.8) / 1.5) * 1.5), H = k.H;
      // Rückwand 12 mm hinter dem Produkt, Raum davor
      const zb = box.min.z - 0.012, cx = Math.round(c.x / 0.5) * 0.5, cz = zb + R;
      u.floor.scale.set(2 * R, 1, 2 * R); u.floor.position.set(cx, -0.001, cz);
      for (const slot of ['map', 'roughnessMap', 'normalMap']) { const fm = u.floor.material[slot]; if (!fm) continue; fm.repeat.set(2 * R / k.tile, 2 * R / k.tile); fm.offset.set(0, (zb % k.tile) / k.tile); fm.needsUpdate = true; }
      for (const o of [...u.walls.children, ...u.lights.children]) { if (o === wallAo) { o.parent.remove(o); continue; } o.parent.remove(o); o.traverse(child => { child.geometry?.dispose(); if (child.userData.roomMaterial) child.material.dispose(); }); }
      const wm = u.wallMat.map; wm.repeat.set(2 * R / k.wallTile[0], k.wallTile[1] ? H / k.wallTile[1] : 1); wm.offset.set(((cx - R) % k.wallTile[0]) / k.wallTile[0], 0); wm.needsUpdate = true;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2, nx = -Math.sin(a), nz = -Math.cos(a), px = cx + nx * R, pz = cz + nz * R;
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, H), u.wallMat); w.name = 'Wand'; w.position.set(px, H / 2, pz); w.rotation.y = a; w.receiveShadow = true; u.walls.add(w);
        if (u.skirt) { const sk = new THREE.Mesh(new THREE.BoxGeometry(2 * R, k.H < 3.2 ? 0.06 : 0.12, 0.02), u.skirt); sk.position.set(cx + nx * (R - 0.01), k.H < 3.2 ? 0.03 : 0.06, cz + nz * (R - 0.01)); sk.rotation.y = a; sk.receiveShadow = true; u.walls.add(sk); }
        if (u.band) { const b2 = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 1.2), u.band); b2.position.set(cx + nx * (R - 0.004), 0.72, cz + nz * (R - 0.004)); b2.rotation.y = a; b2.receiveShadow = true; u.walls.add(b2); }
      }
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R).rotateX(Math.PI / 2), u.ceilMat); ceil.position.set(cx, H, cz); u.walls.add(ceil);
      for (let x = -R + k.step / 2; x < R; x += k.step) for (let z = k.step / 2; z < 2 * R; z += k.step) { const l = new THREE.Mesh(new THREE.PlaneGeometry(k.light[0], k.light[1]).rotateX(Math.PI / 2), u.lightMat); l.position.set(cx + x, H - 0.005, zb + z); u.lights.add(l); }
      // Architektur im menschlichen Maßstab: Fensterlaibung, Rahmen, Heizkörper und passende Einrichtung.
      // Alles bleibt reale Geometrie; Perspektive, Schatten und Reflexe folgen derselben Kamera.
      const props = new THREE.Group(); props.name = 'Raumausstattung'; u.walls.add(props);
      const mat = (color, roughness = 0.65, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
      const chalk = mat('#f3f1ed'), frame = mat('#4a5054', 0.38, 0.4), timber = mat('#bf9b71', 0.55), dark = mat('#303638', 0.48, 0.3);
      const cube = (w, h, d, x, y, z, material) => {
        const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.userData.roomMaterial = true; props.add(o); return o;
      };
      const s0 = box.getSize(new THREE.Vector3()), wx = c.x - Math.max(1.9, s0.x / 2 + 1.1), wz = zb + 0.055;
      const sky = new THREE.MeshBasicMaterial({ color: '#dce8ed' });
      cube(1.55, 1.65, 0.035, wx, 1.87, wz, sky);
      for (const x of [-0.8, 0, 0.8]) cube(0.045, 1.76, 0.10, wx + x, 1.87, wz + 0.03, frame);
      for (const y of [1.01, 2.73]) cube(1.65, 0.045, 0.10, wx, y, wz + 0.03, frame);
      cube(1.79, 0.045, 0.24, wx, 0.99, wz + 0.08, chalk);
      // Diffuse skyline and fine horizontal shading give the glass a quiet, plausible depth.
      const far = mat('#c0ced0');
      for (let j = 0; j < 5; j++) cube(0.15 + j * 0.035, 0.18 + (j % 3) * 0.08, 0.012, wx - 0.6 + j * 0.29, 1.2, wz + 0.025, far);
      for (let j = 0; j < 13; j++) cube(1.55, 0.012, 0.032, wx, 2.67 - j * 0.038, wz + 0.07, chalk);
      cube(1.15, 0.48, 0.09, wx, 0.51, zb + 0.10, chalk);
      for (let j = 0; j < 18; j++) cube(0.018, 0.44, 0.014, wx - 0.53 + j * 0.062, 0.51, zb + 0.154, chalk);
      const px = c.x + Math.max(1.5, s0.x / 2 + 0.85), pz = zb + 0.30;
      if (g.name === 'Umkleide') {
        for (let j = 0; j < 4; j++) cube(1.2, 0.028, 0.085, px, 0.46, pz + j * 0.1, timber);
        for (const x of [-0.48, 0.48]) for (const z of [0.02, 0.30]) cube(0.028, 0.44, 0.028, px + x, 0.22, pz + z, dark);
        cube(1.15, 0.12, 0.024, px, 1.66, zb + 0.04, timber);
        for (let j = 0; j < 5; j++) { cube(0.018, 0.065, 0.05, px - 0.46 + j * 0.23, 1.64, zb + 0.075, frame); cube(0.018, 0.024, 0.028, px - 0.46 + j * 0.23, 1.68, zb + 0.10, frame); }
      } else if (g.name === 'Werkstatt') {
        cube(1.4, 0.04, 0.64, px, 0.88, zb + 0.4, timber);
        for (const x of [-0.59, 0.59]) for (const z of [0.14, 0.66]) cube(0.035, 0.86, 0.035, px + x, 0.43, zb + z, frame);
        cube(1.35, 0.65, 0.035, px, 1.43, zb + 0.04, mat('#858f96'));
        for (let x = -0.6; x <= 0.6; x += 0.06) for (let y = 1.16; y < 1.72; y += 0.06) cube(0.008, 0.008, 0.004, px + x, y, zb + 0.06, dark);
        cube(1.3, 0.022, 0.18, px, 1.81, zb + 0.1, frame);
      } else {
        // Oak acoustic slats and a low upholstered bench: calm office / architectural setting.
        for (let j = 0; j < 17; j++) cube(0.035, 2.45, 0.035, px - 0.6 + j * 0.075, 1.35, zb + 0.04, timber);
        const fabric = mat(g.name === 'Büro' ? '#929c91' : '#8d8780', 0.96);
        cube(1.35, 0.13, 0.50, px, 0.43, zb + 0.4, fabric);
        for (const x of [-0.54, 0.54]) for (const z of [0.21, 0.59]) cube(0.025, 0.36, 0.025, px + x, 0.18, zb + z, dark);
      }

      // Wandschatten: weich auslaufendes Rechteck um die Silhouette des Produkts
      const s = box.getSize(new THREE.Vector3()), m = 0.35, ww = s.x + 2 * m, hh = s.y + m, x2 = wallAoCanvas.getContext('2d'), kx = 256 / ww, ky = 256 / hh;
      x2.clearRect(0, 0, 256, 256); x2.fillStyle = '#000'; x2.fillRect(0, 0, 256, 256); x2.filter = `blur(${Math.round(0.07 * kx)}px)`; x2.fillStyle = '#9a9a9a';
      x2.fillRect(m * kx, m * ky * 0.6, s.x * kx, (s.y + 0.02) * ky + 40); x2.filter = 'none'; wallAoTex.needsUpdate = true;
      wallAo.scale.set(ww, hh, 1); wallAo.position.set(c.x, hh / 2 - 0.01, zb + 0.002); u.walls.add(wallAo);
    }
    // Weicher Umgebungsschatten um die Aufstellfläche (Studio-Look: Objekt steht sichtbar auf dem Boden)
    const aoCanvas = document.createElement('canvas'); aoCanvas.width = aoCanvas.height = 512;
    const aoTex = new THREE.CanvasTexture(aoCanvas);
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 1 }));
    ao.material.alphaMap = aoTex; ao.renderOrder = 1; ao.position.y = 0.0008; ao.name = 'Umgebungsschatten'; ao.userData.noAO = true; scenery.add(ao);
    function fitAO(box) {
      const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), m = 0.7, W2 = s.x + 2 * m, D2 = s.z + 2 * m, k = 512 / Math.max(W2, D2);
      const x = aoCanvas.getContext('2d'); x.clearRect(0, 0, 512, 512); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512);
      x.filter = `blur(${Math.round(0.2 * k)}px)`; x.fillStyle = '#b4b4b4';
      const w = s.x * k, d = s.z * k; x.fillRect((512 - w) / 2 - 0.08 * k, (512 - d) / 2 - 0.08 * k, w + 0.16 * k, d + 0.16 * k); x.filter = 'none';
      aoTex.needsUpdate = true;
      const S2 = Math.max(W2, D2); ao.scale.set(S2, 1, S2); ao.position.set(c.x, 0.0008, c.z); ao.visible = box.min.y < 0.3;
    }
    let cur = 'studio', last = null;
    return {
      set(name) {
        cur = name; spot.visible = name === 'studio';
        for (const [k, g] of Object.entries(rooms)) g.visible = k === name;
        if (name !== 'studio') { const g = room(name); if (!g.parent) scenery.add(g); g.visible = true; if (last) fitRoom(g, last[0], last[2]); }
      },
      fit(box, racks, dist) {
        last = [box, racks, dist]; fitAO(box);
        const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), r = Math.max(30, Math.max(s.x, s.z) * 1.1 + 2.6);
        spot.scale.set(r * 2, 1, r * 2); spot.position.set(c.x, -0.002, c.z);
        if (cur !== 'studio') fitRoom(room(cur), box, dist);
      },
    };
  })();

  /* ---------- Nachbearbeitung ----------
     Zwei getrennte Pfade, damit weder Bewegung noch Stillstand Kompromisse machen:
     • Live (Bewegung): MSAA, ohne Umgebungsverdeckung, adaptive Auflösung. Das Bild wird auf die Leinwand
       skaliert – die Leinwand selbst ändert ihre Größe nie (kein Neuanlegen von Puffern, kein Stocken).
     • Standbild (Ruhe): Umgebungsverdeckung in nativer Bildschirmauflösung (bis 2-fache Pixeldichte),
       Subpixel-Akkumulation, weich aus dem letzten Live-Bild überblendet – kein sichtbares Umschalten.
     Die Puffer des Standbild-Pfads entstehen erst beim ersten Stillstand im 3D-Modus.                      */
  let liveComp, stillComp, gtao, bloom, bloomLive, W = 1, H = 1;
  let acc = 0, dirty = true;   // akkumulierte Standbild-Durchläufe / Live-Bild veraltet
  function buildComposer() {
    liveComp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    liveComp.renderToScreen = false;
    liveComp.addPass(new RenderPass(scene, camera));
    bloomLive = new UnrealBloomPass(new THREE.Vector2(W, H), 0.35, 0.35, 1.35); bloomLive.enabled = false; liveComp.addPass(bloomLive);
    liveComp.addPass(new OutputPass());
    stillComp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 }));
    stillComp.renderToScreen = false;
    stillComp.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, W, H);
    gtao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    gtao.blendIntensity = 0.85;
    stillComp.addPass(gtao);
    bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.35, 0.35, 1.35); stillComp.addPass(bloom);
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
  let basePR = 1, stillPR = 1, dyn = 1, frameEma = 16.7, lastLiveT = 0, fastFrames = 0, lastDynUp = 0;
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
    // Live höchstens 1,5-fache Pixeldichte (Ultra 2-fach); das ruhende Bild in nativer Schärfe
    // (Ultra bis 3-fach – auf Retina-/4K-Bildschirmen gestochen scharf, dazu 4096-px-Texturen und 32 Glättungsdurchläufe)
    basePR = q === 'standard' ? 1 : q === 'ultra' ? Math.min(dpr, 2) : Math.min(dpr, 1.5);
    stillPR = q === 'standard' ? 1 : q === 'ultra' ? Math.min(dpr, 3) : Math.min(dpr, 2);
    setGlbOptions({ quality: q, maxAnisotropy: GFX.maxAniso() });
    renderer.setPixelRatio(stillPR); renderer.setSize(W, H, false);
    key.shadow.mapSize.set(q === 'ultra' ? 4096 : q === 'high' ? 4096 : 1024, q === 'ultra' ? 4096 : q === 'high' ? 4096 : 1024);
    if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    if (gtao) gtao.enabled = q !== 'standard';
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
     läuft als gedämpfte Feder auf ihr Ziel zu (0 = zu, 1 = auf) – wie die Türphysik im Rack-Konfigurator. */
  const Doors = (() => {
    let list = [];
    return {
      reset() { list = []; },
      snapshot() { return { list }; },
      restore(x) { list = x.list; },
      register(id, a) {
        const door = a.door !== undefined ? !!a.door : id !== 'hoehe';
        const d = { id, label: a.label || id, set: a.set, ang: a.value || 0, vel: 0, target: a.value || 0, max: 1, side: door ? 'front' : 'none', door, openWithView: a.openWithView !== false && door, anim: a, range: a.range, limitReason: 'Anschlag' };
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
    function label(text, pos, cls = '') { const el = document.createElement('div'); el.className = 'dim-tag ' + cls; el.textContent = text; const o = new CSS2DObject(el); o.position.copy(pos); dimGroup.add(o); return o; }
    function line(pts, mat = M.dimLine) { const g = new THREE.BufferGeometry().setFromPoints(pts); const l = new THREE.Line(g, mat); l.renderOrder = 20; l.userData.noContactShadow = true; dimGroup.add(l); return l; }
    function arrow(p, dir) { const m = new THREE.Mesh(arrowGeo, M.dimMesh); m.position.copy(p).addScaledVector(dir, -mm(17)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.renderOrder = 21; dimGroup.add(m); }
    // Maßkette a→b, versetzt um off (Vektor), mit Hilfslinien
    function dim(a, b, off, text, cls) {
      const A = a.clone().add(off), B = b.clone().add(off);
      line([a, A.clone().addScaledVector(off.clone().normalize(), mm(30))]); line([b, B.clone().addScaledVector(off.clone().normalize(), mm(30))]);
      line([A, B]);
      const d = B.clone().sub(A).normalize(); arrow(A, d.clone().negate()); arrow(B, d);
      label(text, A.clone().lerp(B, 0.5), cls);
    }
    function clear() { while (dimGroup.children.length) { const c = dimGroup.children[0]; dimGroup.remove(c); if (c.geometry && c.geometry !== arrowGeo) c.geometry.dispose(); } while (swingGroup.children.length) { const c = swingGroup.children[0]; swingGroup.remove(c); c.geometry && c.geometry.dispose(); } }
    function swings() {}
    return { dim, label, line, clear, swings };
  })();

  /* ---------- Kamera ---------- */
  const VIEWS = { front: [0, 0.08, 1], iso: [0.92, 0.46, 1.28], iso2: [-0.92, 0.46, 1.28], side: [1, 0.08, 0.0001], left: [-1, 0.08, 0.0001], rear: [0, 0.1, -1], top: [0.0001, 1, 0.0001], bottom: [0.0001, -1, 0.0001], detail: [0.55, 0.12, 1] };
  let tween = null, current = 'iso';
  function frameBox(box, view = current, dur = 900, pad = 1.08) {
    if (typeof view === 'string') current = view;
    const p = poseForBox(box, view, pad, camera.aspect);
    const pos = p.position, c = p.target;
    if (!dur) { camera.position.copy(pos); controls.target.copy(c); controls.update(); return; }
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
  const ptr = new THREE.Vector2();
  let onPick = () => {}, onHover = () => {}, down = null, hoverEvt = null;
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const tp = performance.now();
    const hits = ray.intersectObject(root, true);
    stats.pickMs = +(performance.now() - tp).toFixed(1);
    for (const h of hits) {
      let o = h.object, ok = true; while (o) { if (!o.visible) { ok = false; break; } o = o.parent; } if (!ok) continue;
      let n = h.object; while (n && !n.userData.pick) n = n.parent;
      if (n) return { obj: n, info: n.userData.pick, point: h.point };
    }
    return null;
  }
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; controls.autoRotate = false; });
  /* Ein verlorenes Loslassen (Fensterwechsel mitten im Ziehen, Systemdialog, entzogener Zeiger) darf die Steuerung nie
     blockieren: OrbitControls würde den Zeiger sonst weiter verfolgen und jedes weitere Drehen, Verschieben und Zoomen ignorieren. */
  function releaseControls() {
    const c = controls; if (!c._pointers || !c._pointers.length) return;
    for (const id of [...c._pointers]) { try { c.domElement.releasePointerCapture(id); } catch (_) {} c._removePointer({ pointerId: id }); }
    c.domElement.removeEventListener('pointermove', c._onPointerMove); c.domElement.removeEventListener('pointerup', c._onPointerUp);
    c.state = -1; c.dispatchEvent({ type: 'end' });
  }
  const tracked = e => !!(controls._pointers && controls._pointers.includes(e.pointerId));
  renderer.domElement.addEventListener('pointerdown', e => { if (tracked(e)) releaseControls(); }, { capture: true });   // läuft vor OrbitControls
  renderer.domElement.addEventListener('lostpointercapture', e => { if (tracked(e)) releaseControls(); });
  addEventListener('blur', releaseControls);
  renderer.domElement.addEventListener('pointermove', e => { if (!down) hoverEvt = e; else if (hoverEvt !== null) { hoverEvt = null; onHover(null); } });
  renderer.domElement.addEventListener('pointerleave', () => { hoverEvt = null; onHover(null); });
  /* ---------- Kamera bleibt vor dem Objekt ----------
     Zoomen endet kurz vor der Oberfläche (weicher Anschlag statt Durchdringen); Drehen bleibt immer um das Objekt. */
  const _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _wall = new THREE.Box3();
  function keepOutside() {
    if (!baseBox || baseBox.isEmpty() || tween || (SHOTS[current] && SHOTS[current].detail)) return;   // Detailansichten (z. B. 19"-Befestigung) liegen bewusst im Schrank
    _wall.copy(baseBox).expandByScalar(0.12);
    if (!_wall.containsPoint(camera.position)) return;
    _ray.origin.copy(controls.target); _ray.direction.copy(camera.position).sub(controls.target).normalize();
    if (_ray.intersectBox(_wall, _hit)) camera.position.copy(_hit);
  }
  // Mausrad mit Rastung: jeden Zoomschritt über einige Bilder verteilen (gleitet wie ein Trackpad).
  // Trackpad und Pinch liefern bereits feine Schritte und gehen unverändert durch.
  let wheelQ = null;
  /* Zeiger über der 3D-Ansicht: alle Eingaben gelten der Ansicht. Mausrad und Trackpad zoomen das Modell (die Seite
     scrollt dort nicht), Strg/⌘ + Mausrad, Trackpad-Pinch und Strg/⌘ + Plus/Minus/0 zoomen ebenfalls nur das Modell –
     nie die ganze Seite im Browser. Außerhalb der Ansicht bleibt alles wie gewohnt. */
  renderer.domElement.addEventListener('wheel', e => {
    if (e.__smooth) return;
    e.preventDefault();
    if (!controls.enabled) { e.stopImmediatePropagation(); return; }
    const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY;
    if (Math.abs(px) < 50) return;   // Trackpad/Pinch: feine Schritte gehen direkt an die Steuerung
    e.stopImmediatePropagation();
    wheelQ = { dy: (wheelQ && Math.sign(wheelQ.dy) === Math.sign(px) ? wheelQ.dy : 0) + px, x: e.clientX, y: e.clientY };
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
    const base = tween ? tween.p1 : camera.position, t = tween ? tween.t1 : controls.target;
    stepTo(t.clone().addScaledVector(base.clone().sub(t), e.key === '-' ? 1.18 : 0.85), t.clone());
  }, { capture: true });
  function stepWheel() {
    if (!wheelQ) return false;
    const d = Math.abs(wheelQ.dy) < 3 ? wheelQ.dy : wheelQ.dy * 0.3; wheelQ.dy -= d;
    const ev = new WheelEvent('wheel', { deltaY: d, deltaMode: 0, clientX: wheelQ.x, clientY: wheelQ.y, cancelable: true }); ev.__smooth = true;
    renderer.domElement.dispatchEvent(ev);
    if (!wheelQ.dy) wheelQ = null;
    return true;
  }
  function flyTo(point, dist, dur = 700) {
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
  const HS = (() => {
    const layer = document.createElement('div'); layer.className = 'hp-layer'; host.appendChild(layer);
    let list = [], onHit = () => {};
    const p = new THREE.Vector3(), nw = new THREE.Vector3(), toCam = new THREE.Vector3(), camDir = new THREE.Vector3();
    // Verdeckung (Strahl Kamera → Punkt gegen sichtbare Geometrie): höchstens alle 150 ms, nie im Ruhezustand wiederholt
    const occRay = new THREE.Raycaster(); let occT = 0;
    function occluded(world) {
      const dir = world.clone().sub(camera.position), dist = dir.length(); occRay.set(camera.position, dir.normalize()); occRay.far = dist - 0.004;
      for (const hit of occRay.intersectObject(root, true)) { let o = hit.object, ok = true; while (o) { if (!o.visible) { ok = false; break; } o = o.parent; } if (ok && !(hit.object.material && hit.object.material.alphaTest > 0)) return true; }
      return false;
    }
    function set(items) {
      layer.textContent = '';
      list = (items || []).map(h => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'hp'; b.innerHTML = '<i></i><span></span>';
        b.addEventListener('pointerdown', e => e.stopPropagation());
        b.addEventListener('click', e => { e.stopPropagation(); onHit(h); });
        layer.append(b); return { ...h, el: b, lbl: b.querySelector('span') };
      });
      update();
    }
    function update(force = false) {
      if (!list.length) return;
      camera.updateMatrixWorld();
      const now = performance.now(), occ = force || now - occT > 150; if (occ) occT = now;
      camera.getWorldDirection(camDir);
      for (const h of list) {
        h.obj.updateWorldMatrix(true, false);
        p.copy(h.at).applyMatrix4(h.obj.matrixWorld); nw.copy(h.n).transformDirection(h.obj.matrixWorld);
        toCam.copy(camera.position).sub(p);
        const ahead = -toCam.dot(camDir) > camera.near * 4, facing = ahead && nw.dot(toCam.normalize()) > 0.12;   // vor der Kamera und ihr zugewandt
        if (occ) h.hidden = facing && occluded(p);
        p.project(camera);
        const vis = facing && !h.hidden && p.z < 1 && Math.abs(p.x) < 0.96 && Math.abs(p.y) < 0.94;
        h.el.classList.toggle('off', !vis);
        if (vis) h.el.style.transform = `translate3d(${((p.x + 1) / 2 * W).toFixed(1)}px, ${((1 - p.y) / 2 * H).toFixed(1)}px, 0)`;
        const d = Doors.list.find(x => x.id === h.anim), open = !!d && d.target > 0.5;
        if (h.open !== open) { h.open = open; h.el.classList.toggle('open', open); const t = `${h.label} ${open ? 'schließen' : 'öffnen'}`; h.el.setAttribute('aria-label', t); h.lbl.textContent = t; }
      }
    }
    function hover(anim) { for (const h of list) h.el.classList.toggle('hot', !!anim && h.anim === anim); }
    return { set, update, hover, onHit(fn) { onHit = fn; } };
  })();
  renderer.domElement.addEventListener('pointerup', e => {
    const d = down; down = null;
    if (!d || e.button !== 0 || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return;
    const h = pick(e);
    onPick(h);
  });

  /* ---------- Größe & Loop ---------- */
  function resize() {
    W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);   // Layoutgröße – unabhängig von Einblend-Animationen (transform)
    renderer.setSize(W, H, false); labels.setSize(W, H);
    camera.aspect = W / H;
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    sizeComposers();
    dirty = true; acc = 0;
  }
  new ResizeObserver(resize).observe(host);
  resize(); buildComposer();

  /* ---------- Schattenkarte: Ausschnitt folgt dem Zoom ----------
     Gesamtansicht: eine Karte über die ganze Aufstellung. Beim Heranzoomen konzentriert sich dieselbe Karte
     auf den Blickbereich (quantisiert, damit sie nur selten neu entsteht) → scharfe Schatten an Griff,
     Scharnier und Schrauben ohne größere Karte und ohne Mehrlast. */
  let shadowFull = null, shadowKey = '';
  const SUN = new THREE.Vector3(3, 8, 5);
  function fitShadow(pos = camera.position, tgt = controls.target) {
    if (!shadowFull) return;
    let e = shadowFull.e, c = shadowFull.c;
    const want = Math.max(0.45, pos.distanceTo(tgt) * 1.5);
    if (want < e * 0.6) {
      e = Math.pow(1.4, Math.ceil(Math.log(want) / Math.log(1.4)));
      const q = e * 0.25; c = new THREE.Vector3(Math.round(tgt.x / q) * q, Math.round(tgt.y / q) * q, Math.round(tgt.z / q) * q);
    }
    const k = `${c.x.toFixed(3)}|${c.y.toFixed(3)}|${c.z.toFixed(3)}|${e.toFixed(3)}`; if (k === shadowKey) return; shadowKey = k;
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
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 4);
  /* Kamerafahrten auf einer Kreisbahn um das Objekt (Winkel, Höhe und Abstand werden getrennt interpoliert, der
     Abstand logarithmisch) – die Kamera schwebt um den Schrank herum, statt geradlinig hindurch oder daran vorbei. */
  function tweenPose(tw, k) {
    controls.target.lerpVectors(tw.t0, tw.t1, k);
    if (!tw.s0) {
      tw.s0 = new THREE.Spherical().setFromVector3(tw.p0.clone().sub(tw.t0)); tw.s1 = new THREE.Spherical().setFromVector3(tw.p1.clone().sub(tw.t1));
      tw.s0.radius = Math.max(tw.s0.radius, 1e-4); tw.s1.radius = Math.max(tw.s1.radius, 1e-4);
      if (tw.dTheta == null) { const d = tw.s1.theta - tw.s0.theta; tw.dTheta = Math.atan2(Math.sin(d), Math.cos(d)); }
    }
    const r = tw.s0.radius * Math.pow(tw.s1.radius / tw.s0.radius, k);
    camera.position.setFromSphericalCoords(r, tw.s0.phi + (tw.s1.phi - tw.s0.phi) * k, tw.s0.theta + tw.dTheta * k).add(controls.target);
  }
  const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stepTo(p1, t1) {
    if (!live) { camera.position.copy(p1); controls.target.copy(t1); controls.update(); invalidate(); return; }
    tween = { t: 0, dur: 0.22, p0: camera.position.clone(), p1, t0: controls.target.clone(), t1, ease: k => 1 - Math.pow(1 - k, 3) }; invalidate();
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
  const DAMP = 0.07;     // Dämpfung je Bild bei 60 Bilder/s (wird auf die tatsächliche Bildrate umgerechnet)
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
  /* Ausstattung wechseln in der 3D-Ansicht: das bisherige Bild festhalten und weich in das neue Modell überblenden
     (kein hartes Umspringen von Tür, Farbe oder Aufbau). */
  let morph = null, morphRT = null;
  function snapshotMorph() {
    if (!live || !liveComp || W < 2 || reduceMotion() || glLost()) return;
    const size = renderer.getDrawingBufferSize(tmpSize);
    if (!morphRT || morphRT.width !== size.x || morphRT.height !== size.y) { if (morphRT) morphRT.dispose(); morphRT = new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false }); }
    quad.material = copyMat; copyMat.uniforms.tSrc.value = acc > 0 && accRT ? accRT.texture : liveComp.readBuffer.texture;
    renderer.setRenderTarget(morphRT); renderer.render(quadScene, quadCam); renderer.setRenderTarget(null);
    morph = { t0: performance.now() };
  }
  // Maßketten-Beschriftungen nur rechnen, wenn welche existieren (sonst kein Durchlauf durch die ganze Szene)
  function renderLabels() { if (dimGroup.children.length || swingGroup.children.length) labels.render(helpers, camera); }

  /* GPU-Schonung (wie Porsche: der eigene Rechner soll kaum Last haben):
     • Galerie-Modus: die Live-Bühne rechnet überhaupt nicht – Szene und Shader liegen nur bereit.
     • 3D-Modus: ein Live-Bild nur, wenn sich etwas bewegt oder geändert hat (höchstens ~60 Bilder/s,
       auf 120/144-Hz-Bildschirmen jedes zweite Bild). Ruht die Ansicht, wird sie in wenigen Durchläufen
       zum Standbild verfeinert; danach steht die GPU still. Verdeckter Tab: kein Rendern. */
  let live = false, lastRenderT = 0, lastChange = 0, liveSince = 0;
  let ctxLost = false, ctxEpoch = 0, exporting = false, errN = 0, errUntil = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (paused || !live || document.hidden || ctxLost || exporting || now < errUntil) return;
    // Ein fehlerhaftes Einzelbild darf die Bühne nie anhalten: Zustand bereinigen, kurz aussetzen, erneut versuchen
    try { frame(now); errN = 0; }
    catch (e) { recoverFrame(e); errUntil = now + Math.min(2000, 120 * errN); }
  }
  function recoverFrame(e) {
    errN++;
    if (errN <= 3 || errN % 50 === 0) console.error('3D-Ansicht: Bild konnte nicht berechnet werden', e);
    try { camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.setRenderTarget(null); } catch (_) {}
    renderer.autoClear = true; scene.overrideMaterial = null; helpers.visible = true; morph = null;
    if (errN > 2) tween = null;
    dirty = true; acc = 0;
  }
  function frame(now) {
    if (now - lastRenderT < 11) return;
    const dt = Math.min((now - (lastRenderT || now - 16.7)) / 1000, 1 / 20);
    lastRenderT = now;
    let moving = false;
    if (tween) { tween.t += dt / tween.dur; const k = (tween.ease || ease)(Math.min(1, tween.t)); tweenPose(tween, k); if (tween.t >= 1) { const th = tween.then; tween = null; if (th) th(); } moving = true; }
    // Nachlauf der Kamera in Echtzeit statt je Bild – gleiches Gefühl bei 60, 75 oder 90 Bildern/s
    controls.dampingFactor = 1 - Math.pow(1 - DAMP, dt * 60);
    if (stepWheel()) moving = true;
    if (controls.update()) moving = true;
    keepOutside();
    // Nahbereich: Clipping-Ebenen mit dem Abstand mitführen (Makro bis 3 cm ohne Abschneiden, fern ohne Z-Flimmern)
    { const d = camera.position.distanceTo(controls.target); const n = THREE.MathUtils.clamp(d * 0.012, 0.0015, 0.05); if (Math.abs(n - camera.near) / camera.near > 0.1) { camera.near = n; camera.far = Math.max(60, d * 60); camera.updateProjectionMatrix(); } }
    if (Doors.anyMoving()) { Doors.step(dt); renderer.shadowMap.needsUpdate = true; CS.mark(); moving = true; }
    if (stepAisle(dt)) { renderer.shadowMap.needsUpdate = true; CS.mark(); moving = true; }
    if (hoverEvt) { onHover(pick(hoverEvt), hoverEvt); hoverEvt = null; }
    if (moving) { invalidate(); if (!camMoving) { camMoving = true; camEvt('move'); } }
    if (morph && !morphRT) morph = null;
    if (morph) dirty = true;   // Überblendung alt → neu läuft über einige Live-Bilder
    if (dirty) {
      dirty = false; acc = 0;
      // Bildrate messen, solange ohne Pause gerendert wird; Live-Auflösung behutsam anpassen
      if (lastLiveT && now - lastLiveT < 80 && now - liveSince > 1500) {   // Anlaufphase (Shader, Uploads) nicht werten
        frameEma = frameEma * 0.85 + (now - lastLiveT) * 0.15;
        if (frameEma > 24 && dyn > 0.6) { setDyn(dyn - 0.15); frameEma = 16.7; fastFrames = 0; }
        else if (frameEma < 18.5 && dyn < 1) { if (++fastFrames > 90 && now - lastDynUp > 2000) { setDyn(dyn + 0.1); lastDynUp = now; fastFrames = 0; } }
        else fastFrames = 0;
      }
      lastLiveT = now; lastChange = now; stats.scale = dyn;
      for (const s of spinners) s.rotation.z += dt * s.userData.spin;
      fitShadow(); CS.render(); renderLive(!morph); renderLabels(); HS.update();
      if (morph) {
        const k = Math.min(1, (now - morph.t0) / 420);
        fadeMat.uniforms.tLive.value = morphRT.texture; fadeMat.uniforms.tAcc.value = liveComp.readBuffer.texture; fadeMat.uniforms.uMix.value = easeOut(k);
        present(null, fadeMat); if (k >= 1) morph = null;
      }
      stats.live++;
      return;
    }
    if (now - lastChange < REST_MS) return;   // Ruhe abwarten – bis dahin arbeitet die GPU nicht
    if (camMoving) { camMoving = false; camEvt('rest'); }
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
  controls.addEventListener('start', () => { lastInput = performance.now(); tween = null; });   // eigenes Drehen/Zoomen beendet jede Kamerafahrt sofort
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
    SHOTS = {}; SHOT_ORDER = [];
    const add = (id, sh) => { SHOTS[id] = sh; SHOT_ORDER.push(id); };
    const custom = (group && group.userData.views) || [], canOpen = Doors.list.some(d => d.door);
    add('hero', BASE_SHOTS.hero); add('front', BASE_SHOTS.front);
    const cOpen = custom.find(v => v.open);
    if (cOpen) add('open', { dir: cOpen.dir, doors: 'open', zoom: cOpen.zoom, dy: cOpen.dy || 0, pad: 1.16, label: cOpen.name || 'Innenraum' });
    else if (canOpen) add('open', BASE_SHOTS.open);
    for (const v of custom) if (v !== cOpen) add('v-' + v.id, { dir: v.dir, doors: v.open ? 'open' : 'closed', zoom: v.zoom, dy: v.dy || 0, target: v.target, span: v.span, pad: 1.16, label: v.name || v.id, detail: (v.zoom || 1) < 0.5 });
    add('side', BASE_SHOTS.side); add('top', BASE_SHOTS.top); add('back', BASE_SHOTS.back);
    SHOTS.finish = { dir: [0.65, 0.16, 1.4], doors: 'closed', pad: 1.27, label: 'Abschluss' };
  }
  function anchorPoint() { return null; }
  const mirrored = () => false;
  function shotDoors(id) { return SHOTS[id] && SHOTS[id].doors; }
  function shotPose(id, aspect = camera.aspect) {
    const sh = SHOTS[id]; if (!sh || !baseBox || baseBox.isEmpty()) return null;
    if (sh.target && sh.span) {
      const target = new THREE.Vector3(...sh.target), dir = new THREE.Vector3(...sh.dir).normalize();
      const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
      const dist = sh.span / (2 * Math.tan(Math.min(vf, hf) / 2));
      return { target, position: target.clone().addScaledVector(dir, dist) };
    }
    const box = baseBox.clone(), hh = box.max.y - box.min.y; box.max.y += hh * 0.02; box.min.y -= hh * 0.08;   // unten Platz für die Werkzeugleiste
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
  function applyShot(id, { dur = 900 } = {}) {
    const sh = SHOTS[id]; if (!sh) return 0;
    const p = shotPose(id); if (!p) return 0;
    current = id;
    if (dur === 'auto') {
      const a = camera.position.clone().sub(controls.target), b = p.position.clone().sub(p.target);
      const ang = a.lengthSq() > 1e-10 ? a.angleTo(b) : 0, zoom = Math.abs(Math.log(Math.max(1e-4, b.length()) / Math.max(1e-4, a.length())));
      dur = Math.round(Math.min(1250, 620 + 480 * ang / Math.PI + 260 * Math.min(1, zoom)));
    }
    if (sh.doors) setDoors(shotDoors(id), !dur);
    if (!dur) { tween = null; camera.position.copy(p.position); controls.target.copy(p.target); controls.update(); invalidate(true); camMoving = true; }
    else { tween = { t: 0, dur: dur / 1000, p0: camera.position.clone(), p1: p.position, t0: controls.target.clone(), t1: p.target }; invalidate(); }
    return dur;
  }
  // Standbild einer Ansicht berechnen – in Häppchen zu wenigen Durchläufen je Bild, Zustand wird jeweils wiederhergestellt
  async function renderShot(id, w, h, { samples = 24, chunk = 4, alive = () => true, gate = null } = {}) {
    const sh = SHOTS[id], pose = shotPose(id, w / h); if (!pose || glLost() || exporting) return null;
    const ep = ctxEpoch;   // ging der Grafikkontext zwischendurch verloren, ist das Bild unbrauchbar (schwarz) und wird verworfen
    const out = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false });
    for (let i = 0; i < samples; i += chunk) {
      if (i) await new Promise(r => document.hidden ? yieldTask().then(r) : requestAnimationFrame(r));   // zwischen Häppchen dem Bildaufbau Zeit geben
      if (gate) await gate();
      if (!alive() || paused || exporting || ep !== ctxEpoch || glLost()) { out.dispose(); return null; }
      const prev = { pos: camera.position.clone(), tgt: controls.target.clone(), aspect: camera.aspect, near: camera.near, doors: Doors.list.map(d => [d.ang, d.target, d.vel]) };
      const hid = helpers.visible; helpers.visible = false;
      const sd = shotDoors(id), wantOpen = d => d.door && (sd === 'open' || sd === 'all') && (d.openWithView || !Doors.list.some(x => x.openWithView)), doorsChange = sd && Doors.list.some(d => d.door && Math.abs(d.ang - (wantOpen(d) ? d.max : 0)) > 1e-3);
      try {
        if (doorsChange) setDoors(sd, true, true);
        camera.aspect = w / h; camera.position.copy(pose.position); controls.target.copy(pose.target); camera.lookAt(pose.target);
        camera.near = THREE.MathUtils.clamp(camera.position.distanceTo(pose.target) * 0.012, 0.0015, 0.05); camera.updateProjectionMatrix();
        if (doorsChange || i === 0) { renderer.shadowMap.needsUpdate = true; CS.mark(); } fitShadow(pose.position, pose.target); CS.render();
        const comp = cachedComposer(w, h); aoFor(comp, pose.position.distanceTo(pose.target));
        for (let j = i; j < Math.min(samples, i + chunk); j++) accumulate(comp, j, w, h, out);
      } catch (e) { out.dispose(); throw e; }
      finally {
        // Zustand der Live-Ansicht immer wiederherstellen – auch wenn ein Durchlauf scheitert
        try { camera.clearViewOffset(); renderer.setRenderTarget(null); } catch (_) {}
        helpers.visible = hid;
        if (doorsChange) { Doors.list.forEach((d, k) => { if (!prev.doors[k]) return; [d.ang, d.target, d.vel] = prev.doors[k]; d.anim.value = d.ang; try { d.set(d.ang); } catch (e) {} }); renderer.shadowMap.needsUpdate = true; CS.mark(); }
        camera.position.copy(prev.pos); controls.target.copy(prev.tgt); camera.aspect = prev.aspect; camera.near = prev.near; controls.update(); camera.updateProjectionMatrix(); fitShadow();
      }
    }
    if (ep !== ctxEpoch || glLost()) { out.dispose(); return null; }
    const cv = targetToCanvas(out, w, h); out.dispose();
    return ep === ctxEpoch && !glLost() ? cv : null;
  }
  function anchors() { return []; }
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
      ? '<div><b>3D-Darstellung angehalten</b><span>Der Browser hat die Grafikausgabe beendet. Ihre Konfiguration ist gespeichert.</span><button class="btn primary sm" data-act="reloadApp">3D-Ansicht neu starten</button></div>'
      : st ? '<div><i class="spin"></i><b>3D-Ansicht wird wiederhergestellt …</b></div>' : '';
  }
  let lostTimer = null;
  renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();   // erlaubt dem Browser die Wiederherstellung
    ctxLost = true; ctxEpoch++; morph = null;
    showGlNote('lost'); ctxEmit('lost');
    clearTimeout(lostTimer); lostTimer = setTimeout(() => { if (ctxLost) { showGlNote('failed'); ctxEmit('failed'); } }, 6000);
  }, false);
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    clearTimeout(lostTimer);
    try {
      rebuildEnv(); scene.environment = ENV.studio;
      accRT = null; morphRT = null; morph = null; key.shadow.map = null; cachedComps.length = 0;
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
    snapshotMorph();
    const keep = geometriesIn(group);
    while (root.children.length) { const c = root.children[0]; root.remove(c); disposeGroup(c, keep); }
    root.add(group);
    spinners.length = 0; aisleDoors.length = 0;
    // Bewegungen des neuen Modells übernehmen; offene Türen/Schubladen bleiben offen
    const was = new Map(Doors.list.map(d => [d.id, d.target]));
    Doors.reset();
    for (const [id, a] of Object.entries(group.userData.anims || {})) { const d = Doors.register(id, a); if (was.has(id) && d.door) { d.target = was.get(id); d.ang = d.target; a.value = d.ang; try { a.set(d.ang); } catch (e) {} } }
    buildShots(group);
    HS.set(group.userData.hotspots);
    const b = new THREE.Box3().setFromObject(root);
    CS.fit(b);
    baseBox = contentBox();
    const rs = group.userData.racks || []; r0 = rs.find(r => Math.abs(r.rotation.y) < 0.01) || rs[0] || null;
    r0Box = r0 ? new THREE.Box3().setFromObject(r0) : baseBox.clone();
    { const o = orbit(); Scenery.fit(baseBox, rs, o ? o.dist : 5); }
    shadowFull = { e: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.8 + 2, c: b.getCenter(new THREE.Vector3()).setY(0) }; shadowKey = ''; fitShadow();
    invalidate(true);
  }
  function setEnvironment(name) {
    envName = BG[name] ? name : 'studio';
    const room = envName !== 'studio';
    scene.environment = ENV.studio;
    scene.background = BG[envName].clone();
    const light = {
      studio: { env: 1, hemi: 0.35, key: 1.9, tint: '#ffffff', rim: '#f4f6fa', exposure: 1.08 },
      umkleide: { env: 0.78, hemi: 0.48, key: 2.3, tint: '#edf5ff', rim: '#ffffff', exposure: 1.04 },
      werkstatt: { env: 0.72, hemi: 0.38, key: 2.5, tint: '#fff5e6', rim: '#e3ecf7', exposure: 1.02 },
      buero: { env: 0.85, hemi: 0.43, key: 2.0, tint: '#fff3df', rim: '#eaf1ff', exposure: 1.06 },
      beton: { env: 0.72, hemi: 0.4, key: 2.4, tint: '#fff2df', rim: '#e7efff', exposure: 1.04 },
    }[envName];
    scene.environmentIntensity = light.env; renderer.toneMappingExposure = light.exposure;
    SUN.set(room ? -3 : 3, 8, 5); shadowKey = ''; fitShadow();
    hemi.intensity = light.hemi; key.intensity = light.key; key.color.set(light.tint);
    rim.intensity = room ? 0.7 : 0.5; rim.color.set(light.rim);
    floorShadow.visible = true; floorShadow.material.opacity = room ? 0.22 : 0.16;
    Scenery.set(envName);
    bloom.strength = bloomLive.strength = 0.35; bloomLive.enabled = false;
    invalidate(true);
  }

    /* ---------- Hochauflösende Renderings ----------
     Eigener Offscreen-Composer ohne MSAA (die Akkumulation glättet), Auflösung bis 8K,
     64 Subpixel-Durchläufe mit Umgebungsverdeckung, Rücklesen in Streifen, Kodierung
     asynchron im Browser (mehrere Kerne).                                             */
  function makeComposer(w, h) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
    const c = new EffectComposer(renderer, rt); c.setPixelRatio(1); c.setSize(w, h);
    c.addPass(new RenderPass(scene, camera));
    if (GFX.quality.level !== 'standard') { const g = new GTAOPass(scene, camera, w, h); g.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 24 }); g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 }); g.blendIntensity = 0.85; c.addPass(g); }
    const bl = new UnrealBloomPass(new THREE.Vector2(w, h), bloom.strength, 0.35, 1.35); c.addPass(bl);
    c.addPass(new OutputPass());
    return c;
  }
  // Wiederverwendeter Offscreen-Composer für Serienbilder (Drehteller): keine Neuanlage je Bild
  // zwei Plätze: Drehteller und Ansichten rechnen abwechselnd in unterschiedlichen Größen
  const cachedComps = [];
  function cachedComposer(w, h) {
    const q = GFX.quality.level, i = cachedComps.findIndex(c => c.w === w && c.h === h && c.q === q && c.bloom === bloom.strength);
    if (i >= 0) { const c = cachedComps.splice(i, 1)[0]; cachedComps.unshift(c); return c.c; }
    if (cachedComps.length >= 2) { const old = cachedComps.pop(); old.c.renderTarget1.dispose(); old.c.renderTarget2.dispose(); old.c.passes.forEach(p => p.dispose && p.dispose()); }
    const c = { w, h, q, bloom: bloom.strength, c: makeComposer(w, h) }; cachedComps.unshift(c); return c.c;
  }
  function renderTarget(w, h, { view = null, transparent = false, samples = 16, pose = null, keepLive = false } = {}) {
    if (glLost()) throw new Error('3D-Darstellung ist gerade nicht verfügbar');
    if (exporting) throw new Error('Es wird gerade ein Rendering berechnet – bitte kurz warten');
    // laufende Kamerafahrt und aktuelle Ansicht merken (das Standbild entsteht synchron, die Fahrt läuft danach weiter)
    const prev = { pos: camera.position.clone(), tgt: controls.target.clone(), aspect: camera.aspect, bg: scene.background, near: camera.near, tween, current };
    const hid = helpers.visible; helpers.visible = false;
    // Freisteller: Farbe vor Schwarz + Deckungsmaske (gleicher Subpixel-Versatz) → Farbe/Alpha ohne Saum; Boden und Schatten ausgeblendet
    const hideForAlpha = transparent ? [floorShadow, scenery, CS.group].filter(o => o.visible) : [];
    if (transparent) root.traverse(o => { if (o.userData.noFit && o.visible) hideForAlpha.push(o); });   // Hilfsobjekte (z. B. Montagewand) nicht freistellen
    let comp = null, out = null, mask = null, maskTmp = null, maskMat = null, ok = false;
    try {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      if (view) { tween = null; fit(view, 0, true); }
      if (pose) { tween = null; camera.position.copy(pose.position); controls.target.copy(pose.target); camera.lookAt(pose.target); }
      camera.near = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * 0.012, 0.0015, 0.05); camera.updateProjectionMatrix();
      fitShadow(); renderer.shadowMap.needsUpdate = true; CS.mark(); CS.render();
      hideForAlpha.forEach(o => { o.visible = false; });
      if (transparent) scene.background = new THREE.Color(0x000000);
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
      scene.background = prev.bg; helpers.visible = hid;
      camera.position.copy(prev.pos); controls.target.copy(prev.tgt); camera.aspect = prev.aspect; camera.near = prev.near; controls.update(); camera.updateProjectionMatrix(); fitShadow();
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
  async function renderLarge(w, h, { transparent = false, samples = 64, view = null, pose = null, onProgress = null } = {}) {
    if (exporting) throw new Error('Es wird bereits ein Rendering berechnet');
    if (glLost()) throw new Error('3D-Darstellung ist gerade nicht verfügbar');
    exporting = true;
    const ep = ctxEpoch;
    const prev = { pos: camera.position.clone(), tgt: controls.target.clone(), aspect: camera.aspect, bg: scene.background, near: camera.near, tween, current, ctl: controls.enabled };
    const hid = helpers.visible; helpers.visible = false; controls.enabled = false;
    const hideForAlpha = transparent ? [floorShadow, scenery, CS.group].filter(o => o.visible) : [];
    if (transparent) root.traverse(o => { if (o.userData.noFit && o.visible) hideForAlpha.push(o); });
    let comp = null, out = null, mask = null, maskTmp = null, maskMat = null;
    try {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      if (view) { tween = null; fit(view, 0, true); }
      if (pose) { tween = null; camera.position.copy(pose.position); controls.target.copy(pose.target); camera.lookAt(pose.target); }
      const dist = camera.position.distanceTo(controls.target);
      camera.near = THREE.MathUtils.clamp(dist * 0.012, 0.0015, 0.05); camera.updateProjectionMatrix();
      fitShadow(); renderer.shadowMap.needsUpdate = true; CS.mark(); CS.render();
      hideForAlpha.forEach(o => { o.visible = false; });
      if (transparent) scene.background = new THREE.Color(0x000000);
      const cols = Math.ceil(w / 2048), rows = Math.ceil(h / 2048), cw = Math.ceil(w / cols), ch = Math.ceil(h / rows);
      const aoR = THREE.MathUtils.clamp(dist * 0.045, 0.012, 0.12), pxPerM = h / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      const pad = cols * rows > 1 ? Math.min(320, Math.max(48, Math.ceil(aoR * pxPerM * 1.4))) : 0;
      const tw = cw + 2 * pad, th = ch + 2 * pad;
      comp = makeComposer(tw, th); aoFor(comp, dist);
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
      scene.background = prev.bg; helpers.visible = hid; controls.enabled = prev.ctl;
      camera.position.copy(prev.pos); controls.target.copy(prev.tgt); camera.aspect = prev.aspect; camera.near = prev.near; controls.update(); camera.updateProjectionMatrix();
      tween = prev.tween; current = prev.current;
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
    onCamera(fn) { camFns.push(fn); }, get cameraMoving() { return live && (camMoving || !!tween); },
    get env() { return envName; }, get size() { return [W, H]; }, get pixelRatio() { return renderer.getPixelRatio(); },
    // Freie 3D-Ansicht nach einem Umbau (z. B. andere Aufstellung): neu einpassen, die gewählte Blickrichtung bleibt
    // Der vom Nutzer gewählte Zoom und die Verschiebung bleiben im Verhältnis zum Inhalt erhalten –
    // die Kamera springt nach einer Änderung nie auf einen engen Standardausschnitt zurück.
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
      if (!dur || !live) { tween = null; camera.position.copy(pos); controls.target.copy(target); controls.update(); invalidate(true); return; }
      tween = { t: 0, dur: dur / 1000, p0: camera.position.clone(), p1: pos, t0: controls.target.clone(), t1: target }; invalidate();
    },
    onPick(fn) { onPick = fn; }, onHover(fn) { onHover = fn; }, onHotspot(fn) { HS.onHit(fn); }, hoverHotspot: a => HS.hover(a),
    set autoRotate(v) { controls.autoRotate = v; controls.autoRotateSpeed = 0.5; },
    pause(v) { paused = v; },
    // Ein einzelnes aktuelles Bild auf die Bühne (z. B. solange das geglättete Standbild noch entsteht) – ein Durchlauf, keine Dauerlast
    renderOnce() { if (paused || !W || exporting || glLost()) return; const hid = helpers.visible; helpers.visible = false; try { fitShadow(); renderer.shadowMap.needsUpdate = true; CS.mark(); CS.render(); renderLive(); } catch (e) { recoverFrame(e); } finally { helpers.visible = hid; } },
    flyTo, doors(side, open) { Doors.setAll(side, open); renderer.shadowMap.needsUpdate = true; CS.mark(); invalidate(); },
    // Tastatur (Pfeile, +/−): kurze, weich auslaufende Schritte – auch bei gehaltener Taste gleichmäßig
    zoomBy(f) { const base = tween ? tween.p1 : camera.position, t = tween ? tween.t1 : controls.target; const d = base.clone().sub(t); stepTo(t.clone().addScaledVector(d, f), t.clone()); },
    orbitBy(az, el) { const base = tween ? tween.p1 : camera.position, t = tween ? tween.t1 : controls.target; const off = base.clone().sub(t), sph = new THREE.Spherical().setFromVector3(off); sph.theta += az; sph.phi = THREE.MathUtils.clamp(sph.phi - el, controls.minPolarAngle, controls.maxPolarAngle); off.setFromSpherical(sph); stepTo(t.clone().add(off), t.clone()); },
    // Galerie: Live-Bühne rechnet verdeckt mit (sofort bereit), Bedienung erst im 3D-Modus
    // '3d' frei steuerbar · 'fly' Kamerafahrt zwischen festen Ansichten (Bild läuft, Bedienung gesperrt) · 'gallery' GPU ruht
    setMode(m) { const on = m === '3d', run = on || m === 'fly'; if (run && !live) liveSince = performance.now(); live = run; controls.enabled = on;
      if (on) releaseControls();
      if (!run) { releaseControls(); if (tween) { camera.position.copy(tween.p1); controls.target.copy(tween.t1); const th = tween.then; tween = null; controls.update(); th && th(); } camMoving = false; } host.classList.toggle('live', on); invalidate(); },
    get live() { return live; },
    // laufende Kamerafahrt an der aktuellen Stelle anhalten (Nutzer greift während des Flugs ein)
    halt() { tween = null; invalidate(); },
    // Grafikkontext: 'lost' · 'restored' · 'failed' (nicht wiederhergestellt)
    onContext(fn) { ctxFns.push(fn); }, get materialRevision() { return materialRevision; },
    get contextLost() { return glLost(); }, get contextEpoch() { return ctxEpoch; }, get exporting() { return exporting; },
    get idleMs() { return performance.now() - lastInput; },
    ready() { document.getElementById('stageLoader')?.classList.add('hide'); },
  };
})();
