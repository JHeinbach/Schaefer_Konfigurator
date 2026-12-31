/* =====================================================================
   Vorschläge im Vergleich
   ---------------------------------------------------------------------
   <VorschlagWahl ergebnis wahl onWahl(id) />   je Vorschlag eine Spalte mit Grundriss und Zahlen, darunter die Begründung des gewählten
   Namen der Zeilen wie im Vergleich von Varianten (kern/projekt/vergleich.js). Preise nur nach der Anmeldung, gerechnet wie im Modul Angebot.
   ===================================================================== */
import { html, klassen, Symbol, useMemo } from '../../ui.js';
import { grad, kwText, zahl } from '../../format.js';
import { gesamt, uebernehmen } from '../../../kern/autoplan.js';
import { neuesProjekt } from '../../../kern/modell.js';
import { usePreise } from '../../angebot/daten.js';
import { betrag, kalkulieren } from '../../angebot/kalkulation.js';
import { Plan } from '../raumkarte.js';

/** abstand: ab diesem Unterschied zum nächsten Wert gilt der beste als wirklich besser, anteil: ebenso als Anteil. richtung: 1 = weniger ist besser, -1 = mehr */
const ZEILEN = [
  { name: 'Raumfläche', wert: z => z.flaeche, text: z => `${zahl(z.flaeche, 1)} m²`, richtung: 1, abstand: 1 },
  { name: 'Schränke', wert: z => z.racks, text: z => zahl(z.racks) },
  { name: 'Kühler', wert: z => z.kuehler, text: z => (z.kuehler ? zahl(z.kuehler) : 'eingebaut') },
  { name: 'Reserve der Kühlung', wert: z => z.kuehlung - z.waerme, text: z => kwText(z.kuehlung - z.waerme) },
  { name: 'Wärmster Eintritt', wert: z => z.eintritt, text: z => (z.eintritt === null ? '–' : grad(z.eintritt)), richtung: 1, abstand: 1 },
  { name: 'Kühlstrom im Jahr', wert: z => z.kuehlungJahr, text: z => (z.kuehlungJahr ? `${zahl(Math.round(z.kuehlungJahr / 100) * 100)} kWh` : '–'), richtung: 1, anteil: 0.05 },
  { name: 'Frei', wert: z => z.heFrei, text: z => `${zahl(z.heFrei)} HE`, richtung: -1, abstand: 20 },
];

/** Stelle des klar besten Werts oder -1 */
function bester(liste, q) {
  if (!q.richtung || liste.length < 2) return -1;
  const werte = liste.map(v => q.wert(gesamt(v)));
  if (werte.some(w => w === null || w === 0)) return -1;
  const sortiert = [...werte].sort((a, b) => (a - b) * q.richtung);
  return Math.abs(sortiert[1] - sortiert[0]) >= (q.abstand ?? q.anteil * Math.abs(sortiert[1])) ? werte.indexOf(sortiert[0]) : -1;
}

function usePreisZeile(liste) {
  const { liste: preise } = usePreise();
  return useMemo(() => {
    if (!preise) return null;
    const summen = liste.map(v => kalkulieren(uebernehmen(neuesProjekt(), v).projekt, preise).summen);
    return summen.some(s => s.mitPreis) ? summen : null;
  }, [liste, preise]);
}

const Punkte = ({ art, symbol, liste }) => liste.map(t => html`<li key=${t} class=${art}><${Symbol} name=${symbol} />${t}</li>`);

export function VorschlagWahl({ ergebnis, wahl, onWahl }) {
  const { liste } = ergebnis;
  const v = liste.find(x => x.id === wahl) || liste[0];
  const summen = usePreisZeile(liste);
  const taste = (e, i) => {
    const r = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!r) return;
    e.preventDefault();
    const nr = (i + r + liste.length) % liste.length;
    onWahl(liste[nr].id);
    e.currentTarget.parentNode.querySelectorAll('.ap-karte')[nr]?.focus();
  };
  const zelle = (key, i, inhalt, klasse) => html`<span key=${key} class=${klassen('ap-zelle', liste[i] === v && 'an', klasse)} onClick=${() => onWahl(key)}>${inhalt}</span>`;
  return html`<div class="stapel weit">
    <div class="ap-vergleich" style=${`--ap-spalten:${liste.length}`}>
      <div class="ap-karten" role="radiogroup" aria-label="Vorschläge">${liste.map((x, i) => html`<button type="button" key=${x.id} role="radio" aria-checked=${String(x === v)} tabindex=${x === v ? 0 : -1} class=${klassen('ap-karte', x === v && 'an')} onClick=${() => onWahl(x.id)} onKeyDown=${e => taste(e, i)}>
        <${Plan} projekt=${x.projekt} raum=${x.raum} breite=${150} hoehe=${100} /><b>${x.name}</b></button>`)}</div>
      ${ZEILEN.map(q => {
    const b = bester(liste, q);
    return html`<div class="ap-zeile" key=${q.name}><span class="ap-name">${q.name}</span>${liste.map((x, i) => zelle(x.id, i, q.text(gesamt(x)), i === b && 'best'))}</div>`;
  })}
      ${summen && html`<div class="ap-zeile"><span class="ap-name">Preis netto</span>${liste.map((x, i) => zelle(x.id, i, `${summen[i].offen ? 'ab ' : ''}${betrag(summen[i].netto)}`))}</div>`}
    </div>
    <section class="ap-gruende"><h3>${v.aufbau}</h3><p class="leise">Kühlung: ${v.kuehlung}</p>
      <ul><${Punkte} art="gut" symbol="haken" liste=${v.vorteile} /><${Punkte} art="nicht" symbol="minus" liste=${v.nachteile} /><${Punkte} art="" symbol="info" liste=${v.notizen} /></ul></section>
  </div>`;
}
