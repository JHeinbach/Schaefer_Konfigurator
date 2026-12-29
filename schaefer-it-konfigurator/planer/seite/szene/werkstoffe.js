/* =====================================================================
   Werkstoffe, die es nur im Planer gibt: Boden mit Platten und Lochplatten, Wand, Decke, einfarbiges Modell, durchscheinendes Modell
   ---------------------------------------------------------------------
   Muster (Fugen, Löcher) rechnet der Shader aus der Lage im Raum. Dadurch sind sie aus jeder Nähe scharf und flimmern aus der Ferne nicht.
   ===================================================================== */
import * as THREE from 'three';

const WELT_KOPF = 'varying vec3 vWelt;';
const WELT = `#include <project_vertex>
  { vec4 weltOrt = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    weltOrt = instanceMatrix * weltOrt;
  #endif
  vWelt = (modelMatrix * weltOrt).xyz; }`;
/** Standardwerkstoff mit Lage im Raum und eigenen Stellen im Shader */
function mitWelt(m, { name, uniforms = {}, kopf = '', farbe = '', rau = '', licht = '' }) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${WELT_KOPF}`).replace('#include <project_vertex>', WELT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${WELT_KOPF}\n${kopf}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${farbe}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rau}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${licht}`);
  };
  m.customProgramCacheKey = () => name;
  return m;
}
const ALLES_MAL = v => `{ float dk = ${v}; reflectedLight.indirectDiffuse *= dk; reflectedLight.indirectSpecular *= dk; reflectedLight.directDiffuse *= dk; reflectedLight.directSpecular *= dk; }`;

/** Doppelboden (platten = Textur mit einem Punkt je Platte: R Tönung, G Lochplatte) oder glatter Boden (platten = null) */
export function bodenWerkstoff({ platten, schatten, x0, z0, breite, tiefe, dunkel = false }) {
  const uniforms = { uPlatten: { value: platten }, uSchatten: { value: schatten }, uRaum: { value: new THREE.Vector4(x0, z0, breite, tiefe) } };
  const m = new THREE.MeshStandardMaterial({ name: 'Boden', color: platten ? '#D5D8DA' : dunkel ? '#8D9194' : '#B9BDBF', roughness: platten ? 0.34 : 0.62, envMapIntensity: 0.9 });
  const kopf = `uniform sampler2D uPlatten; uniform sampler2D uSchatten; uniform vec4 uRaum; float bRau = 0.0;
    float bWurf(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float bRausch(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bWurf(i), bWurf(i + vec2(1, 0)), f.x), mix(bWurf(i + vec2(0, 1)), bWurf(i + vec2(1, 1)), f.x), f.y); }`;
  const muster = platten ? `{
      vec2 q = (vWelt.xz - uRaum.xy) / 0.6, f = fract(q), px = fwidth(vWelt.xz); float w = max(max(px.x, px.y), 1e-5);
      vec4 pl = texture2D(uPlatten, (floor(q) + 0.5) / vec2(textureSize(uPlatten, 0)));
      diffuseColor.rgb *= 0.955 + 0.09 * pl.r + 0.03 * (bRausch(vWelt.xz * 420.0) - 0.5) * smoothstep(0.004, 0.0008, w);
      if (pl.g > 0.5) { vec2 g = fract(f * 24.0) - 0.5; float loch = 0.27, d = length(g), e = w * 40.0, rand = step(0.045, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
        float nah = 1.0 - smoothstep(loch - e, loch + e, d), fern = smoothstep(0.35, 0.8, e), deck = mix(nah, 3.1416 * loch * loch, fern) * rand;
        diffuseColor.rgb *= mix(vec3(0.97), vec3(0.05, 0.055, 0.06), deck); bRau = deck * 0.5; }
      vec2 rand2 = min(f, 1.0 - f) * 0.6; float ab = min(rand2.x, rand2.y), linie = (1.0 - smoothstep(0.0009, 0.0009 + w, ab)) * min(1.0, 0.0035 / w + 0.12);
      diffuseColor.rgb *= 1.0 - 0.62 * linie; bRau += linie * 0.4; }`
    : `diffuseColor.rgb *= 0.95 + 0.06 * bRausch(vWelt.xz * 1.7) + 0.04 * bRausch(vWelt.xz * 23.0);`;
  return mitWelt(m, {
    name: `boden${platten ? 1 : 0}`, uniforms, kopf, farbe: muster, rau: 'roughnessFactor = clamp(roughnessFactor + bRau + 0.05 * (bRausch(vWelt.xz * 3.0) - 0.5), 0.05, 1.0);',
    licht: ALLES_MAL('1.0 - texture2D(uSchatten, (vWelt.xz - uRaum.xy) / uRaum.zw).a'),
  });
}
/** Wandfarbe: zu Boden und Decke etwas dunkler, damit die Raumkanten lesbar sind */
export const wandWerkstoff = (y0, y1) => mitWelt(new THREE.MeshStandardMaterial({ name: 'Wand', color: '#E6E9EA', roughness: 0.93, envMapIntensity: 0.85 }), {
  name: 'wand', uniforms: { uHoehen: { value: new THREE.Vector2(y0, y1) } }, kopf: 'uniform vec2 uHoehen;',
  licht: ALLES_MAL('(1.0 - 0.2 * exp(-(vWelt.y - uHoehen.x) * 3.2)) * (1.0 - 0.12 * exp(-(uHoehen.y - vWelt.y) * 3.0))'),
});
/** Abgehängte Decke im Raster 600 */
export const deckenWerkstoff = (x0, z0) => mitWelt(new THREE.MeshStandardMaterial({ name: 'Decke', color: '#F1F2F2', roughness: 0.95, envMapIntensity: 0.9 }), {
  name: 'decke', uniforms: { uUrsprung: { value: new THREE.Vector2(x0, z0) } }, kopf: 'uniform vec2 uUrsprung;',
  farbe: '{ vec2 q = (vWelt.xz - uUrsprung) / 0.6, f = fract(q); vec2 r = min(f, 1.0 - f) * 0.6; float ab = min(r.x, r.y), w = max(fwidth(vWelt.x) + fwidth(vWelt.z), 1e-5), kante = (1.0 - smoothstep(0.012, 0.012 + w, ab)); diffuseColor.rgb *= 1.0 - 0.1 * kante - 0.22 * (1.0 - smoothstep(0.0, 0.004 + w, abs(ab - 0.0125))) * min(1.0, 0.006 / w); }',
});

let farbe = null;
/** Mattes, einfarbiges Modell: Farbe kommt je Instanz */
export function farbWerkstoff() {
  return (farbe ||= new THREE.MeshStandardMaterial({ name: 'Einfarbig', color: '#ffffff', roughness: 0.72, envMapIntensity: 0.95, side: THREE.DoubleSide }));
}
const geister = new Map();
/** Durchscheinend: Flächen zart, Kanten deutlich */
export function geistWerkstoff(deckkraft) {
  const key = deckkraft.toFixed(2);
  if (geister.has(key)) return geister.get(key);
  if (geister.size > 24) { for (const m of geister.values()) m.dispose(); geister.clear(); }
  const m = new THREE.MeshBasicMaterial({ name: 'Durchscheinend', color: '#5E7486', transparent: true, depthWrite: false, opacity: Number(key), side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vB;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 n = normal;
      #ifdef USE_INSTANCING
        n = mat3(instanceMatrix) * n;
      #endif
      vN = normalMatrix * n; vB = -mvPosition.xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vB;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float rand = 1.0 - abs(dot(normalize(vN), normalize(vB))); diffuseColor.a *= 0.16 + 0.84 * rand * rand; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.86, 0.94), rand * 0.5); }');
  };
  m.customProgramCacheKey = () => 'geist';
  geister.set(key, m);
  return m;
}
