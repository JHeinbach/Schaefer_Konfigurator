/* =====================================================================
   DEVICES – 19"-Einbaugeräte und Rack-Zubehör als echte Geometrie
   Ursprung je Gerät: Mitte der 19"-Ebene (Vorderkante Montagewinkel),
   y = Unterkante der untersten HE, +z = Front (zum Betrachter).
   Kundengeräte (Server, Switches …) sind herstellerneutrale Stellvertreter
   mit realen Normmaßen; SCHÄFER-Zubehör ist nach Datenblatt modelliert.
   ---------------------------------------------------------------------
   Inhalt (alles im Modul Devices)
     1. bake(): Teilmeshes nach Material zusammenführen (weniger Zeichenaufrufe)
     2. Bauteil-Bausteine mit Vertex-Farben (RJ45, SFP, Netzteil, LEDs …)
     3. Gerätetypen: Server, Switches, Patchfelder, PDUs, Fachböden, Blindplatten …
     4. Öffentliche Fabrik create(type) mit Vorlagen-Zwischenspeicher
   ===================================================================== */
const Devices = (() => {
  const { M, box, rbox, cyl, mesh, mat4, mergeColored, holedPlate, rectPath, circlePath, slotPath, ledMat, plane, memo, textTex } = GFX;
  const EAR_W = 482.6, BODY_W = 438;

  /* ---------- Bake: Teilmeshes nach Material zusammenführen ---------- */
  function bake(group, name) {
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const buckets = new Map(), keep = [];
    group.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (o.userData.keep) { keep.push(o); return; }
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const m = o.material; let b = buckets.get(m); if (!b) { b = []; buckets.set(m, b); } b.push(g);
    });
    const out = new THREE.Group(); out.name = name;
    for (const [m, geos] of buckets) {
      const needColor = !!m.vertexColors, needUv = !!(m.map || m.alphaMap);
      const clean = geos.map(g => {
        for (const k of Object.keys(g.attributes)) {
          if (k === 'position' || k === 'normal') continue;
          if (k === 'uv' && needUv) continue;
          if (k === 'color' && needColor) continue;
          g.deleteAttribute(k);
        }
        if (g.attributes.normal && g.attributes.normal.array instanceof Int8Array) { const n = g.attributes.normal; const f = new Float32Array(n.count * 3); for (let i = 0; i < n.count * 3; i++) f[i] = n.array[i] / 127; g.setAttribute('normal', new THREE.BufferAttribute(f, 3)); }
        if (needUv && !g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (needColor && !g.attributes.color) { const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
        return g;
      });
      const merged = mergeGeometries(clean, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mm2 = new THREE.Mesh(merged, m); mm2.name = `${name} · ${m.name || 'Material'}`; out.add(mm2);
    }
    for (const k of keep) { k.updateMatrixWorld(); const c = k.clone(); c.matrix.multiplyMatrices(inv, k.matrixWorld); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); }
    return out;
  }

  /* ---------- Bauteil-Bausteine (Vertex-Farben, gemerged) ---------- */
  // RJ45-Buchse (geschirmt): Metallrahmen, Öffnung, Rastnase, Kontaktfedern
  const rj45Parts = (x, y, z, up = true, frame = '#8F959B') => {
    const P = [];
    P.push([new THREE.BoxGeometry(mm(14.6), mm(13.2), mm(1.2)), frame, mat4(x, y, z)]);
    P.push([new THREE.BoxGeometry(mm(11.8), mm(8.4), mm(2)), '#050506', mat4(x, y + mm(up ? -1 : 1), z + mm(0.1))]);
    P.push([new THREE.BoxGeometry(mm(6.2), mm(3.4), mm(2)), '#050506', mat4(x, y + mm(up ? 4.6 : -4.6), z + mm(0.1))]);
    for (let i = 0; i < 8; i++) P.push([new THREE.BoxGeometry(mm(0.5), mm(1.5), mm(0.4)), '#C9A43A', mat4(x - mm(4.2) + i * mm(1.2), y + mm(up ? -4.2 : 4.2), z + mm(0.9))]);
    return P;
  };
  const sfpParts = (x, y, z) => [
    [new THREE.BoxGeometry(mm(14.2), mm(9.6), mm(1)), '#B3B8BD', mat4(x, y, z)],
    [new THREE.BoxGeometry(mm(12.4), mm(7.6), mm(1.6)), '#050506', mat4(x, y, z + mm(0.1))],
  ];
  const lcDuplex = (x, y, z, color = '#1B5FD6') => [
    [new THREE.BoxGeometry(mm(12.8), mm(9.6), mm(3)), color, mat4(x, y, z)],
    [new THREE.BoxGeometry(mm(4.6), mm(4.6), mm(3.4)), '#050506', mat4(x - mm(3.1), y, z)],
    [new THREE.BoxGeometry(mm(4.6), mm(4.6), mm(3.4)), '#050506', mat4(x + mm(3.1), y, z)],
  ];
  // 2,5"-Laufwerksträger (hochkant, 2 HE) bzw. quer (1 HE)
  const sffCarrier = (x, y, z, w, h, ledColor = '#39FF7A') => {
    const P = [];
    P.push([new THREE.BoxGeometry(w - mm(0.8), h - mm(0.8), mm(2.4)), '#2A2C31', mat4(x, y, z + mm(1.2))]);
    const vertical = h > w;
    const handleW = vertical ? w - mm(4) : w * 0.62, handleH = vertical ? h * 0.62 : h - mm(4);
    P.push([new THREE.BoxGeometry(handleW, handleH, mm(1.6)), '#17181B', mat4(x + (vertical ? 0 : w * 0.14), y - (vertical ? h * 0.1 : 0), z + mm(3))]);
    // Lüftungsschlitze auf dem Griff
    const n = vertical ? 7 : 5;
    for (let i = 0; i < n; i++) P.push([new THREE.BoxGeometry(vertical ? handleW * 0.66 : mm(1), vertical ? mm(1) : handleH * 0.6, mm(0.4)), '#08090A',
      mat4(x + (vertical ? 0 : w * 0.14 - handleW * 0.36 + i * handleW * 0.18), y - (vertical ? h * 0.1 + handleH * 0.36 - i * handleH * 0.12 : 0), z + mm(3.9))]);
    // Entriegelung
    P.push([new THREE.BoxGeometry(vertical ? w * 0.55 : mm(4), vertical ? mm(4) : h * 0.55, mm(1.2)), '#E0A43A', mat4(x + (vertical ? 0 : -w / 2 + mm(5)), y + (vertical ? h / 2 - mm(5) : 0), z + mm(3.1))]);
    return { parts: P, leds: [[x + (vertical ? -w * 0.2 : w / 2 - mm(4)), y + (vertical ? h / 2 - mm(10) : h / 2 - mm(3)), z + mm(3.2), 'g'], [x + (vertical ? w * 0.2 : w / 2 - mm(4)), y + (vertical ? h / 2 - mm(10) : -h / 2 + mm(3)), z + mm(3.2), 'b']] };
  };
  const lffCarrier = (x, y, z, w, h) => {
    const P = [];
    P.push([new THREE.BoxGeometry(w - mm(1), h - mm(1), mm(2.6)), '#26282D', mat4(x, y, z + mm(1.3))]);
    P.push([new THREE.BoxGeometry(w * 0.7, h * 0.56, mm(1.4)), '#141518', mat4(x - w * 0.08, y, z + mm(3.2))]);
    for (let i = 0; i < 12; i++) P.push([new THREE.BoxGeometry(mm(1.1), h * 0.4, mm(0.5)), '#070708', mat4(x - w * 0.36 + i * w * 0.05, y, z + mm(4))]);
    P.push([new THREE.BoxGeometry(mm(10), h * 0.5, mm(2.4)), '#1A1B1E', mat4(x + w * 0.38, y, z + mm(3))]);
    return { parts: P, leds: [[x + w / 2 - mm(4), y + h / 2 - mm(4), z + mm(3), 'g'], [x + w / 2 - mm(4), y - h / 2 + mm(4), z + mm(3), 'b']] };
  };
  // Netzteil-Einschub (Rückseite) mit C14-Einbaustecker und Griff
  const psuParts = (x, y, z, w, h, c20 = false) => {
    const P = [];
    P.push([new THREE.BoxGeometry(w, h, mm(2)), '#1D1E22', mat4(x, y, z)]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) P.push([new THREE.CylinderGeometry(mm(1.8), mm(1.8), mm(0.6), 8).rotateX(Math.PI / 2), '#060607', mat4(x - w * 0.34 + c * mm(5.6), y - h * 0.22 + r * mm(5), z + mm(1.1))]);
    const iw = c20 ? mm(24) : mm(22), ih = c20 ? mm(15) : mm(14.5);
    P.push([new THREE.BoxGeometry(iw, ih, mm(3)), '#0B0C0D', mat4(x + w * 0.22, y, z + mm(1.6))]);
    for (const dx of [-mm(7), 0, mm(7)]) P.push([new THREE.BoxGeometry(mm(1.6), mm(4), mm(3.2)), '#C7CBCF', mat4(x + w * 0.22 + dx, y + (dx === 0 ? mm(2.5) : -mm(1.5)), z + mm(2))]);
    P.push([new THREE.BoxGeometry(mm(6), h * 0.8, mm(8)), '#1A1B1E', mat4(x - w / 2 - mm(3), y, z + mm(5))]);
    return P;
  };
  const ventGrid = (x, y, z, w, h, step = 4.2, r = 1.4, color = '#060607') => {
    const P = []; const s = mm(step);
    for (let yy = -h / 2 + s / 2; yy < h / 2; yy += s * 0.87) { const row = Math.round((yy + h / 2) / (s * 0.87));
      for (let xx = -w / 2 + s / 2 + (row % 2 ? s / 2 : 0); xx < w / 2; xx += s) P.push([new THREE.CylinderGeometry(mm(r), mm(r), mm(0.6), 6).rotateX(Math.PI / 2), color, mat4(x + xx, y + yy, z)]); }
    return P;
  };
  // Rackohren mit Langlöchern
  function ears(g, h, color = '#2B2D32', mat = M.devBody) {
    const earW = (EAR_W - BODY_W) / 2;
    for (const s of [-1, 1]) {
      const holes = []; const n = Math.round(h / mm(HE_MM));
      for (let i = 0; i < n; i++) holes.push(slotPath(0, -h / 2 + mm(i * HE_MM + 22.2), mm(10), mm(6.5)));
      const ear = mesh(holedPlate(`ear${n}`, mm(earW), h - mm(0.8), mm(1.6), holes), mat);
      ear.position.set(s * mm(BODY_W / 2 + earW / 2), h / 2, mm(0.8)); g.add(ear);
    }
  }
  function body(g, h, depth, { color = M.devBody, lid = true } = {}) {
    const b = mesh(box(mm(BODY_W), h - mm(0.6), depth), color); b.position.set(0, h / 2, -depth / 2); g.add(b);
    if (lid) { const seam = mesh(box(mm(BODY_W - 2), mm(0.6), mm(1.2)), M.plasticMatte); seam.position.set(0, h - mm(0.2), -depth * 0.62); g.add(seam); }
  }
  function addLeds(g, leds) { for (const [x, y, z, c] of leds) { const l = mesh(GFX.sphere(mm(1.3), 8), ledMat(c)); l.position.set(x, y, z); l.userData.keep = false; g.add(l); } }
  function vcMesh(parts, key, mat = M.vc) { return mesh(memo('vc' + key, () => mergeColored(parts)), mat); }

  /* ---------- Gerätetypen ---------- */
  const builders = {
    server1(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      body(g, h, depth); ears(g, h);
      const face = mesh(box(mm(BODY_W), h, mm(3)), M.devBezel); face.position.set(0, h / 2, mm(1.5)); g.add(face);
      const P = [], L = [];
      // 8 × 2,5" quer in 2 Reihen, Bedienfeld links, Lüftung rechts
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const cr = sffCarrier(-mm(95) + c * mm(71), h / 2 + (r ? -mm(9.4) : mm(9.4)), mm(3), mm(70), mm(18)); P.push(...cr.parts); L.push(...cr.leds); }
      P.push(...ventGrid(mm(175), h / 2, mm(3.1), mm(70), h - mm(8)));
      P.push([new THREE.CylinderGeometry(mm(4.5), mm(4.5), mm(2), 20).rotateX(Math.PI / 2), '#C9CED3', mat4(-mm(196), h / 2 + mm(8), mm(3.4))]);
      P.push([new THREE.BoxGeometry(mm(12), mm(5.2), mm(1)), '#0B0C0D', mat4(-mm(196), h / 2 - mm(8), mm(3.2))]);
      g.add(vcMesh(P, 'srv1face'));
      L.push([-mm(196), h / 2 + mm(8), mm(4.6), 'g'], [-mm(184), h / 2 + mm(8), mm(3.4), 'b']);
      addLeds(g, L);
      // Rückseite: 2 Netzteile, I/O, Lüfterauslass
      const R = [];
      R.push(...psuParts(mm(150), h / 2, mm(1), mm(54), h - mm(6)), ...psuParts(mm(205), h / 2, mm(1), mm(54), h - mm(6)));
      for (let i = 0; i < 4; i++) R.push(...rj45Parts(-mm(110) + i * mm(16), h / 2 - mm(8), mm(0.8), false));
      for (let i = 0; i < 2; i++) R.push(...sfpParts(-mm(40) + i * mm(16), h / 2 - mm(8), mm(0.8)));
      R.push(...ventGrid(-mm(20), h / 2 + mm(12), mm(0.6), mm(300), mm(10)));
      g.add(vcMesh(R.map(([geo, c, m]) => [geo, c, m.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(mat4(0, 0, -depth))]), 'srv1rear' + depth));
      g.userData.inlets = [[-mm(161.9), h / 2, -depth - mm(3)], [-mm(216.9), h / 2, -depth - mm(3)]];
      return g;
    },
    server2(dev, depth) {
      const g = new THREE.Group(), h = mm(2 * HE_MM - 0.8);
      body(g, h, depth); ears(g, h);
      const face = mesh(box(mm(BODY_W), h, mm(3)), M.devBezel); face.position.set(0, h / 2, mm(1.5)); g.add(face);
      const P = [], L = [];
      for (let c = 0; c < 24; c++) { const cr = sffCarrier(-mm(196) + c * mm(17.1), h / 2, mm(3), mm(16.6), mm(76)); P.push(...cr.parts); L.push(...cr.leds); }
      g.add(vcMesh(P, 'srv2face')); addLeds(g, L);
      // Bedienfeld im linken Ohr
      const P2 = [[new THREE.CylinderGeometry(mm(4), mm(4), mm(2), 18).rotateX(Math.PI / 2), '#C9CED3', mat4(-mm(229), h / 2 + mm(20), mm(3))], [new THREE.BoxGeometry(mm(9), mm(4.6), mm(1)), '#050506', mat4(-mm(229), h / 2 - mm(4), mm(2.8))]];
      g.add(vcMesh(P2, 'srv2ctl')); addLeds(g, [[-mm(229), h / 2 + mm(20), mm(4.2), 'g'], [mm(229), h / 2 + mm(20), mm(2.4), 'b']]);
      const R = [];
      R.push(...psuParts(mm(160), h / 2 - mm(20), mm(1), mm(72), mm(38)), ...psuParts(mm(160), h / 2 + mm(20), mm(1), mm(72), mm(38)));
      for (let i = 0; i < 4; i++) R.push(...rj45Parts(-mm(150) + i * mm(16), h / 2 - mm(26), mm(0.8), false));
      for (let s = 0; s < 3; s++) { R.push([new THREE.BoxGeometry(mm(60), mm(28), mm(1.4)), '#2C2E33', mat4(-mm(80) + s * mm(66), h / 2 + mm(18), mm(0.8))]); R.push(...sfpParts(-mm(92) + s * mm(66), h / 2 + mm(18), mm(1.4)), ...sfpParts(-mm(70) + s * mm(66), h / 2 + mm(18), mm(1.4))); }
      g.add(vcMesh(R.map(([geo, c, m]) => [geo, c, m.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(mat4(0, 0, -depth))]), 'srv2rear' + depth));
      g.userData.inlets = [[-mm(175.8), h / 2 - mm(20), -depth - mm(3)], [-mm(175.8), h / 2 + mm(20), -depth - mm(3)]];
      return g;
    },
    gpu4(dev, depth) {
      const g = new THREE.Group(), h = mm(4 * HE_MM - 0.8);
      body(g, h, depth); ears(g, h);
      const grille = mesh(holedPlate('gpuGrille', mm(360), h - mm(44), mm(1.5), (() => { const a = []; for (let r = 0; r < 16; r++) for (let c = 0; c < 44; c++) a.push(circlePath(-mm(176) + c * mm(8.1) + (r % 2 ? mm(4) : 0), -(h - mm(44)) / 2 + mm(5) + r * mm(7.3), mm(2.9))); return a; })()), M.devBezel);
      grille.position.set(-mm(24), h / 2 + mm(18), mm(2)); g.add(grille);
      const back = mesh(box(mm(360), h - mm(44), mm(1)), M.portInner); back.position.set(-mm(24), h / 2 + mm(18), -mm(6)); g.add(back);
      const P = [], L = [];
      for (let c = 0; c < 8; c++) { const cr = sffCarrier(-mm(170) + c * mm(40), mm(18), mm(2), mm(38), mm(24)); P.push(...cr.parts); L.push(...cr.leds); }
      P.push([new THREE.BoxGeometry(mm(56), h - mm(10), mm(3)), '#1B1C20', mat4(mm(186), h / 2, mm(1.5))]);
      P.push([new THREE.CylinderGeometry(mm(5), mm(5), mm(2), 20).rotateX(Math.PI / 2), '#C9CED3', mat4(mm(186), h - mm(26), mm(3.8))]);
      g.add(vcMesh(P, 'gpuface')); addLeds(g, [...L, [mm(186), h - mm(26), mm(5), 'g'], [mm(186), h - mm(44), mm(3.4), 'b'], [mm(186), h - mm(52), mm(3.4), 'a']]);
      // Tragegriffe
      for (const s of [-1, 1]) { const hd = mesh(GFX.torus(mm(30), mm(4), 8, 24, Math.PI), M.plasticBlack); hd.rotation.set(0, Math.PI / 2, Math.PI / 2); hd.position.set(s * mm(226), h / 2, mm(4)); g.add(hd); }
      const R = [];
      for (let i = 0; i < 4; i++) R.push(...psuParts(-mm(170) + i * mm(62), h - mm(26), mm(1), mm(58), mm(40), true));
      for (let i = 0; i < 8; i++) R.push(...ventGrid(-mm(150) + (i % 4) * mm(90), mm(40) + Math.floor(i / 4) * mm(46), mm(0.6), mm(80), mm(40), 5, 2));
      g.add(vcMesh(R.map(([geo, c, m]) => [geo, c, m.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(mat4(0, 0, -depth))]), 'gpurear' + depth));
      g.userData.dlc = true;
      g.userData.inlets = [0, 1, 2, 3].map(i => [-(-mm(170) + i * mm(62) + mm(12.8)), h - mm(26), -depth - mm(3)]);
      return g;
    },
    storage2(dev, depth) { return storage(dev, depth, 2, 3); },
    storage4(dev, depth) { return storage(dev, depth, 4, 6); },
    switch48(dev, depth) { return switchBox(dev, depth, false); },
    core(dev, depth) { return switchBox(dev, depth, true); },
    firewall(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      body(g, h, depth); ears(g, h);
      const face = mesh(box(mm(BODY_W), h, mm(3)), M.devBezel); face.position.set(0, h / 2, mm(1.5)); g.add(face);
      const P = [];
      P.push([new THREE.BoxGeometry(mm(62), mm(22), mm(1)), '#0A0B0C', mat4(-mm(170), h / 2, mm(3.2))]);
      for (let i = 0; i < 8; i++) P.push(...rj45Parts(-mm(90) + i * mm(16.4), h / 2, mm(3.4)));
      for (let i = 0; i < 4; i++) P.push(...sfpParts(mm(60) + i * mm(16.4), h / 2, mm(3.4)));
      P.push(...ventGrid(mm(175), h / 2, mm(3.1), mm(60), h - mm(8)));
      g.add(vcMesh(P, 'fwface'));
      const lcd = mesh(plane(mm(56), mm(17)), memo('fwLcd', () => new THREE.MeshStandardMaterial({ map: textTex('FW · ONLINE', { w: 256, h: 80, font: '600 30px "JetBrains Mono", monospace', color: '#9EF0FF', bg: '#0A2530' }), emissive: '#ffffff', emissiveMap: textTex('FW · ONLINE', { w: 256, h: 80, font: '600 30px "JetBrains Mono", monospace', color: '#9EF0FF', bg: '#0A2530' }), emissiveIntensity: 0.6 })));
      lcd.position.set(-mm(170), h / 2, mm(3.8)); g.add(lcd);
      const L = []; for (let i = 0; i < 8; i++) L.push([-mm(96) + i * mm(16.4), h / 2 + mm(8.5), mm(3.4), i % 3 ? 'g' : 'a']);
      addLeds(g, [...L, [-mm(210), h / 2, mm(3.4), 'g']]);
      g.userData.inlets = [[-mm(180), h / 2, -depth - mm(3)]];
      return g;
    },
    patch24(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      const plateMesh = mesh(box(mm(EAR_W), h, mm(1.6)), M.steelBlack); plateMesh.position.set(0, h / 2, mm(0.8)); g.add(plateMesh);
      const P = [];
      for (let i = 0; i < 24; i++) {
        const x = -mm(193) + i * mm(16) + (i >= 12 ? mm(14) : 0);
        P.push([new THREE.BoxGeometry(mm(14.8), mm(19.6), mm(2.2)), '#9AA0A6', mat4(x, h / 2 - mm(3), mm(2.2))]);
        P.push([new THREE.BoxGeometry(mm(11.8), mm(8.6), mm(2.4)), '#050506', mat4(x, h / 2 - mm(4.5), mm(2.4))]);
        P.push([new THREE.BoxGeometry(mm(6.2), mm(3.2), mm(2.4)), '#050506', mat4(x, h / 2 + mm(1.3), mm(2.4))]);
      }
      P.push([new THREE.BoxGeometry(mm(190), mm(6), mm(0.6)), '#F1F2F3', mat4(-mm(99), h - mm(5), mm(1.9))], [new THREE.BoxGeometry(mm(190), mm(6), mm(0.6)), '#F1F2F3', mat4(mm(107), h - mm(5), mm(1.9))]);
      g.add(vcMesh(P, 'patchface'));
      const nums = mesh(plane(mm(396), mm(5.2)), memo('patchNums', () => new THREE.MeshBasicMaterial({ map: GFX.canvasTex('patchnums', 2048, 32, (x, w, hh) => { x.clearRect(0, 0, w, hh); x.fillStyle = '#222'; x.font = '600 20px "Open Sans", Arial'; x.textAlign = 'center'; for (let i = 0; i < 24; i++) { const px = (i * 16 + (i >= 12 ? 14 : 0) + 7) / 396 * w; x.fillText(String(i + 1), px, 22); } }), transparent: true })));
      nums.position.set(mm(7), h - mm(5), mm(2.25)); g.add(nums);
      // Rückseitiger Kabelstützbügel
      const bar = mesh(box(mm(430), mm(3), mm(3)), M.zinc); bar.position.set(0, mm(6), -mm(95)); g.add(bar);
      const keystones = mesh(box(mm(410), mm(22), mm(40)), M.plasticBlack); keystones.position.set(0, h / 2, -mm(20)); g.add(keystones);
      return g;
    },
    fiber(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      const shell = mesh(box(mm(BODY_W), h - mm(2), Math.min(depth, mm(260))), M.devBody); shell.position.set(0, h / 2, -Math.min(depth, mm(260)) / 2); g.add(shell);
      ears(g, h);
      const face = mesh(box(mm(BODY_W), h, mm(2)), M.devBezel); face.position.set(0, h / 2, mm(1)); g.add(face);
      const P = [];
      for (let i = 0; i < 12; i++) P.push(...lcDuplex(-mm(150) + i * mm(22), h / 2, mm(3), i % 2 ? '#2BB3C9' : '#2BB3C9'));
      P.push([new THREE.BoxGeometry(mm(40), mm(8), mm(3)), '#1B1C1F', mat4(mm(200), h / 2, mm(3))]);
      g.add(vcMesh(P, 'fiberface'));
      return g;
    },
    ups2(dev, depth) { return ups(dev, depth, 2); },
    ups3(dev, depth) { return ups(dev, depth, 3); },
    kvm(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      body(g, h, depth, { color: M.devBody }); ears(g, h);
      const lid = mesh(rbox(mm(BODY_W), h - mm(2), mm(8), mm(2)), M.devBezel); lid.position.set(0, h / 2, mm(4)); g.add(lid);
      const handle = mesh(rbox(mm(160), mm(12), mm(10), mm(4)), M.plasticBlack); handle.position.set(0, h / 2, mm(12)); g.add(handle);
      addLeds(g, [[mm(200), h / 2, mm(8.5), 'b']]);
      g.userData.inlets = [[-mm(180), h / 2, -depth - mm(3)]];
      return g;
    },
    cable(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      const plate = mesh(box(mm(EAR_W), h, mm(1.6)), M.steelBlack); plate.position.set(0, h / 2, mm(0.8)); g.add(plate);
      for (let i = 0; i < 5; i++) {
        const ring = mesh(GFX.torus(mm(19), mm(2.6), 8, 24, Math.PI), M.plasticBlack);
        ring.rotation.set(Math.PI / 2, 0, 0); ring.position.set(-mm(170) + i * mm(85), h / 2 - mm(2), mm(1.6)); g.add(ring);
        const post = mesh(box(mm(38), mm(4), mm(40)), M.plasticBlack); post.position.set(-mm(170) + i * mm(85), h / 2 - mm(16), mm(20)); g.add(post);
      }
      return g;
    },
    blank(dev, depth, ctx) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      const mat = GFX.powder(ctx.color);
      const p = mesh(box(mm(EAR_W), h, mm(1.5)), mat); p.position.set(0, h / 2, mm(0.75)); g.add(p);
      for (const yy of [h * 0.3, h * 0.7]) { const rib = mesh(box(mm(EAR_W - 50), mm(1.2), mm(0.8)), mat); rib.position.set(0, yy, mm(1.9)); g.add(rib); }
      const fold = mesh(box(mm(BODY_W), mm(1.5), mm(14)), mat); fold.position.set(0, h - mm(0.75), -mm(7)); g.add(fold);
      return g;
    },
    shelf(dev, depth, ctx) { return shelfModel(dev, depth, ctx, false); },
    shelfPull(dev, depth, ctx) { return shelfModel(dev, depth, ctx, true); },
    pdu19(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      body(g, h, Math.min(depth, mm(60)), { lid: false }); ears(g, h, '#111', M.plasticBlack);
      const face = mesh(box(mm(BODY_W), h, mm(2)), M.plasticBlack); face.position.set(0, h / 2, mm(1)); g.add(face);
      const P = [];
      for (let i = 0; i < 8; i++) {
        const x = -mm(170) + i * mm(45);
        P.push([new THREE.CylinderGeometry(mm(18), mm(18), mm(2), 32).rotateX(Math.PI / 2), '#26282C', mat4(x, h / 2, mm(2.4))]);
        P.push([new THREE.CylinderGeometry(mm(15.5), mm(15.5), mm(2.5), 32).rotateX(Math.PI / 2), '#060607', mat4(x, h / 2, mm(2.6))]);
        for (const dx of [-mm(9.5), mm(9.5)]) P.push([new THREE.CylinderGeometry(mm(2.4), mm(2.4), mm(2.8), 12).rotateX(Math.PI / 2), '#111', mat4(x + dx, h / 2, mm(2.8))]);
        for (const dy of [-mm(15), mm(15)]) P.push([new THREE.BoxGeometry(mm(4), mm(2), mm(2.4)), '#C0C4C8', mat4(x, h / 2 + dy * 0.93, mm(2.7))]);
      }
      P.push([new THREE.BoxGeometry(mm(22), mm(16), mm(4)), '#B01F26', mat4(mm(200), h / 2, mm(3))]);
      g.add(vcMesh(P, 'pdu19face'));
      addLeds(g, [[mm(200), h / 2, mm(5.2), 'r']]);
      return g;
    },
    rms(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      body(g, h, Math.min(depth, mm(220))); ears(g, h);
      const face = mesh(box(mm(BODY_W), h, mm(2.4)), M.devBezelDark); face.position.set(0, h / 2, mm(1.2)); g.add(face);
      const P = [];
      for (let i = 0; i < 8; i++) P.push(...rj45Parts(-mm(40) + i * mm(16.4), h / 2, mm(2.6)));
      P.push(...rj45Parts(mm(120), h / 2, mm(2.6)));
      g.add(vcMesh(P, 'rmsface'));
      const lcdTex = textTex('23,4 °C  41 %', { w: 320, h: 80, font: '600 34px "JetBrains Mono", monospace', color: '#B6F3FF', bg: '#08202A' });
      const lcd = mesh(plane(mm(70), mm(18)), memo('rmsLcd', () => new THREE.MeshStandardMaterial({ map: lcdTex, emissive: '#ffffff', emissiveMap: lcdTex, emissiveIntensity: 0.7 })));
      lcd.position.set(-mm(150), h / 2, mm(2.5)); g.add(lcd);
      const lab = mesh(plane(mm(60), mm(8)), memo('rmsLab', () => new THREE.MeshBasicMaterial({ map: textTex('RMS 842+', { w: 256, h: 40, font: '700 26px "Open Sans", Arial', color: '#C7CCD1' }), transparent: true })));
      lab.position.set(mm(180), h / 2, mm(2.5)); g.add(lab);
      addLeds(g, [[-mm(100), h / 2 + mm(6), mm(2.6), 'g'], [-mm(100), h / 2 - mm(6), mm(2.6), 'b']]);
      return g;
    },
    fire(dev, depth) { return titanus(2, depth); },

    hcm1(dev, depth) { return hcm(1); },
    hcm2(dev, depth) { return hcm(2); },
    blank2(dev, depth, ctx) { return blankN(2, ctx); },
    brushPanel(dev, depth, ctx) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8), mat = GFX.powder(ctx.color);
      g.add(mesh(holedPlate('brushPanel', mm(EAR_W), h, mm(1.25), [rectPath(0, 0, mm(400), mm(26))]), mat).translateY(h / 2).translateZ(mm(0.7)));
      const br = GFX.brushStrip(mm(404), 30); br.position.set(0, h / 2, mm(1.6)); g.add(br);
      return g;
    },
    drawer1(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      body(g, h, Math.min(depth, mm(485)), { lid: false }); ears(g, h);
      const f = mesh(rbox(mm(BODY_W), h - mm(2), mm(4), mm(1.5)), M.devBezelDark); f.position.set(0, h / 2, mm(2)); g.add(f);
      const hd = mesh(rbox(mm(120), mm(10), mm(14), mm(4)), M.stainless); hd.position.set(0, h / 2, mm(10)); g.add(hd);
      const lk = mesh(cyl(mm(8), mm(8), mm(4), 24), M.chrome); lk.rotation.x = Math.PI / 2; lk.position.set(mm(160), h / 2, mm(5)); g.add(lk);
      return g;
    },
    light1(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      const panel = mesh(box(mm(EAR_W), h, mm(1.5)), memo('ral9006', () => new THREE.MeshStandardMaterial({ name: 'RAL 9006 Weißaluminium', color: '#A5A8A6', metalness: 0.8, roughness: 0.35 }))); panel.position.set(0, h / 2, mm(0.75)); g.add(panel);
      const led = mesh(box(mm(300), mm(10), mm(3)), memo('ledWhite', () => new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFFFFF', emissiveIntensity: 3 }))); led.position.set(-mm(40), h / 2, mm(2)); g.add(led);
      const P = [[new THREE.CylinderGeometry(mm(17), mm(17), mm(2), 32).rotateX(Math.PI / 2), '#26282C', mat4(mm(170), h / 2, mm(2))], [new THREE.CylinderGeometry(mm(14.5), mm(14.5), mm(2.4), 32).rotateX(Math.PI / 2), '#060607', mat4(mm(170), h / 2, mm(2.2))]];
      g.add(vcMesh(P, 'light1sock'));
      g.userData.inlets = [[-mm(200), h / 2, -mm(92)]];
      return g;
    },
    tempDisplay(dev, depth, ctx) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      const panel = mesh(box(mm(EAR_W), h, mm(1.5)), GFX.powder(ctx.color)); panel.position.set(0, h / 2, mm(0.75)); g.add(panel);
      const t = textTex('23 · 27', { w: 256, h: 80, font: '700 56px "JetBrains Mono", monospace', color: '#FF3B2F', bg: '#120404' });
      const d = mesh(plane(mm(70), mm(22)), memo('tempDispMat', () => new THREE.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.3 }))); d.position.set(0, h / 2, mm(1.6)); g.add(d);
      return g;
    },
    fanTray(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      body(g, h, Math.min(depth, mm(375)), { lid: false }); ears(g, h, '#111', M.steelBlack);
      const f = mesh(box(mm(BODY_W), h, mm(1.5)), M.steelBlack); f.position.set(0, h / 2, mm(0.75)); g.add(f);
      const P = []; for (let i = 0; i < 6; i++) P.push(...ventGrid(-mm(175) + i * mm(70), h / 2, mm(1.6), mm(56), h - mm(8), 3.6, 1.3, '#050506'));
      g.add(vcMesh(P, 'fanTrayFace')); addLeds(g, [[mm(212), h / 2, mm(1.8), 'g']]);
      g.userData.inlets = [[-mm(200), h / 2, -Math.min(depth, mm(375)) - mm(3)]];
      return g;
    },
    rms442(dev, depth) {
      const g = new THREE.Group(), h = mm(HE_MM - 0.8);
      const br = mesh(box(mm(EAR_W), mm(1), mm(80)), M.steelBlack); br.position.set(0, mm(1), -mm(40)); g.add(br);
      const fr = mesh(box(mm(EAR_W), h, mm(1)), M.steelBlack); fr.position.set(0, h / 2, mm(0.5)); g.add(fr);
      const unit = mesh(rbox(mm(179), mm(33.1), mm(79.4), mm(1.2)), M.steelBlack); unit.position.set(-mm(90), mm(18), -mm(40)); g.add(unit);
      const P = []; for (let i = 0; i < 4; i++) P.push(...rj45Parts(-mm(140) + i * mm(16), mm(18), mm(0.6)));
      P.push(...rj45Parts(-mm(40), mm(18), mm(0.6)));
      g.add(vcMesh(P, 'rms442face'));
      const lab = mesh(plane(mm(70), mm(8)), memo('rms442lab', () => new THREE.MeshBasicMaterial({ map: textTex('iQdata RMS 442', { w: 320, h: 40, font: '700 24px "Open Sans", Arial', color: '#E8EBEE' }), transparent: true }))); lab.position.set(mm(100), h / 2, mm(1.1)); g.add(lab);
      addLeds(g, [[-mm(20), mm(26), mm(1.2), 'g'], [-mm(12), mm(26), mm(1.2), 'b']]);
      return g;
    },
    fire1(dev, depth) { return titanus(1, depth); },
    dlcUnit(dev, depth) {
      const g = new THREE.Group(), h = mm(6 * HE_MM - 0.8), d = Math.min(depth, mm(1002));
      const bodyM = mesh(box(mm(442), h - mm(2), d), M.steelBlack); bodyM.position.set(0, h / 2, -d / 2); g.add(bodyM);
      ears(g, h, '#111', M.steelBlack);
      const front = mesh(rbox(mm(BODY_W), h - mm(4), mm(6), mm(2)), memo('dlcFront', () => new THREE.MeshStandardMaterial({ name: 'Front hellgrau', color: '#C9CCCF', roughness: 0.45, metalness: 0.2 }))); front.position.set(0, h / 2, mm(3)); g.add(front);
      const slots = []; for (let r = 0; r < 18; r++) slots.push(slotPath(-mm(40), -h / 2 + mm(28) + r * mm(12), mm(280), mm(5)));
      const vent = mesh(holedPlate('dlcVent', mm(300), h - mm(30), mm(1.2), slots.map(() => null).length ? (() => { const a = []; for (let r = 0; r < 18; r++) for (let c = 0; c < 4; c++) a.push(slotPath(-mm(105) + c * mm(70), -(h - mm(30)) / 2 + mm(12) + r * mm(12.4), mm(58), mm(5))); return a; })() : []), M.steelBlack);
      vent.position.set(-mm(60), h / 2, mm(6.4)); g.add(vent);
      const t = textTex('InRack DLC · 32 °C · 4,5 m³/h', { w: 512, h: 300, font: '600 34px "Open Sans", Arial', color: '#DDF6FF', bg: '#0B2330' });
      const disp = mesh(plane(mm(110), mm(66)), memo('dlcDisp', () => new THREE.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.15 }))); disp.position.set(mm(160), h / 2 + mm(40), mm(6.3)); g.add(disp);
      const R = [];
      for (const [x, y, c] of [[-mm(53), mm(44), '#C0392B'], [mm(53), mm(44), '#C0392B'], [-mm(53), mm(153), '#1E63D6'], [mm(53), mm(153), '#1E63D6']]) { R.push([new THREE.CylinderGeometry(mm(21), mm(21), mm(40), 20).rotateX(Math.PI / 2), '#B08A3A', mat4(x, y, -d - mm(20))]); R.push([new THREE.CylinderGeometry(mm(23), mm(23), mm(10), 20).rotateX(Math.PI / 2), c, mat4(x, y, -d - mm(38))]); }
      g.add(vcMesh(R, 'dlcRear' + Math.round(d * 1000)));
      addLeds(g, [[mm(100), mm(30), mm(6.5), 'g'], [mm(112), mm(30), mm(6.5), 'b']]);
      g.userData.inlets = [[-mm(150), mm(30), -d - mm(3)], [-mm(190), mm(30), -d - mm(3)]];
      return g;
    },
  };

  function hcm(u) {
    const g = new THREE.Group(), h = mm(u * HE_MM - 0.8);
    const plate = mesh(box(mm(EAR_W), h, mm(1.25)), M.steelBlack); plate.position.set(0, h / 2, mm(0.6)); g.add(plate);
    const fingers = memo('hcmFingers' + u, () => {
      const parts = [];
      for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) {
        const x = -mm(160) + k * mm(107) + (i - 2.5) * mm(14);
        parts.push([new THREE.BoxGeometry(mm(3), h - mm(6), mm(78)), '#141517', mat4(x, h / 2, mm(40))]);
        parts.push([new THREE.BoxGeometry(mm(7), mm(4), mm(6)), '#141517', mat4(x + mm(2), h - mm(6), mm(76))]);
      }
      return mergeColored(parts);
    });
    g.add(mesh(fingers, M.vcMatte));
    const lid = mesh(box(mm(440), h - mm(4), mm(1.5)), memo('hcmLid', () => new THREE.MeshStandardMaterial({ color: '#1B1C1F', roughness: 0.5, transparent: true, opacity: 0.0 }))); lid.visible = false; g.add(lid);
    return g;
  }
  function blankN(u, ctx) {
    const g = new THREE.Group(), h = mm(u * HE_MM - 0.8), mat = GFX.powder(ctx.color);
    const p = mesh(box(mm(EAR_W), h, mm(1.25)), mat); p.position.set(0, h / 2, mm(0.6)); g.add(p);
    for (let i = 0; i < u; i++) for (const yy of [0.3, 0.7]) { const rib = mesh(box(mm(EAR_W - 60), mm(1.2), mm(0.8)), mat); rib.position.set(0, mm(i * HE_MM) + mm(HE_MM) * yy, mm(1.6)); g.add(rib); }
    for (const sx of [-1, 1]) for (let i = 0; i < u; i++) { const clip = mesh(cyl(mm(4.5), mm(4.5), mm(3), 16), M.plasticBlack); clip.rotation.x = Math.PI / 2; clip.position.set(sx * mm(232.5), mm(i * HE_MM + 22.2), mm(2)); g.add(clip); }
    return g;
  }
  function titanus(u, depth) {
    const g = new THREE.Group(), h = mm(u * HE_MM - 0.8), d = Math.min(depth, mm(u === 1 ? 300 : 670));
    const ral7021 = memo('ral7021', () => new THREE.MeshStandardMaterial({ name: 'RAL 7021 Schwarzgrau', color: '#2F3234', roughness: 0.55, metalness: 0.3 }));
    const b = mesh(box(mm(440), h - mm(1), d), ral7021); b.position.set(0, h / 2, -d / 2); g.add(b);
    ears(g, h, '#2F3234', ral7021);
    const f = mesh(box(mm(BODY_W), h, mm(2)), M.devBezelDark); f.position.set(0, h / 2, mm(1)); g.add(f);
    for (const sx of [-1, 1]) { const hd = mesh(GFX.torus(mm(u === 1 ? 12 : 22), mm(3), 8, 16, Math.PI), M.chrome); hd.rotation.set(0, Math.PI / 2, Math.PI / 2); hd.position.set(sx * mm(225), h / 2, mm(6)); g.add(hd); }
    const lab = mesh(plane(mm(150), mm(10)), memo('titanusLab', () => new THREE.MeshBasicMaterial({ map: textTex('TITANUS RACK·SENS', { w: 512, h: 40, font: '700 26px "Open Sans", Arial', color: '#E9ECEF' }), transparent: true }))); lab.position.set(mm(60), h - mm(9), mm(2.1)); g.add(lab);
    const sub = mesh(plane(mm(110), mm(7)), memo('titanusSub', () => new THREE.MeshBasicMaterial({ map: textTex('Fire Protection System', { w: 512, h: 40, font: '600 24px "Open Sans", Arial', color: '#AEB5BC' }), transparent: true }))); sub.position.set(mm(60), h - mm(18), mm(2.1)); if (u > 1) g.add(sub);
    const seg = textTex('00', { w: 128, h: 80, font: '700 64px "JetBrains Mono", monospace', color: '#FF2A1F', bg: '#140404' });
    const sd = mesh(plane(mm(18), mm(11)), memo('titanusSeg', () => new THREE.MeshStandardMaterial({ map: seg, emissive: '#fff', emissiveMap: seg, emissiveIntensity: 1.2 }))); sd.position.set(-mm(60), h / 2, mm(2.1)); g.add(sd);
    const L = []; for (let i = 0; i < 6; i++) L.push([-mm(170) + i * mm(9), h / 2 + (u > 1 ? mm(10) : 0), mm(2.3), ['g', 'a', 'r', 'a', 'r', 'a'][i]]);
    for (let i = 0; i < 8; i++) L.push([-mm(170) + i * mm(9), h / 2 - mm(u > 1 ? 14 : 8), mm(2.3), i < 6 ? 'g' : 'a']);
    addLeds(g, L);
    const key = mesh(cyl(mm(8), mm(8), mm(4), 24), M.chrome); key.rotation.x = Math.PI / 2; key.position.set(mm(170), h / 2, mm(3)); g.add(key);
    const pipe = mesh(cyl(mm(12.5), mm(12.5), mm(60), 16), memo('pipeRed', () => new THREE.MeshStandardMaterial({ color: '#C4161C', roughness: 0.4 }))); pipe.rotation.x = Math.PI / 2; pipe.position.set(mm(150), h / 2, -d - mm(30)); g.add(pipe);
    g.userData.inlets = [[-mm(180), h / 2, -d - mm(3)]];
    return g;
  }

  function storage(dev, depth, u, rows) {
    const g = new THREE.Group(), h = mm(u * HE_MM - 0.8);
    body(g, h, depth); ears(g, h);
    const face = mesh(box(mm(BODY_W), h, mm(3)), M.devBezel); face.position.set(0, h / 2, mm(1.5)); g.add(face);
    const P = [], L = [];
    const cw = mm(101.6), ch = (h - mm(6)) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < 4; c++) { const cr = lffCarrier(-mm(153) + c * cw, mm(3) + ch * (r + 0.5), mm(3), cw, ch); P.push(...cr.parts); L.push(...cr.leds); }
    g.add(vcMesh(P, 'stor' + u)); addLeds(g, L);
    const R = [];
    R.push(...psuParts(mm(150), mm(22), mm(1), mm(70), mm(38)), ...psuParts(mm(150), mm(62), mm(1), mm(70), mm(38)));
    for (let i = 0; i < 2; i++) { R.push([new THREE.BoxGeometry(mm(130), mm(36), mm(1.4)), '#2C2E33', mat4(-mm(120) + i * mm(140), mm(40), mm(0.8))]); R.push(...sfpParts(-mm(150) + i * mm(140), mm(40), mm(1.4)), ...rj45Parts(-mm(120) + i * mm(140), mm(40), mm(1.4))); }
    g.add(vcMesh(R.map(([geo, c, m]) => [geo, c, m.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(mat4(0, 0, -depth))]), 'storrear' + u + depth));
    g.userData.inlets = [[-mm(165.4), mm(22), -depth - mm(3)], [-mm(165.4), mm(62), -depth - mm(3)]];
    return g;
  }
  function switchBox(dev, depth, core) {
    const u = core ? 2 : 1;
    const g = new THREE.Group(), h = mm(u * HE_MM - 0.8);
    body(g, h, depth); ears(g, h);
    const face = mesh(box(mm(BODY_W), h, mm(3)), M.devBezel); face.position.set(0, h / 2, mm(1.5)); g.add(face);
    const P = [], L = [];
    if (!core) {
      for (let blk = 0; blk < 4; blk++) for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
        const x = -mm(150) + blk * mm(88) + i * mm(14.8), y = h / 2 + (r ? -mm(7.2) : mm(7.2));
        P.push(...rj45Parts(x, y, mm(3.2), r === 0));
        L.push([x - mm(4.6), y + (r ? -mm(6.1) : mm(6.1)), mm(3.9), (blk * 12 + r * 6 + i) % 5 ? 'g' : 'a']);
      }
      for (let i = 0; i < 4; i++) P.push(...sfpParts(mm(170) + (i % 2) * mm(15.6), h / 2 + (i < 2 ? mm(6.2) : -mm(6.2)), mm(3.2)));
      P.push(...rj45Parts(-mm(196), h / 2 + mm(7), mm(3.2)));
      P.push([new THREE.BoxGeometry(mm(9), mm(4.4), mm(1.2)), '#050506', mat4(-mm(196), h / 2 - mm(8), mm(3.2))]);
    } else {
      for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) { const x = -mm(185) + i * mm(15.6), y = h / 2 + (r ? -mm(12) : mm(12)); P.push(...sfpParts(x, y, mm(3.2))); L.push([x, y + (r ? -mm(7.4) : mm(7.4)), mm(3.9), i % 7 ? 'g' : 'a']); }
      for (let i = 0; i < 4; i++) P.push([new THREE.BoxGeometry(mm(20), mm(10), mm(1.4)), '#B3B8BD', mat4(mm(200) - (i % 2) * mm(0), h / 2 + mm(24) - i * mm(14), mm(3.2))]);
    }
    g.add(vcMesh(P, core ? 'coreface' : 'swface'));
    addLeds(g, [...L, [-mm(210), h / 2, mm(3.4), 'g'], [-mm(210), h / 2 - mm(6), mm(3.4), 'b']]);
    const R = [];
    R.push(...psuParts(mm(180), h / 2, mm(1), mm(48), h - mm(6)), ...psuParts(mm(125), h / 2, mm(1), mm(48), h - mm(6)));
    for (let i = 0; i < 3; i++) R.push(...ventGrid(-mm(150) + i * mm(70), h / 2, mm(0.6), mm(60), h - mm(8), 4.4, 1.6));
    g.add(vcMesh(R.map(([geo, c, m]) => [geo, c, m.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(mat4(0, 0, -depth))]), (core ? 'corerear' : 'swrear') + depth));
    g.userData.inlets = [[-mm(190.6), h / 2, -depth - mm(3)], [-mm(135.6), h / 2, -depth - mm(3)]];
    return g;
  }
  function ups(dev, depth, u) {
    const g = new THREE.Group(), h = mm(u * HE_MM - 0.8);
    body(g, h, depth); ears(g, h);
    const bezel = mesh(rbox(mm(BODY_W), h - mm(1), mm(14), mm(3)), M.devBezel); bezel.position.set(0, h / 2, mm(6)); g.add(bezel);
    const P = [];
    P.push(...ventGrid(-mm(140), h / 2, mm(13.2), mm(130), h - mm(14), 5, 1.8));
    P.push(...ventGrid(mm(150), h / 2, mm(13.2), mm(110), h - mm(14), 5, 1.8));
    P.push([new THREE.BoxGeometry(mm(86), mm(42), mm(1.5)), '#0A0B0C', mat4(mm(10), h / 2 + mm(4), mm(13.4))]);
    for (let i = 0; i < 4; i++) P.push([new THREE.CylinderGeometry(mm(4.2), mm(4.2), mm(2), 18).rotateX(Math.PI / 2), '#3A3D43', mat4(-mm(26) + i * mm(24), h / 2 - mm(26), mm(13.6))]);
    g.add(vcMesh(P, 'upsface' + u));
    const t = textTex('230 V   62 %   ◉ ONLINE', { w: 512, h: 220, font: '600 44px "JetBrains Mono", monospace', color: '#062C22', bg: '#48E3B4' });
    const lcd = mesh(plane(mm(78), mm(34)), memo('upsLcd', () => new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55 })));
    lcd.position.set(mm(10), h / 2 + mm(4), mm(14.3)); g.add(lcd);
    addLeds(g, [[-mm(26), h / 2 - mm(26), mm(14.8), 'g'], [mm(-2), h / 2 - mm(26), mm(14.8), 'a']]);
    const R = [];
    for (let i = 0; i < 8; i++) R.push([new THREE.BoxGeometry(mm(22), mm(14.5), mm(3)), '#0B0C0D', mat4(-mm(150) + i * mm(30), h / 2 - mm(10), mm(1.6))]);
    R.push([new THREE.BoxGeometry(mm(60), mm(40), mm(2)), '#2C2E33', mat4(mm(150), h / 2, mm(1))]);
    g.add(vcMesh(R.map(([geo, c, m]) => [geo, c, m.clone().premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).premultiply(mat4(0, 0, -depth))]), 'upsrear' + u + depth));
    g.userData.inlets = [[-mm(150), h / 2, -depth - mm(3)]];
    return g;
  }
  function shelfModel(dev, depth, ctx, pull) {
    const g = new THREE.Group(), h = mm(HE_MM - 0.8);
    const mat = GFX.powder(ctx.color);
    const d = depth;
    const tray = mesh(holedPlate(`shelfTray${Math.round(d * 1000)}`, mm(446), d, mm(1.5), (() => { const a = []; const n = Math.floor((d - mm(80)) / mm(34)); for (let r = 0; r < n; r++) for (let c = 0; c < 8; c++) a.push(slotPath(-mm(170) + c * mm(48.5), -d / 2 + mm(50) + r * mm(34), mm(34), mm(6))); return a; })()), mat);
    tray.rotation.x = -Math.PI / 2; tray.position.set(0, mm(2), -d / 2); g.add(tray);
    const front = mesh(box(mm(EAR_W), h, mm(1.5)), mat); front.position.set(0, h / 2, mm(0.75)); g.add(front);
    for (const s of [-1, 1]) { const f = mesh(box(mm(1.5), mm(28), d), mat); f.position.set(s * mm(222), mm(15), -d / 2); g.add(f); }
    const back = mesh(box(mm(446), mm(20), mm(1.5)), mat); back.position.set(0, mm(12), -d + mm(1)); g.add(back);
    if (pull) {
      for (const s of [-1, 1]) { const rail = mesh(box(mm(12), mm(34), d - mm(20)), M.zinc); rail.position.set(s * mm(230), mm(20), -d / 2); g.add(rail); }
      const handle = mesh(rbox(mm(120), mm(12), mm(14), mm(5)), M.plasticBlack); handle.position.set(0, h / 2, mm(8)); g.add(handle);
    }
    return g;
  }

  /* ---------- Öffentliche Fabrik mit Template-Cache ---------- */
  const templates = new Map();
  function create(dev, { depth, color }) {
    const D = DEVICES[dev.type];
    const d = Math.max(mm(40), Math.min(mm(D.d), depth));
    const key = `${dev.type}|${Math.round(d * 1000)}|${['blank', 'shelf', 'shelfPull'].includes(dev.type) ? color : ''}`;
    let tpl = templates.get(key);
    if (!tpl) {
      const b = builders[dev.type];
      const raw = b ? b(dev, d, { color }) : builders.blank(dev, d, { color });
      tpl = bake(raw, D.name);
      tpl.userData.dlc = raw.userData.dlc; tpl.userData.inlets = raw.userData.inlets;
      tpl.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; });   // Vorlagen-Geometrie wird von allen Instanzen geteilt
      templates.set(key, tpl);
    }
    const inst = tpl.clone();
    inst.name = `${D.name} (HE ${dev.u})`;
    inst.userData.pick = { kind: 'device', id: dev.id, type: dev.type };
    inst.userData.dlc = tpl.userData.dlc; inst.userData.inlets = tpl.userData.inlets;
    inst.userData.depth = d;
    return inst;
  }
  return { create, bake, rj45Parts, sfpParts, psuParts, templates, EAR_W, BODY_W };
})();
