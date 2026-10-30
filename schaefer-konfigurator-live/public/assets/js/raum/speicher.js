/* =====================================================================
   Raumplaner – Projekte und Varianten auf diesem Gerät
   ---------------------------------------------------------------------
   Ein Projekt ist EIN Raum; jede Variante ist eine eigene Aufstellung (Spindarten + Spinde) in diesem Raum.
   So lässt sich Neues ausprobieren, ohne Bisheriges zu löschen.
   Inhalt
     1. Datenform und neue Projekte/Varianten
     2. Lesen und Schreiben (localStorage, Fehler werden gemeldet, nie stillschweigend verschluckt)
     3. Verlauf: Rückgängig/Wiederholen je Projekt (Schnappschüsse)
     4. Datei: Projekt als JSON exportieren und wieder einlesen (mit Prüfung)
     5. Kundenkonto (/api/raum/projekte): Liste, laden, anlegen, speichern mit Versionsprüfung, löschen;
        ein Projekt im Konto trägt { konto: { id, version } } und liegt zusätzlich als Zwischenstand im Browser
   ===================================================================== */
import { raumAusVorlage, neueId, STANDARD_WERTE } from '/shared/raumplan.js';
import { requestJson } from '../request.js';

/* 1. Datenform */
export const neueArt = (werte = {}) => ({ id: neueId('t'), werte: { ...STANDARD_WERTE, ...werte } });
export function neueVariante(name = 'Variante A', typen = [neueArt()]) {
  return { id: neueId('v'), name, typen, elemente: [], gang: 1200, erstellt: Date.now() };
}
export function neuesProjekt(name = 'Neue Raumplanung', vorlage = 'rechteck', werte) {
  const v = neueVariante();
  return { version: 1, ablage: 'angefangen', id: neueId('p'), name, raum: raumAusVorlage(vorlage, werte), varianten: [v], aktiv: v.id, erstellt: Date.now(), geaendert: Date.now() };
}
const BUCHSTABEN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Nächster freier Variantenname (Variante B, C …) */
export function naechsterName(projekt) {
  const da = new Set(projekt.varianten.map(v => v.name));
  for (const b of BUCHSTABEN) if (!da.has('Variante ' + b)) return 'Variante ' + b;
  return 'Variante ' + (projekt.varianten.length + 1);
}

/* 2. Lesen und Schreiben */
const KEY = 'rp-projekte-v1', AKTIV = 'rp-aktiv-v1', BILD = 'rp-bild-';
export function alleLaden() {
  try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l.filter(p => p && p.raum && Array.isArray(p.varianten)) : []; } catch { return []; }
}
/** @returns {string} leer = gespeichert, sonst Fehlermeldung */
export function alleSpeichern(liste) {
  try { localStorage.setItem(KEY, JSON.stringify(liste)); return ''; }
  catch { return 'Der Speicher dieses Browsers ist voll oder gesperrt. Bitte das Projekt als Datei sichern.'; }
}
export const aktivLaden = () => { try { return localStorage.getItem(AKTIV) || ''; } catch { return ''; } };
export const aktivMerken = id => { try { localStorage.setItem(AKTIV, id); } catch { /* nur Bequemlichkeit */ } };
export const bildLaden = id => { try { return JSON.parse(localStorage.getItem(BILD + id) || 'null'); } catch { return null; } };
export function bildSpeichern(id, bild) {
  try { if (bild) localStorage.setItem(BILD + id, JSON.stringify(bild)); else localStorage.removeItem(BILD + id); return true; } catch { return false; }
}

/* 3. Verlauf */
export function createVerlauf(max = 80) {
  let zurueck = [], vor = [];
  return {
    merken(stand) { zurueck.push(JSON.stringify(stand)); if (zurueck.length > max) zurueck.shift(); vor = []; },
    rueckgaengig(jetzt) { if (!zurueck.length) return null; vor.push(JSON.stringify(jetzt)); return JSON.parse(zurueck.pop()); },
    wiederholen(jetzt) { if (!vor.length) return null; zurueck.push(JSON.stringify(jetzt)); return JSON.parse(vor.pop()); },
    leeren() { zurueck = []; vor = []; },
    get kannZurueck() { return zurueck.length > 0; }, get kannVor() { return vor.length > 0; },
  };
}

/* 4. Datei */
export function alsDatei(projekt) {
  return new Blob([JSON.stringify({ art: 'schaefer-raumplan', ...projekt }, null, 2)], { type: 'application/json' });
}
export function ausDatei(text) {
  const d = JSON.parse(text);
  delete d.konto;   // eine Datei ist immer eine neue Kopie auf diesem Gerät
  if (d?.art !== 'schaefer-raumplan' || !d.raum?.punkte?.length || !Array.isArray(d.varianten) || !d.varianten.length) throw new Error('Diese Datei ist kein SCHÄFER-Raumplan.');
  const p = { ...d, id: neueId('p'), geaendert: Date.now() }; delete p.art;
  if (!p.varianten.some(v => v.id === p.aktiv)) p.aktiv = p.varianten[0].id;
  return p;
}

/* 5. Kundenkonto */
/** Planungsdaten eines Projekts (ohne Geräte-Angaben wie Hintergrundbild) */
export const datenVon = p => ({ ablage:p.ablage || 'gespeichert', raum: p.raum, varianten: p.varianten, aktiv: p.aktiv });
/** Projekt aus der Antwort des Servers */
export function ausKonto(item) {
  const d = item.daten || {};
  return { version: 1, ablage: d.ablage || 'gespeichert', id: 'k' + item.id, name: item.name, raum: d.raum, varianten: d.varianten, aktiv: d.aktiv, erstellt: Date.parse(item.erstellt) || Date.now(), geaendert: Date.parse(item.geaendert) || Date.now(),
    konto: { id: item.id, version: item.version, kunde: item.kunde || '', status: item.status, vorgaenge: item.vorgaenge || [] } };
}
export const kontoListe = () => requestJson('/api/raum/projekte').then(d => d.items);
export const kontoLaden = id => requestJson('/api/raum/projekte/' + encodeURIComponent(id)).then(d => ausKonto(d.item));
export const kontoAnlegen = p => requestJson('/api/raum/projekte', { method: 'POST', body: { name: p.name, daten: datenVon(p) } }).then(d => d.item);
export const kontoSpeichern = p => requestJson('/api/raum/projekte/' + encodeURIComponent(p.konto.id), { method: 'PUT', body: { version: p.konto.version, name: p.name, daten: datenVon(p) } }).then(d => d.item);
export const kontoLoeschen = id => requestJson('/api/raum/projekte/' + encodeURIComponent(id), { method: 'DELETE' });
export const anfrageSenden = body => requestJson('/api/raum/anfrage', { method: 'POST', body, timeoutMs: 90000 });
