/* =====================================================================
   Übliche Kamerastände der Szenen, gemeinsam für Präsentation (regie.js) und Vorschau (vorschau.js)
   ---------------------------------------------------------------------
   baueBlicke(api, projekt, raum) → {
     sicht(x, y, z, { luft, hoch, seite })   der ganze Raum aus dieser Richtung, gespiegelt, damit die Raumtür nicht vor den Racks steht
     schrank(x, y, weit)                     das gezeigte Rack (api.aktuell muss es schon zeigen)
     gang, imGang(längs) → [x, z], gangEnde() → 1 | -1, gangPlatz(ende) → Millimeter vor der Tür
     fuer(szene)                             Stand einer Szene: eigener oder üblicher
     modell(art)                             was dafür auf der Bühne steht: raum | boden | luft | schrank
   }
   ===================================================================== */
import { hauptGang } from '../../kern/zeigen/szenen.js';
import { einpassen } from './fahrt.js';

export const AUGE = 1.62;
const MODELLE = { schrank: 'schrank', luft: 'luft', strom: 'boden' };

export function baueBlicke(api, projekt, raum) {
  const { camera } = api;
  const boden = raum.doppelboden / 1000;
  const gang = hauptGang(projekt, raum);
  const tuer = raum.objekte.find(o => o.art === 'tuer');
  const links = tuer?.wand === 1 ? -1 : 1;
  const kasten = { x0: -raum.breite / 2000, x1: raum.breite / 2000, y0: 0, y1: raum.hoehe / 1000 * 0.86, z0: -raum.tiefe / 2000, z1: raum.tiefe / 2000 };
  const breit = () => camera.aspect > 1.2;
  const sicht = (x, y, z, mehr = {}) => einpassen(api, kasten, { richtung: [x * links, y, z], luft: 1.04, hoch: 0.12, seite: breit() ? 0.07 : 0, ...mehr });
  const schrank = (x, y, weit) => einpassen(api, api.aktuell.kasten, { richtung: [x, y, 1], luft: 1.04 * weit, hoch: 0.02, seite: breit() ? 0.1 : 0, fov: 32 });
  const imGang = laengs => (gang.laengs === 'x' ? [laengs / 1000, gang.mitte / 1000] : [gang.mitte / 1000, laengs / 1000]);
  const gangPlatz = e => (gang.laengs === 'x' ? raum.breite : raum.tiefe) / 2 - (e > 0 ? gang.bis : -gang.von);
  /** Ende des Gangs, durch das die Kamera hineinfährt: das mit mehr Platz, bei Gleichstand das ohne Raumtür */
  function gangEnde() {
    const [r, l] = [gangPlatz(1), gangPlatz(-1)];
    if (Math.abs(r - l) > 200) return r > l ? 1 : -1;
    return tuer && ((gang.laengs === 'x' && tuer.wand === 1) || (gang.laengs === 'z' && tuer.wand === 2)) ? -1 : 1;
  }
  function imKaltgang() {
    const e = gangEnde();
    const innen = imGang((e > 0 ? gang.bis : gang.von) - e * 1150);
    const tief = imGang((e > 0 ? gang.von : gang.bis) + e * 600);
    return { von: [innen[0], boden + AUGE, innen[1]], nach: [tief[0], boden + 1.28, tief[1]], fov: 58 };
  }
  const STAENDE = {
    start: () => sicht(0.72, 0.36, 1, { luft: 1.0, hoch: 0.2 }),
    aufbau: () => sicht(-0.55, 0.6, 1, { luft: 1.02, hoch: 0.16 }),
    ueberblick: () => sicht(-0.45, 0.95, 1, { hoch: 0.16 }),
    gang: () => (gang ? imKaltgang() : sicht(0.55, 0.62, 1)),
    schrank: () => schrank(0.62, 0.2, 1.12),
    luft: () => sicht(-0.35, 0.42, 1, { luft: 0.96, hoch: 0.12 }),
    strom: () => sicht(0.3, 0.32, 1, { luft: 0.86, hoch: 0.06 }),
    grundriss: () => einpassen(api, kasten, { richtung: [0, 1, 0.02], luft: 1.2, fov: 30 }),
    zahlen: () => sicht(0.3, 0.8, 1, { luft: 1.25, hoch: 0 }),
    rundgang: () => sicht(0.55, 0.62, 1),
    frei: () => sicht(0.55, 0.62, 1),
  };
  const fuer = s => (s.kamera && s.art !== 'grundriss' ? { von: s.kamera.von, nach: s.kamera.nach, fov: s.kamera.fov || 38 } : STAENDE[s.art]());
  return { sicht, schrank, gang, imGang, gangEnde, gangPlatz, fuer, modell: art => MODELLE[art] || 'raum' };
}
