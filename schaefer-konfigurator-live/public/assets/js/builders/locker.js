/* =====================================================================
   Baukasten „Kleiderspind“ – nach SCHÄFER Shop Genius (Produktseiten und -fotos):
   Korpus aus einbrennlackiertem Stahlblech, Abteilbreite 300/400 mm (innen), Breite = Abteile × Breite + 30 mm,
   Tiefe 500 mm, schmaler Frontrahmen (15 mm seitlich), durchgehende, doppelt abgekantete Türen mit Lüftungsfeldern
   oben und unten und innenliegender Versteifung, Band rechts, Verschluss links: Drehriegel bzw. Sicherheits-Drehriegel
   für Vorhängeschloss (Bügel 5–7 mm) oder Zylinderschloss mit 2 Schlüsseln. Je Abteil Hutboden, Kleiderstange mit
   2 verschiebbaren Haken. Unterbau Sockel (100 mm) oder untergebaute Sitzbank (Gestell Vierkantrohr schwarz,
   Sitzleisten Buche massiv, Gesamthöhe 2.120 mm, Gesamttiefe 820 mm).
   ---------------------------------------------------------------------
   Inhalt
     1. buildLocker(p): Korpus, Rahmen, Abteile, Unterbau, Innenausstattung, Türen, Bewegungen, Klickpunkte
     2. Unterbau: Sockel, Füße, Sitzbank (Gestell, Gleiter, Buchenleisten, Schrauben)
     3. Tür: Türblatt mit Durchbrüchen (Extrusion), Abkantung, Rückflansch, Versteifung, Bänder, Lüftungslochung
     4. Verschlüsse: Drehriegel (drehbarer Knebel, Lasche), Sicherheits-Drehriegel, Zylinderschloss mit Schlüssel, Code, RFID
     5. Inhalt je Abteil (nur Darstellung): Jacke auf Bügel, Schutzhelm, Sicherheitsschuhe – nur bei geöffneter Tür gezeichnet
   ===================================================================== */
import { THREE, MM, M, powder, perforated, perfGeometry, block, plane, pivot, mesh, rbox, cyl, labelMaterial, mergeStatic, woodMaterial, woodBlock } from '../kit.js';
import { jacket, helmet, shoes } from './garderobe.js';
import { lockerLayout, LOCKER_SIDE_FRAME } from '/shared/model-dimensions.js';

const cache = new Map();
const memo = (k, fn) => { let v = cache.get(k); if (v === undefined) { v = fn(); if (v && v.isBufferGeometry) v.userData.shared = true; cache.set(k, v); } return v; };
const FR = LOCKER_SIDE_FRAME, TOPF = 24, BOTF = 24, GAP = 2.5, MID = 8, DT = 20;   // Rahmen seitlich/oben/unten, Spalt, halber Türabstand an Trennwänden, Türtiefe
const satin = () => memo('satin', () => new THREE.MeshStandardMaterial({ name: 'Edelstahl satiniert', color: '#D6D9DC', metalness: 1, roughness: 0.24 }));
const darkHole = () => memo('hole', () => new THREE.MeshBasicMaterial({ name: 'Bohrung', color: '#050506' }));
const JACKETS = [['#1F2B45', '#5E656D'], ['#2D3136', '#C8551F'], ['#3A3D42', '#C9C92E'], ['#3B4230', '#6A6F5E']];
// Innenflächen: gleiche Pulverfarbe, aber weniger Umgebungslicht (im geschlossenen Korpus kommt kaum Licht an)
const inner = (mat, code) => memo('in' + code, () => { const m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; m.color.multiplyScalar(0.86); m.envMapIntensity = 0.5; m.name = mat.name + ' (innen)'; return m; });
const ventBack = () => memo('ventBack', () => new THREE.MeshBasicMaterial({ name: 'Durchblick Innenraum', color: '#26292c' }));
const HELMETS = ['#F2F2EE', '#F3C300', '#F2F2EE', '#1E5AA8', '#D52B1E'];

export function buildLocker(p) {
  const root = new THREE.Group(); root.name = 'Kleiderspind';
  const layout = lockerLayout(p), n = layout.compartments, cw = layout.compartmentWidth;
  const W = layout.dims.w, D = layout.depth, HB = layout.bodyHeight;
  const tiers = String(p.tiers) === '2' ? 2 : 1;
  const body = powder(p.bodyColor), door = powder(p.doorColor), baseM = powder(p.baseColor || '9005'), bodyIn = inner(body, p.bodyColor);
  const t = 1.2;
  const anims = {}, hotspots = [];
  /* ---------- Unterbau ---------- */
  const bench = layout.bench, BD = layout.benchDepth, y0 = layout.baseHeight;
  if (p.base === 'sockel') buildPlinth(root, baseM, W, D, y0);
  else if (bench) buildBench(root, W, D, y0, BD);
  else buildFeet(root, W, D, y0);
  const yT = y0 + HB, fx0 = -W / 2 + FR, zF = D / 2;
  /* ---------- Korpus ---------- */
  block(root, body, -W / 2, -W / 2 + t, y0, yT, -D / 2, zF, { r: 0.8, name: 'Seitenwand' });
  block(root, body, W / 2 - t, W / 2, y0, yT, -D / 2, zF, { r: 0.8, name: 'Seitenwand' });
  block(root, body, -W / 2, W / 2, yT - t, yT, -D / 2, zF, { r: 0.8, name: 'Dach' });
  block(root, bodyIn, -W / 2, W / 2, y0, y0 + t, -D / 2, zF, { r: 0.6, name: 'Boden' });
  block(root, bodyIn, -W / 2 + t, W / 2 - t, y0, yT, -D / 2, -D / 2 + t, { r: 0, name: 'Rückwand' });
  // Frontrahmen: seitlich 15 mm, oben/unten 24 mm, Abkantung 20 mm tief, Kanten gerundet
  block(root, body, -W / 2, fx0, y0, yT, zF - DT, zF, { r: 1.2 }); block(root, body, W / 2 - FR, W / 2, y0, yT, zF - DT, zF, { r: 1.2 });
  block(root, body, -W / 2, W / 2, yT - TOPF, yT, zF - DT, zF, { r: 1.2, name: 'Rahmen oben' });
  block(root, body, -W / 2, W / 2, y0, y0 + BOTF, zF - DT, zF, { r: 1.2, name: 'Rahmen unten' });
  // Trennwände mit abgekanteter Vorderkante (sichtbar als schmaler Steg zwischen den Türen)
  for (let i = 1; i < n; i++) {
    const x = fx0 + i * cw;
    block(root, bodyIn, x - 0.6, x + 0.6, y0 + t, yT - t, -D / 2 + t, zF - DT, { r: 0, name: 'Trennwand' });
    block(root, body, x - (MID - GAP), x + (MID - GAP), y0 + BOTF, yT - TOPF, zF - DT, zF - 0.6, { r: 1, name: 'Steg' });
  }
  // Typenschild oben links auf dem Rahmen
  if (p.nameplate) plane(root, new THREE.PlaneGeometry(MM(46), MM(9)), labelMaterial('plate', { text: 'SCHÄFER' }), fx0 + 30, yT - TOPF / 2, zF + 0.3);
  const yMid = (y0 + yT) / 2;
  if (tiers === 2) {
    block(root, bodyIn, -W / 2 + t, W / 2 - t, yMid - 1, yMid + 1, -D / 2 + t, zF - DT, { r: 0, name: 'Zwischenboden' });
    block(root, body, -W / 2, W / 2, yMid - 12, yMid + 12, zF - DT, zF, { r: 1.2, name: 'Rahmen Mitte' });
  }
  /* ---------- Innenausstattung je Abteil: Hutboden, Kleiderstange, 2 Schiebehaken ---------- */
  const zc = (-D / 2 + t + zF - DT) / 2, innerD = zF - DT - (-D / 2 + t);
  const shelves = [];
  for (let i = 0; i < n; i++) {
    const xa = fx0 + i * cw + 0.6, xb = fx0 + (i + 1) * cw - 0.6, xc = (xa + xb) / 2;
    for (let k = 0; k < tiers; k++) {
      const top = tiers === 2 ? (k === 0 ? yMid - 1 : yT - t) : yT - t;
      const hy = top - (tiers === 2 ? 150 : 290);
      block(root, bodyIn, xa, xb, hy - t, hy, -D / 2 + t, zF - DT - 3, { r: 0, name: 'Hutboden' });
      block(root, body, xa, xb, hy - 24, hy, zF - DT - 4.2, zF - DT - 3, { r: 0.5 });                 // Abkantung vorn
      block(root, bodyIn, xa + 2, xb - 2, hy - 24, hy - 23, zF - DT - 14, zF - DT - 3, { r: 0 });       // Rückkantung
      const ry = hy - 52;
      if (tiers === 1) {
        const rail = mesh(rbox(xb - xa - 8, 12, 26, 5.6), M.chrome, xc, ry, zc, 'Kleiderstange'); root.add(rail);
        for (const sx of [xa + 6, xb - 6]) root.add(mesh(rbox(10, 30, 32, 3), M.plasticBlack, sx, ry + 4, zc));   // Halter
        for (const hx of [xa + (xb - xa) * 0.2, xb - (xb - xa) * 0.2]) root.add(slideHook(hx, ry, zc));
      }
      shelves.push({ i, k, xc, hy, ry: ry + 6, floor: k === 0 ? y0 + t : yMid + 1 });
    }
  }
  /* ---------- Türen ---------- */
  const style = p.doorStyle || 'schlitze';
  const openIdx = Math.floor((n - 1) / 2);
  const contentsOf = new Map();
  if (p.contents !== false) for (const s of shelves) {
    const c = buildContents(s, { tiers, zc, innerD, seed: s.i * 2 + s.k });
    c.userData.dynamic = true; c.visible = false; root.add(c); contentsOf.set(`${s.i}|${s.k}`, c);
  }
  let num = 0, lockTarget = null;
  for (let k = 0; k < tiers; k++) for (let i = 0; i < n; i++) {
    num++;
    const xa = fx0 + i * cw + (i === 0 ? GAP : MID), xb = fx0 + (i + 1) * cw - (i === n - 1 ? GAP : MID);
    const ya = tiers === 2 ? (k === 0 ? y0 + BOTF + GAP : yMid + 12 + GAP) : y0 + BOTF + GAP;
    const yb = tiers === 2 ? (k === 0 ? yMid - 12 - GAP : yT - TOPF - GAP) : yT - TOPF - GAP;
    const z0 = zF - DT;
    if (i === openIdx && k === 0) lockTarget = [MM(xa + 31), MM(ya + (yb - ya) * 0.53), MM(zF + 8)];
    // Band rechts (Drehpunkt an der Rückkante der Tür), Verschluss links
    const pv = pivot(root, xb, 0, z0, `Tür ${num}`); pv.userData.dynamic = true;
    const g = new THREE.Group(); g.position.set(MM(-xb), 0, MM(-z0)); pv.add(g);
    const parts = buildDoor(g, { xa, xb, ya, yb, z0, door, ral: p.doorColor, style, lock: p.lock, nameplate: p.nameplate, number: num, key: i === openIdx && k === 0 });
    // Gegenbänder am Rahmen
    for (const hy of [ya + 90, yb - 90]) root.add(mesh(cyl(4.2, 26, 16), satin(), xb + 1.5, hy + 31, z0 + 1.5));
    const id = 'tuer' + num, contents = contentsOf.get(`${i}|${k}`);
    // Trefferkörper für Klick/Hover (nur Ebene 1 – wird nie gezeichnet)
    const hit = new THREE.Mesh(memo(`hit${(xb - xa).toFixed(1)}|${(yb - ya).toFixed(1)}`, () => new THREE.BoxGeometry(MM(xb - xa), MM(yb - ya), MM(DT + 4))), memo('hitMat', () => new THREE.MeshBasicMaterial({ visible: false })));
    hit.position.set(MM((xa + xb) / 2), MM((ya + yb) / 2), MM(z0 + DT / 2)); hit.layers.set(1); hit.userData = { keep: true, noFit: true, pick: { anim: id, label: `Tür ${num}` } }; g.add(hit);
    mergeStatic(g);
    // Durchblick: hinter den Lüftungsfeldern liegt der dunkle, geschlossene Innenraum – nur bei geschlossener Tür gezeigt
    const vb = new THREE.Group(); vb.name = 'Durchblick'; vb.userData.dynamic = true; root.add(vb);
    for (const v of doorGeo(xb - xa, yb - ya, style).fields.list) { const q = plane(vb, memo(`vb${v.w}|${v.h}`, () => new THREE.PlaneGeometry(MM(v.w + 8), MM(v.h + 8))), ventBack(), xa + v.x + v.w / 2, ya + v.y + v.h / 2, z0 - 3); q.castShadow = false; q.receiveShadow = false; }
    const knob = parts.knob;
    anims[id] = {
      label: `Tür ${num}`, group: 'tueren', value: p.openDemo && i === openIdx && k === 0 ? 1 : 0, openWithView: i === openIdx && k === 0,
      set: v => {
        pv.rotation.y = THREE.MathUtils.degToRad(108) * v;
        if (knob) knob.rotation.z = -Math.PI / 2 * Math.min(1, v * 7);   // Knebel dreht zuerst, dann schwenkt die Tür
        if (contents) contents.visible = v > 0.004;
        vb.visible = v < 0.004;
      },
    };
    hotspots.push({ anim: id, obj: g, at: new THREE.Vector3(MM((xa + xb) / 2), MM((ya + yb) / 2), MM(zF + 2)), n: new THREE.Vector3(0, 0, 1), label: `Tür ${num}` });
  }
  mergeStatic(root);
  root.userData.anims = anims;
  root.userData.hotspots = hotspots;
  root.userData.dims = { ...layout.dims };
  const views = [
    { id: 'innen', name: 'Abteil', dir: [0.22, 0.12, 1], zoom: 0.6, open: true },
    { id: 'detail', name: 'Verschluss', dir: [0.22, 0.04, 1], target: lockTarget, span: 0.24, zoom: 0.2, dy: MM(y0 + BOTF + (HB - BOTF - TOPF) * 0.53) - MM(yT) / 2, open: false },
  ];
  if (bench) views.push({ id: 'bank', name: 'Sitzbank', dir: [0.75, 0.42, 1], zoom: 0.42, dy: MM(y0 * 0.7) - MM(yT) / 2, open: false });
  root.userData.views = views;
  return root;
}

/* ---------- 2. Unterbau ---------- */
function buildPlinth(root, mat, W, D, y0) {
  block(root, mat, -W / 2 + 18, W / 2 - 18, 0, y0, -D / 2 + 18, D / 2 - 24, { r: 1.2, name: 'Sockel' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) root.add(mesh(cyl(14, 8, 18), M.plasticBlack, sx * (W / 2 - 40), 4, sz * (D / 2 - 45)));
}
function buildFeet(root, W, D, y0) {
  // schwarze, nach unten verjüngte Vierkantfüße mit Stellgleitern (Zubehör „Füße für Spind“)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = mesh(cyl(16, y0 - 12, 4, 26), M.plasticBlack, sx * (W / 2 - 26), (y0 - 12) / 2 + 12, sz * (D / 2 - 26)); f.rotation.y = Math.PI / 4; f.name = 'Fuß'; root.add(f);
    root.add(mesh(cyl(15, 4, 20), M.steel, sx * (W / 2 - 26), 10, sz * (D / 2 - 26)));
    root.add(mesh(cyl(18, 8, 24), M.rubber, sx * (W / 2 - 26), 4, sz * (D / 2 - 26)));
  }
}
/** Untergebaute Sitzbank: Seitengestelle aus Vierkantrohr 30 × 30 mm (RAL 9005) mit Kunststoffgleitern und Endkappen,
 *  Querrohre unter Spind und Sitzfläche, 3 Sitzleisten Buche massiv 25 mm mit gerundeten Kanten und Senkschrauben. */
function buildBench(root, W, D, y0, BD) {
  const fm = powder('9005'), T = 30, zR = -D / 2 + 12, zFr = D / 2 + BD - 12, xs = [-(W / 2 - 22), W / 2 - 22];
  if (W > 900) xs.splice(1, 0, 0);
  const tube = (x0, x1, yy0, yy1, z0, z1, name) => block(root, fm, x0, x1, yy0, yy1, z0, z1, { r: 2.4, name });
  for (const x of xs) {
    const leg = x === 0 ? [] : [zR, zFr - T];
    for (const z of leg) {
      tube(x - T / 2, x + T / 2, 10, y0 - T, z, z + T, 'Bankbein');
      root.add(mesh(rbox(T + 1, 10, T + 1, 2), M.plasticBlack, x, 5, z + T / 2, 'Gleiter'));
    }
    tube(x - T / 2, x + T / 2, y0 - T, y0, zR, zFr, x === 0 ? 'Mittelstrebe' : 'Seitenrahmen');
    for (const z of [zR, zFr]) block(root, M.plasticBlack, x - T / 2 + 0.6, x + T / 2 - 0.6, y0 - T + 0.6, y0 - 0.6, z - 1.2, z + 0.2, { r: 1.5 });   // Endkappen
  }
  // Querrohre: unter der Spind-Rückwand, unter der Spind-Front, vorn unter den Leisten
  for (const z of [zR + 4, D / 2 - T - 6, zFr - T]) tube(xs[0] + T / 2, xs[xs.length - 1] - T / 2, y0 - T, y0 - 2, z, z + T, 'Querrohr');
  // Sitzleisten Buche: 3 Leisten mit 15 mm Fuge, leicht über das Gestell stehend
  const wood = woodMaterial('buche'), z0 = D / 2 + 14, z1 = D / 2 + BD - 2, nL = 3, gap = 15, lw = (z1 - z0 - gap * (nL - 1)) / nL;
  const screwGeo = memo('screw', () => { const g = new THREE.CylinderGeometry(MM(4.6), MM(3.6), MM(1), 20); return g; });
  for (let i = 0; i < nL; i++) {
    const za = z0 + i * (lw + gap);
    woodBlock(root, wood, -W / 2 + 4, W / 2 - 4, y0, y0 + 25, za, za + lw, { r: 4.5, name: 'Sitzleiste Buche', offset: i * 0.31 + 0.07 });
    for (const x of xs) for (const dz of [lw * 0.3, lw * 0.7]) {
      const s = new THREE.Mesh(screwGeo, M.zincDark); s.position.set(MM(x), MM(y0 + 25.2), MM(za + dz)); s.castShadow = false; s.receiveShadow = true; s.name = 'Senkschraube'; root.add(s);
      const slot = mesh(rbox(6.4, 0.4, 1, 0.1), darkHole(), x, y0 + 25.6, za + dz); slot.rotation.y = (i * 0.9 + x) % Math.PI; slot.castShadow = false; root.add(slot);
    }
  }
}

/* ---------- Kleiderhaken (verschiebbar) auf der Kleiderstange ---------- */
function slideHook(x, ry, zc) {
  const g = new THREE.Group(); g.name = 'Schiebehaken';
  g.add(mesh(rbox(14, 20, 34, 4), M.plasticBlack, 0, 0, 0));
  const wire = memo('hookWire', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -6, 12], [0, -22, 20], [0, -40, 30], [0, -50, 42], [0, -46, 52], [0, -36, 56]].map(q => new THREE.Vector3(MM(q[0]), MM(q[1]), MM(q[2])))), 40, MM(2.4), 10));
  const w = new THREE.Mesh(wire, M.chrome); w.castShadow = true; g.add(w);
  const ball = mesh(memo('hookBall', () => new THREE.SphereGeometry(MM(3.6), 14, 10)), M.chrome, 0, -36, 56); g.add(ball);
  g.position.set(MM(x), MM(ry), MM(zc)); return g;
}

/* ---------- 3. Tür ---------- */
function ventFields(style, w, h) {
  if (style === 'lochfeld') { const fw = Math.min(160, w - 90), fh = 75; return { mat: c => perforated(c, { shape: 'round', hole: 5.5, pitch: 12.5, stagger: true }), list: [{ x: (w - fw) / 2, y: h - 72 - fh, w: fw, h: fh }, { x: (w - fw) / 2, y: 72, w: fw, h: fh }] }; }
  if (style === 'lochstreifen') return { mat: c => perforated(c, { shape: 'round', hole: 5, pitch: 9, stagger: true }), list: [{ x: (w - 34) / 2, y: 170, w: 34, h: h - 380 }] };
  const fw = 14 * Math.floor((w - 96) / 14), fh = 70;   // Genius: dichte Felder aus kurzen, waagerechten Lüftungsschlitzen (12 × 2,7 mm, Teilung 14 mm)
  return { mat: c => perforated(c, { shape: 'louvre', hole: 6, pitch: 14 }), list: [{ x: (w - fw) / 2, y: h - 74 - fh, w: fw, h: fh }, { x: (w - fw) / 2, y: 74, w: fw, h: fh }] };
}
function roundRect(s, x, y, w, h, r) { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); }
const rr = (x, y, w, h, r, hole = false) => { const s = hole ? new THREE.Path() : new THREE.Shape(); roundRect(s, x, y, w, h, r); return s; };
const toM = g => { g.scale(0.001, 0.001, 0.001); return g; };
function doorGeo(w, h, style) {
  return memo(`door${w.toFixed(1)}|${h.toFixed(1)}|${style}`, () => {
    const f = ventFields(style, w, h);
    // Türblatt: ein Blech mit Durchbrüchen für die Lüftungsfelder, Außenkante gerundet (Fase über Extrusion)
    const front = rr(0.6, 0.6, w - 1.2, h - 1.2, 2.6);
    for (const v of f.list) front.holes.push(rr(v.x, v.y, v.w, v.h, 1.4, true));
    const fg = new THREE.ExtrudeGeometry(front, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 3, curveSegments: 6 });
    fg.translate(0, 0, DT - 1.0); toM(fg);
    // Abkantung (umlaufend 20 mm) und Rückflansch
    const rim = rr(0, 0, w, h, 3.2); rim.holes.push(rr(1.1, 1.1, w - 2.2, h - 2.2, 2.2, true));
    const rg = toM(new THREE.ExtrudeGeometry(rim, { depth: DT - 1.4, bevelEnabled: false, curveSegments: 6 }));
    const back = rr(1.1, 1.1, w - 2.2, h - 2.2, 2.2); back.holes.push(rr(14, 14, w - 28, h - 28, 2, true));
    const bg = toM(new THREE.ExtrudeGeometry(back, { depth: 1, bevelEnabled: false, curveSegments: 6 }));
    return { front: fg, rim: rg, back: bg, fields: f };
  });
}
function buildDoor(g, { xa, xb, ya, yb, z0, door, ral, style, lock, nameplate, number, key }) {
  const w = xb - xa, h = yb - ya, geo = doorGeo(w, h, style), z1 = z0 + DT;
  for (const [gg, name] of [[geo.front, 'Spindtür'], [geo.rim, 'Türabkantung'], [geo.back, 'Rückflansch']]) { const m = new THREE.Mesh(gg, door); m.position.set(MM(xa), MM(ya), MM(z0)); m.castShadow = m.receiveShadow = true; m.name = name; g.add(m); }
  // Lüftungsfelder: echte Lochung (Alphamaske) im Durchbruch des Türblatts
  const f = geo.fields, pm = f.mat(ral);
  const m = pm.clone(); m.color.copy(door.color); m.alphaMap = pm.alphaMap; m.userData.tile = pm.userData.tile; m.name = 'Lüftungslochung';
  for (const v of f.list) plane(g, perfGeometry(v.w, v.h, m), m, xa + v.x + v.w / 2, ya + v.y + v.h / 2, z1 - 0.7, [0, 0, 0], 'Lüftungsfeld');
  // innenliegende Versteifung (Omega-Profil) zwischen den Feldern
  const yS0 = f.list.length > 1 ? Math.min(...f.list.map(v => v.y + v.h)) + 40 : 140, yS1 = f.list.length > 1 ? Math.max(...f.list.map(v => v.y)) - 40 : h - 140;
  block(g, door, xa + w / 2 - 20, xa + w / 2 + 20, ya + yS0, ya + yS1, z1 - 14, z1 - 1.3, { r: 2, name: 'Türversteifung' });
  for (const sx of [-1, 1]) block(g, door, xa + w / 2 + sx * 26 - 6, xa + w / 2 + sx * 26 + 6, ya + yS0, ya + yS1, z1 - 2.6, z1 - 1.3, { r: 0.4 });
  // Bänder rechts
  for (const hy of [90, h - 90]) g.add(mesh(cyl(4.2, 34, 16), satin(), xb + 1.5, ya + hy, z0 + 1.5));
  // Nummernschild oben mittig (Halter Edelstahl, Einsteckkarte)
  if (nameplate) {
    const ny = yb - 40, nx = xa + w / 2;
    block(g, satin(), nx - 30, nx + 30, ny - 11, ny + 11, z1, z1 + 1.6, { r: 1.2, name: 'Nummernschildhalter' });
    plane(g, memo('numGeo', () => new THREE.PlaneGeometry(MM(52), MM(16))), numberCard(number), nx, ny, z1 + 1.65);
  }
  // Verschluss links
  const lx = xa + 31, ly = ya + h * 0.53;
  const knob = buildLock(g, lock, lx, ly, z1, key);
  return { knob, ly };
}
function numberCard(n) {
  return memo('num' + n, () => {
    const c = document.createElement('canvas'); c.width = 260; c.height = 80; const x = c.getContext('2d');
    x.fillStyle = '#F7F6F1'; x.fillRect(0, 0, 260, 80); x.fillStyle = '#1C1D1F'; x.font = '600 54px "Open Sans", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 130, 43);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ name: 'Nummernkarte', map: t, roughness: 0.55 });
  });
}

/* ---------- 4. Verschlüsse ---------- */
function buildLock(g, lock, lx, ly, z1, withKey) {
  if (lock === 'zylinder') {
    // Zylinderschloss: Rosette, Zylinderkern mit Schließkanal, Griffmulde darunter; im geöffneten Abteil steckt der Schlüssel
    block(g, satin(), lx - 16, lx + 16, ly - 44, ly + 30, z1, z1 + 2.2, { r: 3.5, name: 'Schlossblende' });
    const ros = mesh(cyl(13, 3.5, 32), M.chrome, lx, ly + 10, z1 + 3.9); ros.rotation.x = Math.PI / 2; g.add(ros);
    const core = mesh(cyl(9.2, 3, 32), satin(), lx, ly + 10, z1 + 6.4); core.rotation.x = Math.PI / 2; g.add(core);
    block(g, darkHole(), lx - 1.1, lx + 1.1, ly + 4, ly + 16, z1 + 7.6, z1 + 8.1, { r: 0.3 });
    block(g, M.plasticBlack, lx - 11, lx + 11, ly - 38, ly - 12, z1 + 1.6, z1 + 3, { r: 4, name: 'Griffmulde' });
    if (withKey) {
      const k = new THREE.Group(); k.name = 'Schlüssel';
      const bow = memo('keyBow', () => { const s = rr(0, -12, 30, 24, 7); s.holes.push(new THREE.Path().absarc(21, 0, 3.8, 0, Math.PI * 2, true)); const ge = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 2 }); ge.translate(0, 0, -1); ge.rotateY(-Math.PI / 2); return toM(ge); });
      const kb = new THREE.Mesh(bow, M.plasticBlack); kb.position.z = MM(6); kb.castShadow = true; k.add(kb);
      k.add(mesh(rbox(2.2, 8, 8, 1), satin(), 0, 0, 3));
      k.position.set(MM(lx), MM(ly + 10), MM(z1 + 8)); g.add(k);
    }
    return null;
  }
  if (lock === 'code' || lock === 'rfid') {
    block(g, M.plasticBlack, lx - 20, lx + 22, ly - 46, ly + 46, z1, z1 + 9, { r: 6, name: lock === 'code' ? 'Zahlenschloss' : 'RFID-Schloss' });
    if (lock === 'code') for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) block(g, M.plasticGrey, lx - 12 + c * 12, lx - 4 + c * 12, ly + 18 - r * 12, ly + 26 - r * 12, z1 + 9, z1 + 10.4, { r: 1.5 });
    else { block(g, M.plasticMatte, lx - 14, lx + 16, ly - 10, ly + 36, z1 + 9, z1 + 10, { r: 6 }); g.add(mesh(cyl(2.2, 1.2, 12), M.ledWhite, lx + 1, ly - 26, z1 + 9.6)); }
    return null;
  }
  // Drehriegel für Vorhängeschloss: Blende, drehbarer Knebel mit Bohrung, feste Lasche (Sicherheits-Drehriegel: Schutzkragen)
  block(g, satin(), lx - 17, lx + 17, ly - 46, ly + 36, z1, z1 + 2.4, { r: 4, name: 'Drehriegel-Blende' });
  const knob = new THREE.Group(); knob.name = 'Drehriegel-Knebel'; knob.userData.dynamic = true; knob.position.set(MM(lx), MM(ly + 8), MM(z1 + 2.4)); g.add(knob);
  const boss = mesh(cyl(12, 7, 32), M.chrome, 0, 0, 3.5); boss.rotation.x = Math.PI / 2; knob.add(boss);
  knob.add(mesh(rbox(13, 50, 10, 4.8), M.chrome, 0, -6, 11));
  const hole = mesh(cyl(3.2, 10.4, 16), darkHole(), 0, -24, 11); hole.rotation.x = Math.PI / 2; knob.add(hole);
  // feste Lasche unter dem Knebel (für den Bügel des Vorhängeschlosses)
  // Lasche steht senkrecht aus der Blende (Ebene y/z), Bohrung quer – Form: x = Abstand von der Tür, y = Höhe
  const tab = memo('padTab', () => { const s = rr(0, -5, 22, 10, 4); s.holes.push(new THREE.Path().absarc(14, 0, 3.4, 0, Math.PI * 2, true)); const ge = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2 }); ge.translate(0, 0, -1); ge.rotateY(-Math.PI / 2); return toM(ge); });
  const tb = new THREE.Mesh(tab, satin()); tb.position.set(MM(lx), MM(ly - 33), MM(z1 + 2.4)); tb.castShadow = true; tb.name = 'Lasche'; g.add(tb);
  if (lock === 'sicherheitsdrehriegel') {
    const collar = memo('collar', () => { const ge = new THREE.LatheGeometry([[14.5, 0], [19, 0], [19.4, 10], [18, 13.5], [14.5, 12.5]].map(([x, y]) => new THREE.Vector2(MM(x), MM(y))), 40); ge.rotateX(Math.PI / 2); return ge; });
    const c = new THREE.Mesh(collar, satin()); c.position.set(MM(lx), MM(ly + 8), MM(z1 + 2.4)); c.castShadow = true; c.name = 'Schutzkragen'; g.add(c);
  }
  return knob;
}

/* ---------- 5. Inhalt je Abteil ---------- */
function buildContents(s, { tiers, zc, innerD, seed }) {
  const c = new THREE.Group(); c.name = 'Inhalt (Darstellung)';
  const [jc, ja] = JACKETS[seed % JACKETS.length];
  if (tiers === 1) {
    const j = jacket({ color: jc, accent: ja }), sc = Math.min(0.9, (innerD - 18) / 528), hk = j.userData.hookTop;
    // Bügel hängt quer zur Stange und ist leicht zur Tür gedreht (Vorderseite der Jacke teilweise sichtbar)
    const yaw = Math.PI / 2 - 0.3; j.scale.setScalar(sc); j.rotation.y = yaw;
    j.position.set(MM(s.xc - hk.x * sc * Math.cos(yaw)), MM(s.ry - hk.y * sc), MM(zc + hk.x * sc * Math.sin(yaw))); c.add(j);
  }
  if (tiers === 1 || s.k === 1) if (s.i % 3 !== 2) {
    const h = helmet(HELMETS[seed % HELMETS.length]); h.position.set(MM(s.xc), MM(s.hy), MM(zc + 6)); h.rotation.y = ((seed * 37) % 7 - 3) * 0.05; c.add(h);
  }
  if (tiers === 1 || s.k === 0) {
    const sh = shoes(); sh.position.set(MM(s.xc), MM(s.floor), MM(zc + 18)); sh.rotation.y = ((seed * 53) % 5 - 2) * 0.04; c.add(sh);
  }
  return c;
}
