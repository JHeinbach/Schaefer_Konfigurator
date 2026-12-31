/* =====================================================================
   Modul Zeigen: drei Wege zum Kunden
   ---------------------------------------------------------------------
   Präsentieren   Szenen ordnen und im Vollbild vorführen (szenenliste.js, vorschau.js, praesentation.js, regie.js)
   Teilen         Link für den Kunden mit Ablaufdatum, Kennwort und Kommentaren (teilen.js, kunde.js, ../../server/freigabe.js)
   Herunterladen  Bilder, Pläne und Austauschformate aus ../ausgabe/herunterladen.js; fehlt der Baustein, fehlt der Weg
   ===================================================================== */
import { html, Knopf, Leer, Spalte, Symbol, useEffect, useState } from '../ui.js';
import { setzen as zustandSetzen } from '../zustand.js';
import { mehrzahl } from '../format.js';
import { Szenenfelder, Szenenliste } from './szenenliste.js';
import { useFreigaben, useSzene, useZeigen } from './stand.js';
import { Teilen } from './teilen.js';
import { Vorschau } from './vorschau.js';

let baustein = null;
const ziel = '../ausgabe/herunterladen.js';
function useHerunterladen() {
  const [Teil, setze] = useState(null);
  useEffect(() => {
    let da = true;
    baustein ||= import(ziel).then(m => m.Herunterladen || null).catch(() => null);
    baustein.then(t => da && setze(() => t));
    return () => { da = false; };
  }, []);
  return Teil;
}

function Links() {
  const { projekt } = useSzene();
  const { weg, setzen } = useZeigen();
  const Herunterladen = useHerunterladen();
  const { liste } = useFreigaben(projekt?.id);
  const offen = (liste || []).filter(f => f.zustand === 'offen').length;
  const neu = (liste || []).reduce((n, f) => n + f.neu, 0);
  const wege = [
    ['praesentieren', 'abspielen', 'Präsentieren', 'Im Vollbild vorführen'],
    ['teilen', 'verbindung', 'Teilen', neu ? mehrzahl(neu, 'neuer Kommentar', 'neue Kommentare') : offen ? mehrzahl(offen, 'offener Link', 'offene Links') : 'Link für den Kunden', neu > 0],
    Herunterladen && ['laden', 'herunterladen', 'Herunterladen', 'Pläne, Bilder und Dateien'],
  ].filter(Boolean);
  return html`<${Spalte} titel="Zeigen">
    <div class="pz-wege" role="radiogroup" aria-label="Was möchten Sie tun?">${wege.map(([id, symbol, name, text, wichtig]) => html`<button type="button" key=${id} role="radio" aria-checked=${String(weg === id)} onClick=${() => setzen({ weg: id })}><${Symbol} name=${symbol} /><span><b>${name}</b><small class=${wichtig ? 'neu' : ''}>${text}</small></span></button>`)}</div>
    ${weg === 'praesentieren' && html`<${Szenenliste} />`}</${Spalte}>`;
}

function Flaeche() {
  const { projekt, raum, szene } = useSzene();
  const { weg } = useZeigen();
  const Herunterladen = useHerunterladen();
  if (weg === 'laden' && Herunterladen) return html`<${Herunterladen} />`;
  if (!raum) return html`<${Leer} symbol="raum" titel="Noch kein Raum"><${Knopf} art="haupt" onKlick=${() => zustandSetzen({ modul: 'raum' })}>Raum anlegen</${Knopf}></${Leer}>`;
  if (weg === 'teilen') return html`<${Teilen} projekt=${projekt} />`;
  return html`<${Vorschau} key=${raum.id} projekt=${projekt} raum=${raum} szene=${szene} />`;
}

function Rechts() {
  const { weg } = useZeigen();
  const { raum } = useSzene();
  return weg === 'praesentieren' && raum ? html`<${Szenenfelder} />` : null;
}

export default { Links, Flaeche, Rechts };
