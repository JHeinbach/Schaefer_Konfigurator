/* Speichern der Projekte in diesem Browser (IndexedDB). Eigentümer: Modul Projekt; Ablage im Team kommt dort dazu.
   liste() → [{ id, name, kunde, ort, status, geaendert, raeume, bild? }] · holen(id) · sichern(projekt, extra?) · loeschen(id)
   automatik(): sichert jede Änderung nach kurzer Pause und meldet den Stand in z.speicher */
import { beiAenderung, melden, setzen, z } from '../zustand.js';
import { laden } from '../../kern/modell.js';

const NAME = 'it-planer', FACH = 'projekte';
let offen;
function db() {
  offen ||= new Promise((ja, nein) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(FACH, { keyPath: 'id' });
    r.onsuccess = () => ja(r.result);
    r.onerror = () => { offen = null; nein(r.error); };
  });
  return offen;
}
async function fach(art, fn) {
  const d = await db();
  return new Promise((ja, nein) => {
    const t = d.transaction(FACH, art), r = fn(t.objectStore(FACH));
    t.oncomplete = () => ja(r?.result); t.onerror = t.onabort = () => nein(t.error);
  });
}
const kopf = e => ({ id: e.id, name: e.projekt.name, kunde: e.projekt.kunde, ort: e.projekt.ort, status: e.projekt.status, geaendert: e.projekt.geaendert, raeume: e.projekt.raeume.length, bild: e.bild || null });
export const liste = async () => (await fach('readonly', f => f.getAll())).map(kopf).sort((a, b) => (a.geaendert < b.geaendert ? 1 : -1));
export async function holen(id) { const e = await fach('readonly', f => f.get(id)); return e ? laden(e.projekt) : null; }
export async function sichern(projekt, extra = {}) { const alt = await fach('readonly', f => f.get(projekt.id)); return fach('readwrite', f => f.put({ ...alt, ...extra, id: projekt.id, projekt })); }
export const loeschen = id => fach('readwrite', f => f.delete(id));

let gesichert = null, uhr = 0, laeuft = null;
/** Sofort sichern; wartet auf eine laufende Sicherung */
export async function jetztSichern() {
  clearTimeout(uhr); await laeuft;
  const p = z.projekt; if (!p || p === gesichert) return;
  setzen({ speicher: { ...z.speicher, stand: 'speichert' } });
  laeuft = sichern(p).then(() => {
    gesichert = p;
    setzen({ speicher: { ...z.speicher, stand: z.projekt === p ? 'ruhig' : 'aendert', zeit: Date.now() } });
  }).catch(e => { console.error(e); setzen({ speicher: { ...z.speicher, stand: 'fehler' } }); melden('Das Projekt konnte nicht gespeichert werden. Bitte als Datei sichern.', { art: 'fehler' }); });
  await laeuft; laeuft = null;
}
export function automatik() {
  let id = null;
  beiAenderung(() => {
    const p = z.projekt; if (!p) { id = null; return; }
    if (p.id !== id) { id = p.id; gesichert = null; }
    if (p === gesichert) return;
    if (z.speicher.stand === 'ruhig') setzen({ speicher: { ...z.speicher, stand: 'aendert' } });
    clearTimeout(uhr); uhr = setTimeout(jetztSichern, 700);
  });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') jetztSichern(); });
}
