import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateBytes } from 'gltf-validator';
import { evaluate } from '../shared/engine.js';
import { ast31HeightRange, ast31AssetUrl, AST31_WIDTHS } from '../shared/ast31-model.js';

const app = path.resolve(import.meta.dirname, '..');
const def = JSON.parse(fs.readFileSync(path.join(app, 'data/seed/products/01-ast31.json')));
test('AST31: UI limits match actual worktop heights and keep the article stable', () => {
  for (const [frame, top, plate] of [['elektrisch','multiplex','mp'],['elektrisch','melamin','d11'],['manuell','multiplex','mp']]) {
    const range = ast31HeightRange(frame, top), gestell = frame === 'elektrisch' ? 'ast31-el' : 'ast31';
    const low = evaluate(def, {gestell,platte:plate,arbeitshoehe:0});
    const high = evaluate(def, {gestell,platte:plate,arbeitshoehe:2000});
    assert.equal(Number(low.values.arbeitshoehe),range[0]); assert.equal(Number(high.values.arbeitshoehe),range[1]);
    assert.equal(low.numbers.endNumber, high.numbers.endNumber);
  }
});
for (const width of AST31_WIDTHS) test(`AST31 ${width}: web asset is valid, to scale, and separates fixed feet from lift`, async () => {
  const file = path.join(app,'public',ast31AssetUrl(width).split('?')[0]);
  const bytes = fs.readFileSync(file), len = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20,20+len));
  const report = await validateBytes(new Uint8Array(bytes), {externalResourceFunction: async uri => new Uint8Array(fs.readFileSync(path.resolve(path.dirname(file),uri)))});
  assert.equal(report.issues.numErrors,0,JSON.stringify(report.issues.messages));
  assert.equal(report.issues.numWarnings,0,JSON.stringify(report.issues.messages));
  const root = json.nodes.find(n=>n.name==='AST31_403892_ROOT');
  assert.equal(root.extras.table_width_mm,width);
  const liftIndex = json.nodes.findIndex(n=>n.name==='HUB_730_bis_1155_mm');
  const fixedIndex = json.nodes.findIndex(n=>n.name==='Standfuesse_und_Innenprofile');
  assert.ok(root.children.includes(liftIndex)); assert.ok(root.children.includes(fixedIndex));
  assert.ok(!json.nodes[liftIndex].children.includes(fixedIndex));
  const top = json.nodes.find(n=>n.name.startsWith('Arbeitsplatte_Buche_Multiplex_'));
  const primitives = json.meshes[top.mesh].primitives;
  const pos = primitives.map(p=>json.accessors[p.attributes.POSITION]);
  const min = axis=>Math.min(...pos.map(p=>p.min[axis]));const max=axis=>Math.max(...pos.map(p=>p.max[axis]));
  assert.ok(Math.abs((max(0)-min(0))*1000-width)<0.01);
  assert.ok(Math.abs((max(2)-min(2))*1000-800)<0.01);
  assert.ok(Math.abs((max(1)-min(1))*1000-30)<0.01);
  const low = json.nodes[liftIndex].translation[1] + top.translation[1]+max(1);
  assert.ok(Math.abs(low*1000-730)<0.01);assert.ok(Math.abs((low+.425)*1000-1155)<0.01);
  assert.ok(Math.abs((low-.005)*1000-725)<0.01);
  assert.equal(json.images.length,4);
  for(const image of json.images)assert.ok(image.uri.startsWith('textures/'));
});
