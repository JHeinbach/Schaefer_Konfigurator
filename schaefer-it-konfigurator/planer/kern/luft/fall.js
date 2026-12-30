/* =====================================================================
   Lastfall: Was-wäre-wenn der Klimasimulation, ändert die Planung nicht. null heißt „wie geplant“
   ---------------------------------------------------------------------
   FALL Vorgaben · fallLaden(f) geprüfter und aufgefüllter Lastfall (ohne weitere Abhängigkeiten, wird auch beim Laden eines Projekts gebraucht)
   ===================================================================== */
export const FALL = {
  last: 100,            // % der typischen Last
  lastJe: {},           // Platz-ID → % (statt last)
  zuluft: null,         // °C, null = Annahme des Projekts
  wasser: 18,           // Vorlauf Kaltwasser °C
  aussen: 35,           // Außenluft °C (nur DX)
  regel: 'zuluft',      // Kühler regeln auf 'zuluft' oder 'rueckluft'
  luefter: null,        // Drehzahl der Kühler in %, 0 = automatisch, null = wie am Raum geplant
  einhausung: null,     // 'ohne' | 'kalt' | 'warm'
  schottung: null,      // 'ja' | 'nein': Blindblenden und Schottsets
  platten: 25,          // freier Querschnitt der Lochplatten in %
  ausfall: null,        // null | { art: 'kuehler', ids } | { art: 'strom' } | { art: 'wasser' }
};
const zahl = (v, min, max, sonst) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : sonst);
const eins = (v, werte, sonst) => (werte.includes(v) ? v : sonst);

/** Lastfall prüfen und auffüllen */
export function fallLaden(f = {}) {
  const a = f?.ausfall;
  const kennung = /^[a-z][a-z0-9-]{1,60}$/i;
  return {
    last: zahl(f?.last, 0, 200, FALL.last),
    lastJe: Object.fromEntries(Object.entries(f?.lastJe || {}).filter(([k, v]) => kennung.test(k) && Number.isFinite(Number(v))).slice(0, 2000).map(([k, v]) => [k, zahl(v, 0, 400, 100)])),
    zuluft: zahl(f?.zuluft, 10, 35, null),
    wasser: zahl(f?.wasser, 4, 30, FALL.wasser),
    aussen: zahl(f?.aussen, -20, 45, FALL.aussen),
    regel: eins(f?.regel, ['zuluft', 'rueckluft'], 'zuluft'),
    luefter: zahl(f?.luefter, 0, 100, FALL.luefter),
    einhausung: eins(f?.einhausung, ['ohne', 'kalt', 'warm'], null),
    schottung: eins(f?.schottung, ['ja', 'nein'], null),
    platten: zahl(f?.platten, 5, 80, FALL.platten),
    ausfall: a?.art === 'kuehler' && Array.isArray(a.ids) ? { art: 'kuehler', ids: a.ids.filter(x => typeof x === 'string' && kennung.test(x)).slice(0, 200) } : ['strom', 'wasser'].includes(a?.art) ? { art: a.art } : null,
  };
}
