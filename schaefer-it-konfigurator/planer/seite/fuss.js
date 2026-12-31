/* Fußzeile: Kennzahlen des offenen Raums und der Stand der Prüfung. Ein Klick auf die Prüfung zeigt die Kurzfassung, alles Weitere steht im Bereich Prüfung */
import { Dialog, html, klassen, Knopf, Symbol } from './ui.js';
import { ansichtSetzen, dialog, setzen, useRaum, useProjekt, useZ } from './zustand.js';
import { FERTIG, modulVon } from './module.js';
import { kw, kgText, mehrzahl, zahl } from './format.js';
import { raumKennzahlen } from '../kern/kennzahlen.js';
import { ampel, raumPruefen } from '../kern/pruefung.js';
import { beheben, eintraege, nachDringlichkeit } from './pruefung/lage.js';
import { ZEICHEN, satz, standKurz, standText } from './pruefung/texte.js';

const HOECHSTENS = 5;   // mehr Zeilen liest hier niemand, der Rest steht im Bereich Prüfung
/** Kurzfassung: die dringendsten offenen Punkte des Raums; zieht sich nach, wenn ein Vorschlag übernommen wird */
function Kurzfassung({ zu }) {
  const p = useProjekt(), raum = useRaum();
  if (!raum) return null;
  const alle = eintraege(p, [raum], false), offen = alle.filter(({ x }) => !x.kenntnis && (x.art === 'fehler' || x.art === 'warnung')).sort(nachDringlichkeit);
  const rest = offen.length - HOECHSTENS, beachten = alle.filter(({ x }) => !x.kenntnis && x.art === 'info').length;
  const hin = hinweis => { zu(null); ansichtSetzen('pruefung', { umfang: 'raum', bereich: '', hinweis }); setzen({ modul: 'pruefung' }); };
  return html`<${Dialog} titel=${standText(ampel(alle.map(e => e.x)))} zu=${zu} klasse="pruef-dialog" fuss=${FERTIG.some(m => m.id === 'pruefung') && html`<${Knopf} art="haupt" onKlick=${() => hin('')}>Zur Prüfung</${Knopf}>`}>
    ${offen.length > 0 && html`<ul class="pruef-liste">${offen.slice(0, HOECHSTENS).map(e => html`<li key=${e.key} class=${e.x.art}><${Symbol} name=${ZEICHEN[e.x.art]} />
      <button type="button" onClick=${() => hin(e.key)}><b>${e.x.titel}${e.x.wert && html` <span>${e.x.wert}</span>`}</b>${e.x.text && html`<span>${satz(e.x.text)}</span>`}</button>
      ${e.x.vorschlag && html`<${Knopf} klein onKlick=${() => beheben(e)}>${e.x.vorschlag.titel}</${Knopf}>`}</li>`)}</ul>`}
    ${(rest > 0 || beachten > 0 || !offen.length) && html`<p class="leise">${[!offen.length && 'Keine Fehler und keine offenen Hinweise', rest > 0 && `${mehrzahl(rest, 'weiterer Hinweis', 'weitere Hinweise')} im Bereich Prüfung`, beachten > 0 && `${mehrzahl(beachten, 'Punkt', 'Punkte')} zu beachten`].filter(Boolean).join('. ')}.</p>`}
  </${Dialog}>`;
}
const Wert = ({ name, children, modul, art, tipp }) => html`<button type="button" class=${klassen('fuss-wert', art)} data-tipp=${tipp} onClick=${() => setzen({ modul })}><b>${children}</b><span>${name}</span></button>`;
/** Knopf für eine Spalte, nur in schmalen Fenstern zu sehen */
function Lade({ seite }) {
  const { name, offen } = useZ(s => ({ name: modulVon(s.modul)[seite], offen: s.ansicht.allgemein?.lade === seite }));
  return name && html`<${Knopf} klein klasse="lade-knopf" an=${offen} onKlick=${() => ansichtSetzen('allgemein', { lade: offen ? '' : seite })}>${name}</${Knopf}>`;
}
export function Fuss() {
  const p = useProjekt(), raum = useRaum();
  if (!raum) return html`<footer class="fuss" />`;
  const k = raumKennzahlen(p, raum), a = ampel(raumPruefen(p, raum)), knapp = k.kuehlung > 0 && k.kaeltereserve < 0;
  return html`<footer class="fuss" aria-label="Kennzahlen des Raums"><${Lade} seite="links" /><span class="fuss-werte">
    <${Wert} name=${k.racks === 1 ? 'Schrank' : 'Schränke'} modul="schrank">${zahl(k.racks)}</${Wert}><${Wert} name="frei" modul="schrank" tipp="Freie Höheneinheiten in allen Schränken. Geräte, Brandfrüherkennung und Monitoring sind abgezogen">${k.heFrei || !k.ouFrei ? `${zahl(k.heFrei)} HE` : ''}${k.ouFrei ? `${k.heFrei ? ' + ' : ''}${zahl(k.ouFrei)} OU` : ''}</${Wert}><${Wert} name="IT-Last" modul="schrank">${kw(k.kw)} kW</${Wert}>
    <${Wert} name="Kühlung" modul="klima" art=${knapp ? 'fehler' : ''}>${k.kuehlung + k.eigenKw ? `${kw(k.kuehlung + k.eigenKw)} kW` : 'keine'}</${Wert}><${Wert} name="Gewicht der Geräte" modul="raum">${kgText(k.kg)}</${Wert}><${Wert} name="Raum" modul="raum">${zahl(k.flaeche, 1)} m²</${Wert}>
    </span><button type="button" class=${klassen('fuss-wert ampel', a.art)} onClick=${() => dialog(Kurzfassung)}><${Symbol} name=${ZEICHEN[a.art]} groesse=${15} /><span>${standKurz(a)}</span></button><${Lade} seite="rechts" /></footer>`;
}
