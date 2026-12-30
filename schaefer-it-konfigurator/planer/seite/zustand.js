/* =====================================================================
   Zustand des IT-Planers: ein Stand für alle Module
   ---------------------------------------------------------------------
   z                     aktueller Stand (nur lesen, siehe START unten)
   setzen(patch)         Ansichtswerte ändern (Modul, Raum, Auswahl …), ohne Rückgängig
   useZ(fn)              Auswahl aus dem Stand; die Komponente zeichnet nur neu, wenn sich das Ergebnis ändert (flacher Vergleich)
   tun(name, args, o)    Befehl aus kern/befehle.js ausführen. o.zusammen = 'schlüssel': gleiche Schritte kurz hintereinander zu einem Rückgängig
                         zusammenfassen (Ziehen, Tippen); '#kennung' fasst verschiedene Befehle einer Handlung zusammen; o.werfen: Fehler nicht als Meldung zeigen, sondern werfen. Rückgabe: Wert des Befehls (neue Kennung)
   tunListe(liste, o)    mehrere Befehle [{ name, args }] als ein Schritt
   rueck(), vor()        Rückgängig und Wiederholen
   projektOeffnen(p, o)  Projekt anzeigen, Verlauf leeren
   waehlen(e, o)         Auswahl setzen: { art, id } oder Liste; o.dazu = umschalten (mit Umschalttaste)
   ansichtVon(m, v), ansichtSetzen(m, patch)   Darstellung je Modul, bleibt im Browser gespeichert
   melden(text, o)       kurze Meldung; o.art 'fehler', o.knopf { text, tun }
   dialog(Komp, props)   Dialog öffnen → Promise mit dem Wert, den die Komponente an props.zu(wert) gibt (null = abgebrochen)
   aktion({ id, … })     Eintrag für die Befehlssuche anmelden → Abmeldefunktion
   ===================================================================== */
import { useEffect, useReducer, useRef } from '../vendor/preact.js';
import { ausfuehren, ausfuehrenListe, BEFEHLE } from '../kern/befehle.js';
import { einbauVon, objektVon, platzVon, raumVon, reiheVon, schrankVon } from '../kern/modell.js';

const ABLAGE = 'it-planer-ansicht';
const SCHRITTE = 200;
const ZUSAMMEN_MS = 1200;

function ansichtLesen() {
  try { return JSON.parse(localStorage.getItem(ABLAGE)) || {}; } catch { return {}; }
}

/** Startwerte; bereit = Produkte und Bauteile sind geladen */
export const z = {
  bereit: false,
  projekt: null,
  raumId: null,
  modul: 'raum',
  auswahl: [],
  schrankId: null, // geöffneter Schrank im Modul „Schränke“
  ansicht: ansichtLesen(), // { <modul>: {…}, allgemein: { design, … } }
  konto: null, // { name, email, rolle } nach der Anmeldung
  assistent: false,
  suche: false,
  menue: null,
  meldungen: [],
  dialoge: [],
  speicher: { stand: 'ruhig', wo: 'lokal', zeit: null }, // stand: ruhig | aendert | speichert | fehler; wo: lokal | team
  schritte: { zurueck: 0, vor: 0, titelZurueck: '', titelVor: '' },
};

/* ---------- Melden von Änderungen ---------- */
const hoerer = new Set();
export function setzen(patch) {
  let anders = false;
  for (const [k, v] of Object.entries(patch)) if (!Object.is(z[k], v)) { z[k] = v; anders = true; }
  if (anders) for (const f of [...hoerer]) f(z);
}
/** Bei jeder Änderung aufrufen (für alles außerhalb von Komponenten) → Abmeldefunktion */
export const beiAenderung = fn => { hoerer.add(fn); return () => hoerer.delete(fn); };

export function flachGleich(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every(k => Object.is(a[k], b[k]));
}
export function useZ(fn) {
  const [, neu] = useReducer(x => x + 1, 0), f = useRef(fn), alt = useRef();
  f.current = fn;
  const wert = fn(z);
  if (!flachGleich(alt.current, wert)) alt.current = wert;
  useEffect(() => {
    const pruefen = () => { if (!flachGleich(alt.current, f.current(z))) neu(); };
    pruefen(); // seit dem Zeichnen kann sich etwas geändert haben
    return beiAenderung(pruefen);
  }, []);
  return alt.current;
}
export const useProjekt = () => useZ(s => s.projekt);
/** Der offene Raum */
export const raumJetzt = (s = z) => (s.projekt ? raumVon(s.projekt, s.raumId) || s.projekt.raeume[0] || null : null);
export const useRaum = () => useZ(s => raumJetzt(s));

/* ---------- Projekt und Verlauf ---------- */
let zurueck = [], voraus = [];
const standDesVerlaufs = () => ({ zurueck: zurueck.length, vor: voraus.length, titelZurueck: zurueck.at(-1)?.titel || '', titelVor: voraus.at(-1)?.titel || '' });

/** Gibt es das Gewählte noch? */
const SUCHEN = { platz: platzVon, reihe: reiheVon, objekt: objektVon, einbau: einbauVon, schrank: schrankVon, raum: raumVon };
export const gibtEs = (p, e) => (SUCHEN[e.art] ? !!SUCHEN[e.art](p, e.id) : true);

function uebernehmen(projekt) {
  const auswahl = z.auswahl.every(e => gibtEs(projekt, e)) ? z.auswahl : z.auswahl.filter(e => gibtEs(projekt, e));
  setzen({
    projekt, auswahl, schritte: standDesVerlaufs(),
    raumId: raumVon(projekt, z.raumId) ? z.raumId : projekt.raeume[0]?.id || null,
    schrankId: schrankVon(projekt, z.schrankId) ? z.schrankId : null,
  });
}
function merkenFuerZurueck(vorher, titel, zusammen) {
  const letzter = zurueck.at(-1), jetzt = Date.now();
  if (zusammen && letzter?.zusammen === zusammen && (zusammen.startsWith('#') || jetzt - letzter.zeit < ZUSAMMEN_MS)) letzter.zeit = jetzt;
  else { zurueck.push({ projekt: vorher, titel, zusammen, zeit: jetzt, auswahl: z.auswahl, raumId: z.raumId }); if (zurueck.length > SCHRITTE) zurueck.shift(); }
  voraus = [];
}
function versuchen(fn, werfen) {
  try { return fn(); } catch (e) {
    if (werfen) throw e;
    melden(e.message || 'Das hat nicht geklappt.', { art: 'fehler' });
    return undefined;
  }
}
export function tun(name, args = {}, { zusammen = null, werfen = false } = {}) {
  return versuchen(() => {
    const vorher = z.projekt, r = ausfuehren(vorher, name, args);
    if (r.projekt !== vorher) { merkenFuerZurueck(vorher, BEFEHLE[name].titel, zusammen && (zusammen.startsWith('#') ? zusammen : `${name}|${zusammen}`)); uebernehmen(r.projekt); }
    if (r.text) melden(r.text);
    return r.wert;
  }, werfen);
}
export function tunListe(liste, { titel, zusammen = null, werfen = false } = {}) {
  return versuchen(() => {
    const vorher = z.projekt, r = ausfuehrenListe(vorher, liste);
    if (r.projekt !== vorher) { merkenFuerZurueck(vorher, titel || BEFEHLE[liste.at(-1).name].titel, zusammen); uebernehmen(r.projekt); }
    return r.werte.map(x => x.wert);
  }, werfen);
}
/** Ein fertiges Projekt als einen Schritt übernehmen (Assistent, Auto-Planer) */
export function projektErsetzen(projekt, titel) {
  if (projekt === z.projekt) return;
  merkenFuerZurueck(z.projekt, titel, null);
  uebernehmen(projekt);
}
function springen(von, nach) {
  const s = von.pop(); if (!s) return;
  nach.push({ ...s, projekt: z.projekt, auswahl: z.auswahl, raumId: z.raumId, zusammen: null });
  z.raumId = s.raumId; z.auswahl = s.auswahl.filter(e => gibtEs(s.projekt, e));
  uebernehmen(s.projekt);
}
export const rueck = () => springen(zurueck, voraus);
export const vor = () => springen(voraus, zurueck);
export function projektOeffnen(projekt, { raumId, modul } = {}) {
  zurueck = []; voraus = [];
  setzen({ projekt, raumId: raumId || projekt?.raeume[0]?.id || null, auswahl: [], schrankId: null, schritte: standDesVerlaufs(), ...(modul ? { modul } : {}) });
}

/* ---------- Auswahl ---------- */
export const istGewaehlt = (art, id, s = z) => s.auswahl.some(e => e.art === art && e.id === id);
export function waehlen(e, { dazu = false } = {}) {
  const neu = Array.isArray(e) ? e : e ? [e] : [];
  if (!dazu) { setzen({ auswahl: neu }); return; }
  let l = z.auswahl;
  for (const x of neu) l = istGewaehlt(x.art, x.id) ? l.filter(y => !(y.art === x.art && y.id === x.id)) : [...l.filter(y => y.art === x.art), x];
  setzen({ auswahl: l });
}

/* ---------- Darstellung je Modul ---------- */
export const ansichtVon = (modul, vorgaben = {}, s = z) => ({ ...vorgaben, ...s.ansicht[modul] });
export function ansichtSetzen(modul, patch) {
  setzen({ ansicht: { ...z.ansicht, [modul]: { ...z.ansicht[modul], ...patch } } });
  try { localStorage.setItem(ABLAGE, JSON.stringify(z.ansicht)); } catch { /* privates Fenster */ }
}
/** Darstellung eines Moduls in einer Komponente: const [a, setzeA] = useAnsicht('klima', VORGABEN) */
export function useAnsicht(modul, vorgaben) {
  return [useZ(s => ansichtVon(modul, vorgaben, s)), patch => ansichtSetzen(modul, patch)];
}

/* ---------- Meldungen, Dialoge, Menüs ---------- */
let zaehler = 0;
export function melden(text, { art = 'info', knopf = null, dauer } = {}) {
  const id = ++zaehler;
  setzen({ meldungen: [...z.meldungen.filter(m => m.text !== text).slice(-2), { id, text, art, knopf }] });
  setTimeout(() => meldungZu(id), dauer ?? (art === 'fehler' || knopf ? 7000 : 3200));
  return id;
}
export const meldungZu = id => setzen({ meldungen: z.meldungen.filter(m => m.id !== id) });

export function dialog(Komponente, props = {}) {
  return new Promise(fertig => {
    const id = ++zaehler;
    const zu = (wert = null) => { setzen({ dialoge: z.dialoge.filter(d => d.id !== id) }); fertig(wert); };
    setzen({ dialoge: [...z.dialoge, { id, Komponente, props: { ...props, zu } }], menue: null, suche: false });
  });
}
/** Menü an einem Knopf oder am Mauszeiger. wo = Ereignis oder Element. Einträge: { titel, text?, symbol?, taste?, gefahr?, aus?, an?, tun } | 'linie' | { gruppe: 'Titel' } */
export function menue(wo, eintraege, { breite } = {}) {
  const el = wo?.currentTarget?.getBoundingClientRect ? wo.currentTarget : wo?.getBoundingClientRect ? wo : null, amZeiger = wo?.type === 'contextmenu' || !el;
  wo?.preventDefault?.();
  const r = amZeiger ? { left: wo.clientX, right: wo.clientX, top: wo.clientY, bottom: wo.clientY } : el.getBoundingClientRect();
  setzen({ menue: { eintraege: eintraege.filter(Boolean), breite, lage: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, anker: amZeiger ? null : el } });
}

/* ---------- Befehlssuche ---------- */
export const aktionen = new Map();
/** { id, titel, text?, symbol?, taste?, gruppe?, worte? (weitere Suchwörter), wenn?(z) → bool, tun() } */
export function aktion(a) {
  aktionen.set(a.id, a);
  return () => { if (aktionen.get(a.id) === a) aktionen.delete(a.id); };
}
