/* Anfrage an den Vertrieb: Kontakt eintragen, der ganze Entwurf geht über den vorhandenen Anfrageweg (POST /api/anfrage, Inhalt: anfragedaten.js).
   Hinaus gehen nur die Angaben aus dem Dialog, die Planung und Bilder der Räume; nie Preise oder Kosten */
import { mehrzahl, zahl } from '../format.js';
import { Dialog, Knopf, TextFeld, html, useMemo, useRef, useState } from '../ui.js';
import { dialog, melden, z } from '../zustand.js';
import { api } from '../api.js';
import { anfrageDaten, artikelText } from './anfragedaten.js';
import { alsDatenUrl, raumFoto } from './bilder.js';
import { useAngebot } from './daten.js';

const DATENSCHUTZ = 'https://www.schaefer-werke.de/de/datenschutz/';

function Anfrage({ zu }) {
  const { p, k } = useAngebot();
  const { positionen, dazu, ohne } = useMemo(() => anfrageDaten(p, k), [p, k]);
  const [f, setze] = useState({ name: z.konto?.name || '', email: z.konto?.email || '', unternehmen: p.kunde, telefon: '', plz: '', ort: p.ort, nachricht: '' });
  const [ja, setzeJa] = useState(false);
  const [laedt, setzeLaedt] = useState(false);
  const [fehler, setzeFehler] = useState(null);
  const [fertig, setzeFertig] = useState(null);
  const kennung = useRef('');
  const feld = patch => { kennung.current = ''; setze(x => ({ ...x, ...patch })); };
  const bereit = f.name.trim() && /^\S+@\S+\.\S+$/.test(f.email.trim()) && ja && positionen.length > 0;
  const senden = async () => {
    if (!bereit || laedt) return;
    setzeLaedt(true);
    setzeFehler(null);
    kennung.current ||= crypto.randomUUID();
    try {
      const mitBild = [];
      for (const [i, x] of positionen.entries()) {
        const { raum, ...daten } = x;
        // Vier Raumbilder reichen; größere Anfragen nimmt der Server nicht an
        if (raum && i < 4) try { const bild = await alsDatenUrl(await raumFoto(p, raum, { breite: 1200, hoehe: 750, guete: 0.78 })); if (bild.length < 390000) daten.bild = bild; } catch (e) { console.warn('Raumbild fehlt', e); }
        mitBild.push(daten);
      }
      const kommentar = [`Aus dem IT-Planer: ${p.name}`, f.nachricht.trim(), dazu.length && `Dazu gehören:\n${artikelText(dazu)}`, ohne.length && `In den Unterlagen zu viel:\n${artikelText(ohne)}`].filter(Boolean).join('\n\n');
      const r = await api('/anfrage', { methode: 'POST', daten: { kontakt: { name: f.name, email: f.email, unternehmen: f.unternehmen, telefon: f.telefon, plz: f.plz, ort: f.ort }, positionen: mitBild, kommentar: kommentar.length > 4000 ? `${kommentar.slice(0, 3960)}\n… gekürzt, siehe Excel-Datei` : kommentar, anfrageId: kennung.current, einwilligung: true, website: '' } });
      setzeFertig(r);
      melden(`Anfrage ${r.vorgang} ist beim Vertrieb`, { art: 'ok' });
    } catch (e) { setzeFehler(e); } finally { setzeLaedt(false); }
  };
  if (fertig) return html`<${Dialog} titel="Anfrage gesendet" zu=${zu} onSenden=${() => zu(true)} fuss=${html`<${Knopf} art="haupt" typ="submit">Fertig</${Knopf}>`}>
    <div class="angebot-gesendet"><strong>${fertig.vorgang}</strong><p>${fertig.bestaetigung ? 'Die Unterlagen gehen auch an Ihre E-Mail-Adresse. ' : ''}Der Vertrieb meldet sich mit einem Angebot.</p></div></${Dialog}>`;
  return html`<${Dialog} titel="Anfrage an den Vertrieb" zu=${zu} onSenden=${senden} fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!bereit} laedt=${laedt}>Senden</${Knopf}>`}>
    <div class="stapel angebot-anfrage">
      ${positionen.length ? html`<p class="leise">${[...positionen.filter(x => x.raum).map(x => x.titel), ...positionen.filter(x => !x.raum).map(x => `${zahl(x.menge)} × ${x.titel}`)].slice(0, 6).join(', ')}${dazu.length ? `, dazu ${mehrzahl(dazu.length, 'weiterer Artikel', 'weitere Artikel')}` : ''}. Preise werden nicht mitgeschickt.</p>` : html`<p class="angebot-fehler" role="alert">Im Angebot steht noch kein Produkt.</p>`}
      <div class="spalten-2"><${TextFeld} name="Name" wert=${f.name} sofort autofokus max=${120} autocomplete="name" onWert=${name => feld({ name })} /><${TextFeld} name="E-Mail" typ="email" wert=${f.email} sofort max=${160} autocomplete="email" onWert=${email => feld({ email })} /></div>
      <div class="spalten-2"><${TextFeld} name="Unternehmen" wert=${f.unternehmen} sofort max=${160} autocomplete="organization" onWert=${unternehmen => feld({ unternehmen })} /><${TextFeld} name="Telefon" wert=${f.telefon} sofort max=${60} autocomplete="tel" onWert=${telefon => feld({ telefon })} /></div>
      <div class="angebot-ort"><${TextFeld} name="PLZ" wert=${f.plz} sofort max=${12} autocomplete="postal-code" onWert=${plz => feld({ plz })} /><${TextFeld} name="Ort" wert=${f.ort} sofort max=${120} autocomplete="address-level2" onWert=${ort => feld({ ort })} /></div>
      <${TextFeld} name="Nachricht" mehrzeilig rows=${3} max=${1500} wert=${f.nachricht} sofort onWert=${nachricht => feld({ nachricht })} />
      <label class="angebot-zustimmung"><input type="checkbox" checked=${ja} onChange=${e => setzeJa(e.currentTarget.checked)} /><span>Ich bin einverstanden, dass SCHÄFER meine Angaben zur Bearbeitung dieser Anfrage speichert und mich dazu kontaktiert. Hinweise in der <a href=${DATENSCHUTZ} target="_blank" rel="noopener">Datenschutzerklärung</a>.</span></label>
      ${fehler && html`<p class="angebot-fehler" role="alert">${[fehler.message, fehler.hinweis].filter(Boolean).join(' ')}</p>`}</div></${Dialog}>`;
}
export const anfrageOeffnen = () => { if (z.projekt) dialog(Anfrage); };
