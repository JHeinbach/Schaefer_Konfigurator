/* =====================================================================
   Luft: Schnittstelle der Klimasimulation für die anderen Module
   ---------------------------------------------------------------------
   schnell(p, raum, fall)      sofortige Schätzung (unter 50 ms): { dauer, racks: [{ id, name, ein, max, aus, stufe }], raum: { max, zuluft, … }, anstieg }
   ausfaelle(p, raum, fall)    je Kühler und für Stromausfall: [{ id, name, art, sekunden | null, max }]
   ergebnisVon(raumId)         letztes Ergebnis der Strömungssimulation dieser Sitzung oder null:
                               { kennung, stufe, zeit, racks, kuehler, raum, fehler, zellen, ms }  (siehe auswertung.js)
   istAktuell(p, raum, e)      passt das Ergebnis noch zur Planung (ohne Was-wäre-wenn)?
   ergebnisMerken(raumId, e), beiErgebnis(fn)   für die Oberfläche
   ===================================================================== */
import { merken } from '../merken.js';
import { aufgabe, kennung } from './aufgabe.js';
import { ausfallZeit, schnellRechnen } from './schnell.js';

export { FALL, aufgabe, fallLaden, kennung, warmgangMoeglich } from './aufgabe.js';
export { lastVerteilen } from './verteilen.js';
export { ANNAHME, EMPFOHLEN, KLASSEN, KRITISCH, REGISTER_KLIMA } from './annahmen.js';

const geplant = merken((raum, schraenke, geraete, annahmen, p) => {
  const a = aufgabe(p, raum, {});
  return { a, kennung: kennung(a), schnell: null, ausfaelle: null };
}, 3);
const planung = (p, raum) => geplant(raum, p.schraenke, p.geraete, p.annahmen, p);
const leer = fall => !fall || !Object.keys(fall).length;

export function schnell(p, raum, fall = null) {
  if (!leer(fall)) return schnellRechnen(aufgabe(p, raum, fall));
  const g = planung(p, raum);
  g.schnell ??= schnellRechnen(g.a);
  return g.schnell;
}
export function ausfaelle(p, raum, fall = null) {
  const g = leer(fall) ? planung(p, raum) : null;
  if (g?.ausfaelle) return g.ausfaelle;
  const a = g ? g.a : aufgabe(p, raum, fall);
  const l = [...a.kuehler, ...a.umluft, ...a.racks.map(q => q.rueck).filter(Boolean)].map(q => ({ id: q.id, name: q.name, ausfall: { art: 'kuehler', ids: [q.id] } }));
  if (l.length) l.push({ id: 'strom', name: 'Strom der Kühlung', ausfall: { art: 'strom' } });
  const aus = l.map(q => {
    const e = schnellRechnen({ ...a, fall: { ...a.fall, ausfall: q.ausfall } });
    return { id: q.id, name: q.name, art: q.ausfall.art, sekunden: ausfallZeit(a, q.ausfall), dauer: e.dauer, max: e.dauer ? e.raum.max : null };
  });
  if (g) g.ausfaelle = aus;
  return aus;
}

const ergebnisse = new Map();
const hoerer = new Set();
export const ergebnisVon = raumId => ergebnisse.get(raumId) || null;
export function ergebnisMerken(raumId, e) {
  ergebnisse.set(raumId, e);
  for (const f of hoerer) f(raumId, e);
}
export const beiErgebnis = f => {
  hoerer.add(f);
  return () => hoerer.delete(f);
};
export const istAktuell = (p, raum, e) => Boolean(e) && planung(p, raum).kennung === e.kennung;
