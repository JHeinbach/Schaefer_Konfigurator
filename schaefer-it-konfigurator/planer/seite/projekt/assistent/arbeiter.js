/* =====================================================================
   Arbeiter des Assistenten: rechnet die Vorschläge in einem eigenen Thread, damit Regler und 3D-Bild flüssig bleiben
   ---------------------------------------------------------------------
   Auftrag   { nr, angaben, erst: true = zuerst nur die Empfehlung melden }
   Antworten { nr, art: 'erst' | 'fertig', ergebnis }  ·  { nr, art: 'fehler', text }      ergebnis wie vorschlaege() in kern/autoplan.js
   ===================================================================== */
import { vorschlaege } from '../../../kern/autoplan.js';
import { produkteSetzen } from '../../../kern/produkte.js';

let produkte = null;
async function produkteHolen() {
  const r = await fetch('/api/planer/produkte');
  if (!r.ok) throw new Error('Die Produktdaten fehlen.');
  const j = await r.json();
  produkteSetzen(j.produkte || j);
}

self.onmessage = async ({ data: { nr, angaben, erst } }) => {
  try {
    await (produkte ||= produkteHolen());
    if (erst) self.postMessage({ nr, art: 'erst', ergebnis: vorschlaege(null, angaben, { schnell: true }) });
    self.postMessage({ nr, art: 'fertig', ergebnis: vorschlaege(null, angaben) });
  } catch (e) {
    produkte = null;
    self.postMessage({ nr, art: 'fehler', text: e.message });
  }
};
