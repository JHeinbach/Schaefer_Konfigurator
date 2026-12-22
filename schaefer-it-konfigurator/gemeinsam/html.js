/* =====================================================================
   HTML maskieren (Browser und Server gleich: Konfigurator, Admin-Bereich, E-Mail-Vorlagen)
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js, app/admin/hilfen.js (reicht esc an den Admin weiter), server/vorlagen/mail-vorlagen.js.
/** Text für HTML und Attribute unschädlich machen @param {unknown} s */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
