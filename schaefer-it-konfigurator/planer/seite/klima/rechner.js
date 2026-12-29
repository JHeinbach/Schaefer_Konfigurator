/* =====================================================================
   Rechner: verwaltet die Simulationen im Hintergrund (Web Worker) und behält die letzten Ergebnisse
   ---------------------------------------------------------------------
   auftrag(a, stufen)            Simulation zur Aufgabe a starten oder vorhandene wiederverwenden → Auftrag
   verlaufAuftrag(a, ausfall)    Ausfall im Zeitverlauf → Auftrag mit bilder und zeiten
   abbrechen(x)                  Rechnung beenden; schon vorhandene Zwischenstände bleiben
   useAuftrag(x)                 Komponente neu zeichnen, wenn sich am Auftrag etwas ändert
   Auftrag: { schluessel, aufgabe, status: 'laeuft' | 'fertig' | 'abbruch' | 'fehler', anteil 0–1, stufe, stand, bilder, zeiten, ende, text }
   ===================================================================== */
import { kennung } from '../../kern/luft/aufgabe.js';
import { useEffect, useReducer } from '../ui.js';

const BEHALTEN = 10;
const auftraege = new Map();
let laufend = 0;

function neu(schluessel, aufgabe, nachricht) {
  const x = { schluessel, aufgabe, status: 'laeuft', anteil: 0, stufe: '', stand: null, bilder: [], zeiten: null, ende: null, text: '', hoerer: new Set(), worker: null, beginn: performance.now(), dauer: 0 };
  const melde = () => { for (const f of [...x.hoerer]) f(x); };
  x.melde = melde;
  const nr = ++laufend;
  const worker = new Worker(new URL('../../kern/luft/arbeiter.js', import.meta.url), { type: 'module' });
  x.worker = worker;
  const schluss = status => {
    x.status = status;
    x.dauer = performance.now() - x.beginn;
    worker.terminate();
    x.worker = null;
  };
  x.schluss = schluss;
  worker.onmessage = ({ data }) => {
    if (data.nr !== nr) return;
    if (data.art === 'weg') {
      x.anteil = data.stufe === 'grob' || data.von === undefined ? data.anteil * (data.von > 1 ? 0.2 : 1) : 0.2 + 0.8 * data.anteil;
      x.stufe = data.stufe;
    } else if (data.art === 'stand') {
      x.stand = data;
      if (data.fertig) {
        x.anteil = 1;
        schluss('fertig');
      }
    } else if (data.art === 'bild') x.bilder.push(data);
    else if (data.art === 'ende') {
      x.ende = data;
      x.anteil = 1;
      schluss('fertig');
    } else if (data.art === 'fehler') {
      x.text = data.text;
      schluss('fehler');
    }
    melde();
  };
  worker.onerror = e => {
    x.text = e.message || 'Der Rechenkern ließ sich nicht starten.';
    schluss('fehler');
    melde();
  };
  worker.postMessage({ nr, ...nachricht });
  auftraege.set(schluessel, x);
  // Alte fertige Ergebnisse vergessen, die niemand mehr anzeigt
  if (auftraege.size > BEHALTEN) for (const [k, v] of auftraege) {
    if (auftraege.size <= BEHALTEN) break;
    if (!v.hoerer.size && v.status !== 'laeuft') auftraege.delete(k);
  }
  return x;
}

export function auftrag(a, stufen = ['grob', 'fein']) {
  const schluessel = kennung(a);
  const alt = auftraege.get(schluessel);
  if (alt && (alt.status === 'laeuft' || alt.status === 'fertig')) {
    auftraege.delete(schluessel);
    auftraege.set(schluessel, alt);
    return alt;
  }
  return neu(schluessel, a, { art: 'rechnen', aufgabe: a, stufen });
}
export function verlaufAuftrag(a, ausfall, dauer = 600) {
  const schluessel = `${kennung(a)}:${JSON.stringify(ausfall)}`;
  const alt = auftraege.get(schluessel);
  if (alt && (alt.status === 'laeuft' || alt.status === 'fertig')) return alt;
  return neu(schluessel, a, { art: 'verlauf', aufgabe: a, ausfall, dauer });
}
export function abbrechen(x) {
  if (!x || x.status !== 'laeuft') return;
  x.schluss('abbruch');
  if (!x.stand && !x.bilder.length) auftraege.delete(x.schluessel);
  x.melde();
}
export function useAuftrag(x) {
  const [, neuZeichnen] = useReducer(n => n + 1, 0);
  useEffect(() => {
    if (!x) return undefined;
    x.hoerer.add(neuZeichnen);
    return () => x.hoerer.delete(neuZeichnen);
  }, [x]);
  return x;
}
/** Wartet auf den ersten (grob) oder letzten Stand */
export const fertigVon = (x, { grob = false } = {}) => new Promise((ja, nein) => {
  const pruefen = () => {
    if (x.stand && (grob || x.status === 'fertig')) ja(x.stand);
    else if (x.status === 'fehler' || x.status === 'abbruch') nein(new Error(x.text || 'Abgebrochen'));
    else return false;
    x.hoerer.delete(pruefen);
    return true;
  };
  if (!pruefen()) x.hoerer.add(pruefen);
});
