/* =====================================================================
   Abgleich mit dem Server (planer/server/projekte.js)
   ---------------------------------------------------------------------
   Jedes Sichern im Browser stößt hier das Hochladen an. Der Server nimmt einen Stand nur an, wenn er auf der letzten Version aufbaut;
   sonst entscheidet der Mensch (konflikt.js). Ohne Verbindung oder Anmeldung bleibt alles im Browser und geht später hinüber.
     anstossen(id, { gleich })     hochladen, sobald Ruhe ist        allesAbgleichen()   nach dem Anmelden und wenn die Verbindung wieder da ist
     nachsehen()                   hat jemand anderes das offene Projekt gespeichert?
     holeProjekt(id)               vom Server → { projekt, eintrag }   freigeben(id, patch)  teilen oder Besitzer ändern
     phaseVon(id)                  '' | 'wartet' | 'laedt' | 'offline' | 'anmelden' | 'konflikt' | 'neu' | 'getrennt' | 'fehler', dazu von, am
   ===================================================================== */
import { laden } from '../../kern/modell.js';
import { api, schluesselSetzen } from '../api.js';
import { ansichtVon, melden, setzen, z } from '../zustand.js';
import * as ablage from './ablage.js';

const RUHE_MS = 2200;
const WIEDER_MS = 30000;

/** Eigene Projekte nach der ersten Änderung von selbst auf dem Server sichern (abschaltbar im Kontomenü) */
export const sichertVonSelbst = () => ansichtVon('allgemein', { sicherung: 'ja' }).sicherung !== 'nein';

/* ---------- Phase je Projekt ---------- */
const phasen = new Map();
const hoerer = new Set();
export const beiPhase = fn => {
  hoerer.add(fn);
  return () => hoerer.delete(fn);
};
export const phaseVon = id => phasen.get(id) || { phase: '' };
export function phaseSetzen(id, phase, mehr = {}) {
  phasen.set(id, { phase, ...mehr });
  for (const f of hoerer) f(id, phasen.get(id));
}

/* ---------- Hochladen ---------- */
export const teamAngaben = e => ({
  version: e.version,
  zugriff: e.zugriff,
  besitzer: e.besitzer?.name || '',
  meins: e.meins,
  verwalten: e.verwalten,
  konto: z.konto?.id || z.konto?.konto?.id || null,
});
/** Liegt das Projekt für das angemeldete Konto auf dem Server? Ein Browser kann von mehreren Konten benutzt werden */
export const gehoert = k => !k.team?.konto || k.team.konto === z.konto?.id;

const uhren = new Map();
const laufend = new Map();
let wiederholer = 0;

export function anstossen(id, { gleich = false } = {}) {
  clearTimeout(uhren.get(id));
  if (['konflikt', 'getrennt'].includes(phaseVon(id).phase)) return Promise.resolve();
  if (gleich) return hochladen(id);
  phaseSetzen(id, 'wartet');
  uhren.set(id, setTimeout(() => hochladen(id), RUHE_MS));
  return Promise.resolve();
}
/** Ein Projekt nach dem anderen, auch über mehrere Fenster hinweg */
function hochladen(id) {
  clearTimeout(uhren.get(id));
  const vorher = laufend.get(id) || Promise.resolve();
  const allein = fn => (navigator.locks ? navigator.locks.request(`it-planer-${id}`, fn) : fn());
  const kette = vorher.catch(() => {}).then(() => allein(() => senden(id))).finally(() => {
    if (laufend.get(id) === kette) laufend.delete(id);
  });
  laufend.set(id, kette);
  return kette;
}

async function senden(id) {
  const e = await ablage.lesen(id);
  if (!e?.kopf || e.kopf.geloescht) return;
  const { kopf, projekt } = e;
  if (!kopf.offen) {
    if (phaseVon(id).phase !== 'neu') phaseSetzen(id, '');
    return;
  }
  if (!z.konto) {
    phaseSetzen(id, kopf.team ? 'anmelden' : '');
    return;
  }
  if (!gehoert(kopf)) {
    phaseSetzen(id, 'getrennt');
    return;
  }
  if (!kopf.team && !sichertVonSelbst()) {
    phaseSetzen(id, '');
    return;
  }
  phaseSetzen(id, 'laedt');
  try {
    const daten = { projekt, kopf: ablage.listenAngaben(kopf) };
    const { eintrag } = kopf.team
      ? await api(`/planer/projekte/${id}`, { methode: 'PUT', daten: { ...daten, basis: kopf.team.version } })
      : await api('/planer/projekte', { methode: 'POST', daten: { ...daten, zugriff: 'ich' } });
    const neu = await ablage.kopfAendern(id, k => ({ ...k, team: teamAngaben(eintrag), offen: k.stempel !== kopf.stempel }));
    phaseSetzen(id, neu?.offen ? 'wartet' : '');
    if (neu?.offen) anstossen(id);
  } catch (x) {
    fehler(id, x);
  }
}

function fehler(id, x) {
  if (x.code === 'offline' || x.status >= 500) {
    phaseSetzen(id, 'offline');
    clearTimeout(wiederholer);
    wiederholer = setTimeout(allesAbgleichen, WIEDER_MS);
  } else if (x.code === 'anmelden') {
    abgelaufen();
    phaseSetzen(id, 'anmelden');
  } else if (x.code === 'veraltet') {
    phaseSetzen(id, 'konflikt', { quelle: 'team', ...x.details });
  } else if (x.code === 'projekt_fehlt' || x.code === 'kennung_vergeben') {
    phaseSetzen(id, 'getrennt');
  } else {
    console.error(x);
    phaseSetzen(id, 'fehler', { text: [x.message, x.hinweis].filter(Boolean).join(' ') });
    melden(`Nicht auf dem Server gesichert: ${x.message}`, { art: 'fehler' });
  }
}
/** Die Sitzung ist zu Ende: lokal geht es weiter */
export function abgelaufen() {
  schluesselSetzen('');
  if (z.konto) setzen({ konto: null });
}

/** Alles nachholen, was der Server noch nicht hat */
export async function allesAbgleichen() {
  clearTimeout(wiederholer);
  if (!z.konto) return;
  const l = await ablage.koepfe();
  for (const k of l) if (k.team && k.offen && !k.geloescht && gehoert(k)) await anstossen(k.id, { gleich: true });
}

/* ---------- Nachsehen, ob jemand anderes gespeichert hat ---------- */
export async function nachsehen(id) {
  if (!z.konto || !navigator.onLine || document.visibilityState !== 'visible') return;
  const k = await ablage.kopf(id);
  if (!k?.team || k.offen || ['konflikt', 'neu', 'laedt', 'wartet', 'getrennt'].includes(phaseVon(id).phase)) return;
  try {
    const s = await api(`/planer/projekte/${id}/stand`);
    const jetzt = await ablage.kopf(id);
    if (!jetzt?.team || jetzt.offen) return;
    if (s.version > jetzt.team.version) phaseSetzen(id, 'neu', { quelle: 'team', von: s.von, vonMir: s.vonMir, am: s.am });
    else {
      if (s.zugriff !== jetzt.team.zugriff) await ablage.kopfAendern(id, x => ({ ...x, team: { ...x.team, zugriff: s.zugriff } }));
      if (phaseVon(id).phase) phaseSetzen(id, '');
    }
  } catch (x) {
    if (x.code === 'offline') phaseSetzen(id, 'offline');
    else if (['anmelden', 'projekt_fehlt'].includes(x.code)) fehler(id, x);
  }
}

/* ---------- Einzelne Wege ---------- */
export async function holeProjekt(id, { abbruch } = {}) {
  const r = await api(`/planer/projekte/${id}`, { abbruch });
  return { projekt: laden(r.projekt), eintrag: r.eintrag };
}

/** Teilen oder übergeben. Liegt das Projekt noch nicht auf dem Server, wird es zuerst abgelegt */
export async function freigeben(id, patch) {
  let k = await ablage.kopf(id);
  if (!k?.team) {
    const e = await ablage.lesen(id);
    const { eintrag } = await api('/planer/projekte', { methode: 'POST', daten: { projekt: e.projekt, kopf: ablage.listenAngaben(e.kopf), zugriff: patch.zugriff || 'ich' } });
    k = await ablage.kopfAendern(id, x => ({ ...x, team: teamAngaben(eintrag), offen: x.stempel !== e.kopf.stempel }));
    if (!patch.besitzer) {
      phaseSetzen(id, '');
      return k;
    }
  }
  const { eintrag } = await api(`/planer/projekte/${id}/zugriff`, { methode: 'PUT', daten: patch });
  if (!eintrag) {
    // Übergeben und nicht geteilt: ab jetzt gehört es jemand anderem
    await ablage.entfernen(id);
    return null;
  }
  k = await ablage.kopfAendern(id, x => ({ ...x, team: { ...teamAngaben(eintrag), version: x.team.version } }));
  phaseSetzen(id, '');
  return k;
}
