/* =====================================================================
   Varianten eines Produkts für die Übersicht „Alle Konfigurationen“
   Inhalt
     1. geometryChars: Merkmale, die das 3D-Modell verändern (Maße, Anzahl, Sichtbarkeit) – Farben zählen nicht
     2. variantCandidates: alle Kombinationen dieser Merkmale (bei vielen: jede Ausprägung mindestens einmal,
        Rest gleichmäßig verteilt, immer gleiche Auswahl); Regeln der Engine werden angewendet, Doppelte entfallen
     3. variantLabel: kurze Beschriftung („Breite 800 mm · Fachböden 3“)
   Läuft im Browser (Schritt „Varianten“) und in Tests.
   ===================================================================== */
import { evaluate, charById } from './engine.js';

/** Merkmale, auf die sich das Modell bezieht (ohne Farben/Oberflächen) */
export function geometryChars(def) {
  const model = { ...(def.model || {}) };
  delete model.materials;
  const text = JSON.stringify(model, (key, value) => ['color', 'colorFrom'].includes(key) ? undefined : value);
  const ids = new Set();
  for (const m of text.matchAll(/\{([a-zA-Z0-9_-]+)(?:\.[a-zA-Z0-9_-]+)?\}/g)) ids.add(m[1]);
  for (const m of text.matchAll(/"(?:merkmal|c)":"([a-zA-Z0-9_-]+)"/g)) ids.add(m[1]);
  return (def.characteristics || []).filter(c => ids.has(c.id) && c.type !== 'text');
}
const domain = c => c.type === 'quantity' ? [...new Set([c.min, Math.round((c.min + c.max) / 2 / (c.step || 1)) * (c.step || 1), c.max].map(Number))] : (c.values || []).map(v => v.id);

/**
 * @param {any} def @param {number} [limit]
 * @returns {Array<{ values: Record<string, any>, label: string }>}
 */
export function variantCandidates(def, limit = 48) {
  const list = geometryChars(def), domains = list.map(domain);
  const total = domains.reduce((n, d) => n * Math.max(1, d.length), 1);
  /** @type {Array<Record<string, any>>} */
  const raw = [];
  if (total <= limit) {
    const walk = (/** @type {number} */ i, /** @type {Record<string, any>} */ acc) => { if (i === list.length) { raw.push({ ...acc }); return; } for (const v of domains[i]) walk(i + 1, { ...acc, [list[i].id]: v }); };
    walk(0, {});
  } else {
    // Jede Ausprägung mindestens einmal, dann gleichmäßig über alle Kombinationen verteilt (fester Schritt, keine Zufallszahlen)
    const longest = Math.max(...domains.map(d => d.length));
    for (let k = 0; k < longest; k++) raw.push(Object.fromEntries(list.map((c, i) => [c.id, domains[i][k % domains[i].length]])));
    const step = Math.max(1, Math.floor(total / (limit - raw.length)));
    for (let n = 0; raw.length < limit && n < total; n += step) {
      let rest = n; const acc = {};
      list.forEach((c, i) => { acc[c.id] = domains[i][rest % domains[i].length]; rest = Math.floor(rest / domains[i].length); });
      raw.push(acc);
    }
  }
  const seen = new Set(), out = [];
  for (const wish of raw) {
    let values;
    try { values = evaluate(def, wish).values; } catch { continue; }
    const key = JSON.stringify(list.map(c => values[c.id]));
    if (seen.has(key)) continue;
    seen.add(key); out.push({ values, label: variantLabel(def, list, values), adjusted: list.some(c => String(values[c.id]) !== String(wish[c.id])) });
  }
  return out;
}
/** @param {any} def @param {any[]} list @param {Record<string, any>} values */
export function variantLabel(def, list, values) {
  return list.map(c => {
    const v = values[c.id], ch = charById(def, c.id);
    const name = ch?.type === 'quantity' ? String(v) : (ch?.values || []).find((/** @type {any} */ x) => String(x.id) === String(v))?.name || String(v);
    return `${c.name || c.id} ${name}`;
  }).join(' · ') || 'Standardausführung';
}
