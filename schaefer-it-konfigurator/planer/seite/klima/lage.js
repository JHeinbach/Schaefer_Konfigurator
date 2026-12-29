/* =====================================================================
   Lage: gemeinsamer Zustand des Moduls Klima für alle drei Spalten
   ---------------------------------------------------------------------
   useLage()      { projekt, raum, ansicht, setze, fall, fallSetzen, geaendert, a (Aufgabe), s (Schnellrechnung), k }
   k / kSetzen    flüchtiger Stand: { auftrag, verlauf: { auftrag, raumId, nr }, ausfall, spielt, vergleich, raumId, hinfliegen(id) }
   useT / tSetzen Zeitpunkt beim Ausfall in s; getrennt, weil er sich beim Abspielen dauernd ändert
   Der Lastfall (fall) enthält nur Abweichungen von der Planung und liegt je Raum in der Ansicht, nicht im Projekt.
   ===================================================================== */
import { aufgabe, kennung } from '../../kern/luft/aufgabe.js';
import { FALL } from '../../kern/luft/fall.js';
import { schnellRechnen } from '../../kern/luft/schnell.js';
import { merkenLetztes } from '../../kern/merken.js';
import { useEffect, useReducer } from '../ui.js';
import { useAnsicht, useProjekt, useRaum } from '../zustand.js';

export const VORGABEN = {
  darstellung: 'raum', feld: 'T', schnitte: { x: null, y: 0.55, z: null }, teilchen: true, linien: false, tueren: true, wolke: 0, schilder: true, hoehe: 0.55, faelle: {}, geladen: {}, mitVergleich: {},
};
export const k = { auftrag: null, verlauf: null, ausfall: null, spielt: false, vergleich: null, raumId: null, hinfliegen: null };
const hoerer = new Set();
export function kSetzen(patch) {
  Object.assign(k, patch);
  for (const f of [...hoerer]) f();
}
export function useK() {
  const [, neu] = useReducer(n => n + 1, 0);
  useEffect(() => {
    hoerer.add(neu);
    return () => hoerer.delete(neu);
  }, []);
  return k;
}
let zeitpunkt = 0;
const zeitHoerer = new Set();
export const tJetzt = () => zeitpunkt;
export function tSetzen(t) {
  if (t === zeitpunkt) return;
  zeitpunkt = t;
  for (const f of [...zeitHoerer]) f();
}
export function useT() {
  const [, neu] = useReducer(n => n + 1, 0);
  useEffect(() => {
    zeitHoerer.add(neu);
    return () => zeitHoerer.delete(neu);
  }, []);
  return zeitpunkt;
}

const rechnen = merkenLetztes((raum, schraenke, geraete, annahmen, fallText, projekt) => {
  const a = aufgabe(projekt, raum, JSON.parse(fallText));
  return { a, s: schnellRechnen(a), nr: kennung(a) };
});
let letztesProjekt = null;
/** merkenLetztes vergleicht alle Argumente: das Projekt nur austauschen, wenn sich die Teile geändert haben */
export function aufgabeZu(projekt, raum, fall) {
  const teile = [raum, projekt.schraenke, projekt.geraete, projekt.annahmen];
  if (!letztesProjekt || letztesProjekt.teile.some((x, i) => x !== teile[i])) letztesProjekt = { teile, projekt };
  return rechnen(...teile, JSON.stringify(fall), letztesProjekt.projekt);
}
/** Nur echte Abweichungen behalten */
export function sauber(fall) {
  return Object.fromEntries(Object.entries(fall).filter(([n, v]) => (n === 'lastJe' ? Object.keys(v || {}).length : v !== undefined && v !== FALL[n])));
}

export function useLage() {
  const projekt = useProjekt();
  const raum = useRaum();
  const [ansicht, setze] = useAnsicht('klima', VORGABEN);
  const stand = useK();
  if (!projekt || !raum) return null;
  const fall = ansicht.faelle[raum.id] || {};
  const fallSetzen = (patch, { ersetzen = false } = {}) => {
    const neu = sauber(ersetzen ? patch : { ...fall, ...patch });
    setze({ faelle: { ...ansicht.faelle, [raum.id]: neu } });
  };
  const { a, s, nr } = aufgabeZu(projekt, raum, fall);
  const verlaufZeigt = Boolean(stand.verlauf && stand.ausfall && stand.verlauf.raumId === raum.id);
  return { projekt, raum, ansicht, setze, fall, fallSetzen, geaendert: Object.keys(fall).length > 0, a, s, nr, k: stand, verlaufZeigt };
}
