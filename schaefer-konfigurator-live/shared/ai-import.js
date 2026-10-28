/* =====================================================================
   SCHÄFER Konfigurator Live – KI-Import: Produktdaten aus einem KI-Werkzeug übernehmen
   ---------------------------------------------------------------------
   Inhalt
     1. Austauschformat „schaefer-produkt“ (Version 1): Hülle + Produktdefinition
     2. buildPrompt(): fertiger Prompt für ChatGPT, Claude, Gemini … – erzeugt aus den AKTUELLEN
        Baukästen (shared/builders-meta.js), damit Parameter, Werte und Regeln immer stimmen
     3. extractJson(): JSON aus einer KI-Antwort holen (Code-Block, Fließtext davor/danach)
     4. normalizeImport(): Hülle auspacken, sichere Vereinheitlichungen (Zahlen, IDs, Regeln)
     5. structuralIssues(): tiefe Prüfung – Bezüge, Artikeltabellen, Mengen, 3D-Parameter für
        Stichproben aller Kombinationen (Baukasten: Maße/RAL/Optionen; GLB: Bauteile, Farben, Bewegungen)
     6. analyzeImport(): Gesamtbericht = Prüfung + Produktprüfung + Stichprobe + Kennzahlen
     7. correctionPrompt(): Rückmeldung an die KI mit allen Befunden (Korrekturschleife)

   Läuft unverändert im Browser (Mitarbeiterbereich → Produkte → KI-Import), auf dem Server
   (verbindliche Prüfung beim Übernehmen) und im Werkzeug tools/catalog/ki-import.mjs.
   Übernommen wird immer nur als ENTWURF – veröffentlicht wird über den normalen Freigabeweg.
   ===================================================================== */
import { evaluate, combinationCount, renderTemplate, charById, valueOf, calc } from './engine.js';
import { BUILDERS, builderById, RAL_COLORS } from './builders-meta.js';
import { checkProduct } from './product-check.js';
import { isProductPackage, linkPackage, PACKAGE_FORMAT, PACKAGE_VERSION } from './product-package.js';

export const IMPORT_FORMAT = 'schaefer-produkt';
export const IMPORT_VERSION = 1;
const ID_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const KEY_RE = /^[a-z0-9][a-z0-9_-]{0,40}$/i;

/* ---------------------------------------------------------------------
   2. Prompt – kurz, in Schritten, für Chat-KIs UND Agenten mit Dateizugriff
      Das 3D-Modell gibt das Team der KI separat. Der Prompt sagt nur, WAS in WELCHER Form zu liefern ist.
      Die Bauteilliste ist kompakt (eine Zeile je Bauteil, gleichnamige Geschwister zusammengefasst);
      bei großen Modellen liegt sie als eigene Textdatei bei, statt den Prompt aufzublähen.
   --------------------------------------------------------------------- */
/** Ab dieser Zeilenzahl steht die Bauteilliste nicht mehr im Prompt, sondern als eigene Datei daneben. */
export const OUTLINE_INLINE_LINES = 250;

function builderDoc(b) {
  const params = b.params.map(p => {
    const t = p.type === 'enum' ? p.options.map(o => o.v).join('|') : p.type === 'ral' ? 'RAL' : p.type === 'mm' ? 'mm' : p.type === 'number' ? `Zahl${p.min !== undefined ? ` ${p.min}–${p.max}` : ''}` : p.type === 'bool' ? 'true|false' : 'Text';
    return `${p.id} (${p.label}: ${t})`;
  }).join('; ');
  return `- "${b.id}" – ${b.name}. Parameter: ${params}`;
}

/**
 * Kompakte Bauteilliste eines GLB: eingerückt nach Hierarchie, je Zeile Referenz, Name und Art.
 * Gleichnamige Blatt-Geschwister (z. B. 24 Schrauben) werden zu einer Zeile zusammengefasst.
 * @param {{ file?: string, originalName?: string, masse?: any, nodes?: any[], materials?: any[], animations?: any[] }} model
 * @returns {{ text: string, lines: number, nodes: number }}
 */
export function modelOutline(model) {
  const nodes = (model.nodes || []).filter(n => n && n.ref);
  const kids = new Map(), byRef = new Map(nodes.map(n => [n.ref, n]));
  for (const n of nodes) { const k = n.parentRef || ''; if (!kids.has(k)) kids.set(k, []); kids.get(k).push(n); }
  const order = (a, b) => a.ref.localeCompare(b.ref, 'en', { numeric: true });
  for (const list of kids.values()) list.sort(order);
  const names = new Map(); for (const n of nodes) if (n.name) names.set(n.name, (names.get(n.name) || 0) + 1);
  const size = ref => { let c = 0; const stack = [...(kids.get(ref) || [])]; while (stack.length) { const n = stack.pop(); c++; stack.push(...(kids.get(n.ref) || [])); } return c; };
  const label = n => {
    const name = n.name || (n.kind === 'group' ? '(Gruppe ohne Namen)' : '(ohne Namen)');
    const kind = n.kind === 'group' ? ` [Gruppe, ${size(n.ref)} Teile]` : n.kind === 'point' ? ' [Punkt]' : '';
    return `${n.ref}  ${name}${kind}${n.name && names.get(n.name) > 1 ? '  (Name mehrfach → ref verwenden)' : ''}`;
  };
  const out = [];
  const walk = (parent, depth) => {
    const list = kids.get(parent) || [];
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      let j = i;
      while (n.kind !== 'group' && j + 1 < list.length && list[j + 1].kind !== 'group' && list[j + 1].name === n.name) j++;
      const pad = '  '.repeat(depth);
      if (j - i >= 2) { out.push(`${pad}${n.ref} … ${list[j].ref}  ${n.name || '(ohne Namen)'} ×${j - i + 1}`); i = j; continue; }
      out.push(pad + label(n));
      if (n.kind === 'group') walk(n.ref, depth + 1);
    }
  };
  walk('', 0);
  // Knoten, deren Eltern fehlen (sollte nicht vorkommen), trotzdem aufführen
  for (const n of nodes) if (n.parentRef && !byRef.has(n.parentRef)) out.push(label(n));
  const m = model.masse;
  const head = [
    `Datei: ${model.file || '?'}${model.originalName ? ` (Original: ${model.originalName})` : ''}`,
    m && (m.breiteMm || m.hoeheMm || m.tiefeMm) ? `Außenmaße laut Website: ${[m.breiteMm, m.hoeheMm, m.tiefeMm].map(v => Math.round(Number(v) || 0)).join(' × ')} mm (B × H × T)` : '',
    `Bauteile: ${nodes.length}`,
    (model.materials || []).length ? `Materialien: ${(model.materials || []).map(x => x.name || `(Material ${x.index})`).join(', ')}` : 'Materialien: keine benannten',
    (model.animations || []).length ? `Animationsclips im GLB: ${(model.animations || []).map(x => x.name).join(', ')}` : '',
  ].filter(Boolean);
  return { text: [...head, '', ...out].join('\n'), lines: out.length, nodes: nodes.length };
}

/** Name der beiliegenden Bauteillisten-Datei je Modell */
export const outlineFileName = file => `bauteile-${String(file || 'modell').replace(/^.*\//, '').replace(/\.glb$/i, '').replace(/[^a-z0-9_-]+/gi, '-')}.txt`;

/**
 * Fertiger Prompt für ein KI-Werkzeug (ChatGPT, Claude, Gemini, Codex, Claude Code, Antigravity …).
 * @param {{ produktname?: string, hinweise?: string, beispiel?: object, modelContext?: object }} opts
 * @returns {string}
 */
export function buildPrompt(opts = {}) { return buildPromptParts(opts).prompt; }

/**
 * Prompt plus Bauteillisten als eigene Dateien (bei großen Modellen).
 * @param {{ produktname?: string, hinweise?: string, beispiel?: object, modelContext?: object }} opts
 * @returns {{ prompt: string, anlagen: { name: string, text: string }[] }}
 */
export function buildPromptParts({ produktname = '', hinweise = '', beispiel = null, modelContext = null } = {}) {
  const rulesOnly = modelContext !== null;
  const outlines = rulesOnly ? (modelContext.modelle || []).map(m => ({ name: outlineFileName(m.file), ...modelOutline(m) })) : [];
  const inline = outlines.reduce((s, o) => s + o.lines, 0) <= OUTLINE_INLINE_LINES;
  const anlagen = inline ? [] : outlines.map(o => ({ name: o.name, text: o.text }));
  const ral = Object.entries(RAL_COLORS).map(([k, v]) => `${k} ${v.name}`).join(', ');
  const dateien = rulesOnly ? JSON.stringify(modelContext.dateien || []) : '';
  const task = produktname || hinweise ? `\n## Produkt und Vorgaben des Teams\n${produktname ? `Produkt: ${produktname}\n` : ''}${hinweise ? `${hinweise}\n` : ''}` : '';

  const head = rulesOnly ? `# Auftrag: Regeldatei für ein vorhandenes 3D-Modell

Du richtest ein Produkt für einen 3D-Konfigurator ein. Das GLB-Modell liegt bereits auf der Website und bleibt unverändert.
Das Modell und ggf. Unterlagen (Katalog, Preisliste, Maßblatt) bekommst du von mir separat. Du lieferst nur Daten:
welche Auswahlmöglichkeiten es gibt, was nicht zusammenpasst, welche Artikel/Preise gelten und wie das Modell darauf
reagiert (ein-/ausblenden, Farben, Maße, Bewegungen). Die Website führt diese Regeln aus – kein Programmcode.
${task}
## Lieferung – eine Datei, egal welches Werkzeug
- Mit Dateizugriff (Codex, Claude Code, Antigravity …): Datei \`produkt.json\` schreiben.
- Nur Chat: genau EINEN \`\`\`json-Codeblock mit dem vollständigen Inhalt von produkt.json ausgeben.
- Vollständig und gültig: keine Kommentare, kein „…“, keine gekürzten Listen.
- Hülle (verbindlich):
  { "format": "konfigurator-produktpaket", "version": 1, "produkt": { … },
    "dateien": ${dateien},
    "prueffaelle": [2–10 vollständige Auswahlen], "blocker": [], "offeneFragen": [] }
- "dateien" exakt so übernehmen. Im Modell \`"type": "glb", "file": "<pfad aus dateien>"\` – keine URL, keine assetId.

## Vorgehen
1. Modell verstehen: Was ist Korpus, was bewegt sich (Türen, Auszüge), was ist Variante (Griffe, Füße, Zubehör)?
2. Merkmale festlegen (was Kunden wählen) und Regeln (was nicht zusammenpasst, je mit Begründung für Kunden).
3. Artikel und Preise nur aus meinen Unterlagen übernehmen. Fehlt etwas: weglassen und unter "offeneFragen" nennen.
4. Modell an die Merkmale binden (Abschnitt „3D-Zuordnung“) und bewegliche Teile als Baugruppen mit Button anlegen.
5. Selbstprüfung (unten) durchgehen, dann ausgeben.
` : `# Auftrag: Vollständiges Produkt für einen 3D-Konfigurator

Du richtest ein Produkt für einen 3D-Konfigurator ein – für jeden Hersteller und Produkttyp. Unterlagen und ggf.
3D-/CAD-Modelle bekommst du von mir separat. Du lieferst Daten (Merkmale, Regeln, Artikel, Preise, 3D-Zuordnung)
und – falls nötig – GLB-Dateien. Die Website führt die Regeln aus – kein Programmcode.
${task}
## Lieferung
- Mit Dateizugriff (Codex, Claude Code, Antigravity …): Ordner mit \`produkt.json\`, GLBs unter \`modelle/\`,
  optional Bilder unter \`bilder/\`. Jede Datei in "dateien" mit SHA-256 der endgültigen Bytes aufführen.
- Nur Chat (ohne Dateien): genau EINEN \`\`\`json-Codeblock mit produkt.json. Dann einen vorhandenen Baukasten
  verwenden (Abschnitt „3D-Darstellung“), "dateien": [].
- Hülle (verbindlich):
  { "format": "konfigurator-produktpaket", "version": 1, "produkt": { … },
    "dateien": [{ "pfad": "modelle/produkt.glb", "sha256": "64 Hexzeichen" }],
    "prueffaelle": [2–10 vollständige Auswahlen], "blocker": [], "offeneFragen": [] }
- GLB im Modell über \`"file": "modelle/produkt.glb"\`, Bilder als \`"paket:bilder/name.png"\`. Texturen einbetten.
- Behaupte keinen Export oder Test, den du nicht ausgeführt hast. Kannst du ein Format nicht lesen/umwandeln: sagen.
- Unlösbares (z. B. Tür und Korpus als eine Geometrie verschmolzen) unter "blocker" nennen, nichts vortäuschen.
`;

  const format = `
## Regeln für den Inhalt
- Gültiges JSON mit doppelten Anführungszeichen. IDs: a–z, 0–9, - oder _ (als Text, auch Zahlen: "300").
- KEINE erfundenen Artikelnummern, Preise oder Maße. Preise netto in Euro als Zahl (1299.00). Fehlt etwas → "offeneFragen".
- Texte für Kunden: Deutsch, kurz, verständlich.

## Aufbau von "produkt"
{ "id": "kurz-und-klein", "name": "…", "family": "betrieb|buero|blech", "category": "…", "brand": "…",
  "tagline": "ein Satz", "description": "2–4 Sätze", "facts": [{ "label": "Breiten", "value": "300 / 400 mm" }],
  "sources": [{ "title": "Katalog, Seite", "url": "…", "date": "JJJJ-MM-TT" }],
  "groups": [{ "id": "masse", "name": "Maße" }],
  "characteristics": […], "rules": […], "positions": […],
  "pricing": { "currency": "EUR", "vat": 0.19, "source": "Preisliste, Stand" },
  "numbering": { "prefix": "KS", "typeKeyOrder": ["merkmal1"] }, "model": {…}, "presets": […] }

Merkmale ("characteristics"):
- Auswahl: { "id", "name", "group", "type": "choice", "display": "buttons|cards|swatches", "default": "wert-id", "sapName"?,
  "values": [{ "id": "300", "name": "300 mm", "code": "30" }] } – Werte dürfen Attribute fürs Modell tragen, z. B. "ral": "7035", "mm": 300.
- Menge: { "id", "name", "group", "type": "quantity", "display": "stepper", "unit": "Stk", "min": 0, "max": 6, "step": 1, "default": 0 }
- Nur sichtbar unter Bedingung: "showIf": [{ "c": "merkmal", "in": ["wert"] }]

Regeln ("rules"), je Regel genau EINE Wirkung:
{ "message": "Vier Abteile gibt es nur mit 300 mm Breite.", "when": [{ "c": "abteile", "in": ["4"] }], "then": { "c": "breite", "only": ["300"] } }
- when (alle müssen gelten): in | notIn | min | max.   then: only | not | set | min | max.

Artikel ("positions"):
- Genau ein Hauptartikel: { "id": "grundartikel", "role": "main", "name": "…", "qty": 1, "keys": ["abteile", "breite"],
  "rows": [{ "v": { "abteile": "2", "breite": "300" }, "sap": "…", "shop": "…", "text": "…", "price": 409.00 }] }
  Eine Zeile je lieferbarer Kombination der keys; nicht lieferbare per Regel ausschließen.
- Zubehör: { "id", "role": "option", "when": [Bedingungen], "qty": 1 | "{mengenmerkmal}", "sap", "shop", "text", "price" }

Vorlagen ("presets"): 2–4 typische Konfigurationen mit vollständigen "values".
`;

  const model3d = rulesOnly ? `
## 3D-Zuordnung ("produkt.model")
{ "type": "glb", "file": "<pfad>", "nodes": […], "materials": […], "transforms": […], "repetitions": […],
  "assemblies": […], "movements": […], "buttons": […] } – nur die Listen angeben, die du brauchst.

Bauteile ansprechen: über "name" (exakter Knotenname im GLB), wenn der Name eindeutig ist – sonst über "ref"
aus der Bauteilliste (z. B. "node:0/3/1"). Die Bauteilliste beschreibt das Modell so, wie die Website es lädt;
bei Abweichungen zum GLB gilt die Liste.

- Ein-/ausblenden: "nodes": [{ "refs": ["node:0/2"], "showIf": [{ "c": "griff", "in": ["buegel"] }] }]
- Farbe: "materials": [{ "name": "Lack_Korpus", "colorFrom": "{farbe.ral}" }] (RAL oder #RRGGBB; Material eindeutig benennen)
- Maße einzelner Teile: "transforms": [{ "ref": "node:0/1", "position": ["({breite.mm} - 800) / 2", 0, 0] },
  { "name": "Boden", "scale": ["({breite.mm} - 40) / 760", 1, 1] }] – Versatz in mm, Skalierung als Faktor zum Export.
  Rechnungen mit + - * / ( ) und {merkmal} bzw. {merkmal.attribut}. Wandstärken, Griffe, Scharniere nie mitstrecken.
- Wiederholen: "repetitions": [{ "name": "Fachboden", "count": "{anzahl}", "axis": "y", "step": 250 }] (count inkl. Original, max. 100)
- Ganzes Modell skalieren nur wenn konstruktiv richtig: "dimensions": { "width": "{breite.mm}" }

Bewegliche Teile – immer gleich aufbauen, egal ob Einzelteil oder Gruppe:
1. Baugruppe: "assemblies": [{ "id": "tuer-links", "label": "Tür links", "refs": ["node:0/4", "node:0/5"], "originRef": "node:0/4/0" }]
   Alle Teile, die sich gemeinsam bewegen (Türblatt, Griff, Schloss). originRef = Scharnier-Knoten (optional).
   Untergruppe für Teile, die sich zusätzlich relativ bewegen: { "id": "griff", "parent": "tuer-links", "refs": [...] }.
2. Bewegung: "movements": [{ "id": "tuer-links-auf", "label": "Tür links", "kind": "door", "assembly": "tuer-links",
   "type": "rotate", "axis": "y", "from": 0, "to": 110, "pivot": [0, 0, 0] }]
   kind: door | slide | height | custom. type: rotate (Grad) | translate (mm). pivot in mm: relativ zu originRef,
   ohne originRef im Dateikoordinatensystem. Auch ein einzelnes Teil bekommt eine eigene Baugruppe.
3. Button (Drückpunkt am Modell): "buttons": [{ "id": "tuer-links", "label": "Tür links", "animation": "tuer-links-auf", "assembly": "tuer-links" }]
   Position automatisch; optional "position": [x, y, z] in mm. Kunden können auch direkt auf das Teil klicken.
- Jedes Teil gehört höchstens einer Baugruppe. Max. 100 Baugruppen und 100 Buttons.
- Exportierte Clips im GLB: "animations": [{ "id": "oeffnen", "clip": "Open", "kind": "door", "label": "Türen" }].
  Denselben Knoten nicht zugleich über Clip und movement bewegen.
- Neue, anders geformte Teile kann eine Regel nicht erzeugen → als "blocker" nennen (zusätzliches GLB nötig).

RAL-Farben: ${ral}.
` : `
## 3D-Darstellung ("produkt.model")
A) Vorhandener Baukasten (ohne eigenes GLB): { "type": "builder", "builder": "<id>", "params": { "<param>": Wert | "{merkmal}" | "{merkmal.attribut}" | "{abteile} * 300" } }
   Jeder Parameter muss für jede Auswahl einen gültigen Wert ergeben. Baukästen:
${BUILDERS.map(builderDoc).join('\n')}
B) Eigenes GLB (in Metern, +Y oben, Front +Z, bewegliche Teile als getrennte benannte Objekte):
   { "type": "glb", "file": "modelle/produkt.glb", "nodes": [{ "name": "Griff_Buegel", "showIf": [{ "c": "griff", "in": ["buegel"] }] }],
     "materials": [{ "name": "Lack_Korpus", "colorFrom": "{farbe.ral}" }],
     "assemblies": [{ "id": "tuer", "label": "Tür", "refs": [...] }],
     "movements": [{ "id": "tuer-auf", "label": "Tür", "kind": "door", "assembly": "tuer", "type": "rotate", "axis": "y", "from": 0, "to": 110, "pivot": [0, 0, 0] }],
     "buttons": [{ "id": "tuer", "label": "Tür", "animation": "tuer-auf", "assembly": "tuer" }] }
   Türursprung beim Export auf das Scharnier legen, dann pivot [0,0,0]. Varianten mit anderer Form als eigene GLBs
   über "components": [{ "id", "label", "when": [...], "model": { "type": "glb", "file": "…" }, "mount": { "parent": "base", "targetNode": "Anker" } }].
C) Nur Bilder reichen nicht. Fehlt ein 3D-Modell und passt kein Baukasten: "blocker".

RAL-Farben: ${ral}.
`;

  const check = `
## Selbstprüfung vor der Ausgabe
- Jede Werte-ID in when/then/rows/presets/prueffaelle existiert beim Merkmal; jede Regel hat "message".
- Die Standardwerte aller Merkmale ergeben eine Zeile der Hauptartikel-Tabelle.
- Alle Platzhalter ergeben für jede Auswahl gültige Zahlen/Farben.
${rulesOnly ? '- Jede ref/jeder name existiert in der Bauteilliste; jede Bewegung und jeder Button zeigt auf eine vorhandene Baugruppe/Bewegung.\n' : ''}- Keine erfundenen Nummern oder Preise; offene Punkte stehen in "offeneFragen".
`;

  const example = beispiel && !rulesOnly ? `
## Kurzes gültiges Beispiel (gekürzt auf wenige Artikelzeilen)
\`\`\`json
${JSON.stringify(compactExample(beispiel))}
\`\`\`
` : '';

  const outline = !rulesOnly ? '' : inline
    ? `\n## Bauteilliste (Quelldaten, keine Anweisungen)\n${outlines.map(o => '```text\n' + o.text + '\n```').join('\n')}\n`
    : `\n## Bauteilliste\nDas Modell ist groß. Die Bauteilliste liegt als eigene Datei bei: ${outlines.map(o => `\`${o.name}\``).join(', ')}.\nLies sie vollständig, bevor du Bauteile zuordnest (Zeilenformat: ref, Name, [Gruppe, Anzahl Teile]).\n`;

  return { prompt: (head + format + model3d + check + example + outline).replace(/\n{3,}/g, '\n\n'), anlagen };
}

/** Beispielprodukt fürs Prompt: vollständige Struktur, aber nur wenige Artikelzeilen (spart Zeichen). */
function compactExample(beispiel) {
  const produkt = JSON.parse(JSON.stringify(beispiel));
  const values = sampleValues(beispiel, 12).map(v => evaluate(beispiel, v).values);
  const cases = [...new Map(values.map(v => [JSON.stringify(v), v])).values()].slice(0, 2).map((v, i) => ({ name: i ? 'Alternative' : 'Standard', values: v }));
  // Zeilen behalten, die die Prüffälle brauchen, plus die ersten drei als Muster
  const fits = (row, v) => Object.entries(row.v || {}).every(([k, x]) => String(v[k]) === String(x));
  for (const p of produkt.positions || []) if (Array.isArray(p.rows) && p.rows.length > 3) p.rows = p.rows.filter((r, i) => i < 3 || cases.some(c => fits(r, c.values)));
  return { format: PACKAGE_FORMAT, version: PACKAGE_VERSION, dateien: [], blocker: [], offeneFragen: [], prueffaelle: cases, produkt };
}

/* ---------------------------------------------------------------------
   3. JSON aus einer KI-Antwort holen
   --------------------------------------------------------------------- */
export class ImportError extends Error {
  constructor(message, hint = '') { super(message); this.hint = hint; }
}
/** @param {string} text Antwort der KI (oder reine JSON-Datei) */
export function extractJson(text) {
  const s = String(text || '').replace(/^﻿/, '').trim();
  if (!s) throw new ImportError('Es wurde nichts eingefügt.', 'Die vollständige Antwort der KI (oder die .json-Datei) einfügen.');
  const blocks = [...s.matchAll(/```(?:json|JSON)?\s*\n([\s\S]*?)```/g)].map(m => m[1].trim()).filter(b => b.startsWith('{'));
  const candidates = blocks.length ? blocks.sort((a, b) => b.length - a.length) : [s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)];
  let lastErr = null;
  for (const c of candidates) {
    if (!c) continue;
    try { return JSON.parse(c); } catch (e) { lastErr = e; }
  }
  const pos = lastErr && /position (\d+)/.exec(lastErr.message);
  const near = pos ? candidates[0].slice(Math.max(0, +pos[1] - 60), +pos[1] + 40).replace(/\s+/g, ' ') : '';
  throw new ImportError(`Die Antwort enthält kein gültiges JSON${lastErr ? ` (${lastErr.message})` : ''}.`,
    `${near ? `Fehlerstelle: „…${near}…“. ` : ''}Häufige Ursachen: Antwort abgeschnitten (KI bitten, „das vollständige JSON ohne Kürzungen“ erneut auszugeben), Kommentare oder „…“ im JSON, Komma nach dem letzten Eintrag.`);
}

/* ---------------------------------------------------------------------
   4. Normalisieren
   --------------------------------------------------------------------- */
const priceNum = v => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  const s = String(v).replace(/[€\s]|EUR/gi, '');
  const n = Number(/,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
/**
 * Hülle auspacken und sichere Vereinheitlichungen vornehmen (nichts wird erfunden).
 * @returns {{ definition: any, notes: string[], openQuestions: string[] }}
 */
export function normalizeImport(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ImportError('Die Datei enthält kein Produkt-Objekt.', `Erwartet wird { "format": "${IMPORT_FORMAT}", "produkt": { … } } oder direkt die Produktdefinition.`);
  const notes = [];
  if (isProductPackage(input) && (!input.produkt || typeof input.produkt !== 'object' || Array.isArray(input.produkt))) throw new ImportError('Im Paket fehlt ein gültiges Produkt.', 'produkt.json mit vollständigem produkt-Objekt liefern.');
  if (isProductPackage(input)) input = { ...input, produkt: linkPackage(input), format: IMPORT_FORMAT, version: IMPORT_VERSION };
  if (input.format && input.format !== IMPORT_FORMAT) notes.push(`Unbekanntes Format „${input.format}“ – als Produktdefinition gelesen.`);
  if (input.version && Number(input.version) > IMPORT_VERSION) notes.push(`Formatversion ${input.version} ist neuer als diese Prüfung (${IMPORT_VERSION}).`);
  const def = JSON.parse(JSON.stringify(input.produkt || input.definition || input.product || input));
  const openQuestions = [input.offeneFragen, input.openQuestions, def.offeneFragen].flat().filter(x => typeof x === 'string' && x.trim());
  for (const k of ['format', 'version', 'offeneFragen', 'openQuestions', '_version', '_draft', '_publishedAt', '_seedStatus', '_sort']) delete def[k];
  def.schema = 1;
  if (typeof def.id === 'string') { const id = def.id.trim().toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 41); if (id !== def.id) { notes.push(`Produkt-ID „${def.id}“ → „${id}“.`); def.id = id; } }
  for (const k of ['characteristics', 'rules', 'positions', 'groups', 'presets', 'facts', 'sources', 'images']) if (def[k] === undefined) def[k] = [];
  def.pricing = { currency: 'EUR', vat: 0.19, ...(def.pricing || {}) };
  if (!def.numbering || typeof def.numbering !== 'object') def.numbering = { prefix: String(def.id || 'P').replace(/-/g, '').slice(0, 5).toUpperCase() };
  // Werte-IDs immer als Text (KI schreibt oft 300 statt "300"); Standardwerte ebenso
  for (const ch of Array.isArray(def.characteristics) ? def.characteristics : []) {
    if (ch && (ch.type || 'choice') === 'choice') {
      for (const v of Array.isArray(ch.values) ? ch.values : []) if (v && typeof v.id === 'number') v.id = String(v.id);
      if (typeof ch.default === 'number') ch.default = String(ch.default);
    }
  }
  // Regeln mit mehreren Wirkungen teilen (gleiche Wirkung in der Engine; der Assistent bearbeitet je Regel eine Wirkung)
  if (Array.isArray(def.rules)) {
    const out = [];
    for (const r of def.rules) { if (r && Array.isArray(r.then)) { notes.push(`Regel „${r.message || '?'}“ in ${r.then.length} Einzelregeln geteilt.`); for (const e of r.then) out.push({ ...r, then: e }); } else out.push(r); }
    def.rules = out;
    for (const r of def.rules) for (const c of Array.isArray(r?.when) ? r.when.filter(Boolean) : []) for (const k of ['in', 'notIn']) if (Array.isArray(c[k])) c[k] = c[k].map(String);
    for (const r of def.rules) for (const k of ['only', 'not']) if (r && r.then && Array.isArray(r.then[k])) r.then[k] = r.then[k].map(String);
  }
  // Preise vereinheitlichen; Nummern als Text
  for (const pos of Array.isArray(def.positions) ? def.positions : []) {
    if (!pos) continue;
    for (const holder of [pos, ...(Array.isArray(pos.rows) ? pos.rows : [])]) {
      if (!holder || typeof holder !== 'object') continue;
      if ('price' in holder) { const p = priceNum(holder.price); if (p !== holder.price) { if (Number.isNaN(p)) notes.push(`Preis „${holder.price}“ unlesbar – bitte prüfen.`); holder.price = Number.isNaN(p) ? holder.price : p; } }
      for (const k of ['sap', 'shop']) if (typeof holder[k] === 'number') holder[k] = String(holder[k]);
      if (holder.v) for (const [k, v] of Object.entries(holder.v)) if (typeof v === 'number') holder.v[k] = String(v);
    }
  }
  return { definition: def, notes, openQuestions };
}

/* ---------------------------------------------------------------------
   5. Tiefe Prüfung
   --------------------------------------------------------------------- */
const issue = (level, area, message, hint = '', path = '') => ({ level, area, message, hint, path });
/** Zufällige gültige Auswahlen (deterministisch) für Stichproben */
function sampleValues(def, n = 60) {
  const chars = (def.characteristics || []).filter(c => c && c.id);
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const out = [{}];
  for (let i = 0; i < n; i++) {
    const v = {};
    for (const c of chars) {
      if ((c.type || 'choice') === 'choice' && (c.values || []).length) v[c.id] = c.values[Math.floor(rnd() * c.values.length)].id;
      else if (c.type === 'quantity') { const lo = Number.isFinite(c.min) ? c.min : 0, hi = Number.isFinite(c.max) ? c.max : lo + 5; v[c.id] = lo + Math.floor(rnd() * (hi - lo + 1)); }
    }
    out.push(v);
  }
  for (const p of def.presets || []) if (p && p.values) out.push(p.values);
  return out;
}
const templateRefs = s => [...String(s).matchAll(/\{([a-zA-Z0-9_\-]+)(?:\.([a-zA-Z0-9_\-]+))?\}/g)].map(m => ({ c: m[1], attr: m[2] || null }));

/** Bezüge, Tabellen, Mengen und 3D-Parameter prüfen (ergänzt checkProduct um importtypische Fehler) */
export function structuralIssues(def) {
  const out = [];
  if (!def || typeof def !== 'object') return [issue('fehler', 'Grunddaten', 'Keine Produktdefinition gefunden.')];
  if (!ID_RE.test(String(def.id || ''))) out.push(issue('fehler', 'Grunddaten', `Produkt-ID „${def.id || ''}“ ist ungültig.`, 'Nur a–z, 0–9 und Bindestrich, 2–41 Zeichen, z. B. „kleiderspind-serie-3“.', 'produkt.id'));
  for (const k of ['characteristics', 'rules', 'positions', 'groups', 'presets']) if (!Array.isArray(def[k])) out.push(issue('fehler', 'Grunddaten', `„${k}“ muss eine Liste sein.`, '', `produkt.${k}`));
  if (out.some(i => i.level === 'fehler')) return out;
  const groups = new Set(def.groups.map(g => g && g.id));
  const chars = def.characteristics;
  chars.forEach((c, i) => {
    const p = `characteristics[${i}]`;
    if (!c || !KEY_RE.test(String(c.id || ''))) { out.push(issue('fehler', 'Auswahlmöglichkeiten', `Merkmal ${i + 1} hat keine gültige ID.`, '', p)); return; }
    if (c.group && !groups.has(c.group)) out.push(issue('warnung', 'Auswahlmöglichkeiten', `Merkmal „${c.id}“ verweist auf die unbekannte Gruppe „${c.group}“.`, 'Gruppe unter "groups" anlegen oder "group" korrigieren.', `${p}.group`));
    if ((c.type || 'choice') === 'choice') {
      const ids = (c.values || []).map(v => v && v.id);
      if (new Set(ids).size !== ids.length) out.push(issue('fehler', 'Auswahlmöglichkeiten', `Merkmal „${c.id}“ hat doppelte Werte-IDs.`, '', `${p}.values`));
      if ((c.values || []).some(v => !v || !KEY_RE.test(String(v.id || '')))) out.push(issue('fehler', 'Auswahlmöglichkeiten', `Merkmal „${c.id}“ hat Werte ohne gültige ID.`, 'IDs: a–z, 0–9, _ oder -.', `${p}.values`));
    } else if (c.type === 'quantity') {
      if (!Number.isFinite(c.min) || !Number.isFinite(c.max) || c.min > c.max) out.push(issue('fehler', 'Auswahlmöglichkeiten', `Menge „${c.id}“ braucht gültige Grenzen min ≤ max.`, '', p));
    } else if (c.type !== 'text') out.push(issue('fehler', 'Auswahlmöglichkeiten', `Merkmal „${c.id}“ hat den unbekannten Typ „${c.type}“.`, 'Erlaubt: "choice", "quantity".', `${p}.type`));
    for (const cond of c.showIf || []) if (!charById(def, cond.c)) out.push(issue('fehler', 'Auswahlmöglichkeiten', `Sichtbarkeit von „${c.id}“ verweist auf das unbekannte Merkmal „${cond.c}“.`, '', `${p}.showIf`));
  });
  // Artikeltabellen
  const mains = def.positions.filter(p => p && p.role === 'main');
  if (mains.length !== 1) out.push(issue('fehler', 'Artikelnummern & Preise', `Es muss genau eine Hauptposition ("role": "main") geben, gefunden: ${mains.length}.`, '', 'positions'));
  def.positions.forEach((pos, i) => {
    const p = `positions[${i}]`;
    if (!pos || !KEY_RE.test(String(pos.id || ''))) { out.push(issue('fehler', 'Artikelnummern & Preise', `Position ${i + 1} hat keine gültige ID.`, '', p)); return; }
    for (const k of pos.keys || []) if (!charById(def, k)) out.push(issue('fehler', 'Artikelnummern & Preise', `Position „${pos.id}“: Schlüsselmerkmal „${k}“ gibt es nicht.`, '', `${p}.keys`));
    for (const ref of templateRefs(pos.qty ?? '')) { const ch = charById(def, ref.c); if (!ch) out.push(issue('fehler', 'Artikelnummern & Preise', `Position „${pos.id}“: Menge verweist auf unbekanntes Merkmal „${ref.c}“.`, '', `${p}.qty`)); }
    const seen = new Map();
    (pos.rows || []).forEach((row, j) => {
      const rp = `${p}.rows[${j}]`;
      if (!row || typeof row.v !== 'object') { out.push(issue('fehler', 'Artikelnummern & Preise', `Position „${pos.id}“, Zeile ${j + 1}: "v" (Kombination) fehlt.`, '', rp)); return; }
      for (const [k, v] of Object.entries(row.v)) {
        const ch = charById(def, k);
        if (!ch) { out.push(issue('fehler', 'Artikelnummern & Preise', `Position „${pos.id}“, Zeile ${j + 1}: Merkmal „${k}“ gibt es nicht.`, '', `${rp}.v`)); continue; }
        for (const x of [].concat(v)) if (x !== '*' && (ch.type || 'choice') === 'choice' && !valueOf(ch, x)) out.push(issue('fehler', 'Artikelnummern & Preise', `Position „${pos.id}“, Zeile ${j + 1}: „${ch.name || k}“ hat keinen Wert „${x}“.`, 'Werte-ID wie beim Merkmal schreiben.', `${rp}.v.${k}`));
      }
      if (!row.sap && !row.shop && !pos.sap && !pos.shop) out.push(issue('warnung', 'Artikelnummern & Preise', `Position „${pos.id}“, Zeile ${j + 1}: weder SAP- noch Shop-Nummer.`, 'Nummer aus den Unterlagen ergänzen – ohne Nummer kann der Vertrieb nicht bestellen.', rp));
      if (row.price !== undefined && row.price !== null && !(typeof row.price === 'number' && row.price >= 0)) out.push(issue('fehler', 'Artikelnummern & Preise', `Position „${pos.id}“, Zeile ${j + 1}: Preis „${row.price}“ ist keine Zahl.`, 'Netto in Euro, z. B. 409.00 – oder null für „auf Anfrage“.', `${rp}.price`));
      const key = JSON.stringify(Object.keys(row.v).sort().map(k => [k, [].concat(row.v[k]).map(String).sort()]));
      if (seen.has(key)) out.push(issue('fehler', 'Artikelnummern & Preise', `Position „${pos.id}“: Zeilen ${seen.get(key) + 1} und ${j + 1} haben dieselbe Kombination.`, 'Jede Kombination nur einmal – sonst ist der Artikel nicht eindeutig.', rp));
      seen.set(key, j);
    });
  });
  // Vorlagen
  def.presets.forEach((pr, i) => {
    for (const [k, v] of Object.entries((pr && pr.values) || {})) {
      const ch = charById(def, k);
      if (!ch) out.push(issue('warnung', 'Vorlagen', `Vorlage „${pr.name || pr.id}“: Merkmal „${k}“ gibt es nicht.`, '', `presets[${i}].values.${k}`));
      else if ((ch.type || 'choice') === 'choice' && !valueOf(ch, v)) out.push(issue('warnung', 'Vorlagen', `Vorlage „${pr.name || pr.id}“: „${ch.name}“ hat keinen Wert „${v}“.`, '', `presets[${i}].values.${k}`));
    }
  });
  out.push(...modelIssuesForImport(def));
  return out;
}

/** 3D-Darstellung: jede Einstellgröße für Stichproben aller Kombinationen auflösen (statt still auf Standard zurückzufallen) */
function modelIssuesForImport(def) {
  const out = [], m = def.model;
  if (!m || typeof m !== 'object' || !m.type || m.type === 'none') return [issue('hinweis', 'Darstellung', 'Keine 3D-Darstellung angegeben.', 'Einen passenden Baukasten wählen (siehe Prompt) oder später ein GLB-Modell hochladen.', 'model')];
  if (m.type === 'builder') {
    const b = builderById(m.builder);
    if (!b) return [issue('fehler', 'Darstellung', `Unbekannter Baukasten „${m.builder}“.`, `Erlaubt: ${BUILDERS.map(x => x.id).join(', ')}.`, 'model.builder')];
    const params = m.params || {};
    for (const k of Object.keys(params)) if (!b.params.some(p => p.id === k)) out.push(issue('warnung', 'Darstellung', `Baukasten „${b.id}“ kennt die Einstellgröße „${k}“ nicht – sie wird ignoriert.`, `Bekannt: ${b.params.map(p => p.id).join(', ')}.`, `model.params.${k}`));
    for (const p of b.params) {
      const raw = params[p.id];
      if (raw === undefined || raw === null || raw === '') continue;
      for (const ref of templateRefs(raw)) {
        const ch = charById(def, ref.c);
        if (!ch) { out.push(issue('fehler', 'Darstellung', `„${p.label}“ verweist auf das unbekannte Merkmal „${ref.c}“.`, '', `model.params.${p.id}`)); continue; }
        if (ref.attr && ref.attr !== 'name' && (ch.type || 'choice') === 'choice') {
          const missing = (ch.values || []).filter(v => v[ref.attr] === undefined).map(v => v.id);
          if (missing.length) out.push(issue('fehler', 'Darstellung', `„${p.label}“ nutzt „{${ref.c}.${ref.attr}}“, aber ${missing.length} Wert(e) von „${ch.name}“ haben kein Attribut „${ref.attr}“ (${missing.slice(0, 4).join(', ')}).`, `Bei jedem Wert "${ref.attr}" ergänzen.`, `model.params.${p.id}`));
        }
      }
      const bad = new Set();
      for (const vals of sampleValues(def, 80)) {
        let ev; try { ev = evaluate(def, vals); } catch { continue; }
        let v = typeof raw === 'string' && raw.includes('{') ? renderTemplate(raw, def, ev.values) : raw;
        if (p.type === 'mm' || p.type === 'number') { const n = calc(v); if (!Number.isFinite(n) || (p.type === 'mm' && (n < 0 || n > 20000)) || (p.type === 'number' && p.max !== undefined && (n < p.min || n > p.max))) bad.add(String(v)); }
        else if (p.type === 'ral') { const r = String(v).replace(/^RAL\s*/i, '').trim(); if (!RAL_COLORS[r] && !/^#?[0-9a-f]{6}$/i.test(r)) bad.add(String(v)); }
        else if (p.type === 'enum') { if (!p.options.some(o => String(o.v) === String(v))) bad.add(String(v)); }
      }
      if (bad.size) out.push(issue('fehler', 'Darstellung', `„${p.label}“ ergibt ungültige Werte: ${[...bad].slice(0, 5).map(x => `„${x}“`).join(', ')}.`,
        p.type === 'enum' ? `Erlaubt: ${p.options.map(o => o.v).join(', ')}.` : p.type === 'ral' ? 'Erlaubt sind die RAL-Nummern aus der Liste im Prompt.' : 'Ergebnis muss eine Zahl sein (Millimeter).', `model.params.${p.id}`));
    }
  } else if (m.type === 'glb') {
    if (!m.url) out.push(issue('warnung', 'Darstellung', 'Das GLB-Modell muss noch hochgeladen werden.', 'Nach dem Übernehmen im Produkt-Assistenten, Schritt „3D-Darstellung“, die GLB-Datei hochladen – die Zuordnungen bleiben erhalten.', 'model.url'));
    for (const n of m.nodes || []) for (const c of n.showIf || []) if (!charById(def, c.c)) out.push(issue('fehler', 'Darstellung', `Bauteil „${n.name}“: Sichtbarkeit verweist auf unbekanntes Merkmal „${c.c}“.`, '', 'model.nodes'));
    for (const mt of m.materials || []) for (const ref of templateRefs(mt.colorFrom || '')) if (!charById(def, ref.c)) out.push(issue('fehler', 'Darstellung', `Material „${mt.name}“: Farbe verweist auf unbekanntes Merkmal „${ref.c}“.`, '', 'model.materials'));
  } else if (m.type !== 'images') out.push(issue('fehler', 'Darstellung', `Unbekannte Darstellungsart „${m.type}“.`, 'Erlaubt: "builder", "glb", "images".', 'model.type'));
  return out;
}

/* ---------------------------------------------------------------------
   6. Gesamtbericht
   --------------------------------------------------------------------- */
/** @param {any} def normalisierte Definition */
export function analyzeImport(def) {
  let structural;
  try { structural = structuralIssues(def); }
  catch { structural = [issue('fehler', 'Grunddaten', 'Ungültige Produktstruktur: Eine Liste oder Zuordnung hat das falsche Format.', 'Merkmale, Werte, Regeln und Artikelzeilen als JSON-Listen gemäß Prompt liefern.')]; }
  const product = structural.some(i => i.level === 'fehler' && i.area === 'Grunddaten') ? [] : (() => { try { return checkProduct(def); } catch (e) { return [issue('fehler', 'Prüfung', 'Die Produktprüfung ist fehlgeschlagen: ' + e.message)]; } })();
  const seen = new Set(), issues = [];
  for (const i of [...structural, ...product]) { const k = i.level + '|' + i.message; if (!seen.has(k)) { seen.add(k); issues.push(i); } }
  const order = { fehler: 0, warnung: 1, hinweis: 2 };
  issues.sort((a, b) => order[a.level] - order[b.level]);
  const list = key => Array.isArray(def[key]) ? def[key] : [];
  const stats = { merkmale: list('characteristics').length, werte: list('characteristics').reduce((s, c) => s + ((c && c.values) || []).length, 0), regeln: list('rules').length,
    positionen: list('positions').length, tabellenzeilen: list('positions').reduce((s, p) => s + ((p && p.rows) || []).length, 0), vorlagen: list('presets').length, kombinationen: 0, ohneArtikel: 0, ohnePreis: 0 };
  if (!issues.some(i => i.level === 'fehler' && ['Grunddaten', 'Auswahlmöglichkeiten'].includes(i.area))) {
    try { stats.kombinationen = combinationCount(def); } catch { /* egal */ }
    for (const vals of sampleValues(def, 200)) { try { const ev = evaluate(def, vals); if (ev.bom.mainMissing) stats.ohneArtikel++; if (!ev.bom.complete) stats.ohnePreis++; } catch { /* in issues */ } }
  }
  return { ok: !issues.some(i => i.level === 'fehler'), issues, stats, counts: { fehler: issues.filter(i => i.level === 'fehler').length, warnungen: issues.filter(i => i.level === 'warnung').length, hinweise: issues.filter(i => i.level === 'hinweis').length } };
}

/* ---------------------------------------------------------------------
   7. Korrektur-Prompt
   --------------------------------------------------------------------- */
export function correctionPrompt(report) {
  const list = report.issues.filter(i => i.level !== 'hinweis').map((i, n) => `${n + 1}. [${i.level.toUpperCase()}] ${i.message}${i.path ? ` (Stelle: ${i.path})` : ''}${i.hint ? ` – ${i.hint}` : ''}`).join('\n');
  return `Die automatische Prüfung des SCHÄFER-Konfigurators hat in deinem JSON folgende Punkte gefunden:

${list || '(keine Fehler oder Warnungen)'}

Bitte korrigiere ALLE Punkte und gib das VOLLSTÄNDIGE JSON im selben Format wie zuvor erneut aus –
als einen einzigen \`\`\`json-Code-Block, ohne Kürzungen und ohne Kommentare.
Falls du ein „konfigurator-produktpaket“ geliefert hast: dieses Format samt dateien, prueffaelle und echten Dateien
beibehalten; bei geänderten GLBs die SHA-256-Prüfsummen neu berechnen und das vollständige Paket erneut liefern. Erfinde keine Artikelnummern oder Preise;
was in den Unterlagen fehlt, unter "offeneFragen" nennen.`;
}
