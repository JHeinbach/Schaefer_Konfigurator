/* =====================================================================
   Baukasten „Kleiderspind“ – nach SCHÄFER-Shop-Daten (Genius):
   Korpus 1.800 mm (mit Füßen 1.850 mm), Tiefe 500 mm, Abteilbreite 300/400 mm,
   Türen mit Lüftungsschlitzen oben und unten, Hutboden + Kleiderstange mit 3 Haken je Abteil,
   Unterbau Füße / Sockel / Sitzbank, Verschluss Drehriegel / Sicherheits-Drehriegel / Zylinder.
   ---------------------------------------------------------------------
   Inhalt
     1. buildLocker(p): Korpus, Abteile, Unterbau (Sockel/Füße/Sitzbank), Innenausstattung
     2. buildLockerDoor: Tür mit Lüftung, Verschluss, Namensschild
   ===================================================================== */
import { THREE, MM, M, powder, perforated, perfGeometry, block, plane, pivot, mesh, rbox, cyl, labelMaterial, mergeStatic, woodMaterial } from '../kit.js';

export function buildLocker(p) {
  const root = new THREE.Group(); root.name = 'Kleiderspind';
  const n = Math.max(1, Math.min(6, p.compartments | 0)), cw = Number(p.compWidth) || 300;
  const W = n * cw + 30, D = p.depth || 500, HB = p.height || 1800;
  const tiers = String(p.tiers) === '2' ? 2 : 1;
  const body = powder(p.bodyColor), door = powder(p.doorColor), baseM = powder(p.baseColor || '9005');
  const t = 1.2;
  let y0 = 0; const anims = {};
  /* Unterbau */
  if (p.base === 'sockel') { y0 = 100; block(root, baseM, -W / 2 + 15, W / 2 - 15, 0, 100, -D / 2 + 15, D / 2 - 30, { r: 1, name: 'Sockel' }); }
  else if (p.base === 'sitzbank') {
    y0 = 380;
    const fm = powder('9005'), bd = 330;
    for (const sx of [-1, 1]) {
      block(root, fm, sx * (W / 2 - 20) - 15, sx * (W / 2 - 20) + 15, 0, y0, -D / 2 + 30, -D / 2 + 60, { r: 3 });
      block(root, fm, sx * (W / 2 - 20) - 15, sx * (W / 2 - 20) + 15, 0, y0 - 10, D / 2 + bd - 40, D / 2 + bd - 10, { r: 3 });
      block(root, fm, sx * (W / 2 - 20) - 15, sx * (W / 2 - 20) + 15, y0 - 40, y0 - 10, -D / 2 + 30, D / 2 + bd - 10, { r: 3 });
      block(root, fm, sx * (W / 2 - 20) - 15, sx * (W / 2 - 20) + 15, 60, 85, -D / 2 + 30, D / 2 + bd - 10, { r: 3 });
      for (const z of [-D / 2 + 45, D / 2 + bd - 25]) root.add(mesh(cyl(16, 8, 14), M.plasticBlack, sx * (W / 2 - 20), 4, z));
    }
    block(root, fm, -W / 2 + 20, W / 2 - 20, y0 - 30, y0, -D / 2 + 30, D / 2 - 10, { r: 2 });
    const wood = woodMaterial('buche');
    for (let i = 0; i < 3; i++) { const z0 = D / 2 + 10 + i * ((bd - 30) / 3); block(root, wood, -W / 2 + 5, W / 2 - 5, y0 - 10, y0 + 15, z0, z0 + (bd - 30) / 3 - 12, { r: 4, name: 'Sitzleiste Buche' }); }
  } else {
    // Füße (wie Produktfoto): schwarze, nach unten verjüngte Vierkantfüße an den Ecken, leicht ausgestellt
    y0 = 150;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const f = mesh(cyl(15, y0 - 6, 4, 30), M.plasticBlack, sx * (W / 2 - 24), (y0 - 6) / 2 + 6, sz * (D / 2 - 24)); f.rotation.set(sz * 0.07, Math.PI / 4, -sx * 0.07); f.name = 'Fuß'; root.add(f);
      root.add(mesh(cyl(17, 6, 16), M.rubber, sx * (W / 2 - 24) + sx * 10, 3, sz * (D / 2 - 24) + sz * 10));
    }
  }
  const yT = y0 + HB;
  /* Korpus */
  block(root, body, -W / 2, -W / 2 + t, y0, yT, -D / 2, D / 2, { r: 0.6 });
  block(root, body, W / 2 - t, W / 2, y0, yT, -D / 2, D / 2, { r: 0.6 });
  block(root, body, -W / 2, W / 2, yT - t, yT, -D / 2, D / 2, { r: 0.8, name: 'Dach' });
  block(root, body, -W / 2, W / 2, y0, y0 + t, -D / 2, D / 2, { r: 0.6 });
  block(root, body, -W / 2 + t, W / 2 - t, y0, yT, -D / 2, -D / 2 + t, { r: 0 });
  // Front (wie Produktfoto): Außenrahmen 15 mm, oben/unten 20 mm, zwischen den Abteilen ca. 30 mm breite Korpusstege
  const fx0 = -W / 2 + 15, inner = n * cw;
  block(root, body, -W / 2, fx0, y0, yT, D / 2 - 20, D / 2, { r: 0.8 }); block(root, body, W / 2 - 15, W / 2, y0, yT, D / 2 - 20, D / 2, { r: 0.8 });
  block(root, body, -W / 2, W / 2, yT - 20, yT, D / 2 - 20, D / 2, { r: 0.8 }); block(root, body, -W / 2, W / 2, y0, y0 + 20, D / 2 - 20, D / 2, { r: 0.8 });
  for (let i = 1; i < n; i++) { const x = fx0 + i * cw; block(root, body, x - 0.8, x + 0.8, y0 + 20, yT - 20, -D / 2 + t, D / 2 - 20, { r: 0 }); block(root, body, x - 13, x + 13, y0 + 20, yT - 20, D / 2 - 20, D / 2 - 1, { r: 0.6, name: 'Steg' }); }
  // Typenschild oben links auf dem Rahmen
  if (p.nameplate) plane(root, new THREE.PlaneGeometry(MM(58), MM(11)), labelMaterial('plate', { text: 'SCHÄFER' }), fx0 + 32, yT - 10, D / 2 + 0.6);
  if (tiers === 2) block(root, body, -W / 2 + t, W / 2 - t, (y0 + yT) / 2 - 10, (y0 + yT) / 2 + 10, -D / 2 + t, D / 2 - 1, { r: 0.6 });
  /* Innenausstattung je Abteil: Hutboden, Kleiderstange mit 3 Haken */
  for (let i = 0; i < n; i++) {
    const xa = fx0 + i * cw + 2, xb = xa + cw - 4, xc = (xa + xb) / 2;
    for (let k = 0; k < tiers; k++) {
      const top = tiers === 2 ? (k === 0 ? (y0 + yT) / 2 - 10 : yT - 22) : yT - 22;
      const hy = top - (tiers === 2 ? 120 : 300);
      block(root, body, xa, xb, hy - t, hy, -D / 2 + 4, D / 2 - 24, { r: 0, name: 'Hutboden' });
      block(root, body, xa, xb, hy - 22, hy, D / 2 - 26, D / 2 - 24, { r: 0.4 });
      if (tiers === 1) {
        const r = mesh(rbox(cw - 12, 16, 16, 7), M.plasticBlack, xc, hy - 70, 0); r.name = 'Kleiderstange'; root.add(r);
        for (let h = 0; h < 3; h++) { const hk = new THREE.Mesh(new THREE.TorusGeometry(MM(12), MM(2.5), 6, 14, Math.PI), M.plasticBlack); hk.position.set(MM(xa + cw * (0.25 + h * 0.25)), MM(hy - 92), 0); hk.rotation.y = Math.PI / 2; hk.castShadow = true; root.add(hk); }
      }
    }
  }
  /* Türen */
  const leaves = [];
  const vents = p.doorStyle || 'schlitze';
  for (let i = 0; i < n; i++) for (let k = 0; k < tiers; k++) {
    const xa = fx0 + i * cw + (i === 0 ? 3 : 16), xb = fx0 + (i + 1) * cw - (i === n - 1 ? 3 : 16);
    const ya = tiers === 2 ? (k === 0 ? y0 + 23 : (y0 + yT) / 2 + 12) : y0 + 23, yb = tiers === 2 ? (k === 0 ? (y0 + yT) / 2 - 12 : yT - 23) : yT - 23;
    // Türband rechts, Verschluss links (wie Produktfoto)
    const pv = pivot(root, xb, 0, D / 2 - 18, 'Tür'); pv.userData.dynamic = true;
    const g = new THREE.Group(); g.position.set(MM(-xb), 0, MM(-(D / 2 - 18))); pv.add(g);
    buildLockerDoor(g, { xa, xb, ya, yb, z0: D / 2 - 18, z1: D / 2, door, style: vents, lock: p.lock, nameplate: p.nameplate });
    leaves.push({ pv, i, k });
  }
  const openIdx = Math.floor(n / 2);
  anims.tueren = { label: 'Tür öffnen', value: p.openDemo ? 1 : 0, openWithView: true, set: v => leaves.forEach(({ pv, i, k }) => { pv.rotation.y = i === openIdx && k === 0 ? THREE.MathUtils.degToRad(100) * v : 0; }) };
  // Kleidung im geöffneten Abteil (Darstellung)
  { const xa = fx0 + openIdx * cw, xc = xa + cw / 2; const j = new THREE.Group(); block(j, M.textile('#1F4E8C'), -150, 150, -620, 0, -35, 35, { r: 26 }); block(j, M.textile('#173E70'), -175, -125, -560, -30, -30, 30, { r: 18 }); block(j, M.textile('#173E70'), 125, 175, -560, -30, -30, 30, { r: 18 }); j.position.set(MM(xc), MM(yT - 22 - 300 - 95), 0); j.rotation.y = Math.PI / 2; j.scale.setScalar(Math.min(0.92, cw / 360)); if (tiers === 1) root.add(j); }
  mergeStatic(root);
  root.userData.anims = anims;
  root.userData.dims = { w: W, h: yT, d: D + (p.base === 'sitzbank' ? 330 : 0) };
  root.userData.views = [{ id: 'innen', name: 'Abteil', dir: [0.2, 0.15, 1], zoom: 0.62, open: true }, { id: 'detail', name: 'Verschluss', dir: [0.4, 0.05, 1], zoom: 0.28, dy: MM(y0 + HB * 0.55) - MM(yT) / 2, open: false }];
  return root;
}

function buildLockerDoor(g, { xa, xb, ya, yb, z0, z1, door, style, lock, nameplate }) {
  const w = xb - xa, h = yb - ya, xc = (xa + xb) / 2;
  // Türblatt: ein durchgehendes Blech (abgekantet, 20 mm); Lüftung als durchgehende Lochung im Blech
  block(g, door, xa, xb, ya, yb, z0, z1, { r: 1.5, name: 'Spindtür' });
  const fields = [];
  if (style === 'lochfeld') { const fw = Math.min(160, w - 80), fh = 74; fields.push({ y: yb - 75 - fh, w: fw, h: fh, mat: holes(door) }, { y: ya + 75, w: fw, h: fh, mat: holes(door) }); }
  else if (style === 'schlitze') { const fw = Math.min(110, w - 90), fh = 54; fields.push({ y: yb - 80 - fh, w: fw, h: fh, mat: louvre(door) }, { y: ya + 80, w: fw, h: fh, mat: louvre(door) }); }
  else if (style === 'lochstreifen') fields.push({ y: ya + 160, w: 34, h: h - 360, mat: stripe(door) });
  for (const f of fields) {
    const m = f.mat.clone(); m.color.copy(door.color); m.alphaMap = f.mat.alphaMap; m.userData.tile = f.mat.userData.tile;
    plane(g, perfGeometry(f.w, f.h, m), m, xc, f.y + f.h / 2, z1 + 0.4, [0, 0, 0], 'Lüftungslochung');
    block(g, M.plasticBlack, xc - f.w / 2, xc + f.w / 2, f.y, f.y + f.h, z1 - 0.6, z1 + 0.2, { r: 0 });
    plane(g, perfGeometry(f.w, f.h, m), m, xc, f.y + f.h / 2, z0 - 0.4, [0, Math.PI, 0]);
    block(g, M.plasticBlack, xc - f.w / 2, xc + f.w / 2, f.y, f.y + f.h, z0 - 0.2, z0 + 0.6, { r: 0 });
  }
  // Namensschildhalter (bei Türen mit gelochtem Streifen oben mittig)
  if (style === 'lochstreifen' || nameplate === 'schild') { block(g, M.chrome, xc - 36, xc + 36, yb - 95, yb - 70, z1, z1 + 1.5, { r: 1 }); plane(g, new THREE.PlaneGeometry(MM(64), MM(18)), labelMaterial('name'), xc, yb - 82.5, z1 + 1.6); }
  // Verschluss links (Band rechts)
  const lx = xa + 30, ly = ya + h * 0.5;
  if (lock === 'zylinder') {
    // Zylinderschloss in kleiner verchromter Rosette mit Griffmulde (wie Produktfoto)
    block(g, M.chrome, lx - 15, lx + 15, ly - 18, ly + 18, z1, z1 + 4, { r: 3, name: 'Zylinderschloss' });
    const c = mesh(cyl(10, 5, 20), M.chrome, lx, ly + 2, z1 + 5); c.rotation.x = Math.PI / 2; g.add(c);
    block(g, M.plasticBlack, lx - 1.2, lx + 1.2, ly - 2, ly + 6, z1 + 7.5, z1 + 8, { r: 0.3 });
    block(g, M.plasticBlack, lx - 11, lx + 11, ly - 16, ly - 10, z1 + 3.6, z1 + 4.2, { r: 1 });
  } else if (lock === 'code' || lock === 'rfid') { block(g, M.plasticBlack, lx - 18, lx + 24, ly - 40, ly + 40, z1, z1 + 10, { r: 6 }); block(g, M.plasticMatte, lx - 12, lx + 18, ly - 32, ly + 32, z1 + 10, z1 + 12, { r: 8 }); }
  else {
    // Drehriegel mit Öse für Vorhängeschloss
    block(g, M.chrome, lx - 16, lx + 16, ly - 42, ly + 42, z1, z1 + 3, { r: 3 });
    const knob = mesh(rbox(14, 52, 18, 5), M.chrome, lx, ly, z1 + 12); g.add(knob);
    if (lock === 'sicherheitsdrehriegel') block(g, M.chrome, lx - 5, lx + 5, ly - 34, ly - 22, z1 + 3, z1 + 26, { r: 2 });
  }
}
const louvre = c => perforated(c, { shape: 'louvre', hole: 7, pitch: 18 });
const holes = c => perforated(c, { shape: 'round', hole: 5.5, pitch: 12.5, stagger: true });     // versetzte Rundlochung wie Genius-Spinde
const stripe = c => perforated(c, { shape: 'round', hole: 5, pitch: 9, stagger: true });
