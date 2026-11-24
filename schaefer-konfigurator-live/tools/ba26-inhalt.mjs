/* =====================================================================
   SCHÄFER Konfigurator Live – Beispielbestückung für den Kleiderspind BA26
   ---------------------------------------------------------------------
   Fasst realistische Modelle aus Poly Haven (polyhaven.com, Lizenz CC0 – frei nutzbar, ohne Namensnennung)
   zu einer kompakten Datei zusammen: public/assets/modelle/ba26-inhalt.glb
     • rubber_boots (Gummistiefel, saubere Fassung) → Knoten „stiefel“
     • garden_gloves_01 (Arbeitshandschuhe)         → Knoten „handschuhe“
   Texturen werden auf 1024 px als WebP verkleinert, Geometrie verlustfrei verdichtet (meshopt).
   Inhalt
     1. Aufruf  2. Quellen lesen und aufräumen  3. Verkleinern und schreiben
   Aufruf: node tools/ba26-inhalt.mjs <ordner-mit-polyhaven-gltf> [ziel.glb]
     Erwartet <ordner>/rubber_boots/rubber_boots_1k.gltf und <ordner>/garden_gloves_01/garden_gloves_01_1k.gltf
     (Download: https://polyhaven.com/a/rubber_boots, https://polyhaven.com/a/garden_gloves_01, Format glTF 1k)
   ===================================================================== */
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, reorder, textureCompress, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

/* ---------- 1. Aufruf ---------- */
const [quelle, ziel = 'public/assets/modelle/ba26-inhalt.glb'] = process.argv.slice(2);
if (!quelle) { console.error('Aufruf: node tools/ba26-inhalt.mjs <ordner> [ziel.glb]'); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/* ---------- 2. Quellen ---------- */
const doc = await io.read(path.join(quelle, 'rubber_boots', 'rubber_boots_1k.gltf'));
const handschuhe = await io.read(path.join(quelle, 'garden_gloves_01', 'garden_gloves_01_1k.gltf'));
// nur die sauberen Stiefel (die Fassung „dirty“ entfällt)
for (const n of doc.getRoot().listNodes()) if (/dirt/i.test(n.getName())) n.dispose();
const root = doc.getRoot(), szene = root.listScenes()[0];
const stiefel = doc.createNode('stiefel');
for (const n of [...szene.listChildren()]) { szene.removeChild(n); stiefel.addChild(n); }
szene.addChild(stiefel);
mergeDocuments(doc, handschuhe);
const neu = root.listScenes()[1];
const hs = doc.createNode('handschuhe');
for (const n of [...neu.listChildren()]) { neu.removeChild(n); hs.addChild(n); }
szene.addChild(hs); neu.dispose();
root.setDefaultScene(szene);

/* ---------- 3. Verkleinern und schreiben ---------- */
await doc.transform(prune(), dedup(), unpartition(), weld(), reorder({ encoder: MeshoptEncoder, target: 'performance' }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 86 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
doc.getRoot().getAsset().copyright = 'Poly Haven (polyhaven.com), CC0';
fs.mkdirSync(path.dirname(ziel), { recursive: true });
await io.write(ziel, doc);
console.log('geschrieben:', ziel, (fs.statSync(ziel).size / 1048576).toFixed(2), 'MB');
