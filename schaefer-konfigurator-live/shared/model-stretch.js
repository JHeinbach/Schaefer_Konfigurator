/* =====================================================================
   Dehnzonen – ein CAD-Grundprodukt wächst mit Breite, Höhe, Tiefe, Sockel …
   Inhalt
     1. Datenform model.stretch: [{ axis, merkmal, attr?, base, zone:[von,bis], label? }]
     2. Abbildung je Zone: links/unterhalb bleibt, rechts/oberhalb verschiebt sich um Δ, dazwischen wird gedehnt
     3. compileStretch: daraus Regeln für model.transforms (bestehende Laufzeit, keine neue im Konfigurator)
     4. applyStretch: erzeugte Regeln einsetzen, eigene/KI-Regeln anderer Bauteile behalten
     5. suggestStretch: Zonen aus erkannten Bauteilen vorschlagen; stretchIssues: Prüfung
   Beispiel Breite 950 → 1200 (Δ = 250): Seitenwände behalten ihre Stärke, die rechte rückt 250 mm,
   Boden/Deckel/Fachböden werden 250 mm länger, zweiflügelige Türen je 125 mm breiter.
   Maße in mm im Produktrahmen: x = Breite nach rechts, y = Höhe nach oben, z = Tiefe nach vorne.
   ===================================================================== */
import { boundsOf } from './model-roles.js';

const AXES = ['x', 'y', 'z'];
const TRANSFORM_LIMIT = 200;
const EPS = 1e-9;

/**
 * @typedef {{ axis: 'x'|'y'|'z', merkmal: string, attr?: string, base: number, zone: [number, number], label?: string }} StretchZone
 * @typedef {{ ref: string, parentRef?: string|null, kind: 'part'|'point'|'group', min: number[], max: number[], origin: number[], axes: number[][], parentAxes: number[][] }} StretchNode
 *   axes[j] / parentAxes[j]: lokale Achse j des Bauteils / seines Elternknotens als Einheitsvektor im Produktrahmen
 */

/** Anteil der Dehnung an einer Stelle v (0 = bleibt, 1 = verschiebt sich voll) */
export function stretchAlpha(zone, v) {
  const [a, b] = zone.zone;
  if (!(b > a)) return v >= a ? 1 : 0;
  return Math.min(1, Math.max(0, (v - a) / (b - a)));
}
/** Merkmalsbezug für Δ: ({breite.mm} − 950) */
export const deltaTerm = (/** @type {StretchZone} */ z) => `({${z.merkmal}${z.attr ? '.' + z.attr : ''}}-${num(z.base)})`;
/** Stelle v nach der Dehnung (für Vorschau und Tests): v + Σ Δᵢ·αᵢ(v) */
export function stretchedAt(stretch, axis, v, deltas) {
  return (stretch || []).reduce((sum, z, i) => z.axis === axis ? sum + (deltas[i] || 0) * stretchAlpha(z, v) : sum, v);
}

const num = (/** @type {number} */ v) => { const r = Number(Number(v).toPrecision(10)); return Object.is(r, -0) ? '0' : String(r); };
/** Lineare Form { zonenIndex: Faktor } → Rechnung „(Δ₀)*f₀+(Δ₁)*f₁“ */
function linear(stretch, form, constant = 0) {
  const terms = Object.entries(form).filter(([, c]) => Math.abs(c) > EPS).map(([i, c]) => `${deltaTerm(stretch[Number(i)])}*${num(c)}`);
  if (!terms.length) return null;
  return (constant ? num(constant) + '+' : '') + terms.join('+').replace(/\+-/g, '-');
}
const addForm = (/** @type {Record<string, number>} */ a, /** @type {string|number} */ i, /** @type {number} */ c) => { a[i] = (a[i] || 0) + c; return a; };

/**
 * Regeln für ein einzelnes Bauteil: Verschiebung im Produktrahmen (lineare Formen je Achse) und Skalierung je lokaler Achse.
 * @param {StretchZone[]} stretch @param {StretchNode} node
 */
function nodeEffect(stretch, node, issues) {
  /** @type {Record<string, number>[]} */
  const move = [{}, {}, {}], scale = [{}, {}, {}];
  stretch.forEach((z, i) => {
    const k = AXES.indexOf(z.axis); if (k < 0) return;
    const m = node.min[k], M = node.max[k], o = node.origin[k];
    if (node.kind === 'part' && M - m > 0.01) {
      const am = stretchAlpha(z, m), aM = stretchAlpha(z, M);
      if (Math.abs(aM - am) > EPS) {
        const j = node.axes.findIndex(a => Math.abs(a[k]) > 0.999);
        if (j >= 0) {
          const rate = (aM - am) / (M - m);
          addForm(scale[j], i, rate);
          addForm(move[k], i, am - (m - o) * rate);
          return;
        }
        issues.push({ level: 'warnung', ref: node.ref, message: `Bauteil ${node.ref} liegt schräg in der Dehnzone „${z.label || z.axis}“ und wird nur verschoben, nicht gedehnt.` });
        addForm(move[k], i, stretchAlpha(z, (m + M) / 2));
        return;
      }
      addForm(move[k], i, am);
      return;
    }
    addForm(move[k], i, stretchAlpha(z, node.kind === 'point' ? o : (m + M) / 2));
  });
  return { move, scale };
}
const sameForm = (a, b) => { const keys = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of keys) if (Math.abs((a[k] || 0) - (b[k] || 0)) > 1e-7) return false; return true; };
const emptyForm = f => Object.values(f).every(c => Math.abs(c) <= EPS);

/**
 * Dehnzonen in Bauteiltransformationen übersetzen.
 * Starr verschobene Baugruppen werden als Ganzes verschoben (weniger Regeln, z. B. Schrauben, Scharniere).
 * @param {StretchZone[]} stretch @param {StretchNode[]} nodes
 * @returns {{ transforms: Array<{ ref: string, position?: string[], scale?: string[] }>, issues: Array<{ level: string, ref?: string, message: string }> }}
 */
export function compileStretch(stretch, nodes) {
  const issues = [];
  if (!Array.isArray(stretch) || !stretch.length) return { transforms: [], issues };
  const byRef = new Map(nodes.map(n => [n.ref, n]));
  const children = new Map();
  for (const n of nodes) if (n.parentRef && byRef.has(n.parentRef)) { if (!children.has(n.parentRef)) children.set(n.parentRef, []); children.get(n.parentRef).push(n); }
  /** @type {Map<string, { move: Record<string, number>[], scale: Record<string, number>[], rigid: boolean, mixed?: boolean }>} */
  const effect = new Map();
  // Blätter zuerst, dann Gruppen von unten nach oben: starr und gleich verschoben → Gruppe übernimmt
  const depth = (/** @type {StretchNode} */ n) => { let d = 0; for (let p = n.parentRef; p && byRef.has(p); p = byRef.get(p)?.parentRef) d++; return d; };
  for (const n of [...nodes].sort((a, b) => depth(b) - depth(a))) {
    if (n.kind !== 'group') { const e = nodeEffect(stretch, n, issues); effect.set(n.ref, { ...e, rigid: e.scale.every(emptyForm) }); continue; }
    const kids = (children.get(n.ref) || []).map(c => effect.get(c.ref)).filter(Boolean);
    if (kids.length && kids.every(k => k.rigid && k.move.every((f, a) => sameForm(f, kids[0].move[a])))) effect.set(n.ref, { move: kids[0].move, scale: [{}, {}, {}], rigid: true });
    else effect.set(n.ref, { move: [{}, {}, {}], scale: [{}, {}, {}], rigid: false, mixed: true });
  }
  const transforms = [];
  // Von den Wurzeln abwärts: starre Gruppe → eine Regel für die Gruppe; gemischte Gruppe → in die Kinder absteigen
  const emit = (/** @type {StretchNode} */ n) => {
    const e = effect.get(n.ref);
    if (!e) return;
    if (n.kind === 'group' && e.mixed) { (children.get(n.ref) || []).forEach(emit); return; }
    // Verschiebung aus dem Produktrahmen in die Achsen des Elternknotens drehen
    const position = [0, 1, 2].map(j => {
      /** @type {Record<string, number>} */
      const form = {};
      for (let k = 0; k < 3; k++) for (const [i, c] of Object.entries(e.move[k])) addForm(form, i, c * (n.parentAxes[j]?.[k] ?? (j === k ? 1 : 0)));
      return form;
    });
    const rule = { ref: n.ref };
    if (position.some(f => !emptyForm(f))) rule.position = position.map(f => linear(stretch, f) ?? '0');
    if (e.scale.some(f => !emptyForm(f))) rule.scale = e.scale.map(f => linear(stretch, f, 1) ?? '1');
    if (rule.position || rule.scale) transforms.push(rule);
  };
  for (const n of nodes) if (!n.parentRef || !byRef.has(n.parentRef)) emit(n);
  if (transforms.length > TRANSFORM_LIMIT) issues.push({ level: 'fehler', message: `Die Dehnung betrifft ${transforms.length} einzelne Bauteile (höchstens ${TRANSFORM_LIMIT}). Bitte im CAD Kleinteile zu Baugruppen zusammenfassen.` });
  return { transforms, issues };
}

/**
 * Erzeugte Regeln ins Modell übernehmen. Eigene oder KI-Regeln an anderen Bauteilen bleiben;
 * hat ein Bauteil schon eine eigene Regel, gewinnt diese (mit Hinweis).
 * @param {any} model @param {StretchNode[]} nodes
 */
export function applyStretch(model, nodes) {
  const before = new Set(model.stretchRefs || []);
  const own = (model.transforms || []).filter(t => !before.has(t.ref));
  const ownRefs = new Set(own.map(t => t.ref).filter(Boolean));
  const { transforms, issues } = compileStretch(model.stretch || [], nodes);
  const kept = transforms.filter(t => { if (!ownRefs.has(t.ref)) return true; issues.push({ level: 'warnung', ref: t.ref, message: `Bauteil ${t.ref} hat schon eine eigene Transformation – die Dehnung wird dort nicht angewendet.` }); return false; });
  const next = { ...model, transforms: [...own, ...kept], stretchRefs: kept.map(t => t.ref) };
  if (!next.transforms.length) delete next.transforms;
  if (!next.stretchRefs.length) delete next.stretchRefs;
  return { model: next, issues };
}

/**
 * Zonen aus erkannten Bauteilen vorschlagen (nur Achsen mit verknüpftem Merkmal).
 * Breite: zwischen den Innenflächen der Seitenwände; Höhe: zwischen Boden und Deckel; Tiefe: vor der Rückwand.
 * @param {Array<{ role: string, min: number[], max: number[] }>} parts
 * @param {Partial<Record<'x'|'y'|'z', { merkmal: string, attr?: string, base: number }>>} links
 * @returns {StretchZone[]}
 */
export function suggestStretch(parts, links) {
  if (!parts.length) return [];
  const B = boundsOf(parts), of = (/** @type {string} */ role) => parts.filter(p => p.role === role);
  const size = k => B.max[k] - B.min[k], mid = k => (B.min[k] + B.max[k]) / 2;
  const sides = of('seitenwand'), left = sides.filter(p => p.max[0] < mid(0)), right = sides.filter(p => p.min[0] > mid(0));
  const floor = of('boden'), top = of('deckel'), back = of('rueckwand'), front = parts.filter(p => ['tuer', 'klappe', 'schublade', 'blende'].includes(p.role));
  const pick = (k, a, b, f) => b - a > size(k) * 0.2 ? [a, b] : [B.min[k] + size(k) * f, B.max[k] - size(k) * f];
  const zones = {
    x: pick(0, left.length ? Math.max(...left.map(p => p.max[0])) : B.min[0] + size(0) * 0.1, right.length ? Math.min(...right.map(p => p.min[0])) : B.max[0] - size(0) * 0.1, 0.1),
    y: pick(1, floor.length ? Math.max(...floor.map(p => p.max[1])) : B.min[1] + size(1) * 0.1, top.length ? Math.min(...top.map(p => p.min[1])) : B.max[1] - size(1) * 0.1, 0.1),
    z: pick(2, back.length ? Math.max(...back.map(p => p.max[2])) : B.min[2] + size(2) * 0.1, front.length ? Math.min(...front.map(p => p.min[2])) : B.max[2] - size(2) * 0.1, 0.1)
  };
  const label = { x: 'Breite', y: 'Höhe', z: 'Tiefe' };
  return /** @type {StretchZone[]} */ (AXES.filter(a => links[a]?.merkmal).map(a => ({ axis: a, merkmal: links[a].merkmal, ...(links[a].attr ? { attr: links[a].attr } : {}), base: Number(links[a].base), zone: zones[a].map(v => Math.round(v * 10) / 10), label: label[a] })));
}

/** Prüfung der Dehnzonen gegen die Merkmale des Produkts */
export function stretchIssues(model, definition) {
  const out = [], add = (/** @type {string} */ message) => out.push({ level: 'fehler', area: 'Grundprodukt', message, hint: 'Im Schritt „Grundprodukt“ unter „Wie wächst das Produkt?“ korrigieren.' });
  const s = model?.stretch;
  if (s === undefined) return out;
  if (!Array.isArray(s) || s.length > 12) { add('Bitte höchstens 12 Dehnzonen angeben.'); return out; }
  for (const z of s) {
    const name = z?.label || z?.axis || 'Dehnzone';
    if (!z || !AXES.includes(z.axis)) { add(`„${name}“: Achse fehlt.`); continue; }
    if (!Array.isArray(z.zone) || z.zone.length !== 2 || !z.zone.every(Number.isFinite) || !(z.zone[1] > z.zone[0])) add(`„${name}“: Bereich „von–bis“ ist ungültig.`);
    if (!Number.isFinite(Number(z.base))) add(`„${name}“: Ausgangsmaß fehlt.`);
    const ch = definition?.characteristics?.find(c => c.id === z.merkmal);
    if (!ch) { add(`„${name}“: Merkmal „${z.merkmal}“ gibt es nicht.`); continue; }
    if (ch.type === 'choice' && (ch.values || []).some(v => !Number.isFinite(Number(z.attr ? v[z.attr] ?? v.attrs?.[z.attr] : v.id)))) add(`„${name}“: Jeder Wert von „${ch.name}“ braucht ${z.attr ? `die Zahl „${z.attr}“` : 'eine Zahl als Kennung'} in mm.`);
  }
  return out;
}
