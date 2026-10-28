/* =====================================================================
   Konfigurations-Studio – Modellformat und Rechenwerk (Browser und Server)
   ---------------------------------------------------------------------
   Inhalt
     1. Format: model.type = 'studio' – Größen (params), Bauteile (parts) mit Maßen je Achse
        (x = Breite nach rechts, y = Höhe nach oben, z = Tiefe nach vorne; Ursprung links unten hinten, mm)
     2. Sichere Rechnungen ohne Codeausführung: Zahlen, Größen (breite), Bauteilseiten (seite_l.max),
        Merkmale ({abteile}, {farbe.korpus}), + − * / Klammern, min/max/abs/round/floor/ceil/clamp
     3. Größen auflösen: fester Wert, aus einem Merkmal oder als Formel aus anderen Größen
     4. solveStudio: alle Bauteile in Reihenfolge ihrer Beziehungen berechnen (Kreise werden erkannt),
        Raster (gleichmäßig verteilen, Felder, fester Abstand), „wiederholt mit“, Sichtbarkeit
     5. studioIssues: verbindliche Prüfung des Modells (Kennungen, Rechnungen, Bezüge, Grenzen)
     6. studioCheck: Konfigurationen durchrechnen – negative Maße, Überschneidungen, Kreise
     7. Smarte Helfer: Bauteilart erkennen, Beziehungen vorschlagen (berührende Flächen),
        Einrastpunkte für Ziehen/Größe ändern, Beziehung als lesbarer Text, Größe aus Ziehen ableiten

   Ein Bauteil legt je Achse genau zwei Angaben fest: min + max, min + size, max + size oder
   center + size (auch min/max + center). Jede Angabe ist eine Rechnung, z. B.
   x: { min: 'seite_l.max', max: 'seite_r.min' } – die Kleiderstange reicht von Seitenwand zu
   Seitenwand und wird länger, wenn die Seiten auseinanderrücken.
   ===================================================================== */
import { charById, valueOf, defaultOf, condsHold } from './engine.js';

export const STUDIO_VERSION = 1;
export const AXES = ['x', 'y', 'z'];
export const SIDES = ['min', 'max', 'center', 'size'];
export const SHAPES = ['box', 'rod', 'handle'];
export const FINISHES = ['pulver', 'verzinkt', 'edelstahl', 'chrom', 'alu', 'holz', 'glas', 'kunststoff', 'gummi', 'lochblech'];
export const MOTIONS = ['door', 'drawer', 'flap'];
export const REPEAT_MODES = ['verteilen', 'felder', 'abstand'];
export const LIMITS = { parts: 400, params: 80, instances: 3000, repeat: 200, expr: 400 };
const ID = /^[a-z][a-z0-9_]{0,40}$/;
const AXIS_NAME = { x: 'Breite', y: 'Höhe', z: 'Tiefe' };
const SIDE_NAME = { x: { min: 'links', max: 'rechts', center: 'Mitte', size: 'Breite' }, y: { min: 'unten', max: 'oben', center: 'Mitte', size: 'Höhe' }, z: { min: 'hinten', max: 'vorne', center: 'Mitte', size: 'Tiefe' } };
export const sideName = (axis, side) => SIDE_NAME[axis]?.[side] || side;
export const axisName = axis => AXIS_NAME[axis] || axis;

/* ---------------------------------------------------------------------
   2. Rechnungen
   --------------------------------------------------------------------- */
const FUNCS = { min: [1, 20], max: [1, 20], abs: [1, 1], round: [1, 2], floor: [1, 1], ceil: [1, 1], clamp: [3, 3] };
const astCache = new Map();
/** Rechnung in einen Baum zerlegen (gecacht). Wirft verständliche Fehler. @param {unknown} src */
export function parseExpr(src) {
  if (typeof src === 'number') { if (!Number.isFinite(src)) throw new Error('Keine endliche Zahl.'); return { t: 'n', v: src }; }
  if (typeof src !== 'string') throw new Error('Bitte eine Zahl oder Rechnung angeben.');
  const text = src.trim();
  if (!text) throw new Error('Leere Angabe.');
  if (text.length > LIMITS.expr) throw new Error('Die Rechnung ist zu lang.');
  const hit = astCache.get(text); if (hit) return hit;
  const tokens = []; const re = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|(\{[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)?\})|([a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*){0,2})|([-+*/(),]))/y;
  let pos = 0;
  while (pos < text.length) {
    re.lastIndex = pos; const m = re.exec(text);
    if (!m || m[0].length === 0) { if (/^\s+$/.test(text.slice(pos))) break; throw new Error(`Unerwartetes Zeichen „${text.slice(pos).trim()[0]}“. Erlaubt: Zahlen, Größen, Bauteilseiten, {Merkmal}, + − * / ( ).`); }
    pos = re.lastIndex;
    if (m[1] !== undefined) tokens.push({ k: 'n', v: Number(m[1]) });
    else if (m[2] !== undefined) { const [id, attr] = m[2].slice(1, -1).split('.'); tokens.push({ k: 'ph', id, attr: attr || '' }); }
    else if (m[3] !== undefined) tokens.push({ k: 'id', v: m[3] });
    else tokens.push({ k: 'op', v: m[4] });
    if (tokens.length > 200) throw new Error('Die Rechnung ist zu lang.');
  }
  let i = 0;
  const peek = () => tokens[i], take = () => tokens[i++];
  const isOp = v => peek()?.k === 'op' && peek().v === v;
  function primary() {
    const t = take();
    if (!t) throw new Error('Die Rechnung endet zu früh.');
    if (t.k === 'n') return { t: 'n', v: t.v };
    if (t.k === 'ph') return { t: 'ph', id: t.id, attr: t.attr };
    if (t.k === 'op' && (t.v === '-' || t.v === '+')) { const a = primary(); return t.v === '-' ? { t: 'neg', a } : a; }
    if (t.k === 'op' && t.v === '(') { const a = sum(); if (!isOp(')')) throw new Error('Klammer „)“ fehlt.'); take(); return a; }
    if (t.k === 'id') {
      if (isOp('(')) {
        const f = FUNCS[t.v]; if (!f) throw new Error(`Unbekannte Funktion „${t.v}“. Erlaubt: ${Object.keys(FUNCS).join(', ')}.`);
        take(); const args = [];
        if (!isOp(')')) { args.push(sum()); while (isOp(',')) { take(); args.push(sum()); } }
        if (!isOp(')')) throw new Error('Klammer „)“ fehlt.'); take();
        if (args.length < f[0] || args.length > f[1]) throw new Error(`„${t.v}“ erwartet ${f[0] === f[1] ? f[0] : `${f[0]}–${f[1]}`} Angaben.`);
        return { t: 'fn', name: t.v, args };
      }
      return { t: 'id', name: t.v };
    }
    throw new Error(`Unerwartet: „${t.v}“.`);
  }
  function product() { let a = primary(); while (isOp('*') || isOp('/')) { const op = take().v; a = { t: 'bin', op, a, b: primary() }; } return a; }
  function sum() { let a = product(); while (isOp('+') || isOp('-')) { const op = take().v; a = { t: 'bin', op, a, b: product() }; } return a; }
  const ast = sum();
  if (i !== tokens.length) throw new Error(`Unerwartet: „${tokens[i].v ?? tokens[i].id}“.`);
  if (astCache.size > 5000) astCache.clear();
  astCache.set(text, ast);
  return ast;
}
/** Namen und Merkmale, die eine Rechnung verwendet @param {unknown} src */
export function exprRefs(src) {
  const ids = [], ph = [];
  const walk = n => { if (!n) return; if (n.t === 'id') ids.push(n.name); else if (n.t === 'ph') ph.push(n); else if (n.t === 'neg') walk(n.a); else if (n.t === 'bin') { walk(n.a); walk(n.b); } else if (n.t === 'fn') n.args.forEach(walk); };
  walk(parseExpr(src));
  return { ids, placeholders: ph };
}
/**
 * Rechnung auswerten. resolve(name) liefert den Wert eines Namens, placeholder(id, attr) den eines Merkmals.
 * @param {unknown} src @param {{ resolve?: (name: string) => number, placeholder?: (id: string, attr: string) => number }} [o]
 */
export function evalExpr(src, { resolve = name => { throw new Error(`Unbekannt: „${name}“.`); }, placeholder = id => { throw new Error(`Merkmal „{${id}}“ ist hier nicht verfügbar.`); } } = {}) {
  const run = n => {
    switch (n.t) {
      case 'n': return n.v;
      case 'id': return resolve(n.name);
      case 'ph': return placeholder(n.id, n.attr);
      case 'neg': return -run(n.a);
      case 'bin': { const a = run(n.a), b = run(n.b); if (n.op === '/' && b === 0) throw new Error('Teilung durch 0.'); return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : a / b; }
      case 'fn': {
        const v = n.args.map(run);
        if (n.name === 'min') return Math.min(...v); if (n.name === 'max') return Math.max(...v); if (n.name === 'abs') return Math.abs(v[0]);
        if (n.name === 'floor') return Math.floor(v[0]); if (n.name === 'ceil') return Math.ceil(v[0]);
        if (n.name === 'round') { const f = 10 ** Math.max(0, Math.min(4, Math.round(v[1] || 0))); return Math.round(v[0] * f) / f; }
        return Math.min(Math.max(v[0], v[1]), v[2]);
      }
    }
    throw new Error('Ungültige Rechnung.');
  };
  const out = run(parseExpr(src));
  if (!Number.isFinite(out)) throw new Error('Die Rechnung ergibt keine gültige Zahl.');
  return out;
}
/** Zahl aus einem Merkmal der Auswahl (Wert-ID oder Attribut), NaN wenn keine Zahl */
export function characteristicNumber(definition, values, id, attr = '') {
  const ch = charById(definition || {}, id);
  if (!ch) throw new Error(`Merkmal „${id}“ gibt es im Produkt nicht.`);
  const raw = values && values[id] !== undefined && values[id] !== null && values[id] !== '' ? values[id] : defaultOf(ch);
  if (ch.type === 'quantity' || ch.type === 'text') { if (attr) throw new Error(`„{${id}.${attr}}“: Zahlenmerkmale haben keine Attribute.`); return Number(raw); }
  if (!attr) return Number(String(raw).replace(',', '.'));
  const v = valueOf(ch, raw); if (!v) return NaN;
  const a = /** @type {any} */ (v)[attr] ?? /** @type {any} */ (v).attrs?.[attr];
  return Number(String(a ?? '').replace(',', '.'));
}
/** Text (z. B. Farbcode) aus einem Merkmal: {korpus} → Wert-ID, {farbe.korpus} → Attribut */
export function characteristicText(definition, values, tpl) {
  return String(tpl ?? '').replace(/\{([a-zA-Z0-9_-]+)(?:\.([a-zA-Z0-9_-]+))?\}/g, (_, id, attr) => {
    const ch = charById(definition || {}, id); if (!ch) return '';
    const raw = values && values[id] !== undefined ? values[id] : defaultOf(ch);
    if (!attr) return String(raw ?? '');
    const v = valueOf(ch, raw); if (!v) return '';
    return String(/** @type {any} */ (v)[attr] ?? /** @type {any} */ (v).attrs?.[attr] ?? '');
  });
}

/* ---------------------------------------------------------------------
   3. Größen
   --------------------------------------------------------------------- */
/**
 * Größen auflösen. Reihenfolge: overrides (Ziehen im Studio) → formel → merkmal → value.
 * @param {any} model @param {SolveOptions} [opts]
 * @returns {{ values: Record<string, number>, issues: Array<any> }}
 */
export function resolveParams(model, { definition = null, values = {}, overrides = {} } = {}) {
  const list = Array.isArray(model?.params) ? model.params : [];
  /** @type {Map<string, any>} */ const byId = new Map(list.map((/** @type {any} */ p) => [p.id, p]));
  /** @type {Record<string, number>} */ const out = {};
  /** @type {any[]} */ const issues = []; const visiting = new Set();
  const placeholder = (id, attr) => { const n = characteristicNumber(definition, values, id, attr); if (!Number.isFinite(n)) throw new Error(`„{${id}${attr ? '.' + attr : ''}}“ ist bei der gewählten Ausführung keine Zahl.`); return n; };
  function get(id) {
    if (Object.hasOwn(out, id)) return out[id];
    const p = byId.get(id); if (!p) throw new Error(`Unbekannte Größe „${id}“.`);
    if (visiting.has(id)) throw new Error(`Kreis in den Formeln der Größen (${[...visiting, id].join(' → ')}).`);
    visiting.add(id);
    try {
      let v;
      if (overrides && Number.isFinite(overrides[id])) v = Number(overrides[id]);
      else if (typeof p.formel === 'string' && p.formel.trim()) v = evalExpr(p.formel, { resolve: get, placeholder });
      else if (p.merkmal && definition) { v = characteristicNumber(definition, values, p.merkmal, p.attr || ''); if (!Number.isFinite(v)) throw new Error(`Merkmal „${p.merkmal}${p.attr ? '.' + p.attr : ''}“ liefert keine Zahl.`); }
      else v = Number(p.value);
      if (!Number.isFinite(v)) throw new Error('Kein gültiger Wert.');
      out[id] = v; return v;
    } finally { visiting.delete(id); }
  }
  list.forEach((p, n) => { try { get(p.id); } catch (e) { out[p.id] = Number(p.value) || 0; issues.push({ level: 'fehler', area: 'Darstellung', message: `Größe „${p.name || p.id}“: ${errMsg(e)}`, path: `model.params.${n}` }); } });
  return { values: out, issues };
}
const errMsg = e => (e instanceof Error ? e.message : String(e));

/* ---------------------------------------------------------------------
   4. Bauteile berechnen
   --------------------------------------------------------------------- */
const AXIS_KEYS = { x: 'x', y: 'y', z: 'z' };
/** Gültige Kombinationen je Achse (genau zwei Angaben) */
export function axisMode(spec) {
  if (!spec || typeof spec !== 'object') return null;
  const has = k => spec[k] !== undefined && spec[k] !== null && spec[k] !== '';
  const keys = SIDES.filter(has);
  if (keys.length !== 2) return null;
  const k = keys.join('+');
  return ['min+max', 'min+size', 'max+size', 'center+size', 'min+center', 'max+center'].includes(k) ? k : null;
}
/** @typedef {{ definition?: any, values?: Record<string, any>, overrides?: Record<string, number> }} SolveOptions */
/**
 * Alle Bauteile zur Auswahl berechnen.
 * @param {any} model @param {SolveOptions} [opts]
 * @returns {{ params: Record<string, number>, items: Array<{ id: string, part: any, index: number, n: number, min: number[], max: number[], visible: boolean }>,
 *   boxes: Map<string, { min: number[], max: number[] }>, bounds: { min: number[], max: number[] } | null, dims: { w: number, h: number, d: number }, issues: Array<any> }}
 */
export function solveStudio(model, { definition = null, values = {}, overrides = {} } = {}) {
  const { values: params, issues } = resolveParams(model, { definition, values, overrides });
  const parts = Array.isArray(model?.parts) ? model.parts : [];
  const index = new Map(parts.map((p, i) => [p.id, i]));
  const memo = new Map(), visiting = [], failed = new Set();
  const placeholder = (id, attr) => { const n = characteristicNumber(definition, values, id, attr); if (!Number.isFinite(n)) throw new Error(`„{${id}${attr ? '.' + attr : ''}}“ ist keine Zahl.`); return n; };
  const fail = (i, at, message) => { const k = `${i}|${at}`; if (failed.has(k)) return; failed.add(k); issues.push({ level: 'fehler', area: 'Darstellung', message: `${parts[i]?.name || parts[i]?.id || 'Bauteil'}: ${message}`, path: `model.parts.${i}${at ? '.' + at : ''}` }); };
  /** Wert einer Rechnung auf einer Achse */
  function evalOn(src, axis) {
    return evalExpr(src, { placeholder, resolve: name => {
      if (Object.hasOwn(params, name)) return params[name];
      const bits = name.split('.');
      if (bits.length >= 2 && index.has(bits[0])) {
        const ax = bits.length === 3 ? bits[1] : axis, side = bits[bits.length - 1];
        if (!AXIS_KEYS[ax]) throw new Error(`„${name}“: unbekannte Achse „${ax}“ (x, y oder z).`);
        if (!['min', 'max', 'center', 'size'].includes(side)) throw new Error(`„${name}“: unbekannte Seite „${side}“ (min, max, center oder size).`);
        const r = range(bits[0], ax);
        return side === 'min' ? r[0] : side === 'max' ? r[1] : side === 'center' ? (r[0] + r[1]) / 2 : r[1] - r[0];
      }
      if (bits.length >= 2) throw new Error(`Bauteil „${bits[0]}“ gibt es nicht.`);
      throw new Error(`Unbekannte Größe „${name}“.`);
    } });
  }
  /** Bereich [min, max] des ersten Exemplars eines Bauteils auf einer Achse */
  function range(id, axis) {
    const key = id + '|' + axis;
    if (memo.has(key)) return memo.get(key);
    const i = index.get(id); const p = parts[i];
    if (visiting.includes(key)) throw new Error(`Kreis in den Beziehungen: ${[...visiting.slice(visiting.indexOf(key)), key].map(k => { const [pid, ax] = k.split('|'); return `${parts[index.get(pid)]?.name || pid} (${axisName(ax)})`; }).join(' → ')}.`);
    visiting.push(key);
    let r;
    try {
      const rep = p.repeat && p.repeat.axis === axis ? p.repeat : null;
      r = rep ? repeatRange(p, rep, axis)[0] || baseRange(p, axis) : baseRange(p, axis);
    } finally { visiting.pop(); }
    memo.set(key, r);
    return r;
  }
  function baseRange(p, axis) {
    const spec = p[axis], mode = axisMode(spec);
    if (!mode) throw new Error(`${axisName(axis)}: Bitte genau zwei Angaben machen (z. B. links + rechts oder links + Breite).`);
    const v = k => evalOn(spec[k], axis);
    switch (mode) {
      case 'min+max': return [v('min'), v('max')];
      case 'min+size': { const a = v('min'); return [a, a + v('size')]; }
      case 'max+size': { const b = v('max'); return [b - v('size'), b]; }
      case 'center+size': { const c = v('center'), s = v('size'); return [c - s / 2, c + s / 2]; }
      case 'min+center': { const a = v('min'); return [a, 2 * v('center') - a]; }
      default: { const b = v('max'); return [2 * v('center') - b, b]; }
    }
  }
  /** Raster: Bereiche aller Exemplare auf der Rasterachse */
  const repeatMemo = new Map();
  function repeatCount(p, rep) {
    const n = Math.round(evalOn(rep.count ?? 1, rep.axis));
    return Math.max(0, Math.min(LIMITS.repeat, n));
  }
  function repeatRange(p, rep, axis) {
    if (repeatMemo.has(p.id)) return repeatMemo.get(p.id);
    const n = repeatCount(p, rep), mode = REPEAT_MODES.includes(rep.mode) ? rep.mode : 'verteilen', out = [];
    if (mode === 'abstand') {
      const [a, b] = baseRange(p, axis), step = evalOn(rep.step ?? 0, axis);
      for (let k = 0; k < n; k++) out.push([a + k * step, b + k * step]);
    } else {
      const from = evalOn(rep.from, axis), to = evalOn(rep.to, axis);
      if (mode === 'felder') {
        const gap = rep.gap === undefined || rep.gap === '' ? 0 : evalOn(rep.gap, axis), cell = n ? (to - from) / n : 0;
        for (let k = 0; k < n; k++) out.push([from + k * cell + gap / 2, from + (k + 1) * cell - gap / 2]);
      } else {
        const spec = p[axis] || {}, has = s => spec[s] !== undefined && spec[s] !== '';
        const size = has('size') ? evalOn(spec.size, axis) : (() => { const r = baseRange(p, axis); return r[1] - r[0]; })();
        for (let k = 0; k < n; k++) { const c = from + (to - from) * (k + 1) / (n + 1); out.push([c - size / 2, c + size / 2]); }
      }
    }
    repeatMemo.set(p.id, out);
    return out;
  }
  // Sichtbarkeit: Regel (wenn Merkmal …), ausgeblendet, Raster mit 0 Exemplaren
  const visibleOf = p => p.hidden !== true && condsHold(Array.isArray(p.when) ? p.when : [], values);
  const items = [], boxes = new Map();
  parts.forEach((p, i) => {
    let min, max;
    try {
      const r = AXES.map(a => range(p.id, a));
      min = r.map(x => x[0]); max = r.map(x => x[1]);
      boxes.set(p.id, { min, max });
    } catch (e) { fail(i, '', errMsg(e)); return; }
    for (const a of [0, 1, 2]) if (max[a] - min[a] < 0.05) fail(i, AXES[a], `${axisName(AXES[a])} ist ${Math.round((max[a] - min[a]) * 10) / 10} mm – das Bauteil wäre verkehrt herum oder ohne Ausdehnung.`);
    const vis = visibleOf(p);
    let instances = [{ min, max }];
    try {
      if (p.repeat && AXES.includes(p.repeat.axis)) {
        const a = AXES.indexOf(p.repeat.axis), rr = repeatRange(p, p.repeat, p.repeat.axis);
        instances = rr.map(r => { const mn = [...min], mx = [...max]; mn[a] = r[0]; mx[a] = r[1]; return { min: mn, max: mx }; });
      } else if (p.repeatWith && index.has(p.repeatWith) && p.repeatWith !== p.id) {
        const t = parts[index.get(p.repeatWith)];
        if (t.repeat && AXES.includes(t.repeat.axis)) {
          const a = AXES.indexOf(t.repeat.axis), rr = repeatRange(t, t.repeat, t.repeat.axis), first = rr[0];
          instances = first ? rr.map(r => { const d = r[0] - first[0], mn = [...min], mx = [...max]; mn[a] += d; mx[a] += d; return { min: mn, max: mx }; }) : [];
        }
      }
    } catch (e) { fail(i, 'repeat', errMsg(e)); }
    instances.forEach((b, k) => items.push({ id: p.id, part: p, index: i, n: k, min: b.min, max: b.max, visible: vis }));
  });
  if (items.length > LIMITS.instances) issues.push({ level: 'fehler', area: 'Darstellung', message: `Zu viele Bauteile insgesamt (${items.length}, höchstens ${LIMITS.instances}). Bitte Raster verkleinern.`, path: 'model.parts' });
  const shown = items.filter(x => x.visible);
  const bounds = shown.length ? { min: [0, 1, 2].map(a => Math.min(...shown.map(x => x.min[a]))), max: [0, 1, 2].map(a => Math.max(...shown.map(x => x.max[a]))) } : null;
  const dims = bounds ? { w: Math.round(bounds.max[0] - bounds.min[0]), h: Math.round(bounds.max[1] - bounds.min[1]), d: Math.round(bounds.max[2] - bounds.min[2]) } : { w: 0, h: 0, d: 0 };
  return { params, items, boxes, bounds, dims, issues };
}

/* ---------------------------------------------------------------------
   5. Verbindliche Prüfung
   --------------------------------------------------------------------- */
/** @param {any} model @param {any} [definition] @returns {any[]} */
export function studioIssues(model, definition = null) {
  /** @type {any[]} */ const out = []; const add = (message, at = '', level = 'fehler') => out.push({ level, area: 'Darstellung', message, ...(at ? { path: `model.${at}` } : {}) });
  if (!model || model.type !== 'studio') return out;
  if (model.version !== undefined && model.version !== STUDIO_VERSION) add(`Unbekannte Fassung des Studio-Modells (${model.version}).`, 'version');
  if (!Array.isArray(model.params) || !Array.isArray(model.parts)) { add('Das Studio-Modell braucht die Listen „params“ (Größen) und „parts“ (Bauteile).'); return out; }
  if (model.params.length > LIMITS.params) add(`Bitte höchstens ${LIMITS.params} Größen anlegen.`, 'params');
  if (model.parts.length > LIMITS.parts) add(`Bitte höchstens ${LIMITS.parts} Bauteile anlegen.`, 'parts');
  if (!model.parts.length) add('Das Studio-Modell hat noch keine Bauteile.', 'parts');
  const ids = new Set(), partIds = new Set(model.parts.map(p => p?.id));
  model.params.forEach((p, n) => {
    const at = `params.${n}`, who = `Größe „${p?.name || p?.id || n + 1}“`;
    if (!p || typeof p !== 'object') { add(`${who}: ungültiger Eintrag.`, at); return; }
    if (!ID.test(String(p.id || '')) || ids.has(p.id)) add(`${who}: Bitte eine eindeutige Kennung (klein, ohne Leerzeichen) vergeben.`, at);
    if (partIds.has(p.id)) add(`${who}: Die Kennung ist schon an ein Bauteil vergeben.`, at);
    ids.add(p.id);
    if (p.merkmal && definition && !charById(definition, p.merkmal)) add(`${who}: Das Merkmal „${p.merkmal}“ gibt es im Produkt nicht.`, at);
    if (p.formel !== undefined && p.formel !== '') { try { const r = exprRefs(p.formel); for (const id of r.ids) if (!model.params.some(x => x.id === id)) throw new Error(`unbekannte Größe „${id}“`); } catch (e) { add(`${who}: Formel ungültig – ${errMsg(e)}`, at); } }
    else if (!p.merkmal && !Number.isFinite(Number(p.value))) add(`${who}: Bitte einen Zahlenwert eintragen.`, at);
  });
  const seen = new Set();
  model.parts.forEach((p, n) => {
    const at = `parts.${n}`, who = `„${p?.name || p?.id || 'Bauteil ' + (n + 1)}“`;
    if (!p || typeof p !== 'object') { add(`Bauteil ${n + 1}: ungültiger Eintrag.`, at); return; }
    if (!ID.test(String(p.id || '')) || seen.has(p.id)) add(`${who}: Bitte eine eindeutige Kennung (klein, ohne Leerzeichen) vergeben.`, at);
    seen.add(p.id);
    if (p.shape !== undefined && !SHAPES.includes(p.shape)) add(`${who}: Unbekannte Form „${p.shape}“.`, at);
    if (p.material !== undefined && (typeof p.material !== 'object' || p.material === null || p.material.finish !== undefined && !FINISHES.includes(p.material.finish))) add(`${who}: Unbekannte Oberfläche.`, at);
    for (const a of AXES) {
      if (!axisMode(p[a])) { add(`${who}, ${axisName(a)}: Bitte genau zwei Angaben machen (z. B. links + rechts oder links + Breite).`, `${at}.${a}`); continue; }
      for (const s of SIDES) if (p[a][s] !== undefined && p[a][s] !== '') refCheck(p[a][s], `${who}, ${axisName(a)} ${sideName(a, s)}`, `${at}.${a}`);
    }
    if (p.repeat !== undefined) {
      const r = p.repeat;
      if (!r || !AXES.includes(r.axis) || !REPEAT_MODES.includes(r.mode || 'verteilen')) add(`${who}: Raster braucht eine Achse (x, y, z) und eine Art (verteilen, felder, abstand).`, `${at}.repeat`);
      else {
        for (const k of ['count', ...(r.mode === 'abstand' ? ['step'] : ['from', 'to']), ...(r.gap !== undefined && r.gap !== '' ? ['gap'] : [])]) {
          if (r[k] === undefined || r[k] === '') add(`${who}: Beim Raster fehlt „${k}“.`, `${at}.repeat`); else refCheck(r[k], `${who}, Raster ${k}`, `${at}.repeat`);
        }
      }
    }
    if (p.repeatWith !== undefined && p.repeatWith !== '' && (!partIds.has(p.repeatWith) || p.repeatWith === p.id)) add(`${who}: „wiederholt mit“ zeigt auf kein anderes Bauteil.`, at);
    if (p.follow !== undefined && p.follow !== '' && (!partIds.has(p.follow) || p.follow === p.id)) add(`${who}: „bewegt sich mit“ zeigt auf kein anderes Bauteil.`, at);
    if (p.motion !== undefined && p.motion !== null) {
      const m = p.motion;
      if (typeof m !== 'object' || !MOTIONS.includes(m.type)) add(`${who}: Unbekannte Bewegung (Tür, Schublade oder Klappe).`, `${at}.motion`);
      else if (m.type === 'drawer' ? !(Number(m.distance) > 0 && Number(m.distance) <= 2000) : !(Number(m.angle) > 0 && Number(m.angle) <= 180) || !['left', 'right', 'top', 'bottom'].includes(m.hinge)) add(`${who}: Bewegung braucht ${m.type === 'drawer' ? 'einen Auszugsweg (1–2000 mm)' : 'eine Bandseite und einen Winkel (1–180°)'}.`, `${at}.motion`);
    }
    if (p.when !== undefined) {
      if (!Array.isArray(p.when) || p.when.some(c => !c || typeof c !== 'object' || !c.c)) add(`${who}: Ungültige Regel „sichtbar wenn“.`, `${at}.when`);
      else if (definition) for (const c of p.when) {
        const ch = charById(definition, c.c);
        if (!ch) add(`${who}: Regel nutzt das unbekannte Merkmal „${c.c}“.`, `${at}.when`);
        else for (const v of [...(c.in || []), ...(c.notIn || [])]) if (ch.type !== 'quantity' && !valueOf(ch, v)) add(`${who}: Merkmal „${ch.name}“ hat keinen Wert „${v}“.`, `${at}.when`);
      }
    }
    if (typeof p.material?.color === 'string' && definition) for (const m of p.material.color.matchAll(/\{([a-zA-Z0-9_-]+)(?:\.[a-zA-Z0-9_-]+)?\}/g)) if (!charById(definition, m[1])) add(`${who}: Farbe nutzt das unbekannte Merkmal „${m[1]}“.`, at);
  });
  function refCheck(src, who, at) {
    try {
      const r = exprRefs(src);
      for (const name of r.ids) {
        const bits = name.split('.');
        if (bits.length === 1) { if (!ids.has(name)) throw new Error(`unbekannte Größe „${name}“`); continue; }
        if (!partIds.has(bits[0])) throw new Error(`Bauteil „${bits[0]}“ gibt es nicht`);
        if (bits.length === 3 && !AXES.includes(bits[1])) throw new Error(`„${name}“: Achse x, y oder z`);
        if (!SIDES.includes(bits[bits.length - 1])) throw new Error(`„${name}“: Seite min, max, center oder size`);
      }
      if (definition) for (const ph of r.placeholders) if (!charById(definition, ph.id)) throw new Error(`unbekanntes Merkmal „{${ph.id}}“`);
    } catch (e) { add(`${who}: ${errMsg(e)}`, at); }
  }
  if (!out.length) {
    const solved = solveStudio(model, { definition, values: {} });
    out.push(...solved.issues);
  }
  return out;
}

/* ---------------------------------------------------------------------
   6. Konfigurationen durchrechnen
   --------------------------------------------------------------------- */
/** Merkmale, von denen das Studio-Modell abhängt (geometry: nur solche, die Maße oder Sichtbarkeit ändern, ohne Farben) */
export function studioCharacteristics(model, { geometry = false } = {}) {
  const used = new Set();
  const scan = src => { try { for (const ph of exprRefs(src).placeholders) used.add(ph.id); } catch { /* Prüfung meldet das */ } };
  for (const p of model?.params || []) { if (p.merkmal) used.add(p.merkmal); if (p.formel) scan(p.formel); }
  for (const p of model?.parts || []) {
    for (const a of AXES) for (const s of SIDES) if (p?.[a]?.[s] !== undefined && p[a][s] !== '') scan(p[a][s]);
    if (p?.repeat) for (const k of ['count', 'from', 'to', 'step', 'gap']) if (p.repeat[k] !== undefined && p.repeat[k] !== '') scan(p.repeat[k]);
    for (const c of p?.when || []) if (c?.c) used.add(c.c);
    if (!geometry && typeof p?.material?.color === 'string') for (const m of p.material.color.matchAll(/\{([a-zA-Z0-9_-]+)/g)) used.add(m[1]);
  }
  return [...used];
}
/** Auswahlkombinationen der verwendeten Merkmale (alle oder Stichprobe: Standard + jeder Wert einzeln + Extreme) */
export function studioCombinations(model, definition, limit = 240) {
  const chars = studioCharacteristics(model, { geometry: true }).map(id => charById(definition || {}, id)).filter(Boolean);
  const domain = ch => ch.type === 'quantity' ? [...new Set([ch.min, ch.default ?? ch.min, ch.max].filter(v => Number.isFinite(Number(v))).map(Number))] : (ch.values || []).map(v => v.id);
  const base = Object.fromEntries(chars.map(ch => [ch.id, defaultOf(ch)]));
  const total = chars.reduce((n, ch) => n * Math.max(1, domain(ch).length), 1);
  const combos = [];
  if (total <= limit) {
    const rec = (i, acc) => { if (i === chars.length) { combos.push({ ...acc }); return; } for (const v of domain(chars[i])) rec(i + 1, { ...acc, [chars[i].id]: v }); };
    rec(0, {});
  } else {
    combos.push({ ...base });
    for (const ch of chars) for (const v of domain(ch)) combos.push({ ...base, [ch.id]: v });
    const firsts = Object.fromEntries(chars.map(ch => [ch.id, domain(ch)[0]])), lasts = Object.fromEntries(chars.map(ch => [ch.id, domain(ch).at(-1)]));
    combos.push(firsts, lasts);
  }
  return { combos: combos.slice(0, limit * 2), total, chars: chars.map(c => c.id) };
}
const overlap = (a, b, tol) => [0, 1, 2].every(k => Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k]) > tol);
const label = (definition, values) => Object.entries(values).map(([id, v]) => { const ch = charById(definition || {}, id); const val = ch && ch.type !== 'quantity' ? valueOf(ch, v) : null; return `${ch?.name || id}: ${val?.name || v}`; }).join(', ');
/**
 * Alle (bzw. typische) Konfigurationen rechnen. Liefert Befunde mit Beispielkonfiguration.
 * normalize: z. B. Regel-Engine (evaluate(def, v).values), damit nur zulässige Auswahlen gerechnet werden
 * @param {any} model @param {any} definition
 * @param {{ limit?: number, tolerance?: number, normalize?: (values: Record<string, any>) => Record<string, any> }} [opts]
 */
export function studioCheck(model, definition, { limit = 240, tolerance = 1, normalize = v => v } = {}) {
  const { combos, total, chars } = studioCombinations(model, definition, limit);
  const findings = new Map(), add = (key, level, message, values) => { const f = findings.get(key); if (f) f.count++; else findings.set(key, { level, message, example: values, exampleText: label(definition, values), count: 1 }); };
  const valuesOf = raw => { try { return { ...raw, ...normalize(raw) }; } catch { return raw; } };
  /** Paare sichtbarer Bauteile, die sich mehr als die Toleranz überschneiden (mitbewegte Teile zählen nicht) */
  const overlaps = s => {
    const shown = s.items.filter(x => x.visible), out = new Map();
    for (let a = 0; a < shown.length; a++) for (let b = a + 1; b < shown.length; b++) {
      const A = shown[a], B = shown[b]; if (A.id === B.id) continue;
      if (A.part.follow === B.id || B.part.follow === A.id || A.part.repeatWith === B.id || B.part.repeatWith === A.id) continue;
      if (overlap(A, B, tolerance)) out.set([A.id, B.id].sort().join('+'), [A, B]);
    }
    return out;
  };
  // Überschneidungen der Standardausführung sind oft gewollt (Hinweis); neue in anderen Ausführungen sind Warnungen
  const pairsDefault = overlaps(solveStudio(model, { definition, values: valuesOf({}) }));
  for (const raw of combos) {
    const s = solveStudio(model, { definition, values: valuesOf(raw) });
    for (const i of s.issues) add('i|' + i.message, i.level, i.message, raw);
    for (const [key, [A, B]] of overlaps(s)) if (!pairsDefault.has(key)) add('o|' + key, 'warnung', `„${A.part.name || A.id}“ und „${B.part.name || B.id}“ überschneiden sich.`, raw);
  }
  for (const [key, [A, B]] of pairsDefault) add('d|' + key, 'hinweis', `„${A.part.name || A.id}“ und „${B.part.name || B.id}“ überschneiden sich schon in der Standardausführung – gewollt?`, {});
  const list = [...findings.values()].sort((x, y) => ({ fehler: 0, warnung: 1, hinweis: 2 }[x.level] - { fehler: 0, warnung: 1, hinweis: 2 }[y.level]));
  return { checked: combos.length, total, chars, findings: list, ok: !list.some(f => f.level === 'fehler') };
}

/* ---------------------------------------------------------------------
   7. Smarte Helfer
   --------------------------------------------------------------------- */
export const ROLES = {
  seitenwand: 'Seitenwand', boden: 'Boden', deckel: 'Deckel/Dach', fachboden: 'Fachboden', rueckwand: 'Rückwand', trennwand: 'Trennwand',
  tuer: 'Tür', klappe: 'Klappe', schublade: 'Schublade', blende: 'Blende/Front', kleiderstange: 'Kleiderstange', sockel: 'Sockel', fuss: 'Fuß',
  griff: 'Griff', haken: 'Haken', platte: 'Platte', rahmen: 'Rahmen', sonstiges: 'Sonstiges',
};
/** @type {Array<[RegExp, string]>} */
const NAME_HINTS = [[/seite|wange/i, 'seitenwand'], [/fachboden|einlegeboden|tablar/i, 'fachboden'], [/boden/i, 'boden'], [/deckel|dach|abdeck/i, 'deckel'], [/r(ü|ue)ck/i, 'rueckwand'], [/trenn|mittel/i, 'trennwand'],
  [/t(ü|ue)r|fl(ü|ue)gel/i, 'tuer'], [/klappe/i, 'klappe'], [/schub|auszug|lade/i, 'schublade'], [/blende|front/i, 'blende'], [/stange|rohr/i, 'kleiderstange'], [/sockel/i, 'sockel'], [/fu(ß|ss)|gleiter/i, 'fuss'],
  [/griff|knauf|muschel/i, 'griff'], [/haken/i, 'haken'], [/rahmen|steg|profil/i, 'rahmen'], [/platte/i, 'platte']];
/**
 * Bauteilart erkennen – zuerst am Namen, sonst an der Form (dünne Achse, Lage im Gesamtmodell).
 * @param {{ name?: string, shape?: string }} part @param {{ min: number[], max: number[] }} box @param {{ min: number[], max: number[] } | null} bounds
 * @returns {{ role: string, sure: boolean }}
 */
export function recognizeRole(part, box, bounds) {
  for (const [re, role] of NAME_HINTS) if (re.test(String(part?.name || ''))) return { role, sure: true };
  const s = [0, 1, 2].map(k => box.max[k] - box.min[k]), sorted = [...s].sort((a, b) => a - b);
  const B = bounds || box, tol = k => Math.max(2, (B.max[k] - B.min[k]) * 0.03);
  if (part?.shape === 'rod' || (sorted[0] > 0 && sorted[1] < 60 && sorted[2] > 6 * sorted[1])) return { role: s[1] === sorted[2] ? 'fuss' : 'kleiderstange', sure: false };
  if (part?.shape === 'handle') return { role: 'griff', sure: false };
  const thin = s.indexOf(sorted[0]);
  if (sorted[0] > 60 || sorted[0] * 4 > sorted[1]) return { role: box.min[1] - B.min[1] < tol(1) && s[1] < 160 ? 'sockel' : 'sonstiges', sure: false };
  if (thin === 0) return { role: box.min[0] - B.min[0] < tol(0) || B.max[0] - box.max[0] < tol(0) ? 'seitenwand' : 'trennwand', sure: false };
  if (thin === 1) return { role: box.min[1] - B.min[1] < Math.max(tol(1), 200) && box.min[1] - B.min[1] < (B.max[1] - B.min[1]) * 0.15 ? 'boden' : B.max[1] - box.max[1] < tol(1) ? 'deckel' : 'fachboden', sure: false };
  return { role: box.min[2] - B.min[2] < tol(2) ? 'rueckwand' : B.max[2] - box.max[2] < tol(2) ? 'tuer' : 'platte', sure: false };
}
/** Rolle eines Bauteils (gesetzt oder erkannt) */
export function roleOf(part, solved) {
  if (part?.role && ROLES[part.role]) return part.role;
  const b = solved?.boxes?.get(part?.id); if (!b) return 'sonstiges';
  return recognizeRole(part, b, solved.bounds).role;
}

const REF = /^\s*([a-z][a-z0-9_]{0,40})\.(?:([xyz])\.)?(min|max|center)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?\s*$/;
/** Angabe als Bezug lesen: „seite_l.max + 2“ → { part, side, offset } (sonst null) */
export function parseRef(src) {
  if (typeof src !== 'string') return null;
  const m = REF.exec(src); if (!m) return null;
  return { part: m[1], axis: m[2] || '', side: m[3], offset: m[5] ? (m[4] === '-' ? -1 : 1) * Number(m[5]) : 0 };
}
export const refExpr = (part, side, offset = 0) => `${part}.${side}${Math.abs(offset) > 1e-9 ? (offset > 0 ? ' + ' : ' - ') + fmt(Math.abs(offset)) : ''}`;
export const fmt = v => String(Math.round(Number(v) * 100) / 100);
/** Lesbarer Text einer Angabe: „an Seitenwand links (rechts) + 2 mm“ */
export function describeSpec(model, axis, side, src) {
  const r = parseRef(src);
  if (r) { const p = model.parts.find(x => x.id === r.part); const ax = r.axis || axis; return `an ${p?.name || r.part} (${sideName(ax, r.side)})${r.offset ? ` ${r.offset > 0 ? '+' : '−'} ${fmt(Math.abs(r.offset))} mm` : ''}`; }
  if (typeof src === 'number' || /^-?\d+(\.\d+)?$/.test(String(src).trim())) return `${fmt(src)} mm`;
  const p = (model.params || []).find(x => x.id === String(src).trim());
  return p ? `Größe ${p.name || p.id}` : `Formel ${src}`;
}
/** Hängt die Angabe an anderen Bauteilen (Beziehung)? */
export const isRelation = src => { try { return exprRefs(src).ids.some(n => n.includes('.')); } catch { return false; } };

/**
 * Beziehungen vorschlagen: Feste Seiten, die genau an der Gegenseite eines anderen Bauteils liegen
 * (und dieses in den anderen Achsen berühren), werden zu Bezügen. So folgen sie später automatisch.
 */
export function suggestRelations(model, solved, { tol = 0.6 } = {}) {
  const out = [], boxes = solved.boxes;
  for (const p of model.parts) {
    const b = boxes.get(p.id); if (!b || p.repeat) continue;
    for (const [k, a] of AXES.entries()) {
      const spec = p[a]; if (!spec) continue;
      for (const side of ['min', 'max']) {
        // nur feste Zahlen werden zu Bezügen – Größen („breite“) und Rechnungen bleiben, wie sie sind
        if (spec[side] === undefined || spec[side] === '' || !/^\s*-?\d+(\.\d+)?\s*$/.test(String(spec[side]))) continue;
        const v = side === 'min' ? b.min[k] : b.max[k];
        let best = null;
        for (const q of model.parts) {
          if (q.id === p.id || q.repeat) continue;
          const c = boxes.get(q.id); if (!c) continue;
          // Berührung: in den anderen Achsen überlappen
          if (![0, 1, 2].filter(j => j !== k).every(j => Math.min(b.max[j], c.max[j]) - Math.max(b.min[j], c.min[j]) > -tol)) continue;
          // Bezug darf keinen Kreis erzeugen: q darf auf dieser Achse nicht (indirekt) von p abhängen
          if (dependsOn(model, q.id, p.id, a)) continue;
          // nur Berührung (Gegenseite): links an rechts, unten an oben, hinten an vorne
          const qs = side === 'min' ? 'max' : 'min', w = qs === 'min' ? c.min[k] : c.max[k];
          if (Math.abs(w - v) <= tol && (!best || Math.abs(w - v) < best.d)) best = { d: Math.abs(w - v), q, qs };
        }
        if (best) out.push({ part: p.id, axis: a, side, expr: refExpr(best.q.id, best.qs), text: `${p.name || p.id} ${sideName(a, side)} → an ${best.q.name || best.q.id} (${sideName(a, best.qs)})` });
      }
    }
  }
  return out;
}
/** Vorschläge nacheinander übernehmen – jeder wird vorher erneut auf Kreise geprüft. Liefert die Anzahl. */
export function applyRelations(model, suggestions) {
  let n = 0;
  for (const s of suggestions) {
    const p = model.parts.find(x => x.id === s.part); if (!p || !p[s.axis]) continue;
    const target = String(s.expr).split('.')[0];
    if (dependsOn(model, target, p.id, s.axis)) continue;
    const before = p[s.axis][s.side];
    p[s.axis][s.side] = s.expr; n++;
    if (dependsOn(model, target, p.id, s.axis)) { p[s.axis][s.side] = before; n--; }
  }
  return n;
}
/** Hängt Bauteil a (auf der Achse) direkt oder indirekt von Bauteil b ab? */
export function dependsOn(model, a, b, axis, seen = new Set()) {
  if (a === b) return true;
  if (seen.has(a)) return false; seen.add(a);
  const p = model.parts.find(x => x.id === a); if (!p) return false;
  const srcs = [...SIDES.map(s => p[axis]?.[s]), ...(p.repeat && p.repeat.axis === axis ? ['count', 'from', 'to', 'step', 'gap'].map(k => p.repeat[k]) : [])].filter(v => v !== undefined && v !== '');
  for (const src of srcs) {
    let ids = []; try { ids = exprRefs(src).ids; } catch { continue; }
    for (const n of ids) { const bits = n.split('.'); if (bits.length < 2) continue; const ax = bits.length === 3 ? bits[1] : axis; if (ax === axis && dependsOn(model, bits[0], b, axis, seen)) return true; if (ax !== axis && bits[0] === b) return true; }
  }
  return false;
}
/**
 * Einrastpunkte auf einer Achse: Seiten und Mitten anderer Bauteile, Nullpunkt und Größen.
 * @returns {Array<{ v: number, expr: string, text: string, part?: string }>}
 */
export function snapTargets(model, solved, partId, axis) {
  const k = AXES.indexOf(axis), out = [{ v: 0, expr: '0', text: 'Nullpunkt' }];
  for (const q of model.parts) {
    if (q.id === partId || dependsOn(model, q.id, partId, axis)) continue;
    const c = solved.boxes.get(q.id); if (!c) continue;
    out.push({ v: c.min[k], expr: refExpr(q.id, 'min'), text: `${q.name || q.id} ${sideName(axis, 'min')}`, part: q.id }, { v: c.max[k], expr: refExpr(q.id, 'max'), text: `${q.name || q.id} ${sideName(axis, 'max')}`, part: q.id }, { v: (c.min[k] + c.max[k]) / 2, expr: refExpr(q.id, 'center'), text: `${q.name || q.id} Mitte`, part: q.id });
  }
  for (const p of model.params || []) if (Number.isFinite(solved.params[p.id])) out.push({ v: solved.params[p.id], expr: p.id, text: `Größe ${p.name || p.id}` });
  return out;
}
/**
 * Ziehen an einer Seite, die von einer Größe abhängt (z. B. rechte Seitenwand bei „breite“):
 * neuen Wert der Größe so bestimmen, dass die Seite am Ziel liegt (lineare Abhängigkeit).
 * @returns {{ param: string, value: number, merkmal: string } | null}
 */
export function paramForDrag(model, { definition = null, values = {}, overrides = {} }, partId, axis, side, target) {
  const p = model.parts.find(x => x.id === partId); if (!p) return null;
  const spec = p[axis]; if (!spec) return null;
  // Größen ohne Formel; aus einem Merkmal stammende werden mit „merkmal“ gekennzeichnet (dann Testauswahl ändern)
  const free = (model.params || []).filter(x => !x.formel);
  const k = AXES.indexOf(axis);
  const at = ov => { const s = solveStudio(model, { definition, values, overrides: { ...overrides, ...ov } }); const b = s.boxes.get(partId); return b ? (side === 'min' ? b.min[k] : side === 'max' ? b.max[k] : (b.min[k] + b.max[k]) / 2) : NaN; };
  const base = solveStudio(model, { definition, values, overrides }), now = at({});
  if (!Number.isFinite(now)) return null;
  let best = null;
  for (const q of free) {
    const v0 = base.params[q.id], v1 = at({ [q.id]: v0 + 1 }), slope = v1 - now;
    if (!Number.isFinite(slope) || Math.abs(slope) < 1e-6) continue;
    const value = v0 + (target - now) / slope;
    const linked = q.merkmal && definition && charById(definition, q.merkmal) ? q.merkmal : '';
    // freie Größen zuerst, dann die stärkste Abhängigkeit
    if (!best || (!linked && best.merkmal) || (!!linked === !!best.merkmal && Math.abs(slope) > Math.abs(best.slope))) best = { param: q.id, value, slope, merkmal: linked };
  }
  return best ? { param: best.param, value: best.value, merkmal: best.merkmal } : null;
}
/** Nächste freie Kennung (seite, seite_2, …) */
export function uniqueId(model, base) {
  const clean = String(base || 'teil').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9_]+/g, '_').replace(/^[^a-z]+/, '').replace(/_+$/, '').slice(0, 34) || 'teil';
  const taken = new Set([...(model.parts || []).map(p => p.id), ...(model.params || []).map(p => p.id)]);
  if (!taken.has(clean)) return clean;
  let n = 2; while (taken.has(`${clean}_${n}`)) n++;
  return `${clean}_${n}`;
}
/** Kennung eines Bauteils überall umbenennen (Bezüge in allen Rechnungen) */
export function renamePart(model, from, to) {
  const re = new RegExp(`(^|[^a-zA-Z0-9_.])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\.)`, 'g');
  const fix = v => (typeof v === 'string' ? v.replace(re, `$1${to}`) : v);
  for (const p of model.parts) {
    if (p.id === from) p.id = to;
    for (const a of AXES) if (p[a]) for (const s of SIDES) if (p[a][s] !== undefined) p[a][s] = fix(p[a][s]);
    if (p.repeat) for (const k of ['count', 'from', 'to', 'step', 'gap']) if (p.repeat[k] !== undefined) p.repeat[k] = fix(p.repeat[k]);
    if (p.repeatWith === from) p.repeatWith = to;
    if (p.follow === from) p.follow = to;
  }
  for (const q of model.params || []) if (q.formel) q.formel = fix(q.formel);
}
/** Bauteile, die auf ein Bauteil Bezug nehmen (vor dem Löschen zeigen) */
export function dependents(model, id) {
  const out = new Set();
  for (const p of model.parts) {
    if (p.id === id) continue;
    if (p.repeatWith === id || p.follow === id) { out.add(p.id); continue; }
    const srcs = [...AXES.flatMap(a => SIDES.map(s => p[a]?.[s])), ...(p.repeat ? ['count', 'from', 'to', 'step', 'gap'].map(k => p.repeat[k]) : [])].filter(v => v !== undefined && v !== '');
    for (const src of srcs) { try { if (exprRefs(src).ids.some(n => n.split('.')[0] === id)) { out.add(p.id); break; } } catch { /* ungültig – meldet die Prüfung */ } }
  }
  return [...out];
}
/** Bezüge auf ein Bauteil durch feste Zahlen ersetzen (vor dem Löschen), damit nichts verrutscht */
export function freezeReferences(model, solved, id) {
  for (const p of model.parts) {
    if (p.id === id) continue;
    const b = solved.boxes.get(p.id); if (!b) continue;
    AXES.forEach((a, k) => {
      const spec = p[a]; if (!spec) return;
      const uses = SIDES.some(s => { try { return spec[s] !== undefined && spec[s] !== '' && exprRefs(spec[s]).ids.some(n => n.split('.')[0] === id); } catch { return false; } });
      if (uses) p[a] = { min: fmtNum(b.min[k]), size: fmtNum(b.max[k] - b.min[k]) };
    });
    if (p.repeatWith === id) delete p.repeatWith;
    if (p.follow === id) delete p.follow;
    if (p.repeat) for (const key of ['count', 'from', 'to', 'step', 'gap']) { const v = p.repeat[key]; try { if (v !== undefined && v !== '' && exprRefs(v).ids.some(n => n.split('.')[0] === id)) delete p.repeat; } catch { /* egal */ } if (!p.repeat) break; }
  }
}
const fmtNum = v => Math.round(v * 100) / 100;
/** JSON mit sortierten Schlüsseln – Vergleiche unabhängig von der Reihenfolge (die Datenbank sortiert JSONB-Schlüssel um) */
export function stableJson(v) {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => `${JSON.stringify(k)}:${stableJson(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
