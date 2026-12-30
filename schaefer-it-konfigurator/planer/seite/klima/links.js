/* Modul Klima, linke Spalte: Lastfall einstellen, Ausfälle, gespeicherte Lastfälle, Umluftgeräte */
import { warmgangMoeglich } from '../../kern/luft/aufgabe.js';
import { FALL } from '../../kern/luft/fall.js';
import { gaenge } from '../../../werkzeug/bau/raumplan.js';
import { raumWerte } from '../../kern/bruecke.js';
import { annahmenVon } from '../../kern/modell.js';
import { zahl } from '../format.js';
import { Abschnitt, Auswahl, Knopf, Regler, Schalter, Spalte, Wahl, ZahlFeld, Zeile, eingeben, html, useMemo } from '../ui.js';
import { istGewaehlt, melden, tun, useZ } from '../zustand.js';
import { kSetzen, sauber, tSetzen, useLage } from './lage.js';
import { abbrechen } from './rechner.js';

export function Links() {
  const l = useLage();
  if (!l) return null;
  const { projekt, raum, fall, geaendert, a } = l;
  return html`<${Spalte} seite="links" titel="Lastfall" klasse="klima-links" rechts=${geaendert && html`<${Knopf} art="still" klein symbol="rueck" tipp="Alles wie geplant" onKlick=${() => l.fallSetzen({}, { ersetzen: true })}>Zurück</${Knopf}>`} unten=${html`<${Unten} l=${l} />`}>
    <${Gespeichert} l=${l} />
    <${Betrieb} l=${l} />
    ${a.racks.length > 0 && html`<${LastJeSchrank} l=${l} />`}
    ${(a.kuehler.length > 0 || a.umluft.length > 0 || a.racks.some(q => q.rueck)) && html`<${Ausfall} l=${l} />`}
    ${raum.doppelboden > 0 && html`<${Umluft} l=${l} fall=${fall} projekt=${projekt} />`}
  </${Spalte}>`;
}

const speichern = async l => {
  const name = await eingeben({ titel: 'Lastfall speichern', name: 'Name', wert: '', ja: 'Speichern' });
  if (!name) return;
  const stand = l.k.auftrag?.stand;
  const w = stand && l.k.auftrag.schluessel === l.nr ? stand.auswertung.raum : l.s.raum;
  const kuehler = stand && l.k.auftrag.schluessel === l.nr ? stand.auswertung.kuehler : l.s.kuehler;
  const id = tun('klima.fall.speichern', { raum: l.raum.id, name, fall: l.fall, werte: l.s.dauer ? { max: w.max, mittel: w.mittel, auslastung: Math.max(0, ...kuehler.map(q => q.auslastung)), zuluft: w.zuluft, waerme: w.waerme } : undefined });
  if (id) {
    l.setze({ geladen: { ...l.ansicht.geladen, [l.raum.id]: id } });
    melden(`Lastfall „${name}“ gespeichert.`, { art: 'ok' });
  }
};

/** Gespeicherte Lastfälle: laden, vergleichen, löschen */
function Gespeichert({ l }) {
  const { raum, ansicht } = l;
  const faelle = raum.klima?.faelle || [];
  const jetzt = JSON.stringify(sauber(l.fall));
  const laden = (id, fall) => {
    l.fallSetzen(fall, { ersetzen: true });
    l.setze({ geladen: { ...ansicht.geladen, [raum.id]: id } });
  };
  const vergleich = ansicht.mitVergleich[raum.id] || '';
  const setzeVergleich = id => l.setze({ mitVergleich: { ...ansicht.mitVergleich, [raum.id]: id } });
  return html`<${Abschnitt} id="klima-faelle" titel="Lastfälle" rechts=${html`<${Knopf} art="still" klein symbol="plus" tipp="Diesen Lastfall speichern" onKlick=${() => speichern(l)} />`}>
    <div class="klima-faelle" role="list">
      <${FallZeile} name="Wie geplant" an=${jetzt === '{}'} onKlick=${() => laden('', {})} />
      ${faelle.map(f => html`<${FallZeile} key=${f.id} name=${f.name} werte=${f.werte} an=${JSON.stringify(sauber(f.fall)) === jetzt} onKlick=${() => laden(f.id, sauber(f.fall))}
        weg=${() => { tun('klima.fall.loeschen', { raum: raum.id, fall: f.id }); if (vergleich === f.id) setzeVergleich(''); }} />`)}
    </div>
    ${(faelle.length > 0 || jetzt !== '{}') && html`<${Auswahl} name="Vergleichen mit" wert=${vergleich} onWert=${setzeVergleich} tipp="Zeigt im Bild den Unterschied: rot ist wärmer, blau ist kühler als der andere Lastfall."
      optionen=${[{ wert: '', name: 'Kein Vergleich' }, { wert: 'planung', name: 'Wie geplant' }, ...faelle.map(f => ({ wert: f.id, name: f.name }))]} />`}
  </${Abschnitt}>`;
}
const FallZeile = ({ name, werte, an, onKlick, weg }) => html`<div class=${`klima-fall${an ? ' an' : ''}`} role="listitem"><button type="button" aria-pressed=${String(an)} onClick=${onKlick}><span class="kuerzen">${name}</span>${werte && html`<b class="zahl">${zahl(werte.max, 1)} °C</b>`}</button>
  ${weg && html`<${Knopf} art="still" klein symbol="papierkorb" tipp="Löschen" onKlick=${weg} />`}</div>`;

/** Last, Temperaturen, Luftführung */
function Betrieb({ l }) {
  const { raum, projekt, fall, a } = l;
  const w = useMemo(() => raumWerte(projekt, raum), [projekt.schraenke, raum]);
  const kaltgang = useMemo(() => gaenge(w.plan, w).some(g => g.passt), [w]);
  const warmgang = useMemo(() => warmgangMoeglich(projekt, raum), [projekt.schraenke, raum]);
  const f = { ...FALL, ...fall };
  const zuluft = f.zuluft ?? annahmenVon(projekt).zuluft;
  const geplant = raum.klima?.luefter ?? 0;
  const luefter = f.luefter ?? geplant;
  const drehzahl = v => l.fallSetzen({ luefter: v === geplant ? undefined : v });
  const einhausung = f.einhausung ?? raum.w.einhausung;
  const dicht = a.racks.length ? a.racks.every(q => q.schott && !q.offen) : raum.w.schottung === 'ja';
  const dx = a.kuehler.some(q => q.produkt === 'sidecooler-dx');
  const wasser = a.kuehler.some(q => q.produkt !== 'sidecooler-dx') || a.umluft.length > 0 || a.racks.some(q => q.rueck);
  return html`<${Abschnitt} id="klima-betrieb" titel="Was wäre, wenn">
    <${Regler} name="IT-Last" wert=${f.last} min=${0} max=${200} schritt=${5} anzeige=${v => `${zahl(v)} %`} tipp="100 % ist die typische Leistung der geplanten Geräte." onWert=${v => l.fallSetzen({ last: v })} />
    <${Regler} name="Zuluft der Kühler" wert=${zuluft} min=${14} max=${32} schritt=${0.5} anzeige=${v => `${zahl(v, v % 1 ? 1 : 0)} °C`} onWert=${v => l.fallSetzen({ zuluft: v === annahmenVon(projekt).zuluft ? undefined : v })} />
    ${wasser && html`<${Regler} name="Kühlwasser im Vorlauf" wert=${f.wasser} min=${6} max=${26} schritt=${0.5} anzeige=${v => `${zahl(v, v % 1 ? 1 : 0)} °C`} onWert=${v => l.fallSetzen({ wasser: v })} />`}
    ${dx && html`<${Regler} name="Außenluft" wert=${f.aussen} min=${-15} max=${43} anzeige=${v => `${zahl(v)} °C`} onWert=${v => l.fallSetzen({ aussen: v })} />`}
    ${a.kuehler.length > 0 && html`<${Schalter} name="Drehzahl automatisch" an=${!luefter} tipp="Automatisch liefern die Kühler etwa 10 % mehr Luft, als die Geräte ansaugen." onWert=${an => drehzahl(an ? 0 : geplant || 80)} />
      ${luefter > 0 && html`<${Regler} name="Drehzahl der Kühler" wert=${luefter} min=${30} max=${100} schritt=${5} anzeige=${v => `${zahl(v)} %`} onWert=${drehzahl} />`}`}
    ${raum.reihen.length > 1 && html`<${Wahl} name="Einhausung" wert=${einhausung} optionen=${[{ wert: 'ohne', name: 'Offen' }, { wert: 'kalt', name: 'Kaltgang', aus: !kaltgang, tipp: kaltgang ? undefined : 'Dafür müssen sich zwei gleich lange Reihen gegenüberstehen.' }, { wert: 'warm', name: 'Warmgang', aus: !warmgang, tipp: warmgang ? undefined : 'Dafür müssen zwei Reihen Rücken an Rücken stehen.' }]} onWert=${v => l.fallSetzen({ einhausung: v === raum.w.einhausung ? undefined : v })} />`}
    <${Wahl} name="Blindblenden und Schottung" wert=${f.schottung ?? (dicht ? 'ja' : 'nein')} optionen=${[{ wert: 'ja', name: 'Vorhanden' }, { wert: 'nein', name: 'Fehlen' }]} onWert=${v => l.fallSetzen({ schottung: v === (dicht ? 'ja' : 'nein') && f.schottung === null ? undefined : v })} />
    ${a.kuehler.length > 0 && html`<${Auswahl} name="Kühler regeln auf" wert=${f.regel} optionen=${[{ wert: 'zuluft', name: 'Zuluft' }, { wert: 'rueckluft', name: 'Rückluft' }]} onWert=${v => l.fallSetzen({ regel: v })} tipp="Rückluft: Der Kühler hält die angesaugte Luft 11 °C über der Zuluft." />`}
  </${Abschnitt}>`;
}

/** Last je Bauart, dazu der gewählte Schrank einzeln */
function LastJeSchrank({ l }) {
  const { a, fall } = l;
  useZ(s => s.auswahl);
  const je = fall.lastJe || {};
  const grund = fall.last ?? 100;
  const typen = [...new Map(a.racks.map(q => [q.typ, q])).values()].map(q => ({ typ: q.typ, name: q.typName, ids: a.racks.filter(x => x.typ === q.typ).map(x => x.id) }));
  const gewaehlt = a.racks.find(q => istGewaehlt('platz', q.id) || istGewaehlt('objekt', q.id));
  const setze = (ids, v) => {
    const neu = { ...je };
    for (const id of ids) {
      if (v === grund) delete neu[id];
      else neu[id] = v;
    }
    l.fallSetzen({ lastJe: neu });
  };
  return html`<${Abschnitt} id="klima-last" titel="Last je Schrank" offen=${false}>
    ${gewaehlt && html`<${Regler} name=${`${gewaehlt.name} (${gewaehlt.typName})`} wert=${je[gewaehlt.id] ?? grund} min=${0} max=${200} schritt=${5} anzeige=${v => `${zahl(v)} %`} onWert=${v => setze([gewaehlt.id], v)} />`}
    ${typen.map(t => {
      const werte = [...new Set(t.ids.map(id => je[id] ?? grund))];
      return html`<${Regler} key=${t.typ} name=${`${t.name} (${t.ids.length})`} wert=${werte[0]} min=${0} max=${200} schritt=${5} anzeige=${v => (werte.length > 1 ? 'verschieden' : `${zahl(v)} %`)} onWert=${v => setze(t.ids, v)} />`;
    })}
    <p class="leise klima-klein">Ein Schrank einzeln: im Bild anklicken.</p>
  </${Abschnitt}>`;
}

export function ausfallWaehlen(l, ausfall) {
  if (l.k.verlauf) abbrechen(l.k.verlauf.auftrag);
  tSetzen(0);
  kSetzen({ ausfall, verlauf: null, spielt: Boolean(ausfall) });
}
function Ausfall({ l }) {
  const { a, k } = l;
  const kuehler = [...a.kuehler, ...a.umluft, ...a.racks.map(q => q.rueck).filter(Boolean)];
  const an = (art, id) => k.ausfall?.art === art && (!id || k.ausfall.ids.includes(id));
  const wechseln = id => {
    const alt = k.ausfall?.art === 'kuehler' ? k.ausfall.ids : [];
    const ids = alt.includes(id) ? alt.filter(x => x !== id) : [...alt, id];
    ausfallWaehlen(l, ids.length ? { art: 'kuehler', ids } : null);
  };
  return html`<${Abschnitt} id="klima-ausfall" titel="Ausfall" rechts=${k.ausfall && html`<${Knopf} art="still" klein onKlick=${() => ausfallWaehlen(l, null)}>Beenden</${Knopf}>`}>
    <div class="klima-chips">
      <button type="button" class="klima-chip" aria-pressed=${String(an('strom'))} data-tipp="Kühler stehen, die Server laufen auf der USV weiter." data-tipp-breit onClick=${() => ausfallWaehlen(l, an('strom') ? null : { art: 'strom' })}>Strom</button>
      <button type="button" class="klima-chip" aria-pressed=${String(an('wasser'))} data-tipp="Die Kälteerzeugung steht, die Lüfter der Kühler laufen weiter." data-tipp-breit onClick=${() => ausfallWaehlen(l, an('wasser') ? null : { art: 'wasser' })}>Kälteerzeugung</button>
      ${kuehler.map(q => html`<button type="button" key=${q.id} class="klima-chip" aria-pressed=${String(an('kuehler', q.id))} onClick=${() => wechseln(q.id)}>${q.name}</button>`)}
    </div>
  </${Abschnitt}>`;
}

/** Umluftgeräte mit Luft durch den Doppelboden */
function Umluft({ l }) {
  const { raum, fall } = l;
  const geraete = raum.klima?.geraete || [];
  const neu = async () => {
    const kw = await eingeben({ titel: 'Umluftgerät ergänzen', name: 'Kühlleistung in kW', wert: '30', ja: 'Ergänzen' });
    const wert = Number(String(kw || '').replace(',', '.'));
    if (kw == null) return;
    if (!(wert >= 1 && wert <= 500)) { melden('Bitte eine Kühlleistung zwischen 1 und 500 kW eingeben.', { art: 'fehler' }); return; }
    const id = tun('klima.geraet.neu', { raum: raum.id, name: `Umluftgerät ${geraete.length + 1}`, kw: wert, m3h: Math.round(wert * 270 / 100) * 100 });
    if (id) melden('Umluftgerät ergänzt. Es bläst durch Lochplatten vor den Schränken.', { art: 'ok' });
  };
  const aendern = (id, patch) => tun('klima.geraet.aendern', { raum: raum.id, geraet: id, ...patch });
  return html`<${Abschnitt} id="klima-umluft" titel="Luft durch den Doppelboden" offen=${geraete.length > 0} rechts=${html`<${Knopf} art="still" klein symbol="plus" tipp="Umluftgerät ergänzen" onKlick=${neu} />`}>
    ${!geraete.length && html`<p class="leise klima-klein">Umluftgeräte blasen kalte Luft durch Lochplatten vor die Schränke.</p>`}
    ${geraete.map(g => html`<div class="klima-geraet" key=${g.id}><${Zeile} titel=${g.name} rechts=${html`<${Knopf} art="still" klein symbol="papierkorb" tipp="Löschen" onKlick=${() => tun('klima.geraet.loeschen', { raum: raum.id, geraet: g.id })} />`} />
      <${ZahlFeld} name="Leistung" wert=${g.kw} einheit="kW" min=${1} max=${500} onWert=${v => aendern(g.id, { kw: v })} /><${ZahlFeld} name="Luftmenge" wert=${g.m3h} einheit="m³/h" min=${500} max=${100000} schritt=${500} onWert=${v => aendern(g.id, { m3h: v })} />
      <${ZahlFeld} name="Lage von links" wert=${g.x + raum.breite / 2} einheit="mm" min=${0} max=${raum.breite} schritt=${100} onWert=${v => aendern(g.id, { x: v - raum.breite / 2 })} /><${ZahlFeld} name="Lage von hinten" wert=${g.z + raum.tiefe / 2} einheit="mm" min=${0} max=${raum.tiefe} schritt=${100} onWert=${v => aendern(g.id, { z: v - raum.tiefe / 2 })} /></div>`)}
    ${geraete.length > 0 && html`<${Regler} name="Freier Querschnitt der Lochplatten" wert=${fall.platten ?? FALL.platten} min=${10} max=${60} schritt=${5} anzeige=${v => `${zahl(v)} %`} onWert=${v => l.fallSetzen({ platten: v })} />`}
  </${Abschnitt}>`;
}

function Unten({ l }) {
  const { fall, raum, geaendert } = l;
  const args = { raum: raum.id };
  if (fall.zuluft !== undefined && fall.zuluft !== null) args.zuluft = fall.zuluft;
  if (fall.luefter !== undefined && fall.luefter !== null) args.luefter = fall.luefter;
  if (fall.einhausung === 'kalt' || fall.einhausung === 'ohne') args.einhausung = fall.einhausung;
  if (fall.schottung) args.schottung = fall.schottung;
  const geht = Object.keys(args).length > 1;
  const los = () => {
    if (!tun('klima.uebernehmen', args)) return;
    const rest = { ...fall };
    for (const n of Object.keys(args)) delete rest[n];
    l.fallSetzen(rest, { ersetzen: true });
    melden('In die Planung übernommen.', { art: 'ok' });
  };
  return html`<div class="stapel eng"><${Knopf} art="haupt" aus=${!geht} onKlick=${los}>In die Planung übernehmen</${Knopf}>
    <span class="leise klima-klein">${geht ? 'Übernimmt Zuluft, Drehzahl, Einhausung und Blenden.' : geaendert ? 'Last und Wasser sind nur Annahmen für diesen Lastfall.' : 'Der Lastfall entspricht der Planung.'}</span></div>`;
}
