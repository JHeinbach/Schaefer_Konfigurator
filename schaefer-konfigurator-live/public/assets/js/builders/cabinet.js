/* =====================================================================
   Baukasten „Schrank“ – Stahlschränke der FS- und MS-Serie, Umwelt- und
   Gefahrstoffschränke, Büroschränke (Flügel-, Sichtfenster-, Schiebe-,
   Rollladentüren, offene Regale). Maße in mm, Ursprung: Boden, Mitte.
   ---------------------------------------------------------------------
   Inhalt
     1. buildCabinet(p): Korpus, Fronten, Einteilung; jede Tür, Schublade und jeder Auszug einzeln klickbar (Klickpunkte)
     2. buildLeaf: einzelner Türflügel (Vollblech, Sichtfenster, Glas, Lüftung)
   ===================================================================== */
import { TEXTURES } from '/shared/surface-library.js';
import { THREE, MM, M, powder, perforated, perfGeometry, block, plane, pivot, mesh, rbox, cyl, labelMaterial, mergeStatic, woodMaterial, extrude, shape, clickTarget } from '../kit.js';
import { bin, fillZone, tool, rng, drum, canister } from './props.js';

export function buildCabinet(p) {
  const root = new THREE.Group(); root.name = 'Schrank';
  // Höhe = Gesamthöhe inkl. Abdeckplatte (Büroschränke wie TETRIS SOLID: 2 OH = 818 mm mit 19-mm-Platte)
  const topT = p.topPlate && p.topPlate !== 'none' ? (Number(p.topThickness) || 19) : 0;
  const W = p.width, H = p.height - topT, D = p.depth;
  const body = powder(p.bodyColor), front = powder(p.frontColor);
  const t = 1.25;                         // Blechstärke (Darstellung)
  const overlay = p.doorStyle === 'overlay';
  // Sockelhöhen und Rahmen nach den SCHÄFER-Produktfotos: innenliegende Türen reichen fast bis an die Außenkanten
  // (Rahmen seitlich ca. 8 mm, oben ca. 14 mm sichtbar), unten schließen sie direkt an den bündigen Sockel an
  // Baureihen unterscheiden sich im Rahmen: FS ca. 8/14 mm, MS ca. 40/22 mm mit niedrigem Sockel (Parameter frameSide, frameTop, baseHeight)
  const num = (v, d) => (v === undefined || v === null || v === '' || !isFinite(Number(v)) ? d : Number(v));
  const baseH = num(p.baseHeight, { 'sockel-lueftung': 75, sockel: 95, sockelblende: 80, fuesse: 110, none: 18 }[p.base] ?? 75);
  const fw = overlay ? t : num(p.frameSide, 8), topRail = overlay ? t : num(p.frameTop, 14), botRail = 0;
  const anims = {}, hotspots = [];   // jede Tür, Schublade, jeder Auszug: eigene Bewegung + Klickpunkt
  let pullouts = 0;
  const dyn = []; // bewegliche Gruppen (nicht zusammenfassen)

  /* ---------- Korpus ---------- */
  const bodyBottom = p.base === 'fuesse' ? baseH : 0;
  block(root, body, -W / 2, -W / 2 + t, bodyBottom, H, -D / 2, D / 2, { r: 0.6, name: 'Seitenwand links' });
  block(root, body, W / 2 - t, W / 2, bodyBottom, H, -D / 2, D / 2, { r: 0.6, name: 'Seitenwand rechts' });
  block(root, body, -W / 2, W / 2, H - t, H, -D / 2, D / 2, { r: 0.8, name: 'Dach' });
  block(root, body, -W / 2 + t, W / 2 - t, bodyBottom, H - t, -D / 2, -D / 2 + t, { r: 0, name: 'Rückwand' });
  // Abkantung oben (Dachkante, wie FS) und Seitenkanten vorne
  block(root, body, -W / 2, W / 2, H - 22, H, D / 2 - t, D / 2, { r: 0.8 });
  const innerFloorY = baseH + botRail + t;
  block(root, body, -W / 2 + t, W / 2 - t, innerFloorY - t, innerFloorY, -D / 2 + t, D / 2 - (overlay ? t : 24), { r: 0, name: 'Boden' });
  if (!overlay) {
    // Frontrahmen (innenliegende Türen)
    block(root, body, -W / 2, -W / 2 + fw, bodyBottom, H, D / 2 - 24, D / 2, { r: 0.8 });
    block(root, body, W / 2 - fw, W / 2, bodyBottom, H, D / 2 - 24, D / 2, { r: 0.8 });
    block(root, body, -W / 2 + fw, W / 2 - fw, H - topRail, H, D / 2 - 24, D / 2, { r: 0.8 });
    if (botRail) block(root, body, -W / 2 + fw, W / 2 - fw, baseH, baseH + botRail, D / 2 - 24, D / 2, { r: 0.8 });
  }
  /* ---------- Unterbau ---------- */
  if (p.base === 'sockel-lueftung' || p.base === 'sockel') {
    // Sockelblende bündig mit der Türebene
    if (p.base === 'sockel-lueftung') {
      // FS: breites Band quadratischer Lüftungslöcher (4 Reihen, Teilung 7,5 mm) mittig im Sockel
      // FS: Band runder Lüftungslöcher (Ø 7 mm, Teilung 13 mm, 4 Reihen) über gut zwei Drittel der Breite
      const fwid = Math.round(Math.max(200, W * 0.7) / 13) * 13, fh = 52, fy = baseH / 2;
      const vm = perforated(p.bodyColor, { shape: 'round', hole: 7, pitch: 13 });
      block(root, body, -W / 2 + t, W / 2 - t, 0, fy - fh / 2, D / 2 - t - 1.5, D / 2 - 1.5, { r: 0.6, name: 'Sockelblende' });
      block(root, body, -W / 2 + t, W / 2 - t, fy + fh / 2, baseH, D / 2 - t - 1.5, D / 2 - 1.5, { r: 0.6 });
      block(root, body, -W / 2 + t, -fwid / 2, fy - fh / 2, fy + fh / 2, D / 2 - t - 1.5, D / 2 - 1.5, { r: 0 });
      block(root, body, fwid / 2, W / 2 - t, fy - fh / 2, fy + fh / 2, D / 2 - t - 1.5, D / 2 - 1.5, { r: 0 });
      block(root, M.plasticBlack, -fwid / 2, fwid / 2, fy - fh / 2, fy + fh / 2, D / 2 - 30, D / 2 - 26, { r: 0 }); // Dunkel hinter der Lochung
      plane(root, perfGeometry(fwid, fh, vm), vm, 0, fy, D / 2 - 1.6, [0, 0, 0], 'Lüftungslochung');
    } else block(root, body, -W / 2 + t, W / 2 - t, 0, baseH, D / 2 - t - 1.5, D / 2 - 1.5, { r: 0.6, name: 'Sockelblende' });
    // Bodenausgleich (Stellschrauben) dezent sichtbar
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) root.add(mesh(cyl(14, 6, 16), M.plasticBlack, sx * (W / 2 - 40), 3, sz * (D / 2 - 50)));
  } else if (p.base === 'sockelblende') {
    block(root, M.alu, -W / 2 + 25, W / 2 - 25, 0, baseH, -D / 2 + 25, D / 2 - 40, { r: 1, name: 'Sockelblende' });
  } else if (p.base === 'fuesse') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      root.add(mesh(cyl(18, baseH - 10, 18, 15), M.plasticBlack, sx * (W / 2 - 45), (baseH - 10) / 2 + 10, sz * (D / 2 - 45)));
      root.add(mesh(cyl(24, 10, 20), M.rubber, sx * (W / 2 - 45), 5, sz * (D / 2 - 45)));
    }
    block(root, body, -W / 2 + t, W / 2 - t, baseH - 1, baseH, -D / 2 + t, D / 2 - t, { r: 0 });
  }

  /* ---------- Innenraum ---------- */
  const ix0 = -W / 2 + t + 1, ix1 = W / 2 - t - 1;
  const iz0 = -D / 2 + t + 1, iz1 = D / 2 - (overlay ? 4 : 26);
  const iyTop = H - (overlay ? t : topRail) - 2;
  // Rasterleisten (Lochraster 26,5 mm) in den vier Ecken
  const rl = perforated('9006', { shape: 'vslot', hole: 9, pitch: 26.5, metal: true });
  for (const sx of [-1, 1]) for (const zz of [iz0 + 30, iz1 - 30]) {
    const x = sx < 0 ? ix0 + 0.6 : ix1 - 0.6;
    plane(root, perfGeometry(26, iyTop - innerFloorY, rl), rl, x, (iyTop + innerFloorY) / 2, zz, [0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]);
  }
  const hasDivider = !!p.divider && W > 700;
  const halves = hasDivider ? [[ix0, -1.5], [1.5, ix1]] : [[ix0, ix1]];
  if (hasDivider) block(root, body, -1.5, 1.5, innerFloorY, iyTop, iz0, iz1 - 4, { r: 0, name: 'Mitteltrennwand' });

  let yCursor = innerFloorY;   // Belegung von unten nach oben
  const zones = [];            // Ablageflächen für Beispielinhalt
  /* Schubladen */
  const nDr = Math.max(0, Math.min(12, p.drawers | 0));
  const drawerGroups = [];
  if (nDr) {
    const dh = p.drawerType === 'fs200' ? 200 : 100;
    const perSide = hasDivider ? Math.ceil(nDr / 2) : nDr;
    halves.forEach(([a, b], hi) => {
      const count = hasDivider ? (hi === 0 ? perSide : nDr - perSide) : nDr;
      for (let i = 0; i < count; i++) {
        const y0 = innerFloorY + 4 + i * (dh + 6);
        const g = new THREE.Group(); g.name = 'Schublade'; g.userData.dynamic = true; root.add(g);
        const dw = b - a - 8, dd = iz1 - iz0 - 18;
        const zinc = M.zinc;
        const fm = p.drawerType === 'ecoschub' ? zinc : powder('9006');
        block(g, zinc, a + 4, b - 4, y0, y0 + 2, iz0 + 6, iz0 + 6 + dd, { r: 0 });
        block(g, zinc, a + 4, a + 5.2, y0, y0 + dh * 0.72, iz0 + 6, iz0 + 6 + dd, { r: 0 });
        block(g, zinc, b - 5.2, b - 4, y0, y0 + dh * 0.72, iz0 + 6, iz0 + 6 + dd, { r: 0 });
        block(g, zinc, a + 4, b - 4, y0, y0 + dh * 0.72, iz0 + 6, iz0 + 7.2, { r: 0 });
        block(g, fm, a + 3, b - 3, y0, y0 + dh, iz0 + 6 + dd, iz0 + 8 + dd, { r: 0.8, name: 'Schubladenfront' });
        block(g, fm, a + 3, b - 3, y0 + dh - 14, y0 + dh, iz0 + 8 + dd, iz0 + 20 + dd, { r: 2, name: 'Griffleiste' });
        block(g, M.paper, (a + b) / 2 - 30, (a + b) / 2 + 30, y0 + dh * 0.35, y0 + dh * 0.6, iz0 + 8.1 + dd, iz0 + 8.5 + dd, { r: 0 });
        if (p.contents !== 'none' && dw > 300) for (let k = 0; k < Math.floor(dw / 110); k++) { const bx = bin(Math.min(100, dw / Math.floor(dw / 110) - 6), Math.min(55, dh * 0.5), 140, 'rot'); bx.position.set(MM(a + 8 + 55 + k * (dw / Math.floor(dw / 110))), MM(y0 + 2), MM(iz0 + 80)); g.add(bx); }
        // jede Schublade einzeln klickbar (hinter geschlossener Tür verdeckt); die oberste links zeigt die Ansicht „Innen“
        const id = 'schublade' + (drawerGroups.length + 1), label = `Schublade ${drawerGroups.length + 1}`, zf = iz0 + 6 + dd;
        hotspots.push(clickTarget(g, id, label, a + 3, b - 3, y0, y0 + dh, zf, zf + 14, [(a + b) / 2 + 70, y0 + dh * 0.45, zf + 3]));
        anims[id] = { label, group: 'schubladen', groupLabel: 'Schubladen', value: 0, openWithView: hi === 0 && i === count - 1, set: v => { g.position.z = MM(dd * 0.62 * v); } };
        drawerGroups.push({ g, i, dd });
      }
      yCursor = Math.max(yCursor, innerFloorY + 4 + count * (dh + 6));
    });
  }
  /* Auffangwannen (Umwelt/Gefahrstoff) – ersetzen Fachböden */
  const nSump = Math.max(0, Math.min(6, p.sumps | 0));
  const nShelf = Math.max(0, Math.min(12, p.shelves | 0));
  const t30H = p.t30 ? Math.min(380, (iyTop - innerFloorY) * 0.25) : 0;
  const topLimit = iyTop - t30H;
  const levels = [];
  if (nSump) {
    // unterste Wanne auf dem Boden, übrige gleichmäßig verteilt
    for (let i = 0; i < nSump; i++) levels.push({ kind: 'wanne', y: i === 0 ? yCursor + 2 : yCursor + i * (topLimit - yCursor - 120) / Math.max(1, nSump) });
    const extra = nShelf;
    for (let i = 0; i < extra; i++) levels.push({ kind: 'boden', y: yCursor + (nSump + i) * (topLimit - yCursor - 120) / Math.max(1, nSump + extra) });
  } else {
    let bottomGap = yCursor > innerFloorY + 5 ? 40 : 0;
    if (p.pullout && p.pullout !== 'none') { levels.push({ kind: 'auszug', y: yCursor + 280 }); bottomGap = 400; }
    const startY = yCursor + bottomGap;
    for (let i = 0; i < nShelf; i++) levels.push({ kind: 'boden', y: startY + (i + 1) * (topLimit - startY) / (nShelf + 1) });
  }
  const shelfMat = p.shelfType === 'lackiert' ? body : p.shelfType === 'profiliert' ? M.zincDark : M.zinc;
  for (const lv of levels) for (const [a, b] of halves) {
    // Raster der Rasterleisten beginnt am Innenboden (dort startet die Lochung), nicht am Fußboden
    const y = innerFloorY + Math.round((lv.y - innerFloorY) / 26.5) * 26.5;
    if (lv.kind === 'boden') {
      if (p.shelfType === 'gitterrost') {
        for (let x = a + 12; x < b - 6; x += 30) block(root, M.zinc, x, x + 3, y - 3, y, iz0 + 8, iz1 - 6, { r: 0 });
        block(root, M.zinc, a + 3, b - 3, y - 25, y, iz1 - 8, iz1 - 6, { r: 0 }); block(root, M.zinc, a + 3, b - 3, y - 25, y, iz0 + 6, iz0 + 8, { r: 0 });
      } else {
        block(root, shelfMat, a + 2, b - 2, y - t, y, iz0 + 6, iz1 - 6, { r: 0, name: 'Fachboden' });
        block(root, shelfMat, a + 2, b - 2, y - 28, y, iz1 - 8, iz1 - 6, { r: 0.4 });
        block(root, shelfMat, a + 2, b - 2, y - 28, y, iz0 + 6, iz0 + 8, { r: 0.4 });
        if (p.shelfType === 'profiliert') for (let x = a + 40; x < b - 30; x += (b - a) / 6) block(root, M.zincDark, x, x + 8, y - 8, y - t, iz0 + 10, iz1 - 10, { r: 0 });
      }
      zones.push({ x0: a + 4, x1: b - 4, y, z0: iz0 + 10, z1: iz1 - 10 });
    } else if (lv.kind === 'wanne') {
      const wm = p.sumpColor === 'gfk' ? M.plastic('#9AA0A4') : M.zinc, wh = 70;
      block(root, wm, a + 3, b - 3, y, y + 2, iz0 + 6, iz1 - 6, { r: 0, name: 'Auffangwanne' });
      block(root, wm, a + 3, b - 3, y, y + wh, iz1 - 8, iz1 - 6, { r: 0.4 }); block(root, wm, a + 3, b - 3, y, y + wh, iz0 + 6, iz0 + 8, { r: 0.4 });
      block(root, wm, a + 3, a + 5, y, y + wh, iz0 + 6, iz1 - 6, { r: 0.4 }); block(root, wm, b - 5, b - 3, y, y + wh, iz0 + 6, iz1 - 6, { r: 0.4 });
      zones.push({ x0: a + 8, x1: b - 8, y: y + 2, z0: iz0 + 12, z1: iz1 - 12 });
    } else if (lv.kind === 'auszug') {
      const g = new THREE.Group(); g.name = 'Tablarauszug'; g.userData.dynamic = true; root.add(g);
      const mt = p.pullout === 'holz' ? woodMaterial('buche') : powder('9006');
      block(g, mt, a + 30, b - 30, y, y + 22, iz0 + 20, iz1 - 14, { r: 2 });
      block(g, M.zinc, a + 6, a + 30, y - 10, y + 10, iz0 + 20, iz1 - 14, { r: 0.5 }); block(g, M.zinc, b - 30, b - 6, y - 10, y + 10, iz0 + 20, iz1 - 14, { r: 0.5 });
      // je Hälfte ein eigener Tablarauszug (bei Mitteltrennwand zwei)
      const id = 'auszug' + (pullouts++ || ''), label = halves.length > 1 ? `Tablarauszug ${a < 0 ? 'links' : 'rechts'}` : 'Tablarauszug';
      hotspots.push(clickTarget(g, id, label, a + 30, b - 30, y - 10, y + 22, iz1 - 34, iz1 - 14, [(a + b) / 2, y + 11, iz1 - 12]));
      anims[id] = { label, group: 'tablare', groupLabel: 'Tablarauszug', value: 0, openWithView: true, set: v => { g.position.z = MM((iz1 - iz0) * 0.7 * v); } };
      zones.push({ x0: a + 34, x1: b - 34, y: y + 22, z0: iz0 + 24, z1: iz1 - 20, moving: g });
    }
  }
  // Zonen-Höhen bestimmen (Abstand zur nächsten Ebene)
  zones.sort((m, n) => m.y - n.y);
  zones.forEach(z => { const above = zones.filter(o => o.y > z.y + 1 && o.x0 < z.x1 && o.x1 > z.x0).map(o => o.y - 30); z.hMax = Math.min(topLimit, ...above) - z.y - 10; });
  if (!nDr && !nSump) zones.unshift({ x0: halves[0][0] + 4, x1: halves[halves.length - 1][1] - 4, y: innerFloorY, z0: iz0 + 10, z1: iz1 - 10, hMax: Math.min(...[topLimit, ...levels.map(l => l.y - 30)]) - innerFloorY - 10 });

  /* Sicherheitsfach Typ 30 */
  if (p.t30) {
    // Sicherheitsfach Typ 30 (feuerresistent 30 min): Korpus und zwei Türchen anthrazit, Rundschlösser an der Mittelfuge, runder Warnaufkleber
    const tm = powder('7016'), y0 = topLimit + 6, y1 = iyTop - 4, zF = iz1 - 6, xm = (ix0 + ix1) / 2;
    block(root, tm, ix0 + 4, ix1 - 4, y0, y1, iz0 + 6, zF - 16, { r: 2, name: 'Sicherheitsfach Typ 30' });
    block(root, tm, ix0 + 4, ix1 - 4, y0, y0 + 14, zF - 16, zF, { r: 1.5 }); block(root, tm, ix0 + 4, ix1 - 4, y1 - 14, y1, zF - 16, zF, { r: 1.5 });
    block(root, tm, ix0 + 4, ix0 + 16, y0, y1, zF - 16, zF, { r: 1.5 }); block(root, tm, ix1 - 16, ix1 - 4, y0, y1, zF - 16, zF, { r: 1.5 });
    for (const [a, b] of [[ix0 + 18, xm - 1.5], [xm + 1.5, ix1 - 18]]) block(root, tm, a, b, y0 + 16, y1 - 16, zF - 14, zF, { r: 1.5, name: 'Tür Sicherheitsfach' });
    for (const x of [xm - 34, xm + 34]) { const k = mesh(cyl(8, 7, 16), M.chrome, x, (y0 + y1) / 2 + 20, zF + 2); k.rotation.x = Math.PI / 2; root.add(k); block(root, M.plasticBlack, x - 1.2, x + 1.2, (y0 + y1) / 2 + 15, (y0 + y1) / 2 + 25, zF + 5.4, zF + 6, { r: 0.3 }); }
    const d = Math.min(150, y1 - y0 - 50);
    plane(root, new THREE.CircleGeometry(MM(d / 2), 48), labelMaterial('t30'), xm + (ix1 - xm) * 0.5, (y0 + y1) / 2, zF + 0.6, [0, 0, 0], 'Warnaufkleber');
  }
  /* Lochrasterwände (Rückwand, Seitenwände) */
  if (p.perforatedBack) {
    const lm = perforated('9006', { shape: 'square', hole: 9, pitch: 38, metal: true });
    const y0 = (zones.length ? Math.max(innerFloorY + 200, (topLimit + innerFloorY) / 2) : innerFloorY + 200), y1 = topLimit - 10;
    for (const [a, b] of halves) {
      block(root, M.plasticMatte, a + 4, b - 4, y0, y1, iz0 + 2, iz0 + 4, { r: 0 });
      plane(root, perfGeometry(b - a - 10, y1 - y0, lm), lm, (a + b) / 2, (y0 + y1) / 2, iz0 + 24);
      if (p.contents === 'werkzeug') hangTools(root, a + 40, b - 40, y0 + 60, y1 - 40, iz0 + 26, (a * 7 + b) | 0);
    }
  }
  /* Kleiderstange */
  if (p.hangingRail) {
    const [a, b] = halves[halves.length - 1];
    const y = topLimit - 90; const r = mesh(rbox(b - a - 20, 22, 14, 6), M.plasticBlack, (a + b) / 2, y, (iz0 + iz1) / 2); r.name = 'Kleiderstange'; root.add(r);
    for (let k = 0; k < 3; k++) { const h = new THREE.Mesh(new THREE.TorusGeometry(MM(14), MM(3), 6, 16, Math.PI), M.plasticBlack); h.position.set(MM(a + (b - a) * (0.25 + k * 0.25)), MM(y - 26), MM((iz0 + iz1) / 2)); h.rotation.y = Math.PI / 2; root.add(h); }
    if (p.contents === 'kleidung') { const j = new THREE.Group(); block(j, M.textile('#C3262E'), -200, 200, -650, 0, -40, 40, { r: 30 }); block(j, M.textile('#A31F27'), -230, -170, -600, -40, -35, 35, { r: 20 }); block(j, M.textile('#A31F27'), 170, 230, -600, -40, -35, 35, { r: 20 }); j.position.set(MM((a + b) / 2), MM(y - 30), MM((iz0 + iz1) / 2)); j.rotation.y = Math.PI / 2; j.scale.setScalar(Math.min(1, (b - a) / 480)); root.add(j); }
  }
  /* Sichtlagerkästen (Magazinschrank) */
  if (p.bins > 0) {
    let left = p.bins | 0; const cols = ['blau', 'rot', 'blau', 'blau'];
    for (const z of zones) { if (left <= 0) break; if (z.hMax < 80) continue; const n = Math.min(left, Math.floor((z.x1 - z.x0) / 108)); for (let i = 0; i < n; i++) { const b = bin(104, Math.min(z.hMax - 10, 75), Math.min(z.z1 - z.z0 - 10, 165), cols[(i + Math.round(z.y)) % cols.length]); b.position.set(MM(z.x0 + 54 + i * 108), MM(z.y), MM(z.z1 - 92)); (z.moving || root).add(b); } left -= n; z.used = true; }
  }
  /* Beispielinhalt */
  if (p.contents && p.contents !== 'none') {
    zones.forEach((z, i) => { if (z.used) return; if (p.contents === 'chemie' && i === 0 && nSump && W > 900 && z.hMax > 900 && p.warning === 'oel') { const d = drum(Math.min(880, z.hMax - 20)); d.position.set(MM(z.x0 + 300), MM(z.y), MM((z.z0 + z.z1) / 2)); root.add(d); return; } fillZone(z.moving || root, p.contents, z, 11 + i * 7); });
  }

  /* ---------- Front ----------
     Abschnitte: eine Front über die ganze Höhe oder – bei Kombischränken – unten (lower) und oben (front).
     Arten: doors (Vollblech) · window (Sichtfenster) · glass (Glastür im Rahmen) · sliding · roller · hr (Hängeregistratur-Auszüge) · open */
  const doorH0 = overlay ? baseH + 2 : baseH + botRail + 2, doorH1 = overlay ? H - 2 : H - topRail - 2;
  const doorX0 = overlay ? -W / 2 + 1 : -W / 2 + fw + 2, doorX1 = overlay ? W / 2 - 1 : W / 2 - fw - 2;
  const doorZ = overlay ? D / 2 + 20 : D / 2;      // Vorderkante der Tür
  const frontMat = decorMaterial(p.frontDecor) || front;
  const leaves = [], slides = [], rollers = [], hrs = [];
  let mainDoors = true;
  function frontSection(kind, y0, y1, main) {
    if (kind === 'doors' || kind === 'window' || kind === 'glass') {
      const nDoors = p.doorCount === '1' ? 1 : p.doorCount === '2' ? 2 : (W <= 650 ? 1 : 2);
      const gap = 3, total = doorX1 - doorX0, lw = nDoors === 1 ? total : (total - gap) / 2;
      for (let i = 0; i < nDoors; i++) {
        const hingeLeft = nDoors === 1 ? false : i === 0;     // einflügelig: Anschlag rechts, Griff links
        const x0 = doorX0 + i * (lw + gap), x1 = x0 + lw, hx = hingeLeft ? x0 : x1;
        const pv = pivot(root, hx, 0, doorZ - 20, nDoors === 1 ? 'Tür' : (i === 0 ? 'Tür links' : 'Tür rechts')); pv.userData.dynamic = true;
        const g = new THREE.Group(); g.position.set(MM(-hx), 0, MM(-(doorZ - 20))); pv.add(g);
        buildLeaf(g, { x0, x1, y0, y1, z0: doorZ - 20, z1: doorZ, mat: kind === 'glass' ? (overlay ? M.alu : frontMat) : frontMat, window: kind === 'window', glass: kind === 'glass', vent: main ? p.ventDoor : 'none', perforatedInside: main && p.perforatedDoors, inner: body, H });
        const isHandleLeaf = nDoors === 1 || i === 1;
        const hy = Math.max(y0 + 110, Math.min(y1 - 110, Math.min(1100, (y0 + y1) / 2 + (y1 - y0 > 900 ? 80 : 0))));
        if (p.handle === 'buegel') addBarHandle(g, hingeLeft ? x1 - 45 : x0 + 45, hy, doorZ, isHandleLeaf && p.lock !== 'none');
        else if (isHandleLeaf) addLock(g, p, x0 + 50, Math.min(1080, (y0 + y1) / 2), doorZ);
        if (main && p.perforatedDoors && p.contents === 'werkzeug') hangDoorBins(g, x0, x1, y0, y1, doorZ - 20, i);
        if (main && p.warning && p.warning !== 'none' && (i === nDoors - 1)) { const lab = labelMaterial(p.warning, { text: p.warning === 'oel' ? 'ÖL' : '' }); plane(g, new THREE.PlaneGeometry(MM(150), MM(150)), lab, (x0 + x1) / 2, Math.min(y1 - 260, 1450), doorZ + 0.6); }
        const label = (nDoors === 1 ? 'Tür' : i === 0 ? 'Tür links' : 'Tür rechts') + (lowerKind ? (main ? ' oben' : ' unten') : '');
        const hs = clickTarget(g, 'tuer' + (leaves.length + 1), label, x0, x1, y0, y1, doorZ - 20, doorZ + 30, [hingeLeft ? x1 - 140 : x0 + 140, hy, doorZ + 3]);
        leaves.push({ pv, dir: hingeLeft ? -1 : 1, hs });
      }
    } else if (kind === 'sliding') {
      const lw = (doorX1 - doorX0) / 2 + 20;
      for (let i = 0; i < 2; i++) {
        const g = new THREE.Group(); g.name = i ? 'Schiebetür vorn' : 'Schiebetür hinten'; g.userData.dynamic = true; root.add(g);
        const z1 = doorZ - (i ? 0 : 24), x0 = i ? doorX1 - lw : doorX0, x1 = x0 + lw;
        block(g, frontMat, x0, x1, y0, y1, z1 - 18, z1, { r: 1.5, name: 'Schiebetür' });
        const hy = (y0 + y1) / 2;
        if (p.handle === 'buegel') addBarHandle(g, i ? x1 - 40 : x0 + 40, hy, z1, false);
        else block(g, M.plasticBlack, i ? x1 - 34 : x0 + 14, i ? x1 - 14 : x0 + 34, hy - 90, hy + 90, z1, z1 + 1.2, { r: 3 });
        if (i && p.lock !== 'none') addCylinder(g, x1 - 24, Math.min(y1 - 60, hy + 130), z1);
        // vordere Tür (rechts) gleitet nach links, hintere (links) nach rechts hinter die vordere
        const hs = clickTarget(g, 'schiebetuer' + (i + 1), i ? 'Schiebetür rechts' : 'Schiebetür links', x0, x1, y0, y1, z1 - 18, z1 + 32, [i ? x1 - 110 : x0 + 110, hy, z1 + 3]);
        slides.push({ g, lw, front: i === 1, hs });
      }
      block(root, body, -W / 2, W / 2, y1, y1 + 4, D / 2 - 50, D / 2, { r: 0 });
    } else if (kind === 'roller') {
      const half = (doorX1 - doorX0) / 2, lam = rollerMaterial(p.frontColor);
      for (const sd of [-1, 1]) {
        const g = new THREE.Group(); g.name = sd < 0 ? 'Rollladen links' : 'Rollladen rechts'; g.userData.dynamic = true;
        g.position.set(MM(sd < 0 ? doorX0 : doorX1), 0, 0); root.add(g);
        const inner = new THREE.Group(); g.add(inner);
        const geo = new THREE.BoxGeometry(MM(half), MM(y1 - y0), MM(10));
        const m = new THREE.Mesh(geo, [lam, lam, front, front, lam, front]); m.userData.ownGeometry = true;
        m.position.set(MM(sd * -half / 2), MM((y0 + y1) / 2), MM(doorZ - 8)); m.castShadow = m.receiveShadow = true; inner.add(m);
        block(inner, M.alu, sd < 0 ? half - 18 : -half, sd < 0 ? half : -half + 18, y0, y1, doorZ - 4, doorZ + 6, { r: 2, name: 'Griffleiste' });
        if (sd > 0 && p.lock !== 'none') addCylinder(inner, -half + 9, (y0 + y1) / 2 + 60, doorZ + 6);
        // Trefferkörper und Punkt im Rollladen: schrumpfen beim Öffnen mit zur Seite
        const hs = clickTarget(inner, 'rollladen' + (sd < 0 ? 1 : 2), sd < 0 ? 'Rollladen links' : 'Rollladen rechts', sd < 0 ? 0 : -half, sd < 0 ? half : 0, y0, y1, doorZ - 13, doorZ + 6, [sd < 0 ? half - 50 : -half + 50, (y0 + y1) / 2, doorZ + 8]);
        rollers.push({ g, hs });
      }
    } else if (kind === 'hr') {
      // Hängeregistratur-Auszüge (Vollauszug), Bügelgriff waagerecht, Schloss im obersten Auszug
      const n = Math.max(1, Math.min(4, p.hrDrawers | 0 || Math.round((y1 - y0) / 380))), gap = 3, h = (y1 - y0 - (n - 1) * gap) / n;
      for (let i = 0; i < n; i++) {
        const yb = y1 - i * (h + gap), ya = yb - h;
        const g = new THREE.Group(); g.name = 'Hängeregistratur'; g.userData.dynamic = true; root.add(g);
        block(g, frontMat, doorX0, doorX1, ya, yb, doorZ - 20, doorZ, { r: 1.5, name: 'Auszugsfront' });
        const xc = (doorX0 + doorX1) / 2, hy = yb - Math.min(70, h * 0.22);
        block(g, M.alu, xc - 80, xc + 80, hy - 6, hy + 6, doorZ + 14, doorZ + 24, { r: 4, name: 'Bügelgriff' });
        for (const sd of [-1, 1]) block(g, M.alu, xc + sd * 72 - 5, xc + sd * 72 + 5, hy - 5, hy + 5, doorZ, doorZ + 16, { r: 2 });
        if (i === 0 && p.lock !== 'none') addCylinder(g, xc, hy + 40, doorZ);
        block(g, M.zinc, doorX0 + 20, doorX1 - 20, ya + 30, ya + 32, -D / 2 + 30, doorZ - 20, { r: 0 });
        const nf = Math.floor((D - 120) / 28);
        for (let k = 0; k < nf; k++) block(g, M.plastic(['#E8B800', '#C3262E', '#2F8A3C', '#1F5FB4'][k % 4]), doorX0 + 30, doorX1 - 30, ya + 40, yb - 50, -D / 2 + 50 + k * 28, -D / 2 + 52 + k * 28, { r: 0 });
        const hs = clickTarget(g, 'hr' + (hrs.length + 1), `Auszug ${hrs.length + 1}`, doorX0, doorX1, ya, yb, doorZ - 20, doorZ + 24, [xc, (ya + hy) / 2, doorZ + 3]);
        hrs.push({ g, i, hs });
      }
    }
  }
  const lowerKind = p.lower && p.lower !== 'none' ? p.lower : null;
  if (lowerKind) {
    const split = doorH0 + (doorH1 - doorH0) * Math.max(0.15, Math.min(0.85, Number(p.lowerFrac) || 0.4));
    block(root, body, doorX0, doorX1, split - 10, split + 10, -D / 2 + t, doorZ - 20, { r: 0.6, name: 'Zwischenboden' });
    frontSection(lowerKind, doorH0, split - 12, false);
    frontSection(p.front, split + 12, doorH1, true);
  } else frontSection(p.front, doorH0, doorH1, true);
  /* Bewegungen der Front: jede Tür einzeln (Klick auf die Tür oder ihren Punkt). Die Ansicht „Innen“ öffnet alle
     Flügel- und Rollladentüren, von Schiebetüren die vordere, von Hängeregistraturen (ohne Türen) den obersten Auszug. */
  const doorGroup = rollers.length && !leaves.length ? 'Rollladen' : slides.length && !leaves.length ? 'Schiebetüren' : 'Türen';
  const addMove = (hs, openWithView, set, group = 'tueren', groupLabel = doorGroup) => { hotspots.push(hs); anims[hs.anim] = { label: hs.label, group, groupLabel, value: 0, openWithView, set }; };
  for (const { pv, dir, hs } of leaves) addMove(hs, true, v => { pv.rotation.y = dir * THREE.MathUtils.degToRad(110) * ease(v); });
  for (const { g, lw, front, hs } of slides) addMove(hs, front, v => { g.position.x = (front ? -1 : 1) * MM((lw - 40) * ease(v)); });
  for (const { g, hs } of rollers) addMove(hs, true, v => { g.scale.x = 1 - 0.9 * ease(v); });
  for (const { g, i, hs } of hrs) addMove(hs, i === 0 && !leaves.length, v => { g.position.z = MM((D - 100) * 0.75 * v); }, 'auszuege', 'Auszüge');
  /* Abdeckplatte (Büro: Holzdekor, Weiß, Lichtgrau) */
  if (topT) block(root, decorMaterial(p.topPlate) || M.melamine('#F1F1EE'), -W / 2 - 2, W / 2 + 2, H, H + topT, -D / 2 - 2, D / 2 + (overlay ? 22 : 2), { r: 2, name: 'Abdeckplatte' });
  /* Typenschild */
  // Typenschild: kleines dunkles Schild oben links auf dem Rahmen (wie Produktfoto)
  if (p.nameplate) plane(root, new THREE.PlaneGeometry(MM(58), MM(11)), labelMaterial('plate', { text: 'SCHÄFER' }), -W / 2 + fw + 36, H - (overlay ? 12 : topRail / 2), D / 2 + 0.6);

  // statische Teile zusammenfassen (schneller), Bewegliches bleibt beweglich
  mergeStatic(root);
  // Türen zuerst (Reihenfolge im Szene-Panel), danach Schubladen und Auszüge im Innenraum
  root.userData.anims = Object.fromEntries(Object.entries(anims).sort(([, a], [, b]) => (a.group === 'tueren' ? 0 : 1) - (b.group === 'tueren' ? 0 : 1)));
  root.userData.hotspots = hotspots;
  root.userData.dims = { w: W, h: H + topT, d: D + (overlay ? 20 : 0) };
  root.userData.views = [
    { id: 'innen', name: 'Innen', dir: [0.15, 0.12, 1], zoom: 1.0, open: true },
    { id: 'detail', name: 'Griff & Schloss', dir: [0.45, 0.1, 1], zoom: 0.32, dy: Math.min(MM(1050), MM(H) * 0.55) - Math.min(MM(H) / 2, MM(H) * 0.5), open: false },
  ];
  return root;
}

/** Dekore für Büroschränke (Abdeckplatten, Fronten) */
function decorMaterial(id) {
  if (!id || id === 'none' || id === 'ral') return null;
  return { weiss: M.melamine('#F1F1EE'), lichtgrau: M.melamine('#D5D7D4'), buche: woodMaterial('buche'), ahorn: woodMaterial('ahorn'), eiche: woodMaterial('eiche'), kirsche: woodMaterial('kirsche'), silber: powder('9006') }[id] || (TEXTURES[id] ? woodMaterial(id) : null);
}
const ease = v => v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2;

/** Türblatt (abgekantetes Blech, 20 mm) mit optionalem Sichtfenster und Lüftungsschlitzen */
function buildLeaf(g, { x0, x1, y0, y1, z0, z1, mat, window, glass, vent, perforatedInside, inner, H }) {
  const w = x1 - x0, h = y1 - y0;
  const openings = [];
  if (glass) openings.push({ a: y0 + 42, b: y1 - 42, kind: 'glas' });
  else if (window) {
    const m = 70, two = h > 1300;
    if (two) { const mid = y0 + h * 0.5; openings.push({ a: y0 + 140, b: mid - 60, kind: 'glas' }, { a: mid + 60, b: y1 - m - 20, kind: 'glas' }); }
    else openings.push({ a: y0 + 110, b: y1 - m, kind: 'glas' });
  }
  // Lüftung (Umwelt-/Gefahrstoffschränke): kleine Felder quadratischer Löcher unten (bzw. oben und unten) mittig im Türblatt
  const vents = vent === 'unten' ? [y0 + 90] : vent === 'oben-unten' ? [y0 + 90, y1 - 180] : [];
  openings.sort((a, b) => a.a - b.a);
  const side = glass ? 42 : window ? 62 : 52;
  if (!openings.length) block(g, mat, x0, x1, y0, y1, z0, z1, { r: 1.8, name: 'Türblatt' });
  else {
    let y = y0;
    for (const o of openings) {
      block(g, mat, x0, x1, y, o.a, z0, z1, { r: 1.8 });
      block(g, mat, x0, x0 + side, o.a, o.b, z0, z1, { r: 1.2 }); block(g, mat, x1 - side, x1, o.a, o.b, z0, z1, { r: 1.2 });
      if (o.kind === 'glas') {
        plane(g, new THREE.PlaneGeometry(MM(w - 2 * side + 16), MM(o.b - o.a + 16)), M.glass, (x0 + x1) / 2, (o.a + o.b) / 2, z1 - 6, [0, 0, 0], 'Sichtfenster');
        block(g, M.rubber, x0 + side - 3, x1 - side + 3, o.a - 3, o.a, z1 - 8, z1 - 2, { r: 0 }); block(g, M.rubber, x0 + side - 3, x1 - side + 3, o.b, o.b + 3, z1 - 8, z1 - 2, { r: 0 });
      } else {
        const vm = perforated('', { shape: 'louvre', hole: 7, pitch: 14 }); const vmat = vm.clone(); vmat.color.set(mat.color); vmat.alphaMap = vm.alphaMap; vmat.userData.tile = vm.userData.tile;
        const lw = w - 2 * side; const lg = perfGeometry(lw, o.b - o.a, vmat);
        plane(g, lg, vmat, (x0 + x1) / 2, (o.a + o.b) / 2, z1 - 1);
        block(g, M.plasticBlack, x0 + side, x1 - side, o.a, o.b, z0 + 2, z0 + 3, { r: 0 });
      }
      y = o.b;
    }
    block(g, mat, x0, x1, y, y1, z0, z1, { r: 1.8 });
  }
  for (const vy of vents) {
    const vw = 52.5, vh = 90, xc = (x0 + x1) / 2, vmat = perforated(mat.userData.ral || '7035', { shape: 'square', hole: 4, pitch: 7.5 });
    const vcol = vmat.clone(); vcol.color.copy(mat.color); vcol.alphaMap = vmat.alphaMap; vcol.userData.tile = vmat.userData.tile;
    // durchgehende Lochung: außen und innen sichtbar (dunkler Grund hinter den Löchern)
    plane(g, perfGeometry(vw, vh, vcol), vcol, xc, vy + vh / 2, z1 + 0.4, [0, 0, 0], 'Lüftungslochung');
    block(g, M.plasticBlack, xc - vw / 2, xc + vw / 2, vy, vy + vh, z1 - 0.6, z1 + 0.2, { r: 0 });
    plane(g, perfGeometry(vw, vh, vcol), vcol, xc, vy + vh / 2, z0 - 0.4, [0, Math.PI, 0]);
    block(g, M.plasticBlack, xc - vw / 2, xc + vw / 2, vy, vy + vh, z0 - 0.2, z0 + 0.6, { r: 0 });
  }
  // Innenseite: Lochraster für Haken/Türregalböden
  if (perforatedInside) {
    const lm = perforated('9006', { shape: 'square', hole: 9, pitch: 38, metal: true });
    plane(g, perfGeometry(w - 60, h - 160, lm), lm, (x0 + x1) / 2, (y0 + y1) / 2, z0 - 12, [0, Math.PI, 0]);
    block(g, inner, x0 + 25, x1 - 25, y0 + 70, y1 - 70, z0 - 4, z0, { r: 0 });
  }
  // Gummipuffer innen
  for (const yy of [y0 + 60, y1 - 60]) g.add(mesh(cyl(6, 4, 10), M.rubber, x0 + w / 2, yy, z0 - 2));
}
function addCylinder(g, x, y, z) { const c = mesh(cyl(9, 6, 20), M.chrome, x, y, z + 3); c.rotation.x = Math.PI / 2; g.add(c); const k = mesh(rbox(2, 9, 2, 0.5), M.plasticBlack, x, y, z + 6.2); g.add(k); }
/** Drehmuschelgriff mit Zylinderschloss bzw. elektronisches QLEO-Schloss */
function addLock(g, p, x, y, z) {
  if (p.lock === 'code' || p.lock === 'rfid') {
    block(g, M.plasticBlack, x - 34, x + 34, y - 46, y + 46, z, z + 10, { r: 8, name: p.lock === 'code' ? 'Zahlenschloss' : 'RFID-Schloss' });
    block(g, M.plasticMatte, x - 24, x + 24, y - 34, y + 34, z + 10, z + 13, { r: 12 });
    if (p.lock === 'code') for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) block(g, M.plasticGrey, x - 14 + c * 14 - 4, x - 14 + c * 14 + 4, y + 18 - r * 12 - 3, y + 18 - r * 12 + 3, z + 13, z + 13.6, { r: 0.5 });
    else { const rd = mesh(cyl(16, 1, 24), M.plasticGrey, x, y, z + 13.5); rd.rotation.x = Math.PI / 2; g.add(rd); }
    return;
  }
  if (p.handle === 'knauf') { const k = mesh(cyl(16, 22, 20), M.plasticBlack, x, y, z + 11); k.rotation.x = Math.PI / 2; g.add(k); if (p.lock === 'zylinder') addCylinder(g, x, y + 40, z); return; }
  // Drehmuschelgriff (wie Produktfoto): fast quadratische schwarze Muschel, runde Mulde, darin der Drehgriff mit Zylinder
  block(g, M.plasticBlack, x - 38, x + 38, y - 40, y + 40, z, z + 6, { r: 8, name: 'Drehmuschelgriff' });
  { const cup = mesh(cyl(29, 3, 36), M.plasticMatte, x, y, z + 5.2); cup.rotation.x = Math.PI / 2; g.add(cup); }
  block(g, M.plasticBlack, x - 7, x + 7, y - 26, y + 26, z + 5, z + 18, { r: 5, name: 'Drehgriff' });
  if (p.lock !== 'none') { const c = mesh(cyl(6, 3, 16), M.chrome, x, y - 4, z + 18.2); c.rotation.x = Math.PI / 2; g.add(c); block(g, M.plasticBlack, x - 0.8, x + 0.8, y - 7.5, y - 0.5, z + 19.6, z + 20, { r: 0.2 }); }
}
function addBarHandle(g, x, y, z, withLock) {
  const len = 160;
  block(g, M.alu, x - 6, x + 6, y - len / 2, y + len / 2, z + 22, z + 32, { r: 4, name: 'Bügelgriff' });
  for (const s of [-1, 1]) block(g, M.alu, x - 5, x + 5, y + s * (len / 2 - 8) - 6, y + s * (len / 2 - 8) + 6, z, z + 24, { r: 2 });
  if (withLock) addCylinder(g, x, y - len / 2 - 40, z);
}
function rollerMaterial(code) {
  const key = 'roll' + code;
  const base = powder(code).clone(); base.name = 'Rollladen RAL ' + code;
  const c = document.createElement('canvas'); c.width = 64; c.height = 4; const x = c.getContext('2d');
  for (let i = 0; i < 64; i++) { const v = 0.82 + 0.18 * Math.sin(i / 64 * Math.PI * 2); x.fillStyle = `rgb(${v * 255},${v * 255},${v * 255})`; x.fillRect(i, 0, 1, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(40, 1); t.colorSpace = THREE.SRGBColorSpace;
  base.map = t; base.onBeforeCompile = () => {}; base.customProgramCacheKey = () => key;
  return base;
}
/** Kante um eine Aussparung (z. B. Lüftungsfeld) betonen */
function cutOverlay(root, mat, x0, x1, y0, y1, z) {
  block(root, mat, x0 - 2, x1 + 2, y1, y1 + 2, z - 1, z + 0.4, { r: 0 }); block(root, mat, x0 - 2, x1 + 2, y0 - 2, y0, z - 1, z + 0.4, { r: 0 });
}
function hangTools(root, x0, x1, y0, y1, z, seed) {
  const r = rng(seed); const kinds = ['schraubendreher', 'schraubendreher', 'zange', 'schluessel', 'hammer', 'zange', 'schraubendreher'];
  let x = x0 + 20; const y = Math.min(y1 - 20, y0 + (y1 - y0) * 0.75);
  while (x < x1 - 30) { const k = kinds[Math.floor(r() * kinds.length)]; const t = tool(k, r); t.position.set(MM(x), MM(y), MM(z + 12)); root.add(t); x += k === 'hammer' ? 130 : 55 + r() * 25; }
}
function hangDoorBins(g, x0, x1, y0, y1, z, i) {
  const n = Math.max(1, Math.floor((x1 - x0 - 80) / 110));
  for (let row = 0; row < 3; row++) for (let k = 0; k < n; k++) {
    const b = bin(100, 60, 120, ['blau', 'rot', 'blau'][row % 3]); b.rotation.y = Math.PI;
    b.position.set(MM(x0 + 45 + 55 + k * 110), MM(y0 + (y1 - y0) * (0.55 + row * 0.12)), MM(z - 80)); g.add(b);
  }
}
