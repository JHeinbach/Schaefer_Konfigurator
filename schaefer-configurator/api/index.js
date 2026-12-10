/* Vercel: alles außer /app und /gemeinsam (statisch, vercel.json) beantwortet diese eine Funktion mit demselben Server wie sonst.
   Inhalt: Vorbereitung je Instanz · handler */
import { vorbereiten, beantworten } from '../server/start.js';

let bereit = null;
export default async function handler(req, res) {
  // vercel.json reicht die ursprüngliche Adresse als __pfad weiter
  const u = new URL(req.url, 'http://x'), pfad = u.searchParams.get('__pfad');
  if (pfad !== null) { u.searchParams.delete('__pfad'); req.url = (pfad === 'start' ? '/' : '/' + pfad.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')) + u.search; }
  try { await (bereit ||= vorbereiten()); }
  catch (e) { bereit = null; console.error('Start fehlgeschlagen', e); res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '20' }); res.end('Der Konfigurator startet gerade oder ist nicht vollständig eingerichtet. Bitte gleich noch einmal versuchen.'); return; }
  await beantworten(req, res);
}
