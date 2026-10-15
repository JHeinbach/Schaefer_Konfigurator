/* =====================================================================
   Automatische Produktansicht nach einer Konfigurationsänderung
   Inhalt: 1. Vorrang der bewussten Auswahl 2. Nichtvisuelle Werte ausnehmen
   ===================================================================== */
export function configurationView(characteristics, sectionViews, previous, next, { pinned = [], preferred } = {}) {
  if (preferred) return preferred;
  if (!previous || !next) return null;
  const changed = characteristics.filter(c => !c.internal && c.type !== 'text' && !c.liveAnim && JSON.stringify(previous[c.id]) !== JSON.stringify(next[c.id]));
  const primary = pinned.map(id => changed.find(c => c.id === id)).find(Boolean) || changed[0];
  return primary ? (sectionViews[primary.group] || 'hero') : null;
}
