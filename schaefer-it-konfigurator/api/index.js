/* =====================================================================
   SCHÄFER Konfigurator – Einstieg auf Vercel (nur dort benutzt)
   ---------------------------------------------------------------------
   /app und /gemeinsam liefert Vercel statisch aus (vercel.json, buildCommand). Alles andere leitet vercel.json als
   /api?__pfad=… an diese eine Funktion weiter; sie stellt die ursprüngliche Adresse wieder her und antwortet mit
   demselben Code wie der eigene Server (server/start.js).
   Inhalt: Vorbereitung je Instanz (Datenbank, mitgelieferte Produkte) · handler
   ===================================================================== */
import { vorbereiten, beantworten } from '../server/start.js';

// Promise der Vorbereitung je Instanz (einmal, bei Fehler beim nächsten Aufruf erneut); Retry-After 20 s in der Antwort 503
let bereit = null;
// Vercel-Funktion: ursprüngliche Adresse herstellen, einmal je Instanz vorbereiten, dann wie der eigene Server antworten
export default async function handler(req, res) {
  // vercel.json reicht die ursprüngliche Adresse als __pfad weiter
  const u = new URL(req.url, 'http://x'), pfad = u.searchParams.get('__pfad');
  if (pfad !== null) { u.searchParams.delete('__pfad'); req.url = (pfad === 'start' ? '/' : '/' + pfad.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')) + u.search; }
  // Einmal je Instanz vorbereiten; schlägt es fehl (z. B. Datenbank nicht erreichbar), versucht es die nächste Anfrage neu
  try { await (bereit ||= vorbereiten()); }
  catch (e) { bereit = null; console.error('Start fehlgeschlagen', e); res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '20' }); res.end('Der Konfigurator startet gerade oder ist nicht vollständig eingerichtet. Bitte gleich noch einmal versuchen.'); return; }
  await beantworten(req, res);
}
