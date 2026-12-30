/* Kurzschreibweise für die JSON-Schemata der Befehle */
export const O = (properties, required = [], description) => ({ type: 'object', properties, required, ...(description ? { description } : {}) });
export const T = (description, mehr = {}) => ({ type: 'string', description, ...mehr });
/** Bezeichnungen: so lang, wie modell.js sie beim Laden behält */
export const NAME = (description, laenge = 60) => T(description, { maxLength: laenge });
export const N = (description, mehr = {}) => ({ type: 'number', description, ...mehr });
export const I = (description, mehr = {}) => ({ type: 'integer', description, ...mehr });
export const B = description => ({ type: 'boolean', description });
export const W = (description, werte) => ({ type: 'string', enum: werte, description });
export const L = (description, items, mehr = {}) => ({ type: 'array', items, description, ...mehr });
export const FREI = description => ({ type: 'object', description });
/** Wirft, wenn etwas nicht gefunden wurde */
export const muss = (x, was) => { if (!x) throw new Error(`${was} gibt es nicht (mehr).`); return x; };
/** Nur genannte Felder übernehmen */
export const setzen = (ziel, args, felder) => { for (const k of felder) if (args[k] !== undefined) ziel[k] = args[k]; return ziel; };
