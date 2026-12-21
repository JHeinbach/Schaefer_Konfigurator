/* =====================================================================
   HTML maskieren (Konfigurator)
   ===================================================================== */
// Aufgerufen von: app/konfigurator/app.js.
/** Text für HTML und Attribute unschädlich machen @param {unknown} s */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
