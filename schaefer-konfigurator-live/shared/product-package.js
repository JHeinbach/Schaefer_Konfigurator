/* =====================================================================
   Portables KI-Produktpaket (herstellerunabhängig)
   Inhalt
     1. Manifest und sichere relative Dateipfade prüfen
     2. Alle benötigten Modelle/Bilder und ihre SHA-256-Prüfsummen erfassen
     3. Lokale Dateien mit kanonischen Medienadressen verknüpfen
     4. Konfigurationsfälle durch die echte Regel-/Artikel-Engine prüfen
   ===================================================================== */
import { evaluate } from './engine.js';
export const PACKAGE_FORMAT = 'konfigurator-produktpaket';
export const PACKAGE_VERSION = 1;
export const isProductPackage = input => input?.format === PACKAGE_FORMAT;
export const validPackagePath = p => typeof p === 'string' && p.length <= 160 && /^[a-zA-Z0-9_./-]+$/.test(p) && p.split('/').every(s => s && s !== '.' && s !== '..') && !p.startsWith('/');
export const packageModels = def => [def?.model, ...(Array.isArray(def?.model?.components) ? def.model.components.map(p => p?.model) : [])].filter(m => m?.type === 'glb');
export function packageReferences(input) {
  const refs = packageModels(input.produkt).filter(m => m.file !== undefined).map(m => ({ path: m.file, kind: 'modell' }));
  for (const images of [input.produkt?.images, input.produkt?.model?.images]) for (const image of Array.isArray(images) ? images : []) if (typeof image === 'string' && image.startsWith('paket:')) refs.push({ path: image.slice(6), kind: 'bild' });
  return [...new Map(refs.map(r => [r.path, r])).values()];
}
export function packageIssues(input, availablePaths) {
  const out = [], add = message => out.push({ level: 'fehler', area: 'Produktpaket', message, hint: 'Das vollständige Paket von der KI korrigieren lassen und erneut auswählen.' });
  if (!isProductPackage(input)) { add('Kein unterstütztes Produktpaket.'); return out; }
  if (input.version !== PACKAGE_VERSION) add(`Nicht unterstützte Paketversion „${input.version}“ (erwartet ${PACKAGE_VERSION}).`);
  if (!input.produkt || typeof input.produkt !== 'object' || Array.isArray(input.produkt)) { add('Im Paket fehlt „produkt“.'); return out; }
  if (!Array.isArray(input.dateien) || input.dateien.length > 80 || input.dateien.some(f => !f || typeof f !== 'object')) { add('„dateien“ muss eine Liste mit höchstens 80 Dateieinträgen sein.'); return out; }
  const declared = new Map();
  for (const f of input.dateien) {
    if (!validPackagePath(f.pfad) || !/\.(glb|png|jpe?g|webp)$/i.test(f.pfad)) add(`Unsicherer oder nicht unterstützter Paketpfad „${f.pfad}“.`);
    if (!/^[a-f0-9]{64}$/.test(f.sha256 || '')) add(`Für „${f.pfad}“ fehlt eine gültige SHA-256-Prüfsumme.`);
    if (declared.has(f.pfad)) add(`Datei „${f.pfad}“ ist mehrfach deklariert.`);
    declared.set(f.pfad, f);
  }
  const refs = packageReferences(input), paths = new Set(availablePaths);
  for (const ref of refs) {
    if (!validPackagePath(ref.path)) add(`Ungültiger Dateibezug „${ref.path}“.`);
    if (!declared.has(ref.path)) add(`Benötigte Datei „${ref.path}“ fehlt in „dateien“.`);
    if (ref.kind === 'modell' && !/\.glb$/i.test(ref.path) || ref.kind === 'bild' && !/\.(png|jpe?g|webp)$/i.test(ref.path)) add(`Dateityp und Verwendung passen bei „${ref.path}“ nicht zusammen.`);
  }
  for (const f of input.dateien) {
    if (!refs.some(r => r.path === f.pfad)) add(`Datei „${f.pfad}“ ist keinem Modell oder Bild zugeordnet.`);
    if (availablePaths !== undefined && !paths.has(f.pfad)) add(`Die Datei „${f.pfad}“ wurde nicht mitgeliefert.`);
  }
  for (const m of packageModels(input.produkt)) {
    if (m.url || m.urlUltra || m.assetId) add('Produktpakete verwenden „model.file“ statt fremder URLs oder Medien-IDs.');
    if (!m.file && !m.components?.length) add('Für ein GLB-Modell fehlt die mitgelieferte Datei („file“).');
  }
  for (const images of [input.produkt.images, input.produkt.model?.images]) for (const url of Array.isArray(images) ? images : []) if (typeof url !== 'string' || !url.startsWith('paket:')) add('Produktbilder im Paket müssen mit „paket:“ auf eine mitgelieferte Datei verweisen.');
  if (!['builder', 'glb'].includes(input.produkt.model?.type)) add('Ein vollständiges Produktpaket benötigt eine 3D-Darstellung als Baukasten oder GLB. Bilder allein reichen nicht.');
  if (!Array.isArray(input.prueffaelle) || input.prueffaelle.length < 2 || input.prueffaelle.length > 100) add('Das Paket benötigt 2–100 Prüffälle (mindestens Standard und eine andere Konfiguration).');
  if (input.blocker !== undefined && (!Array.isArray(input.blocker) || input.blocker.length)) add('Die KI meldet noch Blocker. Ein unvollständiges Paket kann nicht übernommen werden.');
  return out;
}

/** assets ist eine Map aus Paketpfad → geprüftem AssetDto. Ohne Eintrag: vorläufiger lokaler Bezug. */
export function linkPackage(input, assets = new Map()) {
  const def = JSON.parse(JSON.stringify(input.produkt));
  for (const m of packageModels(def)) if (m.file) {
    const asset = assets.get(m.file);
    m.url = asset?.url || `paket:${m.file}`;
    if (asset) { m.assetId = asset.id; m.urlUltra = asset.urlUltra; }
    delete m.file;
  }
  for (const holder of [def, def.model]) if (Array.isArray(holder?.images)) holder.images = holder.images.map(url => assets.get(String(url).slice(6))?.url || url);
  // Fachliche Prüffälle bleiben zusammen mit den Quellen beim Produkt erhalten.
  def.importChecks = { format: PACKAGE_FORMAT, version: PACKAGE_VERSION, cases: input.prueffaelle || [], files: input.dateien || [] };
  return def;
}

export function packageCaseIssues(input, definition) {
  const out = [];
  const chars = Array.isArray(definition.characteristics) ? definition.characteristics : [];
  for (const [i, c] of (Array.isArray(input.prueffaelle) ? input.prueffaelle.slice(0, 100) : []).entries()) {
    const add = message => out.push({ level: 'fehler', area: 'Produktpaket', message: `Prüffall ${i + 1} (${c?.name || 'ohne Namen'}): ${message}` });
    if (!c?.name || !c.values || typeof c.values !== 'object' || Array.isArray(c.values)) { add('Name und vollständige Auswahl fehlen.'); continue; }
    if (Object.keys(c.values).some(id => !chars.some(ch => ch.id === id))) add('Unbekanntes Merkmal in der Auswahl.');
    try {
      const ev = evaluate(definition, c.values);
      if (ev.bom.mainMissing) add('Die Auswahl ergibt keinen Hauptartikel.');
      for (const ch of chars) if (c.values[ch.id] === undefined || String(ev.values[ch.id]) !== String(c.values[ch.id])) add(`„${ch.id}“ fehlt, ist ungültig oder widerspricht den Regeln.`);
    } catch (e) { add(`Auswahl nicht auswertbar: ${e.message}`); }
  }
  return out;
}

export function appendImportIssues(report, extra) {
  report.issues.push(...extra.filter(i => !report.issues.some(old => old.level === i.level && old.message === i.message)));
  report.issues.sort((a, b) => ({ fehler: 0, warnung: 1, hinweis: 2 }[a.level] - { fehler: 0, warnung: 1, hinweis: 2 }[b.level]));
  report.counts = { fehler: report.issues.filter(i => i.level === 'fehler').length, warnungen: report.issues.filter(i => i.level === 'warnung').length, hinweise: report.issues.filter(i => i.level === 'hinweis').length };
  report.ok = report.counts.fehler === 0;
  return report;
}
