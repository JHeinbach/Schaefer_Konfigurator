/* =====================================================================
   Daten des Moduls Projekt (siehe ../moduldaten.js)
   ---------------------------------------------------------------------
   schritte [{ id, titel, fertig }]   eigene Aufgaben in der Checkliste „Nächste Schritte“ (automatische Schritte: ../projekt/schritte.js)
   ===================================================================== */
export const SCHRITTE_MAX = 60;

const text = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200) : '');

function schrittLaden(s, i) {
  const titel = text(s?.titel);
  if (!titel) return null;
  const id = typeof s.id === 'string' && /^[a-z][a-z0-9-]{1,40}$/.test(s.id) ? s.id : `n${i}`;
  return { id, titel, fertig: s.fertig === true };
}

export const RAUM = {};
export const PROJEKT = {
  schritte: {
    neu: () => [],
    laden: v => (Array.isArray(v) ? v.slice(0, SCHRITTE_MAX).map(schrittLaden).filter(Boolean) : []),
  },
};
