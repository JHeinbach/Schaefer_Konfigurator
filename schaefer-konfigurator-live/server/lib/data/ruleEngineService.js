// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Regel-Engine-Dienst (ohne Datenbank)
   ---------------------------------------------------------------------
   Inhalt
     1. evaluateConfiguration(): Regeln (REQUIRES/EXCLUDES/Mengen/Sichtbarkeit) und Artikeltabellen
        durchsetzen, Stückliste und Preise in Cent berechnen – identisch im Browser und auf dem Server;
        Rack-Produkte (engine: 'rack') über server/lib/rack-engine.js
     2. validateSelection(): nur prüfen (gültig? welche Anpassungen? welche Probleme?)
     3. buildSnapshot(): calculation_snapshot für quotes
     4. toQuoteItems() / toCharacteristicValues(): Eingaben für save_quote_atomic (Belegpositionen,
        SAP-Merkmalsbewertung) aus dem Engine-Ergebnis
     5. sampleTest(): Stichprobe für den Produkt-Assistenten (500 zufällige Auswahlen)

   Die eigentliche Logik steht in shared/engine.js (läuft unverändert im Browser). Dieser Dienst ist
   die einzige Stelle, an der der Server sie aufruft – „dem Browser wird nichts geglaubt“: Preise
   und Stückliste werden beim Speichern immer neu berechnet.
   ===================================================================== */
import { HttpError } from '../http.js';
import { evaluate, summarize, charById, nameOf } from '../../../shared/engine.js';
import { evaluateRack } from '../rack-engine.js';

/** @typedef {import('./domain.types.js').ProductDefinition} ProductDefinition */
/** @typedef {import('./domain.types.js').Evaluation} Evaluation */
/** @typedef {import('./domain.types.js').SummaryRow} SummaryRow */

/* 1. Auswerten */
/**
 * @param {ProductDefinition} def
 * @param {Record<string, unknown> | null | undefined} values Auswahl aus dem Browser (wird bereinigt)
 * @param {string | number} discountPercent Kundenrabatt in Prozent (exakt, z. B. "12.50")
 * @returns {{ ev: Evaluation, rows: SummaryRow[] }}
 */
export function evaluateConfiguration(def, values, discountPercent = 0) {
  const pct = Number(discountPercent) || 0;
  // IT-Racks: eigene Katalog- und Stücklistenlogik (rack/src, identisch im Rack-Konfigurator)
  if (/** @type {any} */ (def).engine === 'rack') return evaluateRack(def, values, pct);
  const ev = /** @type {Evaluation} */ (evaluate(def, values && typeof values === 'object' ? values : {}, { discount: pct / 100 }));
  return { ev, rows: /** @type {SummaryRow[]} */ (summarize(def, ev)) };
}

/* 2. Prüfen */
/** @param {ProductDefinition} def @param {Record<string, unknown>} values */
export function validateSelection(def, values) {
  const { ev } = evaluateConfiguration(def, values, 0);
  return { valid: ev.valid, problems: ev.problems, adjustments: ev.adjustments, values: ev.values, state: ev.state };
}

/* 3. Snapshot */
/**
 * @param {ProductDefinition} def @param {Evaluation} ev @param {SummaryRow[]} rows
 * @param {{ includeDefinition: boolean }} opts Definition nur bei Entwürfen einfrieren (Versionen sind unveränderlich)
 * @returns {import('./domain.types.js').CalculationSnapshot}
 */
export function buildSnapshot(def, ev, rows, { includeDefinition }) {
  return {
    productName: def.name, version: def._version || null, technicalRows: rows,
    rows: rows.map(r => ({ g: r.group, n: r.name, v: r.valueName, c: r.c, val: r.value, code: r.code })),
    bom: ev.bom, numbers: ev.numbers, adjustments: ev.adjustments, problems: ev.problems,
    ...(includeDefinition ? { definition: stripRuntime(def) } : {}),
  };
}
/** @param {ProductDefinition} def */
function stripRuntime(def) { const d = { ...def }; delete d._version; delete d._draft; delete d._publishedAt; return d; }

/* 4. Eingaben für save_quote_atomic */
/** Cent → exakte Dezimalzahl als Text („129900“ → „1299.00“) @param {number | null} cents */
export function centsToNumeric(cents) {
  if (cents === null || cents === undefined) return null;
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error(`Ungültiger Centbetrag: ${cents}`);
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}
/** @param {Evaluation} ev @returns {import('./database.types.js').QuoteItemInput[]} */
export function toQuoteItems(ev) {
  return ev.bom.lines.map((l, i) => {
    if (!Number.isInteger(l.qty) || l.qty <= 0) {
      throw new HttpError(422, `Die Menge der Position „${l.text}“ ist keine ganze Zahl (${l.qty}).`, { hinweis: 'Im Produkt-Assistenten die Mengenformel dieser Position prüfen (nur ganze Stückzahlen).', code: 'menge_ungueltig' });
    }
    return {
      position_nr: (i + 1) * 10, item_role: l.role === 'main' ? 'MAIN' : 'OPTION', item_group: l.group || '',
      sap_material_nr: l.sap || null, shop_article_nr: l.shop || null, description: l.text || '',
      quantity_per_unit: l.qty, unit_price: centsToNumeric(l.listUnitCents), weight_kg: typeof l.weight === 'number' ? l.weight : null,
      is_material_missing: !!l.missing,
      configuration_details: { position_key: l.pos, variant_values: l.variant || null, source: l.missing ? 'missing' : (l.variant ? 'table' : 'fixed') },
    };
  });
}
/** Merkmalsbewertung (SAP E1CUVAL): SAP-Merkmal = sapName, sonst Merkmal-ID in Großbuchstaben @param {SummaryRow[]} rows */
export function toCharacteristicValues(rows) {
  return rows.map((r, i) => ({
    char_key: r.c, sort_order: (i + 1) * 10, group_name: r.group || '', characteristic_name: r.name,
    sap_characteristic: r.sapName || r.c.toUpperCase(), value_key: String(r.value ?? ''),
    value_code: r.code !== '' && r.code !== undefined && r.code !== null ? String(r.code) : String(r.value ?? ''), value_name: String(r.valueName ?? ''),
  }));
}

/* 5. Stichprobe */
/** 500 zufällige Auswahlen – zeigt in Worten, welche Kombinationen noch keinen Artikel haben @param {ProductDefinition} def */
export function sampleTest(def) {
  const chars = (def.characteristics || []).filter(c => (c.type || 'choice') === 'choice' && (c.values || []).length);
  const out = { gesamt: 0, ohneArtikel: 0, ohnePreis: 0, angepasst: 0, beispiele: /** @type {string[]} */ ([]) };
  const seen = new Set();
  let seed = 11; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 500; i++) {
    /** @type {Record<string, string>} */ const inp = {};
    for (const c of chars) { const vs = /** @type {import('./domain.types.js').CharacteristicValue[]} */ (c.values); inp[c.id] = vs[Math.floor(rnd() * vs.length)].id; }
    /** @type {Evaluation} */ let ev;
    try { ev = /** @type {Evaluation} */ (evaluate(def, inp)); } catch (e) { return { ...out, fehler: 'Die Auswertung ist fehlgeschlagen: ' + /** @type {Error} */ (e).message }; }
    out.gesamt++;
    if (ev.bom.mainMissing) {
      out.ohneArtikel++;
      const text = chars.map(c => `${c.name}: ${nameOf(charById(def, c.id), ev.values[c.id])}`).join(' · ');
      if (!seen.has(text) && out.beispiele.length < 6) { seen.add(text); out.beispiele.push(text); }
    }
    if (!ev.bom.complete) out.ohnePreis++;
    if (ev.adjustments.length) out.angepasst++;
  }
  return out;
}
