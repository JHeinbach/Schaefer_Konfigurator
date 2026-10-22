/* =====================================================================
   Modellbezogener KI-Prompt aus bereits hochgeladenen GLBs
   Inhalt
     1. Original-Prüfsumme und tatsächliche Web-Modellstruktur zusammenführen
     2. Nur serverseitig gelesene Medien für die spätere Regeldatei zuordnen
   ===================================================================== */
import * as assets from './data/assetService.js';
import { getObjectBuffer } from './storage.js';
import { inspectGlb } from './glb-inspect.js';
import { HttpError } from './http.js';

export async function aiModelContext(ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 40 || new Set(ids).size !== ids.length || ids.some(id => typeof id !== 'string' || !/^[a-z0-9]{8,20}$/.test(id))) throw new HttpError(422, 'Bitte 1–40 unterschiedliche GLB-Modelle auswählen.', { code: 'ki_modelle', hinweis: 'Modelle zuerst hochladen oder aus der Medienbibliothek hinzufügen.' });
  const dateien = [], modelle = [];
  for (const id of ids) {
    const row = await assets.findById(id);
    if (!row || assets.toDto(row).kind !== 'modell' || !row.variants?.web?.key) throw new HttpError(422, 'Ein ausgewähltes GLB-Modell ist nicht verfügbar.', { code: 'ki_modell_fehlt', hinweis: 'Die Modellauswahl aktualisieren oder das GLB erneut hochladen.' });
    // Web-Struktur ist für Regeln verbindlich; der Hash bezeichnet die vom Nutzer gelieferte Originaldatei.
    const meta = inspectGlb(await getObjectBuffer(row.variants.web.key), { allowCompressed: true });
    const pfad = `modelle/${id}.glb`;
    dateien.push({ pfad, sha256: row.sha256, assetId: id, name: row.name });
    modelle.push({ file: pfad, originalName: row.name, masse: row.report?.masse || null, ...meta });
  }
  const context = { format: 'konfigurator-modellkontext', version: 1, dateien: dateien.map(({ pfad, sha256 }) => ({ pfad, sha256 })), modelle };
  if (JSON.stringify(context).length > 2 * 1024 * 1024) throw new HttpError(422, 'Die Modellstruktur ist für einen einzelnen KI-Prompt zu groß.', { code: 'ki_modell_gross', hinweis: 'Weniger Modelle auswählen oder die Baugruppen vor dem Export vereinfachen. Die Struktur wird nicht unbemerkt gekürzt.' });
  return { context, dateien };
}
