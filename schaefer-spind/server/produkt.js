/* =====================================================================
   Der Spind: Produktdaten direkt aus dem Ordner produkt/
   ---------------------------------------------------------------------
   Es gibt genau ein Produkt. Änderungen macht man im Code (produkt/produkt.json, produkt/aufbau.js …) und startet den Server neu
   (npm run dev startet bei jeder Änderung selbst neu). Kein Hochladen, keine Versionen, keine Datenbank.
   „stand“ ist die Prüfsumme aller Dateien des Ordners und steht in der Adresse der Dateien (/pakete/<id>/<stand>/…):
   gleiche Adresse, gleicher Inhalt – deshalb dürfen Browser dauerhaft speichern, und nach einer Änderung lädt jeder den neuen Stand.
   Inhalt
     1. KONTAKT, PLATTFORM: Ansprechpartner und Name in Konfigurator, E-Mails und PDF
     2. laden(): Ordner lesen · produktFuer() · katalog() · paketDatei()
     3. SCHÄFER-Codes: nummerFuer(), nummerSuchen() (gemerkt in DATEN/codes.json)
   ===================================================================== */
// Aufgerufen von: server/api.js, server/start.js, server/anfragen.js
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { einstellungen as E, ROOT } from './einstellungen.js';
import { fail } from './http.js';
import { extendedNumber } from '../gemeinsam/engine.js';
import { produktErgaenzen } from '../gemeinsam/paket.js';

/* ---------- 1. Kontakt ---------- */
// Telefon erscheint im Konfigurator, auf der Startseite und in den Mails an Kunden
export const KONTAKT = { name: 'SCHÄFER Betriebseinrichtungen', telefon: '+49 2741 283-770' };
// Name und Logo im Kopf des PDF-Angebots (Pfad relativ zu diesem Ordner)
export const PLATTFORM = { name: 'SCHÄFER Werke', logo: 'app/bilder/schaefer-werke-logo.png' };

/* ---------- 2. Produkt ---------- */
export const ORDNER = path.join(ROOT, 'produkt');
// Alle Dateien des Ordners (relativ, mit /), sortiert
const dateien = (dir, vor = '') => fs.readdirSync(dir, { withFileTypes: true }).filter(e => !e.name.startsWith('.')).sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap(e => (e.isDirectory() ? dateien(path.join(dir, e.name), vor + e.name + '/') : [vor + e.name]));

let P = null;
/** Liest produkt/ einmal ein: Produktdaten (mit Preisen, nur für den Server), Stand, Adresse der Dateien */
export function laden() {
  const daten = produktErgaenzen(JSON.parse(fs.readFileSync(path.join(ORDNER, 'produkt.json'), 'utf8')));
  const h = crypto.createHash('sha256');
  for (const f of dateien(ORDNER)) h.update(f + '\0').update(fs.readFileSync(path.join(ORDNER, f))).update('\0');
  const stand = h.digest('hex').slice(0, 32);
  P = { daten, stand, basis: `/pakete/${daten.id}/${stand}/` };
  return P;
}
const p = () => P || laden();
/** Vollständige Produktdaten (mit Preisen) – nur für den Server */
export const daten = () => p().daten;
/** Adresse des Konfigurators, z. B. kl26 */
export const adresse = () => String(p().daten.adresse || p().daten.id).toLowerCase();
// Preise bleiben auf dem Server: im Konfigurator heißt es immer „Auf Anfrage“
const ohnePreise = d => ({ ...d, positions: d.positions.map(x => ({ ...x, price: null, rows: (x.rows || []).map(r => ({ ...r, price: null })) })) });
/** Produktdaten für den Konfigurator (404, wenn die Adresse nicht passt) */
export function produktFuer(a) {
  const { daten: d, basis } = p();
  if (String(a).toLowerCase() !== adresse() && a !== d.id) fail(404, 'Dieses Produkt gibt es nicht.', { code: 'produkt_fehlt', hinweis: 'Bitte zur Produktauswahl zurückkehren.' });
  return { ...ohnePreise(d), adresse: adresse(), basis, version: 1, kontakt: KONTAKT };
}
/** Produktauswahl: eine Kachel */
export function katalog() {
  const { daten: d, basis } = p();
  return [{ id: d.id, adresse: adresse(), name: d.name, bereich: d.bereich || '', kategorie: d.category || '', zeile: d.tagline || '', bilder: (d.startseite || []).map(s => ({ bild: basis + s.bild, text: s.text || '', werte: s.werte || {} })) }];
}
/** Pfad einer Datei des Produkts für /pakete/<id>/<stand>/<pfad> oder null (falscher Stand, Ausbruch aus dem Ordner, fehlt) */
export function paketDatei(id, stand, pfad) {
  const { daten: d, stand: s } = p();
  if (id !== d.id || stand !== s || !/^[A-Za-z0-9_][A-Za-z0-9_./-]*$/.test(pfad) || pfad.split('/').some(t => t === '..' || t === '.')) return null;
  const f = path.resolve(ORDNER, pfad);
  return f.startsWith(ORDNER + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null;
}

/* ---------- 3. SCHÄFER-Codes ---------- */
/* Gleiche Auswahl → gleicher Code. Die Engine rechnet den Code aus der Auswahl; damit „Code eingeben“ ihn wiederfindet, merkt sich der
   Server jede vergebene Nummer in DATEN/codes.json. Kollidiert ein kurzer Code mit einer anderen Auswahl, wird ein längerer gebildet. */
const CODES = () => path.join(E.daten, 'codes.json');
let codes = null;
const codesLesen = () => { if (!codes) { try { codes = JSON.parse(fs.readFileSync(CODES(), 'utf8')); } catch { codes = {}; } } return codes; };
const codesSchreiben = () => { try { fs.mkdirSync(E.daten, { recursive: true }); fs.writeFileSync(CODES() + '.neu', JSON.stringify(codes)); fs.renameSync(CODES() + '.neu', CODES()); } catch (e) { console.error('SCHÄFER-Codes nicht gespeichert:', e.message); } };
/** @param {any} def @param {any} ev Ergebnis von evaluate() @returns {string} */
export function nummerFuer(def, ev) {
  const n = ev.numbers, c = codesLesen();
  let nummer = n.endNumber; const vorn = n.configuredNumber.split('-')[0];
  for (let bytes = 10; bytes <= 30; bytes += 5) {
    const da = c[nummer];
    if (da && da.kanonisch === n.canonical) return nummer;
    if (!da) { c[nummer] = { kanonisch: n.canonical, typ: n.typeKey || '', werte: ev.values }; codesSchreiben(); return nummer; }
    nummer = extendedNumber(vorn, n.canonical, bytes);
  }
  return fail(409, 'Für diese Auswahl konnte kein Code vergeben werden.', { code: 'nummer_kollision' });
}
// Code-Suche: Großschreibung, 4–80 Zeichen. Verwechselbare Zeichen werden als zweiter Versuch ersetzt (O→0, I/L→1).
export function nummerSuchen(nr) {
  const s = String(nr).toUpperCase().trim(); if (!/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(s)) return null;
  const c = codesLesen(), k = c[s] ? s : s.replace(/O/g, '0').replace(/[IL]/g, '1'), r = c[k];
  return r ? { nummer: k, produkt: daten().id, adresse: adresse(), werte: r.werte, typ: r.typ } : null;
}
