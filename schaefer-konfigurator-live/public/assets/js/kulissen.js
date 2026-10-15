/* =====================================================================
   Kulissen – belebte Räume für die Bühne (nur Darstellung, keine Artikel)
   Die Requisiten stehen links und rechts des Produkts an der Rückwand und
   nie zwischen Kamera und Produkt: alle festen Ansichten blicken von vorn
   bzw. von rechts vorn, deshalb bleibt der Bereich vor dem Produkt frei.
   Alles prozedural (Maße in Metern, Baukasten-Helfer in Millimetern);
   statische Teile gleichen Materials werden zusammengefasst (wenige Zeichenaufrufe).
   ---------------------------------------------------------------------
   Inhalt
     1. Hilfen: Quader in Metern, weicher Bodenschatten, Schrift auf Leinwand, Materialien
     2. Werkhalle: Schwerlastregal mit Paletten, Werkbank mit Lochwand, Stahlstützen mit
        Anfahrschutz, Fässer auf Auffangwanne, Hubwagen mit Palette, Bodenmarkierung, Feuerlöscher
     3. Sozialraum: Holzlamellenwand, Sitzbank mit Tasche, Helm und Handtüchern, Garderobenleiste
        mit Jacken, Pflanze, Spiegel mit Hinterleuchtung, Wanduhr, Fußmatte
     4. buildSet(kind, frame): Requisiten um das Produkt anordnen; disposeSet(group)
   ===================================================================== */
import { THREE, M, block, mesh, cyl, rbox, powder, woodMaterial, perforated, perfGeometry, mergeStatic } from './kit.js';
import { box as carton, bin, drum, canister, caseBox, tool, rng } from './builders/props.js';
import { jacket, helmet, shoes } from './builders/garderobe.js';

/* ---------- 1. Hilfen ---------- */
// Quader in Metern (Ecke zu Ecke), r = Kantenradius in mm
const B = (p, mat, x0, x1, y0, y1, z0, z1, r = 0) => block(p, mat, x0 * 1000, x1 * 1000, y0 * 1000, y1 * 1000, z0 * 1000, z1 * 1000, { r });
const own = m => { m.userData.ownMaterial = true; m.userData.keep = true; return m; };
function place(parent, obj, x, y, z, ry = 0) { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; }
const cyl3 = (r, h, seg, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };

// weicher Bodenschatten unter Requisiten außerhalb der Schattenkarte (Rechteck mit weichem Rand)
let blobTex = null;
function blob(parent, w, d, x, z, opacity = 0.42) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.filter = 'blur(12px)'; g.fillStyle = '#fff'; g.fillRect(26, 26, 76, 76);
    blobTex = new THREE.CanvasTexture(c);
  }
  const m = own(new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity, alphaMap: blobTex, depthWrite: false })));
  m.position.set(x, 0.0012, z); m.renderOrder = 1; m.userData.noAO = true; m.name = 'Bodenschatten'; parent.add(m); return m;
}
// Fläche mit gezeichnetem Inhalt (Schrift, Schilder, Zifferblatt)
function canvasPlane(w, h, px, draw, { basic = false, transparent = false } = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d'), c.width, c.height);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = basic ? new THREE.MeshBasicMaterial({ map: tex, transparent }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, transparent });
  mat.userData.disposeMap = true;
  const m = own(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)); m.receiveShadow = true; return m;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const std = o => new THREE.MeshStandardMaterial(o), phys = o => new THREE.MeshPhysicalMaterial(o);
  MAT = {
    rack: powder('5010'), beam: phys({ name: 'Traverse orange', color: '#E0661C', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    column: powder('7016'), steelDark: powder('7021'), frame: powder('7035'), blue: powder('5010'), black: powder('9005'),
    yellow: std({ name: 'Signalgelb', color: '#F0B400', roughness: 0.5 }), floorLine: std({ name: 'Bodenmarkierung', color: '#EDB300', roughness: 0.62 }),
    hazard: null, pallet: woodMaterial('ahorn'), beech: woodMaterial('buche'), oak: woodMaterial('eiche'),
    peg: perforated('7035', { shape: 'square', hole: 10, pitch: 38, side: THREE.FrontSide }),
    felt: std({ name: 'Akustikfilz', color: '#2B2C2E', roughness: 0.98 }),
    red: phys({ name: 'Rot lackiert', color: '#C3262E', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    truck: phys({ name: 'Hubwagen', color: '#C8102E', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    rubber: M.rubber, chrome: M.chrome, steel: M.steel, alu: M.alu,
    mat: std({ name: 'Bodenmatte', color: '#34373A', roughness: 0.95 }),
    pot: phys({ name: 'Pflanzgefäß', color: '#3B3E42', roughness: 0.55, clearcoat: 0.2 }), soil: std({ name: 'Erde', color: '#3A2B20', roughness: 1 }),
    stem: std({ name: 'Stamm', color: '#6E5A3E', roughness: 0.8 }),
    leaf: phys({ name: 'Blatt', color: '#ffffff', roughness: 0.5, sheen: 0.4, sheenColor: '#9FD18B', side: THREE.DoubleSide }),
    mirror: std({ name: 'Spiegel', color: '#FFFFFF', metalness: 1, roughness: 0.035, envMapIntensity: 1.1 }),
    glow: new THREE.MeshBasicMaterial({ name: 'Lichtband', color: new THREE.Color('#FFF4E2').multiplyScalar(1.5), toneMapped: false }),
    bag: phys({ name: 'Sporttasche', color: '#22324A', roughness: 0.7, sheen: 0.5, sheenColor: '#4A6080' }),
    towelA: std({ name: 'Handtuch', color: '#E9E3D6', roughness: 1 }), towelB: std({ name: 'Handtuch', color: '#8FB0C6', roughness: 1 }),
    film: phys({ name: 'Stretchfolie', color: '#EEF3F6', roughness: 0.18, transparent: true, opacity: 0.28, depthWrite: false }),
  };
  // Anfahrschutz: gelb-schwarze Schrägstreifen
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#F0B400'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1C1D1F';
  for (let i = -256; i < 512; i += 96) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 48, 0); g.lineTo(i + 48 - 256, 256); g.lineTo(i - 256, 256); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  MAT.hazard = std({ name: 'Anfahrschutz', map: t, roughness: 0.5 });
  return MAT;
}

/* ---------- 2. Werkhalle ---------- */
// Europalette 1200 × 800 × 144 mm, Ursprung Mitte unten, Länge entlang z
function pallet(m) {
  const g = new THREE.Group(); g.name = 'Europalette';
  for (const x of [-0.35, 0, 0.35]) B(g, m.pallet, x - 0.05, x + 0.05, 0, 0.022, -0.6, 0.6);
  for (const x of [-0.35, 0, 0.35]) for (const z of [-0.55, 0, 0.55]) B(g, m.pallet, x - 0.05, x + 0.05, 0.022, 0.1, z - 0.05, z + 0.05);
  for (const z of [-0.55, 0, 0.55]) B(g, m.pallet, -0.4, 0.4, 0.1, 0.122, z - 0.05, z + 0.05);
  for (const x of [-0.35, -0.175, 0, 0.175, 0.35]) B(g, m.pallet, x - (Math.abs(x) > 0.3 ? 0.05 : 0.0725), x + (Math.abs(x) > 0.3 ? 0.05 : 0.0725), 0.122, 0.144, -0.6, 0.6);
  return g;
}
// Ladung: Kartons in Lagen (zufällig, aber fest je Startwert), optional mit Stretchfolie
function cartonLoad(m, r, layers = 2, wrap = false) {
  const g = new THREE.Group(); g.name = 'Ladung';
  const cols = [[-0.2, 0.2], [-0.4, 0, 0.4]];
  let y = 0;
  for (let l = 0; l < layers; l++) {
    const h = 0.24 + Math.round(r() * 3) * 0.06;
    for (const x of cols[0]) for (const z of cols[1]) {
      if (l === layers - 1 && r() < 0.18) continue;
      const c = carton(392 - r() * 10, h * 1000 - 4, 392 - r() * 10, r() < 0.3 ? M.cardboardDark : M.cardboard);
      place(g, c, x + (r() - 0.5) * 0.012, y, z + (r() - 0.5) * 0.012, (r() - 0.5) * 0.04);
    }
    y += h;
  }
  if (wrap) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.82, y * 0.92, 1.22), m.film); f.position.y = y * 0.46; f.renderOrder = 2; g.add(f); }
  g.userData.h = y; return g;
}
function binLoad(r) {
  const g = new THREE.Group(); const colors = ['blau', 'blau', 'rot', 'gelb', 'gruen', 'grau'];
  const c = colors[Math.floor(r() * colors.length)];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const b = bin(230, 150, 350, c); place(g, b, -0.26 + i * 0.26, 0, -0.42 + k * 0.28, Math.PI); }
  return g;
}
// Schwerlastregal: Rahmen (blau, mit Diagonalen), Traversen (orange), Palettenplätze je Ebene
function rack(m, bays, r, { W = 2.7, D = 1.1, H = 4.0, levels = [1.42, 2.72] } = {}) {
  const g = new THREE.Group(); g.name = 'Schwerlastregal';
  const post = 0.09, tot = bays * W + (bays + 1) * post;
  for (let i = 0; i <= bays; i++) {
    const x = i * (W + post);
    for (const z of [0.04, D - 0.04 - 0.07]) B(g, m.rack, x, x + post, 0, H, z, z + 0.07, 2);
    B(g, m.steelDark, x - 0.02, x + post + 0.02, 0, 0.008, 0.02, D - 0.02);   // Fußplatten
    // Rahmenverband: Querstreben und Diagonalen
    const steps = Math.round(H / 0.6);
    for (let s = 0; s < steps; s++) {
      const y0 = 0.15 + s * (H - 0.3) / steps, y1 = y0 + (H - 0.3) / steps;
      const len = Math.hypot(D - 0.18, y1 - y0), br = new THREE.Mesh(new THREE.BoxGeometry(0.03, len, 0.022), m.rack);
      br.position.set(x + post / 2, (y0 + y1) / 2, D / 2); br.rotation.x = (s % 2 ? 1 : -1) * Math.atan2(D - 0.18, y1 - y0); br.castShadow = br.receiveShadow = true; g.add(br);
      B(g, m.rack, x + post / 2 - 0.015, x + post / 2 + 0.015, y0 - 0.012, y0 + 0.012, 0.11, D - 0.11);
    }
  }
  for (let b = 0; b < bays; b++) {
    const xa = post + b * (W + post), xb = xa + W;
    for (const y of levels) for (const z of [0.02, D - 0.02 - 0.05]) B(g, m.beam, xa, xb, y - 0.12, y, z, z + 0.05, 3);
    // Palettenplätze: Boden + Ebenen; 3 Paletten je Feld (800 breit)
    for (const y of [0, ...levels]) for (let k = 0; k < 3; k++) {
      if (y > 0 && r() < 0.12) continue;
      const cx = xa + 0.08 + 0.4 + k * 0.89, cz = D / 2, pl = pallet(m);
      place(g, pl, cx, y, cz);
      const roll = r(), hMax = (y === 0 ? levels[0] : y === levels[0] ? levels[1] - levels[0] : H - levels[1] + 0.4) - 0.32;
      if (roll < 0.62) { const ld = cartonLoad(m, r, Math.max(1, Math.min(3, Math.floor(hMax / 0.42))), roll < 0.25); place(g, ld, cx, y + 0.144, cz); }
      else if (roll < 0.82) place(g, binLoad(r), cx, y + 0.144, cz);
      else if (y === 0) { for (const dz of [-0.3, 0.3]) place(g, drum(880, 285, ['#1F5FB4', '#2E7D32', '#7F858B'][Math.floor(r() * 3)]), cx, 0.144, cz + dz); }
    }
  }
  g.userData.w = tot; g.userData.d = D;
  return g;
}
// Stahlstütze HEB 300 mit gelb-schwarzem Anfahrschutz
function column(m, H) {
  const g = new THREE.Group(); g.name = 'Stahlstütze';
  B(g, m.column, -0.15, 0.15, 0, H, 0, 0.019); B(g, m.column, -0.15, 0.15, 0, H, 0.281, 0.3); B(g, m.column, -0.0055, 0.0055, 0, H, 0.019, 0.281);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.8, 0.34), m.hazard); guard.position.set(0, 0.4, 0.15); guard.castShadow = guard.receiveShadow = true; g.add(guard);
  return g;
}
// Werkbank mit Schubladenblock, darüber Lochwand mit Werkzeug; Ursprung hinten links am Boden
function workbench(m, r, W = 1.6, D = 0.75, H = 0.88) {
  const g = new THREE.Group(); g.name = 'Werkbank';
  for (const x of [0.03, W - 0.09]) for (const z of [0.04, D - 0.1]) B(g, m.frame, x, x + 0.06, 0, H - 0.04, z, z + 0.06, 2);
  for (const z of [0.04, D - 0.1]) B(g, m.frame, 0.03, W - 0.03, 0.12, 0.17, z, z + 0.06, 2);
  B(g, m.beech, 0, W, H - 0.04, H, 0, D, 2.5);
  // Schubladenblock rechts
  const x0 = W - 0.66, x1 = W - 0.1;
  B(g, m.frame, x0, x1, 0.12, H - 0.05, 0.08, D - 0.02, 2);
  const fronts = [0.17, 0.17, 0.2, 0.2], gap = 0.008; let y = H - 0.06;
  for (const h of fronts) { B(g, m.blue, x0 + 0.012, x1 - 0.012, y - h + gap, y, D - 0.02, D - 0.002, 1.5); B(g, m.alu, x0 + 0.08, x1 - 0.08, y - 0.04, y - 0.022, D - 0.002, D + 0.012, 3); y -= h; }
  // Lochwand mit dunkler Rückwand und Rahmen
  const pw = W, ph = 0.95, py = H + 0.18;
  const back = own(new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ color: '#2F3235', roughness: 0.9 }))); back.position.set(pw / 2, py + ph / 2, 0.004); g.add(back);
  const peg = new THREE.Mesh(perfGeometry(pw * 1000, ph * 1000, m.peg), m.peg); peg.position.set(pw / 2, py + ph / 2, 0.022); peg.castShadow = true; peg.receiveShadow = true; peg.userData.keep = true; g.add(peg);
  for (const [a, b, c, d] of [[0, pw, py - 0.02, py], [0, pw, py + ph, py + ph + 0.02], [0, 0.02, py, py + ph], [pw - 0.02, pw, py, py + ph]]) B(g, m.frame, a, b, c, d, 0, 0.03, 1);
  const kinds = ['hammer', 'zange', 'schraubendreher', 'schraubendreher', 'schluessel', 'zange', 'schluessel', 'schraubendreher', 'hammer'];
  kinds.forEach((k, i) => { const t = tool(k, r); place(g, t, 0.12 + i * (pw - 0.24) / (kinds.length - 1), py + ph - 0.08, 0.05, 0); t.rotation.x = -0.04; });
  for (let i = 0; i < 5; i++) place(g, bin(105, 75, 165, ['blau', 'rot', 'gelb', 'blau', 'grau'][i]), 0.2 + i * 0.13, py + 0.08, 0.1);
  B(g, m.frame, 0.12, 0.85, py + 0.06, py + 0.08, 0.025, 0.2, 1);   // Ablage für Kästen
  // auf der Platte: Schraubstock, Werkzeugkoffer, Kanister
  const vice = new THREE.Group(); B(vice, m.blue, -0.09, 0.09, 0, 0.08, -0.1, 0.1, 6); B(vice, m.blue, -0.08, 0.08, 0.08, 0.15, 0.04, 0.12, 4); B(vice, m.blue, -0.08, 0.08, 0.08, 0.15, -0.08, 0.0, 4); B(vice, m.chrome, -0.005, 0.005, 0.1, 0.11, 0.12, 0.3, 4);
  place(g, vice, 0.22, H, D - 0.18);
  place(g, caseBox(420, 200, 220, '#C3262E'), 0.75, H, 0.3, -0.2);
  place(g, canister(5, '#F2F2EE'), W - 0.25, H, 0.25, 0.4);
  return g;
}
// Auffangwanne mit zwei Fässern
function spillPallet(m) {
  const g = new THREE.Group(); g.name = 'Auffangwanne';
  B(g, m.yellow, -0.62, 0.62, 0.1, 0.33, -0.42, 0.42, 8);
  for (let i = 0; i < 13; i++) B(g, m.black, -0.6 + i * 0.1, -0.58 + i * 0.1, 0.33, 0.345, -0.4, 0.4);
  for (const x of [-0.5, 0.5]) B(g, m.yellow, x - 0.08, x + 0.08, 0, 0.1, -0.4, 0.4, 3);
  place(g, drum(880, 285, '#1F5FB4'), -0.31, 0.345, 0); place(g, drum(880, 285, '#C3262E'), 0.31, 0.345, 0);
  return g;
}
// Handhubwagen mit Gabeln (unter einer Palette), Deichsel schräg
function palletTruck(m) {
  const g = new THREE.Group(); g.name = 'Hubwagen';
  for (const x of [-0.24, 0.24]) { B(g, m.truck, x - 0.08, x + 0.08, 0.035, 0.09, -0.58, 0.55, 4); g.add(cyl3(0.04, 0.07, 20, m.rubber, x, 0.04, -0.52)); g.children.at(-1).rotation.z = Math.PI / 2; }
  B(g, m.truck, -0.33, 0.33, 0.035, 0.18, 0.55, 0.75, 8);
  const pump = cyl3(0.065, 0.36, 24, m.truck, 0, 0.32, 0.68); g.add(pump);
  const wheel = cyl3(0.1, 0.06, 28, m.rubber, 0, 0.1, 0.72); wheel.rotation.z = Math.PI / 2; g.add(wheel);
  const arm = new THREE.Group(); arm.position.set(0, 0.5, 0.68); arm.rotation.x = 0.42; g.add(arm);
  arm.add(cyl3(0.016, 1.0, 14, m.truck, 0, 0.5, 0));
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 10, 28, Math.PI), m.truck); loop.position.set(0, 1.0, 0); loop.castShadow = true; arm.add(loop);
  const grip = cyl3(0.02, 0.22, 14, m.rubber, 0, 1.11, 0); grip.rotation.z = Math.PI / 2; arm.add(grip);
  arm.userData.dynamic = true;
  return g;
}
function extinguisher(m) {
  const g = new THREE.Group(); g.name = 'Feuerlöscher';
  g.add(cyl3(0.08, 0.46, 32, m.red, 0, 0.23, 0)); g.add(cyl3(0.08, 0.04, 32, m.red, 0, 0.47, 0)); g.children.at(-1).scale.set(1, 1, 1);
  B(g, m.black, -0.02, 0.02, 0.48, 0.55, -0.02, 0.02, 3); B(g, m.black, -0.07, 0.03, 0.55, 0.57, -0.015, 0.015, 3);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.02, 0.53, 0), new THREE.Vector3(0.1, 0.45, 0.03), new THREE.Vector3(0.1, 0.2, 0.06)]), 16, 0.009, 8), m.rubber); hose.castShadow = true; g.add(hose);
  return g;
}
function buildHalle(m, f, r) {
  const g = new THREE.Group(); g.name = 'Werkhalle';
  const { x0, x1, zb, zf, cx, R, H } = f, gap = 0.62;
  // links: Schwerlastregal (2 Felder), Stütze zwischen Regal und Produkt
  const rk = rack(m, 2, r), rw = rk.userData.w;
  place(g, rk, x0 - gap - 0.62 - rw, 0, zb + 0.06);
  blob(g, rw + 0.5, 1.5, x0 - gap - 0.62 - rw / 2, zb + 0.6, 0.38);
  place(g, column(m, H), x0 - gap - 0.22, 0, zb);
  // rechts: Werkbank mit Lochwand, Feuerlöscher, Auffangwanne mit Fässern, zweite Stütze
  const wbX = x1 + gap;
  place(g, workbench(m, r), wbX, 0, zb + 0.01); blob(g, 1.9, 1.0, wbX + 0.8, zb + 0.4, 0.36);
  const ex = extinguisher(m); place(g, ex, wbX + 1.82, 0.62, zb + 0.09);
  const exSign = canvasPlane(0.2, 0.2, 256, (x, w, h) => { x.fillStyle = '#C3262E'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `800 ${h * 0.62}px Inter, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('F', w / 2, h * 0.54); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20); });
  place(g, exSign, wbX + 1.82, 1.42, zb + 0.004);
  B(g, m.black, wbX + 1.76, wbX + 1.88, 0.95, 1.05, zb, zb + 0.06, 2);
  place(g, spillPallet(m), wbX + 2.75, 0, zb + 0.5); blob(g, 1.5, 1.1, wbX + 2.75, zb + 0.5, 0.4);
  place(g, column(m, H), wbX + 3.75, 0, zb);
  // vorne links: Hubwagen unter einer Palette mit foliierter Ladung (nicht zwischen Kamera und Produkt)
  const px = x0 - gap - 1.25, pz = zf + 1.05;
  const tr = new THREE.Group(); place(g, tr, px, 0, pz, 0.32);
  tr.add(palletTruck(m)); const pl = pallet(m); pl.position.y = 0.09; tr.add(pl);
  const ld = cartonLoad(m, r, 3, true); ld.position.y = 0.234; tr.add(ld);
  blob(g, 1.2, 1.7, px, pz, 0.45);
  // Bodenmarkierung: Gehweg vor der Regalzone und Fahrweg vor dem Produkt
  const line = (xa, xb, za, zbb) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, zbb - za).rotateX(-Math.PI / 2), m.floorLine); p.position.set((xa + xb) / 2, 0.0016, (za + zbb) / 2); p.receiveShadow = true; p.userData.noAO = true; p.userData.keep = true; g.add(p); };
  const zl = zb + 1.35; line(cx - R, x0 - gap + 0.1, zl, zl + 0.1);
  const zw = zf + 0.55; line(cx - R, cx + R, zw, zw + 0.1);
  line(cx - R, cx + R, zw + 1.6, zw + 1.7);
  // Hallenbeschriftung über dem Regal
  const sign = canvasPlane(3.4, 0.9, 2048, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#0E4C92'; x.font = `800 ${h * 0.74}px Inter, Arial, sans-serif`; x.textBaseline = 'middle'; x.fillText('HALLE 3', 0, h * 0.54); x.fillStyle = '#F0B400'; x.fillRect(w * 0.73, h * 0.2, w * 0.27, h * 0.66); x.fillStyle = '#1C1D1F'; x.font = `700 ${h * 0.32}px Inter, Arial, sans-serif`; x.fillText('LAGER', w * 0.76, h * 0.54); }, { transparent: true });
  place(g, sign, x0 - gap - 0.62 - rw / 2, Math.min(H - 0.8, 4.6), zb + 0.004);
  return g;
}

/* ---------- 3. Sozialraum ---------- */
// Blatt einer Geigenfeige: Umriss als Kurve, längs gewölbt und an der Mittelrippe gefaltet
let leafGeo = null;
function leafGeometry() {
  if (leafGeo) return leafGeo;
  const s = new THREE.Shape(); s.moveTo(0, 0);
  s.bezierCurveTo(0.06, 0.02, 0.05, 0.1, 0.08, 0.16); s.bezierCurveTo(0.12, 0.24, 0.09, 0.3, 0, 0.32);
  s.bezierCurveTo(-0.09, 0.3, -0.12, 0.24, -0.08, 0.16); s.bezierCurveTo(-0.05, 0.1, -0.06, 0.02, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.55 * y * y - 0.22 * Math.abs(x) + 0.04 * Math.sin(y * 30) * x); }
  g.computeVertexNormals(); g.userData.shared = true;
  return (leafGeo = g);
}
function plant(m, r, H = 1.65) {
  const g = new THREE.Group(); g.name = 'Pflanze';
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.44, 48), m.pot); pot.position.y = 0.22; pot.castShadow = pot.receiveShadow = true; g.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.012, 40), m.soil); soil.position.y = 0.41; g.add(soil);
  const leaves = [], q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), mtx = new THREE.Matrix4();
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + r() * 0.6, lean = 0.08 + r() * 0.1, top = H * (0.82 + r() * 0.18);
    const pts = [new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(Math.cos(a) * lean * 0.3, 0.4 + (top - 0.4) * 0.4, Math.sin(a) * lean * 0.3), new THREE.Vector3(Math.cos(a) * lean, top, Math.sin(a) * lean)];
    const curve = new THREE.CatmullRomCurve3(pts), stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.012, 8), m.stem); stem.castShadow = true; g.add(stem);
    const n = 13 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const t = 0.32 + 0.68 * (i / (n - 1)), p = curve.getPoint(t), yaw = i * 2.4 + k + r() * 0.6, tilt = 1.25 - t * 0.75 + (r() - 0.5) * 0.3, sc = 0.75 + t * 0.45 + r() * 0.15;
      e.set(tilt, yaw, (r() - 0.5) * 0.4, 'YXZ'); q.setFromEuler(e); s3.setScalar(sc);
      leaves.push(mtx.clone().compose(p, q, s3));
    }
  }
  const im = new THREE.InstancedMesh(leafGeometry(), m.leaf, leaves.length); im.name = 'Blätter';
  const col = new THREE.Color();
  leaves.forEach((mm, i) => { im.setMatrixAt(i, mm); col.setHSL(0.27 + r() * 0.05, 0.42 + r() * 0.15, 0.2 + r() * 0.1); im.setColorAt(i, col); });
  im.castShadow = true; im.receiveShadow = true; im.userData.keep = true; im.userData.instanced = true; g.add(im);
  return g;
}
function sportsBag(m) {
  const g = new THREE.Group(); g.name = 'Sporttasche';
  g.add(mesh(rbox(560, 270, 300, 70), m.bag, 0, 135, 0));
  g.add(mesh(rbox(470, 10, 26, 4), M.plasticBlack, 0, 272, 0));
  g.add(mesh(rbox(230, 150, 30, 30), m.bag, 0, 120, 160));
  for (const x of [-0.08, 0.08]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 10, 24, Math.PI), M.plasticBlack); h.position.set(x, 0.27, 0); h.rotation.y = Math.PI / 2; h.castShadow = true; g.add(h); }
  return g;
}
function clock() {
  const g = new THREE.Group(); g.name = 'Wanduhr';
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 64), M.plasticBlack); rim.rotation.x = Math.PI / 2; rim.position.z = 0.02; rim.castShadow = true; g.add(rim);
  const face = canvasPlane(0.29, 0.29, 512, (x, w) => {
    const c = w / 2; x.fillStyle = '#FAFAF8'; x.beginPath(); x.arc(c, c, c, 0, Math.PI * 2); x.fill();
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 0.05 : 0.13; x.strokeStyle = '#1C1D1F'; x.lineWidth = i % 5 ? 4 : 12; x.beginPath(); x.moveTo(c + Math.sin(a) * c * 0.9, c - Math.cos(a) * c * 0.9); x.lineTo(c + Math.sin(a) * c * (0.9 - l), c - Math.cos(a) * c * (0.9 - l)); x.stroke(); }
    const hand = (a, l, wd, col) => { x.strokeStyle = col; x.lineWidth = wd; x.lineCap = 'round'; x.beginPath(); x.moveTo(c - Math.sin(a) * c * 0.12, c + Math.cos(a) * c * 0.12); x.lineTo(c + Math.sin(a) * c * l, c - Math.cos(a) * c * l); x.stroke(); };
    hand(10.15 / 12 * Math.PI * 2, 0.5, 16, '#1C1D1F'); hand(0.17 * Math.PI * 2, 0.74, 11, '#1C1D1F'); hand(0.62 * Math.PI * 2, 0.8, 4, '#009FE3');
    x.fillStyle = '#009FE3'; x.beginPath(); x.arc(c, c, 10, 0, Math.PI * 2); x.fill();
  }, { transparent: true });
  face.position.z = 0.041; g.add(face);
  return g;
}
function buildSozial(m, f, r) {
  const g = new THREE.Group(); g.name = 'Sozialraum';
  const { x0, x1, zb, cx, R } = f;
  // Holzlamellenwand links des Produkts: Eichenlamellen 45 mm auf schwarzem Akustikfilz
  const s1 = x0 - 0.14, s0 = s1 - 2.7, hw = 2.75;
  const felt = own(new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, hw), m.felt)); felt.position.set((s0 + s1) / 2, hw / 2, zb + 0.003); felt.receiveShadow = true; g.add(felt);
  for (let x = s0 + 0.01; x + 0.045 <= s1; x += 0.063) B(g, m.oak, x, x + 0.045, 0, hw, zb + 0.004, zb + 0.026, 1);
  // Sitzbank: Eichenauflage auf schwarzem Stahlrahmen, darunter Schuhrost
  const b0 = s0 + 0.25, b1 = s1 - 0.2, bz0 = zb + 0.08, bz1 = zb + 0.48;
  B(g, m.oak, b0, b1, 0.42, 0.46, bz0, bz1, 3);
  for (const x of [b0 + 0.08, b1 - 0.12, (b0 + b1) / 2 - 0.02]) { B(g, m.black, x, x + 0.04, 0, 0.42, bz0 + 0.03, bz0 + 0.07, 2); B(g, m.black, x, x + 0.04, 0, 0.42, bz1 - 0.07, bz1 - 0.03, 2); B(g, m.black, x, x + 0.04, 0.38, 0.42, bz0 + 0.03, bz1 - 0.03, 2); }
  for (let z = bz0 + 0.06; z < bz1 - 0.04; z += 0.06) B(g, m.black, b0 + 0.08, b1 - 0.08, 0.1, 0.115, z, z + 0.015, 1);
  blob(g, b1 - b0 + 0.3, 0.75, (b0 + b1) / 2, (bz0 + bz1) / 2 + 0.05, 0.36);
  // auf der Bank: Sporttasche, Schutzhelm, Handtücher, Trinkflasche; darunter Sicherheitsschuhe
  place(g, sportsBag(m), b0 + 0.45, 0.46, (bz0 + bz1) / 2, 0.12);
  place(g, helmet('#F3C300'), b0 + 1.05, 0.46, (bz0 + bz1) / 2, -0.5);
  const tw = new THREE.Group(); tw.add(mesh(rbox(320, 60, 230, 22), m.towelA, 0, 30, 0)); tw.add(mesh(rbox(300, 52, 210, 20), m.towelB, 0.01, 86, -4)); place(g, tw, b1 - 0.38, 0.46, (bz0 + bz1) / 2, 0.08);
  const bottle = new THREE.Group(); bottle.add(cyl3(0.036, 0.23, 28, m.steel, 0, 0.115, 0)); bottle.add(cyl3(0.03, 0.04, 20, M.plasticBlack, 0, 0.25, 0)); place(g, bottle, b1 - 0.12, 0.46, bz0 + 0.12);
  place(g, shoes(), b0 + 0.75, 0.115, (bz0 + bz1) / 2 + 0.02, 0.1);
  // Garderobenleiste mit Haken und zwei Jacken
  const ry = 1.78; B(g, m.black, b0 + 0.05, b1 - 0.05, ry - 0.03, ry + 0.03, zb + 0.026, zb + 0.05, 3);
  const hooks = [0.25, 0.75, 1.25, 1.75].map(t => b0 + 0.05 + t * (b1 - b0 - 0.1) / 2);
  for (const hx of hooks) { B(g, m.chrome, hx - 0.008, hx + 0.008, ry - 0.01, ry + 0.012, zb + 0.05, zb + 0.2, 4); B(g, m.chrome, hx - 0.008, hx + 0.008, ry + 0.012, ry + 0.06, zb + 0.185, zb + 0.2, 4); }
  for (const [i, col, acc] of [[0, '#1F2B45', '#5E656D'], [2, '#2D3136', '#C8551F']]) {
    const j = jacket({ color: col, accent: acc }), hk = j.userData.hookTop, yaw = (i ? -0.12 : 0.1);
    j.rotation.y = yaw; j.position.set(hooks[i] - (hk.x / 1000) * Math.cos(yaw), ry + 0.02 - hk.y / 1000, zb + 0.19 + (hk.x / 1000) * Math.sin(yaw)); g.add(j);
  }
  // Fußmatte vor der Bank
  B(g, m.mat, b0 + 0.15, b1 - 0.15, 0, 0.012, bz1 + 0.12, bz1 + 0.72, 4);
  // rechts: Pflanze, Spiegel mit Hinterleuchtung, Wanduhr
  const pX = x1 + 0.9; place(g, plant(m, r), pX, 0, zb + 0.34, r() * 6); blob(g, 0.8, 0.8, pX, zb + 0.34, 0.4);
  const mx = x1 + 1.75, mw = 0.62, mh = 1.15, my = 0.92;
  const glowC = document.createElement('canvas'); glowC.width = glowC.height = 128; { const x = glowC.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.filter = 'blur(10px)'; x.fillStyle = '#fff'; x.fillRect(22, 22, 84, 84); }
  const glowT = new THREE.CanvasTexture(glowC);
  const glow = own(new THREE.Mesh(new THREE.PlaneGeometry(mw + 0.34, mh + 0.34), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF1DC').multiplyScalar(1.15), alphaMap: glowT, transparent: true, depthWrite: false, toneMapped: false })));
  glow.material.userData.disposeMap = true; glow.position.set(mx, my + mh / 2, zb + 0.003); g.add(glow);
  B(g, m.black, mx - mw / 2 - 0.01, mx + mw / 2 + 0.01, my - 0.01, my + mh + 0.01, zb + 0.02, zb + 0.032, 6);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), m.mirror); mirror.position.set(mx, my + mh / 2, zb + 0.0325); mirror.userData.keep = true; g.add(mirror);
  place(g, clock(), mx, Math.min(2.55, my + mh + 0.42), zb + 0.002);
  // Abfallbehälter aus Edelstahl
  const bin2 = new THREE.Group(); bin2.add(cyl3(0.14, 0.62, 40, M.stainless, 0, 0.31, 0)); bin2.add(cyl3(0.145, 0.04, 40, M.plasticBlack, 0, 0.64, 0)); place(g, bin2, mx + 0.62, 0, zb + 0.22); blob(g, 0.45, 0.45, mx + 0.62, zb + 0.22, 0.38);
  void cx; void R;
  return g;
}

/* ---------- 4. Aufbau und Freigabe ---------- */
/** Requisiten einer Raumart um das Produkt. frame: { box (THREE.Box3), zb (Rückwand), cx, cz, R (halbe Raumbreite), H (Raumhöhe) } */
export function buildSet(kind, frame) {
  const m = mats(), r = rng(kind === 'halle' ? 3 : 11), b = frame.box;
  const f = { x0: b.min.x, x1: b.max.x, zf: b.max.z, Hp: b.max.y, ...frame };
  const g = kind === 'halle' ? buildHalle(m, f, r) : kind === 'sozial' ? buildSozial(m, f, r) : null;
  if (!g) return null;
  g.userData.noContactShadow = true;
  // feste Teile gleichen Materials zusammenfassen; Hubwagen-Deichsel, Instanzen, Folien und Spiegel bleiben einzeln
  try { mergeStatic(g); } catch (e) { console.warn('Kulisse: Zusammenfassen', e); }
  g.traverse(o => { if (o.isMesh && !o.userData.noAO && o.material && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
/** Grafikspeicher einer Kulisse freigeben (geteilte Geometrien und Baukasten-Materialien bleiben) */
export function disposeSet(g) {
  if (!g) return;
  g.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.userData.ownMaterial && o.material) { if (o.material.userData.disposeMap && o.material.map) o.material.map.dispose(); if (o.material.userData.disposeMap && o.material.alphaMap) o.material.alphaMap.dispose(); o.material.dispose(); }
  });
}
