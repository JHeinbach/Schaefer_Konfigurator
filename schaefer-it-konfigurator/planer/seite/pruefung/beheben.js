/* „Alles beheben, was geht“: Vorschau der Schritte, jeder lässt sich abwählen. Übernommen wird alles als ein Schritt (ein Mal Rückgängig) */
import { allesBeheben } from '../../kern/pruefung.js';
import { mehrzahl } from '../format.js';
import { Dialog, Knopf, Lader, Symbol, html, klassen, useEffect, useState } from '../ui.js';
import { ansichtVon, melden, projektErsetzen, useProjekt, useRaum } from '../zustand.js';
import { ZEICHEN, standText } from './texte.js';

export function Beheben({ zu, nurRaum = false }) {
  const projekt = useProjekt();
  const raum = useRaum();
  const ganz = !nurRaum && ansichtVon('pruefung').umfang === 'projekt';
  const [ohne, setzeOhne] = useState(() => new Set());
  const [e, setzeE] = useState(null);
  const [schritte, setzeSchritte] = useState([]);   // alle je gezeigten Schritte, auch abgewählte
  useEffect(() => {
    let weg = false;
    const t = setTimeout(() => {
      const neu = allesBeheben(projekt, ganz ? projekt.raeume.map(r => r.id) : [raum.id], ohne);
      if (weg) return;
      setzeE(neu);
      setzeSchritte(alt => [...alt.filter(s => ohne.has(s.schluessel) || neu.schritte.some(q => q.schluessel === s.schluessel)), ...neu.schritte.filter(s => !alt.some(q => q.schluessel === s.schluessel))]);
    }, 30);
    return () => { weg = true; clearTimeout(t); };
  }, [projekt, ohne]);
  const schalten = k => {
    const neu = new Set(ohne);
    if (!neu.delete(k)) neu.add(k);
    setzeE(null);
    setzeOhne(neu);
  };
  const nehmen = () => {
    if (!e?.schritte.length) return;
    projektErsetzen({ ...e.projekt, geaendert: new Date().toISOString() }, 'Hinweise behoben');
    zu(true);
    melden(`${mehrzahl(e.schritte.length, 'Schritt', 'Schritte')} übernommen. ${standText(e.nachher)}.`, { art: 'ok' });
  };
  const fuss = html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!e?.schritte.length}>${e ? mehrzahl(e.schritte.length, 'Schritt', 'Schritte') : 'Schritte'} übernehmen</${Knopf}>`;
  if (!e && !schritte.length) return html`<${Dialog} titel="Alles beheben, was geht" zu=${zu}><${Lader} text="Rechnet die Schritte durch" /></${Dialog}>`;
  if (e && !schritte.length) {
    return html`<${Dialog} titel="Alles beheben, was geht" zu=${zu} fuss=${html`<${Knopf} art="haupt" onKlick=${() => zu(null)}>Schließen</${Knopf}>`}>
      <p>Hier hilft kein Vorschlag von allein. Bitte die Hinweise einzeln ansehen.</p></${Dialog}>`;
  }
  const name = id => projekt.raeume.find(r => r.id === id)?.name;
  return html`<${Dialog} titel="Alles beheben, was geht" zu=${zu} onSenden=${nehmen} fuss=${fuss}>
    <div class="pruef-vorschau">
      ${e ? html`<p class="pruef-vergleich"><span class=${e.vorher.art}>${standText(e.vorher)}</span><${Symbol} name="pfeilrechts" /><b class=${e.nachher.art}>${standText(e.nachher)}</b></p>` : html`<p class="pruef-vergleich leise">Rechnet neu</p>`}
      <ul>${schritte.map(s => html`<li key=${s.schluessel}><label class=${klassen('pruef-schritt', s.hinweis.art)}>
        <input type="checkbox" checked=${!ohne.has(s.schluessel)} onChange=${() => schalten(s.schluessel)} />
        <span><b>${s.titel}</b><span>${s.hinweis.titel}${ganz ? `, ${name(s.raum)}` : ''}</span></span><${Symbol} name=${ZEICHEN[s.hinweis.art]} /></label></li>`)}</ul>
      ${e?.offen.length > 0 && html`<p class="leise">Bleibt offen: ${[...new Set(e.offen.map(x => x.titel))].join(', ')}.</p>`}
    </div></${Dialog}>`;
}
