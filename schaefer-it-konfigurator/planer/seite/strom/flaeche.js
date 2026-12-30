/* Modul Strom, Mitte: Reiter und Schaltbild mit Ausfall durch Anklicken. Energie: energieseite.js, Verkabelung: kabelseite.js */
import { folge, teilName } from '../../kern/strom/aufbau.js';
import { kreiseCsv } from '../../kern/strom/liste.js';
import { Knopf, Leer, Symbol, Wahl, dateiName, herunterladen, html, klassen, useEffect, useGroesse, useLayoutEffect, useMemo, useRef, useState, ziehen } from '../ui.js';
import { aktion, menue, waehlen } from '../zustand.js';
import { Energieseite } from './energieseite.js';
import { Kabelseite } from './kabelseite.js';
import { REITER, useLage } from './lage.js';
import { schaltbildMasse, schaltbildSvg } from './schaltbild.js';

export function Flaeche() {
  const l = useLage();
  const setze = l?.setze;
  useEffect(() => {
    if (!setze) return undefined;
    const ab = REITER.map(r => aktion({ id: `strom-${r.wert}`, gruppe: 'Strom', titel: `${r.name} zeigen`, symbol: r.wert === 'kabel' ? 'kabel' : 'strom', worte: r.wert === 'energie' ? 'PUE Kosten CO2 Abwärme' : r.wert === 'kabel' ? 'Kabelliste Trasse Patchkabel' : 'Schaltbild USV Ausfall Phasen', wenn: s => s.modul === 'strom', tun: () => setze({ reiter: r.wert }) }));
    return () => ab.forEach(f => f());
  }, [Boolean(l)]);
  if (!l) return html`<${Leer} symbol="raum" titel="Noch kein Raum" text="Lege zuerst einen Raum an." />`;
  const { reiter } = l.ansicht;
  return html`<section class="strom" data-reiter=${reiter}>
    ${l.v.leer ? html`<${Leer} symbol="strom" titel="Noch keine Last im Raum" text="Stelle Schränke mit Geräten in den Raum. Dann rechnet der Planer Versorgung, Energie und Kabel." />`
    : reiter === 'energie' ? html`<${Energieseite} l=${l} />`
    : reiter === 'kabel' ? html`<${Kabelseite} l=${l} />`
    : html`<${Versorgung} l=${l} />`}
    <div class="werkzeug strom-reiter"><${Wahl} wert=${reiter} tipp="Bereich" optionen=${REITER} onWert=${wert => l.setze({ reiter: wert })} /></div>
  </section>`;
}

/** Schaltbild als Datei */
export function schaltbildSpeichern(l) {
  herunterladen(schaltbildSvg(l.projekt, l.raum, { aus: l.b.aus, farbe: l.ansicht.farbe, titel: l.projekt.name || 'Stromversorgung' }), `${dateiName(`${l.projekt.name} ${l.raum.name} Schaltbild`)}.svg`, 'image/svg+xml');
}
export const kreiseSpeichern = l => herunterladen(kreiseCsv(l.v), `${dateiName(`${l.projekt.name} ${l.raum.name} Stromkreise`)}.csv`, 'text/csv');

const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const RAND = 24;
const OBEN = 78;
const UNTEN = 84;

function Versorgung({ l }) {
  const { projekt, raum, b, ansicht } = l;
  const [ref, g] = useGroesse();
  const [blick, setzeBlick] = useState(null);
  const stand = useRef(null);
  const fokus = useRef(null);
  const masse = useMemo(() => schaltbildMasse(projekt, raum, { schirm: true }), [projekt, raum]);
  const svg = useMemo(() => schaltbildSvg(projekt, raum, { schirm: true, aus: b.aus, farbe: ansicht.farbe, gewaehlt: l.gewaehlt }), [projekt, raum, b, ansicht.farbe, l.gewaehlt]);

  // Am Anfang so groß, dass man alles lesen kann; „Einpassen“ zeigt das ganze Bild
  const ganz = g.b ? Math.min((g.b - 2 * RAND) / masse.breite, (g.h - OBEN - UNTEN) / masse.hoehe) : 1;
  const breit = g.b ? (g.b - 2 * RAND) / masse.breite : 1;
  const anfang = klemme(breit, 0.62, 1.15);
  const mitte = s => ({ s, x: Math.max(RAND, (g.b - masse.breite * s) / 2), y: OBEN + Math.max(0, (g.h - OBEN - UNTEN - masse.hoehe * s) / 2) });
  const jetzt = blick || mitte(ganz >= 0.8 ? Math.min(ganz, 1.15) : anfang);
  stand.current = jetzt;
  useEffect(() => setzeBlick(null), [raum.id, masse.breite, masse.hoehe]);
  const halten = q => ({ s: q.s, x: klemme(q.x, Math.min(RAND, g.b - RAND - masse.breite * q.s), Math.max(RAND, g.b - masse.breite * q.s - RAND)), y: klemme(q.y, Math.min(OBEN, g.h - UNTEN - masse.hoehe * q.s), Math.max(OBEN, g.h - UNTEN - masse.hoehe * q.s)) });
  const zoom = (faktor, px = g.b / 2, py = g.h / 2) => {
    const alt = stand.current;
    const s = klemme(alt.s * faktor, Math.min(ganz, 0.4), 2.5);
    setzeBlick(halten({ s, x: px - (px - alt.x) * s / alt.s, y: py - (py - alt.y) * s / alt.s }));
  };
  const rad = useRef(null);
  rad.current = e => {
    e.preventDefault();
    const r = ref.current.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-klemme(e.deltaY, -40, 40) * 0.008), e.clientX - r.left, e.clientY - r.top);
    else setzeBlick(halten({ ...stand.current, x: stand.current.x - e.deltaX, y: stand.current.y - e.deltaY }));
  };
  useEffect(() => {
    const el = ref.current;
    const f = e => rad.current(e);
    el.addEventListener('wheel', f, { passive: false });
    return () => el.removeEventListener('wheel', f);
  }, []);

  const treffen = el => {
    const teil = el.closest?.('[data-teil]')?.dataset.teil;
    if (teil) { l.ausfall(teil); return; }
    const id = el.closest?.('[data-schrank]')?.dataset.schrank;
    if (!id) { waehlen(null); return; }
    if (raum.reihen.some(q => q.plaetze.some(t => t.id === id))) waehlen({ art: 'platz', id });
    else if (raum.objekte.some(o => o.id === id)) waehlen({ art: 'objekt', id });
  };
  const druecken = e => {
    if (e.button || e.target.closest('.werkzeug, .strom-stand')) return;
    const ziel = e.target;
    const start = stand.current;
    ziehen(e, { bewegt: (dx, dy) => setzeBlick(halten({ ...start, x: start.x + dx, y: start.y + dy })), ende: (dx, dy, e2, gezogen) => { if (!gezogen) treffen(ziel); } });
  };
  const taste = e => {
    const id = e.target.closest?.('[data-teil]')?.dataset.teil;
    if (!id || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    fokus.current = id;
    l.ausfall(id);
  };
  // Nach dem Neuzeichnen bleibt der Tastaturfokus auf demselben Teil
  useLayoutEffect(() => {
    if (!fokus.current) return;
    ref.current.querySelector(`[data-teil="${CSS.escape(fokus.current)}"]`)?.focus();
    fokus.current = null;
  }, [svg]);

  return html`<div class="strom-buehne" ref=${ref} onPointerDown=${druecken} onKeyDown=${taste}>
    ${g.b > 0 && html`<div class="strom-blatt" style=${`width:${masse.breite}px;height:${masse.hoehe}px;transform:translate(${jetzt.x}px,${jetzt.y}px) scale(${jetzt.s})`} dangerouslySetInnerHTML=${{ __html: svg }} />`}
    <div class="werkzeug strom-blick">
      <${Knopf} art="still" symbol="minus" tipp="Kleiner" onKlick=${() => zoom(1 / 1.25)} />
      <${Knopf} art="still" symbol="plus" tipp="Größer" onKlick=${() => zoom(1.25)} />
      <${Knopf} art="still" symbol="einpassen" tipp="Ganzes Bild" onKlick=${() => setzeBlick(mitte(Math.min(ganz, 1.15)))} />
      <span class="trenner" />
      <${Knopf} art="still" symbol="herunterladen" tipp="Speichern" tippLage="links" onKlick=${e => menue(e, [{ titel: 'Schaltbild als SVG', symbol: 'blatt', tun: () => schaltbildSpeichern(l) }, { titel: 'Stromkreise als CSV', symbol: 'tabelle', tun: () => kreiseSpeichern(l) }])} />
    </div>
    <${Stand} l=${l} />
    <div class="werkzeug strom-legende">
      <${Wahl} wert=${ansicht.farbe} tipp="Farben" optionen=${[{ wert: 'last', name: 'Auslastung' }, { wert: 'weg', name: 'Wege' }]} onWert=${farbe => l.setze({ farbe })} />
      <span class="strom-farben">${(ansicht.farbe === 'weg' ? [['strom-a', 'A'], ...(l.v.zweiWege ? [['strom-b', 'B']] : []), ['strom-k', 'Kühlung']] : [['strom-gut', 'bis 80 %'], ['warn-stark', 'bis 100 %'], ['fehler', 'zu viel']]).map(([f, name]) => html`<span key=${f}><i style=${`background:var(--${f})`} />${name}</span>`)}</span>
    </div>
  </div>`;
}

/** Was ist ausgefallen, was folgt daraus */
function Stand({ l }) {
  const { v, b } = l;
  if (!b.aus.size) return html`<div class="strom-stand leise"><${Symbol} name="zeiger" /><span>Teil anklicken und Ausfall testen</span></div>`;
  const f = folge(v, b);
  const namen = [...b.aus].map(id => teilName(v, id));
  return html`<div class=${klassen('strom-stand', f.art)} role="status"><span><b>${namen.slice(0, 2).join(', ')}${namen.length > 2 ? ` und ${namen.length - 2} weitere` : ''} aus.</b> ${f.satz}</span>
    <${Knopf} klein onKlick=${() => l.setzeAus([])}>Alles ein<//></div>`;
}
