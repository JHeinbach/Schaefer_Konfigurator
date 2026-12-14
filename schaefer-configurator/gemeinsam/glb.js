/* =====================================================================
   GLB-Dateien bauteilweise lesen und ändern (Browser und Node gleich, ohne Three.js)
   ---------------------------------------------------------------------
   Wofür: Admin → Verwalten → „Bauteile“. Ein einzelnes Teil (z. B. der Fuß) wird heruntergeladen, in Blender o. Ä. geändert
   und wieder eingesetzt. Dabei gilt: Es ändert sich NUR die Form dieses Teils.
     - Bauteil = ein Netz (mesh) der Datei. Verwenden es mehrere Knoten, ändern sich alle gemeinsam.
     - Unverändert bleiben Knotenname, Lage, Eigenschaften (extras) und die Reihenfolge – daran erkennt aufbau.js, dass eine Tür
       eine Tür ist. Alle übrigen Teile behalten ihre gespeicherten Bytes, sie werden nicht neu gerechnet.
     - Werkstoffe werden über ihren Namen zugeordnet, damit Farbwahl und Lack weiter greifen.
     - Stehen in den Eigenschaften die Außenmaße des Teils (min, max), ziehen sie mit der neuen Form mit.
   Maße: in der Einheit der Datei (glTF: Meter), y nach oben. Geometrie wird so ausgegeben und erwartet, wie das Teil in der Datei
   liegt; die Lage des Knotens rechnet dieses Modul heraus.
   Inhalt
     1. Lesen und Packen: oeffnen(), packen()       2. Zahlen aus der Datei holen (auch verdichtete, EXT_meshopt_compression)
     3. bauteile(): Verzeichnis                     4. teilAlsGlb(): ein Teil als eigene Datei
     5. neueForm(), anpassung(): hochgeladenes Teil lesen, Größe und Lage vorschlagen
     6. teilErsetzen()                              7. Kleine Matrizenrechnung
   ===================================================================== */

/* ---------- 1. Lesen und Packen ---------- */
const DICHT = 'EXT_meshopt_compression', MAGIE = 0x46546C67, JSON_BLOCK = 0x4E4F534A, BIN_BLOCK = 0x004E4942;
/** @typedef {{ json: any, daten: Uint8Array[] }} Glb  daten[i] = gespeicherte Bytes von bufferViews[i] (verdichtet bleibt verdichtet) */

/** @param {Uint8Array} b @returns {Glb} */
export function oeffnen(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 20 || v.getUint32(0, true) !== MAGIE) throw new Error('Das ist keine GLB-Datei. Bitte als GLB (glTF Binary) exportieren, z. B. aus Blender.');
  let json = null, bin = new Uint8Array(0);
  for (let o = 12; o + 8 <= b.length;) {
    const n = v.getUint32(o, true), art = v.getUint32(o + 4, true), block = b.subarray(o + 8, o + 8 + n);
    if (block.length < n) throw new Error('Die GLB-Datei ist unvollständig.');
    if (art === JSON_BLOCK) json = JSON.parse(new TextDecoder().decode(block)); else if (art === BIN_BLOCK) bin = block;
    o += 8 + n;
  }
  if (!json) throw new Error('Die GLB-Datei ist unvollständig.');
  const daten = (json.bufferViews || []).map(a => {
    const q = a.extensions?.[DICHT] || a;
    if (q.buffer !== 0 || json.buffers[0].uri) throw new Error('Die Datei verweist auf andere Dateien. Bitte alles in eine GLB-Datei exportieren.');
    return bin.subarray(q.byteOffset || 0, (q.byteOffset || 0) + q.byteLength);
  });
  return { json, daten };
}
/** @param {Glb} g @returns {Uint8Array} */
export function packen({ json, daten }) {
  const j = { ...json }, auf4 = n => (n + 3) & ~3; let bin = 0, ersatz = 0;
  const orte = daten.map(d => { const o = bin; bin = auf4(bin + d.length); return o; });
  // Verdichtete Blöcke: buffers[1] beschreibt nur die entpackte Größe und enthält selbst keine Daten (Vorgabe der Erweiterung)
  j.bufferViews = (json.bufferViews || []).map((a, i) => {
    const d = a.extensions?.[DICHT]; if (!d) return { ...a, buffer: 0, byteOffset: orte[i], byteLength: daten[i].length };
    const o = ersatz, n = d.count * d.byteStride; ersatz = auf4(ersatz + n);
    return { ...a, buffer: 1, byteOffset: o, byteLength: n, extensions: { ...a.extensions, [DICHT]: { ...d, buffer: 0, byteOffset: orte[i], byteLength: daten[i].length } } };
  });
  j.buffers = [{ byteLength: bin }, ...(ersatz ? [{ byteLength: ersatz, extensions: { [DICHT]: { fallback: true } } }] : [])];
  // Benutzte Erweiterungen neu ermitteln; vorgeschrieben (required) bleibt, was es war, dazu kommt nur die Verdichtung
  const benutzt = new Set(); (function suche(x) { if (!x || typeof x !== 'object') return; if (x.extensions) for (const k of Object.keys(x.extensions)) benutzt.add(k); for (const [k, w] of Object.entries(x)) if (k !== 'extras') suche(w); })(j);
  if ((json.extensionsUsed || []).includes('KHR_mesh_quantization')) benutzt.add('KHR_mesh_quantization');
  const noetig = [...benutzt].filter(x => x === DICHT || (json.extensionsRequired || []).includes(x));
  if (benutzt.size) j.extensionsUsed = [...benutzt]; else delete j.extensionsUsed;
  if (noetig.length) j.extensionsRequired = noetig; else delete j.extensionsRequired;
  for (const k of ['materials', 'textures', 'images', 'samplers', 'accessors', 'bufferViews']) if (j[k] && !j[k].length) delete j[k];
  const text = new TextEncoder().encode(JSON.stringify(j)), tl = auf4(text.length), aus = new Uint8Array(12 + 8 + tl + 8 + bin), v = new DataView(aus.buffer);
  for (const [o, n] of [[0, MAGIE], [4, 2], [8, aus.length], [12, tl], [16, JSON_BLOCK], [20 + tl, bin], [24 + tl, BIN_BLOCK]]) v.setUint32(o, n, true);
  aus.fill(0x20, 20, 20 + tl); aus.set(text, 20); daten.forEach((d, i) => aus.set(d, 28 + tl + orte[i]));
  return aus;
}

/* ---------- 2. Zahlen aus der Datei ---------- */
const ZAHL = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4, 1], 5126: ['getFloat32', 4, 1] };
const ANZAHL = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** Block entpacken @param {Glb} g @param {number} i @param {any} dekoder MeshoptDecoder, nur für verdichtete Dateien nötig */
async function block(g, i, dekoder) {
  const d = g.json.bufferViews[i].extensions?.[DICHT]; if (!d) return g.daten[i];
  if (!dekoder) throw new Error('Verdichtete Datei: Es fehlt der Entpacker.');
  await dekoder.ready; const ziel = new Uint8Array(d.count * d.byteStride);
  dekoder.decodeGltfBuffer(ziel, d.count, d.byteStride, g.daten[i], d.mode, d.filter); return ziel;
}
/** Werte eines Accessors als echte Kommazahlen bzw. Nummern @returns {Promise<Float32Array | Uint32Array>} */
async function werte(g, nr, dekoder) {
  const a = g.json.accessors[nr], n = ANZAHL[a.type], [lies, gross, teiler] = ZAHL[a.componentType], aus = a.type === 'SCALAR' ? new Uint32Array(a.count) : new Float32Array(a.count * n);
  const holen = async (ansicht, versatz, anzahl, [f, b], je, schreiben) => {
    const d = await block(g, ansicht, dekoder), v = new DataView(d.buffer, d.byteOffset, d.byteLength), schritt = g.json.bufferViews[ansicht].byteStride || b * je;
    for (let i = 0; i < anzahl; i++) for (let k = 0; k < je; k++) schreiben(i, k, v[f](versatz + i * schritt + k * b, true));
  };
  const teilen = a.normalized ? teiler : 1, wert = x => (teilen === 1 ? x : Math.max(x / teilen, -1));
  if (a.bufferView !== undefined) await holen(a.bufferView, a.byteOffset || 0, a.count, [lies, gross], n, (i, k, x) => { aus[i * n + k] = wert(x); });
  if (a.sparse) {
    const { count, indices: I, values: V } = a.sparse, wo = new Uint32Array(count);
    await holen(I.bufferView, I.byteOffset || 0, count, ZAHL[I.componentType], 1, (i, k, x) => { wo[i] = x; });
    await holen(V.bufferView, V.byteOffset || 0, count, [lies, gross], n, (i, k, x) => { aus[wo[i] * n + k] = wert(x); });
  }
  return aus;
}
/** Ein Stück Netz in der Lage M: Punkte, Normalen, Bildkoordinaten, Dreiecke */
async function stueck(g, p, M, dekoder) {
  if ((p.mode ?? 4) !== 4) return null;   // Linien und Punkte gehören nicht zur Form
  if (p.extensions?.KHR_draco_mesh_compression) throw new Error('Die Datei ist mit Draco verdichtet. Bitte ohne Komprimierung exportieren.');
  const pos = await werte(g, p.attributes.POSITION, dekoder), nor = p.attributes.NORMAL !== undefined ? await werte(g, p.attributes.NORMAL, dekoder) : null;
  const uv = p.attributes.TEXCOORD_0 !== undefined ? await werte(g, p.attributes.TEXCOORD_0, dekoder) : null;
  const idx = p.indices !== undefined ? Uint32Array.from(await werte(g, p.indices, dekoder)) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
  const r = { pos, nor, uv, idx };
  if (!nor) kantig(r);   // ohne Normalen gilt laut glTF: jede Fläche für sich
  verschieben(r, M); return r;
}
/** Fehlende Normalen: jedes Dreieck bekommt eigene Ecken und seine Flächenrichtung */
function kantig(r) {
  const n = r.idx.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = r.uv && new Float32Array(n * 2);
  r.idx.forEach((e, i) => { for (let k = 0; k < 3; k++) pos[i * 3 + k] = r.pos[e * 3 + k]; if (uv) { uv[i * 2] = r.uv[e * 2]; uv[i * 2 + 1] = r.uv[e * 2 + 1]; } });
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => pos.subarray((t + k) * 3, (t + k) * 3 + 3)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...x) || 1;
    for (let k = 0; k < 9; k++) nor[t * 3 + k] = x[k % 3] / l;
  }
  Object.assign(r, { pos, nor, uv, idx: Uint32Array.from({ length: n }, (_, i) => i) });
}
/** Punkte und Normalen mit M umrechnen; spiegelt M, dreht sich der Umlaufsinn der Dreiecke */
function verschieben(r, M) {
  if (M.every((x, i) => x === EINHEIT[i])) return;
  const N = normalMatrix(M);
  for (let i = 0; i < r.pos.length; i += 3) {
    const [x, y, z] = r.pos.subarray(i, i + 3); for (let k = 0; k < 3; k++) r.pos[i + k] = M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k];
    const [a, b, c] = r.nor.subarray(i, i + 3), q = [0, 1, 2].map(k => N[k] * a + N[3 + k] * b + N[6 + k] * c), l = Math.hypot(...q) || 1; for (let k = 0; k < 3; k++) r.nor[i + k] = q[k] / l;
  }
  if (determinante(M) < 0) for (let t = 0; t < r.idx.length; t += 3) { const x = r.idx[t + 1]; r.idx[t + 1] = r.idx[t + 2]; r.idx[t + 2] = x; }
}
const umriss = stuecke => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const { pos } of stuecke) for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < min[k]) min[k] = pos[i]; if (pos[i] > max[k]) max[k] = pos[i]; } return { min, max }; };

/* ---------- 3. Verzeichnis ---------- */
/** Knoten der Szene mit Eltern und Lage in der Datei @returns {Map<number, { eltern: number | null, M: number[] }>} */
function knoten(json) {
  const aus = new Map(), n = json.nodes || [], kinder = new Set(n.flatMap(x => x.children || []));
  const wurzeln = json.scenes?.[json.scene || 0]?.nodes || n.map((_, i) => i).filter(i => !kinder.has(i));
  (function gehe(liste, eltern, M) { for (const i of liste) { if (aus.has(i)) continue; const W = mal(M, lage(n[i])); aus.set(i, { eltern, M: W }); gehe(n[i].children || [], i, W); } })(wurzeln, null, EINHEIT);
  return aus;
}
/** Blender hängt beim Einlesen gleicher Namen „.001“ an */
const reiner = name => String(name || '').replace(/\.\d{3}$/, '');
/** @typedef {{ nr: number, name: string, anzahl: number, werkstoffe: string[], dreiecke: number, min: number[], max: number[], eigenschaften: Record<string, any> }} Bauteil */
/** Alle Bauteile der Datei (nr = Nummer des Netzes) @param {Glb} g @returns {Bauteil[]} */
export function bauteile(g) {
  const { json } = g, K = knoten(json), netze = new Map();
  for (const i of K.keys()) if (json.nodes[i].mesh !== undefined) netze.set(json.nodes[i].mesh, [...(netze.get(json.nodes[i].mesh) || []), i]);
  // Wie viele Netze hängen unter einem Knoten? Ein reiner Rahmen um ein einziges Netz gibt dem Teil seinen Namen
  const darunter = new Map(); for (const i of K.keys()) if (json.nodes[i].mesh !== undefined) for (let e = i; e !== null; e = K.get(e).eltern) darunter.set(e, (darunter.get(e) || 0) + 1);
  return [...netze].map(([nr, liste]) => {
    let n = liste[0], name = json.nodes[n].name; for (let e = K.get(n).eltern; e !== null && darunter.get(e) === 1; e = K.get(e).eltern) if (json.nodes[e].name) name = json.nodes[e].name;
    const p = json.meshes[nr].primitives, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], M = K.get(n).M;
    for (const { attributes: { POSITION } } of p) {
      const a = json.accessors[POSITION], t = a.normalized ? ZAHL[a.componentType][2] : 1; if (!a.min) continue;
      for (let e = 0; e < 8; e++) { const q = [0, 1, 2].map(k => (e >> k & 1 ? a.max : a.min)[k] / t); for (let k = 0; k < 3; k++) { const x = M[k] * q[0] + M[4 + k] * q[1] + M[8 + k] * q[2] + M[12 + k]; min[k] = Math.min(min[k], x); max[k] = Math.max(max[k], x); } }
    }
    return { nr, name: name || json.meshes[nr].name || `Teil ${nr + 1}`, anzahl: liste.length, min, max, eigenschaften: json.nodes[n].extras || {},
      werkstoffe: [...new Set(p.map(x => json.materials?.[x.material]?.name || ''))], dreiecke: p.reduce((s, x) => s + json.accessors[x.indices ?? x.attributes.POSITION].count / 3, 0) };
  }).sort((a, b) => a.nr - b.nr);
}
const teilVon = (g, nr) => bauteile(g).find(t => t.nr === nr) || (() => { throw new Error('Dieses Bauteil gibt es in der Datei nicht.'); })();
const lageVon = (g, nr) => [...knoten(g.json)].find(([i]) => g.json.nodes[i].mesh === nr)[1].M;

/* ---------- Schreiben: neue Blöcke und Werkstoffe an eine Datei anhängen ---------- */
/** Netzstück anhängen. packer (MeshoptEncoder) verdichtet verlustfrei; ohne ihn liegen die Zahlen offen, so liest es jedes Programm */
async function anhaengen(g, { pos, nor, uv, idx }, material, packer) {
  const j = g.json; j.accessors ||= []; j.bufferViews ||= []; let ecken = pos.length / 3;
  if (packer) {   // Reihenfolge für Grafikkarte und Verdichtung; die Form bleibt gleich
    await packer.ready; idx = idx.slice(); const [wohin, n] = packer.reorderMesh(idx, true, false);
    const ordnen = (a, je) => { const b = new Float32Array(n * je); for (let i = 0; i < wohin.length; i++) if (wohin[i] < n) for (let k = 0; k < je; k++) b[wohin[i] * je + k] = a[i * je + k]; return b; };
    pos = ordnen(pos, 3); nor = ordnen(nor, 3); uv = uv && ordnen(uv, 2); ecken = n;
  }
  const ablegen = (feld, anzahl, gross, art, ziel) => {
    const roh = new Uint8Array(feld.buffer, feld.byteOffset, feld.byteLength), a = { buffer: 0, byteLength: roh.length, target: ziel, ...(ziel === 34962 ? { byteStride: gross } : {}) };
    if (packer) { const d = packer.encodeGltfBuffer(roh, anzahl, gross, art); g.daten.push(d); j.bufferViews.push({ ...a, extensions: { [DICHT]: { buffer: 0, byteLength: d.length, byteStride: gross, count: anzahl, mode: art } } }); }
    else { g.daten.push(roh); j.bufferViews.push(a); }
    return j.bufferViews.length - 1;
  };
  const zugriff = (bufferView, componentType, count, type, dazu = {}) => j.accessors.push({ bufferView, componentType, count, type, ...dazu }) - 1;
  const kurz = ecken < 65535, I = kurz ? Uint16Array.from(idx) : idx;
  const attributes = { POSITION: zugriff(ablegen(pos, ecken, 12, 'ATTRIBUTES', 34962), 5126, ecken, 'VEC3', umriss([{ pos }])), NORMAL: zugriff(ablegen(nor, ecken, 12, 'ATTRIBUTES', 34962), 5126, ecken, 'VEC3') };
  if (uv) attributes.TEXCOORD_0 = zugriff(ablegen(uv, ecken, 8, 'ATTRIBUTES', 34962), 5126, ecken, 'VEC2');
  return { attributes, indices: zugriff(ablegen(I, I.length, kurz ? 2 : 4, 'TRIANGLES', 34963), kurz ? 5123 : 5125, I.length, 'SCALAR'), ...(material === undefined ? {} : { material }) };
}
/** Alle Verweise eines Werkstoffs auf Texturen @returns {any[]} Objekte mit „index“ */
const texturen = m => { const l = []; (function suche(x) { if (!x || typeof x !== 'object') return; for (const [k, w] of Object.entries(x)) { if (/Texture$/.test(k) && typeof w?.index === 'number') l.push(w); if (k !== 'extras') suche(w); } })(m); return l; };
/** Eintrag anhängen oder einen gleichen wiederverwenden @returns {number} */
const einreihen = (l, x) => { const s = JSON.stringify(x), i = l.findIndex(y => JSON.stringify(y) === s); return i >= 0 ? i : l.push(x) - 1; };
const gleicheBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Werkstoff samt Bildern aus einer anderen Datei übernehmen. Was es dort schon gleich gibt (etwa ein Bild, das auch andere Teile
    nutzen), wird wiederverwendet, sonst wüchse die Datei bei jedem Tausch. @returns {number} */
function werkstoffKopieren(von, nach, nr, merk) {
  const a = von.json, b = nach.json, einmal = (art, i, fn) => { const k = art + i; if (!merk.has(k)) merk.set(k, fn()); return merk.get(k); };
  const bild = i => einmal('bild', i, () => {
    const q = { ...a.images[i] }; b.images ||= []; b.bufferViews ||= [];
    if (q.bufferView === undefined) { if (!/^data:/.test(q.uri || '')) throw new Error('Ein Bild der Oberfläche liegt nicht in der Datei. Bitte mit eingebetteten Texturen exportieren.'); return einreihen(b.images, q); }
    const d = von.daten[q.bufferView], da = b.images.findIndex(x => x.bufferView !== undefined && gleicheBytes(nach.daten[x.bufferView], d)); if (da >= 0) return da;
    nach.daten.push(d); q.bufferView = b.bufferViews.push({ buffer: 0, byteLength: d.length }) - 1;
    return b.images.push(q) - 1;
  });
  return einmal('werkstoff', nr, () => {
    const m = structuredClone(a.materials[nr]);
    for (const t of texturen(m)) t.index = einmal('textur', t.index, () => {
      const q = structuredClone(a.textures[t.index]); for (const x of [q, ...Object.values(q.extensions || {})]) if (typeof x.source === 'number') x.source = bild(x.source);
      if (q.sampler !== undefined) q.sampler = einreihen(b.samplers ||= [], a.samplers[q.sampler]);
      for (const x of Object.keys(q.extensions || {})) if ((a.extensionsRequired || []).includes(x)) b.extensionsRequired = [...new Set([...(b.extensionsRequired || []), x])];
      return einreihen(b.textures ||= [], q);
    });
    return einreihen(b.materials ||= [], m);
  });
}

/* ---------- 4. Ein Teil als eigene Datei ---------- */
/** Ein Bauteil als eigenständige GLB in seiner Lage – unverdichtet, damit Blender und andere Programme sie öffnen können
    @param {Glb} g @param {number} nr @param {any} [dekoder] @returns {Promise<Uint8Array>} */
export async function teilAlsGlb(g, nr, dekoder) {
  const t = teilVon(g, nr), M = lageVon(g, nr), aus = { json: { asset: { version: '2.0', generator: 'SCHÄFER Konfigurator' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: t.name, mesh: 0, extras: t.eigenschaften }], meshes: [{ name: t.name, primitives: [] }] }, daten: [] }, merk = new Map();
  for (const p of g.json.meshes[nr].primitives) {
    const s = await stueck(g, p, M, dekoder); if (!s) continue;
    aus.json.meshes[0].primitives.push(await anhaengen(aus, s, p.material === undefined ? undefined : werkstoffKopieren(g, aus, p.material, merk)));
  }
  return packen(aus);
}

/* ---------- 5. Hochgeladenes Teil ---------- */
/** Form aus einer hochgeladenen Datei. Steckt darin ein Knoten mit dem Namen des Teils, zählt nur er – so darf auch eine Datei mit
    mehreren Teilen kommen, ohne dass sich die anderen ändern. Sonst gilt alles Sichtbare zusammen als das neue Teil.
    @param {Glb} g @param {string} name @param {any} [dekoder]
    @returns {Promise<{ stuecke: any[], werkstoffe: Array<{ nr: number | undefined, name: string, texturen: boolean }>, min: number[], max: number[], dreiecke: number, ausgelassen: string[] }>} */
export async function neueForm(g, name, dekoder) {
  const { json } = g, K = knoten(json), mitNetz = [...K.keys()].filter(i => json.nodes[i].mesh !== undefined);
  const gemeint = i => { for (let e = i; e !== null; e = K.get(e).eltern) if (reiner(json.nodes[e].name) === reiner(name)) return true; return false; };
  const treffer = mitNetz.filter(gemeint), nehmen = treffer.length ? treffer : mitNetz, stuecke = [], werkstoffe = new Map();
  for (const i of nehmen) for (const p of json.meshes[json.nodes[i].mesh].primitives) {
    const s = await stueck(g, p, K.get(i).M, dekoder); if (!s || !s.idx.length) continue;
    const m = json.materials?.[p.material]; if (!werkstoffe.has(p.material)) werkstoffe.set(p.material, { nr: p.material, name: reiner(m?.name), texturen: !!m && texturen(m).length > 0 });
    stuecke.push({ ...s, werkstoff: p.material });
  }
  if (!stuecke.length) throw new Error('In der Datei ist kein 3D-Körper.');
  const u = umriss(stuecke); if (![...u.min, ...u.max].every(Number.isFinite)) throw new Error('Die Form enthält ungültige Maße.');
  return { stuecke, werkstoffe: [...werkstoffe.values()], ...u, dreiecke: stuecke.reduce((s, x) => s + x.idx.length / 3, 0), ausgelassen: mitNetz.filter(i => !nehmen.includes(i)).map(i => json.nodes[i].name || 'ohne Namen') };
}
const groesse = u => [0, 1, 2].map(k => u.max[k] - u.min[k]);
/** @typedef {{ faktor: number, versatz: number[], drehen: number, kippen: number }} Anpassung  drehen/kippen: Vierteldrehungen um Hoch- bzw. Querachse */
/** Passende Größe und Lage vorschlagen, damit ein Teil aus einer fremden Datei dort sitzt, wo das alte saß.
    Größe: andere Einheit (mm, cm) erkennen, sonst bei grob falscher Größe auf die alte Höhe bringen.
    Lage: je Achse die Seite anlegen, die beim alten Teil am Nullpunkt liegt (dort wird es befestigt), sonst die Mitte.
    @param {{ min: number[], max: number[] }} alt @param {{ min: number[], max: number[] }} neu
    @param {{ drehen?: number, kippen?: number, groesse?: 'auto' | 'datei' | 'hoehe', lage?: 'auto' | 'datei' | 'alt' }} [o]
    @returns {Anpassung & { groesse: 'datei' | 'einheit' | 'hoehe', lage: 'datei' | 'alt' }} */
export function anpassung(alt, neu, { drehen = 0, kippen = 0, groesse: g = 'auto', lage: l = 'auto' } = {}) {
  const u = umrissGedreht(neu, drehen, kippen), a = groesse(alt), n = groesse(u), diag = Math.hypot(...a), v = diag / (Math.hypot(...n) || 1);
  let faktor = 1, art = /** @type {'datei' | 'einheit' | 'hoehe'} */ ('datei');
  if (g === 'hoehe' || (g === 'auto' && (v < 0.5 || v > 2))) {
    const einheit = g === 'auto' ? [0.001, 0.01, 100, 1000].find(x => v / x > 0.8 && v / x < 1.25) : undefined;
    [faktor, art] = einheit ? [einheit, 'einheit'] : [a[1] > 1e-6 && n[1] > 1e-6 ? a[1] / n[1] : v, 'hoehe'];
  }
  const weg = [0, 1, 2].map(k => {
    const toleranz = Math.max(a[k] * 0.02, diag * 0.002), lo = u.min[k] * faktor, hi = u.max[k] * faktor;
    return Math.abs(alt.min[k]) <= toleranz ? alt.min[k] - lo : Math.abs(alt.max[k]) <= toleranz ? alt.max[k] - hi : (alt.min[k] + alt.max[k] - lo - hi) / 2;
  });
  const alteLage = l === 'alt' || (l === 'auto' && (art === 'hoehe' || Math.hypot(...weg) > diag * 0.25));
  return { faktor, versatz: alteLage ? weg : [0, 0, 0], drehen, kippen, groesse: art, lage: alteLage ? 'alt' : 'datei' };
}
const gedreht = (drehen, kippen) => { const w = n => [[1, 0], [0, 1], [-1, 0], [0, -1]][((n % 4) + 4) % 4], [c, s] = w(drehen), [d, t] = w(kippen); return mal([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, d, t, 0, 0, -t, d, 0, 0, 0, 0, 1]); };
const umrissGedreht = (u, drehen, kippen) => { const M = gedreht(drehen, kippen), pos = new Float64Array(6); [u.min, u.max].forEach((p, i) => { for (let k = 0; k < 3; k++) pos[i * 3 + k] = M[k] * p[0] + M[4 + k] * p[1] + M[8 + k] * p[2]; }); return umriss([{ pos }]); };

/* ---------- 6. Einsetzen ---------- */
/** Form eines Bauteils ersetzen. Gibt eine neue Datei zurück, g bleibt unverändert.
    @param {Glb} g Zieldatei @param {number} nr Bauteil @param {Glb} quelle hochgeladene Datei
    @param {Awaited<ReturnType<typeof neueForm>>} form
    @param {{ anpassung?: Anpassung, zuordnung?: Map<number | undefined, string | null>, packer?: any, dekoder?: any }} [o]
      zuordnung: Werkstoff der Quelle → Name des Werkstoffs in der Zieldatei; null = aus der Quelle übernehmen; ohne Angabe: zuordnungVorschlag()
    @returns {Promise<Glb>} */
export async function teilErsetzen(g, nr, quelle, form, { anpassung: an, zuordnung, packer, dekoder } = {}) {
  const alt = teilVon(g, nr), json = structuredClone(g.json), aus = { json, daten: [...g.daten] }, M = lageVon(g, nr), merk = new Map(), vorher = benutzt(json);
  const { faktor = 1, versatz = [0, 0, 0], drehen = 0, kippen = 0 } = an || {}, f = [faktor, 0, 0, 0, 0, faktor, 0, 0, 0, 0, faktor, 0, ...versatz, 1], inDatei = mal(f, gedreht(drehen, kippen)), insNetz = umkehren(M), plan = zuordnung || zuordnungVorschlag(g, nr, form);
  // Die alten Außenmaße müssen aus den Punkten kommen: nur so lässt sich erkennen, ob min/max in den Eigenschaften sie beschreiben
  const altGenau = umriss((await Promise.all(json.meshes[nr].primitives.map(p => stueck(g, p, M, dekoder)))).filter(Boolean));
  // Je Zielwerkstoff ein Netzstück: kleinere Datei, weniger Zeichenaufrufe
  const gruppen = new Map(), neu = [];
  for (const s of form.stuecke) {
    const name = plan.get(s.werkstoff), ziel = name === null || name === undefined ? (s.werkstoff === undefined ? undefined : werkstoffKopieren(quelle, aus, s.werkstoff, merk)) : json.materials.findIndex(m => m.name === name);
    if (ziel === -1) throw new Error(`Den Werkstoff „${name}“ gibt es in dieser Datei nicht.`);
    const t = { pos: s.pos.slice(), nor: s.nor.slice(), uv: s.uv, idx: s.idx.slice() }; verschieben(t, inDatei); neu.push({ pos: t.pos.slice() }); verschieben(t, insNetz);
    gruppen.set(ziel, [...(gruppen.get(ziel) || []), t]);
  }
  json.meshes[nr].primitives = []; delete json.meshes[nr].weights;
  for (const [ziel, l] of gruppen) json.meshes[nr].primitives.push(await anhaengen(aus, vereinen(l), ziel, packer));
  const u = umriss(neu);
  for (const n of json.nodes) if (n.mesh === nr && beschreibt(n.extras, altGenau)) n.extras = { ...n.extras, min: u.min.map(rund), max: u.max.map(rund) };
  aufraeumen(aus, vorher);
  if (bauteile(aus).find(t => t.nr === nr)?.name !== alt.name) throw new Error('Das Bauteil ließ sich nicht einsetzen.');   // Absicherung
  return aus;
}
const rund = x => Math.round(x * 1e4) / 1e4 || 0;
const beschreibt = (e, u) => [e?.min, e?.max].every(x => Array.isArray(x) && x.length === 3) && [0, 1, 2].every(k => Math.abs(e.min[k] - u.min[k]) < 2e-3 && Math.abs(e.max[k] - u.max[k]) < 2e-3);
/** Welche Fläche bekommt welchen Werkstoff? Gleicher Name → der vorhandene. Hat das Teil nur einen, gilt er für alles. Werkstoffe mit
    Bildern kommen aus der neuen Datei, denn die Bilder gehören zur Form. Sonst null (Werkstoff der neuen Datei).
    @param {Glb} g @param {number} nr @param {{ werkstoffe: Array<{ nr: number | undefined, name: string, texturen: boolean }> }} form */
export function zuordnungVorschlag(g, nr, form) {
  const t = teilVon(g, nr), alle = g.json.materials || [], mitBild = name => alle.some(m => m.name === name && texturen(m).length), da = t.werkstoffe.filter(Boolean);
  return new Map(form.werkstoffe.map(w => {
    const gleich = [...da, ...alle.map(m => m.name)].find(n => n && reiner(n) === w.name);
    if (gleich) return [w.nr, mitBild(gleich) && w.texturen ? null : gleich];
    return [w.nr, da.length === 1 && !w.texturen && !mitBild(da[0]) ? da[0] : null];
  }));
}
function vereinen(l) {
  if (l.length === 1) return l[0];
  const n = l.reduce((s, x) => s + x.pos.length / 3, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = l.some(x => x.uv) ? new Float32Array(n * 2) : null, idx = new Uint32Array(l.reduce((s, x) => s + x.idx.length, 0));
  let e = 0, i = 0; for (const x of l) { pos.set(x.pos, e * 3); nor.set(x.nor, e * 3); if (uv && x.uv) uv.set(x.uv, e * 2); for (const k of x.idx) idx[i++] = k + e; e += x.pos.length / 3; }
  return { pos, nor, uv, idx };
}
/* Aufräumen: Was nur das alte Netz brauchte (Punkte, Werkstoffe, Bilder), fällt weg. Was vorher schon niemand nutzte oder dieses Modul
   nicht kennt, bleibt liegen – im Zweifel nichts löschen. */
const verweise = j => {
  const l = { accessors: [], materials: [], textures: [], images: [], samplers: [], bufferViews: [] }, r = (art, o, k) => { if (typeof o?.[k] === 'number') l[art].push([o, k]); };
  for (const m of j.meshes || []) for (const p of m.primitives) { for (const a of [p.attributes, ...(p.targets || [])]) for (const k of Object.keys(a)) r('accessors', a, k); r('accessors', p, 'indices'); r('materials', p, 'material'); for (const v of p.extensions?.KHR_materials_variants?.mappings || []) r('materials', v, 'material'); }
  for (const a of j.animations || []) for (const s of a.samplers) { r('accessors', s, 'input'); r('accessors', s, 'output'); }
  for (const s of j.skins || []) r('accessors', s, 'inverseBindMatrices');
  for (const n of j.nodes || []) { const a = n.extensions?.EXT_mesh_gpu_instancing?.attributes || {}; for (const k of Object.keys(a)) r('accessors', a, k); }
  for (const m of j.materials || []) for (const t of texturen(m)) r('textures', t, 'index');
  for (const t of j.textures || []) { for (const x of [t, ...Object.values(t.extensions || {})]) r('images', x, 'source'); r('samplers', t, 'sampler'); }
  for (const a of j.accessors || []) { r('bufferViews', a, 'bufferView'); r('bufferViews', a.sparse?.indices, 'bufferView'); r('bufferViews', a.sparse?.values, 'bufferView'); }
  for (const b of j.images || []) r('bufferViews', b, 'bufferView');
  return l;
};
/** Von den Netzen aus erreichbare Einträge je Art */
function benutzt(json) {
  const j = structuredClone(json), da = {};
  for (const art of ['accessors', 'materials', 'textures', 'images', 'samplers', 'bufferViews']) { da[art] = new Set(verweise(j)[art].map(([o, k]) => o[k])); if (j[art]) j[art] = j[art].map((x, i) => (da[art].has(i) ? x : {})); }
  return da;
}
function aufraeumen(g, vorher) {
  const nachher = benutzt(g.json), j = g.json;
  for (const art of ['materials', 'textures', 'images', 'samplers', 'accessors', 'bufferViews']) {
    const weg = new Set([...vorher[art]].filter(i => !nachher[art].has(i))); if (!weg.size) continue;
    const neu = []; let n = 0; for (let i = 0; i < j[art].length; i++) neu.push(weg.has(i) ? -1 : n++);
    const orte = verweise(j)[art]; j[art] = j[art].filter((_, i) => !weg.has(i)); if (art === 'bufferViews') g.daten = g.daten.filter((_, i) => !weg.has(i));
    for (const [o, k] of orte) o[k] = neu[o[k]];
  }
}

/* ---------- 7. Matrizen (spaltenweise wie in glTF) ---------- */
const EINHEIT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mal = (a, b) => Array.from({ length: 16 }, (_, i) => { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i % 4] * b[(i >> 2) * 4 + k]; return s; });
function lage(n) {
  if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1];
}
/** Kofaktoren der 3×3-Drehung/Streckung; für Normalen zugleich bis auf die Länge die umgekehrte Transponierte */
const kofaktoren = m => [m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8], m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9], m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]];
const determinante = m => { const k = kofaktoren(m); return m[0] * k[0] + m[1] * k[1] + m[2] * k[2]; };
const normalMatrix = m => { const v = Math.sign(determinante(m)) || 1; return kofaktoren(m).map(x => x * v); };
function umkehren(m) {
  const d = determinante(m); if (!d) throw new Error('Das Bauteil hat in der Datei keine Ausdehnung.');
  const k = kofaktoren(m).map(x => x / d), r = [k[0], k[3], k[6], 0, k[1], k[4], k[7], 0, k[2], k[5], k[8], 0], t = [0, 1, 2].map(i => -(r[i] * m[12] + r[4 + i] * m[13] + r[8 + i] * m[14]));
  return [...r, ...t, 1];
}
