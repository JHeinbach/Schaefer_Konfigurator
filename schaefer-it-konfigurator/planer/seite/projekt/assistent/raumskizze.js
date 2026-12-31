/* =====================================================================
   Raumskizze: Raum, Türen und Säulen mit der Maus ordnen
   ---------------------------------------------------------------------
   <RaumSkizze angaben vorschau onAendern(patch) />
     angaben     wie in kern/autoplan/angaben.js; breite und tiefe null = die Planung wählt, dann zeigt die Skizze deren Raum
     vorschau    { projekt, raum } des besten Vorschlags: Racks blass im Hintergrund, Türen als Vorschlag, bis jemand sie verschiebt
   Ziehen an der Ecke ändert den Raum, an Säule oder Tür deren Platz. Pfeiltasten verschieben, Entf löscht. Maße in mm ab Raummitte, z nach unten (vorn).
   ===================================================================== */
import { html, klassen, Knopf, useMemo, useRef, useState, ZahlFeld, ziehen } from '../../ui.js';
import { meter } from '../../format.js';
import { GRENZEN } from '../../../kern/modell.js';
import { raumSkizze } from '../../../kern/projekt/skizze.js';

const BILD = { b: 340, h: 236 };        // Bildpunkte
const LUFT = 26;
const KLEINSTER = 1500;
const WAND = ['hinten', 'rechts', 'vorn', 'links'];

const rasten = (v, schritt) => Math.round(v / schritt) * schritt;
const klemmen = (v, min, max) => Math.min(max, Math.max(min, v));

/** Was die Skizze zeigt: feste Maße aus den Angaben, sonst die des Vorschlags */
export function raumStand(angaben, raum) {
  const fest = angaben.breite !== null && angaben.tiefe !== null;
  const tueren = angaben.tueren.length ? angaben.tueren : (raum?.objekte || []).filter(o => o.art === 'tuer').map(({ wand, pos, breite }) => ({ wand, pos, breite }));
  return { fest, breite: fest ? angaben.breite : raum?.breite || 8400, tiefe: fest ? angaben.tiefe : raum?.tiefe || 6000, tueren };
}

/** Angaben für eine neue Raumgröße: Säulen und Türen bleiben im Raum */
export function mitGroesse(angaben, tueren, breite, tiefe) {
  const [b, t] = [klemmen(breite, KLEINSTER, GRENZEN.breite), klemmen(tiefe, KLEINSTER, GRENZEN.tiefe)];
  const innen = (v, mass, raum) => (raum > mass ? klemmen(v, mass / 2 - raum / 2, raum / 2 - mass / 2) : 0);
  return {
    breite: b, tiefe: t,
    saeulen: angaben.saeulen.map(q => ({ ...q, x: innen(q.x, q.breite, b), z: innen(q.z, q.tiefe, t) })),
    tueren: tueren.map(q => ({ ...q, pos: innen(q.pos, q.breite, q.wand % 2 ? t : b) })),
  };
}

/** Nächste Wand und Stelle für eine Tür unter dem Zeiger */
function wandBei(x, z, b, t, breite) {
  const abstand = [Math.abs(z + t / 2), Math.abs(x - b / 2), Math.abs(z - t / 2), Math.abs(x + b / 2)];
  const wand = abstand.indexOf(Math.min(...abstand));
  const halb = (wand % 2 ? t : b) / 2 - breite / 2;
  return { wand, pos: rasten(klemmen(wand % 2 ? z : x, -halb, halb), 50) };
}

/** Tür als Öffnung mit Schwenkbogen nach innen, in der Lage der hinteren Wand gezeichnet */
function Tuer({ t, b, tiefe }) {
  const lage = [`translate(${t.pos} ${-tiefe / 2})`, `translate(${b / 2} ${t.pos}) rotate(90)`, `translate(${t.pos} ${tiefe / 2}) rotate(180)`, `translate(${-b / 2} ${t.pos}) rotate(-90)`][t.wand];
  const h = t.breite / 2;
  return html`<g transform=${lage}>
    <line class="ap-tuer-luecke" x1=${-h} y1="0" x2=${h} y2="0" />
    <path class="ap-tuer-bogen" d=${`M${-h} 0V${t.breite}A${t.breite} ${t.breite} 0 0 0 ${h} 0`} />
    <rect class="ap-greifen" x=${-h - 150} y="-350" width=${t.breite + 300} height=${t.breite * 0.8 + 350} />
  </g>`;
}

export function RaumSkizze({ angaben, vorschau, onAendern }) {
  const svg = useRef();
  const [wahl, setzeWahl] = useState(null);        // { art: 'saeule' | 'tuer', nr }
  const [fahrt, setzeFahrt] = useState(null);      // Maßstab bleibt stehen, solange an der Ecke gezogen wird
  const s = raumStand(angaben, vorschau?.raum);
  const { breite: b, tiefe: t, tueren } = s;
  const { saeulen } = angaben;
  const teile = useMemo(() => (vorschau ? raumSkizze(vorschau.projekt, vorschau.raum).teile.filter(q => 'rkp'.includes(q[0])) : []), [vorschau]);
  const m = fahrt?.m || Math.max(b / (BILD.b - 2 * LUFT), t / (BILD.h - 2 * LUFT));   // mm je Bildpunkt
  const [w, h] = [BILD.b * m, BILD.h * m];

  const fest = patch => onAendern({ breite: b, tiefe: t, tueren, ...patch });
  const ort = e => {
    const r = svg.current.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * w - w / 2, (e.clientY - r.top) / r.height * h - h / 2];
  };
  const inRaum = (q, x, z) => ({ ...q, x: rasten(klemmen(x, -b / 2 + q.breite / 2, b / 2 - q.breite / 2), 50), z: rasten(klemmen(z, -t / 2 + q.tiefe / 2, t / 2 - q.tiefe / 2), 50) });
  const saeuleSetzen = (nr, q) => fest({ saeulen: saeulen.map((x, i) => (i === nr ? q : x)) });
  const tuerSetzen = (nr, q) => fest({ tueren: tueren.map((x, i) => (i === nr ? { ...x, ...q } : x)) });

  const greifen = (e, art, nr) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.focus?.();
    setzeWahl({ art, nr });
    const [x0, z0] = ort(e);
    const q = art === 'saeule' ? saeulen[nr] : tueren[nr];
    ziehen(e, {
      schwelle: 3,
      bewegt: (dx, dy, e2) => {
        const [x, z] = ort(e2);
        if (art === 'saeule') saeuleSetzen(nr, inRaum(q, q.x + x - x0, q.z + z - z0));
        else tuerSetzen(nr, wandBei(x, z, b, t, q.breite));
      },
    });
  };
  const eckeZiehen = e => {
    e.preventDefault();
    e.stopPropagation();
    setzeFahrt({ m });
    ziehen(e, {
      schwelle: 2,
      bewegt: (dx, dy, e2) => {
        const [x, z] = ort(e2);
        onAendern(mitGroesse(angaben, tueren, rasten(2 * Math.max(0, x), 100), rasten(2 * Math.max(0, z), 100)));
      },
      ende: () => setzeFahrt(null),
    });
  };
  const loeschen = () => {
    if (wahl.art === 'saeule') fest({ saeulen: saeulen.filter((_, i) => i !== wahl.nr) });
    else fest({ tueren: tueren.filter((_, i) => i !== wahl.nr) });
    setzeWahl(null);
  };
  const taste = (e, art, nr) => {
    const r = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if ((e.key === 'Delete' || e.key === 'Backspace') && (art === 'saeule' || tueren.length > 1)) {
      e.preventDefault();
      loeschen();
    }
    if (!r) return;
    e.preventDefault();
    const weit = e.shiftKey ? 500 : 50;
    if (art === 'saeule') saeuleSetzen(nr, inRaum(saeulen[nr], saeulen[nr].x + r[0] * weit, saeulen[nr].z + r[1] * weit));
    else {
      const q = tueren[nr];
      const halb = (q.wand % 2 ? t : b) / 2 - q.breite / 2;
      tuerSetzen(nr, { pos: klemmen(q.pos + r[q.wand % 2] * weit, -halb, halb) });
    }
  };
  const saeuleDazu = () => {
    // Nicht genau auf eine vorhandene Säule
    let [x, z] = [0, 0];
    while (saeulen.some(q => Math.abs(q.x - x) < 500 && Math.abs(q.z - z) < 500) && x < b / 2 - 700) x += 1200;
    fest({ saeulen: [...saeulen, inRaum({ breite: 400, tiefe: 400 }, x, z)] });
    setzeWahl({ art: 'saeule', nr: saeulen.length });
  };
  const tuerDazu = () => {
    const frei = [3, 1, 0, 2].find(wand => !tueren.some(q => q.wand === wand)) ?? 0;
    fest({ tueren: [...tueren, { wand: frei, pos: 0, breite: 1010 }] });
    setzeWahl({ art: 'tuer', nr: tueren.length });
  };

  const q = wahl && (wahl.art === 'saeule' ? saeulen[wahl.nr] : tueren[wahl.nr]);
  const istWahl = (art, nr) => wahl?.art === art && wahl.nr === nr;
  return html`<div class="ap-skizze">
    <svg ref=${svg} viewBox=${`${-w / 2} ${-h / 2} ${w} ${h}`} style=${`--ap-m:${m}px`} role="group" aria-label="Raum von oben" onPointerDown=${() => setzeWahl(null)}>
      <rect class="ap-raum" x=${-b / 2} y=${-t / 2} width=${b} height=${t} />
      <g class="ap-geplant">${teile.map(([art, x, z, bb, tt], i) => html`<rect key=${i} class=${art === 'k' ? 'kuehler' : ''} x=${x - bb / 2} y=${z - tt / 2} width=${bb} height=${tt} />`)}</g>
      ${tueren.map((x, i) => html`<g key=${`t${i}`} class=${klassen('ap-tuer', istWahl('tuer', i) && 'an')} tabindex="0" role="button" aria-label=${`Tür ${WAND[x.wand]}`} onPointerDown=${e => greifen(e, 'tuer', i)} onFocus=${() => setzeWahl({ art: 'tuer', nr: i })} onKeyDown=${e => taste(e, 'tuer', i)}><${Tuer} t=${x} b=${b} tiefe=${t} /></g>`)}
      ${saeulen.map((x, i) => html`<g key=${`s${i}`} class=${klassen('ap-saeule', istWahl('saeule', i) && 'an')} tabindex="0" role="button" aria-label=${`Säule ${i + 1}`} onPointerDown=${e => greifen(e, 'saeule', i)} onFocus=${() => setzeWahl({ art: 'saeule', nr: i })} onKeyDown=${e => taste(e, 'saeule', i)}>
        <rect class="ap-greifen" x=${x.x - x.breite / 2 - 8 * m} y=${x.z - x.tiefe / 2 - 8 * m} width=${x.breite + 16 * m} height=${x.tiefe + 16 * m} /><rect class="ap-saeule-form" x=${x.x - x.breite / 2} y=${x.z - x.tiefe / 2} width=${x.breite} height=${x.tiefe} /></g>`)}
      <g class="ap-ecke" onPointerDown=${eckeZiehen}><rect class="ap-greifen" x=${b / 2 - 10 * m} y=${t / 2 - 10 * m} width=${24 * m} height=${24 * m} /><circle cx=${b / 2} cy=${t / 2} r=${5 * m} /></g>
      <text class="ap-mass" x="0" y=${t / 2 + 18 * m} style=${`font-size:${12 * m}px`}>${meter(b)}</text>
      <text class="ap-mass" transform=${`translate(${-b / 2 - 10 * m} 0) rotate(-90)`} style=${`font-size:${12 * m}px`}>${meter(t)}</text>
    </svg>
    <div class="ap-skizze-fuss">
      ${q ? html`<span class="ap-teil"><b>${wahl.art === 'saeule' ? 'Säule' : 'Tür'}</b>
          <${ZahlFeld} breite=${96} einheit="mm" schritt=${10} min=${wahl.art === 'saeule' ? 100 : 700} max=${3000} wert=${q.breite} onWert=${v => (wahl.art === 'saeule' ? saeuleSetzen(wahl.nr, inRaum({ ...q, breite: v }, q.x, q.z)) : tuerSetzen(wahl.nr, { breite: v }))} />
          ${wahl.art === 'saeule' && html`<span class="leise">×</span><${ZahlFeld} breite=${96} einheit="mm" schritt=${10} min=${100} max=${3000} wert=${q.tiefe} onWert=${v => saeuleSetzen(wahl.nr, inRaum({ ...q, tiefe: v }, q.x, q.z))} />`}
          ${(wahl.art === 'saeule' || tueren.length > 1) && html`<${Knopf} art="still" klein symbol="papierkorb" tipp="Entfernen" onKlick=${loeschen} />`}</span>`
        : html`<${Knopf} art="still" klein symbol="saeule" onKlick=${saeuleDazu}>Säule</${Knopf}><${Knopf} art="still" klein symbol="tuer" onKlick=${tuerDazu}>Tür</${Knopf}>`}
    </div></div>`;
}
