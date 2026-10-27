import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectGlb } from '../server/lib/glb-inspect.js';
function glb(json) {
  const text = Buffer.from(JSON.stringify(json)); const padded = Buffer.alloc(Math.ceil(text.length / 4) * 4, 32); text.copy(padded);
  const b = Buffer.alloc(20 + padded.length); b.writeUInt32LE(0x46546c67); b.writeUInt32LE(2, 4); b.writeUInt32LE(b.length, 8); b.writeUInt32LE(padded.length, 12); b.writeUInt32LE(0x4e4f534a, 16); padded.copy(b, 20); return b;
}
const model = () => ({ asset: { version: '2.0' }, nodes: [{ name: 'Tuer' }], scenes: [{ nodes: [0] }], materials: [{ name: 'Korpus' }], animations: [{ name: 'Oeffnen', channels: [] }] });
test('GLB discovers named parts, materials and functions', () => {
  const r = inspectGlb(glb(model())); assert.equal(r.nodes[0].name, 'Tuer'); assert.equal(r.materials[0].name, 'Korpus'); assert.equal(r.animations[0].name, 'Oeffnen');
});
test('Invalid containers, missing geometry and external references rejected', () => {
  assert.throws(() => inspectGlb(Buffer.from('bad')));
  const m = model(); m.images = [{ uri: 'https://example.com/tracker.png' }]; assert.throws(() => inspectGlb(glb(m)), /externe/);
  delete m.images; m.buffers = [{ byteLength: 8 }]; assert.throws(() => inspectGlb(glb(m)), /fehlt/);
});
test('Duplicate names warn; unsupported required compression rejected', () => {
  const m = model(); m.nodes.push({ name: 'Tuer' }); assert.equal(inspectGlb(glb(m)).warnings.length, 1);
  m.extensionsRequired = ['KHR_draco_mesh_compression']; assert.throws(() => inspectGlb(glb(m)), /Erweiterungen/);
});
