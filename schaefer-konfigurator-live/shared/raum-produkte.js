/* =====================================================================
   Produktkonfigurationen im Raum
   Inhalt: vollständige Ausführung, neutrale Maße/Bezeichnung, gezielte Übernahme in Reihen.
   Preise bleiben ausschließlich Aufgabe der jeweiligen Produkt-Engine auf dem Server.
   ===================================================================== */
import { neueId, reihenNeuPacken } from './raumplan.js';
export function produktKonfiguration(raw) {
  if (!raw || !/^[\w-]{1,100}$/.test(raw.produktId || '') || !['betrieb', 'rack'].includes(raw.bereich)) throw new Error('Die Produktzuordnung fehlt. Bitte im Produktkonfigurator neu öffnen.');
  const m = raw.masse;
  if (!m || !['breite', 'hoehe', 'tiefe'].every(k => Number.isFinite(m[k]) && m[k] > 0 && m[k] <= 100000)) throw new Error('Die Produktmaße sind noch nicht verfügbar. Bitte warten, bis das 3D-Modell aufgebaut ist.');
  if (!raw.werte || Array.isArray(raw.werte) || typeof raw.werte !== 'object' || JSON.stringify(raw.werte).length > 150000) throw new Error('Diese Produktkonfiguration ist ungültig oder zu groß.');
  return { produktId: raw.produktId, bereich: raw.bereich, name: String(raw.name || raw.produktId).slice(0, 160), produktVersion: Number(raw.produktVersion) || null,
    werte: JSON.parse(JSON.stringify(raw.werte)), masse: { breite: m.breite, hoehe: m.hoehe, tiefe: m.tiefe, korpusTiefe: m.korpusTiefe || m.tiefe,
      abteile: Math.max(0, Math.min(1000, Math.floor(Number(m.abteile) || 0))), abteilbreite: Number(m.abteilbreite) || 0, sitzbank: !!m.sitzbank, bankTiefe: Number(m.bankTiefe) || 0 } };
}
/** Neue Produktart nur den angeforderten Elementen zuordnen. Originale bleiben für alle anderen erhalten. */
export function produktUebernehmen(variante, raw, ids = []) {
  const konfiguration = produktKonfiguration(raw), alt = variante.typen, neu = { id: neueId('t'), ...konfiguration };
  if (variante.typen.length >= 100) throw new Error('Höchstens 100 unterschiedliche Ausführungen je Variante. Bitte zuerst unbenutzte Ausführungen entfernen.');
  const ziele = new Set(ids), vorher = variante.elemente;
  if (ids.some(id => !vorher.some(e => e.id === id))) throw new Error('Die gewählten Produkte wurden inzwischen geändert. Bitte erneut aus dem Raum öffnen.');
  variante.typen = [...alt, neu];
  variante.elemente = reihenNeuPacken(vorher, alt, variante.typen, vorher.map(e => ziele.has(e.id) ? { ...e, typ: neu.id } : e));
  return neu;
}
