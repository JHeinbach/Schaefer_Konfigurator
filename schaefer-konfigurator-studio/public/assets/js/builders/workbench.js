/* =====================================================================
   Baukasten „Arbeitstisch“ (AST31 / AST31-EL)
   Maße nach Typenkatalog/Produktinformation AST31 (Stand 07/2025):
   Tiefe 800, Breiten 750/1.500/2.000, manuell 800–1.030 mm (Rohr-in-Rohr, 500 kg),
   elektrisch 725–1.150 mm (T-Fuß, Spindelhub, 400 kg), Melamin 25 mm / Multiplex 30 mm,
   Aufbausäulen 1.035 / 1.615 mm (RAL 7016), Lochwand 380 mm hoch, Lochraster 38 × 10 mm.
   ---------------------------------------------------------------------
   Inhalt
     1. buildWorkbench(p, detail): Gestell, Platte, Aufbauten, Unterbau, Zubehör
     2. Höhenverstellung als Bewegung (fest/bewegt getrennt); Schubladen einzeln klickbar, mit Klickpunkt
   ===================================================================== */
import { THREE, MM, M, powder, perforated, perfGeometry, block, plane, mesh, rbox, cyl, woodMaterial, plyEdgeMaterial, mergeStatic, extrude, clickTarget } from '../kit.js';
import { bin, box, tool, rng, caseBox } from './props.js';
import { ast31HeightRange } from '/shared/ast31-model.js';

export function buildWorkbench(p, detailed = null) {
  const root = new THREE.Group(); root.name = 'Arbeitstisch';
  const W = p.width, D = p.depth || 800;
  const el = p.frame === 'elektrisch';
  const range = ast31HeightRange(p.frame, p.top);
  const h0 = range[0];                                    // Bauhöhe des Modells (unterste Stellung)
  const topT = p.top === 'multiplex' ? 30 : 25;
  const fc = powder(el ? '9006' : p.frameColor);
  const anth = powder('7016');
  const upper = new THREE.Group(); upper.name = 'Höhenverstellbarer Aufbau'; upper.userData.dynamic = true; root.add(upper);
  const yTop = h0;                                        // Plattenoberkante in unterster Stellung (Gruppe wird verschoben)
  const legX = W / 2 - 45, legZ = D / 2 - 55;

  const anims = {}, hotspots = [];
  const yF = yTop - topT;
  if (detailed) root.add(detailed.group);
  if (!detailed) {
  /* ---------- Arbeitsplatte ---------- */
  if (p.top === 'multiplex') {
    const wood = woodMaterial('buche'), edge = plyEdgeMaterial();
    const g = new THREE.BoxGeometry(MM(W), MM(topT), MM(D)); g.userData.own = true;
    // UV der Kanten: Furnierlagen über die Plattendicke
    const uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; if (f === 2 || f === 3) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 0.9); else uv.setXY(i, uv.getX(i) * (f < 2 ? D : W) / 300, uv.getY(i)); }
    const top = new THREE.Mesh(g, [edge, edge, wood, wood, edge, edge]); top.position.set(0, MM(yTop - topT / 2), 0); top.castShadow = top.receiveShadow = true; top.name = 'Arbeitsplatte Multiplex'; top.userData.keep = true; top.userData.ownGeometry = true;
    upper.add(top);
  } else {
    const col = p.top === 'melamin-weiss' ? '#ECEDEA' : '#D9DBD8';
    block(upper, M.melamine(col), -W / 2 + 2, W / 2 - 2, yTop - topT, yTop, -D / 2 + 2, D / 2 - 2, { r: 1, name: 'Arbeitsplatte Melamin' });
    // 2-mm-ABS-Kante
    block(upper, M.plastic('#C9CBC8'), -W / 2, W / 2, yTop - topT, yTop, D / 2 - 2, D / 2, { r: 1 });
    block(upper, M.plastic('#C9CBC8'), -W / 2, W / 2, yTop - topT, yTop, -D / 2, -D / 2 + 2, { r: 1 });
    block(upper, M.plastic('#C9CBC8'), -W / 2, -W / 2 + 2, yTop - topT, yTop, -D / 2, D / 2, { r: 1 }); block(upper, M.plastic('#C9CBC8'), W / 2 - 2, W / 2, yTop - topT, yTop, -D / 2, D / 2, { r: 1 });
  }
  /* ---------- Zarge (Rahmen unter der Platte) ---------- */
  block(upper, fc, -W / 2 + 25, W / 2 - 25, yF - 60, yF, D / 2 - 75, D / 2 - 45, { r: 3, name: 'Zarge vorne' });
  for (const sx of [-1, 1]) block(upper, fc, sx * legX - 30, sx * legX + 30, yF - 60, yF, -D / 2 + 30, D / 2 - 30, { r: 3, name: 'Zarge seitlich' });
  // rückseitige Multifunktionsblende (gelocht, serienmäßig)
  const lochFc = perforated(el ? '9006' : p.frameColor, { shape: 'square', hole: 10, pitch: 38 });
  plane(upper, perfGeometry(W - 120, 150, lochFc), lochFc, 0, yF - 85, -D / 2 + 48, [0, 0, 0], 'Multifunktionsblende hinten');
  block(upper, fc, -W / 2 + 60, W / 2 - 60, yF - 12, yF, -D / 2 + 44, -D / 2 + 52, { r: 1 });
  block(upper, fc, -W / 2 + 60, W / 2 - 60, yF - 160, yF - 148, -D / 2 + 44, -D / 2 + 52, { r: 1 });

  /* ---------- Gestell ---------- */
  if (!el) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      // Außenrohr 60 × 40 am Aufbau, Innenrohr 50 × 30 (anthrazit) am Boden – Rohr-in-Rohr
      block(upper, fc, sx * legX - 30, sx * legX + 30, yF - 540, yF - 30, sz * legZ - 20, sz * legZ + 20, { r: 4, name: 'Bein (Außenrohr)' });
      block(root, anth, sx * legX - 25, sx * legX + 25, 22, yF - 300 - (range[1] - range[0]) * 0, sz * legZ - 15, sz * legZ + 15, { r: 3, name: 'Bein (Innenrohr)' });
      root.add(mesh(cyl(22, 14, 18), M.plasticBlack, sx * legX, 15, sz * legZ));
      root.add(mesh(cyl(26, 8, 18), M.rubber, sx * legX, 4, sz * legZ));
      // Rastbolzen
      const pin = mesh(cyl(5, 12, 10), M.chrome, sx * legX, yF - 520, sz * legZ + sz * 22); pin.rotation.x = Math.PI / 2; upper.add(pin);
    }
    // Ablageboden (nur manuelles Gestell)
    if (p.bottomShelf && p.bottomShelf !== 'none') {
      for (const sz of [-1, 1]) block(root, anth, -legX, legX, 160, 190, sz * legZ - 12, sz * legZ + 12, { r: 2 });
      const mat = p.bottomShelf === 'multiplex' ? woodMaterial('buche') : M.melamine('#D9DBD8');
      block(root, mat, -legX + 26, legX - 26, 190, 215, -legZ + 15, legZ - 15, { r: 1.5, name: 'Ablageboden' });
    }
  } else {
    // T-Fuß-Gestell (Aluminium) mit Säulen und Traverse
    const alu = powder('9006');
    // Hubsäulen wie Produktfoto: zweistufige Aluminium-Strangprofile (je zwei Kammern mit Nut), schlanker T-Fuß, Konsole mit Schrägstreben
    const groove = M.plasticMatte;
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - 90);
      block(root, alu, x - 32, x + 32, 14, 54, -D / 2 + 40, D / 2 - 40, { r: 12, name: 'T-Fuß' });
      for (const sz of [-1, 1]) { root.add(mesh(cyl(16, 14, 16), M.plasticBlack, x, 7, sz * (D / 2 - 70))); }
      for (const dz of [-1, 1]) {
        block(root, alu, x - 36, x + 36, 54, 640, dz * 35 - 30, dz * 35 + 30, { r: 4, name: 'Hubsäule (unten)' });
        block(root, groove, x - 2, x + 2, 70, 630, dz * 35 + dz * 30 - 0.4, dz * 35 + dz * 30 + 0.4, { r: 0 });
        block(upper, alu, x - 30, x + 30, 220, yF - 28, dz * 33 - 24, dz * 33 + 24, { r: 3, name: 'Hubsäule (oben)' });
      }
      block(upper, alu, x - 34, x + 34, yF - 34, yF, -D / 2 + 30, D / 2 - 30, { r: 4, name: 'Konsole' });
      for (const sz of [-1, 1]) { const st = mesh(rbox(26, 260, 22, 3), alu, x, yF - 120, sz * (D / 2 - 170)); st.rotation.x = sz * 0.85; upper.add(st); }
    }
    block(upper, alu, -(W / 2 - 90), W / 2 - 90, yF - 120, yF - 70, -25, 25, { r: 4, name: 'Traverse' });
    // gelochte Knieraumblende zwischen den Säulen (wie Produktfoto)
    plane(root, perfGeometry(W - 280, 160, lochFc), lochFc, 0, 380, -36, [0, 0, 0], 'Knieraumblende');
    block(root, alu, -(W / 2 - 140), W / 2 - 140, 296, 302, -40, -32, { r: 1 }); block(root, alu, -(W / 2 - 140), W / 2 - 140, 458, 464, -40, -32, { r: 1 });
    // Bedienteil
    block(upper, M.plasticBlack, -W / 2 + 150, -W / 2 + 260, yF - 34, yF - 8, D / 2 - 70, D / 2 - 30, { r: 6, name: 'Handschalter' });
    for (let i = 0; i < 3; i++) block(upper, M.plasticGrey, -W / 2 + 165 + i * 30, -W / 2 + 185 + i * 30, yF - 36, yF - 34, D / 2 - 62, D / 2 - 40, { r: 2 });
  }
  } // Native detail model replaces only the base; all selected equipment stays configurable.
  /* ---------- Seitenblenden (gelocht) ---------- */
  if (!el && p.sidePanels && p.sidePanels !== 'none') {
    const sm = perforated(p.sidePanelColor, { shape: 'square', hole: 10, pitch: 38 });
    for (const sx of (p.sidePanels === 'both' ? [-1, 1] : p.sidePanels === 'left' ? [-1] : [1])) {
      plane(upper, perfGeometry(2 * legZ - 60, 420, sm), sm, sx * (legX + 31), yF - 300, 0, [0, Math.PI / 2, 0], 'Seitenblende');
      block(upper, powder(p.sidePanelColor), sx * (legX + 29) - 1.5, sx * (legX + 29) + 1.5, yF - 92, yF - 82, -legZ + 20, legZ - 20, { r: 0.5 });
      block(upper, powder(p.sidePanelColor), sx * (legX + 29) - 1.5, sx * (legX + 29) + 1.5, yF - 518, yF - 508, -legZ + 20, legZ - 20, { r: 0.5 });
    }
  }
  /* ---------- Schubladenblock (unter der Platte, 2 Schübe H100) ---------- */
  const drawers = [];
  if (p.drawerUnit && p.drawerUnit !== 'none') {
    const sides = p.drawerUnit === 'both' ? [-1, 1] : p.drawerUnit === 'left' ? [-1] : [1];
    for (const sx of sides) {
      const bw = 480, bd = 640, bh = 245;
      const x = sx * (W / 2 - 60 - bw / 2 - (el ? 60 : 0));
      const z = D / 2 - 40 - bd / 2;
      // Offener Blechkorpus statt eines massiven Blocks: Auszüge bleiben innen sichtbar.
      for (const edge of [-1,1]) block(upper, fc, x + edge * bw / 2 - 1, x + edge * bw / 2 + 1, yF - 60 - bh, yF - 60, z - bd / 2, z + bd / 2, { r: 0, name: 'Schubladenblock-Seite' });
      for (const yy of [yF - 60 - bh,yF - 62]) block(upper,fc,x-bw/2,x+bw/2,yy,yy+2,z-bd/2,z+bd/2,{r:0,name:'Schubladenblock-Boden/Deckel'});
      block(upper,fc,x-bw/2,x+bw/2,yF-60-bh,yF-60,z-bd/2,z-bd/2+2,{r:0,name:'Schubladenblock-Rueckwand'});
      for (let i = 0; i < 2; i++) {
        const g = new THREE.Group(); g.userData.dynamic = true; g.name = 'Schublade'; upper.add(g);
        const y1 = yF - 70 - i * 115, y0 = y1 - 108;
        block(g, powder(p.drawerColor), x - bw / 2 + 8, x + bw / 2 - 8, y0, y1, z + bd / 2, z + bd / 2 + 16, { r: 2, name: 'Schubladenfront' });
        block(g, M.alu, x - bw / 2 + 40, x + bw / 2 - 40, y1 - 26, y1 - 12, z + bd / 2 + 16, z + bd / 2 + 30, { r: 5, name: 'Griffleiste' });
        block(g, M.zinc, x - bw / 2 + 14, x + bw / 2 - 14, y0 + 4, y0 + 6, z - bd / 2 + 20, z + bd / 2, { r: 0 });
        for (const edge of [-1,1]) {
          const xx=x+edge*(bw/2-15);
          block(g,M.zinc,xx-1,xx+1,y0+6,y1-12,z-bd/2+20,z+bd/2,{r:0,name:'Schubladen-Seite'});
          block(upper,M.zinc,xx-5,xx-2,y0+20,y0+38,z-bd/2+24,z+bd/2-20,{r:1,name:'Fuehrungsschiene'});
          block(g,M.zinc,xx-2,xx,y0+23,y0+35,z-bd/2+24,z+bd/2-20,{r:1,name:'Auszugsschiene'});
        }
        block(g,M.zinc,x-bw/2+14,x+bw/2-14,y0+6,y1-12,z-bd/2+20,z-bd/2+22,{r:0,name:'Schubladen-Rueckwand'});
        if (p.bins) for (let k = 0; k < 4; k++) { const b = bin(100, 55, 150, i ? 'rot' : 'blau'); b.position.set(MM(x - bw / 2 + 70 + k * 110), MM(y0 + 6), MM(z + 120)); g.add(b); }
        // jede Schublade einzeln: Klick auf die Front oder den Punkt öffnet sie (folgt der Höhenverstellung)
        const id = 'schublade' + (drawers.length + 1), label = `Schublade ${sides.length > 1 ? (sx < 0 ? 'links ' : 'rechts ') : ''}${i ? 'unten' : 'oben'}`;
        hotspots.push(clickTarget(g, id, label, x - bw / 2 + 8, x + bw / 2 - 8, y0, y1, z + bd / 2, z + bd / 2 + 30, [x, (y0 + y1 - 26) / 2, z + bd / 2 + 19]));
        anims[id] = { label, group: 'schubladen', groupLabel: 'Schubladen', value: 0, openWithView: !drawers.length, set: v => { g.position.z = MM(420 * v); } };
        drawers.push({ g, i });
      }
      // Zylinderschloss
      const c = mesh(cyl(9, 6, 18), M.chrome, x + bw / 2 - 40, yF - 72, z + bd / 2 + 18); c.rotation.x = Math.PI / 2; upper.add(c);
    }
  }

  /* ---------- Aufbauportal ---------- */
  const portal = p.portal === '1000' || p.portal === '1600';
  let colTop = 0;
  if (portal) {
    const L = p.portal === '1600' ? 1615 : 1035;
    const colZ = -D / 2 - 22, colX = W / 2 - 22;
    const yC0 = yTop - 120; colTop = yC0 + L;
    const slot = perforated('7016', { shape: 'vslot', hole: 10, pitch: 25 });
    for (const sx of [-1, 1]) {
      block(upper, anth, sx * colX - 22, sx * colX + 22, yC0, colTop, colZ - 15, colZ + 15, { r: 3, name: 'Aufbausäule' });
      plane(upper, perfGeometry(10, L - 80, slot), slot, sx * colX, yC0 + L / 2, colZ + 15.4, [0, 0, 0]);
      // Verbinder zur Zarge
      block(upper, anth, sx * colX - 20, sx * colX + 20, yF - 58, yF - 4, colZ + 15, -D / 2 + 40, { r: 2 });
      block(upper, M.plasticBlack, sx * colX - 23, sx * colX + 23, colTop - 6, colTop + 4, colZ - 16, colZ + 16, { r: 3 });
    }
    // Querstrebe oben
    block(upper, anth, -colX + 20, colX - 20, colTop - 40, colTop - 10, colZ - 12, colZ + 12, { r: 3, name: 'Querstrebe' });
    if (p.portal === '1600') {
      // Ausleger nach vorne (für Leuchte und Laufschienen)
      for (const sx of [-1, 1]) {
        const arm = new THREE.Group(); arm.position.set(MM(sx * colX), MM(colTop - 25), MM(colZ)); upper.add(arm);
        const a = mesh(rbox(40, 40, 520, 4), anth, 0, 0, 260); arm.add(a); a.rotation.x = -0.06;
        arm.add(mesh(rbox(44, 46, 46, 5), anth, 0, -10, 0));
      }
    }
    // Lochwände (380 mm hoch, gestapelt)
    const pc = p.panelColor || p.frameColor;
    const pm = perforated(pc, { shape: 'square', hole: 10, pitch: 38 });
    const nP = Math.max(0, Math.min(p.portal === '1600' ? 3 : 2, p.perfPanels | 0));
    const panels = [];
    for (let i = 0; i < nP; i++) {
      const y0 = yTop + 30 + i * 384, y1 = y0 + 380;
      block(upper, powder(pc), -colX + 22, colX - 22, y0, y0 + 14, colZ - 2, colZ + 2, { r: 1 }); block(upper, powder(pc), -colX + 22, colX - 22, y1 - 14, y1, colZ - 2, colZ + 2, { r: 1 });
      plane(upper, perfGeometry(2 * colX - 44, 380 - 28, pm), pm, 0, (y0 + y1) / 2, colZ, [0, 0, 0], 'Lochwand');
      // runde Kabeldurchführung wie im Katalog
      const grom = mesh(cyl(22, 6, 24), M.plasticBlack, W * 0.18, y0 + 190, colZ + 3); grom.rotation.x = Math.PI / 2; upper.add(grom);
      panels.push({ y0, y1 });
    }
    // Werkzeug an der Lochwand
    if (p.tools && panels.length) {
      const r = rng(W + nP);
      const kinds = ['schraubendreher', 'schraubendreher', 'schraubendreher', 'zange', 'zange', 'schluessel', 'hammer', 'bohrer'];
      const pnl = panels[panels.length - 1]; let x = -colX + 120;
      while (x < colX - 120) { const k = kinds[Math.floor(r() * kinds.length)]; const t = tool(k, r); t.position.set(MM(x), MM(pnl.y1 - 60), MM(colZ + 14)); upper.add(t); x += k === 'hammer' || k === 'bohrer' ? 150 : 60 + r() * 30; }
    }
    // Verstellböden (Tiefe 400, leicht geneigt)
    const nS = Math.max(0, Math.min(4, p.shelves | 0));
    const free0 = panels.length ? panels[panels.length - 1].y1 + 60 : yTop + 330, free1 = colTop - (p.portal === '1600' ? 200 : 60);
    const shelfYs = [];
    if (nS) {
      const span = Math.max(0, free1 - free0);
      if (span > nS * 250) for (let i = 0; i < nS; i++) shelfYs.push(free0 + span * (i + 0.15) / nS);
      else for (let i = 0; i < nS; i++) shelfYs.push(free1 - i * 300);
    }
    shelfYs.forEach((y, i) => {
      const g = new THREE.Group(); g.position.set(0, MM(y), MM(colZ + 20)); g.rotation.x = 0.13; upper.add(g);
      const sm = powder(pc);
      block(g, sm, -colX + 30, colX - 30, 0, 2, 0, 400, { r: 0, name: 'Verstellboden' });
      block(g, sm, -colX + 30, colX - 30, 0, 45, 398, 400, { r: 0.5 });
      block(g, sm, -colX + 30, colX - 30, -30, 2, 0, 2, { r: 0.5 });
      for (const sx of [-1, 1]) { const br = extrude(s => { s.moveTo(0, 0); s.lineTo(380, 0); s.lineTo(380, 40); s.lineTo(60, 130); s.lineTo(0, 130); s.lineTo(0, 0); }, 3); const bm = new THREE.Mesh(br, M.zinc); bm.rotation.y = -Math.PI / 2; bm.position.set(MM(sx * (colX - 28) + (sx < 0 ? 3 : 0)), MM(-128), 0); bm.castShadow = true; g.add(bm); }
      if (p.bins) { const r = rng(i + 3); let x = -colX + 60; while (x < colX - 160) { const b = bin(105, 75, 165, r() > 0.75 ? 'rot' : 'blau'); b.position.set(MM(x + 52), MM(2), MM(200)); g.add(b); x += 110 + (r() > 0.85 ? 140 : 0); } }
      else if (p.tools && i === nS - 1) { const b = box(380, 160, 280); b.position.set(MM(colX * 0.4), MM(2), MM(200)); g.add(b); }
    });
    // Laufschienen (nur hoher Aufbau)
    if (p.portal === '1600') {
      const nR = Math.max(0, Math.min(2, p.rails | 0));
      for (let i = 0; i < nR; i++) { const z = colZ + 220 + i * 230; block(upper, anth, -colX - 10, colX + 10, colTop - 55, colTop - 25, z - 15, z + 15, { r: 2, name: 'Laufschiene' }); const tr = mesh(rbox(30, 20, 40, 3), M.plasticBlack, -colX * 0.3 + i * 200, colTop - 70, z); upper.add(tr); const cable = mesh(cyl(1.5, 220, 6), M.plasticBlack, -colX * 0.3 + i * 200, colTop - 190, z); upper.add(cable); }
      if (p.light) {
        const z = colZ + 380, y = colTop - 140;
        for (const sx of [-1, 1]) upper.add(mesh(cyl(1.2, 110, 6), M.steel, sx * (colX - 200), y + 60, z));
        block(upper, anth, -colX + 120, colX - 120, y - 10, y + 22, z - 45, z + 45, { r: 6, name: 'LED-Leuchte' });
        block(upper, M.ledWhite, -colX + 135, colX - 135, y - 12, y - 9, z - 35, z + 35, { r: 2 });
      }
    }
    // Energieleiste (weiß, auf der Platte vor der Lochwand)
    if (p.energy) {
      const y0 = yTop, z = colZ + 45;
      block(upper, M.plasticWhite, -colX + 30, colX - 30, y0, y0 + 62, z - 30, z + 30, { r: 4, name: 'Energieleiste' });
      const sock = (x) => { block(upper, M.plastic('#E6E7E4'), x - 32, x + 32, y0 + 8, y0 + 56, z + 30, z + 32, { r: 3 }); for (const s of [-1, 1]) { const pin = mesh(cyl(2.4, 4, 8), M.plasticBlack, x + s * 9, y0 + 32, z + 33); pin.rotation.x = Math.PI / 2; upper.add(pin); } };
      sock(-colX * 0.45); sock(colX * 0.45);
      block(upper, M.plastic('#E6E7E4'), -18, 18, y0 + 14, y0 + 50, z + 30, z + 34, { r: 2 });
    }
    // Halter an den Säulen
    const colFront = colZ + 16;
    if (p.monitor && p.monitor !== 'none') {
      const x = colX, y = yTop + 330;
      const arm = new THREE.Group(); upper.add(arm);
      block(arm, M.plasticBlack, x - 30, x + 30, y - 40, y + 40, colFront, colFront + 30, { r: 4 });
      block(arm, M.alu, x - 20, x + 20, y - 15, y + 15, colFront + 30, colFront + 300, { r: 6, name: 'Monitorarm' });
      block(arm, M.plasticBlack, x - 90, x + 90, y - 60, y + 60, colFront + 300, colFront + 320, { r: 8 });
      if (p.tools) {
      block(arm, M.plasticBlack, x - 290, x + 290, y + 20 - 170, y + 20 + 170, colFront + 320, colFront + 345, { r: 6, name: 'Monitor' });
      block(arm, M.screen, x - 280, x + 280, y + 20 - 160, y + 20 + 160, colFront + 345, colFront + 346, { r: 0 });
      }
      if (p.monitor === 'monitor-tastatur') { block(arm, M.plasticBlack, x - 260, x + 120, y - 250, y - 238, colFront + 300, colFront + 520, { r: 4, name: 'Tastaturablage' }); if (p.tools) block(arm, M.plastic('#2B2D30'), x - 230, x + 90, y - 238, y - 222, colFront + 360, colFront + 500, { r: 4 }); }
    }
    if (p.tablet) { const x = -colX, y = yTop + 560; block(upper, M.plasticBlack, x + 14, x + 34, y - 20, y + 20, colFront, colFront + 120, { r: 4 }); const tb = new THREE.Group(); block(tb, M.plasticBlack, -120, 120, -85, 85, 0, 9, { r: 8, name: 'Tablethalter' }); if (p.tools) block(tb, M.screen, -112, 112, -77, 77, 9, 9.5, { r: 0 }); tb.position.set(MM(x + 60), MM(y), MM(colFront + 120)); tb.rotation.y = 0.5; upper.add(tb); }
    if (p.phone) { const x = -colX, y = yTop + 380; block(upper, M.plasticBlack, x + 14, x + 30, y - 15, y + 15, colFront, colFront + 80, { r: 3 }); const ph = new THREE.Group(); block(ph, M.plasticBlack, -38, 38, -78, 78, 0, 8, { r: 8, name: 'Smartphonehalter' }); if (p.tools) block(ph, M.screen, -34, 34, -74, 74, 8, 8.5, { r: 0 }); ph.position.set(MM(x + 50), MM(y), MM(colFront + 80)); ph.rotation.y = 0.5; upper.add(ph); }
    if (p.cup && p.cup !== 'none') {
      const x = -colX - 40, y = yTop + 200;
      const wallMaterial = M.plasticBlack.clone(); wallMaterial.side = THREE.DoubleSide; wallMaterial.userData.ownMaterial = true;
      const wall = new THREE.CylinderGeometry(MM(45), MM(45), MM(110), 28, 1, true);
      const holder = mesh(wall, wallMaterial, x, y, colFront + 50); holder.name = 'Getränkehalter'; holder.userData.keep = true; holder.userData.ownGeometry = true; holder.userData.ownMaterial = true; upper.add(holder);
      if (p.cup !== 'offen') upper.add(mesh(cyl(45, 3, 28), M.plasticBlack, x, y - 54, colFront + 50));
      if (p.tools) upper.add(mesh(cyl(41, 104, 28), M.plastic('#F2F2EE'), x, y + 6, colFront + 50));
    }
  }
  // Kleinigkeiten auf der Platte
  if (p.tools) { const r = rng(W); const c = caseBox(300, 110, 220, '#2B6CB0'); c.position.set(MM(-W / 2 + 260), MM(yTop), MM(D / 2 - 220)); c.rotation.y = 0.3; upper.add(c); if (W > 1000) { const t = tool('zange', r); t.rotation.set(-Math.PI / 2, 0, 0.6); t.position.set(MM(120), MM(yTop + 6), MM(80)); upper.add(t); } }

  /* ---------- Rollwagen ---------- */
  if (p.cart) {
    const cg = new THREE.Group(); cg.name = 'Rollwagen AST31'; cg.position.set(MM(W / 2 + 520), 0, MM(D / 2 - 330)); root.add(cg);
    const cw = 800, cd = 450, ch = 920; const alu = powder('9006');
    const sp = perforated('9006', { shape: 'square', hole: 10, pitch: 38 });
    for (const sx of [-1, 1]) {
      plane(cg, perfGeometry(cd - 40, ch - 160, sp), sp, sx * (cw / 2 - 2), 120 + (ch - 160) / 2, 0, [0, Math.PI / 2, 0]);
      for (const sz of [-1, 1]) block(cg, alu, sx * (cw / 2) - 15, sx * (cw / 2) + 15, 100, ch, sz * (cd / 2 - 15) - 15, sz * (cd / 2 - 15) + 15, { r: 3 });
      for (const sz of [-1, 1]) { { const wh = mesh(cyl(50, 32, 20), M.rubber, sx * (cw / 2 - 30), 50, sz * (cd / 2 - 40)); wh.rotation.z = Math.PI / 2; cg.add(wh); } block(cg, M.steel, sx * (cw / 2 - 30) - 22, sx * (cw / 2 - 30) + 22, 80, 100, sz * (cd / 2 - 40) - 22, sz * (cd / 2 - 40) + 22, { r: 1 }); }
    }
    for (const y of [140, 520, ch - 30]) { block(cg, anth, -cw / 2 + 18, cw / 2 - 18, y, y + 3, -cd / 2 + 15, cd / 2 - 15, { r: 0 }); block(cg, anth, -cw / 2 + 18, cw / 2 - 18, y, y + 40, cd / 2 - 18, cd / 2 - 15, { r: 0.5 }); block(cg, anth, -cw / 2 + 18, cw / 2 - 18, y, y + 40, -cd / 2 + 15, -cd / 2 + 18, { r: 0.5 }); }
    const hg = mesh(rbox(26, 26, cd - 80, 12), M.plasticBlack, cw / 2 + 40, ch - 20, 0); cg.add(hg);
    if (p.bins) { const c = caseBox(395, 160, 295, '#E3E5E2'); c.position.set(MM(-150), MM(523), 0); cg.add(c); const b2 = box(300, 200, 260); b2.position.set(MM(200), MM(143), 0); cg.add(b2); }
  }

  // Höhe einstellen (Animation ohne Neuaufbau)
  const setH = v => { const k = Math.max(0, Math.min(1, v)); upper.position.y = MM((range[1] - range[0]) * k); detailed?.setHeight(k); };
  anims.hoehe = { label: 'Arbeitshöhe', value: Math.max(0, Math.min(1, ((p.workHeight || range[0]) - range[0]) / (range[1] - range[0]))), set: setH, range };
  // Beinlänge: Außenrohre wandern mit, Innenrohre bleiben stehen – Innenrohr lang genug für die höchste Stellung
  mergeStatic(upper); mergeStatic(root);
  root.userData.anims = anims;
  root.userData.hotspots = hotspots;
  if (detailed) root.userData.detailModel = detailed.group.userData.modelSource;
  root.userData.dims = { w: W + (p.cart ? 0 : 0), d: D, h: undefined };
  root.userData.defaultView = 'perspektive';
  root.userData.views = [
    { id: 'innen', name: 'Arbeitsfläche', dir: [0.12, 0.55, 1], zoom: 0.62, open: false },
    { id: 'detail', name: 'Gestell', dir: [0.8, 0.05, 0.6], zoom: 0.5, dy: -0.25 },
  ];
  return root;
}
