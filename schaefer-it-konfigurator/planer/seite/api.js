/* Aufrufe an den eigenen Server. Pfade ab /api, z. B. api('/planer/projekte').
   Wie im Admin: X-SKP bei schreibenden Aufrufen, X-Admin mit dem Schlüssel des Tabs (nur im sessionStorage).
   Fehler tragen code, status, hinweis, details; code 'anmelden' = Sitzung fehlt oder ist abgelaufen. */
const SCHLUESSEL = 'admin-schluessel';
export const schluessel = () => { try { return sessionStorage.getItem(SCHLUESSEL) || ''; } catch { return ''; } };
export const schluesselSetzen = w => { try { if (w) sessionStorage.setItem(SCHLUESSEL, w); else sessionStorage.removeItem(SCHLUESSEL); } catch { /* privates Fenster */ } };

export async function api(pfad, { methode = 'GET', daten, roh, antwort = false, abbruch } = {}) {
  const kopf = { ...(methode === 'GET' ? {} : { 'X-SKP': '1' }), ...(schluessel() ? { 'X-Admin': schluessel() } : {}), ...(daten ? { 'Content-Type': 'application/json' } : {}) };
  let r;
  try { r = await fetch(`/api${pfad}`, { method: methode, headers: kopf, body: roh ?? (daten ? JSON.stringify(daten) : undefined), signal: abbruch }); } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw Object.assign(new Error('Keine Verbindung zum Server.'), { code: 'offline', status: 0 });
  }
  if (antwort && r.ok) return r;
  const d = await r.json().catch(() => ({}));
  if (d.code === 'zugang') location.reload();
  if (!r.ok) throw Object.assign(new Error(d.fehler || 'Das hat nicht geklappt.'), { code: d.code || '', hinweis: d.hinweis || '', details: d.details, status: r.status });
  return d;
}
