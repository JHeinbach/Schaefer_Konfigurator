/* =====================================================================
   Konfigurations-Studio – KI-Prompt und Einlesen von KI-Antworten / eingefügtem Code
   ---------------------------------------------------------------------
   Inhalt
     1. STUDIO_ANSWER: Hülle der Antwort { format: 'konfigurator-studio', version: 1, model, merkmale?, hinweise? }
     2. studioPrompt: vorgefertigter Prompt mit Formatbeschreibung, Regeln, Bauteilarten, vorhandenen Merkmalen,
        dem aktuellen Modell und dem Wunsch – für jede KI (ChatGPT, Claude, Gemini …) zum Kopieren
     3. readStudioAnswer: Antwort (Text mit ```json-Block, reines JSON, nur das Modell oder nur eine Bauteilliste)
        lesen, sicher vereinheitlichen und mit dem Rechenwerk prüfen – niemals Code ausführen
     4. diffModels: Was ändert sich? (neue, geänderte, entfernte Bauteile und Größen) für die Vorschau vor der Übernahme

   Neue Merkmale aus der Antwort werden nur ergänzt (vorhandene bleiben unverändert); übernommen wird erst nach
   ausdrücklicher Bestätigung im Studio, als neuer Stand im Entwurfsverlauf (rückgängig machbar).
   ===================================================================== */
import { studioIssues, solveStudio, stableJson, ROLES, SHAPES, FINISHES, REPEAT_MODES, LIMITS } from './studio-model.js';
import { LIBRARY } from './studio-library.js';

export const STUDIO_FORMAT = 'konfigurator-studio';
export const STUDIO_ANSWER_VERSION = 1;

const charText = def => (def?.characteristics || []).map(c => {
  if (c.type === 'quantity') return `- ${c.id} („${c.name}“, Zahl ${c.min ?? 0}–${c.max ?? '…'}${c.unit ? ' ' + c.unit : ''})`;
  if (c.type === 'text') return `- ${c.id} („${c.name}“, Freitext – nicht für Maße)`;
  const vals = (c.values || []).slice(0, 30).map(v => { const attrs = Object.entries(v).filter(([k, x]) => !['id', 'name', 'code', 'default'].includes(k) && (typeof x === 'string' || typeof x === 'number')).map(([k, x]) => `${k}=${x}`); return `${v.id}${v.name ? ` „${v.name}“` : ''}${attrs.length ? ` [${attrs.join(', ')}]` : ''}`; });
  return `- ${c.id} („${c.name}“, Auswahl): ${vals.join('; ')}${(c.values || []).length > 30 ? ' …' : ''}`;
}).join('\n') || '- (noch keine Merkmale)';

/* ---------------------------------------------------------------------
   2. Prompt
   --------------------------------------------------------------------- */
/**
 * @param {{ definition: any, wish?: string, selection?: string[] }} o
 * @returns {string}
 */
export function studioPrompt({ definition, wish = '', selection = [] }) {
  const model = definition?.model?.type === 'studio' ? definition.model : { type: 'studio', version: 1, params: [], parts: [] };
  const lib = LIBRARY.map(e => `${e.role}/${e.shape}`).filter((x, i, a) => a.indexOf(x) === i).join(', ');
  return `Du bist Konstrukteur für Betriebseinrichtung (Stahl- und Holzschränke, Spinde, Regale) und arbeitest im „Konfigurations-Studio“ eines 3D-Produktkonfigurators.
Deine Aufgabe: Das Studio-3D-Modell des Produkts „${definition?.name || 'Produkt'}“ nach dem Wunsch unten anlegen oder ändern.

## Wunsch
${wish.trim() || '(kein Wunsch angegeben – das Modell prüfen, sinnvoll ergänzen und Beziehungen setzen)'}
${selection.length ? `\nBetroffen sind vor allem diese Bauteile: ${selection.join(', ')}.\n` : ''}
## Antwortformat (genau EIN \`\`\`json-Block, vollständig, ohne Kommentare, ohne „…“)
{
  "format": "${STUDIO_FORMAT}", "version": ${STUDIO_ANSWER_VERSION},
  "model": { "type": "studio", "version": 1, "params": [ … ], "parts": [ … ] },
  "merkmale": [ … nur NEUE Merkmale, falls nötig … ],
  "hinweise": [ "kurze Erklärung, was du geändert hast und warum" ]
}

## Koordinaten
Millimeter. Ursprung links-unten-hinten. x = Breite nach rechts, y = Höhe nach oben, z = Tiefe nach vorne (Vorderseite = größtes z).

## Größen (model.params)
{ "id": "breite", "name": "Breite", "value": 1000, "unit": "mm" } – fester Wert
{ "id": "breite", "name": "Breite", "value": 1000, "merkmal": "breite" } – Wert kommt aus dem Merkmal (Wert-ID muss eine Zahl sein)
{ "id": "breite", "name": "Breite", "value": 1000, "merkmal": "variante", "attr": "w" } – Zahl aus einem Attribut des gewählten Werts
{ "id": "breite", "name": "Breite", "value": 0, "formel": "abteile * abteilbreite + (abteile + 1) * staerke" } – Formel aus anderen Größen
Kennungen: klein, a–z, 0–9, _ (z. B. "staerke"). Höchstens ${LIMITS.params} Größen.

## Bauteile (model.parts)
{ "id": "kleiderstange", "name": "Kleiderstange", "role": "kleiderstange", "shape": "rod",
  "material": { "finish": "chrom" },
  "x": { "min": "seite_l.max", "max": "seite_r.min" },
  "y": { "max": "hutboden.min - 60", "size": "25" },
  "z": { "center": "(rueckwand.max + seite_l.max) / 2", "size": "25" } }
- Je Achse x, y, z GENAU ZWEI Angaben: min+max, min+size, max+size oder center+size.
- Jede Angabe ist eine Zahl oder eine Rechnung (Text) aus: Zahlen, Größen (breite), Bauteilseiten "teil.min", "teil.max", "teil.center", "teil.size" (gleiche Achse) bzw. "teil.y.max" (andere Achse), Merkmale "{abteile}" / "{farbe.korpus}", + - * / ( ), min(), max(), abs(), round(), floor(), ceil(), clamp().
- BEZIEHUNGEN statt fester Zahlen: Teile, die zwischen anderen sitzen, auf deren Seiten beziehen ("seite_l.max" = rechte Fläche der linken Seitenwand). Dann folgt alles automatisch, wenn sich Maße ändern (Stange wird länger, wenn die Seiten auseinanderrücken). Keine Kreise (a hängt an b, b an a).
- shape: ${SHAPES.join(', ')} (rod = Stange/Rohr entlang der längsten Achse, handle = Bügelgriff, vorne liegend).
- role (Bauteilart): ${Object.keys(ROLES).join(', ')}.
- material.finish: ${FINISHES.join(', ')}; material.color: RAL-Nummer ("7035"), Holzdekor ("buche", "eiche", "ahorn") oder Merkmal "{korpus}" / "{farbe.korpus}".
- Raster: "repeat": { "axis": "y", "mode": "verteilen", "count": "fachboeden", "from": "boden.max", "to": "deckel.min" } (Arten: ${REPEAT_MODES.join(', ')}; felder: Exemplare füllen gleich große Felder, optional "gap"; abstand: "step" in mm). Bezüge auf ein Rasterteil meinen das erste Exemplar.
- "repeatWith": "tuer" – wiederholt sich wie das Raster von „tuer“ (z. B. ein Griff je Tür).
- Bewegung: "motion": { "type": "door", "hinge": "left|right|top|bottom", "angle": 105 } | { "type": "drawer", "distance": 400 } | { "type": "flap", "hinge": "bottom", "angle": 90 }.
- "follow": "tuer_l" – bewegt sich mit (Griff auf der Tür).
- Sichtbarkeit: "when": [{ "c": "stange", "in": ["ja"] }] (Merkmal-ID und Wert-IDs).
- Gängige Kombinationen aus Bauteilart/Form: ${lib}.
- Höchstens ${LIMITS.parts} Bauteile; Kennungen eindeutig.

## Regeln
1. Vorhandene Kennungen von Bauteilen und Größen beibehalten, wenn das Bauteil bleibt (sonst brechen Beziehungen).
2. Immer das VOLLSTÄNDIGE Modell zurückgeben (alle params und parts), nicht nur Änderungen.
3. Nur Merkmale aus der Liste unten verwenden; braucht es ein neues (z. B. „Anzahl Fachböden“), unter "merkmale" vollständig angeben:
   { "id": "fachboeden", "name": "Fachböden", "group": "ausstattung", "type": "quantity", "min": 1, "max": 8, "step": 1, "default": 4 } oder
   { "id": "stange", "name": "Kleiderstange", "group": "ausstattung", "type": "choice", "display": "buttons", "default": "ja", "values": [{ "id": "ja", "name": "mit", "code": "K" }, { "id": "nein", "name": "ohne", "code": "0" }] }
4. Realistische Maße der Betriebseinrichtung (Blech als Darstellung 15–20 mm, Holz 19 mm, Kleiderstange Ø 25 mm, Türspalt 2–4 mm).
5. Nichts erfinden, was der Wunsch nicht verlangt; Unklares unter "hinweise" nennen.

## Vorhandene Merkmale des Produkts
${charText(definition)}

## Aktuelles Studio-Modell
\`\`\`json
${JSON.stringify(model, null, 1)}
\`\`\`
`;
}

/* ---------------------------------------------------------------------
   3. Antwort lesen
   --------------------------------------------------------------------- */
/** JSON aus einer KI-Antwort holen: längster ```json-Block, sonst erster {…}/[…]-Bereich */
export function extractStudioJson(text) {
  const s = String(text || '').replace(/^﻿/, '').trim();
  if (!s) throw new Error('Es wurde nichts eingefügt.');
  const blocks = [...s.matchAll(/```(?:json|JSON)?\s*\n([\s\S]*?)```/g)].map(m => m[1].trim()).filter(b => /^[{[]/.test(b)).sort((a, b) => b.length - a.length);
  const first = Math.min(...['{', '['].map(c => (s.indexOf(c) < 0 ? Infinity : s.indexOf(c))));
  const last = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
  const candidates = blocks.length ? blocks : Number.isFinite(first) && last > first ? [s.slice(first, last + 1)] : [];
  let err = null;
  for (const c of candidates) {
    for (const variant of [c, c.replace(/,\s*([}\]])/g, '$1').replace(/^\s*\/\/.*$/gm, '')]) { try { return JSON.parse(variant); } catch (e) { err = e; } }
  }
  throw new Error(`Die Antwort enthält kein gültiges JSON${err ? ` (${err.message})` : ''}. Tipp: die KI bitten, „das vollständige JSON in einem Codeblock ohne Kürzungen“ zu senden.`);
}
const asText = v => (typeof v === 'number' ? String(v) : v);
/** Sichere Vereinheitlichung: Zahlen als Text, Achsangaben ohne leere Felder, unbekannte Felder entfernen */
function cleanPart(p, notes) {
  const out = {}, allowed = ['id', 'name', 'role', 'shape', 'material', 'x', 'y', 'z', 'repeat', 'repeatWith', 'follow', 'motion', 'when', 'hidden'];
  for (const k of Object.keys(p || {})) if (!allowed.includes(k)) notes.push(`„${p.name || p.id}“: Feld „${k}“ ignoriert.`);
  for (const k of allowed) if (p?.[k] !== undefined) out[k] = p[k];
  for (const a of ['x', 'y', 'z']) if (out[a] && typeof out[a] === 'object') {
    const spec = {}; for (const s of ['min', 'max', 'center', 'size']) if (out[a][s] !== undefined && out[a][s] !== null && out[a][s] !== '') spec[s] = asText(out[a][s]);
    out[a] = spec;
  }
  if (out.repeat) for (const k of ['count', 'from', 'to', 'gap', 'step']) if (out.repeat[k] !== undefined) out.repeat[k] = asText(out.repeat[k]);
  if (typeof out.id === 'string') out.id = out.id.trim();
  return out;
}
/**
 * KI-Antwort oder eingefügten Code lesen und prüfen.
 * @param {string} text @param {any} definition aktuelles Projekt
 * @returns {{ model: any, characteristics: any[], notes: string[], hints: string[], issues: any[], ok: boolean }}
 */
export function readStudioAnswer(text, definition) {
  const raw = extractStudioJson(text), notes = [], hints = [];
  let model, merkmale = [];
  if (Array.isArray(raw)) { model = { ...(definition?.model?.type === 'studio' ? definition.model : { type: 'studio', version: 1, params: [] }), parts: raw }; notes.push('Nur eine Bauteilliste erkannt – Größen bleiben wie bisher.'); }
  else if (raw?.format === STUDIO_FORMAT || raw?.model) {
    if (raw.format && raw.format !== STUDIO_FORMAT) throw new Error(`Unbekanntes Format „${raw.format}“ (erwartet „${STUDIO_FORMAT}“).`);
    if (raw.version !== undefined && Number(raw.version) !== STUDIO_ANSWER_VERSION) throw new Error(`Nicht unterstützte Fassung ${raw.version}.`);
    model = raw.model; merkmale = Array.isArray(raw.merkmale) ? raw.merkmale : [];
    for (const h of Array.isArray(raw.hinweise) ? raw.hinweise : []) if (typeof h === 'string' && h.trim()) hints.push(h.trim().slice(0, 400));
  } else if (raw?.type === 'studio' || Array.isArray(raw?.parts)) model = raw;
  else throw new Error('Die Antwort enthält kein Studio-Modell („model“ mit „params“ und „parts“).');
  if (!model || typeof model !== 'object') throw new Error('Das Studio-Modell fehlt.');
  model = { type: 'studio', version: 1, params: Array.isArray(model.params) ? model.params : definition?.model?.params || [], parts: Array.isArray(model.parts) ? model.parts.map(p => cleanPart(p, notes)) : [] };
  model.params = model.params.map(p => { const q = { ...p }; if (typeof q.value === 'string' && /^-?\d+([.,]\d+)?$/.test(q.value.trim())) q.value = Number(q.value.replace(',', '.')); return q; });
  // Neue Merkmale nur ergänzen – vorhandene nie überschreiben
  const existing = new Set((definition?.characteristics || []).map(c => c.id)), added = [];
  for (const c of merkmale) {
    if (!c || typeof c !== 'object' || !/^[a-z][a-z0-9_-]{0,40}$/.test(String(c.id || ''))) { notes.push('Ein neues Merkmal ohne gültige Kennung wurde ignoriert.'); continue; }
    if (existing.has(c.id)) { notes.push(`Merkmal „${c.id}“ gibt es schon – unverändert gelassen.`); continue; }
    added.push({ group: 'ausstattung', ...c }); existing.add(c.id);
  }
  const full = { ...(definition || {}), characteristics: [...(definition?.characteristics || []), ...added], model };
  const issues = studioIssues(model, full);
  return { model, characteristics: added, notes, hints, issues, ok: !issues.some(i => i.level === 'fehler') };
}

/* ---------------------------------------------------------------------
   4. Unterschiede
   --------------------------------------------------------------------- */
export function diffModels(before, after) {
  const b = new Map((before?.parts || []).map(p => [p.id, stableJson(p)])), a = new Map((after?.parts || []).map(p => [p.id, stableJson(p)]));
  const name = (m, id) => (m?.parts || []).find(p => p.id === id)?.name || id;
  const pb = new Map((before?.params || []).map(p => [p.id, stableJson(p)])), pa = new Map((after?.params || []).map(p => [p.id, stableJson(p)]));
  let dims = null;
  try { const s0 = solveStudio(before || { parts: [] }), s1 = solveStudio(after); dims = { before: s0.dims, after: s1.dims }; } catch { dims = null; }
  return {
    added: [...a.keys()].filter(id => !b.has(id)).map(id => name(after, id)),
    changed: [...a.keys()].filter(id => b.has(id) && b.get(id) !== a.get(id)).map(id => name(after, id)),
    removed: [...b.keys()].filter(id => !a.has(id)).map(id => name(before, id)),
    params: [...pa.keys()].filter(id => pb.get(id) !== pa.get(id)),
    dims,
  };
}
