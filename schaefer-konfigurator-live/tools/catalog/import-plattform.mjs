/* =====================================================================
   SCHÄFER Konfigurator Live – Produkte aus der Konfigurator-Plattform übernehmen
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf: node tools/catalog/import-plattform.mjs [--pruefen]
     2. Auswahl: alle Produktdefinitionen aus
        ../archiv/SCHAEFER Konfigurator-Plattform/data/seed/products/ außer AST31 (bewusst
        ausgenommen) und dem IT-Rack-Verweis (externer Konfigurator, in Live nicht vorhanden)
     3. Normalisierung (verlustfrei, gleiche Wirkung in der Regel-Engine):
        • Regeln mit mehreren Wirkungen („dann“ als Liste) werden in Einzelregeln mit
          gleicher Bedingung und gleicher Begründung geteilt – der Produkt-Assistent
          bearbeitet je Regel genau eine Wirkung.
        • _seedStatus (Startzustand bei der Erstbefüllung): „live“ = für Kunden sichtbar
          (nur der Spind, wie bisher), „offline“ = veröffentlichte Version 1, aber nicht
          sichtbar, bis das Produktmanagement „Online stellen“ wählt, „entwurf“ = die
          Produktprüfung meldet noch Fehler (z. B. fehlende Artikelnummern).
     4. Ausgabe: data/seed/products/<nn>-<id>.json und Produktbilder nach public/assets/produkte/
        --pruefen: nur vergleichen, nichts schreiben (Exit-Code 1 bei Abweichung)

   Die Dateien in data/seed/products/ sind danach die Quelle für die Erstbefüllung
   (server/lib/data/catalogService.js) und für supabase/seed.sql.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkProduct, blocking } from '../../shared/product-check.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.resolve(ROOT, '..', 'archiv', 'SCHAEFER Konfigurator-Plattform');
const OUT = path.join(ROOT, 'data', 'seed', 'products');
const EXCLUDE = new Set(['ast31', 'it-rack']);
const LIVE_AT_START = new Set(['spind']);   // bereits vor der Übernahme für Kunden veröffentlicht
const checkOnly = process.argv.includes('--pruefen');

/** Regeln mit Wirkungsliste in Einzelregeln teilen (Engine: jede Wirkung gilt unabhängig) */
export function splitRules(rules) {
  const out = [];
  for (const r of rules || []) {
    if (!Array.isArray(r.then)) { out.push(r); continue; }
    for (const eff of r.then) out.push({ ...r, then: eff });
  }
  return out;
}

const files = fs.readdirSync(path.join(SRC, 'data', 'seed', 'products')).filter(f => f.endsWith('.json')).sort();
let differences = 0;
for (const f of files) {
  const def = JSON.parse(fs.readFileSync(path.join(SRC, 'data', 'seed', 'products', f), 'utf8'));
  if (EXCLUDE.has(def.id)) continue;
  def.rules = splitRules(def.rules);
  delete def._seedStatus;
  def._seedStatus = blocking(checkProduct(def)).length ? 'entwurf' : (LIVE_AT_START.has(def.id) ? 'live' : 'offline');
  const target = path.join(OUT, f);
  const text = JSON.stringify(def, null, 2) + '\n';
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
  if (current !== text) {
    differences++;
    if (!checkOnly) fs.writeFileSync(target, text);
    console.log(`${checkOnly ? 'abweichend' : 'geschrieben'}: data/seed/products/${f}`);
  }
  for (const img of def.images || []) {
    if (typeof img !== 'string' || !img.startsWith('/assets/produkte/')) continue;
    const from = path.join(SRC, 'public', img), to = path.join(ROOT, 'public', img);
    if (fs.existsSync(from) && !fs.existsSync(to) && !checkOnly) { fs.copyFileSync(from, to); console.log(`Bild kopiert: public${img}`); }
  }
}
// Ältere Startdatei des Spinds (vor der Übernahme) entfernen – sie heißt jetzt 06-spind.json
if (!checkOnly && fs.existsSync(path.join(OUT, 'spind.json')) && fs.existsSync(path.join(OUT, '06-spind.json'))) fs.rmSync(path.join(OUT, 'spind.json'));
console.log(differences ? `${differences} Datei(en) ${checkOnly ? 'weichen ab' : 'aktualisiert'}.` : 'Alles aktuell.');
if (checkOnly && differences) process.exit(1);
