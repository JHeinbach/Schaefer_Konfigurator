/* =====================================================================
   Zusammenführen: Räume und Schränke aus einem anderen Projekt oder einer Datei, Schrankvorlagen fürs Team
   ---------------------------------------------------------------------
   uebernehmenDialog({ datei?, reiter? })   reiter: 'projekt' | 'vorlagen'
   vorlageSichern(schrankId)                einen Schrank des offenen Projekts als Teamvorlage ablegen (auch für das Modul Schränke)
   vorlagenListe(), vorlageEinsetzen(v)     Teamvorlagen lesen und in das offene Projekt übernehmen → neue Kennung des Schranks
   Die Rechnung steht in kern/projekt/uebernehmen.js; jede Übernahme ist ein Schritt und lässt sich rückgängig machen.
   ===================================================================== */
import { dateiWaehlen, Dialog, eingeben, fragen, html, klassen, Knopf, Lader, Leer, Register, Symbol, TextFeld, useEffect, useMemo, useState } from '../ui.js';
import { dialog, melden, projektErsetzen, setzen, useZ, waehlen, z } from '../zustand.js';
import { api } from '../api.js';
import { kwText, mehrzahl } from '../format.js';
import { laden } from '../../kern/modell.js';
import { schrankDaten } from '../../kern/bruecke.js';
import { raumKennzahlen } from '../../kern/kennzahlen.js';
import { raumSkizze } from '../../kern/projekt/skizze.js';
import { schrankVorlage, uebernehmen } from '../../kern/projekt/uebernehmen.js';
import { dateiLesen, ENDUNG } from './datei.js';
import * as speicher from './speicher.js';
import { Skizze } from './skizze.js';
import { anmelden } from './konto.js';

const fehlerText = e => [e.message, e.hinweis].filter(Boolean).join(' ');

/* ---------- Vorlagen ---------- */
export const vorlagenListe = async () => (await api('/planer/vorlagen')).vorlagen;

export async function vorlageSichern(schrankId) {
  if (!(await anmelden({ grund: 'Vorlagen liegen beim Team. Bitte anmelden.' }))) return false;
  const s = z.projekt.schraenke.find(x => x.id === schrankId);
  const name = s && (await eingeben({ titel: 'Als Vorlage fürs Team sichern', wert: s.name, ja: 'Sichern' }));
  if (!name) return false;
  try {
    await api('/planer/vorlagen', { methode: 'POST', daten: { name, inhalt: schrankVorlage(z.projekt, schrankId) } });
    melden(`Vorlage „${name}“ ist für das Team da`);
    return true;
  } catch (e) {
    melden(fehlerText(e), { art: 'fehler' });
    return false;
  }
}
export function vorlageEinsetzen(v) {
  const quelle = laden(v.inhalt);
  quelle.schraenke[0].name = v.name;
  const r = uebernehmen(z.projekt, quelle, { schraenke: [quelle.schraenke[0].id] });
  projektErsetzen(r.projekt, 'Vorlage übernommen');
  return r.schraenke[0];
}

const schrankText = (p, s) => {
  const d = schrankDaten(p, s);
  return [d.eintrag?.name, s.bestueckung.length ? `${mehrzahl(d.s.geraete, 'Gerät', 'Geräte')}, ${kwText(d.s.watt / 1000)}` : 'leer'].filter(Boolean).join(', ');
};

function Vorlagen({ zu }) {
  const konto = useZ(s => s.konto);
  const p = useZ(s => s.projekt);
  const [l, setze] = useState(null);
  const [fehler, setzeFehler] = useState(null);
  const lesen = () => vorlagenListe().then(setze, setzeFehler);
  useEffect(() => {
    if (konto) lesen();
  }, [konto]);
  const gelesen = useMemo(() => (l || []).map(v => {
    try {
      const q = laden(v.inhalt);
      return { v, text: schrankText(q, q.schraenke[0]), farbe: q.schraenke[0].farbe };
    } catch {
      return null;
    }
  }).filter(Boolean), [l]);
  if (!konto) return html`<${Leer} symbol="schrank" titel="Vorlagen liegen beim Team" text="Nach dem Anmelden sehen Sie die Schränke, die andere als Vorlage gesichert haben."><${Knopf} art="haupt" onKlick=${() => anmelden()}>Anmelden</${Knopf}></${Leer}>`;
  if (fehler) return html`<${Leer} symbol="fehler" titel="Nicht erreichbar" text=${fehlerText(fehler)} />`;
  if (!l) return html`<${Lader} />`;
  const loeschen = async v => {
    if (!(await fragen({ titel: 'Vorlage löschen?', text: `„${v.name}“ verschwindet für das ganze Team. Schränke in Projekten bleiben.`, ja: 'Löschen', gefahr: true }))) return;
    await api(`/planer/vorlagen/${v.id}`, { methode: 'DELETE' }).catch(e => melden(fehlerText(e), { art: 'fehler' }));
    lesen();
  };
  const nehmen = v => {
    const id = vorlageEinsetzen(v);
    zu(true);
    setzen({ schrankId: id, modul: 'schrank' });
    waehlen({ art: 'schrank', id });
    melden(`„${v.name}“ ist im Projekt`);
  };
  return html`<div class="stapel weit">
    ${gelesen.length ? html`<ul class="wahl-liste">${gelesen.map(({ v, text, farbe }) => html`<li key=${v.id}><i class="farbpunkt" style=${`background:${farbe}`} /><span class="zeile-text"><b>${v.name}</b><span>${[text, v.von && `von ${v.von}`].filter(Boolean).join(', ')}</span></span>
      <${Knopf} klein onKlick=${() => nehmen(v)}>Einsetzen</${Knopf}>${v.verwalten && html`<${Knopf} art="still" klein symbol="papierkorb" tipp="Vorlage löschen" tippLage="links" onKlick=${() => loeschen(v)} />`}</li>`)}</ul>`
      : html`<${Leer} symbol="schrank" titel="Noch keine Vorlagen" text="Sichern Sie unten einen Schrank aus diesem Projekt." />`}
    ${p.schraenke.length > 0 && html`<section><h3 class="wahl-titel">Aus diesem Projekt als Vorlage sichern</h3><ul class="wahl-liste">${p.schraenke.map(s => html`<li key=${s.id}><i class="farbpunkt" style=${`background:${s.farbe}`} /><span class="zeile-text"><b>${s.name}</b><span>${schrankText(p, s)}</span></span>
      <${Knopf} art="still" klein symbol="hochladen" onKlick=${async () => { if (await vorlageSichern(s.id)) lesen(); }}>Sichern</${Knopf}></li>`)}</ul></section>`}</div>`;
}

/* ---------- Aus einem Projekt ---------- */
function Quellen({ onWahl }) {
  const [l, setze] = useState(null);
  const [wort, setzeWort] = useState('');
  const [laedt, setzeLaedt] = useState('');
  useEffect(() => {
    let da = true;
    (async () => {
      const hier = await speicher.lokaleEintraege().catch(() => []);
      if (da) setze(hier);
      if (!z.konto) return;
      const dort = await speicher.teamEintraege().catch(() => null);
      if (da) setze(speicher.zusammenfuehren(hier, dort));
    })();
    return () => { da = false; };
  }, []);
  const passt = e => `${e.name} ${e.kunde} ${e.ort}`.toLowerCase().includes(wort.trim().toLowerCase());
  const zeigen = (l || []).filter(e => e.id !== z.projekt.id && e.raeume && passt(e));
  const nehmen = async e => {
    setzeLaedt(e.id);
    try {
      const p = await speicher.holen(e.id);
      if (!p) throw new Error('Dieses Projekt ist gerade nicht erreichbar.');
      onWahl(p);
    } catch (x) {
      melden(x.message, { art: 'fehler' });
      setzeLaedt('');
    }
  };
  const ausDatei = async () => {
    const f = await dateiWaehlen(`${ENDUNG},.json,application/json`);
    if (f) dateiLesen(f).then(onWahl, x => melden(x.message, { art: 'fehler' }));
  };
  return html`<div class="stapel"><div class="reihe"><span class="dehnen"><${TextFeld} symbol="suche" sofort autofokus platzhalter="Projekt suchen" wert=${wort} onWert=${setzeWort} /></span><${Knopf} symbol="hochladen" onKlick=${ausDatei}>Aus Datei</${Knopf}></div>
    ${!l ? html`<${Lader} />` : zeigen.length ? html`<div class="quellen">${zeigen.slice(0, 60).map(e => html`<button type="button" key=${e.id} class="quelle" disabled=${Boolean(laedt)} onClick=${() => nehmen(e)}><span class="quelle-bild"><${Skizze} s=${e.skizze} /></span><span class="zeile-text"><b>${e.name}</b><span>${[e.kunde, mehrzahl(e.raeume, 'Raum', 'Räume')].filter(Boolean).join(', ')}</span></span>${laedt === e.id && html`<span class="dreher" />`}</button>`)}</div>`
      : html`<${Leer} symbol="projekt" titel=${wort ? 'Nichts gefunden' : 'Kein anderes Projekt'} text="Sie können auch eine Projektdatei wählen." />`}</div>`;
}

function Teile({ quelle, wahl, setze }) {
  const um = (art, id) => setze({ ...wahl, [art]: wahl[art].includes(id) ? wahl[art].filter(x => x !== id) : [...wahl[art], id] });
  const Haken = ({ an }) => html`<i class=${klassen('haken', an && 'an')}>${an && html`<${Symbol} name="haken" />`}</i>`;
  return html`<div class="stapel weit">
    ${quelle.raeume.length > 0 && html`<section><h3 class="wahl-titel">Räume mit ihren Schränken</h3><div class="quellen">${quelle.raeume.map(r => {
      const an = wahl.raeume.includes(r.id);
      const k = raumKennzahlen(quelle, r);
      return html`<button type="button" key=${r.id} role="checkbox" aria-checked=${String(an)} class="quelle" onClick=${() => um('raeume', r.id)}><span class="quelle-bild"><${Skizze} s=${raumSkizze(quelle, r)} /></span><span class="zeile-text"><b>${r.name}</b><span>${k.racks ? `${mehrzahl(k.racks, 'Schrank', 'Schränke')}, ${kwText(k.kw)}` : 'leer'}</span></span><${Haken} an=${an} /></button>`;
    })}</div></section>`}
    ${quelle.schraenke.length > 0 && html`<section><h3 class="wahl-titel">Einzelne Schränke, ohne Aufstellung</h3><ul class="wahl-liste">${quelle.schraenke.map(s => {
      const an = wahl.schraenke.includes(s.id);
      return html`<li key=${s.id}><button type="button" class="zeile" role="checkbox" aria-checked=${String(an)} onClick=${() => um('schraenke', s.id)}><${Haken} an=${an} /><i class="farbpunkt" style=${`background:${s.farbe}`} /><span class="zeile-text"><b>${s.name}</b><span>${schrankText(quelle, s)}</span></span></button></li>`;
    })}</ul></section>`}</div>`;
}

function UebernehmenDialog({ start, reiter: anfang = 'projekt', zu }) {
  const [reiter, setzeReiter] = useState(anfang);
  const [quelle, setzeQuelle] = useState(start || null);
  const [wahl, setzeWahl] = useState({ raeume: start?.raeume.length === 1 ? [start.raeume[0].id] : [], schraenke: [] });
  const n = wahl.raeume.length + wahl.schraenke.length;
  const senden = () => {
    try {
      const r = uebernehmen(z.projekt, quelle, wahl);
      projektErsetzen(r.projekt, 'Aus anderem Projekt übernommen');
      zu(true);
      if (r.raeume[0]) setzen({ raumId: r.raeume[0], auswahl: [] });
      melden([r.raeume.length && mehrzahl(r.raeume.length, 'Raum', 'Räume'), wahl.schraenke.length && mehrzahl(wahl.schraenke.length, 'Schrank', 'Schränke')].filter(Boolean).join(' und ') + ' übernommen');
    } catch (e) {
      melden(e.message, { art: 'fehler' });
    }
  };
  const waehlenQuelle = p => {
    setzeQuelle(p);
    setzeWahl({ raeume: p.raeume.length === 1 ? [p.raeume[0].id] : [], schraenke: [] });
  };
  const teile = reiter === 'projekt' && quelle;
  return html`<${Dialog} titel=${teile ? quelle.name : 'Übernehmen'} groesse="breit" klasse="uebernehmen" zu=${zu} onSenden=${() => teile && n && senden()}
    fuss=${teile && html`<${Knopf} art="still" symbol="pfeillinks" onKlick=${() => setzeQuelle(null)}>Anderes Projekt</${Knopf}><span class="dehnen" /><${Knopf} art="haupt" typ="submit" aus=${!n}>${n ? `${n} übernehmen` : 'Übernehmen'}</${Knopf}>`}>
    ${!teile && html`<${Register} reiter=${[{ id: 'projekt', name: 'Aus einem Projekt' }, { id: 'vorlagen', name: 'Schrankvorlagen' }]} wert=${reiter} onWert=${setzeReiter} />`}
    ${teile ? html`<${Teile} quelle=${quelle} wahl=${wahl} setze=${setzeWahl} />` : reiter === 'projekt' ? html`<${Quellen} onWahl=${waehlenQuelle} />` : html`<${Vorlagen} zu=${zu} />`}</${Dialog}>`;
}

export async function uebernehmenDialog({ datei, reiter } = {}) {
  let start = null;
  if (datei) {
    try {
      start = await dateiLesen(datei);
    } catch (e) {
      melden(e.message, { art: 'fehler' });
      return;
    }
  }
  await dialog(UebernehmenDialog, { start, reiter });
}
