/* =====================================================================
   Robuste Serveranfragen
   Inhalt
     1. Einheitliche Fehler mit nächstem Schritt und stabiler Kennung
     2. Zeitgrenze, Abbruch und Prüfung erfolgreicher JSON-Antworten; Bereichskennung (X-Bereich) der Seite
   ===================================================================== */
export class RequestError extends Error {
  constructor(status, message, { hint = '', code = '', details } = {}) { super(message); this.name = 'RequestError'; this.status = status; this.hint = hint; this.code = code; this.details = details; }
}
export function responseError(status, data) {
  const hints = { 401: 'Bitte erneut anmelden. Ihre aktuelle Auswahl bleibt erhalten.', 403: 'Für diese Aktion fehlt die Berechtigung. Bitte die Verwaltung kontaktieren.', 404: 'Bitte die Übersicht neu laden und den Eintrag erneut öffnen.', 409: 'Der Stand wurde inzwischen geändert. Bitte den aktuellen Stand laden oder Ihre Änderungen als Kopie sichern.', 413: 'Bitte eine kleinere Datei auswählen.', 429: 'Bitte eine Minute warten und danach erneut versuchen.' };
  return new RequestError(status, data?.fehler || (status >= 500 ? 'Der Server ist gerade nicht erreichbar oder konnte die Anfrage nicht abschließen.' : `Die Aktion konnte nicht abgeschlossen werden (HTTP ${status}).`), {
    hint: data?.hinweis || hints[status] || 'Bitte erneut versuchen. Bei wiederholtem Fehler die Uhrzeit und den Fehlercode an das Entwicklungsteam melden.', code: data?.code || `http_${status}`, details: data?.details,
  });
}
export async function requestJson(path, { method = 'GET', body, raw, headers = {}, signal, timeoutMs = 30000 } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort(signal?.reason);
  if (signal?.aborted) cancel(); else signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  // Bereich der Seite (Rack-Konfigurator, Rack-Mitarbeiterbereich: data-bereich="rack") – der Server filtert Listen danach
  const bereich = typeof document !== 'undefined' ? document.documentElement.dataset.bereich : '';
  const opts = { method, headers: { 'X-SKP': '1', ...(bereich ? { 'X-Bereich': bereich } : {}), ...headers }, credentials: 'same-origin', signal: controller.signal };
  if (raw !== undefined) opts.body = raw;
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json'; }
  try {
    const response = await fetch(path, opts);
    let data = null;
    if ((response.headers.get('content-type') || '').includes('json')) {
      try { data = await response.json(); } catch (error) { if (controller.signal.aborted) throw error; }
    }
    if (!response.ok) throw responseError(response.status, data);
    if (response.status === 204) return null;
    if (!data || typeof data !== 'object') throw new RequestError(response.status, 'Der Server hat keine lesbare Bestätigung geliefert.', { code: 'antwort_unlesbar', hint: 'Bitte den aktuellen Stand neu laden und prüfen, ob die Aktion bereits übernommen wurde, bevor Sie sie wiederholen.' });
    return data;
  } catch (e) {
    if (e instanceof RequestError || signal?.aborted) throw e;
    throw new RequestError(0, timedOut ? 'Der Server hat nicht rechtzeitig geantwortet.' : 'Die Verbindung zum Server wurde unterbrochen.', { code: timedOut ? 'zeitueberschreitung' : 'verbindung', hint: 'Bitte die Verbindung prüfen und den aktuellen Stand neu laden. Bei Speichern oder Hochladen zuerst prüfen, ob die Aktion bereits übernommen wurde. Ihre Auswahl im Konfigurator bleibt erhalten.' });
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
