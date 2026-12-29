/* =====================================================================
   Stand: gemeinsamer Zustand des Moduls Schränke
   ---------------------------------------------------------------------
   flach / flachSetzen   Flüchtiges: { zug: laufendes Ziehen oder null, ziel: { schrank, he } nächster Einbauplatz oder null }
     zug  { teile, schrank | null, he, erg (ablage() aus kern/schrankplan.js), raus }
   offenerSchrank(st)    der Schrank, um den es geht: ausdrücklich geöffnet, sonst der im Raum gewählte, sonst der erste
   useSchrankAnsicht()   Darstellung, bleibt im Browser: blick 'schrank' | 'alle' | '3d', seite 'vorn' | 'hinten' | 'beide', reiter
   ===================================================================== */
import { platzVon, objektVon, schrankVon } from '../../kern/modell.js';
import { useEffect, useReducer } from '../ui.js';
import { ansichtSetzen, ansichtVon, raumJetzt, useAnsicht, useZ, z } from '../zustand.js';

export const VORGABEN = { blick: 'schrank', seite: 'vorn', reiter: 'geraete', tueren: 'auf' };
export const useSchrankAnsicht = () => useAnsicht('schrank', VORGABEN);
export const ansicht = () => ansichtVon('schrank', VORGABEN);
export const ansichtAendern = patch => ansichtSetzen('schrank', patch);

export const flach = { zug: null, ziel: null };
const hoerer = new Set();
export function flachSetzen(patch) {
  if (Object.entries(patch).every(([k, v]) => flach[k] === v)) return;
  Object.assign(flach, patch);
  for (const f of [...hoerer]) f();
}
export function useFlach() {
  const [, neu] = useReducer(n => n + 1, 0);
  useEffect(() => {
    hoerer.add(neu);
    return () => hoerer.delete(neu);
  }, []);
  return flach;
}

export function offenerSchrank(st = z) {
  const p = st.projekt;
  if (!p) return null;
  const auf = schrankVon(p, st.schrankId);
  if (auf) return auf;
  for (const e of st.auswahl) {
    const id = e.art === 'platz' ? platzVon(p, e.id)?.platz.typ : e.art === 'objekt' ? objektVon(p, e.id)?.objekt.schrank : null;
    const s = id && schrankVon(p, id);
    if (s) return s;
  }
  const raum = raumJetzt(st);
  const erster = raum?.reihen.flatMap(q => q.plaetze).map(t => schrankVon(p, t.typ)).find(Boolean);
  return erster || p.schraenke[0] || null;
}
export const useOffenerSchrank = () => useZ(st => offenerSchrank(st));
/** Der im Raum gewählte Platz mit diesem Schrank: dann lässt sich ein Einzelstück daraus machen */
export function platzDazu(st, schrankId) {
  const e = st.auswahl.find(x => x.art === 'platz');
  const t = e && platzVon(st.projekt, e.id);
  return t?.platz.typ === schrankId ? t : null;
}
