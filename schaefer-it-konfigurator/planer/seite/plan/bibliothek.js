/* =====================================================================
   Linke Spalte des Moduls Raum: Bibliothek (hineinziehen oder anklicken) und Struktur (struktur.js)
   ===================================================================== */
import { SCHRANK_VORLAGEN } from '../../kern/vorlagen.js';
import { schrankDaten } from '../../kern/bruecke.js';
import { produkt } from '../../kern/produkte.js';
import { PLANBAR } from '../../../werkzeug/bau/planbar.js';
import { Abschnitt, html, klassen, Knopf, Leer, Register, Spalte, Symbol, TextFeld, useMemo, useState, ziehen } from '../ui.js';
import { kwText, zahl } from '../format.js';
import { ansichtSetzen, melden, raumJetzt, setzen, tun, useProjekt, useRaum, useZ, z } from '../zustand.js';
import { gaenge, masseProdukt } from './geo.js';
import { typenImRaum } from './farben.js';
import { einfachStellen, hinstellen, zielVon, zielZeigen } from './einsetzen.js';
import { punktVon } from './tisch.js';
import { aendern, ansicht, ruhe, werkzeugSetzen } from './stand.js';
import { Struktur } from './struktur.js';

const GRUPPEN = [['schrank', 'Racks'], ['wand', 'Wandgehäuse'], ['loesung', 'Lösungen'], ['kuehlung', 'Kühlung'], ['zubehoer', 'Zubehör']];
const gruppeVon = e => ({ wasser: 'kuehlung', einhausung: 'zubehoer' }[e.gruppe] || e.gruppe);

/* ---------- Ziehen aus der Bibliothek ---------- */
let gezogenBis = 0;
function herausziehen(e, ding, name) {
  if (e.pointerType === 'touch') return; // Finger: antippen setzt, ziehen scrollt
  let schild = null;
  let ziel = null;
  const taste = ev => { if (ev.key === 'Escape') { ziel = null; abgebrochen = true; aendern(ruhe); schild?.remove(); } };
  let abgebrochen = false;
  ziehen(e, {
    start() {
      schild = document.createElement('div');
      schild.className = 'plan-schild';
      schild.textContent = name;
      document.body.append(schild);
      document.body.classList.add('plan-zieht');
      addEventListener('keydown', taste, true);
    },
    bewegt(dx, dy, ev) {
      if (abgebrochen) return;
      schild.style.transform = `translate(${ev.clientX + 14}px,${ev.clientY + 14}px)`;
      const raum = raumJetzt();
      const q = punktVon(ev);
      if (!raum || !q?.drin || document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.spalte')) {
        ziel = null;
        aendern(ruhe);
        schild.hidden = false;
        return;
      }
      ziel = zielVon(z.projekt, raum, ding, q.x, q.z, { frei: ev.metaKey || ev.ctrlKey });
      zielZeigen(z.projekt, raum, ding, ziel, q);
      schild.hidden = true;
    },
    ende(dx, dy, ev, gezogen) {
      removeEventListener('keydown', taste, true);
      document.body.classList.remove('plan-zieht');
      schild?.remove();
      if (gezogen) gezogenBis = Date.now() + 120;
      if (gezogen && ziel && !abgebrochen) { hinstellen(ding, ziel); document.querySelector('.plan-tisch')?.focus(); } else aendern(ruhe);
    },
  });
}
const zugriff = (ding, name) => ({
  onPointerDown: e => herausziehen(e, ding, name),
  onClick: () => { if (Date.now() > gezogenBis) einfachStellen(ding); },
  onDragStart: e => e.preventDefault(),
});

/* ---------- Kacheln ---------- */
/** Kleine Draufsicht: Farbe, Front unten */
const Sinnbild = ({ farbe, typ }) => (typ === 'K' ? html`<svg class="plan-sinnbild" viewBox="0 0 20 28" aria-hidden="true"><rect x="5" y="1" width="10" height="26" rx="1" fill="#D9ECFA" stroke="#2B7FB8" /><circle cx="10" cy="8" r="2.600" fill="none" stroke="#2B7FB8" /><circle cx="10" cy="19" r="2.600" fill="none" stroke="#2B7FB8" /></svg>`
  : typ === 'L' ? html`<svg class="plan-sinnbild" viewBox="0 0 20 28" aria-hidden="true"><rect x="2" y="1" width="16" height="26" rx="1" fill="none" stroke="currentColor" stroke-dasharray="3 2" /></svg>`
    : html`<svg class="plan-sinnbild" viewBox="0 0 20 28" aria-hidden="true"><rect x="1" y="1" width="18" height="26" rx="1" fill=${farbe} fill-opacity=".22" stroke=${farbe} /><rect x="1" y="23" width="18" height="4" fill=${farbe} /></svg>`);
const Stueck = ({ ding, name, text, farbe, typ, rechts }) => html`<div class="plan-stueck"><button type="button" class="plan-stueck-knopf" ...${zugriff(ding, name)} aria-label=${`${name} in den Raum stellen`}><${Sinnbild} farbe=${farbe} typ=${typ} /><span class="zeile-text"><b>${name}</b>${text && html`<span>${text}</span>`}</span></button>${rechts}</div>`;
function Kachel({ e }) {
  const def = produkt(e.id);
  const bild = def?.startseite?.[0]?.bild;
  const imRack = e.aufstellung === 'rack';
  const m = imRack ? null : masseProdukt(e.id, {});
  const klick = () => {
    if (Date.now() < gezogenBis) return;
    if (e.id === 'einhausung' && einhausen()) return;
    if (!imRack) { einfachStellen({ art: 'produkt', id: e.id }); return; }
    melden(`${e.name} gehört in einen Schrank.`, { knopf: { text: 'Schränke öffnen', tun: () => setzen({ modul: 'schrank' }) } });
  };
  const griffe = imRack ? {} : zugriff({ art: 'produkt', id: e.id }, e.name);
  return html`<button type="button" class=${klassen('plan-kachel', imRack && 'im-rack')} ...${griffe} onClick=${klick} title=${def?.tagline || e.name}>
    <span class="plan-kachel-bild">${bild ? html`<img src=${def.basis + bild} alt="" loading="lazy" draggable="false" />` : html`<${Symbol} name="schrank" />`}</span>
    <b>${def?.name || e.name}</b><span>${m ? `${zahl(m.breite)} × ${zahl(m.tiefe)}` : 'im Schrank'}</span></button>`;
}
/** Einhausung über einen passenden Kaltgang legen. false = kein Gang da, dann als freies Produkt stellen */
function einhausen() {
  const raum = raumJetzt();
  if (!raum || raum.w.einhausung === 'kalt') return false;
  const kalt = gaenge(z.projekt, raum).filter(g => g.art === 'kalt' && g.gang != null);
  if (!kalt.length) return false;
  tun('raum.aendern', { raum: raum.id, w: { einhausung: 'kalt' } });
  melden(kalt.some(g => g.passt) ? 'Der Kaltgang ist eingehaust.' : 'Die Einhausung kommt, sobald beide Reihen gleich lang sind und 1.000, 1.200 oder 1.800 mm Abstand haben.', kalt.some(g => g.passt) ? {} : { knopf: { text: 'Angleichen', tun: () => tun('gang.angleichen', { raum: raum.id }) } });
  return true;
}
const RAUMTEILE = [['tuer', 'Raumtür', 'tuer'], ['saeule', 'Säule', 'saeule'], ['block', 'Gesperrte Fläche', 'sperre'], ['ecke', 'Ecke abziehen', 'ecke'], ['text', 'Text', 'text'], ['mass', 'Maßlinie', 'mass']];

function Bibliothek() {
  const [suche, setzeSuche] = useState('');
  const projekt = useProjekt();
  const raum = useRaum();
  const passt = (...t) => !suche || suche.toLowerCase().split(/\s+/).every(w => t.join(' ').toLowerCase().includes(w));
  const hier = useMemo(() => new Map(raum ? typenImRaum(projekt, raum).map(x => [x.schrank.id, x.anzahl]) : []), [projekt, raum]);
  const eigene = projekt.schraenke.filter(s => passt(s.name, produkt(s.produkt)?.name, 'schrank rack'));
  const vorlagen = SCHRANK_VORLAGEN.filter(v => passt(v.name, v.text, 'vorlage rack schrank') && !projekt.schraenke.some(s => s.name === v.name));
  const reihe = [['K', 'SideCooler', 'Kühlgerät zwischen den Racks, 300 mm', 'kühlung klima'], ['L', 'Lücke', 'Platz für ein späteres Rack, 600 mm', 'frei leer']].filter(([, n, t, w]) => passt(n, t, w));
  const teile = RAUMTEILE.filter(([, n]) => passt(n, 'raum'));
  const gruppen = GRUPPEN.map(([id, name]) => [id, name, Object.values(PLANBAR).filter(e => gruppeVon(e) === id && passt(e.name, produkt(e.id)?.name, produkt(e.id)?.tagline, name))]).filter(([, , l]) => l.length);
  const offen = !!suche;
  const Teil = ({ id, titel, auf = true, children }) => (offen ? html`<div class="plan-treffer"><span class="feld-name">${titel}</span>${children}</div>` : html`<${Abschnitt} id=${`plan-b-${id}`} titel=${titel} offen=${auf}>${children}</${Abschnitt}>`);
  if (!raum) return html`<${Leer} symbol="raum" titel="Kein Raum" />`;
  const nichts = !eigene.length && !vorlagen.length && !reihe.length && !teile.length && !gruppen.length;
  return html`<div class="plan-suche"><${TextFeld} wert=${suche} sofort symbol="suche" platzhalter="Schränke und Produkte suchen" onWert=${setzeSuche} aria-label="Bibliothek durchsuchen" /></div>
    ${nichts && html`<${Leer} symbol="suche" titel="Nichts gefunden" text="Versuchen Sie es mit einem anderen Wort." />`}
    ${eigene.length > 0 && Teil({ id: 'eigene', titel: 'Schränke im Projekt', children: html`<div class="plan-stuecke">${eigene.map(s => html`<${Stueck} key=${s.id} ding=${{ art: 'typ', id: s.id }} name=${s.name} farbe=${s.farbe} text=${`${kwText(schrankDaten(projekt, s).s.watt / 1000)}${hier.get(s.id) ? `, ${zahl(hier.get(s.id))} im Raum` : ''}`} rechts=${html`<${Knopf} art="still" klein symbol="bearbeiten" tipp="Bestücken" tippLage="links" onKlick=${() => setzen({ schrankId: s.id, modul: 'schrank' })} />`} />`)}</div>` })}
    ${vorlagen.length > 0 && Teil({ id: 'vorlagen', titel: 'Vorlagen', children: html`<div class="plan-stuecke">${vorlagen.map(v => html`<${Stueck} key=${v.id} ding=${{ art: 'vorlage', id: v.id }} name=${v.name} text=${v.text} farbe=${v.farbe} />`)}</div>` })}
    ${reihe.length > 0 && Teil({ id: 'reihe', titel: 'Für die Reihe', children: html`<div class="plan-stuecke">${reihe.map(([id, name, text]) => html`<${Stueck} key=${id} ding=${{ art: id }} name=${name} text=${text} typ=${id} />`)}</div>` })}
    ${teile.length > 0 && Teil({ id: 'raum', titel: 'Raum', children: html`<div class="plan-teile">${teile.map(([id, name, symbol]) => (['ecke', 'mass'].includes(id) ? html`<button type="button" key=${id} onClick=${() => { if (ansicht().blick === '3d') ansichtSetzen('plan', { blick: 'geteilt' }); werkzeugSetzen(id); }}><${Symbol} name=${symbol} /><span>${name}</span></button>` : html`<button type="button" key=${id} ...${zugriff({ art: id }, name)}><${Symbol} name=${symbol} /><span>${name}</span></button>`))}</div>` })}
    ${gruppen.map(([id, name, l]) => Teil({ id: `g-${id}`, titel: name, auf: id === 'schrank' || id === 'loesung', children: html`<div class="plan-kacheln">${l.map(e => html`<${Kachel} key=${e.id} e=${e} />`)}</div>` }))}`;
}
export function Links() {
  const reiter = useZ(s => s.ansicht.plan?.reiter || 'bibliothek');
  const zahlTeile = useZ(s => { const r = raumJetzt(s); return r ? r.reihen.length + r.objekte.length : 0; });
  return html`<${Spalte} seite="links" klasse="plan-links"><${Register} voll wert=${reiter} onWert=${id => ansichtSetzen('plan', { reiter: id })} reiter=${[{ id: 'bibliothek', name: 'Bibliothek' }, { id: 'struktur', name: 'Struktur', zahl: zahlTeile || null }]} />
    ${reiter === 'struktur' ? html`<${Struktur} />` : html`<${Bibliothek} />`}</${Spalte}>`;
}
