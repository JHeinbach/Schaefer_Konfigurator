/* =====================================================================
   Ablage in diesem Browser (IndexedDB)
   ---------------------------------------------------------------------
   Drei Fächer, immer gemeinsam geschrieben:
     projekte  { id, projekt }                          der ganze Inhalt
     koepfe    { id, name, kunde, ort, status, geaendert, raeume, racks, kw, skizze,   Angaben für die Liste, ohne den Inhalt zu laden
                 stempel, offen, team, geloescht, beispiel, staende: [{ nr, name, raeume, racks, kw, beginn, am }] }
     staende   { schluessel, daten }                    Inhalt der älteren Stände
   stempel  ändert sich mit jedem Schreiben. Kennt ein Fenster den Stempel nicht, hat ein anderes Fenster dazwischen gesichert (code 'fenster')
   offen    es gibt Änderungen, die der Server noch nicht hat
   team     { version, zugriff, besitzer, meins, verwalten, konto } sobald das Projekt auf dem Server liegt, sonst null
   ===================================================================== */
import { laden } from '../../kern/modell.js';
import { projektKopf } from '../../kern/projekt/skizze.js';

const NAME = 'it-planer';
const FASSUNG = 2;
export const STAENDE_MAX = 20;
export const PAPIERKORB_TAGE = 30;
const ABSCHNITT_MS = 10 * 60 * 1000;

let offen = null;
function db() {
  offen ||= new Promise((ja, nein) => {
    const r = indexedDB.open(NAME, FASSUNG);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('projekte')) d.createObjectStore('projekte', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('koepfe')) d.createObjectStore('koepfe', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('staende')) d.createObjectStore('staende', { keyPath: 'schluessel' });
    };
    r.onblocked = () => {
      nein(Object.assign(new Error('Der IT-Planer ist noch in einem älteren Fenster offen. Bitte dieses Fenster schließen und neu laden.'), { code: 'blockiert' }));
    };
    r.onsuccess = () => {
      const d = r.result;
      d.onversionchange = () => {
        d.close();
        offen = null;
      };
      ja(d);
    };
    r.onerror = () => nein(r.error);
  });
  offen.catch(() => {
    offen = null;
  });
  return offen;
}

/** Eine Anfrage als Promise, nur innerhalb von vorgang() */
export const frage = r => new Promise((ja, nein) => {
  r.onsuccess = () => ja(r.result);
  r.onerror = () => nein(r.error);
});

/** Alles in fn gelingt zusammen oder gar nicht. fn bekommt fach(name) */
export async function vorgang(faecher, art, fn) {
  const d = await db();
  return new Promise((ja, nein) => {
    const t = d.transaction(faecher, art);
    let ergebnis;
    let fehler = null;
    t.oncomplete = () => ja(ergebnis);
    t.onerror = () => nein(fehler || t.error);
    t.onabort = () => nein(fehler || t.error || new Error('Abgebrochen'));
    Promise.resolve(fn(name => t.objectStore(name))).then(x => {
      ergebnis = x;
    }, e => {
      fehler = e;
      try {
        t.abort();
      } catch {
        nein(e);
      }
    });
  });
}

/* ---------- Köpfe ---------- */
/** Angaben zur Liste; ein Rechenfehler darf das Sichern nie verhindern */
function kopfVon(p) {
  let k = { raeume: p.raeume.length, racks: 0, kw: 0, skizze: null };
  try {
    k = projektKopf(p);
  } catch (e) {
    console.error('Kopf des Projekts:', e);
  }
  return { id: p.id, name: p.name, kunde: p.kunde, ort: p.ort, status: p.status, geaendert: p.geaendert, ...k };
}
export const listenAngaben = k => ({ raeume: k.raeume, racks: k.racks, kw: k.kw, skizze: k.skizze });
const neuerStempel = () => globalThis.crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;

/** Alle Köpfe. Projekte aus der ersten Fassung des Planers haben noch keinen, er wird hier ergänzt */
export async function koepfe() {
  const { l, ohne } = await vorgang(['projekte', 'koepfe'], 'readonly', async fach => {
    const alle = await frage(fach('koepfe').getAll());
    const da = new Set(alle.map(k => k.id));
    const fehlen = (await frage(fach('projekte').getAllKeys())).filter(id => !da.has(id));
    return { l: alle, ohne: await Promise.all(fehlen.map(id => frage(fach('projekte').get(id)))) };
  });
  for (const e of ohne) {
    try {
      const k = { ...kopfVon(laden(e.projekt)), stempel: neuerStempel(), offen: true, team: null, geloescht: null, beispiel: '', staende: [] };
      await vorgang(['koepfe'], 'readwrite', fach => frage(fach('koepfe').put(k)));
      l.push(k);
    } catch (x) {
      console.error('Projekt nicht lesbar:', e.id, x);
    }
  }
  const alt = l.filter(k => k.geloescht && Date.now() - new Date(k.geloescht).getTime() > PAPIERKORB_TAGE * 86400000);
  for (const k of alt) await entfernen(k.id);
  return l.filter(k => !alt.includes(k));
}

/** { kopf, projekt } oder null */
export async function lesen(id) {
  const [e, k] = await vorgang(['projekte', 'koepfe'], 'readonly', fach => Promise.all([frage(fach('projekte').get(id)), frage(fach('koepfe').get(id))]));
  if (!e) return null;
  if (!k) return { projekt: laden(e.projekt), kopf: (await koepfe()).find(x => x.id === id) || null };
  return { projekt: laden(e.projekt), kopf: k };
}
export const kopf = id => vorgang(['koepfe'], 'readonly', fach => frage(fach('koepfe').get(id)));

/** Nur Angaben am Kopf ändern: fn(alt) → neu oder null (nichts tun). Der Stempel bleibt, der Inhalt ist derselbe */
export const kopfAendern = (id, fn) => vorgang(['koepfe'], 'readwrite', async fach => {
  const alt = await frage(fach('koepfe').get(id));
  const neu = alt && fn(alt);
  if (neu) await frage(fach('koepfe').put(neu));
  return neu || alt || null;
});

/* ---------- Stände ---------- */
const bereich = id => IDBKeyRange.bound(`${id}|`, `${id}|~`);
const schluessel = (id, nr) => `${id}|${String(nr).padStart(8, '0')}`;

/** Stand zum Kopf k ablegen. Rückgabe: die neue Liste der Stände, neuester zuletzt */
async function standDazu(fach, p, k, name = '') {
  const alle = k.staende || [];
  const letzter = alle.at(-1);
  const jetzt = Date.now();
  // Wie auf dem Server: kurz hintereinander Gesichertes wird ein Stand, der erste und alle benannten bleiben
  const zusammen = alle.length > 1 && letzter.name === name && jetzt - letzter.beginn < ABSCHNITT_MS;
  const nr = zusammen ? letzter.nr : (letzter?.nr || 0) + 1;
  await frage(fach('staende').put({ schluessel: schluessel(p.id, nr), daten: p }));
  let l = [...(zusammen ? alle.slice(0, -1) : alle), { nr, name, raeume: k.raeume, racks: k.racks, kw: k.kw, beginn: zusammen ? letzter.beginn : jetzt, am: jetzt }];
  const zuViele = new Set(l.filter(s => !s.name).slice(0, -STAENDE_MAX).map(s => s.nr));
  for (const x of zuViele) await frage(fach('staende').delete(schluessel(p.id, x)));
  return l.filter(s => !zuViele.has(s.nr));
}
/** Neueste zuerst, ohne Inhalt */
export const staende = async id => [...((await kopf(id))?.staende || [])].reverse();
export async function standLesen(id, nr) {
  const s = await vorgang(['staende'], 'readonly', fach => frage(fach('staende').get(schluessel(id, nr))));
  if (!s) throw new Error('Diesen Stand gibt es nicht mehr.');
  return laden(s.daten);
}
export const standBenennen = (id, nr, name) => kopfAendern(id, k => ({ ...k, staende: (k.staende || []).map(s => (s.nr === nr ? { ...s, name } : s)) }));
/** Einen Stand festhalten, ohne das Projekt selbst zu ändern */
export function standSichern(p, name) {
  const angaben = kopfVon(p);
  return vorgang(['koepfe', 'staende'], 'readwrite', async fach => {
    const k = await frage(fach('koepfe').get(p.id));
    if (!k) return;
    const l = await standDazu(fach, p, { ...angaben, staende: k.staende }, name);
    await frage(fach('koepfe').put({ ...k, staende: l }));
  });
}

/* ---------- Schreiben ---------- */
/** Projekt ablegen. bekannt = Stempel, den dieses Fenster zuletzt gesehen hat; undefined schreibt ohne Vergleich.
    mehr überschreibt Angaben am Kopf (team, offen, beispiel, geloescht, geaendert). Rückgabe: der neue Kopf, neu = das Projekt gab es hier noch nicht */
export function schreiben(p, { bekannt, mehr = {}, stand = true } = {}) {
  const angaben = kopfVon(p);
  return vorgang(['projekte', 'koepfe', 'staende'], 'readwrite', async fach => {
    const alt = await frage(fach('koepfe').get(p.id));
    if (alt && bekannt !== undefined && alt.stempel !== bekannt) {
      throw Object.assign(new Error('Ein anderes Fenster hat dieses Projekt inzwischen gesichert.'), { code: 'fenster', kopf: alt });
    }
    const k = { team: null, geloescht: null, beispiel: '', staende: [], ...alt, ...angaben, geaendert: new Date().toISOString(), offen: true, ...mehr, stempel: neuerStempel() };
    if (stand) k.staende = await standDazu(fach, p, k);
    await frage(fach('projekte').put({ id: p.id, projekt: p }));
    await frage(fach('koepfe').put(k));
    return { kopf: k, neu: !alt };
  });
}

export const entfernen = id => vorgang(['projekte', 'koepfe', 'staende'], 'readwrite', async fach => {
  await frage(fach('projekte').delete(id));
  await frage(fach('koepfe').delete(id));
  await frage(fach('staende').delete(bereich(id)));
});
