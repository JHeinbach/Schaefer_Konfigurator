/* =====================================================================
   Baukasten „Kastenwerkbank“ – Kasten- und mobile Werkbänke PW/PWi
   Nach den Produktfotos: Arbeitsplatte 40 mm (Buche-Multiplex, mit Stahlkante
   oder Stahlabdeckung, alternativ MDF) mit Aufkantung hinten, darunter ein
   Unterbau aus Abteilen (Türschrank, Schublade über Türschrank, Schubladen-
   block, offenes Fach mit Fachboden), Gestell aus Vierkantrohr auf Stellfüßen
   oder fahrbar auf Lenkrollen.
   Layout (von links nach rechts): T = Tür 540 · ST = Schublade 180 + Tür 360 ·
   O = offenes Fach mit Fachboden · S3 = 3 Schubladen à 180 · S9 = Schubladen 90/180/270
   ---------------------------------------------------------------------
   Inhalt
     1. buildBench(p): Kastenwerkbank aus Parametern
     2. Arbeitsplatte, Unterbau, Schubladen, Rollen
     3. Bewegungen: jede Tür und Schublade einzeln klickbar, mit Klickpunkt
   ===================================================================== */
import { THREE, MM, M, powder, block, plane, mesh, rbox, cyl, woodMaterial, plyEdgeMaterial, labelMaterial, mergeStatic, clickTarget } from '../kit.js';
import { caseBox, box, rng } from './props.js';

export function buildBench(p) {
  const root = new THREE.Group(); root.name = 'Werkbank';
  const W = p.width || 2000, D = p.depth || 700, H = p.height || 840;
  const frame = powder(p.frameColor), front = powder(p.frontColor), body = frame;
  const mobile = !!p.mobile;
  const topT = 40, yTop = H, yU = H - topT;                  // Unterkante Arbeitsplatte
  const UW = Math.min(W - 160, p.unitWidth || W - 160);       // Breite Unterbau
  const cabH = 580, yCab0 = yU - 6 - cabH;                     // Unterbau hängt unter der Platte
  const anims = {};
  /* ---------- Arbeitsplatte ---------- */
  const topKind = p.top || 'multiplex';
  if (topKind === 'mdf') block(root, M.melamine('#B9BCBE'), -W / 2, W / 2, yU, yTop, -D / 2, D / 2, { r: 1.5, name: 'Arbeitsplatte MDF' });
  else {
    const wood = woodMaterial('buche'), edge = plyEdgeMaterial();
    const g = new THREE.BoxGeometry(MM(W), MM(topT), MM(D)); const top = new THREE.Mesh(g, [edge, edge, wood, wood, edge, edge]);
    top.position.set(0, MM(yU + topT / 2), 0); top.castShadow = top.receiveShadow = true; top.name = 'Arbeitsplatte Buche-Multiplex'; top.userData.ownGeometry = true; root.add(top);
    if (topKind === 'stahlkante' || topKind === 'stahlabdeckung') block(root, M.zinc, -W / 2 - 1.5, W / 2 + 1.5, yU - 2, yTop + 1.5, D / 2, D / 2 + 1.5, { r: 0.8, name: 'Stahlkante' });
    if (topKind === 'stahlabdeckung') block(root, M.zinc, -W / 2, W / 2, yTop, yTop + 1.5, -D / 2, D / 2, { r: 0.5, name: 'Stahlabdeckung' });
  }
  // Aufkantung hinten (wie Produktfoto)
  block(root, topKind === 'mdf' ? M.melamine('#B9BCBE') : woodMaterial('buche'), -W / 2, W / 2, yTop, yTop + 40, -D / 2, -D / 2 + 20, { r: 2, name: 'Aufkantung' });
  /* ---------- Gestell ---------- */
  const leg = 50, lx = W / 2 - 40, lz = D / 2 - 45;
  block(root, frame, -W / 2 + 15, W / 2 - 15, yU - 50, yU, D / 2 - 60, D / 2 - 30, { r: 2, name: 'Zarge vorn' });
  block(root, frame, -W / 2 + 15, W / 2 - 15, yU - 50, yU, -D / 2 + 30, -D / 2 + 60, { r: 2, name: 'Zarge hinten' });
  if (!mobile) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        block(root, frame, sx * lx - leg / 2, sx * lx + leg / 2, 30, yU, sz * lz - leg / 2, sz * lz + leg / 2, { r: 3, name: 'Bein' });
        root.add(mesh(cyl(18, 22, 16), M.plasticBlack, sx * lx, 15, sz * lz)); root.add(mesh(cyl(26, 8, 18), M.plasticBlack, sx * lx, 4, sz * lz));
      }
      block(root, frame, sx * lx - leg / 2 + 5, sx * lx + leg / 2 - 5, 150, 190, -lz, lz, { r: 2, name: 'Querstrebe unten' });
      block(root, frame, sx * lx - leg / 2 + 5, sx * lx + leg / 2 - 5, yU - 50, yU, -lz, lz, { r: 2 });
    }
  } else {
    // fahrbar: Eckpfosten bis zur Rollenplatte, Lenkrollen Ø 125 mm, vorn mit Feststeller
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (UW / 2 + 25), z = sz * lz;
      block(root, frame, x - 25, x + 25, 170, yU, z - 25, z + 25, { r: 3, name: 'Pfosten' });
      block(root, M.zinc, x - 32, x + 32, 162, 170, z - 32, z + 32, { r: 2 });
      block(root, M.zinc, x - 15, x + 15, 75, 162, z - 20, z + 20, { r: 3 });
      const w = mesh(cyl(62, 36, 28), M.rubber, x, 64, z + 10); w.rotation.z = Math.PI / 2; root.add(w);
      const hub = mesh(cyl(28, 40, 20), M.plasticGrey, x, 64, z + 10); hub.rotation.z = Math.PI / 2; root.add(hub);
      if (sz > 0) { const br = mesh(rbox(44, 8, 48, 2), M.plasticBlack, x, 120, z + 60); br.rotation.x = -0.35; br.name = 'Feststeller'; root.add(br); }
    }
    for (const sz of [-1, 1]) block(root, frame, -UW / 2 - 25, UW / 2 + 25, 170, 210, sz * lz - 20, sz * lz + 20, { r: 2, name: 'Rahmen unten' });
  }
  /* ---------- Unterbau (Schrankkorpus) ---------- */
  const yc0 = mobile ? 215 : yCab0, yc1 = yU - 6, zF = D / 2 - 40, zB = -D / 2 + 50, t = 1.5;
  block(root, body, -UW / 2, UW / 2, yc0, yc0 + t, zB, zF, { r: 0 }); block(root, body, -UW / 2, UW / 2, yc1 - t, yc1, zB, zF, { r: 0 });
  block(root, body, -UW / 2, -UW / 2 + t, yc0, yc1, zB, zF, { r: 0.6 }); block(root, body, UW / 2 - t, UW / 2, yc0, yc1, zB, zF, { r: 0.6 });
  block(root, body, -UW / 2, UW / 2, yc0, yc1, zB, zB + t, { r: 0 });
  const layout = String(p.layout || 'T,T,T').split(',').map(s => s.trim()).filter(Boolean);
  const cw = UW / layout.length, hTot = yc1 - yc0 - 2 * t;
  const moving = [];
  const r = rng(Math.round(W + UW));
  layout.forEach((kind, i) => {
    const x0 = -UW / 2 + i * cw, x1 = x0 + cw, xa = x0 + 3, xb = x1 - 3, xc = (x0 + x1) / 2;
    if (i > 0) block(root, body, x0 - 1, x0 + 1, yc0, yc1, zB, zF, { r: 0, name: 'Trennwand' });
    const door = (ya, yb, nm) => {
      const pv = new THREE.Group(); pv.position.set(MM(xa), 0, MM(zF + 18)); pv.userData.dynamic = true; pv.name = nm; root.add(pv);
      const g = new THREE.Group(); g.position.set(MM(-xa), 0, MM(-(zF + 18))); pv.add(g);
      block(g, front, xa, xb, ya, yb, zF, zF + 18, { r: 1.5, name: 'Tür' });
      block(g, M.alu, xc - 60, xc + 60, yb - 52, yb - 40, zF + 30, zF + 40, { r: 4, name: 'Bügelgriff' });
      for (const s of [-1, 1]) block(g, M.alu, xc + s * 52 - 5, xc + s * 52 + 5, yb - 51, yb - 41, zF + 18, zF + 32, { r: 2 });
      const c = mesh(cyl(8, 6, 16), M.chrome, xb - 30, yb - 46, zF + 21); c.rotation.x = Math.PI / 2; g.add(c);
      block(root, body, x0 + 4, x1 - 4, (ya + yb) / 2 - 1, (ya + yb) / 2 + 1, zB + 4, zF - 4, { r: 0, name: 'Fachboden' });
      if (p.exampleContents && (yb - ya) > 300) { const cb = caseBox(Math.min(395, cw - 60), Math.min(160, (yb - ya) / 2 - 30), 280, ['#2B6CB0', '#E3E5E2', '#2B2D30'][Math.floor(r() * 3)]); cb.position.set(MM(xc), MM(ya + 6), MM(-40)); root.add(cb); }
      moving.push({ kind: 'door', pv, g, box: [xa, xb, ya, yb, zF, zF + 40], at: [xa + (xb - xa) * 0.7, (ya + yb) / 2, zF + 21] });
    };
    const drawer = (ya, yb) => {
      const g = new THREE.Group(); g.name = 'Schublade'; g.userData.dynamic = true; root.add(g);
      block(g, front, xa, xb, ya + 1.5, yb - 1.5, zF, zF + 18, { r: 1.2, name: 'Schubladenfront' });
      block(g, M.alu, xa + 6, xb - 6, yb - 26, yb - 4, zF + 18, zF + 32, { r: 5, name: 'Griffleiste' });
      block(g, body, xa + 10, xb - 10, ya + 6, ya + 8, zB + 20, zF, { r: 0 });
      moving.push({ kind: 'drawer', g, box: [xa, xb, ya + 1.5, yb - 1.5, zF, zF + 32], at: [xc, (ya + yb - 26) / 2, zF + 21] });
    };
    if (kind === 'T') door(yc0 + 4, yc1 - 4, 'Türschrank');
    else if (kind === 'ST') { const yd = yc1 - hTot / 3; drawer(yd, yc1 - 3); door(yc0 + 4, yd - 3, 'Türschrank'); }
    else if (kind === 'S3') { const hh = hTot / 3; for (let k = 0; k < 3; k++) drawer(yc1 - 3 - (k + 1) * hh, yc1 - 3 - k * hh); }
    else if (kind === 'S9') { let y = yc1 - 3; for (const f of [1, 2, 3]) { const hh = hTot * f / 6; drawer(y - hh, y); y -= hh; } }
    else if (kind === 'O') {
      block(root, body, x0 + 4, x1 - 4, (yc0 + yc1) / 2 - 1, (yc0 + yc1) / 2 + 1, zB + 4, zF - 4, { r: 0, name: 'Fachboden' });
      if (p.exampleContents) { const b = box(Math.min(320, cw - 60), Math.min(200, hTot / 2 - 30), 300); b.position.set(MM(xc), MM((yc0 + yc1) / 2 + 2), MM(-20)); root.add(b); }
    }
  });
  // Rahmen um die Fronten
  block(root, body, -UW / 2, UW / 2, yc1 - 3, yc1, zF, zF + 2, { r: 0 }); block(root, body, -UW / 2, UW / 2, yc0, yc0 + 3, zF, zF + 2, { r: 0 });
  plane(root, new THREE.PlaneGeometry(MM(58), MM(11)), labelMaterial('plate', { text: 'SCHÄFER' }), -UW / 2 + 40, yc0 + 12, zF + 2.6);
  /* Jede Tür und Schublade einzeln: Klick auf das Teil oder seinen Punkt öffnet bzw. schließt es.
     Die Ansicht „Unterbau geöffnet“ öffnet die mittlere Tür und die oberste Schublade. */
  const doors = moving.filter(m => m.kind === 'door'), drawers = moving.filter(m => m.kind === 'drawer'), hotspots = [];
  doors.forEach((m, k) => {
    const id = 'tuer' + (k + 1), label = doors.length > 1 ? `Tür ${k + 1}` : 'Tür';
    hotspots.push(clickTarget(m.g, id, label, ...m.box, m.at));
    anims[id] = { label, group: 'tueren', groupLabel: 'Türen', value: 0, openWithView: k === Math.floor((doors.length - 1) / 2), set: v => { m.pv.rotation.y = -THREE.MathUtils.degToRad(105) * v; } };
  });
  drawers.forEach((m, k) => {
    const id = 'schublade' + (k + 1), label = drawers.length > 1 ? `Schublade ${k + 1}` : 'Schublade';
    hotspots.push(clickTarget(m.g, id, label, ...m.box, m.at));
    anims[id] = { label, group: 'schubladen', groupLabel: 'Schubladen', value: 0, openWithView: k === 0, set: v => { m.g.position.z = MM((D - 160) * 0.7 * v); } };
  });
  mergeStatic(root);
  root.userData.anims = anims;
  root.userData.hotspots = hotspots;
  root.userData.dims = { w: W, h: H + 40, d: D };
  root.userData.views = [
    { id: 'innen', name: 'Unterbau geöffnet', dir: [0.3, 0.35, 1], zoom: 0.9, open: true },
    { id: 'detail', name: 'Arbeitsplatte', dir: [0.5, 0.8, 1], zoom: 0.5, dy: MM(H) * 0.4, open: false },
  ];
  return root;
}
