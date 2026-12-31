/* =====================================================================
   Prüfbericht drucken (A4 hoch, im Druckdialog auch als PDF) oder als CSV speichern
   ---------------------------------------------------------------------
   Inhalt: Datum, Stand, Ergebnis je Regel, Begründungen, Grenzwerte und Annahmen. Die Daten kommen aus kern/regeln/bericht.js
   ===================================================================== */
import { ERGEBNIS, berichtCsv, berichtVon } from '../../kern/regeln/bericht.js';
import { datum, datumZeit } from '../format.js';
import { dateiName, herunterladen, html, render } from '../ui.js';
import { ansichtVon, raumJetzt, z } from '../zustand.js';
import { standText } from './texte.js';

const LOGO = '/app/bilder/schaefer-werke-logo.png';
const KLASSEN = { N: 'Norm', A: 'Annahme', O: 'offen', K: 'Katalog' };

/** Bericht zu dem, was gerade geprüft wird: ein Raum oder das ganze Projekt */
function jetzt() {
  const ganz = ansichtVon('pruefung').umfang === 'projekt';
  const raum = raumJetzt();
  const b = berichtVon(z.projekt, ganz ? z.projekt.raeume : [raum], { mitProjekt: ganz });
  return { b, name: dateiName(['Pruefbericht', z.projekt.name, ganz ? '' : raum.name].filter(Boolean).join('-')) };
}
export function berichtSpeichern() {
  if (!raumJetzt()) return;
  const { b, name } = jetzt();
  herunterladen(berichtCsv(b), `${name}.csv`, 'text/csv');
}

const Ergebnis = ({ art, children }) => html`<span class=${`pd-ergebnis ${art}`}>${children || ERGEBNIS[art]}</span>`;
function Regel({ r }) {
  const l = r.hinweise;
  if (l.length <= 1) {
    const [x] = l;
    return html`<tr><td>${r.name}</td><td><${Ergebnis} art=${r.ergebnis} /></td><td>${x && html`${x.wert && html`<b>${x.wert}${x.text ? '.' : ''}</b> `}${x.text || (x.titel === r.name || x.art === 'ok' ? '' : x.titel)}${x.kenntnis && html`<i>Begründung: ${x.kenntnis.grund} (${datum(x.kenntnis.am)})</i>`}`}</td><td>${x?.quelle || r.quelle}</td></tr>`;
  }
  return html`<tr><td>${r.name}</td><td><${Ergebnis} art=${r.ergebnis} /></td><td>${l.map(x => html`<p key=${x.id}><b>${x.titel}.</b> ${x.text}${x.kenntnis && html`<i>Begründung: ${x.kenntnis.grund} (${datum(x.kenntnis.am)})</i>`}</p>`)}</td><td>${r.quelle}</td></tr>`;
}

export function Blatt({ b }) {
  const p = b.projekt;
  return html`<article class="pruef-blatt">
    <header><div><h1>Prüfbericht</h1><p>${p.name}${p.kunde ? `, ${p.kunde}` : ''}${p.ort ? `, ${p.ort}` : ''}</p></div><img src=${LOGO} alt="SCHÄFER WERKE" /></header>
    <dl class="pd-daten"><div><dt>Datum</dt><dd>${datum(b.am)}</dd></div><div><dt>Stand der Planung</dt><dd>${datumZeit(p.stand)}</dd></div><div><dt>Ergebnis</dt><dd>${standText(b.ampel)}</dd></div>
      ${b.ampel.kenntnis > 0 && html`<div><dt>Zur Kenntnis genommen</dt><dd>${b.ampel.kenntnis}</dd></div>`}</dl>
    ${b.teile.filter(t => t.raum || t.bereiche.some(q => q.regeln.some(r => r.hinweise.length))).map(t => html`<section key=${t.raum?.id || 'projekt'}>
      <h2>${t.raum?.name || 'Ganzes Projekt'}<small>${standText(t.ampel)}</small></h2>
      <table><thead><tr><th>Regel</th><th>Ergebnis</th><th>Befund</th><th>Quelle</th></tr></thead>
        ${t.bereiche.map(q => html`<tbody key=${q.id}><tr class="pd-bereich"><th colspan="4">${q.name}</th></tr>${q.regeln.map(r => html`<${Regel} key=${r.regel} r=${r} />`)}</tbody>`)}</table>
      ${t.grenzen.length > 0 && html`<h3>Grenzwerte</h3><table class="pd-grenzen"><thead><tr><th>Grenzwert</th><th>Wert</th><th>Vorgabe</th><th>Herkunft</th></tr></thead>
        <tbody>${t.grenzen.map(g => html`<tr key=${g.id} class=${g.geaendert ? 'pd-eigen' : ''}><td>${g.name}</td><td>${g.wert}</td><td>${g.geaendert ? g.vorgabe : 'wie Wert'}</td><td>${g.quelle.startsWith(KLASSEN[g.klasse]) || g.klasse === 'N' ? g.quelle : `${KLASSEN[g.klasse]}: ${g.quelle}`}</td></tr>`)}</tbody></table>`}
      ${t.offen.length > 0 && html`<h3>Noch nicht bestätigte Produktdaten</h3><ul>${t.offen.map(o => html`<li key=${o.nr}>${o.text} (offener Punkt ${o.nr})</li>`)}</ul>`}
    </section>`)}
    <section><h3>Annahmen des Projekts</h3><ul>${b.annahmen.map(a => html`<li key=${a.name}>${a.name}: ${a.wert}${a.geaendert ? ' (geändert)' : ''}. ${a.quelle}</li>`)}</ul>
      <p class="pd-ende">Der Bericht prüft die Planung mit den genannten Regeln. Er ersetzt keine Fachplanung für Elektro, Kälte, Statik und Brandschutz. Zahlen in eckigen Klammern verweisen auf die Quellenliste „Normen und Rechenwerte“ des IT-Planers.</p></section>
  </article>`;
}

export async function berichtDrucken() {
  if (!raumJetzt()) return;
  const { b, name } = jetzt();
  const alles = document.createElement('div');
  alles.className = 'pruef-druck';
  render(html`<${Blatt} b=${b} />`, alles);
  const stil = document.createElement('style');
  stil.textContent = '@page { size: A4 portrait; margin: 14mm 14mm 16mm } @media print { html, body { height: auto !important; overflow: visible !important; background: #fff !important } body > *:not(.pruef-druck) { display: none !important } }';
  document.body.append(stil, alles);
  await Promise.all([...alles.querySelectorAll('img')].map(q => q.decode().catch(() => {})));
  const alt = document.title;
  document.title = name;
  addEventListener('afterprint', () => { stil.remove(); alles.remove(); document.title = alt; }, { once: true });
  print();
}
