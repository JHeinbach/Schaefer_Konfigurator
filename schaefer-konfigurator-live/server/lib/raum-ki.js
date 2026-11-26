/* =====================================================================
   SCHÄFER Konfigurator Live – Raumplaner: Grundriss per KI lesen (Gemini API)
   ---------------------------------------------------------------------
   Inhalt
     1. Antwortschema und Anweisung (Wände, Öffnungen, Maße als Lagen 0–1000; gerechnet wird danach in shared/grundriss-ki.js)
     2. Anfrage an Gemini: Modell mit Ersatzmodellen, feste Gesamtzeit, verständliche Fehler, Verbrauch im Protokoll
     3. grundrissAuswerten(): Datei prüfen, auswerten, Antwort auf den vereinbarten Umfang kürzen
   Kein SQL, keine Speicherung: Die Datei geht nur an die Gemini API und wird danach verworfen.
   Ohne GEMINI_API_KEY meldet die Funktion „nicht eingerichtet“ (der Raumplaner bietet dann das Nachzeichnen von Hand an).
   Der Schlüssel steht nur im Kopf der Anfrage, nie in der Adresse und nie in Meldungen oder Protokollen.
   ===================================================================== */
import { config } from './config.js';
import { HttpError } from './http.js';
import { erkennungBereinigen, OEFFNUNGSARTEN, WANDARTEN } from '../../shared/grundriss-ki.js';
import { EINBAUTEN } from '../../shared/raum-einbauten.js';

/* 1. Schema und Anweisung */
const Z = { type: 'number' }, N = { type: ['number', 'null'] };
const obj = (/** @type {Record<string, any>} */ p) => ({ type: 'object', properties: p, required: Object.keys(p) });
const STRECKE = { x1: Z, y1: Z, x2: Z, y2: Z };
const listeVon = (/** @type {Record<string, any>} */ p, beschreibung = '') => ({ type: 'array', ...(beschreibung ? { description: beschreibung } : {}), items: obj(p) });
export const SCHEMA = obj({
  erkannt: { type: 'boolean', description: 'true, wenn ein Grundriss (auch Skizze) zu sehen ist' },
  aussenkontur: listeVon({ x: Z, y: Z }, 'Innenkante der Außenwände, Ecke für Ecke im Uhrzeigersinn'),
  aussenwand_mm: N, raumhoehe_mm: N,
  masse: listeVon({ ...STRECKE, mm: Z }, 'jede lesbare Maßangabe: Anfang und Ende der Maßlinie und der Wert in mm'),
  innenwaende: listeVon({ ...STRECKE, dicke_mm: N, art: { type: 'string', enum: WANDARTEN } }, 'Mittelachse jeder Zwischenwand'),
  oeffnungen: listeVon({ art: { type: 'string', enum: OEFFNUNGSARTEN }, ...STRECKE, breite_mm: N, hoehe_mm: N, bruestung_mm: N, band_x: N, band_y: N, schwenk_x: N, schwenk_y: N }, 'Türen, Tore, Fenster, Durchgänge'),
  pfeiler: listeVon({ ...STRECKE, rund: { type: 'boolean' } }, 'frei stehende Stützen, umschließendes Rechteck'),
  einbauten: listeVon({ art: { type: 'string', enum: Object.keys(EINBAUTEN).filter(k => k !== 'sperrflaeche') }, ...STRECKE }, 'umschließendes Rechteck'),
  raeume: listeVon({ name: { type: 'string' }, x: Z, y: Z, flaeche_m2: N }, 'Raumbeschriftungen mit einem Punkt im Raum'),
  hinweise: { type: 'array', items: { type: 'string' }, description: 'kurz auf Deutsch, nur was unsicher ist' },
});
const ANWEISUNG = `Du liest einen Gebäudegrundriss (CAD-Plan, Scan, Foto oder Handskizze) und gibst seine Geometrie als JSON zurück. Daraus wird ein 3D-Modell des Raums gebaut, deshalb zählt Vollständigkeit und genaue Lage.

Koordinaten: x nach rechts, y nach unten, beides von 0 bis 1000 bezogen auf die ganze Bildbreite bzw. Bildhöhe. Nachkommastellen sind erwünscht.

Vorgehen:
1. Bestimme die dargestellte Einheit (eine Wohnung, Halle, Etage oder ein Raum). Sind mehrere Geschosse abgebildet, nimm das Erdgeschoss bzw. das größte und nenne das in hinweise.
2. aussenkontur: die INNENKANTE der umlaufenden Außenwände als geschlossener Linienzug im Uhrzeigersinn, nur echte Ecken, erste Ecke nicht wiederholen. Fenster und Türen unterbrechen die Kontur nicht.
3. innenwaende: JEDE Wand im Inneren als MITTELACHSE von Ende zu Ende, auch kurze Stummel, Schächte und Vorwände. Eine durchgehende Wand ist eine Strecke – Türen darin unterbrechen sie nicht. Wo Wände aneinanderstoßen, endet die eine an der anderen. Die Außenkontur hier nicht wiederholen. art: wand = massiv, leicht = Trockenbau, glas = Glaswand, halbhoch = Brüstung oder Theke.
4. oeffnungen: x1/y1–x2/y2 sind die beiden Leibungen (lichte Öffnung) auf der Wand. Drehtüren erkennst du am Viertelkreis: band = Punkt, an dem das Türblatt angeschlagen ist; schwenk = Ende des geöffneten Türblatts. Zwei Viertelkreise = doppeltuer. Große Öffnungen an Hallen = tor. Lücken in der Wand ohne Türblatt = durchgang. Doppel- oder Dreifachlinien in der Außenwand = fenster.
   Türangaben wie 88⁵/2¹³⁵ oder 101/213⁵ sind Breite über Höhe in cm. BRH = Brüstungshöhe.
5. masse: ALLE lesbaren Maßzahlen, besonders lange Maßketten. x1/y1–x2/y2 sind die Begrenzungen dieses einen Maßes auf der Maßlinie. Wert in mm: 3,45 → 3450; 345 in einem cm-Plan → 3450; hochgestellte 5 bedeutet Millimeter (12⁵ → 125). Die Einheit aus dem Zusammenhang bestimmen (Türen sind etwa 1 m breit).
6. raeume: Raumnamen wie beschriftet, Punkt in der Raummitte; Fläche, wenn angegeben.
7. pfeiler und einbauten als umschließendes Rechteck. Möbel, Texte, Schraffuren, Achsen, Bäume und Nachbargebäude weglassen.
Maße, die nicht im Plan stehen, sind null – nichts erfinden. Ist kein Grundriss zu sehen: erkannt=false und leere Listen.
Prüfe am Ende: Schließt jede Zwischenwand an? Ist jeder Raum über eine Tür oder einen Durchgang erreichbar? Passen die Maßzahlen zu den Längenverhältnissen?`;

/* 2. Anfrage
   Kosten: Bezahlt werden vor allem die ausgegebenen Tokens, Denken eingeschlossen. Deshalb wenig Denken (LOW) und eine Obergrenze;
   die Rechnung danach (Maßstab, Winkel, Anschlüsse) macht der Planer selbst. Das Bild in hoher Auflösung kostet nur rund 1100 Tokens Eingabe. */
const ZEIT_GESAMT = 230_000, HOECHSTENS_AUSGABE = 12_000;
/** @param {string} modell @param {any[]} teile @param {boolean} voll  false = ohne Schema und Zusatzeinstellungen (falls das Modell sie ablehnt) @param {AbortSignal} signal */
const senden = (modell, teile, voll, signal) => fetch(`${config.raumKi.url}/models/${encodeURIComponent(modell)}:generateContent`, {
  method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.raumKi.key },
  body: JSON.stringify({ contents: [{ role: 'user', parts: teile }],
    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: HOECHSTENS_AUSGABE,
      ...(voll ? { responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'LOW' }, mediaResolution: 'MEDIA_RESOLUTION_HIGH' } : {}) } }),
});
const selbst = 'Bitte erneut versuchen oder den Raum selbst nachzeichnen.';
/** Antworttext der KI; probiert bei nicht verfügbarem Modell das nächste @param {any[]} teile */
async function fragen(teile) {
  const ende = AbortSignal.timeout(ZEIT_GESAMT);
  let letzter = 0;
  for (const modell of config.raumKi.modelle) {
    for (const voll of [true, false]) {
      /** @type {Response} */ let r;
      try { r = await senden(modell, teile, voll, ende); }
      catch (e) {
        if (ende.aborted) throw new HttpError(504, 'Die Auswertung hat zu lange gedauert.', { hinweis: 'Bitte einen kleineren Ausschnitt des Plans hochladen oder den Raum selbst nachzeichnen.', code: 'ki_zeit' });
        throw new HttpError(502, 'Die KI ist gerade nicht erreichbar.', { hinweis: selbst, code: 'ki_fehler' });
      }
      letzter = r.status;
      if (r.ok) {
        const d = await r.json().catch(() => null);
        if (d?.promptFeedback?.blockReason) throw new HttpError(422, 'Die KI konnte diese Datei nicht auswerten.', { hinweis: 'Bitte den Raum selbst nachzeichnen.', code: 'ki_abgelehnt' });
        const k = d?.candidates?.[0], text = (k?.content?.parts || []).filter((/** @type {any} */ p) => !p.thought).map((/** @type {any} */ p) => p.text || '').join('');
        // Verbrauch je Auswertung (für die Kostenkontrolle im Vercel-Protokoll), ohne Inhalt
        const u = d?.usageMetadata || {};
        console.info('Grundriss-KI:', modell, `ein ${u.promptTokenCount ?? '?'}`, `aus ${(u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0)} (davon Denken ${u.thoughtsTokenCount ?? 0})`, k?.finishReason || '');
        if (text) return text;
        throw new HttpError(502, 'Die Antwort der KI war unvollständig.', { hinweis: selbst, code: 'ki_antwort' });
      }
      const fehler = await r.json().catch(() => null), grund = String(fehler?.error?.message || ''), schluessel = r.status === 401 || r.status === 403 || /api key/i.test(grund);
      // Nur Status und Modell protokollieren – nie Schlüssel oder Bild
      console.error('Grundriss-KI:', modell, r.status, grund.replace(/key[=:]\S+/gi, 'key=…').slice(0, 200));
      if (schluessel) throw new HttpError(503, 'Der Zugang zur KI ist ungültig.', { hinweis: 'Bitte die Technik informieren (GEMINI_API_KEY prüfen). Bis dahin den Raum selbst nachzeichnen.', code: 'ki_zugang' });
      if (r.status === 400 && voll) continue;           // Schema oder Einstellung nicht unterstützt: einmal ohne
      break;                                             // 404, 429, 5xx: nächstes Modell
    }
  }
  if (letzter === 429) throw new HttpError(429, 'Die KI ist gerade ausgelastet.', { hinweis: 'Bitte in einer Minute erneut versuchen oder den Raum selbst nachzeichnen.', code: 'ki_ausgelastet' });
  throw new HttpError(502, 'Die KI hat den Grundriss nicht ausgewertet.', { hinweis: selbst, code: 'ki_fehler' });
}
/** JSON auch aus ```-Blöcken lesen @param {string} text */
function lesen(text) {
  const s = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  try { return JSON.parse(s); } catch { throw new HttpError(502, 'Die Antwort der KI war unvollständig.', { hinweis: selbst, code: 'ki_antwort' }); }
}

/* 3. Auswerten */
const ARTEN = new Set(['image/jpeg', 'image/png', 'image/webp']);
/** @param {{ bild?: unknown, korrektur?: unknown, vorher?: unknown }} eingabe  bild = Daten-URL; korrektur = Hinweis der Person zum letzten Ergebnis */
export async function grundrissAuswerten(eingabe) {
  if (!config.raumKi.key) throw new HttpError(503, 'Die Grundriss-Erkennung ist auf diesem Server nicht eingerichtet.', { hinweis: 'Zeichnen Sie den Raum über „Selbst nachzeichnen“ auf dem Bild nach – das dauert eine Minute.', code: 'ki_nicht_eingerichtet' });
  const m = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(eingabe?.bild || ''));
  if (!m || !ARTEN.has(m[1])) throw new HttpError(400, 'Das Bild konnte nicht gelesen werden.', { hinweis: 'Bitte ein Bild (JPG, PNG, WebP) oder ein PDF des Grundrisses wählen.', code: 'bild_ungueltig' });
  if (m[2].length > 4_200_000) throw new HttpError(413, 'Das Bild ist zu groß.', { hinweis: 'Bitte ein kleineres Bild (unter 3 MB) wählen.', code: 'bild_zu_gross' });
  const korrektur = String(eingabe?.korrektur ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 600);
  const teile = [{ text: ANWEISUNG }, { inlineData: { mimeType: m[1], data: m[2] } }];
  if (korrektur) {
    const vorher = JSON.stringify(erkennungBereinigen(eingabe?.vorher)).slice(0, 60_000);
    teile.push({ text: `Dein letztes Ergebnis war:\n${vorher}\nDie Person, die den Plan kennt, schreibt dazu: „${korrektur}“\nSieh dir die genannten Stellen im Plan noch einmal genau an und gib das vollständige, korrigierte Ergebnis zurück.` });
  }
  const e = erkennungBereinigen(lesen(await fragen(teile)));
  if (!e.erkannt) throw new HttpError(422, 'Auf dem Bild wurde kein Grundriss erkannt.', { hinweis: 'Bitte ein deutlicheres Bild wählen oder den Raum selbst nachzeichnen.', code: 'ki_kein_raum' });
  return e;
}
