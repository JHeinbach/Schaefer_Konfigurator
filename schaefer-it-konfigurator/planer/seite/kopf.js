/* Kopfzeile: Projekt und Raum wählen, Suche, Speicherstand, Rückgängig, Assistent, Konto. Eigentümer: Modul Projekt */
import { eingeben, fragen, html, Knopf, Symbol, tasteText } from './ui.js';
import { ansichtSetzen, dialog, menue, projektOeffnen, rueck, setzen, tun, useZ, vor, z } from './zustand.js';
import { vorZeit } from './format.js';
import { RAUM_VORLAGEN } from '../kern/vorlagen.js';
import { TastenDialog } from './tasten.js';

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
  { titel: 'Übersicht', symbol: 'projekt', tun: () => setzen({ modul: 'projekt' }) },
  { titel: 'Umbenennen', symbol: 'bearbeiten', tun: async () => { const name = await eingeben({ titel: 'Projekt umbenennen', wert: z.projekt.name }); if (name) tun('projekt.aendern', { name }); } },
  'linie', { titel: 'Alle Projekte', symbol: 'kacheln', tun: () => projektOeffnen(null) },
];
const thema = () => z.ansicht.allgemein?.thema || 'auto';
const kontoEintraege = () => [
  { gruppe: 'Darstellung' }, ...[['auto', 'Wie im System', 'geraet'], ['hell', 'Hell', 'sonne'], ['dunkel', 'Dunkel', 'mond']].map(([w, titel, symbol]) => ({ titel, symbol, an: thema() === w || undefined, tun: () => ansichtSetzen('allgemein', { thema: w }) })),
  'linie', { titel: 'Tastenkürzel', symbol: 'tastatur', taste: '?', tun: () => dialog(TastenDialog) },
];
const STAND = { ruhig: ['haken', 'Gespeichert'], aendert: ['uhr', 'Wird gespeichert'], speichert: ['uhr', 'Wird gespeichert'], fehler: ['warnung', 'Nicht gespeichert'] };

export function Kopf() {
  const { name, raum, speicher, schritte, assistent } = useZ(s => ({ name: s.projekt?.name, raum: s.projekt?.raeume.find(r => r.id === s.raumId)?.name, speicher: s.speicher, schritte: s.schritte, assistent: s.assistent }));
  const [symbol, text] = STAND[speicher.stand];
  return html`<header class="kopf">
    <a class="kopf-logo" href="/planer" onClick=${e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); projektOeffnen(null); } }}><img src="/app/bilder/schaefer-werke-logo.png" alt="SCHÄFER Werke" /><b>IT-Planer</b></a>
    ${name != null && html`<nav class="pfad" aria-label="Projekt und Raum"><button type="button" class="pfad-knopf" aria-haspopup="menu" onClick=${e => menue(e, projektEintraege())}><span class="kuerzen">${name}</span><${Symbol} name="pfeilunten" /></button>
      <${Symbol} name="pfeilrechts" /><button type="button" class="pfad-knopf" aria-haspopup="menu" onClick=${e => menue(e, raumEintraege())}><span class="kuerzen">${raum || 'Kein Raum'}</span><${Symbol} name="pfeilunten" /></button></nav>
      <span class="speicherstand" data-tipp=${speicher.zeit ? `Gespeichert ${vorZeit(speicher.zeit)}` : undefined}><${Symbol} name=${symbol} /><span>${text}</span></span>`}
    <span class="kopf-mitte" />
    <button type="button" class="suche-knopf" onClick=${() => setzen({ suche: true })} aria-label="Suchen oder Befehl"><${Symbol} name="suche" /><span>Suchen oder Befehl</span><kbd>${tasteText('mod+k')}</kbd></button>
    ${name != null && html`<${Knopf} art="still" symbol="rueck" tipp=${schritte.titelZurueck ? `Rückgängig: ${schritte.titelZurueck}` : 'Rückgängig'} aus=${!schritte.zurueck} onKlick=${rueck} />
      <${Knopf} art="still" symbol="vor" tipp=${schritte.titelVor ? `Wiederholen: ${schritte.titelVor}` : 'Wiederholen'} aus=${!schritte.vor} onKlick=${vor} />
      <${Knopf} art="still" symbol="funke" an=${assistent} tipp="Assistent" tippLage="links" onKlick=${() => setzen({ assistent: !assistent })} />`}
    <${Knopf} art="still" symbol="person" tipp="Konto und Darstellung" tippLage="links" onKlick=${e => menue(e, kontoEintraege(), { breite: 240 })} />
  </header>`;
}
