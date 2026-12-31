/* =====================================================================
   Ablauf der Ausgaben: eine Datei nach der anderen, mit Fortschritt und Abbruch
   ---------------------------------------------------------------------
   starten(schluessel, machen, stand)   in die Warteschlange stellen; machen(ctx) → { inhalt, name, typ } oder null. stand: Projektstand, zu dem die Datei gehört
     ctx.weiter(anteil 0–1, text)   Fortschritt melden; wirft, wenn abgebrochen wurde
     ctx.signal                     AbortSignal, z. B. um einen Worker zu beenden
   abbrechen(schluessel)         laufende oder wartende Ausgabe beenden
   useLauf()                     Map Schlüssel → { stand: 'wartet' | 'laeuft' | 'fertig' | 'fehler', anteil, text, groesse, von }
   Es läuft immer nur eine Ausgabe: Die 3D-Szene gibt es nur einmal.
   ===================================================================== */
import { useEffect, useReducer } from '../ui.js';
import { herunterladen } from '../ui.js';
import { melden } from '../zustand.js';

const staende = new Map();
const hoerer = new Set();
const schlange = [];
let laufend = null;

const sagen = () => { for (const f of [...hoerer]) f(); };
const setze = (schluessel, patch) => { staende.set(schluessel, { ...staende.get(schluessel), ...patch }); sagen(); };
export const abgebrochen = e => e?.name === 'AbortError';
const abbruch = () => new DOMException('Abgebrochen', 'AbortError');
/** Der Oberfläche Zeit zum Zeichnen geben */
export const luftholen = () => new Promise(ja => { setTimeout(ja, 0); });

async function abarbeiten() {
  if (laufend || !schlange.length) return;
  const x = schlange.shift();
  laufend = x;
  setze(x.schluessel, { stand: 'laeuft', anteil: 0, text: '' });
  const ctx = {
    signal: x.steuer.signal,
    async weiter(anteil, text) {
      if (x.steuer.signal.aborted) throw abbruch();
      setze(x.schluessel, { anteil: Math.min(1, Math.max(0, anteil)), ...(text === undefined ? {} : { text }) });
      await luftholen();
      if (x.steuer.signal.aborted) throw abbruch();
    },
  };
  try {
    await luftholen();
    const aus = await x.machen(ctx);
    if (x.steuer.signal.aborted) throw abbruch();
    if (aus) {
      const blob = aus.inhalt instanceof Blob ? aus.inhalt : new Blob([aus.inhalt], { type: aus.typ || 'application/octet-stream' });
      herunterladen(blob, aus.name);
      setze(x.schluessel, { stand: 'fertig', anteil: 1, text: '', groesse: blob.size });
    } else staende.delete(x.schluessel);
    x.fertig(aus);
  } catch (e) {
    if (abgebrochen(e)) staende.delete(x.schluessel);
    else {
      console.error(e);
      setze(x.schluessel, { stand: 'fehler', text: e.deutsch || 'Das hat nicht geklappt. Bitte noch einmal versuchen.' });
      melden(e.deutsch || 'Die Datei ließ sich nicht erzeugen.', { art: 'fehler' });
    }
    x.fertig(null);
  } finally {
    laufend = null;
    sagen();
    abarbeiten();
  }
}

export function starten(schluessel, machen, stand) {
  const da = staende.get(schluessel)?.stand;
  if (da === 'laeuft' || da === 'wartet') return Promise.resolve(null);
  return new Promise(fertig => {
    schlange.push({ schluessel, machen, fertig, steuer: new AbortController() });
    setze(schluessel, { stand: 'wartet', anteil: 0, text: '', von: stand });
    abarbeiten();
  });
}
export function abbrechen(schluessel) {
  if (laufend?.schluessel === schluessel) {
    laufend.steuer.abort();
    setze(schluessel, { text: 'Wird beendet' });
    return;
  }
  const i = schlange.findIndex(x => x.schluessel === schluessel);
  if (i < 0) return;
  const [x] = schlange.splice(i, 1);
  staende.delete(schluessel);
  x.fertig(null);
  sagen();
}
export function useLauf() {
  const [, neu] = useReducer(n => n + 1, 0);
  useEffect(() => { hoerer.add(neu); return () => hoerer.delete(neu); }, []);
  return staende;
}
/** Fehler mit einem Satz, den der Nutzer versteht */
export const fehler = text => Object.assign(new Error(text), { deutsch: text });
