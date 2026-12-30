/* Modul Klima, rechte Spalte: Ergebnis in einem Satz, Kennzahlen, Rangliste, Kühler, Ausfall, Vorschläge */
import { KRITISCH, EMPFOHLEN, KLASSEN } from '../../kern/luft/annahmen.js';
import { ausfuehren } from '../../kern/befehle.js';
import { Linien } from '../diagramm.js';
import { kwText, mehrzahl, prozent, zahl } from '../format.js';
import { Abschnitt, Auswahl, Balken, Info, Kennzahl, Knopf, Spalte, Symbol, html, klassen, useMemo, useState } from '../ui.js';
import { istGewaehlt, melden, tunListe, useZ, waehlen } from '../zustand.js';
import { css, skala } from './farben.js';
import { useLage } from './lage.js';
import { useAuftrag } from './rechner.js';
import { vorschlaege } from './vorschlaege.js';

const GRAD = v => `${zahl(v, 1)} °C`;
export const dauerText = s => (s < 60 ? (Math.round(s) <= 1 ? '1 Sekunde' : `${Math.round(s)} Sekunden`) : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`);

/** Das Ergebnis als ein Satz: { art, satz, text } */
export function urteil(a, s, w) {
  if (a.fehler) return { art: 'fehler', satz: 'So lässt sich das Klima nicht rechnen.', text: a.fehler };
  if (!a.racks.length) return { art: 'info', satz: a.kreise.length ? 'Alle Schränke haben einen eigenen Kühlkreis.' : 'Noch keine Schränke im Raum.', text: '' };
  const erlaubt = (KLASSEN[a.klasse] || KLASSEN.A1)[1];
  if (!w && !s.dauer) return { art: 'fehler', satz: 'Die Kühlung reicht nicht.', text: `${kwText(s.raum.waerme)} Wärme, ${kwText(s.raum.kuehlungMax)} Kühlung. Der Raum erwärmt sich um etwa ${zahl(s.anstieg, 1)} °C je Minute.` };
  const r = w || s;
  const max = r.raum.max;
  const rack = r.racks.find(q => q.id === r.raum.maxRack);
  const drueber = g => r.racks.filter(q => q.max > g + 0.05).length;
  if (max <= EMPFOHLEN[1] + 0.05) return { art: 'ok', satz: `Alle Schränke bleiben unter ${zahl(Math.max(Math.ceil(max + 0.01), Math.min(EMPFOHLEN[1], Math.ceil(max + 0.5))))} °C.`, text: `Wärmster Eintritt: ${GRAD(max)} an ${rack?.name}.` };
  if (max <= erlaubt + 0.05) return { art: 'warnung', satz: `${mehrzahl(drueber(EMPFOHLEN[1]), 'Schrank saugt', 'Schränke saugen')} Luft über ${EMPFOHLEN[1]} °C an.`, text: `Erlaubt bis ${erlaubt} °C (Klasse ${a.klasse}). Wärmster Eintritt: ${GRAD(max)} an ${rack?.name}.` };
  return { art: 'fehler', satz: `${mehrzahl(drueber(erlaubt), 'Schrank wird', 'Schränke werden')} zu warm.`, text: `Wärmster Eintritt: ${GRAD(max)} an ${rack?.name}. Erlaubt sind ${erlaubt} °C (Klasse ${a.klasse}).` };
}

export function Rechts() {
  const l = useLage();
  const x = useAuftrag(l?.k.auftrag);
  const v = useAuftrag(l?.k.verlauf?.auftrag);
  if (!l) return null;
  const { a, s, k } = l;
  const passt = x && x.schluessel === l.nr && x.stand;
  const w = passt ? x.stand.auswertung : null;
  const u = urteil(a, s, w);
  const r = w || s;
  return html`<${Spalte} seite="rechts" titel="Ergebnis" klasse="klima-rechts" rechts=${html`<${Guete} x=${x} passt=${passt} />`}>
    <div class=${klassen('klima-urteil', u.art)} role="status"><b>${u.satz}</b>${u.text && html`<span>${u.text}</span>`}</div>
    ${a.meldungen.map(t => html`<p class="klima-hinweis" key=${t}><${Symbol} name="info" />${t}</p>`)}
    ${k.ausfall && !a.fehler && html`<${AusfallErgebnis} l=${l} v=${v} />`}
    ${a.racks.length > 0 && !a.fehler && html`
      <div class="klima-zahlen">
        <${Kennzahl} eng name="Wärmster Eintritt" wert=${r.raum.max === null || (!w && !s.dauer) ? '–' : zahl(r.raum.max, 1)} einheit="°C" art=${u.art === 'info' ? '' : u.art} />
        <${Kennzahl} eng name="Abluft am Eintritt" wert=${!w && !s.dauer ? '–' : zahl(100 * r.raum.vermischung)} einheit="%" tipp="Anteil warmer Abluft in der angesaugten Luft. 0 % ist ideal." />
        <${Kennzahl} eng name="Wärme" wert=${zahl(r.raum.waerme, r.raum.waerme < 100 ? 1 : 0)} einheit="kW" />
        <${Kennzahl} eng name="Kühlung möglich" wert=${zahl(r.raum.kuehlungMax, r.raum.kuehlungMax < 100 ? 1 : 0)} einheit="kW" tipp="Bei der jetzigen Drehzahl der Ventilatoren und der jetzigen Rückluft. Steigt die Last, laufen die Ventilatoren schneller." art=${r.raum.kuehlungMax < r.raum.waerme * 0.99 ? 'fehler' : ''} />
      </div>
      <${Vorschlaege} l=${l} />
      <${Rangliste} l=${l} r=${r} w=${w} />
      ${(w?.kuehler || s.kuehler).length > 0 && html`<${Kuehler} liste=${w?.kuehler || s.kuehler} />`}
      <${Einzelheiten} l=${l} w=${w} stand=${passt ? x.stand : null} />`}
    ${a.kreise.length > 0 && html`<${Kreise} l=${l} />`}
  </${Spalte}>`;
}

/** Woher das Ergebnis kommt */
function Guete({ x, passt }) {
  const text = !passt ? 'Schätzung' : x.stand.fertig ? 'Simulation' : 'Vorschau';
  const tipp = !passt ? 'Schnellrechnung ohne Strömung. Die Simulation läuft oder ist nicht möglich.' : `Simulation für die Planung, ersetzt keine Abnahme. Typische Abweichung 1 bis 2 °C, oben im Schrank bis 4 °C.${x.stand.fertig ? '' : ' Grobes Gitter, das feine folgt.'}`;
  return html`<span class="marke" data-tipp=${tipp} data-tipp-breit tabindex="0">${text}</span>`;
}

function Vorschlaege({ l }) {
  const { projekt, raum, fall, s } = l;
  const liste = useMemo(() => vorschlaege(projekt, raum, fall, s), [projekt.schraenke, projekt.geraete, projekt.annahmen, raum, JSON.stringify(fall)]);
  if (!liste.length) return null;
  const los = v => {
    try {
      let p = projekt;
      for (const q of v.tun) p = ausfuehren(p, q.name, q.args).projekt;
    } catch (e) {
      melden(e.message, { art: 'fehler' });
      return;
    }
    if (!tunListe(v.tun, { titel: v.titel })) return;
    const rest = { ...fall };
    for (const n of Object.keys(v.probe || {})) delete rest[n];
    l.fallSetzen(rest, { ersetzen: true });
    melden(`${v.titel}: in die Planung übernommen.`, { art: 'ok' });
  };
  return html`<${Abschnitt} id="klima-vorschlaege" titel="Vorschläge">${liste.map(v => html`<div class="klima-vorschlag" key=${v.id}>
    <div class="reihe"><b class="dehnen">${v.titel}</b><span class="zahl klima-wirkung">${v.vorher === null ? '' : `${zahl(v.vorher)} → `}${zahl(v.nachher)} °C</span></div>
    <span class="leise">${v.text}</span>
    <div class="reihe">${v.probe && html`<${Knopf} klein onKlick=${() => l.fallSetzen(v.probe)}>Ausprobieren</${Knopf}>`}${v.tun && html`<${Knopf} klein art=${v.probe ? 'still' : 'neben'} onKlick=${() => los(v)}>Übernehmen</${Knopf}>`}</div></div>`)}
    <p class="leise klima-klein">Wirkung geschätzt für den wärmsten Eintritt.</p></${Abschnitt}>`;
}

/** Schränke nach Eintrittstemperatur */
function Rangliste({ l, r, w }) {
  const [alle, setzeAlle] = useState(false);
  useZ(s => s.auswahl);
  const s = skala('T', l.a, w);
  const liste = [...r.racks].sort((x, y) => y.max - x.max);
  const zeigen = alle ? liste : liste.slice(0, 8);
  const hin = q => {
    waehlen({ art: l.a.racks.find(x => x.id === q.id)?.reihe === null ? 'objekt' : 'platz', id: q.id });
    l.k.hinfliegen?.(q.id);
  };
  return html`<${Abschnitt} id="klima-rang" titel="Schränke nach Eintritt"><div class="klima-rang">${zeigen.map(q => {
    const an = istGewaehlt('platz', q.id) || istGewaehlt('objekt', q.id);
    const punkte = w ? [q.oben, q.mitte, q.unten] : [q.max, q.ein, q.ein];
    return html`<button type="button" key=${q.id} class=${klassen('klima-rack', an && 'an')} aria-pressed=${String(an)} onClick=${() => hin(q)} aria-label=${`${q.name}, wärmster Eintritt ${GRAD(q.max)}, Austritt ${GRAD(q.aus)}`}>
      <span class="klima-rack-bild" aria-hidden="true">${punkte.map(t => html`<i style=${`background:${css(s.farbe(t))}`} />`)}</span>
      <span class="dehnen"><b class="kuerzen">${q.name}</b><small>${zahl(q.watt / 1000, 1)} kW, Austritt ${zahl(q.aus)} °C</small></span>
      <b class=${klassen('zahl', q.stufe !== 'ok' && q.stufe)}>${GRAD(q.max)}</b></button>`;
  })}</div>
    ${liste.length > 8 && html`<${Knopf} art="still" klein onKlick=${() => setzeAlle(!alle)}>${alle ? 'Weniger zeigen' : `Alle ${liste.length} zeigen`}</${Knopf}>`}</${Abschnitt}>`;
}

function Kuehler({ liste }) {
  return html`<${Abschnitt} id="klima-kuehler" titel="Kühler">${liste.map(q => html`<div class="klima-kuehler" key=${q.id}>
    <div class="reihe"><span class="dehnen kuerzen">${q.name}</span><span class="zahl leise">${q.tot ? 'aus' : `${q.kw === undefined ? '' : `${zahl(q.kw, 1)} kW, `}${zahl(100 * q.auslastung)} %`}</span></div>
    <${Balken} name=${`Auslastung ${q.name}`} wert=${q.auslastung} art=${q.auslastung > 0.98 ? 'fehler' : q.auslastung > 0.9 ? 'warnung' : ''} />
    ${q.rein !== undefined && !q.tot && html`<small class="leise">${zahl(q.rein, 1)} °C auf ${zahl(q.zu, 1)} °C, ${zahl(q.v)} m³/h, Drehzahl ${zahl(100 * q.drehzahl)} %</small>`}</div>`)}</${Abschnitt}>`;
}

function AusfallErgebnis({ l, v }) {
  const { a, k } = l;
  const punkte = v?.ende?.zeiten || null;
  const kritisch = v?.ende?.kritisch;
  const erster = kritisch && Object.entries(kritisch).filter(([, t]) => t !== null).sort((x, y) => x[1] - y[1])[0];
  const name = id => a.racks.find(q => q.id === id)?.name || '';
  const was = k.ausfall.art === 'strom' ? 'Strom der Kühlung' : k.ausfall.art === 'wasser' ? 'Kälteerzeugung' : [...a.kuehler, ...a.umluft, ...a.racks.map(q => q.rueck).filter(Boolean)].filter(q => k.ausfall.ids.includes(q.id)).map(q => q.name).join(', ');
  const schon = erster && erster[1] === 0;
  return html`<section class="klima-ausfall"><b>Ausfall: ${was}</b>
    ${!v || v.status === 'laeuft' ? html`<span class="leise">Rechnet den Verlauf, ${prozent(v?.anteil || 0)}</span><${Balken} name="Fortschritt" wert=${v?.anteil || 0} />`
      : v.status === 'fehler' ? html`<span class="fehler">${v.text}</span>`
      : html`<span class=${klassen('klima-frist', erster ? 'fehler' : 'ok')}>${schon ? `${name(erster[0])} liegt schon vor dem Ausfall über ${KRITISCH} °C.` : erster ? `${name(erster[0])} erreicht ${KRITISCH} °C nach ${dauerText(erster[1])}.` : `Alle Schränke bleiben ${Math.round(v.ende.dauer / 60)} Minuten unter ${KRITISCH} °C.`}</span>`}
    ${punkte && html`<${Linien} titel="Wärmster Eintritt" x=${punkte.map(p => p.t)} xName="Zeit" xText=${t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`} einheit="°C" ab0=${false} hoehe=${170} grenzen=${[{ name: 'Grenze', wert: KRITISCH }]}
      reihen=${[{ name: 'Wärmster Schrank', farbe: 'var(--warm)', werte: punkte.map(p => Math.max(...p.racks.map(q => q.max))) }, { name: 'Mittel', farbe: 'var(--kalt)', werte: punkte.map(p => p.racks.reduce((x, q) => x + q.ein, 0) / p.racks.length) }]} />`}
  </section>`;
}

function Einzelheiten({ l, w, stand }) {
  const { a, raum } = l;
  const zeile = (name, wert, tipp) => html`<div class="klima-wert"><span>${name}${tipp && html`<${Info} text=${tipp} />`}</span><b class="zahl">${wert}</b></div>`;
  return html`<${Abschnitt} id="klima-genau" titel="Einzelheiten" offen=${false}>
    <${Auswahl} name="Klasse der IT-Geräte" wert=${raum.klima?.klasse || 'A1'} optionen=${Object.entries(KLASSEN).map(([n, [u, o]]) => ({ wert: n, name: `${n}, ${u} bis ${o} °C` }))} onWert=${v => tunListe([{ name: 'klima.klasse', args: { raum: raum.id, klasse: v } }])} tipp="Erlaubte Eintrittstemperatur nach ASHRAE. Empfohlen sind immer 18 bis 27 °C." />
    ${w && html`${zeile('Zuluftgüte', prozent(w.raum.zuluftguete), '100 %: Alle Eintritte liegen im empfohlenen Bereich. Berechnet nach dem Rack Cooling Index.')}
      ${zeile('Luftbilanz', prozent(w.raum.luftbilanz), 'Luft der Geräte durch Luft der Kühler. Über 100 % saugen Geräte Abluft an, weit unter 100 % läuft Kaltluft ungenutzt um. Berechnet nach dem Return Temperature Index.')}
      ${zeile('Luft der Geräte', `${zahl(w.raum.luftRacks)} m³/h`)}${zeile('Luft der Kühler', `${zahl(w.raum.luftKuehler)} m³/h`)}`}
    ${stand && html`${zeile('Restfehler Energie', `${zahl(100 * stand.fehler.energie, 1)} %`)}${zeile('Restfehler Luftmenge', `${zahl(100 * stand.fehler.masse, 2)} %`)}${zeile('Schwankung', `${zahl(stand.fehler.unruhe, 1)} °C`, 'So stark pendeln die Eintrittstemperaturen am Ende der Rechnung. In offenen Räumen kommt die Luft nie ganz zur Ruhe.')}
      ${zeile('Rechengitter', `${zahl(stand.zellen)} Zellen, ${zahl(stand.h * 100)} cm`)}${zeile('Rechenzeit', `${zahl(stand.ms / 1000, 1)} s`)}`}
    <p class="leise klima-klein">Simulation für die Planung, ersetzt keine Abnahme. ${mehrzahl(a.racks.length, 'Schrank', 'Schränke')}, ${mehrzahl(a.kuehler.length + a.umluft.length, 'Kühler', 'Kühler')}.</p>
  </${Abschnitt}>`;
}

function Kreise({ l }) {
  return html`<${Abschnitt} id="klima-kreise" titel="Eigener Kühlkreis">${l.a.kreise.map(q => html`<div class="klima-kuehler" key=${q.id}><div class="reihe"><span class="dehnen kuerzen">${q.name}</span><span class="zahl leise">${zahl(q.watt / 1000, 1)} von ${zahl(q.kw, 1)} kW</span></div><${Balken} name=${`Auslastung ${q.name}`} wert=${q.kw ? q.watt / 1000 / q.kw : 1} art=${q.watt / 1000 > q.kw ? 'fehler' : ''} /></div>`)}</${Abschnitt}>`;
}
