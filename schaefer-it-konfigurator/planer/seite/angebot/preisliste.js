/* Preisliste laden (Recht „produkte“): CSV aus SAP oder Excel lesen (csv.js), zur Kontrolle zeigen, an den Server geben */
import { datum, mehrzahl, zahl } from '../format.js';
import { Dialog, Knopf, TextFeld, dateiWaehlen, html, useState } from '../ui.js';
import { dialog, melden } from '../zustand.js';
import { api } from '../api.js';
import { preiseLaden } from './daten.js';
import { listeLesen } from './csv.js';

function Preisliste({ zu, liste }) {
  const [x, setze] = useState(null);
  const [laedt, setzeLaedt] = useState(false);
  const [fehler, setzeFehler] = useState('');
  const waehlen = async () => {
    const datei = await dateiWaehlen('.csv,.txt,text/csv');
    if (!datei) return;
    setzeFehler('');
    const bytes = await datei.arrayBuffer();
    // Excel speichert CSV auf Windows oft noch nicht in UTF-8
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); }
    try { setze({ ...listeLesen(text), name: datei.name.replace(/\.\w+$/, ''), stand: new Date(datei.lastModified).toISOString().slice(0, 10) }); } catch (e) { setze(null); setzeFehler(e.message); }
  };
  const tun = async (f, text) => {
    setzeLaedt(true);
    setzeFehler('');
    try { await f(); await preiseLaden(); melden(text, { art: 'ok' }); zu(true); } catch (e) { setzeFehler([e.message, e.hinweis].filter(Boolean).join(' ')); } finally { setzeLaedt(false); }
  };
  const senden = () => x && tun(() => api('/planer/preise', { methode: 'PUT', daten: { name: x.name, stand: x.stand, preise: x.preise } }), `${mehrzahl(x.preise.length, 'Preis', 'Preise')} geladen`);
  return html`<${Dialog} titel="Preisliste" zu=${zu} onSenden=${senden} fuss=${html`${liste && !x && html`<${Knopf} art="still" gefahr laedt=${laedt} onKlick=${() => tun(() => api('/planer/preise', { methode: 'DELETE' }), 'Preisliste entfernt')}>Entfernen</${Knopf}>`}<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!x} laedt=${laedt && !!x}>Übernehmen</${Knopf}>`}>
    <div class="stapel">
      <p>${liste ? `Geladen ist „${liste.name}“ vom ${datum(liste.stand)} mit ${zahl(liste.anzahl)} Artikeln.` : 'Noch ist keine Preisliste geladen.'}</p>
      <p class="leise">Eine CSV-Datei mit den Spalten Artikelnummer, Preis und auf Wunsch Kosten. Sie gilt für alle Projekte und ersetzt die bisherige Liste.</p>
      <div><${Knopf} symbol="hochladen" onKlick=${waehlen}>Datei wählen</${Knopf}></div>
      ${x && html`<div class="angebot-gelesen"><${TextFeld} name="Name der Liste" wert=${x.name} sofort max=${120} onWert=${name => setze({ ...x, name })} />
        <p>${mehrzahl(x.preise.length, 'Artikel', 'Artikel')} erkannt${x.kosten ? `, ${zahl(x.kosten)} davon mit Kosten` : ''}.${x.fehler.length ? ` ${mehrzahl(x.fehler.length, 'Zeile', 'Zeilen')} ohne brauchbaren Preis: ${x.fehler.slice(0, 5).join(', ')}${x.fehler.length > 5 ? ' …' : ''}` : ''}</p>
        <table class="tabelle"><thead><tr><th>Artikel</th><th class="r">Preis</th><th class="r">Kosten</th></tr></thead><tbody>${x.preise.slice(0, 4).map(q => html`<tr key=${q.sap}><td class="zahl">${q.sap}</td><td class="r">${q.preis === undefined ? '–' : `${zahl(q.preis, 2)} €`}</td><td class="r">${q.kosten === undefined ? '–' : `${zahl(q.kosten, 2)} €`}</td></tr>`)}</tbody></table></div>`}
      ${fehler && html`<p class="angebot-fehler" role="alert">${fehler}</p>`}</div></${Dialog}>`;
}
export const preislisteOeffnen = liste => dialog(Preisliste, { liste });
