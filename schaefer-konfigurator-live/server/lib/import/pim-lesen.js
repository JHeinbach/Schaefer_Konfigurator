/* =====================================================================
   SCHÄFER Konfigurator Live – PIM-Exporte lesen (ANTEROS, ohne KI)
   ---------------------------------------------------------------------
   Inhalt
     1. Sicheres Lesen von XML (ohne DTD, ohne Entitäten, mit Größen- und Tiefengrenzen)
     2. BMEcat (2005) → neutrales Zwischenformat PimProdukt
     3. ANTEROS-CSV (feste Spaltennamen, Vorlage in docs/PIM-SAP-IMPORT.md) → PimProdukt
     4. lesePimDatei: Format an Endung bzw. Inhalt erkennen

   Zwischenformat (je Datensatz/Artikel des Exports):
     { quelle: 'ANTEROS', externeId, name, kurztext, langtext, sap, shop,
       merkmale: [{ name, wert, einheit }], medien: [{ datei, zweck, titel, typ, code, url }] (url = MIME_ROOT + Datei, sonst leer),
       beziehungen: [{ art, ziel }], klassen: [{ system, id }] }
   Kein SQL, keine Datenbank, keine Netzwerkzugriffe – reine Funktionen (siehe docs/PIM-SAP-IMPORT.md).
   ===================================================================== */
import { parseCsv } from '../tables.js';

export class PimLeseFehler extends Error {
  /** @param {string} message @param {string} [hint] */
  constructor(message, hint = '') { super(message); this.hint = hint; }
}

const GRENZE_BYTES = 25 * 1024 * 1024, GRENZE_TIEFE = 64, GRENZE_KNOTEN = 2_000_000;

/* ---------------------------------------------------------------------
   1. XML lesen – bewusst klein: Elemente, Attribute, Text, CDATA.
      DOCTYPE/ENTITY werden abgelehnt (kein XXE, keine Entitäten-Bomben).
   --------------------------------------------------------------------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function entschluesseln(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n <= 0x10FFFF ? String.fromCodePoint(n) : ''; }
    if (e in ENT) return ENT[/** @type {keyof typeof ENT} */ (e)];
    throw new PimLeseFehler(`Unbekannte XML-Entität „&${e};“.`, 'Der Export darf nur die Standard-Entitäten (&amp; &lt; &gt; &quot; &apos;) verwenden.');
  });
}
/**
 * @typedef {{ name: string, attr: Record<string, string>, kinder: XmlKnoten[], text: string }} XmlKnoten
 * @param {string} text @returns {XmlKnoten}
 */
export function leseXml(text) {
  if (text.length > GRENZE_BYTES) throw new PimLeseFehler('Die XML-Datei ist zu groß (über 25 MB).', 'Bitte den Export auf eine Produktfamilie begrenzen.');
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new PimLeseFehler('Die XML-Datei enthält eine DOCTYPE- oder ENTITY-Angabe.', 'Aus Sicherheitsgründen werden nur Exporte ohne DTD angenommen. Im Exportprofil „DTD einbinden“ abschalten.');
  /** @type {XmlKnoten} */ const wurzel = { name: '#wurzel', attr: {}, kinder: [], text: '' };
  const stapel = [wurzel]; let i = 0, knoten = 0;
  const oben = () => stapel[stapel.length - 1];
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt < 0) { oben().text += entschluesseln(text.slice(i)); break; }
    if (lt > i) oben().text += entschluesseln(text.slice(i, lt));
    if (text.startsWith('<!--', lt)) { const e = text.indexOf('-->', lt + 4); if (e < 0) throw new PimLeseFehler('Ein XML-Kommentar wird nicht geschlossen.'); i = e + 3; continue; }
    if (text.startsWith('<![CDATA[', lt)) { const e = text.indexOf(']]>', lt + 9); if (e < 0) throw new PimLeseFehler('Ein CDATA-Abschnitt wird nicht geschlossen.'); oben().text += text.slice(lt + 9, e); i = e + 3; continue; }
    if (text.startsWith('<?', lt)) { const e = text.indexOf('?>', lt + 2); if (e < 0) throw new PimLeseFehler('Eine XML-Anweisung wird nicht geschlossen.'); i = e + 2; continue; }
    const gt = text.indexOf('>', lt); if (gt < 0) throw new PimLeseFehler('Ein XML-Element wird nicht geschlossen.');
    const roh = text.slice(lt + 1, gt);
    if (roh[0] === '/') {
      const name = roh.slice(1).trim().replace(/^.*:/, '');
      if (stapel.length < 2 || oben().name !== name) throw new PimLeseFehler(`XML-Struktur fehlerhaft: </${name}> passt nicht zu <${oben().name}>.`, 'Die Datei ist vermutlich abgeschnitten oder von Hand bearbeitet worden. Bitte neu exportieren.');
      stapel.pop(); i = gt + 1; continue;
    }
    const leer = roh.endsWith('/'), inhalt = leer ? roh.slice(0, -1) : roh;
    const m = /^([^\s/>]+)/.exec(inhalt); if (!m) throw new PimLeseFehler('XML-Element ohne Namen.');
    /** @type {XmlKnoten} */ const k = { name: m[1].replace(/^.*:/, ''), attr: {}, kinder: [], text: '' };
    for (const a of inhalt.slice(m[1].length).matchAll(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) k.attr[a[1].replace(/^.*:/, '')] = entschluesseln(a[3] ?? a[4] ?? '');
    if (++knoten > GRENZE_KNOTEN) throw new PimLeseFehler('Die XML-Datei enthält zu viele Elemente.');
    oben().kinder.push(k);
    if (!leer) { stapel.push(k); if (stapel.length > GRENZE_TIEFE) throw new PimLeseFehler('Die XML-Datei ist zu tief verschachtelt.'); }
    i = gt + 1;
  }
  if (stapel.length > 1) throw new PimLeseFehler(`XML-Struktur fehlerhaft: <${oben().name}> wird nicht geschlossen.`, 'Die Datei ist vermutlich abgeschnitten. Bitte neu exportieren.');
  return wurzel;
}
/** @param {XmlKnoten | undefined} k @param {string} name */
const kind = (k, name) => k?.kinder.find(x => x.name === name);
/** @param {XmlKnoten | undefined} k @param {string} name */
const kinder = (k, name) => (k?.kinder || []).filter(x => x.name === name);
/** Text eines Knotens samt Unterknoten (z. B. <DESCRIPTION_LONG> mit HTML) @param {XmlKnoten | undefined} k @returns {string} */
const textVon = k => !k ? '' : (k.text + k.kinder.map(textVon).join('')).trim();
/** @param {XmlKnoten | undefined} k @param {string[]} pfad */
const t = (k, ...pfad) => { let x = k; for (const p of pfad) x = kind(x, p); return textVon(x); };

/* ---------------------------------------------------------------------
   2. BMEcat 2005: T_NEW_CATALOG / T_UPDATE_PRODUCTS → PRODUCT bzw. ARTICLE (BMEcat 1.2)
   --------------------------------------------------------------------- */
// Merkmalsnamen, unter denen ANTEROS die SAP- und Shop-Nummer eines Artikels ausgibt (Exportprofil; Groß/klein egal)
const SAP_NAMEN = ['sap-materialnummer', 'sap materialnummer', 'materialnummer', 'sap'], SHOP_NAMEN = ['shop-nummer', 'shop nummer', 'shopnummer', 'shop-artikelnummer', 'shop'];
const KURZ_NAMEN = ['kurztext', 'werbetext', 'werbezeile'], INTERN = [...SAP_NAMEN, ...SHOP_NAMEN, ...KURZ_NAMEN];
/** Vollständige Adresse einer Mediendatei: absolute https-Adresse bleibt, sonst relativ zu MIME_ROOT; ohne Basis leer.
    @param {string} datei @param {string} wurzel @returns {string} */
export function medienAdresse(datei, wurzel) {
  const d = String(datei || '').trim();
  try {
    if (/^https?:\/\//i.test(d)) return new URL(d).href;
    if (!/^https?:\/\//i.test(wurzel)) return '';
    return new URL(d.replace(/^\/+/, ''), wurzel.endsWith('/') ? wurzel : `${wurzel}/`).href;
  } catch { return ''; }
}
/** @param {string} text @returns {PimProdukt[]} */
export function leseBmecat(text) {
  const doc = leseXml(text), bme = kind(doc, 'BMECAT');
  if (!bme) throw new PimLeseFehler('Das ist keine BMEcat-Datei (Element <BMECAT> fehlt).', 'Im Exportprofil von ANTEROS „BMEcat 2005“ wählen oder die CSV-Vorlage verwenden.');
  // Basisadresse der Mediendateien (HEADER › CATALOG › MIME_ROOT), z. B. https://…/media/…/bigweb/
  const wurzel = t(bme, 'HEADER', 'CATALOG', 'MIME_ROOT');
  const katalog = kind(bme, 'T_NEW_CATALOG') || kind(bme, 'T_UPDATE_PRODUCTS') || kind(bme, 'T_UPDATE_PRICES');
  const saetze = [...kinder(katalog, 'PRODUCT'), ...kinder(katalog, 'ARTICLE')];
  if (!saetze.length) throw new PimLeseFehler('Die BMEcat-Datei enthält keine Produkte.', 'Prüfen, ob das Exportprofil die richtige Produktfamilie enthält.');
  return saetze.map(p => {
    const details = kind(p, 'PRODUCT_DETAILS') || kind(p, 'ARTICLE_DETAILS');
    const merkmale = [...kinder(p, 'PRODUCT_FEATURES'), ...kinder(p, 'ARTICLE_FEATURES')].flatMap(f => kinder(f, 'FEATURE').map(x => ({ name: t(x, 'FNAME'), wert: kinder(x, 'FVALUE').map(textVon).join(', '), einheit: t(x, 'FUNIT') }))).filter(x => x.name);
    const klassen = [...kinder(p, 'PRODUCT_FEATURES'), ...kinder(p, 'ARTICLE_FEATURES')].map(f => ({ system: t(f, 'REFERENCE_FEATURE_SYSTEM_NAME'), id: t(f, 'REFERENCE_FEATURE_GROUP_ID') })).filter(x => x.system || x.id);
    // Medien: BMEcat-Standard (MIME_INFO) und ETIM/EDXF (USER_DEFINED_EXTENSIONS › UDX.EDXF.MIME_INFO, so liefert ANTEROS)
    const standard = kinder(kind(p, 'MIME_INFO'), 'MIME').map(m => ({ datei: t(m, 'MIME_SOURCE'), zweck: t(m, 'MIME_PURPOSE') || 'others', titel: t(m, 'MIME_DESCR'), typ: t(m, 'MIME_TYPE'), code: '' }));
    const edxf = kinder(kind(kind(p, 'USER_DEFINED_EXTENSIONS'), 'UDX.EDXF.MIME_INFO'), 'UDX.EDXF.MIME').map(m => ({ datei: t(m, 'UDX.EDXF.MIME_SOURCE'),
      zweck: t(m, 'UDX.EDXF.MIME_DESIGNATION') || 'others', titel: t(m, 'UDX.EDXF.MIME_DESCR'), typ: '', code: t(m, 'UDX.EDXF.MIME_CODE') }));
    const medien = [...standard, ...edxf].filter(m => m.datei).map(m => ({ ...m, url: medienAdresse(m.datei, wurzel) }));
    const beziehungen = [...kinder(p, 'PRODUCT_REFERENCE'), ...kinder(p, 'ARTICLE_REFERENCE')].map(r => ({ art: r.attr.type || 'others', ziel: t(r, 'PROD_ID_TO') || t(r, 'ART_ID_TO') })).filter(r => r.ziel);
    const wert = (/** @type {string[]} */ namen) => merkmale.find(x => namen.includes(x.name.trim().toLowerCase()))?.wert.trim() || '';
    return {
      quelle: 'ANTEROS', externeId: t(p, 'SUPPLIER_PID') || t(p, 'SUPPLIER_AID'), name: t(details, 'DESCRIPTION_SHORT'), kurztext: wert(KURZ_NAMEN),
      langtext: t(details, 'DESCRIPTION_LONG'), sap: wert(SAP_NAMEN) || t(details, 'MANUFACTURER_PID'), shop: wert(SHOP_NAMEN) || t(details, 'BUYER_PID'),
      merkmale: merkmale.filter(x => !INTERN.includes(x.name.trim().toLowerCase())), medien, beziehungen, klassen,
    };
  });
}

/* ---------------------------------------------------------------------
   3. CSV: eine Zeile je Datensatz, Spalten nach Vorlage. Merkmale als „Merkmal: Name [Einheit]“,
      Bilder als „Bild 1“, „Bild 2“ …, Zubehör/Ersatzteile kommagetrennt.
   --------------------------------------------------------------------- */
export const CSV_SPALTEN = ['Produkt-ID', 'Name', 'Kurztext', 'Langtext', 'SAP-Materialnummer', 'Shop-Nummer', 'Merkmal: <Name> [Einheit]', 'Bild 1 … Bild n', 'Datenblatt', 'Zubehör', 'Ersatzteile'];
/** @param {Buffer | string} buf @returns {PimProdukt[]} */
export function leseAnterosCsv(buf) {
  const zeilen = parseCsv(buf).rows;
  if (zeilen.length < 2) throw new PimLeseFehler('Die CSV-Datei enthält keine Datenzeilen.', 'Erste Zeile: Spaltennamen, darunter eine Zeile je Produkt bzw. Artikel.');
  const kopf = zeilen[0].map(h => String(h).trim()), idx = (/** @type {string} */ n) => kopf.findIndex(h => h.toLowerCase() === n.toLowerCase());
  if (idx('Produkt-ID') < 0) throw new PimLeseFehler('In der CSV-Datei fehlt die Spalte „Produkt-ID“.', `Erwartete Spalten: ${CSV_SPALTEN.join(', ')}.`);
  return /** @type {PimProdukt[]} */ (/** @type {unknown} */ (zeilen.slice(1).map(r => {
    const z = (/** @type {string} */ n) => { const i = idx(n); return i < 0 ? '' : String(r[i] ?? '').trim(); };
    const liste = (/** @type {string} */ n) => z(n).split(/[,;|]/).map(x => x.trim()).filter(Boolean);
    const merkmale = kopf.map((h, i) => { const m = /^Merkmal:\s*(.+?)\s*(?:\[(.*)\])?$/i.exec(h); return m && String(r[i] ?? '').trim() ? { name: m[1], wert: String(r[i]).trim(), einheit: m[2] || '' } : null; }).filter(x => !!x);
    const medien = kopf.map((h, i) => /^Bild\s*\d+$/i.test(h) && String(r[i] ?? '').trim() ? { datei: String(r[i]).trim(), zweck: /^Bild\s*1$/i.test(h) ? 'normal' : 'detail', titel: '', typ: '', code: '', url: medienAdresse(String(r[i]), '') } : null).filter(x => !!x);
    if (z('Datenblatt')) medien.push({ datei: z('Datenblatt'), zweck: 'data_sheet', titel: 'Datenblatt', typ: 'application/pdf', code: '', url: medienAdresse(z('Datenblatt'), '') });
    return {
      quelle: 'ANTEROS', externeId: z('Produkt-ID'), name: z('Name'), kurztext: z('Kurztext'), langtext: z('Langtext'), sap: z('SAP-Materialnummer'), shop: z('Shop-Nummer'),
      merkmale: /** @type {{ name: string, wert: string, einheit: string }[]} */ (merkmale), medien: /** @type {any[]} */ (medien),
      beziehungen: [...liste('Zubehör').map(ziel => ({ art: 'accessories', ziel })), ...liste('Ersatzteile').map(ziel => ({ art: 'sparepart', ziel }))], klassen: [],
    };
  }).filter(p => p.externeId)));
}

/* ---------------------------------------------------------------------
   4. Datei je nach Endung bzw. Inhalt lesen
   --------------------------------------------------------------------- */
/**
 * @typedef {{ quelle: 'ANTEROS', externeId: string, name: string, kurztext: string, langtext: string, sap: string, shop: string,
 *   merkmale: { name: string, wert: string, einheit: string }[], medien: { datei: string, zweck: string, titel: string, typ: string, code: string, url: string }[],
 *   beziehungen: { art: string, ziel: string }[], klassen: { system: string, id: string }[] }} PimProdukt
 * @param {Buffer} buf @param {string} dateiname @returns {{ format: 'bmecat' | 'csv', produkte: PimProdukt[] }}
 */
export function lesePimDatei(buf, dateiname = '') {
  if (buf.length > GRENZE_BYTES) throw new PimLeseFehler('Die Datei ist zu groß (über 25 MB).', 'Bitte den Export auf eine Produktfamilie begrenzen.');
  const anfang = buf.subarray(0, 512).toString('utf8').replace(/^﻿/, '').trimStart();
  if (/\.xml$/i.test(dateiname) || anfang.startsWith('<')) return { format: 'bmecat', produkte: leseBmecat(buf.toString('utf8').replace(/^﻿/, '')) };
  if (/\.(csv|txt)$/i.test(dateiname) || !dateiname) return { format: 'csv', produkte: leseAnterosCsv(buf) };
  throw new PimLeseFehler(`Dateiformat „${dateiname}“ wird nicht unterstützt.`, 'Möglich sind BMEcat (XML) und CSV nach Vorlage.');
}
