/* Vorschau des Angebots als echte Seiten, links die Auswahl, was hinein soll. Gedruckt wird genau das, was man sieht */
import { Dialog, Knopf, Lader, Schalter, dateiName, html, useEffect, useRef, useState } from '../ui.js';
import { ansichtSetzen, ansichtVon, dialog, melden, z } from '../zustand.js';
import { bilderSammeln, bloecke, drucken, seitenText, umbrechen } from './druck.js';
import { useAngebot } from './daten.js';

const VORGABE = { bild: true, plan: true, belegung: true, technik: true, bauseits: true, bedingungen: true };
const TEILE = [['bild', 'Raumbild'], ['plan', 'Grundrisse'], ['belegung', 'Belegungspläne'], ['technik', 'Technische Daten'], ['bauseits', 'Stellt der Kunde'], ['bedingungen', 'Bedingungen']];

function Vorschau({ zu }) {
  const { p, k, mitPreis } = useAngebot();
  const [teile, setzeTeile] = useState({ ...VORGABE, ...ansichtVon('angebot').druck });
  const [preise, setzePreise] = useState(true);
  const [blaetter, setzeBlaetter] = useState(null);
  const [fehler, setzeFehler] = useState('');
  const flaeche = useRef();
  const o = { ...teile, preise: mitPreis && preise };
  const titel = o.preise ? 'Angebot' : 'Stückliste';
  useEffect(() => {
    let da = true;
    setzeFehler('');
    (async () => {
      try {
        await document.fonts?.ready;
        const bilder = await bilderSammeln(p, k, o);
        if (da) setzeBlaetter(umbrechen(bloecke(p, k, o, bilder), p, { name: titel }));
      } catch (e) { console.error(e); if (da) setzeFehler('Die Vorschau ließ sich nicht erzeugen.'); }
    })();
    return () => { da = false; };
  }, [p, k, JSON.stringify(o)]);
  useEffect(() => { if (flaeche.current && blaetter) { const hier = flaeche.current.scrollTop; flaeche.current.replaceChildren(...blaetter); flaeche.current.scrollTop = hier; } }, [blaetter]);
  const setze = (id, an) => { const neu = { ...teile, [id]: an }; setzeTeile(neu); ansichtSetzen('angebot', { druck: neu }); };
  const los = async () => {
    try { await drucken(blaetter, dateiName(`${titel}-${p.angebot.nummer ? `${p.angebot.nummer}-` : ''}${p.name}`)); } catch (e) { console.error(e); melden('Drucken hat nicht geklappt.', { art: 'fehler' }); }
  };
  return html`<${Dialog} titel=${titel} groesse="riesig" klasse="angebot-dialog" zu=${zu} onSenden=${los} fuss=${html`<span class="leise" style="flex:1;align-self:center">${blaetter ? seitenText(blaetter.length) : ''}</span><${Knopf} art="still" onKlick=${() => zu(null)}>Schließen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!blaetter}>Drucken oder als PDF sichern</${Knopf}>`}>
    <div class="angebot-vorschau"><div class="angebot-vorschau-wahl">
      ${mitPreis && html`<${Schalter} name="Mit Preisen" an=${preise} onWert=${setzePreise} />`}
      ${TEILE.map(([id, name]) => html`<${Schalter} key=${id} name=${name} an=${teile[id]} onWert=${an => setze(id, an)} />`)}
      <p class="leise">Kosten und Marge stehen in keiner Ausgabe.</p></div>
      <div class="angebot-vorschau-blaetter angebot-druck" ref=${flaeche} tabindex="0" aria-label="Seiten"></div>
      ${!blaetter && html`<div class="angebot-vorschau-lader">${fehler ? html`<p>${fehler}</p>` : html`<${Lader} text="Seiten entstehen" />`}</div>`}</div></${Dialog}>`;
}
export const druckOeffnen = () => { if (z.projekt) dialog(Vorschau); };
