/* =====================================================================
   IT-Bauteile – Darstellung: baut aus den Maßen (kern.js) die 3D-Ansicht
   ---------------------------------------------------------------------
   anzeigen(k, bau)   Baugruppe → Produkt für die Bühne (k.bau() aus dem Baukasten), Türen und Auszüge beweglich
   Teile gleichen Werkstoffs werden je Gruppe zu einem Netz zusammengefasst. Lochfelder (über 20.000 Löcher je Tür) rechnet der
   Shader je Bildpunkt aus Lochgröße, Teilung und Blechdicke: maßhaltig, mit sichtbarer Lochwand und ohne Flimmern.
   Bausteine (mehrfach verwendete Baugruppen, g.muster) werden einmal gebaut und als InstancedMesh gezeichnet; ihre Netze bleiben über Umbauten hinweg im Speicher.
   Innenraum: Im Schrank kommt nur Licht durch Türen, offene Seiten und Boden an (bau.innen); ohne das wirkt eine Lochtür wie Glas.
   ===================================================================== */
import * as THREE from 'three';
import { powder, M, defineMaterials } from 'konfigurator/kit';
import { kreuz } from './kern.js';
import { bildZeichnen } from './bilder.js';
import { koerper } from './koerper.js';

const merk = new Map(), memo = (k, f) => { if (!merk.has(k)) merk.set(k, f()); return merk.get(k); };
/* ---------- Werkstoffe ---------- */
export const FARBE_LACK = { '7035': 1, '9005': 1 };
const werkstoff = (k, s) => memo('w' + s, () => verschatten(roherWerkstoff(k, s)));
function roherWerkstoff(k, s) {
  {
    defineMaterials(); const [art, wert] = s.split(':'), neu = (o, C = THREE.MeshStandardMaterial) => new C({ name: s, ...o });
    if (art === 'lack') return wert === '9005' ? schwarzLack() : powder(wert);
    if (art === 'kunststoff') return M.plastic(wert);
    return ({ zink: verzinkt, alu: () => M.alu, stahl: () => M.steel, edelstahl: () => M.stainless, chrom: () => M.chrome, schwarz: () => M.plasticBlack, matt: () => M.plasticMatte, gummi: () => (wert ? neu({ color: wert, roughness: 0.72 }) : M.rubber), guss: () => neu({ color: wert || '#B4B8BC', metalness: 0.55, roughness: 0.52, envMapIntensity: 1.1 }), grau: () => M.plasticGrey, weiss: () => M.plasticWhite,
      glas: () => neu({ color: '#A9ADAF', roughness: 0.03, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.6, specularIntensity: 1 }, THREE.MeshPhysicalMaterial),
      kupfer: () => neu({ color: '#C98A5E', metalness: 1, roughness: 0.24 }), messing: () => neu({ color: '#CFAE62', metalness: 1, roughness: 0.28 }), eloxal: () => neu({ color: wert || '#15161A', metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 }),
      lamellen: () => neu({ color: wert || '#8FA6B8', metalness: 0.75, roughness: 0.42 }), buerste: () => neu({ color: '#141516', roughness: 0.98 }), schaum: () => neu({ color: '#1B1C1E', roughness: 1 }), filz: () => neu({ color: '#D9C48E', roughness: 1 }),
      led: () => neu({ color: wert || '#7BE07B', emissive: wert || '#4BE04B', emissiveIntensity: 1.8, roughness: 0.3 }), acryl: () => neu({ color: wert || '#DCE6E8', roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false }, THREE.MeshPhysicalMaterial), klar: () => neu({ color: wert || '#EAF6F7', roughness: 0.12, transparent: true, opacity: 0.62, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.05 }, THREE.MeshPhysicalMaterial), pulver: () => neu({ color: wert || '#C9CBCD', metalness: 0.35, roughness: 0.48, envMapIntensity: 1.15 }), kabel: () => neu({ color: wert || '#17181A', roughness: 0.55 }) }[art] || (() => { throw new Error('Werkstoff unbekannt: ' + s); }))();
  }
}
/* ---------- Innenraum ---------- */
// Gemeinsame Werte aller Werkstoffe, je Modell vor dem Zeichnen gesetzt: Lage des Schranks, halbe Breite, Unter- und Oberkante, halbe Tiefe (m), Durchlass vorn, hinten, seitlich, unten (0–1)
const INNEN = { uInLage: { value: new THREE.Matrix4() }, uInMass: { value: new THREE.Vector4(1, 0, 1, 1) }, uInAuf: { value: new THREE.Vector4(1, 1, 1, 1) }, uInAn: { value: 0 } };
const INNEN_KOPF = `varying vec3 vInP; varying vec3 vInN; uniform vec4 uInMass; uniform vec4 uInAuf; uniform float uInAn;
// Anteil des Umgebungslichts an dieser Stelle: 1 außen; innen fällt er mit dem Abstand zu den Öffnungen. Punkt 3 cm vor der Fläche, damit Außenseiten als außen gelten
float inLicht(){ if (uInAn < 0.5) return 1.0; vec3 n = normalize(vInN), p = vInP + n * 0.03; float b = uInMass.x, t = uInMass.w;
  vec3 r = vec3(b - abs(p.x), min(p.y - uInMass.y, uInMass.z - p.y), t - abs(p.z)); float drin = smoothstep(-0.004, 0.012, min(r.x, min(r.y, r.z))); if (drin <= 0.0) return 1.0;
  float w = b * 1.05, v = t - p.z, h = t + p.z, u = p.y - uInMass.y;
  float l = uInAuf.x * (0.55 + 0.45 * n.z) / (1.0 + v * v / (w * w)) + uInAuf.y * (0.55 - 0.45 * n.z) / (1.0 + h * h / (w * w));
  l += uInAuf.z * ((0.5 + 0.4 * n.x) / (1.0 + (b - p.x) * (b - p.x) / (t * t)) + (0.5 - 0.4 * n.x) / (1.0 + (b + p.x) * (b + p.x) / (t * t))) + uInAuf.w * 0.22 * (0.6 - 0.4 * n.y) / (1.0 + u * u / (w * w));
  return mix(1.0, clamp(0.13 + 0.87 * l, 0.0, 1.0), drin); }`;
/** Kopie eines Werkstoffs, die auf den Innenraum reagiert */
function verschatten(g) {
  const m = g.clone(); m.onBeforeCompile = sh => { g.onBeforeCompile?.(sh); Object.assign(sh.uniforms, INNEN);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uInLage; varying vec3 vInP; varying vec3 vInN;').replace('#include <project_vertex>', '#include <project_vertex>\n{ mat4 lage = uInLage * modelMatrix;\n#ifdef USE_INSTANCING\nlage = lage * instanceMatrix;\n#endif\n vInP = (lage * vec4(transformed, 1.0)).xyz; vInN = mat3(lage) * objectNormal; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + INNEN_KOPF).replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float inL = inLicht(), inD = mix(0.42, 1.0, inL); reflectedLight.indirectDiffuse *= inL; reflectedLight.indirectSpecular *= inL; reflectedLight.directDiffuse *= inD; reflectedLight.directSpecular *= inD; }`); };
  m.customProgramCacheKey = () => 'innen|' + (g.customProgramCacheKey?.() || ''); return m;
}
/** Verschattung an das fertige Modell hängen; offene Türen lassen Licht herein */
function innenraum(w, bau) {
  const i = bau.innen, auf = {}, inv = new THREE.Matrix4(), stand = { vorn: i?.vorn ?? 1, hinten: i?.hinten ?? 1 };
  if (i) for (const [id, a] of Object.entries(w.userData.anims)) { const seite = i.tueren?.[id]; if (!seite) continue; const set = a.set; a.set = v => { set(v); auf[id] = v; const l = Object.keys(i.tueren).filter(t => i.tueren[t] === seite), offen = l.reduce((s, t) => s + Math.min(1, (auf[t] || 0) * 1.6), 0) / l.length; stand[seite] = i[seite] + (1 - i[seite]) * offen; }; }
  const setzen = () => { INNEN.uInAn.value = i ? 1 : 0; if (!i) return; INNEN.uInLage.value.copy(inv.copy(w.matrixWorld).invert()); INNEN.uInMass.value.set(i.b / 1000, i.y0 / 1000, i.y1 / 1000, i.t / 1000); INNEN.uInAuf.value.set(stand.vorn, stand.hinten, i.seiten, i.boden); };
  w.traverse(o => { if (o.isMesh && o.material?.visible !== false) o.onBeforeRender = setzen; });
}
// RAL 9005 matt glänzend wie auf den Produktfotos: etwas heller als reines Schwarz, sonst verschwinden Kanten und Lochung
const schwarzLack = () => memo('9005', () => { const m = powder('9005').clone(); m.onBeforeCompile = powder('9005').onBeforeCompile; m.customProgramCacheKey = powder('9005').customProgramCacheKey; m.color.set('#17181A'); m.roughness = 0.5; m.clearcoat = 0.22; m.envMapIntensity = 1.15; return m; });

// Bandverzinktes Blech: auf den Produktfotos neutral grau und so hell wie der Lack in RAL 7035
const verzinkt = () => memo('zink', () => { const m = M.zinc.clone(); m.onBeforeCompile = M.zinc.onBeforeCompile; m.customProgramCacheKey = M.zinc.customProgramCacheKey; m.color.set('#D3D4D1'); m.metalness = 0.45; m.roughness = 0.42; m.envMapIntensity = 1.05; return m; });

/* ---------- Lochfeld ---------- */
const LOCH_KOPF = `varying vec4 vFeld; varying vec3 vTu; varying vec3 vBlick;
float lfSechs(vec2 p, float r){ p = abs(p); return max(p.y, p.x * 0.8660254 + p.y * 0.5) - r; }
float lfForm(vec2 p, float r){ return LF_RUND == 1 ? length(p) - r : lfSechs(p, r); }
vec2 lfMitte(vec2 p, float t){ float sx = t * 0.8660254; vec2 z = vec2(2.0 * sx, t), a = floor(p / z + 0.5) * z, b = (floor((p - vec2(sx, 0.5 * t)) / z + 0.5)) * z + vec2(sx, 0.5 * t); vec2 da = p - a, db = p - b; return dot(da, da) < dot(db, db) ? a : b; }`;
function lochWerkstoff(k, stoff, { form = 'sechseck', loch, teilung }, t) {
  return memo(['l', stoff, form, loch, teilung, t].join('|'), () => {
    const g = werkstoff(k, stoff), m = g.clone(); m.name = `Lochblech ${stoff}`; m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false; m.clearcoat = 0;
    m.onBeforeCompile = sh => { g.onBeforeCompile?.(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 feld; attribute vec3 achseU; varying vec4 vFeld; varying vec3 vTu; varying vec3 vBlick;').replace('#include <project_vertex>', '#include <project_vertex>\nvFeld = feld; \n#ifdef USE_INSTANCING\nvTu = normalize(normalMatrix * mat3(instanceMatrix) * achseU);\n#else\nvTu = normalize(normalMatrix * achseU);\n#endif\nvBlick = mvPosition.xyz;');
      const f = v => v.toFixed(4);
      sh.fragmentShader = `#define LF_RUND ${form === 'rund' ? 1 : 0}\n` + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LOCH_KOPF)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 lfWand = vec3(0.0); float lfIn = 0.0;
        { vec3 N = normalize(vNormal), U = normalize(vTu), V = cross(N, U), B = normalize(vBlick);
          vec2 p = vFeld.xy; float bz = max(abs(dot(B, N)), 0.06); vec2 schub = vec2(dot(B, U), dot(B, V)) / bz * ${f(t)};
          vec2 c = lfMitte(p, ${f(teilung)}); bool drin = abs(c.x) <= vFeld.z - ${f(loch / Math.sqrt(3))} && abs(c.y) <= vFeld.w - ${f(loch / 2)};
          float r = ${f(loch / 2)}, dv = lfForm(p - c, r), dh = lfForm(p + schub - c, r), w = max(max(fwidth(p.x), fwidth(p.y)), 1e-4), d = max(dv, dh);
          float deck = drin ? smoothstep(-0.5 * w, 0.5 * w, d) : 1.0;
          float offen = pow(max(0.0, ${f(loch)} - length(schub)), 2.0) / ${f(teilung * teilung)} * ${form === 'rund' ? '0.9069' : '1.0'};
          bool rand = abs(p.x) > vFeld.z - ${f(loch / 2)} || abs(p.y) > vFeld.w - ${f(loch / 2)};
          float fern = smoothstep(0.3, 0.62, w / ${f(teilung)}), steg = 1.0 - ${f(loch * loch / teilung / teilung)} * ${form === 'rund' ? '0.9069' : '1.0'};
          diffuseColor.a = mix(deck, rand ? 1.0 : 1.0 - offen, fern); if (!rand) diffuseColor.rgb *= mix(1.0, mix(0.5, 1.0, clamp(steg / max(1.0 - offen, 0.01), 0.0, 1.0)), fern);
          if (diffuseColor.a < 0.004) discard;
          if (drin && dv < 0.0 && dh >= 0.0) { lfIn = 1.0 - fern; vec2 g = normalize(c - (p + schub) + vec2(1e-5)); lfWand = normalize(U * g.x + V * g.y - B * 0.15); diffuseColor.rgb *= 0.82; } }`)
        .replace('#include <clearcoat_normal_fragment_begin>', `if (lfIn > 0.0) normal = normalize(mix(normal, lfWand, lfIn));\n#include <clearcoat_normal_fragment_begin>`); };
    m.customProgramCacheKey = () => ['lf', g.customProgramCacheKey?.() || '', form, loch, teilung, t].join('|'); return m;
  });
}

/* ---------- Geometrie ---------- */
const formen = new Map();
/** Prisma in eigener Lage: Punkte, Normalen, Dreiecke (mm) */
function form(p) {
  const key = p.t.toFixed(3) + '|' + [p.kontur, ...p.loecher].map(k => k.map(q => `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.b.toFixed(4)}`).join(' ')).join('/'); let f = formen.get(key); if (f) return f;
  const pos = [], nor = [], idx = [], ringe = [];
  for (const k of [p.kontur, ...p.loecher]) { const ring = [], n = k.length;
    for (let i = 0; i < n; i++) { const a = k[i], b = k[(i + 1) % n], pts = [[a.x, a.y]], nn = [];
      if (a.b) { const w = 4 * Math.atan(a.b), dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), r = l / 2 / Math.sin(Math.abs(w) / 2), h = r * Math.cos(Math.abs(w) / 2), s = a.b > 0 ? 1 : -1, mx = (a.x + b.x) / 2 - dy / l * h * s, my = (a.y + b.y) / 2 + dx / l * h * s;
        const st = Math.max(2, Math.ceil(Math.abs(w) / (r < 1.6 ? 1.05 : r < 4 ? 0.6 : r < 15 ? 0.36 : 0.2))), w0 = Math.atan2(a.y - my, a.x - mx); for (let j = 0; j <= st; j++) { const q = w0 + w * j / st; if (j && j < st) pts.push([mx + r * Math.cos(q), my + r * Math.sin(q)]); nn.push([Math.cos(q) * s, Math.sin(q) * s]); } }
      else { const l = Math.hypot(b.x - a.x, b.y - a.y); nn.push([(b.y - a.y) / l, -(b.x - a.x) / l]); }
      pts.push([b.x, b.y]);
      for (let j = 0; j < pts.length - 1; j++) { const A = pts[j], B = pts[j + 1], na = nn[Math.min(j, nn.length - 1)], nb = nn[Math.min(j + 1, nn.length - 1)], v = pos.length / 3; pos.push(A[0], A[1], 0, B[0], B[1], 0, B[0], B[1], p.t, A[0], A[1], p.t); nor.push(na[0], na[1], 0, nb[0], nb[1], 0, nb[0], nb[1], 0, na[0], na[1], 0); idx.push(v, v + 1, v + 2, v, v + 2, v + 3); ring.push(new THREE.Vector2(A[0], A[1])); } }
    ringe.push(ring); }
  const drei = THREE.ShapeUtils.triangulateShape(ringe[0], ringe.slice(1)), alle = ringe.flat();
  for (const [h, nz] of [[p.t, 1], [0, -1]]) { const v = pos.length / 3; for (const q of alle) { pos.push(q.x, q.y, h); nor.push(0, 0, nz); } for (const [a, b, c] of drei) nz > 0 ? idx.push(v + a, v + b, v + c) : idx.push(v + a, v + c, v + b); }
  f = { pos: new Float32Array(pos), nor: new Float32Array(nor), idx }; if (formen.size > 4000) formen.clear(); formen.set(key, f); return f;
}
class Sammler {
  constructor() { this.pos = []; this.nor = []; this.idx = []; this.n = 0; }
  prisma(p) { const f = form(p), w = kreuz(p.u, p.v), { o, u, v } = p, P = new Float32Array(f.pos.length), N = new Float32Array(f.pos.length);
    for (let i = 0; i < f.pos.length; i += 3) { const a = f.pos[i], b = f.pos[i + 1], c = f.pos[i + 2], d = f.nor[i], e = f.nor[i + 1], g = f.nor[i + 2]; for (let j = 0; j < 3; j++) { P[i + j] = (o[j] + u[j] * a + v[j] * b + w[j] * c) / 1000; N[i + j] = u[j] * d + v[j] * e + w[j] * g; } }
    this.dazu(P, N, f.idx); }
  /** CAD-Körper: Netz in die Lage { o, u, v } drehen */
  cad({ id, i, o, u, v }) { const k = koerper(id)?.[i]; if (!k) throw new Error(`CAD-Körper „${id}“ ist nicht geladen`); const w = kreuz(u, v), n = k.pos.length, P = new Float32Array(n), N = new Float32Array(n);
    for (let a = 0; a < n; a += 3) for (let j = 0; j < 3; j++) { P[a + j] = (o[j] + u[j] * k.pos[a] + v[j] * k.pos[a + 1] + w[j] * k.pos[a + 2]) / 1000; N[a + j] = u[j] * k.nor[a] + v[j] * k.nor[a + 1] + w[j] * k.nor[a + 2]; }
    this.dazu(P, N, k.idx); }
  dazu(P, N, idx) { this.pos.push(P); this.nor.push(N); this.idx.push([idx, this.n]); this.n += P.length / 3; }
  fertig() { const g = new THREE.BufferGeometry(), P = new Float32Array(this.n * 3), N = new Float32Array(this.n * 3), I = new Uint32Array(this.idx.reduce((s, [l]) => s + l.length, 0)); let a = 0, b = 0; for (const p of this.pos) { P.set(p, a); a += p.length; } a = 0; for (const p of this.nor) { N.set(p, a); a += p.length; } for (const [l, v] of this.idx) for (let i = 0; i < l.length; i++) I[b++] = l[i] + v;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }
}
/** Punkte einer Leitung mit Bögen in den Ecken (Radius r) */
export function leitungsPunkte(p, r) { const l = [p[0]], V = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = a => Math.hypot(...a);
  for (let i = 1; i < p.length - 1; i++) { const a = V(p[i], p[i - 1]), b = V(p[i], p[i + 1]), la = L(a), lb = L(b), e = a.map(v => v / la), f = b.map(v => v / lb), c = e[0] * f[0] + e[1] * f[1] + e[2] * f[2], w = Math.acos(Math.max(-1, Math.min(1, c))); if (Math.PI - w < 0.02) continue;
    const s = Math.min(r / Math.tan(w / 2), la * 0.49, lb * 0.49), A = p[i].map((v, j) => v + e[j] * s), B = p[i].map((v, j) => v + f[j] * s); for (let j = 0; j <= 8; j++) { const t = j / 8; l.push([0, 1, 2].map(q => (1 - t) ** 2 * A[q] + 2 * t * (1 - t) * p[i][q] + t * t * B[q])); } }
  l.push(p[p.length - 1]); return l; }
/** Punkte eines weich verlegten Kabels (Catmull-Rom, ohne Überschwingen) */
const weichePunkte = (punkte, fein) => new THREE.CatmullRomCurve3(punkte.map(q => new THREE.Vector3(...q)), false, 'centripetal').getPoints((punkte.length - 1) * fein).map(q => q.toArray());
function rohrGeometrie({ d, punkte, ecke, weich, fein, seiten }) {
  const p = (weich ? weichePunkte(punkte, fein) : leitungsPunkte(punkte, ecke)).map(q => new THREE.Vector3(q[0] / 1000, q[1] / 1000, q[2] / 1000)).filter((q, i, l) => !i || q.distanceTo(l[i - 1]) > 1e-6), n = weich ? seiten : d < 5 ? 8 : d < 14 ? 12 : 20, P = [], N = [], I = [];
  let t = p[1].clone().sub(p[0]).normalize(), q = new THREE.Vector3(Math.abs(t.y) < 0.9 ? 0 : 1, Math.abs(t.y) < 0.9 ? 1 : 0, 0).cross(t).normalize();
  p.forEach((c, i) => { const vor = p[Math.max(0, i - 1)], nach = p[Math.min(p.length - 1, i + 1)], t2 = nach.clone().sub(vor).normalize(); q.sub(t2.clone().multiplyScalar(q.dot(t2))).normalize(); const w = t2.clone().cross(q); t = t2;
    for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2, r = q.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); P.push(c.x + r.x * d / 2000, c.y + r.y * d / 2000, c.z + r.z * d / 2000); N.push(r.x, r.y, r.z); if (i && j) { const e = i * (n + 1) + j; I.push(e - n - 2, e - n - 1, e, e - n - 2, e, e - 1); } } });
  for (const [i, s] of [[0, -1], [p.length - 1, 1]]) { const v = P.length / 3, r0 = i * (n + 1), dir = (s < 0 ? p[0].clone().sub(p[1]) : p[i].clone().sub(p[i - 1])).normalize(); P.push(p[i].x, p[i].y, p[i].z); N.push(dir.x, dir.y, dir.z); for (let j = 0; j <= n; j++) { P.push(P[(r0 + j) * 3], P[(r0 + j) * 3 + 1], P[(r0 + j) * 3 + 2]); N.push(dir.x, dir.y, dir.z); if (j) s > 0 ? I.push(v, v + j, v + j + 1) : I.push(v, v + j + 1, v + j); } }
  return [new Float32Array(P), new Float32Array(N), I];
}
/** Bildfläche, bei hoehen in Streifen entlang u gewölbt */
function schildGeometrie({ o, u, v, b, h, hoehen }) {
  const l = hoehen || [0, 0], k = l.length - 1, n = kreuz(u, v), P = [], N = [], T = [], I = [];
  l.forEach((d, i) => { const s = (l[Math.min(k, i + 1)] - l[Math.max(0, i - 1)]) / (b / k * (Math.min(k, i + 1) - Math.max(0, i - 1))), q = Math.hypot(1, s); for (const f of [0, 1]) { for (let j = 0; j < 3; j++) { P.push((o[j] + u[j] * b * i / k + v[j] * h * f + n[j] * d) / 1000); N.push((n[j] - u[j] * s) / q); } T.push(i / k, f); } if (i) { const e = i * 2; I.push(e - 2, e, e + 1, e - 2, e + 1, e - 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}
function bildWerkstoff(bild) { return memo('b' + bild, () => { const { canvas, leucht = 0, rau = 0.5, metall = 0 } = bildZeichnen(bild), t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  return new THREE.MeshStandardMaterial({ name: 'Bild ' + bild, map: t, roughness: rau, metalness: metall, transparent: true, alphaTest: 0.02, ...(leucht ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: leucht } : {}) }); }); }

/* ---------- Zusammensetzen ---------- */
const bausteinNetze = new Map();
/** Netze eines Bausteins: je Werkstoff eines, Untergruppen eingerechnet. [{ geo, mat, name, schatten }] */
function netzeAus(quelle) {
  quelle.updateMatrixWorld(true); const nach = new Map(), l = [];
  quelle.traverse(o => { if (!o.isMesh) return; const g = o.geometry.applyMatrix4(o.matrixWorld); g.attributes.achseU?.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(o.matrixWorld)); const einfach = !g.attributes.feld && !g.attributes.uv; if (!einfach) { l.push({ geo: g, mat: o.material, name: o.name, schatten: o.castShadow }); return; } if (!nach.has(o.material)) nach.set(o.material, []); nach.get(o.material).push(o); });
  for (const [mat, os] of nach) { const n = os.reduce((s, o) => s + o.geometry.attributes.position.count, 0), i = os.reduce((s, o) => s + o.geometry.index.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint32Array(i); let v = 0, k = 0;
    for (const o of os) { const g = o.geometry; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); for (let q = 0; q < g.index.count; q++) I[k++] = g.index.array[q] + v; v += g.attributes.position.count; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setIndex(new THREE.BufferAttribute(I, 1)); l.push({ geo, mat, name: os[0].name, schatten: os[0].castShadow }); }
  for (const q of l) { q.geo.userData.shared = true; q.geo.computeBoundingSphere(); q.geo.computeBoundingBox(); } return l;
}
export function anzeigen(k, bau) {
  const b = k.bau(), RAD = Math.PI / 180, traeger = [];
  const stelle = (g, ziel) => { const h = b.gruppe(g.name, ...g.pos, { in: ziel }); h.rotation.set(...g.dreh.map(w => w * RAD)); return h; };
  const gruppe = (g, ziel, halt) => {
    let hier = ziel; if (g !== bau.wurzel) { hier = stelle(g, ziel); if (g.bewegung) { halt = { obj: hier, muster: new Map() }; traeger.push(halt); } if (g.bewegung?.art === 'tuer' && g.dreh.some(Boolean)) { const h = b.gruppe(g.name + ' beweglich', 0, 0, 0, { in: hier }); hier = h; halt.obj = h; } }
    if (g.muster && halt) { if (!bausteinNetze.has(g.muster)) { const q = new THREE.Group(); inhalt(g, q, null); bausteinNetze.set(g.muster, netzeAus(q)); } if (!halt.muster.has(g.muster)) halt.muster.set(g.muster, []); halt.muster.get(g.muster).push(hier); return hier; }
    inhalt(g, hier, halt); if (g.bewegung) { const { art, ...o } = g.bewegung; b[art](hier, o); } return hier;
  };
  const inhalt = (g, hier, halt) => {
    const nach = new Map();
    for (const t of g.teile) {
      const s = t.stoff; if (t.schild) { const { bild } = t.schild, geo = schildGeometrie(t.schild); const m = new THREE.Mesh(geo, bildWerkstoff(bild)); m.name = t.name; m.receiveShadow = true; hier.add(m); continue; }
      if (!nach.has(s)) nach.set(s, new Sammler()); const S = nach.get(s); if (t.rohr) { S.dazu(...rohrGeometrie(t.rohr)); continue; } if (t.cad) { S.cad(t.cad); continue; }
      for (const p of t.prismen) { const f = p.feld; if (!f) { S.prisma(p); continue; }
        const x0 = f.x - f.b / 2, x1 = f.x + f.b / 2, y0 = f.y - f.h / 2, y1 = f.y + f.h / 2; S.prisma({ ...p, loecher: [...p.loecher, [{ x: x0, y: y0, b: 0 }, { x: x0, y: y1, b: 0 }, { x: x1, y: y1, b: 0 }, { x: x1, y: y0, b: 0 }]] });
        const n = kreuz(p.u, p.v), geo = new THREE.BufferGeometry(), at = (x, y) => [0, 1, 2].map(i => (p.o[i] + p.u[i] * x + p.v[i] * y + n[i] * p.t) / 1000); geo.setAttribute('position', new THREE.Float32BufferAttribute([...at(x0, y0), ...at(x1, y0), ...at(x1, y1), ...at(x0, y1)], 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n, ...n, ...n], 3)); geo.setAttribute('achseU', new THREE.Float32BufferAttribute([...p.u, ...p.u, ...p.u, ...p.u], 3));
        const B = f.b / 2, H = f.h / 2; geo.setAttribute('feld', new THREE.Float32BufferAttribute([-B, -H, B, H, B, -H, B, H, B, H, B, H, -B, H, B, H], 4)); geo.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(geo, lochWerkstoff(k, s, f, p.t)); m.name = 'Lochfeld ' + t.name; hier.add(m); }
    }
    for (const [s, S] of nach) if (S.n) { const mat = werkstoff(k, s), m = new THREE.Mesh(S.fertig(), mat); m.name = `${g.name} · ${s}`; m.castShadow = !mat.transparent; m.receiveShadow = true; hier.add(m); }
    for (const c of g.kinder) gruppe(c, hier, halt);
  };
  const boden = { obj: b.wurzel, muster: new Map() }; traeger.push(boden); gruppe(bau.wurzel, b.wurzel, boden); bausteineSetzen(b, traeger); const w = b.fertig({ masse: bau.masse, ansichten: bau.ansichten }); w.userData.bau = bau; innenraum(w, bau); return w;
}
/** Exemplare gleicher Bausteine am selben beweglichen Teil zu einem InstancedMesh je Werkstoff zusammenfassen */
function bausteineSetzen(b, traeger) {
  b.wurzel.updateMatrixWorld(true);
  for (const { obj, muster } of traeger) { const inv = obj.matrixWorld.clone().invert();
    for (const [key, orte] of muster) for (const { geo, mat, name, schatten } of bausteinNetze.get(key)) {
      const m = orte.length > 1 ? new THREE.InstancedMesh(geo, mat, orte.length) : new THREE.Mesh(geo, mat); m.name = name; m.castShadow = schatten; m.receiveShadow = true;
      orte.forEach((o, i) => { const l = inv.clone().multiply(o.matrixWorld); if (orte.length > 1) m.setMatrixAt(i, l); else l.decompose(m.position, m.quaternion, m.scale); }); if (orte.length > 1) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.computeBoundingBox(); } obj.add(m); }
    for (const orte of muster.values()) for (const o of orte) o.removeFromParent(); }
}
