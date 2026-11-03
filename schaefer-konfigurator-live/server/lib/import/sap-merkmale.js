// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – SAP-Konfigurationsmöglichkeiten (Merkmale und Werte) lesen, ohne SQL
   ---------------------------------------------------------------------
   Inhalt
     1. SPALTEN: übliche Spaltennamen aus SAP-Listen (CT04/CL24N, Variantenkonfiguration) – deutsch, englisch, technisch
     2. istSapListe(): Kopfzeile sieht nach Merkmal/Wert-Liste aus (für die automatische Erkennung)
     3. leseSapMerkmale(): XLSX/CSV → Datensätze { klasse, merkmal, merkmalName, wert, wertName, attributes }
        Die Kopfzeile darf in den ersten 10 Zeilen stehen; alle übrigen Spalten bleiben verlustfrei erhalten.

   Das genaue Format der SAP-Liste steht noch aus. Erkannt werden die gängigen Spaltennamen; fehlt eine
   Pflichtspalte (Merkmal, Wert), sagt die Meldung, welche Namen gesucht wurden.
   ===================================================================== */
import { readTable } from '../tables.js';

/** @type {Record<'klasse' | 'merkmal' | 'merkmalName' | 'wert' | 'wertName', string[]>} */
export const SPALTEN = {
  klasse: ['klasse', 'klassenname', 'class', 'klasse name', 'class name', 'klart/class'],
  merkmal: ['merkmal', 'merkmalsname', 'merkmalname', 'characteristic', 'characteristic name', 'atnam'],
  merkmalName: ['merkmalbezeichnung', 'merkmalsbezeichnung', 'bezeichnung merkmal', 'merkmalstext', 'characteristic description', 'atbez'],
  wert: ['wert', 'merkmalwert', 'merkmalswert', 'value', 'characteristic value', 'atwrt'],
  wertName: ['wertbezeichnung', 'bezeichnung wert', 'werttext', 'merkmalswertbezeichnung', 'value description', 'atwtb'],
};
const norm = (/** @type {unknown} */ s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** @param {string[]} kopf */
function spalten(kopf) {
  const k = kopf.map(norm);
  /** @type {Record<string, number>} */
  const i = {};
  for (const [feld, namen] of Object.entries(SPALTEN)) i[feld] = k.findIndex(h => namen.includes(h));
  return i;
}
/** @param {string[][]} rows @returns {number} Index der Kopfzeile oder -1 */
function kopfzeile(rows) {
  for (let r = 0; r < Math.min(10, rows.length); r++) { const i = spalten(rows[r]); if (i.merkmal >= 0 && i.wert >= 0) return r; }
  return -1;
}

/** @param {Buffer} buf @param {string} dateiname */
export function istSapListe(buf, dateiname) {
  try { const rows = /** @type {string[][]} */ (readTable(buf, dateiname).rows); return kopfzeile(rows) >= 0 && !rows.slice(0, 2).some(r => r.includes('code')); }
  catch { return false; }
}

/**
 * @param {Buffer} buf @param {string} dateiname
 * @returns {{ format: 'xlsx' | 'csv', werte: { klasse: string, merkmal: string, merkmalName: string, wert: string, wertName: string, attributes: Record<string, { label: string, wert: string }>, zeile: number }[],
 *   fehler: { zeile: number, code: string, text: string }[], warnungen: { zeile: number, code: string, text: string }[], zeilen: number }}
 */
export function leseSapMerkmale(buf, dateiname) {
  const t = /** @type {{ rows: string[][], format: string }} */ (readTable(buf, dateiname));
  const r0 = kopfzeile(t.rows);
  if (r0 < 0) throw Object.assign(new Error('In der SAP-Liste fehlen die Spalten „Merkmal“ und „Wert“.'), { hint: `Gesucht werden z. B. ${SPALTEN.merkmal.slice(0, 3).join('/')} und ${SPALTEN.wert.slice(0, 3).join('/')} in einer der ersten 10 Zeilen.` });
  const kopf = t.rows[r0].map(String), i = spalten(kopf), daten = t.rows.slice(r0 + 1);
  const out = { format: /** @type {'xlsx' | 'csv'} */ (t.format === 'xlsx' ? 'xlsx' : 'csv'), werte: /** @type {any[]} */ ([]), fehler: /** @type {any[]} */ ([]), warnungen: /** @type {any[]} */ ([]), zeilen: daten.length };
  const g = (/** @type {string[]} */ r, /** @type {string} */ f) => (i[f] >= 0 ? String(r[i[f]] ?? '').trim() : '');
  const seen = new Set();
  let letztes = { klasse: '', merkmal: '', merkmalName: '' };
  daten.forEach((r, n) => {
    const zeile = r0 + n + 2;
    // SAP-Listen wiederholen Klasse/Merkmal oft nicht in jeder Zeile: leere Felder erben von der Zeile darüber
    const klasse = g(r, 'klasse') || letztes.klasse, merkmal = g(r, 'merkmal') || letztes.merkmal, merkmalName = g(r, 'merkmalName') || (g(r, 'merkmal') ? '' : letztes.merkmalName);
    const wert = g(r, 'wert');
    letztes = { klasse, merkmal, merkmalName };
    if (!wert) { if (g(r, 'merkmal')) out.warnungen.push({ zeile, code: merkmal, text: 'Merkmal ohne Wert.' }); return; }
    if (!merkmal) { out.fehler.push({ zeile, code: '', text: 'Wert ohne Merkmal.' }); return; }
    if (merkmal.length > 120 || wert.length > 200) { out.fehler.push({ zeile, code: merkmal.slice(0, 40), text: 'Merkmal oder Wert ist zu lang.' }); return; }
    const k = `${klasse}\u0000${merkmal}\u0000${wert}`;
    if (seen.has(k)) { out.warnungen.push({ zeile, code: merkmal, text: `Wert „${wert}“ ist doppelt – die erste Zeile gilt.` }); return; }
    seen.add(k);
    /** @type {Record<string, { label: string, wert: string }>} */
    const attributes = {};
    kopf.forEach((h, j) => { const v = String(r[j] ?? '').trim(); if (v && !Object.values(i).includes(j)) attributes[`sap/${j}`] = { label: h || `Spalte ${j + 1}`, wert: v.slice(0, 2000) }; });
    out.werte.push({ klasse: klasse.slice(0, 120), merkmal, merkmalName: merkmalName.slice(0, 300), wert, wertName: g(r, 'wertName').slice(0, 300), attributes, zeile });
  });
  return out;
}
