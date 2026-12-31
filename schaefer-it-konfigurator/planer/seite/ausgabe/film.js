/* =====================================================================
   Dialog „Film“: Kamerafahrt ansehen und in Full HD aufnehmen
   ---------------------------------------------------------------------
   filmOeffnen(p, raum)   Rundflug oder Rundgang (Drehbuch: kern/ausgabe/film.js). Die Vorschau läuft, die Aufnahme beginnt von vorn
   aufnehmen(canvas, …)   MediaRecorder: MP4, wo der Browser es kann, sonst WebM
   Die Kamera folgt der Uhr: Auf einem langsamen Rechner hat der Film weniger Bilder je Sekunde, läuft aber gleich schnell.
   ===================================================================== */
import { Balken, Dialog, herunterladen, html, Knopf, Lader, useEffect, useRef, useState, Wahl } from '../ui.js';
import { ansichtSetzen, ansichtVon, dialog, melden } from '../zustand.js';
import { gehfilm, rundflug } from '../../kern/ausgabe/film.js';
import { buehneFuer } from './bilddialog.js';
import { naheBauen, stellen } from './fotos.js';
import { dateiVon } from './dateien.js';
import { luftholen } from './lauf.js';
import './stil.js';

const FORMEN = { breit: { name: '16:9', b: 1920, h: 1080 }, quadrat: { name: '1:1', b: 1080, h: 1080 }, hoch: { name: '9:16', b: 1080, h: 1920 } };
const ARTEN = [['video/mp4;codecs=avc1.640033', 'mp4'], ['video/mp4;codecs=avc1.640028', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm', 'webm']];
export const filmArt = () => (typeof MediaRecorder === 'undefined' ? null : ARTEN.find(([typ]) => MediaRecorder.isTypeSupported(typ)) || null);

/** Heller Verlauf als Hintergrund: ein Film kann nicht durchsichtig sein */
function grund(THREE) {
  const c = Object.assign(document.createElement('canvas'), { width: 16, height: 512 });
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#F4F5F6');
  g.addColorStop(1, '#E2E4E6');
  x.fillStyle = g;
  x.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Bühne für den Film: spielt das Drehbuch ab. Rückgabe { ab(film, amBild), halt(), zu() } */
function baueSpieler(el, p, raum) {
  const b = buehneFuer(el, p, raum);
  const { api } = b;
  const { renderer, lenkung } = api;
  const alt = renderer.getPixelRatio();
  const verlauf = grund(api.THREE);
  b.hintergrund(verlauf);
  lenkung.enabled = false;
  const tueren = Object.entries(api.aktuell.w?.userData.anims || {}).filter(([k]) => /^g0e[rl]/.test(k)).map(([k, a]) => ({ a, ende: k.includes('er') ? 1 : -1, v: 0 }));
  const groesse = new api.THREE.Vector2();
  let form = FORMEN.breit;
  let lauf = null;
  const zeigen = (film, t) => {
    const s = film.stand(t);
    renderer.getSize(groesse);
    if (groesse.x !== form.b || groesse.y !== form.h || renderer.getPixelRatio() !== 1) {
      renderer.setPixelRatio(1);
      renderer.setSize(form.b, form.h, false);
    }
    stellen(api, s, form.b / form.h);
    for (const d of tueren) {
      if (Math.abs(d.v - s.tueren[d.ende]) < 1e-4) continue;
      d.v = s.tueren[d.ende];
      d.a.set(d.v);
      renderer.shadowMap.needsUpdate = true;
    }
  };
  const ab = api.jedesBild(dt => {
    if (!lauf) return;
    // Im Hintergrund zeichnet der Browser nicht: dort steht auch die Zeit
    if (!lauf.wartet) lauf.t += dt;
    if (lauf.t > lauf.film.dauer + (lauf.ende ? 0.25 : 1.2)) {
      if (lauf.ende) {
        const { ende } = lauf;
        lauf = null;
        ende();
        return;
      }
      lauf.t = 0;
    }
    zeigen(lauf.film, lauf.t);
    lauf.amBild?.(Math.min(1, lauf.t / lauf.film.dauer));
  });
  return {
    api,
    form(f) { form = f; },
    /** ende: einmal abspielen, dann ende(). Ohne: immer wieder von vorn */
    spiele(film, { amBild, ende } = {}) {
      lauf = { film, t: 0, amBild, ende, wartet: false };
      zeigen(film, 0);
      api.neuZeichnen(true);
    },
    warten(an) { if (lauf) lauf.wartet = an; },
    halt() { lauf = null; },
    async vorwaermen(film, ms = 5000) {
      const bis = performance.now() + ms;
      for (let k = 0; k <= 6 && performance.now() < bis; k++) {
        zeigen(film, film.dauer * k / 6);
        await naheBauen(api, 900);
      }
    },
    zu() {
      ab();
      lauf = null;
      for (const d of tueren) if (d.v) d.a.set(0);
      lenkung.enabled = true;
      renderer.setPixelRatio(alt);
      b.zu();
      verlauf.dispose();
    },
  };
}

/** Ein Durchlauf → Blob. signal bricht ab (Promise wird dann abgelehnt) */
async function aufnehmen(spieler, film, { signal, amBild }) {
  const [typ] = filmArt();
  // Selbst auslösen, alle 1/30 s: So sind die Abstände gleichmäßig, auch bei 120 Hz. Festgehalten wird das Bild, das gleich gezeichnet wird
  const strom = spieler.api.canvas.captureStream(0);
  const [spur] = strom.getVideoTracks();
  let naechstes = 0;
  const ausloesen = () => {
    const jetzt = performance.now();
    if (jetzt < naechstes - 5) return;
    naechstes = Math.max(naechstes + 1000 / 30, jetzt);
    spur.requestFrame();
  };
  const rekorder = new MediaRecorder(strom, { mimeType: typ, videoBitsPerSecond: 8e6 });
  const stuecke = [];
  rekorder.ondataavailable = e => { if (e.data.size) stuecke.push(e.data); };
  const sicht = () => {
    const weg = document.hidden;
    spieler.warten(weg);
    if (rekorder.state === 'recording' && weg) rekorder.pause();
    else if (rekorder.state === 'paused' && !weg) rekorder.resume();
  };
  document.addEventListener('visibilitychange', sicht);
  try {
    spieler.spiele(film, {});
    spieler.warten(true);
    await luftholen();
    await new Promise((ja, nein) => {
      rekorder.onerror = e => nein(e.error || new Error('Aufnahme fehlgeschlagen'));
      rekorder.onstop = ja;
      signal.addEventListener('abort', () => nein(new DOMException('Abgebrochen', 'AbortError')), { once: true });
      spieler.spiele(film, { amBild: anteil => { ausloesen(); amBild(anteil); }, ende: () => rekorder.state !== 'inactive' && rekorder.stop() });
      rekorder.start(1000);
    });
    return new Blob(stuecke, { type: typ.split(';')[0] });
  } finally {
    document.removeEventListener('visibilitychange', sicht);
    if (rekorder.state !== 'inactive') {
      rekorder.onstop = null;
      rekorder.stop();
    }
    spur.stop();
  }
}

function Film({ p, raum, zu }) {
  const el = useRef();
  const spieler = useRef(null);
  const steuer = useRef(null);
  const gemerkt = { weg: 'flug', form: 'breit', tempo: 'ruhig', ...ansichtVon('ausgabe').film };
  const kannGehen = Boolean(gehfilm(p, raum));
  const [o, setzeO] = useState({ ...gemerkt, weg: kannGehen ? gemerkt.weg : 'flug' });
  const [da, setzeDa] = useState(false);
  const [stand, setzeStand] = useState(null);
  const art = filmArt();
  const form = FORMEN[o.form];
  const setze = werte => {
    const neu = { ...o, ...werte };
    setzeO(neu);
    ansichtSetzen('ausgabe', { film: neu });
  };
  const drehbuch = () => (o.weg === 'gang' ? gehfilm(p, raum, { ruhig: o.tempo === 'ruhig' }) : rundflug(raum, { seiten: form.b / form.h, ruhig: o.tempo === 'ruhig' }));

  useEffect(() => {
    let weg = false;
    // Erst das Fenster zeigen, dann bauen: große Räume brauchen einen Moment
    luftholen().then(() => luftholen()).then(() => {
      if (weg) return;
      spieler.current = baueSpieler(el.current, p, raum);
      setzeDa(true);
    });
    return () => {
      weg = true;
      steuer.current?.abort();
      spieler.current?.zu();
      spieler.current = null;
    };
  }, []);
  useEffect(() => {
    if (!da || stand) return;
    spieler.current.form(form);
    spieler.current.spiele(drehbuch());
  }, [da, o.weg, o.form, o.tempo, Boolean(stand)]);

  const los = async () => {
    if (!da || stand || !art) return;
    steuer.current = new AbortController();
    const { signal } = steuer.current;
    setzeStand({ anteil: 0, text: 'Schränke werden vorbereitet' });
    let zuletzt = 0;
    try {
      const film = drehbuch();
      spieler.current.halt();
      await luftholen();
      await spieler.current.vorwaermen(film);
      if (signal.aborted) return;
      const blob = await aufnehmen(spieler.current, film, {
        signal,
        amBild: anteil => {
          if (Math.abs(anteil - zuletzt) < 0.01) return;
          zuletzt = anteil;
          setzeStand({ anteil, text: `Noch ${Math.ceil((1 - anteil) * film.dauer)} s` });
        },
      });
      herunterladen(blob, dateiVon(p, raum, o.weg === 'gang' ? 'Rundgang' : 'Rundflug', art[1]));
      melden('Der Film ist gesichert.');
    } catch (e) {
      if (e.name !== 'AbortError') {
        console.error(e);
        melden('Der Film ließ sich nicht aufnehmen.', { art: 'fehler' });
      }
    } finally {
      steuer.current = null;
      if (spieler.current) setzeStand(null);
    }
  };
  const dauer = Math.round(drehbuch().dauer);
  const fuss = html`<span class="leise" style="flex:1;align-self:center">${art ? `${form.b} × ${form.h}, ${dauer} s, ${art[1].toUpperCase()}` : 'Dieser Browser kann keine Filme aufnehmen.'}</span>
    ${stand ? html`<${Knopf} art="still" onKlick=${() => steuer.current?.abort()}>Abbrechen</${Knopf}>` : html`<${Knopf} art="still" onKlick=${() => zu(null)}>Schließen</${Knopf}>`}
    <${Knopf} art="haupt" typ="submit" aus=${!da || !art} laedt=${Boolean(stand)}>Film aufnehmen</${Knopf}>`;
  return html`<${Dialog} titel="Film" groesse="riesig" klasse="au-dialog" zu=${zu} onSenden=${los} fuss=${fuss}>
    <div class="au-mappe"><div class="au-wahl">
      ${kannGehen && html`<${Wahl} name="Weg" wert=${o.weg} aus=${Boolean(stand)} optionen=${[['flug', 'Rundflug'], ['gang', 'Rundgang']]} hinweis=${o.weg === 'gang' ? 'Zu Fuß durch die Gänge' : 'Einmal um den Raum'} onWert=${weg => setze({ weg })} />`}
      <${Wahl} name="Tempo" wert=${o.tempo} aus=${Boolean(stand)} optionen=${[['ruhig', 'Ruhig'], ['zuegig', 'Zügig']]} onWert=${tempo => setze({ tempo })} />
      <${Wahl} name="Seiten" wert=${o.form} aus=${Boolean(stand)} optionen=${Object.entries(FORMEN).map(([k, f]) => [k, f.name])} onWert=${neu => setze({ form: neu })} />
    </div>
    <div class="au-vorschau au-szene"><div class="au-rahmen studio film" ref=${el} style=${`--au-form:${form.b / form.h};aspect-ratio:${form.b / form.h}`}>${!da && html`<${Lader} text="Raum wird gebaut" />`}</div>
      ${stand && html`<div class="au-stand klein" role="status"><span>${stand.text}</span><${Balken} wert=${stand.anteil} name="Aufnahme" /></div>`}</div></div></${Dialog}>`;
}
export const filmOeffnen = (p, raum) => dialog(Film, { p, raum });
