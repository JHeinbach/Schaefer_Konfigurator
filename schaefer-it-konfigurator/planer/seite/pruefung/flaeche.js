/* Prüfung, Mitte: alle Hinweise nach Dringlichkeit, darüber das Ergebnis, „Alles beheben“ und der Bericht */
import { ampel } from '../../kern/pruefung.js';
import { mehrzahl } from '../format.js';
import { Knopf, Leer, Marke, Symbol, html, klassen, useEffect } from '../ui.js';
import { aktion, ansichtSetzen, dialog, menue, useZ } from '../zustand.js';
import { berichtDrucken, berichtSpeichern } from './bericht.js';
import { Beheben } from './beheben.js';
import { beheben, useLage } from './lage.js';
import { BEREICH_NAMEN, STUFEN, ZEICHEN, satz, standText, stufeVon } from './texte.js';

const GRUPPEN = ['fehler', 'warnung', 'info', 'kenntnis', 'ok'];
const TITEL = { ...STUFEN, warnung: 'Hinweise' };

/** Wählt den Hinweis; in schmalen Fenstern geht dazu die rechte Spalte auf */
function zeigen(l, e) {
  l.setze({ hinweis: e.key });
  // Erst nach dem Klick: sonst trifft derselbe Klick schon den Schleier und schließt sie wieder
  if (matchMedia('(max-width: 980px)').matches) setTimeout(() => ansichtSetzen('allgemein', { lade: 'rechts' }));
}

function Eintrag({ l, e }) {
  const { x, raum } = e;
  const stufe = stufeVon(x);
  const an = l.gewaehlt?.key === e.key;
  return html`<li class=${klassen('pruef-eintrag', stufe, an && 'an')}>
    <button type="button" class="pruef-knopf" aria-pressed=${String(an)} onClick=${() => zeigen(l, e)}>
      <${Symbol} name=${ZEICHEN[stufe]} />
      <span class="pruef-text"><span class="pruef-titel"><b>${x.titel}</b>${x.wert && html`<i>${x.wert}</i>`}${l.ganz && html`<${Marke}>${raum ? raum.name : 'Projekt'}</${Marke}>`}</span>${(x.kenntnis || x.text) && html`<span>${x.kenntnis ? x.kenntnis.grund : satz(x.text)}</span>`}</span>
    </button>
    ${stufe !== 'ok' && stufe !== 'kenntnis' && x.vorschlag && html`<${Knopf} klein onKlick=${() => beheben(e)}>${x.vorschlag.titel}</${Knopf}>`}
  </li>`;
}

function Gruppe({ l, stufe, liste }) {
  const klappt = stufe === 'ok' || stufe === 'kenntnis';
  const auf = useZ(s => s.ansicht.abschnitte?.[`pruef-${stufe}`] ?? !klappt);
  if (!liste.length) return null;
  const kopf = html`${TITEL[stufe]}<small>${liste.length}</small>`;
  return html`<section class="pruef-gruppe">
    ${klappt ? html`<h2><button type="button" aria-expanded=${String(auf)} onClick=${() => ansichtSetzen('abschnitte', { [`pruef-${stufe}`]: !auf })}>${kopf}<${Symbol} name="pfeilunten" /></button></h2>` : html`<h2>${kopf}</h2>`}
    ${auf && html`<ul>${liste.map(e => html`<${Eintrag} key=${e.key} l=${l} e=${e} />`)}</ul>`}
  </section>`;
}

export function Flaeche() {
  const l = useLage();
  useEffect(() => {
    const ab = [
      aktion({ id: 'pruef-beheben', gruppe: 'Prüfung', titel: 'Alles beheben, was geht', symbol: 'pruefung', worte: 'Fehler Hinweise lösen', tun: () => dialog(Beheben) }),
      aktion({ id: 'pruef-bericht', gruppe: 'Prüfung', titel: 'Prüfbericht drucken', symbol: 'pruefung', worte: 'PDF Protokoll', tun: () => berichtDrucken() }),
      aktion({ id: 'pruef-csv', gruppe: 'Prüfung', titel: 'Prüfbericht als CSV', symbol: 'herunterladen', worte: 'Excel Tabelle', tun: () => berichtSpeichern() }),
    ];
    return () => ab.forEach(f => f());
  }, []);
  if (!l) return html`<${Leer} symbol="raum" titel="Noch kein Raum" text="Lege zuerst einen Raum an." />`;
  const a = ampel(l.liste.map(e => e.x));
  const loesbar = !l.ansicht.bereich && l.alle.some(e => e.raum && !e.x.kenntnis && e.x.art !== 'ok' && e.x.vorschlag && !e.x.vorschlag.nurEinzeln);
  const wo = [l.ganz ? 'Ganzes Projekt' : l.raum.name, l.ansicht.bereich && BEREICH_NAMEN[l.ansicht.bereich]].filter(Boolean).join(', ');
  return html`<div class="pruef rollen">
    <div class="pruef-seite">
      <header class="pruef-kopf">
        <div><h1 class=${klassen('seite-titel', a.art)}>${l.liste.length ? standText(a) : 'Nichts zu prüfen'}</h1>
          <p>${wo}. ${mehrzahl(l.liste.length, 'Ergebnis', 'Ergebnisse')}${a.kenntnis ? `, ${a.kenntnis} zur Kenntnis genommen` : ''}.</p></div>
        <span class="reihe">
          ${loesbar && html`<${Knopf} art=${a.fehler + a.warnungen ? 'haupt' : 'neben'} onKlick=${() => dialog(Beheben)}>Alles beheben, was geht</${Knopf}>`}
          <${Knopf} symbolNach="pfeilunten" onKlick=${ev => menue(ev.currentTarget, [
            { titel: 'Drucken oder PDF', symbol: 'pruefung', tun: () => berichtDrucken() },
            { titel: 'Als CSV speichern', symbol: 'herunterladen', tun: () => berichtSpeichern() },
          ])}>Bericht</${Knopf}>
        </span>
      </header>
      ${GRUPPEN.map(stufe => html`<${Gruppe} key=${stufe} l=${l} stufe=${stufe} liste=${l.liste.filter(e => stufeVon(e.x) === stufe)} />`)}
    </div>
  </div>`;
}
