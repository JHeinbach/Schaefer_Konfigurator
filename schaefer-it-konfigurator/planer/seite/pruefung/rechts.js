/* Prüfung, rechte Spalte: der gewählte Hinweis mit Bildausschnitt, Behebung, Erklärung, Rechenweg und Quelle */
import { stelleVon } from '../../kern/regeln/lage.js';
import { datum } from '../format.js';
import { modulVon } from '../module.js';
import { Abschnitt, Knopf, Leer, Marke, Spalte, html, useMemo } from '../ui.js';
import { setzen } from '../zustand.js';
import { planBild } from './bild.js';
import { beheben, kenntnisNehmen, stelleName, useLage, wiederOeffnen, zurStelle } from './lage.js';
import { STUFEN, ZEICHEN, satz, stufeVon } from './texte.js';

function Bild({ projekt, e }) {
  const { x, raum } = e;
  const svg = useMemo(() => {
    if (!raum || (!x.ziel && !x.lage)) return '';
    const kasten = x.lage || stelleVon(projekt, raum, x.ziel);
    return kasten ? planBild(projekt, raum, kasten) : '';
  }, [projekt, raum, x]);
  return svg && html`<div class="pruef-bild" role="img" aria-label="Stelle im Grundriss" dangerouslySetInnerHTML=${{ __html: svg }} />`;
}

function Hinweis({ l, e }) {
  const { x } = e;
  const stufe = stufeVon(x);
  const stelle = stelleName(e);
  const offen = x.art !== 'ok';
  const modul = x.bereichOeffnen && modulVon(x.bereichOeffnen);
  return html`<div class="pruef-hinweis">
      <${Marke} art=${stufe === 'kenntnis' ? '' : stufe} symbol=${ZEICHEN[stufe]}>${STUFEN[stufe]}</${Marke}>
      <h2>${x.titel}</h2>
      ${x.wert && html`<p class="pruef-wert">${x.wert}</p>`}
      ${x.text && html`<p>${satz(x.text)}</p>`}
      <${Bild} projekt=${l.projekt} e=${e} />
      <div class="pruef-tun">
        ${offen && x.vorschlag && html`<${Knopf} art="haupt" onKlick=${() => beheben(e)}>${x.vorschlag.titel}</${Knopf}>`}
        ${stelle && html`<${Knopf} onKlick=${() => zurStelle(e)}>${stelle}</${Knopf}>`}
        ${modul && html`<${Knopf} onKlick=${() => setzen({ ...(e.raum ? { raumId: e.raum.id } : {}), modul: modul.id })}>${modul.name} öffnen</${Knopf}>`}
        ${offen && !x.kenntnis && html`<${Knopf} art="still" onKlick=${() => kenntnisNehmen(e)}>Zur Kenntnis nehmen</${Knopf}>`}
      </div>
      ${x.kenntnis && html`<div class="pruef-grund"><b>Begründung vom ${datum(x.kenntnis.am)}</b><p>${x.kenntnis.grund}</p>
        <span class="reihe"><${Knopf} klein onKlick=${() => kenntnisNehmen(e)}>Ändern</${Knopf}><${Knopf} klein art="still" onKlick=${() => wiederOeffnen(e)}>Wieder öffnen</${Knopf}></span></div>`}
    </div>
    <${Abschnitt} id="pruef-warum" titel="Warum das zählt"><p>${satz(x.erklaerung)}</p></${Abschnitt}>
    ${x.rechnung.length > 0 && html`<${Abschnitt} id="pruef-rechnung" titel="Rechenweg"><dl class="pruef-rechnung">${x.rechnung.map(([name, wert], i) => html`<div key=${i}><dt>${name}</dt><dd>${wert}</dd></div>`)}</dl></${Abschnitt}>`}
    <${Abschnitt} id="pruef-quelle" titel="Quelle"><p>${satz(x.quelle)}</p>
      ${x.annahmen.map(a => html`<p key=${a.nr} class="pruef-annahme"><b>Annahme</b> ${a.text} <span class="leise">Offener Punkt ${a.nr}</span></p>`)}</${Abschnitt}>`;
}

export function Rechts() {
  const l = useLage();
  if (!l) return null;
  const e = l.gewaehlt;
  return html`<${Spalte} seite="rechts" titel="Hinweis" klasse="pruef-rechts">${e ? html`<${Hinweis} key=${e.key} l=${l} e=${e} />` : html`<${Leer} symbol="haken" titel="Nichts zu melden" />`}</${Spalte}>`;
}
