// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – ANTEROS-Exporte (XLSX/CSV/XML) lesen, ohne SQL
   ---------------------------------------------------------------------
   Inhalt
     1. FELDER: zentrales Mapping technischer ANTEROS-Feldschlüssel → Parameter (deutsche Namen)
     2. schluessel(): technischen Kopfschlüssel in eine kurze Kennung wandeln (ETIM9.0Core/EF000008 …)
     3. leseAnterosDatei(): Datei lesen, Importtyp erkennen, Datensätze prüfen
        Typen: produkte (Grundprodukte/Zubehörstammdaten), relationen (Beziehungen, derzeit ACC), reihe (Produktreihe)
     4. Adapter für BMEcat/CSV-Vorlage (bestehender Leser pim-lesen.js) auf dieselben Datensätze;
        medienAus(): Bilder und Dokumente eines BMEcat-Artikels (Adresse = MIME_ROOT + Datei, Hauptbild zuerst)

   Aufbau der ANTEROS-Tabellen: Zeile 1 = technische Feldschlüssel, Zeile 2 = lesbare Spaltennamen, ab Zeile 3 Daten.
   Spalten werden über den Schlüssel gefunden, nie über die Position. Unbekannte Spalten bleiben verlustfrei in
   attributes (Kennung → { label, wert }). Die Import-Steuer-ID (Spalte „id“) enthält exportbezogene Indizes und ist
   nie Schlüssel; Schlüssel ist immer der Artikelcode.
   ===================================================================== */
import crypto from 'node:crypto';
import { readTable } from '../tables.js';
import { ruhigerText } from './pim-zuordnung.js';
import { lesePimDatei } from './pim-lesen.js';

/** Beziehungstypen, die der Import annimmt (Datenmodell kennt beliebige Typen) */
export const UNTERSTUETZTE_RELATIONEN = ['ACC'];
export const GRENZE_BYTES = 25 * 1024 * 1024;

/** @typedef {{ zeile: number, code: string, text: string }} Problem */
/** @typedef {{ code: string, name: string, nameExtern: string, beschreibung: string, parameter: Record<string, string | number>, attributes: Record<string, { label: string, wert: string }>, lebenszyklus: string, listenpreis: string | null, importId: string, vollstaendig: boolean, zeile: number, medien?: PimMedium[] }} PimArtikel */
/** Bild oder Dokument eines Artikels (nur aus BMEcat): url = MIME_ROOT + Datei (leer, wenn die Datei keine Basisadresse hat)
    @typedef {{ datei: string, url: string, art: 'bild' | 'datenblatt', zweck: string, titel: string, sort: number }} PimMedium */
/** @typedef {{ von: string, vonName: string, typ: string, ziel: string, zielName: string, zielBeschreibung: string, zeile: number }} PimRelation */
/** @typedef {{ code: string, name: string, titel: string, beschreibung: string, attributes: Record<string, { label: string, wert: string }>, zeile: number }} PimReihe */
/** @typedef {{ typ: 'produkte' | 'relationen' | 'reihe', format: 'xlsx' | 'csv' | 'xml', produkte: PimArtikel[], relationen: PimRelation[], reihen: PimReihe[], fehler: Problem[], warnungen: Problem[], zeilen: number }} PimLesung */

export class AnterosLeseFehler extends Error {
  /** @param {string} message @param {string} [hint] */
  constructor(message, hint = '') { super(message); this.hint = hint; }
}

/* ---------------------------------------------------------------------
   1. Mapping: Kennung → Parametername. Jede Zahl bleibt Zahl, Text bleibt Text.
   --------------------------------------------------------------------- */
/** @type {Record<string, { param: string, zahl?: boolean }>} */
export const FELDER = {
  'ETIM9.0Core/EF000008': { param: 'breite_mm', zahl: true },
  'ETIM9.0Core/EF000040': { param: 'hoehe_mm', zahl: true },
  'ETIM9.0Core/EF000049': { param: 'tiefe_mm', zahl: true },
  'ETIM9.0Core/EF000116': { param: 'ral', zahl: true },
  'ETIM9.0Core/EF003561': { param: 'hoeheneinheiten', zahl: true },
  'ETIM9.0Core/EF000258': { param: 'max_belastung_kg', zahl: true },
  'SCHAEFERITCore/abmessungen_nto/breite': { param: 'breite_mm', zahl: true },
  'SCHAEFERITCore/abmessungen_nto/hoehe': { param: 'hoehe_mm', zahl: true },
  'SCHAEFERITCore/abmessungen_nto/tiefe': { param: 'tiefe_mm', zahl: true },
  'SCHAEFERITCore/1758013274604': { param: 'hoeheneinheiten', zahl: true },
  'SCHAEFERITCore/gewicht_nto': { param: 'gewicht_kg', zahl: true },
  'SCHAEFERITCore/gewicht_bto': { param: 'bruttogewicht_kg', zahl: true },
  'SCHAEFERITCore/farbe': { param: 'farbe' },
  'SCHAEFERITCore/ip_schutzgrad': { param: 'schutzart' },
  'SCHAEFERITCore/std_lieferzeit': { param: 'lieferzeit_tage', zahl: true },
  'SCHAEFERITCore/product_range': { param: 'produktbereich' },
  'SCHAEFERITCore/gtin/ean': { param: 'ean' },
};
// Rangfolge: ETIM-Wert vor dem Wert aus der Nettomaß-Struktur (erster gefundener gewinnt)
const VORRANG = ['ETIM9.0Core/', 'SCHAEFERITCore/abmessungen_nto', 'SCHAEFERITCore/1758'];
const GRENZEN = { name: 400, beschreibung: 20000 };

/* ---------------------------------------------------------------------
   2. Kopfschlüssel
   --------------------------------------------------------------------- */
/** @param {string} key technischer Feldschlüssel aus Zeile 1 @returns {string} Kennung */
export function schluessel(key) {
  const k = String(key || '').trim();
  if (k === 'id' || k === 'code') return k;
  if (/^preferredNameTranslationItem/.test(k)) return 'name';
  if (/^definitionTranslationItem/.test(k)) return 'beschreibung';
  const rel = /^relations\["([^"]+)"\]\.targetObject\.(code|preferredNameTranslationItem|definitionTranslationItem)/.exec(k);
  if (rel) return `rel:${rel[1]}:${rel[2] === 'code' ? 'code' : rel[2] === 'preferredNameTranslationItem' ? 'name' : 'beschreibung'}`;
  if (/^objectDefinitionReferences/.test(k)) return /\.code$/.test(k) ? 'typ:code' : 'typ:name';
  const segs = [...k.matchAll(/\["([^"]+)"\]/g)].map(m => m[1]).filter(s => s !== 'CD' && s !== 'de');
  if (!k.startsWith('properties') || !segs.length) return k;
  const teil = k.indexOf('.structuredValues');
  if (teil > 0) {
    const links = [...k.slice(0, teil).matchAll(/\["([^"]+)"\]/g)].map(m => m[1]).filter(s => s !== 'CD');
    const rechts = [...k.slice(teil).matchAll(/\["([^"]+)"\]/g)].map(m => m[1]).filter(s => s !== 'CD' && s !== 'de');
    return [...links, rechts.at(-1)].join('/');
  }
  return segs.join('/');
}

/** @param {string} s @returns {number | null} */
export function zahl(s) {
  let t = String(s ?? '').trim();
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
const kuerzen = (/** @type {string} */ s, n) => String(s ?? '').trim().slice(0, n);
const hash = (/** @type {unknown} */ v) => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
export { hash as inhaltsHash };
// Artikelcodes dürfen Leerzeichen enthalten (z. B. „Dummy 80x240x140 7035“ im echten Export), aber keine Steuerzeichen
/** HTML aus ANTEROS in ruhigen Text wandeln; Zeilenumbrüche im Quelltext sind in HTML nur Leerraum */
const html = (/** @type {string} */ t) => ruhigerText(String(t || '').replace(/\r?\n/g, ' '));
const CODE = /^[^\u0000-\u001f\u007f]{1,80}$/;

/* ---------------------------------------------------------------------
   3. Datei lesen
   --------------------------------------------------------------------- */
/**
 * @param {Buffer} buf @param {string} [dateiname] @param {'produkte' | 'relationen' | 'reihe' | ''} [typ] erzwungener Typ, sonst automatisch
 * @returns {PimLesung}
 */
export function leseAnterosDatei(buf, dateiname = '', typ = '') {
  if (!buf?.length) throw new AnterosLeseFehler('Die Datei ist leer.', 'Bitte den Export aus ANTEROS erneut erzeugen.');
  if (buf.length > GRENZE_BYTES) throw new AnterosLeseFehler('Die Datei ist zu groß (über 25 MB).', 'Bitte den Export auf eine Produktreihe begrenzen.');
  const anfang = buf.subarray(0, 512).toString('utf8').replace(/^﻿/, '').trimStart();
  if (/\.xml$/i.test(dateiname) || anfang.startsWith('<')) return ausBmecat(buf, dateiname);
  /** @type {{ rows: string[][], format: string }} */
  let t;
  try { t = /** @type {any} */ (readTable(buf, dateiname)); }
  catch (e) { throw new AnterosLeseFehler(`Die Datei lässt sich nicht lesen: ${/** @type {Error} */ (e).message}`, 'Möglich sind XLSX, CSV und XML (BMEcat).'); }
  const rows = t.rows;
  const format = t.format === 'xlsx' ? 'xlsx' : 'csv';
  if (rows.length < 2) throw new AnterosLeseFehler('Die Datei enthält keine Datenzeilen.', 'Erwartet: Zeile 1 technische Feldschlüssel, Zeile 2 Spaltennamen, ab Zeile 3 die Daten.');
  const technisch = rows[0].map(String).includes('code') && rows[0].some(h => /\.|\[/.test(h) || h === 'id');
  const keys = technisch ? rows[0].map(schluessel) : rows[0].map(h => String(h).trim());
  const labels = technisch ? rows[1].map(String) : rows[0].map(String);
  const daten = rows.slice(technisch ? 2 : 1);
  const iCode = keys.indexOf(technisch ? 'code' : (rows[0].find(h => /^(code|artikelnummer)$/i.test(h)) || 'Code'));
  if (iCode < 0) throw new AnterosLeseFehler('In der Datei fehlt die Spalte „code“ (Artikelnummer).', 'Im ANTEROS-Export die Spalte „Code“ mitexportieren.');
  const spalte = (/** @type {string} */ k) => keys.indexOf(k);
  const hatRel = keys.some(k => k.startsWith('rel:'));
  const iId = spalte('id');
  const erkannt = hatRel ? 'relationen' : daten.some(r => /@PG@/.test(String(r[iId] ?? ''))) ? 'reihe' : 'produkte';
  const art = typ || erkannt;
  /** @type {PimLesung} */
  const out = { typ: art, format, produkte: [], relationen: [], reihen: [], fehler: [], warnungen: [], zeilen: daten.length };
  if (typ && typ !== erkannt) out.warnungen.push({ zeile: 0, code: '', text: `Die Datei sieht nach „${erkannt}“ aus, gelesen wird wie gewünscht als „${typ}“.` });
  const seen = new Set();
  daten.forEach((r, i) => {
    const zeile = i + (technisch ? 3 : 2);
    const wert = (/** @type {string} */ k) => { const j = spalte(k); return j < 0 ? '' : String(r[j] ?? '').trim(); };
    const code = String(r[iCode] ?? '').trim();
    if (art === 'relationen') return relationZeile(out, keys, r, zeile, code);
    if (!code) { out.fehler.push({ zeile, code: '', text: 'Artikelnummer (code) fehlt.' }); return; }
    if (!CODE.test(code)) { out.fehler.push({ zeile, code, text: 'Artikelnummer ist zu lang (höchstens 80 Zeichen) oder enthält Steuerzeichen.' }); return; }
    if (seen.has(code)) { (art === 'reihe' ? out.warnungen : out.fehler).push({ zeile, code, text: 'Code kommt in der Datei mehrfach vor – die erste Zeile gilt.' }); return; }
    seen.add(code);
    /** @type {Record<string, { label: string, wert: string }>} */
    const attributes = {};
    /** @type {Record<string, string | number>} */
    const parameter = {}; const gesetzt = new Set();
    keys.forEach((k, j) => {
      const v = String(r[j] ?? '').trim();
      if (!v || ['id', 'code', 'name', 'beschreibung'].includes(k) || k.startsWith('typ:')) return;
      attributes[k] = { label: labels[j] || k, wert: v.slice(0, 5000) };
      const f = FELDER[k];
      if (!f) return;
      const n = f.zahl ? zahl(v) : null;
      if (f.zahl && n === null) { out.warnungen.push({ zeile, code, text: `„${labels[j] || k}“ ist keine Zahl („${v.slice(0, 40)}“) und wird nur als Eigenschaft gespeichert.` }); return; }
      const rang = VORRANG.findIndex(p => k.startsWith(p));
      if (gesetzt.has(f.param) && rang > 0) return;   // ETIM-Wert gewinnt gegen Nettomaß und Spaltenvariante
      parameter[f.param] = f.zahl ? /** @type {number} */ (n) : v; gesetzt.add(f.param);
    });
    const name = wert('name');
    if (art === 'reihe') {
      out.reihen.push({ code, name: kuerzen(name, GRENZEN.name), titel: kuerzen(wert('SCHAEFERITCore/Titel_Produktreihe'), 300),
        beschreibung: kuerzen(html(wert('SCHAEFERITCore/1758015477793')), GRENZEN.beschreibung), attributes, zeile });
      return;
    }
    if (!name) out.warnungen.push({ zeile, code, text: 'Artikel ohne Name.' });
    const preis = zahl(wert('SCHAEFERITCore/listenpreis_nto')) ?? zahl(wert('preis'));
    out.produkte.push({
      code, name: kuerzen(name, GRENZEN.name), nameExtern: kuerzen(wert('SCHAEFERITCore/name_external'), GRENZEN.name),
      beschreibung: kuerzen(html(wert('beschreibung')), GRENZEN.beschreibung), parameter, attributes,
      lebenszyklus: kuerzen(wert('SCHAEFERITCore/product_lifecycle'), 60), listenpreis: preis === null ? null : preis.toFixed(2),
      importId: wert('id'), vollstaendig: Object.keys(parameter).length > 0, zeile,
    });
  });
  return out;
}

/** @param {PimLesung} out @param {string[]} keys @param {string[]} r @param {number} zeile @param {string} haupt */
function relationZeile(out, keys, r, zeile, haupt) {
  if (!haupt) { out.fehler.push({ zeile, code: '', text: 'Hauptartikel (code) fehlt.' }); return; }
  if (!CODE.test(haupt)) { out.fehler.push({ zeile, code: haupt, text: 'Artikelnummer des Hauptartikels ist ungültig.' }); return; }
  const typen = [...new Set(keys.filter(k => k.startsWith('rel:')).map(k => k.split(':')[1]))];
  const iName = keys.indexOf('name');
  for (const typ of typen) {
    const g = (/** @type {string} */ f) => { const j = keys.indexOf(`rel:${typ}:${f}`); return j < 0 ? '' : String(r[j] ?? '').trim(); };
    const ziel = g('code');
    if (!ziel) continue;   // Hauptartikel ohne Beziehung dieses Typs
    if (!CODE.test(ziel)) { out.fehler.push({ zeile, code: haupt, text: `Artikelnummer des Ziels ungültig („${ziel.slice(0, 40)}“).` }); continue; }
    out.relationen.push({ von: haupt, vonName: iName < 0 ? '' : kuerzen(String(r[iName] ?? ''), GRENZEN.name), typ, ziel,
      zielName: kuerzen(g('name'), GRENZEN.name), zielBeschreibung: kuerzen(html(g('beschreibung')), GRENZEN.beschreibung), zeile });
  }
}

/* ---------------------------------------------------------------------
   4. BMEcat (XML) und CSV-Vorlage über den bestehenden Leser
   --------------------------------------------------------------------- */
const BILD_ENDUNG = /\.(jpe?g|png|webp|gif|tiff?|bmp)$/i;
/** Medien eines BMEcat-Artikels: Bilder (nach Endung) und übrige Dateien als Dokument; Hauptbild (EDXF MD01 bzw. „normal“) zuerst
    @param {{ datei: string, url: string, zweck: string, titel: string, typ: string, code: string }[]} liste @returns {PimMedium[]} */
export function medienAus(liste) {
  const haupt = (/** @type {{ zweck: string, code: string }} */ m) => (m.code === 'MD01' || /^normal$/i.test(m.zweck) ? 0 : 1);
  const gesehen = new Set();
  return [...liste].map((m, i) => ({ m, i })).sort((a, b) => haupt(a.m) - haupt(b.m) || a.i - b.i)
    .filter(({ m }) => m.datei && !gesehen.has(m.datei) && gesehen.add(m.datei)).slice(0, 30)
    .map(({ m }, sort) => ({ datei: kuerzen(m.datei, 300), url: String(m.url || '').slice(0, 1000),
      art: /** @type {'bild' | 'datenblatt'} */ (BILD_ENDUNG.test(m.datei) || /^image\//i.test(m.typ) ? 'bild' : 'datenblatt'),
      zweck: kuerzen([m.code, m.zweck].filter(Boolean).join(' '), 100), titel: kuerzen(m.titel, 300), sort }));
}
/** @param {Buffer} buf @param {string} dateiname @returns {PimLesung} */
function ausBmecat(buf, dateiname) {
  let l;
  try { l = lesePimDatei(buf, dateiname || 'export.xml'); }
  catch (e) { throw new AnterosLeseFehler(/** @type {Error} */ (e).message, /** @type {any} */ (e).hint || ''); }
  /** @type {PimLesung} */
  const out = { typ: 'produkte', format: 'xml', produkte: [], relationen: [], reihen: [], fehler: [], warnungen: [], zeilen: l.produkte.length };
  l.produkte.forEach((p, i) => {
    const code = p.externeId;
    if (!CODE.test(code)) { out.fehler.push({ zeile: i + 1, code, text: 'Artikelnummer ungültig.' }); return; }
    /** @type {Record<string, { label: string, wert: string }>} */
    const attributes = Object.fromEntries(p.merkmale.map((m, j) => [`bmecat/${j}`, { label: m.name, wert: m.einheit ? `${m.wert} ${m.einheit}` : m.wert }]));
    out.produkte.push({ code, name: kuerzen(p.name, GRENZEN.name), nameExtern: '', beschreibung: kuerzen(html(p.langtext), GRENZEN.beschreibung), parameter: {}, attributes,
      lebenszyklus: '', listenpreis: null, importId: '', vollstaendig: false, zeile: i + 1, medien: medienAus(p.medien) });
    for (const b of p.beziehungen) if (/acc/i.test(b.art)) out.relationen.push({ von: code, vonName: p.name, typ: 'ACC', ziel: b.ziel, zielName: '', zielBeschreibung: '', zeile: i + 1 });
  });
  if (out.relationen.length) out.warnungen.push({ zeile: 0, code: '', text: `${out.relationen.length} Zubehör-Beziehungen aus der XML-Datei gefunden; sie werden mit „Relationen“ importiert.` });
  return out;
}
