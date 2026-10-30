/* =====================================================================
   SCHÄFER Konfigurator Live – Raumplaner: Grundriss-Bild per KI auswerten (Claude API)
   ---------------------------------------------------------------------
   Inhalt
     1. Antwortschema (strukturierte Ausgabe): Ecken in Bildpunkten, Wandlängen in mm, Türen, Fenster, Pfeiler
     2. grundrissAuswerten(bild): Bild prüfen, Anfrage an Claude, Antwort prüfen und vereinheitlichen
   Kein SQL, keine Speicherung: Das Bild geht nur an die Claude API und wird danach verworfen.
   Ohne ANTHROPIC_API_KEY meldet die Funktion verständlich „nicht eingerichtet“ (der Raumplaner bietet dann das
   Nachzeichnen von Hand an).
   ===================================================================== */
import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { HttpError } from './http.js';

/* 1. Antwortschema */
const zahlOderNull = { anyOf: [{ type: 'number' }, { type: 'null' }] };
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['erkannt', 'ecken', 'wandlaengen_mm', 'mm_pro_px', 'raumhoehe_mm', 'tueren', 'fenster', 'pfeiler', 'hinweis'],
  properties: {
    erkannt: { type: 'boolean', description: 'true, wenn ein Raumgrundriss erkennbar ist' },
    ecken: { type: 'array', description: 'Innenecken des Raums der Reihe nach (im Uhrzeigersinn), Bildpunkte', items: { type: 'object', additionalProperties: false, required: ['x_px', 'y_px'], properties: { x_px: { type: 'number' }, y_px: { type: 'number' } } } },
    wandlaengen_mm: { type: 'array', description: 'Je Wand von Ecke i zu Ecke i+1 die im Plan angegebene Innenlänge in mm, null wenn nicht ablesbar', items: zahlOderNull },
    mm_pro_px: { ...zahlOderNull, description: 'Maßstab des Bildes, wenn bestimmbar' },
    raumhoehe_mm: zahlOderNull,
    tueren: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['wand', 'mitte_ab_ecke_mm', 'breite_mm'], properties: { wand: { type: 'integer' }, mitte_ab_ecke_mm: { type: 'number' }, breite_mm: { type: 'number' } } } },
    fenster: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['wand', 'mitte_ab_ecke_mm', 'breite_mm'], properties: { wand: { type: 'integer' }, mitte_ab_ecke_mm: { type: 'number' }, breite_mm: { type: 'number' } } } },
    pfeiler: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['x_px', 'y_px', 'breite_mm', 'tiefe_mm', 'rund'], properties: { x_px: { type: 'number' }, y_px: { type: 'number' }, breite_mm: { type: 'number' }, tiefe_mm: { type: 'number' }, rund: { type: 'boolean' } } } },
    hinweis: { type: 'string', description: 'Kurzer Hinweis auf Deutsch, was unsicher ist (leer, wenn alles klar)' },
  },
};
const ANWEISUNG = `Du liest einen Raumgrundriss (Skizze, Foto oder CAD-Ausdruck) für die Planung einer Umkleide mit Spinden.
Gib die Innenkontur EINES Raums als Polygon zurück: alle Innenecken in Bildpunkten (Ursprung oben links), der Reihe nach im Uhrzeigersinn.
Zeigt das Bild mehrere Räume, nimm den größten bzw. den als Umkleide/Garderobe bezeichneten.
Lies Maßangaben (Maßketten, Zahlen an Wänden) ab und ordne sie den Wänden zu: Wand i läuft von Ecke i zu Ecke i+1. Angaben in m oder cm in mm umrechnen. Nicht ablesbare Längen sind null – nichts erfinden.
Türen und Fenster mit Wand, Abstand ihrer Mitte von Ecke i (mm) und Breite (mm), Pfeiler/Stützen mit Mittelpunkt in Bildpunkten und Maßen.
Ist kein Grundriss erkennbar, setze erkannt=false und lasse die Listen leer.`;

/* 2. Auswerten */
const ARTEN = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'image/gif': 1 };
/** @param {{ bild: string, breitePx: number, hoehePx: number }} eingabe  bild = Daten-URL */
export async function grundrissAuswerten(eingabe) {
  if (!config.raumKi.key) throw new HttpError(503, 'Die KI-Auswertung ist auf diesem Server nicht eingerichtet.', { hinweis: 'Zeichnen Sie den Raum über „Selbst nachzeichnen“ auf dem Bild nach – das dauert eine Minute.', code: 'ki_nicht_eingerichtet' });
  const m = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(eingabe?.bild || ''));
  if (!m || !ARTEN[m[1]]) throw new HttpError(400, 'Das Bild konnte nicht gelesen werden.', { hinweis: 'Bitte ein JPG-, PNG- oder WebP-Bild des Grundrisses wählen.', code: 'bild_ungueltig' });
  if (m[2].length > 4_200_000) throw new HttpError(413, 'Das Bild ist zu groß.', { hinweis: 'Bitte ein kleineres Bild (unter 3 MB) wählen.', code: 'bild_zu_gross' });
  const client = new Anthropic({ apiKey: config.raumKi.key, timeout: 120_000, maxRetries: 1 });
  let antwort;
  try {
    antwort = await client.beta.messages.create({
      model: config.raumKi.model, max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: /** @type {any} */ (m[1]), data: m[2] } },
        { type: 'text', text: `${ANWEISUNG}\nBildgröße: ${Math.round(eingabe.breitePx) || '?'} × ${Math.round(eingabe.hoehePx) || '?'} Bildpunkte.` },
      ] }],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Die KI ist gerade ausgelastet.', { hinweis: 'Bitte in einer Minute erneut versuchen oder den Raum selbst nachzeichnen.', code: 'ki_ausgelastet' });
    if (e instanceof Anthropic.AuthenticationError) throw new HttpError(503, 'Der Zugang zur KI ist ungültig.', { hinweis: 'Bitte die Technik informieren (ANTHROPIC_API_KEY prüfen). Bis dahin den Raum selbst nachzeichnen.', code: 'ki_zugang' });
    if (e instanceof Anthropic.APIError) throw new HttpError(502, 'Die KI hat den Grundriss nicht ausgewertet.', { hinweis: 'Bitte erneut versuchen oder den Raum selbst nachzeichnen.', code: 'ki_fehler' });
    throw e;
  }
  if (antwort.stop_reason === 'refusal') throw new HttpError(422, 'Die KI konnte dieses Bild nicht auswerten.', { hinweis: 'Bitte den Raum selbst nachzeichnen.', code: 'ki_abgelehnt' });
  const text = antwort.content.map(b => (b.type === 'text' ? b.text : '')).join('');
  let d;
  try { d = JSON.parse(text); } catch { throw new HttpError(502, 'Die Antwort der KI war unvollständig.', { hinweis: 'Bitte erneut versuchen oder den Raum selbst nachzeichnen.', code: 'ki_antwort' }); }
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : null);
  const ecken = (d.ecken || []).map(p => ({ x: num(p.x_px), y: num(p.y_px) })).filter(p => p.x !== null && p.y !== null).slice(0, 64);
  if (!d.erkannt || ecken.length < 3) throw new HttpError(422, 'Auf dem Bild wurde kein Raumgrundriss erkannt.', { hinweis: 'Bitte ein deutlicheres Bild wählen oder den Raum selbst nachzeichnen.', code: 'ki_kein_raum' });
  const offen = (/** @type {any[]} */ l) => (l || []).slice(0, 20).map(o => ({ wand: Math.max(0, Math.min(ecken.length - 1, Math.round(num(o.wand) ?? 0))), pos: num(o.mitte_ab_ecke_mm) ?? 0, breite: num(o.breite_mm) ?? 1000 }));
  return {
    ecken, wandlaengen: ecken.map((_, i) => { const v = num(d.wandlaengen_mm?.[i]); return v && v > 100 && v < 200000 ? v : null; }),
    mmProPx: num(d.mm_pro_px), raumhoehe: num(d.raumhoehe_mm), tueren: offen(d.tueren), fenster: offen(d.fenster),
    pfeiler: (d.pfeiler || []).slice(0, 30).map(p => ({ x: num(p.x_px) ?? 0, y: num(p.y_px) ?? 0, breite: num(p.breite_mm) ?? 400, tiefe: num(p.tiefe_mm) ?? 400, rund: !!p.rund })),
    hinweis: String(d.hinweis || '').slice(0, 600),
  };
}
