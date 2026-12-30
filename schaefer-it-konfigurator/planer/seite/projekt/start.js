/* =====================================================================
   Startseite: neues Projekt, zuletzt bearbeitete Projekte, Vorlagen, Beispiele, Papierkorb
   ---------------------------------------------------------------------
   Die Liste zeigt zuerst, was in diesem Browser liegt, und ergänzt dann die Projekte des Teams. Bilder kommen aus der Skizze im Kopf der
   Projekte (skizze.js), kein Projekt muss dafür geladen werden. Die Karten der Vorlagen (.start-karte) benutzt werkzeug/vorlagenbilder.mjs.
   ===================================================================== */
import { Auswahl, eingeben, fragen, html, klassen, Knopf, Leer, Marke, Register, Symbol, TextFeld, useEffect, useRef, useState } from '../ui.js';
import { melden, menue, projektOeffnen, useZ, z } from '../zustand.js';
import { STATUS } from '../../kern/modell.js';
import { ausfuehren } from '../../kern/befehle.js';
import { BEISPIELE } from '../../kern/projekt/beispiele.js';
import { projektKopf } from '../../kern/projekt/skizze.js';
import { kwText, mehrzahl, vorZeit } from '../format.js';
import * as speicher from './speicher.js';
import { alsDatei, dateiOeffnen } from './datei.js';
import { anmelden } from './konto.js';
import { VorlagenKarten } from './menues.js';
import { ausVorlage, beispielOeffnen, neuesProjektAnlegen } from './neu.js';
import { Skizze } from './skizze.js';
import { PAPIERKORB_TAGE } from './ablage.js';
import { teilen } from './teilen.js';

const ERSTE = 12;
const STATUS_ART = { entwurf: '', angebot: 'info', beauftragt: 'ok', fertig: 'ok', archiv: '' };
const statusName = s => STATUS.find(([id]) => id === s)?.[1] || '';
const versuchen = async fn => {
  try {
    return await fn();
  } catch (e) {
    melden([e.message, e.hinweis].filter(Boolean).join(' '), { art: 'fehler' });
    return undefined;
  }
};

/* ---------- Liste laden ---------- */
function useProjekte(papierkorb) {
  const konto = useZ(s => s.konto);
  const [l, setze] = useState(null);
  const [ohneServer, setzeOhne] = useState(false);
  const lauf = useRef(0);
  const laden = async () => {
    const n = ++lauf.current;
    const aktuell = () => n === lauf.current;
    const hier = await speicher.lokaleEintraege({ papierkorb }).catch(() => []);
    if (!aktuell()) return;
    // Beim Neuladen nicht kurz auf die kürzere Liste springen
    if (!z.konto) {
      setze(hier);
      setzeOhne(false);
      return;
    }
    setze(alt => alt || hier);
    try {
      const dort = await speicher.teamEintraege({ papierkorb });
      if (!aktuell()) return;
      setze(speicher.zusammenfuehren(hier, dort));
      setzeOhne(false);
    } catch {
      if (!aktuell()) return;
      setze(hier);
      setzeOhne(true);
    }
  };
  useEffect(() => {
    setze(null);
    laden();
    let t = 0;
    const weg = speicher.beiListe(() => {
      clearTimeout(t);
      t = setTimeout(laden, 120);
    });
    return () => {
      clearTimeout(t);
      lauf.current++;
      weg();
    };
  }, [papierkorb, konto?.id]);
  return { l, ohneServer, laden };
}

/* ---------- Eine Karte ---------- */
async function oeffnen(e) {
  const p = await versuchen(async () => {
    const x = await speicher.holen(e.id);
    speicher.verpasstVergessen();
    if (!x) throw new Error('Dieses Projekt ist gerade nicht erreichbar.');
    return x;
  });
  if (p) projektOeffnen(p, { modul: 'projekt' });
}
function kartenMenue(e, x) {
  const darfLoeschen = !x.team || x.team.verwalten;
  menue(e, [
    { titel: 'Umbenennen', symbol: 'bearbeiten', tun: async () => {
      const name = await eingeben({ titel: 'Projekt umbenennen', wert: x.name });
      if (name) versuchen(() => speicher.aendern(x.id, p => ausfuehren(p, 'projekt.aendern', { name }).projekt));
    } },
    { titel: 'Teilen', symbol: 'teilen', tun: () => teilen(x.id) },
    { titel: 'Kopieren', symbol: 'kopieren', tun: () => versuchen(() => speicher.kopieren(x.id)) },
    { titel: 'Als Datei sichern', symbol: 'herunterladen', tun: () => versuchen(async () => alsDatei(await speicher.holen(x.id))) },
    'linie',
    { titel: 'In den Papierkorb', symbol: 'papierkorb', gefahr: true, aus: !darfLoeschen, text: darfLoeschen ? undefined : 'nur der Besitzer', tun: () => versuchen(async () => {
      await speicher.loeschen(x.id);
      melden(`„${x.name}“ liegt im Papierkorb`, { knopf: { text: 'Zurückholen', tun: () => versuchen(() => speicher.zurueckholen({ id: x.id, hier: !x.team })) } });
    }) },
  ]);
}
/** Wo das Projekt liegt, in einem Zeichen */
function Ort({ x }) {
  const [symbol, tipp] = !x.team ? ['geraet', 'Nur in diesem Browser']
    : x.team.zugriff === 'team' ? ['teilen', x.team.meins ? 'Mit dem Team geteilt' : `Geteilt von ${x.team.besitzer || 'jemandem im Team'}`]
      : ['wolke', x.team.meins ? 'Auf dem Server, nur für Sie' : `Gehört ${x.team.besitzer || 'niemandem mehr'}`];
  return html`<span class="projekt-ort" data-tipp=${x.team && x.offen ? 'Änderungen noch nicht übertragen' : tipp} data-tipp-lage="oben"><${Symbol} name=${x.team && x.offen ? 'uhr' : symbol} /></span>`;
}
function ProjektKarte({ x, papierkorb }) {
  const [laedt, setzeLaedt] = useState(false);
  const zahlen = x.racks ? `${mehrzahl(x.racks, 'Schrank', 'Schränke')}, ${kwText(x.kw)}` : mehrzahl(x.raeume, 'Raum', 'Räume');
  const text = html`<span class="projekt-bild"><${Skizze} s=${x.skizze} />${laedt && html`<span class="dreher" />`}</span>
    <span class="start-text"><b>${x.name}</b>${(x.kunde || x.ort) && html`<span class="kuerzen">${[x.kunde, x.ort].filter(Boolean).join(', ')}</span>`}<span class="kuerzen">${zahlen}</span></span>`;
  if (papierkorb) {
    return html`<article class="projekt-karte weg">${html`<div class="projekt-knopf">${text}</div>`}<footer><span class="leise dehnen">Gelöscht ${vorZeit(x.geloescht)}</span>
      <${Knopf} klein onKlick=${() => versuchen(() => speicher.zurueckholen(x))}>Zurückholen</${Knopf}><${Knopf} art="still" klein symbol="papierkorb" tipp="Endgültig löschen" tippLage="links" onKlick=${async () => {
        if (await fragen({ titel: 'Endgültig löschen?', text: `„${x.name}“ ist danach nicht mehr wiederherzustellen.`, ja: 'Endgültig löschen', gefahr: true })) versuchen(() => speicher.endgueltig(x));
      }} /></footer></article>`;
  }
  return html`<article class="projekt-karte"><button type="button" class="projekt-knopf" disabled=${laedt} onClick=${async () => { setzeLaedt(true); await oeffnen(x); setzeLaedt(false); }}>${text}</button>
    <footer>${x.status !== 'entwurf' && html`<${Marke} art=${STATUS_ART[x.status]}>${statusName(x.status)}</${Marke}>`}<span class="leise dehnen kuerzen">${vorZeit(x.geaendert)}</span><${Ort} x=${x} />
      <${Knopf} art="still" klein symbol="mehr" tipp="Mehr" tippLage="links" onKlick=${e => kartenMenue(e, x)} /></footer></article>`;
}

/* ---------- Projekte ---------- */
function Projekte() {
  const konto = useZ(s => s.konto);
  const [reiter, setzeReiter] = useState('alle');
  const [wort, setzeWort] = useState('');
  const [status, setzeStatus] = useState('');
  const [kunde, setzeKunde] = useState('');
  const [alle, setzeAlle] = useState(false);
  const papierkorb = reiter === 'papierkorb';
  const { l, ohneServer } = useProjekte(papierkorb);
  if (!l) return html`<section class="start-teil"><h2>Projekte</h2><div class="projekt-karten">${[0, 1, 2].map(i => html`<div key=${i} class="projekt-karte platzhalter" />`)}</div></section>`;

  const eigene = l.filter(x => !x.beispiel);
  const imReiter = eigene.filter(x => (reiter === 'meine' ? !x.team || x.team.meins : reiter === 'team' ? x.team?.zugriff === 'team' : true));
  const kunden = [...new Set(imReiter.map(x => x.kunde).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  const stufen = STATUS.filter(([s]) => imReiter.some(x => x.status === s));
  const woerter = wort.toLowerCase().split(/\s+/).filter(Boolean);
  const passend = imReiter.filter(x => (!status || x.status === status) && (!kunde || x.kunde === kunde) && woerter.every(w => `${x.name} ${x.kunde} ${x.ort} ${x.team?.besitzer || ''}`.toLowerCase().includes(w)));
  const gefiltert = Boolean(woerter.length || status || kunde);
  const zeigen = alle || gefiltert ? passend : passend.slice(0, ERSTE);
  const leer = papierkorb ? { symbol: 'papierkorb', titel: 'Der Papierkorb ist leer', text: `Gelöschte Projekte bleiben ${PAPIERKORB_TAGE} Tage hier.` }
    : gefiltert ? { symbol: 'suche', titel: 'Nichts gefunden', text: '' }
      : reiter === 'team' ? { symbol: 'teilen', titel: 'Noch nichts geteilt', text: 'Über „Teilen“ geben Sie ein Projekt für das Team frei.' }
        : { symbol: 'projekt', titel: 'Noch kein Projekt', text: 'Beginnen Sie mit einer Vorlage oder sehen Sie sich ein Beispiel an.' };
  return html`<section class="start-teil"><div class="start-leiste"><h2>Projekte</h2>
      <${Register} reiter=${[{ id: 'alle', name: 'Alle' }, konto && { id: 'meine', name: 'Meine' }, konto && { id: 'team', name: 'Team' }, { id: 'papierkorb', name: 'Papierkorb' }]} wert=${reiter} onWert=${w => { setzeReiter(w); setzeStatus(''); setzeKunde(''); setzeAlle(false); }} />
      <span class="dehnen" />
      ${!papierkorb && stufen.length > 1 && html`<span class="start-filter"><${Auswahl} tipp="Status" wert=${status} optionen=${[['', 'Jeder Status'], ...stufen]} onWert=${setzeStatus} /></span>`}
      ${!papierkorb && kunden.length > 1 && html`<span class="start-filter"><${Auswahl} tipp="Kunde" wert=${kunde} optionen=${[['', 'Alle Kunden'], ...kunden.map(k => [k, k])]} onWert=${setzeKunde} /></span>`}
      ${(eigene.length > 3 || wort) && html`<div class="start-suche"><${TextFeld} symbol="suche" sofort platzhalter="Name, Kunde oder Ort" aria-label="Projekte suchen" wert=${wort} onWert=${setzeWort} /></div>`}</div>
    ${ohneServer && html`<p class="start-hinweis"><${Symbol} name="info" />Der Server ist nicht erreichbar. Sie sehen, was in diesem Browser liegt.</p>`}
    ${!konto && !papierkorb && html`<p class="start-hinweis"><${Symbol} name="geraet" />${eigene.length ? 'Projekte liegen nur in diesem Browser.' : 'Noch kein Projekt in diesem Browser.'} <button type="button" class="textknopf" onClick=${() => anmelden()}>${eigene.length ? 'Anmelden, sichern und teilen' : 'Für Projekte im Team anmelden'}</button></p>`}
    ${zeigen.length ? html`<div class="projekt-karten">${zeigen.map(x => html`<${ProjektKarte} key=${x.id} x=${x} papierkorb=${papierkorb} />`)}</div>` : (konto || papierkorb || gefiltert) && html`<div class="start-leer"><${Leer} ...${leer} /></div>`}
    ${zeigen.length < passend.length && html`<div class="start-mehr"><${Knopf} onKlick=${() => setzeAlle(true)}>Alle ${passend.length} zeigen</${Knopf}></div>`}</section>`;
}

/* ---------- Beispiele ---------- */
const koepfe = new Map();
function Beispiele() {
  const [, neu] = useState(0);
  const [laedt, setzeLaedt] = useState('');
  useEffect(() => {
    let da = true;
    let t = 0;
    // Eins nach dem anderen, damit die Seite sofort bedienbar ist
    const naechstes = () => {
      const b = BEISPIELE.find(x => !koepfe.has(x.id));
      if (!da || !b) return;
      try {
        koepfe.set(b.id, projektKopf(b.bauen()));
      } catch (e) {
        console.error('Beispiel:', e);
        koepfe.set(b.id, null);
      }
      neu(n => n + 1);
      t = setTimeout(naechstes, 60);
    };
    t = setTimeout(naechstes, 250);
    return () => {
      da = false;
      clearTimeout(t);
    };
  }, []);
  return html`<section class="start-teil"><h2>Beispiele ansehen</h2><div class="projekt-karten beispiele">${BEISPIELE.map(b => {
    const k = koepfe.get(b.id);
    return html`<article class="projekt-karte" key=${b.id}><button type="button" class="projekt-knopf" disabled=${laedt === b.id} onClick=${async () => { setzeLaedt(b.id); await versuchen(() => beispielOeffnen(b)); setzeLaedt(''); }}>
      <span class=${klassen('projekt-bild', !k && 'platzhalter')}>${k && html`<${Skizze} s=${k.skizze} />`}</span><span class="start-text"><b>${b.name}</b><span>${b.text}</span></span></button></article>`;
  })}</div></section>`;
}

/* ---------- Link auf ein Projekt, das hier nicht liegt ---------- */
function Verpasst() {
  const konto = useZ(s => s.konto);
  const [id, setze] = useState(speicher.verpasst());
  useEffect(() => speicher.beiListe(() => setze(speicher.verpasst())), []);
  if (!id) return null;
  const weg = () => {
    speicher.verpasstVergessen();
    setze(null);
  };
  const los = async () => {
    if (!(await anmelden({ grund: 'Das Projekt aus dem Link liegt beim Team.' }))) return;
    const p = await speicher.holen(id).catch(() => null);
    if (!p) {
      setze(id);
      melden('Das Projekt gibt es nicht mehr, oder es ist nicht für Sie freigegeben.', { art: 'fehler' });
      return;
    }
    weg();
    projektOeffnen(p, { modul: 'projekt' });
  };
  return html`<div class="start-verpasst" role="status"><${Symbol} name="schloss" /><span class="dehnen">${konto ? 'Das Projekt aus dem Link gibt es nicht mehr, oder es ist nicht für Sie freigegeben.' : 'Das Projekt aus dem Link liegt nicht in diesem Browser, vielleicht beim Team.'}</span>
    ${!konto && html`<${Knopf} art="haupt" klein onKlick=${los}>Anmelden und öffnen</${Knopf}>`}<${Knopf} art="still" klein symbol="zu" tipp="Schließen" tippLage="links" onKlick=${weg} /></div>`;
}

export function Start() {
  const zieht = useZ(s => Boolean(s.zieht));
  return html`<div class="startseite"><${Verpasst} />
    <header class="start-held"><div class="start-held-text"><h1>IT-Planer</h1><p>Serverräume planen, bestücken und simulieren.</p>
      <div class="start-held-knoepfe"><${Knopf} art="haupt" gross symbol="plus" onKlick=${neuesProjektAnlegen}>Neues Projekt</${Knopf}><${Knopf} gross symbol="hochladen" onKlick=${() => dateiOeffnen()}>Datei öffnen</${Knopf}></div></div>
      <img src="/planer/bilder/vorlage-kaltgang.webp" alt="" /></header>
    <${Projekte} />
    <section class="start-teil"><h2>Mit einer Vorlage beginnen</h2><${VorlagenKarten} onWahl=${id => ausVorlage(id)} /></section>
    <${Beispiele} />
    ${zieht && html`<div class="start-ablage"><${Symbol} name="hochladen" /><b>Projektdatei hier ablegen</b></div>`}</div>`;
}
