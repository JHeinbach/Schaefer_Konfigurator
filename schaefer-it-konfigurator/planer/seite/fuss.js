/* Fußzeile: Kennzahlen des offenen Raums und der Stand der Prüfung. Ein Klick auf die Prüfung zeigt alle Hinweise */
import { Dialog, html, klassen, Knopf, Symbol } from './ui.js';
import { ansichtSetzen, dialog, setzen, tun, useRaum, useProjekt, useZ } from './zustand.js';
import { modulVon } from './module.js';
import { kw, kgText, mehrzahl, zahl } from './format.js';
import { raumKennzahlen } from '../kern/kennzahlen.js';
import { ampel, raumPruefen } from '../kern/pruefung.js';

const ZEICHEN = { ok: 'haken', info: 'info', warnung: 'warnung', fehler: 'fehler' };
const RANG = { fehler: 0, warnung: 1, info: 2, ok: 3 };
/** Alle Hinweise des Raums; zieht sich nach, wenn ein Vorschlag übernommen wird */
function Hinweise({ zu }) {
  const p = useProjekt(), raum = useRaum();
  if (!raum) return null;
  const l = [...raumPruefen(p, raum)].sort((a, b) => RANG[a.art] - RANG[b.art]);
  return html`<${Dialog} titel="Prüfung" zu=${zu} klasse="pruef-dialog"><ul class="pruef-liste">${l.map(x => html`<li key=${x.id} class=${x.art}><${Symbol} name=${ZEICHEN[x.art] || 'info'} />
    <div><b>${x.titel}${x.wert && html` <span>${x.wert}</span>`}</b>${x.text && html`<p>${x.text}</p>`}</div>
    <span class="pruef-knoepfe">${x.bereichOeffnen && html`<${Knopf} klein onKlick=${() => { zu(null); setzen({ modul: x.bereichOeffnen }); }}>Klima öffnen</${Knopf}>`}${x.vorschlag ? html`<${Knopf} klein onKlick=${() => tun(x.vorschlag.befehl, x.vorschlag.args)}>${x.vorschlag.titel}</${Knopf}>` : x.ziel?.art === 'schrank' && html`<${Knopf} klein onKlick=${() => { zu(null); setzen({ schrankId: x.ziel.id, modul: 'schrank' }); }}>Öffnen</${Knopf}>`}</span></li>`)}</ul></${Dialog}>`;
}
const Wert = ({ name, children, modul, art }) => html`<button type="button" class=${klassen('fuss-wert', art)} onClick=${() => setzen({ modul })}><b>${children}</b><span>${name}</span></button>`;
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
    <${Wert} name=${k.racks === 1 ? 'Schrank' : 'Schränke'} modul="schrank">${zahl(k.racks)}</${Wert}><${Wert} name="frei" modul="schrank">${k.heFrei || !k.ouFrei ? `${zahl(k.heFrei)} HE` : ''}${k.ouFrei ? `${k.heFrei ? ' + ' : ''}${zahl(k.ouFrei)} OU` : ''}</${Wert}><${Wert} name="IT-Last" modul="schrank">${kw(k.kw)} kW</${Wert}>
    <${Wert} name="Kühlung" modul="klima" art=${knapp ? 'fehler' : ''}>${k.kuehlung + k.eigenKw ? `${kw(k.kuehlung + k.eigenKw)} kW` : 'keine'}</${Wert}><${Wert} name="Gewicht der Geräte" modul="raum">${kgText(k.kg)}</${Wert}><${Wert} name="Raum" modul="raum">${zahl(k.flaeche, 1)} m²</${Wert}>
    </span><button type="button" class=${klassen('fuss-wert ampel', a.art)} onClick=${() => dialog(Hinweise)}><${Symbol} name=${ZEICHEN[a.art]} groesse=${15} /><span>${a.fehler ? mehrzahl(a.fehler, 'Fehler', 'Fehler') : a.warnungen ? mehrzahl(a.warnungen, 'Hinweis', 'Hinweise') : 'Alles in Ordnung'}</span></button><${Lade} seite="rechts" /></footer>`;
}
