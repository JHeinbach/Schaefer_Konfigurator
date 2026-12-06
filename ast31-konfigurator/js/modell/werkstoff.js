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

/* ---------- Pulverlack (RAL) ---------- */
export function lack(ral, { loch = false } = {}) {
  return einmal(`lack-${ral}-${loch}`, () => {
    const f = FARBEN[ral] || { hex: '#888888' };
    const m = new THREE.MeshPhysicalMaterial({
      name: `Pulverlack ${f.ral || ral}${loch ? ' gelocht' : ''}`, color: f.hex,
      roughness: f.metall ? 0.42 : 0.5, metalness: f.metall ? 0.55 : 0.05, clearcoat: 0.25, clearcoatRoughness: 0.45,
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
    return [Math.min(255, 222 * k + pore), Math.min(255, 186 * k + pore), Math.min(255, 140 * k + pore)];
  });
});
const schichtTextur = () => einmal('schicht', () => {
  const n = rauschen(11);
  // Multiplex-Kante: 20 Furnierlagen auf 30 mm, abwechselnd Langholz/Querholz
  return datentextur(64, 200, (x, y) => {
    const lage = Math.floor(y / 10), quer = lage % 2 === 1, fuge = y % 10 === 0;
    const k = (quer ? 0.88 : 0.97) + n(x / (quer ? 1 : 8), y / 3) * 0.08 - (fuge ? 0.22 : 0);
    return [234 * k, 200 * k, 154 * k];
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

/* ---------- Display des Bedienteils (AST31-EL) ---------- */
// Siebensegment-Anzeige in cm mit einer Nachkommastelle – Anzeigeart nicht belegt (Annahme D, QUELLEN.md)
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
export function displayTextur() {
  const w = 128, h = 48, d = new Uint8Array(w * h * 4);
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  const setze = text => {
    for (let i = 0; i < d.length; i += 4) { d[i] = 14; d[i + 1] = 18; d[i + 2] = 20; d[i + 3] = 255; }
    const px = (x, y, an) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = ((h - 1 - y) * w + x) * 4; if (an) { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; } else { d[i] = 32; d[i + 1] = 38; d[i + 2] = 42; } };
    const rect = (x0, y0, x1, y1, an) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px(x, y, an); };
    const zeichen = [...String(text)];
    let x = 10;
    for (const c of zeichen) {
      if (c === '.') { rect(x - 4, 38, x - 1, 41, true); continue; }
      const s = SEG[c] ?? '';
      const on = k => s.includes(k);
      const L = 22, B = 4, X = x, Y = 6;   // Ziffer 22 × 36 px
      rect(X + B, Y, X + L - B, Y + B, on('a')); rect(X + L - B, Y + B, X + L, Y + 17, on('b')); rect(X + L - B, Y + 19, X + L, Y + 32, on('c'));
      rect(X + B, Y + 32, X + L - B, Y + 36, on('d')); rect(X, Y + 19, X + B, Y + 32, on('e')); rect(X, Y + B, X + B, Y + 17, on('f')); rect(X + B, Y + 16, X + L - B, Y + 20, on('g'));
      x += L + 7;
    }
    t.needsUpdate = true;
  };
  setze(' 72.5');
  return { textur: t, setze };
}
export const anzeigeText = mm => { const cm = (mm / 10).toFixed(1); return cm.length < 5 ? ` ${cm}` : cm; };
