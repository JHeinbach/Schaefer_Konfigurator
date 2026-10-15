/* =====================================================================
   Baukasten „Schubladenschrank“ – Werkstatt-Schubladenschränke
   (27-27, 27-36, 36-36, 64-36, WSK, SF/SFR, Werkbank-Schubladenschränke SB)
   Nach den Produktfotos des SCHÄFER Shops: Stahlkorpus mit schmalem Frontrahmen,
   Schubladenfronten mit durchgehender Aluminium-Griffleiste (bzw. Griff mit
   Etikettenfeld), Zentralverriegelung oben rechts, Typenschild oben links,
   wahlweise fahrbar mit Lenkrollen, Feststellern und Gummimatte.
   Maße in mm, Ursprung: Boden, Mitte. Schubladenhöhen von oben nach unten.
   ---------------------------------------------------------------------
   Inhalt
     1. parseDrawerHeights: Schubladenhöhen aus Text
     2. buildDrawers(p): Korpus, Frontrahmen, Schubladen mit Auszug (jede einzeln klickbar, mit Klickpunkt)
   ===================================================================== */
import { THREE, MM, M, powder, block, plane, mesh, rbox, cyl, labelMaterial, mergeStatic, woodMaterial, clickTarget } from '../kit.js';
import { bin, rng } from './props.js';

/** „2 x 75, 4 x 100, 1 x 150 mm“ → [75, 75, 100, 100, 100, 100, 150] */
export function parseDrawerHeights(s, count, total) {
  const out = [];
  for (const m of String(s || '').matchAll(/(\d+)\s*[x×]\s*(\d+)/g)) for (let i = 0; i < Number(m[1]); i++) out.push(Number(m[2]));
  if (!out.length) { const single = /^\s*(\d+)\s*(mm)?\s*$/.exec(String(s || '')); const n = Math.max(1, count | 0 || 4); const h = single ? Number(single[1]) : Math.floor(total / n); for (let i = 0; i < n; i++) out.push(h); }
  return out.sort((a, b) => a - b);
}

export function buildDrawers(p) {
  const root = new THREE.Group(); root.name = 'Schubladenschrank';
  const W = p.width || 717, D = p.depth || 725, H = p.height || 800;
  const body = powder(p.bodyColor), front = powder(p.frontColor);
  const mobile = p.base === 'rollen';
  const cols = String(p.columns) === '2' ? 2 : 1;
  const anims = {}, hotspots = [];
  /* ---------- Unterbau ---------- */
  let y0 = 0;
  if (mobile) {
    // Lenkrollen Ø 100 mm (vorn mit Feststeller), Rollenplatte im Korpus
    y0 = 128;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (W / 2 - 60), z = sz * (D / 2 - 70);
      block(root, M.zinc, x - 34, x + 34, y0 - 8, y0, z - 34, z + 34, { r: 2 });
      block(root, M.zinc, x - 16, x + 16, 62, y0 - 8, z - 22, z + 22, { r: 3, name: 'Rollengabel' });
      const w = mesh(cyl(50, 32, 28), M.rubber, x, 50, z + 8); w.rotation.z = Math.PI / 2; root.add(w);
      const hub = mesh(cyl(22, 36, 20), M.plasticGrey, x, 50, z + 8); hub.rotation.z = Math.PI / 2; root.add(hub);
      if (sz > 0) { const br = mesh(rbox(40, 8, 46, 2), M.plasticBlack, x, 92, z + 52); br.rotation.x = -0.35; br.name = 'Feststeller'; root.add(br); }
    }
  } else {
    // geschlossener Sockel (zurückgesetzt) bzw. Bodenausgleich
    y0 = 0;
  }
  /* ---------- Korpus ---------- */
  const t = 1.5, fw = 20, topRail = 34, botRail = 26;
  const yb = y0, yt = H;
  block(root, body, -W / 2, -W / 2 + t, yb, yt, -D / 2, D / 2, { r: 0.8, name: 'Seitenwand links' });
  block(root, body, W / 2 - t, W / 2, yb, yt, -D / 2, D / 2, { r: 0.8, name: 'Seitenwand rechts' });
  block(root, body, -W / 2, W / 2, yt - t, yt, -D / 2, D / 2, { r: 1, name: 'Deckel' });
  block(root, body, -W / 2 + t, W / 2 - t, yb, yt, -D / 2, -D / 2 + t, { r: 0, name: 'Rückwand' });
  block(root, body, -W / 2, -W / 2 + fw, yb, yt, D / 2 - 20, D / 2, { r: 1 });
  block(root, body, W / 2 - fw, W / 2, yb, yt, D / 2 - 20, D / 2, { r: 1 });
  block(root, body, -W / 2 + fw, W / 2 - fw, yt - topRail, yt, D / 2 - 20, D / 2, { r: 1, name: 'Frontrahmen oben' });
  block(root, body, -W / 2 + fw, W / 2 - fw, yb, yb + botRail, D / 2 - 20, D / 2, { r: 1, name: 'Frontrahmen unten' });
  if (cols === 2) block(root, body, -10, 10, yb + botRail, yt - topRail, D / 2 - 20, D / 2, { r: 1, name: 'Mittelsteg' });
  /* Abdeckung: Stahl (Standard), Gummimatte in Stahlwanne (fahrbar), Multiplex */
  if (p.top === 'gummimatte') {
    block(root, body, -W / 2 - 4, W / 2 + 4, yt, yt + 10, -D / 2 - 4, D / 2 + 4, { r: 2 });
    for (const [a, b, c, d] of [[-W / 2 - 4, W / 2 + 4, -D / 2 - 4, -D / 2 + 4], [-W / 2 - 4, W / 2 + 4, D / 2 - 4, D / 2 + 4], [-W / 2 - 4, -W / 2 + 4, -D / 2, D / 2], [W / 2 - 4, W / 2 + 4, -D / 2, D / 2]]) block(root, body, a, b, yt + 10, yt + 26, c, d, { r: 1.5 });
    block(root, M.rubber, -W / 2 + 4, W / 2 - 4, yt + 10, yt + 16, -D / 2 + 4, D / 2 - 4, { r: 1, name: 'Gummimatte' });
    if (mobile) for (const sx of [-1, 1]) { const g = mesh(rbox(D * 0.5, 20, 20, 8), M.plasticGrey, sx * (W / 2 + 22), yt - 18, 0); g.rotation.y = Math.PI / 2; g.name = 'Schiebegriff'; root.add(g); for (const sz of [-1, 1]) block(root, M.plasticGrey, sx * (W / 2 + 2), sx * (W / 2 + 24), yt - 26, yt - 10, sz * D * 0.22 - 8, sz * D * 0.22 + 8, { r: 2 }); }
  } else if (p.top === 'multiplex') block(root, woodMaterial('buche'), -W / 2 - 2, W / 2 + 2, yt, yt + 30, -D / 2 - 2, D / 2 + 2, { r: 2, name: 'Abdeckplatte Multiplex' });
  /* ---------- Schubladen ---------- */
  const avail = yt - topRail - (yb + botRail) - 6;
  const heights = parseDrawerHeights(p.drawerHeights, p.drawers, avail);
  const perCol = cols === 2 ? Math.ceil(heights.length / 2) : heights.length;
  const colHeights = cols === 2 ? heights.slice(0, perCol) : heights;
  // Frontmaße auf die verfügbare Höhe skalieren (Katalogangaben sind Blendenhöhen inkl. Fuge)
  const sum = colHeights.reduce((s, h) => s + h, 0), k = avail / sum;
  const zF = D / 2 - 2, dd = D - 60;
  const groups = [];
  const r = rng(Math.round(W + H + heights.length));
  for (let c = 0; c < cols; c++) {
    const x0 = cols === 2 ? (c === 0 ? -W / 2 + fw + 3 : 13) : -W / 2 + fw + 3, x1 = cols === 2 ? (c === 0 ? -13 : W / 2 - fw - 3) : W / 2 - fw - 3;
    let y = yt - topRail - 3;
    colHeights.forEach((h0, i) => {
      const h = h0 * k, ya = y - h + 2, yz = y - 1.5;
      const g = new THREE.Group(); g.name = 'Schublade'; g.userData.dynamic = true; root.add(g);
      block(g, front, x0, x1, ya, yz, zF - 18, zF, { r: 1.2, name: 'Schubladenfront' });
      if (p.handle === 'etikett') {
        // Griff mit Etikettenfeld (SF): Aluminiumprofil über ca. 70 % der Breite, Etikett dahinter
        const hw = (x1 - x0) * 0.72, xc = (x0 + x1) / 2, hy = yz - 14;
        block(g, M.alu, xc - hw / 2, xc + hw / 2, hy - 9, hy + 9, zF, zF + 16, { r: 4, name: 'Griff mit Etikettenfeld' });
        block(g, M.paper, xc - hw / 2 + 8, xc + hw / 2 - 8, hy - 5, hy + 5, zF + 16, zF + 16.6, { r: 0 });
      } else {
        // durchgehende Aluminium-Griffleiste an der Oberkante der Front (wie Produktfoto)
        block(g, M.alu, x0 + 4, x1 - 4, yz - 24, yz, zF, zF + 15, { r: 5, name: 'Griffleiste' });
        block(g, M.plasticMatte, x0 + 30, x1 - 30, yz - 20, yz - 16, zF + 14.6, zF + 15.2, { r: 0 });
      }
      // Schubladenkasten mit Inhalt (nur sichtbar, wenn geöffnet)
      block(g, body, x0 + 8, x1 - 8, ya + 4, ya + 6, zF - dd, zF - 18, { r: 0 });
      block(g, body, x0 + 8, x0 + 10, ya + 4, ya + h * 0.7, zF - dd, zF - 18, { r: 0 }); block(g, body, x1 - 10, x1 - 8, ya + 4, ya + h * 0.7, zF - dd, zF - 18, { r: 0 });
      block(g, body, x0 + 8, x1 - 8, ya + 4, ya + h * 0.7, zF - dd, zF - dd + 2, { r: 0 });
      if (p.exampleContents && h > 60 && (x1 - x0) > 250) { const n = Math.floor((x1 - x0 - 30) / 110); for (let b2 = 0; b2 < n; b2++) { const bx = bin(100, Math.min(60, h * 0.55), 150, ['blau', 'rot', 'grau'][Math.floor(r() * 3)]); bx.position.set(MM(x0 + 20 + 50 + b2 * 110), MM(ya + 6), MM(zF - 120)); g.add(bx); } }
      // jede Schublade einzeln: Klick auf die Front oder den Punkt öffnet sie; die oberste links zeigt die Ansicht „offen“
      const num = groups.length + 1, id = 'schublade' + num, label = `Schublade ${num}`;
      hotspots.push(clickTarget(g, id, label, x0, x1, ya, yz, zF - 18, zF + 16, [(x0 + x1) / 2, (ya + yz - 24) / 2, zF + 3]));
      anims[id] = { label, group: 'schubladen', groupLabel: 'Schubladen', value: 0, openWithView: c === 0 && i === 0, set: v => { g.position.z = MM(dd * 0.75 * v); } };
      groups.push({ g, i, c, dd });
      y -= h;
    });
  }
  /* Zentralverriegelung oben rechts, Typenschild oben links */
  if (p.lock !== false) { const lx = W / 2 - fw - 40, ly = yt - topRail / 2; const c = mesh(cyl(9, 6, 20), M.chrome, lx, ly, D / 2 + 3); c.rotation.x = Math.PI / 2; root.add(c); block(root, M.plasticBlack, lx - 1.2, lx + 1.2, ly - 5, ly + 5, D / 2 + 6, D / 2 + 6.6, { r: 0.3 }); }
  if (p.nameplate !== false) plane(root, new THREE.PlaneGeometry(MM(58), MM(11)), labelMaterial('plate', { text: 'SCHÄFER' }), -W / 2 + fw + 40, yt - topRail / 2, D / 2 + 0.6);
  mergeStatic(root);
  root.userData.anims = anims;
  root.userData.hotspots = hotspots;
  root.userData.dims = { w: W, h: H + (p.top === 'gummimatte' ? 26 : p.top === 'multiplex' ? 30 : 0), d: D };
  root.userData.views = [
    { id: 'innen', name: 'Schublade offen', dir: [0.35, 0.55, 1], zoom: 0.95, open: true },
    { id: 'detail', name: 'Griffleiste & Schloss', dir: [0.45, 0.2, 1], zoom: 0.4, dy: MM(H) * 0.32, open: false },
  ];
  return root;
}
