/* =====================================================================
   Rack-Modelladapter für den gemeinsamen Produktviewer
   Inhalt: Katalogansichten, Türkinematik, Serverräume und Schwenkbereiche.
   Kamera, Cursorzoom, Rendern, Schatten, Punkte und Exporte: product-stage.js.
   ===================================================================== */
const RackStageAdapter = (() => {
  const Doors = createRackDoors(THREE);
  let baseBox, r0Box, r0, root, poseForBox;
function createRackScenery({ container: scenery }) {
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
    spot.position.y = -0.002; spot.renderOrder = -1; spot.name = 'Studioboden'; spot.visible = false; scenery.add(spot);   // Studio: nahtlose Hohlkehle (Hintergrundfarbe), nur Schatten auf dem Boden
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
}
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
  function shotPose(id, context) {
    ({ baseBox, r0Box, r0, root, poseForBox } = context); const { aspect } = context;
    const sh = SHOTS[id]; if (!sh || !baseBox || baseBox.isEmpty()) return null;
    if (mirrored(id) && r0Box) {
      const p = anchorPoint(sh.detail); if (!p) return null;
      const c0 = r0Box.getCenter(new THREE.Vector3()); p.x = 2 * c0.x - p.x; p.z = 2 * c0.z - p.z;
      const box = new THREE.Box3().setFromCenterAndSize(p, new THREE.Vector3(sh.r * 2, sh.r * 2, sh.r * 2));
      return poseForBox(box, [-sh.dir[0], sh.dir[1], -sh.dir[2]], 1, Math.min(1.5, aspect));
    }
    let box = sh.rack && r0Box ? r0Box.clone() : baseBox.clone(), pad = sh.pad || 1.06;
    if (sh.detail) { const p = anchorPoint(sh.detail); if (!p) return null; box = new THREE.Box3().setFromCenterAndSize(p, new THREE.Vector3(sh.r * 2, sh.r * 2, sh.r * 2)); pad = 1; }
    // NT Box Slimline: Glastür sitzt seitlich – Innenraum von links vorne zeigen
    if (id === 'open' && typeof App !== 'undefined' && App.state && App.state.series === 'nt' && App.state.ntVariant === 'slim') return poseForBox(box, [-1, 0.22, 0.62], pad, Math.min(1.5, aspect));
    else if (sh.upper) { const hh = box.max.y - box.min.y; box.min.y = box.max.y - hh * sh.upper; }   // Dach: oberer Teil des Schranks
    else { const hh = box.max.y - box.min.y; box.max.y += hh * 0.02; box.min.y -= hh * 0.08; }   // unten Platz für die Werkzeugleiste
    return poseForBox(box, sh.dir, pad, Math.min(1.5, aspect));
  }
  function anchors(context) {
    ({ baseBox, r0Box, r0, root } = context);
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
    function drawSwings({ Doors, swingGroup, M }) {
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

  return { doors: Doors, shots: SHOTS, shotPose, shotDoors, anchors, drawSwings, createScenery: createRackScenery,
    bindModel(group) { rackPresentation(THREE, group, Doors.list, productOf(App.state)?.modelSettings); GFX.innenraumMarkieren(group, { lochtuerVorn: App.state.doorFront === 'perf' }); },
  };
})();
const Stage = createProductStage({ GFX, getApp: () => App, adapter: RackStageAdapter, studio: true });
// Drückpunkt und Klick auf die Tür selbst wirken gleich: Tür öffnen bzw. schließen, Türen-Knopf mitführen
const syncDoorUi = () => setTimeout(() => { const any = Stage.Doors.list.some(d => d.target > 0.01); App.ui.doors = any; $('#tDoors').setAttribute('aria-pressed', any); Shell.scenePanel.refresh(); }, 0);
Stage.onHotspot(({ anim }) => { const d = Stage.Doors.list.find(d => d.id === anim); if (d) { Stage.Doors.toggle(d); Stage.invalidate(true); syncDoorUi(); } });
