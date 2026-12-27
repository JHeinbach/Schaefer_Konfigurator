/* =====================================================================
   Produktdefinitionen im Planer: Merkmale, Regeln und Artikel aller Produkte (produkte/<id>/produkt.json, ohne Preise)
   ---------------------------------------------------------------------
   Browser: /api/planer/produkte · Node (Tests, Server): produkteAusOrdner() in planer/server/produkte.js. Danach ist alles synchron.
   produkteSetzen(liste) · produkt(id) · alleProdukte() · fertig(id, werte) = alle Merkmale nach den Regeln · bewertung(id, werte) mit Stückliste
   ===================================================================== */
import { evaluate } from '../../gemeinsam/engine.js';

let produkte = new Map();
const speicher = new Map();

export function produkteSetzen(liste) {
  produkte = new Map(liste.map(p => [p.id, p]));
  speicher.clear();
}
export const produkt = id => produkte.get(id) || null;
export const alleProdukte = () => [...produkte.values()];

/** Vollständige Auswertung der Engine: { values, state, adjustments, problems, bom, numbers }. Gleiche Werte werden nur einmal gerechnet */
export function bewertung(id, werte = {}) {
  const def = produkte.get(id);
  if (!def) throw new Error(`Produkt ${id} ist nicht geladen`);
  const key = `${id}|${JSON.stringify(werte)}`;
  let e = speicher.get(key);
  if (!e) {
    if (speicher.size > 600) speicher.clear();
    const bekannt = Object.fromEntries(Object.entries(werte).filter(([k]) => def.characteristics.some(c => c.id === k)));
    e = evaluate(def, { ...def.start, ...bekannt });
    speicher.set(key, e);
  }
  return e;
}
export const fertig = (id, werte) => bewertung(id, werte).values;
/** Anzeigename eines gewählten Werts */
export function wertName(id, merkmal, wert) {
  const c = produkte.get(id)?.characteristics.find(x => x.id === merkmal);
  return c?.values?.find(v => v.id === String(wert))?.name ?? String(wert ?? '');
}
