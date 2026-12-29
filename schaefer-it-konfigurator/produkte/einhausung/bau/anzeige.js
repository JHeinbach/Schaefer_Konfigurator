/* =====================================================================
   IT-Bauteile – Darstellung: baut aus den Maßen (kern.js) die 3D-Ansicht
   ---------------------------------------------------------------------
   anzeigen(k, bau, o)   Baugruppe → Produkt für die Bühne (k.bau() aus dem Baukasten), Türen und Auszüge beweglich
     o.bausteine = fn(liste)   feste Bausteine nicht zeichnen, sondern als [{ key, g, lagen: [Matrix4] }] melden (IT-Planer: planer/seite/szene/felder.js)
     o.platz = 'a'             eigene Werkstoffe für den Innenraum: mehrere Modelle mit verschiedenem Innenraum in einer Szene
   bausteinNetz(k, teil, stufe)   Netze eines so gemeldeten Bausteins: 0 wie im Konfigurator, 1 Fernansicht (ein Netz, Farbe und Glanz je Punkt)
   bausteineRaeumen(behalten)     Netze freigeben, deren Schlüssel nicht in der Menge steht
   Teile gleichen Werkstoffs werden je Gruppe zu einem Netz zusammengefasst. Lochfelder (über 20.000 Löcher je Tür) rechnet der
   Shader je Bildpunkt aus Lochgröße, Teilung und Blechdicke: maßhaltig, mit sichtbarer Lochwand und ohne Flimmern.
   Bausteine (mehrfach verwendete Baugruppen, g.muster) werden einmal gebaut und als InstancedMesh gezeichnet; ihre Netze bleiben über Umbauten hinweg im Speicher.
   Innenraum: Im Schrank kommt nur Licht durch Türen, offene Seiten und Boden an (bau.innen); ohne das wirkt eine Lochtür wie Glas.
   ===================================================================== */
import * as THREE from 'three';
import { powder, M, defineMaterials } from 'konfigurator/kit';
import { kreuz, leitungsPunkte, umfang } from './kern.js';
import { bildZeichnen } from './bilder.js';
import { koerper } from './koerper.js';

const merk = new Map(), memo = (k, f) => { if (!merk.has(k)) merk.set(k, f()); return merk.get(k); };
/* ---------- Werkstoffe ---------- */
export const FARBE_LACK = { '7035': 1, '9005': 1 };
/** lokal: { key, uniforms } eines Bausteins mit eigenem Innenraum */
const werkstoff = (k, s, lokal) => memo('w' + s + (lokal ? '|' + lokal.key : ''), () => verschatten(roherWerkstoff(k, s), lokal));
function roherWerkstoff(k, s) {
  {
    defineMaterials(); const [art, wert] = s.split(':'), neu = (o, C = THREE.MeshStandardMaterial) => new C({ name: s, ...o });
    if (art === 'lack') return wert === '9005' ? schwarzLack() : powder(wert);
    if (art === 'kunststoff') return M.plastic(wert);
    return ({ zink: verzinkt, alu: () => M.alu, stahl: () => M.steel, edelstahl: () => M.stainless, chrom: () => M.chrome, schwarz: () => M.plasticBlack, matt: () => M.plasticMatte, gummi: () => (wert ? neu({ color: wert, roughness: 0.72 }) : M.rubber), guss: () => neu({ color: wert || '#B4B8BC', metalness: 0.55, roughness: 0.52, envMapIntensity: 1.1 }), grau: () => M.plasticGrey, weiss: () => M.plasticWhite,
      glas: () => neu({ color: '#A9ADAF', roughness: 0.03, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.6, specularIntensity: 1 }, THREE.MeshPhysicalMaterial),
      kupfer: () => neu({ color: '#C98A5E', metalness: 1, roughness: 0.24 }), messing: () => neu({ color: '#CFAE62', metalness: 1, roughness: 0.28 }), eloxal: () => neu({ color: wert || '#15161A', metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 }),
      lamellen: () => neu({ color: wert || '#8FA6B8', metalness: 0.75, roughness: 0.42 }), buerste: () => neu({ color: '#141516', roughness: 0.98 }), schaum: () => neu({ color: '#1B1C1E', roughness: 1 }), filz: () => neu({ color: '#D9C48E', roughness: 1 }),
      luft: () => neu({ color: wert, emissive: wert, emissiveIntensity: 0.35, roughness: 0.6, transparent: true, opacity: 0.72 }), led: () => neu({ color: wert || '#7BE07B', emissive: wert || '#4BE04B', emissiveIntensity: 1.8, roughness: 0.3 }), acryl: () => neu({ color: wert || '#DCE6E8', roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false }, THREE.MeshPhysicalMaterial), klar: () => neu({ color: wert || '#EAF6F7', roughness: 0.12, transparent: true, opacity: 0.62, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.05 }, THREE.MeshPhysicalMaterial), pulver: () => neu({ color: wert || '#C9CBCD', metalness: 0.35, roughness: 0.48, envMapIntensity: 1.15 }), kabel: () => neu({ color: wert || '#17181A', roughness: 0.55 }) }[art] || (() => { throw new Error('Werkstoff unbekannt: ' + s); }))();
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
/** Kopie eines Werkstoffs, die auf den Innenraum reagiert. Bausteine rechnen in ihrer eigenen Lage, deshalb haben alle Exemplare dieselben Werte */
function verschatten(g, lokal) {
  const m = g.clone(); m.onBeforeCompile = sh => { g.onBeforeCompile?.(sh); Object.assign(sh.uniforms, lokal ? lokal.uniforms : INNEN); if (lokal && !lokal.welt) sh.vertexShader = '#define INNEN_LOKAL\n' + sh.vertexShader;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uInLage; varying vec3 vInP; varying vec3 vInN;').replace('#include <project_vertex>', '#include <project_vertex>\n{ mat4 lage = uInLage * modelMatrix;\n#ifdef USE_INSTANCING\nlage = lage * instanceMatrix;\n#endif\n \n#ifdef INNEN_LOKAL\nvInP = transformed; vInN = objectNormal;\n#else\nvInP = (lage * vec4(transformed, 1.0)).xyz; vInN = mat3(lage) * objectNormal;\n#endif\n}');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + INNEN_KOPF).replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float inL = inLicht(), inD = mix(0.42, 1.0, inL); reflectedLight.indirectDiffuse *= inL; reflectedLight.indirectSpecular *= inL; reflectedLight.directDiffuse *= inD; reflectedLight.directSpecular *= inD; }`); };
  m.customProgramCacheKey = () => `innen${lokal && !lokal.welt ? '-lokal' : ''}|` + (g.customProgramCacheKey?.() || ''); return m;
}
/** Eigene Werte für den Innenraum eines Bausteins (Schrank mit festen Türen); tuer: 0 zu bis 1 auf */
const lokalInnen = (i, tuer) => { const auf = o => o + (1 - o) * Math.min(1, tuer * 1.6); return { key: [i.b, i.t, i.y0, i.y1, i.vorn, i.hinten, i.seiten, i.boden, tuer].join(), uniforms: { uInLage: { value: new THREE.Matrix4() }, uInMass: { value: new THREE.Vector4(i.b / 1000, i.y0 / 1000, i.y1 / 1000, i.t / 1000) }, uInAuf: { value: new THREE.Vector4(auf(i.vorn), auf(i.hinten), i.seiten, i.boden) }, uInAn: { value: 1 } } }; };
/** Eigener Satz Werte wie INNEN, für mehrere Modelle mit Innenraum in einer Szene */
const eigenInnen = platz => memo('platz' + platz, () => ({ key: 'platz' + platz, welt: true, uniforms: { uInLage: { value: new THREE.Matrix4() }, uInMass: { value: new THREE.Vector4(1, 0, 1, 1) }, uInAuf: { value: new THREE.Vector4(1, 1, 1, 1) }, uInAn: { value: 0 } } }));
/** Verschattung an das fertige Modell hängen; offene Türen lassen Licht herein */
function innenraum(w, bau, INNEN) {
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
function lochWerkstoff(k, stoff, { form = 'sechseck', loch, teilung }, t, lokal) {
  return memo(['l', stoff, form, loch, teilung, t, lokal?.key || ''].join('|'), () => {
    const g = werkstoff(k, stoff, lokal), m = g.clone(); m.name = `Lochblech ${stoff}`; m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false; m.clearcoat = 0;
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
/** Stufe 2 (IT-Planer, ganze Räume): nur Teile, die aus einigen Metern noch auffallen */
const zuKleinWeit = p => { const [a, b, c] = [p.t, ...spanne(p.kontur)].sort((q, w) => w - q); void c; return a < 90 || b < 9; }, weit = p => (p.loecher.length ? { ...p, loecher: p.loecher.filter(l => Math.min(...spanne(l)) >= 130) } : p);
/** Fernansicht: Teile unter 26 mm entfallen, Löcher unter 34 mm bleiben geschlossen */
const spanne = k => { const u = umfang(k); return [u.x1 - u.x0, u.y1 - u.y0]; }, ALS_QUADER = /^(Scharnier|Anlauf|Hutmutter|Schließblech|Stangenführung|Schlossgehäuse|Zahnscheibe|Kabelfinger|Eckverbinder|Einbauwinkel|Schnellverschluss)/, zuKlein = p => Math.max(p.t, ...spanne(p.kontur)) < 26, fern = p => (p.loecher.length ? { ...p, loecher: p.loecher.filter(l => Math.min(...spanne(l)) >= 34) } : p);
/** Prisma in eigener Lage: Punkte, Normalen, Dreiecke (mm) */
function form(p, wenig = false) {
  const key = (wenig ? 'w' : '') + p.t.toFixed(3) + '|' + [p.kontur, ...p.loecher].map(k => k.map(q => `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.b.toFixed(4)}`).join(' ')).join('/'); let f = formen.get(key); if (f) return f;
  const pos = [], nor = [], idx = [], ringe = [];
  for (const k of [p.kontur, ...p.loecher]) { const ring = [], n = k.length;
    for (let i = 0; i < n; i++) { const a = k[i], b = k[(i + 1) % n], pts = [[a.x, a.y]], nn = [];
      if (a.b) { const w = 4 * Math.atan(a.b), dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), r = l / 2 / Math.sin(Math.abs(w) / 2), h = r * Math.cos(Math.abs(w) / 2), s = a.b > 0 ? 1 : -1, mx = (a.x + b.x) / 2 - dy / l * h * s, my = (a.y + b.y) / 2 + dx / l * h * s;
        const st = wenig ? Math.max(Math.abs(w) > 2.5 ? 3 : 1, Math.ceil(Math.abs(w) / (r < 20 ? 1.7 : 0.6))) : Math.max(2, Math.ceil(Math.abs(w) / (r < 1.6 ? 1.05 : r < 4 ? 0.6 : r < 15 ? 0.36 : 0.2))), w0 = Math.atan2(a.y - my, a.x - mx); for (let j = 0; j <= st; j++) { const q = w0 + w * j / st; if (j && j < st) pts.push([mx + r * Math.cos(q), my + r * Math.sin(q)]); nn.push([Math.cos(q) * s, Math.sin(q) * s]); } }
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
  prisma(p, wenig) { const f = form(p, wenig), w = kreuz(p.u, p.v), { o, u, v } = p, P = new Float32Array(f.pos.length), N = new Float32Array(f.pos.length);
    for (let i = 0; i < f.pos.length; i += 3) { const a = f.pos[i], b = f.pos[i + 1], c = f.pos[i + 2], d = f.nor[i], e = f.nor[i + 1], g = f.nor[i + 2]; for (let j = 0; j < 3; j++) { P[i + j] = (o[j] + u[j] * a + v[j] * b + w[j] * c) / 1000; N[i + j] = u[j] * d + v[j] * e + w[j] * g; } }
    this.dazu(P, N, f.idx); }
  /** CAD-Körper: Netz in die Lage { o, u, v } drehen */
  cad({ id, i, o, u, v }) { const k = koerper(id)?.[i]; if (!k) throw new Error(`CAD-Körper „${id}“ ist nicht geladen`); const w = kreuz(u, v), n = k.pos.length, P = new Float32Array(n), N = new Float32Array(n);
    for (let a = 0; a < n; a += 3) for (let j = 0; j < 3; j++) { P[a + j] = (o[j] + u[j] * k.pos[a] + v[j] * k.pos[a + 1] + w[j] * k.pos[a + 2]) / 1000; N[a + j] = u[j] * k.nor[a] + v[j] * k.nor[a + 1] + w[j] * k.nor[a + 2]; }
    this.dazu(P, N, k.idx); }
  /** Fernansicht: Hülle des CAD-Körpers */
  quader({ o, u, v, huelle: h }) { this.prisma({ o: [0, 1, 2].map(i => o[i] + u[i] * h[0] + v[i] * h[1] + kreuz(u, v)[i] * h[2]), u, v, t: h[5] - h[2], kontur: [[h[0], h[1]], [h[3], h[1]], [h[3], h[4]], [h[0], h[4]]].map(([x, y]) => ({ x: x - h[0], y: y - h[1], b: 0 })), loecher: [] }); }
  dazu(P, N, idx) { this.pos.push(P); this.nor.push(N); this.idx.push([idx, this.n]); this.n += P.length / 3; }
  fertig() { const g = new THREE.BufferGeometry(), P = new Float32Array(this.n * 3), N = new Float32Array(this.n * 3), I = new Uint32Array(this.idx.reduce((s, [l]) => s + l.length, 0)); let a = 0, b = 0; for (const p of this.pos) { P.set(p, a); a += p.length; } a = 0; for (const p of this.nor) { N.set(p, a); a += p.length; } for (const [l, v] of this.idx) for (let i = 0; i < l.length; i++) I[b++] = l[i] + v;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }
}
function rohrGeometrie({ d, punkte, ecke, teile, seiten }, grob = false) {
  const p = leitungsPunkte(punkte, ecke, teile || (grob ? 3 : 8)).map(q => new THREE.Vector3(q[0] / 1000, q[1] / 1000, q[2] / 1000)).filter((q, i, l) => !i || q.distanceTo(l[i - 1]) > 1e-6), n = seiten || (grob ? (d < 14 ? 5 : 8) : d < 5 ? 8 : d < 14 ? 12 : 20), P = [], N = [], I = [];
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
function bildWerkstoff(bild) { return memo('b' + bild, () => { const { canvas, leucht = 0, rau = 0.5, metall = 0, opak = false, stanz = false } = bildZeichnen(bild), t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  return new THREE.MeshStandardMaterial({ name: 'Bild ' + bild, map: t, roughness: rau, metalness: metall, ...(opak ? {} : stanz ? { alphaTest: 0.5 } : { transparent: true, alphaTest: 0.02 }), ...(leucht ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: leucht } : {}) }); }); }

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
const bausteinKey = (g, tuerStand) => `${g.muster}${g.grob ? '|fern' : ''}|${tuerStand}`;
/** teil = { key, g, tuerStand } aus o.bausteine */
export function bausteinNetz(k, { key, g, tuerStand = 0, eigen = null }, stufe = 0) {
  const name = [key, stufe, eigen?.key || ''].join('||'), da = bausteinNetze.get(name); if (da) return da.netze;
  const q = new THREE.Group(), lokal = g.innen ? lokalInnen(g.innen, tuerStand) : eigen; zeichner(k, { tuerStand }).inhalt(g, q, null, { grob: stufe ? 2 : g.grob, lokal });
  const netze = stufe ? zusammenfassen(netzeAus(q), lokal) : netzeAus(q); bausteinNetze.set(name, { key, netze }); return netze;
}
export function bausteineRaeumen(behalten) { let n = 0; for (const [name, { key, netze }] of bausteinNetze) if (!behalten.has(key)) { for (const q of netze) q.geo.dispose(); bausteinNetze.delete(name); n++; } return n; }
/** Vor dem Zeichnen von Netzen ohne eigenen Innenraum: gemeinsame Werte abschalten (mesh.onBeforeRender) */
export const innenAus = () => { INNEN.uInAn.value = 0; };
/** Werkstoff der Fernansicht: Farbe je Punkt, Rauheit und Metall im Merkmal „glanz“ */
const fernWerkstoff = lokal => memo('fern' + (lokal?.key || ''), () => { const g = new THREE.MeshStandardMaterial({ name: 'Fernansicht', vertexColors: true, envMapIntensity: 1.1 });
  g.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 glanz; varying vec2 vGlanz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlanz = glanz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGlanz;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vGlanz.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vGlanz.y;'); }; g.customProgramCacheKey = () => 'fern'; return verschatten(g, lokal); });
/** Undurchsichtige Netze ohne Bild zu einem Netz */
function zusammenfassen(l, lokal) {
  const dicht = l.filter(q => !q.mat.transparent && !q.mat.map && !q.geo.attributes.feld), rest = l.filter(q => !dicht.includes(q)); if (!dicht.length) return rest;
  const n = dicht.reduce((s, q) => s + q.geo.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), G = new Float32Array(n * 2), I = new Uint32Array(dicht.reduce((s, q) => s + q.geo.index.count, 0)); let v = 0, i = 0;
  for (const { geo, mat } of dicht) { const c = mat.color, m = geo.attributes.position.count; P.set(geo.attributes.position.array, v * 3); N.set(geo.attributes.normal.array, v * 3); for (let j = v; j < v + m; j++) { C[j * 3] = c.r; C[j * 3 + 1] = c.g; C[j * 3 + 2] = c.b; G[j * 2] = mat.roughness; G[j * 2 + 1] = mat.metalness; } for (let j = 0; j < geo.index.count; j++) I[i++] = geo.index.array[j] + v; v += m; geo.dispose(); }
  const geo = new THREE.BufferGeometry(); for (const [name, a, g] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['glanz', G, 2]]) geo.setAttribute(name, new THREE.BufferAttribute(a, g)); geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.userData.shared = true; geo.computeBoundingSphere(); geo.computeBoundingBox();
  return [{ geo, mat: fernWerkstoff(lokal), name: dicht[0].name, schatten: true }, ...rest];
}
export function anzeigen(k, bau, { bausteine = null, platz = '' } = {}) {
  const eigen = platz ? eigenInnen(platz) : null, traeger = [], b = k.bau(), { gruppe, teile } = zeichner(k, bau, b, traeger);
  const boden = { obj: b.wurzel, muster: new Map() }; traeger.push(boden); gruppe(bau.wurzel, b.wurzel, boden, { lokal: eigen });
  if (bausteine) { b.wurzel.updateMatrixWorld(true); const inv = b.wurzel.matrixWorld.clone().invert(); bausteine([...boden.muster].map(([key, orte]) => ({ key, g: teile.get(key), tuerStand: bau.tuerStand || 0, lagen: orte.map(o => inv.clone().multiply(o.matrixWorld)) }))); for (const orte of boden.muster.values()) for (const o of orte) o.removeFromParent(); boden.muster.clear(); }
  bausteineSetzen(k, b, traeger, key => ({ key, g: teile.get(key), tuerStand: bau.tuerStand || 0, eigen })); const w = b.fertig({ masse: bau.masse, ansichten: bau.ansichten }); w.userData.bau = bau; innenraum(w, bau, eigen ? eigen.uniforms : INNEN); return w;
}
function zeichner(k, bau, b = k.bau(), traeger = []) {
  const RAD = Math.PI / 180, teile = new Map();
  const stelle = (g, ziel) => { const h = b.gruppe(g.name, ...g.pos, { in: ziel }); h.rotation.set(...g.dreh.map(w => w * RAD)); return h; };
  const gruppe = (g, ziel, halt, art = {}) => {
    let hier = ziel; if (g !== bau.wurzel) { hier = stelle(g, ziel); if (g.bewegung && halt) { halt = { obj: hier, muster: new Map() }; traeger.push(halt); } if (g.bewegung?.art === 'tuer' && g.dreh.some(Boolean)) { const h = b.gruppe(g.name + ' beweglich', 0, 0, 0, { in: hier }); hier = h; if (halt) halt.obj = h; } }
    if (g.muster && halt) { const key = bausteinKey(g, bau.tuerStand || 0); teile.set(key, g); if (!halt.muster.has(key)) halt.muster.set(key, []); halt.muster.get(key).push(hier); return hier; }
    if (g.bewegung && !halt) { if (g.bewegung.art === 'tuer') hier.rotation.y -= g.bewegung.winkel * RAD * (bau.tuerStand || 0); inhalt(g, hier, null, art); return hier; }
    inhalt(g, hier, halt, art); if (g.bewegung) { const { art: wie, ...o } = g.bewegung; b[wie](hier, o); } return hier;
  };
  const inhalt = (g, hier, halt, { grob = false, lokal = null } = {}) => {
    const nach = new Map();
    for (const t of g.teile) {
      const s = t.stoff, w2 = grob === 2; if (grob && (t.naht || (t.cad?.huelle && Math.max(...[0, 1, 2].map(i => t.cad.huelle[i + 3] - t.cad.huelle[i])) < (w2 ? 110 : 34)) || (t.schild && Math.max(t.schild.b, t.schild.h) < (w2 ? 260 : 40)))) continue; if (w2 && (t.rohr?.d < 5 || (t.schild && Math.min(t.schild.b, t.schild.h) < 90) || (t.cad && !t.cad.huelle))) continue; if (t.schild) { const { bild } = t.schild, geo = schildGeometrie(t.schild); const m = new THREE.Mesh(geo, bildWerkstoff(bild)); m.name = t.name; m.receiveShadow = true; hier.add(m); continue; }
      if (!nach.has(s)) nach.set(s, new Sammler()); const S = nach.get(s); if (t.rohr) { S.dazu(...rohrGeometrie(w2 ? { ...t.rohr, seiten: t.rohr.d < 40 ? 3 : 6, teile: 1 } : t.rohr, grob)); continue; } if (t.cad) { if (grob && t.cad.huelle && (w2 || ALS_QUADER.test(t.name))) S.quader(t.cad); else S.cad(t.cad); continue; }
      for (let p of t.prismen) { if (w2) { if (zuKleinWeit(p)) continue; p = weit(p); } else if (grob) { if (zuKlein(p)) continue; p = fern(p); } const f = p.feld; if (!f) { S.prisma(p, w2); continue; }
        const x0 = f.x - f.b / 2, x1 = f.x + f.b / 2, y0 = f.y - f.h / 2, y1 = f.y + f.h / 2; S.prisma({ ...p, loecher: [...p.loecher, [{ x: x0, y: y0, b: 0 }, { x: x0, y: y1, b: 0 }, { x: x1, y: y1, b: 0 }, { x: x1, y: y0, b: 0 }]] }, w2);
        const n = kreuz(p.u, p.v), geo = new THREE.BufferGeometry(), at = (x, y) => [0, 1, 2].map(i => (p.o[i] + p.u[i] * x + p.v[i] * y + n[i] * p.t) / 1000); geo.setAttribute('position', new THREE.Float32BufferAttribute([...at(x0, y0), ...at(x1, y0), ...at(x1, y1), ...at(x0, y1)], 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n, ...n, ...n], 3)); geo.setAttribute('achseU', new THREE.Float32BufferAttribute([...p.u, ...p.u, ...p.u, ...p.u], 3));
        const B = f.b / 2, H = f.h / 2; geo.setAttribute('feld', new THREE.Float32BufferAttribute([-B, -H, B, H, B, -H, B, H, B, H, B, H, -B, H, B, H], 4)); geo.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(geo, lochWerkstoff(k, s, f, p.t, lokal)); m.name = 'Lochfeld ' + t.name; hier.add(m); }
    }
    for (const [s, S] of nach) if (S.n) { const mat = werkstoff(k, s, lokal), m = new THREE.Mesh(S.fertig(), mat); m.name = `${g.name} · ${s}`; m.castShadow = !mat.transparent; m.receiveShadow = true; hier.add(m); }
    for (const c of g.kinder) gruppe(c, hier, halt, { grob, lokal });
  };
  return { gruppe, inhalt, teile };
}
/** Exemplare gleicher Bausteine am selben beweglichen Teil zu einem InstancedMesh je Werkstoff zusammenfassen */
function bausteineSetzen(k, b, traeger, teil) {
  b.wurzel.updateMatrixWorld(true);
  for (const { obj, muster } of traeger) { const inv = obj.matrixWorld.clone().invert();
    for (const [key, orte] of muster) for (const { geo, mat, name, schatten } of bausteinNetz(k, teil(key))) {
      const m = orte.length > 1 ? new THREE.InstancedMesh(geo, mat, orte.length) : new THREE.Mesh(geo, mat); m.name = name; m.castShadow = schatten; m.receiveShadow = true;
      orte.forEach((o, i) => { const l = inv.clone().multiply(o.matrixWorld); if (orte.length > 1) m.setMatrixAt(i, l); else l.decompose(m.position, m.quaternion, m.scale); }); if (orte.length > 1) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.computeBoundingBox(); } obj.add(m); }
    for (const orte of muster.values()) for (const o of orte) o.removeFromParent(); }
}
