/* =====================================================================
   Fotos des Raums in 3D, bis 4K. Die Szene gibt es nur einmal: danach steht die Kamera wieder, wo sie war
   ---------------------------------------------------------------------
   BLICKE                         [{ id, name, gang }] feste Standpunkte (gleiche wie in der Präsentation, zeigen/blicke.js)
   blickeFuer(p, raum)            nur, was es in diesem Raum gibt
   HINTERGRUND                    weiss | studio (heller Verlauf) | ohne (durchsichtig)
   foto(p, raum, { blick, breite, hoehe, hintergrund, typ, guete, nah }) → Blob
     blick   Kennung aus BLICKE oder ein Stand { von, nach, fov } in Metern
     nah     true: Schränke in der Nähe in voller Genauigkeit
   mitBuehne(p, raum, fn)         führt fn(api) aus und stellt Kamera und Öffnungswinkel danach zurück
   merken(api) → zurückstellen(), blickStellen(api, p, raum, blick), fotoJetzt(api, o)   dasselbe in Schritten, für die Dialoge
   ===================================================================== */
import { hauptGang } from '../../kern/zeigen/szenen.js';
import { baueBlicke } from '../zeigen/blicke.js';
import { luftholen } from './lauf.js';

export const BLICKE = [
  { id: 'start', name: 'Von vorn' }, { id: 'ueberblick', name: 'Von oben' }, { id: 'hinten', name: 'Von hinten' }, { id: 'seite', name: 'Von der Seite' },
  { id: 'gang', name: 'Im Gang', gang: true }, { id: 'oben', name: 'Draufsicht' },
];
export const HINTERGRUND = { weiss: 'Weiß', studio: 'Studio', ohne: 'Keiner' };
export const blickeFuer = (p, raum) => BLICKE.filter(b => !b.gang || hauptGang(p, raum));

function standZu(b, blick) {
  if (typeof blick === 'object') return blick;
  if (blick === 'hinten') return b.sicht(-0.72, 0.5, -1, { luft: 1.0, hoch: 0.05, seite: 0 });
  if (blick === 'seite') return b.sicht(1, 0.62, 0.18, { luft: 1.0, hoch: 0.05, seite: 0 });
  if (blick === 'oben') return b.fuer({ art: 'grundriss' });
  if (blick === 'start') return b.sicht(0.72, 0.42, 1, { luft: 0.98, hoch: 0.06, seite: 0 });
  if (blick === 'ueberblick') return b.sicht(-0.45, 0.95, 1, { luft: 1.0, hoch: 0.04, seite: 0 });
  return b.fuer({ art: blick });
}

/** Kamera stellen, ohne Fahrt. OrbitControls begrenzt den Winkel nach unten, deshalb direkt */
export function stellen(api, { von, nach, fov = 38 }, seiten) {
  api.camera.fov = fov;
  if (seiten) api.camera.aspect = seiten;
  api.camera.position.set(...von);
  api.lenkung.target.set(...nach);
  api.camera.lookAt(...nach);
  api.camera.updateProjectionMatrix();
  api.camera.updateMatrixWorld(true);
}

/** Kamera merken → Funktion, die alles zurückstellt */
export function merken(api) {
  const { camera, lenkung } = api;
  const vorher = { ort: camera.position.clone(), ziel: lenkung.target.clone(), aspect: camera.aspect, fov: camera.fov, daempfung: lenkung.enableDamping };
  lenkung.enableDamping = false;
  return () => {
    lenkung.enableDamping = vorher.daempfung;
    camera.aspect = vorher.aspect;
    camera.fov = vorher.fov;
    camera.position.copy(vorher.ort);
    lenkung.target.copy(vorher.ziel);
    camera.updateProjectionMatrix();
    lenkung.update();
    api.neuZeichnen(true);
  };
}
export async function mitBuehne(p, raum, fn, ansicht = {}) {
  const { api } = (await import('../szene/motor.js')).holeMotor();
  const zurueck = merken(api);
  api.raumZeigen(p, raum, ansicht);
  try { return await fn(api); } finally { zurueck(); }
}
/** Schränke in der Nähe der Kamera in voller Genauigkeit bauen, höchstens so lange */
export async function naheBauen(api, ms = 12000) {
  const ende = performance.now() + ms;
  while (performance.now() < ende) {
    const { offen, anders } = api.nah.pflegen(api.camera, { bauen: true });
    if (!offen && !anders) break;
    await luftholen();
  }
  api.renderer.shadowMap.needsUpdate = true;
}

/** Durchsichtiges Bild auf den gewünschten Grund legen */
async function aufGrund(blob, grund, typ, guete) {
  if (grund === 'ohne' && typ === 'image/png') return blob;
  const bild = await createImageBitmap(blob);
  const c = Object.assign(document.createElement('canvas'), { width: bild.width, height: bild.height });
  const x = c.getContext('2d');
  if (grund === 'studio') {
    const g = x.createLinearGradient(0, 0, 0, bild.height);
    g.addColorStop(0, '#F4F5F6');
    g.addColorStop(1, '#E2E4E6');
    x.fillStyle = g;
  } else x.fillStyle = '#FFFFFF';
  x.fillRect(0, 0, bild.width, bild.height);
  x.drawImage(bild, 0, 0);
  bild.close();
  return new Promise((ja, nein) => { c.toBlob(b => (b ? ja(b) : nein(new Error('Das Bild ließ sich nicht sichern.'))), typ, guete); });
}

/** Einen festen Blick einstellen, im Seitenverhältnis des Fensters */
export function blickStellen(api, p, raum, blick) {
  stellen(api, standZu(baueBlicke(api, p, raum), blick));
  api.neuZeichnen(true);
}
/** Bild vom jetzigen Stand der Kamera */
export async function fotoJetzt(api, { breite, hoehe, hintergrund = 'studio', typ = 'image/jpeg', guete = 0.92, nah = true }) {
  if (nah) await naheBauen(api);
  return aufGrund(await api.foto({ breite, hoehe, hintergrund: null }), hintergrund, typ, guete);
}
export async function fotoAuf(api, p, raum, { blick = 'start', breite = 1920, hoehe = 1080, ...mehr } = {}) {
  api.camera.aspect = breite / hoehe;
  stellen(api, standZu(baueBlicke(api, p, raum), blick), breite / hoehe);
  return fotoJetzt(api, { breite, hoehe, ...mehr });
}
export const foto = (p, raum, o = {}) => mitBuehne(p, raum, api => fotoAuf(api, p, raum, o));
