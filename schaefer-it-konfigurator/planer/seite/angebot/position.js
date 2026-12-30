/* Position ergänzen: Artikel aus allen Produkten suchen, Leistung wählen oder frei schreiben */
import { GRUPPEN, LEISTUNGEN } from '../../kern/stueckliste.js';
import { Auswahl, Dialog, Knopf, Register, TextFeld, ZahlFeld, html, klassen, useMemo, useState } from '../ui.js';
import { dialog, melden, tun } from '../zustand.js';
import { artikelListe, artikelSuchen } from './artikel.js';
import { zahl } from '../format.js';

const EINHEITEN = ['Stück', 'pauschal', 'Std.', 'Tag', 'm', 'm²', 'VE', 'Paar'];

function Artikel({ zu }) {
  const [t, setzeT] = useState('');
  const [wahl, setzeWahl] = useState(null);
  const [menge, setzeMenge] = useState(1);
  const treffer = useMemo(() => artikelSuchen(t), [t]);
  const nehmen = () => { if (!wahl) return; tun('position.neu', { name: wahl.text, sap: wahl.sap, menge, einheit: 'Stück', gruppe: wahl.gruppe }); melden(`${wahl.text} ergänzt`, { art: 'ok' }); zu(true); };
  return { senden: nehmen, aus: !wahl, inhalt: html`
    <${TextFeld} wert=${t} sofort autofokus symbol="suche" platzhalter=${`Nummer oder Name, ${zahl(artikelListe().length)} Artikel`} onWert=${v => { setzeT(v); setzeWahl(null); }} />
    <div class="angebot-treffer rollen" role="listbox" aria-label="Artikel">${treffer.map(x => html`<button type="button" role="option" key=${x.sap} aria-selected=${String(wahl?.sap === x.sap)} class=${klassen('angebot-treffer-zeile', wahl?.sap === x.sap && 'an')} onClick=${() => setzeWahl(x)} onDblClick=${nehmen}>
      <span class="zahl">${x.sap}</span><span class="kuerzen">${x.text}</span><small>${x.produkt}</small></button>`)}
      ${!treffer.length && html`<p class="leise">${t.trim() ? 'Kein Artikel gefunden.' : 'Zum Beispiel „Sensor“, „Rangierpanel“ oder „7809300“.'}</p>`}</div>
    <${ZahlFeld} name="Menge" wert=${menge} min=${1} max=${100000} onWert=${setzeMenge} />` };
}
function Frei({ zu, start = {} }) {
  const [x, setze] = useState({ name: '', menge: 1, einheit: 'pauschal', gruppe: 'leistung', preis: null, sap: '', ...start });
  const feld = patch => setze(y => ({ ...y, ...patch }));
  const senden = () => { if (!x.name.trim()) return; tun('position.neu', { ...x, name: x.name.trim(), ...(x.preis === null ? { preis: undefined } : {}) }); zu(true); };
  return { senden, aus: !x.name.trim(), inhalt: html`
    ${!start.name && html`<div class="angebot-schnell">${LEISTUNGEN.map(([name, einheit]) => html`<button type="button" key=${name} class=${klassen('angebot-chip', x.name === name && 'an')} onClick=${() => feld({ name, einheit, gruppe: 'leistung' })}>${name}</button>`)}</div>`}
    <${TextFeld} name="Bezeichnung" wert=${x.name} sofort autofokus onWert=${name => feld({ name })} />
    <div class="spalten-2"><${ZahlFeld} quer=${false} name="Menge" wert=${x.menge} min=${0} max=${100000} schritt=${1} stellen=${2} onWert=${menge => feld({ menge })} /><${Auswahl} name="Einheit" wert=${x.einheit} optionen=${EINHEITEN} onWert=${einheit => feld({ einheit })} /></div>
    <div class="spalten-2"><${ZahlFeld} quer=${false} name="Einzelpreis netto" leer platzhalter="auf Anfrage" einheit="€" stellen=${2} wert=${x.preis} min=${0} max=${1e8} onWert=${preis => feld({ preis })} /><${Auswahl} name="Abschnitt" wert=${x.gruppe} optionen=${GRUPPEN} onWert=${gruppe => feld({ gruppe })} /></div>` };
}
function Neu({ zu, reiter = 'frei' }) {
  const [r, setzeR] = useState(reiter);
  const a = Artikel({ zu });
  const f = Frei({ zu });
  const x = r === 'artikel' ? a : f;
  return html`<${Dialog} titel="Position ergänzen" zu=${zu} onSenden=${x.senden} klasse="angebot-neu" fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${x.aus}>Ergänzen</${Knopf}>`}>
    <${Register} voll wert=${r} onWert=${setzeR} reiter=${[{ id: 'frei', name: 'Leistung oder eigene' }, { id: 'artikel', name: 'SCHÄFER-Artikel' }]} />
    <div class="angebot-neu-inhalt" key=${r}>${x.inhalt}</div></${Dialog}>`;
}
export const positionNeu = reiter => dialog(Neu, { reiter });
export { EINHEITEN };
