import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
const namen = new Map();
for (const n of doc.getRoot().listNodes()) { const k = n.getName().replace(/[_:.]?\d+$/, ''); namen.set(k, (namen.get(k) || 0) + 1); }
console.log([...namen].map(([k, v]) => `${v}× ${k}`).join('\n'));
