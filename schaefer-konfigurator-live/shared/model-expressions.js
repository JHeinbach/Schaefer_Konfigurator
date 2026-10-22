/* =====================================================================
   Zahlen für parametrische Modelle
   Inhalt
     1. Begrenzte Arithmetik (+ − * / und Klammern), ohne Codeausführung
     2. Wertebereiche über alle Merkmalswerte prüfen, einschließlich Division durch 0
     3. Lokale Bauteiltransformationen und deren Modellbezüge prüfen
   ===================================================================== */
import { modelNodeMatches, modelNodeTarget, validModelNodeTarget } from './model-node-refs.js';
export function expressionRange(value, definition) {
  if (typeof value === 'number') { if (!Number.isFinite(value)) throw new Error('Keine endliche Zahl.'); return [value, value]; }
  if (typeof value !== 'string' || !value.trim() || value.length > 500) throw new Error('Bitte eine Zahl oder kurze Rechnung angeben.');
  const text = value.replace(/\s+/g, ''); let i = 0, steps = 0;
  const factor = () => {
    if (++steps > 100) throw new Error('Die Rechnung ist zu lang.');
    if (text[i] === '-' || text[i] === '+') { const sign = text[i++]; const r = factor(); return sign === '-' ? [-r[1], -r[0]] : r; }
    if (text[i] === '(') { i++; const r = sum(); if (text[i++] !== ')') throw new Error('Klammer fehlt.'); return r; }
    const ref = /^\{([a-zA-Z0-9_-]+)(?:\.([a-zA-Z0-9_-]+))?\}/.exec(text.slice(i));
    if (ref) {
      i += ref[0].length;
      const ch = definition?.characteristics?.find(c => c.id === ref[1]);
      if (!ch || ch.type === 'text') throw new Error(`Unbekanntes Zahlenmerkmal „${ref[1]}“.`);
      const candidates = ch.type === 'quantity' && !ref[2] ? [ch.min, ch.max] : ch.type !== 'quantity' ? (ch.values || []).map(v => ref[2] ? v[ref[2]] ?? v.attrs?.[ref[2]] : v.id) : [];
      if (!candidates.length || candidates.some(v => v === null || v === undefined || String(v).trim() === '' || !Number.isFinite(Number(v)))) throw new Error(`„${ref[0]}“ benötigt bei jedem Wert eine Zahl.`);
      return [Math.min(...candidates.map(Number)), Math.max(...candidates.map(Number))];
    }
    const n = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i.exec(text.slice(i));
    if (!n) throw new Error('Nur Zahlen, Merkmalsbezüge, + − * / und Klammern sind erlaubt.');
    i += n[0].length; return [Number(n[0]), Number(n[0])];
  };
  const product = () => {
    let a = factor();
    while (text[i] === '*' || text[i] === '/') {
      const op = text[i++], b = factor();
      if (op === '/' && b[0] <= 0 && b[1] >= 0) throw new Error('Der Divisor kann 0 werden.');
      const values = a.flatMap(x => b.map(y => op === '*' ? x * y : x / y));
      a = [Math.min(...values), Math.max(...values)];
    }
    return a;
  };
  function sum() {
    let a = product();
    while (text[i] === '+' || text[i] === '-') { const op = text[i++], b = product(); a = op === '+' ? [a[0] + b[0], a[1] + b[1]] : [a[0] - b[1], a[1] - b[0]]; }
    return a;
  }
  const result = sum();
  if (i !== text.length || !result.every(Number.isFinite)) throw new Error('Die Rechnung ergibt keine gültige Zahl.');
  return result;
}
export const modelNumber = value => expressionRange(value)[0];

/** Für Rasteranzahlen alle erreichbaren diskreten Werte prüfen, statt nur ganzzahliger Grenzen. */
export function integerExpression(value, definition) {
  const refs = [...String(value).matchAll(/\{([a-zA-Z0-9_-]+)(?:\.([a-zA-Z0-9_-]+))?\}/g)];
  const ids = [...new Set(refs.map(r => r[1]))], domains = new Map(); let count = 1;
  for (const id of ids) {
    const ch = definition?.characteristics?.find(c => c.id === id);
    if (!ch) return false;
    let candidates;
    if (ch.type === 'quantity') {
      const step = Number(ch.step ?? 1), length = Math.floor((ch.max - ch.min) / step) + 1;
      if (!(step > 0) || !Number.isSafeInteger(length) || length < 1 || length > 10000) return false;
      candidates = Array.from({ length }, (_, i) => ch.min + i * step);
    } else candidates = ch.values || [];
    count *= candidates.length; if (!count || count > 10000) return false;
    domains.set(id, candidates);
  }
  const selected = new Map();
  function check(i) {
    if (i < ids.length) return domains.get(ids[i]).every(v => { selected.set(ids[i], v); return check(i + 1); });
    const resolved = String(value).replace(/\{([a-zA-Z0-9_-]+)(?:\.([a-zA-Z0-9_-]+))?\}/g, (_, id, attr) => {
      const v = selected.get(id); return typeof v === 'number' ? String(v) : String(attr ? v[attr] ?? v.attrs?.[attr] : v.id);
    });
    try { return Number.isInteger(modelNumber(resolved)); } catch { return false; }
  }
  return check(0);
}

export function transformIssues(model, definition, metadata) {
  const out = [], add = message => out.push({ level: 'fehler', area: 'Darstellung', message });
  if (model.transforms === undefined) return out;
  if (!Array.isArray(model.transforms) || model.transforms.length > 200 || model.transforms.some(t => !t || typeof t !== 'object')) { add('Bitte höchstens 200 gültige Bauteiltransformationen angeben.'); return out; }
  const seen = new Set();
  for (const t of model.transforms) {
    if (Object.keys(t).some(k => !['name', 'ref', 'position', 'rotation', 'scale'].includes(k))) add(`„${modelNodeTarget(t)}“: Unbekannte Einstellung in der Bauteiltransformation.`);
    if (!validModelNodeTarget(t) || seen.has(modelNodeTarget(t))) add('Jede Bauteiltransformation benötigt ein eigenes Bauteil mit eindeutigem Namen oder Referenz.');
    seen.add(modelNodeTarget(t));
    if (!['position', 'rotation', 'scale'].some(k => t[k] !== undefined)) add(`„${modelNodeTarget(t)}“: Position, Drehung oder Skalierung fehlt.`);
    for (const [key, min, max] of [['position', -100000, 100000], ['rotation', -3600, 3600], ['scale', .001, 1000]]) {
      if (t[key] === undefined) continue;
      if (!Array.isArray(t[key]) || t[key].length !== 3) { add(`„${modelNodeTarget(t)}“: ${key} benötigt drei Werte.`); continue; }
      for (const raw of t[key]) {
        if (!definition && typeof raw === 'string' && raw.includes('{')) continue;
        try { const [lo, hi] = expressionRange(raw, definition); if (lo < Number(min) || hi > Number(max)) throw new Error(`Erlaubt: ${min} bis ${max}.`); }
        catch (e) { add(`„${modelNodeTarget(t)}“, ${key}: ${e instanceof Error ? e.message : String(e)}`); }
      }
    }
    if (metadata && metadata.nodes.filter(n => modelNodeMatches(t, n)).length !== 1) add(`Bauteil „${modelNodeTarget(t)}“ für Transformation fehlt im Modell oder ist nicht eindeutig.`);
  }
  if (metadata) {
    const targets = model.transforms.map(t => metadata.nodes.find(n => modelNodeMatches(t, n))).filter(Boolean);
    if (new Set(targets).size !== targets.length) add('Ein Bauteil darf nicht mehrfach über Namen und Referenz transformiert werden.');
  }
  return out;
}
