/* =====================================================================
   STAGE – Renderer, Studio, Nachbearbeitung, Kamera, Türphysik, Maße
   ===================================================================== */
// Umgebungsverdeckung (GTAO): Hilfsebenen am Boden (Schatten-, Kontaktschatten-, Umgebungsschattenebene) nicht einbeziehen –
// sonst entstehen bei flachem Blickwinkel konzentrische Ringe auf dem Boden
{ const ov = GTAOPass.prototype.overrideVisibility; GTAOPass.prototype.overrideVisibility = function () { ov.call(this); this.scene.traverse(o => { if (o.userData.noAO) o.visible = false; }); }; }
const Stage = (() => {
  const host = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '3D-Ansicht der Konfiguration');
  GFX.init(renderer); GFX.defineMaterials();
  const M = GFX.M;

  const labels = new CSS2DRenderer({ element: document.getElementById('stageLabels') });
  const scene = new THREE.Scene();
  const BG = { studio: new THREE.Color('#ECEEF0'), room: new THREE.Color('#D9DCDF'), dc: new THREE.Color('#0A0F16') };
  scene.background = BG.studio.clone();
  let envName = 'studio';
  const camera = new THREE.PerspectiveCamera(28, 1, 0.03, 200);
  camera.position.set(3.4, 2.1, 4.6);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.075, minDistance: 0.25, maxDistance: 40, zoomToCursor: false, enablePan: true, minPolarAngle: 0, maxPolarAngle: Math.PI, rotateSpeed: 0.55, zoomSpeed: 0.9, panSpeed: 0.8, screenSpacePanning: true });
  controls.target.set(0, 1, 0);
  /* Freies Drehen wie in Blender: linke (oder mittlere) Maustaste ziehen → stufenlos rundherum, auch über und unter
     das Objekt; rechte Maustaste bzw. Shift + Ziehen → verschieben; Mausrad/Pinch → zoomen. Nachlauf mit Dämpfung. */
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  /* ---------- Softbox-Studio als Umgebungslicht (HDR über PMREM) ---------- */
  function studioEnv(dc) {
    const s = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), new THREE.MeshBasicMaterial({ color: dc ? '#0a0e16' : '#7d8186', side: THREE.BackSide }));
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
      soft(7, 3, 0, 3, 7.9, 0, Math.PI, 1.3);                // Aufheller vorn
      soft(7, 1, 0, 0.4, -7.9, 0, 0, 0.8);                   // Horizont hinten
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(s, 0.02); pm.dispose();
    s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return rt;
  }
  // Umgebungslicht liegt nur im Grafikspeicher (PMREM) – nach einem Kontextverlust wird es neu erzeugt
  const ENV_RT = { studio: studioEnv(false), dc: studioEnv(true) };
  const ENV = { get studio() { return ENV_RT.studio.texture; }, get dc() { return ENV_RT.dc.texture; } };
  // nach einem Kontextverlust gehören die alten Objekte nicht mehr zum Kontext – nur ersetzen, nicht freigeben
  function rebuildEnv() { for (const k of Object.keys(ENV_RT)) ENV_RT[k] = studioEnv(k === 'dc'); }
  scene.environment = ENV.studio; scene.environmentIntensity = 1.0;

  /* ---------- Licht ---------- */
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8bcc2', 0.35); scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffffff', 1.9);
  key.position.set(3, 7, 4.5); key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -0.00025; key.shadow.normalBias = 0.015; key.shadow.radius = 6;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#e8efff', 0.6); rim.position.set(-4, 3, -4); scene.add(rim);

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
     Studio: heller Lichtkegel auf nahtlosem Boden. Serverraum: Doppelboden 600 × 600 mm (HPL,
     Kantenschutz, Lochplatten vor den Schrankfronten), Wände mit Sockelleiste, Deckenleuchten.
     Rechenzentrum: dunkler Doppelboden, Lichtbänder, Akzentlinie in SCHÄFER-Blau.
     Alle Texturen prozedural in 2K mit anisotroper Filterung; der Raum wächst mit der Aufstellung. */
  const Scenery = (() => {
    const rnd = (seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; })(7);
    function speckle(x, w, h, n, dark, light) { for (let i = 0; i < n; i++) { x.fillStyle = rnd() < 0.5 ? dark : light; const r = rnd() * 1.4 + 0.4; x.fillRect(rnd() * w, rnd() * h, r, r); } }
    // 2 × 2 Bodenplatten je Textur (1.200 mm), Fugen mit Kantenschutz
    function tileTex(key, face, seam, edge, specks) {
      return GFX.canvasTex(key, 2048, 2048, (x, w, h) => {
        x.fillStyle = face; x.fillRect(0, 0, w, h);
        speckle(x, w, h, 90000, specks[0], specks[1]);
        const t = w / 2;
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
          const g = x.createLinearGradient(i * t, j * t, i * t + t, j * t + t); g.addColorStop(0, 'rgba(255,255,255,.035)'); g.addColorStop(1, 'rgba(0,0,0,.035)');
          x.fillStyle = g; x.fillRect(i * t, j * t, t, t);
          x.strokeStyle = edge; x.lineWidth = 5; x.strokeRect(i * t + 4, j * t + 4, t - 8, t - 8);
        }
        x.strokeStyle = seam; x.lineWidth = 4;
        for (const k of [0, t, w]) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, h); x.stroke(); x.beginPath(); x.moveTo(0, k); x.lineTo(w, k); x.stroke(); }
      }, { repeat: true });
    }
    // Lochplatte 600 × 600 mm (ca. 25 % freier Querschnitt)
    function perfTex(key, face, hole, edge) {
      return GFX.canvasTex(key, 1024, 1024, (x, w, h) => {
        x.fillStyle = face; x.fillRect(0, 0, w, h);
        const m = 60, pitch = 15.5;
        for (let yy = m; yy <= h - m; yy += pitch) for (let xx = m; xx <= w - m; xx += pitch) { x.fillStyle = hole; x.beginPath(); x.arc(xx, yy, 5, 0, Math.PI * 2); x.fill(); }
        x.strokeStyle = edge; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
      }, { repeat: false });
    }
    function wallTex(key, base, line) {
      return GFX.canvasTex(key, 1024, 1024, (x, w, h) => {
        x.fillStyle = base; x.fillRect(0, 0, w, h);
        speckle(x, w, h, 30000, 'rgba(0,0,0,.035)', 'rgba(255,255,255,.035)');
        x.strokeStyle = line; x.lineWidth = 2; x.beginPath(); x.moveTo(1, 0); x.lineTo(1, h); x.stroke();   // Plattenstoß alle 1,2 m
      }, { repeat: true });
    }
    const spotTex = GFX.canvasTex('studioSpot', 1024, 1024, (x, w, h) => {
      const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, '#F9FAFB'); g.addColorStop(0.45, '#F2F3F5'); g.addColorStop(1, '#ECEEF0');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spotTex, toneMapped: false, depthWrite: false }));
    spot.position.y = -0.002; spot.renderOrder = -1; spot.name = 'Studioboden'; scenery.add(spot);
    const rooms = {};
    function room(dark) {
      const k = dark ? 'dc' : 'room'; if (rooms[k]) return rooms[k];
      const g = new THREE.Group(); g.name = dark ? 'Rechenzentrum' : 'Serverraum';
      const floorMap = dark ? tileTex('rzFloor', '#262C34', '#07090C', '#15191E', ['rgba(0,0,0,.25)', 'rgba(255,255,255,.05)']) : tileTex('srFloor', '#C9CDD1', '#5E646B', '#8E949A', ['rgba(0,0,0,.08)', 'rgba(255,255,255,.35)']);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'Doppelboden', map: floorMap, roughness: dark ? 0.42 : 0.58, metalness: dark ? 0.2 : 0.02, envMapIntensity: dark ? 1.2 : 0.8 }));
      floor.receiveShadow = false; floor.position.y = -0.001; floor.name = 'Doppelboden 600 × 600 mm'; g.add(floor);   // Schlagschatten über die weiche Schattenebene
      const perfMat = new THREE.MeshStandardMaterial({ name: 'Lochplatte', map: dark ? perfTex('rzPerf', '#303741', '#040507', '#15191E') : perfTex('srPerf', '#B9BEC4', '#2B3036', '#8E949A'), roughness: 0.5, metalness: 0.35 });
      const perf = new THREE.Mesh(new THREE.BufferGeometry(), perfMat); perf.receiveShadow = false; perf.name = 'Lochplatten (Zuluft)'; g.add(perf);
      const wallMat = new THREE.MeshStandardMaterial({ name: 'Wand', map: dark ? wallTex('rzWall', '#121821', 'rgba(255,255,255,.035)') : wallTex('srWall', '#EEEFF0', 'rgba(0,0,0,.05)'), roughness: 0.92 });
      const skirt = new THREE.MeshStandardMaterial({ name: 'Sockelleiste', color: dark ? '#07090D' : '#6C7278', roughness: 0.6 });
      const ceilMat = new THREE.MeshStandardMaterial({ name: 'Decke', color: dark ? '#0B0F15' : '#EEF0F1', roughness: 0.95 });
      const lightMat = new THREE.MeshBasicMaterial({ name: 'Leuchte', color: new THREE.Color(dark ? '#DCE7FF' : '#FFFFFF').multiplyScalar(dark ? 3.2 : 1.6) });
      const accent = new THREE.MeshBasicMaterial({ name: 'Akzentlicht', color: new THREE.Color('#009FE3').multiplyScalar(2.4) });
      const walls = new THREE.Group(); walls.name = 'Wände'; g.add(walls);
      const lights = new THREE.Group(); lights.name = 'Deckenleuchten'; g.add(lights);
      g.userData = { floor, perf, walls, lights, wallMat, skirt, ceilMat, lightMat, accent, dark };
      rooms[k] = g; return g;
    }
    // Raum an die Aufstellung anpassen: Größe aus der Kameraentfernung, Lochplatten vor jeder Schrankfront
    function fitRoom(g, box, racks, dist) {
      const u = g.userData, c = box.getCenter(new THREE.Vector3());
      const R = Math.max(5, Math.ceil((dist * 1.1 + 0.8) / 1.2) * 1.2), H = 3.4;
      const cx = Math.round(c.x / 0.6) * 0.6, cz = Math.round(c.z / 0.6) * 0.6;
      u.floor.scale.set(2 * R, 1, 2 * R); u.floor.position.set(cx, -0.001, cz);
      const fm = u.floor.material.map; fm.repeat.set(2 * R / 1.2, 2 * R / 1.2); fm.offset.set(-(cx - R + 0.3) / 1.2, -(R - cz) / 1.2); fm.needsUpdate = true;
      // Lochplatten
      const cells = new Map();
      for (const r of racks) {
        const f = Math.abs(r.rotation.y) > 1 ? -1 : 1, hw = (r.userData.W || 0.6) / 2, zf = r.position.z + f * (r.userData.D || 1) / 2;
        const zc = f > 0 ? Math.ceil(zf / 0.6 - 1e-3) * 0.6 + 0.3 : Math.floor(zf / 0.6 + 1e-3) * 0.6 - 0.3;
        for (let x = Math.floor((r.position.x - hw + 0.3) / 0.6 + 1e-3); x * 0.6 - 0.3 < r.position.x + hw - 1e-3; x++) cells.set(`${x}|${zc.toFixed(2)}`, [x * 0.6, zc]);
      }
      const geos = [...cells.values()].map(([x, z]) => new THREE.PlaneGeometry(0.598, 0.598).rotateX(-Math.PI / 2).translate(x, 0.0006, z));
      u.perf.geometry.dispose(); u.perf.geometry = geos.length ? mergeGeometries(geos) : new THREE.BufferGeometry(); geos.forEach(x => x.dispose());
      // Wände mit Sockelleiste, Decke mit Leuchten
      for (const o of [...u.walls.children, ...u.lights.children]) { o.parent.remove(o); o.geometry.dispose(); }
      u.wallMat.map.repeat.set(2 * R / 1.2, 1);
      for (let i = 0; i < 4; i++) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, H), u.wallMat); w.name = 'Wand';
        const a = i * Math.PI / 2; w.position.set(cx - Math.sin(a) * R, H / 2, cz - Math.cos(a) * R); w.rotation.y = a; u.walls.add(w);
        const sk = new THREE.Mesh(new THREE.BoxGeometry(2 * R, 0.1, 0.02), u.skirt); sk.position.set(cx - Math.sin(a) * (R - 0.01), 0.05, cz - Math.cos(a) * (R - 0.01)); sk.rotation.y = a; u.walls.add(sk);
        if (u.dark) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 0.035), u.accent); ln.position.set(cx - Math.sin(a) * (R - 0.005), 2.55, cz - Math.cos(a) * (R - 0.005)); ln.rotation.y = a; u.walls.add(ln); }
      }
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R).rotateX(Math.PI / 2), u.ceilMat); ceil.position.set(cx, H, cz); u.walls.add(ceil);
      const lp = u.dark ? [0.14, 3.6] : [0.6, 1.2], step = u.dark ? 2.4 : 2.4;
      for (let x = -R + step / 2; x < R; x += step) for (let z = -R + step; z < R; z += u.dark ? 4.8 : step) {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(lp[0], lp[1]).rotateX(Math.PI / 2), u.lightMat); l.position.set(cx + x, H - 0.005, cz + z); u.lights.add(l);
      }
    }
    // Weicher Umgebungsschatten um die Aufstellfläche (Studio-Look: Objekt steht sichtbar auf dem Boden)
    const aoCanvas = document.createElement('canvas'); aoCanvas.width = aoCanvas.height = 512;
    const aoTex = new THREE.CanvasTexture(aoCanvas);   // linear (Alphakanal)
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, map: aoTex, transparent: true, depthWrite: false, opacity: 1 }));
    ao.material.map = null; ao.material.alphaMap = aoTex; ao.renderOrder = 1; ao.position.y = 0.0008; ao.name = 'Umgebungsschatten'; ao.userData.noAO = true; scenery.add(ao);
    function fitAO(box) {
      const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), m = 0.7, W2 = s.x + 2 * m, D2 = s.z + 2 * m, k = 512 / Math.max(W2, D2);
      const x = aoCanvas.getContext('2d'); x.clearRect(0, 0, 512, 512); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512);
      x.filter = `blur(${Math.round(0.2 * k)}px)`; x.fillStyle = '#b4b4b4';
      const w = s.x * k, d = s.z * k; x.fillRect((512 - w) / 2 - 0.08 * k, (512 - d) / 2 - 0.08 * k, w + 0.16 * k, d + 0.16 * k); x.filter = 'none';
      aoTex.needsUpdate = true;
      const S2 = Math.max(W2, D2); ao.scale.set(S2, 1, S2); ao.position.set(c.x, 0.0008, c.z); ao.visible = box.min.y < 0.3;   // Wandgehäuse: kein Bodenschatten
    }
    let cur = 'studio', last = null;
    return {
      set(name) {
        cur = name; spot.visible = false;   // Studio: nahtloser Hintergrund, Schatten über Schatten- und Kontaktschattenebene
        for (const [k, g] of Object.entries(rooms)) g.visible = k === name;
        if (name !== 'studio') { const g = room(name === 'dc'); if (!g.parent) scenery.add(g); g.visible = true; if (last) fitRoom(g, ...last); }
      },
      fit(box, racks, dist) {
        last = [box, racks, dist]; fitAO(box);
        const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), r = Math.max(s.x, s.z) * 1.1 + 2.6;
        spot.scale.set(r * 2, 1, r * 2); spot.position.set(c.x, -0.002, c.z);
        if (cur !== 'studio') fitRoom(room(cur === 'dc'), box, racks, dist);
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
    // Live höchstens 1,5-fache Pixeldichte (Ultra 2-fach); das ruhende Bild in nativer Schärfe (max. 2-fach)
    basePR = q === 'standard' ? 1 : q === 'ultra' ? Math.min(dpr, 2) : Math.min(dpr, 1.5);
    stillPR = q === 'standard' ? 1 : Math.min(dpr, 2);
    renderer.setPixelRatio(stillPR); renderer.setSize(W, H, false);
    key.shadow.mapSize.set(q === 'ultra' ? 4096 : q === 'high' ? 2048 : 1024, q === 'ultra' ? 4096 : q === 'high' ? 2048 : 1024);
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

  /* ---------- Türphysik ----------
     Drehfeder-Dämpfer-Modell je Türflügel mit Anschlägen:
     – maximaler Öffnungswinkel laut Produkt (z. B. IS-1: 240° frei stehend, 180° angereiht)
     – Kollisionsprüfung in der Draufsicht gegen Nachbarschränke, Wände, Einhausung
       und gegen andere Türflügel (dynamisch, pro Bild).                           */
  const Doors = (() => {
    let list = [], obstacles = [];
    const tmp = new THREE.Vector3();
    // Flügel-Geometrie in der Draufsicht: lokale +x-Achse × leafDir, Dicke nach innen (−z lokal)
    function leafAxes(d, ang) {
      const Y = d.parentYaw - d.leafDir * ang;
      const c = Math.cos(Y), sn = Math.sin(Y);
      return { ux: d.leafDir * c, uz: -d.leafDir * sn, vx: sn, vz: c };
    }
    function leafOBB(d, ang) {
      const a = leafAxes(d, ang);
      return { cx: d.hx + a.ux * d.w / 2 - a.vx * d.t / 2, cz: d.hz + a.uz * d.w / 2 - a.vz * d.t / 2, ux: a.ux, uz: a.uz, vx: a.vx, vz: a.vz, eu: d.w / 2 - 0.004, ev: d.t / 2 };
    }
    function tip(d, ang) { const a = leafAxes(d, ang); return [d.hx + a.ux * d.w, d.hz + a.uz * d.w]; }
    function obbHitsAabb(o, b) {
      // SAT in 2D: Achsen x, z, u, v
      const cornersO = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, t]) => [o.cx + o.ux * o.eu * s + o.vx * o.ev * t, o.cz + o.uz * o.eu * s + o.vz * o.ev * t]);
      const cornersB = [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]];
      for (const ax of [[1, 0], [0, 1], [o.ux, o.uz], [o.vx, o.vz]]) {
        const pa = cornersO.map(c => c[0] * ax[0] + c[1] * ax[1]), pb = cornersB.map(c => c[0] * ax[0] + c[1] * ax[1]);
        if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
      }
      return true;
    }
    function obbHitsObb(a, b) {
      const cs = o => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, t]) => [o.cx + o.ux * o.eu * s + o.vx * o.ev * t, o.cz + o.uz * o.eu * s + o.vz * o.ev * t]);
      const A = cs(a), B = cs(b);
      for (const ax of [[a.ux, a.uz], [a.vx, a.vz], [b.ux, b.uz], [b.vx, b.vz]]) {
        const pa = A.map(c => c[0] * ax[0] + c[1] * ax[1]), pb = B.map(c => c[0] * ax[0] + c[1] * ax[1]);
        if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
      }
      return true;
    }
    function collidesStatic(d, ang) {
      const o = leafOBB(d, ang);
      for (const b of obstacles) if (b.owner !== d.rackId && obbHitsAabb(o, b)) return true;
      return false;
    }
    function computeLimits() {
      for (const d of list) {
        let lim = 0;
        for (let deg = 1; deg <= d.specMax; deg += 1) { if (collidesStatic(d, THREE.MathUtils.degToRad(deg))) break; lim = deg; }
        d.max = THREE.MathUtils.degToRad(lim);
        d.limitReason = lim < d.specMax ? 'Kollision' : 'Anschlag';
      }
    }
    return {
      reset() { list = []; obstacles = []; },
      snapshot() { return { list, obstacles }; },
      restore(x) { list = x.list; obstacles = x.obstacles; },
      addObstacle(x0, z0, x1, z1, owner = null, name = '') { obstacles.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), owner, name }); },
      register(pivot, info) {
        pivot.updateWorldMatrix(true, false);
        pivot.getWorldPosition(tmp);
        const pq = pivot.parent.getWorldQuaternion(new THREE.Quaternion());
        const parentYaw = new THREE.Euler().setFromQuaternion(pq, 'YXZ').y;
        const d = { pivot, rackId: info.rackId, side: info.side, w: info.w, t: info.t, hx: tmp.x, hz: tmp.z, parentYaw, leafDir: info.leafDir,
          specMax: info.specMax, max: 0, ang: 0, vel: 0, target: 0, name: info.name, limitReason: '' };
        pivot.userData.door = d; list.push(d); return d;
      },
      tip,
      finalize() { computeLimits(); },
      get list() { return list; },
      setAll(side, open) { for (const d of list) if (side === 'all' || d.side === side) d.target = open ? d.max : 0; },
      toggle(d) { d.target = d.target > 0.01 ? 0 : d.max; },
      anyMoving: () => list.some(d => Math.abs(d.vel) > 1e-3 || Math.abs(d.target - d.ang) > 1e-3),
      step(dt) {
        const k = 34, c = 2 * Math.sqrt(k) * 0.82;
        for (const d of list) {
          if (Math.abs(d.target - d.ang) < 1e-4 && Math.abs(d.vel) < 1e-4) continue;
          const acc = k * (d.target - d.ang) - c * d.vel;
          let vel = d.vel + acc * dt, ang = d.ang + vel * dt;
          if (ang > d.max) { ang = d.max; vel = -vel * 0.18; }
          if (ang < 0) { ang = 0; vel = 0; }
          // dynamische Kollision mit anderen Flügeln
          const o = leafOBB(d, ang);
          let hit = false;
          if (ang > 0.03) for (const e2 of list) { if (e2 === d || e2.ang < 0.03) continue; if (obbHitsObb(o, leafOBB(e2, e2.ang))) { hit = true; break; } }
          if (hit && ang > d.ang) { vel = -vel * 0.12; ang = d.ang; d.target = d.ang; }
          d.vel = vel; d.ang = ang;
          d.pivot.rotation.y = -d.leafDir * ang;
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
    // Schwenkbereiche der Türen als Bodenmarkierung (exakt aus der Türkinematik)
    function swings() {
      for (const d of Doors.list) {
        if (d.max <= 0) continue;
        const n = Math.max(12, Math.round(THREE.MathUtils.radToDeg(d.max) / 3));
        const pts = []; for (let i = 0; i <= n; i++) { const [x, z] = Doors.tip(d, d.max * i / n); pts.push(new THREE.Vector3(x, 0.005, z)); }
        const fan = [new THREE.Vector3(d.hx, 0.004, d.hz), ...pts.map(p => p.clone().setY(0.004))];
        const pos = []; for (let i = 1; i < fan.length - 1; i++) pos.push(fan[0], fan[i], fan[i + 1]);
        const g = new THREE.BufferGeometry().setFromPoints(pos); g.computeVertexNormals();
        const sector = new THREE.Mesh(g, M.swing); sector.renderOrder = 3; sector.userData.noContactShadow = true; swingGroup.add(sector);
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), M.swingLine); l.computeLineDistances(); l.userData.noContactShadow = true; swingGroup.add(l);
        const [ex, ez] = Doors.tip(d, d.max * 0.5);
        const el = document.createElement('div'); el.className = 'dim-tag swing'; el.textContent = `${Math.round(THREE.MathUtils.radToDeg(d.max))}°`;
        const o = new CSS2DObject(el); o.position.set(d.hx + (ex - d.hx) * 0.62, 0.02, d.hz + (ez - d.hz) * 0.62); swingGroup.add(o);
      }
    }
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
  renderer.domElement.addEventListener('wheel', e => {
    if (e.__smooth || !controls.enabled) return;
    const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY;
    if (e.ctrlKey || Math.abs(px) < 50) return;
    e.preventDefault(); e.stopImmediatePropagation();
    wheelQ = { dy: (wheelQ && Math.sign(wheelQ.dy) === Math.sign(px) ? wheelQ.dy : 0) + px, x: e.clientX, y: e.clientY };
    lastInput = performance.now(); invalidate();
  }, { capture: true, passive: false });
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
  renderer.domElement.addEventListener('pointerup', e => {
    const d = down; down = null;
    if (!d || e.button !== 0 || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return;
    const h = pick(e);
    if (h && h.info.kind === 'door') { Doors.toggle(h.obj.userData.door); invalidate(); onPick(h); }
    else if (h && h.info.kind === 'aisleDoor') { const a = h.obj.userData.aisle; a.target = a.target > 0.5 ? 0 : 1; invalidate(); onPick(h); }
    else onPick(h);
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
  const accSamples = () => ({ standard: 4, high: 12, ultra: 32 }[GFX.quality.level] || 12);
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
      fitShadow(); CS.render(); renderLive(!morph); renderLabels();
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
      if (acc === 0) { aoFor(stillComp, camera.position.distanceTo(controls.target)); CS.render(); }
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
  const SHOT_ASPECT = 1.5;   // Bildausschnitt so wählen, dass das Objekt ab 3:2 vollständig sichtbar ist
  const SHOTS = {
    hero: { dir: [0.9, 0.34, 1.3], doors: 'closed', pad: 1.24 },
    front: { dir: [0, 0.06, 1], doors: 'closed', pad: 1.22 },
    side: { dir: [1, 0.1, 0.34], doors: 'closed', pad: 1.22 },
    rear: { dir: [-0.92, 0.42, -1.25], doors: 'closed', pad: 1.24 },
    top: { dir: [0.7, 0.78, 1], doors: 'closed', upper: 0.58, pad: 1.14 },
    open: { dir: [0.52, 0.24, 1], doors: 'front', rack: true, pad: 1.16 },
    rearOpen: { dir: [-0.5, 0.2, -1], doors: 'rear', rack: true, pad: 1.16 },
    handle: { dir: [-0.62, 0.1, 1], doors: 'closed', detail: 'handle', r: 0.2 },
    perf: { dir: [0.75, 0.22, 1], doors: 'closed', detail: 'perf', r: 0.13 },
    macro: { dir: [0.5, 0.16, 1], doors: 'front', detail: 'mount', r: 0.07 },
    base: { dir: [0.75, 0.2, 1], doors: 'closed', detail: 'base', r: 0.24 },
    door: { dir: [0.5, 0.12, 1], doors: 'closed', detail: 'door', r: 0.42 },
    rearDoor: { dir: [-0.5, 0.12, -1], doors: 'closed', detail: 'rearDoor', r: 0.42 },
  };
  function frontDoor() { const id = r0 && r0.userData.rackId; return Doors.list.find(d => d.rackId === id && d.side === 'front') || null; }
  // Ankerpunkte am ersten Schrank (für Detailansichten und Hotspots)
  function anchorPoint(kind) {
    if (!r0Box) return null;
    const b = r0Box, c = b.getCenter(new THREE.Vector3()), h = b.max.y - b.min.y;
    if (kind === 'handle') {
      const d = frontDoor(); if (!d) return new THREE.Vector3(b.min.x + 0.06, b.min.y + h * 0.5, b.max.z);
      const [tx, tz] = Doors.tip(d, 0), f = Math.max(0, 1 - 0.05 / d.w);
      return new THREE.Vector3(d.hx + (tx - d.hx) * f, b.min.y + h * 0.5, Math.max(d.hz, tz) + 0.01);
    }
    if (kind === 'perf') {
      // Türfläche in Griffhöhe, zur Scharnierseite versetzt (Lochung mit Durchblick ins Innere)
      const d = frontDoor(); if (!d) return new THREE.Vector3(c.x, b.min.y + h * 0.62, b.max.z);
      const [tx, tz] = Doors.tip(d, 0);
      return new THREE.Vector3(d.hx + (tx - d.hx) * 0.45, b.min.y + h * 0.66, Math.max(d.hz, tz) + 0.004);
    }
    if (kind === 'door') return new THREE.Vector3(c.x, b.min.y + h * 0.6, b.max.z);
    if (kind === 'rearDoor') return new THREE.Vector3(c.x, b.min.y + h * 0.6, b.min.z);
    if (kind === 'base') return new THREE.Vector3(b.max.x - 0.16, b.min.y + 0.16, b.max.z - 0.06);   // Ecke mit Sockel/Rollen und etwas Türfläche
    if (kind === 'mount') {
      // obere Befestigungsschraube (ISO 7380 TX30) eines Geräts etwa in Schrankmitte an der linken 19"-Schiene;
      // bevorzugt Geräte ohne Frontverkabelung, Lage aus HE-Raster statt Hüllkörper (Kabel ragen heraus)
      const st = typeof App !== 'undefined' && App.state, zPlane = r0.position.z + (r0.userData.D || 1) / 2 - ((st && st.frontSpace) || 112) / 1000;
      const xOff = Math.abs((r0.userData.W || 0.6) - 0.7) < 0.01 ? 0.04 : 0, mid = b.min.y + h * 0.5;
      let best = null, bestScore = Infinity;
      root.traverse(o => {
        const p = o.userData.pick; if (!p || p.kind !== 'device' || !o.userData.proxy || !DEVICES[p.type]) return;
        const D = DEVICES[p.type], bb = new THREE.Box3().setFromObject(o.userData.proxy);
        if (Math.abs((bb.min.x + bb.max.x) / 2 - r0.position.x) > 0.35 || bb.max.z < r0.position.z) return;
        const top = bb.min.y + D.u * 0.04445, score = Math.abs(top - mid) + (['compute', 'storage', 'power'].includes(D.cat) ? 0 : 0.5);
        if (score < bestScore) { bestScore = score; best = top; }
      });
      return new THREE.Vector3(r0.position.x + xOff - 0.2325, best != null ? best - 0.00635 : mid, zPlane + 0.004);
    }
    return c;
  }
  // Mit Gangeinhausung liegen die Fronttüren im geschlossenen Gang – Detailansichten dann von der Rückseite (gespiegelt)
  const MIRROR = { handle: 1, perf: 1, macro: 1, base: 1 };
  const mirrored = id => !!MIRROR[id] && typeof App !== 'undefined' && App.state && App.state.containment && App.state.containment !== 'none';
  function shotDoors(id) { const d = SHOTS[id] && SHOTS[id].doors; if (!mirrored(id)) return d; return d === 'front' ? 'rear' : d === 'rear' ? 'front' : d; }
  function shotPose(id, aspect = camera.aspect) {
    const sh = SHOTS[id]; if (!sh || !baseBox || baseBox.isEmpty()) return null;
    if (mirrored(id) && r0Box) {
      const p = anchorPoint(sh.detail); if (!p) return null;
      const c0 = r0Box.getCenter(new THREE.Vector3()); p.x = 2 * c0.x - p.x; p.z = 2 * c0.z - p.z;
      const box = new THREE.Box3().setFromCenterAndSize(p, new THREE.Vector3(sh.r * 2, sh.r * 2, sh.r * 2));
      return poseForBox(box, [-sh.dir[0], sh.dir[1], -sh.dir[2]], 1, Math.min(SHOT_ASPECT, aspect));
    }
    let box = sh.rack && r0Box ? r0Box.clone() : baseBox.clone(), pad = sh.pad || 1.06;
    if (sh.detail) { const p = anchorPoint(sh.detail); if (!p) return null; box = new THREE.Box3().setFromCenterAndSize(p, new THREE.Vector3(sh.r * 2, sh.r * 2, sh.r * 2)); pad = 1; }
    // NT Box Slimline: Glastür sitzt seitlich – Innenraum von links vorne zeigen
    if (id === 'open' && typeof App !== 'undefined' && App.state && App.state.series === 'nt' && App.state.ntVariant === 'slim') return poseForBox(box, [-1, 0.22, 0.62], pad, Math.min(SHOT_ASPECT, aspect));
    else if (sh.upper) { const hh = box.max.y - box.min.y; box.min.y = box.max.y - hh * sh.upper; }   // Dach: oberer Teil des Schranks
    else { const hh = box.max.y - box.min.y; box.max.y += hh * 0.02; box.min.y -= hh * 0.08; }   // unten Platz für die Werkzeugleiste
    return poseForBox(box, sh.dir, pad, Math.min(SHOT_ASPECT, aspect));
  }
  // Türen einer Ansicht: sofort (für Standbild/Übergabe) oder gedämpft animiert
  function setDoors(mode, instant, silent = false) {
    for (const d of Doors.list) {
      const open = mode === 'all' || mode === d.side;
      d.target = open ? d.max : 0;
      if (instant) { d.ang = d.target; d.vel = 0; d.pivot.rotation.y = -d.leafDir * d.ang; }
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
      const sd = shotDoors(id), doorsChange = sd && Doors.list.some(d => Math.abs(d.ang - ((sd === 'all' || sd === d.side) ? d.max : 0)) > 1e-3);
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
        if (doorsChange) { Doors.list.forEach((d, k) => { if (!prev.doors[k]) return; [d.ang, d.target, d.vel] = prev.doors[k]; d.pivot.rotation.y = -d.leafDir * d.ang; }); renderer.shadowMap.needsUpdate = true; CS.mark(); }
        camera.position.copy(prev.pos); controls.target.copy(prev.tgt); camera.aspect = prev.aspect; camera.near = prev.near; controls.update(); camera.updateProjectionMatrix(); fitShadow();
      }
    }
    if (ep !== ctxEpoch || glLost()) { out.dispose(); return null; }
    const cv = targetToCanvas(out, w, h); out.dispose();
    return ep === ctxEpoch && !glLost() ? cv : null;
  }
  // Hotspot-Anker: Punkt, Flächennormale, Bezug
  function anchors() {
    if (!r0Box || !baseBox) return [];
    const b = r0Box, c = b.getCenter(new THREE.Vector3()), h = b.max.y - b.min.y, V = (x, y, z) => new THREE.Vector3(x, y, z);
    const out = [
      { id: 'doors', p: V(c.x, b.min.y + h * 0.66, b.max.z), n: V(0, 0, 1) },
      { id: 'lock', p: anchorPoint('handle'), n: V(0, 0, 1) },
      { id: 'roof', p: V(c.x, b.max.y, c.z), n: V(0, 1, 0) },
      { id: 'base', p: V(c.x, b.min.y + 0.045, b.max.z), n: V(0, 0, 1) },
      { id: 'sides', p: V(baseBox.max.x, b.min.y + h * 0.55, c.z), n: V(1, 0, 0) },
      { id: 'power', p: V(c.x, b.min.y + h * 0.55, b.min.z), n: V(0, 0, -1) },
      { id: 'fit', p: V(c.x, b.min.y + h * 0.42, b.max.z - 0.12), n: V(0, 0, 1) },
    ];
    const cool = (root.children[0] && root.children[0].userData.coolers) || [];
    if (cool.length) { const cb = new THREE.Box3().setFromObject(cool[0]); out.push({ id: 'climate', p: V(cb.getCenter(new THREE.Vector3()).x, cb.min.y + (cb.max.y - cb.min.y) * 0.6, cb.max.z), n: V(0, 0, 1) }); }
    return out;
  }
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
      rebuildEnv(); scene.environment = envName === 'dc' ? ENV.dc : ENV.studio;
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
    spinners.length = 0; aisleDoors.length = 0; root.traverse(o => { if (o.userData.spin) spinners.push(o); if (o.userData.aisle && typeof o.userData.aisle === "object") aisleDoors.push(o); });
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
    const dc = envName === 'dc', room = envName === 'room';
    scene.environment = dc ? ENV.dc : ENV.studio;
    scene.background = BG[envName].clone();
    scene.environmentIntensity = dc ? 0.7 : room ? 0.85 : 1.0;
    hemi.intensity = dc ? 0.12 : room ? 0.32 : 0.35; key.intensity = dc ? 1.1 : room ? 1.7 : 1.9; rim.intensity = dc ? 1.0 : 0.6; rim.color.set(dc ? '#4f7bff' : '#e8efff');
    floorShadow.visible = true; floorShadow.material.opacity = dc ? 0.34 : room ? 0.2 : 0.16;
    Scenery.set(envName);
    bloom.strength = bloomLive.strength = dc ? 0.9 : 0.35; bloomLive.enabled = dc;   // Studio: Glanzlichter nur im Standbild, Live ohne Zusatzlast
    host.classList.toggle('env-dc', dc);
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
    shots: SHOTS, shotPose, shotDoors, applyShot, renderShot, anchors, project, setDoors,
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
    onPick(fn) { onPick = fn; }, onHover(fn) { onHover = fn; },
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
    onContext(fn) { ctxFns.push(fn); }, get contextLost() { return glLost(); }, get contextEpoch() { return ctxEpoch; }, get exporting() { return exporting; },
    get idleMs() { return performance.now() - lastInput; },
    ready() { document.getElementById('stageLoader')?.classList.add('hide'); },
  };
})();
