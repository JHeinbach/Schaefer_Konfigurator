/* =====================================================================
   Requisiten für die Darstellung (nicht im Lieferumfang)
   ---------------------------------------------------------------------
   Inhalt
     1. Zufall mit festem Startwert (rng) – gleiche Szene bei gleicher Auswahl
     2. Sichtlagerkästen, Kartons, Ordner, Kanister, Flaschen, Fässer, Eimer, Werkzeug
     3. fillZone: Fach mit passenden Requisiten füllen
   ===================================================================== */
/* Ausstattungs-Requisiten für die Darstellung (Sichtlagerkästen, Kartons, Ordner, Kanister, Werkzeug …).
   Sie gehören nicht zum Lieferumfang und erscheinen nur zur Veranschaulichung. */
import { THREE, MM, M, block, mesh, rbox, cyl, extrude, powder } from '../kit.js';

export function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const BIN_COLORS = { blau: '#1F5FB4', rot: '#C3262E', gruen: '#2F8A3C', gelb: '#E8B800', grau: '#7F858B' };
const binCache = new Map();
/** Sichtlagerkasten (offene Front mit Griffmulde). Ursprung: Mitte unten, Öffnung nach +z. Maße in mm */
export function bin(w = 105, h = 75, d = 165, color = 'blau') {
  const key = [w, h, d, color].join('|');
  if (!binCache.has(key)) {
    const mat = M.plastic(BIN_COLORS[color] || color);
    const t = 2.2, front = h * 0.55;
    // Seitenprofil: hinten volle Höhe, vorne niedriger mit Schräge
    const side = extrude(s => { s.moveTo(0, 0); s.lineTo(d, 0); s.lineTo(d, front); s.lineTo(d * 0.72, h); s.lineTo(0, h); s.lineTo(0, 0); }, t, { bevel: 0.4 });
    side.rotateY(-Math.PI / 2); side.translate(0, 0, 0);
    binCache.set(key, { mat, side, t, front });
  }
  const { mat, side, t, front } = binCache.get(key);
  const g = new THREE.Group();
  const sL = new THREE.Mesh(side, mat); sL.position.set(MM(-w / 2 + t), 0, MM(-d / 2)); g.add(sL);
  const sR = new THREE.Mesh(side, mat); sR.position.set(MM(w / 2), 0, MM(-d / 2)); g.add(sR);
  block(g, mat, -w / 2, w / 2, 0, t, -d / 2, d / 2, { r: 0.6 });
  block(g, mat, -w / 2, w / 2, 0, h, -d / 2, -d / 2 + t, { r: 0.6 });
  block(g, mat, -w / 2, w / 2, 0, front, d / 2 - t, d / 2, { r: 0.6 });
  block(g, M.paper, -w * 0.28, w * 0.28, front * 0.45, front * 0.85, d / 2 + 0.2, d / 2 + 0.8, { r: 0 });   // Etikett
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
export function box(w, h, d, mat = M.cardboard) {
  const g = new THREE.Group(); block(g, mat, -w / 2, w / 2, 0, h, -d / 2, d / 2, { r: 2 });
  block(g, M.plastic('#C8B48A'), -w / 2 - 0.2, w / 2 + 0.2, h - 0.5, h + 0.3, -18, 18, { r: 0 });  // Klebeband
  return g;
}
export function caseBox(w, h, d, color = '#2B6CB0') {
  const g = new THREE.Group(); const m = M.plastic(color);
  block(g, m, -w / 2, w / 2, 0, h * 0.62, -d / 2, d / 2, { r: 6 });
  block(g, m, -w / 2 + 1, w / 2 - 1, h * 0.62, h, -d / 2 + 1, d / 2 - 1, { r: 6 });
  block(g, M.plasticBlack, -w * 0.3, w * 0.3, h * 0.55, h * 0.7, d / 2 - 1, d / 2 + 3, { r: 2 });
  block(g, M.plasticBlack, -w * 0.18, w * 0.18, h, h + 14, -6, 6, { r: 4 });
  return g;
}
export function folder(h = 318, w = 75, d = 285, color = '#1F5FB4') {
  const g = new THREE.Group(); const m = M.plastic(color);
  block(g, m, -w / 2, w / 2, 0, h, -d / 2, d / 2, { r: 3 });
  block(g, M.paper, -w / 2 + 6, w / 2 - 6, h * 0.55, h * 0.85, d / 2, d / 2 + 0.6, { r: 0 });
  const ring = mesh(cyl(9, 2, 18), M.chrome, 0, h * 0.18, d / 2 + 0.5); ring.rotation.x = Math.PI / 2; g.add(ring);
  return g;
}
export function canister(vol = 10, color = '#F2F2EE') {
  const s = Math.cbrt(vol / 10); const w = 240 * s, h = 320 * s, d = 160 * s;
  const g = new THREE.Group(); const m = M.plastic(color);
  block(g, m, -w / 2, w / 2, 0, h * 0.86, -d / 2, d / 2, { r: 14 * s });
  block(g, m, -w / 2 + 20 * s, -w / 2 + 70 * s, h * 0.86, h, -16 * s, 16 * s, { r: 6 * s });
  block(g, m, -w * 0.05, w / 2 - 18 * s, h * 0.86, h * 0.98, -12 * s, 12 * s, { r: 6 * s });
  g.add(mesh(cyl(18 * s, 26 * s, 16), M.plastic('#C3262E'), w / 2 - 34 * s, h * 0.9, 0));
  return g;
}
export function bottle(h = 260, color = '#2E7BD1') {
  const g = new THREE.Group(); const m = M.plastic(color);
  g.add(mesh(cyl(38, h * 0.72, 20), m, 0, h * 0.36, 0));
  g.add(mesh(cyl(14, h * 0.22, 14, 34), m, 0, h * 0.83, 0));
  g.add(mesh(cyl(15, 26, 12), M.plasticWhite, 0, h * 0.97, 0));
  return g;
}
export function drum(h = 880, r = 285, color = '#C3262E') {
  const g = new THREE.Group(); const m = powder('3000');
  g.add(mesh(cyl(r, h, 32), M.plastic(color), 0, h / 2, 0));
  for (const y of [h * 0.33, h * 0.66]) g.add(mesh(cyl(r + 4, 18, 32), m, 0, y, 0));
  return g;
}
export function bucket(color = '#1F5FB4') {
  const g = new THREE.Group(); g.add(mesh(cyl(150, 280, 28, 125), M.plastic(color), 0, 140, 0));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(MM(145), MM(3), 6, 24, Math.PI), M.steel); handle.position.y = MM(280); g.add(handle);
  return g;
}
/* Inhalt für Umwelt- und Gefahrstoffschränke – wie auf den SCHÄFER-Produktfotos: Ölflaschen, Kartuschen, weiße Eimer, Dosen, Kanister */
export function oilBottle(h = 240, color = '#5E6266', label = '#C3262E') {
  const g = new THREE.Group(); const m = M.plastic(color); const w = h * 0.42, d = h * 0.26;
  block(g, m, -w / 2, w / 2, 0, h * 0.78, -d / 2, d / 2, { r: 10 });
  block(g, m, -w / 2 + 8, w / 2 - w * 0.45, h * 0.78, h * 0.86, -d / 2 + 6, d / 2 - 6, { r: 8 });            // Griffpartie
  g.add(mesh(cyl(16, h * 0.12, 16), m, w * 0.22, h * 0.84, 0));
  g.add(mesh(cyl(18, h * 0.06, 16), M.plasticBlack, w * 0.22, h * 0.93, 0));
  block(g, M.plastic(label), -w / 2 - 0.4, w / 2 + 0.4, h * 0.2, h * 0.55, d / 2 - 1, d / 2 + 0.6, { r: 0 });   // Etikett
  block(g, M.paper, -w * 0.3, w * 0.3, h * 0.28, h * 0.45, d / 2 + 0.6, d / 2 + 1, { r: 0 });
  return g;
}
export function cartridge(color = '#C3262E') {
  const g = new THREE.Group();
  g.add(mesh(cyl(24, 190, 18), M.plastic('#F1F1EE'), 0, 95, 0));
  g.add(mesh(cyl(24.6, 120, 18), M.plastic(color), 0, 105, 0));                                              // Banderole
  g.add(mesh(cyl(9, 40, 12, 4), M.plastic('#F1F1EE'), 0, 210, 0));                                           // Düse
  return g;
}
export function pail(color = '#F3F3F0', label = null) {
  const g = new THREE.Group(); const m = M.plastic(color);
  g.add(mesh(cyl(150, 250, 32, 130), m, 0, 125, 0));
  g.add(mesh(cyl(156, 18, 32), m, 0, 250, 0));                                                               // Deckelrand
  if (label) g.add(mesh(cyl(141.5, 110, 32, 135.5), M.plastic(label), 0, 120, 0));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(MM(150), MM(2.5), 6, 24, Math.PI), M.steel); handle.position.y = MM(230); handle.rotation.x = -0.5; g.add(handle);
  return g;
}
export function tin(w = 165, h = 175, d = 110, color = '#7A4A23') {
  const g = new THREE.Group();
  block(g, M.steel, -w / 2, w / 2, 0, h, -d / 2, d / 2, { r: 3 });
  block(g, M.plastic(color), -w / 2 - 0.4, w / 2 + 0.4, h * 0.12, h * 0.88, -d / 2 - 0.4, d / 2 + 0.4, { r: 2 });
  block(g, M.paper, -w * 0.32, w * 0.32, h * 0.55, h * 0.75, d / 2 + 0.4, d / 2 + 0.8, { r: 0 });
  g.add(mesh(cyl(18, 14, 14), M.steel, w * 0.28, h + 7, 0));
  return g;
}
export function rollPaper() { const g = new THREE.Group(); const r = mesh(cyl(55, 230, 24), M.paper, 0, 115, 0); g.add(r); return g; }
/** Werkzeug für Lochwände: Schraubendreher, Zange, Hammer, Maulschlüssel (stark vereinfacht, aber erkennbar) */
export function tool(kind, r = Math.random) {
  const g = new THREE.Group();
  const grip = M.plastic(['#C3262E', '#E8B800', '#1F5FB4', '#2B2D30'][Math.floor(r() * 4)]);
  if (kind === 'schraubendreher') { g.add(mesh(cyl(11, 100, 12), grip, 0, -50, 0)); g.add(mesh(cyl(3, 120, 8), M.chrome, 0, -160, 0)); }
  else if (kind === 'zange') { for (const s of [-1, 1]) { const a = mesh(rbox(12, 120, 6, 2), grip, s * 10, -90, 0); a.rotation.z = s * 0.12; g.add(a); } g.add(mesh(rbox(22, 50, 8, 2), M.steel, 0, -10, 0)); }
  else if (kind === 'hammer') { g.add(mesh(rbox(26, 260, 18, 4), M.plastic('#2B2D30'), 0, -130, 0)); g.add(mesh(rbox(100, 30, 28, 3), M.steel, 0, 0, 0)); }
  else if (kind === 'schluessel') { g.add(mesh(rbox(16, 170, 5, 2), M.chrome, 0, -85, 0)); }
  else if (kind === 'bohrer') { g.add(mesh(rbox(60, 160, 70, 14), M.plastic('#1F5FB4'), 0, -40, 0)); g.add(mesh(rbox(40, 80, 50, 8), M.plastic('#202124'), 0, -140, 10)); g.add(mesh(cyl(6, 70, 10), M.chrome, 0, 30, 70)); g.children[2].rotation.x = Math.PI / 2; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** Fächer mit Beispielinhalt füllen. zone: { x0, x1, y, z0, z1, hMax } in mm */
export function fillZone(parent, kind, zone, seed = 1) {
  const r = rng(seed); const w = zone.x1 - zone.x0, d = zone.z1 - zone.z0, hMax = zone.hMax;
  if (hMax < 90 || w < 120) return;
  let x = zone.x0 + 12 + r() * 20;
  const place = (obj, ow, od) => { obj.position.set(MM(x + ow / 2), MM(zone.y), MM(zone.z0 + d / 2 + (r() - 0.5) * Math.max(0, d - od) * 0.3)); obj.rotation.y = (r() - 0.5) * 0.05; parent.add(obj); x += ow + 10 + r() * 30; };
  const fits = ow => x + ow < zone.x1 - 10;
  let guard = 0;
  while (x < zone.x1 - 80 && guard++ < 24) {
    if (r() < 0.18) { x += 60 + r() * 120; continue; }
    if (kind === 'material' || kind === 'werkzeug') {
      const pick = r();
      if (kind === 'werkzeug' && pick < 0.4) { const cw = 395, ch = Math.min(hMax - 20, 157 + r() * 60); if (!fits(cw) || ch < 100) break; place(caseBox(cw, ch, Math.min(d - 20, 295), ['#E3E5E2', '#2B6CB0', '#7BBF3A', '#2B2D30'][Math.floor(r() * 4)]), cw, 295); }
      else if (kind === 'werkzeug' && pick < 0.65) { const bw = 105; if (!fits(bw * 3)) break; for (let i = 0; i < 3; i++) { const b = bin(105, Math.min(75, hMax - 20), Math.min(165, d - 20), ['blau', 'rot', 'blau', 'grau'][Math.floor(r() * 4)]); b.position.set(MM(x + bw / 2), MM(zone.y), MM(zone.z1 - 90)); parent.add(b); x += bw + 2; } x += 20; }
      else { const bw = 180 + r() * 220, bh = Math.min(hMax - 15, 120 + r() * 200), bd = Math.min(d - 20, 200 + r() * 180); if (!fits(bw) || bh < 80) break; const b = box(bw, bh, bd, r() > 0.5 ? M.cardboard : M.cardboardDark); place(b, bw, bd); if (r() > 0.6 && hMax - bh > 140) { const b2 = box(bw * 0.8, Math.min(hMax - bh - 20, 140), bd * 0.8); b2.position.copy(b.position); b2.position.y += MM(bh); parent.add(b2); } }
    } else if (kind === 'ordner') {
      const n = 4 + Math.floor(r() * 6); const col = ['#1F5FB4', '#2B2D30', '#C3262E', '#E8B800', '#2F8A3C', '#7F858B'][Math.floor(r() * 6)];
      if (hMax < 330) break;
      for (let i = 0; i < n && fits(80); i++) { const f = folder(318, 75, Math.min(285, d - 20), col); f.position.set(MM(x + 37), MM(zone.y), MM(zone.z0 + d / 2)); parent.add(f); x += 78; }
      x += 30 + r() * 80;
    } else if (kind === 'chemie') {
      // je Ebene ein typisches Sortiment wie auf den Produktfotos: Ölflaschen + Kartuschen · weiße Eimer · Dosen + Kanister
      const row = seed % 3, zc = zone.z0 + d / 2;
      if (row === 0) {
        for (let i = 0; i < 3 && fits(110); i++) { const b = oilBottle(Math.min(250, hMax - 20), ['#6A6F73', '#2A2C2F', '#E9EAE6'][i % 3], ['#C3262E', '#1F5FB4', '#E8B800'][Math.floor(r() * 3)]); b.position.set(MM(x + 52), MM(zone.y), MM(zc)); parent.add(b); x += 108; }
        for (let i = 0; i < 6 && fits(55) && hMax > 240; i++) { const c = cartridge(['#C3262E', '#C3262E', '#E8B800', '#F1F1EE'][Math.floor(r() * 4)]); c.position.set(MM(x + 26), MM(zone.y), MM(zc + 40)); parent.add(c); x += 52; }
        x += 40;
      } else if (row === 1) {
        if (hMax < 290 || !fits(320)) break; const pl = pail('#F3F3F0', r() > 0.6 ? '#E8EAE6' : null); pl.position.set(MM(x + 156), MM(zone.y), MM(zc)); parent.add(pl); x += 330;
      } else {
        const pick = r();
        if (pick < 0.45 && hMax > 200) { if (!fits(170)) break; const t = tin(165, Math.min(185, hMax - 20), 115, ['#7A4A23', '#2F6B3A', '#7A4A23'][Math.floor(r() * 3)]); place(t, 170, 115); }
        else if (pick < 0.75) { const c = canister(hMax > 380 ? 10 : 5, ['#4B3FA6', '#F2F2EE', '#2E7BD1'][Math.floor(r() * 3)]); if (!fits(240)) break; place(c, 240, 160); }
        else { if (hMax < 290 || !fits(320)) break; const pl = pail('#F3F3F0', '#C3262E'); pl.position.set(MM(x + 156), MM(zone.y), MM(zc)); parent.add(pl); x += 330; }
      }
    } else if (kind === 'putz') {
      const pick = r();
      if (pick < 0.35 && hMax > 300) { if (!fits(300)) break; const b = bucket(['#1F5FB4', '#C3262E'][Math.floor(r() * 2)]); b.position.set(MM(x + 150), MM(zone.y), MM(zone.z0 + d / 2)); parent.add(b); x += 320; }
      else if (pick < 0.7) { for (let i = 0; i < 2 && fits(120); i++) { const p = rollPaper(); p.position.set(MM(x + 55), MM(zone.y), MM(zone.z0 + d / 2)); parent.add(p); x += 115; } }
      else { for (let i = 0; i < 2 && fits(80); i++) { const b = bottle(Math.min(260, hMax - 20), ['#2F8A3C', '#2E7BD1'][i % 2]); b.position.set(MM(x + 40), MM(zone.y), MM(zone.z0 + d / 2)); parent.add(b); x += 85; } }
    } else break;
  }
}
