/* =====================================================================
   Vorschau der gewählten Szene: derselbe Aufbau wie im Vollbild, nur kleiner und ohne Ablauf
   Der Raum lässt sich drehen; „Blick übernehmen“ merkt sich diesen Stand für die Szene.
   ===================================================================== */
import { html, klassen, Knopf, useEffect, useMemo, useRef, useState } from '../ui.js';
import { menue, tun } from '../zustand.js';
import { schrankVon } from '../../kern/modell.js';
import { planSvg } from '../plan/planbild.js';
import { holeMotor } from '../szene/motor.js';
import { baueBlicke } from './blicke.js';
import { baueFahrt } from './fahrt.js';
import { starten, useLaeuft } from './stand.js';
import { FESTER_BLICK } from './szenenliste.js';
import { Zahlwerk } from './zahlwerk.js';

export function Vorschau({ projekt, raum, szene: s }) {
  const el = useRef();
  const buehne = useRef(null);
  const laeuft = useLaeuft();
  const [gedreht, setzeGedreht] = useState(false);
  // Texte und Reihenfolge gehören nicht zum Modell: sonst baut jede Eingabe den Raum neu
  const flach = useMemo(() => ({ ...raum, zeigen: null }), [raum.reihen, raum.objekte, raum.w, raum.klima, raum.breite, raum.tiefe, raum.hoehe, raum.doppelboden]);

  useEffect(() => {
    if (laeuft) return undefined;
    const motor = holeMotor();
    const { api } = motor;
    const aus = motor.einhaengen(el.current);
    const fahrt = baueFahrt(api);
    const ab = api.jedesBild(dt => fahrt.faehrt() && fahrt.bild(dt));
    const fov = api.camera.fov;
    const start = () => {
      fahrt.halt();
      setzeGedreht(true);
    };
    api.lenkung.addEventListener('start', start);
    buehne.current = { api, fahrt, neu: true };
    return () => {
      api.lenkung.removeEventListener('start', start);
      fahrt.halt();
      ab();
      buehne.current = null;
      api.camera.fov = fov;
      api.camera.updateProjectionMatrix();
      aus();
    };
  }, [laeuft]);

  useEffect(() => {
    const b = buehne.current;
    if (!b || !s) return;
    const blicke = baueBlicke(b.api, projekt, flach);
    const modell = s.geht ? blicke.modell(s.art) : 'raum';
    if (modell === 'schrank') b.api.schrankZeigen(projekt, schrankVon(projekt, s.schrank), { tueren: 'auf' });
    else b.api.raumZeigen(projekt, flach, modell === 'boden' ? { bodenbild: 'auf' } : {});
    const ziel = blicke.fuer(s.geht ? s : { art: 'frei' });
    const wechsel = b.modell !== `${modell}|${s.schrank}`;
    b.modell = `${modell}|${s.schrank}`;
    if (b.neu || wechsel || matchMedia('(prefers-reduced-motion: reduce)').matches) b.fahrt.setzen(ziel);
    else b.fahrt.fahren(ziel, { dauer: 1.4 });
    b.neu = false;
    b.api.neuZeichnen(true);
    setzeGedreht(false);
  }, [laeuft, projekt.schraenke, projekt.geraete, flach, s?.id, s?.geht, s?.schrank, JSON.stringify(s?.kamera)]);

  const plan = useMemo(() => (s?.art === 'grundriss' ? planSvg(projekt, raum, { schriftfeld: false, legende: false, rahmen: false, faerben: 'farbe' }) : ''), [s?.art, flach]);
  const aendern = kamera => tun('zeigen.szene.aendern', { raum: raum.id, szene: s.id, kamera });
  const mehr = e => menue(e, [
    { titel: 'Ab dieser Szene', symbol: 'abspielen', aus: !s || s.aus || !s.geht, tun: () => starten({ ab: s.id }) },
    { titel: 'Mit Vortragsfenster', text: 'Notizen und Uhr auf dem zweiten Bildschirm', symbol: 'notiz', tun: () => starten({ vortrag: true }) },
    { titel: 'Für die Messe', text: 'Läuft von selbst und beginnt immer wieder von vorn', symbol: 'gehen', tun: () => starten({ messe: true }) },
  ], { breite: 320 });
  const zahlen = s?.art === 'zahlen';
  return html`<div class=${klassen('pz-vorschau pz-saal', s?.art === 'gang' && s.geht && 'dunkel')} data-art=${zahlen ? 'zahlen' : undefined} data-plan=${plan ? 'ja' : undefined}>
    <div class="pz-bild" ref=${el} />
    ${plan && html`<div class="pz-plan" dangerouslySetInnerHTML=${{ __html: plan }} />`}
    <div class="pz-schatten" />
    ${s && html`<section class=${klassen('pz-worte', zahlen && 'pz-mitte')} key=${s.id}><h1>${s.titel}</h1>${s.text && html`<p>${s.text}</p>`}${zahlen && html`<${Zahlwerk} zahlen=${s.zahlen} gross />`}</section>
      ${!zahlen && html`<aside class="pz-rechts" key=${`z-${s.id}`}><${Zahlwerk} zahlen=${s.zahlen} /></aside>`}`}
    ${s && !FESTER_BLICK.has(s.art) && (gedreht || s.kamera) && html`<div class="werkzeug pz-blick">
      ${gedreht && html`<${Knopf} art="still" symbol="kamera" onKlick=${() => aendern(buehne.current.fahrt.stand())}>Blick übernehmen</${Knopf}>`}
      ${s.kamera && !gedreht && html`<${Knopf} art="still" symbol="rueck" onKlick=${() => aendern(null)}>Üblicher Blick</${Knopf}>`}</div>`}
    <div class="pz-start"><${Knopf} art="haupt" gross symbol="abspielen" onKlick=${() => starten()}>Präsentation starten</${Knopf}><${Knopf} gross symbol="mehr" tipp="Weitere Arten zu starten" tippLage="links" onKlick=${mehr} /></div>
  </div>`;
}
