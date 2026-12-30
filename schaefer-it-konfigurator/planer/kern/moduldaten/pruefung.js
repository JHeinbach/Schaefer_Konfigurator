/* =====================================================================
   Daten des Moduls Prüfung an Raum und Projekt (siehe ../moduldaten.js)
   ---------------------------------------------------------------------
   raum.pruefung = {
     grenzen    { Kennung: Wert }   nur Abweichungen von den Vorgaben in ../regeln/grenzen.js
     kenntnis   [{ id (Hinweis), art, grund, am }]   zur Kenntnis genommene Hinweise. art = Stufe an diesem Tag: Wird der Hinweis schlimmer, meldet er sich wieder
   }
   projekt.pruefung = { kenntnis }   für Hinweise, die das ganze Projekt betreffen
   ===================================================================== */
import { GRENZEN, grenzwert } from '../regeln/grenzen.js';

export const KENNTNIS_MAX = 300;
export const GRUND_MAX = 400;
const STUFEN = ['info', 'warnung', 'fehler'];
// eslint-disable-next-line no-control-regex
const text = (v, laenge) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, laenge) : '');

const kenntnisLaden = l => (Array.isArray(l) ? l : [])
  .filter(k => k && typeof k === 'object' && /^[a-zA-Z0-9-]{2,120}$/.test(k.id) && STUFEN.includes(k.art) && text(k.grund, GRUND_MAX).trim())
  .slice(0, KENNTNIS_MAX)
  .map(k => ({ id: k.id, art: k.art, grund: text(k.grund, GRUND_MAX), am: text(k.am, 40) }));
const grenzenLaden = g => Object.fromEntries(Object.keys(GRENZEN).map(id => [id, grenzwert(id, g?.[id] ?? null)]).filter(([id, v]) => v !== null && v !== GRENZEN[id].wert));

export const RAUM = {
  pruefung: { neu: () => ({ grenzen: {}, kenntnis: [] }), laden: j => ({ grenzen: grenzenLaden(j?.grenzen), kenntnis: kenntnisLaden(j?.kenntnis) }) },
};
export const PROJEKT = {
  pruefung: { neu: () => ({ kenntnis: [] }), laden: j => ({ kenntnis: kenntnisLaden(j?.kenntnis) }) },
};
