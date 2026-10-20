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

export const IMPORT_FORMAT = 'schaefer-produkt';
export const IMPORT_VERSION = 1;
const ID_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;
const KEY_RE = /^[a-z0-9][a-z0-9_-]{0,40}$/i;

/* ---------------------------------------------------------------------
   2. Prompt
   --------------------------------------------------------------------- */
function builderDoc(b) {
  const params = b.params.map(p => {
    const t = p.type === 'enum' ? `Auswahl: ${p.options.map(o => `"${o.v}" (${o.label})`).join(', ')}` : p.type === 'ral' ? 'RAL-Nummer als Text, z. B. "7035"' : p.type === 'mm' ? 'Millimeter (Zahl)' : p.type === 'number' ? `Zahl${p.min !== undefined ? ` ${p.min}–${p.max}` : ''}` : p.type === 'bool' ? 'true/false' : 'Text';
    return `    - ${p.id} – ${p.label}; ${t}; Standard ${JSON.stringify(p.default)}${p.help ? `; ${p.help}` : ''}`;
  }).join('\n');
  return `  • "${b.id}" – ${b.name}: ${b.description}\n${params}`;
}

/**
 * Fertiger Prompt für ein KI-Werkzeug.
 * @param {{ produktname?: string, hinweise?: string, beispiel?: object }} opts
 */
export function buildPrompt({ produktname = '', hinweise = '', beispiel = null } = {}) {
  const ral = Object.entries(RAL_COLORS).map(([k, v]) => `${k} ${v.name}`).join(', ');
  return `# Auftrag: Produktdaten für den SCHÄFER 3D-Konfigurator erstellen

Du bist Produktdaten-Spezialist für SCHÄFER Betriebseinrichtungen (Stahlschränke, Spinde, Werkbänke, Büromöbel).
Erstelle aus den Unterlagen, die ich dir gebe (Kataloge, Preislisten, Typenlisten, Excel/CSV, Fotos, Zeichnungen),
EINE vollständige Produktdefinition im JSON-Format „${IMPORT_FORMAT}“ Version ${IMPORT_VERSION}. Die Datei wird
automatisch in den Konfigurator eingelesen, geprüft und als Entwurf angelegt.
${produktname ? `\nProdukt: **${produktname}**\n` : ''}${hinweise ? `\nZusätzliche Hinweise des Teams:\n${hinweise}\n` : ''}
## Ausgabe – unbedingt einhalten
1. Antworte mit GENAU EINEM JSON-Code-Block (\`\`\`json … \`\`\`), danach optional eine kurze Liste offener Fragen.
2. Gültiges JSON: doppelte Anführungszeichen, keine Kommentare, keine Platzhalter wie „…“, keine abgeschnittenen Listen.
3. Erfinde KEINE Artikelnummern und KEINE Preise. Was in den Unterlagen fehlt: Feld weglassen bzw. "price": null
   und den Punkt unter "offeneFragen" nennen. Jede Zahl muss aus den Unterlagen belegbar sein ("quellen").
4. Preise netto in Euro als Zahl mit höchstens 2 Nachkommastellen (1299.00, nicht "1.299,00 €").

## Aufbau
\`\`\`json
{
  "format": "${IMPORT_FORMAT}", "version": ${IMPORT_VERSION},
  "offeneFragen": ["Was nicht belegt werden konnte …"],
  "produkt": {
    "id": "kurz-und-klein",            // a–z, 0–9, Bindestrich, 2–41 Zeichen
    "name": "Produktname", "family": "betrieb" | "buero" | "blech", "category": "Kategorie im Katalog",
    "brand": "SCHÄFER Betriebseinrichtungen", "tagline": "Ein Satz", "description": "2–4 Sätze",
    "facts": [{ "label": "Breiten", "value": "300 / 400 mm" }],
    "sources": [{ "title": "Quelle (Katalogname, Seite)", "url": "https://…", "date": "JJJJ-MM-TT" }],
    "groups": [{ "id": "masse", "name": "Maße" }],
    "characteristics": [ … Merkmale … ],
    "rules": [ … Regeln … ],
    "positions": [ … Stückliste mit Artikeltabellen … ],
    "pricing": { "currency": "EUR", "vat": 0.19, "source": "Preisliste …, Stand …" },
    "numbering": { "prefix": "KS", "typeKeyOrder": ["merkmal1", "merkmal2"] },
    "model": { … 3D-Darstellung … },
    "presets": [{ "id": "standard", "name": "Standard", "description": "…", "values": { "merkmal": "wert" } }]
  }
}
\`\`\`
(Die // Kommentare oben nur zur Erklärung – in deiner Ausgabe keine Kommentare.)

### Merkmale ("characteristics") – was Kunden wählen
- Auswahl: { "id", "name", "group", "type": "choice", "display": "buttons" | "cards" | "swatches", "default": "wert-id",
  "sapName": "SAP-Merkmalsname falls bekannt", "help": "kurz", "values": [{ "id": "300", "name": "300 mm", "code": "30", … }] }
- Menge/Zahl: { "id", "name", "group", "type": "quantity", "display": "stepper" | "slider", "unit": "Stk", "min": 0, "max": 6, "step": 1, "default": 0 }
- Werte dürfen zusätzliche Attribute tragen, die das 3D-Modell braucht, z. B. { "id": "zylinder", "name": "Zylinderschloss", "lock": "zylinder" }
  oder Farben { "id": "7035", "name": "Lichtgrau RAL 7035", "ral": "7035" }. "code" = Kürzel für Typenschlüssel und SAP.
- Sichtbarkeit: "showIf": [{ "c": "merkmal", "in": ["wert"] }] – Merkmal nur sichtbar, wenn die Bedingung gilt.
- IDs von Merkmalen und Werten: a–z, 0–9, _ oder -, als Text (auch Zahlen: "300").

### Regeln ("rules") – was nicht zusammenpasst (immer mit Begründung für Kunden)
{ "message": "Vier Abteile gibt es nur mit 300 mm Abteilbreite.", "when": [{ "c": "abteile", "in": ["4"] }], "then": { "c": "abteilbreite", "only": ["300"] } }
- Bedingungen "when" (alle müssen gelten): "in", "notIn" (Werte-IDs), "min"/"max" (Mengen).
- Wirkung "then" (genau EINE je Regel; mehrere Wirkungen = mehrere Regeln): "only" (nur diese Werte), "not" (diese nicht),
  "set" (Wert festlegen), "min"/"max" (Grenzen einer Menge).

### Stückliste ("positions") mit Artikeltabellen – Kombination → Artikelnummer + Preis
- Hauptartikel (genau einer, "role": "main"):
  { "id": "grundartikel", "role": "main", "name": "Kleiderspind", "group": "Spind", "qty": 1, "keys": ["abteile", "abteilbreite"],
    "rows": [{ "v": { "abteile": "2", "abteilbreite": "300" }, "sap": "SAP-Materialnummer", "shop": "Shop-Artikelnummer", "text": "Artikeltext", "price": 409.00, "weight": 35 }] }
  "keys" = Merkmale, die den Artikel bestimmen. Für JEDE lieferbare Kombination genau eine Zeile; nicht lieferbare weglassen.
- Zubehör ("role": "option"): zusätzlich "when": [Bedingungen] und "qty": Zahl oder "{mengenmerkmal}" bzw. "{a} * 2".
  Position ohne Tabelle: "sap", "shop", "text", "price" direkt an der Position.
- "sap" (SAP-Materialnummer) und "shop" (Artikelnummer) so genau wie in den Unterlagen. Mindestens eine Nummer je Zeile.

### 3D-Darstellung ("model")
A) Parametrischer Baukasten (bevorzugt): { "type": "builder", "builder": "<id>", "params": { "<param>": Wert oder Platzhalter } }
   Platzhalter: "{merkmal}" = gewählte Werte-ID, "{merkmal.attribut}" = Attribut des gewählten Werts,
   einfache Rechnung erlaubt: "{abteile} * 300". Jeder Parameter muss für JEDE Auswahl einen gültigen Wert ergeben
   (Millimeter als Zahl, RAL aus der Liste unten, Auswahl-Parameter nur mit den genannten Werten).
   Verfügbare Baukästen:
${BUILDERS.map(builderDoc).join('\n')}
B) Eigenes 3D-Modell (GLB, wird separat hochgeladen): { "type": "glb", "scale": 1, "upAxis": "y", "rotateX": 0, "rotateY": 0, "rotateZ": 0,
   "nodes": [{ "name": "Bauteilname im GLB", "showIf": [{ "c": "merkmal", "in": ["wert"] }] }],
   "materials": [{ "name": "Materialname im GLB", "colorFrom": "{farbe.ral}" }],
   "movements": [{ "id": "tuer-links", "label": "Tür links", "kind": "door" | "slide" | "height" | "custom", "name": "Bauteilname",
                   "type": "rotate" | "translate", "axis": "x" | "y" | "z", "from": 0, "to": 110, "pivot": [x, y, z] }] }
   upAxis: x, y, z, -x, -y oder -z (Standard y); erst Hochachse ausrichten, danach Drehungen um Welt-X, -Y, -Z in Grad.
   Bauteil- und Materialnamen exakt wie im GLB (Blender-Objektnamen); Drehpunkt in Millimetern; Drehung in Grad (max. 360).
C) Nur Bilder: { "type": "images", "images": ["/media/…"] }

RAL-Farben, die das 3D-Modell kennt: ${ral}.

### Vorlagen ("presets")
2–4 typische Konfigurationen (z. B. „Standard“, „Werkstatt“) mit vollständigen "values" (jede Merkmal-ID → Werte-ID bzw. Zahl).
${beispiel ? `\n## Vollständiges, gültiges Beispiel (verkürzt auf wenige Kombinationen)\n\`\`\`json\n${JSON.stringify({ format: IMPORT_FORMAT, version: IMPORT_VERSION, offeneFragen: [], produkt: beispiel }, null, 1)}\n\`\`\`\n` : ''}
## Selbstprüfung vor der Ausgabe
- Jede Regel hat "message"; jede Werte-ID in "when"/"then"/"rows"/"presets" existiert beim Merkmal.
- Die Standardwerte aller Merkmale ergeben zusammen eine Zeile der Hauptartikel-Tabelle.
- Jede erlaubte Kombination hat eine Hauptartikel-Zeile (sonst eine Regel, die sie verbietet).
- Alle 3D-Parameter ergeben für jede Auswahl gültige Werte. Keine erfundenen Nummern oder Preise.
`;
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
      for (const v of ch.values || []) if (v && typeof v.id === 'number') v.id = String(v.id);
      if (typeof ch.default === 'number') ch.default = String(ch.default);
    }
  }
  // Regeln mit mehreren Wirkungen teilen (gleiche Wirkung in der Engine; der Assistent bearbeitet je Regel eine Wirkung)
  if (Array.isArray(def.rules)) {
    const out = [];
    for (const r of def.rules) { if (r && Array.isArray(r.then)) { notes.push(`Regel „${r.message || '?'}“ in ${r.then.length} Einzelregeln geteilt.`); for (const e of r.then) out.push({ ...r, then: e }); } else out.push(r); }
    def.rules = out;
    for (const r of def.rules) for (const c of (r && r.when) || []) for (const k of ['in', 'notIn']) if (Array.isArray(c[k])) c[k] = c[k].map(String);
    for (const r of def.rules) for (const k of ['only', 'not']) if (r && r.then && Array.isArray(r.then[k])) r.then[k] = r.then[k].map(String);
  }
  // Preise vereinheitlichen; Nummern als Text
  for (const pos of Array.isArray(def.positions) ? def.positions : []) {
    if (!pos) continue;
    for (const holder of [pos, ...(pos.rows || [])]) {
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
  const structural = structuralIssues(def);
  const product = structural.some(i => i.level === 'fehler' && i.area === 'Grunddaten') ? [] : (() => { try { return checkProduct(def); } catch (e) { return [issue('fehler', 'Prüfung', 'Die Produktprüfung ist fehlgeschlagen: ' + e.message)]; } })();
  const seen = new Set(), issues = [];
  for (const i of [...structural, ...product]) { const k = i.level + '|' + i.message; if (!seen.has(k)) { seen.add(k); issues.push(i); } }
  const order = { fehler: 0, warnung: 1, hinweis: 2 };
  issues.sort((a, b) => order[a.level] - order[b.level]);
  const stats = { merkmale: (def.characteristics || []).length, werte: (def.characteristics || []).reduce((s, c) => s + ((c && c.values) || []).length, 0), regeln: (def.rules || []).length,
    positionen: (def.positions || []).length, tabellenzeilen: (def.positions || []).reduce((s, p) => s + ((p && p.rows) || []).length, 0), vorlagen: (def.presets || []).length, kombinationen: 0, ohneArtikel: 0, ohnePreis: 0 };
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

Bitte korrigiere ALLE Punkte und gib das VOLLSTÄNDIGE JSON im Format „${IMPORT_FORMAT}“ Version ${IMPORT_VERSION} erneut aus –
als einen einzigen \`\`\`json-Code-Block, ohne Kürzungen und ohne Kommentare. Erfinde keine Artikelnummern oder Preise;
was in den Unterlagen fehlt, unter "offeneFragen" nennen.`;
}
