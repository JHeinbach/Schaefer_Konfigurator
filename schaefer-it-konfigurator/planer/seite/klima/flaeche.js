/* =====================================================================
   Mitte des Moduls Klima: Temperatur und Luft im Raum (3D) oder im Grundriss
   ---------------------------------------------------------------------
   1. Raumbild (3D: Schnitte zum Ziehen, Racktüren, Teilchen, Schilder)   2. Planbild (Grundriss in einer Höhe)
   3. Leisten: Werkzeuge, Farbleiste, Rechenstand, Zeitleiste beim Ausfall   4. Flaeche
   Welche Rechnung läuft und welches Bild zu sehen ist, entscheidet simulation.js.
   ===================================================================== */
import { wertBei } from '../../kern/luft/feld.js';
import { zahl } from '../format.js';
import { Balken, dateiName, herunterladen, html, klassen, Knopf, Leer, reglerFuellung, Symbol, useCallback, useEffect, useGroesse, useLayoutEffect, useMemo, useRef, useState, useTasten, Wahl, ziehen } from '../ui.js';
import { aktion, istGewaehlt, melden, setzen, useZ, waehlen } from '../zustand.js';
import { Szene } from '../szene/szene.js';
import { klimaBild } from './bild.js';
import { klimaBild3d } from './bild3d.js';
import { css, cssVerlauf } from './farben.js';
import { k, kSetzen, sauber, tJetzt, tSetzen, useLage, useT } from './lage.js';
import { abbrechen } from './rechner.js';
import { useBild, useSimulation } from './simulation.js';
import { waermeplan } from './waermeplan.js';

const TECHNIK = 0.22;       // Deckkraft der Technik im 3D-Bild
const ACHSEN = { x: 'Schnitt quer', y: 'Schnitt waagerecht', z: 'Schnitt längs' };
const RICHTUNG = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const useDunkel = () => useZ(s => (s.ansicht.allgemein?.thema || 'auto') && document.documentElement.dataset.thema === 'dunkel');
const uhr = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Text am Mauszeiger */
function wertText(w, bild) {
  if (bild.skala.art === 'd') return `${bild.skala.text(w.unterschied)}, jetzt ${zahl(w.T, 1)} °C`;
  return `${zahl(w.T, 1)} °C, ${zahl(w.tempo, 2)} m/s`;
}
function Zeigetipp({ tipp }) {
  return tipp && html`<div class="klima-tipp" style=${`left:${tipp.x}px;top:${tipp.y}px`}>${tipp.text}</div>`;
}

/* ---------- 1. Raumbild ---------- */
function Raumbild({ l, bild, werkzeug }) {
  const { raum, ansicht, setze, a } = l;
  const [api, setzeApi] = useState(null);
  const [tipp, setzeTipp] = useState(null);
  const b3 = useRef();
  const rahmen = useRef();
  const dunkel = useDunkel();
  useZ(s => s.auswahl);
  const boden = raum.doppelboden / 1000;
  const einhausung = a.fall.einhausung ?? raum.w.einhausung;
  const sicht = useMemo(() => ({ trasse: 'ohne', einhausung: einhausung === 'kalt' ? 'kalt' : 'ohne' }), [einhausung]);

  const bereit = useCallback(neu => {
    const b = klimaBild3d(neu);
    b3.current = b;
    const blass = () => neu.deckkraft(TECHNIK);
    const ab = neu.beiNeuemModell(blass);
    const hintergrund = neu.scene.background;
    blass();
    setzeApi(neu);
    return () => {
      ab();
      b.weg();
      b3.current = null;
      neu.scene.background = hintergrund;
      neu.deckkraft(1);
    };
  }, []);
  useEffect(() => {
    if (!api) return;
    api.scene.background = new api.THREE.Color(dunkel ? '#1A2026' : '#EEF1F3');
    api.neuZeichnen();
  }, [api, dunkel]);
  useEffect(() => {
    if (!api) return;
    if (bild) b3.current.zeigen({ ...bild, boden });
    else b3.current.leeren();
  }, [api, bild, boden]);
  useEffect(() => {
    b3.current?.einstellen({ schnitte: ansicht.schnitte, teilchen: ansicht.teilchen, linien: ansicht.linien, tueren: ansicht.tueren, wolke: ansicht.wolke || null });
  }, [api, ansicht.schnitte, ansicht.teilchen, ansicht.linien, ansicht.tueren, ansicht.wolke]);

  // Schilder und Griffe folgen der Kamera, ohne die Oberfläche neu zu zeichnen
  const orte = useRef({});
  const legen = useCallback(() => {
    const b = b3.current;
    const el = rahmen.current;
    if (!api || !b || !el) return;
    const { racks = new Map(), boden: h0 = 0 } = orte.current;
    const { offsetWidth: B, offsetHeight: H } = el;
    api.camera.updateMatrixWorld();
    const belegt = [];
    for (const s of el.querySelectorAll('.klima-schild')) {
      const q = racks.get(s.dataset.id);
      const p = q && b.imBild(q.x, h0 + q.h + 0.1, q.z);
      const [w, h] = [s.offsetWidth, s.offsetHeight];
      const x = p ? p[0] - w / 2 : 0;
      const y = p ? p[1] - h : 0;
      const frei = p && x > 0 && x + w < B && y > 0 && y + h < H && !belegt.some(k => x < k[0] + k[2] + 3 && x + w + 3 > k[0] && y < k[1] + k[3] + 2 && y + h + 2 > k[1]);
      s.style.visibility = frei ? 'visible' : 'hidden';
      if (!frei) continue;
      belegt.push([x, y, w, h]);
      s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    const griffe = new Map(b.griffe().map(g => [g.achse, g]));
    for (const g of el.querySelectorAll('.klima-griff')) {
      const q = griffe.get(g.dataset.achse);
      g.style.visibility = q ? 'visible' : 'hidden';
      if (q) g.style.transform = `translate(${klemme(q.lage[0], 18, B - 18).toFixed(1)}px,${klemme(q.lage[1], 66, H - 18).toFixed(1)}px)`;
    }
  }, [api]);
  const racks = useMemo(() => new Map((bild?.aufgabe || a).racks.map(q => [q.id, q])), [bild, a]);
  orte.current = { racks, boden };
  useLayoutEffect(() => {
    if (!api) return undefined;
    const spaeter = () => requestAnimationFrame(legen);
    api.lenkung.addEventListener('change', legen);
    const o = new ResizeObserver(spaeter);
    o.observe(rahmen.current);
    return () => {
      api.lenkung.removeEventListener('change', legen);
      o.disconnect();
    };
  }, [api]);
  useEffect(() => {
    const n = requestAnimationFrame(legen);
    return () => cancelAnimationFrame(n);
  });

  // Schrank aus der Rangliste von vorn zeigen
  useEffect(() => {
    if (!api) return undefined;
    const hin = id => {
      const q = orte.current.racks.get(id);
      if (!q) return;
      const [dx, dz] = RICHTUNG[q.r];
      const r = Math.max(q.b, q.t) / 2 + 0.4;
      setzeTipp(null);
      // Steil von oben, damit die Gegenreihe die Tür nicht verdeckt
      api.einpassen({ x0: q.x - r, x1: q.x + r, y0: boden, y1: boden + q.h, z0: q.z - r, z1: q.z + r }, { richtung: [dx + 0.45 * dz, 1.15, dz - 0.45 * dx], luft: 1.2 });
    };
    k.hinfliegen = hin;
    werkzeug.current = { api, einpassen: () => api.einpassen(), oben: () => api.einpassen(null, { richtung: [0, 1, 0.02] }) };
    return () => {
      if (k.hinfliegen === hin) k.hinfliegen = null;
      werkzeug.current = null;
    };
  }, [api, boden]);

  const zeigen = e => {
    if (!api || !bild || e.buttons || e.target !== api.canvas) {
      if (tipp) setzeTipp(null);
      return;
    }
    const w = b3.current.wertUnter(e);
    const r = rahmen.current.getBoundingClientRect();
    setzeTipp(w && { x: e.clientX - r.left, y: e.clientY - r.top, text: wertText(w, bild) });
  };
  const greifen = (e, achse) => {
    const g = b3.current.griffe().find(q => q.achse === achse);
    if (!g) return;
    e.preventDefault();
    const start = ansicht.schnitte[achse];
    const [mx, my] = g.jeMeter;
    const l2 = mx * mx + my * my;
    if (l2 < 1) return;
    let neu = start;
    ziehen(e, {
      schwelle: 1,
      bewegt(dx, dy) {
        neu = klemme(start + (dx * mx + dy * my) / l2 / g.laenge, 0.01, 0.99);
        b3.current?.einstellen({ schnitte: { ...ansicht.schnitte, [achse]: neu } });
        legen();
      },
      ende: () => setze({ schnitte: { ...ansicht.schnitte, [achse]: neu } }),
    });
  };
  const schieben = (e, achse) => {
    const r = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!r) return;
    e.preventDefault();
    e.stopPropagation();
    setze({ schnitte: { ...ansicht.schnitte, [achse]: klemme(ansicht.schnitte[achse] + r * (e.shiftKey ? 0.1 : 0.02), 0.01, 0.99) } });
  };
  const liste = useMemo(() => [...(bild?.racks || [])].filter(q => racks.has(q.id)).sort((p, q) => q.max - p.max), [bild, racks]);
  const gewaehlt = q => istGewaehlt('platz', q.id) || istGewaehlt('objekt', q.id);
  return html`<div class="klima-raum" ref=${rahmen} onPointerMove=${zeigen} onPointerLeave=${() => setzeTipp(null)}>
    <${Szene} raum=${raum} ansicht=${sicht} onBereit=${bereit} />
    ${ansicht.schilder && bild && html`<div class="klima-schilder" aria-hidden="true">${[...liste.filter(gewaehlt), ...liste.filter(q => !gewaehlt(q))].map(q => html`<div key=${q.id} class=${klassen('klima-schild', gewaehlt(q) && 'an')} data-id=${q.id}><i style=${`background:${css(bild.skalaT.farbe(q.max))}`} />${racks.get(q.id).name}<b class="zahl">${zahl(q.max, 1)}°</b></div>`)}</div>`}
    ${bild && Object.entries(ACHSEN).map(([achse, name]) => ansicht.schnitte[achse] !== null && html`<button type="button" key=${achse} class="klima-griff" data-achse=${achse} role="slider" aria-label=${`${name} verschieben`} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(100 * ansicht.schnitte[achse])} data-tipp="Ziehen" data-tipp-lage="oben" onPointerDown=${e => greifen(e, achse)} onKeyDown=${e => schieben(e, achse)}><${Symbol} name=${{ x: 'schnittX', y: 'schnittY', z: 'schnittZ' }[achse]} /></button>`)}
    <${Zeigetipp} tipp=${tipp} />
  </div>`;
}

/* ---------- 2. Planbild ---------- */
function Planbild({ l, bild, werkzeug }) {
  const { ansicht, a } = l;
  const [ref, { b, h }] = useGroesse();
  const flaeche = useRef();
  const plan = useRef();
  const [tipp, setzeTipp] = useState(null);
  const dunkel = useDunkel();
  const auswahl = useZ(s => s.auswahl);
  const gewaehlt = a.racks.find(q => auswahl.some(e => e.id === q.id))?.id || null;
  const hoehe = ansicht.hoehe * a.raum.h;
  useEffect(() => {
    if (!bild || !b || !h) return undefined;
    const n = requestAnimationFrame(() => {
      const c = flaeche.current;
      if (!c) return;
      const f = Math.min(2, devicePixelRatio || 1);
      if (c.width !== Math.round(b * f) || c.height !== Math.round(h * f)) Object.assign(c, { width: Math.round(b * f), height: Math.round(h * f) });
      const ctx = c.getContext('2d');
      ctx.setTransform(f, 0, 0, f, 0, 0);
      plan.current = waermeplan(ctx, { ...bild, auswertung: { racks: bild.racks }, hoehe, breite: b, hoehePx: h, dunkel, gewaehlt, rand: b / h < (a.raum.x1 - a.raum.x0) / (a.raum.z1 - a.raum.z0) ? 28 : 104 });
    });
    return () => cancelAnimationFrame(n);
  }, [bild, b, h, hoehe, dunkel, gewaehlt]);
  useEffect(() => {
    werkzeug.current = null;
  }, []);
  const lage = e => {
    const r = flaeche.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const zeigen = e => {
    if (!plan.current || !bild) return;
    const [px, py] = lage(e);
    const [x, z] = plan.current.zuRaum(px, py);
    const { raum } = a;
    if (x < raum.x0 || x > raum.x1 || z < raum.z0 || z > raum.z1 || plan.current.rackBei(px, py)) {
      setzeTipp(null);
      return;
    }
    const r = bild.raster;
    const w = { T: wertBei(r, r.T, x, hoehe, z), tempo: wertBei(r, r.tempo, x, hoehe, z), unterschied: bild.vergleich ? wertBei(r, bild.vergleich, x, hoehe, z) : null };
    setzeTipp({ x: px, y: py, text: wertText(w, bild) });
  };
  const klick = e => {
    const q = plan.current?.rackBei(...lage(e));
    waehlen(q && { art: q.reihe === null ? 'objekt' : 'platz', id: q.id }, { dazu: e.shiftKey });
  };
  return html`<div class="klima-plan" ref=${ref}>
    ${bild && html`<canvas ref=${flaeche} role="img" aria-label=${`Grundriss mit Temperatur in ${zahl(hoehe, 2)} m Höhe`} onPointerMove=${zeigen} onPointerLeave=${() => setzeTipp(null)} onClick=${klick} />`}
    <${Zeigetipp} tipp=${tipp} />
  </div>`;
}

/* ---------- 3. Leisten ---------- */
const STANDARD = { x: 0.5, y: 0.55, z: 0.5 };
function Werkzeuge({ l, bild }) {
  const { ansicht, setze, raum } = l;
  const schnitt = achse => ({ an: ansicht.schnitte[achse] !== null, onKlick: () => setze({ schnitte: { ...ansicht.schnitte, [achse]: ansicht.schnitte[achse] === null ? STANDARD[achse] : null } }) });
  const schalter = name => ({ an: Boolean(ansicht[name]), onKlick: () => setze({ [name]: !ansicht[name] }) });
  const knopf = (symbol, tipp, werte) => html`<${Knopf} art="still" symbol=${symbol} tipp=${tipp} tippLage="unten" ...${werte} />`;
  return html`<div class="klima-oben">
    <div class="werkzeug"><${Wahl} tipp="Einfärben nach" wert=${ansicht.feld} onWert=${feld => setze({ feld })} optionen=${[{ wert: 'T', name: 'Temperatur' }, { wert: 'v', name: 'Luftgeschwindigkeit' }]} /></div>
    ${ansicht.darstellung === 'raum' ? html`<div class="werkzeug" role="toolbar" aria-label="Darstellung">
      ${knopf('schnittY', 'Schnitt waagerecht', schnitt('y'))}${knopf('schnittZ', 'Schnitt längs', schnitt('z'))}${knopf('schnittX', 'Schnitt quer', schnitt('x'))}<span class="trenner" />
      ${knopf('rackfront', 'Eintritt an den Schranktüren', schalter('tueren'))}${knopf('teilchen', 'Luft in Bewegung', schalter('teilchen'))}${knopf('bahnen', 'Strömungsbahnen', schalter('linien'))}
      ${knopf('wolke', 'Warme Luft als Wolke', { an: ansicht.wolke > 0, onKlick: () => setze({ wolke: ansicht.wolke ? 0 : 30 }) })}${knopf('schilder', 'Schilder', schalter('schilder'))}
    </div>${ansicht.wolke > 0 && html`<label class="werkzeug klima-regler"><span>Luft ab</span><input class="regler" style=${reglerFuellung(ansicht.wolke, 20, 45)} type="range" min="20" max="45" step="1" value=${ansicht.wolke} aria-label="Warme Luft zeigen ab" onInput=${e => setze({ wolke: Number(e.currentTarget.value) })} /><b class="zahl">${ansicht.wolke} °C</b></label>`}`
    : html`<label class="werkzeug klima-regler"><span>Höhe</span><input class="regler" style=${reglerFuellung(ansicht.hoehe, 0.02, 0.98)} type="range" min="0.02" max="0.98" step="0.01" value=${ansicht.hoehe} aria-label="Höhe des Schnitts" onInput=${e => setze({ hoehe: Number(e.currentTarget.value) })} /><b class="zahl">${zahl(ansicht.hoehe * raum.hoehe / 1000, 2)} m</b></label>`}
    ${bild?.vergleich && html`<span class="werkzeug klima-vergleich"><${Symbol} name="vergleich" />Unterschied zu: ${vergleichName(l)}</span>`}
  </div>`;
}
/** Für gespeicherte Bilder: welcher Lastfall zu sehen ist. Leer, wenn alles wie geplant ist */
function lastfallName({ raum, fall, geaendert }) {
  if (!geaendert) return '';
  const jetzt = JSON.stringify(sauber(fall));
  const f = raum.klima?.faelle.find(q => JSON.stringify(sauber(q.fall)) === jetzt);
  return f ? `Lastfall „${f.name}“` : 'Lastfall weicht von der Planung ab';
}
const vergleichName = ({ raum, ansicht }) => {
  const id = ansicht.mitVergleich[raum.id];
  return id === 'planung' ? 'Wie geplant' : raum.klima?.faelle.find(f => f.id === id)?.name || '';
};

function Farbleiste({ s }) {
  const lage = w => 100 * (w - s.von) / (s.bis - s.von);
  // Marken, die sich überdecken würden, zusammenrücken: die mit Bedeutung bleibt
  const marken = s.marken.filter((m, i, l) => m.grenze || !l.some((q, n) => n !== i && q.grenze && Math.abs(lage(q.wert) - lage(m.wert)) < 9));
  return html`<div class="werkzeug klima-farben" role="img" aria-label=${`Farben von ${s.text(s.von)} bis ${s.text(s.bis)}`}><b>${s.einheit}</b><div class="klima-farbbalken" style=${`background:${cssVerlauf(s)}`}>${marken.map(m => html`<span key=${m.wert} class=${m.grenze ? 'grenze' : ''} style=${`bottom:${lage(m.wert)}%`}>${m.text}${m.grenze && html`<small>${m.grenze}</small>`}</span>`)}</div></div>`;
}

function Rechenstand({ l, sim, bild }) {
  const x = l.k.auftrag;
  if (l.k.ausfall) return null;
  if (!sim.geht) return l.a.racks.length > 0 && html`<div class="klima-stand warnung" role="status"><${Symbol} name="warnung" /><span>${l.a.kuehler.length + l.a.umluft.length || l.a.racks.some(q => q.rueck) ? 'Die Kühlung reicht nicht. Deshalb stellt sich keine feste Temperatur ein.' : 'Ohne Kühler gibt es nichts zu simulieren.'}</span></div>`;
  if (!x || x.schluessel !== l.nr) return html`<div class="klima-stand" role="status"><span class="dreher" /><span>Rechnet</span></div>`;
  if (x.status === 'fertig') return null;
  if (x.status === 'laeuft') return html`<div class="klima-stand" role="status"><span class="dreher" /><span>${x.stand ? 'Vorschau, genaue Rechnung läuft' : 'Simulation läuft'}</span><${Balken} name="Fortschritt" wert=${x.anteil} /><${Knopf} art="still" klein symbol="stopp" tipp="Anhalten" tippLage="oben" onKlick=${() => abbrechen(x)} /></div>`;
  return html`<div class=${klassen('klima-stand', x.status === 'fehler' && 'fehler')} role="status"><span>${x.status === 'fehler' ? x.text || 'Die Rechnung ist abgebrochen.' : bild && !bild.alt ? 'Angehalten, das Bild ist eine Vorschau' : 'Angehalten'}</span><${Knopf} klein onKlick=${sim.weiter}>${x.status === 'fehler' ? 'Noch einmal' : 'Weiter rechnen'}</${Knopf}></div>`;
}

const TEMPO = 30;           // Sekunden Ausfall je Sekunde Ansicht
function Zeitleiste({ l }) {
  const t = useT();
  const v = l.verlaufZeigt ? l.k.verlauf.auftrag : null;
  const bis = v?.bilder.at(-1)?.t || 0;
  const ende = v?.ende?.dauer || 600;
  const spielt = l.k.spielt && bis > 0;
  const stand = useRef({});
  stand.current = { bis, laeuft: v?.status === 'laeuft' };
  useEffect(() => {
    if (!spielt) return undefined;
    let n = 0;
    let vorher = performance.now();
    const weiter = jetzt => {
      n = requestAnimationFrame(weiter);
      if (jetzt - vorher < 80) return;
      const { bis: hoechstens, laeuft } = stand.current;
      const neu = Math.min(hoechstens, tJetzt() + (jetzt - vorher) / 1000 * TEMPO);
      vorher = jetzt;
      tSetzen(neu);
      if (neu >= hoechstens && !laeuft) kSetzen({ spielt: false });
    };
    n = requestAnimationFrame(weiter);
    return () => cancelAnimationFrame(n);
  }, [spielt]);
  if (!l.k.ausfall) return null;
  return html`<div class="klima-zeit"><${Knopf} art="still" symbol=${spielt ? 'pause' : 'spielen'} tipp=${spielt ? 'Pause' : 'Abspielen'} tippLage="oben" aus=${!bis} onKlick=${() => abspielen(l)} />
    <div class="klima-spur"><i style=${`width:${100 * bis / ende}%`} /><input class="regler" style=${reglerFuellung(t, 0, ende)} type="range" min="0" max=${ende} step="1" value=${t} disabled=${!bis} aria-label="Zeit seit dem Ausfall" aria-valuetext=${uhr(t)} onInput=${e => { kSetzen({ spielt: false }); tSetzen(Math.min(bis, Number(e.currentTarget.value))); }} /></div>
    <b class="zahl">${uhr(t)}</b><span class="leise">${v?.status === 'laeuft' ? `gerechnet bis ${uhr(bis)}` : `von ${uhr(ende)} min`}</span></div>`;
}
function abspielen(l) {
  const v = l.k.verlauf?.auftrag;
  const bis = v?.bilder.at(-1)?.t || 0;
  if (!l.k.spielt && tJetzt() >= bis && v?.status !== 'laeuft') tSetzen(0);
  kSetzen({ spielt: !l.k.spielt });
}

/* ---------- 4. Zusammen ---------- */
function Ansicht({ l }) {
  const { ansicht, setze, raum, projekt, a } = l;
  const sim = useSimulation(l);
  const bild = useBild(l, sim.geht);
  const werkzeug = useRef(null);
  const [speichert, setzeSpeichert] = useState(false);
  const imRaum = ansicht.darstellung === 'raum';
  const wechseln = () => setze({ darstellung: imRaum ? 'plan' : 'raum' });
  const sichern = async () => {
    if (!bild || speichert) return;
    setzeSpeichert(true);
    try {
      const hoehe = ansicht.hoehe * a.raum.h;
      const was = bild.art === 'verlauf' ? `Ausfall nach ${uhr(tJetzt())} min` : imRaum ? '' : `Schnitt in ${zahl(hoehe, 2)} m Höhe`;
      const blob = await klimaBild({ bild: { ...bild, auswertung: { racks: bild.racks } }, art: imRaum ? 'raum' : 'plan', api: werkzeug.current?.api, hoehe, titel: raum.name, text: [projekt.name, lastfallName(l), bild.vergleich && `Unterschied zu: ${vergleichName(l)}`, was].filter(Boolean).join(', ') });
      herunterladen(blob, `${dateiName(`${projekt.name} ${raum.name} Klima`)}.png`, 'image/png');
    } catch (e) {
      melden(`Das Bild ließ sich nicht speichern: ${e.message}`, { art: 'fehler' });
    } finally {
      setzeSpeichert(false);
    }
  };
  const tasten = useRef();
  tasten.current = { wechseln, sichern };
  useEffect(() => {
    const ab = [
      { id: 'klima-ansicht', titel: 'Zwischen 3D und Grundriss wechseln', symbol: 'wuerfel', taste: 'tab', tun: () => tasten.current.wechseln() },
      { id: 'klima-einpassen', titel: 'Ganzen Raum zeigen', symbol: 'einpassen', taste: '0', tun: () => werkzeug.current?.einpassen() },
      { id: 'klima-bild', titel: 'Klimabild speichern', symbol: 'kamera', worte: 'Foto PNG herunterladen', tun: () => tasten.current.sichern() },
      { id: 'klima-spielen', titel: 'Ausfall abspielen oder anhalten', symbol: 'spielen', taste: ' ', wenn: () => Boolean(k.ausfall), tun: () => abspielen({ k }) },
    ].map(q => aktion({ gruppe: 'Klima', ...q }));
    return () => ab.forEach(f => f());
  }, []);
  useTasten({
    tab: () => {
      const e = document.activeElement;
      if (e && e !== document.body && !e.closest('.klima')) return false;
      wechseln();
      return true;
    },
    0: () => werkzeug.current?.einpassen(),
    ' ': e => {
      if (!k.ausfall || e.target.closest?.('button,input')) return false;
      abspielen(l);
      return true;
    },
  });
  if (!a.racks.length) return html`<${Leer} symbol="klima" titel=${a.kreise.length ? 'Hier gibt es nichts zu simulieren' : 'Noch keine Schränke im Raum'} text=${a.kreise.length ? 'Alle Schränke haben einen eigenen Kühlkreis und geben keine Wärme an den Raum ab.' : 'Stellen Sie zuerst Schränke in den Raum.'}><${Knopf} art="haupt" onKlick=${() => setzen({ modul: 'raum' })}>Zum Raum</${Knopf}></${Leer}>`;
  return html`<div class=${klassen('klima', bild?.alt && 'alt')} data-darstellung=${ansicht.darstellung}>
    ${imRaum ? html`<${Raumbild} key="raum" l=${l} bild=${bild} werkzeug=${werkzeug} />` : html`<${Planbild} key="plan" l=${l} bild=${bild} werkzeug=${werkzeug} />`}
    <${Werkzeuge} l=${l} bild=${bild} />
    <div class="werkzeug klima-blick"><${Wahl} tipp="Ansicht" wert=${ansicht.darstellung} onWert=${darstellung => setze({ darstellung })} optionen=${[{ wert: 'raum', symbol: 'wuerfel', tipp: '3D  Tab' }, { wert: 'plan', symbol: 'grundriss', tipp: 'Grundriss  Tab' }]} /></div>
    <div class="werkzeug klima-rechts-unten">${imRaum && html`<${Knopf} art="still" klein symbol="einpassen" tipp="Ganzen Raum zeigen" taste="0" tippLage="links" onKlick=${() => werkzeug.current?.einpassen()} /><${Knopf} art="still" klein symbol="grundriss" tipp="Von oben" tippLage="links" onKlick=${() => werkzeug.current?.oben()} />`}<${Knopf} art="still" klein symbol="kamera" tipp="Bild speichern" tippLage="links" aus=${!bild} laedt=${speichert} onKlick=${sichern} /></div>
    ${bild && html`<${Farbleiste} s=${bild.skala} />`}
    <div class="klima-unten"><${Rechenstand} l=${l} sim=${sim} bild=${bild} /><${Zeitleiste} l=${l} /></div>
  </div>`;
}
export function Flaeche() {
  const l = useLage();
  if (!l) return html`<${Leer} symbol="klima" titel="Noch kein Raum" text="Legen Sie zuerst einen Raum an."><${Knopf} art="haupt" onKlick=${() => setzen({ modul: 'raum' })}>Zum Raum</${Knopf}></${Leer}>`;
  return html`<${Ansicht} key=${l.raum.id} l=${l} />`;
}
