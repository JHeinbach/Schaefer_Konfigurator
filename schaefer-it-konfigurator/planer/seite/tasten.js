/* Übersicht der Tastenkürzel. Module melden ihre Kürzel über aktion({ taste }) an, dazu kommen die festen hier */
import { Dialog, html, tasteText } from './ui.js';
import { aktionen, z } from './zustand.js';

const FEST = [['Suchen oder Befehl', 'mod+k'], ['Rückgängig', 'mod+z'], ['Wiederholen', 'mod+shift+z'], ['Modul wechseln', '1'], ['Diese Übersicht', '?']];
export function TastenDialog({ zu }) {
  const l = [...aktionen.values()].filter(a => a.taste && (!a.wenn || a.wenn(z)));
  const teil = (titel, zeilen) => zeilen.length > 0 && html`<section><h3 class="menue-titel" style="padding-left:0">${titel}</h3>${zeilen.map(([name, t]) => html`<div class="reihe" style="min-height:30px"><span class="dehnen">${name}</span><kbd>${t === '1' ? '1 bis 8' : tasteText(t)}</kbd></div>`)}</section>`;
  return html`<${Dialog} titel="Tastenkürzel" zu=${zu}><div class="stapel weit">${teil('Überall', FEST)}${[...new Set(l.map(a => a.gruppe || 'Befehle'))].map(g => teil(g, l.filter(a => (a.gruppe || 'Befehle') === g).map(a => [a.titel, a.taste])))}</div></${Dialog}>`;
}
