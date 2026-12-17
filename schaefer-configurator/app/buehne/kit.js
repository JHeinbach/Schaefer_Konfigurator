/* =====================================================================
   3D-Baukasten: Materialien, prozedurale Texturen und Geometrie-Helfer
   Produktpakete importieren diese Datei als 'konfigurator/kit' (Import-Map
   in konfigurator.html). Jeder Export ist damit Vertrag: nichts entfernen
   oder umbenennen, hochgeladene Pakete bleiben unverändert.
   Einheiten: Eingaben in Millimetern, Szene in Metern.
   ---------------------------------------------------------------------
   Inhalt
     1. Einheiten und Grundfunktionen (MM, RAL-Farben, Texturen abwarten)
     2. Shader-Erweiterung Pulverbeschichtung und Verzinkung
     3. Materialien (powder, M)
     4. Prozedurale Texturen (Holz, Hirnholz, Multiplex, Lochblech, Schilder)
     5. Geometrie-Helfer (rbox, block, profile, extrude …), clickTarget (Trefferkörper + Klickpunkt)
     6. mergeStatic: statische Teile gleichen Materials zusammenfassen
   ===================================================================== */
/* Aufgerufen von: Produktpaketen (import … from 'konfigurator/kit'), app/konfigurator/app.js (initKit, defineMaterials über GFX),
   app/konfigurator/baukasten.js (Bausteine für aufbau.js), app/buehne/product-stage.js über GFX.
   Materialwerte (Farbe Hex, roughness 0 glatt–1 matt, metalness 0–1, clearcoat Klarlack 0–1, envMapIntensity Stärke der Spiegelungen)
   sind auf die Produktfotos abgestimmt. Ändern wirkt in allen Produkten zugleich. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEXTURES, DEFAULT_TEXTURES, COLORS as RAL_COLORS } from '/gemeinsam/farben.js';

// Millimeter → Meter (alle Maße der Pakete sind mm)
export const MM = v => v / 1000;
const cache = new Map();
const surfaceLoads = new Set();   // laufende Ladevorgänge von Holz-/Oberflächenbildern
// Wartet, bis alle angefangenen Oberflächenbilder geladen sind; Fehler, wenn eines nicht lädt
export async function waitForSurfaceTextures() {
  const pending = [...surfaceLoads];
  const results = await Promise.allSettled(pending);
  pending.forEach(p => surfaceLoads.delete(p));
  if (results.some(r => r.status === 'rejected')) throw new Error('Das Texturbild konnte nicht geladen werden. Bitte die Oberfläche in der Verwaltung prüfen und erneut versuchen.');
}
// zwischengespeicherte Geometrien sind „geteilt“: Bühne und Vorschaubilder geben sie beim Modellwechsel nicht frei
// Einmal erzeugen, danach aus dem Zwischenspeicher (Materialien, Geometrien, Texturen); k = eindeutiger Schlüssel
const memo = (k, fn) => { let v = cache.get(k); if (v === undefined) { v = fn(); if (v && v.isBufferGeometry) v.userData.shared = true; cache.set(k, v); } return v; };
// Anisotrope Filterung der Texturen (schärfer bei flachem Blick); 8 bis initKit() den Wert der Grafikkarte liest
let maxAniso = 8;
// Einmal mit dem Renderer aufrufen (app.js GFX.init): größte Anisotropie der Grafikkarte übernehmen
export function initKit(renderer) { maxAniso = renderer.capabilities.getMaxAnisotropy(); }
// RAL-Nummer oder Hex → '#RRGGBB'; unbekannt → #C8CBC8 (neutrales Grau)
export function ralHex(code) { const c = RAL_COLORS[String(code)]; return c ? c.hex : (/^#?[0-9a-f]{6}$/i.test(code) ? (code[0] === '#' ? code : '#' + code) : '#C8CBC8'); }

/* ---------- Shader-Erweiterung: Pulverbeschichtung (feine Orangenhaut) und Verzinkung ----------
   Ergänzt die Three.js-Shader um ein Rauschen in Weltkoordinaten (vWPos): Rauheit und Normale
   schwanken leicht, die Fläche wirkt wie echter Lack bzw. verzinktes Blech. */
const NOISE = `varying vec3 vWPos;
float sk_h(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float sk_n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(sk_h(i), sk_h(i+vec3(1,0,0)), f.x), mix(sk_h(i+vec3(0,1,0)), sk_h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(sk_h(i+vec3(0,0,1)), sk_h(i+vec3(1,0,1)), f.x), mix(sk_h(i+vec3(0,1,1)), sk_h(i+vec3(1,1,1)), f.x), f.y), f.z); }`;
const WPOS = `#include <begin_vertex>
#ifdef USE_INSTANCING
  vWPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
#else
  vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
#endif`;
/* Pulverbeschichtung: scale = Rauschfrequenz je m (650 → Körnung ~1,5 mm; höher = feiner), rough = Schwankung der Rauheit,
   bump = Stärke der Orangenhaut auf der Normalen. Größere Werte = unruhigere, rauere Oberfläche. */
function powderPatch(m, scale = 650, rough = 0.06, bump = 0.03) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <begin_vertex>', WPOS);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (sk_n(vWPos * ${scale.toFixed(1)}) - 0.5) * ${rough.toFixed(3)}, 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 q = vWPos * ${scale.toFixed(1)}; float n0 = sk_n(q), nx = sk_n(q + vec3(0.37,0.0,0.0)), ny = sk_n(q + vec3(0.0,0.37,0.0));
          normal = normalize(normal + vec3(nx - n0, ny - n0, 0.0) * ${bump.toFixed(3)} * 10.0); }`);
  };
  m.customProgramCacheKey = () => `powder${scale}${rough}${bump}`;
  return m;
}
// Verzinkung: Flecken mit Frequenz 34 und 105 je m (Zinkblumen), Helligkeit ±5 %, Rauheit ±0,07
function zincPatch(m) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <begin_vertex>', WPOS);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float s = sk_n(vWPos * 34.0) * 0.6 + sk_n(vWPos * 105.0) * 0.4; diffuseColor.rgb *= 0.94 + 0.1 * s; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (sk_n(vWPos * 34.0 + 7.0) - 0.5) * 0.14, 0.05, 1.0);`);
  };
  m.customProgramCacheKey = () => 'zinc';
  return m;
}

/* ---------- Materialien ---------- */
/* Material für eine RAL-Farbe (oder Holzdekor, wenn code eine Textur-Kennung ist). opt.matte: Rauheit 0,62 statt 0,48.
   Metallic-Farben (9006, 9007): Rauheit 0,45, metalness 0,28, Körnung 900. Klarlack 0,28 (metallic 0,15) gibt den seidigen Glanz. */
export function powder(code, opt = {}) {
  if (TEXTURES[String(code)]) return woodMaterial(String(code));
  const c = RAL_COLORS[String(code)] || {};
  const metallic = !!c.metallic;
  return memo('pw' + code + JSON.stringify(c) + (opt.matte ? 'm' : ''), () => powderPatch(new THREE.MeshPhysicalMaterial({
    name: `Pulverbeschichtung RAL ${code}${c.name ? ' ' + c.name : ''}`, color: ralHex(code),
    roughness: metallic ? 0.45 : (opt.matte ? 0.62 : 0.48), metalness: metallic ? 0.28 : 0.0,   // Weißaluminium: hell silbrig wie auf den Fotos
    clearcoat: metallic ? 0.15 : 0.28, clearcoatRoughness: 0.42, envMapIntensity: 1.0,
  }), metallic ? 900 : 650, 0.04, metallic ? 0.008 : 0.012));   // feine, ruhige Pulverstruktur wie auf den Fotos
}
// Feste Materialien (M.zinc, M.chrome …) und Fabriken für Farbvarianten (M.textile(farbe) …); einmal angelegt in defineMaterials()
export const M = {};
// Feste Materialien einmal anlegen (mehrfacher Aufruf schadet nicht)
export function defineMaterials() {
  if (M.zinc) return M;
  // Bandverzinkter Stahl wie auf den Produktfotos: hell, silbrig, leicht matt
  M.zinc = zincPatch(new THREE.MeshStandardMaterial({ name: 'Stahl verzinkt', color: '#C4CAD0', metalness: 0.7, roughness: 0.38, envMapIntensity: 0.95 }));
  M.zincDark = zincPatch(new THREE.MeshStandardMaterial({ name: 'Stahl verzinkt (Innen)', color: '#9FA5AB', metalness: 0.82, roughness: 0.45, envMapIntensity: 0.6 }));
  M.chrome = new THREE.MeshStandardMaterial({ name: 'Chrom', color: '#F2F4F6', metalness: 1, roughness: 0.08 });
  M.alu = new THREE.MeshStandardMaterial({ name: 'Aluminium', color: '#C9CDD1', metalness: 0.95, roughness: 0.3 });
  M.steel = new THREE.MeshStandardMaterial({ name: 'Stahl blank', color: '#9EA4AA', metalness: 0.95, roughness: 0.28 });
  M.stainless = new THREE.MeshStandardMaterial({ name: 'Edelstahl', color: '#D3D7DB', metalness: 1, roughness: 0.22 });
  M.plasticBlack = new THREE.MeshPhysicalMaterial({ name: 'Kunststoff schwarz', color: '#18191B', roughness: 0.45, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  M.plasticMatte = new THREE.MeshStandardMaterial({ name: 'Kunststoff matt', color: '#202124', roughness: 0.8 });
  M.plasticGrey = new THREE.MeshStandardMaterial({ name: 'Kunststoff grau', color: '#8C9095', roughness: 0.6 });
  M.plasticWhite = new THREE.MeshStandardMaterial({ name: 'Kunststoff weiß', color: '#F1F2F0', roughness: 0.5 });
  M.rubber = new THREE.MeshStandardMaterial({ name: 'Gummi', color: '#111214', roughness: 0.92 });
  M.glass = new THREE.MeshPhysicalMaterial({ name: 'Sichtfenster (Acrylglas)', color: '#E9F1F3', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5, ior: 1.49, specularIntensity: 1 });
  M.screen = new THREE.MeshPhysicalMaterial({ name: 'Bildschirm', color: '#08090B', roughness: 0.18, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06 });
  // emissiveIntensity 2,2: leuchtet über Weiß hinaus (sichtbar trotz Tonwertabbildung)
  M.ledWhite = new THREE.MeshStandardMaterial({ name: 'LED', color: '#FFFFFF', emissive: '#FFF6E8', emissiveIntensity: 2.2, roughness: 0.4 });
  M.cardboard = new THREE.MeshStandardMaterial({ name: 'Karton', color: '#C49A6C', roughness: 0.9 });
  M.cardboardDark = new THREE.MeshStandardMaterial({ name: 'Karton dunkel', color: '#A9825A', roughness: 0.92 });
  M.paper = new THREE.MeshStandardMaterial({ name: 'Papier', color: '#F4F2EC', roughness: 0.85 });
  M.textile = c => memo('tx' + c, () => new THREE.MeshStandardMaterial({ name: 'Textil', color: c, roughness: 0.95 }));
  M.plastic = c => memo('pl' + c, () => new THREE.MeshPhysicalMaterial({ name: 'Kunststoff ' + c, color: c, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }));
  M.melamine = c => memo('mel' + c, () => new THREE.MeshStandardMaterial({ name: 'Melaminharz', color: c, roughness: 0.55, metalness: 0 }));
  M.floor = new THREE.MeshStandardMaterial({ name: 'Boden', color: '#ECEEF0', roughness: 0.95 });
  return M;
}

/* ---------- Prozedurale Texturen ---------- */
// Textur aus einem gezeichneten Canvas (w × h px), kachelbar, sRGB für Farben
function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.needsUpdate = true; return t;
}
// Zufallszahlen mit Startwert (Mulberry32), damit Texturen bei jedem Laden gleich aussehen
function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Wertrauschen (2D, kachelbar über die Periode px/py) für prozedurale Holz-, Leder- und Stoffoberflächen */
function hash2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// Wertrauschen 0–1 an (x, y), kachelbar mit Periode px × py; s = Startwert
export function vnoise(x, y, px, py, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const X0 = ((xi % px) + px) % px, X1 = (X0 + 1) % px, Y0 = ((yi % py) + py) % py, Y1 = (Y0 + 1) % py;
  const a = hash2(X0, Y0, s), b = hash2(X1, Y0, s), c = hash2(X0, Y1, s), d = hash2(X1, Y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Bildpunkte einer kachelbaren Fläche berechnen: fn(x, y) → [r, g, b] (0–255) bzw. Grauwert */
export function pixelTex(w, h, fn, { srgb = true, gray = false } = {}) {
  return canvasTex(w, h, (g) => {
    const img = g.createImageData(w, h), d = img.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const c = fn(x, y);
      if (gray) { d[i] = d[i + 1] = d[i + 2] = c; } else { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
      d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, { srgb });
}

/** Holz (Buche/Eiche/Ahorn/Kirsche) – physikalisch: Farbe, Relief (Poren, Jahresringe) und Rauheit aus einer gemeinsamen Maserung.
 *  Textur 2048 × 512 px kachelbar, Faser entlang U (1 Kachel ≈ 1.000 × 250 mm bei maßstäblichen UV). Buche mit den
 *  typischen kleinen, dunklen Holzstrahlen („Spiegel“), Eiche mit langen Porenrillen. */
export function woodMaterial(kind = 'buche') {
  const p = TEXTURES[kind] || DEFAULT_TEXTURES.buche;
  return memo('wood' + kind + JSON.stringify(p), () => {
    if (p.type === 'image') {
      let map;
      const ready = new Promise((resolve, reject) => { map = new THREE.TextureLoader().load(p.imageUrl, resolve, undefined, error => { cache.delete('wood' + kind + JSON.stringify(p)); reject(error); }); });
      surfaceLoads.add(ready);
      map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(p.repeat, p.repeat); map.anisotropy = maxAniso;
      return new THREE.MeshPhysicalMaterial({ name: p.name, map, roughness: p.roughness, clearcoat: .2 });
    }
    // Kachel 2048 × 512 px (≈ 1000 × 250 mm), im Hauptthread berechnet (gut 1 Mio. Pixel, einmal je Holzart). Kleiner = schneller, gröber.
    const W = 2048, H = 512, seed = kind.length * 31 + 7;
    // Holzstrahlen (Buche): kleine linsenförmige Flecken quer zur Faser – vorab als Liste, damit Farbe und Relief übereinstimmen
    const rays = new Float32Array(W * H);
    { const r = rnd(seed * 13); const n = Math.round(9000 * p.rays);
      for (let k = 0; k < n; k++) { const cx = r() * W, cy = r() * H, len = 2 + r() * 7, wid = 0.8 + r() * 1.4, a = 0.35 + r() * 0.65;
        for (let dy = -Math.ceil(len); dy <= Math.ceil(len); dy++) for (let dx = -2; dx <= 2; dx++) {
          const q = (dx / wid) ** 2 + (dy / len) ** 2; if (q >= 1) continue;
          const X = ((Math.round(cx + dx) % W) + W) % W, Y = ((Math.round(cy + dy) % H) + H) % H; rays[Y * W + X] = Math.max(rays[Y * W + X], a * (1 - q)); } } }
    // gemeinsame Maserung: Jahresringe (verzogen), Fasern entlang U, Poren
    const field = new Float32Array(W * H * 3);   // [ring 0..1, faser −1..1, pore 0..1]
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const warp = (vnoise(x / 256, y / 64, 8, 8, seed) - 0.5) * p.warp * 3 + (vnoise(x / 64, y / 16, 32, 32, seed + 1) - 0.5) * p.warp;
      const yy = y + warp;
      const ringPos = yy / H * p.ring * 4 + vnoise(x / 512, y / 128, 4, 4, seed + 2) * 1.5;
      const f = ringPos - Math.floor(ringPos);
      const ring = Math.pow(Math.sin(Math.PI * f), 6) * 0.65 + Math.pow(f, 10) * 0.35;   // Spätholz-Band mit weichem Auslauf
      const fiber = (vnoise(x / 40, yy / 1.6, W / 40, H / 1.6, seed + 3) - 0.5) * 0.7 + (vnoise(x / 9, yy / 0.9, W / 9, Math.round(H / 0.9), seed + 4) - 0.5) * 0.3;
      const pore = vnoise(x / 3, yy / 0.7, Math.round(W / 3), Math.round(H / 0.7), seed + 5) > 1 - 0.035 * (0.6 + p.pores * 2) ? 1 : 0;
      field[i] = ring; field[i + 1] = fiber; field[i + 2] = pore;
    }
    const mix = (a, b, t) => a + (b - a) * t;
    const map = pixelTex(W, H, (x, y) => {
      const i = (y * W + x) * 3, ring = field[i], fiber = field[i + 1], pore = field[i + 2], ray = rays[y * W + x];
      const tone = 1 + fiber * 0.12 + (vnoise(x / 700, y / 300, 3, 2, seed + 6) - 0.5) * 0.12;
      const t = Math.min(1, ring * 0.85);
      return [0, 1, 2].map(c => {
        let v = mix(p.early[c], p.late[c], t) * tone;
        v = mix(v, p.late[c] * 0.62, ray * 0.55);          // Holzstrahlen dunkler
        v = mix(v, p.late[c] * 0.55, pore * 0.5 * (0.4 + p.pores));
        return Math.max(0, Math.min(255, v));
      });
    });
    const bump = pixelTex(W, H, (x, y) => {
      const i = (y * W + x) * 3; return Math.max(0, Math.min(255, 150 - field[i] * 26 + field[i + 1] * 30 - field[i + 2] * 90 * (0.4 + p.pores) + rays[y * W + x] * 28));
    }, { srgb: false, gray: true });
    const rough = pixelTex(W / 2, H / 2, (x, y) => {
      const i = (y * 2 * W + x * 2) * 3; return Math.max(0, Math.min(255, 120 + field[i] * 30 + field[i + 2] * 70 + field[i + 1] * 20));
    }, { srgb: false, gray: true });
    for (const t of [map, bump, rough]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    // geölte/lackierte Oberfläche: leichter Klarlack, Rauheit aus der Maserung (Poren matter)
    // bumpScale 0,9 Relief der Maserung; Klarlack 0,35 (Rauheit 0,32) für geölte/lackierte Oberfläche; sheen 0,15 leichter Samtschimmer
    return new THREE.MeshPhysicalMaterial({ name: `Holz ${kind}`, map, bumpMap: bump, bumpScale: 0.9, roughnessMap: rough, roughness: p.roughness, clearcoat: 0.35, clearcoatRoughness: 0.32, sheen: 0.15, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffe7c8') });
  });
}
/** Hirnholz für Stirnseiten (konzentrische Jahresringe) */
export function endGrainMaterial(kind = 'buche') {
  const p = TEXTURES[kind] || DEFAULT_TEXTURES.buche;
  if (p.type === 'image') return woodMaterial(kind);
  return memo('endgrain' + kind + JSON.stringify(p), () => {
    const base = [p.early, p.late];
    const map = pixelTex(256, 256, (x, y) => {
      const r = Math.hypot(x - 40, y + 260) / 7 + vnoise(x / 20, y / 20, 13, 13, 9) * 1.4;
      const f = r - Math.floor(r), t = Math.pow(Math.sin(Math.PI * f), 4), n = (vnoise(x / 2, y / 2, 128, 128, 4) - 0.5) * 0.15;
      return [0, 1, 2].map(c => Math.max(0, Math.min(255, (base[0][c] + (base[1][c] - base[0][c]) * t) * (0.92 + n))));
    });
    return new THREE.MeshStandardMaterial({ name: `Hirnholz ${kind}`, map, roughness: 0.78 });
  });
}
/** Quader aus Holz mit maßstäblichen UV (Faser entlang der längsten Kante, 1 Kachel = 1.000 × 250 mm) und Versatz je Teil,
 *  damit benachbarte Leisten nicht identisch aussehen. Eigene Geometrie (wird beim Modellwechsel freigegeben). */
export function woodBlock(parent, mat, x0, x1, y0, y1, z0, z1, { r = 2, name, offset = 0 } = {}) {
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
  const base = (r > 0.2 ? new RoundedBoxGeometry(MM(w), MM(h), MM(d), 3, MM(Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01))) : new THREE.BoxGeometry(MM(w), MM(h), MM(d)));
  const g = base.index ? base.toNonIndexed() : base;
  if (g !== base) base.dispose();
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const longX = w >= d && w >= h, longZ = d > w && d >= h;
  for (let i = 0; i < pos.count; i++) {
    const X = pos.getX(i) * 1000, Y = pos.getY(i) * 1000, Z = pos.getZ(i) * 1000, nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const L = longX ? X : longZ ? Z : Y;                       // Faserrichtung
    const across = longX ? (ny > nz ? Z : Y) : longZ ? (ny > nx ? X : Y) : (nx > nz ? Z : X);
    uv.setXY(i, L / 1000 + offset, across / 250 + offset * 3.7);
  }
  const m = new THREE.Mesh(g, mat); m.position.set(MM((x0 + x1) / 2), MM((y0 + y1) / 2), MM((z0 + z1) / 2));
  m.castShadow = m.receiveShadow = true; if (name) m.name = name; parent.add(m); return m;
}
/** Multiplex-Kante: sichtbare Furnierlagen */
export function plyEdgeMaterial() {
  return memo('ply', () => {
    const map = canvasTex(64, 256, (g, w, h) => {
      const r = rnd(42); const n = 21;
      for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#C79362' : '#E2B98B'; if (r() > 0.85) g.fillStyle = '#B47F4E'; g.fillRect(0, i * h / n, w, h / n + 1); }
    });
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.MeshStandardMaterial({ name: 'Multiplex Kante', map, roughness: 0.7 });
  });
}
/** Lochung als echte Durchbrüche (Alphamaske, kantenglättend über Alpha-to-Coverage) */
/* Lochblech: hole Lochgröße in mm (10), pitch Teilung in mm (38), shape square | round | slot | vslot | louvre, stagger 60° versetzt.
   metal: verzinkt statt Pulver. Die Löcher sind eine Alphamaske (128 px je Kachel), keine echte Geometrie. */
export function perforated(code, { shape = 'square', hole = 10, pitch = 38, stagger = false, side = THREE.DoubleSide, metal = false } = {}) {
  const key = ['perf', code, JSON.stringify(RAL_COLORS[code]), shape, hole, pitch, stagger].join('|');
  return memo(key, () => {
    const S = 128;
    const tileW = pitch, tileH = stagger ? pitch * Math.sqrt(3) : pitch;   // versetzt 60°: zwei Löcher je Kachel
    const holes = stagger ? [[0.5, 0.25], [0, 0.75], [1, 0.75]] : [[0.5, 0.5]];
    const ch = Math.round(S * tileH / tileW);
    const alpha = canvasTex(S, ch, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
      for (const [hx, hy] of holes) {
        const cx = hx * w, cy = hy * h, rr = (hole / tileW) * w / 2;
        if (shape === 'round') { g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill(); }
        else if (shape === 'slot') { const lw = rr * 0.55, lh = rr * 2.2; g.beginPath(); g.roundRect(cx - lh / 2, cy - lw / 2, lh, lw, lw / 2); g.fill(); }
        else if (shape === 'vslot') { const lw = rr * 0.5, lh = rr * 1.6; g.fillRect(cx - lw / 2, cy - lh / 2, lw, lh); }
        else if (shape === 'louvre') { const lw = w * 0.86, lh = rr * 0.9; g.beginPath(); g.roundRect(cx - lw / 2, cy - lh / 2, lw, lh, lh / 2); g.fill(); }
        else g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
      }
    }, { srgb: false });
    const base = metal ? { color: '#C7CCD1', metalness: 0.88, roughness: 0.34 } : { color: ralHex(code), metalness: (RAL_COLORS[code] || {}).metallic ? 0.5 : 0, roughness: 0.5 };
    const m = new THREE.MeshPhysicalMaterial({ name: `Lochblech ${metal ? 'verzinkt' : 'RAL ' + code}`, ...base, alphaMap: alpha, alphaTest: 0.5, side, clearcoat: metal ? 0 : 0.2, clearcoatRoughness: 0.45 });
    m.alphaToCoverage = true;
    m.userData.tile = [tileW, tileH];
    return m;
  });
}
/** UV einer Fläche so setzen, dass die Lochteilung maßstäblich ist (w, h in mm) */
export function perfGeometry(w, h, mat, offset = [0, 0]) {
  const g = new THREE.PlaneGeometry(MM(w), MM(h));
  const [tw, th] = mat.userData.tile || [38, 38];
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tw + offset[0], uv.getY(i) * h / th + offset[1]);
  uv.needsUpdate = true;
  return g;
}
/** Etikett / Schild als Textur */
// kind: plate (Typenschild mit opt.text), t30 (Aufkleber Sicherheitsschrank), name (Namensschild), gefahrstoff/oel, umwelt; Canvas 512 px
export function labelMaterial(kind, opt = {}) {
  return memo('lbl' + kind + JSON.stringify(opt), () => {
    const t = canvasTex(512, kind === 'plate' ? 128 : 512, (g, w, h) => {
      if (kind === 'plate') { g.fillStyle = '#26292C'; g.fillRect(0, 0, w, h); g.fillStyle = '#E8EAEC'; g.font = 'bold 72px "Open Sans", Arial'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(opt.text || 'SCHÄFER', w / 2, h / 2 + 3); return; }
      if (kind === 't30') {
        // runder Aufkleber des Sicherheitsfachs Typ 30: weiße Scheibe, Kreistext, Verbotszeichen „Feuer verboten“ und Warnzeichen „entzündbar“
        g.clearRect(0, 0, w, h); g.fillStyle = '#F4F5F2'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#9DA1A4'; g.lineWidth = 6; g.stroke();
        g.save(); g.translate(w / 2, h / 2); g.fillStyle = '#5B5F62'; g.font = 'bold 26px Arial'; g.textAlign = 'center';
        const txt = 'SICHERHEITSSCHRANK · TYP 30 · FEUERWIDERSTAND 30 MIN · '; for (let i = 0; i < txt.length; i++) { g.save(); g.rotate(-Math.PI * 0.95 + i * (Math.PI * 1.9 / txt.length)); g.fillText(txt[i], 0, -w / 2 + 40); g.restore(); }
        g.restore();
        const cx1 = w / 2 - 78, cy = h / 2 - 6; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx1, cy, 62, 0, Math.PI * 2); g.fill(); g.lineWidth = 16; g.strokeStyle = '#D0021B'; g.stroke();
        g.fillStyle = '#111'; g.beginPath(); g.moveTo(cx1 - 10, cy + 34); g.quadraticCurveTo(cx1 - 30, cy, cx1 + 4, cy - 34); g.quadraticCurveTo(cx1 + 26, cy + 4, cx1 + 10, cy + 34); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(cx1 - 44, cy + 44); g.lineTo(cx1 + 44, cy - 44); g.lineWidth = 14; g.strokeStyle = '#D0021B'; g.stroke();
        const cx2 = w / 2 + 78; g.fillStyle = '#F9B800'; g.beginPath(); g.moveTo(cx2, cy - 60); g.lineTo(cx2 + 66, cy + 54); g.lineTo(cx2 - 66, cy + 54); g.closePath(); g.fill(); g.lineWidth = 10; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.stroke();
        g.fillStyle = '#111'; g.beginPath(); g.moveTo(cx2 - 18, cy + 40); g.quadraticCurveTo(cx2 - 30, cy + 4, cx2 + 2, cy - 30); g.quadraticCurveTo(cx2 + 2, cy + 2, cx2 + 18, cy + 4); g.quadraticCurveTo(cx2 + 26, cy + 26, cx2 + 18, cy + 40); g.closePath(); g.fill();
        g.fillStyle = '#5B5F62'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.fillText('20', w / 2, h / 2 + 118);
        return;
      }
      if (kind === 'name') { g.fillStyle = '#FAFAF7'; g.fillRect(0, 0, w, h); g.strokeStyle = '#B8BBBE'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); return; }
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      if (kind === 'gefahrstoff' || kind === 'oel') {
        // Warndreieck (ISO 7010 W001-ähnlich)
        g.fillStyle = '#F9B800'; g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w - 40, h - 70); g.lineTo(40, h - 70); g.closePath(); g.fill();
        g.lineWidth = 26; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.stroke();
        g.fillStyle = '#111'; g.font = 'bold 230px Arial'; g.textAlign = 'center'; g.fillText('!', w / 2, h - 110);
      } else if (kind === 'umwelt') {
        // Raute (GHS-ähnlich) mit Symbol
        g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-150, -150, 300, 300); g.lineWidth = 26; g.strokeStyle = '#D0021B'; g.strokeRect(-150, -150, 300, 300); g.restore();
        g.fillStyle = '#111'; g.beginPath(); g.moveTo(w / 2 - 60, h / 2 + 70); g.lineTo(w / 2, h / 2 - 80); g.lineTo(w / 2 + 60, h / 2 + 70); g.closePath(); g.fill();
        g.fillStyle = '#fff'; g.fillRect(w / 2 - 40, h / 2 + 20, 80, 20);
      }
      if (opt.text) { g.fillStyle = '#111'; g.font = 'bold 40px "Open Sans", Arial'; g.textAlign = 'center'; g.fillText(opt.text, w / 2, h - 18); }
    });
    return new THREE.MeshStandardMaterial({ name: 'Schild ' + kind, map: t, roughness: 0.5, transparent: kind === 't30', alphaTest: kind === 't30' ? 0.5 : 0 });
  });
}

/* ---------- Geometrie ---------- */
/** Quader mit gerundeten Kanten (realistische Glanzkanten). Maße in mm, Mittelpunkt im Ursprung */
// r: Kantenradius in mm (Standard 1,5; unter 0,2 mm normale Kanten). Gleiche Maße teilen sich eine Geometrie.
export function rbox(w, h, d, r = 1.5) {
  const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  return memo(`rb${w.toFixed(1)}|${h.toFixed(1)}|${d.toFixed(1)}|${rr.toFixed(2)}`, () => rr > 0.2 ? new RoundedBoxGeometry(MM(w), MM(h), MM(d), 2, MM(rr)) : new THREE.BoxGeometry(MM(w), MM(h), MM(d)));
}
// Quader ohne Rundung (w, h, d in mm)
export function boxGeo(w, h, d) { return memo(`bx${w.toFixed(1)}|${h.toFixed(1)}|${d.toFixed(1)}`, () => new THREE.BoxGeometry(MM(w), MM(h), MM(d))); }
// Zylinder: Radius unten r, oben r2 (Standard r), Höhe h in mm, seg Segmente (mehr = runder, mehr Dreiecke)
export function cyl(r, h, seg = 24, r2) { return memo(`cy${r}|${h}|${seg}|${r2}`, () => new THREE.CylinderGeometry(MM(r2 ?? r), MM(r), MM(h), seg)); }
/** Mesh platzieren: Position der Mitte in mm */
export function mesh(geo, mat, x = 0, y = 0, z = 0, name) {
  const m = new THREE.Mesh(geo, mat); m.position.set(MM(x), MM(y), MM(z)); m.castShadow = true; m.receiveShadow = true; if (name) m.name = name; return m;
}
/** Quader von Ecke zu Ecke (x0..x1, y0..y1, z0..z1 in mm) */
export function block(parent, mat, x0, x1, y0, y1, z0, z1, { r = 1.2, name } = {}) {
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
  // Unter 0,05 mm Kantenlänge entsteht kein Teil (Rückgabe null)
  if (w < 0.05 || h < 0.05 || d < 0.05) return null;
  const m = mesh(r > 0 ? rbox(w, h, d, r) : boxGeo(w, h, d), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, name);
  parent.add(m); return m;
}
/** Rechteckrohr / abgerundetes Profil entlang einer Achse */
export function profile(parent, mat, x0, x1, y0, y1, z0, z1, r = 3) { return block(parent, mat, x0, x1, y0, y1, z0, z1, { r }); }
/** Ebene Fläche (z. B. Lochblech) – Mitte, Größe in mm, Ausrichtung über rot (Euler) */
export function plane(parent, geo, mat, x, y, z, rot = [0, 0, 0], name) {
  const m = new THREE.Mesh(geo, mat); m.position.set(MM(x), MM(y), MM(z)); m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; if (name) m.name = name; parent.add(m); return m;
}
/** Gruppe mit Drehpunkt (für Türen, Klappen) */
export function pivot(parent, x, y, z, name) { const g = new THREE.Group(); g.position.set(MM(x), MM(y), MM(z)); if (name) g.name = name; parent.add(g); return g; }
/** Klickbares bewegliches Teil (Tür, Schublade): unsichtbarer Trefferkörper nur auf Ebene 1 (wird nie gezeichnet,
 *  zählt nicht zum Kamerarahmen) mit userData.pick = { anim }. Rückgabe: Eintrag für root.userData.hotspots –
 *  der Klickpunkt at (mm, im Teil) folgt dem Teil, Normale nach vorn. */
export function clickTarget(parent, anim, label, x0, x1, y0, y1, z0, z1, at) {
  const hit = new THREE.Mesh(boxGeo(x1 - x0, y1 - y0, z1 - z0), memo('hitMat', () => new THREE.MeshBasicMaterial({ name: 'Trefferkörper', visible: false })));
  hit.position.set(MM((x0 + x1) / 2), MM((y0 + y1) / 2), MM((z0 + z1) / 2)); hit.layers.set(1); hit.name = 'Trefferkörper';
  hit.userData = { keep: true, noFit: true, pick: { anim, label } }; parent.add(hit);
  return { anim, obj: parent, at: new THREE.Vector3(MM(at[0]), MM(at[1]), MM(at[2])), n: new THREE.Vector3(0, 0, 1), label };
}
// Profil aus einer 2D-Form (shapeFn zeichnet in mm) mit Tiefe depth in mm; bevel = Fase in mm
export function extrude(shapeFn, depth, { bevel = 0.6 } = {}) {
  const s = new THREE.Shape(); shapeFn(s);
  const g = new THREE.ExtrudeGeometry(s, { depth: MM(depth), bevelEnabled: bevel > 0, bevelThickness: MM(bevel), bevelSize: MM(bevel), bevelSegments: 2, curveSegments: 10 });
  g.scale(0.001, 0.001, 1); return g;
}
// Formen für extrude(): roundRect(s, x, y, w, h, r) – Rechteck mit Eckradius, alles in mm
export const shape = { roundRect(s, x, y, w, h, r) { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); } };

/* ---------- Zusammenfassen ---------- */
/** Statische Teile gleichen Materials zusammenfassen (weniger Zeichenaufrufe).
 *  Ausgenommen: userData.keep, durchsichtige Teile und alles unter einer Gruppe mit userData.dynamic (bewegliche Teile). */
// Nebenwirkung: entfernt die Einzelteile aus group und hängt je Material ein zusammengefasstes Netz an. Danach sind sie nicht mehr einzeln ansprechbar.
export function mergeStatic(group) {
  const byMat = new Map(); const remove = [];
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  group.traverse(o => {
    if (!o.isMesh || o.userData.keep || o.material.transparent || o.material.alphaTest > 0) return;
    let p = o.parent, dyn = false; while (p && p !== group) { if (p.userData.dynamic) { dyn = true; break; } p = p.parent; } if (dyn) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    g.applyMatrix4(m);
    if (m.determinant() < 0) { const pos = g.attributes.position; for (let i = 0; i < pos.count; i += 3) for (const a of [pos, g.attributes.normal, g.attributes.uv]) { if (!a) continue; for (let c = 0; c < a.itemSize; c++) { const t = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, t); } } }
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g); remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  for (const [mat, geos] of byMat) {
    if (!geos.length) continue;
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    const m = new THREE.Mesh(merged, mat); m.castShadow = true; m.receiveShadow = true; m.name = 'zusammengefasst:' + (mat.name || ''); group.add(m);
    geos.forEach(g => g.dispose());
  }
}
// three.js für Pakete, damit sie dieselbe Instanz wie die Bühne nutzen
export { THREE };
