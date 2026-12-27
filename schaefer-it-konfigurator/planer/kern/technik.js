/* IT-Technik für den Planer: 19 Zoll (werkzeug/bau/technik.js, samt eigenen Geräten des Projekts) und 21 Zoll (technik-ocp.js) unter einem Zugriff.
   techVon(id)            Gerätedaten oder null (SCHÄFER-Einbauten haben keine)
   weiteVon(id)           Einbauweite des Geräts: 19 oder 21
   feldlage(eintrag, v)   Einbaufelder eines Schranks von unten: [{ n, start, einheit, weite }]; start = erste durchgezählte Höheneinheit
   passtInFeld(eintrag, feld, id)   Gehört das Gerät in dieses Feld?
   grundGegen(eintrag, v, id)       Warum ein Gerät oder Einbau grundsätzlich nicht in diesen Schrank passt, sonst '' */
import { TECHNIK } from '../../werkzeug/bau/technik.js';
import { OCP_TECHNIK } from '../../werkzeug/bau/technik-ocp.js';
import { hindernis } from '../../werkzeug/bau/belegung.js';

export { OCP_TECHNIK, TECHNIK };
export const techVon = id => TECHNIK[id] || OCP_TECHNIK[id] || null;
export const weiteVon = id => (OCP_TECHNIK[id] ? 21 : 19);
export function feldlage(eintrag, v) {
  if (eintrag.lage) return eintrag.lage(v);
  let ab = 1;
  return eintrag.felder(v).map(n => { const feld = { n, start: ab, einheit: eintrag.einheit, weite: eintrag.weite }; ab += n; return feld; });
}
/** Schränke mit eigener Belegung (OCP Rack) nehmen nur IT-Technik auf, keine Einbauten in 19 Zoll wie Rangierpanel oder Fachboden */
export const passtInFeld = (eintrag, feld, id) => weiteVon(id) === feld.weite && (!eintrag.belegung || !!techVon(id));
export function grundGegen(eintrag, v, id) {
  const felder = feldlage(eintrag, v);
  if (!felder.length) return 'Dieses Produkt lässt sich nicht bestücken.';
  if (!felder.some(f => passtInFeld(eintrag, f, id))) return weiteVon(id) === 21 ? '21 Zoll gibt es nur im OCP Rack.' : eintrag.belegung ? 'Hier passen nur Geräte.' : 'Die Einbauweite passt nicht.';
  return eintrag.ohne(v)[id] || (weiteVon(id) === 21 ? '' : hindernis(id, { ...v, platzTiefe: eintrag.platzTiefe(v) }));
}
