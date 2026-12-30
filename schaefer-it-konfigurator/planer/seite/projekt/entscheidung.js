/* =====================================================================
   Dialog mit wenigen, klar benannten Wegen
   ---------------------------------------------------------------------
   const weg = await entscheiden({ titel, text, wege: [{ wert, titel, text, symbol, haupt? }] })   → wert oder null
   konfliktLoesen(id)   zwei Stände desselben Projekts: neu laden oder als Kopie sichern (team.js, Phase „konflikt“ und „neu“)
   ===================================================================== */
import { Dialog, html, Symbol } from '../ui.js';
import { dialog, melden } from '../zustand.js';
import { vorZeit } from '../format.js';
import * as speicher from './speicher.js';
import { phaseVon } from './team.js';

function Wege({ titel, text, wege, zu }) {
  return html`<${Dialog} titel=${titel} zu=${zu} klasse="weg-dialog">
    ${text && html`<p>${text}</p>`}
    <div class="wege">${wege.filter(Boolean).map(w => html`<button type="button" key=${w.wert} class="weg" onClick=${() => zu(w.wert)}>
      <${Symbol} name=${w.symbol} /><span><b>${w.titel}</b>${w.text && html`<span>${w.text}</span>`}</span><${Symbol} name="pfeilrechts" /></button>`)}</div></${Dialog}>`;
}
export const entscheiden = o => dialog(Wege, o);

let offen = false;
export async function konfliktLoesen(id) {
  if (offen) return;
  offen = true;
  const { phase, quelle, von, vonMir, am } = phaseVon(id);
  const wer = quelle === 'fenster' ? 'In einem anderen Fenster' : vonMir ? 'An einem anderen Gerät haben Sie' : `${von || 'Jemand'} hat`;
  try {
    const weg = await entscheiden({
      titel: 'Es gibt einen neueren Stand',
      text: quelle === 'fenster' ? 'Das Projekt wurde in einem anderen Fenster geändert.' : `${wer} das Projekt ${vorZeit(am)} gespeichert.`,
      wege: [
        { wert: 'neu', symbol: 'wolke', titel: 'Neu laden', text: phase === 'konflikt' ? 'Den neueren Stand öffnen. Ihr Stand bleibt im Verlauf in diesem Browser.' : 'Den neueren Stand öffnen.' },
        { wert: 'kopie', symbol: 'kopieren', titel: 'Als Kopie sichern', text: 'Mit Ihrem Stand als eigenem Projekt weiterarbeiten.' },
      ],
    });
    if (weg === 'neu') await speicher.neuLaden(id);
    if (weg === 'kopie') await speicher.alsKopie(id);
  } catch (e) {
    melden(e.message, { art: 'fehler' });
  } finally {
    offen = false;
  }
}
