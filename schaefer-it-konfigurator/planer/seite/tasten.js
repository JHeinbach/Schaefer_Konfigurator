/* Übersicht der Tastenkürzel. Module melden ihre Kürzel über aktion({ taste }) an, dazu kommen die festen hier */
import { Dialog, html, tasteText } from './ui.js';
import { aktionen, z } from './zustand.js';
import { MODULE } from './module.js';

const FEST = [['Suchen oder Befehl', 'mod+k'], ['Rückgängig', 'mod+z'], ['Wiederholen', 'mod+shift+z'], ['Bereich wechseln', '1'], ['Diese Übersicht', '?']];
const GRUNDRISS = [['Auswählen', 'v'], ['Ausschnitt verschieben', 'h'], ['Auswahl zeigen', 'f'], ['Drehen', 'r'], ['Drehen, andere Richtung', 'shift+r'], ['Verdoppeln', 'mod+d'], ['Alles wählen', 'mod+a'], ['Löschen', 'delete'], ['Verschieben', 'arrowleft']];
export function TastenDialog({ zu }) {
  const l = [...aktionen.values()].filter(a => a.taste && (!a.wenn || a.wenn(z)));
  const teil = (titel, zeilen) => zeilen.length > 0 && html`<section><h3 class="menue-titel" style="padding-left:0">${titel}</h3>${zeilen.map(([name, t]) => html`<div class="reihe" style="min-height:30px"><span class="dehnen">${name}</span><kbd>${t === '1' ? `1 bis ${MODULE.filter(m => m.fertig).length}` : tasteText(t)}</kbd></div>`)}</section>`;
  return html`<${Dialog} titel="Tastenkürzel" zu=${zu}><div class="stapel weit">${teil('Überall', FEST)}${z.modul === 'raum' && teil('Im Grundriss', GRUNDRISS)}${[...new Set(l.map(a => a.gruppe || 'Befehle'))].map(g => teil(g, l.filter(a => (a.gruppe || 'Befehle') === g).map(a => [a.titel, a.taste])))}</div></${Dialog}>`;
}
