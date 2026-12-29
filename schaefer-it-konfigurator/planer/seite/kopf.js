/* Kopfzeile: links Marke, Projekt und Raum, in der Mitte die Bereiche, rechts Speicherstand, Rückgängig, Suche und Darstellung */
import { eingeben, fragen, html, klassen, Knopf, Symbol, tasteText } from './ui.js';
import { ansichtSetzen, dialog, menue, projektOeffnen, rueck, setzen, tun, useZ, vor, z } from './zustand.js';
import { vorZeit } from './format.js';
import { RAUM_VORLAGEN } from '../kern/vorlagen.js';
import { TastenDialog } from './tasten.js';
import { FERTIG } from './module.js';

const raumNeu = async vorlage => { const r = tun('raum.neu', { vorlage }); if (r) setzen({ raumId: r, modul: 'raum', auswahl: [] }); };
export const raumEintraege = () => {
  const p = z.projekt, r = p.raeume.find(x => x.id === z.raumId);
  return [
    ...p.raeume.map(x => ({ titel: x.name, text: x.varianteVon ? `Variante von ${p.raeume.find(y => y.id === x.varianteVon)?.name || 'Raum'}` : undefined, symbol: 'raum', an: x.id === z.raumId || undefined, tun: () => setzen({ raumId: x.id, auswahl: [] }) })),
    p.raeume.length ? 'linie' : null, { gruppe: 'Neuer Raum' }, ...RAUM_VORLAGEN.map(([id, titel, text]) => ({ titel, text, symbol: 'plus', tun: () => raumNeu(id) })),
    ...(r ? ['linie',
      { titel: 'Als Variante kopieren', symbol: 'vergleich', tun: () => { const n = tun('raum.kopieren', { raum: r.id, variante: true }); if (n) setzen({ raumId: n, auswahl: [] }); } },
      { titel: 'Umbenennen', symbol: 'bearbeiten', tun: async () => { const name = await eingeben({ titel: 'Raum umbenennen', wert: r.name }); if (name) tun('raum.aendern', { raum: r.id, name }); } },
      { titel: 'Raum löschen', symbol: 'papierkorb', gefahr: true, aus: p.raeume.length < 2, tun: async () => { if (await fragen({ titel: 'Raum löschen?', text: `„${r.name}“ wird mit allen Reihen gelöscht. Das lässt sich rückgängig machen.`, ja: 'Löschen', gefahr: true })) tun('raum.loeschen', { raum: r.id }); } }] : []),
  ];
};
const projektEintraege = () => [
  { titel: 'Umbenennen', symbol: 'bearbeiten', tun: async () => { const name = await eingeben({ titel: 'Projekt umbenennen', wert: z.projekt.name }); if (name) tun('projekt.aendern', { name }); } },
  'linie', { titel: 'Alle Projekte', symbol: 'kacheln', tun: () => projektOeffnen(null) },
];
const thema = () => z.ansicht.allgemein?.design || 'hell';
const kontoEintraege = () => [
  { gruppe: 'Darstellung' }, ...[['hell', 'Hell', 'sonne'], ['dunkel', 'Dunkel', 'mond'], ['auto', 'Wie im System', 'geraet']].map(([w, titel, symbol]) => ({ titel, symbol, an: thema() === w || undefined, tun: () => ansichtSetzen('allgemein', { design: w }) })),
  'linie', { titel: 'Tastenkürzel', symbol: 'tastatur', taste: '?', tun: () => dialog(TastenDialog) },
];
const STAND = { ruhig: ['haken', 'Gespeichert'], aendert: ['uhr', 'Wird gespeichert'], speichert: ['uhr', 'Wird gespeichert'], fehler: ['warnung', 'Nicht gespeichert'] };

function Bereiche() {
  const modul = useZ(s => s.modul);
  return html`<nav class="bereiche" aria-label="Bereiche">${FERTIG.map(m => html`<button type="button" aria-current=${m.id === modul ? 'page' : undefined} onClick=${() => setzen({ modul: m.id })}>${m.name}</button>`)}</nav>`;
}
export function Kopf() {
  const { name, raum, speicher, schritte } = useZ(s => ({ name: s.projekt?.name, raum: s.projekt?.raeume.find(r => r.id === s.raumId)?.name, speicher: s.speicher, schritte: s.schritte }));
  const [symbol, text] = STAND[speicher.stand];
  const offen = name != null;
  return html`<header class="kopf">
    <div class="kopf-links"><a class="kopf-logo" href="/planer" aria-label="SCHÄFER Werke, IT-Planer, alle Projekte" onClick=${e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); projektOeffnen(null); } }}><img src="/app/bilder/schaefer-werke-logo.png" alt="" />${!offen && html`<b>IT-Planer</b>`}</a>
      ${offen && html`<nav class="pfad" aria-label="Projekt und Raum"><button type="button" class="pfad-knopf" aria-haspopup="menu" onClick=${e => menue(e, projektEintraege())}><span class="kuerzen">${name}</span><${Symbol} name="pfeilunten" /></button>
        <${Symbol} name="pfeilrechts" /><button type="button" class="pfad-knopf" aria-haspopup="menu" onClick=${e => menue(e, raumEintraege())}><span class="kuerzen">${raum || 'Kein Raum'}</span><${Symbol} name="pfeilunten" /></button></nav>`}</div>
    ${offen ? html`<${Bereiche} />` : html`<span />`}
    <div class="kopf-rechts">
      ${offen && html`<span class=${klassen('speicherstand', speicher.stand)} data-tipp=${speicher.zeit ? `Gespeichert ${vorZeit(speicher.zeit)}` : undefined} data-tipp-lage="unten"><${Symbol} name=${symbol} /><span>${text}</span></span>
        <${Knopf} art="still" symbol="rueck" tipp=${schritte.titelZurueck ? `Rückgängig: ${schritte.titelZurueck}` : 'Rückgängig'} aus=${!schritte.zurueck} onKlick=${rueck} />
        <${Knopf} art="still" symbol="vor" tipp=${schritte.titelVor ? `Wiederholen: ${schritte.titelVor}` : 'Wiederholen'} aus=${!schritte.vor} onKlick=${vor} />`}
      <${Knopf} art="still" symbol="suche" tipp=${`Suchen  ${tasteText('mod+k')}`} tippLage="links" onKlick=${() => setzen({ suche: true })} />
      <${Knopf} art="still" symbol="einstellungen" tipp="Darstellung" tippLage="links" onKlick=${e => menue(e, kontoEintraege(), { breite: 230 })} /></div>
  </header>`;
}
