/* STEP-Datei über den Arbeiter: raumStepDatei(p, raum, ctx, { klein }) → { inhalt, name, typ }. Ein Abbruch beendet den Thread sofort */
import { dateiVon } from './dateien.js';

export function raumStepDatei(p, raum, ctx, { klein = false } = {}) {
  const arbeiter = new Worker(new URL('./step-arbeiter.js', import.meta.url), { type: 'module' });
  return new Promise((ja, nein) => {
    ctx.signal.addEventListener('abort', () => nein(new DOMException('Abgebrochen', 'AbortError')), { once: true });
    arbeiter.onerror = e => {
      e.preventDefault?.();
      nein(new Error(e.message || 'Der Arbeiter ließ sich nicht starten'));
    };
    arbeiter.onmessage = ({ data }) => {
      if (data.art === 'stand') ctx.weiter(data.anteil, data.text).catch(nein);
      else if (data.art === 'fehler') nein(new Error(data.text));
      else ja({ inhalt: data.daten, name: dateiVon(p, raum, 'CAD', 'stp'), typ: 'model/step' });
    };
    arbeiter.postMessage({ projekt: p, raumId: raum.id, klein });
  }).finally(() => arbeiter.terminate());
}
