/* =====================================================================
   Kompaktes Animationsmenü
   Inhalt
     1. Unterbewegungen ausblenden, ohne ihre Buttons oder Funktion zu entfernen
     2. Funktionen nach benannten Baugruppen zusammenfassen
   ===================================================================== */
export function animationSections(entries) {
  const sections = new Map();
  for (const entry of entries) {
    const a = entry.anim || entry;
    if (a.menu === false) continue;
    const id = a.assembly || '';
    if (!sections.has(id)) sections.set(id, { id, label: a.assemblyLabel || id, items: [] });
    sections.get(id).items.push(entry);
  }
  return [...sections.values()];
}
