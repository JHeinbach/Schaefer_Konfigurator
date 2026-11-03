// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Einstellungen der Kundensicht
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen und Speichern (Einstellung „kundensicht“ in der Tabelle settings, ohne Migration)
        • preiseAnzeigen: globaler Schalter – Standard AUS, d. h. im Konfigurator steht überall „Auf Anfrage“
        • produkte: Ausnahmen je Produkt ('anzeigen' | 'ausblenden'); fehlt ein Eintrag, gilt der globale Schalter
        • vertriebEmail: Postfach, das jede neue Anfrage samt Angebotsunterlagen erhält
        • datenquelle: 'echt' (Standard) zeigt nur Produkte aus echten Unterlagen, 'generiert' nur die Beispieldaten (products.data_origin)
     2. preiseSichtbar(): gilt für ein Produkt der Preis?
     3. ohnePreise(): Produktdefinition ohne Preise – der Browser kann so auch im Quelltext keine Preise lesen.
        Gespeicherte Vorgänge rechnet der Server weiterhin mit den echten Preisen (Mitarbeiterbereich, SAP).
   ===================================================================== */
import { getSetting, setSetting, audit } from './system.js';

const KEY = 'kundensicht';
const MODES = new Set(['anzeigen', 'ausblenden']);

/** @typedef {{ preiseAnzeigen: boolean, produkte: Record<string, 'anzeigen' | 'ausblenden'>, vertriebEmail: string, datenquelle: 'echt' | 'generiert' }} Kundensicht */

/* 1. Lesen und Speichern */
/** @param {unknown} raw @returns {Kundensicht} */
export function normalize(raw) {
  const o = /** @type {Record<string, any>} */ (raw && typeof raw === 'object' ? raw : {});
  /** @type {Record<string, 'anzeigen' | 'ausblenden'>} */ const produkte = {};
  for (const [k, v] of Object.entries(o.produkte && typeof o.produkte === 'object' ? o.produkte : {})) if (MODES.has(v)) produkte[String(k).slice(0, 80)] = v;
  const mail = String(o.vertriebEmail || '').trim().toLowerCase().slice(0, 160);
  return { preiseAnzeigen: o.preiseAnzeigen === true, produkte, vertriebEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? mail : '', datenquelle: o.datenquelle === 'generiert' ? 'generiert' : 'echt' };
}
/** @returns {Promise<Kundensicht>} */
export async function read() { return normalize(await getSetting(KEY, null)); }
/** @param {unknown} value @param {string} actor @returns {Promise<Kundensicht>} */
export async function save(value, actor) {
  // Fehlende Felder behalten ihren Wert (z. B. ändert ein Speichern der Preisanzeige die Datenquelle nicht)
  const next = normalize({ ...(await read()), .../** @type {object} */ (value && typeof value === 'object' ? value : {}) });
  await setSetting(KEY, next);
  await audit(actor, 'kundensicht-geaendert', '', { preiseAnzeigen: next.preiseAnzeigen, ausnahmen: Object.keys(next.produkte).length, vertriebEmail: next.vertriebEmail, datenquelle: next.datenquelle });
  return next;
}

/* 2. Preis sichtbar? */
/** @param {Kundensicht} cfg @param {string} productId */
export function preiseSichtbar(cfg, productId) {
  const m = cfg.produkte[productId];
  return m ? m === 'anzeigen' : cfg.preiseAnzeigen;
}

/* 3. Definition ohne Preise */
/** @template {Record<string, any>} T @param {T} def @returns {T} */
export function ohnePreise(def) {
  const d = structuredClone(def);
  for (const pos of d.positions || []) {
    if ('price' in pos) pos.price = null;
    for (const row of pos.rows || []) if ('price' in row) row.price = null;
  }
  if (d.rack && typeof d.rack === 'object') d.rack.prices = {};
  return d;
}
