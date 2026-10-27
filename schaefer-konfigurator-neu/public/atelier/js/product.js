/* =====================================================================
   SCHÄFER Atelier – Produkt
   ---------------------------------------------------------------------
   Dünne Brücke zur Regel-Engine (/shared/engine.js). Preise, Regeln,
   Nummern und Stückliste kommen unverändert aus der Engine – das Studio
   rechnet nichts selbst.
   Inhalt
     1. Formatierung (Euro, Zahlen, Maße)
     2. createProduct(def): Auswertung (zwischengespeichert), Kapitel, Optionen
     3. Optionen: sichtbar, gesperrt, Aufpreis, Folgeänderungen (Machbarkeit)
     4. Farbfelder, große Kennzahlen
   ===================================================================== */
import * as Engine from '/shared/engine.js';
import { RAL_COLORS } from '/shared/builders-meta.js';
import { modelDimensions } from '/shared/model-dimensions.js';
import { resolveModelParams } from '/shared/builders-meta.js';

/* 1. Formatierung */
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtNum = (v, d = 0) => (v === null || v === undefined || !isFinite(v)) ? '–' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtEUR = (v, cents = false) => (v === null || v === undefined || !isFinite(v)) ? 'auf Anfrage' : Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
export const fmtDelta = v => v === null || v === undefined ? '' : Math.abs(v) < 0.005 ? 'inklusive' : `${v > 0 ? '+' : '−'} ${fmtEUR(Math.abs(v))}`;

const GROUP_VIEW = [
  [/ma(ss|ß)e|abmess|gr(ö|oe)(ss|ß)e|abteil|modell|typ|serie|baureihe|ausf(ü|ue)hrung|blech/i, 'hero'],
  [/farb|oberfl(ä|ae)che|lack/i, 'colour'],
  [/verschluss|schloss|sicherheit/i, 'detail'],
  [/t(ü|ue)r|front/i, 'front'],
  [/innen|ausstattung|einrichtung|fach|schub|zubeh(ö|oe)r/i, 'open'],
  [/unterbau|sockel|gestell|f(ü|ue)(ss|ß)e|bank/i, 'low'],
  [/ansicht|lochung/i, 'front'],
];

/* 2. Produkt */
export function createProduct(def, { priceList = {}, discount = 0 } = {}) {
  const memo = new Map();
  function ev(values = {}, pinned = []) {
    const k = JSON.stringify([values, pinned]);
    let r = memo.get(k);
    if (!r) {
      r = Engine.evaluate(def, values, { pinned, priceList, discount });
      if (memo.size > 600) memo.delete(memo.keys().next().value);
      memo.set(k, r);
    }
    return r;
  }
  const chars = def.characteristics || [];
  const charById = id => chars.find(c => c.id === id) || null;

  function visible(values) {
    const st = ev(values).state;
    return chars.filter(c => !(st[c.id] && st[c.id].hidden) && !c.internal);
  }

  /** Kapitel: Vorlagen (falls vorhanden), Gruppen der Definition, Übersicht */
  function chapters(values) {
    const vis = visible(values);
    const groups = (def.groups && def.groups.length ? def.groups : [{ id: '_alle', name: 'Ausstattung' }]);
    const out = [];
    for (const g of groups) {
      const cs = vis.filter(c => g.id === '_alle' || c.group === g.id);
      if (!cs.length) continue;
      out.push({ id: g.id, name: g.name, chars: cs, view: g.view || (GROUP_VIEW.find(([re]) => re.test(`${g.id} ${g.name}`)) || [0, 'hero'])[1] });
    }
    const rest = vis.filter(c => !groups.some(g => g.id === '_alle' || g.id === c.group));
    if (rest.length) out.push({ id: '_rest', name: 'Weitere Optionen', chars: rest, view: 'hero' });
    return out;
  }

  /* 3. Optionen eines Merkmals mit Status und Aufpreis */
  function options(ch, values) {
    const e = ev(values), st = e.state[ch.id] || {};
    const cur = e.values[ch.id];
    if (ch.type === 'quantity') return { kind: 'quantity', cur, min: st.min ?? ch.min ?? 0, max: st.max ?? ch.max ?? 99, step: ch.step || 1, unit: ch.unit || '' };
    const allowed = st.allowed ? new Set(st.allowed.map(String)) : null;
    const list = (ch.values || []).filter(v => !v.internal).map(v => {
      const id = String(v.id), selected = String(cur) === id;
      const blocked = allowed ? !allowed.has(id) : false;
      let delta = null, changes = [];
      if (!selected) {
        try { const f = Engine.feasibility(def, e.values, ch.id, v.id, { priceList, discount }); delta = f.priceDelta; changes = f.changes; if (!f.achieved) return { v, id, selected, blocked: true, delta: null, changes: [], reason: (st.reasons && st.reasons[id]) || 'nicht kombinierbar' }; }
        catch (err) { delta = null; }
      }
      return { v, id, selected, blocked: false, soft: blocked, delta, changes, reason: blocked ? ((st.reasons && st.reasons[id]) || '') : '' };
    });
    return { kind: ch.display === 'swatches' ? 'swatches' : isToggle(ch) ? 'toggle' : ch.display === 'cards' ? 'cards' : 'buttons', cur, list, locked: st.locked || '' };
  }

  function totals(values, qty = 1) { const e = ev(values); return Engine.bomTotals(e.bom, qty); }
  function numbers(values) { return ev(values).numbers; }
  function summary(values) { return Engine.summarize(def, ev(values)); }
  function dims(values) {
    try { const p = resolveModelParams(def, values, Engine.renderTemplate) || {}; return modelDimensions(def.model, p) || null; } catch (e) { return null; }
  }
  /** Kurzer Wert eines Merkmals für Dock und Übersicht */
  function shortValue(ch, values) {
    const v = ev(values).values[ch.id];
    return Engine.nameOf(ch, v);
  }
  return { def, ev, charById, visible, chapters, options, totals, numbers, summary, dims, shortValue, normalize: v => ev(v).values, defaults: () => ev({}).values };
}

/* 4. Darstellung */
const neutralWords = /^(ohne|nein|keine?|0|kein[e]?\s.*|none)$/i;
export function isToggle(ch) {
  const vs = ch.values || []; if (ch.display === 'toggle') return true;
  return vs.length === 2 && vs.some(v => neutralWords.test(String(v.id)) || neutralWords.test(String(v.name))) && ch.display !== 'cards' && ch.display !== 'swatches';
}
export const isOffValue = v => neutralWords.test(String(v.id)) || neutralWords.test(String(v.name));
export function ralHex(code) { const c = RAL_COLORS[String(code ?? '').replace(/^RAL\s*/i, '')]; return c ? c.hex : (/^#?[0-9a-f]{6}$/i.test(code) ? (code[0] === '#' ? code : '#' + code) : null); }
export function swatch(v) {
  const a = ralHex(v.korpus || v.ral || v.id), b = ralHex(v.front || v.door || v.tuer);
  if (a && b && a !== b) return { css: `linear-gradient(135deg, ${a} 0 50%, ${b} 50% 100%)`, hex: a, metallic: !!RAL_COLORS[String(v.korpus || v.id)]?.metallic };
  const hex = a || b || '#C8CBC8';
  return { css: hex, hex, metallic: !!RAL_COLORS[String(v.ral || v.id)]?.metallic };
}
/** „RAL 5010“ aus Wert-Id oder Name */
export function ralCode(v) { const m = String(v.name || '').match(/RAL\s*(\d{4})/i); return m ? m[1] : (/^\d{4}$/.test(String(v.id)) ? String(v.id) : ''); }
/** Name ohne RAL-Anhang („Enzianblau“) */
export const colourName = v => String(v.name || v.id).replace(/\s*RAL\s*\d{4}\s*/i, '').trim();
/** Große Kennzahl für Tasten: „3 Abteile“ → { big: '3', small: 'Abteile' } */
export function figure(v) {
  const name = String(v.name ?? v.id);
  const m = name.match(/^([\d.,]+(?:\s*[×x]\s*[\d.,]+)*)\s*(.*)$/);
  return m ? { big: m[1].replace(/\s*[x×]\s*/g, '×'), small: m[2] } : { big: '', small: name };
}
