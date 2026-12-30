/* =====================================================================
   Linke Spalte des Moduls Schränke: Gerätebibliothek (hineinziehen oder anklicken) und Liste der Schränke
   ===================================================================== */
import { orteVon } from '../../kern/modell.js';
import { schrankDaten } from '../../kern/bruecke.js';
import { belegt, heDes } from '../../kern/schrankplan.js';
import { schrankAmpel, schrankHinweise } from '../../kern/schrankwerte.js';
import { OCP_TECHNIK, TECHNIK } from '../../kern/technik.js';
import { GRUPPEN } from '../../../werkzeug/bau/technik.js';
import { EINBAU } from '../../../werkzeug/bau/belegung.js';
import { kwText, wattText, zahl } from '../format.js';
import { Abschnitt, html, klassen, Knopf, Leer, Register, Spalte, Symbol, TextFeld, useMemo, useState, Zeile } from '../ui.js';
import { dialog, menue, tun, useProjekt } from '../zustand.js';
import { einsetzen, neuerSchrankMenue, oeffnen, schrankMenue } from './aktionen.js';
import { geraetBild, WEITE } from './bild.js';
import { GeraetDialog } from './geraet.js';
import { useFlach, useOffenerSchrank, useSchrankAnsicht } from './stand.js';
import { geraetZiehen } from './ziehen.js';

const EINBAU_WORTE = { xl: 'licht led', xr: 'kabel rangieren', xb: 'kabel bürste', xs: 'lade fach', xa: 'boden ablage auszug', xf: 'boden ablage', xt: 'brand feuer rauch', xm: 'monitoring sensor', x0: 'blende abdeckung' };
/** Alles, was in diesen Schrank kommen kann: [{ id, name, gruppe, he, text, worte, eigen? }] */
function angebot(projekt, b) {
  const weiten = new Set(b.felder.map(f => f.weite));
  const l = [];
  if (weiten.has(21)) for (const [id, t] of Object.entries(OCP_TECHNIK)) l.push({ id, name: t.name, gruppe: t.gruppe, he: t.he, einheit: 'OU', text: `${t.he} OU${t.watt ? `, ${wattText(t.watt)}` : ''}`, worte: '21 zoll ocp', weite: 21 });
  if (weiten.has(19) || !weiten.size) {
    for (const [id, e] of Object.entries(EINBAU)) { const he = heDes(projekt, id, b.v); l.push({ id, name: e.name, gruppe: 'schaefer', he, text: `${he} HE`, worte: `schäfer einbau zubehör ${e.kurz} ${EINBAU_WORTE[id]}` }); }
    for (const g of projekt.geraete) l.push({ id: g.id, name: g.name, gruppe: 'eigen', he: g.he, text: `${g.he} HE, ${wattText(g.watt)}`, worte: 'eigenes gerät', eigen: g });
    for (const [id, t] of Object.entries(TECHNIK)) if (!t.eigen) l.push({ id, name: t.name, gruppe: t.gruppe, he: t.he, text: `${t.he} HE${t.watt ? `, ${wattText(t.watt)}` : ''}`, worte: `${t.kurz} ${t.suchworte?.join(' ') || ''} ${GRUPPEN[t.gruppe]}` });
  }
  return l;
}
const TITEL = { schaefer: 'Einbauten von SCHÄFER', eigen: 'Eigene Geräte', ...GRUPPEN };

let gezogenBis = 0;
function Stueck({ g, grund, werte }) {
  const bild = geraetBild(g.id, { werte });
  const breite = WEITE[g.weite || 19];
  const greifen = e => {
    if (grund || e.pointerType === 'touch') return; // Finger: antippen setzt ein, ziehen scrollt
    geraetZiehen(e, { teile: [{ geraet: g.id, dhe: 0 }], griff: Math.floor((g.he - 1) / 2), bild, name: g.name });
    const x0 = e.clientX;
    const y0 = e.clientY;
    addEventListener('pointerup', q => { if (Math.hypot(q.clientX - x0, q.clientY - y0) > 3) gezogenBis = Date.now() + 120; }, { once: true });
  };
  const mehr = g.eigen && html`<${Knopf} art="still" klein symbol="mehr" tipp="Bearbeiten" tippLage="links" onKlick=${e => menue(e, [{ titel: 'Bearbeiten', symbol: 'bearbeiten', tun: () => dialog(GeraetDialog, { geraet: g.eigen }) }, { titel: 'Löschen', text: 'Auch aus allen Schränken', symbol: 'papierkorb', gefahr: true, tun: () => tun('geraet.loeschen', { geraet: g.id }) }])} />`;
  return html`<div class=${klassen('schrank-stueck', grund && 'zu')}><button type="button" class="schrank-stueck-knopf" title=${grund || undefined} aria-disabled=${grund ? 'true' : undefined} aria-label=${`${g.name} einbauen${grund ? `. ${grund}` : ''}`}
      onPointerDown=${greifen} onDragStart=${e => e.preventDefault()} onClick=${() => Date.now() > gezogenBis && einsetzen(g.id)}>
      <span class="schrank-front" style=${`aspect-ratio:${breite} / ${(g.he * (g.weite === 21 ? 48 : 44.45)).toFixed(1)}`}><img src=${bild} alt="" loading="lazy" draggable="false" /></span>
      <span class="schrank-stueck-text"><b>${g.name}</b><small>${grund ? 'passt nicht' : g.text}</small></span></button>${mehr}</div>`;
}
function Bibliothek({ s }) {
  const projekt = useProjekt();
  const [suche, setzeSuche] = useState('');
  const b = useMemo(() => belegt(projekt, s), [projekt.geraete, s]);
  const alle = useMemo(() => angebot(projekt, b).map(g => ({ g, grund: b.grund(g.id) })), [projekt.geraete, b]);
  const worte = suche.toLowerCase().split(/\s+/).filter(Boolean);
  const treffer = alle.filter(({ g }) => worte.every(w => `${g.name} ${g.text} ${g.worte}`.toLowerCase().includes(w)));
  const gruppen = ['schaefer', 'eigen', ...Object.keys(GRUPPEN)].map(id => ({ id, l: treffer.filter(x => x.g.gruppe === id) })).filter(x => x.l.length || (x.id === 'eigen' && !suche && b.felder.some(f => f.weite === 19)));
  const liste = l => html`<div class="schrank-stuecke">${l.map(x => html`<${Stueck} key=${x.g.id} g=${x.g} grund=${x.grund} werte=${b.v} />`)}</div>`;
  const neu = html`<${Knopf} art="still" klein symbol="plus" tipp="Eigenes Gerät anlegen" tippLage="links" onKlick=${() => dialog(GeraetDialog)} />`;
  if (!b.felder.length) return html`<${Leer} symbol="schrank" titel="Nicht bestückbar" text="In dieses Produkt lassen sich keine Geräte einbauen." />`;
  return html`<div class="schrank-suche"><${TextFeld} wert=${suche} sofort symbol="suche" platzhalter="Gerät suchen" onWert=${setzeSuche} aria-label="Geräte durchsuchen" /></div>
    ${suche && !treffer.length && html`<${Leer} symbol="suche" titel="Nichts gefunden" text="Legen Sie das Gerät selbst an."><${Knopf} symbol="plus" onKlick=${() => dialog(GeraetDialog, { vorgabe: { name: suche } })}>Eigenes Gerät</${Knopf}></${Leer}>`}
    ${gruppen.map(({ id, l }) => (suche ? html`<div class="schrank-treffer" key=${id}><span class="feld-name">${TITEL[id]}</span>${liste(l)}</div>`
      : html`<${Abschnitt} key=${id} id=${`schrank-b-${id}`} titel=${TITEL[id]} offen=${['schaefer', 'server', 'netz'].includes(id)} rechts=${id === 'eigen' && neu}>${l.length ? liste(l) : html`<p class="leise schrank-klein">Geräte mit eigenen Maßen und Werten.</p>`}</${Abschnitt}>`))}
    ${!suche && html`<p class="leise schrank-klein schrank-fussnote">IT-Geräte sind neutrale Platzhalter mit Richtwerten und gehören nicht zum Lieferumfang.</p>`}`;
}

function Schraenke({ s }) {
  const p = useProjekt();
  return html`<div class="schrank-liste">${p.schraenke.map(x => {
    const d = schrankDaten(p, x);
    const n = orteVon(p, x.id).length;
    const ampel = schrankAmpel(schrankHinweise(p, x));
    return html`<${Zeile} key=${x.id} titel=${x.name} text=${`${kwText(d.s.watt / 1000)}, ${zahl(d.frei)} ${d.eintrag.weite === 21 ? 'OU' : 'HE'} frei${n ? `, ${zahl(n)} Mal` : ''}`} farbe=${x.farbe} an=${x === s} onKlick=${() => oeffnen(x.id)} onContextMenu=${e => schrankMenue(e, x)}
      rechts=${html`${ampel && html`<${Symbol} name=${ampel} klasse=${`schrank-ampel ${ampel}`} />`}<${Knopf} art="still" klein symbol="mehr" tipp="Mehr" tippLage="links" onKlick=${e => schrankMenue(e, x)} />`} />`;
  })}</div>`;
}

export function Links() {
  const p = useProjekt();
  const s = useOffenerSchrank();
  const [ansicht, setze] = useSchrankAnsicht();
  const { zug } = useFlach();
  const reiter = s ? ansicht.reiter : 'schraenke';
  return html`<${Spalte} seite="links" klasse=${klassen('schrank-links', zug?.teile.some(t => t.einbau) && 'faengt', zug?.raus && 'raus')} unten=${reiter === 'schraenke' && html`<${Knopf} symbol="plus" symbolNach="pfeilunten" klasse="schrank-breit" onKlick=${neuerSchrankMenue}>Neuer Schrank</${Knopf}>`}>
    <${Register} voll wert=${reiter} onWert=${id => setze({ reiter: id })} reiter=${[s && { id: 'geraete', name: 'Geräte' }, { id: 'schraenke', name: 'Schränke', zahl: p?.schraenke.length || null }]} />
    ${reiter === 'geraete' ? html`<${Bibliothek} key=${s.id} s=${s} />` : html`<${Schraenke} s=${s} />`}
  </${Spalte}>`;
}
