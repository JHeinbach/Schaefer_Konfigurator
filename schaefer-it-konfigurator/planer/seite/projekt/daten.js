/* =====================================================================
   Rechte Spalte der Projektübersicht: nächste Schritte, Projektdaten, Annahmen, Verlauf
   ---------------------------------------------------------------------
   <Rechts />            Spalte „Projektdaten“
   feldZeigen(feld)      Spalte und Abschnitt öffnen und das Feld anwählen (kunde, ort …)
   ===================================================================== */
import { Abschnitt, Auswahl, html, Knopf, Spalte, Symbol, TextFeld, useState, ZahlFeld } from '../ui.js';
import { ansichtSetzen, setzen, tun, useProjekt, waehlen } from '../zustand.js';
import { ANNAHMEN, STATUS } from '../../kern/modell.js';
import { naechsteSchritte } from '../../kern/projekt/schritte.js';
import { Verlauf } from './verlauf.js';

export function feldZeigen(feld) {
  ansichtSetzen('abschnitte', { 'projekt-daten': true });
  // In schmalen Fenstern ist die Spalte eine Schublade
  if (innerWidth <= 980) ansichtSetzen('allgemein', { lade: 'rechts' });
  setTimeout(() => document.querySelector(`[data-feld="${feld}"] input`)?.focus(), 60);
}

/* ---------- Nächste Schritte ---------- */
function gehe(ziel) {
  if (ziel.feld) {
    feldZeigen(ziel.feld);
    return;
  }
  setzen({ modul: ziel.modul, ...(ziel.raum ? { raumId: ziel.raum } : {}), ...(ziel.schrank ? { schrankId: ziel.schrank } : {}), auswahl: [] });
  if (ziel.schrank) waehlen({ art: 'schrank', id: ziel.schrank });
}
function Schritte({ p, automatisch }) {
  const [neu, setzeNeu] = useState('');
  const dazu = () => {
    if (!neu.trim()) return;
    if (tun('schritt.neu', { titel: neu })) setzeNeu('');
  };
  return html`<ul class="schritte">
    ${automatisch.map(s => html`<li key=${s.id} class=${s.fertig ? 'fertig' : ''}><i class=${`haken ${s.fertig ? 'an' : ''}`}>${s.fertig && html`<${Symbol} name="haken" />`}</i>
      <button type="button" class="schritt-ziel" onClick=${() => gehe(s.ziel)}><span>${s.titel}</span>${!s.fertig && s.text && html`<small>${s.text}</small>`}</button>${!s.fertig && html`<${Symbol} name="pfeilrechts" />`}</li>`)}
    ${p.schritte.map(s => html`<li key=${s.id} class=${s.fertig ? 'fertig' : ''}><button type="button" role="checkbox" aria-checked=${String(s.fertig)} aria-label=${s.titel} class=${`haken ${s.fertig ? 'an' : ''}`} onClick=${() => tun('schritt.aendern', { schritt: s.id, fertig: !s.fertig })}>${s.fertig && html`<${Symbol} name="haken" />`}</button>
      <span class="schritt-eigen">${s.titel}</span><${Knopf} art="still" klein symbol="zu" tipp="Aufgabe löschen" tippLage="links" onKlick=${() => tun('schritt.loeschen', { schritt: s.id })} /></li>`)}</ul>
    <form class="schritt-neu" onSubmit=${e => { e.preventDefault(); dazu(); }}><${TextFeld} sofort symbol="plus" max=${200} platzhalter="Eigene Aufgabe" aria-label="Eigene Aufgabe" wert=${neu} onWert=${setzeNeu} /></form>`;
}

/* ---------- Annahmen ---------- */
/** Anteile werden in Prozent gezeigt */
const anteil = a => a.max <= 1;
function Annahme({ p, k, a }) {
  const eigener = p.annahmen[k];
  const f = anteil(a) ? 100 : 1;
  const rund = v => Number((v * f).toFixed(4));
  const spanne = a.max - a.min;
  return html`<div class="annahme"><${ZahlFeld} name=${a.name} einheit=${anteil(a) ? '%' : a.einheit} breite=${a.einheit.length > 4 ? 124 : 96} min=${rund(a.min)} max=${rund(a.max)} schritt=${anteil(a) ? 1 : spanne <= 2 ? 0.01 : 1} stellen=${anteil(a) ? 0 : spanne <= 2 ? 2 : spanne <= 100 ? 1 : 0}
      wert=${rund(eigener ?? a.wert)} onWert=${v => tun('projekt.annahme', { name: k, wert: v / f })} />
    <span class="annahme-quelle">${eigener == null ? a.quelle : html`Eigener Wert. <button type="button" class="textknopf" onClick=${() => tun('projekt.annahme', { name: k })}>Zurücksetzen</button>`}</span></div>`;
}

export function Rechts() {
  const p = useProjekt();
  const setze = feld => wert => tun('projekt.aendern', { [feld]: wert });
  const automatisch = naechsteSchritte(p);
  const offen = [...automatisch, ...p.schritte].filter(s => !s.fertig).length;
  const eigene = Object.keys(p.annahmen).length;
  return html`<${Spalte} seite="rechts" titel="Projektdaten">
    <${Abschnitt} id="projekt-schritte" titel="Nächste Schritte" rechts=${html`<span class="leise zahl">${offen ? `${offen} offen` : 'erledigt'}</span>`}><${Schritte} p=${p} automatisch=${automatisch} /></${Abschnitt}>
    <${Abschnitt} id="projekt-daten" titel="Angaben">
      <div data-feld="kunde"><${TextFeld} name="Kunde" max=${120} wert=${p.kunde} onWert=${setze('kunde')} /></div>
      <div data-feld="ort"><${TextFeld} name="Ort" max=${120} wert=${p.ort} onWert=${setze('ort')} /></div>
      <${Auswahl} name="Status" wert=${p.status} optionen=${STATUS} onWert=${setze('status')} />
      <${TextFeld} name="Notiz" mehrzeilig max=${5000} wert=${p.notiz} onWert=${setze('notiz')} />
    </${Abschnitt}>
    <${Abschnitt} id="projekt-annahmen" titel="Annahmen" offen=${false} rechts=${eigene > 0 && html`<span class="leise">${eigene} geändert</span>`}>${Object.entries(ANNAHMEN).map(([k, a]) => html`<${Annahme} key=${k} p=${p} k=${k} a=${a} />`)}</${Abschnitt}>
    <${Abschnitt} id="projekt-verlauf" titel="Verlauf" offen=${false}><${Verlauf} /></${Abschnitt}>
  </${Spalte}>`;
}
