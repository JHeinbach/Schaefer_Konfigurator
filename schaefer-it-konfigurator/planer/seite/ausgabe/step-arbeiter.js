/* =====================================================================
   Schreibt die STEP-Datei in einem eigenen Thread, damit die Oberfläche flüssig bleibt
   ---------------------------------------------------------------------
   Auftrag   { projekt, raumId, klein }
   Antworten { art: 'stand', anteil, text }  ·  { art: 'fertig', daten: ArrayBuffer }  ·  { art: 'fehler', text }
   ===================================================================== */
import { koerperLaden, stepLaden } from '../../../werkzeug/bau/koerper.js';
import { stepSchreiben, stepVorbereiten } from '../../kern/ausgabe/step.js';
import { produkteSetzen } from '../../kern/produkte.js';

const json = async adresse => {
  const r = await fetch(adresse);
  if (!r.ok) throw new Error(`${adresse}: ${r.status}`);
  return r.json();
};
const koerperDatei = name => json(`/werkzeug/bau/koerper/${name}`);
const stand = (anteil, text) => self.postMessage({ art: 'stand', anteil, text });

self.onmessage = async ({ data: { projekt, raumId, klein } }) => {
  try {
    stand(0.05, 'Bauteile werden geladen');
    const [p] = await Promise.all([json('/api/planer/produkte'), koerperLaden(koerperDatei)]);
    produkteSetzen(p.produkte || p);
    const raum = projekt.raeume.find(r => r.id === raumId);
    stand(0.3, 'Raum wird gebaut');
    const v = stepVorbereiten(projekt, raum, { klein });
    await stepLaden(v.koerper, koerperDatei);
    stand(0.55, 'Volumenkörper entstehen');
    const daten = new TextEncoder().encode(stepSchreiben(raum, v, { klein })).buffer;
    self.postMessage({ art: 'fertig', daten }, [daten]);
  } catch (e) {
    self.postMessage({ art: 'fehler', text: e.message });
  }
};
