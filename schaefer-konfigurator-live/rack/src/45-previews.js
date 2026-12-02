/* =====================================================================
   PRODUKTBILDER – echte 3D-Vorschauen je Artikel
   Jedes Bild entsteht aus demselben 3D-Modell wie im Konfigurator: das
   betreffende Bauteil wird aus einem passend dimensionierten Schrank
   herausgelöst (Dach, Seitenwände, Sockel, Tür …) oder direkt gebaut.
   Eigener kleiner Renderer, Warteschlange, Zwischenspeicher.
   ---------------------------------------------------------------------
   Inhalt (alles im Modul Previews)
     1. Eigener kleiner Renderer: init(), release() nach kurzer Ruhe
     2. Bauteile aus einem Referenzschrank herauslösen (refState, extract) oder direkt bauen (build)
     3. Bild ausrichten und rendern (frameAndRender)
     4. Warteschlange (pump) und Anfrage (request), sichtbare Bilder nachladen (observe), vergiss()
   ===================================================================== */
const Previews = (() => {
  const W = 500, H = 300;
  let renderer = null, scene = null, camera = null, envRT = null, lost = false, idleT = null;
  const cache = new Map(), waiting = new Map(), queue = [];
  let running = false;

  // Eigener kleiner Grafikkontext – nur solange Bilder entstehen. Nach kurzer Ruhe wird er vollständig freigegeben
  // (entlastet den Grafikspeicher der 3D-Bühne); geht er verloren, wird neu aufgebaut statt schwarze Bilder zu speichern.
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
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }, false);
    renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene(); scene.background = new THREE.Color('#EEF0F2');
    // Softbox-Umgebung (vereinfachte Fassung des Studios der Bühne)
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

  /* ---------- Bauteile aus einem Referenzschrank herauslösen ---------- */
  const heFor = (series, hMm) => { const t = SERIES[series].heightMm; const e = Object.entries(t).find(([, v]) => v === hMm); return e ? +e[0] : null; };
  function refState(p, extra = {}) {
    const f = p.fits || {}; const series = (f.series && f.series.find(x => x !== 'nt')) || (f.series && f.series[0]) || 'is1';
    const w = Array.isArray(f.w) ? f.w[0] : f.w, he = f.he || (f.h ? heFor(series, f.h) : null);
    return normalize({ ...clone(BASE_STATE), series, width: w || (series === 'px' ? 800 : 600), depth: f.d || (series === 'px' ? 1000 : 1000), he: he || (series === 'px' ? 43 : 43), color: '7035', devices: [], pdu: { cls: 'none', count: 1, id: null }, rms: 'none', sensors: {}, accessories: {}, fire: 'none', ...extra });
  }
  function extract(st, pred, all = false) {
    const cab = RackModel.cabinet(st, { leftWall: true, rightWall: true, detail: false, cables: false, rackId: 'pv', bayed: false });
    cab.updateMatrixWorld(true);
    const hits = []; cab.traverse(o => { if (o !== cab && pred(o) && !hits.some(h => { let q = o.parent; while (q) { if (q === h) return true; q = q.parent; } return false; })) hits.push(o); });
    if (!hits.length) return cab;
    const g = new THREE.Group();
    for (const o of (all ? hits : hits.slice(0, 1))) { const m = o.matrixWorld.clone(); o.removeFromParent(); m.decompose(o.position, o.quaternion, o.scale); g.add(o); }
    return g;
  }
  const named = re => o => re.test(o.name || '');
  const cream = () => memo('pvCream', () => new THREE.MeshStandardMaterial({ name: 'PVC cremeweiß', color: '#EDE7D8', roughness: 0.6 }));
  const { memo, mesh, box, rbox, cyl, M, powder } = GFX;
  const DEV_ALIAS = { blank3: 'blank2', blank5: 'blank2', drawer2: 'drawer1', fanCtrl: 'tempDisplay', shelf1: 'shelf', shelf2: 'shelf', shelfPull2: 'shelfPull', pduEasyNet: 'pdu19' };
  function device(type, color = '7035') { const t = DEVICES[type] ? type : DEV_ALIAS[type]; if (!t || !DEVICES[t]) return null; return Devices.create({ id: 'pv', type: t, u: 1 }, { depth: mm(Math.min(DEVICES[t].d, 800)), color }); }
  function doorType(name) { return /perforiert/i.test(name) ? 'perf' : /Glas|Sicht/i.test(name) ? 'glass' : /Rückwand/i.test(name) ? 'backwall' : 'steel'; }

  function build(p) {
    const n = p.name || '', model = p.model || (p.device ? 'dev:' + p.device : '');
    if (p.cat === 'rack' && p.rackState) return null;
    if (model.startsWith('dev:')) return device(model.slice(4));
    if (p.pdu) {
      if (p.pdu.mount === '19') return device('pdu19');
      const len = Math.min(mm(p.pdu.len), 1.9), g = RackModel.pduVertical(p, len, 0); g.rotation.z = Math.PI / 2; g.rotation.x = -0.35; return g;
    }
    switch (model) {
      case 'roofClosed': return extract(refState(p, { roof: 'closed' }), named(/^Dach/));
      case 'roofEntry': return extract(refState(p, { roof: 'entry' }), named(/^Dach/));
      case 'roofFans': { const g = extract(refState(p, { cooling: 'roof4' }), o => /^Dach|Lüfter/.test(o.name || ''), true); return g; }
      case 'sidePanels': return extract(refState(p), named(/^Seitenwände$/));
      case 'plinth': case 'plinthVent': case 'plinth200': case 'plinth200Vent': return extract(refState(p, { base: model }), named(/^Sockel/));
      case 'castors': { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const c = mesh(GFX.castor(i < 2), M.vc); c.position.set((i % 2) * mm(160), 0, Math.floor(i / 2) * mm(160)); g.add(c); } return g; }
      case 'feet': { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const f = mesh(GFX.levelFoot(), M.vc); f.position.set((i % 2) * mm(90), 0, Math.floor(i / 2) * mm(90)); g.add(f); } return g; }
      case 'rubberFeet': { const g = new THREE.Group(); for (let i = 0; i < 4; i++) g.add(mesh(cyl(mm(12), mm(14), mm(11), 24), M.rubber).translateX(i * mm(40))); return g; }
      case 'backCooler': case 'ivu': return extract(refState(p, { cooling: 'backCooler', backCoolerIVU: model === 'ivu', he: 43, depth: 1200 }), named(/^BackCooler$/));
      case 'slotIn': return extract(refState(p, { cooling: 'slotIn', he: 43, depth: 1200 }), named(/^Slot-InCooler/));
      case 'wallCooler': return extract(refState(p, { cooling: 'wallCooler', he: 43, depth: 1000 }), named(/WallCooler/));
      case 'manifold': return extract(refState(p, { cooling: 'dlc', he: 47, depth: 1200 }), named(/^Manifoldsystem/));
      case 'filterFanS': return extract(refState(p, { series: 'is1ip54', cooling: 'filter', doorFront: 'glass', doorRear: 'steel' }), named(/^Filterlüfter \(Zuluft\)/));
      case 'filterFanL': return extract(refState(p, { series: 'is1ip54', cooling: 'filterL', doorFront: 'glass', doorRear: 'steel' }), named(/^Filterlüfter \(Zuluft\)/));
      case 'sideCooler': case 'sideCoolerDX': { const key = /HPC/i.test(n) ? 'hpc60' : /DX/i.test(n) ? 'dx28' : /40/.test(n) ? 'ent40' : /Economy.*10|10 kW/i.test(n) ? 'eco10' : /Economy/i.test(n) ? 'eco30' : 'ent30'; return RackModel.sideCoolerUnit(normalize({ ...clone(BASE_STATE), he: 47, depth: 1200, color: '9005' }), key); }
      case 'light': { const g = new THREE.Group(); g.add(mesh(rbox(mm(448), mm(26), mm(54.5), mm(4)), memo('ral9006', () => new THREE.MeshStandardMaterial({ color: '#A5A8A6', metalness: 0.8, roughness: 0.35 })))); g.add(mesh(box(mm(420), mm(2), mm(40)), memo('ledWhite', () => new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFFFFF', emissiveIntensity: 3 }))).translateY(-mm(13))); g.rotation.x = 0.6; return g; }
      case 'probe': case 'adaptiveSensor': { const g = new THREE.Group(); g.add(mesh(box(mm(18), mm(60), mm(18)), cream())); g.add(mesh(box(mm(10), mm(8), mm(12)), M.portInner).translateY(-mm(26)).translateZ(mm(3))); const c = mesh(cyl(mm(2.2), mm(2.2), mm(160), 8), M.hoseBlack); c.position.set(0, -mm(110), 0); g.add(c); return g; }
      case 'smoke': { const g = new THREE.Group(); g.add(mesh(cyl(mm(50), mm(50), mm(30), 48), cream())); g.add(mesh(cyl(mm(38), mm(44), mm(15), 48), cream()).translateY(-mm(22))); g.rotation.x = 0.5; return g; }
      case 'pir': return mesh(rbox(mm(57), mm(105), mm(40), mm(8)), cream());
      case 'rms442': return device('rms442');
      case 'ntFan': { const g = new THREE.Group(); g.add(mesh(box(mm(360), mm(1.25), mm(120)), powder('7035'))); for (let i = 0; i < 2; i++) { const f = GFX.fanUnit(80); f.rotation.x = -Math.PI / 2; f.position.set((i - 0.5) * mm(160), -mm(14), 0); g.add(f); } return g; }
      case 'vcm': { const st = refState(p, { width: 800 }); st.accessories = {}; const id = P.find(x => /Kabelmanager vertikal/.test(x.name))?.id; if (id) st.accessories[id] = 1; return extract(st, named(/Kabelmanager vertikal/)); }
      case 'airSeal': { const st = refState(p, { width: 800 }); const id = P.find(x => /Schott|Air-Seal|Luftleit/i.test(x.name))?.id; if (id) st.accessories[id] = 1; return extract(st, named(/Luftschottung/), true); }
      case 'slideDoor': case 'aisleRoof': case 'aisleLed': { const s = normalize({ ...clone(BASE_STATE), rows: 2, racksPerRow: 3, sides: 'bay', containment: 'cold', aisleDoor: /Flügel/i.test(n) ? 'swing' : /auto|elektr/i.test(n) ? 'slideElec' : 'slideMech', depth: 1200 }); const g = new THREE.Group(); RackModel.containment(s, mm(1800), mm(1200), mm(2210), g); return g; }
      case 'chiller': case 'protectaCool': { const g = new THREE.Group(); g.add(mesh(rbox(1.1, 0.9, 0.7, 0.02), powder('7035'))); for (let i = 0; i < 2; i++) { const f = GFX.fanUnit(200); f.rotation.x = -Math.PI / 2; f.scale.setScalar(1.9); f.position.set((i - 0.5) * 0.5, 0.46, 0); g.add(f); } g.add(mesh(box(0.9, 0.5, 0.02), memo('coilGrey', () => new THREE.MeshStandardMaterial({ color: '#8C939A', metalness: 0.6, roughness: 0.4 }))).translateZ(0.36)); return g; }
      case 'iflex': case 'easynet': case 'xflex': return null;
    }
    // Ohne hinterlegtes Modell: über die Bezeichnung zuordnen
    const zinc = M.zincIn;
    if (/Austrittsfilter/i.test(n)) return extract(refState(p, { series: 'is1ip54', cooling: /250/.test(n) ? 'filterL' : 'filter', doorFront: 'glass', doorRear: 'steel' }), named(/^Austrittsfilter/));
    if (/Lüfter/i.test(n) && p.cat === 'cooling') { const f = GFX.fanUnit(/165|200/.test(n) ? 160 : 120); f.rotation.y = 0.5; return f; }
    if (/Erdung/i.test(n)) { const g = new THREE.Group(); for (let i = 0; i < 4; i++) g.add(GFX.earthStrap(new THREE.Vector3(i * mm(70), 0, 0), new THREE.Vector3(i * mm(70) + mm(30), mm(160), 0))); g.add(mesh(box(mm(260), mm(10), mm(5)), M.copper).translateX(mm(110)).translateY(mm(170))); return g; }
    if (/Anreih/i.test(n)) { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const a = mesh(box(mm(80), mm(40), mm(3)), zinc); a.position.set(i * mm(100), 0, 0); g.add(a); const b2 = mesh(box(mm(3), mm(40), mm(30)), zinc); b2.position.set(i * mm(100) + mm(40), 0, mm(15)); g.add(b2); } g.add(mesh(box(mm(360), mm(8), mm(8)), M.seal).translateX(mm(150)).translateY(-mm(40))); return g; }
    if (/C-Profil|C-Schiene/i.test(n)) { const sh = new THREE.Shape(); const a = mm(40), b = mm(20), t = mm(2); sh.moveTo(0, 0); sh.lineTo(a, 0); sh.lineTo(a, b); sh.lineTo(a - mm(8), b); sh.lineTo(a - mm(8), b - t); sh.lineTo(a - t, b - t); sh.lineTo(a - t, t); sh.lineTo(t, t); sh.lineTo(t, b - t); sh.lineTo(mm(8), b - t); sh.lineTo(mm(8), b); sh.lineTo(0, b); sh.lineTo(0, 0); const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false }); const g = new THREE.Group(); for (let i = 0; i < 2; i++) g.add(mesh(geo, zinc).translateX(i * mm(60))); g.rotation.y = Math.PI / 2; return g; }
    if (/Kabelrinne|Kabelkanal/i.test(n)) { const g = new THREE.Group(); g.add(mesh(box(mm(100), 0.9, mm(2)), powder('7035'))); for (const sx of [-1, 1]) g.add(mesh(box(mm(2), 0.9, mm(60)), powder('7035')).translateX(sx * mm(50)).translateZ(mm(30))); return g; }
    if (/Kabelmanager horizontal 2/i.test(n)) return device('hcm1');
    if (/Überlängenablage/i.test(n)) return device('cable');
    if (/Netzkabel/i.test(n)) { const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 3.2; pts.push(new THREE.Vector3(Math.cos(a) * mm(80), i * mm(3), Math.sin(a) * mm(80))); } const g = new THREE.Group(); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, mm(3.5), 8), M.hoseBlack)); g.add(mesh(box(mm(24), mm(18), mm(40)), M.plasticBlack).translateX(mm(80)).translateZ(mm(20))); return g; }
    if (/extension unit|Erweiterung/i.test(n) && p.cat === 'monitor') return device('rms');
    if (/leak cable|Leckage/i.test(n)) { const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 5; const r = mm(60) + i * mm(1.2); pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); } return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, mm(3), 8), cream()); }
    if (/Gleitschiene/i.test(n)) { const g = new THREE.Group(); for (const sx of [-1, 1]) g.add(mesh(box(mm(30), mm(40), 0.6), zinc).translateX(sx * mm(220))); return g; }
    if (/PX Tür|PX.*Tür/i.test(n)) { const st = normalize({ ...clone(BASE_STATE), series: 'px', width: 600, he: 25, depth: 800 }); const leaf = RackModel.doorLeaf({ w: mm(516), h: mm(1100), type: doorType(n), color: '7035', leafDir: 1, lock: 'std', series: 'px', points: 1, hinges: 2, perf: SERIES.px.perf, handleY: 0, t: 20 }); return leaf; }
    if (/Griff für Profilhalbzylinder/i.test(n)) return RackModel.handleFor('cyl', 'is1');
    if (/Freikühler|Kaltwassersatz|Chiller/i.test(n)) return build({ ...p, model: 'chiller' });
    if (/Powerbox|USV/i.test(n)) return device('ups3');
    if (/Thermostat|Türkontaktschalter|Strömungssensor/i.test(n)) { const g = new THREE.Group(); g.add(mesh(rbox(mm(60), mm(80), mm(35), mm(4)), M.plasticGrey)); g.add(mesh(cyl(mm(14), mm(14), mm(8), 24), M.plasticBlack).rotateX(Math.PI / 2).translateY(mm(20))); return g; }
    if (/Sensor.*Smart PDU|Temp.-\/Feuchte/i.test(n)) return build({ ...p, model: 'probe' });
    if (p.cat === 'security') {
      const k = /Wireless/i.test(n) ? 'eWireless' : /Wired/i.test(n) ? 'eWired' : /Stand-?Alone/i.test(n) ? 'eStandalone' : /1150|e-lock/i.test(n) ? 'eBasic' : /Zylinder|Griff/i.test(n) ? 'cyl' : null;
      if (k) { const g = RackModel.handleFor(k, 'is1'); g.scale.setScalar(1); return g; }
      if (/TITANUS/i.test(n)) return device(/1 HE/.test(n) ? 'fire1' : 'fire');
    }
    if (/Tür/.test(n) && p.cat === 'acc') {
      const st = refState(p); const S = SERIES[st.series];
      const w = mm(st.width - 3), h = mm(rackHeightMm(st) - 5);
      const leaf = RackModel.doorLeaf({ w, h, type: doorType(n), color: /9005|schwarz/i.test(n) ? '9005' : '7035', leafDir: 1, lock: 'std', series: st.series, points: 4, hinges: h > 1.5 ? 3 : 2, perf: S.perf, handleY: 0 });
      const g = new THREE.Group(); leaf.position.x = -w / 2; g.add(leaf); return g;
    }
    if (/Seitenwand|Seitenteil/i.test(n)) return extract(refState(p), named(/^Seitenwände$/));
    if (/^IS-1 Dach|Dach /i.test(n) && p.cat === 'acc') return extract(refState(p), named(/^Dach/));
    if (/Sockel/i.test(n)) return extract(refState(p, { base: /belüftet|perforiert/i.test(n) ? 'plinthVent' : 'plinth' }), named(/^Sockel/));
    if (/Bodenmodul|Bodenblech/i.test(n)) { const st = refState(p); st.accessories = { [p.id]: 1 }; return extract(st, named(/^Bodenmodul/)); }
    if (/19"-Profil|Lochwinkel|19"-Ebene|Einbauholm/i.test(n)) return extract(refState(p), named(/^19"-Profile/));
    if (/Micro|Mini/i.test(n) && p.cat === 'edge') { const s = normalize({ ...clone(BASE_STATE), he: 43, depth: 1200, width: 800, color: '9005', devices: BUILTIN_PRESETS.dc.state.devices }); const g = new THREE.Group(); const r = RackModel.cabinet(s, { leftWall: true, rightWall: true, detail: false, cables: false, rackId: 'pv' }); g.add(r); if (/Mini/i.test(n)) { const sc = RackModel.sideCoolerUnit(s, 'eco10'); sc.position.x = mm(550); g.add(sc); } return g; }
    return null;
  }

  function frameAndRender(obj) {
    scene.add(obj); obj.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(obj); if (b.isEmpty()) { scene.remove(obj); return null; }
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const dir = new THREE.Vector3(0.85, 0.55, 1.25).normalize();
    // Hüllkugel: Objekt vollständig im Bild, Langteile etwas enger
    const r = s.length() / 2 + 0.002;
    const dist = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * (Math.max(s.x, s.z) > s.y * 3 ? 0.78 : 0.92);
    camera.position.copy(c).addScaledVector(dir, dist); camera.near = dist / 50; camera.far = dist * 20; camera.updateProjectionMatrix(); camera.lookAt(c);
    renderer.render(scene, camera);
    const url = isLost() ? LOST : renderer.domElement.toDataURL('image/jpeg', 0.86);
    scene.remove(obj);
    return isLost() ? LOST : url;
  }
  const LOST = {};
  function pump() {
    if (running || !queue.length) return;
    running = true;
    const step = () => {
      const id = queue.shift();
      if (id != null && !cache.has(id)) {
        const p = PRODUCT_INDEX.get(id) || (String(id).startsWith('dev:') ? { id, model: id, name: '' } : null);   // Geräte der Bestückung
        let url = null;
        try { init(); const obj = p ? build(p) : null; url = obj ? frameAndRender(obj) : null; } catch (e) { console.warn('Vorschau', id, e); if (isLost()) url = LOST; }
        if (url === LOST) {
          // Grafikkontext verloren: nichts speichern, Kontext neu aufbauen und später erneut versuchen
          queue.unshift(id); release(); running = false; setTimeout(pump, 1500); return;
        }
        cache.set(id, url);
        if (url) Projects.meta(PV_VER + id, url).catch(() => {});
        (waiting.get(id) || []).forEach(fn => { try { fn(url); } catch (e) { console.warn(e); } }); waiting.delete(id);
      }
      if (queue.length) setTimeout(step, 0); else { running = false; clearTimeout(idleT); idleT = setTimeout(release, 12000); }
    };
    setTimeout(step, 0);
  }
  const PV_VER = 'pv6:';
  async function fromStore(id) { try { return await Projects.meta(PV_VER + id); } catch (e) { return null; } }
  // Echtes Foto (ANTEROS) vor dem berechneten Vorschaubild
  const foto = id => { const p = typeof productById === 'function' ? productById(id) : null; return (p && p.foto) || ''; };
  function request(id, cb) {
    if (foto(id)) { cb(foto(id)); return; }
    if (cache.has(id)) { cb(cache.get(id)); return; }
    fromStore(id).then(url => { if (url) { cache.set(id, url); cb(url); } else request2(id, cb); });
  }
  function request2(id, cb) {
    if (cache.has(id)) { cb(cache.get(id)); return; }
    if (!waiting.has(id)) waiting.set(id, []); waiting.get(id).push(cb);
    if (!queue.includes(id)) queue.push(id);
    pump();
  }
  // Sichtbare Bilder befüllen (Lazy-Loading über IntersectionObserver)
  let io = null;
  function observe(root) {
    if (!io) io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target; io.unobserve(el);
        const id = el.dataset.pv;
        request(id, url => { if (url && el.dataset.pv === id) { el.innerHTML = `<img src="${url}" alt="">`; el.classList.add('has'); } });
      }
    }, { rootMargin: '300px' });
    root.querySelectorAll('[data-pv]').forEach(el => { if (el.classList.contains('has')) return; if (foto(el.dataset.pv)) { el.innerHTML = `<img src="${foto(el.dataset.pv)}" alt="" class="foto">`; el.classList.add('has', 'foto'); return; } if (cache.has(el.dataset.pv)) { const u = cache.get(el.dataset.pv); if (u) { el.innerHTML = `<img src="${u}" alt="">`; el.classList.add('has'); } } else io.observe(el); });
  }
  // Alle Produktbilder im Leerlauf vorberechnen (bricht ab, sobald der Nutzer interagiert, und setzt später fort)
  async function prefetchAll(isBusy = () => false) {
    for (const p of P) {
      if (cache.has(p.id)) continue;
      const url = await fromStore(p.id);
      if (url) { cache.set(p.id, url); continue; }
      await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 2000 }));
      while (isBusy()) await new Promise(r => setTimeout(r, 800));
      await new Promise(r => request2(p.id, r));
    }
  }
  /** Bild eines Artikels neu bestimmen (z. B. nach einer Zuordnung im Bearbeiten-Modus): Merker und gezeigte Bilder verwerfen */
  function vergiss(id) {
    cache.delete(id);
    document.querySelectorAll('[data-pv]').forEach(el => { if (el.dataset.pv === id) { el.classList.remove('has', 'foto'); el.innerHTML = ''; } });
    observe(document.body);
  }
  return { request, observe, cache, build, prefetchAll, vergiss };
})();
