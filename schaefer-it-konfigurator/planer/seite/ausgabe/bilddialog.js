/* =====================================================================
   Dialog „Bild“: Blick wählen oder mit der Maus drehen, dann in bis zu 4K sichern
   ---------------------------------------------------------------------
   bildOeffnen(p, raum)   die Vorschau ist die 3D-Szene selbst: gesichert wird genau dieser Ausschnitt
   buehneFuer(el, p, raum, o)  Szene ins Fenster holen → { api, hintergrund(textur), zu() }; zu() stellt Kamera und Hintergrund zurück (auch für film.js)
   Weiß und Studio werden als JPEG gesichert, durchsichtig als PNG.
   ===================================================================== */
import { Dialog, herunterladen, html, Knopf, Lader, Feld, useEffect, useRef, useState, Wahl } from '../ui.js';
import { ansichtSetzen, ansichtVon, dialog, melden } from '../zustand.js';
import { holeMotor } from '../szene/motor.js';
import { blickeFuer, blickStellen, fotoJetzt, HINTERGRUND, merken } from './fotos.js';
import { dateiVon } from './dateien.js';
import { luftholen } from './lauf.js';
import './stil.js';

const FORMEN = { breit: { name: '16:9', f: 16 / 9 }, foto: { name: '4:3', f: 4 / 3 }, quadrat: { name: '1:1', f: 1 } };
const GROESSEN = { hd: { name: 'Full HD', lang: 1920 }, uhd: { name: '4K', lang: 3840 } };
/** Bildpunkte: die lange Seite bestimmt die Größe */
export const punkteVon = (groesse, form) => [GROESSEN[groesse].lang, Math.round(GROESSEN[groesse].lang / FORMEN[form].f)];

export function buehneFuer(el, p, raum, ansicht = {}) {
  const motor = holeMotor();
  const { api } = motor;
  const { scene } = api;
  const zurueck = merken(api);
  const aus = motor.einhaengen(el);
  api.raumZeigen(p, raum, ansicht);
  let vorher = scene.background;
  let eigener = null;
  scene.background = null;
  // Der Motor malt den Hintergrund neu, sobald sich das Farbschema meldet. Diese Wache läuft danach
  const wache = new MutationObserver(() => {
    if (scene.background === eigener) return;
    vorher = scene.background;
    scene.background = eigener;
    api.neuZeichnen();
  });
  wache.observe(document.documentElement, { attributeFilter: ['data-thema'] });
  return {
    api,
    hintergrund(textur) {
      eigener = textur;
      scene.background = textur;
    },
    zu() {
      wache.disconnect();
      scene.background = vorher;
      aus();
      zurueck();
    },
  };
}

function Bild({ p, raum, zu }) {
  const el = useRef();
  const buehne = useRef(null);
  const o = { blick: 'start', form: 'breit', groesse: 'uhd', grund: 'studio', ...ansichtVon('ausgabe').bild };
  const [blick, setzeBlick] = useState(blickeFuer(p, raum).some(b => b.id === o.blick) ? o.blick : 'start');
  const [da, setzeDa] = useState(false);
  const [laedt, setzeLaedt] = useState(false);
  const [, neu] = useState(0);
  const setze = werte => {
    ansichtSetzen('ausgabe', { bild: { ...o, ...werte } });
    neu(n => n + 1);
  };

  useEffect(() => {
    let weg = false;
    let ab = () => {};
    // Erst das Fenster zeigen, dann bauen: große Räume brauchen einen Moment
    luftholen().then(() => luftholen()).then(() => {
      if (weg) return;
      const b = buehneFuer(el.current, p, raum);
      const gedreht = () => setzeBlick('');
      b.api.lenkung.addEventListener('start', gedreht);
      ab = () => {
        b.api.lenkung.removeEventListener('start', gedreht);
        b.zu();
      };
      buehne.current = b;
      setzeDa(true);
    });
    return () => {
      weg = true;
      buehne.current = null;
      ab();
    };
  }, []);
  useEffect(() => {
    if (da && blick) blickStellen(buehne.current.api, p, raum, blick);
  }, [da, blick, o.form]);

  const [breite, hoehe] = punkteVon(o.groesse, o.form);
  const sichern = async () => {
    if (!da || laedt) return;
    setzeLaedt(true);
    await luftholen();
    try {
      const ohne = o.grund === 'ohne';
      const blob = await fotoJetzt(buehne.current.api, { breite, hoehe, hintergrund: o.grund, typ: ohne ? 'image/png' : 'image/jpeg', guete: 0.95 });
      herunterladen(blob, dateiVon(p, raum, blickeFuer(p, raum).find(b => b.id === blick)?.name || 'Bild', ohne ? 'png' : 'jpg'));
    } catch (e) {
      console.error(e);
      melden('Das Bild ließ sich nicht sichern.', { art: 'fehler' });
    } finally { setzeLaedt(false); }
  };
  return html`<${Dialog} titel="Bild" groesse="riesig" klasse="au-dialog" zu=${zu} onSenden=${sichern} fuss=${html`<span class="leise" style="flex:1;align-self:center">${breite} × ${hoehe} Bildpunkte</span><${Knopf} art="still" onKlick=${() => zu(null)}>Schließen</${Knopf}><${Knopf} art="haupt" typ="submit" laedt=${laedt} aus=${!da}>Bild sichern</${Knopf}>`}>
    <div class="au-mappe"><div class="au-wahl">
      <${Feld} name="Blick" hinweis="Oder das Bild mit der Maus drehen"><div class="au-blicke" role="group" aria-label="Blick">${blickeFuer(p, raum).map(b => html`<${Knopf} key=${b.id} klein an=${b.id === blick} onKlick=${() => { setzeBlick(b.id); setze({ blick: b.id }); }}>${b.name}</${Knopf}>`)}</div></${Feld}>
      <${Wahl} name="Hintergrund" wert=${o.grund} optionen=${Object.entries(HINTERGRUND)} onWert=${grund => setze({ grund })} />
      <${Wahl} name="Seiten" wert=${o.form} optionen=${Object.entries(FORMEN).map(([k, f]) => [k, f.name])} onWert=${form => setze({ form })} />
      <${Wahl} name="Größe" wert=${o.groesse} optionen=${Object.entries(GROESSEN).map(([k, g]) => [k, g.name])} onWert=${groesse => setze({ groesse })} />
    </div>
    <div class="au-vorschau au-szene"><div class=${`au-rahmen ${o.grund}`} ref=${el} style=${`--au-form:${FORMEN[o.form].f};aspect-ratio:${FORMEN[o.form].f}`}>${!da && html`<${Lader} text="Raum wird gebaut" />`}</div></div></div></${Dialog}>`;
}
export const bildOeffnen = (p, raum) => dialog(Bild, { p, raum });
