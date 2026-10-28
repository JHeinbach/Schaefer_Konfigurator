/* =====================================================================
   Einbauten in Fächern platzieren (Fachböden, Schubladen, Kleiderstangen, eigene CAD-Teile)
   Inhalt
     1. FORMS: Grundformen ohne CAD mit Standardmaßen
     2. placeInsert: Lage jedes Exemplars im Fach – Breite/Tiefe füllen oder ausrichten,
        Höhe gleichmäßig verteilt, im Lochraster, von unten gestapelt, unten oder oben
     3. insertCount: Anzahl fest oder aus einem Merkmal ({fachboeden})
     4. insertIssues: Prüfung der Einstellungen (ohne Modell)
   Passt ein Einbau nicht ins Fach, wird er nicht stillschweigend weggelassen: placeInsert meldet
   genau, was nicht passt (Befund), die Variantenprüfung zeigt es an.
   Maße in mm im Produktrahmen: x = Breite nach rechts, y = Höhe nach oben, z = Tiefe nach vorne.
   ===================================================================== */
import { expressionRange } from './model-expressions.js';

/** Grundformen: Standardmaß [Breite, Höhe, Tiefe] in mm; null = füllt das Fach */
export const FORMS = {
  fachboden: { name: 'Fachboden', size: [null, 25, null], shape: 'box', height: 'verteilen' },
  boden: { name: 'Zwischenboden', size: [null, 20, null], shape: 'box', height: 'unten' },
  schublade: { name: 'Schublade', size: [null, 150, null], shape: 'box', height: 'stapeln' },
  kleiderstange: { name: 'Kleiderstange', size: [null, 25, 25], shape: 'rod', height: 'oben', fit: { x: 'fill', z: 'center' } },
  trennwand: { name: 'Trennwand (senkrecht)', size: [20, null, null], shape: 'box', height: 'fuellen', fit: { x: 'center', z: 'fill' } },
  wanne: { name: 'Auffangwanne', size: [null, 60, null], shape: 'box', height: 'stapeln' }
};
export const HEIGHT_MODES = [['verteilen', 'gleichmäßig verteilt'], ['raster', 'im Lochraster (Position)'], ['stapeln', 'von unten gestapelt'], ['unten', 'unten'], ['oben', 'oben (z. B. hängend)'], ['fuellen', 'volle Fachhöhe']];
export const FIT_X = [['fill', 'füllt die Breite'], ['center', 'mittig'], ['left', 'links'], ['right', 'rechts']];
export const FIT_Z = [['fill', 'füllt die Tiefe'], ['back', 'hinten'], ['center', 'mittig'], ['front', 'vorne']];

/**
 * @typedef {{ id: string, name?: string, min: number[], max: number[] }} Zone
 * @typedef {{ id: string, label?: string, form?: string, model?: any, zone?: string, count?: number|string, size?: Array<number|null>,
 *   height?: { mode?: string, positions?: number[], gap?: number }, fit?: { x?: string, z?: string }, inset?: number,
 *   limits?: { minWidth?: number, maxWidth?: number, minHeight?: number }, when?: any[], color?: string }} Insert
 */

/** Anzahl: Zahl oder Rechnung mit Merkmalen (Werte bereits eingesetzt), ganzzahlig 0…50 */
export function insertCount(insert, resolve = (/** @type {any} */ v) => v) {
  const raw = insert.count ?? 1;
  const n = typeof raw === 'number' ? raw : Number(expressionRange(String(resolve(String(raw))))[0]);
  return Number.isFinite(n) ? Math.max(0, Math.min(50, Math.round(n))) : 0;
}
/** Zonen, in die der Einbau gehört: ein Fach, alle Ebenen einer Spalte („fach:1“) oder alle („alle“) */
export function zonesOf(insert, zones) {
  const id = String(insert.zone || 'alle');
  if (id === 'alle') return zones;
  const exact = zones.filter(z => z.id === id);
  return exact.length ? exact : zones.filter(z => z.id.startsWith(id + '.'));
}

/**
 * Lage aller Exemplare eines Einbaus in einem Fach.
 * @param {Zone} zone
 * @param {Insert} insert
 * @param {{ count: number, natural?: number[], raster?: { pitch: number, offset?: number } | null, rasterFloor?: number }} opts natural = Eigenmaß eines CAD-Teils;
 *   rasterFloor = Fachboden, ab dem das Lochraster zählt (wenn zone schon um belegten Platz verkleinert ist)
 * @returns {{ boxes: Array<{ min: number[], max: number[] }>, issues: Array<{ level: string, message: string }> }}
 */
export function placeInsert(zone, insert, { count, natural, raster = null, rasterFloor }) {
  const form = FORMS[insert.form || ''] || null;
  const label = insert.label || form?.name || 'Einbau', where = zone.name || zone.id;
  const issues = [], boxes = [];
  const inset = Number.isFinite(Number(insert.inset)) ? Number(insert.inset) : 1;
  const W = zone.max[0] - zone.min[0], H = zone.max[1] - zone.min[1], D = zone.max[2] - zone.min[2];
  const lim = insert.limits || {};
  if (lim.minWidth && W < lim.minWidth || lim.maxWidth && W > lim.maxWidth) { issues.push({ level: 'warnung', message: `${label} passt nicht in ${where}: Fachbreite ${Math.round(W)} mm (erlaubt ${lim.minWidth || 0}–${lim.maxWidth || '∞'} mm).` }); return { boxes, issues }; }
  if (lim.minHeight && H < lim.minHeight) { issues.push({ level: 'warnung', message: `${label} passt nicht in ${where}: Fachhöhe ${Math.round(H)} mm (mindestens ${lim.minHeight} mm).` }); return { boxes, issues }; }
  if (!count) return { boxes, issues };
  const size = [0, 1, 2].map(k => { const v = insert.size?.[k] ?? form?.size?.[k] ?? natural?.[k] ?? null; return v === null || v === undefined ? null : Number(v); });
  const fit = { x: insert.fit?.x || form?.fit?.x || 'fill', z: insert.fit?.z || form?.fit?.z || 'fill' };
  // Breite
  const w = fit.x === 'fill' || size[0] === null ? W - 2 * inset : Math.min(size[0], W - 2 * inset);
  const x0 = fit.x === 'left' ? zone.min[0] + inset : fit.x === 'right' ? zone.max[0] - inset - w : (zone.min[0] + zone.max[0] - w) / 2;
  // Tiefe
  const d = fit.z === 'fill' || size[2] === null ? D - 2 * inset : Math.min(size[2], D - 2 * inset);
  const z0 = fit.z === 'back' ? zone.min[2] + inset : fit.z === 'front' ? zone.max[2] - inset - d : (zone.min[2] + zone.max[2] - d) / 2;
  if (w <= 0 || d <= 0) { issues.push({ level: 'warnung', message: `${label} passt nicht in ${where}: Fach zu schmal oder zu flach.` }); return { boxes, issues }; }
  // Höhe
  const mode = insert.height?.mode || form?.height || 'verteilen';
  const h = mode === 'fuellen' ? H - 2 * inset : size[1] ?? 20;
  const gap = Number.isFinite(Number(insert.height?.gap)) ? Number(insert.height?.gap) : 2;
  const pitch = Number(raster?.pitch) > 0 ? Number(raster?.pitch) : 0, offset = Number(raster?.offset ?? pitch);
  const floor = Number.isFinite(rasterFloor) ? Number(rasterFloor) : zone.min[1];
  // Auf das nächste Loch einrasten, ohne aus dem (ggf. verkleinerten) Fach zu rutschen
  const snap = (/** @type {number} */ y) => { if (!pitch) return y; const k = Math.round((y - floor - offset) / pitch), at = (/** @type {number} */ n) => floor + offset + n * pitch; return at(k) < zone.min[1] ? at(Math.ceil((zone.min[1] - floor - offset) / pitch)) : at(k) + h > zone.max[1] ? at(Math.floor((zone.max[1] - h - floor - offset) / pitch)) : at(k); };
  /** @type {number[]} Unterkanten */
  let ys = [];
  if (mode === 'raster') {
    const pos = (insert.height?.positions || []).map(Number).filter(n => Number.isInteger(n) && n > 0);
    const step = pitch || 25;
    for (let i = 0; i < count; i++) ys.push(pos[i] !== undefined ? floor + offset + (pos[i] - 1) * step : NaN);
    // Ohne Positionsangabe: übrige gleichmäßig verteilen und einrasten
    const free = ys.map((y, i) => Number.isNaN(y) ? i : -1).filter(i => i >= 0);
    free.forEach((i, k) => { ys[i] = snap(zone.min[1] + (k + 1) * H / (free.length + 1) - h / 2); });
  } else if (mode === 'stapeln') ys = Array.from({ length: count }, (_, i) => zone.min[1] + gap + i * (h + gap));
  else if (mode === 'unten') ys = Array.from({ length: count }, (_, i) => zone.min[1] + i * (h + gap));
  else if (mode === 'oben') ys = Array.from({ length: count }, (_, i) => zone.max[1] - gap - h - i * (h + gap));
  else if (mode === 'fuellen') ys = [zone.min[1] + inset];
  else ys = Array.from({ length: count }, (_, i) => snap(zone.min[1] + (i + 1) * H / (count + 1) - h / 2));
  let dropped = 0;
  for (const y of ys) {
    if (y < zone.min[1] - 0.01 || y + h > zone.max[1] + 0.01) { dropped++; continue; }
    boxes.push({ min: [x0, y, z0], max: [x0 + w, y + h, z0 + d] });
  }
  // Überlappung zweier Exemplare (z. B. zu viele Schubladen) ebenfalls melden
  const sorted = [...boxes].sort((a, b) => a.min[1] - b.min[1]);
  const overlap = sorted.some((b, i) => i > 0 && b.min[1] < sorted[i - 1].max[1] - 0.01);
  const reduced = Number.isFinite(rasterFloor) && Math.abs(Number(rasterFloor) - zone.min[1]) > 0.5;   // Platz schon von Schubladen o. Ä. belegt
  if (dropped) issues.push({ level: 'warnung', message: `${label}: In ${where} passen nur ${boxes.length} von ${ys.length} (${reduced ? 'freie Höhe neben anderen Einbauten' : 'Fachhöhe'} ${Math.round(Math.max(0, H))} mm).` });
  if (overlap) issues.push({ level: 'warnung', message: `${label}: Exemplare überschneiden sich in ${where}.` });
  return { boxes, issues };
}

/** Prüfung der Einbauten-Einstellungen gegen die Merkmale (ohne geladenes Modell) */
export function insertIssues(model, definition) {
  const out = [], list = model?.inserts;
  if (list === undefined) return out;
  const add = (/** @type {string} */ message, /** @type {number} */ i) => out.push({ level: 'fehler', area: 'Einbauten', message, ...(i >= 0 ? { path: `model.inserts.${i}` } : {}), hint: 'Im Schritt „Einbauten“ korrigieren.' });
  if (!Array.isArray(list) || list.length > 40) { add('Bitte höchstens 40 Einbauten anlegen.', -1); return out; }
  const ids = new Set();
  list.forEach((x, i) => {
    const name = x?.label || x?.id || `Einbau ${i + 1}`;
    if (!x || typeof x !== 'object') { add(`Einbau ${i + 1} ist ungültig.`, i); return; }
    if (!x.id || ids.has(x.id)) add(`„${name}“: Kennung fehlt oder ist doppelt.`, i); ids.add(x.id);
    if (!FORMS[x.form || ''] && !(x.model?.url || x.model?.assetId)) add(`„${name}“: Bitte eine Grundform wählen oder ein CAD-Teil hochladen.`, i);
    if (x.height?.mode && !HEIGHT_MODES.some(([m]) => m === x.height.mode)) add(`„${name}“: Unbekannte Höhenlage.`, i);
    if (x.fit?.x && !FIT_X.some(([m]) => m === x.fit.x) || x.fit?.z && !FIT_Z.some(([m]) => m === x.fit.z)) add(`„${name}“: Unbekannte Ausrichtung.`, i);
    if (x.count !== undefined && typeof x.count !== 'number') {
      try { const [lo, hi] = expressionRange(String(x.count), definition); if (lo < 0 || hi > 50) add(`„${name}“: Anzahl muss zwischen 0 und 50 liegen.`, i); }
      catch (e) { add(`„${name}“, Anzahl: ${e instanceof Error ? e.message : String(e)}`, i); }
    } else if (x.count !== undefined && !(x.count >= 0 && x.count <= 50)) add(`„${name}“: Anzahl muss zwischen 0 und 50 liegen.`, i);
    for (const v of x.size || []) if (v !== null && v !== undefined && !(Number(v) > 0 && Number(v) < 10000)) add(`„${name}“: Maße müssen zwischen 1 und 9.999 mm liegen.`, i);
    for (const c of x.when || []) if (!definition?.characteristics?.some(ch => ch.id === c?.c)) add(`„${name}“: Bedingung verweist auf ein unbekanntes Merkmal.`, i);
  });
  return out;
}
