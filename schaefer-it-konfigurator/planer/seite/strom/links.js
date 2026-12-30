/* Modul Strom, linke Spalte: Einstellungen je Reiter. Leere Felder schlägt der Planer vor. */
import { ORTE } from '../../../werkzeug/bau/kuehldaten.js';
import { ANNAHMEN, annahmenVon } from '../../kern/modell.js';
import { ARTNAMEN } from '../../kern/strom/aufbau.js';
import { RECHT, energie } from '../../kern/strom/energie.js';
import { NENNSTROEME } from '../../kern/strom/werte.js';
import { kabelplan } from '../../kern/verkabelung.js';
import { GRENZEN } from '../../kern/moduldaten/strom.js';
import { prozent, zahl } from '../format.js';
import { Abschnitt, Auswahl, Knopf, Marke, Regler, Schalter, Spalte, Wahl, ZahlFeld, html, klassen } from '../ui.js';
import { useLage } from './lage.js';

export function Links() {
  const l = useLage();
  if (!l) return null;
  const Teil = { versorgung: Versorgung, energie: Energie, kabel: Verkabelung }[l.ansicht.reiter] || Versorgung;
  return html`<${Spalte} seite="links" titel="Einstellungen" klasse="strom-links"><${Teil} l=${l} /></${Spalte}>`;
}

/** Zahlenfeld für einen Wert, den der Planer sonst selbst vorschlägt */
const auto = (l, teil, feld, vorschlag, o) => {
  const [min, max] = GRENZEN[teil][feld];
  return html`<${ZahlFeld} ...${o} wert=${l.s[teil][feld]} min=${min} max=${max} leer platzhalter=${zahl(vorschlag, null)} onWert=${wert => l.aendern(`strom.${teil}`, { [feld]: wert ?? null })} />`;
};
const fest = (l, teil, feld, o) => {
  const [min, max] = GRENZEN[teil][feld];
  return html`<${ZahlFeld} ...${o} wert=${l.s[teil][feld]} min=${min} max=${max} onWert=${wert => l.aendern(`strom.${teil}`, { [feld]: wert })} />`;
};
const regler = (l, teil, feld, o) => {
  const [min, max] = GRENZEN[teil][feld];
  return html`<${Regler} min=${min} max=${max} ...${o} wert=${l.s[teil][feld]} onWert=${wert => l.aendern(`strom.${teil}`, { [feld]: wert })} />`;
};

/* ---------- 1. Versorgung ---------- */
/** Kleine Skizze der vier Bauarten */
const SKIZZEN = {
  netz1: 'M22 3V27',
  usv1: 'M22 3V9M22 19V27M17 9h10v10H17z',
  usvnetz: 'M12 3V9M12 19V27M7 9h10v10H7zM32 3V27',
  usv2: 'M12 3V9M12 19V27M7 9h10v10H7zM32 3V9M32 19V27M27 9h10v10H27z',
};
function Versorgung({ l }) {
  const { v, s } = l;
  const e = s.aufbau;
  const u = v.usv.A;
  const eigen = Object.values(e.nenn).some(Boolean);
  return html`
    <${Abschnitt} id="strom-aufbau" titel="Aufbau">
      <div class="strom-arten" role="radiogroup" aria-label="Aufbau der Stromversorgung">
        ${Object.entries(ARTNAMEN).map(([art, name]) => html`<button type="button" key=${art} role="radio" aria-checked=${String(v.art === art)} class=${klassen('strom-art', v.art === art && 'an')} onClick=${() => l.aendern('strom.aufbau', { art })}>
          <svg viewBox="0 0 44 30" aria-hidden="true"><path d=${SKIZZEN[art]} /></svg><span>${name}</span></button>`)}
      </div>
    </${Abschnitt}>
    ${u && html`<${Abschnitt} id="strom-usv" titel=${v.art === 'usv2' ? 'USV je Weg' : 'USV'}>
      ${auto(l, 'aufbau', 'module', u.module, { name: 'Module mit 25 kW', tipp: 'Leer: so viele, wie im Raum geplant sind, sonst nach Bedarf.' })}
      ${auto(l, 'aufbau', 'reserve', u.reserve, { name: 'davon Reserve', tipp: 'Fällt ein Modul aus, übernimmt die Reserve. Mit einem Reservemodul heißt das N+1.' })}
      <${Auswahl} name="Batterie" wert=${u.batterieArt} optionen=${[{ wert: 'ub', name: 'Blei' }, { wert: 'ul', name: 'Lithium' }]} onWert=${wert => l.aendern('strom.aufbau', { batterieArt: wert })} quer />
      ${auto(l, 'aufbau', 'batterien', u.batterien, { name: 'Batteriemodule' })}
      ${auto(l, 'aufbau', 'batterieKwh', u.kwh, { name: 'Energie je Modul', einheit: 'kWh', stellen: 1, tipp: 'Annahme. Bitte den Wert aus dem Datenblatt eintragen.' })}
      ${regler(l, 'aufbau', 'minuten', { name: 'Gewünschte Zeit', max: 30, anzeige: x => `${zahl(x)} min` })}
      <${Schalter} name="Lüfter der Kühler an der USV" an=${e.kuehlungUsv} onWert=${an => l.aendern('strom.aufbau', { kuehlungUsv: an })} />
      <p class="strom-hinweis">${v.geplant.schraenke.length ? `Im Raum geplant: ${v.geplant.module} Module, ${v.geplant.ub + v.geplant.ul} Batterien.` : 'Im Raum steht noch kein Schrank mit USV.'}</p>
    </${Abschnitt}>`}
    <${Abschnitt} id="strom-last" titel="Last">
      <${Wahl} voll wert=${e.last} tipp="Last" optionen=${[{ wert: 'typisch', name: 'Typisch' }, { wert: 'hoechst', name: 'Höchste' }]} onWert=${last => l.aendern('strom.aufbau', { last })} />
      ${e.last === 'hoechst' && regler(l, 'aufbau', 'gleichzeitig', { name: 'Gleichzeitig', anzeige: x => `${zahl(x)} %`, tipp: 'Anteil der höchsten Last, der wirklich gleichzeitig auftritt.' })}
      ${regler(l, 'aufbau', 'zuschlag', { name: 'Reserve bei der Auslegung', anzeige: x => `${zahl(x)} %` })}
    </${Abschnitt}>
    <${Abschnitt} id="strom-phasen" titel="Phasen" rechts=${html`<${Marke} art=${v.schieflast.alles > 20 ? 'warnung' : ''} tipp="Unterschied zwischen den drei Phasen">${zahl(v.schieflast.alles)} %<//>`}>
      <div class="reihe">
        <${Knopf} klein symbol="ausrichten" onKlick=${() => l.aendern('strom.phasen.ausgleichen', {})}>Ausgleichen<//>
        ${Object.keys(s.phasen).length > 0 && html`<${Knopf} klein art="still" onKlick=${() => l.aendern('strom.phasen.zuruecksetzen', {})}>Zurücksetzen<//>`}
      </div>
    </${Abschnitt}>
    <${Abschnitt} id="strom-sicherung" titel="Sicherungen und Leitungen" offen=${eigen}>
      ${[['hv', v.hv], ...Object.entries(v.uv)].map(([id, q]) => html`<${Auswahl} key=${id} quer name=${q.name.replace('Unterverteilung', 'Verteilung')} wert=${q.eigen ? String(q.nenn) : ''} optionen=${[{ wert: '', name: `${q.vorschlag} A (Vorschlag)` }, ...NENNSTROEME.filter(n => n >= 32).map(n => ({ wert: String(n), name: `${n} A` }))]}
        onWert=${w => l.aendern('strom.nennstrom', { verteilung: id, ...(w ? { ampere: Number(w) } : {}) })} />`)}
      ${regler(l, 'aufbau', 'temperatur', { name: 'Wärme an den Kabeln', anzeige: x => `${zahl(x)} °C`, tipp: 'Je wärmer die Umgebung, desto weniger Strom darf ein Kabel tragen.' })}
      ${regler(l, 'aufbau', 'hauptleitung', { name: 'Leitung ab Hauptverteilung', max: 150, anzeige: x => `${zahl(x)} m` })}
    </${Abschnitt}>`;
}

/* ---------- 2. Energie ---------- */
function Energie({ l }) {
  const a = annahmenVon(l.projekt);
  const s = l.s.energie;
  const e = energie(l.projekt, l.raum);
  const annahme = (name, o = {}) => html`<${ZahlFeld} name=${ANNAHMEN[name].name} einheit=${ANNAHMEN[name].einheit} tipp=${`Quelle: ${ANNAHMEN[name].quelle}`} min=${ANNAHMEN[name].min} max=${ANNAHMEN[name].max} ...${o} wert=${a[name]} onWert=${wert => l.annahme(name, wert)} />`;
  const anteil = name => html`<${Regler} name=${ANNAHMEN[name].name} tipp=${`Quelle: ${ANNAHMEN[name].quelle}`} min=${name === 'usvGrad' ? 0.85 : 0.1} max=${name === 'usvGrad' ? 0.99 : 1} schritt=${name === 'usvGrad' ? 0.005 : 0.05} wert=${a[name]} anzeige=${x => prozent(x, name === 'usvGrad' ? 1 : 0)} onWert=${wert => l.annahme(name, wert)} />`;
  return html`
    <${Abschnitt} id="strom-kosten" titel="Strom">
      ${annahme('strompreis', { stellen: 3, schritt: 0.01 })}
      ${annahme('co2')}
      ${anteil('auslastung')}
      ${annahme('nebenKw', { name: 'Licht und anderes', stellen: 1, schritt: 0.1 })}
      ${l.v.usvWege.length > 0 && anteil('usvGrad')}
    </${Abschnitt}>
    <${Abschnitt} id="strom-kuehlung" titel="Kühlung">
      <${Auswahl} name="Wetter" wert=${e.ort} optionen=${Object.entries(ORTE).map(([wert, o]) => ({ wert, name: o.name }))} onWert=${ort => l.aendern('strom.energie', { ort })} tipp=${`Wetterdaten: ${e.station}`} />
      ${e.kaelteArt !== 'dx' && regler(l, 'energie', 'vorlauf', { name: 'Kaltwasser', schritt: 1, max: Math.max(s.vorlauf, e.vorlaufMax ?? 28), anzeige: x => `${zahl(x)} °C`, tipp: 'Temperatur des Wassers zu den Kühlern. Je wärmer, desto öfter reicht die Außenluft.', hinweis: e.zuWarm ? `Diese Kaltwassersätze erlauben höchstens ${zahl(e.vorlaufMax)} °C.` : undefined })}
      ${e.kaelteArt === 'haus' && regler(l, 'energie', 'hausEer', { name: 'Kälte je kWh Strom', schritt: 0.1, anzeige: x => `${zahl(x, 1)} kWh`, tipp: 'Annahme für das Kaltwasser aus dem Haus.' })}
    </${Abschnitt}>
    <${Abschnitt} id="strom-wachstum" titel="Zehn Jahre">
      <${Regler} name="Wachstum der IT" min=${0} max=${30} wert=${a.wachstum} anzeige=${x => `${zahl(x)} % im Jahr`} onWert=${wert => l.annahme('wachstum', wert)} />
      ${regler(l, 'energie', 'preisanstieg', { name: 'Strom wird teurer', max: 15, schritt: 0.5, anzeige: x => `${zahl(x, 1)} % im Jahr` })}
    </${Abschnitt}>
    <${Abschnitt} id="strom-waerme" titel="Abwärme">
      ${regler(l, 'energie', 'waermeanteil', { name: 'Davon genutzt', anzeige: x => `${zahl(x)} %` })}
      ${fest(l, 'energie', 'waermepreis', { name: 'Wert der Wärme', einheit: '€/kWh', stellen: 3, schritt: 0.01 })}
    </${Abschnitt}>
    <${Abschnitt} id="strom-gesetz" titel="Gesetz">
      <${Wahl} voll wert=${s.recht} tipp="Rechtsstand" optionen=${[{ wert: 'geltend', name: 'Geltend', tipp: RECHT.geltend.name }, { wert: 'novelle', name: 'Neu', tipp: RECHT.novelle.name }]} onWert=${recht => l.aendern('strom.energie', { recht })} />
      <${Auswahl} name="Start im Jahr" quer wert=${String(s.betrieb)} optionen=${[...new Set([s.betrieb, ...Array.from({ length: 16 }, (_, i) => 2020 + i)])].sort().map(j => ({ wert: String(j), name: String(j) }))} onWert=${j => l.aendern('strom.energie', { betrieb: Number(j) })} />
      ${regler(l, 'energie', 'oekostrom', { name: 'Strom aus erneuerbaren Quellen', schritt: 5, anzeige: x => `${zahl(x)} %` })}
    </${Abschnitt}>`;
}

/* ---------- 3. Verkabelung ---------- */
function Verkabelung({ l }) {
  const s = l.s.kabel;
  const plan = kabelplan(l.projekt, l.raum);
  return html`
    <${Abschnitt} id="strom-kabelart" titel="Netzwerk">
      <div class="strom-arten" role="radiogroup" aria-label="Aufbau des Netzwerks">
        ${[['tor', 'Switch in jedem Schrank', 'Kurze Kabel, wenige Stammkabel (Top of Rack)', 'M8 6h12v18H8zM24 6h12v18H24zM8 10h12M24 10h12M20 8h4'], ['zentral', 'Alles zum Netzwerkschrank', 'Alle Switche an einem Ort, lange Kabel', 'M4 6h10v18H4zM17 6h10v18H17zM30 6h10v18H30zM30 10h10M30 14h10M14 8h16M27 12h3']].map(([art, name, text, d]) => html`<button type="button" key=${art} role="radio" aria-checked=${String(plan.art === art)} class=${klassen('strom-art', plan.art === art && 'an')} data-tipp=${text} data-tipp-breit onClick=${() => l.aendern('strom.kabel', { art })}>
          <svg viewBox="0 0 44 30" aria-hidden="true"><path d=${d} /></svg><span>${name}</span></button>`)}
      </div>
      <${Schalter} name="Zwei Wege je Gerät" an=${s.redundant} tipp="Jedes Gerät hängt an zwei Switchen. Fällt einer aus, läuft es weiter." onWert=${redundant => l.aendern('strom.kabel', { redundant })} />
    </${Abschnitt}>
    <${Abschnitt} id="strom-kabellaenge" titel="Kabel">
      <${Wahl} name="Glasfaser" voll wert=${s.glas} optionen=${[{ wert: 'om4', name: 'OM4', tipp: 'Multimode, für Wege im Raum' }, { wert: 'os2', name: 'OS2', tipp: 'Singlemode, für lange Wege' }]} onWert=${glas => l.aendern('strom.kabel', { glas })} />
      ${regler(l, 'kabel', 'zugabe', { name: 'Zugabe je Kabel', schritt: 0.1, anzeige: x => `${zahl(x, 1)} m`, tipp: 'Für Stecker und Schlaufe. Danach wird auf die nächste Länge gerundet, die es zu kaufen gibt.' })}
    </${Abschnitt}>`;
}
