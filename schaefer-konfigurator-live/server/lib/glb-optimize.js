/* =====================================================================
   SCHÄFER Konfigurator Live – GLB-Optimierung (hochgeladene 3D-Modelle)
   ---------------------------------------------------------------------
   Inhalt
     1. Werkzeuge laden (glTF-Transform, meshoptimizer, Draco-Decoder, sharp)
     2. optimizeGlb(bytes) → { variants: { web, ultra }, report }
        2a Eingang prüfen (Khronos-Validator, keine externen Dateien)
        2b Verlustfrei aufräumen: doppelte Daten zusammenführen, Unbenutztes entfernen,
           gleiche Eckpunkte verschweißen, Zeichenreihenfolge für die Grafikkarte optimieren
        2c Texturen: WebP, „web“ max. 2048 px, „ultra“ max. 4096 px (Normalen verlustfrei)
        2d Geometrie verlustfrei komprimieren (EXT_meshopt_compression, OHNE Quantisierung)
        2e Ergebnis erneut prüfen (0 Fehler Pflicht) und Bericht erstellen
     3. Bericht: Maße, Dreiecke, Bauteile, Materialien, Texturen, Einsparung

   Genauigkeit: Koordinaten werden NICHT gerundet/quantisiert und NICHT vereinfacht.
   Namen von Bauteilen, Materialien und Animationen bleiben erhalten (sie werden
   im Produkt-Assistenten für Farben, Ein-/Ausblenden und Bewegungen gebraucht).
   „Ultra“ ist damit geometrisch identisch mit dem Original und nur bei den
   Texturen auf 4096 px begrenzt; „web“ lädt schneller (2048 px).
   ===================================================================== */
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { HttpError } from './http.js';
const require = createRequire(import.meta.url);
import { validateGlb } from './glb-inspect.js';

/* ---------------------------------------------------------------------
   1. Werkzeuge
   --------------------------------------------------------------------- */
let toolsP = null;
function tools() {
  toolsP ||= (async () => {
    const core = await import('@gltf-transform/core');
    const ext = await import('@gltf-transform/extensions');
    const fn = await import('@gltf-transform/functions');
    const { MeshoptEncoder, MeshoptDecoder } = await import('meshoptimizer');
    const { default: draco3d } = await import('draco3dgltf');
    const { default: sharp } = await import('sharp');
    await MeshoptEncoder.ready; await MeshoptDecoder.ready;
    const io = new core.NodeIO()
      .setLogger(new core.Logger(core.Logger.Verbosity.ERROR))
      .registerExtensions(ext.ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco3d.createDecoderModule({ wasmBinary: await readFile(require.resolve('draco3dgltf/draco_decoder_gltf.wasm')) }) });
    return { core, ext, fn, io, sharp, MeshoptEncoder };
  })().catch(e => {
    toolsP = null; console.error('3D-Werkzeuge konnten nicht geladen werden', e);
    throw new HttpError(503, 'Die 3D-Verarbeitung auf dem Server ist derzeit nicht verfügbar.', { code: 'modell_werkzeuge', hinweis: 'Ihre Datei wurde nicht als fehlerhaft eingestuft. Bitte später erneut hochladen. Bleibt der Fehler, dem Entwicklungsteam den Fehlercode modell_werkzeuge melden; die Serverinstallation muss geprüft werden.' });
  });
  return toolsP;
}
/** Dieselben Werkzeuge für weitere Auswertungen (z. B. Lochraster-Erkennung in glb-raster.js) */
export const glbTools = () => tools();

/* ---------------------------------------------------------------------
   2. Optimierung
   --------------------------------------------------------------------- */
export const VARIANTS = {
  web:   { label: 'Web (Standard/Hoch)', maxTexture: 2048, quality: 88 },
  ultra: { label: 'Ultra (gestochen scharf)', maxTexture: 4096, quality: 95 },
};

export async function optimizeGlb(input, { name = 'modell.glb' } = {}) {
  const started = Date.now();
  // 2a Eingang prüfen: Komprimierte Eingänge (Draco/Meshopt/WebP) sind erlaubt – sie werden hier entpackt
  const inputCheck = await validateGlb(input, { allowCompressed: true });
  const { fn, io, sharp, MeshoptEncoder, ext } = await tools();
  let source;
  try { source = await io.readBinary(new Uint8Array(input)); }
  catch (e) {
    console.error('3D-Modell konnte nicht dekodiert werden', e);
    throw new HttpError(422, 'Die Geometrie oder eine Textur des Modells konnte nicht gelesen werden.', { code: 'modell_dekodieren', hinweis: 'Bitte das Modell in Blender oder Ihrem CAD-Programm öffnen und als GLB mit eingebetteten Texturen neu exportieren. Testweise ohne Draco-/Meshopt-Kompression exportieren.' });
  }
  const before = stats(source);
  const out = {};
  for (const [id, v] of Object.entries(VARIANTS)) {
    const doc = await io.readBinary(new Uint8Array(input));   // jede Variante aus dem unveränderten Original
    // Vorhandene Kompression entfernen, damit neu und einheitlich gepackt wird
    for (const e of doc.getRoot().listExtensionsUsed()) if (['KHR_draco_mesh_compression', 'EXT_meshopt_compression'].includes(e.extensionName)) e.dispose();
    // 2b Verlustfrei aufräumen
    await doc.transform(
      fn.dedup({ keepUniqueNames: true }),                    // gleiche Daten teilen, unterschiedlich benannte Materialien bleiben getrennt
      fn.prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }), // leere Knoten (Drehpunkte, Anker) bleiben erhalten
      fn.weld(),                                              // nur exakt gleiche Eckpunkte zusammenführen
      fn.resample(),                                          // überflüssige Animations-Schlüsselbilder entfernen
      fn.reorder({ encoder: MeshoptEncoder, target: 'performance' }),
      fn.sparse({ ratio: 1 / 3 }),
    );
    // 2c Texturen
    await doc.transform(
      fn.textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(?!normalTexture).*$/, resize: [v.maxTexture, v.maxTexture], quality: v.quality, effort: 80 }),
      fn.textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^normalTexture$/, resize: [v.maxTexture, v.maxTexture], lossless: true }),
    );
    // 2d Geometrie verlustfrei komprimieren (ohne vorherige Quantisierung = Originalkoordinaten).
    //    Bei sehr kleinen Modellen ist die Kompression größer als der Gewinn – dann bleibt die unkomprimierte Fassung.
    const plain = Buffer.from(await io.writeBinary(doc));
    doc.createExtension(ext.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: ext.EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    const packed = Buffer.from(await io.writeBinary(doc));
    const bytes = packed.length < plain.length ? packed : plain;
    // 2e Ergebnis prüfen
    const check = await validateGlb(bytes, { allowCompressed: true });
    out[id] = { bytes, size: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), label: v.label, maxTexture: v.maxTexture, validation: check.validation, stats: stats(doc) };
  }
  const report = buildReport({ name, input, before, out, inputCheck, ms: Date.now() - started });
  return { variants: out, report };
}

/* ---------------------------------------------------------------------
   3. Kennzahlen und Bericht
   --------------------------------------------------------------------- */
function stats(doc) {
  const root = doc.getRoot();
  let triangles = 0, vertices = 0, primitives = 0;
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    primitives++;
    const pos = p.getAttribute('POSITION'); vertices += pos ? pos.getCount() : 0;
    const idx = p.getIndices(); const n = idx ? idx.getCount() : (pos ? pos.getCount() : 0);
    if (p.getMode() === 4) triangles += Math.floor(n / 3);
  }
  // Begrenzungsrahmen der Szene (Weltkoordinaten)
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const scene of root.listScenes()) for (const node of scene.listChildren()) node.traverse(n => {
    const mesh = n.getMesh(); if (!mesh) return;
    const m = n.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION'); if (!pos) continue;
      const lo = pos.getMin([]), hi = pos.getMax([]);
      for (const c of [[lo[0], lo[1], lo[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], lo[2]], [hi[0], lo[1], hi[2]], [lo[0], lo[1], hi[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], hi[2]], [hi[0], lo[1], lo[2]]]) {
        const x = m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12], y = m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13], z = m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14];
        min[0] = Math.min(min[0], x); min[1] = Math.min(min[1], y); min[2] = Math.min(min[2], z);
        max[0] = Math.max(max[0], x); max[1] = Math.max(max[1], y); max[2] = Math.max(max[2], z);
      }
    }
  });
  const size = min[0] === Infinity ? null : max.map((v, i) => v - min[i]);
  const textures = root.listTextures().map(t => { const s = t.getSize(); return { name: t.getName() || t.getURI() || '', mime: t.getMimeType(), w: s ? s[0] : null, h: s ? s[1] : null }; });
  return { triangles, vertices, primitives, meshes: root.listMeshes().length, nodes: root.listNodes().length, materials: root.listMaterials().length, textures, animations: root.listAnimations().length, size };
}

function buildReport({ name, input, before, out, inputCheck, ms }) {
  const s = before.size;
  // Einheit raten: Ein Möbelstück ist 0,1–5 m groß. Werte darüber sind fast sicher Millimeter.
  const maxDim = s ? Math.max(...s) : 0;
  const unit = maxDim > 50 ? 'mm' : 'm';
  const toMm = v => Math.round(unit === 'mm' ? v : v * 1000);
  const hints = [...inputCheck.warnings];
  if (unit === 'mm') hints.push('Das Modell ist vermutlich in Millimetern modelliert. Der Assistent setzt den Maßstab automatisch auf 0,001 (Anzeige in Metern).');
  if (before.triangles > 1_500_000) hints.push(`Sehr detailreich (${before.triangles.toLocaleString('de-DE')} Dreiecke). Auf älteren Laptops und Smartphones kann die Darstellung ruckeln. Wenn möglich unsichtbare Innenteile (Schrauben, Gewinde) im CAD vor dem Export entfernen.`);
  if (before.textures.some(t => t.w > 4096 || t.h > 4096)) hints.push('Texturen größer als 4096 px wurden für „Ultra“ auf 4096 px begrenzt (mehr ist auf üblichen Bildschirmen nicht sichtbar, kostet aber viel Speicher).');
  if (!before.materials) hints.push('Das Modell hat keine Materialien. Farben können erst zugeordnet werden, wenn im 3D-Programm Materialien vergeben sind.');
  return {
    datei: name, dauerMs: ms,
    original: { bytes: input.length, ...before },
    varianten: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { bytes: v.size, label: v.label, maxTexture: v.maxTexture, einsparungProzent: Math.max(0, Math.round((1 - v.size / input.length) * 100)), validation: v.validation, textures: v.stats.textures }])),
    masse: s ? { einheit: unit, breiteMm: toMm(s[0]), hoeheMm: toMm(s[1]), tiefeMm: toMm(s[2]) } : null,
    vorschlagMassstab: unit === 'mm' ? 0.001 : 1,
    bauteilMetadaten: inputCheck.nodes,
    bauteile: inputCheck.nodes.filter(n => n.name).map(n => n.name),
    materialien: inputCheck.materials.filter(m => m.name).map(m => m.name),
    animationen: inputCheck.animations.map(a => a.name),
    hinweise: hints,
    geometrie: 'verlustfrei (keine Quantisierung, keine Vereinfachung)',
  };
}
