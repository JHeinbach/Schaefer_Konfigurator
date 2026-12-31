/* =====================================================================
   Regie: spielt die Szenen einer Präsentation auf der gemeinsamen 3D-Bühne (szene/motor.js)
   ---------------------------------------------------------------------
   baueRegie({ projekt, raum, szenen, leinwand, ruhig, luft }) → {
     vorbereiten(melde)       Modell, Nahansicht und Werkstoffe laden, Strömung rechnen lassen; melde(Anteil 0–1, Text)
     zeigen(i)                Szene i zeigen, mit weicher Fahrt oder Überblendung → Promise, wenn sie steht
     fertigSpielen()          läuft in der Szene noch etwas (Aufbau, Rundgang), sofort zum Ende → true
     dauer(i)                 Sekunden, die die Szene von sich aus braucht
     freigeben()              der Zuschauer übernimmt die Kamera; loslassen() gibt sie der Regie zurück
     gehen                    Rundgang zu Fuß: { taste(name, unten), blick(dx, dy), frei() }
     beiAnderung(fn)          fn(stand) bei jeder Änderung für die Oberfläche: { szene, dunkel, schritt, schritte, schilder, legende, rechnet, frei, laeuft }
     schildEl(id, el)         Element eines Schildes anmelden; die Regie setzt seine Lage je Bild
     tempo()                  { bild (ms im Mittel), schlecht (ms, 95 % der Bilder sind schneller) } der letzten Bilder
     ende()                   alles zurückstellen
   }
   leinwand = 2D-Zeichenfläche über der Bühne: darauf bleibt das letzte Bild stehen, solange ein neues Modell gebaut wird, und blendet dann aus.
   ===================================================================== */
import { aufgabe } from '../../kern/luft/aufgabe.js';
import { schnellRechnen } from '../../kern/luft/schnell.js';
import { schrankDaten } from '../../kern/bruecke.js';
import { geraetVon, schrankVon } from '../../kern/modell.js';
import { aufbauSchritte } from '../../kern/zeigen/szenen.js';
import { hindernisse, rundgang, schieben } from '../../kern/zeigen/weg.js';
import { klimaBild3d } from '../klima/bild3d.js';
import { cssVerlauf, skala } from '../klima/farben.js';
import { abbrechen, auftrag, fertigVon } from '../klima/rechner.js';
import { holeMotor } from '../szene/motor.js';
import { baueAufbau } from './aufbau.js';
import { AUGE, baueBlicke } from './blicke.js';
import { baueFahrt } from './fahrt.js';

const TECHNIK_BLASS = 0.2;
const GEHEN = 1.15;
const SEITENBLICK = 0.85;
/** Was im Dunkeln übrig bleibt: Hintergrund, Umgebungslicht, Lampen. Das Rack im Detail braucht mehr Licht, sonst verschwindet Schwarz in Schwarz */
const DUNKEL = { boden: { grund: 0.05, umgebung: 0.2, lampen: 0.2 }, schrank: { grund: 0.1, umgebung: 0.9, lampen: 1.5 } };
const sanft = t => 1 - (1 - t) ** 3;
const klemmen = t => Math.min(1, Math.max(0, t));
const naechstesBild = () => new Promise(ja => requestAnimationFrame(ja));

export function baueRegie({ projekt, raum: original, szenen, leinwand, ruhig = false, luft: mitLuft = true }) {
  const motor = holeMotor();
  const { api } = motor;
  const { THREE, camera, lenkung, scene, nah, renderer } = api;
  // Die Szenen selbst gehören nicht zum Modell: sonst würde jede Textänderung den Raum neu bauen
  const raum = { ...original, zeigen: null };
  const boden = raum.doppelboden / 1000;
  const fahrt = baueFahrt(api);
  const klima = klimaBild3d(api);
  const blicke = baueBlicke(api, projekt, raum);
  const { sicht, gang, imGang, gangEnde, gangPlatz, fuer } = blicke;
  const vorher = { fov: camera.fov, winkel: lenkung.maxPolarAngle, nah: lenkung.minDistance, dichte: renderer.getPixelRatio() };
  let stand = { szene: -1, dunkel: false, schritt: -1, schritte: [], schilder: [], legende: null, rechnet: false, frei: false, laeuft: false, geht: false };
  const hoerer = new Set();
  const melden = patch => {
    stand = { ...stand, ...patch };
    for (const f of hoerer) f(stand);
  };

  /* ---------- Bewegung ---------- */
  const bewegungen = new Set();
  /** f(k) läuft von 0 nach 1; Rückgabe endet, wenn fertig. ende() springt ans Ziel */
  function bewegen(dauer, f, { warten = 0, kurve = sanft } = {}) {
    if (ruhig) {
      f(1);
      return Promise.resolve();
    }
    return new Promise(fertig => bewegungen.add({ t: -warten, dauer, f, kurve, fertig }));
  }
  function bewegungenBeenden() {
    for (const b of bewegungen) {
      b.f(1);
      b.fertig();
    }
    bewegungen.clear();
  }
  let jeBild = null;
  const zeiten = [];
  let zuletzt = 0;
  function takt(dt) {
    const jetzt = performance.now();
    if (zuletzt && jetzt - zuletzt < 250) {
      zeiten.push(jetzt - zuletzt);
      if (zeiten.length > 180) zeiten.shift();
    }
    zuletzt = jetzt;
    for (const b of [...bewegungen]) {
      b.t += dt;
      if (b.t < 0) continue;
      const k = Math.min(1, b.t / b.dauer);
      b.f(b.kurve(k));
      if (k >= 1) {
        bewegungen.delete(b);
        b.fertig();
      }
    }
    if (!stand.frei) fahrt.bild(dt);
    jeBild?.(dt);
    schilderStellen();
    fluessigHalten();
  }
  /** Schafft der Rechner die Bilder nicht, zeichnet er mit etwas weniger Bildpunkten statt zu ruckeln */
  let ruhe = 0;
  function fluessigHalten() {
    if (++ruhe < 90 || zeiten.length < 60) return;
    const l = zeiten.slice(-60);
    const mittel = l.reduce((a, x) => a + x, 0) / l.length;
    const dichte = renderer.getPixelRatio();
    if (mittel < 19.5 || dichte <= 1) return;
    ruhe = 0;
    renderer.setPixelRatio(Math.max(1, dichte - 0.25));
    api.neuZeichnen();
  }

  /* ---------- Licht ---------- */
  let grundlicht = null;
  let dunkel = 0;
  const leuchten = new Map();
  function lichtMerken() {
    grundlicht = { umgebung: scene.environmentIntensity, lichter: scene.children.filter(o => o.isLight).map(l => [l, l.intensity]) };
  }
  function lichtStellen(k) {
    dunkel = k;
    if (!grundlicht) return;
    const d = DUNKEL[bild.startsWith('schrank') ? 'schrank' : 'boden'];
    scene.environmentIntensity = grundlicht.umgebung * (1 - (1 - d.umgebung) * k);
    for (const [l, st] of grundlicht.lichter) l.intensity = st * (1 - (1 - d.lampen) * k);
    scene.backgroundIntensity = 1 - (1 - d.grund) * k;
    for (const [m, x] of leuchten) {
      m.emissiveIntensity = x.st + (x.ziel - x.st) * k;
      if (x.farbe) m.emissive.lerpColors(x.alt, x.farbe, k);
    }
    api.neuZeichnen();
  }
  /** Werkstoffe, die im Dunkeln leuchten: Anzeigen und Leuchten stärker, Kabel auf Wunsch in ihrer eigenen Farbe */
  function leuchtenSammeln({ kabel = false } = {}) {
    leuchtenZurueck();
    api.aktuell.w?.traverse(o => {
      for (const m of [].concat(o.material || [])) {
        if (!m?.emissive || leuchten.has(m)) continue;
        const licht = m.emissive.getHex() !== 0 && m.emissiveIntensity > 0;
        if (licht) leuchten.set(m, { st: m.emissiveIntensity, ziel: m.emissiveIntensity * 2.4, alt: m.emissive.clone(), farbe: null });
        else if (kabel && /kabel:/.test(`${m.name} ${o.name}`)) {
          const farbe = m.color.clone();
          const hsl = farbe.getHSL({});
          // Schwarze und graue Stromkabel leuchten in den Farben der beiden Wege, die auch Strom und Schaltbild verwenden
          if (hsl.s < 0.15) farbe.set(hsl.l < 0.14 ? '#2E7BFF' : '#FF4A36');
          else farbe.setHSL(hsl.h, Math.min(1, hsl.s * 1.3), 0.5);
          leuchten.set(m, { st: m.emissiveIntensity, ziel: 1.5, alt: m.emissive.clone(), farbe });
        }
      }
    });
  }
  function leuchtenZurueck() {
    for (const [m, x] of leuchten) {
      m.emissiveIntensity = x.st;
      m.emissive.copy(x.alt);
    }
    leuchten.clear();
  }

  /* ---------- Modell wechseln ---------- */
  let bild = '';
  function modellStellen(art, schrank = null) {
    const neu = art === 'schrank' ? `schrank|${schrank.id}` : art;
    if (neu === bild) return;
    lichtStellen(0);
    leuchtenZurueck();
    if (bild === 'luft') {
      klima.leeren();
      klima.einstellen({ teilchen: false, linien: false, tueren: false, wolke: null, schnitte: { x: null, y: null, z: null } });
      api.deckkraft(1);
    }
    if (art === 'schrank') api.schrankZeigen(projekt, schrank, { tueren: 'zu', nahBehalten: true });
    else {
      api.raumZeigen(projekt, raum, art === 'boden' ? { bodenbild: 'auf' } : art === 'luft' ? { trasse: 'ohne' } : {});
      nah.aus(art === 'luft');
      if (art === 'luft') api.deckkraft(TECHNIK_BLASS);
    }
    lichtMerken();
    bild = neu;
  }

  /* ---------- Überblenden ---------- */
  const flaeche = leinwand.getContext('2d');
  function bildFesthalten() {
    leinwand.width = api.canvas.width;
    leinwand.height = api.canvas.height;
    renderer.render(scene, camera);
    flaeche.drawImage(api.canvas, 0, 0);
    leinwand.classList.remove('weg');
    leinwand.classList.add('steht');
  }
  function bildLoesen() {
    leinwand.classList.add('weg');
    leinwand.classList.remove('steht');
  }
  async function ueberblenden(tun) {
    bildFesthalten();
    await naechstesBild();
    await naechstesBild();
    await tun();
    renderer.render(scene, camera);
    await naechstesBild();
    bildLoesen();
  }

  /* ---------- Schilder ---------- */
  const schildElemente = new Map();
  const punkt = new THREE.Vector3();
  function schilderStellen() {
    if (!stand.schilder.length) return;
    const b = api.canvas.clientWidth;
    const h = api.canvas.clientHeight;
    for (const s of stand.schilder) {
      const el = schildElemente.get(s.id);
      if (!el) continue;
      punkt.set(...s.ort).project(camera);
      const da = punkt.z < 1 && Math.abs(punkt.x) < 1.05 && Math.abs(punkt.y) < 1.05;
      el.style.transform = `translate(${((punkt.x + 1) / 2 * b).toFixed(1)}px, ${((1 - punkt.y) / 2 * h).toFixed(1)}px)`;
      el.toggleAttribute('data-weg', !da);
    }
  }

  /* ---------- Gang ---------- */
  /** Türen der Gänge: r = Ende bei „bis“, l = Ende bei „von“ */
  const tuerAnims = () => Object.entries(api.aktuell.w?.userData.anims || {}).filter(([k]) => /^g\d+e[rl]/.test(k)).map(([k, a]) => ({ a, nr: Number(k.match(/^g(\d+)/)[1]), ende: k.includes('er') ? 1 : -1 }));
  let gangTueren = [];
  const tuerenStand = new Map();
  function tuerenBewegen(ende, auf, dauer = 1.1) {
    if ((tuerenStand.get(ende) || 0) === auf) return;
    const von = tuerenStand.get(ende) || 0;
    tuerenStand.set(ende, auf);
    const l = gangTueren.filter(x => x.ende === ende && x.nr === 0);
    bewegen(dauer, k => {
      for (const x of l) x.a.set(von + (auf - von) * k);
      api.neuZeichnen(true);
    }, { kurve: t => t * t * (3 - 2 * t) });
  }
  function tuerenZu() {
    for (const x of gangTueren) x.a.set(0);
    tuerenStand.clear();
  }

  /* ---------- Luft ---------- */
  let rechnung = null;
  let rechnungLaeuft = false;
  function luftRechnen() {
    if (!mitLuft || rechnung || rechnungLaeuft || !szenen.some(s => s.art === 'luft')) return;
    const a = aufgabe(projekt, raum, {});
    if (!a.racks.length || a.fehler || !schnellRechnen(a).dauer) return;
    rechnungLaeuft = true;
    const x = auftrag(a);
    rechnung = x;
  }
  function luftZeigen(s) {
    const farben = skala('T', rechnung.aufgabe, s.auswertung);
    klima.zeigen({ aufgabe: rechnung.aufgabe, raster: s.raster, linien: s.linien, skala: farben, skalaT: farben, boden });
    melden({ legende: { verlauf: cssVerlauf(farben, 'to right'), von: farben.von, bis: farben.bis, marken: farben.marken } });
    return farben;
  }

  /* ---------- Rundgang ---------- */
  const tasten = new Set();
  let fuss = null;
  const weg = szenen.some(s => s.art === 'rundgang') ? rundgang(projekt, raum) : null;
  const hindernis = weg && hindernisse(projekt, raum);
  function fussStand() {
    const cp = Math.cos(fuss.hoch);
    const von = [fuss.ort[0], boden + AUGE, fuss.ort[1]];
    return { von, nach: [von[0] + Math.sin(fuss.dreh) * cp, von[1] + Math.sin(fuss.hoch), von[2] + Math.cos(fuss.dreh) * cp], fov: 62 };
  }
  const winkelZu = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  /** Wohin die Racks ringsum den Blick ziehen: Richtung zur Laufrichtung, im Gang zwischen zwei Reihen hebt es sich auf */
  function zugDerRacks([x, z], lauf) {
    let [sx, sz, summe] = [0, 0, 0];
    for (const k of hindernis.kaesten) {
      const [dx, dz] = [(k.x0 + k.x1) / 2 - x, (k.z0 + k.z1) / 2 - z];
      const d = Math.max(0.5, Math.hypot(dx, dz));
      sx += dx / d ** 3;
      sz += dz / d ** 3;
      summe += 1 / d ** 2;
    }
    return summe ? Math.sin(winkelZu(lauf, Math.atan2(sx, sz))) * Math.hypot(sx, sz) / summe : 0;
  }
  function fussBild(dt) {
    if (fuss.auto) {
      // Weich anlaufen und ausrollen
      const rest = weg.laenge - fuss.s;
      const soll = Math.min(GEHEN, 0.12 + fuss.s * 0.9, 0.08 + rest * 0.7);
      fuss.v += (soll - fuss.v) * Math.min(1, dt * 2.5);
      fuss.s = Math.min(weg.laenge, fuss.s + fuss.v * dt);
      const hole = s => {
        const x = klemmen(s / weg.laenge) * (weg.punkte.length - 1);
        const i = Math.min(weg.punkte.length - 2, Math.floor(x));
        const [a, b] = [weg.punkte[i], weg.punkte[i + 1]];
        return [a[0] + (b[0] - a[0]) * (x - i), a[1] + (b[1] - a[1]) * (x - i)];
      };
      fuss.ort = hole(fuss.s);
      const voraus = hole(fuss.s + 1.5);
      const weit = Math.hypot(voraus[0] - fuss.ort[0], voraus[1] - fuss.ort[1]);
      if (weit > 0.35) {
        // Außen herum geht der Blick zu den Racks und nicht an die leere Wand; im Gang bleibt er in Laufrichtung
        const lauf = Math.atan2(voraus[0] - fuss.ort[0], voraus[1] - fuss.ort[1]);
        const ziel = lauf + SEITENBLICK * zugDerRacks(fuss.ort, lauf);
        fuss.dreh += winkelZu(fuss.dreh, ziel) * Math.min(1, dt * 1.6);
      }
      // Am Ende der Blick zurück auf den Raum
      else fuss.dreh += winkelZu(fuss.dreh, Math.atan2(-fuss.ort[0], -fuss.ort[1])) * Math.min(1, dt * 0.9);
      fuss.hoch += (-0.05 - fuss.hoch) * Math.min(1, dt * 1.5);
      if (rest < 0.02 && !fuss.da) {
        fuss.da = true;
        melden({ laeuft: false });
      }
    } else {
      const vor = (tasten.has('vor') ? 1 : 0) - (tasten.has('zurueck') ? 1 : 0);
      const quer = (tasten.has('rechts') ? 1 : 0) - (tasten.has('links') ? 1 : 0);
      const n = Math.hypot(vor, quer) || 1;
      const soll = [vor / n * 1.6, quer / n * 1.3];
      fuss.lauf = fuss.lauf.map((v, i) => v + (soll[i] - v) * Math.min(1, dt * 9));
      const [f, s] = fuss.lauf;
      const [si, co] = [Math.sin(fuss.dreh), Math.cos(fuss.dreh)];
      fuss.ort = schieben(hindernis, fuss.ort, [fuss.ort[0] + (si * f - co * s) * dt, fuss.ort[1] + (co * f + si * s) * dt]);
    }
    // Türen der Einhausung gehen auf, wenn jemand davorsteht
    if (gang && gangTueren.length) for (const [ende, laengs] of [[1, gang.bis], [-1, gang.von]]) {
      const [x, z] = imGang(laengs);
      const d = Math.hypot(fuss.ort[0] - x, fuss.ort[1] - z);
      if (d < 1.7) tuerenBewegen(ende, 1, 0.9);
      else if (d > 2.3) tuerenBewegen(ende, 0, 1.3);
    }
    fahrt.setzen(fussStand());
  }
  const gehen = {
    taste(name, unten) {
      if (!fuss) return;
      if (unten) {
        tasten.add(name);
        gehen.frei();
      } else tasten.delete(name);
    },
    blick(dx, dy) {
      if (!fuss) return;
      gehen.frei();
      fuss.dreh += dx * 0.0032;
      fuss.hoch = Math.max(-1.2, Math.min(1.1, fuss.hoch + dy * 0.0028));
    },
    frei() {
      if (!fuss?.auto) return;
      fuss.auto = false;
      fuss.lauf = [fuss.v, 0];
      melden({ laeuft: false });
    },
  };

  /* ---------- Szenen ---------- */
  let aufbau = null;
  let nummer = 0;
  const aktuelleSzene = () => szenen[stand.szene];

  const SPIELE = {
    start: {
      dauer: 4.4,
      danach: () => fahrt.pendeln({ grad: 16, periode: 60 }),
    },
    ueberblick: {
      dauer: 4.4,
      danach: () => fahrt.pendeln({ grad: -14, periode: 60 }),
    },
    zahlen: {
      dauer: 3.4,
      danach: () => fahrt.pendeln({ grad: 20, periode: 80 }),
    },
    grundriss: {
      dauer: 3.2,
    },
    frei: {
      dauer: 4,
      danach: () => fahrt.pendeln({ grad: 5, periode: 40 }),
    },
    aufbau: {
      blende: true,
      vorbereiten() {
        aufbau = baueAufbau(api, { schritte: aufbauSchritte(projekt, raum) });
        nah.aus(true);
        aufbau.stellen(ruhig ? aufbau.dauer : 0);
        fahrt.setzen(sicht(0.95, 0.75, 0.8, { luft: 1.06, hoch: 0.16 }));
        melden({ schritte: aufbau.schritte.map(x => ({ id: x.id, name: x.name })), schritt: -1, laeuft: !ruhig });
      },
      spielen(s) {
        if (ruhig) {
          aufbau.fertig();
          aufbau = null;
          nah.aus(false);
          melden({ schritt: 99, laeuft: false });
          return;
        }
        const { dauer, schritte } = aufbau;
        let t = 0;
        let letzter = -1;
        fahrt.fahren(fuer(s), { dauer: dauer + 1.5 });
        jeBild = dt => {
          t += dt;
          aufbau.stellen(Math.min(t, dauer));
          const n = schritte.findLastIndex(x => t >= x.von);
          if (n !== letzter) {
            letzter = n;
            melden({ schritt: n });
          }
          if (t >= dauer) aufbauFertig();
        };
      },
      dauerSek: () => aufbauSchritte(projekt, raum).length * 2.6 + 3,
    },
    gang: {
      dauer: 6.8,
      ueber(s) {
        if (s.kamera) return null;
        const e = gangEnde();
        const rand = e > 0 ? gang.bis : gang.von;
        const platz = gangPlatz(e);
        if (platz < 650) return null;
        const vor = imGang(rand + e * Math.min(1050, platz - 220));
        const ziel = imGang((gang.von + gang.bis) / 2);
        return [{ von: [vor[0], boden + AUGE + 0.12, vor[1]], nach: [ziel[0], boden + 1.35, ziel[1]], fov: 54 }];
      },
      /** Ohne Platz vor der Tür führt kein Weg hinein: dann überblenden */
      sprung: s => !s.kamera && gangPlatz(gangEnde()) < 650,
      vorFahrt(s) {
        if (s.kamera) return;
        const nach = (sek, f) => bewegen(0.1, () => {}, { warten: sek }).then(() => aktuelleSzene() === s && f());
        nach(3.3, () => tuerenBewegen(gangEnde(), 1, 1.3));
        // Zwischen schwarzen Racks stehen die Worte hell auf dunklem Grund
        nach(4.4, () => melden({ dunkel: true }));
      },
      danach() {
        fahrt.pendeln({ vor: Math.min(1.6, (gang.bis - gang.von) / 4000), periode: 46 });
        bewegen(1, () => {}, { warten: 1.2 }).then(() => aktuelleSzene()?.art === 'gang' && tuerenBewegen(gangEnde(), 0, 1.6));
      },
      raus: tuerenZu,
    },
    schrank: {
      blende: true,
      vorbereiten(s) {
        fahrt.setzen(blicke.schrank(0.16, 0.05, 0.86));
        s.lampen = lampenBauen();
        for (const a of Object.values(api.aktuell.w.userData.anims)) if (a.door) a.set(0);
        leuchtenSammeln();
      },
      spielen(s) {
        fahrt.fahren(fuer(s), { dauer: 4.6 });
        const tueren = Object.values(api.aktuell.w.userData.anims).filter(a => a.door);
        bewegen(3, k => {
          tueren.forEach((a, i) => a.set(klemmen(k * 1.15 - (i ? 0.1 : 0))));
          api.neuZeichnen(true);
        }, { warten: 0.7, kurve: t => t * t * (3 - 2 * t) });
        melden({ dunkel: true });
        bewegen(2.2, lichtStellen, { warten: 1.5, kurve: t => t * t * (3 - 2 * t) });
        s.lampen.einschalten();
        bewegen(0.1, () => {}, { warten: 3.9 }).then(() => aktuelleSzene() === s && melden({ schilder: geraeteSchilder(s) }));
      },
      danach: () => fahrt.pendeln({ grad: -34, periode: 40 }),
      raus() {
        api.gruppeLeeren('zeigen-lampen');
      },
      dauer: 4.6,
    },
    luft: {
      blende: true,
      vorbereiten() {
        fahrt.setzen(sicht(0.85, 0.5, 1, { luft: 0.98, hoch: 0.12 }));
      },
      async spielen(s) {
        fahrt.fahren(fuer(s), { dauer: 11 }).then(() => aktuelleSzene() === s && !stand.frei && fahrt.pendeln({ grad: -18, periode: 70 }));
        luftRechnen();
        if (!rechnung) return;
        let da = null;
        if (!rechnung.stand) melden({ rechnet: true });
        try {
          da = await fertigVon(rechnung, { grob: true });
        } catch {
          melden({ rechnet: false });
          return;
        }
        if (aktuelleSzene() !== s) return;
        melden({ rechnet: false });
        luftZeigen(da);
        // Eine Wand aus Temperatur wandert durch den Raum, danach zeigen Tausende Teilchen den Weg der Luft
        const quer = gang?.laengs === 'z' ? 'z' : 'x';
        const schnitt = k => klima.einstellen({ schnitte: { x: null, y: null, z: null, [quer]: 0.02 + 0.96 * k }, teilchen: false, linien: false, tueren: false, wolke: null });
        if (!ruhig) await bewegen(5.2, schnitt, { kurve: t => (1 - Math.cos(Math.PI * t)) / 2 });
        if (aktuelleSzene() !== s) return;
        klima.einstellen({ schnitte: { x: null, y: null, z: null }, teilchen: true, linien: false, tueren: true, wolke: null });
        // Der genaue Stand löst den groben ab, sobald er da ist
        fertigVon(rechnung).then(fein => {
          if (aktuelleSzene() === s && bild === 'luft' && fein !== da) luftZeigen(fein);
        }, () => {});
      },
      raus() {
        melden({ legende: null, rechnet: false });
      },
      dauerSek: () => 18,
    },
    strom: {
      blende: true,
      vorbereiten() {
        fahrt.setzen(sicht(0.9, 0.8, 1, { luft: 1.02 }));
        leuchtenSammeln({ kabel: true });
      },
      spielen(s) {
        melden({ dunkel: true });
        bewegen(2.4, lichtStellen, { warten: 0.8, kurve: t => t * t * (3 - 2 * t) });
        fahrt.fahren(fuer(s), { dauer: 8 }).then(() => aktuelleSzene() === s && !stand.frei && fahrt.pendeln({ grad: 22, periode: 60 }));
        bewegen(0.1, () => {}, { warten: 2.6 }).then(() => aktuelleSzene() === s && melden({ schilder: bodenSchilder(fuer(s)) }));
      },
      dauerSek: () => 13,
    },
    rundgang: {
      blende: true,
      vorbereiten() {
        const [a, b] = [weg.punkte[0], weg.punkte[Math.min(14, weg.punkte.length - 1)]];
        fuss = { auto: !ruhig, da: false, s: 0, v: 0, ort: a, dreh: Math.atan2(b[0] - a[0], b[1] - a[1]), hoch: -0.05, lauf: [0, 0] };
        fahrt.setzen(fussStand());
        nahVorwaermen(weg.punkte.filter((_, i) => i % 40 === 0).map((q, i, l) => {
          const n = l[Math.min(l.length - 1, i + 1)];
          return { von: [q[0], boden + AUGE, q[1]], nach: [n[0] + 0.001, boden + 1.5, n[1]], fov: 62 };
        }), 2500);
      },
      spielen() {
        melden({ geht: true, laeuft: fuss.auto });
        jeBild = fussBild;
      },
      raus() {
        fuss = null;
        tasten.clear();
        tuerenZu();
        melden({ geht: false });
      },
      dauerSek: () => weg.laenge / GEHEN + 5,
    },
  };
  function aufbauFertig() {
    jeBild = null;
    if (!aufbau) return;
    aufbau.fertig();
    aufbau = null;
    nah.aus(false);
    melden({ schritt: 99, laeuft: false });
  }

  /* Rack im Detail */
  /** Kleine Leuchten an den Haltewinkeln der Geräte gehen von unten nach oben an */
  function lampenBauen() {
    const l = (api.aktuell.treffer || []).filter(k => k.art === 'einbau' && k.h >= 0.02);
    const g = api.gruppe('zeigen-lampen');
    const farben = ['#46F08A', '#46F08A', '#3FC3FF'];
    const n = Math.max(1, l.length * 2);
    const netz = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0042, 0.0042, 0.002), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), n);
    const lage = new THREE.Matrix4();
    const farbe = new THREE.Color();
    netz.frustumCulled = false;
    const stellen = k => {
      l.forEach((x, i) => {
        const an = klemmen(k * (l.length + 4) / 4 - i / 4);
        for (const [j, s] of [[0, 1], [1, 0.8]]) {
          lage.makeScale(an * s, an * s, 1).setPosition(x.x + x.b / 2 - 0.009, x.y + x.h - 0.011 - j * 0.0085, x.z + x.t / 2 + 0.0035);
          netz.setMatrixAt(i * 2 + j, lage);
        }
      });
      netz.instanceMatrix.needsUpdate = true;
    };
    l.sort((a, b) => a.y - b.y).forEach((x, i) => {
      netz.setColorAt(i * 2, farbe.set(farben[0]));
      netz.setColorAt(i * 2 + 1, farbe.set(farben[2]));
    });
    stellen(0);
    if (l.length) g.add(netz);
    return { einschalten: () => bewegen(2.6, stellen, { warten: 2, kurve: t => t }) };
  }
  /** Höchstens sechs Schilder: je Bauart das erste Gerät, von oben nach unten */
  function geraeteSchilder(s) {
    const schrank = schrankVon(projekt, s.schrank);
    const je = new Map();
    const treffer = new Map((api.aktuell.treffer || []).filter(k => k.art === 'einbau').map(k => [k.id, k]));
    for (const q of schrankDaten(projekt, schrank).b.plaetze) {
      const k = q.einbau && treffer.get(q.einbau.id);
      const g = k && geraetVon(projekt, q.id);
      if (!g?.watt) continue;
      const name = q.einbau.name || g.name;
      if (!je.has(name)) je.set(name, { n: 0, k });
      je.get(name).n++;
    }
    const l = [...je].sort((a, b) => b[1].k.y - a[1].k.y);
    const wahl = l.length > 6 ? [...l].sort((a, b) => b[1].n - a[1].n).slice(0, 6).sort((a, b) => b[1].k.y - a[1].k.y) : l;
    return wahl.map(([name, { n, k }], i) => ({ id: `g${i}`, text: name, unter: n > 1 ? `${n} ×` : '', ort: [k.x - k.b / 2, k.y + k.h / 2, k.z + k.t / 2], seite: 'links' }));
  }
  /** Was unter dem Boden zu sehen ist: nur, was im Modell steht. Der Strich endet an einer Stelle, die die Kamera wirklich sieht */
  function bodenSchilder(blick) {
    const kamera = probeStellen(blick);
    const kaesten = hindernisse(projekt, raum).kaesten.map(k => new THREE.Box3(new THREE.Vector3(k.x0, boden, k.z0), new THREE.Vector3(k.x1, boden + 2.1, k.z1)));
    const strahl = new THREE.Ray(kamera.position.clone());
    const treffer = new THREE.Vector3();
    const v = new THREE.Vector3();
    const bildort = new THREE.Vector3();
    const l = [];
    const dazu = (name, text) => {
      const netze = [];
      api.aktuell.w.traverse(x => { if (x.name === name) x.traverse(o => o.isMesh && o.geometry?.attributes.position && netze.push(o)); });
      const punkte = netze.reduce((n, o) => n + o.geometry.attributes.position.count, 0);
      const schritt = Math.max(1, Math.floor(punkte / 1500));
      let best = null;
      for (const o of netze) for (let i = 0; i < o.geometry.attributes.position.count; i += schritt) {
        v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld);
        bildort.copy(v).project(kamera);
        // Nicht am Rand, nicht über den Worten unten links und mit Abstand zu den anderen Schildern
        if (Math.abs(bildort.x) > 0.62 || bildort.y > 0.7 || bildort.y < (bildort.x < 0.1 ? -0.3 : -0.55)) continue;
        if (l.some(s => Math.hypot((s.bild[0] - bildort.x) * 1.8, s.bild[1] - bildort.y) < 0.42)) continue;
        const weit = v.distanceTo(kamera.position);
        const wert = weit + Math.abs(bildort.x) * 2;
        if (best && wert >= best.wert) continue;
        strahl.direction.copy(v).sub(kamera.position).normalize();
        if (kaesten.some(k => strahl.intersectBox(k, treffer) && treffer.distanceTo(kamera.position) < weit - 0.05)) continue;
        best = { wert, ort: v.toArray(), bild: [bildort.x, bildort.y] };
      }
      if (best) l.push({ id: name, text, unter: '', ort: best.ort, bild: best.bild, seite: 'oben' });
    };
    dazu('Kabeltrassen', 'Datenkabel');
    dazu('Kabelwege im Doppelboden', 'Stromkabel');
    dazu('Kaltwasserleitungen', 'Kaltwasser');
    return l;
  }

  /* ---------- Nahansicht vorwärmen ---------- */
  const probe = new THREE.PerspectiveCamera(60, 1.7, 0.05, 200);
  function probeStellen(s) {
    probe.fov = s.fov || 58;
    probe.aspect = camera.aspect;
    probe.position.set(...s.von);
    probe.lookAt(...s.nach);
    probe.updateProjectionMatrix();
    probe.updateMatrixWorld(true);
    return probe;
  }
  function nahVorwaermen(staende, hoechstens = 6000) {
    const bis = performance.now() + hoechstens;
    for (const s of staende) {
      probeStellen(s);
      while (nah.pflegen(probe, { bauen: true }).offen && performance.now() < bis);
      if (performance.now() > bis) return;
    }
  }

  /* ---------- Ablauf ---------- */
  let kette = Promise.resolve();
  let wunsch = -1;
  let zu = false;
  /** Schnelle Tastendrücke: nur die zuletzt gewünschte Szene läuft an */
  function zeigen(i) {
    wunsch = i;
    kette = kette.then(() => (wunsch === i && !zu ? wechseln(i) : undefined)).catch(e => {
      console.error('Szene:', e);
      bildLoesen();
    });
    return kette;
  }
  async function wechseln(i) {
    const s = szenen[i];
    const spiel = SPIELE[s.art];
    const alt = aktuelleSzene();
    if (alt) {
      bewegungenBeenden();
      aufbauFertig();
      jeBild = null;
      melden({ schilder: [], schritte: [], schritt: -1, laeuft: false, frei: false });
      SPIELE[alt.art].raus?.(alt);
    }
    frei(false);
    nummer++;
    const modell = blicke.modell(s.art);
    const schrank = modell === 'schrank' ? schrankVon(projekt, s.schrank) : null;
    const neuesModell = (schrank ? `schrank|${schrank.id}` : modell) !== bild;
    const vorbereiten = () => {
      if (neuesModell) {
        modellStellen(modell, schrank);
        gangTueren = tuerAnims();
      }
      spiel.vorbereiten?.(s);
    };
    if (neuesModell || spiel.blende || ruhig || spiel.sprung?.(s) || !alt) {
      const warDunkel = stand.dunkel;
      melden({ szene: i, dunkel: false });
      await ueberblenden(() => {
        if (!neuesModell && warDunkel) lichtStellen(0);
        vorbereiten();
        if (!spiel.vorbereiten) fahrt.setzen(anlauf(spiel, s));
      });
    } else {
      melden({ szene: i, dunkel: false });
      if (dunkel) bewegen(1, k => lichtStellen(1 - k));
      vorbereiten();
    }
    if (wunsch !== i || zu) return;
    if (spiel.spielen) {
      spiel.spielen(s);
      if (spiel.danach) bewegen(0.1, () => {}, { warten: spiel.dauer + 0.2 }).then(() => aktuelleSzene() === s && !stand.frei && spiel.danach(s));
      return;
    }
    spiel.vorFahrt?.(s);
    const meine = nummer;
    const ziel = fuer(s);
    if (ruhig) {
      fahrt.setzen(ziel);
      return;
    }
    fahrt.fahren(ziel, { dauer: spiel.dauer, ueber: spiel.ueber?.(s) }).then(() => {
      if (meine === nummer && !stand.frei) spiel.danach?.(s);
    });
  }
  /** Nach einer Überblendung beginnt die Fahrt ein Stück entfernt, damit das Bild nie einfach dasteht */
  function anlauf(spiel, s) {
    const z = fuer(s);
    if (spiel.sprung?.(s) || s.art === 'gang') return z;
    const [von, nach] = [new THREE.Vector3(...z.von), new THREE.Vector3(...z.nach)];
    von.sub(nach).multiplyScalar(1.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.22).add(nach);
    return { ...z, von: von.toArray() };
  }

  /* ---------- Zuschauer steuert selbst ---------- */
  function frei(ja) {
    if (ja && fuss) return;
    lenkung.enabled = ja;
    if (ja) {
      if (!aufbau) jeBild = null;
      fahrt.halt();
    }
    if (stand.frei !== ja) melden({ frei: ja });
  }

  let ab = null;
  let abMotor = null;
  return {
    /** el = Element der Bühne */
    async vorbereiten(el, melde = () => {}) {
      abMotor = motor.einhaengen(el);
      lenkung.enabled = false;
      lenkung.maxPolarAngle = Math.PI * 0.92;
      lenkung.minDistance = 0.05;
      const schritt = async (anteil, text) => {
        melde(anteil, text);
        await naechstesBild();
        await naechstesBild();
      };
      await schritt(0.05, 'Raum aufbauen');
      luftRechnen();
      if (zu) return;
      modellStellen('raum');
      gangTueren = tuerAnims();
      fahrt.setzen(szenen[0].art === 'start' ? sicht(0.95, 0.42, 1, { luft: 1.16, hoch: 0.2 }) : sicht(0.55, 0.62, 1));
      renderer.render(scene, camera);
      await schritt(0.3, 'Racks in voller Genauigkeit');
      const staende = [];
      if (gang) staende.push(fuer({ art: 'gang' }));
      if (weg) staende.push(...weg.punkte.filter((_, i) => i % 60 === 0).map((q, i, l) => ({ von: [q[0], boden + AUGE, q[1]], nach: [...(l[i + 1] || [0, 0])].flatMap((x, k) => (k ? [boden + 1.4, x] : [x + 0.001])), fov: 62 })));
      for (let i = 0; i < staende.length && !zu; i++) {
        // In kleinen Stücken, damit die Anzeige dabei weiterläuft
        const bis = performance.now() + (i ? 1200 : 7000);
        while (!zu && performance.now() < bis && nahStueck(staende[i])) await schritt(0.3 + 0.4 * (i + 0.5) / staende.length, 'Racks in voller Genauigkeit');
      }
      if (szenen.some(s => s.art === 'luft') && !zu) {
        await schritt(0.75, 'Luft und Licht');
        nah.aus(true);
        api.deckkraft(TECHNIK_BLASS);
        renderer.render(scene, camera);
        api.deckkraft(1);
        nah.aus(false);
      }
      await schritt(1, 'Fertig');
      ab = api.jedesBild(takt);
    },
    zeigen,
    fertigSpielen() {
      if (aufbau && jeBild) {
        aufbauFertig();
        fahrt.fahren(fuer(aktuelleSzene()), { dauer: 1.6 });
        return true;
      }
      return false;
    },
    dauer: i => {
      const spiel = SPIELE[szenen[i].art];
      return spiel.dauerSek ? spiel.dauerSek() : (spiel.dauer || 4) + 4;
    },
    freigeben: () => frei(true),
    uebernimmt: () => stand.frei,
    gehen,
    stand: () => stand,
    /** Kamera, wie sie gerade steht: { von, nach, fov } */
    kamera: () => {
      return fahrt.stand();
    },
    beiAenderung(fn) {
      hoerer.add(fn);
      fn(stand);
      return () => hoerer.delete(fn);
    },
    schildEl(id, el) {
      if (el) schildElemente.set(id, el);
      else schildElemente.delete(id);
    },
    tempo() {
      const l = [...zeiten].sort((a, b) => a - b);
      return { bild: l.reduce((a, x) => a + x, 0) / (l.length || 1), schlecht: l[Math.floor(l.length * 0.95)] || 0, bilder: l.length };
    },
    ende() {
      if (zu) return;
      zu = true;
      bewegungenBeenden();
      aufbauFertig();
      ab?.();
      tuerenZu();
      api.gruppeLeeren('zeigen-lampen');
      klima.weg();
      if (bild === 'luft') api.deckkraft(1);
      lichtStellen(0);
      leuchtenZurueck();
      nah.aus(false);
      if (rechnung?.status === 'laeuft' && !rechnung.hoerer.size) abbrechen(rechnung);
      renderer.setPixelRatio(vorher.dichte);
      Object.assign(lenkung, { enabled: true, maxPolarAngle: vorher.winkel, minDistance: vorher.nah });
      camera.fov = vorher.fov;
      camera.updateProjectionMatrix();
      if (api.aktuell.raum) api.einpassen(null, { dauer: 0 });
      abMotor?.();
      hoerer.clear();
    },
  };

  /** Ein Stück Nahansicht bauen → noch etwas offen? */
  function nahStueck(s) {
    return nah.pflegen(probeStellen(s), { bauen: true }).offen;
  }
}
