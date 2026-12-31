/* =====================================================================
   Teilen: Links für den Kunden anlegen, ändern, zurückziehen und Kommentare beantworten (Server: ../../server/freigabe.js)
   ---------------------------------------------------------------------
   Der Kunde bekommt eine Kopie des Stands, der auf dem Server liegt. Deshalb wird vor jedem Anlegen und Aktualisieren erst gesichert.
   Der Server kennt vom Link nur den Hash: Der Link erscheint genau einmal, danach hilft nur ein neuer.
   ===================================================================== */
import { Auswahl, Dialog, fragen, html, klassen, Knopf, Leer, Lader, Marke, Schalter, Symbol, TextFeld, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { datum, mehrzahl, vorZeit } from '../format.js';
import { dialog, melden, menue } from '../zustand.js';
import { ZEIGT } from '../../kern/zeigen/freigabe.js';
import * as ablage from '../projekt/ablage.js';
import { anmelden } from '../projekt/konto.js';
import { jetztSichern } from '../projekt/speicher.js';
import { anstossen, freigeben } from '../projekt/team.js';
import { linkErsetzen, useFreigaben } from './stand.js';

const TAGE = [[7, 'Eine Woche'], [14, 'Zwei Wochen'], [30, 'Einen Monat'], [90, 'Drei Monate'], [180, 'Ein halbes Jahr'], [365, 'Ein Jahr']];
const VORGABE = Object.fromEntries(ZEIGT.map(([id, , an]) => [id, an]));
const text = e => [e.message, e.hinweis].filter(Boolean).join(' ');
const fehlerMelden = e => melden(text(e), { art: 'fehler' });

/** Gut vorzulesen und abzutippen: ohne l, 1, o und 0. 31 Zeichen hoch 12, das sind rund 59 Bit */
function kennwortVorschlag() {
  const zeichen = 'abcdefghijkmnpqrstuvwxyz23456789'.slice(0, 31);
  const l = [];
  while (l.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 248 && l.length < 12) l.push(zeichen[b % 31]);
  return [0, 4, 8].map(i => l.slice(i, i + 4).join('')).join('-');
}

/** Der Server muss den Stand haben, den der Planer gerade sieht */
async function aufDenServer(id) {
  await jetztSichern();
  let k = await ablage.kopf(id);
  if (!k?.team) await freigeben(id, { zugriff: 'ich' });
  else if (k.offen) await anstossen(id, { gleich: true });
  k = await ablage.kopf(id);
  if (!k?.team || k.offen) throw Object.assign(new Error('Der neueste Stand liegt noch nicht auf dem Server.'), { hinweis: 'Bitte oben rechts den Speicherstand prüfen.' });
}

export function Teilen({ projekt }) {
  const { konto, liste, laedt, fehler, laden } = useFreigaben(projekt.id);
  const neu = async () => {
    if (!(await anmelden({ grund: 'Zum Teilen bitte anmelden.' }))) return;
    const r = await dialog(LinkDialog, { projekt });
    if (!r) return;
    linkErsetzen(r.freigabe.id, r.freigabe);
    laden();
    await dialog(FertigDialog, r);
  };
  return html`<div class="seite"><div class="pz-teilen">
    <header><div><h1 class="seite-titel">Teilen</h1><p>Ihr Kunde öffnet die Planung im Browser, ohne Anmeldung und ohne Programm. Preise und interne Notizen gehen nie mit.</p></div>
      <${Knopf} art="haupt" gross symbol="plus" onKlick=${neu}>Link anlegen</${Knopf}></header>
    ${!konto ? html`<div class="pz-link"><${Leer} symbol="schloss" titel="Zum Teilen bitte anmelden"><${Knopf} onKlick=${() => anmelden({ grund: 'Zum Teilen bitte anmelden.' })}>Anmelden</${Knopf}></${Leer}></div>`
      : fehler && !liste ? html`<div class="pz-link"><${Leer} symbol="warnung" titel=${fehler.message} text=${fehler.hinweis}><${Knopf} onKlick=${laden}>Noch einmal versuchen</${Knopf}></${Leer}></div>`
        : !liste ? laedt && html`<${Lader} />`
          : !liste.length ? html`<div class="pz-link"><${Leer} symbol="verbindung" titel="Noch kein Link" text="Sie bestimmen, was der Kunde sieht und wie lange." /></div>`
            : liste.map(f => html`<${Link} key=${f.id} f=${f} projekt=${projekt} laden=${laden} />`)}
  </div></div>`;
}

/* ---------- Ein Link ---------- */
const ZUSTAND = { offen: ['ok', 'Offen'], abgelaufen: ['', 'Abgelaufen'], zurueckgezogen: ['', 'Zurückgezogen'] };
function Link({ f, projekt, laden }) {
  const [laedt, setzeLaedt] = useState(false);
  const [faden, setzeFaden] = useState(false);
  const offen = f.zustand === 'offen';
  const [art, zustand] = ZUSTAND[f.zustand];
  const tun = async fn => {
    setzeLaedt(true);
    try {
      return await fn();
    } catch (e) {
      fehlerMelden(e);
      laden();
      return null;
    } finally {
      setzeLaedt(false);
    }
  };
  const aktualisieren = () => tun(async () => {
    await aufDenServer(projekt.id);
    const r = await api(`/planer/freigaben/${f.id}`, { methode: 'PUT', daten: { aktualisieren: true } });
    linkErsetzen(f.id, r.freigabe);
    melden('Der Kunde sieht jetzt den neuesten Stand');
  });
  const aendern = async () => {
    const r = await dialog(LinkDialog, { projekt, freigabe: f });
    if (r) linkErsetzen(f.id, r.freigabe);
  };
  const neuerLink = async () => {
    if (!(await fragen({ titel: 'Neuen Link erzeugen?', text: 'Der bisherige Link öffnet danach nichts mehr. Inhalt, Kennwort und Kommentare bleiben.', ja: 'Neuer Link' }))) return;
    const r = await tun(() => api(`/planer/freigaben/${f.id}/schluessel`, { methode: 'POST' }));
    if (!r) return;
    linkErsetzen(f.id, r.freigabe);
    await dialog(FertigDialog, r);
  };
  const zurueckziehen = async () => {
    if (!(await fragen({ titel: 'Link zurückziehen?', text: 'Der Kunde kann die Planung sofort nicht mehr öffnen. Das lässt sich nicht rückgängig machen.', ja: 'Zurückziehen', gefahr: true }))) return;
    const r = await tun(() => api(`/planer/freigaben/${f.id}`, { methode: 'DELETE' }));
    if (r) linkErsetzen(f.id, r.freigabe);
  };
  const loeschen = async () => {
    if (!(await fragen({ titel: 'Eintrag löschen?', text: f.kommentare ? `Auch ${mehrzahl(f.kommentare, 'Kommentar', 'Kommentare')} des Kunden ${f.kommentare === 1 ? 'wird' : 'werden'} gelöscht.` : 'Der Link verschwindet aus dieser Liste.', ja: 'Löschen', gefahr: true }))) return;
    if (await tun(() => api(`/planer/freigaben/${f.id}?endgueltig=1`, { methode: 'DELETE' }))) linkErsetzen(f.id, null);
  };
  const mehr = e => menue(e, [
    f.zustand !== 'zurueckgezogen' && { titel: 'Ändern', symbol: 'bearbeiten', tun: aendern },
    f.zustand !== 'zurueckgezogen' && { titel: 'Neuen Link erzeugen', text: 'Wenn der alte verloren ging', symbol: 'verbindung', tun: neuerLink },
    offen && 'linie',
    offen && { titel: 'Zurückziehen', symbol: 'sperre', gefahr: true, tun: zurueckziehen },
    !offen && { titel: 'Löschen', symbol: 'papierkorb', gefahr: true, tun: loeschen },
  ], { breite: 270 });
  const zeigt = ZEIGT.filter(([id]) => f.zeigt[id] && !['namen', 'kommentare', 'luft'].includes(id)).map(([, name]) => name);
  return html`<section class=${klassen('pz-link', !offen && 'zu')} aria-label=${f.titel}>
    <div class="pz-link-kopf"><h2><span class="kuerzen">${f.titel}</span><${Marke} art=${art}>${zustand}</${Marke}>${f.kennwort && html`<${Marke} symbol="schloss">Kennwort</${Marke}>`}</h2>
      <div class="reihe">${(f.zeigt.kommentare || f.kommentare > 0) && html`<${Knopf} art=${f.neu ? 'haupt' : 'neben'} symbol="notiz" an=${f.neu ? undefined : faden} onKlick=${() => setzeFaden(x => !x)}>${f.neu ? mehrzahl(f.neu, 'neuer Kommentar', 'neue Kommentare') : f.kommentare ? mehrzahl(f.kommentare, 'Kommentar', 'Kommentare') : 'Kommentare'}</${Knopf}>`}<${Knopf} art="still" symbol="mehr" tipp="Mehr" tippLage="links" laedt=${laedt} onKlick=${mehr} /></div>
      <p>${zeigt.join(', ')}</p>
      <p style="grid-column:1">${offen ? `Gilt bis ${datum(f.bis)}` : f.zustand === 'abgelaufen' ? `Abgelaufen am ${datum(f.bis)}` : 'Nicht mehr erreichbar'} · ${f.aufrufe ? `${mehrzahl(f.aufrufe, 'Mal', 'Mal')} geöffnet, zuletzt ${vorZeit(f.zuletzt)}` : 'Noch nicht geöffnet'}</p></div>
    ${offen && f.veraltet && html`<div class="pz-link-neu"><${Symbol} name="info" /><span>Der Kunde sieht einen älteren Stand.</span><${Knopf} laedt=${laedt} onKlick=${aktualisieren}>Aktualisieren</${Knopf}></div>`}
    ${faden && html`<${Faden} f=${f} />`}
  </section>`;
}

/* ---------- Kommentare beantworten ---------- */
function Faden({ f }) {
  const [liste, setze] = useState(null);
  useEffect(() => {
    api(`/planer/freigaben/${f.id}/kommentare`).then(r => {
      setze(r.kommentare);
      if (f.neu) api(`/planer/freigaben/${f.id}/kommentare/gelesen`, { methode: 'POST' }).then(() => linkErsetzen(f.id, { ...f, neu: 0 }), () => {});
    }, e => {
      fehlerMelden(e);
      setze([]);
    });
  }, [f.id]);
  const loeschen = async k => {
    if (!(await fragen({ titel: 'Kommentar löschen?', text: 'Der Kunde sieht ihn dann auch nicht mehr.', ja: 'Löschen', gefahr: true }))) return;
    try {
      const r = await api(`/planer/freigaben/${f.id}/kommentare/${k.nr}`, { methode: 'DELETE' });
      setze(r.kommentare);
      linkErsetzen(f.id, { ...f, neu: 0, kommentare: r.kommentare.length });
    } catch (e) {
      fehlerMelden(e);
    }
  };
  if (!liste) return html`<div class="pz-link-kommentare"><${Lader} /></div>`;
  return html`<div class="pz-link-kommentare">${liste.length ? liste.map(k => html`<article key=${k.nr}>
      <div class="reihe"><p class="pz-wer dehnen"><b>${k.name}</b> <span>${[k.wo, vorZeit(k.am)].filter(Boolean).join(' · ')}</span></p><${Knopf} art="still" klein symbol="papierkorb" tipp="Kommentar löschen" tippLage="links" onKlick=${() => loeschen(k)} /></div>
      <p class="pz-text">${k.text}</p><${Antwort} f=${f} k=${k} onListe=${setze} /></article>`) : html`<p class="leise">Noch keine Kommentare.</p>`}</div>`;
}
function Antwort({ f, k, onListe }) {
  const [wort, setze] = useState(k.antwort || '');
  const [offen, setzeOffen] = useState(!k.antwort);
  const [laedt, setzeLaedt] = useState(false);
  const senden = async () => {
    setzeLaedt(true);
    try {
      onListe((await api(`/planer/freigaben/${f.id}/kommentare/${k.nr}`, { methode: 'PUT', daten: { antwort: wort } })).kommentare);
      setzeOffen(!wort.trim());
    } catch (e) {
      fehlerMelden(e);
    } finally {
      setzeLaedt(false);
    }
  };
  if (!offen) return html`<div class="pz-antwort"><div class="reihe"><p class="pz-wer dehnen"><b>Ihre Antwort</b> <span>${vorZeit(k.antwortAm)}</span></p><${Knopf} art="still" klein symbol="bearbeiten" tipp="Antwort ändern" tippLage="links" onKlick=${() => setzeOffen(true)} /></div><p class="pz-text">${k.antwort}</p></div>`;
  return html`<div class="pz-antworten"><${TextFeld} mehrzeilig rows="1" sofort max=${1500} wert=${wort} platzhalter="Antworten. Der Kunde liest sie unter demselben Link." aria-label="Antwort" onWert=${setze} /><${Knopf} laedt=${laedt} aus=${wort.trim() === (k.antwort || '')} onKlick=${senden}>Senden</${Knopf}></div>`;
}

/* ---------- Anlegen und ändern ---------- */
function LinkDialog({ projekt, freigabe: f, zu }) {
  const [titel, setzeTitel] = useState(f?.titel ?? projekt.name);
  const [zeigt, setzeZeigt] = useState(f?.zeigt || VORGABE);
  const [raeume, setzeRaeume] = useState(() => new Set(f ? projekt.raeume.filter(r => f.raeume.includes(r.id)).map(r => r.id) : projekt.raeume.filter(r => !r.varianteVon).map(r => r.id)));
  const [tage, setzeTage] = useState(f ? '' : 30);
  const [mitWort, setzeMitWort] = useState(f ? f.kennwort : true);
  const [wort, setzeWort] = useState(() => (f ? '' : kennwortVorschlag()));
  const [laedt, setzeLaedt] = useState(false);
  const [fehler, setzeFehler] = useState('');
  const umschalten = id => setzeRaeume(alt => {
    const neu = new Set(alt);
    if (!neu.delete(id)) neu.add(id);
    return neu;
  });
  const inhalt = ['raum3d', 'grundriss', 'kennzahlen', 'stueckliste'].some(id => zeigt[id]);
  const bereit = titel.trim() && inhalt && raeume.size > 0 && (!mitWort || wort.length >= 8 || (f?.kennwort && !wort));
  const senden = async () => {
    if (!bereit || laedt) return;
    setzeLaedt(true);
    setzeFehler('');
    try {
      await aufDenServer(projekt.id);
      const daten = { titel, zeigt, raeume: [...raeume], ...(tage ? { tage: Number(tage) } : {}) };
      if (!f) daten.kennwort = mitWort ? wort : '';
      else if (!mitWort && f.kennwort) daten.kennwort = '';
      else if (mitWort && wort) daten.kennwort = wort;
      const r = f ? await api(`/planer/freigaben/${f.id}`, { methode: 'PUT', daten }) : await api(`/planer/projekte/${projekt.id}/freigaben`, { methode: 'POST', daten });
      if (f) melden('Gespeichert. Der Kunde sieht den neuesten Stand');
      zu({ ...r, kennwort: mitWort ? wort : '' });
    } catch (e) {
      setzeFehler(text(e));
      setzeLaedt(false);
    }
  };
  return html`<${Dialog} titel=${f ? 'Link ändern' : 'Link für den Kunden'} zu=${zu} onSenden=${senden}
    fuss=${html`<${Knopf} art="still" onKlick=${() => zu(null)}>Abbrechen</${Knopf}><${Knopf} art="haupt" typ="submit" laedt=${laedt} aus=${!bereit}>${f ? 'Speichern' : 'Link anlegen'}</${Knopf}>`}>
    <div class="stapel weit">
      <${TextFeld} name="Überschrift" sofort max=${90} wert=${titel} hinweis="Steht ganz oben in der Ansicht des Kunden." onWert=${setzeTitel} />
      <div class="feld"><span class="feld-name">Der Kunde sieht</span><div class="pz-schalter">${ZEIGT.map(([id, name, , erklaerung]) => html`<${Schalter} key=${id} name=${name} tipp=${erklaerung} an=${zeigt[id]} aus=${id === 'luft' && !zeigt.raum3d} onWert=${an => setzeZeigt(z => ({ ...z, [id]: an, ...(id === 'raum3d' && !an ? { luft: false } : {}) }))} />`)}</div></div>
      ${projekt.raeume.length > 1 && html`<div class="feld"><span class="feld-name">Räume</span><div class="pz-schalter">${projekt.raeume.map(r => html`<${Schalter} key=${r.id} name=${r.name} an=${raeume.has(r.id)} onWert=${() => umschalten(r.id)} />`)}</div></div>`}
      <${Auswahl} name="Der Link gilt" quer wert=${tage} optionen=${[...(f ? [['', `Bis ${datum(f.bis)}`]] : []), ...TAGE]} onWert=${setzeTage} />
      <div class="stapel"><${Schalter} name="Mit Kennwort" an=${mitWort} onWert=${an => { setzeMitWort(an); if (an && !wort && !f?.kennwort) setzeWort(kennwortVorschlag()); }} />
        ${mitWort && html`<div class="reihe"><span class="dehnen"><${TextFeld} sofort max=${200} wert=${wort} aria-label="Kennwort" platzhalter=${f?.kennwort ? 'Bleibt wie bisher' : 'Mindestens 8 Zeichen'} onWert=${setzeWort} /></span><${Knopf} art="still" symbol="funke" tipp="Neues Kennwort vorschlagen" tippLage="links" onKlick=${() => setzeWort(kennwortVorschlag())} /></div>`}</div>
      ${fehler && html`<p class="pz-fehlt" role="alert">${fehler}</p>`}
    </div></${Dialog}>`;
}

/** Der Link, genau einmal */
function FertigDialog({ freigabe: f, linkSchluessel, kennwort, zu }) {
  const link = `${location.origin}/planer/ansicht/${linkSchluessel}`;
  const kopieren = (wert, was) => navigator.clipboard.writeText(wert).then(() => melden(`${was} kopiert`), () => melden('Kopieren nicht möglich. Bitte markieren und von Hand kopieren.', { art: 'fehler' }));
  const feld = (name, wert) => html`<div class="pz-kopie"><${TextFeld} name=${name} wert=${wert} readonly max=${400} onFocus=${e => e.currentTarget.select()} /><${Knopf} symbol="kopieren" onKlick=${() => kopieren(wert, name)}>Kopieren</${Knopf}></div>`;
  return html`<${Dialog} titel="Link ist bereit" zu=${zu} onSenden=${() => zu(true)} fuss=${html`<${Knopf} art="still" symbolNach="verbindung" onKlick=${() => open(link, '_blank', 'noopener')}>Als Kunde ansehen</${Knopf}><${Knopf} art="haupt" typ="submit">Fertig</${Knopf}>`}>
    <div class="pz-fertig">
      ${feld('Link', link)}
      ${kennwort && feld('Kennwort', kennwort)}
      <p class="leise">${kennwort ? 'Beides erscheint nur jetzt. Schicken Sie das Kennwort getrennt vom Link, zum Beispiel am Telefon.' : 'Der Link erscheint nur jetzt. Geht er verloren, erzeugen Sie einen neuen.'} Er gilt bis ${datum(f.bis)}.</p>
    </div></${Dialog}>`;
}
