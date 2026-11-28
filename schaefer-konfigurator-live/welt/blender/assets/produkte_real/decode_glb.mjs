/**
 * Decodes meshopt-compressed GLB files (e.g. ba26-inhalt.glb) into raw uncompressed GLBs
 * that Blender 4.5 LTS can import directly without EXT_meshopt_compression errors.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LIVE_ROOT = path.resolve(__dirname, '../../../..');
const CACHE_DIR = path.join(__dirname, '_cache');

await MeshoptDecoder.ready;
await mkdir(CACHE_DIR, { recursive: true });

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
  });

const JOBS = [
  {
    src: path.join(LIVE_ROOT, 'public/assets/modelle/ba26-inhalt.glb'),
    dst: path.join(CACHE_DIR, 'ba26-inhalt-raw.glb'),
  },
  {
    src: path.join(LIVE_ROOT, 'public/assets/modelle/ba26-bausatz.glb'),
    dst: path.join(CACHE_DIR, 'ba26-bausatz-raw.glb'),
  },
];

for (const job of JOBS) {
  const doc = await io.read(job.src);
  // Remove EXT_meshopt_compression requirement so Blender reads standard buffers
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    if (ext.extensionName === 'EXT_meshopt_compression') {
      ext.dispose();
    }
  }
  await io.write(job.dst, doc);
  console.log(`Decoded: ${path.basename(job.src)} -> ${job.dst}`);
}
