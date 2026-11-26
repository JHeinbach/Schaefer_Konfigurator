/* =====================================================================
   SCHÄFER Konfigurator Live – Gemini API (gemeinsam für Raumplaner und Kleiderspind)
   ---------------------------------------------------------------------
   geminiJson(teile, schema, { zweck, selbst }) → geparstes JSON der Antwort.
   Modell mit Ersatzmodellen (config.raumKi.modelle), feste Gesamtzeit, verständliche Fehler, Verbrauch je Anfrage im Protokoll.
   Der Schlüssel steht nur im Kopf der Anfrage, nie in der Adresse und nie in Meldungen oder Protokollen.
   Inhalt: kiEingerichtet() · senden (eine Anfrage) · fragen (Ersatzmodelle, Fehler) · lesen (JSON) · geminiJson()
   ===================================================================== */
import { config } from './config.js';
import { HttpError } from './http.js';

export const kiEingerichtet = () => !!config.raumKi.key;
/* Kosten: Bezahlt werden vor allem die ausgegebenen Tokens, Denken eingeschlossen. Deshalb wenig Denken (LOW) und eine Obergrenze;
   das Rechnen danach (Maßstab, Winkel, Anschlüsse, Spindmaße) machen Raumplaner und Konfigurator selbst.
   Ein Bild in hoher Auflösung kostet nur rund 1100–3600 Tokens Eingabe. */
const ZEIT_GESAMT = 230_000, HOECHSTENS_AUSGABE = 12_000;
/** @param {string} modell @param {any[]} teile @param {any} schema @param {boolean} voll  false = ohne Schema und Zusatzeinstellungen (falls das Modell sie ablehnt) @param {AbortSignal} signal */
const senden = (modell, teile, schema, voll, signal) => fetch(`${config.raumKi.url}/models/${encodeURIComponent(modell)}:generateContent`, {
  method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.raumKi.key },
  body: JSON.stringify({ contents: [{ role: 'user', parts: teile }],
    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: HOECHSTENS_AUSGABE,
      ...(voll ? { responseJsonSchema: schema, thinkingConfig: { thinkingLevel: 'LOW' }, mediaResolution: 'MEDIA_RESOLUTION_HIGH' } : {}) } }),
});
/** Antworttext der KI; probiert bei nicht verfügbarem Modell das nächste
 * @param {any[]} teile @param {any} schema @param {{ zweck?: string, selbst?: string }} [o] zweck = Name im Protokoll, selbst = Ausweg ohne KI für die Meldungen */
async function fragen(teile, schema, { zweck = 'KI', selbst = 'Bitte erneut versuchen.' } = {}) {
  const ende = AbortSignal.timeout(ZEIT_GESAMT);
  let letzter = 0;
  for (const modell of config.raumKi.modelle) {
    for (const voll of [true, false]) {
      /** @type {Response} */ let r;
      try { r = await senden(modell, teile, schema, voll, ende); }
      catch (e) {
        if (ende.aborted) throw new HttpError(504, 'Die Auswertung hat zu lange gedauert.', { hinweis: selbst, code: 'ki_zeit' });
        throw new HttpError(502, 'Die KI ist gerade nicht erreichbar.', { hinweis: selbst, code: 'ki_fehler' });
      }
      letzter = r.status;
      if (r.ok) {
        const d = await r.json().catch(() => null);
        if (d?.promptFeedback?.blockReason) throw new HttpError(422, 'Die KI konnte diese Datei nicht auswerten.', { hinweis: selbst, code: 'ki_abgelehnt' });
        const k = d?.candidates?.[0], text = (k?.content?.parts || []).filter((/** @type {any} */ p) => !p.thought).map((/** @type {any} */ p) => p.text || '').join('');
        // Verbrauch je Auswertung (für die Kostenkontrolle im Vercel-Protokoll), ohne Inhalt
        const u = d?.usageMetadata || {};
        console.info(`${zweck}:`, modell, `ein ${u.promptTokenCount ?? '?'}`, `aus ${(u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0)} (davon Denken ${u.thoughtsTokenCount ?? 0})`, k?.finishReason || '');
        if (text) return text;
        throw new HttpError(502, 'Die Antwort der KI war unvollständig.', { hinweis: selbst, code: 'ki_antwort' });
      }
      const fehler = await r.json().catch(() => null), grund = String(fehler?.error?.message || ''), schluessel = r.status === 401 || r.status === 403 || /api key/i.test(grund);
      // Nur Status und Modell protokollieren – nie Schlüssel oder Bild
      console.error(`${zweck}:`, modell, r.status, grund.replace(/key[=:]\S+/gi, 'key=…').slice(0, 200));
      if (schluessel) throw new HttpError(503, 'Der Zugang zur KI ist ungültig.', { hinweis: 'Bitte die Technik informieren (GEMINI_API_KEY prüfen). ' + selbst, code: 'ki_zugang' });
      if (r.status === 400 && voll) continue;           // Schema oder Einstellung nicht unterstützt: einmal ohne
      break;                                             // 404, 429, 5xx: nächstes Modell
    }
  }
  if (letzter === 429) throw new HttpError(429, 'Die KI ist gerade ausgelastet.', { hinweis: 'Bitte in einer Minute erneut versuchen. ' + selbst, code: 'ki_ausgelastet' });
  throw new HttpError(502, 'Die KI hat die Anfrage nicht beantwortet.', { hinweis: selbst, code: 'ki_fehler' });
}
/** JSON auch aus ```-Blöcken lesen @param {string} text @param {string} selbst */
function lesen(text, selbst) {
  const s = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  try { return JSON.parse(s); } catch { throw new HttpError(502, 'Die Antwort der KI war unvollständig.', { hinweis: selbst, code: 'ki_antwort' }); }
}


/** @param {any[]} teile @param {any} schema @param {{ zweck?: string, selbst?: string }} [o] */
export async function geminiJson(teile, schema, o = {}) {
  return lesen(await fragen(teile, schema, o), o.selbst || 'Bitte erneut versuchen.');
}
