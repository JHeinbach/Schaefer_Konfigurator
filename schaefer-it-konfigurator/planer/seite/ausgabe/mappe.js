/* =====================================================================
   Mappe: Vorschau, Druck (PDF) und PowerPoint aus denselben Seiten
   ---------------------------------------------------------------------
   mappeOeffnen('pdf' | 'folien')   Dialog mit Kapiteln, Räumen und Vorschau
   blattHtml(seite, bilder, o)      eine Seite als HTML in echten Millimetern (a4: 297 × 210)
   Inhalt: seiten.js, Bilder: bilder.js, Datei: folien.js
   ===================================================================== */
import { Balken, dateiName, Dialog, herunterladen, html, Knopf, Lader, Schalter, useEffect, useMemo, useRef, useState } from '../ui.js';
import { ansichtSetzen, ansichtVon, dialog, melden, z } from '../zustand.js';
import { mehrzahl } from '../format.js';
import { ohneInternes } from '../../kern/moduldaten/angebot.js';
import { BREITE, HOEHE, KAPITEL, RAND, seiten, zusammen } from './seiten.js';
import { bilderLaden, klimaLaden } from './bilder.js';
import { abgebrochen, luftholen } from './lauf.js';
import { stilDa } from './stil.js';

const LOGO = '/app/bilder/schaefer-werke-logo.png';
const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fest = t => esc(zusammen(t));
const mm = v => `${v.toFixed(2)}mm`;
const lage = (e, h = e.h) => `left:${mm(e.x)};top:${mm(e.y)};width:${mm(e.b)};${h == null ? '' : `height:${mm(h)};`}`;
const ORT = { l: 'left', m: 'center', r: 'right' };

function lauf(l, e) {
  const q = typeof l === 'string' ? { t: l } : l;
  const stil = [q.pt && `font-size:${q.pt}pt`, (q.leicht ?? e.leicht) && 'font-weight:300', (q.fett ?? e.fett) && 'font-weight:600', (q.leise ?? e.leise) && 'color:var(--p-leise)'].filter(Boolean).join(';');
  return `<span${stil ? ` style="${stil}"` : ''}>${fest(q.t)}</span>`;
}
function elementHtml(e, bilder) {
  if (e.art === 'text') {
    const p = e.absaetze.map(a => (e.punkte ? `<li>${(Array.isArray(a) ? a : [a]).map(l => lauf(l, e)).join('')}</li>` : `<p>${(Array.isArray(a) ? a : [a]).map(l => lauf(l, e)).join('')}</p>`)).join('');
    return `<div class="au-e text${e.kennzahl ? ' au-zahl' : ''}" style="${lage(e)}font-size:${e.pt}pt;text-align:${ORT[e.lage || 'l']}">${e.punkte ? `<ul>${p}</ul>` : p}</div>`;
  }
  if (e.art === 'tabelle') {
    const luft = s => (s.luft ? ` style="padding-left:${mm(s.luft)}"` : '');
    const kopf = e.kopf ? `<thead><tr style="height:${mm(e.kopfHoehe)}">${e.spalten.map(s => `<th class="${s.r ? 'r' : ''}"${luft(s)}>${esc(s.name)}</th>`).join('')}</tr></thead>` : '';
    const zelle = (c, i) => { const q = typeof c === 'object' && c ? c : { t: c }; return `<td class="${[e.spalten[i].r && 'r', q.leise && 'leise', q.fett && 'fett'].filter(Boolean).join(' ')}"${luft(e.spalten[i])}>${fest(q.t)}</td>`; };
    return `<table class="au-e" style="${lage(e, null)}font-size:${e.pt}pt"><colgroup>${e.spalten.map(s => `<col style="width:${mm(s.b)}">`).join('')}</colgroup>${kopf}<tbody>${e.zeilen.map(l => `<tr style="height:${mm(l.hoehe)}">${l.zellen.map(zelle).join('')}</tr>`).join('')}</tbody></table>`;
  }
  if (e.art === 'flaeche') return `<i class="au-e" style="${lage(e)}background:${e.farbe}${e.voll ? '' : '40'};border:.25mm solid ${e.farbe}"></i>`;
  if (e.art === 'bild') {
    const b = bilder.get(e);
    if (!b) return '';
    if (b.url) return `<img class="au-e" style="${lage(e)}" src="${b.url}" alt="${esc(e.alt)}">`;
    // Schaltbild: ganz ins Feld einpassen; alle anderen Zeichnungen stehen in ihrer echten Größe
    if (e.einpassen) return `<div class="au-e zeichnung passend" style="${lage(e)}">${b.svg}</div>`;
    return `<div class="au-e zeichnung" style="${lage(e)}">${b.svg}</div>`;
  }
  return '';
}
export function blattHtml(s, bilder, { nr, von, fuss, format = 'a4' }) {
  const kopf = s.deck ? `<img class="au-logo gross" src="${LOGO}" alt="SCHÄFER WERKE">` : `<img class="au-logo" src="${LOGO}" alt="SCHÄFER WERKE"><h2>${esc(s.titel)}</h2>${s.unter ? `<p class="au-unter">${fest(s.unter)}</p>` : ''}`;
  return `<section class="au-blatt${s.deck ? ' deck' : ''}" data-kapitel="${s.kapitel}" style="width:${BREITE}mm;height:${HOEHE[format]}mm">${kopf}${s.elemente.map(e => elementHtml(e, bilder)).join('')}${s.deck ? '' : `<footer style="left:${RAND}mm;right:${RAND}mm"><span>${esc(fuss)}</span><span>${nr} von ${von}</span></footer>`}</section>`;
}

async function drucken(blaetter, name) {
  const alles = document.createElement('div');
  alles.className = 'au-druck';
  alles.innerHTML = blaetter;
  const stil = document.createElement('style');
  stil.textContent = '@page { size: 297mm 210mm; margin: 0 } @media print { html, body { height: auto !important; overflow: visible !important; background: #fff !important } body > *:not(.au-druck) { display: none !important } }';
  document.body.append(stil, alles);
  await Promise.all([...alles.querySelectorAll('img')].map(b => b.decode().catch(() => {})));
  const alt = document.title;
  document.title = name;
  addEventListener('afterprint', () => { stil.remove(); alles.remove(); document.title = alt; }, { once: true });
  print();
}

const VORGABE = Object.fromEntries(KAPITEL.map(([id]) => [id, true]));
function Mappe({ art, zu }) {
  const p = useMemo(() => ohneInternes(z.projekt), []);
  const format = art === 'folien' ? 'folie' : 'a4';
  const imAngebot = p.raeume.filter(r => r.imAngebot);
  const [teile, setzeTeile] = useState({ ...VORGABE, ...ansichtVon('ausgabe').kapitel });
  const [raeume, setzeRaeume] = useState(() => (imAngebot.length ? imAngebot : p.raeume).map(r => r.id));
  const [stand, setzeStand] = useState({ anteil: 0, text: 'Seiten entstehen' });
  const [fertig, setzeFertig] = useState(null);
  const [fehler, setzeFehler] = useState('');
  const [sichert, setzeSichert] = useState(false);
  const vorrat = useRef({ klima: new Map(), bilder: new Map() });
  const kapitel = useMemo(() => new Set(KAPITEL.filter(([id]) => teile[id]).map(([id]) => id)), [teile]);

  useEffect(() => {
    const steuer = new AbortController();
    const pruefen = () => { if (steuer.signal.aborted) throw new DOMException('Abgebrochen', 'AbortError'); };
    const { klima, bilder: fertige } = vorrat.current;
    const ctx = {
      signal: steuer.signal,
      klima: anteil => { if (!steuer.signal.aborted) setzeStand({ anteil, text: 'Luft und Temperatur werden gerechnet' }); },
      weiter: async (anteil, text) => { pruefen(); setzeStand({ anteil, text }); await luftholen(); pruefen(); },
    };
    const bauen = async () => {
      const l = seiten(p, { kapitel, raeume, format, klima });
      const bilder = await bilderLaden(p, l, { ctx, klima, vorrat: fertige, dicht: format === 'a4' ? 9 : 10 });
      pruefen();
      setzeFertig({ seiten: l, bilder });
    };
    setzeFehler('');
    setzeStand({ anteil: 0, text: 'Bilder entstehen' });
    (async () => {
      try {
        await Promise.all([stilDa, document.fonts?.ready]);
        await bauen();
        const offen = kapitel.has('klima') ? raeume.filter(id => !klima.has(id)) : [];
        for (const id of offen) {
          const raum = p.raeume.find(r => r.id === id);
          klima.set(id, await klimaLaden(p, raum, ctx));
          pruefen();
        }
        if (offen.some(id => klima.get(id))) await bauen();
        setzeStand(null);
      } catch (e) {
        if (abgebrochen(e)) return;
        console.error(e);
        setzeStand(null);
        setzeFehler('Die Vorschau ließ sich nicht erzeugen.');
      }
    })();
    return () => steuer.abort();
  }, [p, kapitel, raeume.join()]);
  useEffect(() => () => { for (const b of vorrat.current.bilder.values()) if (b.url) URL.revokeObjectURL(b.url); }, []);

  const blaetter = useMemo(() => fertig && fertig.seiten.map((s, i) => blattHtml(s, fertig.bilder, { nr: i + 1, von: fertig.seiten.length, fuss: p.name, format })), [fertig]);
  const setze = (id, an) => { const neu = { ...teile, [id]: an }; setzeTeile(neu); ansichtSetzen('ausgabe', { kapitel: neu }); };
  const name = dateiName(`${p.name} ${art === 'folien' ? 'Präsentation' : 'Mappe'}`);
  const los = async () => {
    if (!blaetter || stand) return;
    setzeSichert(true);
    try {
      if (art === 'folien') {
        const { folien } = await import('./folien.js');
        const datei = await folien(fertig.seiten, fertig.bilder, { titel: p.name || 'Planung', fuss: p.name, logo: LOGO });
        herunterladen(new Blob([datei], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }), `${name}.pptx`);
      } else await drucken(blaetter.join(''), name);
    } catch (e) { console.error(e); melden(art === 'folien' ? 'Die PowerPoint-Datei ließ sich nicht erzeugen.' : 'Drucken hat nicht geklappt.', { art: 'fehler' }); } finally { setzeSichert(false); }
  };
  const seitenzahl = blaetter ? (art === 'folien' ? mehrzahl(blaetter.length, 'Folie', 'Folien') : mehrzahl(blaetter.length, 'Seite', 'Seiten')) : '';
  return html`<${Dialog} titel=${art === 'folien' ? 'PowerPoint' : 'Mappe'} groesse="riesig" klasse="au-dialog" zu=${zu} onSenden=${los} fuss=${html`<span class="leise" style="flex:1;align-self:center">${seitenzahl}</span><${Knopf} art="still" onKlick=${() => zu(null)}>Schließen</${Knopf}><${Knopf} art="haupt" typ="submit" laedt=${sichert} aus=${!blaetter || Boolean(stand)}>${art === 'folien' ? 'PowerPoint sichern' : 'Drucken oder als PDF sichern'}</${Knopf}>`}>
    <div class="au-mappe"><div class="au-wahl">
      ${KAPITEL.map(([id, titel]) => html`<${Schalter} key=${id} name=${titel} an=${teile[id]} onWert=${an => setze(id, an)} />`)}
      ${p.raeume.length > 1 && html`<h3>Räume</h3>${p.raeume.map(r => html`<${Schalter} key=${r.id} name=${r.name} an=${raeume.includes(r.id)} onWert=${an => setzeRaeume(l => p.raeume.map(x => x.id).filter(id => (id === r.id ? an : l.includes(id))))} />`)}`}
    </div>
    <div class="au-vorschau"><div class="au-blaetter ${format}" tabindex="0" aria-label="Seiten" dangerouslySetInnerHTML=${{ __html: blaetter?.join('') || '' }}></div>
      ${fehler ? html`<div class="au-stand"><p>${fehler}</p></div>` : stand && html`<div class=${`au-stand${blaetter ? ' klein' : ''}`} role="status">${!blaetter && html`<${Lader} text=${stand.text} />`}${blaetter && html`<span>${stand.text}</span>`}<${Balken} wert=${stand.anteil} name=${stand.text} /></div>`}
    </div></div></${Dialog}>`;
}
export const mappeOeffnen = art => dialog(Mappe, { art });
