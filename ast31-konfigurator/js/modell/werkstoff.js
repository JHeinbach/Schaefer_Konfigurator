/* =====================================================================
   AST31 – Werkstoffe und Texturen
   ---------------------------------------------------------------------
   Alle Texturen entstehen im Code (DataTexture), damit Modelle im Browser und in Node gleich gebaut werden und
   beim GLB-Export eingebettet sind. Lochblech: 1 Pixel = 1 mm, Kachel 38 × 38 mm mit Quadratloch 10 × 10 mm
   (Lochraster der Seitenblende „38 × 10 mm“, Spreizmutter 10 mm; Klasse C) – Alphatest schneidet echte Löcher,
   Licht und Schatten fallen hindurch.
   ===================================================================== */
import * as THREE from 'three';
import { FARBEN } from '../daten.js';

const cache = new Map();
const einmal = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

function datentextur(w, h, fn, { wrap = true, srgb = true, filter = true } = {}) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const [r, g, b, a = 255] = fn(x, y); d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = filter ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = filter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
// einfaches Wertrauschen (reproduzierbar)
function rauschen(seed = 1) {
  let s = seed;
  const zufall = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const g = Array.from({ length: 64 * 64 }, zufall);
  return (x, y) => {
    const xi = Math.floor(x) & 63, yi = Math.floor(y) & 63, xf = x - Math.floor(x), yf = y - Math.floor(y);
    const a = g[yi * 64 + xi], b = g[yi * 64 + ((xi + 1) & 63)], c = g[((yi + 1) & 63) * 64 + xi], d = g[((yi + 1) & 63) * 64 + ((xi + 1) & 63)];
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/* ---------- Lochbild ---------- */
export const lochMaske = () => einmal('loch', () => datentextur(38, 38, (x, y) => {
  const im = x >= 14 && x < 24 && y >= 14 && y < 24;
  return im ? [0, 0, 0, 0] : [255, 255, 255, 255];
}, { srgb: false }));

// Vorderseite der Aufbausäule (60 mm breit, 1 px = 1 mm, Kachel = 5 Raster = 190 mm): zwei Reihen Quadratlöcher 9 × 9
// bei ±19 mm, mittig ein Langloch 7 × 167 mit runden Enden (Foto Typenkatalog Portal H1000)
export const saeulenTextur = () => einmal('saeule', () => datentextur(60, 190, (x, y) => {
  const lack = [56, 62, 66], loch = [10, 11, 12];
  const px = x + 0.5, py = y + 0.5;
  for (let r = 0; r < 5; r++) { const cy = 19 + r * 38; if (Math.abs(py - cy) < 4.5 && (Math.abs(px - 11) < 4.5 || Math.abs(px - 49) < 4.5)) return loch; }
  if (Math.abs(px - 30) < 3.5 && py > 15 && py < 175) return loch;
  for (const cy of [15, 175]) if ((px - 30) ** 2 + (py - cy) ** 2 < 12.25) return loch;
  return lack;
}));

/* ---------- Pulverlack (RAL) ---------- */
export function lack(ral, { loch = false } = {}) {
  return einmal(`lack-${ral}-${loch}`, () => {
    const f = FARBEN[ral] || { hex: '#888888' };
    const m = new THREE.MeshPhysicalMaterial({
      name: `Pulverlack ${f.ral || ral}${loch ? ' gelocht' : ''}`, color: f.render || f.hex,
      roughness: f.metall ? 0.42 : 0.5, metalness: f.metall ? 0.35 : 0.05, clearcoat: 0.12, clearcoatRoughness: 0.5,
    });
    if (loch) { m.map = lochMaske(); m.alphaTest = 0.5; m.side = THREE.DoubleSide; m.alphaToCoverage = true; }
    return m;
  });
}

/* ---------- Holz und Platten ---------- */
const buchenTextur = () => einmal('buche', () => {
  const n = rauschen(7);
  return datentextur(256, 256, (x, y) => {
    const maser = n(x / 64, y / 4) * 0.6 + n(x / 16, y / 1.5) * 0.4, ring = Math.sin((y / 3 + maser * 9)) * 0.5 + 0.5;
    const pore = n(x / 1.3, y / 0.6) > 0.8 ? -14 : 0;
    const k = 0.86 + ring * 0.1 + maser * 0.06;
    return [Math.min(255, 214 * k + pore), Math.min(255, 158 * k + pore), Math.min(255, 108 * k + pore)];
  });
});
const schichtTextur = () => einmal('schicht', () => {
  const n = rauschen(11);
  // Multiplex-Kante: 20 Furnierlagen auf 30 mm, abwechselnd Langholz/Querholz
  return datentextur(64, 200, (x, y) => {
    const lage = Math.floor(y / 10), quer = lage % 2 === 1, fuge = y % 10 === 0;
    const k = (quer ? 0.86 : 0.97) + n(x / (quer ? 1 : 8), y / 3) * 0.08 - (fuge ? 0.25 : 0);
    return [218 * k, 172 * k, 128 * k];
  });
});
const melaminTextur = () => einmal('melamin', () => {
  const n = rauschen(3);
  return datentextur(128, 128, (x, y) => { const k = 0.975 + n(x / 3, y / 3) * 0.035; return [217 * k, 218 * k, 214 * k]; });
});
export const platte = typ => einmal(`platte-${typ}`, () => (typ === 'MP'
  ? new THREE.MeshPhysicalMaterial({ name: 'Multiplex Buche', map: buchenTextur(), roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.6 })
  : new THREE.MeshPhysicalMaterial({ name: 'Melaminharz lichtgrau', map: melaminTextur(), roughness: 0.48, clearcoat: 0.2, clearcoatRoughness: 0.4 })));
export const plattenKante = typ => einmal(`kante-${typ}`, () => (typ === 'MP'
  ? new THREE.MeshStandardMaterial({ name: 'Multiplex Kante', map: schichtTextur(), roughness: 0.7 })
  : new THREE.MeshStandardMaterial({ name: 'ABS-Kante 2 mm', color: '#CFD0CC', roughness: 0.35 })));

/* ---------- Kunststoff, Metall, Gummi, Licht ---------- */
export const W = {
  kunststoff: () => einmal('ks', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff schwarz', color: '#1C1C1C', roughness: 0.55 })),
  kunststoffMatt: () => einmal('ksm', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff schwarz matt', color: '#262626', roughness: 0.85 })),
  aluProfil: () => einmal('aluProfil', () => new THREE.MeshPhysicalMaterial({ name: 'Aluminium-Strangpressprofil', color: '#D3D6D8', metalness: 0.35, roughness: 0.4, clearcoat: 0.1 })),
  aluNut: () => einmal('aluNut', () => new THREE.MeshStandardMaterial({ name: 'Profilnut', color: '#A3A7AA', metalness: 0.55, roughness: 0.45 })),
  energie: () => einmal('energie', () => new THREE.MeshStandardMaterial({ name: 'Energieleiste weiß', color: '#E9EAE6', roughness: 0.4 })),
  fuge: () => einmal('fuge', () => new THREE.MeshStandardMaterial({ name: 'Fuge', color: '#B8BAB6', roughness: 0.6 })),
  mulde: () => einmal('mulde', () => new THREE.MeshStandardMaterial({ name: 'Steckdose Mulde', color: '#C9CBC7', roughness: 0.6 })),
  kunststoffGlanz: () => einmal('ksg', () => new THREE.MeshPhysicalMaterial({ name: 'Kunststoff glänzend', color: '#151515', roughness: 0.25, clearcoat: 0.6 })),
  gummi: () => einmal('gummi', () => new THREE.MeshStandardMaterial({ name: 'Gummi', color: '#202020', roughness: 0.92 })),
  zink: () => einmal('zink', () => new THREE.MeshStandardMaterial({ name: 'Stahl verzinkt', color: '#B9BEC2', metalness: 0.85, roughness: 0.32 })),
  chrom: () => einmal('chrom', () => new THREE.MeshStandardMaterial({ name: 'Chrom', color: '#E5E8EA', metalness: 1, roughness: 0.12 })),
  alu: () => einmal('alu', () => new THREE.MeshStandardMaterial({ name: 'Aluminium eloxiert', color: '#C9CCCE', metalness: 0.8, roughness: 0.3 })),
  weiss: () => einmal('weiss', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff weiß', color: '#EEEEEA', roughness: 0.45 })),
  hellgrau: () => einmal('hellgrau', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff lichtgrau', color: '#D7D8D4', roughness: 0.45 })),
  rot: () => einmal('rot', () => new THREE.MeshStandardMaterial({ name: 'ABS rot', color: '#C0262B', roughness: 0.4 })),
  blau: () => einmal('blau', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff blau', color: '#1F5FAF', roughness: 0.45 })),
  gelb: () => einmal('gelb', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff gelb', color: '#F2B705', roughness: 0.45 })),
  orange: () => einmal('orange', () => new THREE.MeshStandardMaterial({ name: 'Kunststoff orange', color: '#E06A1B', roughness: 0.45 })),
  holzStiel: () => einmal('stiel', () => new THREE.MeshStandardMaterial({ name: 'Esche', color: '#C9A06A', roughness: 0.6 })),
  glas: () => einmal('glas', () => new THREE.MeshPhysicalMaterial({ name: 'Bildschirm', color: '#0B0E12', roughness: 0.08, metalness: 0.1, clearcoat: 1 })),
  schirm: () => einmal('schirm', () => new THREE.MeshStandardMaterial({ name: 'Bildschirminhalt', color: '#0E2236', emissive: '#244E78', emissiveIntensity: 0.6, roughness: 0.2 })),
  led: () => einmal('led', () => new THREE.MeshStandardMaterial({ name: 'LED-Diffusor', color: '#FFFFFF', emissive: '#FFF8EC', emissiveIntensity: 2.2, roughness: 0.3 })),
  ledAus: () => einmal('ledAus', () => new THREE.MeshStandardMaterial({ name: 'LED-Diffusor aus', color: '#EDEDED', roughness: 0.3 })),
  schalterRot: () => einmal('schalter', () => new THREE.MeshStandardMaterial({ name: 'Schalter beleuchtet', color: '#D7262B', emissive: '#FF2A1E', emissiveIntensity: 0.7, roughness: 0.3, transparent: true, opacity: 0.92 })),
  keramik: () => einmal('keramik', () => new THREE.MeshPhysicalMaterial({ name: 'Becher', color: '#F4F4F1', roughness: 0.2, clearcoat: 0.8 })),
  kaffee: () => einmal('kaffee', () => new THREE.MeshStandardMaterial({ name: 'Kaffee', color: '#2B170C', roughness: 0.1 })),
};

/* ---------- Bedienteil AST31-EL: Frontfolie (Foto 403892_H) ---------- */
// Schwarze Glasfront mit cyanfarbener Rahmenlinie: oben links Speichertasten 1–4, Mitte Anzeige in cm (zweistellig, „82“),
// oben rechts ▲ ▼, unten links „SAVE“. Textur 4 px je mm (Front 130 × 30 mm); die Anzeige wird beim Fahren neu gezeichnet.
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
export function displayTextur() {
  const w = 520, h = 120, d = new Uint8Array(w * h * 4);
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  const px = (x, y, [r, g, b]) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = ((h - 1 - y) * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; };
  const rect = (x0, y0, x1, y1, f) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px(x, y, f); };
  const linie = (x0, y0, x1, y1, f, s = 2) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) rect(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, x0 + (x1 - x0) * i / n + s, y0 + (y1 - y0) * i / n + s, f); };
  const rahmen = (x0, y0, x1, y1, r, f) => {
    for (let a = 0; a < 360; a += 2) { const q = a * Math.PI / 180, cx = a < 90 || a >= 270 ? x1 - r : x0 + r, cy = a < 180 ? y1 - r : y0 + r; rect(cx + Math.cos(q) * r, cy + Math.sin(q) * r, cx + Math.cos(q) * r + 2, cy + Math.sin(q) * r + 2, f); }
    linie(x0 + r, y0, x1 - r, y0, f); linie(x0 + r, y1, x1 - r, y1, f); linie(x0, y0 + r, x0, y1 - r, f); linie(x1, y0 + r, x1, y1 - r, f);
  };
  const ziffer = (c, X, Y, L, H, B, f) => {
    const s = SEG[c] ?? '', on = k => s.includes(k), h2 = Math.round(H / 2);
    if (on('a')) rect(X + B, Y, X + L - B, Y + B, f); if (on('b')) rect(X + L - B, Y + B, X + L, Y + h2, f); if (on('c')) rect(X + L - B, Y + h2, X + L, Y + H - B, f);
    if (on('d')) rect(X + B, Y + H - B, X + L - B, Y + H, f); if (on('e')) rect(X, Y + h2, X + B, Y + H - B, f); if (on('f')) rect(X, Y + B, X + B, Y + h2, f); if (on('g')) rect(X + B, Y + h2 - B / 2, X + L - B, Y + h2 + B / 2, f);
  };
  const dreieck = (cx, cy, r, oben, f) => { for (let y = 0; y < r; y++) { const hw = (oben ? y : r - y) * 0.6; rect(cx - hw, cy - r / 2 + y, cx + hw + 1, cy - r / 2 + y + 1, f); } };
  const CYAN = [60, 178, 200], WEISS = [205, 210, 214], GRAU = [120, 126, 130], LED = [215, 222, 255];
  const setze = text => {
    for (let i = 0; i < d.length; i += 4) { d[i] = 10; d[i + 1] = 11; d[i + 2] = 13; d[i + 3] = 255; }
    rahmen(6, 6, w - 8, h - 8, 16, CYAN);
    linie(20, 82, 282, 82, CYAN); linie(372, 52, w - 24, 52, CYAN);       // Trennlinien links unten / rechts oben
    rahmen(286, 30, 368, 92, 10, CYAN);                                    // Anzeigefeld
    [...'1234'].forEach((c, i) => ziffer(c, 46 + i * 58, 40, 12, 28, 2, WEISS));
    // „SAVE“ mit Winkel
    rect(40, 96, 43, 108, GRAU); rect(40, 105, 50, 108, GRAU); rect(56, 98, 84, 106, GRAU);
    dreieck(400, 34, 14, true, CYAN); dreieck(452, 32, 14, false, CYAN);
    const z = String(text).trim().slice(-3);
    [...z].forEach((c, i) => ziffer(c, 368 - 8 - (z.length - i) * 30, 42, 22, 38, 5, LED));
    t.needsUpdate = true;
  };
  setze('82');
  return { textur: t, setze };
}
// Anzeige in ganzen Zentimetern wie am Bedienteil (Foto: „82“)
export const anzeigeText = mm => String(Math.round(mm / 10));
