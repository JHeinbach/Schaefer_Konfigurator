/* =====================================================================
   Speichern der Projekte: jede Änderung von selbst, zuerst in diesem Browser (ablage.js), dann auf dem Server (team.js)
   ---------------------------------------------------------------------
   Für die Hülle (app.js):
     holen(id) → Projekt oder null     sichern(projekt)     loeschen(id)     liste()     jetztSichern()     automatik()
   Für das Modul Projekt:
     eintraege({ papierkorb }) → { lokal, team, fehler }   Browser und Server getrennt; zusammenfuehren(lokal, team) macht eine Liste daraus
     aendern(id, fn) · kopieren(id) · zurueckholen(e) · endgueltig(e) · neuLaden(id) · alsKopie(id) · verpasst() · beiListe(fn)
   z.speicher = { stand: ruhig | aendert | speichert | fehler, wo: lokal | team, zeit, phase, von, am }; phase siehe team.js
   ===================================================================== */
import { beiAenderung, melden, projektOeffnen, setzen, z } from '../zustand.js';
import { laden, neueId } from '../../kern/modell.js';
import { api, schluessel } from '../api.js';
import * as ablage from './ablage.js';
import * as team from './team.js';

const PAUSE_MS = 700;
const NACHSEHEN_MS = 20000;
const WARTEN_MS = 6000;
const NOTFALL = 'it-planer.ungesichert';

/* ---------- Was dieses Fenster weiß ---------- */
/** Stempel des Stands, auf dem dieses Fenster aufbaut, je Projekt */
const stempel = new Map();
/** Zuletzt gesicherter Stand je Projekt. Rückgängig holt ältere Objekte zurück, darum zählt nur genau dieses */
const letzter = new Map();
const gesichert = p => letzter.get(p.id) === p;
const kanal = 'BroadcastChannel' in globalThis ? new BroadcastChannel('it-planer') : null;
const listenHoerer = new Set();
/** Aufrufen, wenn sich an der Liste etwas geändert haben kann, auch in einem anderen Fenster → Abmeldefunktion */
export const beiListe = fn => {
  listenHoerer.add(fn);
  return () => listenHoerer.delete(fn);
};
const bekanntgeben = id => {
  kanal?.postMessage({ id, stempel: stempel.get(id) || null });
  for (const f of listenHoerer) f(id);
};
const merken = (p, k) => {
  letzter.set(p.id, p);
  stempel.set(p.id, k.stempel);
  return p;
};

/* ---------- Anzeige ---------- */
let zustand = { stand: 'ruhig', zeit: null };
async function zeigen(patch = {}) {
  zustand = { ...zustand, ...patch };
  const id = z.projekt?.id;
  const ph = id ? team.phaseVon(id) : { phase: '' };
  setzen({ speicher: { ...zustand, wo: z.speicher.wo, ...ph } });
  if (!id) return;
  const k = await ablage.kopf(id).catch(() => null);
  const wo = k?.team ? 'team' : 'lokal';
  if (z.projekt?.id === id && z.speicher.wo !== wo) setzen({ speicher: { ...z.speicher, wo } });
}

/* ---------- Eine Sicherung nach der anderen ---------- */
let uhr = 0;
let laeuft = null;
function anhaengen(fn) {
  const vorher = laeuft;
  const kette = (async () => {
    try {
      await vorher;
    } catch { /* der vorige Fehler ist schon gemeldet */ }
    try {
      return await fn();
    } finally {
      if (laeuft === kette) laeuft = null;
    }
  })();
  laeuft = kette;
  return kette;
}
/** Wartet, bis alles auf dem Datenträger ist, damit Liste und Öffnen nie einen alten Stand zeigen */
async function ruhe() {
  while (laeuft) await laeuft.catch(() => {});
}

/* ---------- Schließen ohne Zeit zum Sichern ---------- */
/** Beim Schließen der Seite bleibt keine Zeit für IndexedDB: Der Stand kommt sofort in den localStorage und beim nächsten Start in die Ablage */
function notieren(p) {
  try {
    localStorage.setItem(NOTFALL, JSON.stringify({ projekt: p, stempel: stempel.get(p.id) || null }));
  } catch { /* voll oder privates Fenster: dann bleibt die laufende Sicherung */ }
}
async function nachholen() {
  let e = null;
  try {
    e = JSON.parse(localStorage.getItem(NOTFALL));
    localStorage.removeItem(NOTFALL);
  } catch { /* unlesbar oder privates Fenster */ }
  if (!e) return;
  const p = laden(e.projekt || e);
  const k = await ablage.kopf(p.id);
  if (!k || (e.stempel ? k.stempel === e.stempel : k.geaendert < p.geaendert)) await ablage.schreiben(p);
  else if (!e.stempel) return;
  else await ablage.standSichern(p, 'Beim Schließen noch nicht gesichert');
}
let bereit = null;
/** Vor dem ersten Lesen das Liegengebliebene ablegen */
const anfang = () => (bereit ||= nachholen().catch(e => console.error(e)));

/* ---------- Schreiben ---------- */
async function schreiben(p, mehr) {
  const r = await ablage.schreiben(p, { bekannt: stempel.get(p.id), mehr });
  merken(p, r.kopf);
  bekanntgeben(p.id);
  return r;
}
/** Das offene Projekt sichern */
async function ablegen(p) {
  if (gesichert(p)) return;
  await zeigen({ stand: 'speichert' });
  try {
    // Wer an einem Beispiel weiterarbeitet, hat ein eigenes Projekt
    const { neu, kopf } = await schreiben(p, { beispiel: '' });
    await zeigen({ stand: z.projekt && z.projekt !== p && z.projekt.id === p.id ? 'aendert' : 'ruhig', zeit: Date.now() });
    // Ein eben erst angelegtes Projekt bleibt im Browser, bis jemand daran arbeitet
    if (kopf.team || !neu) team.anstossen(p.id);
  } catch (e) {
    if (e.code === 'fenster') {
      // Nichts überschreiben, aber auch nichts verlieren: der Stand dieses Fensters kommt in den Verlauf
      await ablage.standSichern(p, 'Aus einem zweiten Fenster').catch(x => console.error(x));
      letzter.set(p.id, p);
      await zeigen({ stand: 'ruhig' });
      if (team.phaseVon(p.id).phase !== 'konflikt') team.phaseSetzen(p.id, 'konflikt', { quelle: 'fenster', am: e.kopf.geaendert });
      return;
    }
    console.error(e);
    await zeigen({ stand: 'fehler' });
    melden(e.code === 'blockiert' ? e.message : 'Das Projekt konnte nicht gespeichert werden. Bitte als Datei sichern.', { art: 'fehler' });
  }
}
/** Sofort sichern und hochladen (⌘S). still: nur hochladen, was schon auf dem Server liegt (Fenster geht in den Hintergrund) */
export async function jetztSichern({ still = false } = {}) {
  clearTimeout(uhr);
  const p = z.projekt;
  if (!p) return ruhe();
  if (gesichert(p)) await ruhe();
  else await anhaengen(() => ablegen(p));
  const k = await ablage.kopf(p.id);
  if (k?.offen && (k.team || !still)) await team.anstossen(p.id, { gleich: true });
  return undefined;
}
/** Projekt ablegen, das gerade nicht offen ist. mehr: Angaben am Kopf (beispiel) */
export async function sichern(p, mehr) {
  await anfang();
  return anhaengen(async () => {
    const { kopf } = await schreiben(p, mehr);
    if (kopf.team) team.anstossen(p.id, { gleich: true });
    return p;
  });
}

/* ---------- Lesen ---------- */
let verpasstes = null;
/** Kennung aus der Adresse, die hier niemand kennt: vielleicht liegt das Projekt im Team */
export const verpasst = () => verpasstes;
const nichtGefunden = id => {
  verpasstes = id;
  for (const f of listenHoerer) f(id);
  return null;
};
export const verpasstVergessen = () => {
  verpasstes = null;
};

const mitUhr = async fn => {
  const ab = new AbortController();
  const t = setTimeout(() => ab.abort(), WARTEN_MS);
  try {
    return await fn(ab.signal);
  } catch (e) {
    throw e.name === 'AbortError' ? Object.assign(new Error('Der Server antwortet nicht.'), { code: 'offline' }) : e;
  } finally {
    clearTimeout(t);
  }
};
/** Stand des Servers übernehmen und in den Browser legen */
async function vomServer(id) {
  const { projekt, eintrag } = await mitUhr(abbruch => team.holeProjekt(id, { abbruch }));
  const { kopf } = await ablage.schreiben(projekt, { mehr: { team: team.teamAngaben(eintrag), offen: false, geloescht: null, geaendert: eintrag.geaendert }, stand: false });
  merken(projekt, kopf);
  team.phaseSetzen(id, '');
  bekanntgeben(id);
  return projekt;
}

/** Projekt zum Öffnen holen: aus dem Browser, vorher mit dem Server abgeglichen, wenn es dort liegt. Unbekannt = null */
export async function holen(id) {
  await anfang();
  await ruhe();
  const e = await ablage.lesen(id);
  const hier = e && !e.kopf?.geloescht ? e : null;
  const fremd = Boolean(hier && z.konto && !team.gehoert(hier.kopf));
  if (schluessel() && (!hier || (hier.kopf.team && !hier.kopf.offen && !fremd))) {
    try {
      return await vomServer(id);
    } catch (x) {
      if (x.code === 'anmelden') team.abgelaufen();
      if (!hier) return nichtGefunden(id);
      team.phaseSetzen(id, x.code === 'offline' ? 'offline' : x.code === 'anmelden' ? 'anmelden' : x.code === 'projekt_fehlt' ? 'getrennt' : '');
    }
  } else if (hier) {
    team.phaseSetzen(id, fremd ? 'getrennt' : hier.kopf.team && !z.konto && !schluessel() ? 'anmelden' : '');
    if (hier.kopf.team && hier.kopf.offen && !fremd) team.anstossen(id);
  }
  if (!hier) return nichtGefunden(id);
  return merken(hier.projekt, hier.kopf);
}

const ausKopf = k => ({
  id: k.id, name: k.name, kunde: k.kunde, ort: k.ort, status: k.status, geaendert: k.geaendert, raeume: k.raeume, racks: k.racks, kw: k.kw, skizze: k.skizze,
  hier: true, offen: Boolean(k.offen), team: k.team, geloescht: k.geloescht, beispiel: k.beispiel,
});
const ausTeam = e => ({
  id: e.id, name: e.name, kunde: e.kunde, ort: e.ort, status: e.status, geaendert: e.geaendert, raeume: e.raeume, racks: e.racks, kw: e.kw, skizze: e.skizze,
  hier: false, offen: false, team: team.teamAngaben(e), von: e.von, vonMir: e.vonMir, geloescht: e.geloescht, beispiel: '',
});
const neuesteZuerst = l => l.sort((a, b) => (a.geaendert < b.geaendert ? 1 : -1));

export async function lokaleEintraege({ papierkorb = false } = {}) {
  await anfang();
  await ruhe();
  const l = (await ablage.koepfe()).filter(k => Boolean(k.geloescht) === papierkorb);
  // Team-Projekte eines anderen Kontos gehören nicht in diese Liste
  return neuesteZuerst(l.filter(k => !z.konto || team.gehoert(k)).map(ausKopf));
}
export async function teamEintraege({ papierkorb = false } = {}) {
  const { projekte } = await api(`/planer/projekte${papierkorb ? '?papierkorb=1' : ''}`);
  return projekte.map(ausTeam);
}
/** Eine Liste aus beiden: der Server kennt den neuesten Stand, außer hier liegen Änderungen, die er noch nicht hat */
export function zusammenfuehren(lokal, vomTeam) {
  if (!vomTeam) return lokal;
  const je = new Map(vomTeam.map(e => [e.id, e]));
  const l = lokal.map(e => {
    const s = je.get(e.id);
    je.delete(e.id);
    if (!s) return e;
    return e.offen ? { ...e, team: s.team, von: s.von, vonMir: s.vonMir } : { ...s, hier: true };
  });
  return neuesteZuerst([...l, ...je.values()]);
}
export const liste = () => lokaleEintraege();

/* ---------- Ändern, ohne zu öffnen ---------- */
async function brauche(id) {
  const p = await holen(id);
  if (!p) throw new Error('Dieses Projekt ist gerade nicht erreichbar.');
  return p;
}
export async function aendern(id, fn) {
  const p = await brauche(id);
  const neu = fn(p);
  if (neu !== p) await sichern(neu);
  return neu;
}
const kopieName = name => `${name.replace(/ \(Kopie\)$/, '').slice(0, 110)} (Kopie)`;
export const alsNeues = (p, name = kopieName(p.name)) => ({ ...structuredClone(p), id: neueId('p'), name, angelegt: new Date().toISOString(), geaendert: new Date().toISOString() });
export async function kopieren(id) {
  const neu = alsNeues(await brauche(id));
  await sichern(neu);
  team.anstossen(neu.id);
  return neu;
}

/* ---------- Papierkorb ---------- */
export async function loeschen(id) {
  await anfang();
  await ruhe();
  const k = await ablage.kopf(id);
  if (!k || k.team) {
    await api(`/planer/projekte/${id}`, { methode: 'DELETE' });
    if (k) await ablage.entfernen(id);
  } else await ablage.kopfAendern(id, x => ({ ...x, geloescht: new Date().toISOString() }));
  stempel.delete(id);
  bekanntgeben(id);
}
export async function zurueckholen(e) {
  if (e.hier) await ablage.kopfAendern(e.id, x => ({ ...x, geloescht: null }));
  else await api(`/planer/projekte/${e.id}/wiederherstellen`, { methode: 'POST' });
  bekanntgeben(e.id);
}
export async function endgueltig(e) {
  if (e.hier) await ablage.entfernen(e.id);
  else await api(`/planer/projekte/${e.id}?endgueltig=1`, { methode: 'DELETE' });
  bekanntgeben(e.id);
}

/* ---------- Zwei Stände ---------- */
/** Den anderen Stand öffnen. Eigenes, was noch nirgends liegt, kommt vorher in den Verlauf */
export async function neuLaden(id) {
  clearTimeout(uhr);
  await ruhe();
  const { quelle } = team.phaseVon(id);
  const mein = z.projekt?.id === id ? z.projekt : null;
  const k = await ablage.kopf(id);
  if (mein && (!gesichert(mein) || (quelle === 'team' && k?.offen))) await ablage.standSichern(mein, 'Eigener Stand vor dem Neuladen');
  let p;
  if (quelle === 'fenster' || !k?.team) {
    const e = await ablage.lesen(id);
    p = merken(e.projekt, e.kopf);
    team.phaseSetzen(id, '');
    if (e.kopf.team && e.kopf.offen) team.anstossen(id);
  } else p = await vomServer(id);
  projektOeffnen(p, { raumId: p.raeume.some(r => r.id === z.raumId) ? z.raumId : undefined, modul: z.modul });
  return p;
}
/** Den eigenen Stand als neues Projekt weiterführen; das bisherige zeigt wieder den Stand der anderen */
export async function alsKopie(id) {
  clearTimeout(uhr);
  await ruhe();
  const { quelle } = team.phaseVon(id);
  const neu = alsNeues(z.projekt?.id === id ? z.projekt : (await ablage.lesen(id)).projekt);
  await sichern(neu);
  team.anstossen(neu.id);
  const ziel = { raumId: z.raumId, modul: z.modul };
  projektOeffnen(neu, ziel);
  await ruhe();
  if (quelle !== 'fenster') await vomServer(id).catch(e => console.error(e));
  team.phaseSetzen(id, '');
  return neu;
}
/* ---------- Abmelden ---------- */
/** Nach dem Abmelden bleibt nichts vom Team im Browser, außer es ist noch nicht übertragen. Rückgabe: Namen der gebliebenen */
export async function teamAusBrowser() {
  await ruhe();
  const l = (await ablage.koepfe()).filter(k => k.team);
  for (const k of l) {
    if (k.offen) continue;
    await ablage.entfernen(k.id);
    stempel.delete(k.id);
  }
  bekanntgeben(null);
  return l.filter(k => k.offen).map(k => k.name);
}

/* ---------- Automatik ---------- */
export function automatik() {
  let letztes = z.projekt;
  let konto = z.konto;
  anfang();
  zeigen();

  beiAenderung(() => {
    // /api/planer/ich antwortet mit { konto }; die Hülle legt die ganze Antwort ab
    if (z.konto?.konto) {
      setzen({ konto: z.konto.konto });
      return;
    }
    if (z.konto !== konto) {
      konto = z.konto;
      if (konto) team.allesAbgleichen();
      bekanntgeben(null);
    }
    const p = z.projekt;
    const vorher = letztes;
    if (p === vorher) return;
    letztes = p;
    // Projekt geschlossen oder gewechselt: die letzte Änderung gleich sichern, nicht erst nach der Pause
    if (vorher && vorher.id !== p?.id) {
      clearTimeout(uhr);
      if (!gesichert(vorher)) anhaengen(() => ablegen(vorher));
      zustand = { stand: 'ruhig', zeit: null };
    }
    if (!p) return;
    if (gesichert(p)) {
      zeigen({ stand: 'ruhig' });
      return;
    }
    if (zustand.stand !== 'aendert') zeigen({ stand: 'aendert' });
    clearTimeout(uhr);
    uhr = setTimeout(() => {
      const q = z.projekt;
      if (q) anhaengen(() => ablegen(q));
    }, PAUSE_MS);
  });

  team.beiPhase(id => {
    if (id === z.projekt?.id) zeigen();
    for (const f of listenHoerer) f(id);
  });
  kanal?.addEventListener('message', ({ data }) => {
    for (const f of listenHoerer) f(data.id);
    const p = z.projekt;
    if (!p || p.id !== data.id || !data.stempel || stempel.get(p.id) === data.stempel) return;
    // Nur ansehen: Hinweis. Wer hier weiterarbeitet, bekommt beim Sichern die Wahl
    if (gesichert(p) && team.phaseVon(p.id).phase !== 'konflikt') team.phaseSetzen(p.id, 'neu', { quelle: 'fenster', am: new Date().toISOString() });
  });

  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') jetztSichern({ still: true });
    else if (z.projekt) team.nachsehen(z.projekt.id);
  });
  addEventListener('pagehide', () => {
    if (z.projekt && !gesichert(z.projekt)) notieren(z.projekt);
  });
  addEventListener('online', () => team.allesAbgleichen());
  addEventListener('offline', () => {
    if (z.projekt && z.speicher.wo === 'team') team.phaseSetzen(z.projekt.id, 'offline');
  });
  setInterval(() => {
    if (z.projekt) team.nachsehen(z.projekt.id);
  }, NACHSEHEN_MS);
}
