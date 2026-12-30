/* Modul Strom, Reiter Verkabelung: Kabel im 3D-Raum und Kabelliste */
import { KABELARTEN, kabelCsv, kabelplan } from '../../kern/verkabelung.js';
import { mehrzahl, zahl } from '../format.js';
import { Knopf, Leer, Symbol, TextFeld, Wahl, dateiName, herunterladen, html, klassen, useCallback, useEffect, useMemo, useRef, useState, useVerzoegert } from '../ui.js';
import { menue } from '../zustand.js';
import { Szene } from '../szene/szene.js';
import { kabelBild } from './kabelbild.js';

const JE_SEITE = 150;
const ARTEN = [{ wert: 'alle', name: 'Alle' }, { wert: 'kupfer', name: 'Kupfer' }, { wert: 'glas', name: 'Glas' }, { wert: 'strom', name: 'Strom' }];
const passt = (k, art) => art === 'alle' || (art === 'strom' ? k.gruppe === 'strom' : art === 'glas' ? /glas/.test(k.art) : k.gruppe === 'daten' && !/glas/.test(k.art));
const ende = e => [e.rack, e.he && `HE ${e.he}`, e.port].filter(Boolean).join(' · ');

export function csvSpeichern(l, plan, nur) {
  herunterladen(kabelCsv(plan, nur), `${dateiName(`${l.projekt.name} ${l.raum.name} Kabelliste`)}.csv`, 'text/csv');
}

export function Kabelseite({ l }) {
  const { projekt, raum, ansicht, setze } = l;
  const plan = useMemo(() => kabelplan(projekt, raum), [projekt, raum]);
  const suche = useVerzoegert(ansicht.kabelSuche, 200);
  const schrank = l.gewaehlt ? l.v.verbraucher.find(q => q.id === l.gewaehlt)?.name : null;
  const liste = useMemo(() => {
    const worte = suche.toLowerCase().split(/\s+/).filter(Boolean);
    return plan.kabel.filter(k => {
      if (!passt(k, ansicht.kabelArt)) return false;
      if (schrank && k.von.rack !== schrank && k.nach.rack !== schrank) return false;
      if (!worte.length) return true;
      const t = [k.nr, KABELARTEN[k.art].name, k.typ, ende(k.von), k.von.geraet, ende(k.nach), k.nach.geraet, k.text].join(' ').toLowerCase();
      return worte.every(w => t.includes(w));
    });
  }, [plan, ansicht.kabelArt, suche, schrank]);
  const gewaehlt = plan.kabel.find(k => k.nr === ansicht.kabel) || null;
  const [viele, setzeViele] = useState(JE_SEITE);
  useEffect(() => setzeViele(JE_SEITE), [liste]);

  const bild = useRef(null);
  const [da, setzeDa] = useState(false);
  const bereit = useCallback(api => {
    bild.current = kabelBild(api);
    const blass = () => api.deckkraft(0.22);
    const ab = api.beiNeuemModell(blass);
    blass();
    setzeDa(true);
    return () => { ab(); bild.current.weg(); bild.current = null; api.deckkraft(1); };
  }, []);
  useEffect(() => { bild.current?.zeichnen(liste, gewaehlt); }, [da, liste, gewaehlt]);
  const waehle = k => {
    const neu = k.nr === ansicht.kabel ? null : k.nr;
    setze({ kabel: neu });
    if (neu) bild.current?.zeigen(k);
  };

  if (!plan.kabel.length) return html`<${Leer} symbol="kabel" titel="Noch keine Kabel" text="Stelle Geräte in die Schränke. Dann schlägt der Planer die Verbindungen vor." />`;
  return html`<div class=${klassen('strom-kabel', !ansicht.kabelListe && 'zu')}>
    <div class="strom-raum"><${Szene} raum=${raum} modus="ansehen" ansicht=${{ bodenbild: 'auf' }} onBereit=${bereit} />
      ${gewaehlt && html`<div class="strom-kabelkarte" role="status"><i class="farbpunkt" style=${`background:${gewaehlt.farbe}`} /><span><b>${gewaehlt.nr}</b><small>${ende(gewaehlt.von)}<${Symbol} name="pfeilrechts" />${ende(gewaehlt.nach)}</small><small>${KABELARTEN[gewaehlt.art].name}, ${gewaehlt.typ}, Weg ${zahl(gewaehlt.meter, 2)} m, bestellen ${zahl(gewaehlt.bestell, 2)} m</small></span>
        <${Knopf} art="still" klein symbol="zu" tipp="Auswahl aufheben" tippLage="links" onKlick=${() => setze({ kabel: null })} /></div>`}
    </div>
    <section class="strom-liste" aria-label="Kabelliste">
      <header>
        <button type="button" class="strom-listentitel" aria-expanded=${String(ansicht.kabelListe)} onClick=${() => setze({ kabelListe: !ansicht.kabelListe })}><${Symbol} name="pfeilunten" /><b>${mehrzahl(liste.length, 'Kabel', 'Kabel')}</b></button>
        <${Wahl} klasse="strom-filter" wert=${ansicht.kabelArt} tipp="Art" optionen=${ARTEN} onWert=${kabelArt => setze({ kabelArt })} />
        ${schrank && html`<span class="marke info">nur ${schrank}</span>`}
        <span class="dehnen" />
        <div class="strom-suche"><${TextFeld} symbol="suche" sofort platzhalter="Suchen" aria-label="Kabel suchen" wert=${ansicht.kabelSuche} onWert=${kabelSuche => setze({ kabelSuche })} /></div>
        <${Knopf} klein symbol="herunterladen" onKlick=${e => (liste.length === plan.kabel.length ? csvSpeichern(l, plan) : menue(e, [{ titel: `Alle ${zahl(plan.kabel.length)} Kabel`, symbol: 'tabelle', tun: () => csvSpeichern(l, plan) }, { titel: `Diese ${zahl(liste.length)} Kabel`, symbol: 'tabelle', tun: () => csvSpeichern(l, plan, liste) }]))}>CSV<//>
      </header>
      ${ansicht.kabelListe && html`<div class="strom-tabelle"><table class="tabelle"><thead><tr><th>Nummer</th><th>Art</th><th>Von</th><th>Nach</th><th class="r">Länge</th></tr></thead><tbody>
        ${liste.slice(0, viele).map(k => html`<tr key=${k.nr} tabindex="0" class=${klassen('klickbar', k.nr === ansicht.kabel && 'an')} onClick=${() => waehle(k)} onKeyDown=${e => { if (e.key === 'Enter') waehle(k); }}>
          <td class="zahl">${k.nr}</td><td><span class="strom-art-name"><i class="farbpunkt" style=${`background:${k.farbe}`} /><span>${KABELARTEN[k.art].name}<small>${k.typ}, ${k.farbname}</small></span></span></td>
          <td>${ende(k.von)}<small>${k.von.geraet}</small></td><td>${ende(k.nach)}<small>${k.nach.geraet}</small></td><td class="r zahl">${zahl(k.bestell, 2)} m</td></tr>`)}
        ${!liste.length && html`<tr><td colspan="5" class="leise">Kein Kabel passt zur Suche.</td></tr>`}</tbody></table>
        ${liste.length > viele && html`<div class="strom-mehr"><${Knopf} klein onKlick=${() => setzeViele(viele + 4 * JE_SEITE)}>Mehr zeigen (${zahl(liste.length - viele)})<//></div>`}</div>`}
    </section>
  </div>`;
}
