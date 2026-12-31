/* =====================================================================
   Baustein „Herunterladen“ für den Bereich Zeigen: Karten nach Zweck, je Datei eine Zeile
   ---------------------------------------------------------------------
   <Herunterladen />   nimmt Projekt und Raum aus dem Zustand
   Was es gibt, steht in dateien.js. Warteschlange, Fortschritt und Abbruch: lauf.js
   ===================================================================== */
import { Auswahl, Balken, html, Karte, Knopf, Leer, useMemo, useState, Wahl } from '../ui.js';
import { ansichtSetzen, ansichtVon, setzen, useProjekt, useRaum } from '../zustand.js';
import { zahl } from '../format.js';
import { ohneInternes } from '../../kern/moduldaten/angebot.js';
import { GRUPPEN } from './dateien.js';
import { abbrechen, starten, useLauf } from './lauf.js';
import './stil.js';

export const groesseText = n => (n < 1e6 ? `${zahl(Math.max(1, n / 1000))} kB` : `${zahl(n / 1e6, n < 1e7 ? 1 : 0)} MB`);

function Datei({ d, p, raum, stand, wahl, belegt }) {
  const projekt = useProjekt();
  const schluessel = `${d.id}|${d.projekt ? p.id : raum.id}`;
  const x = stand.get(schluessel);
  const laeuft = x?.stand === 'laeuft' || x?.stand === 'wartet';
  const los = () => (d.oeffnen ? d.oeffnen(p, raum) : starten(schluessel, ctx => d.machen(p, raum, ctx, wahl), projekt));
  // Nach einer Änderung am Projekt ist die gesicherte Datei veraltet
  const fertig = x?.stand === 'fertig' && x.von === projekt;
  return html`<li class="au-datei" aria-busy=${laeuft}>
    <span class="au-text"><b>${d.name}</b><small class=${x?.stand === 'fehler' ? 'fehler' : ''}>${laeuft ? x.text || (x.stand === 'wartet' ? 'Wartet' : 'Wird erzeugt') : x?.stand === 'fehler' ? x.text : d.text}</small>
      ${laeuft && html`<${Balken} wert=${x.anteil} name=${d.name} />`}</span>
    <span class="au-format">${d.format}${fertig && html`<small>${groesseText(x.groesse)}</small>`}</span>
    ${laeuft ? html`<${Knopf} art="still" symbol="zu" tipp="Abbrechen" tippLage="links" onKlick=${() => abbrechen(schluessel)} />`
      : html`<${Knopf} art="still" symbol=${d.oeffnen ? 'pfeilrechts' : fertig ? 'haken' : 'herunterladen'} tipp=${d.oeffnen ? `${d.name} einstellen` : fertig ? `${d.name} noch einmal sichern` : `${d.name} sichern`} tippLage="links" aus=${belegt && d.buehne} onKlick=${los} />`}
  </li>`;
}

function Dateien({ g, p, raum, stand, belegt }) {
  const [wahl, setzeWahl] = useState(ansichtVon('ausgabe')[g.id] || g.wahl?.optionen[0][0]);
  const waehlen = neu => {
    setzeWahl(neu);
    ansichtSetzen('ausgabe', { [g.id]: neu });
  };
  return html`<ul>${g.dateien.map(d => html`<${Datei} key=${d.id} d=${d} p=${p} raum=${raum} stand=${stand} wahl=${wahl} belegt=${belegt} />`)}</ul>
    ${g.wahl && html`<${Wahl} name=${g.wahl.name} hinweis=${g.wahl.hinweis} wert=${wahl} optionen=${g.wahl.optionen} onWert=${waehlen} />`}`;
}

export function Herunterladen() {
  const projekt = useProjekt();
  const raum = useRaum();
  const stand = useLauf();
  const p = useMemo(() => projekt && ohneInternes(projekt), [projekt]);
  if (!raum) return html`<${Leer} symbol="raum" titel="Noch kein Raum"><${Knopf} art="haupt" onKlick=${() => setzen({ modul: 'raum' })}>Raum anlegen</${Knopf}></${Leer}>`;
  const gruppen = GRUPPEN.map(g => ({ ...g, dateien: g.dateien.filter(d => !d.wenn || d.wenn(p, raum)) })).filter(g => g.dateien.length);
  // Eine laufende Ausgabe braucht die 3D-Szene: Dialoge mit Vorschau warten so lange
  const belegt = GRUPPEN.some(g => g.dateien.some(d => d.buehne && [...stand].some(([k, x]) => k.startsWith(`${d.id}|`) && ['laeuft', 'wartet'].includes(x.stand))));
  return html`<div class="seite"><div class="au-seite">
    <header><div><h1 class="seite-titel">Herunterladen</h1><p>Preise und interne Notizen stehen in keiner Datei.</p></div>
      ${p.raeume.length > 1 && html`<${Auswahl} name="Raum" quer wert=${raum.id} optionen=${p.raeume.map(r => [r.id, r.name])} onWert=${raumId => setzen({ raumId })} />`}</header>
    <div class="au-karten">${gruppen.map(g => html`<${Karte} key=${g.id} titel=${g.titel} klasse=${`au-karte ${g.id}`}><${Dateien} g=${g} p=${p} raum=${raum} stand=${stand} belegt=${belegt} /></${Karte}>`)}</div>
  </div></div>`;
}
