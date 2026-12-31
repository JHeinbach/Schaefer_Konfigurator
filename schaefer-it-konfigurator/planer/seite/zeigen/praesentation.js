/* =====================================================================
   Präsentation im Vollbild
   ---------------------------------------------------------------------
   praesentieren({ projekt, raum, szenen, start, takt, messe, vortrag, logo, ende(letzte Szene, Kamera) })
     öffnet die Präsentation über allem. Muss aus einem Klick heraus gerufen werden, sonst erlaubt der Browser kein Vollbild.
     szenen = aufgelöste Szenen (kern/zeigen/szenen.js), messe = läuft von selbst in einer Schleife, vortrag = zweites Fenster mit Notizen
   Bedienung: → Leertaste BildAb weiter · ← BildAuf zurück · Pos1 Ende · 1 bis 9 Szene · A Selbstlauf · L Laser · P Stift · E Zeichnung löschen
              B oder . schwarz · G Übersicht · N Vortragsfenster · F Vollbild · H Hilfe · Esc beenden. Fernbedienungen senden BildAb, BildAuf, F5 und den Punkt.
              Im Rundgang W A S D zum Gehen, Maus ziehen zum Umsehen.
   ===================================================================== */
import { html, klassen, Knopf, render, Symbol, useEffect, useMemo, useRef, useState } from '../ui.js';
import { planSvg } from '../plan/planbild.js';
import { baueRegie } from './regie.js';
import { Malen } from './malen.js';
import { vortragsfenster } from './vortrag.js';
import { Zahlwerk } from './zahlwerk.js';

export const TASTEN = [
  ['→ oder Leertaste', 'Nächste Szene'],
  ['←', 'Vorige Szene'],
  ['1 bis 9', 'Szene direkt'],
  ['G', 'Übersicht der Szenen'],
  ['A', 'Von selbst weiter'],
  ['L', 'Laserpointer'],
  ['P', 'Stift, E löscht die Zeichnung'],
  ['B oder .', 'Bild schwarz'],
  ['N', 'Vortragsfenster mit Notizen'],
  ['F', 'Vollbild'],
  ['W A S D', 'Selbst gehen im Rundgang'],
  ['Esc', 'Beenden'],
];
const GEHEN = { w: 'vor', s: 'zurueck', a: 'links', d: 'rechts' };
const SYMBOLE = { start: 'sonne', aufbau: 'ebenen', ueberblick: 'wuerfel', gang: 'gang', schrank: 'schrank', luft: 'klima', strom: 'strom', grundriss: 'grundriss', rundgang: 'gehen', zahlen: 'liste', frei: 'kamera' };
export const symbolZu = art => SYMBOLE[art] || 'wuerfel';

export function praesentieren(o) {
  const el = document.createElement('div');
  el.className = 'pz-buehne';
  document.body.append(el);
  const app = document.getElementById('app');
  app?.setAttribute('inert', '');
  // Erst das Vollbild (braucht den Klick), dann zeichnen
  if (!o.fenster) el.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  const vorher = document.activeElement;
  const zu = (szene, kamera) => {
    render(null, el);
    el.remove();
    app?.removeAttribute('inert');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    vorher?.focus?.();
    o.ende?.(szene, kamera);
  };
  render(html`<${Praesentation} ...${o} rahmen=${el} zu=${zu} />`, el);
}

function useRegie({ projekt, raum, szenen, start }) {
  const buehne = useRef();
  const leinwand = useRef();
  const [stand, setzeStand] = useState({ szene: -1, dunkel: false, schritt: -1, schritte: [], schilder: [], legende: null });
  const [laden, setzeLaden] = useState({ anteil: 0, text: 'Raum aufbauen' });
  const [fehler, setzeFehler] = useState(null);
  const regie = useRef();
  useEffect(() => {
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let r;
    try {
      r = baueRegie({ projekt, raum, szenen, leinwand: leinwand.current, ruhig });
    } catch (e) {
      setzeFehler(e);
      return undefined;
    }
    regie.current = r;
    let da = true;
    const ab = r.beiAenderung(s => da && setzeStand(s));
    r.vorbereiten(buehne.current, (anteil, text) => da && setzeLaden({ anteil, text }))
      .then(() => {
        if (!da) return;
        setzeLaden(null);
        r.zeigen(start);
      })
      .catch(e => {
        console.error(e);
        if (da) setzeFehler(e);
      });
    return () => {
      da = false;
      ab();
      r.ende();
    };
  }, []);
  return { buehne, leinwand, regie, stand, laden, fehler };
}

function Praesentation({ projekt, raum, szenen, start = 0, takt = 12, messe = false, vortrag = false, logo = true, kunde = false, rahmen, zu }) {
  const { buehne, leinwand, regie, stand, laden, fehler } = useRegie({ projekt, raum, szenen, start });
  const [werkzeug, setzeWerkzeug] = useState('');
  const [schwarz, setzeSchwarz] = useState(false);
  const [uebersicht, setzeUebersicht] = useState(false);
  const [hilfe, setzeHilfe] = useState(false);
  const [selbst, setzeSelbst] = useState(messe);
  const [wach, setzeWach] = useState(true);
  const [strichNr, setzeStrichNr] = useState(0);
  const wunsch = useRef(start);
  const fenster = useRef(null);
  const szene = szenen[Math.max(0, stand.szene)];
  const letzte = szenen.length - 1;

  const zeigen = i => {
    if (i < 0 || i > letzte) return;
    wunsch.current = i;
    setzeStrichNr(n => n + 1);
    setzeUebersicht(false);
    setzeSchwarz(false);
    regie.current?.zeigen(i);
  };
  const weiter = () => {
    if (regie.current?.fertigSpielen()) return;
    if (wunsch.current < letzte) zeigen(wunsch.current + 1);
    else if (messe) zeigen(0);
  };
  const zurueck = () => zeigen(wunsch.current - 1);
  const beenden = () => {
    fenster.current?.zu();
    zu(szene, regie.current?.kamera());
  };
  const vollbild = () => (document.fullscreenElement ? document.exitFullscreen() : rahmen.requestFullscreen?.())?.catch?.(() => {});
  const fensterOeffnen = () => {
    if (fenster.current?.offen()) {
      fenster.current.zu();
      fenster.current = null;
      return;
    }
    fenster.current = vortragsfenster({ szenen, steuern: { weiter, zurueck, zeigen, schwarz: () => setzeSchwarz(x => !x) }, taste: e => taste.current(e) });
  };

  /* ---------- Tasten ---------- */
  const taste = useRef();
  taste.current = e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const unten = e.type === 'keydown';
    if (stand.geht && GEHEN[k]) {
      regie.current.gehen.taste(GEHEN[k], unten);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!unten) return;
    const aktionen = {
      ArrowRight: weiter, ArrowDown: weiter, PageDown: weiter, ' ': weiter, Enter: weiter,
      ArrowLeft: zurueck, ArrowUp: zurueck, PageUp: zurueck, Backspace: zurueck,
      Home: () => zeigen(0), End: () => zeigen(letzte), F5: () => zeigen(0),
      l: () => setzeWerkzeug(w => (w === 'laser' ? '' : 'laser')),
      p: () => setzeWerkzeug(w => (w === 'stift' ? '' : 'stift')),
      e: () => setzeStrichNr(n => n + 1),
      b: () => setzeSchwarz(x => !x), '.': () => setzeSchwarz(x => !x),
      a: () => setzeSelbst(x => !x),
      g: () => setzeUebersicht(x => !x),
      n: kunde ? null : fensterOeffnen,
      f: vollbild,
      h: () => setzeHilfe(x => !x), '?': () => setzeHilfe(x => !x),
      Escape: () => {
        if (hilfe) setzeHilfe(false);
        else if (uebersicht) setzeUebersicht(false);
        else if (werkzeug) setzeWerkzeug('');
        else beenden();
      },
    };
    const tun = aktionen[k] || (/^[1-9]$/.test(k) ? () => zeigen(Number(k) - 1) : null);
    // Knöpfe der Leiste behalten Eingabe und Leertaste
    if (!tun || ((k === 'Enter' || k === ' ') && e.target.closest?.('button'))) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) tun();
  };
  useEffect(() => {
    const f = e => taste.current(e);
    addEventListener('keydown', f, true);
    addEventListener('keyup', f, true);
    return () => {
      removeEventListener('keydown', f, true);
      removeEventListener('keyup', f, true);
    };
  }, []);

  /* ---------- Leiste zeigt sich, wenn die Maus sich bewegt ---------- */
  const uhr = useRef(0);
  const wecken = () => {
    setzeWach(true);
    clearTimeout(uhr.current);
    uhr.current = setTimeout(() => setzeWach(false), 2600);
  };
  useEffect(() => {
    wecken();
    return () => clearTimeout(uhr.current);
  }, [laden === null]);

  /* ---------- Von selbst weiter ---------- */
  useEffect(() => {
    if (!selbst || laden || stand.szene < 0 || stand.frei || uebersicht) return undefined;
    const sek = Math.max(takt, regie.current.dauer(stand.szene));
    const t = setTimeout(() => (stand.szene < letzte ? zeigen(stand.szene + 1) : messe ? zeigen(0) : setzeSelbst(false)), sek * 1000);
    return () => clearTimeout(t);
  }, [selbst, stand.szene, stand.frei, laden === null, uebersicht]);

  /* Bildschirm bleibt an */
  useEffect(() => {
    let sperre = null;
    const holen = () => navigator.wakeLock?.request('screen').then(s => { sperre = s; }, () => {});
    holen();
    const wieder = () => document.visibilityState === 'visible' && holen();
    document.addEventListener('visibilitychange', wieder);
    return () => {
      document.removeEventListener('visibilitychange', wieder);
      sperre?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (vortrag) fensterOeffnen();
    return () => fenster.current?.zu();
  }, []);
  useEffect(() => { fenster.current?.stand({ szene: stand.szene, schwarz, selbst }); });

  /* ---------- Maus und Finger auf der Bühne ---------- */
  const zug = useRef(null);
  const gedrueckt = e => {
    if (!e.target.closest('canvas') || werkzeug || e.button) return;
    zug.current = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), finger: e.pointerType === 'touch' };
  };
  const bewegt = e => {
    wecken();
    const z = zug.current;
    if (!z) return;
    const [dx, dy] = [e.clientX - z.x, e.clientY - z.y];
    z.x = e.clientX;
    z.y = e.clientY;
    if (stand.geht) regie.current.gehen.blick(dx, dy);
    // Der Zuschauer greift ins Bild: ab hier steuert er selbst, bis zur nächsten Szene
    else if (!z.finger && !stand.frei && Math.hypot(z.x - z.x0, z.y - z.y0) > 6) regie.current.freigeben();
  };
  const losgelassen = e => {
    const z = zug.current;
    zug.current = null;
    if (!z || !z.finger || stand.geht || stand.frei) return;
    const dx = e.clientX - z.x0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(e.clientY - z.y0) && performance.now() - z.t < 700) (dx < 0 ? weiter : zurueck)();
  };

  const plan = useMemo(() => (szene?.art === 'grundriss' ? planSvg(projekt, raum, { schriftfeld: false, legende: false, rahmen: false, faerben: 'farbe' }) : ''), [szene?.id]);
  if (fehler) return html`<div class="pz-fehler"><h1>Das ließ sich nicht zeigen</h1><p>${fehler.message}</p><${Knopf} art="haupt" onKlick=${beenden}>Zurück</${Knopf}></div>`;
  const zahlenSzene = szene?.art === 'zahlen';
  const fertig = laden === null && stand.szene >= 0;
  return html`<div class=${klassen('pz-saal', !wach && !uebersicht && !hilfe && 'ruht', stand.dunkel && 'dunkel', schwarz && 'schwarz')} data-art=${szene?.art} data-werkzeug=${werkzeug} data-plan=${plan ? 'ja' : undefined}
      onPointerDown=${gedrueckt} onPointerMove=${bewegt} onPointerUp=${losgelassen} onPointerCancel=${() => { zug.current = null; }}>
    <div class="pz-bild" ref=${buehne}><canvas class="pz-schleier" ref=${leinwand} aria-hidden="true" /></div>
    ${stand.schilder.map((s, i) => html`<div key=${`${szene.id}-${s.id}`} class="pz-schild" data-seite=${s.seite} style=${`--i:${i}`} ref=${el => regie.current?.schildEl(s.id, el)}><i /><span><b>${s.text}</b>${s.unter && html`<small>${s.unter}</small>`}</span></div>`)}
    ${plan && fertig && html`<div class="pz-plan" key=${szene.id} dangerouslySetInnerHTML=${{ __html: plan }} />`}
    <div class="pz-schatten" />
    <${Malen} werkzeug=${werkzeug} nr=${strichNr} />
    ${logo && html`<img class="pz-logo" src=${stand.dunkel ? '/app/bilder/schaefer-werke-logo-weiss.png' : '/app/bilder/schaefer-werke-logo.png'} alt="SCHÄFER Werke" />`}
    ${fertig && html`<section class=${klassen('pz-worte', zahlenSzene && 'pz-mitte')} key=${`${szene.id}-${stand.szene}`} aria-live="polite">
      <h1>${szene.titel}</h1>${szene.text && html`<p>${szene.text}</p>`}
      ${stand.schritte.length > 0 && html`<ol class="pz-schritte">${stand.schritte.map((s, i) => html`<li key=${s.id} class=${i < stand.schritt ? 'war' : i === stand.schritt ? 'jetzt' : ''}>${s.name}</li>`)}</ol>`}
      ${zahlenSzene && html`<${Zahlwerk} zahlen=${szene.zahlen} gross warten=${350} />`}
      ${stand.rechnet && html`<p class="pz-rechnet"><span class="dreher" />Die Strömung wird gerade berechnet.</p>`}
      ${stand.legende && html`<${Legende} l=${stand.legende} />`}
    </section>
    ${!zahlenSzene && html`<aside class="pz-rechts" key=${`z-${szene.id}-${stand.szene}`}><${Zahlwerk} zahlen=${szene.zahlen} warten=${700} /></aside>`}`}
    ${fertig && stand.geht && html`<${Gehhilfe} regie=${regie.current} auto=${stand.laeuft} />`}
    ${laden && html`<div class="pz-laden" role="status"><img src="/app/bilder/schaefer-werke-logo.png" alt="SCHÄFER Werke" /><p>${laden.text}</p><div class="pz-balken"><i style=${`transform:scaleX(${laden.anteil})`} /></div></div>`}
    <nav class="pz-leiste werkzeug" aria-label="Präsentation">
      <${Knopf} art="still" symbol="pfeillinks" tipp="Zurück" tippLage="oben" aus=${stand.szene <= 0} onKlick=${zurueck} />
      <button type="button" class="pz-stelle" onClick=${() => setzeUebersicht(x => !x)} data-tipp="Übersicht (G)" data-tipp-lage="oben" aria-label="Übersicht der Szenen">${szenen.map((s, i) => html`<i key=${s.id} class=${i === stand.szene ? 'an' : i < stand.szene ? 'war' : ''} />`)}</button>
      <${Knopf} art="still" symbol="pfeilrechts" tipp="Weiter" tippLage="oben" aus=${!messe && stand.szene >= letzte} onKlick=${weiter} />
      <span class="trenner" />
      <${Knopf} art="still" symbol=${selbst ? 'pause' : 'abspielen'} an=${selbst} tipp=${selbst ? 'Anhalten (A)' : 'Von selbst weiter (A)'} tippLage="oben" onKlick=${() => setzeSelbst(x => !x)} />
      <${Knopf} art="still" symbol="zeiger" an=${werkzeug === 'laser'} tipp="Laserpointer (L)" tippLage="oben" onKlick=${() => setzeWerkzeug(w => (w === 'laser' ? '' : 'laser'))} />
      <${Knopf} art="still" symbol="bearbeiten" an=${werkzeug === 'stift'} tipp="Stift (P)" tippLage="oben" onKlick=${() => setzeWerkzeug(w => (w === 'stift' ? '' : 'stift'))} />
      ${!kunde && html`<${Knopf} art="still" symbol="notiz" tipp="Vortragsfenster mit Notizen (N)" tippLage="oben" onKlick=${fensterOeffnen} />`}
      <${Knopf} art="still" symbol="vollbild" tipp="Vollbild (F)" tippLage="oben" onKlick=${vollbild} />
      <${Knopf} art="still" symbol="tastatur" tipp="Tasten (H)" tippLage="oben" onKlick=${() => setzeHilfe(x => !x)} />
      <span class="trenner" />
      <${Knopf} art="still" symbol="zu" tipp="Beenden (Esc)" tippLage="oben" onKlick=${beenden} />
    </nav>
    ${uebersicht && html`<div class="pz-tafel" role="dialog" aria-label="Übersicht der Szenen"><ol>${szenen.map((s, i) => html`<li key=${s.id}><button type="button" class=${i === stand.szene ? 'an' : ''} onClick=${() => zeigen(i)}><span class="pz-nr">${i + 1}</span><${Symbol} name=${symbolZu(s.art)} /><b>${s.titel || s.name}</b></button></li>`)}</ol></div>`}
    ${hilfe && html`<div class="pz-tafel" role="dialog" aria-label="Tasten" onClick=${() => setzeHilfe(false)}><dl class="pz-tasten">${TASTEN.filter(([k]) => !kunde || k !== 'N').map(([k, t]) => html`<div key=${k}><dt>${k}</dt><dd>${t}</dd></div>`)}</dl></div>`}
    <div class="pz-schwarz" onClick=${() => setzeSchwarz(false)} />
  </div>`;
}

const Legende = ({ l }) => html`<div class="pz-legende"><div style=${`background:${l.verlauf}`} />${l.marken.map(m => html`<span key=${m.wert} style=${`left:${((m.wert - l.von) / (l.bis - l.von) * 100).toFixed(1)}%`}>${m.text}°</span>`)}</div>`;

/** Hinweis zum Selbstgehen, auf dem Handy ein Knopf zum Halten */
function Gehhilfe({ regie, auto }) {
  const [tippt] = useState(() => matchMedia('(pointer: coarse)').matches);
  const halten = an => e => {
    e.preventDefault();
    e.stopPropagation();
    regie.gehen.taste('vor', an);
  };
  if (tippt) return html`<button type="button" class="pz-gehen" onPointerDown=${halten(true)} onPointerUp=${halten(false)} onPointerCancel=${halten(false)} onContextMenu=${e => e.preventDefault()}><${Symbol} name="gehen" /> Gehen</button>`;
  return html`<div class=${klassen('pz-gehhilfe', auto && 'leise')}><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span> selbst gehen, mit der Maus ziehen zum Umsehen</div>`;
}
