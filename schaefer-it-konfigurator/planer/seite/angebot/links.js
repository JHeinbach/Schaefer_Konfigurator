/* Modul Angebot, links: Gliederung, Suche und Filter, Inhaltsverzeichnis und die Räume im Angebot */
import { GLIEDERUNGEN } from '../../kern/stueckliste.js';
import { mehrzahl, zahl } from '../format.js';
import { Abschnitt, Auswahl, Schalter, Spalte, TextFeld, html, klassen } from '../ui.js';
import { tun } from '../zustand.js';
import { FILTER, useAngebot, zurGruppe } from './daten.js';
import { betrag } from './kalkulation.js';

export function Links() {
  const { p, k, a, setzeA, mitPreis } = useAngebot();
  if (!p) return null;
  const nach = p.angebot.gliederung;
  const varianten = new Map(p.raeume.map(r => [r.id, r.name]));
  return html`<${Spalte} titel="Gliederung">
    <div class="angebot-gliederung" role="radiogroup" aria-label="Positionen gliedern nach">${GLIEDERUNGEN.map(([id, name]) => html`
      <button type="button" role="radio" key=${id} aria-checked=${String(id === nach)} class=${klassen(id === nach && 'an')} onClick=${() => tun('angebot.aendern', { gliederung: id })}>${name}</button>`)}</div>
    <div class="angebot-suche"><${TextFeld} wert=${a.suche} sofort symbol="suche" platzhalter="Artikel, Nummer oder Platz" aria-label="Positionen durchsuchen" onWert=${suche => setzeA({ suche })} />
      <${Auswahl} tipp="Positionen filtern" wert=${a.filter} optionen=${FILTER.filter(([id]) => mitPreis || id !== 'offen')} onWert=${filter => setzeA({ filter })} /></div>
    <${Abschnitt} id="angebot-inhalt" titel="Inhalt"><nav class="angebot-inhalt" aria-label="Abschnitte des Angebots">${k.gruppen.map(g => html`
      <button type="button" key=${g.id} onClick=${() => zurGruppe(g.id)}><span class="kuerzen">${g.titel}</span><small class="zahl">${mitPreis && g.summe ? betrag(g.summe) : zahl(g.zeilen.length)}</small></button>`)}
      ${k.alternativen.map(x => html`<button type="button" key=${x.raum.id} onClick=${() => zurGruppe(`alt-${x.raum.id}`)}><span class="kuerzen">Alternative: ${x.raum.name}</span></button>`)}
      ${k.bauseits.length > 0 && html`<button type="button" onClick=${() => zurGruppe('bauseits')}><span class="kuerzen">Stellt der Kunde</span><small class="zahl">${zahl(k.bauseits.length)}</small></button>`}
      ${!k.gruppen.length && html`<p class="leise">Noch keine Positionen.</p>`}</nav></${Abschnitt}>
    ${p.raeume.length > 0 && html`<${Abschnitt} id="angebot-raeume" titel="Räume im Angebot">${p.raeume.map(r => html`<${Schalter} key=${r.id} name=${r.name} hinweis=${r.varianteVon && r.imAngebot && p.raeume.find(x => x.id === r.varianteVon)?.imAngebot ? `Alternative zu ${varianten.get(r.varianteVon)}` : undefined} an=${r.imAngebot} onWert=${imAngebot => tun('raum.aendern', { raum: r.id, imAngebot })} />`)}
      ${p.raeume.length > 1 && html`<p class="leise">${mehrzahl(p.raeume.filter(r => r.imAngebot).length, 'Raum', 'Räume')} im Angebot</p>`}</${Abschnitt}>`}
  </${Spalte}>`;
}
