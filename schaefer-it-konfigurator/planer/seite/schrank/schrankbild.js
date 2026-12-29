/* =====================================================================
   Schrankbild: Vorder- oder Rückansicht eines Schranks mit allen Geräten, maßstäblich
   ---------------------------------------------------------------------
   <Schrankbild p s seite="vorn|hinten" m=${Bildpunkte je mm} beschriftung gross />
   Rahmen, Schienen und Kabelführung sind ein Bild des 3D-Modells, genau von vorn oder hinten (motor.js, frontbild).
   Lage und Zahl der Höheneinheiten kommen aus dem 3D-Modell (kern/schrankplan.js, schrankmasse). Beim Ziehen zeigt das Bild schon, was beim
   Loslassen geschieht: Nachbarn rücken, tauschen oder die Stelle wird rot.
   ===================================================================== */
import { schrankDaten } from '../../kern/bruecke.js';
import { heDes, heText, nameDes, schrankmasse } from '../../kern/schrankplan.js';
import { techVon } from '../../kern/technik.js';
import { wattText, zahl } from '../format.js';
import { html, klassen, useEffect, useMemo, useState } from '../ui.js';
import { useZ, waehlen, z } from '../zustand.js';
import { geraetBild, WEITE } from './bild.js';
import { gewaehlte, geraetMenue, nameTippen, teileVon } from './aktionen.js';
import { flachSetzen, useFlach } from './stand.js';
import { geraetZiehen, stelleUnter } from './ziehen.js';

/** Was wo sitzt: Geräte mit ihrer Lage, beim Ziehen mit der vorläufigen */
function inhalt(p, s, d, zug) {
  const hier = zug?.schrank === s.id && zug.erg && zug.erg.art !== 'nein' ? zug.erg : null;
  const gezogen = new Set((zug?.teile || []).map(t => t.einbau).filter(Boolean));
  const l = [];
  for (const q of d.b.plaetze) {
    const e = q.einbau;
    if (!e) {
      // Blindblenden setzt der Planer selbst; beim Ziehen stören sie nur
      if (!hier) l.push({ key: `auto-${q.he}-${q.id}`, he: q.he, h: q.hoehe, id: q.id, auto: true });
      continue;
    }
    if (gezogen.has(e.id) && (!hier || hier.art === 'tausch')) { l.push({ key: e.id, he: hier ? zug.he : q.he, h: q.hoehe, id: q.id, e, art: hier ? 'zieht' : 'weg' }); continue; }
    if (hier?.tausch === e.id) {
      const von = s.bestueckung.find(x => gezogen.has(x.id));
      l.push({ key: e.id, he: von ? von.he : q.he, h: q.hoehe, id: q.id, e, art: von ? 'rueckt' : 'weg' });
      continue;
    }
    const neu = hier?.lage.get(e.id);
    l.push({ key: e.id, he: neu ?? q.he, h: q.hoehe, id: q.id, e, art: gezogen.has(e.id) ? 'zieht' : neu != null && neu !== q.he ? 'rueckt' : '' });
  }
  if (hier) for (const [i, t] of zug.teile.entries()) if (!s.bestueckung.some(e => e.id === t.einbau)) l.push({ key: `neu-${i}`, he: zug.he + t.dhe, h: heDes(p, t.geraet, d.v), id: t.geraet, art: 'zieht' });
  return l;
}

function Geraet({ p, s, d, g, masse, f, m, seite, gewaehlt, chip }) {
  const e = g.e;
  const name = e?.name || nameDes(p, g.id);
  const stil = `bottom:${((g.he - f.start) * f.einheit * m).toFixed(2)}px;height:${(g.h * f.einheit * m).toFixed(2)}px`;
  const bild = geraetBild(g.id, { seite, werte: d.v });
  const innen = html`<img src=${bild} alt="" draggable="false" />`;
  if (g.auto) return html`<div class="schrank-auto" style=${stil} title=${`${nameDes(p, g.id)}, automatisch gesetzt`}>${innen}</div>`;
  const greifen = ev => {
    if (ev.button || !e) return;
    const viele = gewaehlte();
    const block = gewaehlt && viele.schrank === s ? viele.einbauten : [e];
    const ab = block[0].he;
    const stelle = stelleUnter(ev.clientX, ev.clientY);
    geraetZiehen(ev, {
      teile: teileVon(block), griff: Math.max(0, (stelle?.he ?? g.he) - ab), bild: geraetBild(g.id, { werte: d.v }), name: block.length > 1 ? `${block.length} Geräte` : name,
      klick: q => waehlen({ art: 'einbau', id: e.id }, { dazu: q.shiftKey || q.metaKey || q.ctrlKey }),
    });
  };
  return html`<button type="button" class=${klassen('schrank-geraet', g.art, gewaehlt && 'an')} style=${stil} data-einbau=${e?.id} aria-pressed=${String(Boolean(gewaehlt))} aria-label=${`${heText(d.eintrag, masse.felder, g.he, g.h)}, ${name}`}
    onPointerDown=${greifen} onClick=${ev => ev.detail === 0 && e && waehlen({ art: 'einbau', id: e.id })} onDblClick=${() => nameTippen()} onContextMenu=${ev => e && geraetMenue(ev, e)} onDragStart=${ev => ev.preventDefault()}>${innen}${chip && e && html`<span class=${klassen('schrank-chip', e.name && 'fest')}>${name}</span>`}</button>`;
}

function Feld({ p, s, d, masse, f, m, seite, l, ziel, wahl, zug, chip, aussen }) {
  const he = f.einheit * m;
  const nein = zug?.schrank === s.id && zug.erg?.art === 'nein' && zug.he >= f.start && zug.he < f.start + f.n ? zug : null;
  const hoch = nein ? Math.max(...nein.teile.map(t => t.dhe + heDes(p, t.geraet, d.v))) : 0;
  const x = masse.breite / 2 + (seite === 'hinten' ? -f.x : f.x) - WEITE[f.weite] / 2;
  const leer = ev => {
    if (ev.target.closest('.schrank-geraet')) return;
    const q = stelleUnter(ev.clientX, ev.clientY);
    if (q) flachSetzen({ ziel: ziel?.schrank === s.id && ziel.he === q.he ? null : { schrank: s.id, he: q.he } });
    waehlen(null);
  };
  const jede = he >= 11 ? 1 : 5;
  const zahlen = Array.from({ length: f.n }, (_, i) => i + 1).filter(i => i === 1 || i % jede === 0);
  const skala = wo => html`<span class=${`schrank-skala ${wo}`} aria-hidden="true">${zahlen.map(i => html`<i style=${`bottom:${((i - 0.5) * he).toFixed(1)}px`} class=${ziel?.schrank === s.id && ziel.he === f.start + i - 1 ? 'an' : ''}>${i}</i>`)}</span>`;
  return html`<div class="schrank-feld" data-n=${f.n} data-start=${f.start} style=${`left:${(x * m).toFixed(1)}px;bottom:${(f.y * m).toFixed(1)}px;width:${(WEITE[f.weite] * m).toFixed(1)}px;height:${(f.n * he).toFixed(1)}px;--he:${he.toFixed(3)}px;--skala:${aussen ? (x * m + 7).toFixed(1) : 3}px`} onClick=${leer}>
    ${skala('links')}${!aussen && skala('rechts')}
    ${d.vorbelegt.filter(q => q.he >= f.start && q.he < f.start + f.n).map(q => html`<div class="schrank-fest" style=${`bottom:${((q.he - f.start) * he).toFixed(2)}px;height:${(q.hoehe * he).toFixed(2)}px`}><span class="kuerzen">${q.name}</span></div>`)}
    ${ziel?.schrank === s.id && ziel.he >= f.start && ziel.he < f.start + f.n && html`<div class="schrank-ziel" style=${`bottom:${((ziel.he - f.start) * he).toFixed(2)}px;height:${he.toFixed(2)}px`} />`}
    ${l.filter(g => g.he >= f.start && g.he < f.start + f.n).map(g => html`<${Geraet} key=${g.key} p=${p} s=${s} d=${d} g=${g} masse=${masse} f=${f} m=${m} seite=${seite} gewaehlt=${g.e && wahl.has(g.e.id)} chip=${chip && g.h * he >= 12} />`)}
    ${nein && html`<div class="schrank-nein" style=${`bottom:${((nein.he - f.start) * he).toFixed(2)}px;height:${(Math.min(hoch, f.start + f.n - nein.he) * he).toFixed(2)}px`} />`}
  </div>`;
}

/** Bild des leeren Schranks { url, rand }; null, solange es entsteht */
function useRahmen(p, s, seite, aus) {
  const [bild, setze] = useState(null);
  useEffect(() => {
    if (aus) { setze(null); return undefined; }
    let da = true;
    import('../szene/motor.js').then(x => x.holeMotor().api.frontbild(p, s, seite).then(url => ({ url, rand: x.FRONTRAND }))).then(u => da && setze(u), e => console.error(e));
    return () => { da = false; };
  }, [s.produkt, s.werte, s.auto, seite, aus]);
  return bild;
}
export function Schrankbild({ p, s, seite = 'vorn', m, beschriftung = false }) {
  const { zug, ziel } = useFlach();
  const auswahl = useZ(st => st.auswahl);
  const wahl = useMemo(() => new Set(auswahl.filter(e => e.art === 'einbau').map(e => e.id)), [auswahl]);
  const d = schrankDaten(p, s);
  const masse = schrankmasse(d.eintrag, d.v);
  const betrifft = zug && (zug.schrank === s.id || zug.teile.some(t => s.bestueckung.some(e => e.id === t.einbau))) ? zug : null;
  const l = useMemo(() => inhalt(p, s, d, betrifft), [p, s, d, betrifft]);
  const [b, h] = [masse.breite * m, masse.hoehe * m];
  // Mehrere Abteile nebeneinander (Mini DC): Namen passen nicht an die Seite
  const spalte = masse.felder.every(f => Math.abs(f.x - masse.felder[0].x) < 5);
  const f0 = masse.felder[0];
  const rahmen = useRahmen(p, s, seite, masse.senkrecht);
  /** Zu wenig Platz für eine Zeile je Gerät: gleiche Nachbarn zusammenfassen */
  const namen = liste => {
    const aus = [];
    for (const g of [...liste].sort((a, c) => a.he - c.he)) {
      const name = g.e.name || nameDes(z.projekt, g.id), watt = g.e.watt ?? techVon(g.id)?.watt ?? 0, vor = aus.at(-1);
      if (vor && vor.name === name && vor.he + vor.h === g.he && g.h * f0.einheit * m < 15) Object.assign(vor, { h: vor.h + g.h, zahl: vor.zahl + 1, watt: vor.watt + watt });
      else aus.push({ ...g, name, watt, zahl: 1 });
    }
    return aus;
  };
  const feldZu = he => masse.felder.find(f => he >= f.start && he < f.start + f.n) || f0;
  return html`<div class=${klassen('schrank-bild', zug && 'bewegt', rahmen && 'echt')} data-schrank=${s.id} data-farbe=${String(d.v.farbe || '').includes('9005') ? 'schwarz' : 'grau'} style=${`width:${b.toFixed(1)}px;height:${h.toFixed(1)}px`}>
    <div class="schrank-rahmen" aria-hidden="true" style=${rahmen ? `background-image:url(${rahmen.url});inset:${[-1, -1, 0, -1].map(q => `${(q * rahmen.rand * m).toFixed(2)}px`).join(' ')}` : undefined} />
    ${masse.felder.map(f => html`<${Feld} key=${f.start} p=${p} s=${s} d=${d} masse=${masse} f=${f} m=${m} seite=${seite} l=${l} ziel=${ziel} wahl=${wahl} zug=${zug} chip=${!(beschriftung && spalte)} aussen=${spalte} />`)}
    ${beschriftung && spalte && html`<div class="schrank-namen" style=${`left:${(b + 14).toFixed(0)}px`}>${namen(l.filter(g => g.e && g.art !== 'weg')).map(g => {
      const f = feldZu(g.he);
      const watt = g.watt;
      return html`<button type="button" key=${g.key} class=${klassen('schrank-name', wahl.has(g.e.id) && 'an')} tabindex="-1" style=${`bottom:${((f.y + (g.he - f.start + g.h / 2) * f.einheit) * m - 8).toFixed(1)}px`} onClick=${ev => waehlen({ art: 'einbau', id: g.e.id }, { dazu: ev.shiftKey || ev.metaKey })} onContextMenu=${ev => geraetMenue(ev, g.e)}>
        <span class="kuerzen">${g.zahl > 1 ? `${g.zahl} × ` : ''}${g.name}</span>${watt ? html`<small class="zahl">${wattText(watt)}</small>` : ''}</button>`;
    })}</div>`}
    ${beschriftung && !masse.felder.length && html`<div class="schrank-ohne">Dieses Produkt lässt sich nicht bestücken.</div>`}
  </div>`;
}
export const liegend = (p, s) => { const d = schrankDaten(p, s); return schrankmasse(d.eintrag, d.v).senkrecht; };
/** Bildpunkte je mm, damit der höchste Schrank in die Fläche passt */
export function massstab(p, l, hoehe, breite = Infinity) {
  const masse = l.map(s => { const d = schrankDaten(p, s); return schrankmasse(d.eintrag, d.v); });
  return Math.max(0.12, Math.min(0.62, hoehe / Math.max(...masse.map(x => x.hoehe)), breite / Math.max(...masse.map(x => x.breite))));
}
export const groesseText = d => `${zahl(d.masse.breite)} × ${zahl(d.masse.hoehe)} × ${zahl(d.masse.tiefe)} mm`;
