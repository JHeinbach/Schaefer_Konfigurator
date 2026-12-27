/* Fußzeile: Kennzahlen des offenen Raums, ein Klick führt ins passende Modul */
import { html, klassen, Symbol } from './ui.js';
import { setzen, useRaum, useProjekt } from './zustand.js';
import { kw, kgText, mehrzahl, zahl } from './format.js';
import { raumKennzahlen } from '../kern/kennzahlen.js';
import { ampel, raumPruefen } from '../kern/pruefung.js';

const Wert = ({ name, children, modul, art }) => html`<button type="button" class=${klassen('fuss-wert', art)} onClick=${() => setzen({ modul })}><span>${name}</span><b>${children}</b></button>`;
export function Fuss() {
  const p = useProjekt(), raum = useRaum();
  if (!raum) return html`<footer class="fuss" />`;
  const k = raumKennzahlen(p, raum), a = ampel(raumPruefen(p, raum)), knapp = k.kuehlung > 0 && k.kaeltereserve < 0;
  return html`<footer class="fuss" aria-label="Kennzahlen des Raums">
    <${Wert} name="Schränke" modul="schrank">${zahl(k.racks)}</${Wert}><${Wert} name="Frei" modul="schrank">${zahl(k.heFrei)} HE</${Wert}><${Wert} name="IT-Last" modul="strom">${kw(k.kw)} kW</${Wert}>
    <${Wert} name="Kühlung" modul="klima" art=${knapp ? 'fehler' : ''}>${k.kuehlung ? `${kw(k.kuehlung)} kW` : 'keine'}</${Wert}><${Wert} name="Je Schrank" modul="strom">${kw(k.kwJeRack)} kW</${Wert}><${Wert} name="Gewicht" modul="pruefung">${kgText(k.kg)}</${Wert}><${Wert} name="Fläche" modul="raum">${zahl(k.flaeche, 1)} m²</${Wert}>
    <span class="fuss-rest" /><button type="button" class=${klassen('fuss-wert ampel', a.art)} onClick=${() => setzen({ modul: 'pruefung' })}><${Symbol} name=${{ ok: 'haken', warnung: 'warnung', fehler: 'fehler' }[a.art]} groesse=${15} /><b>${a.fehler ? mehrzahl(a.fehler, 'Fehler', 'Fehler') : a.warnungen ? mehrzahl(a.warnungen, 'Hinweis', 'Hinweise') : 'Alles in Ordnung'}</b></button></footer>`;
}
