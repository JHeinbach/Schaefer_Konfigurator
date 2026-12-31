/* Prüfung, linke Spalte: Raum oder ganzes Projekt, Bereiche mit Ampel, Grenzwerte zum Ändern */
import { ampel } from '../../kern/pruefung.js';
import { GRENZEN, geaendert, grenzenVon } from '../../kern/regeln/grenzen.js';
import { Abschnitt, Auswahl, Info, Knopf, Spalte, Symbol, Wahl, ZahlFeld, html, klassen } from '../ui.js';
import { tun } from '../zustand.js';
import { useLage } from './lage.js';
import { BEREICH_NAMEN, ZEICHEN } from './texte.js';

const UMFANG = [{ wert: 'raum', name: 'Raum' }, { wert: 'projekt', name: 'Ganzes Projekt' }];
const KLASSE = { N: 'Norm', A: 'Annahme', O: 'offen, bitte klären', K: 'Katalog' };

function Bereich({ id, name, l, liste }) {
  const a = ampel(liste.map(e => e.x));
  const offen = a.fehler + a.warnungen;
  const an = l.ansicht.bereich === id;
  return html`<button type="button" class=${klassen('pruef-bereich', a.art, an && 'an')} aria-pressed=${String(an)} onClick=${() => l.setze({ bereich: id, hinweis: '' })}>
    <${Symbol} name=${ZEICHEN[a.art]} /><span>${name}</span>${offen > 0 && html`<b>${offen}</b>`}</button>`;
}

function Grenze({ id, g, wert, raum }) {
  const setze = v => tun('pruefung.grenze', { raum: raum.id, name: id, ...(v == null ? {} : { wert: v }) }, { zusammen: id });
  const tipp = `${g.hilfe} ${KLASSE[g.klasse]}: ${g.quelle.replace(/^Annahme:? ?/, '') || 'eigener Wert von SCHÄFER IT Systems'}`;
  const name = html`${g.name}<${Info} text=${tipp} />`;
  if (g.werte) return html`<${Auswahl} quer name=${name} wert=${String(wert)} optionen=${g.werte.map(v => [String(v), String(v)])} onWert=${v => setze(Number(v))} />`;
  return html`<${ZahlFeld} name=${name} wert=${g.klasse === 'O' && !wert ? null : wert} leer platzhalter=${g.klasse === 'O' ? 'offen' : ''} einheit=${g.einheit} min=${g.min} max=${g.max} schritt=${g.schritt} stellen=${g.schritt < 1 ? 2 : 0} breite=${112} onWert=${setze} />`;
}

export function Links() {
  const l = useLage();
  if (!l) return null;
  const { raum, alle, ansicht } = l;
  const werte = grenzenVon(raum);
  const eigen = geaendert(raum);
  const grenzen = Object.entries(GRENZEN).filter(([, g]) => !ansicht.bereich || g.bereich === ansicht.bereich);
  return html`<${Spalte} seite="links" titel="Bereiche">
    <div class="pruef-umfang"><${Wahl} voll wert=${ansicht.umfang} tipp="Was geprüft wird" optionen=${UMFANG} onWert=${umfang => l.setze({ umfang, hinweis: '' })} /></div>
    <nav class="pruef-bereiche" aria-label="Bereiche der Prüfung">
      <${Bereich} id="" name="Alle Bereiche" l=${l} liste=${alle} />
      ${Object.entries(BEREICH_NAMEN).map(([id, name]) => html`<${Bereich} key=${id} id=${id} name=${name} l=${l} liste=${alle.filter(e => e.x.bereich === id)} />`)}
    </nav>
    ${!l.ganz && grenzen.length > 0 && html`<${Abschnitt} id="pruef-grenzen" titel="Grenzwerte" offen=${false} rechts=${eigen.length > 0 && html`<span class="leise">${eigen.length} geändert</span>`}>
      ${grenzen.map(([id, g]) => html`<${Grenze} key=${id} id=${id} g=${g} wert=${werte[id]} raum=${raum} />`)}
      ${eigen.length > 0 && html`<${Knopf} klein symbol="rueck" onKlick=${() => tun('pruefung.grenze.vorgaben', { raum: raum.id })}>Alle auf Vorgabe</${Knopf}>`}
    </${Abschnitt}>`}
  </${Spalte}>`;
}
