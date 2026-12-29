/* Reiter „Struktur“: der Raum als Baum aus Reihen, Schränken und Objekten. Wählen, umbenennen (Doppelklick), ausblenden */
import { buchstabe, platzName } from '../../kern/modell.js';
import { html, klassen, Knopf, Leer, Symbol, useEffect, useLayoutEffect, useRef, useState } from '../ui.js';
import { mehrzahl } from '../format.js';
import { ansichtSetzen, tun, useProjekt, useRaum, useZ, waehlen, z } from '../zustand.js';
import { ausblenden, kontextMenue, reiheZu, teilName } from './aktionen.js';

const SYMBOL = { saeule: 'saeule', block: 'sperre', tuer: 'tuer', schrank: 'schrank', produkt: 'wuerfel', text: 'text', mass: 'mass' };
const GRUPPEN = [['Schränke und Produkte', ['schrank', 'produkt']], ['Raum', ['tuer', 'saeule', 'block']], ['Texte und Maße', ['text', 'mass']]];

function Umbenennen({ wert, onFertig, onZu }) {
  const el = useRef();
  useLayoutEffect(() => { el.current.focus(); el.current.select(); }, []);
  return html`<input ref=${el} class="plan-umbenennen" value=${wert} maxlength="60" aria-label="Neuer Name" onBlur=${onFertig} onKeyDown=${ev => { if (ev.key === 'Enter') ev.currentTarget.blur(); if (ev.key === 'Escape') { ev.stopPropagation(); onZu(); } }} />`;
}
function Eintrag({ e, name, text, symbol, farbe, tief, auf, onAuf, an, aus, umbenennen }) {
  const [neu, setzeNeu] = useState(null);
  const el = useRef();
  useEffect(() => { if (an && z.auswahl.length === 1) el.current?.scrollIntoView({ block: 'nearest' }); }, [an]);
  const klick = ev => {
    const dazu = ev.shiftKey || ev.metaKey || ev.ctrlKey;
    if (!dazu) waehlen(e);
    else waehlen(an ? z.auswahl.filter(x => x.id !== e.id) : [...z.auswahl.filter(x => (x.art === 'platz') === (e.art === 'platz')), e]);
  };
  const fertig = ev => { const t = ev.currentTarget.value.trim(); if (neu == null) return; setzeNeu(null); if (t !== name) umbenennen(t); };
  return html`<div ref=${el} class=${klassen('plan-ast', an && 'an', aus && 'aus')} style=${`padding-left:${8 + tief * 18}px`} role="treeitem" aria-selected=${String(!!an)} aria-expanded=${onAuf ? String(!!auf) : undefined}
    onContextMenu=${ev => { if (!an) waehlen(e); kontextMenue(ev); }}>
    ${onAuf ? html`<button type="button" class=${klassen('plan-auf', auf && 'offen')} aria-label=${auf ? 'Zuklappen' : 'Aufklappen'} onClick=${onAuf}><${Symbol} name="pfeilrechts" /></button>` : html`<span class="plan-auf" />`}
    ${farbe ? html`<i class="farbpunkt" style=${`background:${farbe}`} />` : html`<${Symbol} name=${symbol} />`}
    ${neu != null ? html`<${Umbenennen} wert=${neu} onFertig=${fertig} onZu=${() => setzeNeu(null)} />`
    : html`<button type="button" class="plan-ast-name" onClick=${klick} onDblClick=${umbenennen && (() => setzeNeu(name))} title=${umbenennen ? 'Doppelklick zum Umbenennen' : undefined}><span>${name}</span>${text && html`<small>${text}</small>`}</button>`}
    ${e.art !== 'platz' && html`<${Knopf} art="still" klein klasse="plan-auge" symbol=${aus ? 'augezu' : 'auge'} tipp=${aus ? 'Einblenden' : 'Ausblenden'} tippLage="links" onKlick=${() => ausblenden([e.id], !aus)} />`}
  </div>`;
}

export function Struktur() {
  const projekt = useProjekt();
  const raum = useRaum();
  const { auswahl, versteckt } = useZ(s => ({ auswahl: s.auswahl, versteckt: s.ansicht.plan?.versteckt }));
  const [offen, setzeOffen] = useState({});
  if (!raum) return html`<${Leer} symbol="raum" titel="Kein Raum" />`;
  if (!raum.reihen.length && !raum.objekte.length) return html`<${Leer} symbol="liste" titel="Noch nichts im Raum" text="Was Sie in den Raum stellen, erscheint hier als Liste." />`;
  const weg = new Set(versteckt || []);
  const an = id => auswahl.some(e => e.id === id);
  const reiheOffen = new Set(auswahl.filter(e => e.art === 'platz').map(e => reiheZu(e.id)?.id));
  return html`<div class="plan-baum" role="tree" aria-label="Struktur des Raums">
    ${raum.reihen.length > 0 && html`<div class="plan-baum-kopf"><span>Reihen</span>${raum.reihen.length > 1 && html`<${Knopf} art="still" klein symbol="liste" tipp="Neu durchzählen: A hinten links" tippLage="links" onKlick=${() => tun('plan.reihenOrdnen', { raum: raum.id })} />`}</div>`}
    ${raum.reihen.map((q, i) => {
      const auf = offen[q.id] ?? reiheOffen.has(q.id);
      return html`<${Eintrag} key=${q.id} e=${{ art: 'reihe', id: q.id }} name=${`Reihe ${buchstabe(i)}`} text=${mehrzahl(q.plaetze.length, 'Platz', 'Plätze')} symbol="raum" tief=${0} an=${an(q.id)} aus=${weg.has(q.id)} auf=${auf} onAuf=${() => setzeOffen({ ...offen, [q.id]: !auf })} />
        ${auf && q.plaetze.map(t => { const s = projekt.schraenke.find(x => x.id === t.typ); return html`<${Eintrag} key=${t.id} e=${{ art: 'platz', id: t.id }} name=${platzName(raum, q, t)} text=${t.typ === 'K' ? 'SideCooler' : t.typ === 'L' ? 'Lücke' : s?.name} symbol=${t.typ === 'K' ? 'kuehler' : 'sperre'} farbe=${s?.farbe} tief=${1} an=${an(t.id)} umbenennen=${name => tun('platz.benennen', { platz: t.id, name })} />`; })}`;
    })}
    ${GRUPPEN.map(([titel, arten]) => {
      const l = raum.objekte.filter(o => arten.includes(o.art));
      return l.length ? html`<div class="plan-baum-kopf"><span>${titel}</span></div>${l.map(o => { const s = o.schrank && projekt.schraenke.find(x => x.id === o.schrank); return html`<${Eintrag} key=${o.id} e=${{ art: 'objekt', id: o.id }} name=${teilName(projekt, raum, { art: 'objekt', id: o.id })} symbol=${SYMBOL[o.art]} farbe=${s?.farbe} tief=${0} an=${an(o.id)} aus=${weg.has(o.id)} umbenennen=${o.art === 'mass' ? null : name => tun('objekt.aendern', { objekt: o.id, ...(o.art === 'text' ? { text: name || 'Text' } : { name }) })} />`; })}` : null;
    })}
    ${weg.size > 0 && html`<div style="padding:12px 8px"><${Knopf} klein symbol="auge" onKlick=${() => ansichtSetzen('plan', { versteckt: [] })}>Alles einblenden</${Knopf}></div>`}
  </div>`;
}
