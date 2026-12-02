/* =====================================================================
   RACK – Baugruppen nach SCHÄFER-Katalog (IS-1, IS-1 IP54, PX, NT Box),
   Kühlung, Einhausung, Verkabelung.
   Koordinaten: Ursprung Bodenmitte, +y oben, +z Front. Einheit Meter.
   IS-1: Außenmaß = Nennmaß − 3 mm (C/F), Rahmenprofil 43,5 mm je Seite,
   Tür 6 mm vor dem Rahmen, 19"-Ebene 112 mm hinter der Türaußenseite,
   Ebenenabstand 347 / 547 / 647 / 747 mm (Tiefe 600 / 800 / 900 / ≥1000).
   ---------------------------------------------------------------------
   Inhalt (alles im Modul RackModel)
     1. Griffe und Schließsysteme (handleFor)
     2. Schrankkörper IS-1 / IS-1 IP54 / PX (cabinet): Rahmen, Türen (doorLeaf), Dach, Seitenwände
     3. Aufstellung: Sockel, Füße, Rollen
     4. Filterlüfter, iFlex/EasyNet-PDU vertikal (pduVertical), DLC-Manifold
     5. Kühlung im Schrank: Slot-InCooler, BackCooler mit Inside Ventilation-Unit, SideCooler (sideCoolerUnit)
     6. Sensorik (RMS-Fühler) und sichtbares Zubehör aus der Zubehörliste
     7. Verkabelung (Patchkabel, LWL, Netzkabel, DLC-Schläuche)
     8. NT Box (ntBox): vormontiert, Flat-Pack, 3-teilig, Mini Rack
     9. Gangeinhausung Kalt-/Warmgang (containment)
     10. Gesamtszene (build): Reihe aus Schränken mit allem Zubehör
   ===================================================================== */
const RackModel = (() => {
  const { M, box, rbox, cyl, mesh, mat4, mergeColored, holedPlate, rectPath, circlePath, slotPath, plane, memo, powder } = GFX;
  const PROFILE = 43.5, DOOR_T = 22;
  const ral9006 = () => memo('ral9006', () => new THREE.MeshStandardMaterial({ name: 'RAL 9006 Weißaluminium', color: '#A5A8A6', metalness: 0.8, roughness: 0.35 }));
  const k5 = v => v.toFixed(5);
  const screenMat = (key, text, o) => memo(key, () => { const t = GFX.textTex(text, o); return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.12 }); });

  /* ================= Griffe / Schließsysteme ================= */
  function handleFor(lock, series) {
    const g = new THREE.Group();
    if (lock === 'eBasic') {           // iQdata e-lock 1150: 170 × 36 × 18 mm, Muldengriff, LED-Fenster
      g.name = 'iQdata e-lock 1150';
      g.add(mesh(rbox(mm(36), mm(170), mm(18), mm(4), 3), M.plasticBlack, { cast: true }).translateZ(mm(9)));
      const tray = mesh(rbox(mm(26), mm(100), mm(4), mm(8), 3), M.plasticMatte); tray.position.set(0, mm(12), mm(17)); g.add(tray);
      const flap = mesh(rbox(mm(22), mm(80), mm(6), mm(9), 3), M.plasticBlack); flap.position.set(0, mm(12), mm(19)); g.add(flap);
      const led = mesh(box(mm(12), mm(6), mm(1)), GFX.ledMat('g', true)); led.position.set(0, -mm(66), mm(18.3)); g.add(led);
      return g;
    }
    if (lock && lock.startsWith('e')) {   // Wireless / Wired / Stand-Alone: 240 × 40 × 26 mm, Hebel RAL 9006
      g.name = { eWireless: 'iQdata e-lock Wireless', eWired: 'iQdata e-lock Wired', eStandalone: 'iQdata e-lock Stand-Alone' }[lock] || 'iQdata e-lock';
      const bodyG = memo('elockBody', () => {
        const sh = new THREE.Shape(); const r = mm(20), hh = mm(120);
        sh.absarc(0, hh - r, r, 0, Math.PI, false); sh.lineTo(-r, -hh + r); sh.absarc(0, -hh + r, r, Math.PI, Math.PI * 2, false); sh.lineTo(r, hh - r);
        return new THREE.ExtrudeGeometry(sh, { depth: mm(22), bevelEnabled: true, bevelThickness: mm(2), bevelSize: mm(1.5), bevelSegments: 3, curveSegments: 24 });
      });
      g.add(mesh(bodyG, M.plasticBlack, { cast: true }));
      const lever = mesh(rbox(mm(25), mm(125), mm(8), mm(10), 4), ral9006(), { cast: true }); lever.position.set(0, -mm(40), mm(27)); lever.name = 'Hebel'; g.add(lever);
      const sensor = mesh(cyl(mm(8), mm(8), mm(2), 32), memo('sensorGlass', () => new THREE.MeshPhysicalMaterial({ name: 'RFID-Leser', color: '#0B0C0E', roughness: 0.08, clearcoat: 1 })));
      sensor.rotation.x = Math.PI / 2; sensor.position.set(0, mm(68), mm(26.5)); g.add(sensor);
      const ring = mesh(GFX.torus(mm(9.2), mm(0.9), 8, 32), GFX.ledMat('b', true)); ring.position.set(0, mm(68), mm(27.4)); g.add(ring);
      const strip = mesh(box(mm(30), mm(2.4), mm(1)), GFX.ledMat('w', true)); strip.position.set(0, mm(92), mm(26.3)); g.add(strip);
      const icon = mesh(plane(mm(12), mm(8)), memo('rfidIcon2', () => new THREE.MeshBasicMaterial({ map: GFX.textTex('((•))', { w: 128, h: 64, font: '700 40px Arial', color: '#9AA0A6' }), transparent: true })));
      icon.position.set(0, mm(44), mm(26.2)); g.add(icon);
      if (lock === 'eWired') { const cab = mesh(cyl(mm(2.5), mm(2.5), mm(40), 8), M.hoseBlack); cab.position.set(0, -mm(135), -mm(10)); g.add(cab); }
      return g;
    }
    // Serien-Schwenkhebelgriff (schwarz, SCHÄFER-Logo) mit EK333 bzw. Profilhalbzylinder
    g.name = lock === 'cyl' ? 'Schwenkhebelgriff mit Profilhalbzylinder 30/10' : 'Schwenkhebelgriff EK333';
    const H = mm(series === 'px' ? 170 : 186), W = mm(38);
    // Griffschale und Hebel als Langrund (Katalogbild: vollständig gerundete Enden)
    const pill = (w, h, d, bev) => memo(`pill${k5(w)}${k5(h)}${k5(d)}`, () => {
      const r = w / 2, hh = h / 2 - r, sh = new THREE.Shape();
      sh.absarc(0, hh, r, 0, Math.PI, false); sh.lineTo(-r, -hh); sh.absarc(0, -hh, r, Math.PI, Math.PI * 2, false); sh.lineTo(r, hh);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 24 });
      geo.translate(0, 0, bev); return geo;
    });
    g.add(mesh(pill(W, H, mm(11), mm(1.5)), M.plasticMatte, { cast: true }));
    const lever = mesh(pill(W - mm(9), H - mm(14), mm(8), mm(1.6)), M.plasticBlack, { cast: true }); lever.position.set(0, 0, mm(10.5)); lever.name = 'Hebel'; g.add(lever);
    // Katalogbild S. 13/20: Emblem und Schriftzug hellgrau im oberen Hebelteil, Schließzylinder unten
    const logoMat = memo('logoHandleMat2', () => new THREE.MeshStandardMaterial({ map: GFX.textTex('SCHÄFER', { w: 512, h: 64, font: '700 46px "Inter", Arial', color: '#C4C8CC' }), transparent: true, roughness: 0.45 }));
    const logo = mesh(plane(mm(78), mm(10)), logoMat); logo.rotation.z = Math.PI / 2; logo.position.set(0, mm(6), mm(18.6)); logo.name = 'Logo'; g.add(logo);
    const emb = mesh(GFX.torus(mm(4.2), mm(1.1), 8, 28), memo('logoEmb', () => new THREE.MeshStandardMaterial({ color: '#C4C8CC', roughness: 0.4 }))); emb.position.set(0, mm(54), mm(18.7)); emb.scale.z = 0.3; g.add(emb);
    const cy = -H / 2 + mm(30);
    const cylM = mesh(cyl(mm(7.5), mm(7.5), mm(4), 28), lock === 'cyl' ? M.brass : M.chrome); cylM.rotation.x = Math.PI / 2; cylM.position.set(0, cy, mm(17)); cylM.name = lock === 'cyl' ? 'Profilhalbzylinder 30/10' : 'Schließung EK333'; g.add(cylM);
    const kw = mesh(box(mm(1.6), mm(8), mm(1)), M.portInner); kw.position.set(0, cy, mm(19.2)); g.add(kw);
    if (lock !== 'cyl') { const tri = mesh(box(mm(4), mm(4), mm(1)), M.portInner); tri.rotation.z = Math.PI / 4; tri.position.set(0, cy, mm(19.25)); g.add(tri); }
    return g;
  }

  /* ================= Türflügel =================
     Außenseite z = 0, Flügel von x = 0 (Scharnierachse) bis leafDir·w. */
  function doorLeaf(o) {
    const { w, h, type, color, leafDir: s, lock, series, points = 4, hinges = 3, perf, handle = true } = o;
    const g = new THREE.Group(); g.name = `Türflügel ${DOORS[type]?.name || type}`;
    const t = mm(o.t || DOOR_T), pm = powder(color);
    const cx = s * w / 2;
    const put = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const isPX = series === 'px';
    // Kantungen umlaufend
    for (const sy of [-1, 1]) put(mesh(box(w, mm(1.5), t), pm, { cast: true }), cx, sy * (h / 2 - mm(0.75)), -t / 2);
    for (const sx of [0, 1]) put(mesh(box(mm(1.5), h, t), pm, { cast: true }), s * (sx ? w - mm(0.75) : mm(0.75)), 0, -t / 2);
    if (type === 'steel' || type === 'backwall') {
      put(mesh(box(w, h, mm(1.5)), pm, { cast: true, receive: true }), cx, 0, -mm(0.75));
      for (const fx of [0.33, 0.67]) put(mesh(box(mm(28), h - mm(90), mm(12)), pm), s * w * fx, 0, -mm(8));     // Versteifungsprofile innen
    } else {
      const glass = type === 'glass';
      const bs = glass ? mm(isPX ? 98 : 135) : mm(60), bt = mm(80);
      const bars = [[w, bt, cx, h / 2 - bt / 2], [w, bt, cx, -h / 2 + bt / 2], [bs, h - 2 * bt, s * bs / 2, 0], [bs, h - 2 * bt, s * (w - bs / 2), 0]];
      for (const [bW, bH, bx, by] of bars) put(mesh(box(bW, bH, mm(1.5)), pm, { cast: true, receive: true }), bx, by, -mm(0.75));
      const iw = w - 2 * bs, ih = h - 2 * bt;
      for (const sy of [-1, 1]) put(mesh(box(iw, mm(1.5), mm(14)), pm), cx, sy * ih / 2, -mm(7));
      for (const sx of [-1, 1]) put(mesh(box(mm(1.5), ih, mm(14)), pm), cx + sx * iw / 2, 0, -mm(7));
      if (!glass) {
        const P = perf || { type: 'hex', pitch: 6.7, flat: 6.0 };
        const panel = GFX.perfPanel(iw + mm(16), ih + mm(16), pm, P.type === 'round' ? { kind: 'round', pitch: P.pitch, dia: P.dia } : { kind: 'hex', pitch: P.pitch, flat: P.flat, lodDist: 1.8 });
        panel.position.set(cx, 0, -mm(2.5)); g.add(panel);
      } else {
        const gl = mesh(box(iw + mm(10), ih + mm(10), mm(3)), M.glass); gl.position.set(cx, 0, -mm(5)); gl.renderOrder = 3; g.add(gl);
        for (const sy of [-1, 1]) put(mesh(box(iw + mm(10), mm(6), mm(5)), M.seal), cx, sy * (ih / 2 + mm(2)), -mm(7.5));
        for (const sx of [-1, 1]) put(mesh(box(mm(6), ih + mm(10), mm(5)), M.seal), cx + sx * (iw / 2 + mm(2)), 0, -mm(7.5));
      }
    }
    // Dichtung innen (schwarz)
    for (const sy of [-1, 1]) put(mesh(box(w - mm(24), mm(8), mm(4)), M.seal), cx, sy * (h / 2 - mm(12)), -t - mm(1));
    for (const sx of [0, 1]) put(mesh(box(mm(8), h - mm(24), mm(4)), M.seal), s * (sx ? w - mm(12) : mm(12)), 0, -t - mm(1));
    // Verriegelung: 4-/2-Punkt-Treibstangen (IS-1) bzw. Vorreiber (PX)
    const rx = s * (w - mm(32));
    const handleY = o.handleY ?? 0;
    if (!isPX && points > 1) {
      for (const sy of [-1, 1]) {
        const top = sy > 0 ? h / 2 - mm(40) : -h / 2 + mm(40), from = handleY + sy * mm(80);
        const len = Math.abs(top - from); if (len < mm(40)) continue;
        const rod = mesh(cyl(mm(4), mm(4), len, 10), M.zincIn); rod.position.set(rx, (top + from) / 2, -t - mm(8)); rod.name = 'Treibstange'; g.add(rod);
        for (const f of [0.3, 0.7]) { const gd = mesh(box(mm(18), mm(10), mm(12)), M.zincIn); gd.position.set(rx, from + (top - from) * f, -t - mm(6)); g.add(gd); }
        const bolt = mesh(box(mm(12), mm(22), mm(10)), M.zincIn); bolt.position.set(rx, top, -t - mm(8)); g.add(bolt);
      }
      if (points === 4) for (const sy of [-1, 1]) { const side = mesh(box(mm(10), mm(14), mm(12)), M.zincIn); side.position.set(rx - s * mm(4), handleY + sy * h * 0.33, -t - mm(8)); g.add(side); }
    } else {
      const cam = mesh(box(mm(40), mm(22), mm(6)), M.zincIn); cam.position.set(rx + s * mm(6), handleY, -t - mm(10)); cam.name = 'Vorreiber'; g.add(cam);
    }
    if (handle) {
      const hd = handleFor(lock, series); hd.position.set(rx, handleY, 0); g.add(hd);
      const back = mesh(box(mm(34), mm(120), mm(20)), M.zincIn); back.position.set(rx, handleY, -t - mm(6)); g.add(back);
    } else {
      // Standflügel: Kantriegel oben/unten statt Griff
      for (const sy of [-1, 1]) { const kr = mesh(box(mm(14), mm(60), mm(10)), M.zincIn); kr.position.set(rx, sy * (h / 2 - mm(60)), -t - mm(6)); kr.name = 'Kantriegel'; g.add(kr); }
    }
    // Scharniere (schwarz, außen sichtbar)
    const hy = hinges === 2 ? [-0.38, 0.38] : hinges === 4 ? [-0.42, -0.14, 0.14, 0.42] : [-0.4, 0, 0.4];
    for (const f of hy) { const hg = mesh(GFX.hinge(), M.vc, { cast: true }); hg.scale.x = s; hg.position.set(0, f * h, mm(1)); hg.name = 'Scharnier'; g.add(hg);
      for (const dy of [-mm(20), mm(20)]) { const sc = mesh(GFX.FAST.lensTX20Black(), M.vc); sc.name = 'Scharnierschraube TX20'; sc.position.set(-s * mm(10), f * h + dy, mm(7)); sc.rotation.z = dy * 40; g.add(sc); } }
    // Erdungsleitung Tür → Rahmen
    g.add(GFX.earthStrap(new THREE.Vector3(s * mm(60), -h * 0.32, -t - mm(3)), new THREE.Vector3(-s * mm(18), -h * 0.32 + mm(30), -t - mm(32))));
    return g;
  }

  /* ================= IS-1 / IS-1 IP54 / PX ================= */
  function cabinet(s, opt) {
    const S = SERIES[s.series], px = s.series === 'px';
    const g = new THREE.Group(); g.name = `${S.name} ${s.width} × ${rackHeightMm(s)} × ${s.depth}`;
    const bins = new GFX.InstanceBin();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const add3 = (geo, mat, x, y, z, o = {}) => add(mesh(geo, mat, o), x, y, z);
    const pm = powder(s.color);
    const P = mm(px ? 40 : PROFILE);
    const W = mm(s.width - 3), D = mm(s.depth - 3);
    const Hf = mm(rackHeightMm(s) - (px ? 10 : 1));
    const base = mm(BASES[s.base].h);
    const y0 = base, y1 = base + Hf;
    const doorOut = px ? 0 : mm(6);
    const zF = D / 2, zB = -D / 2;
    const zFrontOuter = zF + doorOut;
    const rearDoor = s.doorRear !== 'none' && s.doorRear !== 'backwall' && s.cooling !== 'backCooler';
    const inset = px ? 0 : mm(1.5);     // Seitenwand liegt bündig in der Profilkantung

    // ---------- Grundrahmen: 4 Vertikalprofile + verschweißte Dach-/Bodenrahmen ----------
    const postShape = memo('postShape' + px, () => {
      const sh = new THREE.Shape(); const a = P, l = mm(16), th = mm(1.5);
      sh.moveTo(0, 0); sh.lineTo(a, 0); sh.lineTo(a, l); sh.lineTo(a - th, l); sh.lineTo(a - th, th); sh.lineTo(th, th); sh.lineTo(th, a - th); sh.lineTo(l, a - th); sh.lineTo(l, a); sh.lineTo(0, a); sh.lineTo(0, 0);
      return sh;
    });
    const postH = Hf - 2 * P;
    const postGeo = memo(`post${px}${Math.round(postH * 1e4)}`, () => { const gg = new THREE.ExtrudeGeometry(postShape, { depth: postH, bevelEnabled: false }); gg.rotateX(-Math.PI / 2); return gg; });
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const p = mesh(postGeo, pm, { cast: true, receive: true }); p.name = 'Vertikalprofil';
      p.scale.set(sx < 0 ? 1 : -1, 1, sz > 0 ? 1 : -1);
      p.position.set(sx * (W / 2 - inset), y0 + P, sz > 0 ? zF : zB); g.add(p);
      // 25-mm-Systemlochung an beiden Innenflächen
      const hs1 = mesh(GFX.holeStrip(postH - mm(40), 16, 25, 7), pm); hs1.rotation.y = Math.PI / 2; hs1.position.set(sx * (W / 2 - inset - P + mm(0.8)), y0 + P + postH / 2, (sz > 0 ? zF : zB) - sz * P / 2); g.add(hs1);
      const hs2 = mesh(GFX.holeStrip(postH - mm(40), 16, 25, 7), pm); hs2.position.set(sx * (W / 2 - inset - P / 2), y0 + P + postH / 2, (sz > 0 ? zF : zB) - sz * (P - mm(0.8))); g.add(hs2);
    }
    for (const yy of [y0 + P / 2, y1 - P / 2]) {
      for (const zz of [zF - P / 2, zB + P / 2]) add3(box(W - 2 * inset, P, P), pm, 0, yy, zz, { cast: true, receive: true });
      for (const sx of [-1, 1]) add3(box(P, P, D - 2 * P), pm, sx * (W / 2 - inset - P / 2), yy, 0, { cast: true, receive: true });
    }
    // Zentraler Erdungsbolzen M8 im Bodenrahmen
    { const eb = new THREE.Group(); eb.name = 'Zentraler Erdungsbolzen M8 × 25 (6760100)';
      eb.add(mesh(box(mm(40), mm(30), mm(2)), M.zincIn));
      const stud = mesh(cyl(mm(4), mm(4), mm(25), 16), M.zinc); stud.rotation.x = Math.PI / 2; stud.position.z = mm(13.5); eb.add(stud);
      const w1 = mesh(GFX.FAST.washerM8(), M.vc); w1.position.z = mm(1); eb.add(w1);
      const lug = new THREE.Group(); lug.add(mesh(GFX.torus(mm(6.5), mm(2.2), 10, 24), M.copper)); const barrel = mesh(cyl(mm(3.2), mm(3.2), mm(18), 14), M.copper); barrel.position.y = -mm(15); lug.add(barrel); lug.position.z = mm(4.8); eb.add(lug);
      const wire = mesh(cyl(mm(3), mm(3), mm(80), 10), M.yellowGreen); wire.position.set(0, -mm(62), mm(4.8)); eb.add(wire);
      const w2 = mesh(GFX.FAST.washerM8(), M.vc); w2.position.z = mm(7.2); eb.add(w2);
      const nut = mesh(GFX.FAST.nutM8(), M.vc); nut.position.z = mm(8.8); nut.rotation.z = 0.3; eb.add(nut);
      eb.position.set(-W / 2 + P + mm(60), y0 + P / 2, zB + P + mm(1)); g.add(eb); }

    // ---------- Dach ----------
    const roofT = mm(1.5), roofY = y1 + roofT / 2;
    const nFans = { roof2: 2, roof4: 4, roof6: 6 }[s.cooling] || 0;
    const closedRoof = s.roof !== 'entry' || s.series === 'is1ip54' || (s.compartments > 1 && s.width === 600);
    const roofGroup = new THREE.Group(); roofGroup.name = closedRoof ? (s.roof === 'closedRaised' ? 'Dach geschlossen, erhöht (Abluft)' : 'Dach geschlossen') : 'Dach 2-teilig mit Kabeleinführung';
    g.add(roofGroup);
    const rAdd = (m, x, y, z) => { m.position.set(x, y, z); roofGroup.add(m); return m; };
    const fanPitchX = Math.min(mm(240), W * 0.42);
    const fanPos = [];
    for (let i = 0; i < nFans; i++) fanPos.push([((i % 2) - 0.5) * fanPitchX, D / 2 - mm(170) - Math.floor(i / 2) * mm(200)]);
    const rW = W, rD = D;
    if (closedRoof) {
      rAdd(mesh(box(rW, roofT, rD), pm, { cast: true, receive: true }), 0, roofY, 0);
      for (const sx of [-1, 1]) rAdd(mesh(box(mm(1.5), mm(18), rD), pm, { cast: true }), sx * (rW / 2 - mm(0.75)), roofY - mm(9), 0);
      if (s.roof === 'closedRaised') {
        roofGroup.position.y = mm(30);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add3(box(mm(40), mm(30), mm(40)), M.steelBlack, sx * (W / 2 - mm(40)), y1 + mm(15), sz * (D / 2 - mm(40)));
      }
    } else {
      const entryD = mm(px ? 70 : 90), rearD = mm(px ? 60 : 130);
      const frontD = rD - entryD - rearD;
      const holes = fanPos.map(([fx, fz]) => circlePath(fx, (rD / 2 - frontD / 2) - fz, mm(58)));
      const A = mesh(holedPlate(`roofA${s.series}${s.width}${s.depth}${nFans}`, rW, frontD, roofT, holes), pm, { cast: true, receive: true });
      A.rotation.x = -Math.PI / 2; A.name = 'Dachteil vorn'; rAdd(A, 0, roofY, rD / 2 - frontD / 2);
      const B = mesh(box(rW, roofT, rearD), pm, { cast: true, receive: true }); B.name = 'Dachteil hinten'; rAdd(B, 0, roofY, -rD / 2 + rearD / 2);
      const entryZ = -rD / 2 + rearD + entryD / 2;
      const fr = mesh(holedPlate(`entry${s.width}${entryD}`, rW, entryD, roofT, [rectPath(0, 0, W - mm(150), entryD - mm(26))]), pm); fr.rotation.x = -Math.PI / 2; rAdd(fr, 0, roofY, entryZ);
      const br = GFX.brushStrip(W - mm(150), Math.round((entryD - mm(20)) * 1000)); br.rotation.x = -Math.PI / 2; br.position.set(0, roofY - mm(1), entryZ); roofGroup.add(br);
      for (const sx of [-1, 1]) rAdd(mesh(box(mm(1.5), mm(18), rD), pm, { cast: true }), sx * (rW / 2 - mm(0.75)), roofY - mm(9), 0);
      rAdd(mesh(box(W, mm(0.6), mm(1.2)), M.seal), 0, roofY + mm(0.5), -rD / 2 + rearD);
      // vorgelaserte Lüfterausbrüche (Laserfugen), wenn nicht bestückt
      if (!nFans && !px) {
        const laser = memo('laserRing', () => new THREE.RingGeometry(mm(57.6), mm(58.2), 48)); const cnt = s.depth === 600 ? 4 : 6;
        for (let i = 0; i < cnt; i++) { const r2 = mesh(laser, M.seal); r2.rotation.x = -Math.PI / 2; r2.position.set(((i % 2) - 0.5) * fanPitchX, roofY + mm(0.8), D / 2 - mm(170) - Math.floor(i / 2) * mm(200)); roofGroup.add(r2); }
      }
      // Seitliche Kabeleinführung vorgelasert: IS-1 ab B 700, PX nur B 800 (Katalog IT-Rack S. 40 / S. 53)
      if ((!px && s.width >= 700) || (px && s.width === 800)) {
        const slot = memo(`sideEntry${Math.round(frontD * 1000)}`, () => { const w = mm(60), l = Math.min(frontD * 0.55, mm(600)); const sh = new THREE.Shape(); sh.moveTo(-w / 2, -l / 2); sh.lineTo(w / 2, -l / 2); sh.lineTo(w / 2, l / 2); sh.lineTo(-w / 2, l / 2); sh.lineTo(-w / 2, -l / 2); const hole = new THREE.Path(); hole.moveTo(-w / 2 + mm(0.3), -l / 2 + mm(0.3)); hole.lineTo(-w / 2 + mm(0.3), l / 2 - mm(0.3)); hole.lineTo(w / 2 - mm(0.3), l / 2 - mm(0.3)); hole.lineTo(w / 2 - mm(0.3), -l / 2 + mm(0.3)); hole.lineTo(-w / 2 + mm(0.3), -l / 2 + mm(0.3)); sh.holes.push(hole); return new THREE.ShapeGeometry(sh); });
        for (const sx of [-1, 1]) { const k = mesh(slot, M.seal); k.name = 'Kabeleinführung seitlich (vorgelasert)'; k.rotation.x = -Math.PI / 2; k.position.set(sx * (rW / 2 - mm(60)), roofY + mm(0.8), rD / 2 - frontD / 2); roofGroup.add(k); }
      }
      // PX: zusätzliche Bürstenfelder vorn und 6 oktogonale Lüfterausbrüche
      if (px) {
        const br2 = GFX.brushStrip(W - mm(150), 40); br2.rotation.x = -Math.PI / 2; br2.position.set(0, roofY - mm(1), rD / 2 - mm(40)); roofGroup.add(br2);
        if (!nFans) { const oct = memo('octRing', () => new THREE.RingGeometry(mm(56), mm(57), 8)); for (let i = 0; i < 6; i++) { const r2 = mesh(oct, M.seal); r2.rotation.set(-Math.PI / 2, 0, Math.PI / 8); r2.position.set(((i % 3) - 1) * mm(150), roofY + mm(0.8), mm(60) - Math.floor(i / 3) * mm(180)); roofGroup.add(r2); } }
      }
    }
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) bins.add('Dachschrauben ISO 7380 M6 TX30', GFX.FAST.lensTX30(), M.vc, mat4(sx * (W / 2 - mm(22)), roofY + roofGroup.position.y + mm(0.75), sz * (D / 2 - mm(22)), -Math.PI / 2, 0, (sx + sz + 2) * 0.4), GFX.FAST.farDome());
    // Dachlüfter (Lüftermodul 2-fach, 7719300; je Lüfter 162 m³/h)
    for (const [fx, fz] of fanPos) { const f = GFX.fanUnit(120); f.rotation.x = -Math.PI / 2; f.position.set(fx, roofY - mm(14), fz); g.add(f); }
    for (let r = 0; r < Math.ceil(nFans / 2); r++) { const hs = mesh(box(fanPitchX + mm(160), mm(40), mm(170)), M.zincIn); hs.name = 'Lüftermodul 2-fach'; hs.position.set(0, roofY - mm(48), D / 2 - mm(170) - r * mm(200)); g.add(hs); }

    // ---------- Boden ----------
    const accNames = Object.keys(s.accessories || {}).map(id => (productById(id) || {}).name || '');
    const floorModule = accNames.find(n => /Bodenmodul|Bodenblech/.test(n));
    if (s.series === 'is1ip54' || floorModule) {
      const withBrush = floorModule && /Kabel|Bürste/.test(floorModule);
      const fw = W - 2 * P - 2 * inset, fd = D - 2 * P;
      const fl = mesh(holedPlate(`floorM${s.width}${s.depth}${!!withBrush}`, fw, fd, mm(1.5), withBrush ? [rectPath(0, fd / 2 - mm(90), fw - mm(60), mm(70))] : []), M.zincIn, { receive: true });
      fl.rotation.x = -Math.PI / 2; fl.name = 'Bodenmodul'; add(fl, 0, y0 + P, 0);
      if (withBrush) { const b = GFX.brushStrip(fw - mm(60), 70); b.rotation.x = -Math.PI / 2; b.position.set(0, y0 + P, -fd / 2 + mm(90)); g.add(b); }
    } else if (px) {
      for (const sz of [-1, 1]) add3(box(W - 2 * P, mm(1.5), mm(90)), pm, 0, y0 + P, sz * (D / 2 - P - mm(45)));
      const b = GFX.brushStrip(W - 2 * P - mm(40), 50); b.rotation.x = -Math.PI / 2; b.position.set(0, y0 + P + mm(1), -D / 2 + P + mm(45)); g.add(b);
    }

    // ---------- Seitenwände (IS-1 ab H ≥ 1800 und T ≥ 1000 zweigeteilt) ----------
    const sides = new THREE.Group(); sides.name = 'Seitenwände'; sides.userData.isSides = true;
    const split = S.sidesSplitRule && rackHeightMm(s) >= 1800 && s.depth >= 1000;
    const wallRight = s.sides !== 'none' && opt.rightWall, wallLeft = s.sides !== 'none' && opt.leftWall;
    for (const sx of [-1, 1]) {
      if ((sx < 0 && !wallLeft) || (sx > 0 && !wallRight)) continue;
      const n = split ? 2 : 1, gap = mm(3);
      const spanD = px ? D - 2 * P + mm(4) : D - mm(4);
      const pd = (spanD - gap * (n - 1)) / n, ph = px ? Hf - 2 * P + mm(4) : Hf - mm(4);
      const xOuter = px ? sx * (W / 2 - mm(3)) : sx * W / 2;
      for (let i = 0; i < n; i++) {
        const sp = new THREE.Group(); sp.name = `Seitenwand ${sx < 0 ? 'links' : 'rechts'}${n > 1 ? (i ? ' vorn' : ' hinten') : ''}`;
        sp.add(mesh(box(mm(1.5), ph, pd), pm, { cast: true, receive: true }).translateX(xOuter - sx * mm(0.75)));
        for (const e of [-1, 1]) { const k = mesh(box(mm(18), ph, mm(1.5)), pm); k.position.set(xOuter - sx * mm(9), 0, e * (pd / 2 - mm(0.75))); sp.add(k); }
        for (const e of [-1, 1]) { const k = mesh(box(mm(18), mm(1.5), pd), pm); k.position.set(xOuter - sx * mm(9), e * (ph / 2 - mm(0.75)), 0); sp.add(k); }
        // Versteifungssicken innen
        for (const f of [-0.25, 0.25]) { const r = mesh(box(mm(10), ph - mm(60), mm(3)), pm); r.position.set(xOuter - sx * mm(6), 0, f * pd); sp.add(r); }
        sp.position.set(0, px ? y0 + P - mm(2) + ph / 2 : y0 + mm(2) + ph / 2, -spanD / 2 + pd / 2 + i * (pd + gap));
        sides.add(sp);
        if (!px) for (const [ey, ez] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]]) bins.add('Seitenwandschrauben ISO 7380 M6 TX30', GFX.FAST.lensTX30(), M.vc,
          mat4(xOuter, sp.position.y + ey * (ph / 2 - mm(45)), sp.position.z + ez * (pd / 2 - mm(22)), (ey + 2) * 0.7 + ez, sx * Math.PI / 2, 0), GFX.FAST.farDome());
      }
    }
    g.add(sides);
    if ((s.cooling === 'filter' || s.cooling === 'filterL') && wallRight) sides.add(filterFans(s, W, y0, Hf));

    // ---------- 19"-Ebenen ----------
    const railH = mm(s.he * HE_MM);
    const yR = y0 + (Hf - railH) / 2;
    // 19"-Ebene: Rangierraum vorne (tiefenvariabel im 25-mm-Raster) und Ebenenabstand nach Katalog
    const zf = zFrontOuter - mm(s.frontSpace ?? S.frameOffset);
    const ebene = mm(planeGap(s));
    const twoPlanes = s.planes !== 1;
    const zr = zf - ebene;
    const xOff = s.width === 700 ? mm(40) : 0;       // B 700: 19"-Ebene asymmetrisch, 100 mm Kabelraum links
    const yU = u => yR + (u - 1) * mm(HE_MM);
    const rails = new THREE.Group(); rails.name = '19"-Profile (verzinkt, HE-Nummerierung)'; g.add(rails);
    const numMat = memo('railNumMat' + s.he, () => new THREE.MeshBasicMaterial({ map: GFX.railNumberTex(s.he), transparent: true, depthWrite: false }));
    for (const sx of [-1, 1]) {
      for (const [zz, front] of (twoPlanes ? [[zf, true], [zr, false]] : [[zf, true]])) {
        const face = mesh(GFX.rail19(s.he), M.zincIn, { cast: true }); face.scale.x = front ? sx : -sx; face.position.set(xOff + sx * mm(238), yR + railH / 2, zz - mm(1) * (front ? 1 : -1)); if (!front) face.rotation.y = Math.PI; rails.add(face);
        const fl = mesh(box(mm(2), railH, mm(42)), M.zincIn); fl.position.set(xOff + sx * mm(250), yR + railH / 2, zz + (front ? -1 : 1) * mm(21)); rails.add(fl);
        const num = mesh(plane(mm(9), railH), numMat); num.position.set(xOff + sx * mm(246.5), yR + railH / 2, zz + (front ? 1 : -1) * mm(0.3)); if (!front) num.rotation.y = Math.PI; num.renderOrder = 2; rails.add(num);
      }
    }
    // Einbauholme bzw. Querträger oben/unten im 25-mm-Raster + Tiefenstreben
    const innerHalf = W / 2 - inset - P;
    for (const zz of (twoPlanes ? [zf, zr] : [zf])) for (const yy of [yR - mm(22), yR + railH + mm(22)]) {
      const dz = zz === zf ? -mm(28) : mm(28);
      if (s.width > 600 || px) {
        const q = mesh(box(2 * innerHalf, mm(30), mm(30)), M.zincIn, { cast: true }); q.name = 'Querträger'; q.position.set(0, yy, zz + dz); rails.add(q);
        const hs = mesh(GFX.holeStrip(2 * innerHalf - mm(20), 12, 25, 6), M.zincDark); hs.rotation.z = Math.PI / 2; hs.position.set(0, yy, zz + dz + (zz === zf ? mm(15.8) : -mm(15.8))); rails.add(hs);
      } else for (const sx of [-1, 1]) {
        const len = innerHalf - mm(238) + mm(14);
        const a = mesh(box(len, mm(40), mm(30)), M.zincIn); a.name = 'Einbauwinkel'; a.position.set(sx * (innerHalf - len / 2), yy, zz + dz); rails.add(a);
      }
    }
    for (const sx of [-1, 1]) for (const yy of [yR - mm(22), yR + railH + mm(22)]) {
      const st = mesh(box(mm(30), mm(40), ebene + mm(80)), M.zincIn, { cast: true }); st.name = 'Tiefenstrebe'; st.position.set(sx * (innerHalf - mm(15)), yy, (zf + zr) / 2); rails.add(st);
      const hs = mesh(GFX.holeStrip(ebene + mm(60), 14, 25, 7), M.zincDark); hs.rotation.set(-Math.PI / 2, 0, 0); hs.position.set(sx * (innerHalf - mm(15)), yy + mm(20.8), (zf + zr) / 2); rails.add(hs);
    }
    // Colocation: Trennböden + Querriegel je Abteil
    if (s.compartments > 1) for (let i = 1; i < s.compartments; i++) {
      const yy = y0 + Hf * i / s.compartments;
      const tb = add3(box(2 * innerHalf, mm(1.5), D - 2 * P), pm, 0, yy, 0, { receive: true }); tb.name = `Trennboden Abteil ${i}/${i + 1}`;
      for (const zz of [zF - P / 2, zB + P / 2]) add3(box(2 * innerHalf, mm(40), P - mm(6)), pm, 0, yy, zz);
    }

    // ---------- 0-HE-PDUs (Artikeldaten: Länge, Abgänge, Klasse) ----------
    const rearDoorInner = zB - doorOut + mm(DOOR_T);
    const pdus = [];
    const pp = pduProduct(s);
    let deviceBackLimit = rearDoorInner + mm(40);
    if (pp && pp.pdu && pp.pdu.mount === '0U') {
      const sideMount = s.width >= 800;                      // B 800: seitlich neben der 19"-Ebene
      for (let i = 0; i < s.pdu.count; i++) {
        const sx = i === 0 ? -1 : 1;
        const len = Math.min(mm(pp.pdu.len), Hf - 2 * P - mm(20));
        const x = sideMount ? sx * (innerHalf - mm(38)) : sx * mm(150);
        const z = sideMount ? (zr + rearDoorInner) / 2 : rearDoorInner + mm(60) + mm(26.3);
        const yMid = y0 + P + mm(10) + len / 2;
        const pdu = pduVertical(pp, len, i); pdu.position.set(x, yMid, z); pdu.rotation.y = Math.PI; g.add(pdu);
        if (!sideMount) deviceBackLimit = Math.max(deviceBackLimit, z + mm(26.3) + mm(10));
        pdus.push({ x, z, yMid, len, side: sx, outlets: pdu.userData.outlets.map(o => ({ ...o, used: false })) });
        // Montageset Smart PDU: Halter oben/unten an der Tiefenstrebe bzw. am Querträger
        for (const yy of [yMid + len / 2 - mm(60), yMid - len / 2 + mm(60)]) add3(box(sideMount ? mm(90) : mm(80), mm(30), mm(4)), M.zincIn, x + (sideMount ? sx * mm(20) : 0), yy, z + mm(30));
        // Zuleitung durch die Dach-Kabeleinführung
        const leadLen = y1 - (yMid + len / 2) - mm(4);
        if (leadLen > 0) add3(cyl(mm(8), mm(8), leadLen, 12), M.hoseBlack, x, yMid + len / 2 + leadLen / 2, z);
      }
    }

    // ---------- Einbaugeräte ----------
    const devs = new THREE.Group(); devs.name = 'Einbaugeräte'; g.add(devs);
    const usable = zf - deviceBackLimit;
    const placed = [];
    for (const d of s.devices) {
      const Dv = DEVICES[d.type]; if (!Dv) continue;
      const inst = Devices.create(d, { depth: usable, color: s.color });
      inst.position.set(xOff, yU(d.u), zf); devs.add(inst); placed.push({ d, inst });
      for (let k = 0; k < Dv.u; k++) for (const sx of [-1, 1]) bins.add(`Befestigungssatz 19" (ISO 7380 M6×16 TX30, Rosette, Käfigmutter) ${(k + (sx > 0 ? 1 : 0) + d.u) % 3 + 1}`, GFX.rackMountSet((k + (sx > 0 ? 1 : 0) + d.u) % 3), M.vc, mat4(xOff + sx * mm(232.55), yU(d.u + k) + mm(22.225), zf + mm(1.6)), GFX.rackMountSetFar());
    }

    // ---------- Kühlung im/am Schrank ----------
    let manifolds = null;
    if (s.cooling === 'dlc') manifolds = manifold(g, s, { W: 2 * innerHalf, zB: rearDoorInner, yR, railH });
    if (s.cooling === 'slotIn') g.add(slotInCooler(s, { innerHalf, P, y0, Hf, zf, zB: rearDoorInner }));
    const wcUnit = s.cooling === 'wallCooler' ? wallCooler(s, { W, y0, Hf, D }) : null;
    if (wcUnit) g.add(wcUnit);

    // ---------- Verkabelung, Sensorik, Zubehör ----------
    if (opt.cables) { const cab = cabling(s, { placed, pdus, zf, yU, manifolds, detail: opt.detail, xOff }); if (cab) g.add(cab); }
    if (s.rms !== 'none') sensors(g, s, { innerHalf, P, zF, zB, y0, Hf, yR, railH });
    accessories3D(g, s, { W, D, P, innerHalf, y0, Hf, zf, zr, yR, railH, xOff, accNames });

    // ---------- Türen ----------
    const doors = [];
    if (wcUnit) doors.push({ ...wcUnit.userData.door, info: { ...wcUnit.userData.door.info, wallCooler: true } });   // Tür WallCooler mit der Racktür öffnen
    const doorH = px ? Hf - 2 * P + mm(2) : Hf - mm(4);
    const doorW = px ? 2 * (W / 2 - P) - mm(4) : W - mm(3);
    const doorY0 = px ? y0 + P - mm(1) : y0 + mm(2);
    const specMax = opt.bayed ? Math.min(S.openMax, 180) : S.openMax;
    const makeSet = (side, type) => {
      const holder = new THREE.Group(); holder.name = side === 'front' ? 'Fronttür' : 'Rücktür';
      if (side === 'rear') holder.rotation.y = Math.PI;
      g.add(holder);
      const comp = s.compartments, leaves = [];
      const dbl = s.doorStyle === 'double' && (S.doubleDoor === true || (S.doubleDoor === 'rear' && side === 'rear'));
      if (comp > 1) { const gap = mm(4), lh = (doorH - gap * (comp - 1)) / comp; for (let i = 0; i < comp; i++) leaves.push({ w: doorW, h: lh, y: doorY0 + lh / 2 + i * (lh + gap), hingeRight: true, name: `Abteil ${i + 1}`, points: 2, hinges: 2 }); }
      else if (dbl) { const lw = doorW / 2 - mm(1.5); leaves.push({ w: lw, h: doorH, y: doorY0 + doorH / 2, hingeRight: false, name: 'links (Standflügel)', points: 4, handle: false }, { w: lw, h: doorH, y: doorY0 + doorH / 2, hingeRight: true, name: 'rechts', points: 4 }); }
      else leaves.push({ w: doorW, h: doorH, y: doorY0 + doorH / 2, hingeRight: S.hingeRight !== false, name: '', points: rackHeightMm(s) <= 1210 ? 2 : 4 });
      for (const L of leaves) {
        const leafDir = L.hingeRight ? -1 : 1;
        const pivot = new THREE.Group(); pivot.name = `${holder.name}${L.name ? ' ' + L.name : ''} – Scharnierachse`;
        pivot.position.set(L.hingeRight ? doorW / 2 : -doorW / 2, L.y, zFrontOuter);
        const handleY = Math.min(L.h / 2 - mm(170), Math.max(-L.h / 2 + mm(170), mm(1050) - L.y));
        pivot.add(doorLeaf({ w: L.w, h: L.h, type, color: s.color, leafDir, lock: s.lock, series: s.series, points: px ? 1 : L.points, hinges: L.hinges || (L.h > 2.3 ? 4 : L.h > 1.5 ? 3 : 2), perf: S.perf, handleY, handle: L.handle !== false, t: px ? 20 : DOOR_T }));
        pivot.userData.pick = { kind: 'door', side, label: `${holder.name}${L.name ? ' ' + L.name : ''}` };
        holder.add(pivot);
        doors.push({ pivot, info: { rackId: opt.rackId, side, w: L.w, t: mm(px ? 20 : DOOR_T), leafDir, specMax, name: pivot.name } });
      }
      // Gegenrahmen / Anschlag im Rahmen für PX-Innentüren
      if (px) for (const sy of [-1, 1]) add3(box(doorW, mm(12), mm(4)), M.seal, 0, doorY0 + doorH / 2 + sy * (doorH / 2 + mm(6)), side === 'front' ? zF - mm(22) : zB + mm(22));
    };
    makeSet('front', s.doorFront);
    if (s.cooling === 'backCooler') { const bc = backCooler(s, { W: doorW, H: doorH, y: doorY0 + doorH / 2, zOuter: zFrontOuter }); g.add(bc.holder); doors.push(...bc.doors.map(d => ({ ...d, info: { ...d.info, rackId: opt.rackId, specMax: Math.min(d.info.specMax, specMax) } }))); }
    else if (s.doorRear === 'backwall') { const bw = add3(box(doorW, doorH, mm(1.5)), pm, 0, doorY0 + doorH / 2, zB - doorOut + mm(0.75), { cast: true }); bw.name = 'Rückwand (verschraubt)';
      for (const [ex, ey] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]]) bins.add('Rückwandschrauben ISO 7380 M6 TX30', GFX.FAST.lensTX30(), M.vc, mat4(ex * (doorW / 2 - mm(25)), doorY0 + doorH / 2 + ey * (doorH / 2 - mm(25)), zB - doorOut - mm(0.2), 0, Math.PI, 0), GFX.FAST.farDome()); }
    else if (rearDoor) makeSet('rear', s.doorRear);

    // ---------- Aufstellung ----------
    baseParts(g, s, { W, D, pm, px });
    bins.build(g);
    g.userData = { W: mm(s.width), D: mm(s.depth), H: Hf, base, top: y1 + roofGroup.position.y, doors, sides, zf, zr, yU };
    return g;
  }

  /* ================= Aufstellung ================= */
  function baseParts(g, s, { W, D, pm, px }) {
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const b = s.base;
    if (b === 'wall') return;
    if (b === 'feet') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        if (px) {   // PX: Stellfüße M10 mit Sechskant
          const f = mesh(cyl(mm(8.5), mm(8.5), mm(7), 6), M.zincDark, { cast: true }); f.name = 'Stellfuß M10'; add(f, sx * (W / 2 - mm(28)), mm(6.5), sz * (D / 2 - mm(28)));
          add(mesh(cyl(mm(14), mm(16), mm(4), 20), M.plasticBlack), f.position.x, mm(2), f.position.z);
        } else { const f = mesh(GFX.levelFoot(), M.vc, { cast: true }); f.name = 'Stellfuß M12'; f.scale.set(1, 16 / 40, 1); add(f, sx * (W / 2 - mm(31.25)), 0, sz * (D / 2 - mm(31.25))); }   // Stellfußabstand E/H laut Maßtabelle S. 15 (B 600: 534,5 mm)
      }
    } else if (b === 'rubber') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(mesh(cyl(mm(12), mm(14), mm(11), 20), M.rubber, { cast: true }), sx * (W / 2 - mm(40)), mm(5.5), sz * (D / 2 - mm(50)));
    } else if (b.startsWith('plinth')) {
      // Sockel nach Katalog S. 27: Sockelecken in Schrankfarbe (verschraubt), abnehmbare Blenden,
      // belüftet mit versetzten Langlochreihen; nivellierbar über die Serien-Stellfüße unter den Ecken
      const h = mm(BASES[b].h), vent = /Vent/.test(b), lift = mm(8);
      const pg = new THREE.Group(); pg.name = BASES[b].name; g.add(pg);
      const pAdd = (m, x, y, z) => { m.position.set(x, y, z); pg.add(m); return m; };
      const cw = mm(62), hb = h - lift;
      const slotRows = h > 0.15 ? 7 : 5, slotL = mm(64), slotH = mm(7), pitchX = mm(76);
      const panel = (len, key) => {
        const pw = len - 2 * cw - mm(2), ph = hb - mm(14);
        if (!vent) return { geo: box(pw, ph, mm(1.5)), pw, ph };
        const geo = memo(`plinthVentGeo${key}${Math.round(len * 1000)}${Math.round(h * 1000)}`, () => {
          const holes = [], cols = Math.floor((pw - mm(30)) / pitchX), rowPitch = Math.min(mm(13), (ph - mm(24)) / (slotRows - 1)) * (h > 0.15 ? 1.7 : 1);
          const y0r = -((slotRows - 1) * rowPitch) / 2;
          for (let r = 0; r < slotRows; r++) {
            const odd = r % 2, n = odd ? cols - 1 : cols, x0 = -((n - 1) * pitchX) / 2;
            for (let c = 0; c < n; c++) holes.push(slotPath(x0 + c * pitchX, y0r + r * rowPitch, slotL, slotH));
          }
          return holedPlate(`plinthVent${key}${Math.round(len * 1000)}${Math.round(h * 1000)}`, pw, ph, mm(1.5), holes);
        });
        return { geo, pw, ph };
      };
      for (const sz of [-1, 1]) {
        const { geo, ph } = panel(W, 'f');
        const pn = mesh(geo, pm, { cast: true, receive: true }); pn.name = vent ? 'Sockelblende belüftet' : 'Sockelblende'; pAdd(pn, 0, lift + mm(7) + ph / 2, sz * (D / 2 - mm(2)));
        if (vent) { const back = mesh(box(W - 2 * cw - mm(20), ph - mm(10), mm(1)), M.steelBlack); pAdd(back, 0, lift + mm(7) + ph / 2, sz * (D / 2 - mm(30))); }
      }
      for (const sx of [-1, 1]) {
        const { geo, ph } = panel(D, 's');
        const pn = mesh(geo, pm, { cast: true, receive: true }); pn.rotation.y = Math.PI / 2; pn.name = vent ? 'Sockelblende seitlich belüftet' : 'Sockelblende seitlich'; pAdd(pn, sx * (W / 2 - mm(2)), lift + mm(7) + ph / 2, 0);
      }
      // Sockelecken: gekantetes Eckblech mit Befestigungsschraube je Sichtseite
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = sx * (W / 2 - cw / 2), cz = sz * (D / 2 - cw / 2);
        pAdd(mesh(box(cw, hb, mm(1.5)), pm, { cast: true, receive: true }), cx, lift + hb / 2, sz * (D / 2 - mm(0.75))).name = 'Sockelecke';
        pAdd(mesh(box(mm(1.5), hb, cw), pm, { cast: true, receive: true }), sx * (W / 2 - mm(0.75)), lift + hb / 2, cz);
        pAdd(mesh(box(cw - mm(3), mm(1.5), cw - mm(3)), pm), cx, h - mm(0.75), cz);
        const s1 = mesh(GFX.FAST.lensTX20Black(), M.vc); s1.name = 'Sockelschraube'; pAdd(s1, cx + sx * mm(6), lift + hb * 0.55, sz * (D / 2 + mm(0.2)));
        if (sz < 0) s1.rotation.y = Math.PI;
        const s2 = mesh(GFX.FAST.lensTX20Black(), M.vc); s2.rotation.y = sx * Math.PI / 2; pAdd(s2, sx * (W / 2 + mm(0.2)), lift + hb * 0.55, cz + sz * mm(6));
        const f = mesh(GFX.levelFoot(), M.vc, { cast: true }); f.name = 'Stellfuß M12 (Sockel)'; f.scale.set(1, lift / mm(40), 1); pAdd(f, cx, 0, cz);
      }
    } else if (b === 'castors' || b === 'castorsHeavy') {
      const heavy = b === 'castorsHeavy';
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = mesh(GFX.castor(!heavy && sz > 0), M.vc, { cast: true }); c.name = heavy ? 'Schwerlastrolle' : (sz > 0 ? 'Lenkrolle mit Feststeller' : 'Lenkrolle'); if (heavy) c.scale.set(1.1, 0.44, 1.1); add(c, sx * (W / 2 - mm(55)), 0, sz * (D / 2 - mm(70))); }
    }
  }

  /* ================= Filterlüfter in der Seitenwand ================= */
  function filterFans(s, W, y0, Hf) {
    const big = s.cooling === 'filterL';
    const g = new THREE.Group(); g.name = big ? 'Filterlüfter groß 7680500 + Austrittsfilter 7681500' : 'Filterlüfter klein 7680000 + Austrittsfilter 7681000';
    const size = mm(big ? 250 : 148), depthOut = mm(big ? 30 : 22);
    const light = memo('fanGrey', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff RAL 7035', color: '#C9CBC7', roughness: 0.55 }));
    for (const [yy, inlet] of [[y0 + mm(big ? 380 : 300), true], [y0 + Hf - mm(big ? 380 : 300), false]]) {
      const u = new THREE.Group(); u.name = inlet ? 'Filterlüfter (Zuluft)' : 'Austrittsfilter'; u.position.set(W / 2, yy, 0); u.rotation.y = Math.PI / 2;
      u.add(mesh(rbox(size, size, depthOut, mm(4)), light, { cast: true }).translateZ(depthOut / 2));
      // Durchgehende Lamellen im umlaufenden Rahmen (Katalog S. 28 / S. 81)
      const lamN = big ? 26 : 16, inner = size - mm(big ? 28 : 18);
      const lam = [];
      for (let i = 0; i < lamN; i++) lam.push([new THREE.BoxGeometry(inner, mm(1.6), mm(9)), '#C9CBC7', mat4(0, -inner / 2 + mm(3) + i * (inner - mm(6)) / (lamN - 1), depthOut + mm(3), -0.6, 0, 0)]);
      const bw = (size - inner) / 2;
      for (const sy of [-1, 1]) { lam.push([new THREE.BoxGeometry(size, bw, mm(6)), '#CDCFCB', mat4(0, sy * (size / 2 - bw / 2), depthOut + mm(3))]); lam.push([new THREE.BoxGeometry(bw, inner, mm(6)), '#CDCFCB', mat4(sy * (size / 2 - bw / 2), 0, depthOut + mm(3))]); }
      u.add(mesh(memo('louvre2' + big, () => mergeColored(lam)), M.vc));
      const matF = mesh(box(size * 0.84, size * 0.84, mm(3)), M.filterMat); matF.position.z = depthOut - mm(4); u.add(matF);
      if (inlet) { const f = GFX.fanUnit(big ? 200 : 120, { grille: false }); f.position.z = -mm(15); f.scale.setScalar(0.9); u.add(f); }
      g.add(u);
    }
    return g;
  }

  /* ================= iFlex / EasyNet Rack PDU vertikal ================= */
  function pduVertical(p, len, idx) {
    const g = new THREE.Group(); g.name = `${p.name} – ${p.id} (Einspeisung ${idx ? 'B' : 'A'})`;
    const easy = p.pdu.family === 'EasyNet';
    const hw = mm(easy ? 44 : 65), hd = mm(easy ? 47 : 52.6);
    const body = memo('pduBody' + easy, () => easy ? new THREE.MeshStandardMaterial({ name: 'Alu natur', color: '#C3C7CB', metalness: 0.85, roughness: 0.35 }) : new THREE.MeshStandardMaterial({ name: 'Alu eloxiert schwarz', color: '#16171A', metalness: 0.55, roughness: 0.38 }));
    g.add(mesh(rbox(hw, len, hd, mm(3), 2), body));
    // Endkappen Alu natur (iFlex-Produktbild), Gravurlinien der Sicherungsgruppen hell auf schwarzem Eloxal
    for (const sy of [-1, 1]) g.add(mesh(rbox(hw + mm(1), mm(10), hd + mm(1), mm(2), 2), memo('pduCap', () => new THREE.MeshStandardMaterial({ name: 'Endkappe Alu natur', color: '#C6CACE', metalness: 0.85, roughness: 0.32 }))).translateY(sy * (len / 2 - mm(5))));
    const out = [], P2 = [];
    const face = hd / 2 + mm(1);
    const smart = p.pdu.cls !== 'B';
    const wide = hw > mm(50);
    let y = len / 2 - mm(smart ? 200 : 70);
    const groups = Math.max(1, (p.pdu.ph === 3 ? 3 : 1) * (p.pdu.amp === 32 ? 2 : 1));
    const per = { c13: Math.ceil((p.pdu.c13 || 0) / groups), c19: Math.ceil((p.pdu.c19 || 0) / groups), sch: Math.ceil((p.pdu.sch || 0) / groups) };
    let l13 = p.pdu.c13 || 0, l19 = p.pdu.c19 || 0, lsch = p.pdu.sch || 0;
    const frameLine = (ya, yb) => { for (const yy of [ya, yb]) P2.push([new THREE.BoxGeometry(hw - mm(8), mm(0.8), mm(0.3)), '#AEB3B8', mat4(0, yy, face)]); for (const sx of [-1, 1]) P2.push([new THREE.BoxGeometry(mm(0.8), ya - yb, mm(0.3)), '#AEB3B8', mat4(sx * (hw / 2 - mm(4)), (ya + yb) / 2, face)]); };
    for (let gi = 0; gi < groups && y > -len / 2 + mm(60); gi++) {
      const gStart = y + mm(16);
      for (let k = 0; k < per.sch && lsch > 0; k++, lsch--) { P2.push([new THREE.CylinderGeometry(mm(19), mm(19), mm(2), 32).rotateX(Math.PI / 2), '#1C1D20', mat4(0, y, face)], [new THREE.CylinderGeometry(mm(16.5), mm(16.5), mm(3), 32).rotateX(Math.PI / 2), '#050506', mat4(0, y, face + mm(0.4))]); for (const sx of [-1, 1]) P2.push([new THREE.BoxGeometry(mm(2), mm(8), mm(3.2)), '#A9AEB3', mat4(sx * mm(15.5), y, face + mm(0.5))]); out.push({ y, type: 'Schuko' }); y -= mm(46); }
      for (let k = 0; k < per.c19 && l19 > 0; k++, l19--) { P2.push([new THREE.BoxGeometry(mm(30), mm(23), mm(2)), '#1C1D20', mat4(0, y, face)], [new THREE.BoxGeometry(mm(26), mm(18), mm(2.6)), '#050506', mat4(0, y, face + mm(0.2))]); for (const dx of [-mm(6), mm(6)]) P2.push([new THREE.BoxGeometry(mm(1.8), mm(7), mm(2.8)), '#1C1D20', mat4(dx, y, face + mm(0.3))]); out.push({ y, type: 'C19' }); y -= mm(38); }
      for (let k = 0; k < per.c13 && l13 > 0; k += wide ? 2 : 1) {
        for (const dx of wide ? [-mm(14), mm(14)] : [0]) {
          if (l13 <= 0) break;
          P2.push([new THREE.BoxGeometry(mm(22), mm(17), mm(2)), '#1C1D20', mat4(dx, y, face)], [new THREE.BoxGeometry(mm(18.5), mm(13), mm(2.6)), '#050506', mat4(dx, y, face + mm(0.2))]);
          for (const [ex, ey] of [[-mm(6), -mm(1.5)], [0, mm(3)], [mm(6), -mm(1.5)]]) P2.push([new THREE.BoxGeometry(mm(1.8), mm(4.4), mm(2.8)), '#1C1D20', mat4(dx + ex, y + ey, face + mm(0.3))]);
          out.push({ y, type: 'C13' }); l13--;
        }
        y -= mm(26);
      }
      frameLine(gStart, y + mm(10));
      if (!easy) { P2.push([new THREE.CylinderGeometry(mm(6), mm(6), mm(4), 20).rotateX(Math.PI / 2), '#111214', mat4(0, y - mm(2), face + mm(1))]); y -= mm(20); }   // Leitungsschutzschalter je Gruppe
      y -= mm(10);
    }
    g.add(mesh(memo(`pduOut${p.id}${Math.round(len * 1000)}`, () => mergeColored(P2)), M.vc));
    const lab = mesh(plane(mm(30), mm(30)), memo('pduLab' + idx, () => new THREE.MeshBasicMaterial({ map: GFX.textTex(idx ? 'B' : 'A', { w: 128, h: 128, font: '800 100px "Inter"', color: '#D8DCE0' }), transparent: true })));
    lab.position.set(0, -len / 2 + mm(36), face + mm(0.2)); g.add(lab);
    if (smart) {
      const ctrl = mesh(rbox(hw - mm(6), mm(130), mm(4), mm(2)), M.plasticBlack); ctrl.name = 'Controller'; ctrl.position.set(0, len / 2 - mm(110), face + mm(1.5)); g.add(ctrl);
      const lcd = mesh(plane(mm(46), mm(24)), screenMat('pduLcd' + idx, idx ? 'B 7,4 A' : 'A 7,2 A', { w: 256, h: 128, font: '700 54px "JetBrains Mono", monospace', color: '#CFEFFF', bg: '#0C3A66' }));
      lcd.position.set(0, len / 2 - mm(72), face + mm(3.6)); g.add(lcd);
      const rj = memo('pduRj', () => mergeColored(Devices.rj45Parts(0, 0, 0)));
      for (let i = 0; i < 3; i++) g.add(mesh(rj, M.vc).translateY(len / 2 - mm(110) - i * mm(18)).translateZ(face + mm(3.6)));
      const usb = mesh(box(mm(12), mm(5), mm(1)), M.portInner); usb.position.set(0, len / 2 - mm(165), face + mm(3.6)); g.add(usb);
    }
    const gland = mesh(cyl(mm(16), mm(16), mm(20), 6), M.plasticBlack); gland.position.y = len / 2 + mm(10); g.add(gland);
    g.userData.outlets = out;
    return g;
  }

  /* ================= DLC-Manifold (Edelstahl, UQD-Kupplungen) ================= */
  function manifold(g, s, { W, zB, yR, railH }) {
    const res = [];
    const len = Math.min(railH, mm(rackHeightMm(s) >= 2200 ? 1800 : 1500));
    const y0m = yR + (railH - len) / 2;
    const x0 = -(W / 2 - mm(70));
    const z = zB + mm(70);
    const grp = new THREE.Group(); grp.name = `Manifoldsystem Edelstahl ${fmtNum(Math.round(len * 1000))} mm`;
    for (const [dx, mat, name, side] of [[0, M.pipeSupply, 'Vorlauf', -1], [mm(56), M.pipeReturn, 'Rücklauf', 1]]) {
      const tube = mesh(box(mm(40), len, mm(40)), M.stainless, { cast: true }); tube.name = `Verteiler ${name}`; tube.position.set(x0 + dx, y0m + len / 2, z); grp.add(tube);
      const band = mesh(box(mm(41), mm(24), mm(41)), mat); band.position.set(x0 + dx, y0m + len - mm(30), z); grp.add(band);
      const cap = mesh(box(mm(44), mm(10), mm(44)), M.stainless); cap.position.set(x0 + dx, y0m + len + mm(5), z); grp.add(cap);
      const vent = mesh(cyl(mm(5), mm(5), mm(18), 12), M.brass); vent.name = 'Entlüftungsventil'; vent.position.set(x0 + dx, y0m + len + mm(19), z); grp.add(vent);
      const feed = mesh(cyl(mm(18), mm(18), Math.max(mm(20), y0m - mm(20)), 16), M.insulation); feed.position.set(x0 + dx, y0m / 2, z); grp.add(feed);
      const valve = mesh(box(mm(30), mm(40), mm(30)), M.plasticBlack); valve.name = 'Absperrventil'; valve.position.set(x0 + dx, y0m - mm(10), z); grp.add(valve);
      const ports = [], parts = [];
      const n = Math.floor(len / mm(48));
      for (let i = 0; i < n; i++) {
        const yy = y0m + mm(40) + i * mm(48);
        parts.push([new THREE.CylinderGeometry(mm(7), mm(7), mm(34), 14).rotateZ(Math.PI / 2), '#C49A48', mat4(x0 + dx + mm(34), yy, z)]);
        parts.push([new THREE.CylinderGeometry(mm(8.5), mm(8.5), mm(6), 14).rotateZ(Math.PI / 2), side < 0 ? '#1E63D6' : '#D8342E', mat4(x0 + dx + mm(48), yy, z)]);
        ports.push({ y: yy, x: x0 + dx + mm(52), z });
      }
      grp.add(mesh(memo(`manPorts${n}${dx}`, () => mergeColored(parts)), M.vc));
      for (const yy of [y0m + mm(10), y0m + len - mm(10)]) { const br = mesh(box(mm(60), mm(30), mm(60)), M.zincIn); br.position.set(x0 + dx, yy, z + mm(40)); grp.add(br); }
      res.push({ side, ports, mat });
    }
    g.add(grp);
    return res;
  }

  /* ================= Slot-InCooler (im Rack, rechts neben der 19"-Ebene) ================= */
  /* Slot-InCooler (IT-Cooling S. 33–35, Herstellerbild slot-in_cooler): 105 × 934–1.134 × 1.710 mm zwischen 19"-Ebene
     und Seitenwand. Lange Seite zur 19"-Ebene als blankes verzinktes Blech; vorne schwarze Säule mit hellgrauer
     Elektrobox (rot-gelber Hauptschalter, Display) und Anschlusskasten auf halber Höhe; hinten schwarze Säule mit
     4 runden Ventilatoren, die zur 19"-Ebene vorstehen; unten Kupferrohre 1" mit Messingverschraubungen, Kondensat ½". */
  function slotInCooler(s, { innerHalf, P, y0, Hf, zf, zB }) {
    const g = new THREE.Group(); g.name = 'Slot-InCooler 10 kW';
    const h = Math.min(mm(1710), Hf - 2 * P - mm(20)), w = mm(105), d = Math.min(mm(1134), Math.max(mm(500), zf - zB - mm(60)));
    const x = innerHalf - w / 2 - mm(4), yb = y0 + P + mm(10), yc = yb + h / 2, zc = (zf + zB) / 2 - mm(20);
    const zFront = zc + d / 2, colD = mm(150);
    const black = powder('9005');
    const light = memo('slotBoxGrey', () => new THREE.MeshStandardMaterial({ name: 'Elektrobox hellgrau', color: '#C9CDD0', metalness: 0.3, roughness: 0.5 }));
    const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    // Verzinkte Seitenplatte (Wärmeübertragermodul) zur 19"-Ebene, Fuge der beiden verschiebbaren Module
    const pD = d - 2 * colD;
    add(mesh(box(w - mm(10), h - mm(40), pD), M.zinc, { cast: true, receive: true }), x + mm(5), yc, zFront - colD - pD / 2).name = 'Wärmeübertragermodul (verzinkt)';
    add(mesh(box(mm(2), h - mm(60), mm(3)), M.seal), x - w / 2 + mm(4), yc, zFront - colD - pD * 0.45).name = 'Modulfuge';
    // Vordere Säule (schwarz) mit Elektrobox und Anschlusskasten
    add(mesh(rbox(w, h, colD, mm(2), 2), black, { cast: true }), x, yc, zFront - colD / 2).name = 'Ventilatormodul vorne';
    // Ausblasgitter zur 19"-Ebene (Katalog S. 33: schwarze, geschlitzte Säule mit Display-Fenster auf halber Höhe)
    const grill = memo('slotGrill' + Math.round(h * 1000), () => { const holes = []; for (let y = -h / 2 + mm(260); y < h / 2 - mm(260); y += mm(16)) if (Math.abs(y - (h * 0.48 - h / 2)) > mm(60)) holes.push(slotPath(0, y, colD - mm(40), mm(7))); return holedPlate('slotGrill' + Math.round(h * 1000), colD - mm(10), h - mm(20), mm(1.5), holes); });
    const gr = mesh(grill, black); gr.rotation.y = -Math.PI / 2; gr.position.set(x - w / 2 - mm(1), yc, zFront - colD / 2); gr.name = 'Ausblasgitter'; g.add(gr);
    add(mesh(box(mm(2), h - mm(540), colD - mm(50)), M.steelBlack), x - w / 2 + mm(4), yc, zFront - colD / 2);
    const kp = memo('slotKeypad', () => { const parts = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) parts.push([new THREE.BoxGeometry(mm(2), mm(9), mm(9)), '#5C6369', mat4(0, -r * mm(13), (c - 1) * mm(13))]); return mergeColored(parts); });
    const kpm = mesh(kp, M.vc); kpm.position.set(x - w / 2 - mm(2), yb + h - mm(140), zFront - colD / 2); kpm.name = 'Tastenfeld'; g.add(kpm);
    const disp2 = mesh(plane(mm(70), mm(44)), screenMat('slotDisp2', 'Zuluft 22 °C', { w: 256, h: 160, font: '700 34px "Inter"', color: '#0B2330', bg: '#9FD3F2' })); disp2.rotation.y = -Math.PI / 2; disp2.position.set(x - w / 2 - mm(2.5), yb + h - mm(70), zFront - colD / 2); g.add(disp2);
    const eb = add(mesh(rbox(w + mm(2), mm(200), colD + mm(4), mm(2), 2), light), x, yb + h - mm(100), zFront - colD / 2); eb.name = 'Elektrobox';
    const sw = add(mesh(box(mm(36), mm(36), mm(6)), memo('mainSwitch', () => new THREE.MeshStandardMaterial({ name: 'Hauptschalter', color: '#E3B617', roughness: 0.5 }))), x, yb + h - mm(50), zFront + mm(3)); sw.name = 'Hauptschalter';
    add(mesh(box(mm(8), mm(30), mm(8)), memo('redKnob', () => new THREE.MeshStandardMaterial({ color: '#C4161C', roughness: 0.4 }))), x, yb + h - mm(50), zFront + mm(8));
    const disp = mesh(plane(mm(56), mm(24)), screenMat('slotDisp', '22,4 °C', { w: 256, h: 96, font: '700 54px "JetBrains Mono", monospace', color: '#DDF6FF', bg: '#0B2330' }));
    disp.position.set(x, yb + h - mm(120), zFront + mm(2.3)); g.add(disp);
    for (const [dy, c] of [[0, 'g'], [mm(12), 'a']]) { const l = mesh(GFX.sphere(mm(1.8), 10), GFX.ledMat(c, true)); l.position.set(x + mm(36), yb + h - mm(150) - dy, zFront + mm(2.3)); g.add(l); }
    const cbx = add(mesh(rbox(w + mm(2), mm(90), mm(60), mm(2), 2), light), x, yb + h * 0.48, zFront - mm(30)); cbx.name = 'Anschlusskasten';
    // Hintere Säule (schwarz) mit 4 Ventilatoren zur 19"-Ebene
    const zr = zFront - d + colD / 2;
    add(mesh(rbox(w, h, colD, mm(2), 2), black, { cast: true }), x, yc, zr).name = 'Ventilatorsäule hinten';
    for (let i = 0; i < 4; i++) {
      const f = GFX.fanUnit(120, { grille: true }); f.rotation.y = -Math.PI / 2; f.name = 'Ventilator ' + (i + 1);
      f.position.set(x - w / 2 - mm(13), yb + h - mm(330) - i * ((h - mm(560)) / 3), zr); g.add(f);
    }
    // Wasseranschlüsse unten vorne: Kupfer 1" mit Messingverschraubungen, Kondensat ½"
    const pipeBot = mm(20), pl = Math.max(mm(40), yb - pipeBot);
    for (const [dz, ring] of [[-mm(40), M.pipeSupply], [-mm(95), M.pipeReturn]]) {
      const zp = zFront + dz;
      add(mesh(cyl(mm(16.7), mm(16.7), pl + mm(60), 18), M.copper), x, pipeBot + (pl + mm(60)) / 2, zp).name = 'Kaltwasser 1" (DN25)';
      add(mesh(cyl(mm(21), mm(21), mm(22), 6), M.brass), x, yb + mm(10), zp).name = 'Verschraubung Messing';
      add(mesh(cyl(mm(18), mm(18), mm(10), 18), ring), x, yb - mm(20), zp);
    }
    add(mesh(cyl(mm(8.5), mm(8.5), pl, 14), M.copper), x + mm(30), pipeBot + pl / 2, zFront - mm(130)).name = 'Kondensat ½" (DN15)';
    for (let k = 0; k < 8; k++) { const bend = mesh(GFX.torus(mm(7), mm(2.6), 6, 12, Math.PI), M.copper); bend.rotation.set(Math.PI, Math.PI / 2, 0); bend.position.set(x + mm(20), yb + mm(16), zFront - colD - mm(40) - k * (pD - mm(80)) / 7); g.add(bend); }
    return g;
  }
  /* ================= WallCooler (auf Konsole seitlich am Rack) =================
     Herstellerbild wallcooler: schwarzer Schrank in Racktiefe, Oberkante = Rackoberkante, geschlossene Tür mit
     kleinem Anzeigefeld oben, Griff neben dem Rackgriff, Scharniere außen; verzinktes Untergestell aus Vierkantrohr. */
  function wallCooler(s, { W, y0, Hf, D }) {
    const g = new THREE.Group(); g.name = 'IS-1 SC WallCooler';
    const w = mm(300), h = Math.min(mm(1500), Hf - mm(100)), d = Math.min(mm(1000), D);
    const x = -W / 2 - w / 2 - mm(2), top = y0 + Hf, zc = D / 2 - d / 2;
    const pm = powder(s.color);
    const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    add(mesh(rbox(w, h, d - mm(22), mm(2), 2), pm, { cast: true, receive: true }), x, top - h / 2, zc - mm(11)).name = 'Gehäuse WallCooler';
    // Schwenktür, Scharniere außen links (Herstellerbild), Griff neben dem Rackgriff
    const wcPivot = new THREE.Group(); wcPivot.name = 'Tür WallCooler – Scharnierachse'; wcPivot.position.set(x - w / 2 + mm(2), top - h / 2, D / 2); g.add(wcPivot);
    wcPivot.userData.pick = { kind: 'door', side: 'front', label: 'Tür WallCooler' };
    const door = new THREE.Group(); door.name = 'Tür WallCooler'; door.position.x = w / 2 - mm(2); wcPivot.add(door);
    door.add(mesh(rbox(w - mm(4), h - mm(6), mm(22), mm(2), 2), pm, { cast: true }).translateZ(-mm(11)));
    const win = mesh(rbox(mm(80), mm(96), mm(2), mm(2), 2), M.plasticBlack); win.position.set(-mm(60), h / 2 - mm(150), mm(0.6)); win.name = 'Anzeigefeld'; door.add(win);
    const disp = mesh(plane(mm(60), mm(30)), screenMat('wcDisp2', '22 °C', { w: 256, h: 128, font: '700 64px "JetBrains Mono", monospace', color: '#E6F6FF', bg: '#0B2330' })); disp.position.set(-mm(60), h / 2 - mm(140), mm(1.8)); door.add(disp);
    const hd = handleFor(s.lock, 'is1'); hd.position.set(w / 2 - mm(30), Math.min(mm(250), h / 2 - mm(200)), 0); door.add(hd);
    for (const f of [-0.4, 0, 0.4]) { const hg = mesh(GFX.hinge(), M.vc, { cast: true }); hg.scale.x = -1; hg.position.set(-w / 2 + mm(2), f * h, mm(1)); hg.name = 'Scharnier'; door.add(hg); }
    // Verzinktes Untergestell: 4 Vierkantrohre 50 × 50, Rahmen oben und Bodentraverse, Stellfüße
    const legH = top - h;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(mesh(box(mm(50), legH - mm(16), mm(50)), M.zinc, { cast: true }), x + sx * (w / 2 - mm(25)), mm(16) + (legH - mm(16)) / 2, zc + sz * (d / 2 - mm(25))).name = 'Untergestell Vierkantrohr';
      const f = mesh(GFX.levelFoot(), M.vc); f.scale.set(1, 16 / 40, 1); add(f, x + sx * (w / 2 - mm(25)), 0, zc + sz * (d / 2 - mm(25)));
    }
    for (const sz of [-1, 1]) add(mesh(box(w, mm(40), mm(50)), M.zinc), x, legH - mm(20), zc + sz * (d / 2 - mm(25)));
    for (const sx of [-1, 1]) add(mesh(box(mm(50), mm(40), d), M.zinc), x + sx * (w / 2 - mm(25)), legH - mm(20), zc);
    add(mesh(box(w - mm(100), mm(60), d - mm(100)), M.zincDark), x, mm(140), zc).name = 'Bodentraverse';
    for (const dz of [-mm(40), mm(40)]) { const pipe = mesh(cyl(mm(9), mm(9), legH - mm(60), 12), M.copper); pipe.position.set(x - w / 2 + mm(70), (legH - mm(60)) / 2 + mm(30), zc - d / 2 + mm(120) + dz); g.add(pipe); }
    g.userData.extra = { x0: x - w / 2, x1: x + w / 2, z0: zc - d / 2, z1: zc + d / 2 };
    g.userData.door = { pivot: wcPivot, info: { side: 'front', w: w - mm(4), t: mm(22), leafDir: 1, specMax: 180, name: wcPivot.name } };
    return g;
  }
  /* ================= BackCooler (ersetzt Rücktür, 120 mm) + Inside Ventilation-Unit ================= */
  function backCooler(s, { W, H, y, zOuter }) {
    const holder = new THREE.Group(); holder.name = 'BackCooler'; holder.rotation.y = Math.PI;
    const t = mm(120);
    const pivot = new THREE.Group(); pivot.name = 'BackCooler – Scharnierachse (wasserführende Drehgelenke)';
    pivot.position.set(W / 2, y, zOuter + t);
    const leaf = new THREE.Group(); leaf.position.x = -W / 2;
    const frameM = powder('9005');
    // Schmaler schwarzer Rahmen (Herstellerbild Back-Cooler), Mittelriegel als dünne silberne Leiste
    for (const [bw, bh, bx, by] of [[W, mm(50), 0, H / 2 - mm(25)], [W, mm(50), 0, -H / 2 + mm(25)], [mm(40), H, -W / 2 + mm(20), 0], [mm(40), H, W / 2 - mm(20), 0]]) { const b = mesh(box(bw, bh, t), frameM, { cast: true }); b.position.set(bx, by, -t / 2); leaf.add(b); }
    { const bar = mesh(rbox(W - mm(80), mm(18), mm(10), mm(3), 2), M.stainless); bar.position.set(0, 0, mm(3)); bar.name = 'Mittelriegel'; leaf.add(bar); const bb = mesh(box(W - mm(80), mm(30), t - mm(10)), frameM); bb.position.set(0, 0, -t / 2); leaf.add(bb); }
    // Gleichrichter mit Filtermatte G3 (sandfarben, Herstellerbild), dahinter Lamellen-Wärmeübertrager
    const matM = memo('bcMat2', () => { const t = GFX.filterMatTex().clone(); t.repeat.set(3, 4); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ name: 'Filtermatte G3', map: t, roughness: 1 }); });
    const coilM = memo('bcCoil2', () => new THREE.MeshStandardMaterial({ name: 'Lamellen-Wärmeübertrager', map: GFX.finTex('#9AA9B4'), metalness: 0.7, roughness: 0.4 }));
    for (const sy of [-1, 1]) {
      const mw = W - mm(84), mh = H / 2 - mm(68);
      const m2 = mesh(plane(mw, mh), matM); m2.position.set(0, sy * (H / 4 + mm(8)), mm(0.5)); m2.name = 'Filtermatte G3'; leaf.add(m2);
      for (const ex of [-1, 1]) { const e = mesh(box(mm(6), mh, mm(10)), M.seal); e.position.set(ex * (mw / 2 + mm(3)), sy * (H / 4 + mm(5)), -mm(4)); leaf.add(e); }
      const coil = mesh(box(mw, mh, mm(60)), coilM); coil.position.set(0, sy * (H / 4 + mm(5)), -mm(55)); leaf.add(coil);
    }
    // Wasserführende Drehgelenke auf der Scharnierachse oben (Vorlauf/Rücklauf, Achsabstand 50,5 mm, Ø 60 mm),
    // darüber Flexschläuche 1¼" flachdichtend zur Rohrtrasse; dazu zwei normale Türscharniere
    for (const [k, mat] of [[0, M.pipeSupply], [1, M.pipeReturn]]) {
      const yJ = H / 2 - mm(60) - k * mm(50.5);
      const joint = mesh(cyl(mm(30), mm(30), mm(38.5), 24), M.stainless); joint.name = 'Drehgelenk ' + (k ? 'Rücklauf' : 'Vorlauf'); joint.position.set(W / 2 - mm(30), yJ, -mm(60)); leaf.add(joint);
      const ring = mesh(GFX.torus(mm(30.5), mm(1.6), 8, 32), mat); ring.rotation.x = Math.PI / 2; ring.position.set(W / 2 - mm(30), yJ + mm(18), -mm(60)); leaf.add(ring);
      const hl = mm(220) + mm(60) + k * mm(50.5);
      const hose = mesh(cyl(mm(21), mm(21), hl, 18), M.hoseBlack); hose.name = 'Flexschlauch 1¼" ' + (k ? 'Rücklauf' : 'Vorlauf'); hose.position.set(W / 2 - mm(30) - (k ? mm(46) : 0), yJ + hl / 2, -mm(60)); leaf.add(hose);
      if (k) { const el = mesh(cyl(mm(21), mm(21), mm(46), 18), M.hoseBlack); el.rotation.z = Math.PI / 2; el.position.set(W / 2 - mm(53), yJ, -mm(60)); leaf.add(el); }
    }
    for (const f of [-0.4, 0.05]) { const hg = mesh(GFX.hinge(), M.vc, { cast: true }); hg.scale.x = -1; hg.position.set(W / 2, f * H, mm(1)); hg.name = 'Scharnier'; leaf.add(hg); }
    // Lufttrennung mit Bürstenleisten an den Längsseiten
    for (const ex of [-1, 1]) { const br = mesh(box(mm(12), H - mm(160), mm(30)), M.brush); br.position.set(ex * (W / 2 - mm(6)), 0, -t - mm(15)); br.name = 'Lufttrennung Bürstenleiste'; leaf.add(br); }
    const hd = handleFor(s.lock, 'is1'); hd.position.set(-W / 2 + mm(32), 0, 0); leaf.add(hd);
    if (s.backCoolerIVU) {
      // Inside Ventilation-Unit (Katalog IT-Cooling S. 56–57): schwarze Säule 403/503/603 × 1.702/1.902 × 153 mm,
      // 4 EC-Axialventilatoren übereinander in quadratischen Gitterrahmen, Bedienfeld mit rot-gelbem Hauptschalter
      const ivu = new THREE.Group(); ivu.name = 'Inside Ventilation-Unit';
      const ivW = mm({ 600: 403, 700: 503, 800: 603 }[s.width] || 403), ivH = mm(H > mm(2000) ? 1902 : 1702);
      ivu.add(mesh(box(ivW, ivH, mm(20)), frameM, { cast: true }));
      for (const ex of [-1, 1]) ivu.add(mesh(box(mm(20), ivH, mm(153)), frameM).translateX(ex * (ivW / 2 - mm(10))).translateZ(mm(66)));
      const fanD = Math.min(ivW - mm(70), mm(330)), panelH = mm(170), pitch = (ivH - panelH - mm(60)) / 4;
      for (let i = 0; i < 4; i++) {
        const yy = ivH / 2 - mm(30) - pitch * (i + 0.5) - (i >= 2 ? panelH : 0);
        const fr = mesh(holedPlate('ivuFr' + Math.round(fanD * 1000), fanD + mm(30), fanD + mm(30), mm(3), [circlePath(0, 0, fanD / 2)]), M.plasticBlack); fr.position.set(0, yy, -mm(12)); ivu.add(fr);
        const f = GFX.fanUnit(Math.round(fanD * 1000)); f.rotation.y = Math.PI; f.position.set(0, yy, -mm(22)); f.name = 'EC-Axialventilator ' + (i + 1); ivu.add(f);
      }
      const py = ivH / 2 - mm(30) - 2 * pitch - panelH / 2;
      const pnl = mesh(rbox(ivW - mm(60), panelH - mm(20), mm(8), mm(3), 2), M.devBody); pnl.position.set(0, py, -mm(14)); pnl.name = 'Bedienfeld'; ivu.add(pnl);
      const sw = mesh(box(mm(44), mm(44), mm(16)), memo('mainSwitch', () => new THREE.MeshStandardMaterial({ name: 'Hauptschalter', color: '#E3B617', roughness: 0.5 }))); sw.position.set(-mm(60), py, -mm(22)); ivu.add(sw);
      const knob = mesh(box(mm(10), mm(36), mm(10)), memo('redKnob', () => new THREE.MeshStandardMaterial({ color: '#C4161C', roughness: 0.4 }))); knob.position.set(-mm(60), py, -mm(33)); ivu.add(knob);
      const ivd = mesh(plane(mm(56), mm(22)), screenMat('ivuDisp', '1,5 m/s', { w: 256, h: 96, font: '700 54px "JetBrains Mono", monospace', color: '#DDF6FF', bg: '#0B2330' })); ivd.rotation.y = Math.PI; ivd.position.set(mm(50), py, -mm(18.6)); ivu.add(ivd);
      ivu.position.set(0, 0, -t - mm(30)); leaf.add(ivu);
    }
    pivot.add(leaf);
    leaf.traverse(o => { if (o.isMesh) o.castShadow = true; });
    pivot.userData.pick = { kind: 'door', side: 'rear', label: 'BackCooler (Rücktür)' };
    holder.add(pivot);
    return { holder, doors: [{ pivot, info: { side: 'rear', w: W, t, leafDir: -1, specMax: 180, name: pivot.name } }] };
  }

  /* ================= SideCooler (eigenes 300-mm-Gehäuse in der Reihe) =================
     Nach Herstellerbild IT-Cooling-Enterprise: schwarzer Rahmen (25-mm-Raster) mit geschlossener Stahltür
     (Innenblech, Touch-Display außen oben), hellgraues Innenchassis, senkrechter Stapel EC-Ventilatormodule
     (hellgraue Platte mit 4 Nieren-Durchbrüchen, silberne Motornabe), oben hellgraue Steuerungsbox mit
     Lüftungsschlitzen und Buchsen, zur Rackseite großflächiger hellblauer Lamellen-Wärmeübertrager im Rahmen,
     unten leerer Anschlussraum. Tiefe 1.000/1.200, Höhe = Rackhöhe. */
  function sideCoolerUnit(s, key) {
    const SC = SIDECOOLERS[key] || SIDECOOLERS.ent30;
    const g = new THREE.Group(); g.name = SC.name;
    const w = mm(297), h = mm(Math.min(2200, rackHeightMm(s))), d = mm(Math.max(1000, Math.min(1200, s.depth)) - 3);
    const base = mm(BASES[s.base].h);
    const pm = powder(s.color);
    const chassis = memo('scChassis', () => new THREE.MeshStandardMaterial({ name: 'Innenchassis Stahl hellgrau', color: '#CDD1D4', metalness: 0.35, roughness: 0.45 }));
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const P = mm(PROFILE);
    // Rahmen: 4 Eckprofile mit Systemlochung, Dach- und Bodenrahmen
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(mesh(box(mm(40), h - mm(80), mm(40)), pm, { cast: true, receive: true }), sx * (w / 2 - mm(20)), base + h / 2, sz * (d / 2 - mm(20))).name = 'Rahmenprofil';
      const hs = mesh(GFX.holeStrip(h - mm(160), 14, 25, 6), pm); hs.position.set(sx * (w / 2 - mm(20)), base + h / 2, sz * (d / 2 - mm(40.5))); g.add(hs);
    }
    for (const yy of [base + mm(20), base + h - mm(20)]) { for (const sz of [-1, 1]) add(mesh(box(w, mm(40), mm(40)), pm, { cast: true }), 0, yy, sz * (d / 2 - mm(20))); for (const sx of [-1, 1]) add(mesh(box(mm(40), mm(40), d - mm(80)), pm), sx * (w / 2 - mm(20)), yy, 0); }
    add(mesh(box(w, mm(1.5), d), pm, { receive: true }), 0, base + h - mm(0.75), 0).name = 'Dach';
    // Seitenwand außen (rackabgewandt, 2-teilig) und Rückwand; zur Rackseite offen (angereiht)
    for (const zz of [-1, 1]) add(mesh(box(mm(1.5), h - mm(4), d / 2 - mm(2)), pm, { cast: true, receive: true }), w / 2 - mm(0.75), base + h / 2, zz * d / 4);
    add(mesh(box(w - mm(4), h - mm(4), mm(1.5)), pm), 0, base + h / 2, -d / 2 + mm(0.75)).name = 'Rückwand';
    // Hellgraues Innenchassis: Lüfterschacht vorne (Boden, Seitenblech, Leitblech)
    const shaftZ = d / 2 - mm(110);
    add(mesh(box(w - mm(84), mm(2), mm(200)), chassis), 0, base + mm(60), shaftZ).name = 'Chassisboden';
    add(mesh(box(mm(2), h - mm(140), mm(200)), chassis), w / 2 - mm(44), base + h / 2, shaftZ);
    add(mesh(box(w - mm(84), h - mm(140), mm(2)), chassis), 0, base + h / 2, shaftZ - mm(100)).name = 'Leitblech';
    // Schwarze Montageholme vor den Modulen
    for (const sx of [-1, 1]) add(mesh(box(mm(18), h - mm(200), mm(24)), M.steelBlack), sx * (w / 2 - mm(60)), base + h / 2, d / 2 - mm(52)).name = 'Montageholm';
    // EC-Ventilatormodule
    const modS = Math.round((w - mm(96)) * 1000), ms = modS / 1000, top = base + h - mm(260), bot = base + mm(440);
    const pitch = SC.fans > 1 ? Math.min(ms + mm(22), (top - bot) / (SC.fans - 1)) : 0;
    for (let i = 0; i < SC.fans; i++) {
      const y = top - ms / 2 - i * pitch;
      const f = mesh(GFX.ecModule(modS), M.vc, { cast: true }); f.name = `EC-Ventilatormodul ${i + 1}`; f.position.set(0, y, d / 2 - mm(66)); g.add(f);
    }
    // Steuerungsbox oben (ausziehbar): hellgrau, Lüftungsschlitze, Buchsen, Schaltereinsatz
    const cb = new THREE.Group(); cb.name = 'Steuerungsbox SCHÄFER Logic Interface (ausziehbar)'; cb.position.set(0, base + h - mm(140), d / 2 - mm(170)); g.add(cb);
    cb.add(mesh(rbox(w - mm(90), mm(170), mm(300), mm(2), 2), chassis, { cast: true }));
    const slots = memo('scCtlSlots', () => { const holes = []; for (let r = 0; r < 4; r++) holes.push(slotPath(-mm(30), mm(30) - r * mm(12), mm(50), mm(5))); return holedPlate('scCtlSlots', mm(120), mm(70), mm(1), holes); });
    const sl = mesh(slots, M.steelBlack); sl.position.set(-mm(10), mm(30), mm(150.6)); cb.add(sl);
    for (let k = 0; k < 2; k++) { const rj = mesh(box(mm(14), mm(12), mm(4)), M.portInner); rj.position.set(mm(55), mm(48) - k * mm(20), mm(151)); cb.add(rj); }
    const sw = mesh(rbox(mm(22), mm(40), mm(8), mm(2), 2), M.plasticBlack); sw.position.set(mm(55), -mm(30), mm(152)); cb.add(sw);
    const cbr = mesh(box(mm(90), mm(10), mm(14)), M.plasticBlack); cbr.position.set(-mm(10), -mm(60), mm(155)); cbr.name = 'Griffleiste'; cb.add(cbr);
    // Zwei V-förmig angeordnete Hochleistungs-Wärmeübertrager mit Spritzschutz (Manual Sidecooler cw S. 18–19):
    // in der Draufsicht von den hinteren Ecken zum Lüfterschacht vorne zusammenlaufend, dazwischen die
    // innenliegende Rohrbaugruppe mit Regelventil; Lamellenfläche hellblau mit Raster (Katalog IT-Cooling S. 38/42)
    const coilMat = memo('scCoil4' + !!SC.dx, () => { const t = (SC.dx ? GFX.finTex('#3E444B') : GFX.gridCoilTex()).clone(); t.repeat.set(5, 12); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ name: 'Lamellen-Wärmeübertrager', map: t, metalness: 0.55, roughness: 0.4 }); });
    const cH = h - mm(420), cY = base + h / 2 + mm(40);
    const zRear = -d / 2 + mm(60), zFrontC = d / 2 - mm(250);
    for (const sx of [-1, 1]) {
      const x0 = sx * (w / 2 - mm(52)), x1 = sx * mm(26);
      const len = Math.hypot(zFrontC - zRear, x1 - x0), ang = Math.atan2(x1 - x0, zFrontC - zRear);
      const cg = new THREE.Group(); cg.name = 'Hochleistungswärmeübertrager ' + (sx < 0 ? 'links' : 'rechts'); cg.position.set((x0 + x1) / 2, cY, (zRear + zFrontC) / 2); cg.rotation.y = ang; g.add(cg);
      cg.add(mesh(box(mm(36), cH, len), coilMat, { cast: true }));
      for (const sy of [-1, 1]) cg.add(mesh(box(mm(42), mm(24), len + mm(10)), M.zincDark).translateY(sy * (cH / 2 + mm(12))));
      for (const sz of [-1, 1]) cg.add(mesh(box(mm(42), cH + mm(48), mm(14)), M.zincDark).translateZ(sz * (len / 2 + mm(7))));
      const spl = mesh(box(mm(2), cH, len), memo('scSpray', () => new THREE.MeshStandardMaterial({ name: 'Spritzschutz', color: '#2B2E33', roughness: 0.7, transparent: true, opacity: 0.55 }))); spl.position.x = -sx * mm(20); spl.name = 'Spritzschutz'; cg.add(spl);
      for (let k = 0; k < 7; k++) for (const yy of [-cH / 2 - mm(30), cH / 2 + mm(30)]) { const bend = mesh(GFX.torus(mm(8), mm(3), 6, 12, Math.PI), M.copper); bend.rotation.set(yy > 0 ? 0 : Math.PI, Math.PI / 2, 0); bend.position.set(0, yy, -len / 2 + mm(40) + k * (len - mm(80)) / 6); cg.add(bend); }
    }
    // Innenliegende Rohrbaugruppe mit Regelventil (Kupfer, Stellantrieb orange) zwischen den Wärmeübertragern;
    // Kaltwasseranschluss 1¼" von unten (Bodenöffnung Ø 35 bei 656,1 mm ab Front, Manual S. 20)
    const zConn = d / 2 - mm(656.1), pipeTop = base + h * 0.62;
    for (const [dx, ring] of [[-mm(22), M.pipeSupply], [mm(22), M.pipeReturn]]) {
      add(mesh(cyl(mm(21), mm(21), pipeTop - base - mm(40), 18), M.copper), dx, base + mm(40) + (pipeTop - base - mm(40)) / 2, zConn).name = 'Rohrbaugruppe Kupfer 1¼"';
      add(mesh(cyl(mm(22.5), mm(22.5), mm(14), 18), ring), dx, base + mm(120), zConn);
      add(mesh(cyl(mm(17), mm(17), Math.abs(zFrontC - zConn) * 0.6, 14), M.copper), dx, pipeTop, zConn + (zFrontC - zConn) * 0.3).rotation.x = Math.PI / 2;
    }
    add(mesh(cyl(mm(30), mm(30), mm(70), 20), M.brass), -mm(22), base + h * 0.42, zConn).name = 'Regelventil';
    const act = add(mesh(rbox(mm(70), mm(90), mm(110), mm(6), 3), memo('belimoOrange', () => new THREE.MeshStandardMaterial({ name: 'Stellantrieb', color: '#E8762C', roughness: 0.45 }))), -mm(22), base + h * 0.42 + mm(80), zConn); act.name = 'Stellantrieb Regelventil';
    add(mesh(box(mm(60), mm(30), mm(100)), M.plasticGrey), -mm(22), base + h * 0.42 + mm(140), zConn);
    // Kondensatwanne mit Ablauf Ø 16,5 mm (außen) und Pumpe/Schwimmerschalter-Gehäuse
    add(mesh(box(w - mm(84), mm(30), d - mm(300)), chassis), 0, base + mm(55), -mm(80)).name = 'Kondensatwanne';
    add(mesh(cyl(mm(8.25), mm(8.25), mm(80), 12), M.plasticGrey), mm(60), base + mm(20), d / 2 - mm(300)).name = 'Kondensatanschluss Ø 16,5';
    // Geschlossene Stahltür mit Innenblech, Touch-Display außen oben
    // Schwenktür: Scharnierachse links (Herstellerbild), Flügel von x = 0 bis +w; öffnet über die Türkinematik der Bühne
    const scPivot = new THREE.Group(); scPivot.name = 'Tür SideCooler – Scharnierachse'; scPivot.position.set(-w / 2 + mm(2), base + h / 2, d / 2 + mm(6));
    const door = new THREE.Group(); door.name = 'Tür SideCooler'; door.position.x = w / 2 - mm(2); scPivot.add(door);
    door.add(mesh(rbox(w - mm(4), h - mm(8), mm(22), mm(2), 2), pm, { cast: true, receive: true }).translateZ(-mm(11)));
    const inner = mesh(rbox(w - mm(64), h - mm(120), mm(4), mm(8), 2), pm); inner.position.z = -mm(24); inner.name = 'Türinnenblech'; door.add(inner);
    for (const sy of [-1, 1]) { const sl2 = mesh(box(w - mm(70), mm(6), mm(4)), M.seal); sl2.position.set(0, sy * (h / 2 - mm(30)), -mm(23)); door.add(sl2); }
    const touch = mesh(plane(mm(110), mm(70)), screenMat('scTouch', 'SideCooler · 24 °C', { w: 512, h: 320, font: '600 42px "Inter"', color: '#E6F6FF', bg: '#0A2432' })); touch.position.set(0, h / 2 - mm(130), mm(0.8)); door.add(touch);
    const bezel = mesh(rbox(mm(126), mm(86), mm(4), mm(3), 2), M.plasticBlack); bezel.position.set(0, h / 2 - mm(130), -mm(1.4)); door.add(bezel);
    const hd = handleFor(s.lock, 'is1'); hd.position.set(w / 2 - mm(36), 0, 0); door.add(hd);
    for (const f of [-0.4, 0, 0.4]) { const hg = mesh(GFX.hinge(), M.vc, { cast: true }); hg.position.set(-w / 2 + mm(2), f * h, mm(1)); hg.name = 'Scharnier'; door.add(hg); }
    scPivot.userData.pick = { kind: 'door', side: 'front', label: 'Tür SideCooler' };
    g.add(scPivot);
    baseParts(g, { ...s, base: s.base === 'wall' ? 'feet' : s.base, width: 300, depth: Math.round(d * 1000) }, { W: w, D: d, pm, px: false });
    g.userData = { W: mm(300), D: d + mm(3), H: h, top: base + h, doors: [{ pivot: scPivot, info: { side: 'front', w: w - mm(4), t: mm(22), leafDir: 1, specMax: 180, name: scPivot.name } }], cooler: true, pick: { kind: 'cooler', label: SC.name } };
    return g;
  }

  /* ================= Sensorik (RMS-Fühler) ================= */
  function sensors(g, s, { innerHalf, P, zF, zB, y0, Hf, yR, railH }) {
    const cream = memo('cream', () => new THREE.MeshStandardMaterial({ name: 'PVC cremeweiß', color: '#EDE7D8', roughness: 0.6 }));
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const n = s.sensors || {};
    const stab = name => { const q = new THREE.Group(); q.name = name; q.add(mesh(box(mm(18), mm(60), mm(18)), cream)); for (const sy of [-1, 1]) q.add(mesh(box(mm(18), mm(8), mm(2)), cream).translateY(sy * mm(34)).translateZ(-mm(8))); q.add(mesh(box(mm(10), mm(8), mm(12)), M.portInner).translateY(-mm(26)).translateZ(mm(3))); return q; };
    let k = 0;
    for (const [key, name] of [['temp', 'RMS Temperatursensor'], ['hum', 'RMS Temperatur-/Feuchtesensor'], ['vibration', 'RMS Erschütterungssensor']]) for (let i = 0; i < (n[key] || 0); i++) {
      const q = stab(name); add(q, (k % 2 ? 1 : -1) * (innerHalf - mm(15)), yR + railH * Math.max(0.1, 0.8 - Math.floor(k / 2) * 0.25), k % 2 ? zB + P + mm(12) : zF - P - mm(12)); k++;
    }
    for (let i = 0; i < (n.door || 0); i++) { const q = stab('RMS Türkontakt'); q.rotation.z = Math.PI / 2; add(q, -innerHalf + mm(60), y0 + Hf - P - mm(12), i % 2 ? zB + P + mm(10) : zF - P - mm(10)); }
    if (n.leakCable) { const c = mesh(box(2 * innerHalf - mm(40), mm(3), mm(3)), cream); c.name = 'RMS Leckage-Sensorkabel'; add(c, 0, y0 + P + mm(4), 0); }
    else if (n.leak) { const q = stab('RMS Leckagemelder'); q.rotation.x = Math.PI / 2; add(q, 0, y0 + P + mm(12), 0); }
    if (n.smoke) { const q = new THREE.Group(); q.name = 'RMS Rauchmelder Ø 100 mm'; q.add(mesh(cyl(mm(50), mm(50), mm(30), 36), cream)); q.add(mesh(cyl(mm(38), mm(44), mm(15), 36), cream).translateY(-mm(22))); add(q, 0, y0 + Hf - P - mm(30), 0); }
    if (n.pir) { const q = mesh(rbox(mm(57), mm(105), mm(40), mm(8)), cream); q.name = 'RMS Bewegungsmelder'; add(q, innerHalf - mm(35), y0 + Hf - P - mm(70), zF - P - mm(25)); }
  }

  /* ================= Sichtbares Zubehör aus der Zubehörliste ================= */
  /* ================= Systemzubehör als Geometrie (Katalog IT-Rack S. 24–41, 78–87) =================
     Maße laut Katalog; wo der Katalog kein Maß nennt, ist es aus dem Produktfoto abgeleitet (im Kommentar „Foto“). */
  function accessories3D(g, s, { W, D, P, innerHalf, y0, Hf, zf, zr, yR, railH, xOff, accNames }) {
    const has = re => accNames.some(n => re.test(n));
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const pm = powder(s.color);
    const black = powder('9005');
    const railX = mm(252);                     // Außenkante 19"-Lochwinkel
    const usableD = zf - zr;
    // Universalschottset (S. 30): 2 Schottblenden vertikal zwischen 19"-Ebene und Rahmen, 1 Schottung oben;
    // bei B 800 je Seite 4 Ausbrüche 2 HE, mit SnapIn-Blindblenden verdeckt
    if (has(/Schott|Luftleit|Air-Seal|Abdichtung/i)) {
      const sw = innerHalf - railX;
      if (sw > mm(5)) for (const sx of [-1, 1]) {
        const cx = xOff + sx * (railX + sw / 2);
        add(mesh(box(sw, railH, mm(1.5)), pm, { cast: true }), cx, yR + railH / 2, zf - mm(3)).name = 'Schottblende vertikal';
        if (s.width >= 700) for (let k = 0; k < 4; k++) {
          const yy = yR + railH * (0.14 + k * 0.24);
          add(mesh(rbox(sw - mm(24), mm(2 * HE_MM - 2), mm(3), mm(1), 1), pm), cx, yy, zf - mm(1)).name = 'SnapIn-Blindblende 2 HE (Ausbruch)'; add(mesh(box(sw - mm(20), mm(2 * HE_MM + 2), mm(1)), M.seal), cx, yy, zf - mm(2.8));
          for (const sy of [-1, 1]) add(mesh(cyl(mm(4), mm(4), mm(3), 12), M.plasticBlack), cx + sx * (sw / 2 - mm(18)), yy + sy * mm(28), zf + mm(0.6)).rotation.x = Math.PI / 2;
        }
      }
      add(mesh(box(2 * innerHalf, mm(1.5), Math.min(mm(200), usableD * 0.3)), pm), 0, yR + railH + mm(30), zf - Math.min(mm(100), usableD * 0.15)).name = 'Schottung oben';
      const br = GFX.brushStrip(2 * innerHalf - mm(40), 40); br.rotation.x = -Math.PI / 2; br.position.set(0, yR + railH + mm(31), zf - mm(180)); br.name = 'Bürstenleiste Schottung'; g.add(br);
    }
    if (has(/Innenleuchte|Leuchte/)) { const l = new THREE.Group(); l.name = 'LED-Innenleuchte'; l.add(mesh(rbox(mm(448), mm(26), mm(54.5), mm(4)), ral9006())); l.add(mesh(box(mm(420), mm(2), mm(40)), memo('ledWhite', () => new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFFFFF', emissiveIntensity: 3 }))).translateY(-mm(13))); add(l, 0, y0 + Hf - P - mm(30), zf - mm(60)); }
    // Kabelmanager vertikal (S. 33): Kanal 90 × 112 mm (B × T) Stahl 1,25 mm in Schrankfarbe, 18 Kabelfinger 5-fach
    // (1 HE × 78 mm innen, PC+ABS schwarz) je Seite, 2 Deckel; nur B 700 asymmetrisch/800
    if (has(/Kabelmanager vertikal/) && s.width >= 700) {
      for (const sx of s.width === 700 ? [-1] : [-1, 1]) {
        const vx = xOff + sx * (railX + mm(50));
        const cg = new THREE.Group(); cg.name = 'Kabelmanager vertikal'; cg.position.set(vx, yR + railH / 2, zf - mm(56)); g.add(cg);
        cg.add(mesh(box(mm(90), railH, mm(1.25)), pm, { cast: true }).translateZ(-mm(56)));
        for (const ex of [-1, 1]) cg.add(mesh(box(mm(1.25), railH, mm(112)), pm, { cast: true }).translateX(ex * mm(45)));
        const ko = memo(`vcmKo${s.he}`, () => { const holes = []; for (let u = 0; u + 3 <= s.he; u += 4) holes.push(rectPath(0, -railH / 2 + (u + 2) * mm(HE_MM), mm(60), mm(110))); return holedPlate(`vcmKo${s.he}`, mm(112), railH, mm(1.25), holes); });
        const finger = memo('vcmFinger', () => { const parts = [];
          for (let f = 0; f < 5; f++) { const fy = (f - 2) * mm(HE_MM);
            parts.push([new THREE.BoxGeometry(mm(4), mm(10), mm(78)), '#141517', mat4(-mm(41), fy, mm(39))], [new THREE.BoxGeometry(mm(4), mm(10), mm(78)), '#141517', mat4(mm(41), fy, mm(39))]);
            parts.push([new THREE.CylinderGeometry(mm(5), mm(5), mm(14), 12).rotateZ(Math.PI / 2), '#141517', mat4(-mm(36), fy, mm(78))], [new THREE.CylinderGeometry(mm(5), mm(5), mm(14), 12).rotateZ(Math.PI / 2), '#141517', mat4(mm(36), fy, mm(78))]); }
          parts.push([new THREE.BoxGeometry(mm(90), mm(5 * HE_MM - 4), mm(3)), '#1B1C1F', mat4(0, 0, mm(1.5))]);
          return mergeColored(parts); });
        const nC = Math.floor(s.he / 5);
        for (let c = 0; c < nC; c++) { const f = mesh(finger, M.vcMatte); f.name = 'Kabelfinger 5-fach'; f.position.set(0, -railH / 2 + (c * 5 + 2.5) * mm(HE_MM), mm(56)); cg.add(f); }
        for (const half of [-1, 1]) { const lid = mesh(box(mm(92), railH / 2 - mm(2), mm(1.25)), pm); lid.position.set(0, half * railH / 4, mm(57)); lid.name = 'Deckel'; lid.visible = false; cg.add(lid); }
        const side = mesh(ko, pm); side.rotation.y = Math.PI / 2; side.position.x = -sx * mm(46); side.name = 'Kabeldurchführungen'; cg.add(side);
      }
    }
    // Kabelführungssprossen (S. 36): Montagewinkel 1,25 mm verzinkt, abgerundete Kunststoff-L-Finger je 1 HE
    if (has(/Kabelführungssprossen/) && innerHalf - railX > mm(40)) {
      const parts = []; const n = /5 HE/.test(accNames.find(x => /Kabelführungssprossen/.test(x))) ? 20 : s.he;
      for (let u = 0; u < n; u++) for (const sx of [-1, 1]) { const yy = yR + (u + 0.5) * mm(HE_MM), x0 = xOff + sx * (railX + mm(8));
        parts.push([new THREE.BoxGeometry(mm(40), mm(8), mm(3)), '#1A1B1E', mat4(x0 + sx * mm(20), yy, zf + mm(10))]);
        parts.push([new THREE.CylinderGeometry(mm(4), mm(4), mm(30), 10).rotateX(Math.PI / 2), '#1A1B1E', mat4(x0 + sx * mm(40), yy, zf + mm(25))]); }
      const m = mesh(memo(`sprossen${n}${s.width}`, () => mergeColored(parts)), M.vcMatte); m.name = 'Kabelführungssprossen'; g.add(m);
      for (const sx of [-1, 1]) add(mesh(box(mm(30), n * mm(HE_MM), mm(1.25)), M.zincIn), xOff + sx * (railX + mm(20)), yR + n * mm(HE_MM) / 2, zf + mm(2)).name = 'Montagewinkel Sprossen';
    }
    // Tiefentraverse (S. 33): U-Kanal innen 60 × 67 mm (B × H), Stahl 1,0 mm, zwischen vorderem und hinterem Lochwinkel
    if (has(/Tiefentraverse/)) {
      const len = Math.min(mm(747), Math.max(mm(547), usableD - mm(10)));
      const tg = new THREE.Group(); tg.name = 'Tiefentraverse'; tg.position.set(xOff - railX - mm(31), yR + railH - mm(60), (zf + zr) / 2); g.add(tg);
      tg.add(mesh(box(mm(62), mm(1), len), pm, { cast: true }).translateY(-mm(34)));
      for (const ex of [-1, 1]) tg.add(mesh(box(mm(1), mm(68), len), pm).translateX(ex * mm(31)));
      for (const ez of [-1, 1]) tg.add(mesh(box(mm(20), mm(30), mm(3)), M.zincIn).translateX(mm(31)).translateZ(ez * (len / 2 - mm(2))));
    }
    if (has(/Quertraverse/)) { const q = add(mesh(box(2 * innerHalf, mm(1), mm(62)), pm), 0, yR + railH + mm(80), zr + mm(40)); q.name = 'Quertraverse'; }
    // Potentialausgleichsschiene (S. 82): Kupferschiene 10 × 5 mm, 2/3 Schienenträger am 25-mm-Raster, 5 Leiteranschlussklemmen
    if (has(/Potentialausgleich/)) {
      const nm = accNames.find(x => /Potentialausgleich/.test(x)) || '', L = mm(/1\.?880/.test(nm) ? 1880 : /597/.test(nm) ? 597 : 440);
      const vertical = L > mm(1000);
      const pg = new THREE.Group(); pg.name = `Potentialausgleichsschiene L ${Math.round(L * 1000)}`; g.add(pg);
      const len = vertical ? Math.min(L, railH) : Math.min(L, 2 * innerHalf - mm(20));
      pg.add(mesh(box(mm(10), len, mm(5)), M.copper, { cast: true }));
      const nT = vertical ? 3 : 2;
      for (let k = 0; k < nT; k++) { const ty = -len / 2 + mm(30) + k * (len - mm(60)) / (nT - 1); const t = mesh(box(mm(34), mm(20), mm(22)), M.plasticGrey); t.position.set(0, ty, -mm(12)); t.name = 'Schienenträger'; pg.add(t); }
      for (let k = 0; k < 5; k++) { const cl = mesh(box(mm(14), mm(16), mm(14)), M.zinc); cl.name = 'Leiteranschlussklemme'; cl.position.set(0, -len / 2 + mm(90) + k * mm(40), mm(8)); pg.add(cl); const sc = mesh(cyl(mm(2.5), mm(2.5), mm(4), 10), M.chrome); sc.rotation.x = Math.PI / 2; sc.position.set(0, -len / 2 + mm(90) + k * mm(40), mm(16)); pg.add(sc); }
      if (vertical) pg.position.set(-innerHalf + mm(20), yR + len / 2, zr - mm(40));
      else { pg.rotation.z = Math.PI / 2; pg.position.set(0, y0 + P + mm(80), zr - mm(40)); }
    }
    // C-Profilschienen (S. 31): Stahl 1,5 mm verzinkt, Montage am 25-mm-Raster in Breite (Foto: C 36 × 18 mm, Endplatte mit Langlöchern)
    if (has(/C-Profil|C-Schiene/)) {
      const cShape = memo('cProf', () => { const sh = new THREE.Shape(), a = mm(36), b = mm(18), t = mm(1.5), l = mm(7);
        sh.moveTo(0, 0); sh.lineTo(a, 0); sh.lineTo(a, b); sh.lineTo(a - l, b); sh.lineTo(a - l, b - t); sh.lineTo(a - t, b - t); sh.lineTo(a - t, t); sh.lineTo(t, t); sh.lineTo(t, b - t); sh.lineTo(l, b - t); sh.lineTo(l, b); sh.lineTo(0, b); sh.lineTo(0, 0); return sh; });
      const len = 2 * innerHalf - mm(4);
      const geo = memo('cProfG' + Math.round(len * 1e4), () => { const gg = new THREE.ExtrudeGeometry(cShape, { depth: len, bevelEnabled: false }); gg.rotateY(Math.PI / 2); gg.translate(-len / 2, 0, 0); return gg; });
      for (const yy of [y0 + P + mm(200), y0 + P + mm(450)]) {
        const c = mesh(geo, M.zinc, { cast: true }); c.name = 'C-Profilschiene'; c.position.set(0, yy, zr - mm(80)); g.add(c);
        for (const sx of [-1, 1]) { const ep = mesh(holedPlate('cEnd', mm(40), mm(60), mm(1.5), [slotPath(0, mm(14), mm(14), mm(6)), slotPath(0, -mm(14), mm(14), mm(6))]), M.zinc); ep.rotation.y = Math.PI / 2; ep.position.set(sx * (len / 2), yy + mm(9), zr - mm(62)); g.add(ep); }
      }
    }
    // Systemstreben 75 mm (S. 31): Flachstrebe 75 mm verzinkt mit Rund- und Quadratlochung, am Vertikalprofil
    if (has(/Systemstreben/)) {
      const len = 2 * innerHalf - mm(4);
      const geo = memo('streb' + Math.round(len * 1e4), () => { const holes = []; for (let x = -len / 2 + mm(20); x < len / 2 - mm(15); x += mm(25)) { holes.push(circlePath(x, mm(22), mm(3.4))); holes.push(rectPath(x + mm(12.5), -mm(10), mm(9.5), mm(9.5))); } return holedPlate('streb' + Math.round(len * 1e4), len, mm(75), mm(1.5), holes); });
      const st = mesh(geo, M.zinc, { cast: true }); st.name = 'Systemstrebe 75 mm'; st.position.set(0, yR + railH - mm(150), zr - mm(30)); g.add(st);
    }
    // Systemprofil vertikal (S. 31): 2,0 mm verzinkt, Lochung im 25-mm-Raster, vorne zwischen Rahmen und 19"-Ebene
    if (has(/Systemprofil/)) for (const sx of [-1, 1]) { const sp = mesh(GFX.holeStrip(Hf - 2 * P - mm(20), 30, 25, 7, 2), M.zinc, { cast: true }); sp.name = 'Systemprofil vertikal'; sp.position.set(sx * (innerHalf - mm(20)), y0 + Hf / 2, zf + mm(30)); g.add(sp); }
    // Kabelrinne vertikal (S. 32): B 100/150/200, Stahl 1,5 mm pulverbeschichtet, Kabelfinger an den Kanten,
    // Rundlochungen 4,8/6,5 mm und Quadratlochungen 9,5 / 12 × 12 mm (Tiefe Foto: 60 mm)
    if (has(/Kabelrinne|Kabelkanal vertikal/)) {
      const nm = accNames.find(x => /Kabelrinne/.test(x)) || ''; const bw = mm(/B 200/.test(nm) ? 200 : /B 100/.test(nm) ? 100 : 150);
      const kg = new THREE.Group(); kg.name = 'Kabelrinne vertikal B ' + Math.round(bw * 1000); kg.position.set(innerHalf - bw / 2 - mm(8), yR + railH / 2, zr - mm(45)); g.add(kg);
      const back = memo('krBack' + Math.round(bw * 1000) + s.he, () => { const holes = []; for (let y = -railH / 2 + mm(30); y < railH / 2 - mm(30); y += mm(50)) { holes.push(rectPath(-bw / 4, y, mm(9.5), mm(9.5))); holes.push(rectPath(bw / 4, y, mm(12), mm(12))); holes.push(circlePath(0, y + mm(25), mm(3.25))); } return holedPlate('krBack' + Math.round(bw * 1000) + s.he, bw, railH, mm(1.5), holes); });
      kg.add(mesh(back, pm, { cast: true }));
      const fingers = memo('krF' + Math.round(bw * 1000) + s.he, () => { const parts = []; for (let y = -railH / 2 + mm(20); y < railH / 2 - mm(20); y += mm(30)) for (const ex of [-1, 1]) parts.push([new THREE.BoxGeometry(mm(1.5), mm(20), mm(60)), '#808080', mat4(ex * bw / 2, y, -mm(30))]); return mergeColored(parts); });
      const fm = mesh(fingers, pm); kg.add(fm);
    }
    // Trennwand (S. 26): Stahlblech 1,0 mm verzinkt zwischen angereihten Racks, oben und unten je 6 Knock-outs Ø 26 mm, 2 × Ø 7 mm
    if (has(/Trennwand/)) {
      const th = Hf - 2 * P, td = D - 2 * P;
      const geo = memo(`trennw${Math.round(th * 1e3)}${Math.round(td * 1e3)}`, () => { const holes = []; for (const yy of [th / 2 - mm(60), -th / 2 + mm(60)]) for (let k = 0; k < 6; k++) holes.push(circlePath(-td / 2 + mm(80) + k * (td - mm(160)) / 5, yy, mm(13))); holes.push(circlePath(-td / 2 + mm(40), 0, mm(3.5)), circlePath(td / 2 - mm(40), 0, mm(3.5))); return holedPlate(`trennw${Math.round(th * 1e3)}${Math.round(td * 1e3)}`, td, th, mm(1), holes); });
      const tw = mesh(geo, M.zincIn, { receive: true }); tw.rotation.y = Math.PI / 2; tw.name = 'Trennwand'; tw.position.set(W / 2 - mm(2), y0 + Hf / 2, 0); g.add(tw);
    }
    // Erdungsset (S. 29): 4 × H07V-K 6 mm² 300 mm + 4 × 150 mm, Ringkabelschuh M6 – Seitenwände und Dach zum Grundgestell
    if (has(/Erdungsset/)) for (const [ax, ay, az, bx, by, bz] of [[-W / 2 + mm(4), y0 + Hf - mm(200), D / 4, -innerHalf + mm(10), y0 + Hf - mm(120), D / 4 - mm(60)], [W / 2 - mm(4), y0 + Hf - mm(200), D / 4, innerHalf - mm(10), y0 + Hf - mm(120), D / 4 - mm(60)], [-W / 2 + mm(4), y0 + mm(300), -D / 4, -innerHalf + mm(10), y0 + mm(220), -D / 4 + mm(60)], [W / 2 - mm(4), y0 + mm(300), -D / 4, innerHalf - mm(10), y0 + mm(220), -D / 4 + mm(60)]])
      g.add(GFX.earthStrap(new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)));
    if (has(/Schaltplantasche|Dokumententasche/)) add(mesh(box(mm(236), mm(264), mm(32.5)), memo('pocket', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff grau', color: '#C8CAC6', roughness: 0.6 }))), 0, y0 + Hf * 0.6, -D / 2 + mm(40)).name = 'Schaltplantasche';
  }

  /* ================= Verkabelung (Patchkabel, LWL, Netzkabel, DLC-Schläuche) ================= */
  function cabling(s, ctx) {
    const { placed, pdus, zf, yU, manifolds, xOff } = ctx;
    const byColor = new Map();
    const push = (color, geo) => { let a = byColor.get(color); if (!a) { a = []; byColor.set(color, a); } a.push(geo); };
    const tube = (pts, r, color, seg = 24) => push(color, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4), seg, r, 6, false));
    const boxAt = (color, w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); push(color, b); };
    const H = mm(HE_MM);
    const used = new Set();
    const pxToX = i => xOff - mm(193) + i * mm(16) + (i >= 12 ? mm(14) : 0);
    const swX = k => xOff - mm(150) + Math.floor(k / 6) * mm(88) + (k % 6) * mm(14.8);
    const palette = ['#2A73DA', '#2A73DA', '#F2C230', '#27A560'];
    const reach = Math.max(mm(30), Math.min(mm(110), mm(s.frontSpace ?? SERIES[s.series].frameOffset) - mm(44)));
    for (const pp of placed.filter(p => p.d.type === 'patch24')) {
      const sw = placed.filter(p => p.d.type === 'switch48' && !used.has(p.d.id) && Math.abs(p.d.u - pp.d.u) <= 5).sort((a, b) => Math.abs(a.d.u - pp.d.u) - Math.abs(b.d.u - pp.d.u))[0];
      if (!sw) continue; used.add(sw.d.id);
      const yP = yU(pp.d.u) + H / 2 - mm(3.5), yS = yU(sw.d.u) + H / 2 + mm(7.2);
      const dir = Math.sign(yS - yP) || -1;
      for (let k = 0; k < 24; k++) {
        const x1 = pxToX(k), x2 = swX(k), col = palette[Math.floor(k / 6) % palette.length];
        const z0 = zf + mm(18), zc = zf + reach * (0.75 + 0.25 * ((k * 7) % 5) / 4);
        tube([new THREE.Vector3(x1, yP, z0), new THREE.Vector3(x1, yP + dir * mm(10), zf + reach * 0.55), new THREE.Vector3((x1 + x2) / 2, (yP + yS) / 2 - (k % 12) * mm(0.9), zc), new THREE.Vector3(x2, yS - dir * mm(10), zf + reach * 0.55), new THREE.Vector3(x2, yS, z0)], mm(2.9), col, 20);
        for (const [bx, by] of [[x1, yP], [x2, yS]]) { boxAt(col, mm(11.6), mm(10), mm(18), bx, by, zf + mm(11)); boxAt('#D8DEE3', mm(11), mm(7.4), mm(10), bx, by - mm(0.6), zf + mm(4.5)); }
      }
    }
    const fiberBox = placed.find(p => p.d.type === 'fiber'), fT = placed.find(p => p.d.type === 'core') || placed.find(p => p.d.type === 'firewall');
    if (fiberBox && fT) for (let k = 0; k < 6; k++) {
      const x1 = xOff - mm(150) + k * mm(22), y1 = yU(fiberBox.d.u) + H / 2, x2 = xOff + (fT.d.type === 'core' ? -mm(185) + k * mm(15.6) : mm(60) + (k % 4) * mm(16.4)), y2 = yU(fT.d.u) + (fT.d.type === 'core' ? H + mm(12) : H / 2);
      tube([new THREE.Vector3(x1, y1, zf + mm(12)), new THREE.Vector3(x1, y1, zf + mm(42)), new THREE.Vector3((x1 + x2) / 2 + mm(40), (y1 + y2) / 2, Math.min(zf + mm(52), zf + reach)), new THREE.Vector3(x2, y2, zf + mm(42)), new THREE.Vector3(x2, y2, zf + mm(12))], mm(1.5), '#23B7CF', 20);
    }
    if (pdus.length && ctx.detail) for (const p of placed) {
      const inlets = p.inst.userData.inlets; if (!inlets) continue;
      inlets.forEach(([ix, iy, iz], i) => {
        const pdu = pdus[i % pdus.length];
        const wx = xOff + ix, wy = yU(p.d.u) + iy, wz = zf + iz;
        const free = pdu.outlets.filter(o => !o.used && o.type !== 'Schuko').sort((a, b) => Math.abs(pdu.yMid + a.y - wy) - Math.abs(pdu.yMid + b.y - wy))[0];
        if (!free) return; free.used = true;
        // Stecker steckt von hinten in der PDU (Abgänge zur Rücktür); Kabel läuft vom Netzteil nach hinten,
        // seitlich an der PDU vorbei (zur Schrankmitte hin) und in einer Schlaufe zurück zum Stecker.
        const oy = pdu.yMid + free.y, oz = pdu.z - mm(26.3) - mm(18);
        const inward = pdu.x > 0 ? -1 : 1;
        const passX = pdu.x + inward * mm(48);
        const zBack = Math.min(wz - mm(70), pdu.z + mm(60));
        tube([
          new THREE.Vector3(wx, wy, wz - mm(22)),
          new THREE.Vector3(wx, wy - mm(6), wz - mm(64)),
          new THREE.Vector3(wx * 0.4 + passX * 0.6, wy + (oy - wy) * 0.35, zBack),
          new THREE.Vector3(passX, wy + (oy - wy) * 0.8, pdu.z),
          new THREE.Vector3(passX - inward * mm(10), oy, oz - mm(40)),
          new THREE.Vector3(pdu.x, oy, oz - mm(22)),
        ], mm(3.6), '#141517', 30);
        boxAt('#111214', mm(24), mm(18), mm(40), wx, wy, wz - mm(22));
        boxAt('#111214', mm(24), mm(18), mm(36), pdu.x, oy, oz);
      });
    }
    if (manifolds) for (const p of placed.filter(q => q.inst.userData.dlc)) {
      const depth = p.inst.userData.depth;
      for (const m of manifolds) {
        const target = yU(p.d.u) + mm(60) + (m.side > 0 ? mm(40) : 0);
        const port = m.ports.reduce((a, b) => Math.abs(b.y - target) < Math.abs(a.y - target) ? b : a);
        const sx = zf - depth - mm(10), tx = xOff + (m.side < 0 ? -mm(120) : -mm(60));
        tube([new THREE.Vector3(port.x, port.y, port.z), new THREE.Vector3(port.x + mm(60), port.y, port.z + mm(30)), new THREE.Vector3(tx, target, sx - mm(80)), new THREE.Vector3(tx, target, sx)], mm(5), m.side < 0 ? '#1E63D6' : '#D8342E', 28);
      }
    }
    const grp = new THREE.Group(); grp.name = 'Verkabelung';
    for (const [color, geos] of byColor) {
      const merged = mergeGeometries(geos.map(g2 => { const q = g2.index ? g2.toNonIndexed() : g2; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q; }), false);
      if (!merged) continue;
      const m = new THREE.Mesh(merged, memo('cable' + color, () => new THREE.MeshPhysicalMaterial({ name: 'Kabel ' + color, color, roughness: 0.48, clearcoat: 0.25 })));
      m.name = color === '#141517' ? 'Netzkabel C14/C13' : color === '#23B7CF' ? 'LWL-Patchkabel LC-Duplex' : (color === '#1E63D6' || color === '#D8342E') ? 'DLC-Schlauch' : 'Patchkabel Cat.6A';
      m.userData.dispose = true; grp.add(m);
    }
    return grp;
  }

  /* ================= NT Box (vormontiert / Flat-Pack / 3-teilig / Mini Rack) ================= */
  /* ================= NT Box Slimline =================
     Katalog S. 72: 4 HE 7317000, 6 HE 7318000 – in 19"-Einbaurichtung 245/350 × 600 × 600 mm. Die Box hängt mit
     der 600 × 600 mm großen Rückseite an der Wand (Aufbautiefe 245/350 mm, Produktfoto Katalog S. 73 / SCHÄFER Shop):
     19"-Ebene senkrecht hinter der seitlichen Glastür (ESG 4 mm, Vorreiber + EK333), Front und rechte Seite deckt
     eine abnehmbare, passiv belüftete Winkeltür mit Schloss ab. Kabeleinführung Dach/Boden 90 × 45 mm, 5 kg/HE.
     Aufbau unten im Einbaukoordinatensystem (x = 245/350, z = 600), danach um −90° gedreht. */
  function ntSlim(s, opt) {
    const g = new THREE.Group(); g.name = `${SERIES.nt.variants.slim.name} ${s.he} HE`;
    const body = new THREE.Group(); body.rotation.y = -Math.PI / 2; g.add(body);
    const W = mm(s.width), H = mm(600), D = mm(600);
    const pm = powder('7035'); const bins = new GFX.InstanceBin();
    const add = (m, x, y, z) => { m.position.set(x, y, z); body.add(m); return m; };
    const t = mm(1.25);
    // Korpus: Dach/Boden mit Kabeleinführung 90 × 45, Rückwand an der Wand (x−) mit Schlüssellöchern
    for (const top of [true, false]) {
      const p = mesh(holedPlate(`slimTB${s.he}`, W, D, t, [rectPath(0, -D / 2 + mm(70), mm(45), mm(90))]), pm, { cast: true, receive: true });
      p.rotation.x = -Math.PI / 2; p.name = top ? 'Dach' : 'Boden'; add(p, 0, top ? H - t / 2 : t / 2, 0);
    }
    { const p = mesh(box(t, H - 2 * t, D), pm, { cast: true, receive: true }); p.name = 'Rückwand (Wandseite)'; add(p, -W / 2 + t / 2, H / 2, 0); }
    // Winkeltür: Front (x+) und rechte Seite (z−) mit Lüftungsschlitzen und Schloss, abnehmbar
    const aw = new THREE.Group(); aw.name = 'Winkeltür (abnehmbar)';
    const slots = memo(`slimSlots${s.width}`, () => { const holes = []; const n = Math.floor((H - mm(140)) / mm(18)); for (let i = 0; i < n; i++) holes.push(slotPath(0, -H / 2 + mm(70) + i * mm(18), W - mm(90), mm(6))); return holedPlate(`slimSlots${s.width}`, W, H, t, holes); });
    { const sp = mesh(slots, pm, { cast: true }); sp.name = 'Winkeltür Seite (belüftet)'; sp.position.set(0, H / 2, -D / 2 + t / 2); aw.add(sp); }
    { const fp = mesh(box(t, H - 2 * t, D - t), pm, { cast: true, receive: true }); fp.name = 'Winkeltür Front'; fp.position.set(W / 2 - t / 2, H / 2, t / 2); aw.add(fp); }
    const lk = mesh(cyl(mm(9), mm(9), mm(8), 20), M.chrome); lk.name = 'Schloss EK333'; lk.rotation.z = Math.PI / 2; lk.position.set(W / 2 + mm(3), H / 2, -D / 2 + mm(45)); aw.add(lk);
    body.add(aw);
    // Wandbefestigung (Montageset 7100900, Wandabstand 13 mm) an der Rückwand
    for (const sz of [-1, 1]) for (const sy of [0.15, 0.85]) { const sp = mesh(cyl(mm(8), mm(8), mm(13), 12), M.plasticGrey); sp.rotation.z = Math.PI / 2; add(sp, -W / 2 - mm(6.5), H * sy, sz * (D / 2 - mm(80))); }
    // 19"-Ebene vertikal: Inhalt stehend aufbauen und um 90° drehen (HE 1 rechts)
    const inner = new THREE.Group(); inner.name = '19"-Ebene (vertikal)';
    const railH = mm(s.he * HE_MM);
    const zf = D / 2 - mm(50);
    const yU = u => -railH / 2 + (u - 1) * mm(HE_MM);
    for (const sx of [-1, 1]) {
      const face = mesh(GFX.rail19(s.he), M.zincIn); face.scale.x = sx; face.position.set(sx * mm(238), 0, zf - mm(1)); inner.add(face);
      const fl = mesh(box(mm(1.5), railH, mm(30)), M.zincIn); fl.position.set(sx * mm(250), 0, zf - mm(15)); inner.add(fl);
      const num = mesh(plane(mm(9), railH), memo('railNumMat' + s.he, () => new THREE.MeshBasicMaterial({ map: GFX.railNumberTex(s.he), transparent: true, depthWrite: false }))); num.position.set(sx * mm(246.5), 0, zf + mm(0.3)); num.renderOrder = 2; inner.add(num);
      const hold = mesh(box(mm(20), railH + mm(40), mm(60)), M.zincIn); hold.position.set(sx * mm(262), 0, zf - mm(60)); inner.add(hold);
    }
    const placed = [];
    for (const d of s.devices) {
      if (!DEVICES[d.type]) continue;
      const inst = Devices.create(d, { depth: mm(usableDepthMm(s)), color: '7035' }); inst.position.set(0, yU(d.u), zf); inner.add(inst); placed.push({ d, inst });
      for (let k = 0; k < DEVICES[d.type].u; k++) for (const sx of [-1, 1]) bins.add(`Befestigungssatz 19" (ISO 7380 M6×16 TX30, Rosette, Käfigmutter) ${(k + (sx > 0 ? 1 : 0) + d.u) % 3 + 1}`, GFX.rackMountSet((k + (sx > 0 ? 1 : 0) + d.u) % 3), M.vc, mat4(sx * mm(232.55), yU(d.u + k) + mm(22.225), zf + mm(1.6)), GFX.rackMountSetFar());
    }
    bins.build(inner);
    if (opt.cables) { const cab = cabling(s, { placed, pdus: [], zf, yU, manifolds: null, detail: false, xOff: 0 }); if (cab) inner.add(cab); }
    inner.rotation.z = Math.PI / 2; inner.position.set(0, H / 2, 0);
    body.add(inner);
    // Glastür (ESG 4 mm), Scharnierhalter links, Vorreiber mit EK333 rechts
    const doors = [];
    const holder = new THREE.Group(); holder.name = 'Glastür (seitlich)'; body.add(holder);
    const pivot = new THREE.Group(); pivot.name = 'Fronttür – Scharnierachse'; pivot.position.set(-W / 2 + mm(2), H / 2, D / 2 + mm(4));
    const leaf = new THREE.Group();
    const dw = W - mm(6), dh = H - mm(8);
    const glass = mesh(box(dw, dh, mm(4)), memo('ntGlass', () => { const m = M.glass.clone(); m.name = 'ESG 4 mm'; return m; })); glass.position.set(dw / 2, 0, -mm(2)); glass.renderOrder = 3; leaf.add(glass);
    const edge = memo('ntGlassEdge', () => new THREE.MeshStandardMaterial({ name: 'Glaskante', color: '#9CC3B8', roughness: 0.1, transparent: true, opacity: 0.55 }));
    for (const sy of [-1, 1]) leaf.add(mesh(box(dw, mm(4), mm(4)), edge).translateX(dw / 2).translateY(sy * dh / 2).translateZ(-mm(2)));
    for (const sx of [0, 1]) leaf.add(mesh(box(mm(4), dh, mm(4)), edge).translateX(sx * dw).translateZ(-mm(2)));
    for (const sy of [-1, 1]) { const hh = mesh(rbox(mm(34), mm(44), mm(14), mm(3)), M.plasticBlack, { cast: true }); hh.name = 'Scharnierhalter'; hh.position.set(mm(14), sy * (dh / 2 - mm(26)), mm(4)); leaf.add(hh); }
    const lockG = new THREE.Group(); lockG.name = 'Vorreiber mit Schließung EK333';
    const lc = mesh(cyl(mm(12), mm(12), mm(10), 32), M.chrome); lc.rotation.x = Math.PI / 2; lockG.add(lc);
    lockG.add(mesh(box(mm(2), mm(10), mm(1)), M.portInner).translateZ(mm(5.3)));
    lockG.position.set(dw - mm(24), 0, mm(4)); leaf.add(lockG);
    pivot.add(leaf); pivot.userData.pick = { kind: 'door', side: 'front', label: 'Glastür' };
    holder.add(pivot);
    doors.push({ pivot, info: { rackId: opt.rackId, side: 'front', w: dw, t: mm(8), leafDir: 1, specMax: SERIES.nt.openMax, name: pivot.name } });
    g.userData = { W: D, D: W, H, base: 0, top: H, doors, sides: new THREE.Group(), zf, yU };   // Weltmaße nach der Drehung: 600 breit, 245/350 tief
    return g;
  }

  function ntBox(s, opt) {
    const v = s.ntVariant || 'std';
    if (v === 'slim') return ntSlim(s, opt);
    const g = new THREE.Group(); g.name = `${SERIES.nt.variants[v].name} ${s.he} HE`;
    const W = mm(570), D = mm(v === '3part' ? 500 : s.depth), H = mm(rackHeightMm(s));
    const pm = powder('7035'); const bins = new GFX.InstanceBin();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const y0 = v === 'mini' ? mm(40) : s.base === 'rubber' ? mm(11) : 0;
    const zOff = v === '3part' ? mm(75) : 0;         // Korpus vor dem 150-mm-Wandteil
    const bodyG = new THREE.Group(); bodyG.name = v === '3part' ? 'Korpus (schwenkbar)' : 'Korpus'; bodyG.position.z = zOff; g.add(bodyG);
    const badd = (m, x, y, z) => { m.position.set(x, y, z); bodyG.add(m); return m; };
    // Rückwand, Dach/Boden mit je 2 Bürsteneinführungen 35 × 400 mm
    badd(mesh(box(W, H, mm(1.25)), pm, { cast: true, receive: true }), 0, y0 + H / 2, -D / 2 + mm(0.6)).name = 'Rückwand';
    for (const top of [true, false]) {
      const yy = top ? y0 + H - mm(0.6) : y0 + mm(0.6);
      const plate = mesh(holedPlate(`ntTB${Math.round(D * 1000)}`, W, D - mm(4), mm(1.25), [rectPath(0, D * 0.18, mm(400), mm(35)), rectPath(0, -D * 0.22, mm(400), mm(35))]), pm, { cast: true, receive: true });
      plate.rotation.x = -Math.PI / 2; plate.name = top ? 'Dach' : 'Boden'; badd(plate, 0, yy, 0);
      for (const zz of [-D * 0.18, D * 0.22]) { const br = GFX.brushStrip(mm(400), 35); br.rotation.x = -Math.PI / 2; br.position.set(0, yy + (top ? mm(0.8) : -mm(0.8)), zz); bodyG.add(br); }
    }
    for (const sx of [-1, 1]) badd(mesh(box(mm(30), H - mm(4), mm(18)), M.zincIn, { cast: true }), sx * (W / 2 - mm(16)), y0 + H / 2, D / 2 - mm(30)).name = 'Vertikalstrebe';
    // Seitenwände: Schlitzreihen oben/unten + rundes Lochfeld, gesteckt
    const sides = new THREE.Group(); sides.name = 'Seitenwände'; sides.userData.isSides = true; bodyG.add(sides);
    const sw = D - mm(40), sh = H - mm(10);
    const sideGeo = memo(`ntSide${s.he}${Math.round(D * 1000)}`, () => {
      const holes = [];
      for (const yy of [sh / 2 - mm(30), -sh / 2 + mm(30)]) for (let i = 0; i < Math.floor((sw - mm(80)) / mm(22)); i++) holes.push(slotPath(-sw / 2 + mm(50) + i * mm(22), yy, mm(8), mm(26)));
      for (let r = -3; r <= 3; r++) for (let c = -3; c <= 3; c++) if (r * r + c * c <= 10) holes.push(circlePath(c * mm(14), r * mm(14), mm(4)));
      return holedPlate(`ntSide${s.he}${Math.round(D * 1000)}`, sw, sh, mm(0.75), holes);
    });
    for (const sx of [-1, 1]) { const sp = mesh(sideGeo, pm, { cast: true, receive: true }); sp.name = `Seitenwand ${sx < 0 ? 'links' : 'rechts'}`; sp.rotation.y = Math.PI / 2; sp.position.set(sx * (W / 2 - mm(0.4)), y0 + H / 2, -mm(10)); sides.add(sp); }
    // 19"-Profile vorn (eine Ebene)
    const railH = mm(s.he * HE_MM), yR = y0 + (H - railH) / 2;
    const zf = D / 2 - mm(45), yU = u => yR + (u - 1) * mm(HE_MM);
    for (const sx of [-1, 1]) {
      const face = mesh(GFX.rail19(s.he), M.zincIn); face.scale.x = sx; face.position.set(sx * mm(238), yR + railH / 2, zf - mm(1)); bodyG.add(face);
      badd(mesh(box(mm(1.5), railH, mm(30)), M.zincIn), sx * mm(250), yR + railH / 2, zf - mm(15));
      const num = mesh(plane(mm(9), railH), memo('railNumMat' + s.he, () => new THREE.MeshBasicMaterial({ map: GFX.railNumberTex(s.he), transparent: true, depthWrite: false }))); num.position.set(sx * mm(246.5), yR + railH / 2, zf + mm(0.3)); num.renderOrder = 2; bodyG.add(num);
    }
    const devs = new THREE.Group(); devs.name = 'Einbaugeräte'; bodyG.add(devs);
    const usable = mm(usableDepthMm(s)); const placed = [];
    for (const d of s.devices) {
      if (!DEVICES[d.type]) continue;
      const inst = Devices.create(d, { depth: usable, color: '7035' }); inst.position.set(0, yU(d.u), zf); devs.add(inst); placed.push({ d, inst });
      for (let k = 0; k < DEVICES[d.type].u; k++) for (const sx of [-1, 1]) bins.add(`Befestigungssatz 19" (ISO 7380 M6×16 TX30, Rosette, Käfigmutter) ${(k + (sx > 0 ? 1 : 0) + d.u) % 3 + 1}`, GFX.rackMountSet((k + (sx > 0 ? 1 : 0) + d.u) % 3), M.vc, mat4(sx * mm(232.55), yU(d.u + k) + mm(22.225), zf + mm(1.6)), GFX.rackMountSetFar());
    }
    if (opt.cables) { const cab = cabling(s, { placed, pdus: [], zf, yU, manifolds: null, detail: false, xOff: 0 }); if (cab) bodyG.add(cab); }
    // Flanschplatte mit Aktivlüftern im Dach
    if (s.cooling === 'ntFan') for (let i = 0; i < 2; i++) { const f = GFX.fanUnit(80); f.rotation.x = -Math.PI / 2; f.position.set((i - 0.5) * mm(160), y0 + H - mm(14), -D * 0.02); bodyG.add(f); }
    // Tür: rahmenlose Vollglastür (ESG 4 mm) bzw. Stahltür perforiert (Mini Rack)
    const doors = [];
    const holder = new THREE.Group(); holder.name = 'Fronttür'; bodyG.add(holder);
    const pivot = new THREE.Group(); pivot.name = 'Fronttür – Scharnierachse'; pivot.position.set(-W / 2 + mm(2), y0 + H / 2, D / 2 + mm(4));
    const leaf = new THREE.Group();
    const dw = W - mm(6), dh = H - mm(8);
    const perfDoor = v === 'mini' && s.doorFront === 'perf';
    if (perfDoor) {
      const p = GFX.perfPanel(dw - mm(80), dh - mm(80), pm, { kind: 'square', pitch: 7, dia: 5 }); p.position.set(dw / 2, 0, -mm(1)); leaf.add(p);   // Quadratlochung (Katalog: NT Mini Rack, Tür perforiert)
      for (const [bw, bh, bx, by] of [[dw, mm(40), dw / 2, dh / 2 - mm(20)], [dw, mm(40), dw / 2, -dh / 2 + mm(20)], [mm(40), dh, mm(20), 0], [mm(40), dh, dw - mm(20), 0]]) { const b = mesh(box(bw, bh, mm(1.5)), pm, { cast: true }); b.position.set(bx, by, -mm(0.75)); leaf.add(b); }
    } else {
      const glass = mesh(box(dw, dh, mm(4)), memo('ntGlass', () => { const m = M.glass.clone(); m.name = 'ESG 4 mm'; return m; })); glass.position.set(dw / 2, 0, -mm(2)); glass.renderOrder = 3; leaf.add(glass);
      const edge = memo('ntGlassEdge', () => new THREE.MeshStandardMaterial({ name: 'Glaskante', color: '#9CC3B8', roughness: 0.1, transparent: true, opacity: 0.55 }));
      for (const sy of [-1, 1]) leaf.add(mesh(box(dw, mm(4), mm(4)), edge).translateX(dw / 2).translateY(sy * dh / 2).translateZ(-mm(2)));
      for (const sx of [0, 1]) leaf.add(mesh(box(mm(4), dh, mm(4)), edge).translateX(sx * dw).translateZ(-mm(2)));
    }
    for (const sy of [-1, 1]) { const hh = mesh(rbox(mm(34), mm(44), mm(14), mm(3)), M.plasticBlack, { cast: true }); hh.name = 'Scharnierhalter'; hh.position.set(mm(14), sy * (dh / 2 - mm(26)), mm(4)); leaf.add(hh); }
    const lockG = new THREE.Group(); lockG.name = 'Rundzylinderschloss (Vorreiber)';
    const lc = mesh(cyl(mm(12), mm(12), mm(10), 32), M.chrome); lc.rotation.x = Math.PI / 2; lockG.add(lc);
    lockG.add(mesh(box(mm(2), mm(10), mm(1)), M.portInner).translateZ(mm(5.3)));
    lockG.position.set(dw - mm(28), 0, mm(4)); leaf.add(lockG);
    leaf.add(GFX.earthStrap(new THREE.Vector3(mm(40), -dh * 0.3, -mm(6)), new THREE.Vector3(-mm(10), -dh * 0.3 + mm(20), -mm(30))));
    pivot.add(leaf); pivot.userData.pick = { kind: 'door', side: 'front', label: perfDoor ? 'Fronttür perforiert' : 'Glastür' };
    holder.add(pivot);
    doors.push({ pivot, info: { rackId: opt.rackId, side: 'front', w: dw, t: mm(8), leafDir: 1, specMax: SERIES.nt.openMax, name: pivot.name } });
    // 3-teilig: festes, perforiertes Wandteil 150 mm mit Doppelbartschloss
    if (v === '3part') {
      const wallPart = new THREE.Group(); wallPart.name = 'Wandteil 150 mm (perforiert)';
      const wd = mm(150), wz = -mm(250);
      for (const sx of [-1, 1]) { const p = GFX.perfPanel(wd, H, pm, { kind: 'round', pitch: 6, dia: 4 }); p.rotation.y = sx * Math.PI / 2; p.position.set(sx * (W / 2 - mm(1)), y0 + H / 2, wz); wallPart.add(p); }
      wallPart.add(mesh(box(W, H, mm(1.25)), pm).translateY(y0 + H / 2).translateZ(wz - wd / 2));
      for (const yy of [y0 + mm(1), y0 + H - mm(1)]) wallPart.add(mesh(box(W, mm(1.25), wd), pm).translateY(yy).translateZ(wz));
      const dbl = mesh(cyl(mm(9), mm(9), mm(8), 20), M.chrome); dbl.name = 'Doppelbartschloss'; dbl.rotation.z = Math.PI / 2; dbl.position.set(W / 2 + mm(3), y0 + H - mm(60), wz); wallPart.add(dbl);
      g.add(wallPart);
    }
    if (v === 'mini') for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = mesh(GFX.levelFoot(), M.vc, { cast: true }); add(f, sx * (W / 2 - mm(40)), 0, sz * (D / 2 - mm(50))); }
    else baseParts(g, s, { W, D, pm, px: false });
    // Wandabstandshalter 13 mm
    if (s.base === 'wall') for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const sp = mesh(cyl(mm(8), mm(8), mm(13), 12), M.plasticGrey); sp.rotation.x = Math.PI / 2; add(sp, sx * (W / 2 - mm(60)), y0 + H / 2 + sy * (H / 2 - mm(60)), -mm(v === '3part' ? 325 : s.depth / 2) - mm(6.5)); }
    bins.build(bodyG);
    g.userData = { W, D: mm(v === '3part' ? 650 : s.depth), H, base: y0, top: y0 + H, doors, sides, zf: zf + zOff, yU };
    return g;
  }

  /* ================= Gangeinhausung (Kalt-/Warmgang) ================= */
  /* ================= Gangeinhausung iQdata Cold Section =================
     Nach Katalog IT-Cooling (0112/03.24, S. 14–27) und Datenblättern Cold Section (02.12.2020):
     Gangdach aus PC-Platten 6 mm (B1, milchig-transparent) auf eloxierten Alu-T-Profilen 50 × 50 × 2 mm
     an jeder Schrankfuge und Alu-L-Auflagewinkeln entlang der Rackdächer; LED-Leuchte 1.197 × 297 × 50 mm
     ersetzt ein Dachelement B 300 (nur Gangbreite 1.200/1.800). Stirnseiten: Schiebetür zweiflügelig
     (Türblatt 1 mm Stahlschale + 30 mm Hartschaum, Sichtfenster ESG 3 mm, Muschelgriffe beidseitig,
     lichte Breite ≈ Gangbreite − 150 mm, lichte Höhe 2.000 mm) mit Schienenträger 3 mm und Blende darüber,
     alternativ Flügeltür (Alu-Rahmen 40 × 40 mm, Fenster PC 4 mm, Bügelgriffe). Blechteile in Schrankfarbe. */
  function containment(s, rowLen, aisle, top, target) {
    const g = new THREE.Group(); g.name = s.containment === 'cold' ? 'Kaltgangeinhausung iQdata Cold Section' : 'Warmgangeinhausung iQdata Cold Section';
    const W = mm(s.width), base = mm(BASES[s.base].h);
    const pc = memo('pcRoofOpal', () => new THREE.MeshPhysicalMaterial({ name: 'Polycarbonat 6 mm (B1)', color: '#E3ECF2', roughness: 0.28, metalness: 0,
      transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.1 }));
    const ledMatC = memo('csLed', () => new THREE.MeshStandardMaterial({ name: 'LED-Abdeckung Acrylglas', color: '#ffffff', emissive: '#F7F9FF', emissiveIntensity: 2.4, roughness: 0.4 }));
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const pm = powder(s.color);
    const k4 = v => v.toFixed(5);
    const tShape = memo('csAluT', () => { const sh = new THREE.Shape(); const a = mm(50), t = mm(2); sh.moveTo(-a / 2, 0); sh.lineTo(a / 2, 0); sh.lineTo(a / 2, -t); sh.lineTo(t / 2, -t); sh.lineTo(t / 2, -a); sh.lineTo(-t / 2, -a); sh.lineTo(-t / 2, -t); sh.lineTo(-a / 2, -t); sh.lineTo(-a / 2, 0); return sh; });
    const extr = (key, shape, len) => memo(key + k4(len), () => new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false }));
    // Auflagewinkel Alu-L 50 × 50 × 2 entlang beider Rackreihen (auf dem Dach, Schenkel an der Gangkante)
    for (const sz of [-1, 1]) {
      add(mesh(box(rowLen, mm(50), mm(2)), M.alu, { cast: true }), 0, top + mm(25), sz * (aisle / 2 + mm(1))).name = 'Auflagewinkel Alu-L 50 × 50 × 2';
      add(mesh(box(rowLen, mm(2), mm(50)), M.alu), 0, top + mm(1), sz * (aisle / 2 + mm(25)));
    }
    // Dachelemente: Teilung = Rackbreite; mittiges Element bei GB 1.200/1.800 als LED-Leuchte B 300
    const nBays = Math.max(1, Math.round(rowLen / W)), bayW = rowLen / nBays;
    const withLed = nBays >= 2 && (s.aisleWidth === 1200 || s.aisleWidth === 1800);
    const plateY = top + mm(50) + mm(3);
    for (let i = 0; i <= nBays; i++) {
      const t = mesh(extr('csT', tShape, aisle + mm(40)), M.alu, { cast: true }); t.name = 'Gangdach T-Profil 50 × 50 × 2';
      t.position.set(-rowLen / 2 + i * bayW, top + mm(50), -aisle / 2 - mm(20)); g.add(t);
    }
    for (let i = 0; i < nBays; i++) {
      const cx = -rowLen / 2 + bayW * (i + 0.5);
      const led = withLed && i === Math.floor((nBays - 1) / 2);
      const pw = (led ? bayW - mm(300) : bayW) - mm(4);
      const px = led ? cx - mm(150) : cx;
      const pl = add(mesh(box(pw, mm(6), aisle - mm(2)), pc), px, plateY, 0); pl.renderOrder = 4; pl.name = `Dachelement PC 6 mm L ${Math.round(bayW * 1000)}`;
      // Vorreiber (2 je Element) zur werkzeuglosen Entriegelung im Brandfall
      for (const sz of [-1, 1]) add(mesh(rbox(mm(30), mm(6), mm(14), mm(2), 2), M.plasticBlack), px, plateY + mm(5), sz * (aisle / 2 - mm(60))).name = 'Vorreiber';
      if (led) {
        const lx = cx + bayW / 2 - mm(150);
        const lg = new THREE.Group(); lg.name = 'LED-Beleuchtung 50 W, 1.197 × 297 × 50 mm'; lg.position.set(lx, top + mm(50) - mm(25), 0); g.add(lg);
        lg.add(mesh(box(mm(297), mm(50), Math.min(mm(1197), aisle - mm(3))), pm, { cast: true }));
        const diff = mesh(box(mm(270), mm(2), Math.min(mm(1170), aisle - mm(30))), ledMatC); diff.position.y = -mm(26); lg.add(diff);
      }
    }
    // Stirnseiten: Türeinheit mit Schienenträger, Blende und zwei Flügeln
    const slide = s.aisleDoor !== 'swing';
    const doors = [];
    const clearW = aisle - mm(150);                                    // lichte Breite
    const leafW = slide ? clearW / 2 + mm(40) : aisle / 2 - mm(30);    // Schiebeflügel überlappen den Rahmen um 40 mm
    const leafH = Math.min(mm(2000) + base, top - mm(160));            // lichte Höhe 2.000 mm (+ Türverlängerung bei Sockel)
    const leafT = mm(slide ? 32 : 40);
    const hdrH = top - leafH - mm(12);
    const glazing = slide ? M.glass : M.clearPlastic;
    for (const sx of [-1, 1]) {
      const x = sx * (rowLen / 2 + mm(4));
      // Rahmenpfosten an der Gangkante (Anschlag), in Schrankfarbe
      for (const sz of [-1, 1]) add(mesh(box(mm(40), top, mm(40)), pm, { cast: true }), x + sx * mm(20), top / 2, sz * (aisle / 2 - mm(20))).name = 'Türrahmen Pfosten';
      // Schienenträger 3 mm + Blende (Laufschiene verdeckt), über den Schiebeweg hinaus
      const span = slide ? aisle + 2 * leafW - mm(40) : aisle;
      const hdr = add(mesh(box(mm(60), hdrH, span), pm, { cast: true, receive: true }), x + sx * mm(40), top - hdrH / 2, 0); hdr.name = slide ? 'Schienenträger mit Blende' : 'Türsturz';
      add(mesh(box(mm(2), mm(3), span - mm(60)), M.seal), x + sx * mm(71), top - hdrH + mm(10), 0).name = 'Schattenfuge';
      for (const sz of [-1, 1]) {
        const pv = new THREE.Group(); pv.name = `${slide ? (s.aisleDoor === 'slideElec' ? 'Automatik-Schiebetür' : 'Schiebetür') : 'Flügeltür'} ${sx < 0 ? 'links' : 'rechts'} ${sz < 0 ? 'A' : 'B'}`;
        const lf = new THREE.Group();
        // Türblatt als Rahmen um das Sichtfenster: Seiten 70 mm, oben 120 mm, unten 260 mm (Katalogbild)
        const fs = mm(70), ft = mm(120), fb = mm(260), gw = leafW - 2 * fs, gh = leafH - ft - fb, gy = (fb - ft) / 2;
        for (const [bw, bh, bz, by] of [[leafW, ft, 0, leafH / 2 - ft / 2], [leafW, fb, 0, -leafH / 2 + fb / 2], [fs, gh, -leafW / 2 + fs / 2, gy], [fs, gh, leafW / 2 - fs / 2, gy]])
          { const b = mesh(rbox(leafT, bh, bw, mm(3), 2), pm, { cast: true, receive: true }); b.position.set(0, by, bz); lf.add(b); }
        const gl = mesh(box(mm(3), gh + mm(16), gw + mm(16)), glazing); gl.position.set(0, gy, 0); gl.renderOrder = 4; gl.name = slide ? 'Sichtfenster ESG 3 mm' : 'Sichtfenster PC 4 mm'; lf.add(gl);
        for (const fx of [-1, 1]) {   // Glashalteleisten / Dichtung beidseitig
          for (const sy of [-1, 1]) { const e = mesh(box(mm(6), mm(8), gw), M.seal); e.position.set(fx * mm(4.5), gy + sy * (gh / 2 - mm(2)), 0); lf.add(e); }
          for (const ez of [-1, 1]) { const e = mesh(box(mm(6), gh, mm(8)), M.seal); e.position.set(fx * mm(4.5), gy, ez * (gw / 2 - mm(2))); lf.add(e); }
        }
        const edgeZ = -sz * (leafW / 2 - mm(60));    // Griffseite = Mittelstoß
        if (slide) {
          for (const fx of [-1, 1]) {   // Muschelgriff (eingelassene Griffmulde Edelstahl), beidseitig
            const cup = mesh(rbox(mm(4), mm(140), mm(42), mm(2), 3), M.stainless); cup.position.set(fx * (leafT / 2 + mm(1)), -mm(40), edgeZ); cup.name = 'Muschelgriff'; lf.add(cup);
            const well = mesh(rbox(mm(2), mm(116), mm(26), mm(10), 3), M.plasticMatte); well.position.set(fx * (leafT / 2 + mm(2.6)), -mm(40), edgeZ); lf.add(well);
          }
          const bs = mesh(box(mm(14), mm(10), leafW - mm(20)), M.brush); bs.position.set(0, -leafH / 2 + mm(2), 0); bs.name = 'Bodendichtung Bürste'; lf.add(bs);
          for (const rz of [-1, 1]) { const r = mesh(cyl(mm(14), mm(14), mm(10), 20), M.plasticBlack); r.rotation.z = Math.PI / 2; r.position.set(0, leafH / 2 + mm(18), rz * (leafW / 2 - mm(80))); r.name = 'Laufrolle'; lf.add(r); }
        } else {
          const bar = mesh(rbox(mm(24), mm(400), mm(28), mm(10)), M.stainless); bar.position.set(sx * (leafT / 2 + mm(16)), -mm(40), edgeZ); bar.name = 'Bügelgriff'; lf.add(bar);
        }
        if (slide) {
          pv.position.set(x + sx * mm(18), mm(10) + leafH / 2, sz * (leafW / 2 - mm(2)));
          pv.userData.aisle = { mode: 'slide', axis: 'z', dir: sz, dist: leafW - mm(60), base: pv.position.z, open: 0, target: 0 };
        } else {
          pv.position.set(x + sx * mm(22), mm(10) + leafH / 2, sz * (aisle / 2 - mm(40)));
          lf.position.z = -sz * leafW / 2;
          pv.userData.aisle = { mode: 'swing', dir: sx * sz, max: Math.PI / 2 * 0.95, open: 0, target: 0 };
        }
        pv.add(lf);
        pv.userData.pick = { kind: 'aisleDoor', label: pv.name };
        g.add(pv); doors.push(pv);
      }
    }
    g.userData.aisleDoors = doors;
    target.add(g);
    return g;
  }

  /* ================= Vorlagen klonen =================
     Gleiche Schränke einer Reihe werden einmal aufgebaut und geklont (gemeinsame Geometrie
     und GPU-Puffer). userData mit Laufzeitverweisen wird dabei auf den Klon umgeschrieben. */
  function cloneUnit(tpl) {
    const src = [], stash = [];
    tpl.traverse(o => { src.push(o); stash.push(o.userData); o.userData = {}; });
    let c;
    try { c = tpl.clone(true); } finally { src.forEach((o, i) => { o.userData = stash[i]; }); }
    const dst = []; c.traverse(o => dst.push(o));
    const map = new Map(src.map((o, i) => [o, dst[i]]));
    src.forEach((o, i) => {
      const u = stash[i], cu = {};
      for (const [k, v] of Object.entries(u)) {
        if (k === '_batch' || k === 'door') continue;
        if (v && v.isObject3D) cu[k] = map.get(v) || null;
        else if (k === 'doors' && Array.isArray(v)) cu[k] = v.map(d => ({ pivot: map.get(d.pivot), info: { ...d.info } }));
        else cu[k] = v;
      }
      dst[i].userData = cu;
    });
    return c;
  }

  /* Sichtschutz für Drückpunkte: Schrankkörper als Quader (im Szenenursprung), etwas kleiner als der Schrank,
     damit Außenpunkte geschlossener Türen davor liegen. Reine Daten – keine zusätzlichen Meshes in der Szene. */
  function rackOccluders(root, units) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), out = [];
    for (const u of units) {
      if (!u.userData.W || !u.userData.D) continue;
      const b = new THREE.Box3().setFromObject(u); if (b.isEmpty()) continue;
      const half = new THREE.Vector3(Math.max(mm(25), u.userData.W / 2 - mm(10)), Math.max(mm(25), (b.max.y - b.min.y) / 2 - mm(20)), Math.max(mm(25), u.userData.D / 2 - mm(45)));
      const local = new THREE.Box3(half.clone().negate(), half).applyMatrix4(new THREE.Matrix4().makeTranslation(0, (b.min.y + b.max.y) / 2 - u.position.y, 0)).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, u.matrixWorld));
      out.push(local);
    }
    return out;
  }

  /* ================= Gesamtszene ================= */
  function build(s, { detailLevel = 'auto', batch = false, example = true } = {}) {
    // Anzeige ohne Beispielbestückung: Kundengeräte (Server, Switches, USV …) und deren Verkabelung weglassen
    if (!example) s = { ...s, devices: (s.devices || []).filter(d => !isExampleDevice(d.type)) };
    const templates = new Map();
    const root = new THREE.Group(); root.name = 'Konfiguration';
    const nt = s.series === 'nt';
    const slim = nt && s.ntVariant === 'slim';   // Slimline: 600 mm breit an der Wand, 245/350 mm tief
    const W = mm(slim ? 600 : s.width), D = mm(slim ? s.width : nt && s.ntVariant === '3part' ? 650 : s.depth);
    const nRow = nt ? 1 : s.racksPerRow, rows = nt ? 1 : s.rows, aisle = mm(s.aisleWidth || 1200);
    const total = nRow * rows;
    const detail = detailLevel === 'auto' ? total <= 4 : detailLevel !== 'low';
    const cables = detail && total <= 4 && example;
    const scW = mm(300);
    const withSC = !nt && s.cooling === 'sideCooler';
    // Reihenaufbau: SideCooler nach je zwei Schränken bzw. rechts neben einem Einzelschrank
    const layout = [];
    for (let i = 0; i < nRow; i++) { layout.push({ kind: 'rack', i }); if (withSC && (i % 2 === 1 || i === nRow - 1)) layout.push({ kind: 'cooler' }); }
    const rowLen = layout.reduce((a, it) => a + (it.kind === 'rack' ? W : scW), 0);
    const units = [];
    Stage.Doors.reset();
    for (let r = 0; r < rows; r++) {
      let rotate = false, zc = 0;
      if (rows === 2) { const hot = s.containment === 'hot'; if (r === 0) { zc = aisle / 2 + D / 2; rotate = !hot; } else { zc = -(aisle / 2 + D / 2); rotate = hot; } }
      let x = -rowLen / 2;
      layout.forEach((it, li) => {
        if (it.kind === 'cooler') {
          const sc = sideCoolerUnit(s, s.sideCooler);
          sc.position.set(x + scW / 2, 0, zc + (D - sc.userData.D) / 2 * (rotate ? -1 : 1)); if (rotate) sc.rotation.y = Math.PI;
          sc.name = `${sc.name} (Reihe ${r + 1})`; for (const d of sc.userData.doors) d.info.rackId = sc.name;   // Tür kollidiert nicht mit dem eigenen Gehäuse
          root.add(sc); units.push(sc); x += scW; return;
        }
        const i = it.i;
        const bayed = s.sides === 'bay';
        const prevIsUnit = li > 0, nextIsUnit = li < layout.length - 1;
        let lw = !(bayed && prevIsUnit), rw = !(bayed && nextIsUnit); if (rotate) [lw, rw] = [rw, lw];
        const rackId = `R${r + 1}.${i + 1}`;
        const tkey = `${lw}|${rw}`;
        let rack;
        if (!nt && templates.has(tkey)) { rack = cloneUnit(templates.get(tkey)); rack.rotation.set(0, 0, 0); }
        else {
          rack = nt ? ntBox(s, { rackId, cables, detail }) : cabinet(s, { leftWall: lw, rightWall: rw, detail, cables, rackId, bayed: layout.length > 1 });
          if (batch) Batch.apply(rack);
          if (!nt) templates.set(tkey, rack);
          rack.userData.baseName = rack.name;
        }
        for (const d of rack.userData.doors || []) d.info.rackId = d.info.wallCooler ? 'wallCooler' : rackId;   // WallCooler-Tür: eigenes Gehäuse ist kein Hindernis
        rack.name = `Schrank ${rackId} – ${rack.userData.baseName || rack.name}`;
        rack.position.set(x + W / 2, nt && s.base === 'wall' ? 1.1 : 0, zc);
        if (rotate) rack.rotation.y = Math.PI;
        rack.userData.rackId = rackId;
        root.add(rack); units.push(rack); x += W;
      });
    }
    let cont = null;
    if (!nt && s.containment !== 'none' && rows === 2) cont = containment(s, rowLen, aisle, mm(BASES[s.base].h) + mm(rackHeightMm(s)) + mm(8), root);
    if (nt && s.base === 'wall') {
      const wall = new THREE.Group(); wall.name = 'Wand'; wall.userData.noExport = true; wall.userData.noFit = true;
      const zw = -D / 2 - mm(13);
      wall.add(mesh(new THREE.PlaneGeometry(4, 3.2), M.wall, { receive: true }).translateY(1.6).translateZ(zw));
      wall.add(mesh(box(4, mm(80), mm(14)), M.plasticGrey).translateY(mm(40)).translateZ(zw + mm(7)));
      root.add(wall);
    }
    root.updateMatrixWorld(true);
    // Hindernisse für die Türkinematik: Schrankkörper, SideCooler, WallCooler, Wand, Einhausungspfosten
    for (const u of units) {
      const c = u.position, hx = u.userData.W / 2, hz = u.userData.D / 2;
      const owner = u.userData.rackId || u.name;
      Stage.Doors.addObstacle(c.x - hx, c.z - hz, c.x + hx, c.z + hz, owner, u.name);
      u.traverse(o => { const e = o.userData.extra; if (e) { const k = u.rotation.y ? -1 : 1; Stage.Doors.addObstacle(c.x + k * e.x0, c.z + k * e.z0, c.x + k * e.x1, c.z + k * e.z1, 'wallCooler', 'WallCooler'); } });
    }
    if (nt && s.base === 'wall') Stage.Doors.addObstacle(-2, -D / 2 - mm(60), 2, -D / 2 - mm(13), 'wall', 'Wand');
    if (cont) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (rowLen / 2 + mm(30)), z = sz * (aisle / 2 + mm(10)); Stage.Doors.addObstacle(x - mm(30), z - mm(30), x + mm(30), z + mm(30), 'cont', 'Einhausung'); }
    for (const u of units) for (const d of (u.userData.doors || [])) Stage.Doors.register(d.pivot, d.info);
    Stage.Doors.finalize();

    if (batch) Batch.apply(root);
    // Geklonte Lochblech-Türen: Nahansicht (echte Löcher) beim Heranzoomen wieder anschließen
    root.traverse(o => { if (o.isLOD && o.userData.nearLazy) GFX.attachLazyNear(o); });
    root.userData = { racks: units.filter(r => r.userData.rackId), coolers: units.filter(r => r.userData.cooler), containment: cont, rowLen, aisleWidth: aisle, occluders: rackOccluders(root, units) };
    return root;
  }

  return { build, doorLeaf, cabinet, ntBox, containment, handleFor, sideCoolerUnit, pduVertical };
})();
