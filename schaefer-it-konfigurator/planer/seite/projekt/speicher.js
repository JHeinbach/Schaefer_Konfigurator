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
export const liste = async () => { await fertigGesichert(); return (await fach('readonly', f => f.getAll())).map(kopf).sort((a, b) => (a.geaendert < b.geaendert ? 1 : -1)); };
export async function holen(id) { await fertigGesichert(); const e = await fach('readonly', f => f.get(id)); return e ? laden(e.projekt) : null; }
export async function sichern(projekt, extra = {}) { const alt = await fach('readonly', f => f.get(projekt.id)); return fach('readwrite', f => f.put({ ...alt, ...extra, id: projekt.id, projekt })); }
export const loeschen = async id => { await fertigGesichert(); return fach('readwrite', f => f.delete(id)); };

let gesichert = null, uhr = 0, laeuft = null;
/** Wartet, bis alles auf dem Datenträger ist, damit Liste und Öffnen nie einen alten Stand zeigen */
const fertigGesichert = async () => { while (laeuft) await laeuft; };
const NOTFALL = 'it-planer.ungesichert';
/** Beim Schließen der Seite bleibt keine Zeit für IndexedDB: Der Stand kommt sofort in den localStorage und beim nächsten Start in die Ablage */
function notieren(p) { try { localStorage.setItem(NOTFALL, JSON.stringify(p)); } catch { /* voll oder privates Fenster: dann bleibt die laufende Sicherung */ } }
async function nachholen() {
  let p = null; try { p = JSON.parse(localStorage.getItem(NOTFALL)); } catch { /* unlesbar */ }
  if (p?.id) { const alt = await fach('readonly', f => f.get(p.id)); if (!alt || !(alt.projekt.geaendert > p.geaendert)) await sichern(p); }
  try { localStorage.removeItem(NOTFALL); } catch { /* privates Fenster */ }
}
/** Sofort sichern; wartet auf eine laufende Sicherung */
export async function jetztSichern() {
  clearTimeout(uhr);
  const p = z.projekt; if (!p || p === gesichert) return fertigGesichert();
  return ablegen(p);
}
/** Eine Sicherung nach der anderen */
function anhaengen(fn) {
  const vorher = laeuft, kette = (async () => { try { await vorher; await fn(); } finally { if (laeuft === kette) laeuft = null; } })();
  laeuft = kette; return kette;
}
const ablegen = p => anhaengen(() => schreiben(p));
function schreiben(p) {
  setzen({ speicher: { ...z.speicher, stand: 'speichert' } });
  return sichern(p).then(() => {
    gesichert = p;
    setzen({ speicher: { ...z.speicher, stand: z.projekt === p ? 'ruhig' : 'aendert', zeit: Date.now() } });
  }).catch(e => { console.error(e); setzen({ speicher: { ...z.speicher, stand: 'fehler' } }); melden('Das Projekt konnte nicht gespeichert werden. Bitte als Datei sichern.', { art: 'fehler' }); });
}
export function automatik() {
  let letztes = null;
  anhaengen(() => nachholen().catch(e => console.error(e)));
  beiAenderung(() => {
    const p = z.projekt, vorher = letztes; letztes = p;
    // Projekt geschlossen oder gewechselt: die letzte Änderung gleich sichern, nicht erst nach der Pause
    if (vorher && vorher.id !== p?.id) { clearTimeout(uhr); if (vorher !== gesichert) ablegen(vorher); }
    if (!p) return;
    if (p === gesichert) return;
    if (z.speicher.stand === 'ruhig') setzen({ speicher: { ...z.speicher, stand: 'aendert' } });
    clearTimeout(uhr); uhr = setTimeout(jetztSichern, 700);
  });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') jetztSichern(); });
  addEventListener('pagehide', () => { if (z.projekt && z.projekt !== gesichert) notieren(z.projekt); });
}
