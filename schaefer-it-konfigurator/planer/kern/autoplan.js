/* Automatische Planung: aus wenigen Angaben ein fertiger Raum. Wird vom Modul Assistent ausgebaut.
   planen(projekt, angaben) → { projekt, raum: Kennung, schritte: ['Text', …] }
   angaben: { kw, racks, breite, tiefe, dichte: 'normal' | 'hoch' | 'ki', redundanz: 'n' | 'n+1' | '2n', name } (alles freiwillig) */
import { ausfuehren } from './befehle.js';
export function planen(projekt, angaben = {}) {
  const r = ausfuehren(projekt, 'raum.neu', { vorlage: angaben.dichte === 'ki' ? 'ki' : (angaben.racks || 12) > 16 ? 'gross' : 'kaltgang', ...(angaben.name ? { name: angaben.name } : {}) });
  return { projekt: r.projekt, raum: r.wert, schritte: [] };
}
