/* =====================================================================
   SCHÄFER Konfigurator Live – Lochraster aus dem 3D-Modell erkennen (ohne KI)
   ---------------------------------------------------------------------
   Inhalt
     1. detectRaster(doc): dünne Platten (Seitenwände, Rasterleisten, Lochwände) mit modellierten Löchern finden
        a) Durchgangslöcher in Blechen mit Stärke: Lochwände (Dreiecke quer zur Platte) als Inseln sammeln
        b) Löcher in Flächen ohne Stärke: Randkanten-Schleifen
     2. pitchOf(positions): Lochabstand je Richtung – Reihen bündeln, Abstand als „ggT mit Toleranz“,
        auf bekannte Raster einrasten (25 / 26,5 / 32 / 37,5 / 38 / 50 mm) und 19"-Teilung (44,45 mm je HE)
     3. Ergebnis je Platte: { ref, name, achse, raster, loch, versatz, anzahl, sicherheit } in mm
   Grenzen: Löcher, die nur als Textur gemalt sind, werden nicht erkannt – dann gilt das Raster
   aus dem Produkt (Vorgabe 25 mm, im Schritt „Grundprodukt“ änderbar).
   ===================================================================== */
export const PRESETS = [25, 26.5, 32, 37.5, 38, 50];
export const HE_MM = 44.45;
const MAX_TRIANGLES = 400_000;    // je Platte; größere Netze werden übersprungen (Laufzeit)

/* ---------------------------------------------------------------------
   2. Lochabstand entlang einer Richtung
   --------------------------------------------------------------------- */
/**
 * @param {number[]} values Lochmittelpunkte entlang der Richtung (mm)
 * @param {number} hole typische Lochgröße (mm), bestimmt die Toleranz
 * @returns {{ raster: number, versatz: number, reihen: number, sicherheit: 'hoch'|'mittel', he?: boolean } | null}
 */
export function pitchOf(values, hole) {
  const tol = Math.max(0.3, hole * 0.25);
  const rows = [];
  for (const v of [...values].sort((a, b) => a - b)) {
    const last = rows[rows.length - 1];
    if (last && v - last.sum / last.n <= tol) { last.sum += v; last.n++; } else rows.push({ sum: v, n: 1 });
  }
  const pos = rows.map(r => r.sum / r.n);
  if (pos.length < 3) return null;
  const diffs = pos.slice(1).map((p, i) => p - pos[i]);
  // 19"-Teilung: Abstände 15,875 / 15,875 / 12,7 wiederholen sich je 44,45 mm
  const he = diffs.every(d => [12.7, 15.875].some(x => Math.abs(d - x) < 0.3) || Math.abs(d / HE_MM - Math.round(d / HE_MM)) * HE_MM < 0.3);
  if (he && diffs.some(d => Math.abs(d - 12.7) < 0.3)) {
    const start = pos.findIndex((p, i) => i > 0 && Math.abs(p - pos[i - 1] - 12.7) < 0.3);
    // Beginn der ersten Höheneinheit: Loch nach dem 12,7er-Abstand liegt 6,35 mm über der HE-Grenze
    let versatz = pos[Math.max(0, start)] - 6.35;
    while (versatz - HE_MM >= pos[0] - 6.35 - 0.3) versatz -= HE_MM;
    return { raster: HE_MM, versatz: Math.round(versatz * 100) / 100, reihen: pos.length, sicherheit: 'hoch', he: true };
  }
  // Kleinster Abstand als Kandidat, gemittelt über alle gleich großen Abstände
  const smallest = Math.min(...diffs);
  const near = diffs.filter(d => Math.abs(d - smallest) <= tol);
  let raster = near.reduce((a, b) => a + b, 0) / near.length;
  const fits = diffs.every(d => Math.abs(d - Math.round(d / raster) * raster) <= tol);
  const preset = PRESETS.find(p => Math.abs(p - raster) <= 0.3);
  if (preset) raster = preset;
  return { raster: Math.round(raster * 100) / 100, versatz: Math.round(pos[0] * 100) / 100, reihen: pos.length, sicherheit: fits && (preset || near.length >= 3) ? 'hoch' : 'mittel' };
}

/* ---------------------------------------------------------------------
   1. Platten und Löcher
   --------------------------------------------------------------------- */
const mul = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/** Stabile Knoten-Referenzen wie glbNodeCatalog (Position im Szenenbaum) */
function nodeRefs(doc) {
  const refs = new Map(), scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  if (!scene) return refs;
  const walk = (node, positions) => { refs.set(node, 'node:' + positions.join('/')); node.listChildren().forEach((c, i) => walk(c, [...positions, i])); };
  scene.listChildren().forEach((n, i) => walk(n, [i]));
  return refs;
}
/** Löcher einer Platte: Inseln aus Dreiecken quer zur Platte (Lochwände) bzw. kleine Randkanten-Schleifen */
function holesOf(tris, thin, inPlane, lo, hi, unit) {
  const key = p => p.map(v => Math.round(v / unit * 100)).join(',');
  const ids = new Map(), parent = [];
  const id = p => { const k = key(p); if (!ids.has(k)) { ids.set(k, parent.length); parent.push(parent.length); } return ids.get(k); };
  const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const thickness = hi[thin] - lo[thin];
  // Außenkanten liegen genau auf der Begrenzung der Platte (½ mm Toleranz) – Löcher nahe am Rand bleiben erhalten
  const border = (p) => inPlane.some(k => p[k] - lo[k] < unit * 0.5 || hi[k] - p[k] < unit * 0.5);
  const members = new Map();
  if (thickness > unit * 0.05) {
    for (const [a, b, c] of tris) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n);
      if (!len || Math.abs(n[thin] / len) > 0.1) continue;          // nur Flächen quer zur Platte
      if ([a, b, c].some(border)) continue;                          // Außenkante der Platte gehört nicht dazu
      const [ia, ib, ic] = [a, b, c].map(id); union(ia, ib); union(ib, ic);
      for (const [i, p] of [[ia, a], [ib, b], [ic, c]]) members.set(i, p);
    }
  } else {
    // Fläche ohne Stärke: Kanten, die nur einmal vorkommen, bilden die Lochränder
    const count = new Map(), pts = new Map();
    for (const tri of tris) for (let e = 0; e < 3; e++) {
      const p = tri[e], q = tri[(e + 1) % 3], a = id(p), b = id(q), k = a < b ? a + '|' + b : b + '|' + a;
      count.set(k, (count.get(k) || 0) + 1); pts.set(a, p); pts.set(b, q);
    }
    for (const [k, n] of count) if (n === 1) { const [a, b] = k.split('|').map(Number); if (border(pts.get(a)) || border(pts.get(b))) continue; union(a, b); members.set(a, pts.get(a)); members.set(b, pts.get(b)); }
  }
  const groups = new Map();
  for (const [i, p] of members) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(p); }
  const holes = [];
  // Schmale Platten (Rasterleiste, 19"-Schiene): Loch darf fast die ganze Breite einnehmen, aber nie die Länge
  const narrow = Math.min(...inPlane.map(k => hi[k] - lo[k])), long = Math.max(...inPlane.map(k => hi[k] - lo[k]));
  for (const pts of groups.values()) {
    const mn = inPlane.map(k => Math.min(...pts.map(p => p[k]))), mx = inPlane.map(k => Math.max(...pts.map(p => p[k])));
    const size = Math.max(mx[0] - mn[0], mx[1] - mn[1]);
    if (!(size > 0) || size > narrow * 0.9 || size > long * 0.25) continue;
    holes.push({ center: inPlane.map((k, j) => (mn[j] + mx[j]) / 2), size: [mx[0] - mn[0], mx[1] - mn[1]] });
  }
  return holes;
}

/**
 * Lochraster aller gelochten Platten eines Modells.
 * @param {any} doc glTF-Transform-Dokument (dekomprimiert gelesen)
 * @returns {Array<{ ref: string, name: string, achse: string, raster: number, loch: number[], versatz: number, anzahl: number, reihen: number, sicherheit: string, he?: boolean }>}
 */
export function detectRaster(doc) {
  const out = [], refs = nodeRefs(doc), axes = ['x', 'y', 'z'];
  // Einheit: Möbel sind 0,1–5 m groß; größere Zahlen sind Millimeter
  let extent = 0;
  for (const node of refs.keys()) { const mesh = node.getMesh(); if (!mesh) continue; for (const p of mesh.listPrimitives()) { const pos = p.getAttribute('POSITION'); if (pos) extent = Math.max(extent, ...pos.getMax([]).map(Math.abs), ...pos.getMin([]).map(Math.abs)); } }
  const toMm = extent > 50 ? 1 : 1000;
  for (const [node, ref] of refs) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const m = node.getWorldMatrix(), tris = [];
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const pos = prim.getAttribute('POSITION'); if (!pos) continue;
      const idx = prim.getIndices(), n = idx ? idx.getCount() : pos.getCount();
      if (tris.length + n / 3 > MAX_TRIANGLES) { tris.length = 0; break; }
      const at = i => mul(m, pos.getElement(idx ? idx.getScalar(i) : i, [])).map(v => v * toMm);
      for (let i = 0; i + 2 < n; i += 3) tris.push([at(i), at(i + 1), at(i + 2)]);
    }
    if (tris.length < 24) continue;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const t of tris) for (const p of t) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const size = [0, 1, 2].map(k => hi[k] - lo[k]), order = [0, 1, 2].sort((a, b) => size[a] - size[b]);
    const thin = order[0], inPlane = [order[1], order[2]];
    if (size[thin] > size[order[1]] * 0.1) continue;                // keine Platte
    const holes = holesOf(tris, thin, inPlane, lo, hi, 1);
    if (holes.length < 6) continue;
    const hole = holes.map(h => h.size).sort((a, b) => a[0] * a[1] - b[0] * b[1])[Math.floor(holes.length / 2)].map(v => Math.round(v * 10) / 10);
    inPlane.forEach((k, j) => {
      const p = pitchOf(holes.map(h => h.center[j]), Math.max(...hole));
      if (!p) return;
      out.push({ ref, name: node.getName() || '', achse: axes[k], raster: p.raster, loch: hole, versatz: Math.round((p.versatz - lo[k]) * 100) / 100, anzahl: holes.length, reihen: p.reihen, sicherheit: p.sicherheit, ...(p.he ? { he: true } : {}) });
    });
  }
  return out;
}
