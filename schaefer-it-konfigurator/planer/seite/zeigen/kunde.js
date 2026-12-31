/* =====================================================================
   Kundenansicht unter /planer/ansicht/<schlüssel>: ohne Anmeldung, nur lesen
   ---------------------------------------------------------------------
   kundenansicht(el, schluessel)   holt die bereinigte Kopie vom Server (server/freigabe.js) und zeigt, was freigegeben ist:
                                   3D mit Präsentation, Grundriss, Kennzahlen, Stückliste ohne Preise, Kommentare
   Falscher, abgelaufener und zurückgezogener Link sehen gleich aus. Der Ausweis nach dem Kennwort bleibt nur in diesem Tab.
   Kommentare sind reiner Text und werden nie als HTML gesetzt.
   ===================================================================== */
import { Auswahl, html, klassen, Knopf, Lader, Register, render, Symbol, TextFeld, useEffect, useMemo, useRef, useState } from '../ui.js';
import { api } from '../api.js';
import { datum, vorZeit } from '../format.js';
import { laden } from '../../kern/modell.js';
import { ART_NAMEN, zeigeSchrank } from '../../kern/zeigen/szenen.js';
import { planSvg } from '../plan/planbild.js';
import { holeMotor } from '../szene/motor.js';
import { baueFahrt, einpassen } from './fahrt.js';
import { praesentieren } from './praesentation.js';
import { Zahlwerk } from './zahlwerk.js';

const LOGO = '/app/bilder/schaefer-werke-logo.png';
const AUSWEIS = 'pz-ausweis';
const kurz = schluessel => schluessel.slice(-8);
function ausweisLesen(schluessel) {
  try {
    const a = JSON.parse(sessionStorage.getItem(AUSWEIS) || 'null');
    return a?.fuer === kurz(schluessel) ? a.wert : undefined;
  } catch {
    return undefined;
  }
}
function ausweisMerken(schluessel, wert) {
  try {
    if (wert) sessionStorage.setItem(AUSWEIS, JSON.stringify({ fuer: kurz(schluessel), wert }));
    else sessionStorage.removeItem(AUSWEIS);
  } catch { /* privates Fenster */ }
}

export function kundenansicht(el, schluessel) {
  document.title = 'Ihre Planung – SCHÄFER Werke';
  render(html`<${Tor} schluessel=${schluessel} />`, el);
}

/** Holt die Ansicht; davor Kennwort, danach oder bei Fehlern eine klare Antwort */
function Tor({ schluessel }) {
  const [stand, setze] = useState({ was: 'laedt' });
  async function holen(kennwort) {
    if (!kennwort) setze({ was: 'laedt' });
    try {
      const a = await api('/planer/ansicht', { methode: 'POST', daten: { schluessel, ...(kennwort ? { kennwort } : { ausweis: ausweisLesen(schluessel) }) } });
      if (a.ausweis) ausweisMerken(schluessel, a.ausweis);
      document.title = `${a.inhalt.titel} – SCHÄFER Werke`;
      setze({ was: 'da', ...a, projekt: a.inhalt.projekt && laden(a.inhalt.projekt) });
    } catch (e) {
      if (e.code === 'kennwort_noetig' || e.code === 'kennwort_falsch') {
        ausweisMerken(schluessel, '');
        setze({ was: 'kennwort', fehler: e.code === 'kennwort_falsch' ? [e.message, e.hinweis].filter(Boolean).join(' ') : '' });
      } else if (e.code === 'gedrosselt' && kennwort) setze({ was: 'kennwort', fehler: [e.message, e.hinweis].filter(Boolean).join(' ') });
      else setze({ was: 'fehler', e });
    }
  }
  useEffect(() => { holen(); }, []);
  if (stand.was === 'laedt') return html`<${Seite}><${Lader} text="Ihre Planung wird geladen" /></${Seite}>`;
  if (stand.was === 'kennwort') return html`<${Kennwort} fehler=${stand.fehler} oeffnen=${holen} />`;
  if (stand.was === 'fehler') {
    const weg = stand.e.code === 'ansicht_fehlt';
    return html`<${Seite}><h1>${weg ? 'Dieser Link ist nicht mehr gültig' : 'Das hat nicht geklappt'}</h1>
      <p>${weg ? 'Bitte fragen Sie Ihre Ansprechperson bei SCHÄFER nach einem neuen Link.' : [stand.e.message, stand.e.hinweis].filter(Boolean).join(' ')}</p>
      ${!weg && html`<${Knopf} art="haupt" onKlick=${() => holen()}>Noch einmal versuchen</${Knopf}>`}</${Seite}>`;
  }
  return html`<${Ansicht} schluessel=${schluessel} ...${stand} />`;
}

const Seite = ({ children }) => html`<main class="pz-seite"><img src=${LOGO} alt="SCHÄFER Werke" />${children}</main>`;

function Kennwort({ fehler, oeffnen }) {
  const [wort, setze] = useState('');
  const [laedt, setzeLaedt] = useState(false);
  const senden = async e => {
    e.preventDefault();
    if (!wort || laedt) return;
    setzeLaedt(true);
    await oeffnen(wort);
    setzeLaedt(false);
  };
  return html`<${Seite}><h1>Ihre Planung</h1><p>Bitte geben Sie das Kennwort ein, das Sie mit dem Link erhalten haben.</p>
    <form onSubmit=${senden}><${TextFeld} name="Kennwort" typ="password" autocomplete="off" sofort autofokus wert=${wort} onWert=${setze} />
      ${fehler && html`<p class="pz-fehlt" role="alert">${fehler}</p>`}
      <${Knopf} art="haupt" typ="submit" gross laedt=${laedt} aus=${!wort}>Öffnen</${Knopf}></form></${Seite}>`;
}

/* ---------- Die Ansicht selbst ---------- */
function Ansicht({ schluessel, inhalt, projekt, kommentare: erste, bis }) {
  const { zeigt } = inhalt;
  const teile = [
    zeigt.raum3d && projekt && { id: 'raum', name: 'Raum', symbol: 'wuerfel' },
    zeigt.grundriss && projekt && { id: 'plan', name: 'Grundriss', symbol: 'grundriss' },
    zeigt.kennzahlen && { id: 'zahlen', name: 'Kennzahlen', symbol: 'liste' },
    inhalt.liste && { id: 'liste', name: 'Stückliste', symbol: 'tabelle' },
  ].filter(Boolean);
  const [teil, setzeTeil] = useState(teile[0]?.id);
  const [raumId, setzeRaumId] = useState(inhalt.raeume[0]?.id);
  const [offen, setzeOffen] = useState(false);
  const [kommentare, setzeKommentare] = useState(erste || []);
  const [laeuft, setzeLaeuft] = useState(false);
  const angaben = inhalt.raeume.find(r => r.id === raumId) || inhalt.raeume[0];
  const raum = projekt?.raeume.find(r => r.id === angaben?.id);
  const wo = [inhalt.raeume.length > 1 && angaben?.name, teile.find(t => t.id === teil)?.name].filter(Boolean).join(', ');

  const starten = () => {
    const szenen = angaben.szenen.map(s => ({ ...s, name: ART_NAMEN[s.art], notiz: '', schrank: s.art === 'schrank' ? zeigeSchrank(projekt, raum, s.platz)?.schrank.id : null })).filter(s => s.art !== 'schrank' || s.schrank);
    setzeLaeuft(true);
    praesentieren({ projekt, raum, szenen, takt: angaben.takt, kunde: true, ende: () => setzeLaeuft(false) });
  };
  return html`<div class=${klassen('pz-kunde', offen && 'offen')} data-teil=${teil}>
    <header class="pz-kopf">
      <img src=${LOGO} alt="SCHÄFER Werke" />
      <div class="pz-kopf-titel"><b class="kuerzen">${inhalt.titel}</b><span>Stand ${datum(inhalt.stand)}</span></div>
      ${teile.length > 1 && html`<${Register} reiter=${teile} wert=${teil} onWert=${setzeTeil} />`}
      <div class="pz-kopf-rechts">
        ${inhalt.raeume.length > 1 && teil !== 'liste' && html`<${Auswahl} wert=${angaben.id} tipp="Raum" optionen=${inhalt.raeume.map(r => [r.id, r.name])} onWert=${setzeRaumId} />`}
        ${zeigt.kommentare && html`<${Knopf} symbol="notiz" an=${offen} klasse="pz-kommentar-knopf" onKlick=${() => setzeOffen(x => !x)}>Kommentare${kommentare.length > 0 && html`<small>${kommentare.length}</small>`}</${Knopf}>`}
      </div>
    </header>
    <main class="pz-flaeche">
      ${teil === 'raum' && raum && html`<${Raum3d} key=${`${raum.id}-${laeuft}`} projekt=${projekt} raum=${raum} ruht=${laeuft} />
        <section class="pz-worte"><h1>${inhalt.raeume.length > 1 ? angaben.name : inhalt.titel}</h1>
          ${angaben.szenen.length > 0 && html`<${Knopf} art="haupt" gross symbol="abspielen" onKlick=${starten}>Präsentation starten</${Knopf}>`}</section>
        <aside class="pz-rechts"><${Zahlwerk} zahlen=${angaben.zahlen.filter(z => ['racks', 'last', 'flaeche'].includes(z.id))} warten=${600} /></aside>`}
      ${teil === 'plan' && raum && html`<${Plan} key=${raum.id} projekt=${projekt} raum=${raum} />`}
      ${teil === 'zahlen' && html`<div class="pz-blatt rollen"><h1>${inhalt.raeume.length > 1 ? angaben.name : 'Kennzahlen'}</h1><${Zahlwerk} key=${angaben.id} zahlen=${angaben.zahlen} gross erklaeren /></div>`}
      ${teil === 'liste' && html`<${Liste} liste=${inhalt.liste} />`}
      ${!teile.length && html`<div class="pz-blatt"><h1>${inhalt.titel}</h1></div>`}
      <p class="pz-fussnote">Unverbindliche Planung. ${bis ? `Der Link gilt bis ${datum(bis)}.` : ''}</p>
    </main>
    ${offen && html`<${Kommentare} schluessel=${schluessel} liste=${kommentare} onListe=${setzeKommentare} wo=${wo} zu=${() => setzeOffen(false)} />`}
  </div>`;
}

/** Der Raum zum Drehen. Er bewegt sich leise, bis jemand hineingreift */
function Raum3d({ projekt, raum, ruht }) {
  const el = useRef();
  const lage = useRef(null);
  useEffect(() => {
    if (ruht) return undefined;
    const motor = holeMotor();
    const { api: buehne } = motor;
    const aus = motor.einhaengen(el.current);
    buehne.raumZeigen(projekt, raum, {});
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fahrt = baueFahrt(buehne);
    const schmal = buehne.camera.aspect < 1;
    const kasten = { x0: -raum.breite / 2000, x1: raum.breite / 2000, y0: 0, y1: raum.hoehe / 1000 * 0.86, z0: -raum.tiefe / 2000, z1: raum.tiefe / 2000 };
    const stelle = (x, y, luft) => einpassen(buehne, kasten, { richtung: [x, y, 1], luft, hoch: schmal ? 0.1 : 0.08 });
    let ab = null;
    if (ruhig) {
      fahrt.setzen(stelle(0.6, 0.5, 1.06));
      buehne.neuZeichnen();
    } else {
      fahrt.setzen(stelle(0.95, 0.62, 1.3));
      ab = buehne.jedesBild(dt => fahrt.bild(dt));
      fahrt.fahren(stelle(0.6, 0.5, 1.06), { dauer: 3.4 }).then(() => ab && fahrt.pendeln({ grad: 20, periode: 70 }));
    }
    const halt = () => {
      ab?.();
      ab = null;
      fahrt.halt();
    };
    lage.current = () => {
      halt();
      buehne.einpassen();
    };
    const flaeche = el.current;
    flaeche.addEventListener('pointerdown', halt);
    flaeche.addEventListener('wheel', halt, { passive: true });
    return () => {
      halt();
      flaeche.removeEventListener('pointerdown', halt);
      flaeche.removeEventListener('wheel', halt);
      aus();
    };
  }, []);
  return html`<div class="pz-raum" ref=${el} /><div class="werkzeug pz-werkzeug"><${Knopf} art="still" symbol="einpassen" tipp="Ganzen Raum zeigen" tippLage="links" onKlick=${() => lage.current?.()} /></div>`;
}

/** Grundriss zum Schieben und Vergrößern, mit Maus, Rad und zwei Fingern */
function Plan({ projekt, raum }) {
  const el = useRef();
  const blatt = useRef();
  const lage = useRef({ s: 1, x: 0, y: 0 });
  const finger = useRef(new Map());
  const bild = useMemo(() => planSvg(projekt, raum, { schriftfeld: false, legende: false, rahmen: false, faerben: 'farbe' }), [raum]);
  const stellen = () => {
    const l = lage.current;
    const r = el.current.getBoundingClientRect();
    l.x = Math.min(0, Math.max(r.width * (1 - l.s), l.x));
    l.y = Math.min(0, Math.max(r.height * (1 - l.s), l.y));
    blatt.current.style.transform = `translate(${l.x}px, ${l.y}px) scale(${l.s})`;
  };
  const zoomen = (f, cx, cy) => {
    const l = lage.current;
    const s = Math.min(8, Math.max(1, l.s * f));
    l.x = cx - (cx - l.x) * s / l.s;
    l.y = cy - (cy - l.y) * s / l.s;
    l.s = s;
    stellen();
  };
  const mitte = f => {
    const r = el.current.getBoundingClientRect();
    zoomen(f, r.width / 2, r.height / 2);
  };
  const ort = e => {
    const r = el.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  useEffect(() => {
    const rad = e => {
      e.preventDefault();
      zoomen(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006), ...ort(e));
    };
    const e0 = el.current;
    e0.addEventListener('wheel', rad, { passive: false });
    return () => e0.removeEventListener('wheel', rad);
  }, []);
  const runter = e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    finger.current.set(e.pointerId, ort(e));
  };
  const bewegt = e => {
    const f = finger.current;
    if (!f.has(e.pointerId)) return;
    const [alt, neu] = [f.get(e.pointerId), ort(e)];
    const andere = [...f].find(([id]) => id !== e.pointerId)?.[1];
    if (andere) zoomen(Math.hypot(neu[0] - andere[0], neu[1] - andere[1]) / (Math.hypot(alt[0] - andere[0], alt[1] - andere[1]) || 1), (neu[0] + andere[0]) / 2, (neu[1] + andere[1]) / 2);
    else {
      lage.current.x += neu[0] - alt[0];
      lage.current.y += neu[1] - alt[1];
      stellen();
    }
    f.set(e.pointerId, neu);
  };
  const hoch = e => finger.current.delete(e.pointerId);
  return html`<div class="pz-planflaeche" ref=${el} onPointerDown=${runter} onPointerMove=${bewegt} onPointerUp=${hoch} onPointerCancel=${hoch} onDblClick=${e => zoomen(lage.current.s > 1.5 ? 0.01 : 2.5, ...ort(e))}>
      <div ref=${blatt} role="img" aria-label=${`Grundriss ${raum.name}`} dangerouslySetInnerHTML=${{ __html: bild }} /></div>
    <div class="werkzeug senkrecht pz-werkzeug"><${Knopf} art="still" symbol="plus" tipp="Größer" tippLage="links" onKlick=${() => mitte(1.5)} /><${Knopf} art="still" symbol="minus" tipp="Kleiner" tippLage="links" onKlick=${() => mitte(1 / 1.5)} /><${Knopf} art="still" symbol="einpassen" tipp="Ganzen Plan zeigen" tippLage="links" onKlick=${() => mitte(0.01)} /></div>`;
}

const Liste = ({ liste }) => html`<div class="pz-blatt rollen"><h1>Stückliste</h1>
  ${liste.length ? liste.map((g, i) => html`<section key=${i} class="pz-gruppe"><h2>${g.titel}</h2><table class="tabelle"><thead><tr><th scope="col">Artikel</th><th scope="col">Nummer</th><th scope="col" class="r">Menge</th></tr></thead>
    <tbody>${g.zeilen.map((z, k) => html`<tr key=${k}><td>${z.text}</td><td class="zahl">${z.nummer}</td><td class="r zahl">${z.menge.toLocaleString('de-DE')} ${z.einheit}</td></tr>`)}</tbody></table></section>`) : html`<p class="leise">Die Liste ist noch leer.</p>`}</div>`;

/* ---------- Kommentare ---------- */
function Kommentare({ schluessel, liste, onListe, wo, zu }) {
  const [name, setzeName] = useState(() => {
    try {
      return sessionStorage.getItem('pz-name') || '';
    } catch {
      return '';
    }
  });
  const [text, setzeText] = useState('');
  const [falle, setzeFalle] = useState('');
  const [laedt, setzeLaedt] = useState(false);
  const [fehler, setzeFehler] = useState('');
  const [danke, setzeDanke] = useState(false);
  const ende = useRef();
  const senden = async e => {
    e.preventDefault();
    if (laedt) return;
    setzeLaedt(true);
    setzeFehler('');
    try {
      const a = await api('/planer/ansicht/kommentar', { methode: 'POST', daten: { schluessel, ausweis: ausweisLesen(schluessel), name, text, wo, website: falle } });
      onListe(a.kommentare);
      setzeText('');
      setzeDanke(true);
      try {
        sessionStorage.setItem('pz-name', name);
      } catch { /* privates Fenster */ }
      requestAnimationFrame(() => ende.current?.scrollIntoView({ block: 'end' }));
    } catch (f) {
      setzeFehler([f.message, f.hinweis].filter(Boolean).join(' '));
    } finally {
      setzeLaedt(false);
    }
  };
  return html`<aside class="pz-kommentare" aria-label="Kommentare" onKeyDown=${e => e.key === 'Escape' && zu()}>
    <header><h2>Kommentare</h2><${Knopf} art="still" symbol="zu" tipp="Schließen" tippLage="links" onKlick=${zu} /></header>
    <div class="rollen pz-faden">${liste.length === 0 && html`<p class="leise">Fragen oder Wünsche? Schreiben Sie uns hier direkt zur Planung.</p>`}
      ${liste.map((k, i) => html`<article key=${i}><p class="pz-wer"><b>${k.name}</b> <span>${[k.wo, vorZeit(k.am)].filter(Boolean).join(' · ')}</span></p><p class="pz-text">${k.text}</p>
        ${k.antwort && html`<div class="pz-antwort"><p class="pz-wer"><b>SCHÄFER</b> <span>${vorZeit(k.antwortAm)}</span></p><p class="pz-text">${k.antwort}</p></div>`}</article>`)}<span ref=${ende} /></div>
    <form onSubmit=${senden}>
      <${TextFeld} name="Ihr Name" sofort max=${80} wert=${name} onWert=${setzeName} autocomplete="name" />
      <${TextFeld} name="Kommentar" sofort mehrzeilig rows="4" max=${1500} wert=${text} onWert=${t => { setzeText(t); setzeDanke(false); }} />
      <label class="nur-lesen" aria-hidden="true">Website<input tabindex="-1" autocomplete="off" value=${falle} onInput=${e => setzeFalle(e.currentTarget.value)} /></label>
      ${fehler && html`<p class="pz-fehlt" role="alert">${fehler}</p>`}
      ${danke && html`<p class="pz-danke" role="status"><${Symbol} name="haken" /> Danke, Ihr Kommentar ist angekommen.</p>`}
      <${Knopf} art="haupt" typ="submit" laedt=${laedt} aus=${!name.trim() || !text.trim()}>Senden</${Knopf}>
    </form></aside>`;
}
