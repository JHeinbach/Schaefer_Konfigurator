/* =====================================================================
   Drosseln je Vorgang (im Speicher)
   ---------------------------------------------------------------------
   Zählt Ereignisse je Schlüssel in einem festen Zeitfenster ab dem ersten Ereignis. Gilt für den laufenden Prozess;
   nach einem Neustart beginnt die Zählung neu. Höchstens MAX_EINTRAEGE Schlüssel, danach fallen abgelaufene heraus.
   Inhalt: zaehlen(schluessel, max, minuten) · drossel(schluessel, max, minuten)
   ===================================================================== */
// Aufgerufen von: server/api.js, server/anfragen.js, server/mail.js
import { fail } from './http.js';

const MAX_EINTRAEGE = 50000, zaehler = new Map();
/** true, solange die Grenze nicht überschritten ist (zählt dabei mit) */
export function zaehlen(schluessel, max, minuten = 15) {
  const jetzt = Date.now(), k = String(schluessel).slice(0, 300);
  if (zaehler.size > MAX_EINTRAEGE) for (const [s, z] of zaehler) if (z.bis < jetzt) zaehler.delete(s);
  let z = zaehler.get(k);
  if (!z || z.bis < jetzt) { z = { anzahl: 0, bis: jetzt + minuten * 60000 }; zaehler.set(k, z); }
  z.anzahl++;
  return z.anzahl <= max;
}
/** Wie zaehlen(), wirft aber 429 */
export function drossel(schluessel, max, minuten = 15) {
  if (!zaehlen(schluessel, max, minuten)) fail(429, 'Zu viele Versuche.', { code: 'gedrosselt', hinweis: minuten > 60 ? 'Bitte morgen erneut versuchen.' : `Bitte in ${minuten} Minuten erneut versuchen.` });
}
