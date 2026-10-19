/* =====================================================================
   Lokale Entwürfe gegen einen geladenen Vorgang abgleichen
   Inhalt
     1. Nur Entwürfe desselben Vorgangs berücksichtigen
     2. Gleiche Revision: ungespeicherte Änderungen wiederherstellen
     3. Neuerer/gesperrter Serverstand: Kopie anbieten, niemals überschreiben
     4. Beim gemeinsamen Bearbeiten (Live-Abgleich) ist ein Entwurf ohne ausstehende Änderungen
        (pending: false) vollständig beim Server – dann gibt es nichts wiederherzustellen
   ===================================================================== */
export function draftRecovery(draft, saved) {
  if (!draft || !saved || draft.savedId !== saved.id || !draft.v || typeof draft.v !== 'object' || Array.isArray(draft.v)) return 'none';
  if (draft.pending === false) return 'none';
  const changed = JSON.stringify(draft.v) !== saved.dirtyFrom || Number(draft.quantity || 1) !== Number(saved.qty || 1) || String(draft.name || '') !== String(saved.title || '');
  if (!changed) return 'none';
  if (Number(draft.savedRevision) !== Number(saved.revision) || ['angebot', 'bestellt', 'abgelehnt', 'archiviert'].includes(saved.status)) return 'conflict';
  return 'restore';
}
