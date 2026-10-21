/* =====================================================================
   Baukasten „Büro-Container / Registratur“
   ---------------------------------------------------------------------
   Inhalt
     1. buildContainer(p): Roll-, Stand-, Hochcontainer und Hängeregistraturschrank
     2. Auszüge (jeder einzeln klickbar, mit Klickpunkt), Griffe, Abdeckplatte, Rollen
   ===================================================================== */
import { TEXTURES } from '/shared/surface-library.js';
import { THREE, MM, M, powder, block, mesh, rbox, cyl, woodMaterial, mergeStatic, clickTarget } from '../kit.js';
import { folder } from './props.js';

export function buildContainer(p) {
  const root = new THREE.Group(); root.name = 'Container';
  const type = p.type || 'roll';
  const W = p.width || 430, D = p.depth || 600;
  const reg = type === 'registratur';
  const H = p.height || (type === 'hoch' ? 1100 : reg ? 1320 : 600);
  const body = powder(p.bodyColor), front = powder(p.frontColor);
  const anims = {}, hotspots = [];
  const castors = type === 'roll' || type === 'hoch';
  const y0 = castors ? 65 : 30;
  const topT = p.topDecor && p.topDecor !== 'none' ? 25 : 0;
  const yb = H - topT;
  if (castors) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W / 2 - 50), z = sz * (D / 2 - 60);
    block(root, M.plasticBlack, x - 18, x + 18, 48, y0, z - 18, z + 18, { r: 3 });
    const w = mesh(cyl(25, 20, 18), M.plasticBlack, x, 26, z + 8); w.rotation.z = Math.PI / 2; root.add(w);
  } else for (const sx of [-1, 1]) for (const sz of [-1, 1]) root.add(mesh(cyl(16, y0, 14), M.plasticBlack, sx * (W / 2 - 40), y0 / 2, sz * (D / 2 - 40)));
  // Korpus (geschweißtes Stahlblech)
  block(root, body, -W / 2, W / 2, y0, yb, -D / 2, D / 2 - 20, { r: 2, name: 'Korpus' });
  if (topT) {
    const mat = { eiche: woodMaterial('eiche'), ahorn: woodMaterial('ahorn'), buche: woodMaterial('buche'), weiss: M.melamine('#EEEEEA'), grau: M.melamine('#CDD0CD') }[p.topDecor] || (TEXTURES[p.topDecor] ? woodMaterial(p.topDecor) : M.melamine('#EEEEEA'));
    block(root, mat, -W / 2 - 3, W / 2 + 3, yb, H, -D / 2 - 3, D / 2 + 3, { r: 2, name: 'Abdeckplatte' });
  }
  // Fronten
  const fz = D / 2 - 20;
  const layout = {
    u3: [['u', 70], [1, 1], [1, 1], [1, 1]], '4': [[1, 1], [1, 1], [1, 1], [1, 1]], '3': [[1, 1], [1, 1], [1, 1.4]],
    u2h: [['u', 70], [1, 1], ['h', 2.2]], h2: [['h', 1], ['h', 1]], h3: [['h', 1], ['h', 1], ['h', 1]], h4: [['h', 1], ['h', 1], ['h', 1], ['h', 1]],
  }[p.drawers] || [[1, 1], [1, 1], [1, 1]];
  const parts = type === 'hoch' ? [['a', 1]] : (reg && !String(p.drawers).startsWith('h') ? [['h', 1], ['h', 1], ['h', 1], ['h', 1]] : layout);
  const fixed = parts.filter(x => x[0] === 'u').reduce((s, x) => s + x[1], 0);
  const avail = yb - y0 - 8 - fixed - (parts.length - 1) * 4;
  const units = parts.filter(x => x[0] !== 'u').reduce((s, x) => s + x[1], 0);
  let y = yb - 4; const drawers = [];
  const cols = reg && p.bahnen === '2' ? 1 : 1;
  parts.forEach((pt, i) => {
    const h = pt[0] === 'u' ? pt[1] : avail * pt[1] / units;
    const g = new THREE.Group(); g.userData.dynamic = true; g.name = pt[0] === 'a' ? 'Apothekerauszug' : pt[0] === 'h' ? 'Hängeregistratur' : 'Schublade'; root.add(g);
    block(g, front, -W / 2 + 2, W / 2 - 2, y - h, y, fz, fz + 18, { r: 2, name: 'Front' });
    if (p.handle === 'griffnut') block(g, M.plasticBlack, -W / 2 + 10, W / 2 - 10, y - 14, y - 4, fz + 17, fz + 18.5, { r: 2 });
    else if (pt[0] !== 'u' || h > 60) { block(g, M.alu, -60, 60, y - Math.min(40, h / 2) - 6, y - Math.min(40, h / 2) + 6, fz + 32, fz + 42, { r: 4, name: 'Bügelgriff' }); for (const s of [-1, 1]) block(g, M.alu, s * 52 - 5, s * 52 + 5, y - Math.min(40, h / 2) - 5, y - Math.min(40, h / 2) + 5, fz + 18, fz + 34, { r: 2 }); }
    // Inhalt: Hängeregistratur zeigt Mappen
    if (pt[0] === 'h' || pt[0] === 'a') {
      block(g, M.zinc, -W / 2 + 14, W / 2 - 14, y - h + 6, y - h + 8, -D / 2 + 30, fz, { r: 0 });
      const n = Math.floor((D - 120) / 26);
      if (pt[0] === 'h' && p.exampleContents) for (let k = 0; k < n; k++) block(g, M.plastic(['#E8B800', '#C3262E', '#2F8A3C', '#1F5FB4'][k % 4]), -W / 2 + 22, W / 2 - 22, y - h + 30, y - 22, -D / 2 + 50 + k * 26, -D / 2 + 52 + k * 26, { r: 0 });
      else if (pt[0] === 'a' && p.exampleContents) for (let k = 0; k < 3; k++) for (let m = 0; m < 5; m++) { const f = folder(300, 60, 250, ['#1F5FB4', '#2B2D30', '#C3262E'][k]); f.rotation.y = Math.PI / 2; f.position.set(MM(0), MM(y0 + 20 + k * (H - y0) / 3.1), MM(-D / 2 + 70 + m * 66)); f.scale.setScalar(Math.min(1, (H / 3.3) / 320)); g.add(f); }
    }
    drawers.push({ g, i, d: D - 80, kind: pt[0], ya: y - h, yb: y });
    y -= h + 4;
  });
  if (p.lock) { const c = mesh(cyl(9, 8, 18), M.chrome, W / 2 - 40, yb - 25, fz + 20); c.rotation.x = Math.PI / 2; root.add(c); }
  // jeder Auszug einzeln: Klick auf die Front oder den Punkt; die Ansicht „offen“ zeigt den ersten großen Auszug (Mappen, Inhalt)
  const NAMES = { a: 'Apothekerauszug', h: 'Hängeregistratur', u: 'Utensilienschub', 1: 'Schublade' };
  const demo = drawers.find(x => x.kind === 'h' || x.kind === 'a') || drawers.find(x => x.kind !== 'u') || drawers[0];
  for (const dr of drawers) {
    const same = drawers.filter(x => x.kind === dr.kind), id = 'auszug' + (dr.i + 1);
    const label = NAMES[dr.kind] + (same.length > 1 ? ' ' + (same.indexOf(dr) + 1) : '');
    hotspots.push(clickTarget(dr.g, id, label, -W / 2 + 2, W / 2 - 2, dr.ya, dr.yb, fz, fz + 42, [W / 2 - 70, (dr.ya + dr.yb) / 2, fz + 20]));
    anims[id] = { label, group: 'auszuege', groupLabel: type === 'hoch' ? 'Auszug' : reg ? 'Auszüge' : 'Schubladen', value: 0, openWithView: dr === demo, set: v => { dr.g.position.z = MM(dr.d * 0.7 * v); } };
  }
  mergeStatic(root);
  root.userData.anims = anims; root.userData.hotspots = hotspots; root.userData.dims = { w: W, h: H, d: D };
  return root;
}
