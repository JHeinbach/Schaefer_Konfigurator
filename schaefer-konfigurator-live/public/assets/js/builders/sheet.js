/* =====================================================================
   Baukasten „Lochblech“
   ---------------------------------------------------------------------
   Inhalt
     1. buildSheet(p): ebene Bleche mit Rund-, Quadrat- oder Langlochung, gerade oder versetzt
   ===================================================================== */
import { THREE, MM, M, perforated, perfGeometry, block, plane, mesh, rbox, mergeStatic } from '../kit.js';

export function buildSheet(p) {
  const root = new THREE.Group(); root.name = 'Lochblech';
  const W = Math.min(3000, p.width || 1000), L = Math.min(4000, p.length || 2000), T = Math.max(0.5, p.thickness || 1.5), m = Math.max(0, p.margin || 20);
  const mat = { stahl: M.steel, verzinkt: M.zinc, edelstahl: M.stainless, alu: M.alu }[p.material] || M.zinc;
  const holeMat = perforated('', { shape: p.shape === 'quadrat' ? 'square' : p.shape === 'langloch' ? 'slot' : 'round', hole: p.hole || 5, pitch: p.pitch || 8, stagger: p.pattern !== 'gerade', metal: true }).clone();
  holeMat.color.copy(mat.color); holeMat.metalness = mat.metalness; holeMat.roughness = mat.roughness; holeMat.userData.tile = perforated('', { shape: p.shape === 'quadrat' ? 'square' : p.shape === 'langloch' ? 'slot' : 'round', hole: p.hole || 5, pitch: p.pitch || 8, stagger: p.pattern !== 'gerade', metal: true }).userData.tile;
  // Blech schräg an einem Gestell lehnend präsentiert (zeigt Lochbild und Dicke)
  const g = new THREE.Group(); g.rotation.x = -0.32; g.position.set(0, MM(30), MM(-L * 0.12)); root.add(g);
  // ungelochter Rand
  block(g, mat, -W / 2, W / 2, 0, m, -T / 2, T / 2, { r: 0 }); block(g, mat, -W / 2, W / 2, L - m, L, -T / 2, T / 2, { r: 0 });
  block(g, mat, -W / 2, -W / 2 + m, m, L - m, -T / 2, T / 2, { r: 0 }); block(g, mat, W / 2 - m, W / 2, m, L - m, -T / 2, T / 2, { r: 0 });
  // gelochtes Feld: Vorder- und Rückseite (Dicke über zwei Flächen angedeutet)
  const geo = perfGeometry(W - 2 * m, L - 2 * m, holeMat);
  plane(g, geo, holeMat, 0, L / 2, T / 2, [0, 0, 0], 'Lochfeld');
  plane(g, geo, holeMat, 0, L / 2, -T / 2, [0, Math.PI, 0]);
  // Ständer
  const stand = M.plasticBlack;
  for (const s of [-1, 1]) block(root, stand, s * W * 0.35 - 20, s * W * 0.35 + 20, 0, 40, MM(0) - 80, 260, { r: 4 });
  root.userData.dims = { w: W, h: Math.round(L * Math.cos(0.32)), d: Math.round(L * Math.sin(0.32)), extra: [] };
  root.userData.views = [{ id: 'detail', name: 'Lochbild', dir: [0.1, 0.25, 1], zoom: 0.14, dy: 0.1 }];
  root.userData.anims = {};
  return root;
}
