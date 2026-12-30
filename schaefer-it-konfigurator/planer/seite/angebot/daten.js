/* Modul Angebot: gemeinsamer Stand der drei Spalten. Preise kommen nach der Anmeldung vom Server und bleiben nur im Speicher */
import { api, schluessel } from '../api.js';
import { platzVon, reiheVon, objektVon } from '../../kern/modell.js';
import { melden, setzen, useAnsicht, useProjekt, useZ, waehlen } from '../zustand.js';
import { useEffect, useMemo, useState } from '../ui.js';
import { kalkulieren } from './kalkulation.js';

export const VORGABEN = { filter: 'alle', suche: '' };
export const FILTER = [['alle', 'Alle Positionen'], ['offen', 'Auf Anfrage'], ['ohneNummer', 'Ohne Artikelnummer'], ['optional', 'Optional'], ['bauseits', 'Stellt der Kunde']];

/* ---------- Preise ---------- */
/** stand: 'aus' (nicht angemeldet) | 'laedt' | 'da' | 'recht' | 'fehler' */
let preise = { stand: 'aus', liste: null };
/** Konto, für das zuletzt geladen wurde; null = noch nie */
let fuerKonto = null;
const hoerer = new Set();
const setzePreise = neu => { preise = neu; for (const f of [...hoerer]) f(neu); };
export async function preiseLaden() {
  if (!schluessel()) { setzePreise({ stand: 'aus', liste: null }); return; }
  setzePreise({ ...preise, stand: preise.liste ? 'da' : 'laedt' });
  try { setzePreise({ stand: 'da', liste: await api('/planer/preise') }); } catch (e) {
    setzePreise({ stand: e.code === 'recht' || e.code === 'zweifaktor_noetig' ? 'recht' : e.status === 401 ? 'aus' : 'fehler', liste: null, text: e.message });
  }
}
export function usePreise() {
  const [x, setze] = useState(preise);
  const konto = useZ(s => s.konto?.email || '');
  useEffect(() => { hoerer.add(setze); setze(preise); return () => hoerer.delete(setze); }, []);
  useEffect(() => { if (konto !== fuerKonto) { fuerKonto = konto; preiseLaden(); } }, [konto]);
  return x;
}

/* ---------- Angebot ---------- */
/** { p, k, a, setzeA, preise, mitPreis } ; mitPreis = Preisspalten zeigen (angemeldet) */
export function useAngebot() {
  const p = useProjekt();
  const [a, setzeA] = useAnsicht('angebot', VORGABEN);
  const x = usePreise();
  const mitPreis = x.stand === 'da';
  const k = useMemo(() => (p ? kalkulieren(p, x.liste) : null), [p, x.liste]);
  return { p, k, a, setzeA, preise: x, mitPreis };
}
/** Bleibt eine Zeile bei Filter und Suche stehen? */
export function passt(zeile, a, orte = '') {
  if (a.filter === 'offen' && !(zeile.summe === null && zeile.status !== 'bauseits')) return false;
  if (a.filter === 'ohneNummer' && zeile.sap) return false;
  if (['optional', 'bauseits'].includes(a.filter) && zeile.status !== a.filter) return false;
  const t = a.suche.trim().toLowerCase();
  return !t || `${zeile.sap} ${zeile.text} ${orte}`.toLowerCase().includes(t);
}

/* ---------- Springen ---------- */
/** Vom Artikel zum Platz, zur Reihe oder zum Objekt im Raum */
export function hinspringen(p, ort) {
  const zu = ort.platz && platzVon(p, ort.platz) ? { art: 'platz', id: ort.platz } : ort.objekt && objektVon(p, ort.objekt) ? { art: 'objekt', id: ort.objekt } : ort.reihe && reiheVon(p, ort.reihe) ? { art: 'reihe', id: ort.reihe } : null;
  setzen({ raumId: ort.raum, modul: 'raum' });
  waehlen(zu);
}
export const zuSchrank = id => setzen({ schrankId: id, modul: 'schrank' });
export function zurGruppe(id) {
  const el = document.getElementById(`angebot-${id}`);
  el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

/* ---------- Anmelden ---------- */
/** Anmeldedialog des Moduls Projekt */
export async function anmelden() {
  try {
    const konto = await import('../projekt/konto.js');
    await konto.anmelden({ grund: 'Preise sehen nur Mitarbeiter der SCHÄFER WERKE.' });
  } catch (e) { melden(e.message, { art: 'fehler' }); }
}
