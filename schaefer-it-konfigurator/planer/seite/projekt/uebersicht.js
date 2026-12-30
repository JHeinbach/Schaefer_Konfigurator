/* =====================================================================
   Projektübersicht: worum es geht, wie groß es ist, welche Räume und Varianten es gibt
   ---------------------------------------------------------------------
   Mitte: Titel, Summen der Räume im Angebot (kern/kennzahlen.js), Räume als Karten, Varianten im Vergleich (raumkarte.js).
   Kundendaten, nächste Schritte, Annahmen und Verlauf stehen in der rechten Spalte (daten.js).
   ===================================================================== */
import { html, Knopf, Marke, Symbol, useMemo } from '../ui.js';
import { menue, setzen, tun, useProjekt } from '../zustand.js';
import { STATUS } from '../../kern/modell.js';
import { projektKennzahlen } from '../../kern/kennzahlen.js';
import { raumGruppen } from '../../kern/projekt/gruppen.js';
import { kgText, kw, mehrzahl, zahl } from '../format.js';
import { projektEintraege, projektUmbenennen, raumNeu, VorlagenKarten } from './menues.js';
import { teilen } from './teilen.js';
import { feldZeigen } from './daten.js';
import { RaumKarte, Varianten } from './raumkarte.js';

const STATUS_ART = { entwurf: '', angebot: 'info', beauftragt: 'ok', fertig: 'ok', archiv: '' };

function Zahlen({ p }) {
  const k = projektKennzahlen(p);
  const reserve = k.kaeltereserve + k.eigenKw - k.eigenWatt / 1000;
  const l = [
    { name: 'IT-Last', wert: kw(k.kw), einheit: 'kW' },
    { name: k.racks === 1 ? 'Schrank' : 'Schränke', wert: zahl(k.racks) },
    { name: 'Frei', wert: zahl(k.heFrei || !k.ouFrei ? k.heFrei : k.ouFrei), einheit: k.heFrei || !k.ouFrei ? 'HE' : 'OU' },
    { name: 'Kühlung', wert: kw(k.kuehlung + k.eigenKw), einheit: 'kW', text: k.kw > 0.05 ? (reserve < -0.05 ? `${kw(-reserve)} kW zu wenig` : `${kw(reserve)} kW Reserve`) : '', art: k.kw > 0.05 && reserve < -0.05 ? 'fehler' : '' },
    { name: 'Gewicht der Geräte', ...((t => ({ wert: t[0], einheit: t[1] }))(kgText(k.kg).split(' '))) },
    { name: 'Raumfläche', wert: zahl(k.flaeche, 1), einheit: 'm²' },
  ];
  return html`<dl class="projekt-zahlen" aria-label="Summe der Räume im Angebot">${l.map(x => html`<div key=${x.name} class=${x.art}><dt>${x.name}</dt><dd>${x.wert}${x.einheit && html`<small>${x.einheit}</small>`}</dd>${x.text && html`<span>${x.text}</span>`}</div>`)}</dl>`;
}

export function Uebersicht() {
  const p = useProjekt();
  const gruppen = useMemo(() => raumGruppen(p), [p.raeume]);
  const einzeln = gruppen.filter(g => g.raeume.length === 1);
  const mehrfach = gruppen.filter(g => g.raeume.length > 1);
  const ort = [p.kunde, p.ort].filter(Boolean).join(', ');
  return html`<div class="seite projekt-seite"><div class="seite-breite">
    <header class="projekt-kopf"><div class="dehnen"><h1 class="seite-titel">${p.name}<${Knopf} art="still" symbol="bearbeiten" tipp="Projekt umbenennen" onKlick=${projektUmbenennen} /></h1>
        <p>${ort || html`<button type="button" class="textknopf" onClick=${() => feldZeigen('kunde')}>Kunde eintragen</button>`}${p.status !== 'entwurf' && html`<${Marke} art=${STATUS_ART[p.status]}>${STATUS.find(([s]) => s === p.status)?.[1]}</${Marke}>`}</p></div>
      <${Knopf} symbol="teilen" onKlick=${() => teilen(p.id)}>Teilen</${Knopf}><${Knopf} art="still" symbol="mehr" tipp="Mehr" tippLage="links" onKlick=${e => menue(e, projektEintraege())} /></header>
    ${p.raeume.length > 0 && html`<${Zahlen} p=${p} />`}
    ${p.raeume.length ? html`
      ${mehrfach.map(g => html`<${Varianten} key=${g.stamm} gruppe=${g} />`)}
      <section class="projekt-raeume"><header><h2>${einzeln.length ? (mehrfach.length ? 'Weitere Räume' : mehrzahl(einzeln.length, 'Raum', 'Räume')) : ''}</h2></header>
        <div class="raum-karten">${einzeln.map(g => html`<${RaumKarte} key=${g.stamm} raum=${g.raeume[0]} />`)}<button type="button" class="raum-neu" onClick=${raumNeu}><${Symbol} name="plus" /><span>Neuer Raum</span></button></div></section>`
      : html`<section class="projekt-raeume"><h2>Mit welchem Raum beginnen Sie?</h2><${VorlagenKarten} onWahl=${vorlage => { const id = tun('raum.neu', { vorlage }); if (id) setzen({ raumId: id, modul: 'raum' }); }} /></section>`}
  </div></div>`;
}
