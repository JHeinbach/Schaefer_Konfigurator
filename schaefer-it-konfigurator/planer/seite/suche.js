/* Befehlssuche (⌘K): Module, Räume, Schränke und alle angemeldeten Aktionen */
import { html, Symbol, klassen, tasteText, useEffect, useLayoutEffect, useMemo, useRef, useState } from './ui.js';
import { aktionen, setzen, useZ, waehlen, z } from './zustand.js';
import { FERTIG } from './module.js';

const glatt = t => t.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
/** Punkte für einen Treffer; 0 = passt nicht. Alle Wörter müssen vorkommen */
function punkte(e, worte) {
  const titel = glatt(e.titel), alles = glatt(`${e.titel} ${e.text || ''} ${e.worte || ''} ${e.gruppe || ''}`); let p = 1;
  for (const w of worte) { if (!alles.includes(w)) return 0; p += titel.startsWith(w) ? 6 : titel.includes(` ${w}`) ? 4 : titel.includes(w) ? 2 : 0; }
  return p;
}
function eintraege() {
  const l = FERTIG.map(m => ({ id: `modul-${m.id}`, titel: m.name, text: m.text, symbol: m.symbol, gruppe: 'Gehe zu', tun: () => setzen({ modul: m.id }) }));
  const p = z.projekt;
  if (p) {
    for (const r of p.raeume) l.push({ id: r.id, titel: r.name, text: 'Raum öffnen', symbol: 'raum', gruppe: 'Räume', tun: () => setzen({ raumId: r.id, modul: 'raum', auswahl: [] }) });
    for (const s of p.schraenke) l.push({ id: s.id, titel: s.name, text: 'Schrank bestücken', symbol: 'schrank', gruppe: 'Schränke', tun: () => { setzen({ schrankId: s.id, modul: 'schrank' }); waehlen({ art: 'schrank', id: s.id }); } });
  }
  return [...[...aktionen.values()].filter(a => !a.wenn || a.wenn(z)).map(a => ({ gruppe: 'Befehle', ...a })), ...l];
}
export function Suche() {
  const offen = useZ(s => s.suche);
  return offen ? html`<${Fenster} />` : null;
}
function Fenster() {
  const [t, setzeT] = useState(''), [i, setzeI] = useState(0), feld = useRef(), liste = useRef(), alle = useMemo(eintraege, []);
  const worte = glatt(t).split(/\s+/).filter(Boolean);
  const treffer = useMemo(() => alle.map(e => ({ e, p: punkte(e, worte) })).filter(x => x.p).sort((a, b) => b.p - a.p).slice(0, 60).map(x => x.e), [t]);
  const gruppen = [...new Set(treffer.map(e => e.gruppe))].map(g => ({ g, l: treffer.filter(e => e.gruppe === g) })), flach = gruppen.flatMap(x => x.l);
  const zu = () => setzen({ suche: false }), los = e => { zu(); e?.tun(); };
  useLayoutEffect(() => { feld.current.focus(); }, []); // vor dem Zeichnen, sonst gehen schnell getippte Buchstaben verloren
  useEffect(() => { liste.current?.querySelector('.an')?.scrollIntoView({ block: 'nearest' }); }, [i, t]);
  const taste = e => {
    if (e.key === 'ArrowDown') setzeI((i + 1) % Math.max(1, flach.length)); else if (e.key === 'ArrowUp') setzeI((i - 1 + flach.length) % Math.max(1, flach.length));
    else if (e.key === 'Enter') los(flach[i]); else if (e.key === 'Escape') zu(); else return;
    e.preventDefault(); e.stopPropagation();
  };
  return html`<div class="schleier" onMouseDown=${e => { if (e.target === e.currentTarget) zu(); }}><div class="suche" role="dialog" aria-modal="true" aria-label="Suchen oder Befehl" onKeyDown=${taste}>
    <div class="suche-feld"><${Symbol} name="suche" /><input ref=${feld} type="text" role="combobox" aria-expanded="true" aria-controls="suche-liste" aria-label="Suchen oder Befehl" placeholder="Was möchten Sie tun?" autocomplete="off" value=${t} onInput=${e => { setzeT(e.currentTarget.value); setzeI(0); }} /><kbd>Esc</kbd></div>
    <div class="suche-liste" id="suche-liste" role="listbox" ref=${liste}>${flach.length ? gruppen.map(({ g, l }) => html`<div class="menue-titel">${g}</div>${l.map(e => { const n = flach.indexOf(e); return html`
      <button type="button" key=${e.id} role="option" aria-selected=${String(n === i)} tabindex="-1" class=${klassen('menue-zeile', n === i && 'an')} onMouseMove=${() => n !== i && setzeI(n)} onClick=${() => los(e)}><${Symbol} name=${e.symbol || 'pfeilrechts'} /><span>${e.titel}${e.text && html`<small>${e.text}</small>`}</span>${e.taste && html`<kbd>${tasteText(e.taste)}</kbd>`}</button>`; })}`) : html`<p class="leer">Nichts gefunden</p>`}</div></div></div>`;
}
