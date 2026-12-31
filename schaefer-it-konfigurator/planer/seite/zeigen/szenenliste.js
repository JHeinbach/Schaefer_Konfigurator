/* =====================================================================
   Szenen der Präsentation: Liste zum Sortieren (links) und Felder der gewählten Szene (rechts)
   Tasten auf einer Zeile: Pfeile wählen, Alt mit Pfeil verschiebt, Entf entfernt
   ===================================================================== */
import { Abschnitt, Auswahl, html, klassen, Knopf, Leer, Regler, Spalte, Symbol, TextFeld, tasteText, useRef, useState, ziehen } from '../ui.js';
import { menue, tun } from '../zustand.js';
import { platzName } from '../../kern/modell.js';
import { ARTEN, SZENEN_MAX, TAKT } from '../../kern/moduldaten/zeigen.js';
import { schrankZahlen, zahlenVon } from '../../kern/zeigen/zahlen.js';
import { ART_NAMEN, passt, schrankPlaetze } from '../../kern/zeigen/szenen.js';
import { symbolZu } from './praesentation.js';
import { useSzene, useZeigen } from './stand.js';

const HOEHE = 52;
/** Szenen, bei denen ein eigener Blick nichts ändert */
export const FESTER_BLICK = new Set(['grundriss', 'rundgang']);

export function Szenenliste() {
  const { projekt, raum, szenen, szene } = useSzene();
  const { setzen } = useZeigen();
  const [zug, setzeZug] = useState(null);
  const gezogen = useRef(false);
  const waehlen = id => setzen({ szene: id });
  const schieben = (id, stelle) => tun('zeigen.szene.schieben', { raum: raum.id, szene: id, stelle });
  const entfernen = s => {
    const i = szenen.indexOf(s);
    const naechste = szenen[i + 1] || szenen[i - 1];
    tun('zeigen.szene.loeschen', { raum: raum.id, szene: s.id });
    if (naechste) waehlen(naechste.id);
  };
  const ueberspringen = s => tun('zeigen.szene.aendern', { raum: raum.id, szene: s.id, aus: !s.aus });

  const runter = (e, s, i) => {
    if (e.target.closest('.knopf')) return;
    gezogen.current = false;
    const stelle = dy => Math.max(0, Math.min(szenen.length - 1, i + Math.round(dy / HOEHE)));
    ziehen(e, {
      schwelle: 6,
      start: () => { gezogen.current = true; },
      bewegt: (dx, dy) => setzeZug({ id: s.id, i, nach: stelle(dy), dy }),
      ende: (dx, dy, e2, war) => {
        setzeZug(null);
        if (war && stelle(dy) !== i) schieben(s.id, stelle(dy));
      },
    });
  };
  const versatz = (s, i) => {
    if (!zug) return '';
    if (s.id === zug.id) return `transform:translateY(${zug.dy}px)`;
    if (i > zug.i && i <= zug.nach) return `transform:translateY(${-HOEHE}px)`;
    if (i < zug.i && i >= zug.nach) return `transform:translateY(${HOEHE}px)`;
    return '';
  };
  const taste = (e, s, i) => {
    const r = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (r && e.altKey) {
      if (szenen[i + r]) schieben(s.id, i + r);
    } else if (r && szenen[i + r]) {
      waehlen(szenen[i + r].id);
      e.currentTarget.closest('ol').children[i + r]?.querySelector('.pz-szene').focus();
    } else if (e.key === 'Delete' || e.key === 'Backspace') entfernen(s);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const mehr = (e, s, i) => menue(e, [
    { titel: 'Nach oben', taste: tasteText('alt+arrowup'), aus: i === 0, tun: () => schieben(s.id, i - 1) },
    { titel: 'Nach unten', taste: tasteText('alt+arrowdown'), aus: i === szenen.length - 1, tun: () => schieben(s.id, i + 1) },
    { titel: s.aus ? 'Wieder zeigen' : 'Überspringen', tun: () => ueberspringen(s) },
    'linie',
    { titel: 'Entfernen', gefahr: true, tun: () => entfernen(s) },
  ], { breite: 230 });
  const neu = e => menue(e, [
    ...ARTEN.map(art => ({ titel: ART_NAMEN[art], symbol: symbolZu(art), aus: !passt(projekt, raum, art), tun: () => waehlen(tun('zeigen.szene.neu', { raum: raum.id, art, ...(szene ? { nach: szene.id } : {}) })) })),
    raum.zeigen.szenen && 'linie',
    raum.zeigen.szenen && { titel: 'Vorschlag wiederherstellen', text: 'Eigene Texte und Reihenfolge verwerfen', symbol: 'rueck', tun: () => tun('zeigen.vorschlag', { raum: raum.id }) },
  ], { breite: 280 });

  return html`<div class="pz-liste-kopf"><h2>Szenen</h2><${Knopf} art="still" klein symbol="plus" aus=${szenen.length >= SZENEN_MAX} onKlick=${neu}>Hinzufügen</${Knopf}></div>
    <ol class=${klassen('pz-szenen', zug && 'zieht')}>${szenen.map((s, i) => html`<li key=${s.id} class=${klassen(s.id === szene?.id && 'an', (s.aus || !s.geht) && 'aus', zug?.id === s.id && 'zug')} style=${versatz(s, i)} onPointerDown=${e => runter(e, s, i)}>
      <button type="button" class="pz-szene" aria-current=${s.id === szene?.id ? 'true' : undefined} onClick=${() => !gezogen.current && waehlen(s.id)} onKeyDown=${e => taste(e, s, i)}>
        <span class="pz-nr">${i + 1}</span><${Symbol} name=${symbolZu(s.art)} /><span><b class="kuerzen">${s.titel || s.name}</b><small class="kuerzen">${!s.geht ? 'Passt gerade nicht zum Raum' : s.aus ? 'Übersprungen' : s.titel === s.name ? '' : s.name}</small></span></button>
      ${s.aus && html`<${Knopf} art="still" klein symbol="augezu" tipp="Wieder zeigen" tippLage="links" onKlick=${() => ueberspringen(s)} />`}
      <${Knopf} art="still" klein symbol="mehr" tipp="Mehr" tippLage="links" onKlick=${e => mehr(e, s, i)} /></li>`)}</ol>`;
}

/** Rechte Spalte: was die gewählte Szene zeigt */
export function Szenenfelder() {
  const { projekt, raum, szenen, szene: s } = useSzene();
  if (!s) return html`<${Spalte} seite="rechts" titel="Szene"><${Leer} symbol="zeigen" titel="Keine Szene gewählt" /></${Spalte}>`;
  const aendern = patch => tun('zeigen.szene.aendern', { raum: raum.id, szene: s.id, ...patch }, { zusammen: `zeigen-${s.id}-${Object.keys(patch)[0]}` });
  const schrank = s.schrank && projekt.schraenke.find(x => x.id === s.schrank);
  const topf = schrank ? schrankZahlen(projekt, schrank) : zahlenVon(projekt, raum);
  const an = new Set(s.zahlen.map(x => x.id));
  const hoechstens = s.art === 'zahlen' ? 8 : 4;
  const umschalten = id => aendern({ zahlen: topf.map(x => x.id).filter(x => (x === id ? !an.has(id) : an.has(x))) });
  const plaetze = s.art === 'schrank' ? schrankPlaetze(projekt, raum) : [];
  return html`<${Spalte} seite="rechts" titel=${s.name}>
    <div class="pz-felder" key=${s.id}>
      <${TextFeld} name="Überschrift" max=${90} wert=${s.eigen.titel ? s.titel : ''} platzhalter=${s.auto.titel || 'Ohne Überschrift'} onWert=${v => aendern({ titel: v.trim() || null })} />
      <${TextFeld} name="Text" mehrzeilig rows="3" max=${400} wert=${s.eigen.text ? s.text : ''} platzhalter=${s.auto.text || 'Ohne Text'} onWert=${v => aendern({ text: v.trim() || null })} />
      ${plaetze.length > 0 && html`<${Auswahl} name="Rack" wert=${raum.zeigen.szenen?.find(x => x.id === s.id)?.platz || ''} optionen=${[['', 'Das mit den meisten Geräten'], ...plaetze.map(x => [x.platz.id, `${platzName(raum, x.reihe, x.platz)}, ${x.schrank.name}`])]} onWert=${platz => aendern({ platz })} />`}
      <div class="feld"><span class="feld-name">Kennzahlen</span>
        <div class="pz-chips">${topf.map(x => html`<button type="button" key=${x.id} aria-pressed=${String(an.has(x.id))} disabled=${!an.has(x.id) && an.size >= hoechstens} data-tipp=${x.hilfe} data-tipp-breit onClick=${() => umschalten(x.id)}>${x.name}</button>`)}</div>
        ${s.eigen.zahlen && html`<button type="button" class="pz-zurueck" onClick=${() => aendern({ zahlen: null })}>Vorschlag übernehmen</button>`}</div>
      <${TextFeld} name="Notiz für den Vortrag" mehrzeilig rows="4" max=${1500} wert=${s.notiz} hinweis="Steht nur im Vortragsfenster. Der Kunde sieht sie nie." onWert=${notiz => aendern({ notiz })} />
    </div>
    <${Abschnitt} id="pz-ablauf" titel="Von selbst weiter"><${Regler} name="Zeit je Szene" wert=${raum.zeigen.takt} min=${TAKT.min} max=${TAKT.max} anzeige=${n => `${n} s`} hinweis=${`${szenen.filter(x => !x.aus && x.geht).length} Szenen. Aufbau und Rundgang laufen immer bis zum Ende.`} onWert=${sekunden => tun('zeigen.takt', { raum: raum.id, sekunden }, { zusammen: 'zeigen-takt' })} /></${Abschnitt}>
  </${Spalte}>`;
}
