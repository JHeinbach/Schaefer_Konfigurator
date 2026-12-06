/* =====================================================================
   AST31 – Modell aus einer Konfiguration zusammensetzen
   ---------------------------------------------------------------------
   modellBauen(s) → { wurzel, setHoehe(mm), setSchubladen(0…1), tasten, licht, masse }
   „wurzel“ ist in Metern (Maßstab 0,001 auf die mm-Bauteile), Y oben, Vorderseite +Z – wie der SCHÄFER-Modellvertrag.
   Bewegungen ohne Neuaufbau: Höhe (Platte samt Aufbau, Halter, Schubladenblöcken; EL-Mittelstufe halbe Strecke),
   Schubladen (Vollauszug, Mittelschiene halbe Strecke, Schlüssel dreht 90°).
   ===================================================================== */
import * as THREE from 'three';
import { ANTRIEBE, PORTALE, portalUeberPlatte } from '../daten.js';
import { hoehenBereich } from '../regeln.js';
import { tischBauen, anzeigeText } from './tisch.js';
import { aufbauBauen } from './aufbau.js';
import { halterBauen, bloeckeBauen, rollwagenBauen } from './zubehoer.js';
import { bestueckungBauen } from './bestueckung.js';
import { gruppe } from './teile.js';

export function modellBauen(s, { deko = true, licht = true } = {}) {
  const mm = gruppe('AST31 (mm)');
  const tisch = tischBauen(s);
  const hub = gruppe('Bewegt mit der Platte', tisch.hub);
  mm.add(tisch.fest, hub);
  if (tisch.mitte) mm.add(tisch.mitte);
  const aufbau = aufbauBauen(s, { licht });
  if (aufbau) hub.add(aufbau.hub);
  const halter = halterBauen(s, deko); if (halter) hub.add(halter);
  const bloecke = bloeckeBauen(s); if (bloecke) hub.add(bloecke.g);
  if (deko && aufbau) hub.add(bestueckungBauen(s, aufbau.boeden));
  const rw = rollwagenBauen(s, deko); if (rw) mm.add(rw);

  const wurzel = new THREE.Group();
  wurzel.name = `AST31${s.antrieb === 'el' ? '-EL' : ''} ${s.breite}x800`;
  mm.scale.setScalar(0.001);
  wurzel.add(mm);

  const [hmin, hmax] = hoehenBereich(s);
  let hoeheJetzt = s.hoehe, schubJetzt = 0;
  const tasten = [];
  hub.traverse(o => { if (o.userData.taste) tasten.push(o); });
  function setHoehe(h) {
    h = Math.max(hmin, Math.min(hmax, h));
    hoeheJetzt = h;
    hub.position.y = h - s.hoehe;
    if (tisch.mitte) tisch.mitte.position.y = (h - hmin) / 2;
    if (tisch.anzeige) tisch.anzeige.setze(anzeigeText(h));
    return h;
  }
  function setSchubladen(t) {
    schubJetzt = t;
    if (!bloecke) return;
    for (const sch of bloecke.schuebe) { sch.obj.position.z = sch.weg * t; sch.mitte.position.z = sch.weg * t / 2; }
    for (const sl of bloecke.schloesser) sl.rotation.z = -Math.PI / 2 * Math.min(1, t * 4);
  }
  setHoehe(s.hoehe);
  const P = PORTALE[s.aufbau];
  return {
    wurzel, setHoehe, setSchubladen, tasten, licht: aufbau?.licht || null,
    get hoehe() { return hoeheJetzt; }, get schub() { return schubJetzt; },
    hatSchubladen: !!bloecke, bereich: [hmin, hmax],
    masse: () => ({ breite: s.breite, tiefe: 800, hoehe: hoeheJetzt, gesamt: hoeheJetzt + (P ? portalUeberPlatte(s.aufbau, s.platte) : 0), last: ANTRIEBE[s.antrieb].last }),
  };
}
