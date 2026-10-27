/* =====================================================================
   Teil 2 – 3D-Szene (Three.js)
   ===================================================================== */
const mm = v => v / 1000;

const Scene3D = (() => {
  const host = document.getElementById('viewport');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  host.prepend(renderer.domElement);
  renderer.domElement.setAttribute('tabindex', '0');
  renderer.domElement.setAttribute('aria-label', '3D-Modell des konfigurierten Schranks');

  const labelRenderer = new CSS2DRenderer({ element: document.getElementById('labels') });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 120);
  camera.position.set(3.2, 2.2, 4.4);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.6;
  controls.maxDistance = 28;
  controls.maxPolarAngle = Math.PI * 0.497;
  controls.target.set(0, 1, 0);
  controls.autoRotateSpeed = 0.6;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8b909a, 0.55);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(3.5, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xe4ebff, 0.55);
  fill.position.set(-5, 3, -3);
  scene.add(fill);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  /* ---------- Textur- & Material-Caches ---------- */
  const texCache = new Map(), matCache = new Map(), geoCache = new Map();
  function makeTex(w, h, draw, { srgb = true, repeat = false } = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); draw(x, w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const tex = (k, fn) => texCache.get(k) || (texCache.set(k, fn()), texCache.get(k));
  const mat = (k, fn) => matCache.get(k) || (matCache.set(k, fn()), matCache.get(k));
  function box(w, h, d) {
    const k = `b${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
    return geoCache.get(k);
  }
  function rbox(w, h, d, r) {
    const k = `r${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${r}`;
    if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 2, r));
    return geoCache.get(k);
  }
  function plane(w, h, su = 1, sv = 1) {
    const k = `p${w.toFixed(4)}|${h.toFixed(4)}|${su.toFixed(3)}|${sv.toFixed(3)}`;
    if (!geoCache.has(k)) {
      const g = new THREE.PlaneGeometry(w, h);
      if (su !== 1 || sv !== 1) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); }
      geoCache.set(k, g);
    }
    return geoCache.get(k);
  }
  function cyl(rt, rb, h, seg = 24) {
    const k = `c${rt}|${rb}|${h.toFixed(4)}|${seg}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
    return geoCache.get(k);
  }

  // Materialien
  const bodyMat = c => mat('body' + c, () => new THREE.MeshPhysicalMaterial({
    color: COLORS[c].hex, roughness: c === '9005' ? 0.48 : 0.58, metalness: 0.08, clearcoat: 0.22, clearcoatRoughness: 0.55 }));
  const M = {
    zinc: new THREE.MeshStandardMaterial({ color: '#AEB4BA', metalness: 0.85, roughness: 0.36 }),
    zincDark: new THREE.MeshStandardMaterial({ color: '#8C939B', metalness: 0.8, roughness: 0.42 }),
    plastic: new THREE.MeshStandardMaterial({ color: '#1B1D21', roughness: 0.62, metalness: 0.05 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.9 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#E9EBED', metalness: 1, roughness: 0.18 }),
    devBody: new THREE.MeshStandardMaterial({ color: '#2B2E33', metalness: 0.55, roughness: 0.42 }),
    devEdge: new THREE.MeshStandardMaterial({ color: '#1C1E22', metalness: 0.4, roughness: 0.5 }),
    brush: new THREE.MeshStandardMaterial({ color: '#0E0F11', roughness: 0.95 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#C4D2DA', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.2,
      envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }),
    alu: new THREE.MeshStandardMaterial({ color: '#C9CED4', metalness: 0.9, roughness: 0.3 }),
    pipeBlue: new THREE.MeshStandardMaterial({ color: '#2F6FEB', metalness: 0.35, roughness: 0.35 }),
    pipeRed: new THREE.MeshStandardMaterial({ color: '#E5484D', metalness: 0.35, roughness: 0.35 }),
    hose: new THREE.MeshStandardMaterial({ color: '#15171A', roughness: 0.75 }),
    wall: new THREE.MeshStandardMaterial({ color: '#DEDBD4', roughness: 0.95 }),
    screen: new THREE.MeshBasicMaterial({ color: '#7FE3FF', toneMapped: false }),
    labelA: new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.5 }),
    labelB: new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.5 }),
    select: new THREE.LineBasicMaterial({ color: '#3D6BFF', transparent: true, opacity: 0.95, depthTest: false }),
    dim: new THREE.LineBasicMaterial({ color: '#2453FF', transparent: true, opacity: 0.9, depthTest: false }),
  };

  // LED-Materialien (animiert)
  const LED_COLORS = { g: '#35F07A', a: '#FFB020', b: '#3FA9FF', r: '#FF4050', w: '#DDF4FF' };
  const leds = [];
  const ledMats = {};
  for (const k in LED_COLORS) {
    ledMats[k] = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.MeshBasicMaterial({ color: LED_COLORS[k], toneMapped: false });
      const entry = { m, base: new THREE.Color(LED_COLORS[k]), speed: 2 + Math.random() * 9, phase: Math.random() * 10, steady: k === 'b' || (k === 'g' && i < 3), duty: 0.35 + Math.random() * 0.5 };
      leds.push(entry); ledMats[k].push(m);
    }
  }
  const ledGeo = new THREE.PlaneGeometry(0.0032, 0.0022);
  const CABLE_COLORS = ['#2F80ED', '#2F80ED', '#F2C94C', '#27AE60'];
  const randLed = k => ledMats[k][(Math.random() * ledMats[k].length) | 0];

  /* ---------- Prozedurale Texturen ---------- */
  // Sechskant-Lochbild im Dreiecksgitter: Teilung 64 px horizontal, Reihenabstand 64·√3/2 ≈ 55,4 px
  const perfAlpha = () => tex('perf', () => { const t = makeTex(128, 222, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.filter = 'blur(1.5px)';
    x.fillStyle = '#000';
    const s = 57.6, R = s / Math.sqrt(3);
    const pts = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) pts.push([c * 64 + (r % 2 ? 32 : 0), r * 55.5]);
    for (const [cx, cy] of pts) for (const dx of [-128, 0, 128]) for (const dy of [-222, 0, 222]) {
      x.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + i * Math.PI / 3; const px = cx + dx + R * Math.cos(a), py = cy + dy + R * Math.sin(a); i ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.closePath(); x.fill();
    }
  }, { srgb: false, repeat: true }); t.anisotropy = 2; return t; });
  const PERF_TILE = [mm(14.8), mm(25.6)];
  const perfMat = c => mat("perf" + c, () => {
    const b = bodyMat(c);
    return new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.5, metalness: 0.12, alphaMap: perfAlpha(), transparent: true, side: THREE.DoubleSide, depthWrite: false });
  });

  const railTileTex = () => tex('rail', () => makeTex(52, 89, (x, w, h) => {
    x.fillStyle = '#B9BFC5'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#23262A';
    for (const y of [12.7, 44.45, 76.2]) x.fillRect(26 - 9.5, y - 9.5, 19, 19);
  }, { repeat: true }));
  const railNumTex = (he, left) => tex(`railn${he}${left}`, () => makeTex(52, he * 89, (x, w, h) => {
    x.fillStyle = '#B9BFC5'; x.fillRect(0, 0, w, h);
    const holeX = left ? 37 : 15, numX = left ? 14 : 38;
    for (let u = 0; u < he; u++) {
      const y0 = h - (u + 1) * 89;
      x.fillStyle = '#23262A';
      for (const y of [12.7, 44.45, 76.2]) x.fillRect(holeX - 9.5, y0 + y - 9.5, 19, 19);
      x.fillStyle = '#4B525B'; x.font = '600 19px JetBrains Mono, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(u + 1), numX, y0 + 45);
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, y0, w, 1.5);
    }
  }));
  const plinthVentTex = c => tex('pv' + c, () => makeTex(256, 64, (x, w, h) => {
    x.fillStyle = COLORS[c].hex; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.78)';
    for (let i = 0; i < 16; i++) { const px = 10 + i * 15; x.beginPath(); x.roundRect(px, 16, 8, 32, 4); x.fill(); }
  }, { repeat: true }));
  const pduTex = kind => tex('pdu' + kind, () => makeTex(110, 200, (x, w, h) => {
    x.fillStyle = '#17191C'; x.fillRect(0, 0, w, h);
    const schuko = kind === 'schuko';
    for (let i = 0; i < (schuko ? 2 : 6); i++) {
      const cy = schuko ? 50 + i * 100 : 17 + i * 33;
      if (schuko) {
        x.fillStyle = '#2A2D32'; x.beginPath(); x.arc(55, cy, 34, 0, 7); x.fill();
        x.fillStyle = '#0A0B0C'; x.beginPath(); x.arc(40, cy, 6, 0, 7); x.arc(70, cy, 6, 0, 7); x.fill();
      } else {
        x.fillStyle = '#26292E'; x.beginPath(); x.roundRect(28, cy - 12, 54, 24, 6); x.fill();
        x.fillStyle = '#060708'; x.fillRect(38, cy - 5, 6, 10); x.fillRect(52, cy - 5, 6, 10); x.fillRect(66, cy - 5, 6, 10);
      }
    }
  }, { repeat: true }));
  const grilleTex = () => tex('grille', () => makeTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = '#fff'; x.lineWidth = 5;
    for (let r = 30; r <= 124; r += 18) { x.beginPath(); x.arc(128, 128, r, 0, Math.PI * 2); x.stroke(); }
    x.lineWidth = 6;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(128 - Math.cos(a) * 124, 128 - Math.sin(a) * 124); x.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124); x.stroke(); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 22, 0, 7); x.fill();
  }, { srgb: false }));
  const grilleMat = () => mat('grille', () => new THREE.MeshStandardMaterial({ color: '#2A2C30', metalness: 0.6, roughness: 0.4, alphaMap: grilleTex(), alphaTest: 0.5, side: THREE.DoubleSide }));
  const floorTex = () => tex('floor', () => makeTex(256, 256, (x, w, h) => {
    x.fillStyle = '#1A2130'; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.03)'); g.addColorStop(1, 'rgba(0,0,0,.05)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#0B0F16'; x.lineWidth = 6; x.strokeRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 2; x.strokeRect(5, 5, w - 10, h - 10);
  }, { repeat: true }));
  const aoTex = () => tex('ao', () => makeTex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.55, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }));
  const plateTex = (text, dark) => tex('plate' + text + dark, () => makeTex(256, 64, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, dark ? '#3A3D42' : '#EEF0F2'); g.addColorStop(1, dark ? '#24262A' : '#C9CDD2');
    x.fillStyle = g; x.beginPath(); x.roundRect(0, 0, w, h, 10); x.fill();
    x.fillStyle = dark ? '#E9ECF0' : '#1E2227'; x.font = '700 34px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + 2);
  }));
  const signTex = (text, color) => tex('sign' + text, () => makeTex(512, 96, (x, w, h) => {
    x.fillStyle = color; x.beginPath(); x.roundRect(0, 0, w, h, 14); x.fill();
    x.fillStyle = '#fff'; x.font = '700 44px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + 2);
  }));

  /* ---------- Frontblenden der Geräte ---------- */
  const PX = 2; // px pro mm
  function faceTex(type, rackColor) {
    const D = DEVICES[type];
    const key = type === 'blank' ? 'face-blank' + rackColor : 'face-' + type;
    return tex(key, () => makeTex(Math.round(482.6 * PX), Math.round(D.u * HE_MM * PX), (x, w, h) => drawFace(x, w, h, type, rackColor)));
  }
  function rr(x, px, py, w, h, r, fill) { x.beginPath(); x.roundRect(px, py, w, h, r); x.fillStyle = fill; x.fill(); }
  function vents(x, x0, y0, w, h, step = 7) {
    x.fillStyle = 'rgba(0,0,0,.55)';
    for (let yy = y0; yy < y0 + h; yy += step) for (let xx = x0 + ((yy / step) % 2 ? step / 2 : 0); xx < x0 + w; xx += step) { x.beginPath(); x.arc(xx, yy, step * 0.3, 0, 7); x.fill(); }
  }
  function rj45(x, px, py, s = 1) {
    rr(x, px, py, 22 * s, 18 * s, 2, '#0B0C0E');
    x.fillStyle = '#2E3238'; x.fillRect(px + 5 * s, py + 3 * s, 12 * s, 3 * s);
    x.fillStyle = '#B08D3A'; for (let i = 0; i < 4; i++) x.fillRect(px + 5 * s + i * 3.2 * s, py + 4 * s, 1.4 * s, 2 * s);
  }
  function drawFace(x, w, h, type, rackColor) {
    const earW = 34;
    const g = x.createLinearGradient(0, 0, 0, h);
    const dark = type !== 'blank';
    if (type === 'blank') {
      const base = rackColor === '7035' ? ['#CDD0CC', '#B9BCB8'] : ['#26282C', '#1A1B1E'];
      g.addColorStop(0, base[0]); g.addColorStop(1, base[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = rackColor === '7035' ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.04)';
      for (let yy = 10; yy < h - 6; yy += 10) x.fillRect(60, yy, w - 120, 2);
      screws(x, w, h, rackColor === '7035' ? '#8E9296' : '#44474C');
      return;
    }
    g.addColorStop(0, '#2B2E33'); g.addColorStop(0.5, '#222428'); g.addColorStop(1, '#1B1D20');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // Ohren
    x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, 0, earW, h); x.fillRect(w - earW, 0, earW, h);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(earW, 0, 2, h); x.fillRect(w - earW - 2, 0, 2, h);
    screws(x, w, h, '#50545A');
    const cx0 = earW + 14, cw = w - 2 * earW - 28;
    switch (type) {
      case 'server1': {
        vents(x, cx0, 14, 110, h - 24, 8);
        for (let i = 0; i < 10; i++) { const bx = cx0 + 130 + i * 52; rr(x, bx, 12, 46, h - 24, 3, '#16181B'); rr(x, bx + 3, 15, 40, 10, 2, '#33373D'); x.fillStyle = '#5C636B'; x.fillRect(bx + 36, h - 22, 5, 4); }
        rr(x, cx0 + cw - 100, 18, 90, h - 36, 4, '#15171A');
        x.fillStyle = '#9AA3AD'; x.font = '600 11px Inter'; x.fillText('SRV-1U', cx0 + cw - 88, h / 2 + 4);
        break;
      }
      case 'server2': {
        for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const bx = cx0 + 20 + i * 50, by = 12 + r * (h / 2 - 6); rr(x, bx, by, 44, h / 2 - 16, 3, '#16181B'); rr(x, bx + 3, by + 3, 38, 8, 2, '#353940'); }
        vents(x, cx0 + 640, 14, 150, h - 28, 8);
        rr(x, cx0 + cw - 70, 20, 60, h - 40, 4, '#15171A');
        break;
      }
      case 'gpu4': {
        vents(x, cx0 + 10, 16, cw - 200, h - 120, 9);
        for (let i = 0; i < 8; i++) { const bx = cx0 + 10 + i * 64; rr(x, bx, h - 90, 58, 74, 4, '#15171A'); rr(x, bx + 4, h - 86, 50, 12, 2, '#383C43'); }
        rr(x, cx0 + cw - 170, 16, 160, h - 32, 6, '#131518');
        x.fillStyle = '#76E0A6'; x.fillRect(cx0 + cw - 160, 30, 100, 4);
        x.fillStyle = '#A3ACB6'; x.font = '700 16px Inter'; x.fillText('GPU · 8×', cx0 + cw - 156, 70);
        break;
      }
      case 'storage2': case 'storage4': {
        const rows = type === 'storage2' ? 3 : 6, cols = 4;
        const bw = (cw - 60) / cols, bh = (h - 20) / rows;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const bx = cx0 + c * bw, by = 10 + r * bh;
          rr(x, bx + 3, by + 3, bw - 6, bh - 6, 4, '#16181B');
          x.fillStyle = 'rgba(0,0,0,.5)'; for (let k = 0; k < 14; k++) x.fillRect(bx + 16 + k * 12, by + 10, 5, bh - 20);
          rr(x, bx + bw - 34, by + bh / 2 - 6, 22, 12, 3, '#3A3F46');
        }
        rr(x, cx0 + cw - 50, 14, 44, h - 28, 4, '#121417');
        break;
      }
      case 'switch48': case 'core': {
        const rows = type === 'core' ? 4 : 2;
        const groups = 4, per = 6;
        rr(x, cx0, 10, 80, h - 20, 4, '#18191C');
        x.fillStyle = '#8B949E'; x.font = '600 10px Inter'; x.fillText(type === 'core' ? 'CORE' : 'SW-48', cx0 + 12, 24);
        rj45(x, cx0 + 12, h - 32, 0.9);
        for (let gr = 0; gr < groups; gr++) for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) {
          const px = cx0 + 100 + gr * 150 + i * 24, py = 10 + r * ((h - 20) / rows) + ((h - 20) / rows - 18) / 2;
          if (type === 'core') { rr(x, px, py, 20, 12, 1.5, '#0A0B0C'); x.fillStyle = '#6C7580'; x.fillRect(px + 2, py + 2, 16, 2); }
          else rj45(x, px, py);
        }
        for (let i = 0; i < 4; i++) { const px = cx0 + cw - 130 + i * 30; rr(x, px, h / 2 - 9, 26, 18, 2, '#0A0B0C'); x.fillStyle = '#7B8490'; x.fillRect(px + 4, h / 2 - 3, 18, 6); }
        break;
      }
      case 'firewall': {
        rr(x, cx0, 10, 150, h - 20, 4, '#16181B');
        x.fillStyle = '#62D6FF'; x.fillRect(cx0 + 10, 20, 70, h - 40);
        for (let i = 0; i < 8; i++) rj45(x, cx0 + 200 + i * 28, h / 2 - 9);
        for (let i = 0; i < 2; i++) { const px = cx0 + 460 + i * 34; rr(x, px, h / 2 - 9, 28, 18, 2, '#0A0B0C'); }
        vents(x, cx0 + 560, 14, 280, h - 28, 8);
        break;
      }
      case 'patch24': {
        for (let gr = 0; gr < 2; gr++) for (let i = 0; i < 12; i++) {
          const px = cx0 + 60 + gr * 430 + i * 32;
          x.fillStyle = '#EEF1F4'; x.font = '600 9px JetBrains Mono'; x.textAlign = 'center'; x.fillText(String(gr * 12 + i + 1), px + 12, 16);
          rr(x, px, 24, 24, 26, 3, '#0B0C0E'); x.fillStyle = '#2E3238'; x.fillRect(px + 5, 28, 14, 4);
        }
        x.textAlign = 'left';
        rr(x, cx0 + 6, 14, 40, h - 28, 3, '#E9ECEF'); rr(x, w - earW - 60, 14, 40, h - 28, 3, '#E9ECEF');
        break;
      }
      case 'fiber': {
        for (let i = 0; i < 12; i++) { const px = cx0 + 90 + i * 58; rr(x, px, 20, 48, 30, 4, '#1F6FEB'); x.fillStyle = '#0B1B33'; x.fillRect(px + 8, 28, 12, 14); x.fillRect(px + 28, 28, 12, 14); }
        rr(x, cx0 + 6, 14, 60, h - 28, 3, '#E9ECEF');
        break;
      }
      case 'kvm': {
        rr(x, cx0 + 200, h / 2 - 9, cw - 400, 18, 9, '#3A3E44');
        x.fillStyle = '#A7AFB9'; x.font = '600 11px Inter'; x.fillText('KVM 17"', cx0 + 20, h / 2 + 4);
        break;
      }
      case 'cable': {
        for (let i = 0; i < 5; i++) { const px = cx0 + 40 + i * 170; rr(x, px, 12, 120, h - 24, 12, '#090A0B'); x.strokeStyle = '#3B3F45'; x.lineWidth = 3; x.beginPath(); x.roundRect(px, 12, 120, h - 24, 12); x.stroke(); }
        break;
      }
      case 'ups2': case 'ups3': {
        vents(x, cx0 + 10, 14, 250, h - 28, 9);
        rr(x, cx0 + 300, 20, 220, Math.min(80, h - 40), 6, '#101214');
        x.fillStyle = '#3FE0B0'; x.fillRect(cx0 + 312, 30, 196, Math.min(56, h - 60));
        x.fillStyle = '#0E3B2E'; x.font = '700 18px JetBrains Mono'; x.fillText('230V  62%', cx0 + 330, 30 + Math.min(56, h - 60) / 2 + 6);
        for (let i = 0; i < 4; i++) rr(x, cx0 + 540 + i * 40, 30, 30, 30, 15, '#34383E');
        vents(x, cx0 + cw - 250, 14, 240, h - 28, 9);
        break;
      }
      case 'pdu19': {
        for (let i = 0; i < 8; i++) { const px = cx0 + 40 + i * 92; x.fillStyle = '#2B2E33'; x.beginPath(); x.arc(px + 40, h / 2, 34, 0, 7); x.fill(); x.fillStyle = '#090A0B'; x.beginPath(); x.arc(px + 28, h / 2, 6, 0, 7); x.arc(px + 52, h / 2, 6, 0, 7); x.fill(); }
        rr(x, cx0 + cw - 70, h / 2 - 16, 44, 32, 5, '#C0262D');
        break;
      }
      case 'rms': {
        rr(x, cx0 + 20, 14, 180, h - 28, 4, '#0F1113');
        x.fillStyle = '#8BE1FF'; x.fillRect(cx0 + 28, 22, 164, h - 44);
        x.fillStyle = '#0B2A38'; x.font = '700 15px JetBrains Mono'; x.fillText('23.4°C 41%', cx0 + 38, h / 2 + 5);
        for (let i = 0; i < 8; i++) rj45(x, cx0 + 260 + i * 28, h / 2 - 9);
        x.fillStyle = '#A0A9B3'; x.font = '600 11px Inter'; x.fillText('RMS', cx0 + cw - 70, h / 2 + 4);
        break;
      }
      case 'fire': {
        x.fillStyle = '#B71C24'; x.fillRect(cx0, 10, 16, h - 20);
        vents(x, cx0 + 40, 16, 280, h - 32, 8);
        rr(x, cx0 + 360, 22, 280, 34, 4, '#0F1113');
        x.fillStyle = '#F2F4F6'; x.font = '700 15px Inter'; x.fillText('BRANDFRÜHERKENNUNG', cx0 + 372, 45);
        x.fillStyle = '#9199A3'; x.font = '600 11px Inter'; x.fillText('Löschsystem · aktiv', cx0 + 372, 76);
        break;
      }
      case 'shelf': case 'shelfPull': {
        vents(x, cx0 + 40, 10, cw - 80, h - 20, 10);
        if (type === 'shelfPull') rr(x, cx0 + cw / 2 - 80, h / 2 - 7, 160, 14, 7, '#5A6068');
        break;
      }
    }
  }
  function screws(x, w, h, col) {
    const u = Math.round(h / (HE_MM * PX));
    x.fillStyle = col;
    for (let i = 0; i < u; i++) { const cy = h - (i + 0.5) * HE_MM * PX; for (const cx of [17, w - 17]) { x.beginPath(); x.arc(cx, cy, 6, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(cx - 4, cy - 1, 8, 2); x.fillStyle = col; } }
  }
  const LED_LAYOUT = {
    server1: [[190, 'g'], [200, 'b'], [-160, 'a'], [-110, 'g'], [-58, 'g'], [-6, 'g'], [46, 'g']],
    server2: [[200, 'b'], [206, 'g'], [-200, 'g'], [-150, 'a'], [-100, 'g'], [-50, 'g']],
    gpu4: [[160, 'g'], [170, 'b'], [180, 'a']],
    storage2: [[196, 'b'], [-150, 'g'], [-40, 'g'], [70, 'a']],
    storage4: [[196, 'b'], [-150, 'g'], [-40, 'g'], [70, 'g']],
    switch48: [[-190, 'g'], [-170, 'a'], [-110, 'g'], [-86, 'g'], [-62, 'g'], [-38, 'g'], [-14, 'a'], [40, 'g'], [64, 'g'], [88, 'g'], [112, 'g'], [136, 'g'], [180, 'b']],
    core: [[-190, 'g'], [-170, 'b'], [-100, 'g'], [-60, 'g'], [-20, 'a'], [20, 'g'], [60, 'g'], [100, 'g'], [140, 'g'], [180, 'g']],
    firewall: [[-100, 'g'], [-90, 'r'], [-40, 'g'], [-10, 'g'], [20, 'a']],
    ups2: [[40, 'g'], [60, 'a']], ups3: [[40, 'g'], [60, 'a']],
    rms: [[-40, 'g'], [-30, 'b'], [180, 'g']],
    fire: [[-210, 'g'], [-200, 'g'], [-190, 'r']],
    pdu19: [[200, 'r']],
    kvm: [[-160, 'b']],
  };

  /* ---------- Bauteile ---------- */
  function mesh(geo, material, { cast = false, receive = false } = {}) {
    const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; return m;
  }

  function buildDevice(d, ctx) {
    const D = DEVICES[d.type];
    const h = mm(D.u * HE_MM - 1.2);
    const g = new THREE.Group();
    g.userData.deviceId = d.id;
    const y = ctx.yU(d.u) + mm(D.u * HE_MM) / 2;
    g.position.set(0, y, ctx.zf);
    const depth = (d.type === 'shelf' || d.type === 'shelfPull') ? ctx.usable - mm(25) : Math.min(mm(D.d), ctx.usable);
    const faceM = mat('fm' + d.type + (d.type === 'blank' ? ctx.color : ''), () => {
      const t = faceTex(d.type, ctx.color);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.3 });
    });
    const edgeM = d.type === 'blank' ? bodyMat(ctx.color) : M.devEdge;
    if (d.type === 'shelf' || d.type === 'shelfPull') {
      const tray = mesh(box(mm(446), mm(3), depth), M.zinc);
      tray.position.set(0, -h / 2 + mm(3), -depth / 2);
      const lip = mesh(box(mm(482.6), h, mm(2)), [edgeM, edgeM, edgeM, edgeM, faceM, edgeM]);
      lip.position.z = mm(1);
      const sideL = mesh(box(mm(2), mm(30), depth), M.zinc); sideL.position.set(-mm(222), -h / 2 + mm(16), -depth / 2);
      const sideR = sideL.clone(); sideR.position.x = mm(222);
      g.add(tray, lip, sideL, sideR);
    } else {
      const face = mesh(box(mm(482.6), h, mm(3)), [edgeM, edgeM, edgeM, edgeM, faceM, edgeM]);
      face.position.z = mm(1.5);
      g.add(face);
      if (d.type !== 'blank') {
        const body = mesh(box(mm(438), h - mm(1), depth), M.devBody);
        body.position.z = -depth / 2;
        g.add(body);
      }
      const layout = LED_LAYOUT[d.type];
      if (layout && ctx.detail) {
        for (const [lx, c] of layout) {
          const l = new THREE.Mesh(ledGeo, randLed(c));
          l.position.set(mm(lx), (d.type === 'switch48' || d.type === 'core') ? h / 2 - mm(4) : (D.u > 1 ? h / 2 - mm(6) : mm(9) - h / 2 + mm(10)), mm(3.2));
          g.add(l);
        }
      }
    }
    g.traverse(o => { if (o.isMesh) o.userData.deviceId = d.id; });
    return g;
  }

  // Tür (in "Türraum": Außenseite +z, Scharnier bei x=0)
  function buildDoor({ w, h, type, color, hinge, lock, plate, compartmentLabel }) {
    const pivot = new THREE.Group();
    const leaf = new THREE.Group();
    const s = hinge === 'left' ? 1 : -1;
    const t = mm(20);
    const bm = bodyMat(color);
    leaf.position.x = s * w / 2;
    if (type === 'steel' || type === 'none') {
      const p = mesh(rbox(w, h, t, mm(3)), bm, { cast: true });
      p.position.z = -t / 2; leaf.add(p);
    } else {
      const b = type === 'perf' ? mm(38) : mm(48);
      const bars = [[w, b, 0, h / 2 - b / 2], [w, b, 0, -h / 2 + b / 2], [b, h - 2 * b, -w / 2 + b / 2, 0], [b, h - 2 * b, w / 2 - b / 2, 0]];
      for (const [bw, bh, bx, by] of bars) { const p = mesh(box(bw, bh, t), bm, { cast: true }); p.position.set(bx, by, -t / 2); leaf.add(p); }
      const iw = w - 2 * b, ih = h - 2 * b;
      if (type === 'perf') {
        const inf = mesh(plane(iw, ih, iw / PERF_TILE[0], ih / PERF_TILE[1]), perfMat(color));
        inf.position.z = -mm(4); inf.renderOrder = 2; leaf.add(inf);
      } else {
        const gl = mesh(plane(iw, ih), M.glass); gl.position.z = -mm(6); gl.renderOrder = 3; leaf.add(gl);
      }
    }
    // Griff / Schloss (gegenüber dem Scharnier)
    const hx = s * (w / 2 - mm(34));
    const handleY = h > 1.3 ? (mm(1050) - (h / 2)) : 0;
    const electronic = lock && lock.startsWith('e');
    if (electronic) {
      const base = mesh(rbox(mm(40), mm(230), mm(14), mm(4)), M.plastic); base.position.set(hx, handleY, mm(7)); leaf.add(base);
      const pad = mesh(box(mm(28), mm(40), mm(2)), M.screen); pad.position.set(hx, handleY + mm(70), mm(15)); leaf.add(pad);
      const lv = mesh(rbox(mm(24), mm(120), mm(14), mm(5)), M.chrome); lv.position.set(hx, handleY - mm(35), mm(19)); leaf.add(lv);
      const l = new THREE.Mesh(ledGeo, ledMats.g[0]); l.scale.set(2, 2, 1); l.position.set(hx, handleY + mm(100), mm(14.5)); leaf.add(l);
    } else {
      const base = mesh(rbox(mm(34), mm(170), mm(10), mm(4)), M.plastic); base.position.set(hx, handleY, mm(5)); leaf.add(base);
      const lv = mesh(rbox(mm(22), mm(118), mm(12), mm(5)), lock === 'cyl' ? M.chrome : M.plastic); lv.position.set(hx, handleY - mm(12), mm(14)); leaf.add(lv);
      const cylM = mesh(cyl(mm(7), mm(7), mm(6), 20), M.chrome); cylM.rotation.x = Math.PI / 2; cylM.position.set(hx, handleY + mm(62), mm(12)); leaf.add(cylM);
    }
    if (plate) {
      const pl = mesh(plane(mm(78), mm(19.5)), mat('plate' + plate + color, () => new THREE.MeshStandardMaterial({ map: plateTex(plate, color !== '9005'), metalness: 0.6, roughness: 0.35 })));
      pl.position.set(0, h / 2 - mm(type === 'steel' ? 60 : 19), mm(0.8)); leaf.add(pl);
    }
    pivot.add(leaf);
    pivot.userData.door = { sign: -s, cur: 0, target: 0, max: THREE.MathUtils.degToRad(115) };
    leaf.traverse(o => { if (o.isMesh) o.userData.doorPivot = pivot; });
    return pivot;
  }

  /* ---------- Schrank ---------- */
  function buildRack(s, opt) {
    const S = SERIES[s.series];
    const g = new THREE.Group();
    const W = mm(s.width), D = mm(s.depth), H = mm(rackHeightMm(s));
    const nt = s.series === 'nt';
    const baseH = mm(BASES[s.base].h);
    const y0 = baseH, y1 = baseH + H;
    const bm = bodyMat(s.color);
    const P = mm(nt ? 22 : 36);
    const doorT = mm(20);
    const zFront = D / 2 - doorT, zBack = s.doorRear === 'none' ? -D / 2 : -D / 2 + doorT;
    const frameD = zFront - zBack;
    const zMid = (zFront + zBack) / 2;
    const detail = opt.detail;

    // Rahmen
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const post = mesh(box(P, H - mm(4), P), bm, { cast: true });
      post.position.set(sx * (W / 2 - P / 2), y0 + H / 2, sz > 0 ? zFront - P / 2 : zBack + P / 2);
      g.add(post);
    }
    for (const yy of [y0 + P / 2, y1 - P / 2 - mm(14)]) {
      for (const zz of [zFront - P / 2, zBack + P / 2]) { const r = mesh(box(W - 2 * P, P, P), bm); r.position.set(0, yy, zz); g.add(r); }
      for (const xx of [-(W / 2 - P / 2), W / 2 - P / 2]) { const r = mesh(box(P, P, frameD - 2 * P), bm); r.position.set(xx, yy, zMid); g.add(r); }
    }
    // Dach
    const roof = mesh(box(W, mm(14), frameD + (s.doorRear === 'none' ? 0 : 0)), bm, { cast: true, receive: true });
    roof.position.set(0, y1 - mm(7), zMid); g.add(roof);
    if (s.cooling !== 'roof2' && s.cooling !== 'roof4') {
      const entry = mesh(box(W * 0.62, mm(2), mm(70)), M.brush); entry.position.set(0, y1 + mm(0.5), zBack + mm(90)); g.add(entry);
      if (!nt) { const entry2 = entry.clone(); entry2.position.z = zFront - mm(90); entry2.scale.x = 0.5; g.add(entry2); }
    }
    // Boden
    const floorP = mesh(box(W - 2 * P, mm(3), frameD - 2 * P), M.zinc); floorP.position.set(0, y0 + mm(20), zMid); g.add(floorP);
    const brushB = mesh(box(W * 0.5, mm(4), mm(60)), M.brush); brushB.position.set(0, y0 + mm(22), zBack + mm(120)); g.add(brushB);

    // Seitenwände
    const sideGroup = new THREE.Group(); sideGroup.userData.isSides = true;
    for (const sx of [-1, 1]) {
      if ((sx < 0 && !opt.leftWall) || (sx > 0 && !opt.rightWall)) continue;
      const n = S.sidesSplit ? 2 : 1;
      const gap = mm(4);
      const pd = (frameD - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const panel = mesh(rbox(mm(10), H - mm(20), pd, mm(2)), bm, { cast: true, receive: true });
        panel.position.set(sx * (W / 2 + mm(1)), y0 + H / 2 - mm(4), zBack + pd / 2 + i * (pd + gap));
        sideGroup.add(panel);
        if (detail) {
          const grip = mesh(box(mm(2), mm(90), mm(26)), M.plastic);
          grip.position.set(sx * (W / 2 + mm(6.2)), y0 + H - mm(160), panel.position.z);
          sideGroup.add(grip);
        }
      }
      if (s.cooling === 'filter' && sx > 0) {
        for (const [fy, inlet] of [[y0 + mm(420), true], [y0 + H - mm(420), false]]) {
          const hs = mm(inlet ? 255 : 204);
          const hsg = mesh(box(mm(28), hs, hs), bm); hsg.position.set(W / 2 + mm(15), fy, zMid); sideGroup.add(hsg);
          const gr = mesh(box(mm(2), hs - mm(22), hs - mm(22)), mat('filterMat', () => new THREE.MeshStandardMaterial({ color: '#D5D8DB', roughness: 0.95 }))); gr.position.set(W / 2 + mm(30), fy, zMid); sideGroup.add(gr);
          const mesh2 = mesh(plane(hs - mm(30), hs - mm(30)), grilleMat()); mesh2.rotation.y = Math.PI / 2; mesh2.position.set(W / 2 + mm(31.5), fy, zMid); sideGroup.add(mesh2);
        }
      }
    }
    g.add(sideGroup);

    // 19"-Ebenen
    const railH = mm(s.he * HE_MM);
    const yRail0 = y0 + (H - railH) / 2 - mm(4);
    const zf = D / 2 - mm(S.frameOffset);
    const zr = nt ? zBack + mm(60) : -D / 2 + mm(90);
    const usable = zf - zr + mm(5);
    const yU = u => yRail0 + (u - 1) * mm(HE_MM);
    for (const sx of [-1, 1]) {
      const left = sx < 0;
      const face = mesh(plane(mm(26), railH, 1, 1), mat('railF' + s.he + left, () => new THREE.MeshStandardMaterial({ map: railNumTex(s.he, left), metalness: 0.7, roughness: 0.38 })));
      face.position.set(sx * mm(238), yRail0 + railH / 2, zf + mm(0.6)); g.add(face);
      const fl = mesh(box(mm(2), railH, mm(40)), M.zinc); fl.position.set(sx * mm(250), yRail0 + railH / 2, zf - mm(20)); g.add(fl);
      const back = mesh(box(mm(26), railH, mm(2)), M.zinc); back.position.set(sx * mm(238), yRail0 + railH / 2, zf - mm(0.6)); g.add(back);
      const rface = mesh(plane(mm(26), railH, 1, s.he), mat('railR', () => new THREE.MeshStandardMaterial({ map: railTileTex(), metalness: 0.7, roughness: 0.38, side: THREE.DoubleSide })));
      rface.position.set(sx * mm(238), yRail0 + railH / 2, zr); rface.rotation.y = Math.PI; g.add(rface);
      const rfl = mesh(box(mm(2), railH, mm(40)), M.zinc); rfl.position.set(sx * mm(250), yRail0 + railH / 2, zr + mm(20)); g.add(rfl);
      for (const yy of [yRail0 - mm(20), yRail0 + railH + mm(20)]) {
        const t = mesh(box(mm(20), mm(40), zf - zr), M.zinc); t.position.set(sx * (W / 2 - P - mm(10)), yy, (zf + zr) / 2); g.add(t);
        const c = mesh(box(W / 2 - P - mm(250), mm(20), mm(20)), M.zinc); c.position.set(sx * (mm(250) + (W / 2 - P - mm(250)) / 2), yy, zf - mm(10)); g.add(c);
        const c2 = c.clone(); c2.position.z = zr + mm(10); g.add(c2);
      }
      // Vertikales Kabelmanagement bei 800 mm
      if (s.width >= 800 && detail) {
        const vx = sx * (W / 2 - P - mm(70));
        const prof = mesh(box(mm(40), railH, mm(16)), M.zinc); prof.position.set(vx, yRail0 + railH / 2, zf - mm(40)); g.add(prof);
        const ringGeo = geoCache.get('ring') || (geoCache.set('ring', new THREE.TorusGeometry(mm(34), mm(4), 8, 20, Math.PI * 1.35)), geoCache.get('ring'));
        for (let u = 3; u <= s.he - 2; u += 5) {
          const ring = new THREE.Mesh(ringGeo, M.plastic);
          ring.rotation.set(Math.PI / 2, 0, sx > 0 ? Math.PI * 0.82 : -Math.PI * 0.18);
          ring.position.set(vx - sx * mm(20), yU(u), zf - mm(10)); g.add(ring);
        }
      }
    }

    // Abteile (Colocation)
    if (s.compartments > 1) {
      for (let i = 1; i < s.compartments; i++) {
        const yy = y0 + H * i / s.compartments;
        const part = mesh(box(W - 2 * P, mm(3), frameD - 2 * P), M.zinc); part.position.set(0, yy, zMid); g.add(part);
        const bar = mesh(box(W, mm(26), P), bm); bar.position.set(0, yy, zFront - P / 2); g.add(bar);
        const barR = bar.clone(); barR.position.z = zBack + P / 2; g.add(barR);
      }
    }

    // Geräte
    const ctx = { yU, zf, usable, color: s.color, detail };
    const devGroup = new THREE.Group();
    for (const d of s.devices) devGroup.add(buildDevice(d, ctx));
    g.add(devGroup);

    // Patchkabel zwischen Patchpanel und benachbartem Switch
    if (opt.cables) {
      const pxToX = px => mm(px / PX - 241.3);
      const bulge = mm(Math.min(46, S.frameOffset - 28));
      const used = new Set();
      for (const pp of s.devices.filter(d => d.type === 'patch24')) {
        const sw = s.devices.filter(d => (d.type === 'switch48') && !used.has(d.id) && Math.abs(d.u - pp.u) <= 4)
          .sort((a, b) => Math.abs(a.u - pp.u) - Math.abs(b.u - pp.u))[0];
        if (!sw) continue;
        used.add(sw.id);
        const yP = yU(pp.u) + mm(HE_MM) - mm(18.5);
        const yS = yU(sw.u) + mm(HE_MM) - mm(13.6);
        const dir = Math.sign(yS - yP);
        for (let k = 0; k < 24; k++) {
          const gr = k < 12 ? 0 : 1, i = k % 12;
          const x1 = pxToX(120 + gr * 430 + i * 32), x2 = pxToX(159 + Math.floor(k / 6) * 150 + (k % 6) * 24);
          const z0 = zf + mm(6);
          const zb = zf + bulge * (0.72 + 0.28 * ((k * 7) % 5) / 4);
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(x1, yP, z0), new THREE.Vector3(x1, yP + dir * mm(6), zb * 0.6 + z0 * 0.4),
            new THREE.Vector3((x1 * 0.55 + x2 * 0.45), (yP + yS) / 2, zb),
            new THREE.Vector3(x2, yS - dir * mm(6), zb * 0.6 + z0 * 0.4), new THREE.Vector3(x2, yS, z0)]);
          const col = CABLE_COLORS[(Math.floor(k / 6)) % CABLE_COLORS.length];
          const cm = mat('cable' + col, () => new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.02 }));
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, mm(2.3), 5, false), cm);
          tube.userData.dispose = true; g.add(tube);
          for (const [bx, by] of [[x1, yP], [x2, yS]]) { const boot = mesh(box(mm(9), mm(8), mm(14)), cm); boot.position.set(bx, by, z0 + mm(5)); g.add(boot); }
        }
      }
    }

    // 0-HE-PDUs
    if (s.pdu.cls !== 'none' && s.pdu.mount === '0U') {
      const L = Math.min(mm(1780), railH * 0.92);
      const schuko = s.pdu.outlets.startsWith('schuko');
      const pduMat = mat('pduM' + schuko, () => new THREE.MeshStandardMaterial({ map: pduTex(schuko ? 'schuko' : 'c13'), roughness: 0.6, metalness: 0.2 }));
      for (let i = 0; i < s.pdu.count; i++) {
        const sx = i === 0 ? -1 : 1;
        const px = s.width >= 800 ? sx * (W / 2 - P - mm(35)) : sx * (W / 2 - P - mm(20));
        const pz = -D / 2 + doorT + mm(40);
        const pm = mesh(box(mm(52), L, mm(52)), M.plastic);
        pm.position.set(px, yRail0 + railH / 2, pz); g.add(pm);
        const outl = mesh(plane(mm(50), L, 1, Math.round(L / mm(200))), pduMat);
        outl.rotation.y = Math.PI; outl.position.set(px, yRail0 + railH / 2, pz - mm(26.2)); g.add(outl);
        const strip = mesh(box(mm(4), L, mm(12)), i === 0 ? M.labelA : M.labelB);
        strip.position.set(px + sx * mm(-27), yRail0 + railH / 2, pz - mm(20)); g.add(strip);
        if (['metered', 'monitored', 'switched', 'managed'].includes(s.pdu.cls)) {
          const disp = mesh(plane(mm(34), mm(20)), M.screen); disp.rotation.y = Math.PI; disp.position.set(px, yRail0 + railH / 2 + L / 2 - mm(60), pz - mm(26.5)); g.add(disp);
        }
        const cable = mesh(cyl(mm(9), mm(9), yRail0 + railH / 2 - L / 2, 10), M.hose);
        cable.position.set(px, (yRail0 + railH / 2 - L / 2) / 2, pz); g.add(cable);
      }
    }

    // Flüssigkühlung
    if (s.cooling === 'dlc') {
      const L = railH * 0.96;
      const pz = -D / 2 + doorT + mm(110);
      for (const [sx, pm] of [[-1, M.pipeBlue], [1, M.pipeRed]]) {
        const px = sx * (s.width >= 800 ? W / 2 - P - mm(95) : mm(262));
        const pipe = mesh(cyl(mm(19), mm(19), L, 20), pm); pipe.position.set(px, yRail0 + railH / 2, pz); g.add(pipe);
        const feed = mesh(cyl(mm(19), mm(19), yRail0 + railH / 2 - L / 2 + mm(1), 16), pm); feed.position.set(px, (yRail0 + railH / 2 - L / 2) / 2, pz); g.add(feed);
        if (detail) for (let u = 2; u <= s.he; u += 2) {
          const c = mesh(cyl(mm(7), mm(7), mm(34), 12), M.chrome); c.rotation.z = Math.PI / 2; c.position.set(px - sx * mm(28), yU(u), pz); g.add(c);
        }
      }
    }

    // Dachlüfter
    if (s.cooling === 'roof2' || s.cooling === 'roof4') {
      const pos = s.cooling === 'roof2' ? [[-0.125, 0], [0.125, 0]] : [[-0.125, -0.15], [0.125, -0.15], [-0.125, 0.15], [0.125, 0.15]];
      const sc = nt ? 0.8 : 1;
      for (const [fx, fz] of pos) {
        const fg = new THREE.Group(); fg.position.set(fx * sc * (W / 0.6 > 1.2 ? 1.2 : 1), y1, zMid + fz * sc * Math.min(1, D / 0.8));
        const housing = mesh(cyl(mm(68), mm(68), mm(10), 32), M.plastic); housing.position.y = mm(4); fg.add(housing);
        const blades = new THREE.Group(); blades.position.y = mm(9);
        for (let i = 0; i < 5; i++) { const b = mesh(box(mm(55), mm(1.5), mm(22)), M.devBody); b.position.x = mm(30); const piv = new THREE.Group(); piv.rotation.y = i * Math.PI * 2 / 5; b.rotation.x = 0.35; piv.add(b); blades.add(piv); }
        blades.userData.spin = 18 + Math.random() * 4; fg.add(blades);
        const gr = mesh(plane(mm(134), mm(134)), grilleMat()); gr.rotation.x = -Math.PI / 2; gr.position.y = mm(11); fg.add(gr);
        g.add(fg);
      }
    }

    // Türen
    const doors = [];
    const doorW = W - mm(2), doorH = H - mm(4);
    const plateText = S.short;
    const addDoorSet = (side, type) => {
      const holder = new THREE.Group();
      if (side === 'rear') holder.rotation.y = Math.PI;
      holder.position.set(0, 0, 0);
      const zOut = D / 2;
      const comp = s.compartments;
      const leaves = [];
      if (comp > 1) {
        const gap = mm(4);
        const lh = (doorH - gap * (comp - 1)) / comp;
        for (let i = 0; i < comp; i++) leaves.push({ w: doorW, h: lh, x: -doorW / 2, y: y0 + mm(2) + lh / 2 + i * (lh + gap), hinge: 'left' });
      } else if (s.doorStyle === 'double') {
        leaves.push({ w: doorW / 2 - mm(1), h: doorH, x: -doorW / 2, y: y0 + mm(2) + doorH / 2, hinge: 'left' });
        leaves.push({ w: doorW / 2 - mm(1), h: doorH, x: doorW / 2, y: y0 + mm(2) + doorH / 2, hinge: 'right' });
      } else leaves.push({ w: doorW, h: doorH, x: side === 'front' && s.series === 'px' ? doorW / 2 : -doorW / 2, y: y0 + mm(2) + doorH / 2, hinge: side === 'front' && s.series === 'px' ? 'right' : 'left' });
      leaves.forEach((L, i) => {
        const d = buildDoor({ w: L.w, h: L.h, type, color: s.color, hinge: L.hinge, lock: s.lock, plate: side === 'front' && i === (comp > 1 ? leaves.length - 1 : 0) && !opt.noPlate ? plateText : null });
        d.position.set(L.x, L.y, zOut);
        d.userData.door.side = side;
        holder.add(d); doors.push(d);
      });
      g.add(holder);
    };
    addDoorSet('front', s.doorFront);
    if (s.doorRear !== 'none') addDoorSet('rear', s.doorRear);
    else { const back = mesh(box(W, H, mm(4)), bm, { cast: true }); back.position.set(0, y0 + H / 2, -D / 2 + mm(2)); g.add(back); }

    // Sockel / Füße / Rollen
    if (s.base === 'plinth' || s.base === 'plinthVent') {
      const pl = mesh(box(W - mm(4), mm(98), D - mm(30)), bm, { cast: true, receive: true });
      pl.position.set(0, mm(49), 0); g.add(pl);
      if (s.base === 'plinthVent') {
        const pvm = mat('pvm' + s.color, () => new THREE.MeshStandardMaterial({ map: plinthVentTex(s.color), roughness: 0.55 }));
        for (const sz of [1, -1]) {
          const vp = mesh(plane(W - mm(60), mm(70), Math.max(1, Math.round(s.width / 280)), 1), pvm);
          vp.position.set(0, mm(49), sz * (D / 2 - mm(15) + mm(0.6))); if (sz < 0) vp.rotation.y = Math.PI; g.add(vp);
        }
      }
    } else if (s.base === 'feet' || s.base === 'rubber') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const f = mesh(cyl(mm(s.base === 'rubber' ? 14 : 20), mm(s.base === 'rubber' ? 16 : 24), mm(s.base === 'rubber' ? 18 : 8), 20), s.base === 'rubber' ? M.rubber : M.zincDark, { cast: true });
        f.position.set(sx * (W / 2 - mm(45)), mm(s.base === 'rubber' ? 9 : 4), sz * (D / 2 - mm(60))); g.add(f);
        if (s.base === 'feet') { const th = mesh(cyl(mm(6), mm(6), mm(20), 10), M.chrome); th.position.set(f.position.x, mm(15), f.position.z); g.add(th); }
      }
    } else if (s.base === 'castors') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cg = new THREE.Group(); cg.position.set(sx * (W / 2 - mm(60)), 0, sz * (D / 2 - mm(70)));
        const plateM = mesh(box(mm(70), mm(6), mm(70)), M.zincDark); plateM.position.y = mm(122); cg.add(plateM);
        const fork = mesh(box(mm(46), mm(60), mm(40)), M.zincDark); fork.position.set(0, mm(90), -mm(10)); cg.add(fork);
        const wheel = mesh(cyl(mm(50), mm(50), mm(32), 28), M.rubber, { cast: true }); wheel.rotation.z = Math.PI / 2; wheel.position.set(0, mm(50), -mm(22)); cg.add(wheel);
        const hub = mesh(cyl(mm(16), mm(16), mm(34), 16), M.chrome); hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); cg.add(hub);
        g.add(cg);
      }
    }

    g.userData = { W, D, H, baseH, top: y1, doors, sides: sideGroup };
    return g;
  }

  /* ---------- Szene-Zusammenbau ---------- */
  const root = new THREE.Group(); scene.add(root);
  const dimsGroup = new THREE.Group(); scene.add(dimsGroup);
  const envGroup = new THREE.Group(); scene.add(envGroup);
  const shadowFloor = mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.2 }), { receive: true });
  shadowFloor.rotation.x = -Math.PI / 2; envGroup.add(shadowFloor);
  const dcFloor = mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.62, metalness: 0.25 }), { receive: true });
  dcFloor.material.map.repeat.set(40 / 0.6, 40 / 0.6);
  dcFloor.rotation.x = -Math.PI / 2; dcFloor.position.y = -0.0005; dcFloor.visible = false; envGroup.add(dcFloor);
  const aoPlane = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: aoTex(), transparent: true, depthWrite: false, toneMapped: false }));
  aoPlane.rotation.x = -Math.PI / 2; aoPlane.position.y = 0.001; aoPlane.renderOrder = -1; scene.add(aoPlane);
  const wall = new THREE.Group(); wall.visible = false; scene.add(wall);
  { const wp = mesh(new THREE.PlaneGeometry(4.2, 3.2), M.wall); wp.position.y = 1.6; wall.add(wp);
    const skirt = mesh(new THREE.BoxGeometry(4.2, 0.08, 0.015), new THREE.MeshStandardMaterial({ color: '#BEB9B0', roughness: 0.7 }), { receive: true }); skirt.position.set(0, 0.04, 0.0075); wall.add(skirt); }

  let doorList = [], fanList = [], sideGroups = [];
  let state = null, opts = { dims: false, frontOpen: false, rearOpen: false, sidesHidden: false, env: 'studio', autoRotate: false };
  let selectedId = null, selBoxes = [];
  let lastFitKey = '';

  function clearGroup(g) {
    g.traverse(o => { if (o.userData && o.userData.dispose && o.geometry) o.geometry.dispose(); });
    while (g.children.length) g.remove(g.children[0]);
  }

  function update(s, { refit = false } = {}) {
    state = s;
    clearGroup(root); clearGroup(dimsGroup);
    doorList = []; fanList = []; sideGroups = [];
    const S = SERIES[s.series];
    const W = mm(s.width), D = mm(s.depth);
    const nRow = s.racksPerRow, rows = s.rows;
    const bay = s.sides === 'bay';
    const aisle = 1.2;
    const total = nRow * rows;
    const detail = total <= 8;
    const rowLen = nRow * W;
    const nt = s.series === 'nt';

    for (let r = 0; r < rows; r++) {
      // Reihe B (r=0) vorne (z<0 bei 2 Reihen), Reihe A (r=1) hinten
      let rotate = false, zc = 0;
      if (rows === 2) {
        const hot = s.containment === 'hot';
        if (r === 0) { zc = aisle / 2 + D / 2; rotate = !hot; }
        else { zc = -(aisle / 2 + D / 2); rotate = hot; }
      }
      for (let i = 0; i < nRow; i++) {
        let leftWall = !bay || i === 0, rightWall = !bay || i === nRow - 1;
        if (rotate) [leftWall, rightWall] = [rightWall, leftWall];
        const rack = buildRack(s, { leftWall, rightWall, detail, cables: total <= 4, noPlate: false });
        rack.position.set(-rowLen / 2 + W * (i + 0.5), nt && s.base === 'wall' ? 1.05 : 0, zc);
        if (rotate) rack.rotation.y = Math.PI;
        root.add(rack);
        doorList.push(...rack.userData.doors);
        sideGroups.push(rack.userData.sides);
      }
    }
    root.traverse(o => { if (o.userData && o.userData.spin) fanList.push(o); });

    // Einhausung
    if (s.containment !== 'none') buildContainment(s, rowLen, aisle);

    // Wand für NT Box
    wall.visible = nt && s.base === 'wall';
    if (wall.visible) wall.position.set(0, 0, -D / 2 - 0.001);

    // AO unter Schränken
    const footW = rowLen + 0.5, footD = rows === 2 ? D * 2 + aisle + 0.5 : D + 0.5;
    aoPlane.visible = !(nt && s.base === 'wall');
    aoPlane.scale.set(footW * 1.15, footD * 1.25, 1);

    applyToggles();
    buildDims(s, rowLen, aisle);
    highlight(selectedId);

    // Schatten-Kamera
    const bb = new THREE.Box3().setFromObject(root);
    const size = bb.getSize(new THREE.Vector3());
    const ext = Math.max(size.x, size.z, size.y) * 0.9 + 1;
    const sc = key.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 0.5; sc.far = 30; sc.updateProjectionMatrix();
    key.position.set(ext * 0.9 + 2, 7, ext + 3); key.target.position.set(0, 0, 0);

    const fitKey = `${s.series}|${nRow}|${rows}|${Math.round(rackHeightMm(s) / 200)}|${s.width}|${s.depth > 900}|${s.base === 'wall'}`;
    if (refit || fitKey !== lastFitKey) { fit(refit === 'instant' ? 0 : 750); lastFitKey = fitKey; }
  }

  function buildContainment(s, rowLen, aisle, target = root) {
    const W = mm(s.width), D = mm(s.depth);
    const top = mm(BASES[s.base].h) + mm(rackHeightMm(s));
    const cold = s.containment === 'cold';
    const tint = mat('tint' + cold, () => new THREE.MeshPhysicalMaterial({ color: cold ? '#BFD8FF' : '#FFD1C4', transparent: true, opacity: 0.28, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 }));
    const g = new THREE.Group();
    const beamZ = aisle / 2 + mm(15);
    for (const sz of [-1, 1]) { const b = mesh(box(rowLen + 0.08, mm(50), mm(30)), M.alu, { cast: true }); b.position.set(0, top + mm(25), sz * beamZ); g.add(b); }
    for (let i = 0; i <= s.racksPerRow; i++) { const cb = mesh(box(mm(30), mm(30), aisle + mm(30)), M.alu); cb.position.set(-rowLen / 2 + i * W, top + mm(40), 0); g.add(cb); }
    for (let i = 0; i < s.racksPerRow; i++) { const gl = mesh(box(W - mm(34), mm(6), aisle), tint); gl.position.set(-rowLen / 2 + W * (i + 0.5), top + mm(40), 0); gl.renderOrder = 4; g.add(gl); }
    // Stirnseiten mit Schiebetüren
    for (const sx of [-1, 1]) {
      const x = sx * (rowLen / 2 + mm(20));
      for (const sz of [-1, 1]) { const post = mesh(box(mm(50), top + mm(50), mm(50)), M.alu, { cast: true }); post.position.set(x, (top + mm(50)) / 2, sz * (aisle / 2 - mm(0))); g.add(post); }
      const lintel = mesh(box(mm(60), mm(120), aisle), M.alu); lintel.position.set(x, top - mm(35), 0); g.add(lintel);
      const leafH = top - mm(110), leafW = aisle / 2 - mm(30);
      for (const sz of [-1, 1]) {
        const lf = new THREE.Group();
        for (const zz of [0, leafW - mm(40)]) { const st = mesh(box(mm(30), leafH, mm(40)), M.alu); st.position.set(0, 0, zz - leafW / 2 + mm(20)); lf.add(st); }
        for (const yy of [-leafH / 2 + mm(20), leafH / 2 - mm(20)]) { const rl = mesh(box(mm(30), mm(40), leafW), M.alu); rl.position.set(0, yy, 0); lf.add(rl); }
        const gl = mesh(box(mm(6), leafH - mm(80), leafW - mm(80)), tint); gl.renderOrder = 4; lf.add(gl);
        const hd = mesh(box(mm(20), mm(300), mm(20)), M.chrome); hd.position.set(sx * mm(20), 0, sz > 0 ? -leafW / 2 + mm(80) : leafW / 2 - mm(80)); lf.add(hd);
        lf.position.set(x + sx * mm(10), mm(20) + leafH / 2, sz * (leafW / 2 + mm(10)));
        g.add(lf);
      }
      const sign = mesh(plane(mm(520), mm(98)), mat('sign' + cold, () => new THREE.MeshBasicMaterial({ map: signTex(cold ? 'KALTGANG' : 'WARMGANG', cold ? '#1E5BD8' : '#D2391F'), toneMapped: false })));
      sign.rotation.y = sx * Math.PI / 2; sign.position.set(x + sx * mm(34), top - mm(35), 0); g.add(sign);
    }
    target.add(g);
  }

  /* ---------- Maßlinien ---------- */
  function dimLine(a, b, label, offDir) {
    const tick = offDir.clone().multiplyScalar(0.04);
    const pts = [a, b, a.clone().add(tick), a.clone().sub(tick), b.clone().add(tick), b.clone().sub(tick)];
    const geo = new THREE.BufferGeometry().setFromPoints([pts[0], pts[1], pts[2], pts[3], pts[4], pts[5]]);
    const line = new THREE.LineSegments(geo, M.dim); line.renderOrder = 10; dimsGroup.add(line);
    const el = document.createElement('div'); el.className = 'dim-label'; el.textContent = label;
    const obj = new CSS2DObject(el); obj.position.copy(a).add(b).multiplyScalar(0.5); dimsGroup.add(obj);
  }
  function buildDims(s, rowLen, aisle) {
    const W = mm(s.width), D = mm(s.depth), H = mm(rackHeightMm(s)), base = mm(BASES[s.base].h);
    const yOff = s.series === 'nt' && s.base === 'wall' ? 1.05 : 0;
    const rows = s.rows;
    const zFront = rows === 2 ? (aisle / 2 + D) : D / 2;
    const x0 = -rowLen / 2, x1 = rowLen / 2;
    const ySel = yOff + 0.0;
    const n = s.racksPerRow;
    dimLine(new THREE.Vector3(x0, ySel + 0.01, zFront + 0.14), new THREE.Vector3(x1, ySel + 0.01, zFront + 0.14),
      n > 1 ? `${n} × ${s.width} = ${fmtNum(n * s.width)} mm` : `B ${fmtNum(s.width)} mm`, new THREE.Vector3(0, 0, 1));
    dimLine(new THREE.Vector3(x0 - 0.14, yOff, zFront), new THREE.Vector3(x0 - 0.14, yOff + H + base, zFront),
      `H ${fmtNum(rackHeightMm(s) + BASES[s.base].h)} mm${base > 0 ? ` (inkl. ${BASES[s.base].h})` : ''}`, new THREE.Vector3(1, 0, 0));
    const zBackRow = -(aisle / 2 + D);
    dimLine(new THREE.Vector3(x1 + 0.14, ySel + 0.01, zFront), new THREE.Vector3(x1 + 0.14, ySel + 0.01, rows === 2 ? zBackRow : -D / 2),
      rows === 2 ? `${fmtNum(s.depth * 2 + 1200)} mm (Gang 1.200)` : `T ${fmtNum(s.depth)} mm`, new THREE.Vector3(1, 0, 0));
    dimsGroup.visible = opts.dims;
  }

  /* ---------- Auswahl ---------- */
  function highlight(id) {
    selectedId = id;
    selBoxes.forEach(b => b.parent && b.parent.remove(b)); selBoxes = [];
    if (!id) return;
    let first = true;
    root.traverse(o => {
      if (o.isGroup && o.userData.deviceId === id && first) {
        first = false;
        const bb = new THREE.Box3().setFromObject(o);
        const size = bb.getSize(new THREE.Vector3()).addScalar(0.012);
        const center = bb.getCenter(new THREE.Vector3());
        o.worldToLocal(center);
        const eg = new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z));
        const helper = new THREE.LineSegments(eg, M.select); helper.renderOrder = 20;
        helper.position.copy(center);
        o.add(helper); selBoxes.push(helper);
      }
    });
  }

  function applyToggles() {
    doorList.forEach(d => { d.userData.door.target = (d.userData.door.side === 'front' ? opts.frontOpen : opts.rearOpen) ? d.userData.door.max : 0; });
    sideGroups.forEach(g => g.visible = !opts.sidesHidden);
    dimsGroup.visible = opts.dims;
  }

  /* ---------- Kamera ---------- */
  const VIEWS = { front: [0, 0.14, 1], iso: [0.95, 0.5, 1.3], side: [1, 0.12, 0.0001], rear: [0, 0.14, -1], top: [0.0001, 1, 0.12], iso2: [-0.9, 0.45, 1.2] };
  let currentView = 'iso';
  let tween = null;
  function fit(duration = 750, view = currentView) {
    currentView = view;
    const bb = new THREE.Box3().setFromObject(root);
    if (bb.isEmpty()) return;
    const center = bb.getCenter(new THREE.Vector3());
    const size = bb.getSize(new THREE.Vector3());
    const dir = new THREE.Vector3(...VIEWS[view]).normalize();
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const radius = size.length() / 2;
    const dist = Math.max(radius / Math.sin(Math.min(vFov, hFov) / 2), 1.2) * 1.08;
    const pos = center.clone().add(dir.multiplyScalar(dist));
    if (pos.y < 0.15) pos.y = 0.15;
    const tgt = center.clone();
    if (view === 'front' || view === 'rear') tgt.y = center.y;
    if (!duration) { camera.position.copy(pos); controls.target.copy(tgt); controls.update(); return; }
    tween = { t: 0, dur: duration / 1000, p0: camera.position.clone(), p1: pos, t0: controls.target.clone(), t1: tgt };
  }

  /* ---------- Interaktion ---------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tip = document.getElementById('hoverTip');
  let hoverPending = false, lastEvt = null, downPos = null;
  let onPick = () => {};
  function pickAt(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(root, true);
    for (const h of hits) {
      if (!h.object.visible) continue;
      let o = h.object, vis = true;
      while (o) { if (!o.visible) { vis = false; break; } o = o.parent; }
      if (!vis) continue;
      const ud = h.object.userData;
      if (ud.doorPivot) {
        // Hover durch geschlossene perforierte Tür: dahinterliegendes Gerät anzeigen
        const peek = hits.find(x => x.object.userData.deviceId && x.distance > h.distance && x.distance - h.distance < 0.3);
        return { door: ud.doorPivot, peek: peek ? peek.object.userData.deviceId : null };
      }
      if (ud.deviceId) return { device: ud.deviceId };
      return null;
    }
    return null;
  }
  renderer.domElement.addEventListener('pointermove', ev => { lastEvt = ev; hoverPending = true; });
  renderer.domElement.addEventListener('pointerleave', () => { tip.classList.remove('show'); renderer.domElement.style.cursor = ''; lastEvt = null; });
  renderer.domElement.addEventListener('pointerdown', ev => { downPos = [ev.clientX, ev.clientY]; controls.autoRotate = false; });
  renderer.domElement.addEventListener('pointerup', ev => {
    if (!downPos || Math.hypot(ev.clientX - downPos[0], ev.clientY - downPos[1]) > 5 || ev.button !== 0) return;
    const hit = pickAt(ev);
    if (hit && hit.door) {
      if (ev.shiftKey && hit.peek) { onPick(hit.peek); return; }
      const d = hit.door.userData.door; d.target = d.target > 0 ? 0 : d.max;
      hoverPending = true;
    } else if (hit && hit.device) onPick(hit.device);
    else onPick(null);
  });
  function processHover() {
    if (!hoverPending || !lastEvt) return; hoverPending = false;
    const hit = pickAt(lastEvt);
    const r = host.getBoundingClientRect();
    if (hit && (hit.device || hit.door)) {
      renderer.domElement.style.cursor = 'pointer';
      let html = '';
      if (hit.device) {
        const d = state.devices.find(x => x.id === hit.device);
        if (d) { const D = DEVICES[d.type]; html = `<b>${D.name}</b><span>HE ${d.u}${D.u > 1 ? '–' + (d.u + D.u - 1) : ''} · ${D.w ? fmtNum(D.w) + ' W · ' : ''}${fmtNum(D.kg, D.kg < 10 ? 1 : 0)} kg</span>`; }
      } else {
        const d = hit.door.userData.door;
        const pk = hit.peek && state.devices.find(x => x.id === hit.peek);
        html = `<b>${d.side === 'front' ? 'Fronttür' : 'Rücktür'}</b><span>Klicken: ${d.target > 0 ? 'schließen' : 'öffnen'}${pk ? `<br>Dahinter: ${DEVICES[pk.type].name} (HE ${pk.u}) – ⇧+Klick wählt aus` : ''}</span>`;
      }
      tip.innerHTML = html;
      tip.style.left = (lastEvt.clientX - r.left) + 'px'; tip.style.top = (lastEvt.clientY - r.top) + 'px';
      tip.classList.toggle('show', !!html);
    } else { renderer.domElement.style.cursor = ''; tip.classList.remove('show'); }
  }

  /* ---------- Umgebung ---------- */
  function setEnv(env) {
    opts.env = env;
    const dc = env === 'dc';
    host.classList.toggle('env-dc', dc);
    dcFloor.visible = dc; shadowFloor.visible = !dc;
    shadowFloor.material.opacity = 0.2;
    scene.environmentIntensity = dc ? 0.38 : 0.85;
    hemi.intensity = dc ? 0.18 : 0.55;
    hemi.color.set(dc ? '#9FB6FF' : '#ffffff');
    key.intensity = dc ? 1.3 : 2.1;
    key.color.set(dc ? '#DDE6FF' : '#ffffff');
    fill.intensity = dc ? 0.9 : 0.55;
    fill.color.set(dc ? '#5B7CFF' : '#E4EBFF');
    renderer.toneMappingExposure = dc ? 1.1 : 1.02;
    scene.fog = dc ? new THREE.Fog('#0B1019', 9, 26) : null;
  }

  /* ---------- Loop ---------- */
  const clock = new THREE.Clock();
  let viewShift = 0;
  function resize() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    // Bildmitte leicht nach rechts verschieben, damit das Kennzahlen-Panel nichts verdeckt
    viewShift = w > 900 ? Math.min(140, w * 0.1) : 0;
    if (viewShift) camera.setViewOffset(w, h, -viewShift, 26, w, h); else camera.setViewOffset(w, h, 0, 24, w, h);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (tween) {
      tween.t += dt / tween.dur; const k = ease(Math.min(1, tween.t));
      camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
      if (tween.t >= 1) tween = null;
    }
    controls.update();
    for (const d of doorList) {
      const u = d.userData.door;
      if (Math.abs(u.target - u.cur) > 0.0005) { u.cur += (u.target - u.cur) * Math.min(1, dt * 5.5); d.rotation.y = u.sign * u.cur; }
    }
    for (const f of fanList) f.rotation.y += dt * f.userData.spin;
    for (const l of leds) {
      const on = l.steady ? 1 : ((Math.sin(t * l.speed + l.phase) + Math.sin(t * l.speed * 2.7 + l.phase * 3)) * 0.5 + 0.5 < l.duty ? 1 : 0.12);
      l.m.color.copy(l.base).multiplyScalar(on);
    }
    processHover();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }
  loop();

  // Vorschaubild einer beliebigen Konfiguration (eigene Szene, beeinflusst die Hauptansicht nicht)
  const thumbScene = new THREE.Scene();
  thumbScene.environment = scene.environment; thumbScene.environmentIntensity = 0.9;
  { const h2 = new THREE.HemisphereLight(0xffffff, 0x8b909a, 0.6); const k2 = new THREE.DirectionalLight(0xffffff, 2.2); k2.position.set(3, 6, 5); k2.castShadow = true; k2.shadow.mapSize.set(1024, 1024);
    const sc = k2.shadow.camera; sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -4; sc.far = 20; k2.shadow.bias = -0.0005; k2.shadow.normalBias = 0.02;
    const f2 = new THREE.DirectionalLight(0xe4ebff, 0.5); f2.position.set(-4, 3, -2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.16 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
    thumbScene.add(h2, k2, f2, fl); }
  const thumbRoot = new THREE.Group(); thumbScene.add(thumbRoot);
  function thumbnail(s, { w = 640, h = 800, view = 'iso', bg = null } = {}) {
    clearGroup(thumbRoot);
    const nRow = s.racksPerRow, rows = s.rows, W = mm(s.width), D = mm(s.depth), aisle = 1.2;
    for (let r = 0; r < rows; r++) {
      let rotate = false, zc = 0;
      if (rows === 2) { const hot = s.containment === 'hot'; if (r === 0) { zc = aisle / 2 + D / 2; rotate = !hot; } else { zc = -(aisle / 2 + D / 2); rotate = hot; } }
      for (let i = 0; i < nRow; i++) {
        let lw = s.sides !== 'bay' || i === 0, rw = s.sides !== 'bay' || i === nRow - 1; if (rotate) [lw, rw] = [rw, lw];
        const rack = buildRack(s, { leftWall: lw, rightWall: rw, detail: nRow * rows <= 2, cables: nRow * rows <= 2 });
        rack.position.set(-nRow * W / 2 + W * (i + 0.5), 0, zc);
        if (rotate) rack.rotation.y = Math.PI;
        thumbRoot.add(rack);
      }
    }
    if (s.containment !== 'none') buildContainment(s, nRow * W, aisle, thumbRoot);
    const bb = new THREE.Box3().setFromObject(thumbRoot), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(28, w / h, 0.05, 100);
    const dir = new THREE.Vector3(...VIEWS[view]).normalize();
    const vF = THREE.MathUtils.degToRad(cam.fov), hF = 2 * Math.atan(Math.tan(vF / 2) * cam.aspect);
    const dist = (size.length() / 2) / Math.sin(Math.min(vF, hF) / 2) * 0.96;
    cam.position.copy(c).add(dir.multiplyScalar(dist)); cam.lookAt(c);
    const prevSize = renderer.getSize(new THREE.Vector2());
    renderer.setSize(w, h, false);
    renderer.setClearColor(bg || 0x000000, bg ? 1 : 0);
    renderer.render(thumbScene, cam);
    const url = renderer.domElement.toDataURL('image/png');
    renderer.setClearColor(0x000000, 0);
    clearGroup(thumbRoot);
    resize();
    return url;
  }

  function snapshot(view = 'iso', w = 900, h = 1200) {
    const prevPos = camera.position.clone(), prevT = controls.target.clone();
    const prevDims = dimsGroup.visible;
    dimsGroup.visible = false; selBoxes.forEach(b => b.visible = false);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.clearViewOffset(); camera.updateProjectionMatrix();
    const cv = currentView; tween = null; fit(0, view); currentView = cv;
    renderer.setClearColor(opts.env === 'dc' ? 0x0d121b : 0xeef0f3, 1);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    renderer.setClearColor(0x000000, 0);
    resize();
    camera.position.copy(prevPos); controls.target.copy(prevT); controls.update();
    dimsGroup.visible = prevDims; selBoxes.forEach(b => b.visible = true);
    return url;
  }

  return {
    update, fit, highlight, snapshot, setEnv, thumbnail, resize,
    setView(v) { controls.autoRotate = false; fit(800, v); },
    setOpt(k, v) { opts[k] = v; if (k === 'autoRotate') controls.autoRotate = v; else applyToggles(); },
    getOpt: k => opts[k],
    onPick(fn) { onPick = fn; },
    ready() { document.getElementById('loader').classList.add('hide'); },
  };
})();
