/* =====================================================================
   Befehle: jede Änderung am Projekt läuft hier durch (Oberfläche, Rückgängig, KI-Assistent)
   ---------------------------------------------------------------------
   Ein Befehl: { titel, beschreibung, parameter (JSON-Schema), tun(p, args, hilfe) }. tun ändert den Entwurf p und gibt auf Wunsch einen Wert zurück
   (meist die neue Kennung) oder { wert, text }. Fehler für den Anwender mit throw new Error('…').
   BEFEHLE            alle Befehle nach Namen („reihe.neu“)
   ausfuehren(projekt, name, args) → { projekt, wert, text }; unveränderte Teile behalten ihre Identität
   Die Befehle stehen nach Sachgebiet in befehle/*.js.
   ===================================================================== */
import { PROJEKT_BEFEHLE } from './befehle/projekt.js';
import { RAUM_BEFEHLE } from './befehle/raum.js';
import { SCHRANK_BEFEHLE } from './befehle/schrank.js';
import { PLAN_BEFEHLE } from './befehle/plan.js';
import { KLIMA_BEFEHLE } from './befehle/klima.js';
import { STROM_BEFEHLE } from './befehle/strom.js';
import { ANGEBOT_BEFEHLE } from './befehle/angebot.js';
import { ZEIGEN_BEFEHLE } from './befehle/zeigen.js';
import { PRUEFUNG_BEFEHLE } from './befehle/pruefung.js';

export const BEFEHLE = { ...PROJEKT_BEFEHLE, ...RAUM_BEFEHLE, ...SCHRANK_BEFEHLE, ...PLAN_BEFEHLE, ...KLIMA_BEFEHLE, ...STROM_BEFEHLE, ...ANGEBOT_BEFEHLE, ...ZEIGEN_BEFEHLE, ...PRUEFUNG_BEFEHLE };

/** Struktur teilen: Gleiches aus alt weiterverwenden, damit === erkennt, was sich nicht geändert hat */
export function teilen(alt, neu) {
  if (Object.is(alt, neu) || !alt || !neu || typeof alt !== 'object' || typeof neu !== 'object' || Array.isArray(alt) !== Array.isArray(neu)) return neu;
  if (Array.isArray(neu)) {
    const je = new Map(alt.filter(x => x?.id).map(x => [x.id, x]));
    let gleich = alt.length === neu.length;
    const l = neu.map((x, i) => { const y = teilen(x?.id ? je.get(x.id) ?? alt[i] : alt[i], x); if (y !== alt[i]) gleich = false; return y; });
    return gleich ? alt : l;
  }
  const k = Object.keys(neu); let gleich = k.length === Object.keys(alt).length; const o = {};
  for (const n of k) { o[n] = teilen(alt[n], neu[n]); if (!(n in alt) || !Object.is(o[n], alt[n])) gleich = false; }
  return gleich ? alt : o;
}

/** Prüft Argumente gegen das kleine JSON-Schema der Befehle. Rückgabe: bereinigte Argumente, wirft bei Fehlern */
export function argumentePruefen(schema, args, wo = '') {
  const fehler = t => { throw new Error(`${wo || 'Angaben'}: ${t}`); };
  if (args == null) { if (schema.type === 'object') return argumentePruefen(schema, {}, wo); return args; }
  const arten = [].concat(schema.type || []);
  if (arten.includes('object') && typeof args === 'object' && !Array.isArray(args)) {
    if (!schema.properties) return args;
    for (const n of schema.required || []) if (args[n] == null) fehler(`„${n}“ fehlt`);
    return Object.fromEntries(Object.entries(args).filter(([n, v]) => v !== undefined && (schema.properties[n] || schema.additionalProperties)).map(([n, v]) => [n, schema.properties[n] ? argumentePruefen(schema.properties[n], v, n) : v]));
  }
  if (arten.includes('array') && Array.isArray(args)) { if (args.length > (schema.maxItems ?? 1000)) fehler('zu viele Einträge'); return args.map(x => argumentePruefen(schema.items || {}, x, wo)); }
  if (arten.includes('number') || arten.includes('integer')) { const n = typeof args === 'string' && args.trim() !== '' ? Number(args) : args; if (typeof n === 'number' && Number.isFinite(n)) return Math.min(schema.maximum ?? Infinity, Math.max(schema.minimum ?? -Infinity, arten.includes('integer') ? Math.round(n) : n)); }
  if (arten.includes('boolean') && typeof args === 'boolean') return args;
  if (arten.includes('string') && ['string', 'number'].includes(typeof args)) { const t = String(args); if (schema.enum && !schema.enum.includes(t)) fehler(`„${t}“ gibt es nicht, möglich: ${schema.enum.join(', ')}`); return schema.maxLength ? t.slice(0, schema.maxLength) : t; }
  if (!arten.length) return args;
  return fehler('ungültiger Wert');
}

export function ausfuehren(projekt, name, args = {}) {
  const b = BEFEHLE[name]; if (!b) throw new Error(`Unbekannter Befehl: ${name}`);
  const entwurf = structuredClone(projekt), r = b.tun(entwurf, argumentePruefen(b.parameter || { type: 'object' }, args)), mitText = r && typeof r === 'object' && 'wert' in r;
  const neu = teilen(projekt, entwurf);
  return { projekt: neu === projekt ? projekt : { ...neu, geaendert: new Date().toISOString() }, wert: mitText ? r.wert : r, text: mitText ? r.text : '' };
}
/** Mehrere Befehle als ein Schritt (ein Rückgängig). liste = [{ name, args }] */
export function ausfuehrenListe(projekt, liste) {
  const werte = []; let p = projekt;
  for (const { name, args } of liste) { const r = ausfuehren(p, name, args); p = r.projekt; werte.push(r); }
  return { projekt: p, werte };
}
