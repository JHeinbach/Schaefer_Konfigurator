/* =====================================================================
   Merkmale eines Produkts als Formular, geprüft über die Regeln der Produktdefinition
   ---------------------------------------------------------------------
   <Merkmale produkt="mini-dc" werte=${…} onWerte=${patch => …} ausser=${['breite']} id="schrank" />
   Was mit der übrigen Auswahl nicht geht, ist gesperrt und sagt warum. Zieht ein Wert andere mit, kommen alle Änderungen zusammen in onWerte
   und die Oberfläche nennt sie. Bestückung und Geräte gehören ins Modul Schränke und fehlen hier.
   ===================================================================== */
import { evaluate } from '../../../gemeinsam/engine.js';
import { bewertung, produkt as produktVon, wertName } from '../../kern/produkte.js';
import { Abschnitt, Auswahl, html, Wahl, ZahlFeld } from '../ui.js';
import { melden } from '../zustand.js';

const OHNE = new Set(['bestueckung', 'verkabelung', 'ansicht', 'luft']);

/** Neue Werte nach einer Wahl: { patch, mit: [Klartext der mitgezogenen Merkmale] } */
export function waehleMerkmal(id, werte, merkmal, wert) {
  const def = produktVon(id);
  const vorher = bewertung(id, werte).values;
  const c = def.characteristics.find(x => x.id === merkmal);
  const vorgaben = c.values?.find(v => v.id === String(wert))?.vorgaben || {};
  const bekannt = Object.fromEntries(Object.entries(werte || {}).filter(([k]) => def.characteristics.some(x => x.id === k)));
  const neu = evaluate(def, { ...def.start, ...bekannt, ...vorgaben, [merkmal]: wert }, { pinned: [merkmal] }).values;
  const patch = Object.fromEntries(Object.entries(neu).filter(([k, v]) => String(v) !== String(vorher[k]) || k === merkmal));
  const mit = Object.keys(patch).filter(k => k !== merkmal && !(k in vorgaben)).map(k => {
    const m = def.characteristics.find(x => x.id === k);
    return m?.values && !OHNE.has(k) ? `${m.name}: ${wertName(id, k, neu[k])}` : null;
  }).filter(Boolean);
  return { patch, mit };
}

function Merkmal({ id, c, wert, st, onWert }) {
  if (c.type === 'quantity') {
    const max = Math.min(c.max ?? 999, st.max ?? 999);
    return html`<${ZahlFeld} name=${c.name} wert=${Number(wert) || 0} min=${Math.max(c.min ?? 0, st.min ?? 0)} max=${max} schritt=${c.step || 1} einheit=${c.unit || ''} onWert=${onWert} tipp=${c.hinweis || c.hint} />`;
  }
  const erlaubt = v => !st.allowed || st.allowed.includes(v.id);
  const gesperrt = c.values.filter(v => !erlaubt(v));
  const grund = gesperrt.map(v => (st.reasons?.[v.id] ? `${v.name}: ${st.reasons[v.id]}` : '')).filter(Boolean).slice(0, 3).join(' ');
  const optionen = c.values.map(v => ({ wert: v.id, name: v.zusatz && v.zusatz.length < 26 ? `${v.name}, ${v.zusatz}` : v.name, aus: !erlaubt(v) }));
  if (c.values.length === 1) return null;
  const kurz = c.values.length <= 3 && c.values.reduce((a, v) => a + v.name.length, 0) <= 24;
  return kurz
    ? html`<${Wahl} name=${c.name} wert=${String(wert)} optionen=${c.values.map(v => ({ wert: v.id, name: v.name, aus: !erlaubt(v), tipp: st.reasons?.[v.id] || v.zusatz }))} onWert=${onWert} tipp=${grund || undefined} />`
    : html`<${Auswahl} name=${c.name} wert=${String(wert)} optionen=${optionen} onWert=${onWert} tipp=${grund || undefined} />`;
}
export function Merkmale({ produkt: id, werte, onWerte, ausser = [], id: merk = id, offen = 1 }) {
  const def = produktVon(id);
  if (!def) return null;
  const { values, state } = bewertung(id, werte);
  const weg = new Set([...OHNE, ...ausser]);
  const setze = c => wert => {
    const { patch, mit } = waehleMerkmal(id, werte, c.id, wert);
    onWerte(patch);
    if (mit.length) melden(`Dazu geändert: ${mit.slice(0, 3).join(', ')}${mit.length > 3 ? ' und mehr' : ''}.`);
  };
  return def.groups.map((g, i) => {
    const l = def.characteristics.filter(c => c.group === g.id && !weg.has(c.id) && c.type !== 'text' && !state[c.id]?.hidden && (c.type === 'quantity' || c.values?.length > 1));
    return l.length ? html`<${Abschnitt} key=${g.id} id=${`plan-m-${merk}-${g.id}`} titel=${g.name} offen=${i < offen}>${l.map(c => html`<${Merkmal} key=${c.id} id=${id} c=${c} wert=${values[c.id]} st=${state[c.id] || {}} onWert=${setze(c)} />`)}</${Abschnitt}>` : null;
  });
}
