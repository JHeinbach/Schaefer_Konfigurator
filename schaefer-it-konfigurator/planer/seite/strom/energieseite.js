/* Modul Strom, Reiter Energie: Jahreswerte, Fluss, Monate, Varianten, zehn Jahre, Abwärme, Gesetz */
import { MONATE, energie, gesetz, varianten, wachstum } from '../../kern/strom/energie.js';
import { QUELLEN } from '../../kern/strom/werte.js';
import { Linien, Saeulen } from '../diagramm.js';
import { euro, kwText, mehrzahl, prozent, zahl } from '../format.js';
import { Info, Karte, Kennzahl, Knopf, Leer, Marke, Symbol, Wahl, ZahlFeld, html, klassen, useGroesse, useMemo, useState } from '../ui.js';
import { melden, tunListe } from '../zustand.js';

const MWH = kwh => (kwh >= 1e6 ? `${zahl(kwh / 1e6, 2)} GWh` : `${zahl(kwh / 1000, kwh < 1e5 ? 1 : 0)} MWh`);
export const tonnen = kg => `${zahl(kg / 1000, kg < 1e5 ? 1 : 0)} t`;
/** Farben der Bestandteile, überall gleich */
const TEILE = [
  { id: 'it', name: 'IT-Geräte', farbe: 'var(--d1)', wert: e => e.it },
  { id: 'kaelte', name: 'Kälteerzeugung', farbe: 'var(--d2)', wert: e => e.kaelte },
  { id: 'luefter', name: 'Lüfter der Kühler', farbe: 'var(--d3)', wert: e => e.luefter },
  { id: 'verlust', name: 'USV und Verteilung', farbe: 'var(--d4)', wert: e => e.verlust + (e.verteilung || 0) },
  { id: 'neben', name: 'Licht und anderes', farbe: 'var(--d5)', wert: e => e.neben },
];

/** Variante in die Planung übernehmen */
export const uebernehmen = q => { if (tunListe(q.tun, { titel: `Variante übernommen: ${q.titel}` })) melden(`„${q.titel}“ übernommen.`, { art: 'ok' }); };

export function Energieseite({ l }) {
  const { projekt, raum } = l;
  const e = energie(projekt, raum);
  if (!(e.it > 0)) return html`<${Leer} symbol="strom" titel="Noch keine IT-Last" text="Mit Geräten in den Schränken rechnet der Planer das ganze Jahr." />`;
  const g = gesetz(projekt, raum, e);
  return html`<div class="seite strom-seite"><div class="seite-breite strom-karten">
    <header class="strom-kopf">
      <div><span class="strom-gross">PUE ${zahl(e.pue, 2)}</span><${Info} text="Strom des ganzen Raums geteilt durch den Strom der IT-Geräte. 1,0 wäre ideal." /></div>
      <p>Für 1 kWh Rechenleistung braucht der Raum ${zahl(e.pue, 2)} kWh Strom.</p>
    </header>
    <div class="kennzahlen">
      <${Kennzahl} name="Strom im Jahr" wert=${MWH(e.gesamt).split(' ')[0]} einheit=${MWH(e.gesamt).split(' ')[1]} text=${`${kwText(e.gesamt / 8760)} im Mittel`} />
      <${Kennzahl} name="Kosten im Jahr" wert=${zahl(e.kosten)} einheit="€" text=${`bei ${euro(e.preis, 2)} je kWh`} />
      <${Kennzahl} name="CO₂ im Jahr" wert=${tonnen(e.co2).split(' ')[0]} einheit="t" text=${`${zahl(e.co2je)} g je kWh`} />
      ${e.kaelteArt === 'kws' ? html`<${Kennzahl} name="Freie Kühlung" wert=${zahl(100 * e.stundenFrei / 8760)} einheit="%" text="der Stunden im Jahr" tipp="Kühle Außenluft reicht, der Verdichter steht." />`
      : html`<${Kennzahl} name="Kühlung und Verluste" wert=${MWH(e.gesamt - e.it).split(' ')[0]} einheit=${MWH(e.gesamt - e.it).split(' ')[1]} text=${`${prozent(1 - e.it / e.gesamt)} des Stroms`} />`}
    </div>
    <${Karte} titel="Wohin der Strom fließt"><${Fluss} e=${e} /></${Karte}>
    <${Monate} e=${e} g=${g} />
    <${Varianten} l=${l} />
    <${Zehn} l=${l} />
    <div class="strom-zwei">
      <${Waerme} e=${e} />
      <${Gesetz} g=${g} />
    </div>
    <p class="strom-hinweis">Planungsrechnung mit Wetter aus ${e.ortName} und den Annahmen links. Sie ersetzt keine Energieplanung. Quellen: ${['co2', 'strompreis', 'usv'].map((k, i) => html`${i ? ', ' : ''}<${Quelle} id=${k} />`)}.</p>
  </div></div>`;
}
const Quelle = ({ id }) => html`<a href=${QUELLEN[id][1]} target="_blank" rel="noopener noreferrer">${QUELLEN[id][0]}</a>`;

/* ---------- Energiefluss ---------- */
function Fluss({ e }) {
  const [ref, { b }] = useGroesse();
  const teile = TEILE.map(t => ({ ...t, kwh: t.wert(e) })).filter(t => t.kwh > 0);
  const H = 150;
  const LUECKE = 34;
  const x0 = 124;
  const x1 = Math.max(x0 + 60, b - 236);
  const hoehe = H + LUECKE * (teile.length - 1) + 40;
  let links = (hoehe - H) / 2;
  let rechts = 12;
  const baender = teile.map(t => {
    const h = t.kwh / e.gesamt * H;
    const q = { ...t, h, l: links, r: rechts };
    links += h;
    rechts += h + LUECKE;
    return q;
  });
  const m = (x0 + x1) / 2;
  return html`<div class="strom-fluss" ref=${ref} style=${`height:${hoehe}px`}>${b > 0 && html`<svg width=${b} height=${hoehe} role="img" aria-label=${`Von ${MWH(e.gesamt)} gehen ${teile.map(t => `${MWH(t.kwh)} an ${t.name}`).join(', ')}`}>
    ${baender.map(q => html`<path key=${q.id} d=${`M${x0} ${q.l}C${m} ${q.l} ${m} ${q.r} ${x1} ${q.r}V${q.r + q.h}C${m} ${q.r + q.h} ${m} ${q.l + q.h} ${x0} ${q.l + q.h}Z`} style=${`fill:${q.farbe}`} opacity=".28" /><rect x=${x1} y=${q.r} width="7" height=${Math.max(1.5, q.h)} rx="1.5" style=${`fill:${q.farbe}`} />`)}
    <rect x=${x0 - 7} y=${(hoehe - H) / 2} width="7" height=${H} rx="1.5" class="strom-stamm" />
    <text x=${x0 - 18} y=${hoehe / 2 - 4} text-anchor="end" class="gross">${MWH(e.gesamt)}</text><text x=${x0 - 18} y=${hoehe / 2 + 14} text-anchor="end" class="leise">vom Netz</text>
    ${baender.map(q => { const y = q.r + q.h / 2; return html`<text key=${q.id} x=${x1 + 18} y=${y - 2}>${q.name}</text><text x=${x1 + 18} y=${y + 14} class="leise">${MWH(q.kwh)}, ${prozent(q.kwh / e.gesamt, q.kwh / e.gesamt < 0.1 ? 1 : 0)}</text>`; })}
  </svg>`}</div>`;
}

/* ---------- Monate ---------- */
function Monate({ e, g }) {
  const grenze = g.punkte.find(q => q.id === 'pue');
  const ohneIt = TEILE.slice(1).filter(t => t.wert(e) > 0);
  return html`<div class="strom-zwei">
    <section class="karte"><div class="karte-inhalt"><${Linien} titel="PUE je Monat" x=${MONATE.map((_, i) => i)} xText=${i => MONATE[i]} ab0=${false} hoehe=${220} wertText=${v => zahl(v, 2)} reihen=${[{ name: 'PUE', werte: e.monate.map(m => m.pue), farbe: 'var(--d1)' }]} grenzen=${g.betroffen && grenze.soll ? [{ name: 'Grenze', wert: grenze.soll }] : []} /></div></section>
    <section class="karte"><div class="karte-inhalt"><${Saeulen} titel="Strom ohne IT" einheit="MWh" hoehe=${220} wertText=${v => `${zahl(v, 1)} MWh`} daten=${e.monate.map(m => ({ name: m.name, teile: ohneIt.map(t => t.wert(m) / 1000) }))} reihen=${ohneIt.map(t => ({ name: t.name, farbe: t.farbe }))} /></div></section>
  </div>`;
}

/* ---------- Varianten ---------- */
const jahreText = j => (j < 1 ? `${mehrzahl(Math.max(1, Math.round(j * 12)), 'Monat', 'Monate')}` : `${zahl(j, 1)} Jahre`);
function Varianten({ l }) {
  const liste = varianten(l.projekt, l.raum);
  if (!liste.length) return null;
  const groesste = Math.max(1, ...liste.map(q => Math.abs(q.euro)));
  return html`<${Karte} titel="Was wäre, wenn">
    <div class="strom-varianten" role="table" aria-label="Varianten im Vergleich zur Planung">
      <div class="strom-vkopf" role="row"><span role="columnheader">Variante</span><span role="columnheader" class="r">PUE</span><span role="columnheader">Im Jahr</span><span role="columnheader" class="r">Mehrkosten</span><span role="columnheader">Zahlt sich aus nach</span><span role="columnheader" /></div>
      ${liste.map(q => html`<div role="row" key=${q.id} class=${klassen(!q.geht && 'aus')}>
        <span role="cell"><b>${q.titel}</b><small>${q.text}${q.hinweis && html` <em>${q.hinweis}</em>`}</small></span>
        <span role="cell" class="r zahl">${zahl(q.e.pue, 2)}</span>
        <span role="cell" class="strom-spar"><b class=${klassen('zahl', q.euro >= 0 ? 'ok' : 'mehr')}>${q.euro >= 0 ? `${euro(q.euro)} gespart` : `${euro(-q.euro)} mehr`}</b><i><u class=${q.euro >= 0 ? '' : 'mehr'} style=${`width:${Math.max(1, 100 * Math.abs(q.euro) / groesste)}%`} /></i><small>${q.co2 >= 0 ? '−' : '+'}${tonnen(Math.abs(q.co2))} CO₂</small></span>
        <span role="cell" class="r">${q.tun && html`<${ZahlFeld} leer quer=${false} platzhalter="eintragen" einheit="€" min=${0} max=${1e8} breite=${112} wert=${q.mehrkosten} onWert=${w => l.aendern('strom.mehrkosten', { variante: q.id, ...(w === null || w === undefined || w === '' ? {} : { euro: w }) })} />`}</span>
        <span role="cell">${!q.tun ? '' : q.jahre !== null ? html`<b>${jahreText(q.jahre)}</b>` : q.euro <= 0 ? html`<span class="leise">spart nichts</span>` : html`<span class="leise">Mehrkosten eintragen</span>`}</span>
        <span role="cell" class="r">${q.tun && html`<${Knopf} klein aus=${!q.geht} onKlick=${() => uebernehmen(q)}>Übernehmen<//>`}</span>
      </div>`)}
    </div>
  </${Karte}>`;
}

/* ---------- Zehn Jahre ---------- */
function Zehn({ l }) {
  const [was, setze] = useState('euro');
  const liste = useMemo(() => wachstum(l.projekt, l.raum), [l.projekt, l.raum]);
  if (!liste.length) return null;
  const voll = liste.find(q => !q.reicht);
  const arten = { euro: ['Stromkosten', 'Tsd. €', q => q.euro / 1000], kwh: ['Strom', 'MWh', q => q.gesamt / 1000], co2: ['CO₂', 't', q => q.co2 / 1000] };
  const [name, einheit, wert] = arten[was];
  const summe = liste.reduce((a, q) => a + wert(q), 0);
  return html`<section class="karte"><div class="karte-inhalt">
    <${Saeulen} titel=${`${name} in zehn Jahren: ${was === 'euro' ? (summe >= 1000 ? `${zahl(summe / 1000, 2)} Mio. €` : `${zahl(summe)} Tsd. €`) : `${zahl(summe)} ${einheit}`}`} hoehe=${210} wertText=${v => `${zahl(v, 1)} ${einheit}`} daten=${liste.map(q => ({ name: String(q.jahr), teile: [wert(q)] }))} reihen=${[{ name, farbe: 'var(--d1)' }]}
      rechts=${html`<${Wahl} tipp="Anzeige" wert=${was} optionen=${[{ wert: 'euro', name: 'Euro' }, { wert: 'kwh', name: 'Strom' }, { wert: 'co2', name: 'CO₂' }]} onWert=${setze} />`} />
    ${voll && html`<p class="strom-meldung warnung"><${Symbol} name="warnung" />Ab ${voll.jahr} reicht die geplante Kühlung nicht mehr (${kwText(voll.kw)} IT-Last).</p>`}
  </div></section>`;
}

/* ---------- Abwärme und Gesetz ---------- */
function Waerme({ e }) {
  const w = e.waerme;
  return html`<${Karte} titel="Abwärme">
    <div class="strom-paare">
      <span>Wärme im Jahr</span><b>${MWH(w.kwh)}</b>
      ${w.temperatur !== null && html`<span class="reihe" style="gap:4px">Rücklauf etwa <${Info} text="Annahme: Vorlauf plus 6 K. Für Heizkörper braucht es dann eine Wärmepumpe." /></span><b>${zahl(w.temperatur)} °C</b>`}
      <span>Davon genutzt</span><b>${MWH(w.genutzt)}</b>
      <span class="reihe" style="gap:4px">Anteil am Strom <${Info} text="Genutzte Wärme geteilt durch den Strom des Raums. Im Gesetz heißt das Energy Reuse Factor (ERF)." /></span><b>${prozent(w.erf)}</b>
      ${w.erloes > 0 && html`<span>Wert im Jahr</span><b>${euro(w.erloes)}</b>`}
    </div>
    ${w.genutzt === 0 && html`<p class="strom-hinweis">Links einstellen, wie viel Wärme ein Gebäude oder ein Wärmenetz abnimmt.</p>`}
  </${Karte}>`;
}
const istText = q => (q.ist === null ? '' : q.id === 'pue' ? zahl(q.ist, 2) : `${zahl(q.ist)} %`);
function Gesetz({ g }) {
  return html`<${Karte} titel="Energieeffizienzgesetz" rechts=${html`<${Marke} art=${g.betroffen ? 'warnung' : 'ok'}>${g.betroffen ? 'betroffen' : 'nicht betroffen'}<//>`}>
    <p class="strom-hinweis">${g.name}. Es gilt ab ${zahl(g.schwelle)} kW ${g.was}. Geplant sind ${kwText(g.leistung)}.${g.betroffen ? '' : ' Die Werte unten sind freiwillige Ziele.'}</p>
    <div class="strom-gesetz">${g.punkte.map(q => html`<div key=${q.id} class=${g.betroffen ? q.art : q.art === 'ok' ? 'ok' : 'info'}><${Symbol} name=${q.art === 'ok' ? 'haken' : g.betroffen && q.art === 'warnung' ? 'warnung' : 'info'} /><span><b>${q.name}</b><small>${q.text}</small></span><b class="zahl">${istText(q)}</b></div>`)}</div>
    <p class="strom-hinweis">Quelle: <${Quelle} id=${g.quelle} />. Keine Rechtsberatung.</p>
  </${Karte}>`;
}
