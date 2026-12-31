/* =====================================================================
   Räume in der Projektübersicht: Karte je Raum, Varianten nebeneinander im Vergleich
   ---------------------------------------------------------------------
   <RaumKarte raum />      Grundriss, Name, die wichtigsten Zahlen, Stand der Prüfung
   <Varianten gruppe />    ein Raum mit Varianten: je Fassung eine Spalte, Unterschiede hervorgehoben, eine kommt ins Angebot
   Grundriss: plan/planbild.js; Zahlen: kern/projekt/vergleich.js.
   ===================================================================== */
import { ansichtSetzen, menue, tun, useProjekt, useZ } from '../zustand.js';
import { html, klassen, Knopf, Marke, Symbol, useMemo } from '../ui.js';
import { grad, kgText, kwText, mehrzahl, zahl } from '../format.js';
import { raumZahlen, vergleich } from '../../kern/projekt/vergleich.js';
import { planSvg } from '../plan/planbild.js';
import { raumEintraege, raumOeffnen, raumVariante } from './menues.js';

const EBENEN = { masse: false, tueren: false, namen: false, raster: false };
/** Kleiner Grundriss ohne Maße und Schriftfeld */
export function Plan({ projekt, raum, breite = 160, hoehe = 100 }) {
  const { schraenke, geraete } = projekt;
  const bild = useMemo(() => `data:image/svg+xml,${encodeURIComponent(planSvg(projekt, raum, { breite, hoehe, schriftfeld: false, legende: false, ebenen: EBENEN }))}`, [raum, schraenke, geraete, breite, hoehe]);
  return html`<span class="raum-plan" style=${`aspect-ratio:${breite}/${hoehe}`}><img src=${bild} alt="" /></span>`;
}

export function AmpelMarke({ a, leer }) {
  if (leer) return html`<${Marke}>Leer</${Marke}>`;
  if (a.fehler) return html`<${Marke} art="fehler" symbol="fehler">${mehrzahl(a.fehler, 'Fehler', 'Fehler')}</${Marke}>`;
  if (a.warnungen) return html`<${Marke} art="warnung" symbol="warnung">${mehrzahl(a.warnungen, 'Hinweis', 'Hinweise')}</${Marke}>`;
  return html`<${Marke} art="ok" symbol="haken">In Ordnung</${Marke}>`;
}

export function RaumKarte({ raum }) {
  const p = useProjekt();
  const k = raumZahlen(p, raum);
  const text = k.racks ? [`${mehrzahl(k.racks, 'Schrank', 'Schränke')}, ${kwText(k.kw)}`, k.kuehlung ? `Kühlung ${kwText(k.kuehlung)}` : 'ohne Kühlung'].join(', ') : `${zahl(k.flaeche, 1)} m², noch ohne Schränke`;
  return html`<article class="raum-karte"><button type="button" class="raum-knopf" onClick=${() => raumOeffnen(raum.id)}><${Plan} projekt=${p} raum=${raum} /><span class="raum-text"><b>${raum.name}</b><span>${text}</span></span></button>
    <footer><${AmpelMarke} a=${k.ampel} leer=${!k.racks} />${!raum.imAngebot && html`<${Marke}>Nicht im Angebot</${Marke}>`}<span class="dehnen" />
      <${Knopf} art="still" klein symbol="mehr" tipp="Mehr" tippLage="links" onKlick=${e => menue(e, raumEintraege(raum.id))} /></footer></article>`;
}

/* ---------- Vergleich ---------- */
const SCHREIBEN = {
  zahl: v => zahl(v),
  kw: v => kwText(v),
  grad: v => (v == null ? '–' : grad(v)),
  kg: v => kgText(v),
  kwh: v => (v == null ? '–' : `${zahl(Math.round(v / 100) * 100)} kWh`),
  m2: v => `${zahl(v, 1)} m²`,
  he: v => [(v.he || !v.ou) && `${zahl(v.he)} HE`, v.ou && `${zahl(v.ou)} OU`].filter(Boolean).join(' + '),
};
/** Diese Zeilen stehen immer da, auch wenn sie gleich sind */
const IMMER = ['kw', 'racks', 'kuehlung', 'eintritt', 'hinweise'];

export function Varianten({ gruppe }) {
  const p = useProjekt();
  const alle = useZ(s => Boolean(s.ansicht.projekt?.alleWerte));
  const { raeume, gewaehlt } = gruppe;
  const v = useMemo(() => vergleich(p, raeume), [p.schraenke, p.geraete, p.annahmen, ...raeume]);
  const zeilen = v.zeilen.filter(x => alle || x.anders || IMMER.includes(x.id));
  const versteckt = v.zeilen.length - v.zeilen.filter(x => x.anders || IMMER.includes(x.id)).length;
  const spalte = r => klassen(r === gewaehlt && 'gewaehlt');
  return html`<section class="varianten"><header><h3>${raeume[0].name}<span>${raeume.length} Varianten im Vergleich</span></h3>
      <${Knopf} klein symbol="plus" onKlick=${() => raumVariante((gewaehlt || raeume[0]).id)}>Variante</${Knopf}></header>
    <div class="varianten-rollen"><table style=${`--spalten:${raeume.length}`}><thead><tr><td />${raeume.map(r => html`<th key=${r.id} scope="col" class=${spalte(r)}>
        <button type="button" class="raum-knopf" onClick=${() => raumOeffnen(r.id)}><${Plan} projekt=${p} raum=${r} breite=${190} /></button>
        <div class="variante-kopf"><b class="kuerzen">${r.name}</b><${Knopf} art="still" klein symbol="mehr" tipp="Mehr" tippLage="links" onKlick=${e => menue(e, raumEintraege(r.id))} /></div>
        ${r === gewaehlt ? html`<span class="variante-gewaehlt"><${Symbol} name="haken" />Im Angebot</span>` : html`<${Knopf} klein onKlick=${() => tun('raum.varianteWaehlen', { raum: r.id })}>Ins Angebot nehmen</${Knopf}>`}
        ${r.notiz && html`<p>${r.notiz}</p>`}</th>`)}</tr></thead>
      <tbody>${zeilen.map(z => html`<tr key=${z.id} class=${klassen(z.anders && 'anders')}><th scope="row">${z.name}</th>${raeume.map((r, i) => html`<td key=${r.id} class=${spalte(r)}>${z.art === 'hinweise' ? html`<${AmpelMarke} a=${z.werte[i]} />` : html`<b class=${klassen(z.bester === i && 'bester')} data-tipp=${z.bester === i ? 'Günstigster Wert' : undefined}>${SCHREIBEN[z.art](z.werte[i])}</b>`}</td>`)}</tr>`)}
        ${v.technik.map(z => html`<tr key=${z.id} class="anders technik"><th scope="row">${z.name}</th>${raeume.map((r, i) => html`<td key=${r.id} class=${spalte(r)}><b>${z.werte[i]}</b></td>`)}</tr>`)}</tbody></table></div>
    ${versteckt > 0 && html`<footer><button type="button" class="textknopf" onClick=${() => ansichtSetzen('projekt', { alleWerte: !alle })}>${alle ? 'Gleiche Werte ausblenden' : mehrzahl(versteckt, 'gleichen Wert zeigen', 'gleiche Werte zeigen')}</button></footer>`}</section>`;
}
