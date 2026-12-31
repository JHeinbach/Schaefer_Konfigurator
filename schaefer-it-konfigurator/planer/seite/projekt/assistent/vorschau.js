/* =====================================================================
   Vorschau: der gewählte Vorschlag groß in 3D oder als Grundriss, dazu die vier wichtigsten Zahlen
   ---------------------------------------------------------------------
   <Vorschau vorschlag blick="3d|plan" onBlick rechnet hinweis zahlen=${true} />
   Die 3D-Fläche ist die eine aus szene/motor.js. War sie vorher in einem Modul zu sehen, kommt sie beim Schließen mit altem Bild und Blick dorthin zurück.
   ===================================================================== */
import { html, klassen, Knopf, Leer, Lader, Marke, Symbol, useEffect, useMemo, useRef, useState, useVerzoegert, Wahl } from '../../ui.js';
import { kwText, mehrzahl, zahl } from '../../format.js';
import { gesamt } from '../../../kern/autoplan.js';
import { planSvg } from '../../plan/planbild.js';
import { holeMotor } from '../../szene/motor.js';

const BLICK = [0.62, 0.62, 1];
const PLAN = { breite: 420, hoehe: 224 };
const PLAN_RAND = 900;       // mm um den Raum, für Wände und Türen
const EBENEN = { masse: false, namen: false, raster: false };

/** Platz für die Zahlen unten im Bild: der Kasten reicht unter den Boden, so rückt der Raum nach oben */
const rahmen = r => ({ x0: -r.breite / 2000, x1: r.breite / 2000, y0: -0.0002 * Math.max(r.breite, r.tiefe), y1: r.hoehe / 1000, z0: -r.tiefe / 2000, z1: r.tiefe / 2000 });
const einpassen = (raum, o) => holeMotor().api.einpassen(rahmen(raum), { richtung: BLICK, luft: 1.04, ...o });
/** Von dort schaut der Betrachter gerade */
const blickrichtung = () => {
  const { camera, lenkung } = holeMotor().api;
  return camera.position.clone().sub(lenkung.target).toArray();
};
/** Immer dieselbe Kennung: der Motor behält dann den Blick, wenn sich der Vorschlag ändert */
const raeume = new WeakMap();
const vorschauRaum = v => {
  if (!raeume.has(v)) raeume.set(v, { ...v.raum, id: 'vorschau' });
  return raeume.get(v);
};

/** Zeichenfläche ausleihen → zurückgeben() stellt Modell, Blick und Zusatzbilder der Module wieder her */
function leihen(el) {
  const motor = holeMotor();
  const { api } = motor;
  const vorher = api.canvas.parentNode;
  const { projekt, raum, ansicht } = api.aktuell;
  const kamera = { von: api.camera.position.toArray(), nach: api.lenkung.target.toArray() };
  const zusatz = api.scene.children.find(x => x.name === 'Zusatz');
  if (zusatz) zusatz.visible = false;
  const ab = motor.einhaengen(el);
  return () => {
    ab();
    if (zusatz) zusatz.visible = true;
    if (!vorher?.isConnected) return;
    vorher.prepend(api.canvas);
    const r = vorher.getBoundingClientRect();
    motor.groesse(r.width, r.height);
    if (projekt && raum) {
      api.raumZeigen(projekt, raum, JSON.parse(ansicht || '{}'));
      api.kamera({ ...kamera, dauer: 0 });
    }
  };
}

function Raum3d({ vorschlag: neuester }) {
  const el = useRef();
  const mass = useRef('');
  // Zahlen und Skizze folgen jeder Bewegung, das 3D-Bild erst, wenn die Hand kurz ruht
  const vorschlag = useVerzoegert(neuester, 130);
  const raum = vorschauRaum(vorschlag);
  useEffect(() => leihen(el.current), []);
  // Wird die Bühne breiter oder schmaler, rückt der Raum wieder ins Bild
  const stand = useRef();
  stand.current = raum;
  useEffect(() => {
    let uhr = 0;
    let erst = true;
    const o = new ResizeObserver(() => {
      if (erst) {
        erst = false;
        return;
      }
      clearTimeout(uhr);
      uhr = setTimeout(() => einpassen(stand.current, { richtung: blickrichtung(), dauer: 0.35 }), 80);
    });
    o.observe(el.current);
    return () => {
      clearTimeout(uhr);
      o.disconnect();
    };
  }, []);
  useEffect(() => {
    const { api } = holeMotor();
    api.raumZeigen(vorschlag.projekt, raum, {});
    const neu = `${raum.breite}|${raum.tiefe}|${raum.hoehe}`;
    if (neu === mass.current) return;
    einpassen(raum, { richtung: mass.current ? blickrichtung() : BLICK, dauer: mass.current ? 0.5 : 0 });
    mass.current = neu;
  }, [raum]);
  return html`<div class="ap-3d" ref=${el} />`;
}

function Grundriss({ vorschlag }) {
  const { breite, tiefe } = vorschlag.raum;
  const massstab = Math.max((breite + PLAN_RAND) / PLAN.breite, (tiefe + PLAN_RAND) / PLAN.hoehe);
  const bild = useMemo(() => `data:image/svg+xml,${encodeURIComponent(planSvg(vorschlag.projekt, vorschlag.raum, { ...PLAN, massstab, schriftfeld: false, legende: false, ebenen: EBENEN }))}`, [vorschlag]);
  return html`<div class="ap-plan"><img src=${bild} alt="Grundriss" /></div>`;
}

const Zahl = ({ name, wert, text }) => html`<div><dt>${name}</dt><dd>${wert}</dd>${text && html`<small>${text}</small>`}</div>`;

export function Vorschau({ vorschlag, blick, onBlick, rechnet, hinweis, fehler, zahlen = true }) {
  const z = vorschlag && gesamt(vorschlag);
  // Kurze Rechnungen nicht anzeigen, sonst blinkt es bei jedem Ziehen
  const [lang, setzeLang] = useState(false);
  useEffect(() => {
    if (!rechnet) {
      setzeLang(false);
      return undefined;
    }
    const uhr = setTimeout(() => setzeLang(true), 350);
    return () => clearTimeout(uhr);
  }, [rechnet]);
  const viele = vorschlag?.raeume > 1;
  return html`<div class="ap-buehne" aria-busy=${String(Boolean(rechnet))}>
    ${!vorschlag ? html`<div class="ap-mitte">${rechnet ? html`<${Lader} text="Plant den Raum" />` : html`<${Leer} symbol="raum" titel="Das passt noch nicht" text=${fehler || hinweis} />`}</div>`
      : html`<${Raum3d} vorschlag=${vorschlag} />${blick === 'plan' && html`<${Grundriss} vorschlag=${vorschlag} />`}`}
    ${vorschlag && html`<div class="werkzeug ap-blick"><${Wahl} wert=${blick} tipp="Ansicht" onWert=${onBlick} optionen=${[{ wert: '3d', symbol: 'wuerfel', name: '3D' }, { wert: 'plan', symbol: 'grundriss', name: 'Plan' }]} />
        ${blick === '3d' && html`<span class="trenner" /><${Knopf} art="still" symbol="einpassen" tipp="Alles zeigen" onKlick=${() => einpassen(vorschlag.raum)} />`}</div>`}
    ${vorschlag && html`<div class="ap-stand" role="status">${lang ? html`<${Marke}><i class="ap-punkt" />Plant</${Marke}>` : html`<${Marke} art="ok" symbol="haken" tipp="Prüfung und Klimaschätzung ohne Fehler und Warnung">Geprüft</${Marke}>`}</div>`}
    ${vorschlag && hinweis && html`<p class="ap-hinweis"><${Symbol} name="info" />${hinweis}</p>`}
    <div class="ap-unten">
      ${vorschlag && zahlen && html`<dl class=${klassen('ap-zahlen', lang && 'alt')}>
        <${Zahl} name="IT-Last" wert=${kwText(z.kw)} />
        <${Zahl} name="Schränke" wert=${zahl(z.racks)} text=${z.usvRacks ? `davon ${mehrzahl(z.usvRacks, 'USV-Rack', 'USV-Racks')}` : ''} />
        ${z.kuehler ? html`<${Zahl} name="Kühler" wert=${zahl(z.kuehler)} text=${`${kwText(z.kuehlung - z.waerme)} Reserve`} />` : html`<${Zahl} name="Kühlung" wert=${kwText(z.kuehlung)} text="eingebaut" />`}
        <${Zahl} name=${viele ? 'Räume' : 'Raum'} wert=${viele ? zahl(vorschlag.raeume) : `${zahl(z.flaeche, 1)} m²`} text=${`${viele ? 'je ' : ''}${zahl(vorschlag.raum.breite / 1000, 1)} × ${zahl(vorschlag.raum.tiefe / 1000, 1)} m`} />
      </dl>`}
    </div></div>`;
}
