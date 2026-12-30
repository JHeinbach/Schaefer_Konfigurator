/* =====================================================================
   Kopfzeile: links Marke, Projekt und Raum, in der Mitte die Bereiche, rechts Speicherstand, Rückgängig, Suche und Konto
   ---------------------------------------------------------------------
   Was die Menüs tun, steht in projekt/menues.js; Speicherstand und Abgleich in projekt/speicher.js und projekt/team.js.
   ===================================================================== */
import { html, klassen, Knopf, Symbol, tasteText } from './ui.js';
import { ansichtSetzen, dialog, menue, projektOeffnen, rueck, setzen, useZ, vor, z } from './zustand.js';
import { vorZeit } from './format.js';
import { TastenDialog } from './tasten.js';
import { FERTIG } from './module.js';
import { alsDatei } from './projekt/datei.js';
import { konfliktLoesen } from './projekt/entscheidung.js';
import { abmelden, anmelden, initialen, ROLLEN } from './projekt/konto.js';
import { projektEintraege, raumwahlEintraege } from './projekt/menues.js';
import { alsKopie, jetztSichern } from './projekt/speicher.js';
import { sichertVonSelbst } from './projekt/team.js';
import { teilen } from './projekt/teilen.js';

/* ---------- Speicherstand ---------- */
/** Was gerade gilt, das Wichtigste zuerst: [Symbol, Text, Art, Erklärung] */
function standVon({ stand, phase, wo, quelle, von }) {
  if (stand === 'fehler') return ['warnung', 'Nicht gespeichert', 'fehler', 'Der Browser konnte das Projekt nicht ablegen. Bitte als Datei sichern.'];
  if (phase === 'konflikt') return ['warnung', 'Zwei Stände', 'fehler', quelle === 'fenster' ? 'In einem anderen Fenster wurde das Projekt geändert.' : `${von || 'Jemand'} hat das Projekt inzwischen gespeichert. Nichts geht verloren.`];
  if (phase === 'neu') return ['wolke', 'Neuer Stand', 'warnung', quelle === 'fenster' ? 'In einem anderen Fenster gibt es einen neueren Stand.' : `${von || 'Jemand'} hat das Projekt geändert.`];
  if (stand === 'aendert' || stand === 'speichert') return ['uhr', 'Wird gespeichert', '', 'Jede Änderung wird von selbst gesichert.'];
  if (phase === 'wartet' || phase === 'laedt') return ['uhr', 'Wird gespeichert', '', 'Im Browser gesichert, der Server bekommt den Stand gleich.'];
  if (phase === 'offline') return ['wolke', 'Offline', 'warnung', 'Alles liegt in diesem Browser und geht auf den Server, sobald die Verbindung wieder da ist.'];
  if (phase === 'anmelden') return ['person', 'Bitte anmelden', 'warnung', 'Änderungen liegen in diesem Browser. Nach dem Anmelden gehen sie auf den Server.'];
  if (phase === 'getrennt') return ['geraet', 'Nur hier', 'warnung', 'Das Projekt auf dem Server ist für Ihr Konto nicht mehr freigegeben. Als Kopie sichern macht daraus Ihr eigenes.'];
  if (phase === 'fehler') return ['warnung', 'Nur hier', 'warnung', 'Der Server hat den Stand nicht angenommen. Im Browser ist alles gesichert.'];
  return wo === 'team' ? ['haken', 'Gespeichert', '', 'Auf dem Server und in diesem Browser gesichert.'] : ['haken', 'Gespeichert', '', 'In diesem Browser gesichert.'];
}
function standMenue(e) {
  const s = z.speicher;
  const { id } = z.projekt;
  const [, , , text] = standVon(s);
  const zwei = ['konflikt', 'neu'].includes(s.phase);
  menue(e, [
    { gruppe: s.text || text },
    zwei && { titel: 'Stände ansehen und entscheiden', symbol: 'vergleich', tun: () => konfliktLoesen(id) },
    s.phase === 'getrennt' && { titel: 'Als Kopie sichern', symbol: 'kopieren', tun: () => alsKopie(id) },
    !z.konto && { titel: 'Anmelden', text: 'Projekte auch auf dem Server sichern', symbol: 'person', tun: () => anmelden() },
    !zwei && s.phase !== 'getrennt' && { titel: 'Jetzt sichern', symbol: 'wolke', taste: tasteText('mod+s'), tun: () => jetztSichern() },
    { titel: 'Teilen', symbol: 'teilen', tun: () => teilen(id) },
    { titel: 'Als Datei sichern', symbol: 'herunterladen', tun: () => alsDatei(z.projekt) },
  ], { breite: 300 });
}
function Speicherstand() {
  const speicher = useZ(s => s.speicher);
  const [symbol, text, art] = standVon(speicher);
  const zwei = ['konflikt', 'neu'].includes(speicher.phase);
  return html`<button type="button" class=${klassen('speicherstand', art)} aria-haspopup=${zwei ? 'dialog' : 'menu'} aria-label=${text} data-tipp=${speicher.zeit && !art ? `Gespeichert ${vorZeit(speicher.zeit)}` : undefined} data-tipp-lage="unten"
    onClick=${e => (zwei ? konfliktLoesen(z.projekt.id) : standMenue(e))}><${Symbol} name=${symbol} /><span>${text}</span></button>`;
}

/* ---------- Konto und Darstellung ---------- */
const thema = () => z.ansicht.allgemein?.design || 'hell';
const kontoEintraege = () => {
  const k = z.konto;
  const selbst = sichertVonSelbst();
  return [
    k ? { gruppe: `${k.name}, ${ROLLEN[k.rolle] || k.rolle}` } : { titel: 'Anmelden', text: 'Projekte sichern und teilen', symbol: 'person', tun: () => anmelden() },
    k && { titel: 'Projekte auf dem Server sichern', text: 'nur für Sie sichtbar, bis Sie teilen', symbol: 'wolke', an: selbst, tun: () => ansichtSetzen('allgemein', { sicherung: selbst ? 'nein' : 'ja' }) },
    k && { titel: 'Abmelden', symbol: 'person', tun: abmelden },
    'linie',
    { gruppe: 'Darstellung' },
    ...[['hell', 'Hell', 'sonne'], ['dunkel', 'Dunkel', 'mond'], ['auto', 'Wie im System', 'geraet']].map(([w, titel, symbol]) => ({ titel, symbol, an: thema() === w || undefined, tun: () => ansichtSetzen('allgemein', { design: w }) })),
    'linie',
    { titel: 'Tastenkürzel', symbol: 'tastatur', taste: '?', tun: () => dialog(TastenDialog) },
  ];
};
function Konto() {
  const konto = useZ(s => s.konto);
  return html`<button type="button" class=${klassen('konto-knopf', konto && 'an')} aria-haspopup="menu" aria-label=${konto ? `Konto ${konto.name}` : 'Konto und Darstellung'} data-tipp=${konto ? konto.name : 'Konto und Darstellung'} data-tipp-lage="links"
    onClick=${e => menue(e, kontoEintraege(), { breite: 290 })}>${konto ? initialen(konto.name) : html`<${Symbol} name="person" />`}</button>`;
}

/* ---------- Kopfzeile ---------- */
function Bereiche() {
  const modul = useZ(s => s.modul);
  return html`<nav class="bereiche" aria-label="Bereiche">${FERTIG.map(m => html`<button type="button" key=${m.id} aria-current=${m.id === modul ? 'page' : undefined} onClick=${() => setzen({ modul: m.id })}>${m.name}</button>`)}</nav>`;
}
const alleProjekte = e => {
  if (e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  projektOeffnen(null);
};
export function Kopf() {
  const { name, raum, schritte } = useZ(s => ({ name: s.projekt?.name, raum: s.projekt?.raeume.find(r => r.id === s.raumId)?.name, schritte: s.schritte }));
  const offen = name != null;
  return html`<header class="kopf">
    <div class="kopf-links"><a class="kopf-logo" href="/planer" aria-label="SCHÄFER Werke, IT-Planer, alle Projekte" onClick=${alleProjekte}><img src="/app/bilder/schaefer-werke-logo.png" alt="" />${!offen && html`<b>IT-Planer</b>`}</a>
      ${offen && html`<nav class="pfad" aria-label="Projekt und Raum"><button type="button" class="pfad-knopf" aria-haspopup="menu" onClick=${e => menue(e, projektEintraege(), { breite: 280 })}><span class="kuerzen">${name}</span><${Symbol} name="pfeilunten" /></button>
        <${Symbol} name="pfeilrechts" /><button type="button" class="pfad-knopf" aria-haspopup="menu" onClick=${e => menue(e, raumwahlEintraege(), { breite: 280 })}><span class="kuerzen">${raum || 'Kein Raum'}</span><${Symbol} name="pfeilunten" /></button></nav>`}</div>
    ${offen ? html`<${Bereiche} />` : html`<span />`}
    <div class="kopf-rechts">
      ${offen && html`<${Speicherstand} />
        <${Knopf} art="still" symbol="rueck" tipp=${schritte.titelZurueck ? `Rückgängig: ${schritte.titelZurueck}` : 'Rückgängig'} aus=${!schritte.zurueck} onKlick=${rueck} />
        <${Knopf} art="still" symbol="vor" tipp=${schritte.titelVor ? `Wiederholen: ${schritte.titelVor}` : 'Wiederholen'} aus=${!schritte.vor} onKlick=${vor} />`}
      <${Knopf} art="still" symbol="suche" tipp=${`Suchen  ${tasteText('mod+k')}`} tippLage="links" onKlick=${() => setzen({ suche: true })} />
      <${Konto} /></div>
  </header>`;
}
