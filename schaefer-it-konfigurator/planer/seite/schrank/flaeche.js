/* =====================================================================
   Mitte des Moduls Schränke: ein Schrank von vorn, hinten oder in 3D, oder alle Schränke nebeneinander
   ===================================================================== */
import { orteVon } from '../../kern/modell.js';
import { schrankDaten } from '../../kern/bruecke.js';
import { schrankAmpel, schrankHinweise } from '../../kern/schrankwerte.js';
import { kwText, zahl } from '../format.js';
import { html, klassen, Knopf, Leer, Symbol, useEffect, useGroesse, useRef, useTasten, Wahl } from '../ui.js';
import { menue, tun, useProjekt, useZ, waehlen, z } from '../zustand.js';
import { aktionenAnmelden, neuerSchrankMenue, oeffnen, schrankInhaltMenue, schrankMenue, tasten } from './aktionen.js';
import { liegend, massstab, Schrankbild } from './schrankbild.js';
import { flachSetzen, platzDazu, useOffenerSchrank, useSchrankAnsicht } from './stand.js';
import { Schrankszene } from './szene3d.js';

const NAMEN = 230;

function Kopfleiste({ p, s, ansicht, setze }) {
  const wechsel = e => menue(e, p.schraenke.map(x => ({ titel: x.name, text: `${kwText(schrankDaten(p, x).s.watt / 1000)}, ${zahl(schrankDaten(p, x).frei)} HE frei`, farbe: x.farbe, an: x === s, tun: () => oeffnen(x.id) })), { breite: 280 });
  return html`<div class="schrank-oben">
    <div class="werkzeug"><${Knopf} art="still" klein symbolNach="pfeilunten" klasse="schrank-wechsel" tipp="Schrank wechseln" tippLage="unten" onKlick=${wechsel}><i class="farbpunkt" style=${`background:${s.farbe}`} />${s.name}</${Knopf}>
      <${Knopf} art="still" klein symbol="mehr" tipp="Ordnen und Vorlagen" tippLage="unten" onKlick=${e => schrankInhaltMenue(e, s)} /></div>
    ${ansicht.blick !== '3d' && html`<div class="werkzeug"><${Wahl} tipp="Seite" wert=${ansicht.seite} onWert=${seite => setze({ seite })} optionen=${[{ wert: 'vorn', name: 'Vorn' }, { wert: 'hinten', name: 'Hinten' }, ...(ansicht.blick === 'schrank' ? [{ wert: 'beide', name: 'Beide' }] : [])]} /></div>`}
    ${ansicht.blick === '3d' && html`<div class="werkzeug"><${Wahl} tipp="Türen" wert=${ansicht.tueren} onWert=${tueren => setze({ tueren })} optionen=${[{ wert: 'zu', name: 'Zu' }, { wert: 'auf', name: 'Offen' }, { wert: 'ohne', name: 'Ohne', tipp: 'Türen ausgeblendet' }]} /></div>`}
    <div class="werkzeug schrank-blick"><${Wahl} tipp="Ansicht" wert=${ansicht.blick} onWert=${blick => setze({ blick })} optionen=${[{ wert: 'schrank', symbol: 'schrank', tipp: 'Ein Schrank  Tab' }, { wert: '3d', symbol: 'wuerfel', tipp: '3D  Tab' }, { wert: 'alle', symbol: 'kacheln', tipp: 'Alle Schränke  Tab' }]} /></div>
  </div>`;
}

/** Gilt für alle Exemplare: aus dem gewählten Platz ein Einzelstück machen */
function Exemplare({ p, s }) {
  const platz = useZ(st => platzDazu(st, s.id));
  const n = orteVon(p, s.id).length;
  if (n < 2 || !platz) return null;
  const nur = () => {
    const id = tun('schrank.kopieren', { schrank: s.id, platz: platz.platz.id, name: `${s.name} ${p.schraenke.filter(x => x.name.startsWith(s.name)).length + 1}`.slice(0, 60) });
    if (id) oeffnen(id);
  };
  return html`<div class="schrank-tipp" role="status"><span>Steht ${n} Mal im Projekt. Änderungen gelten für alle.</span><${Knopf} klein onKlick=${nur}>Nur diesen ändern</${Knopf}></div>`;
}

function EinSchrank({ p, s, ansicht }) {
  const [ref, { b, h }] = useGroesse();
  const zwei = ansicht.seite === 'beide';
  const mitNamen = b > 620;
  const quer = liegend(p, s);
  const m = h ? massstab(p, [s], h - 118, (b - (mitNamen ? NAMEN : 0) - 60) / (zwei ? 2.15 : 1)) : 0;
  return html`<div class="schrank-buehne einer" ref=${ref}>${m > 0 && html`<div class="schrank-reihe" style=${mitNamen ? `padding-right:${NAMEN}px` : undefined}>
    ${ansicht.seite !== 'hinten' && html`<figure><${Schrankbild} p=${p} s=${s} seite="vorn" m=${m} beschriftung=${!zwei && mitNamen} />${zwei && html`<figcaption>Vorn</figcaption>`}</figure>`}
    ${ansicht.seite !== 'vorn' && html`<figure><${Schrankbild} p=${p} s=${s} seite="hinten" m=${m} beschriftung=${mitNamen} />${zwei && html`<figcaption>Hinten</figcaption>`}</figure>`}
  </div>`}${quer && html`<p class="schrank-quer leise">Liegend gezeichnet. An der Wand hängt das Gehäuse hochkant.</p>`}</div>`;
}
function Alle({ p, offen, ansicht }) {
  const [ref, { h }] = useGroesse();
  const m = h ? massstab(p, p.schraenke, h - 176) : 0;
  return html`<div class="schrank-buehne alle" ref=${ref}>${m > 0 && html`<div class="schrank-reihe">${p.schraenke.map(s => {
    const d = schrankDaten(p, s);
    const ampel = schrankAmpel(schrankHinweise(p, s));
    const n = orteVon(p, s.id).length;
    return html`<figure key=${s.id} class=${klassen(s === offen && 'an')} onPointerDown=${() => s !== offen && oeffnen(s.id)}><${Schrankbild} p=${p} s=${s} seite=${ansicht.seite === 'hinten' ? 'hinten' : 'vorn'} m=${m} />
      <figcaption onContextMenu=${e => schrankMenue(e, s)}><b class="kuerzen"><i class="farbpunkt" style=${`background:${s.farbe}`} />${s.name}${ampel && html`<${Symbol} name=${ampel} klasse=${ampel} />`}</b><span class="zahl">${kwText(d.s.watt / 1000)}, ${zahl(d.frei)} HE frei</span><span>${n ? `${zahl(n)} Mal im Projekt` : 'noch nicht aufgestellt'}</span></figcaption></figure>`;
  })}<button type="button" class="schrank-neu" onClick=${neuerSchrankMenue}><${Symbol} name="plus" />Neuer Schrank</button></div>`}</div>`;
}

export function Flaeche() {
  const p = useProjekt();
  const s = useOffenerSchrank();
  const [ansicht, setze] = useSchrankAnsicht();
  const werkzeug = useRef(null);
  useTasten({ ...tasten(), 0: () => werkzeug.current?.einpassen() });
  useEffect(() => aktionenAnmelden(), []);
  useEffect(() => () => flachSetzen({ zug: null, ziel: null }), []);
  // Geräte gehören zu diesem Modul: andere Module sollen sie nicht in der Auswahl finden
  useEffect(() => () => { if (z.auswahl.some(e => e.art === 'einbau')) waehlen(z.auswahl.filter(e => e.art !== 'einbau')); }, []);
  if (!s) return html`<${Leer} symbol="schrank" titel="Noch kein Schrank" text="Legen Sie einen Schrank an, leer oder aus einer Vorlage."><${Knopf} art="haupt" symbol="plus" onKlick=${neuerSchrankMenue}>Schrank anlegen</${Knopf}></${Leer}>`;
  return html`<div class="schrank-mitte" data-blick=${ansicht.blick}>
    ${ansicht.blick === '3d' ? html`<${Schrankszene} key="3d" schrank=${s} tueren=${ansicht.tueren} werkzeug=${werkzeug} />` : ansicht.blick === 'alle' ? html`<${Alle} key="alle" p=${p} offen=${s} ansicht=${ansicht} />` : html`<${EinSchrank} key="ein" p=${p} s=${s} ansicht=${ansicht} />`}
    <${Kopfleiste} p=${p} s=${s} ansicht=${ansicht} setze=${setze} />
    ${ansicht.blick === '3d' && html`<div class="werkzeug schrank-zoom"><${Knopf} art="still" klein symbol="einpassen" tipp="Ganzen Schrank zeigen" taste="0" tippLage="links" onKlick=${() => werkzeug.current?.einpassen()} /><${Knopf} art="still" klein symbol="drehen" tipp="Von hinten" tippLage="links" onKlick=${() => werkzeug.current?.hinten()} /></div>`}
    <div class="schrank-unten"><${Exemplare} p=${p} s=${s} /></div>
  </div>`;
}
