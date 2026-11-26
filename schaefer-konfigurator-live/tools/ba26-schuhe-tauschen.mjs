/* =====================================================================
   SCHÄFER Konfigurator Live – Arbeitsschuhe der Beispielbestückung austauschen
   ---------------------------------------------------------------------
   Ersetzt in public/assets/modelle/ba26-inhalt.glb den Knoten „schuhe“ durch ein fertiges Schuhpaar (GLB, z. B. von
   Antigravity: prozedural in Blender, gebackene PBR-Texturen). Jacke, Helm und Handschuhe bleiben unverändert –
   das volle Neubauen (tools/ba26-inhalt.mjs) braucht dafür nicht alle Quellen.
   Erwartet: ein Paar, Sohle auf y = 0, Mitte in x/z, Spitzen nach +z (vorn). drehen=1 dreht um 180°, falls nötig.
   Inhalt
     1. Aufruf  2. Lesen  3. Schuhe verkleinern (Texturen 1024 px WebP)  4. Tauschen  5. Schreiben
   Aufruf: node tools/ba26-schuhe-tauschen.mjs <schuhe.glb> [drehen=0|1] [ziel.glb]
   ===================================================================== */
import fs from 'node:fs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, reorder, textureCompress, mergeDocuments, getBounds, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

/* 1. Aufruf */
const [quelle, drehen = '0', ziel = 'public/assets/modelle/ba26-inhalt.glb'] = process.argv.slice(2);
if (!quelle) { console.error('Aufruf: node tools/ba26-schuhe-tauschen.mjs <schuhe.glb> [drehen=0|1] [ziel.glb]'); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/* 2. Lesen */
const doc = await io.read(ziel), root = doc.getRoot(), szene = root.listScenes()[0];
const neu = await io.read(quelle);

/* 3. Schuhe verkleinern: Texturen 1024 px WebP, Geometrie zusammenfassen */
await neu.transform(dedup(), weld(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 86 }));
for (const m of neu.getRoot().listMaterials()) m.setName('schuhe-' + m.getName());
for (const t of neu.getRoot().listTextures()) t.setName('schuhe-' + (t.getName() || 'textur'));

/* 4. Tauschen: alten Knoten entfernen, neues Paar unter „schuhe“ einhängen */
for (const n of szene.listChildren()) if (n.getName() === 'schuhe') { n.traverse(k => k.dispose()); }
mergeDocuments(doc, neu);
const s2 = root.listScenes().at(-1), kinder = [...s2.listChildren()]; kinder.forEach(n => s2.removeChild(n)); s2.dispose();
const paar = doc.createNode('schuhe');
for (const k of kinder) paar.addChild(k);
if (drehen === '1') paar.setRotation([0, 1, 0, 0]);
szene.addChild(paar);
const b = getBounds(paar);
console.log('Schuhe:', b.min.map(v => v.toFixed(3)), b.max.map(v => v.toFixed(3)));

/* 5. Schreiben (wie tools/ba26-inhalt.mjs) */
await doc.transform(prune(), dedup(), unpartition(), reorder({ encoder: MeshoptEncoder, target: 'performance' }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
root.getAsset().copyright = 'Handschuhe: Poly Haven (polyhaven.com), CC0 · Jacke, Helm: SCHÄFER Konfigurator · Schuhe: Antigravity für SCHÄFER Konfigurator';
await io.write(ziel, doc);
console.log('geschrieben:', ziel, (fs.statSync(ziel).size / 1048576).toFixed(2), 'MB', szene.listChildren().map(n => n.getName()).join(', '));
