/* Kleine Helfer für alle Prüfregeln: deutsche Zahlen und der Aufbau eines Hinweises (siehe ../pruefung.js) */
const formate = new Map();
export function de(v, stellen = 0, fest = false) {
  const k = `${stellen}|${fest}`;
  if (!formate.has(k)) formate.set(k, new Intl.NumberFormat('de-DE', { maximumFractionDigits: stellen, minimumFractionDigits: fest ? stellen : 0 }));
  return formate.get(k).format(v).replace('-', '−');
}
export const mm = v => `${de(Math.round(v))} mm`;
export const kg = v => `${de(v)} kg`;
export const kw = v => `${de(v, Math.abs(v) < 100 ? 1 : 0)} kW`;
export const prozent = v => `${de(v * 100)} %`;
/** „A“, „A und B“, „A, B und 3 weitere“ */
export function aufzaehlen(namen, hoechstens = 3) {
  const l = [...new Set(namen)];
  if (l.length <= 1) return l[0] || '';
  if (l.length <= hoechstens) return `${l.slice(0, -1).join(', ')} und ${l.at(-1)}`;
  return `${l.slice(0, hoechstens - 1).join(', ')} und ${l.length - hoechstens + 1} weitere`;
}
/** Hinweis mit Vorgaben; id beginnt mit der Regel */
export const hinweis = (regel, art, titel, mehr = {}) => ({ regel, id: regel, art, titel, wert: '', text: '', ziel: null, vorschlag: null, rechnung: [], ...mehr });
