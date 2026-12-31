/* =====================================================================
   Bausteine der Oberfläche (Aussehen: stil.css)
   ---------------------------------------------------------------------
   1. Symbol, Knopf        2. Felder: TextFeld, ZahlFeld, Auswahl, Wahl, Schalter, Regler, Farbwahl
   3. Karte, Abschnitt, Zeile, Marke, Kennzahl, Balken, Leer, Lader, Tabelle, Register, Spalte
   4. Dialog, fragen(), eingeben(), Menü (MenueFlaeche wird einmal in app.js gezeichnet)
   5. Hilfen: useTasten, useGroesse, useVerzoegert, Ziehen (ziehen)
   Alle Bausteine geben Änderungen über onWert(neuerWert) weiter.
   ===================================================================== */
import { html, render, Component, createContext, useCallback, useContext, useEffect, useErrorBoundary, useLayoutEffect, useMemo, useReducer, useRef, useState } from '../vendor/preact.js';
import { SYMBOLE } from './symbole.js';
import { zahl, zahlLesen } from './format.js';
import { ansichtSetzen, dialog, setzen, useZ, z } from './zustand.js';

export { html, render, Component, createContext, useCallback, useContext, useEffect, useErrorBoundary, useLayoutEffect, useMemo, useReducer, useRef, useState };
export const klassen = (...l) => l.filter(Boolean).join(' ');
let laufend = 0;
/** Feste Kennung für aria-Verweise */
export const useKennung = (vor = 'k') => useMemo(() => `${vor}${++laufend}`, []);

/* ---------- 1. Symbol, Knopf ---------- */
export const Symbol = ({ name, groesse, klasse }) => html`<svg class=${klassen('sym', klasse)} viewBox="0 0 24 24" aria-hidden="true" style=${groesse ? `width:${groesse}px;height:${groesse}px` : undefined} dangerouslySetInnerHTML=${{ __html: SYMBOLE[name] || SYMBOLE.info }} />`;

/** art: haupt | neben | still; ohne Text (nur symbol) bitte tipp angeben, das ist zugleich der Name für Vorleseprogramme */
export function Knopf({ art = 'neben', symbol, symbolNach, klein, gross, gefahr, an, aus, tipp, tippLage, taste, klasse, onKlick, onClick, typ = 'button', laedt, children, ...rest }) {
  const text = children != null && children !== false && !(Array.isArray(children) && !children.length);
  return html`<button type=${typ} class=${klassen('knopf', art, klein && 'klein', gross && 'gross', gefahr && 'gefahr', !text && 'nur', klasse)} disabled=${aus || laedt} aria-pressed=${an == null ? undefined : String(!!an)}
    aria-label=${text ? undefined : tipp} data-tipp=${tipp ? (taste ? `${tipp}  ${taste}` : tipp) : undefined} data-tipp-lage=${tippLage} onClick=${onKlick || onClick} ...${rest}>
    ${laedt ? html`<span class="dreher" />` : symbol && html`<${Symbol} name=${symbol} />`}${text && html`<span>${children}</span>`}${symbolNach && html`<${Symbol} name=${symbolNach} />`}</button>`;
}

/* ---------- 2. Felder ---------- */
/** Rahmen mit Beschriftung. quer = Name links, Eingabe rechts */
export function Feld({ name, hinweis, tipp, quer, fuer, klasse, children }) {
  return html`<div class=${klassen('feld', quer && 'quer', klasse)}>
    ${name && html`<label class="feld-name" for=${fuer}><span>${name}</span>${tipp && html`<${Info} text=${tipp} />`}</label>`}
    ${children}${hinweis && html`<span class="feld-hinweis">${hinweis}</span>`}</div>`;
}
/** Kleines i mit Erklärung */
export const Info = ({ text, lage }) => html`<span class="info-punkt" tabindex="0" role="note" aria-label=${text} data-tipp=${text} data-tipp-breit data-tipp-lage=${lage}><${Symbol} name="info" groesse=${14} /></span>`;

/** Text; übernimmt bei Enter oder beim Verlassen, sofort = bei jedem Zeichen */
export function TextFeld({ name, wert = '', onWert, platzhalter, mehrzeilig, sofort, symbol, hinweis, tipp, quer, autofokus, typ = 'text', max = 200, klasse, aus, ...rest }) {
  const [t, setzeT] = useState(null), id = useKennung('t'), feld = useRef();
  const geben = v => { setzeT(null); if (v !== wert) onWert?.(v); };
  useEffect(() => { if (autofokus) { feld.current?.focus(); feld.current?.select?.(); } }, []);
  const eig = {
    id, ref: feld, 'data-ruhig': t == null ? '1' : undefined, value: t ?? wert, placeholder: platzhalter, maxLength: max, disabled: aus,
    onInput: e => { const v = e.currentTarget.value; if (sofort) { setzeT(null); onWert?.(v); } else setzeT(v); },
    onBlur: () => { if (t != null) geben(t); },
    onKeyDown: e => { if (e.key === 'Enter' && !mehrzeilig && t != null) geben(t); if (e.key === 'Escape' && t != null) { e.stopPropagation(); setzeT(null); } },
    ...rest,
  };
  const inhalt = html`<span class=${klassen('eingabe', mehrzeilig && 'mehrzeilig')}>${symbol && html`<${Symbol} name=${symbol} />`}${mehrzeilig ? html`<textarea ...${eig} />` : html`<input type=${typ} autocomplete="off" ...${eig} />`}</span>`;
  return name || hinweis ? html`<${Feld} name=${name} hinweis=${hinweis} tipp=${tipp} quer=${quer} fuer=${id} klasse=${klasse}>${inhalt}</${Feld}>` : inhalt;
}
/** Zahl mit Einheit. Versteht „1,5“, „2 m“ (bei mm) und „600+40“; Pfeiltasten ändern um schritt, mit Umschalt um das Zehnfache */
export function ZahlFeld({ name, wert, onWert, einheit = '', min = -Infinity, max = Infinity, schritt = 1, stellen, leer, platzhalter, hinweis, tipp, quer = true, breite = 104, aus, klasse }) {
  const [t, setzeT] = useState(null), id = useKennung('z');
  const st = stellen ?? (String(schritt).split('.')[1]?.length || 0);
  const passt = n => Math.min(max, Math.max(min, Number(n.toFixed(6))));
  const gelesen = t == null ? wert : t.trim() === '' && leer ? null : zahlLesen(t, { einheit });
  const falsch = t != null && gelesen == null && !(leer && t.trim() === '');
  const geben = () => { if (t == null) return; setzeT(null); if (falsch) return; const n = gelesen == null ? null : passt(gelesen); if (n !== wert) onWert?.(n); };
  const stufe = (e, r) => { e.preventDefault(); const n = passt((Number(gelesen ?? wert) || 0) + r * schritt * (e.shiftKey ? 10 : 1)); setzeT(null); if (n !== wert) onWert?.(n); };
  const anzeige = t ?? (wert == null || wert === '' ? '' : zahl(Number(wert), Number.isInteger(Number(wert)) ? Math.min(st, 0) || 0 : Math.max(st, 1)));
  const inhalt = html`<span class=${klassen('eingabe zahlfeld', falsch && 'ungueltig')} style=${quer && name ? `width:${breite}px` : undefined}>
    <input id=${id} type="text" inputmode="decimal" autocomplete="off" value=${anzeige} placeholder=${platzhalter} disabled=${aus} data-ruhig=${t == null ? '1' : undefined} aria-invalid=${falsch || undefined}
      onFocus=${e => e.currentTarget.select()} onInput=${e => setzeT(e.currentTarget.value)} onBlur=${geben}
      onKeyDown=${e => { if (e.key === 'Enter') geben(); else if (e.key === 'ArrowUp') stufe(e, 1); else if (e.key === 'ArrowDown') stufe(e, -1); else if (e.key === 'Escape' && t != null) { e.stopPropagation(); setzeT(null); } }} />
    ${einheit && html`<span class="einheit">${einheit}</span>`}</span>`;
  return name ? html`<${Feld} name=${name} hinweis=${hinweis} tipp=${tipp} quer=${quer} fuer=${id} klasse=${klasse}>${inhalt}</${Feld}>` : inhalt;
}
/** optionen: [wert, name] oder { wert, name, aus?, gruppe? } */
const alsOption = o => (Array.isArray(o) ? { wert: o[0], name: o[1], text: o[2] } : typeof o === 'object' ? o : { wert: o, name: String(o) });
export function Auswahl({ name, wert, optionen, onWert, hinweis, tipp, quer, aus, klasse, leer }) {
  const id = useKennung('a'), l = optionen.map(alsOption), gruppen = [...new Set(l.map(o => o.gruppe || ''))];
  const option = o => html`<option value=${String(o.wert)} disabled=${o.aus} selected=${String(o.wert) === String(wert)}>${o.name}</option>`;
  const inhalt = html`<span class="eingabe"><select id=${id} disabled=${aus} aria-label=${name ? undefined : tipp} onChange=${e => { const o = l.find(x => String(x.wert) === e.currentTarget.value); if (o) onWert?.(o.wert); }}>
    ${leer != null && html`<option value="" selected=${wert == null || wert === ''} disabled>${leer}</option>`}
    ${gruppen.map(g => (g ? html`<optgroup label=${g}>${l.filter(o => o.gruppe === g).map(option)}</optgroup>` : l.filter(o => !o.gruppe).map(option)))}</select></span>`;
  return name ? html`<${Feld} name=${name} hinweis=${hinweis} tipp=${tipp} quer=${quer} fuer=${id} klasse=${klasse}>${inhalt}</${Feld}>` : inhalt;
}
/** Umschalter mit wenigen Möglichkeiten nebeneinander: optionen wie oben, dazu symbol und tipp */
export function Wahl({ name, wert, optionen, onWert, voll = !!name, hinweis, tipp, aus, klasse }) {
  const l = optionen.map(alsOption), i0 = l.findIndex(o => String(o.wert) === String(wert));
  const taste = (e, i) => { const r = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!r) return; e.preventDefault(); const n = l[(i + r + l.length) % l.length]; onWert?.(n.wert); e.currentTarget.parentNode.children[(i + r + l.length) % l.length]?.focus(); };
  const inhalt = html`<span class=${klassen('wahl', voll && 'voll', klasse)} role="radiogroup" aria-label=${name || tipp}>${l.map((o, i) => html`
    <button type="button" role="radio" aria-checked=${String(i === i0)} tabindex=${i === Math.max(0, i0) ? 0 : -1} disabled=${aus || o.aus} data-tipp=${o.tipp} aria-label=${o.name ? undefined : o.tipp} onClick=${() => onWert?.(o.wert)} onKeyDown=${e => taste(e, i)}>
      ${o.symbol && html`<${Symbol} name=${o.symbol} />`}${o.name}</button>`)}</span>`;
  return name || hinweis ? html`<${Feld} name=${name} hinweis=${hinweis} tipp=${name ? tipp : undefined}>${inhalt}</${Feld}>` : inhalt;
}
export function Schalter({ name, an, onWert, hinweis, tipp, aus }) {
  const id = useKennung('s');
  const s = html`<button type="button" id=${id} class="schalter" role="switch" aria-checked=${String(!!an)} aria-label=${name ? undefined : tipp} disabled=${aus} onClick=${() => onWert?.(!an)} />`;
  return name ? html`<${Feld} name=${name} hinweis=${hinweis} tipp=${tipp} quer fuer=${id}>${s}</${Feld}>` : s;
}
/** Füllung eines Schiebereglers bis zum Knopf (stil.css, .regler) */
export const reglerFuellung = (wert, min, max) => `--voll:${100 * Math.min(1, Math.max(0, (wert - min) / (max - min || 1)))}%`;
export function Regler({ name, wert, min = 0, max = 100, schritt = 1, onWert, anzeige, hinweis, tipp, aus }) {
  const id = useKennung('r');
  return html`<div class="feld"><div class="reihe"><label class="feld-name dehnen" for=${id}><span>${name}</span>${tipp && html`<${Info} text=${tipp} />`}</label><b class="zahl">${anzeige ? anzeige(wert) : zahl(wert)}</b></div>
    <input id=${id} class="regler" style=${reglerFuellung(wert, min, max)} type="range" min=${min} max=${max} step=${schritt} value=${wert} disabled=${aus} onInput=${e => onWert?.(Number(e.currentTarget.value))} />${hinweis && html`<span class="feld-hinweis">${hinweis}</span>`}</div>`;
}
export function Farbwahl({ name = 'Farbe', wert, farben, onWert }) {
  return html`<${Feld} name=${name}><div class="farbfeld" role="radiogroup" aria-label=${name}>${farben.map(f => html`<button type="button" role="radio" aria-checked=${String(f === wert)} aria-label=${f} style=${`background:${f}`} onClick=${() => onWert?.(f)} />`)}</div></${Feld}>`;
}

/* ---------- 3. Karten, Listen, Kennzahlen ---------- */
export const Karte = ({ titel, rechts, klasse, children }) => html`<section class=${klassen('karte', klasse)}>${titel && html`<header class="karte-kopf"><h3 class="kuerzen">${titel}</h3><span style="flex:1" />${rechts}</header>`}<div class="karte-inhalt">${children}</div></section>`;
/** Aufklappbarer Abschnitt; merkt sich den Zustand unter id. rechts (Knöpfe) liegt neben dem Aufklappknopf, nicht darin */
export function Abschnitt({ id, titel, offen = true, rechts, children }) {
  const auf = useZ(s => s.ansicht.abschnitte?.[id] ?? offen);
  return html`<section class="abschnitt" data-offen=${auf ? 'ja' : 'nein'}><div class="abschnitt-leiste"><button type="button" class="abschnitt-kopf" aria-expanded=${String(auf)} onClick=${() => ansichtSetzen('abschnitte', { [id]: !auf })}><span class="kuerzen">${titel}</span><${Symbol} name="pfeilunten" klasse="pfeil" /></button>${rechts && html`<span class="abschnitt-rechts">${rechts}</span>`}</div>
    ${auf && html`<div class="abschnitt-inhalt">${children}</div>`}</section>`;
}
/** Listeneintrag; mit onKlick ein Knopf */
export function Zeile({ titel, text, symbol, farbe, bild, rechts, an, onKlick, klasse, ...rest }) {
  const inhalt = html`${farbe && html`<i class="farbpunkt" style=${`background:${farbe}`} />`}${symbol && html`<${Symbol} name=${symbol} />`}${bild}<span class="zeile-text"><b>${titel}</b>${text && html`<span>${text}</span>`}</span>`;
  if (!onKlick) return html`<div class=${klassen('zeile', an && 'an', klasse)} ...${rest}>${inhalt}${rechts}</div>`;
  if (!rechts) return html`<button type="button" class=${klassen('zeile', an && 'an', klasse)} aria-pressed=${an == null ? undefined : String(!!an)} onClick=${onKlick} ...${rest}>${inhalt}</button>`;
  return html`<div class=${klassen('zeile klickbar', an && 'an', klasse)} ...${rest}><button type="button" class="zeile-knopf" onClick=${onKlick}>${inhalt}</button>${rechts}</div>`;
}
export const Marke = ({ art, symbol, tipp, children }) => html`<span class=${klassen('marke', art)} data-tipp=${tipp}>${symbol && html`<${Symbol} name=${symbol} />`}${children}</span>`;
export const Kennzahl = ({ name, wert, einheit, text, art, eng, tipp }) => html`<div class=${klassen('kennzahl', art, eng && 'eng')}><span class="kennzahl-name reihe" style="gap:4px">${name}${tipp && html`<${Info} text=${tipp} />`}</span><span class="kennzahl-wert">${wert}${einheit && html`<small>${einheit}</small>`}</span>${text && html`<span class="kennzahl-text">${text}</span>`}</div>`;
export const Balken = ({ wert, art, name }) => html`<div class=${klassen('balken', art)} role="meter" aria-label=${name} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(Math.min(1, Math.max(0, wert || 0)) * 100)}><i style=${`width:${Math.min(1, Math.max(0, wert || 0)) * 100}%`} /></div>`;
export const Leer = ({ symbol = 'info', titel, text, children }) => html`<div class="leer"><${Symbol} name=${symbol} /><b>${titel}</b>${text && html`<span>${text}</span>`}${children}</div>`;
export const Lader = ({ text = 'Lädt' }) => html`<div class="leer" role="status"><span class="dreher" /><span>${text}</span></div>`;
/** spalten: [{ name, wert(zeile), rechts?, breite? }] */
export const Tabelle = ({ spalten, zeilen, schluessel = 'id', onZeile, an, leer }) => html`<table class="tabelle"><thead><tr>${spalten.map(s => html`<th class=${s.rechts ? 'r' : ''} style=${s.breite ? `width:${s.breite}` : undefined} scope="col">${s.name}</th>`)}</tr></thead>
  <tbody>${zeilen.length ? zeilen.map((x, i) => html`<tr key=${x[schluessel] ?? i} class=${klassen(onZeile && 'klickbar', an?.(x) && 'an')} onClick=${onZeile && (() => onZeile(x))}>${spalten.map(s => html`<td class=${s.rechts ? 'r' : ''}>${s.wert(x, i)}</td>`)}</tr>`) : html`<tr><td colspan=${spalten.length} class="leise">${leer || 'Keine Einträge'}</td></tr>`}</tbody></table>`;
/** Reiter: [{ id, name, symbol?, zahl? }] */
export const Register = ({ reiter, wert, onWert, voll }) => html`<div class=${klassen('register', voll && 'voll')} role="tablist">${reiter.filter(Boolean).map(r => html`<button type="button" role="tab" aria-selected=${String(r.id === wert)} onClick=${() => onWert(r.id)}>${r.symbol && html`<${Symbol} name=${r.symbol} />`}${r.name}${r.zahl != null && html`<small>${r.zahl}</small>`}</button>`)}</div>`;
/** Seitenspalte mit Kopfzeile. seite: links | rechts */
export const Spalte = ({ seite = 'links', titel, rechts, unten, klasse, children }) => html`<aside class=${klassen('spalte', seite, klasse)}>${titel && html`<header class="spalte-kopf"><span class="kuerzen">${titel}</span>${rechts}</header>`}<div class="spalte-inhalt">${children}</div>${unten && html`<footer class="spalte-fuss">${unten}</footer>`}</aside>`;

/* ---------- 4. Dialoge und Menü ---------- */
const FOKUS = 'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])';
/** Rahmen eines Dialogs. zu kommt von dialog() aus zustand.js. groesse: breit | riesig */
export function Dialog({ titel, zu, groesse, fuss, onSenden, klasse, children }) {
  const el = useRef(), id = useKennung('d'), vorher = useRef(document.activeElement);
  useEffect(() => {
    if (!el.current.contains(document.activeElement)) (el.current.querySelector('.dialog-inhalt :is(input,select,textarea)') || el.current.querySelector('.dialog-fuss .haupt') || el.current).focus();
    return () => vorher.current?.focus?.();
  }, []);
  const taste = e => {
    if (e.key === 'Escape') { e.stopPropagation(); zu(null); }
    if (e.key !== 'Tab') return;
    const l = [...el.current.querySelectorAll(FOKUS)].filter(x => x.offsetParent); if (!l.length) return;
    if (e.shiftKey && document.activeElement === l[0]) { e.preventDefault(); l.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === l.at(-1)) { e.preventDefault(); l[0].focus(); }
  };
  return html`<div class="schleier" onMouseDown=${e => { if (e.target === e.currentTarget) zu(null); }} onKeyDown=${taste}>
    <form ref=${el} class=${klassen('dialog', groesse, klasse)} role="dialog" aria-modal="true" aria-labelledby=${id} tabindex="-1" onSubmit=${e => { e.preventDefault(); onSenden?.(); }}>
      <header class="dialog-kopf"><h2 id=${id}>${titel}</h2><${Knopf} art="still" symbol="zu" tipp="Schließen" tippLage="links" onKlick=${() => zu(null)} /></header>
      <div class="dialog-inhalt">${children}</div>${fuss && html`<footer class="dialog-fuss">${fuss}</footer>`}</form></div>`;
}
const Frage = ({ titel, text, ja = 'Ja', nein = 'Abbrechen', gefahr, zu }) => html`<${Dialog} titel=${titel} zu=${zu} onSenden=${() => zu(true)} fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>${nein}</${Knopf}><${Knopf} art="haupt" typ="submit" klasse=${gefahr ? 'rot' : ''}>${ja}</${Knopf}>`}><p>${text}</p></${Dialog}>`;
/** Ja oder Nein: if (await fragen({ titel, text, ja: 'Löschen', gefahr: true })) … */
export const fragen = o => dialog(Frage, o);
function Eingabe({ titel, name = 'Name', wert = '', ja = 'Übernehmen', platzhalter, mehrzeilig, text, zu }) {
  const [w, setze] = useState(wert);
  return html`<${Dialog} titel=${titel} zu=${zu} onSenden=${() => w.trim() && zu(w.trim())} fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" aus=${!w.trim()}>${ja}</${Knopf}>`}>
    ${text && html`<p style="margin-bottom:12px">${text}</p>`}<${TextFeld} name=${name} wert=${w} sofort autofokus platzhalter=${platzhalter} mehrzeilig=${mehrzeilig} onWert=${setze} /></${Dialog}>`;
}
/** Ein Text: const name = await eingeben({ titel: 'Raum umbenennen', wert }) → Text oder null */
export const eingeben = o => dialog(Eingabe, o);

export function MenueFlaeche() {
  const m = useZ(s => s.menue), el = useRef(), [ort, setzeOrt] = useState(null);
  const zu = () => { setzen({ menue: null }); };
  useLayoutEffect(() => {
    if (!m) { setzeOrt(null); return undefined; }
    const b = el.current.getBoundingClientRect(), { left, right, top, bottom } = m.lage, W = innerWidth, H = innerHeight;
    const x = left + b.width > W - 8 ? Math.max(8, right - b.width) : left, unten = bottom + 4 + b.height <= H - 8 || bottom < H / 2;
    setzeOrt({ x, y: unten ? Math.min(bottom + 4, Math.max(8, H - b.height - 8)) : Math.max(8, top - b.height - 4) });
    el.current.querySelector('.menue-zeile:not(:disabled)')?.focus({ preventScroll: true });
    m.anker?.setAttribute('aria-expanded', 'true');
    const weg = e => { if (!el.current?.contains(e.target)) zu(); };
    addEventListener('pointerdown', weg, true); addEventListener('blur', zu); addEventListener('resize', zu);
    return () => { removeEventListener('pointerdown', weg, true); removeEventListener('blur', zu); removeEventListener('resize', zu); m.anker?.removeAttribute('aria-expanded'); };
  }, [m]);
  if (!m) return null;
  const taste = e => {
    const l = [...el.current.querySelectorAll('.menue-zeile:not(:disabled)')], i = l.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') l[(i + 1) % l.length]?.focus(); else if (e.key === 'ArrowUp') l[(i - 1 + l.length) % l.length]?.focus(); else if (e.key === 'Escape' || e.key === 'Tab') { zu(); m.anker?.focus?.(); } else return;
    e.preventDefault(); e.stopPropagation();
  };
  return html`<div ref=${el} class="menue" role="menu" style=${`left:${ort?.x ?? 0}px;top:${ort?.y ?? 0}px;visibility:${ort ? 'visible' : 'hidden'};${m.breite ? `width:${m.breite}px` : ''}`} onKeyDown=${taste}>
    ${m.eintraege.map(e => (e === 'linie' ? html`<hr />` : e.gruppe ? html`<div class="menue-titel">${e.gruppe}</div>` : html`<button type="button" role=${e.an == null ? 'menuitem' : 'menuitemcheckbox'} aria-checked=${e.an == null ? undefined : String(!!e.an)} class=${klassen('menue-zeile', e.gefahr && 'gefahr', e.an && 'gewaehlt')} disabled=${e.aus} onClick=${() => { zu(); e.tun?.(); }}>
      ${e.farbe ? html`<i class="farbpunkt" style=${`background:${e.farbe}`} />` : e.symbol && html`<${Symbol} name=${e.symbol} />`}<span>${e.titel}${e.text && html`<small>${e.text}</small>`}</span>${e.an && html`<${Symbol} name="haken" />`}${e.taste && html`<kbd>${e.taste}</kbd>`}</button>`))}</div>`;
}

/* ---------- 5. Hilfen ---------- */
export const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
export const tasteText = t => t.split('+').map(x => ({ mod: MAC ? '⌘' : 'Strg', shift: MAC ? '⇧' : 'Umschalt', alt: MAC ? '⌥' : 'Alt', delete: 'Entf', escape: 'Esc', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', ' ': 'Leertaste' })[x] || x.toUpperCase()).join(MAC ? '' : '+');
/** Steht im Feld nichts Ungesichertes, gilt ⌘Z dem Planer */
const inFeld = e => { const n = e.target; if (n?.dataset?.ruhig && (e.metaKey || e.ctrlKey) && ['z', 'y'].includes(e.key.toLowerCase())) return null; return n?.closest?.('input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable="true"]'); };
const tastenName = e => [e.metaKey || e.ctrlKey ? 'mod' : '', e.shiftKey ? 'shift' : '', e.altKey ? 'alt' : '', e.key.toLowerCase()].filter(Boolean).join('+');
/** Tastenkürzel, solange die Komponente da ist: useTasten({ delete: fn, 'mod+d': fn, r: fn }). Nicht in Eingabefeldern und Dialogen (außer immer) */
export function useTasten(karte, { immer = false } = {}) {
  const k = useRef(karte); k.current = karte;
  useEffect(() => {
    const f = e => {
      if (e.defaultPrevented || (!immer && (inFeld(e) || z.dialoge.length || z.suche || z.menue))) return;
      const name = tastenName(e), fn = k.current[name] || (name === 'backspace' ? k.current.delete : null);
      if (fn && fn(e) !== false) e.preventDefault();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, []);
}
/** Größe eines Elements: const [ref, { b, h }] = useGroesse() */
export function useGroesse() {
  const ref = useRef(), [g, setze] = useState({ b: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const messen = () => { const r = el.getBoundingClientRect(); setze(a => (a.b === r.width && a.h === r.height ? a : { b: r.width, h: r.height })); };
    const o = new ResizeObserver(messen); o.observe(el); messen();
    return () => o.disconnect();
  }, []);
  return [ref, g];
}
/** Wert, der erst nach einer Pause übernommen wird (teure Rechnungen) */
export function useVerzoegert(wert, ms = 250) {
  const [v, setze] = useState(wert);
  useEffect(() => { const t = setTimeout(() => setze(wert), ms); return () => clearTimeout(t); }, [wert, ms]);
  return v;
}
/** Ziehen mit Maus, Stift oder Finger: onPointerDown=${e => ziehen(e, { bewegt(dx, dy, e), ende(dx, dy, e, warZiehen) })}. Beginnt erst nach 3 px */
export function ziehen(e0, { start, bewegt, ende, schwelle = 3 }) {
  if (e0.button) return;
  const x0 = e0.clientX, y0 = e0.clientY; let aktiv = false;
  const m = e => { const dx = e.clientX - x0, dy = e.clientY - y0; if (!aktiv && Math.hypot(dx, dy) < schwelle) return; if (!aktiv) { aktiv = true; start?.(e); } bewegt?.(dx, dy, e); };
  const auf = e => { ab(); ende?.(e.clientX - x0, e.clientY - y0, e, aktiv && e.type !== 'pointercancel'); };
  const ab = () => { removeEventListener('pointermove', m); removeEventListener('pointerup', auf); removeEventListener('pointercancel', auf); };
  addEventListener('pointermove', m); addEventListener('pointerup', auf); addEventListener('pointercancel', auf);
}
/** Datei anbieten */
export function herunterladen(inhalt, name, typ = 'application/octet-stream') {
  const url = URL.createObjectURL(inhalt instanceof Blob ? inhalt : new Blob([inhalt], { type: typ })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
/** Datei wählen lassen → File oder null */
export function dateiWaehlen(arten = '', { mehrere = false } = {}) {
  return new Promise(fertig => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = arten; i.multiple = mehrere;
    i.addEventListener('change', () => fertig(mehrere ? [...i.files] : i.files[0] || null)); i.addEventListener('cancel', () => fertig(mehrere ? [] : null)); i.click();
  });
}
const UMLAUT = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue' };
export const dateiName = t => (t || 'Projekt').normalize('NFC')
  .replace(/[äöüß]|[ÄÖÜ](?![A-ZÄÖÜ])/g, u => UMLAUT[u]).replace(/[ÄÖÜ]/g, u => UMLAUT[u].toUpperCase())
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'Projekt';
/** Fehler in einem Modul abfangen: die übrige App läuft weiter */
export function Schutz({ name, children }) {
  const [fehler, neu] = useErrorBoundary(e => console.error(`Modul ${name}:`, e));
  return fehler ? html`<${Leer} symbol="fehler" titel="Hier ist ein Fehler aufgetreten" text=${fehler.message}><${Knopf} onKlick=${neu}>Noch einmal versuchen</${Knopf}></${Leer}>` : children;
}
