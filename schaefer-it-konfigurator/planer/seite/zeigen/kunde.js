/* Kundenansicht unter /planer/ansicht/<schlüssel>: Platzhalter, gehört zum Modul Zeigen */
import { html, Leer, render } from '../ui.js';
export function kundenansicht(el, schluessel) {
  void schluessel;
  render(html`<${Leer} symbol="zeigen" titel="Im Aufbau" />`, el);
}
