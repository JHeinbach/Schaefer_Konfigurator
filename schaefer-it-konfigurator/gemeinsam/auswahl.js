/* =====================================================================
   Auswahlregel des Konfigurators (Browser und Tests)
   ---------------------------------------------------------------------
   Ein Wert ist wählbar, wenn dabei im selben und in allen früheren Schritten nichts anderes umspringt. Spätere Schritte passen sich an:
   Wer zurückgeht und einen anderen Schranktyp wählt, wird nie von einer späteren Größe aufgehalten. Merkmale, die durch die Wahl
   wegfallen oder erst erscheinen, zählen nicht.
   Inhalt: vorgaben(merkmal, wert) → mitgesetzte Werte; widerspruch(def, ev, merkmal, wert) → null (wählbar) oder das Merkmal, das im Weg steht
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js (welche Werte in einem Schritt anwählbar sind), tests/auswahl.test.mjs.
import { evaluate } from './engine.js';

/** Merkmale nach Schritt: Nummer der Gruppe, ohne Gruppe ganz hinten */
// 999: Merkmale ohne Gruppe zählen als letzter Schritt
const schritt = (def, ch) => { const i = (def.groups || []).findIndex(g => g.id === ch.group); return i < 0 ? 999 : i; };
/** Vorgaben eines Werts („vorgaben“ in produkt.json, z. B. Türen und Sockel einer Schrankart): werden beim Wählen mitgesetzt und bleiben danach frei änderbar */
export const vorgaben = (ch, wert) => (ch?.values || []).find(v => String(v.id) === String(wert))?.vorgaben || {};
/** @param {any} def Produktdaten @param {any} ev Ergebnis von evaluate() für die jetzige Auswahl @param {any} ch Merkmal @param {any} wert */
export function widerspruch(def, ev, ch, wert) {
  if (String(wert) === String(ev.values[ch.id])) return null;
  const e = evaluate(def, { ...ev.values, ...vorgaben(ch, wert), [ch.id]: wert }, { pinned: [ch.id] }), hier = schritt(def, ch);
  if (String(e.values[ch.id]) !== String(wert) || e.bom.mainMissing) return ch;
  return def.characteristics.find(m => m.id !== ch.id && schritt(def, m) <= hier && !e.state[m.id]?.hidden && !ev.state[m.id]?.hidden && String(e.values[m.id]) !== String(ev.values[m.id])) || null;
}
