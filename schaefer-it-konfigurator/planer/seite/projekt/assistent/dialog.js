/* =====================================================================
   Assistent „Neues Projekt“: in vier Schritten zum geplanten Raum, die Vorschau zeigt jede Eingabe sofort
   ---------------------------------------------------------------------
   NeuesProjekt({ zu })   Dialog für neu.js. zu(projekt) mit fertigem Raum · zu({ vorlage, kopf }) für eine Vorlage · zu(null) Abbruch
   Schritte: Bedarf → Raum → Vorschlag → Projekt. Aus jedem Schritt kann sofort angelegt werden, mit der Empfehlung oder dem gewählten Vorschlag.
   Eingaben bleiben beim Schließen erhalten, bis ein Projekt angelegt ist.
   Teile: raumskizze.js, auswahl.js, vorschau.js, rechner.js (kern/autoplan.js im Hintergrund), assistent.css (Vorsilbe ap-)
   ===================================================================== */
import { Auswahl, Dialog, html, klassen, Knopf, Lader, reglerFuellung, TextFeld, useEffect, useState, Wahl, ZahlFeld } from '../../ui.js';
import { kwText } from '../../format.js';
import { DICHTEN, uebernehmen, VERFUEGBARKEIT } from '../../../kern/autoplan.js';
import { GRENZEN, neuerRaum, neuesObjekt, neuesProjekt } from '../../../kern/modell.js';
import { RAUM_VORLAGEN } from '../../../kern/vorlagen.js';
import { vorlagenBild } from '../menues.js';
import { VorschlagWahl } from './auswahl.js';
import { mitGroesse, RaumSkizze, raumStand } from './raumskizze.js';
import { useVorschlaege } from './rechner.js';
import { Vorschau } from './vorschau.js';

/* Eigenes Stylesheet: nur mit dem Assistenten laden */
const CSS = new URL('./assistent.css', import.meta.url).href;
const stil = new Promise(fertig => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: CSS, onload: fertig, onerror: fertig });
  document.head.append(link);
});
await stil;

const VORGABE = { racks: 12, kw: null, dichte: 'normal', redundanz: 'n+1', wachstum: 0, breite: null, tiefe: null, hoehe: 3000, doppelboden: null, tueren: [], saeulen: [], kaltwasser: null };
const KOPF = { name: '', kunde: '', ort: '' };
const SCHRITTE = [
  { id: 'bedarf', name: 'Bedarf', frage: 'Was soll in den Raum?' },
  { id: 'raum', name: 'Raum', frage: 'Wie sieht der Raum aus?' },
  { id: 'vorschlag', name: 'Vorschlag', frage: 'Welcher Vorschlag passt?' },
  { id: 'projekt', name: 'Projekt', frage: 'Wie heißt das Projekt?' },
];
/** Regler rasten auf übliche Werte, das Feld daneben nimmt jeden Wert */
const STUFEN = {
  racks: [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 50, 60, 80, 100, 150, 200],
  kw: [3, 5, 8, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500, 650, 800, 1000, 1500, 2000],
};
const HOECHSTENS = { racks: 200, kw: 2000 };
const DOPPELBODEN = [['', 'Passend wählen'], [0, 'Keiner'], ...[200, 300, 400, 500, 600].map(v => [v, `${v} mm`])];

let angefangen = null;       // bleibt beim Schließen erhalten: { a, kopf, schritt }

/* ---------- 1. Bedarf ---------- */
function Menge({ a, aendern }) {
  const art = a.kw === null ? 'racks' : 'kw';
  const wert = a[art];
  const stufen = STUFEN[art];
  const nr = stufen.reduce((x, s, i) => (Math.abs(s - wert) < Math.abs(stufen[x] - wert) ? i : x), 0);
  const setze = v => aendern({ [art]: v });
  // Beim Umschalten bleibt die Größe gleich
  const umschalten = neu => {
    if (neu === art) return;
    const je = DICHTEN[a.dichte].kw;
    aendern(neu === 'kw' ? { kw: Math.min(HOECHSTENS.kw, Math.round(wert * je)), racks: null } : { racks: Math.min(HOECHSTENS.racks, Math.max(1, Math.round(wert / je))), kw: null });
  };
  return html`<div class="ap-menge">
    <${Wahl} wert=${art} tipp="Planen nach" voll onWert=${umschalten} optionen=${[['racks', 'Nach Schränken'], ['kw', 'Nach Leistung']]} />
    <div class="ap-gross"><${Knopf} art="neben" symbol="minus" tipp="Weniger" aus=${wert <= stufen[0]} onKlick=${() => setze(stufen.filter(s => s < wert).at(-1) ?? stufen[0])} />
      <span class="ap-wert"><${ZahlFeld} wert=${wert} min=${1} max=${HOECHSTENS[art]} schritt=${1} onWert=${setze} /><span>${art === 'racks' ? (wert === 1 ? 'Schrank' : 'Schränke') : 'kW IT-Last'}</span></span>
      <${Knopf} art="neben" symbol="plus" tipp="Mehr" aus=${wert >= HOECHSTENS[art]} onKlick=${() => setze(stufen.find(s => s > wert) ?? HOECHSTENS[art])} /></div>
    <input class="regler" type="range" aria-label=${art === 'racks' ? 'Schränke' : 'Leistung'} aria-valuetext=${String(wert)} min="0" max=${stufen.length - 1} step="1" value=${nr} style=${reglerFuellung(nr, 0, stufen.length - 1)} onInput=${e => setze(stufen[Number(e.currentTarget.value)])} />
  </div>`;
}

function Bedarf({ a, aendern }) {
  return html`<div class="ap-bedarf"><${Menge} a=${a} aendern=${aendern} />
    <div class="feld"><div class="feld-name">Was läuft darin?<span class="ap-je">je Schrank</span></div><div class="ap-liste" role="radiogroup" aria-label="Was läuft darin?">${Object.entries(DICHTEN).map(([id, d]) => html`<button type="button" key=${id} role="radio" aria-checked=${String(id === a.dichte)} class=${klassen('ap-option', id === a.dichte && 'an')} onClick=${() => aendern({ dichte: id })}>
      <b>${d.name}</b><span>${d.text}</span><small>${kwText(d.kw)}</small></button>`)}</div></div>
    <${Wahl} name="Ausfallsicherheit" wert=${a.redundanz} onWert=${redundanz => aendern({ redundanz })} optionen=${Object.entries(VERFUEGBARKEIT).map(([id, v]) => [id, v.name])} hinweis=${VERFUEGBARKEIT[a.redundanz].text} />
    <${Wahl} name="Wachstum im Jahr" wert=${a.wachstum} onWert=${wachstum => aendern({ wachstum })} optionen=${[[0, 'Keins'], [5, '5 %'], [10, '10 %'], [20, '20 %']]} />
  </div>`;
}

/* ---------- 2. Raum ---------- */
function Raum({ a, aendern, vorschau }) {
  const s = raumStand(a, vorschau?.raum);
  const festlegen = ja => aendern(ja ? { breite: s.breite, tiefe: s.tiefe, tueren: s.tueren } : { breite: null, tiefe: null, tueren: [], saeulen: [] });
  return html`<div class="stapel weit">
    <${Wahl} wert=${s.fest} tipp="Raumgröße" voll onWert=${festlegen} optionen=${[[false, 'Größe planen lassen'], [true, 'Raum steht fest']]} />
    <${RaumSkizze} angaben=${a} vorschau=${vorschau} onAendern=${aendern} />
    <div class="ap-masse">
      <${ZahlFeld} name="Breite" quer=${false} einheit="mm" schritt=${100} min=${1500} max=${GRENZEN.breite} wert=${s.breite} onWert=${breite => aendern(mitGroesse(a, s.tueren, breite, s.tiefe))} />
      <${ZahlFeld} name="Tiefe" quer=${false} einheit="mm" schritt=${100} min=${1500} max=${GRENZEN.tiefe} wert=${s.tiefe} onWert=${tiefe => aendern(mitGroesse(a, s.tueren, s.breite, tiefe))} />
      <${ZahlFeld} name="Höhe" quer=${false} einheit="mm" schritt=${50} min=${2000} max=${8000} wert=${a.hoehe} onWert=${hoehe => aendern({ hoehe })} />
    </div>
    <div class="ap-paar"><${Auswahl} name="Doppelboden" wert=${a.doppelboden ?? ''} optionen=${DOPPELBODEN} onWert=${v => aendern({ doppelboden: v === '' ? null : Number(v) })} />
      <${Auswahl} name="Kaltwasser im Gebäude" wert=${a.kaltwasser ?? ''} optionen=${[['', 'Noch offen'], ['ja', 'Vorhanden'], ['nein', 'Nicht möglich']]} onWert=${v => aendern({ kaltwasser: v || null })} /></div>
  </div>`;
}

/* ---------- 4. Projekt ---------- */
function Projekt({ kopf, setzeKopf, v }) {
  const feld = n => w => setzeKopf({ ...kopf, [n]: w });
  return html`<div class="stapel weit"><${TextFeld} name="Projekt" platzhalter="z. B. Technikraum Halle 3" sofort autofokus max=${120} wert=${kopf.name} onWert=${feld('name')} />
    <${TextFeld} name="Kunde" sofort max=${120} wert=${kopf.kunde} onWert=${feld('kunde')} /><${TextFeld} name="Ort" sofort max=${120} wert=${kopf.ort} onWert=${feld('ort')} />
    ${v && html`<p class="ap-fertig"><b>${v.name === 'Empfehlung' ? 'Unsere Empfehlung' : v.name}</b>${v.aufbau}. Alles lässt sich danach frei ändern.</p>`}</div>`;
}

const Vorlagen = ({ onWahl }) => html`<div class="ap-vorlagen">${RAUM_VORLAGEN.map(([id, name, text]) => html`<button type="button" key=${id} class="neu-vorlage" onClick=${() => onWahl(id)}>
  <span class="start-bild"><img src=${vorlagenBild(id)} alt="" loading="lazy" onError=${e => { e.currentTarget.hidden = true; }} /></span><span class="zeile-text"><b>${name}</b><span>${text}</span></span></button>`)}</div>`;

/* ---------- Ergebnis ---------- */
const kopfVon = kopf => Object.fromEntries(Object.entries(kopf).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));

/** Fertiges Projekt aus dem Vorschlag */
const mitVorschlag = (v, kopf) => uebernehmen(neuesProjekt({ ...kopfVon(kopf), annahmen: v.projekt.annahmen }), v).projekt;

/** Nur der Raum mit Türen und Säulen, wenn nichts hineingeplant werden soll */
function leererRaum(a, raum, kopf) {
  const s = raumStand(a, raum);
  const objekte = [...s.tueren.map(t => neuesObjekt('tuer', t)), ...a.saeulen.map(q => neuesObjekt('saeule', q))];
  return neuesProjekt({ ...kopfVon(kopf), raeume: [neuerRaum({ name: 'Serverraum', breite: s.breite, tiefe: s.tiefe, hoehe: a.hoehe, doppelboden: a.doppelboden ?? 400, objekte })] });
}

export function NeuesProjekt({ zu }) {
  const [a, setzeA] = useState(angefangen?.a || VORGABE);
  const [kopf, setzeKopf] = useState(angefangen?.kopf || KOPF);
  const [schritt, setzeSchritt] = useState(angefangen?.schritt || 0);
  const [wahl, setzeWahl] = useState('empfehlung');
  const [blick, setzeBlick] = useState('3d');
  const [vorlagen, setzeVorlagen] = useState(false);
  const { ergebnis, rechnet, fehler } = useVorschlaege(a);
  const liste = ergebnis?.liste || [];
  const v = liste.find(x => x.id === wahl) || liste[0] || null;
  const aendern = patch => setzeA(alt => ({ ...alt, ...patch }));
  const s = SCHRITTE[schritt];
  const letzter = schritt === SCHRITTE.length - 1;
  useEffect(() => { angefangen = { a, kopf, schritt }; }, [a, kopf, schritt]);

  const fertig = ergebnisProjekt => {
    angefangen = null;
    zu(ergebnisProjekt);
  };
  const anlegen = () => (v ? !rechnet && fertig(mitVorschlag(v, kopf)) : fertig(leererRaum(a, null, kopf)));
  const zurueckgesetzt = JSON.stringify(a) === JSON.stringify(VORGABE);

  if (vorlagen) {
    return html`<${Dialog} titel="Vorlage wählen" groesse="riesig" klasse="ap-dialog" zu=${zu} fuss=${html`<${Knopf} art="still" symbol="pfeillinks" onKlick=${() => setzeVorlagen(false)}>Zurück zum Assistenten</${Knopf}>`}>
      <${Vorlagen} onWahl=${id => fertig({ vorlage: id, kopf })} /></${Dialog}>`;
  }
  const fuss = html`<${Knopf} art="still" onKlick=${() => setzeVorlagen(true)}>Vorlage wählen</${Knopf}><${Knopf} art="still" onKlick=${() => fertig(leererRaum(a, v?.raum, kopf))}>Leerer Raum</${Knopf}>
    ${!zurueckgesetzt && html`<${Knopf} art="still" onKlick=${() => setzeA(VORGABE)}>Zurücksetzen</${Knopf}>`}<span class="dehnen" />
    ${schritt > 0 && html`<${Knopf} art="still" gross onKlick=${() => setzeSchritt(schritt - 1)}>Zurück</${Knopf}>`}
    ${!letzter && html`<${Knopf} art="neben" gross aus=${!v || rechnet} onKlick=${anlegen}>Gleich anlegen</${Knopf}><${Knopf} key="weiter" art="haupt" gross onKlick=${() => setzeSchritt(schritt + 1)}>Weiter</${Knopf}>`}
    ${letzter && html`<${Knopf} key="anlegen" art="haupt" gross typ="submit" aus=${Boolean(v) && rechnet}>${v ? 'Projekt anlegen' : 'Mit leerem Raum anlegen'}</${Knopf}>`}`;
  return html`<${Dialog} titel="Neues Projekt" groesse="riesig" klasse="ap-dialog" zu=${zu} onSenden=${() => letzter && anlegen()} fuss=${fuss}>
    <div class=${klassen('ap-flaeche', s.id === 'vorschlag' && 'breit')}>
      <div class="ap-links">
        <nav class="ap-schritte" aria-label="Schritte">${SCHRITTE.map((q, i) => html`<button type="button" key=${q.id} aria-current=${i === schritt ? 'step' : undefined} class=${klassen(i < schritt && 'war')} onClick=${() => setzeSchritt(i)}><i />${q.name}</button>`)}</nav>
        <h3 class="ap-frage">${s.frage}</h3>
        <div class="ap-inhalt" key=${s.id}>
          ${s.id === 'bedarf' && html`<${Bedarf} a=${a} aendern=${aendern} />`}
          ${s.id === 'raum' && html`<${Raum} a=${a} aendern=${aendern} vorschau=${liste[0] || null} />`}
          ${s.id === 'vorschlag' && (liste.length ? html`<${VorschlagWahl} ergebnis=${ergebnis} wahl=${wahl} onWahl=${setzeWahl} />` : rechnet ? html`<${Lader} text="Vergleicht" />` : html`<p class="leise">Kein Vorschlag. Ein größerer Raum oder weniger Schränke helfen.</p>`)}
          ${s.id === 'projekt' && html`<${Projekt} kopf=${kopf} setzeKopf=${setzeKopf} v=${v} />`}
        </div>
      </div>
      <${Vorschau} vorschlag=${v} blick=${blick} onBlick=${setzeBlick} rechnet=${rechnet} hinweis=${ergebnis?.hinweis || ''} fehler=${fehler} zahlen=${s.id !== 'vorschlag'} />
    </div></${Dialog}>`;
}
