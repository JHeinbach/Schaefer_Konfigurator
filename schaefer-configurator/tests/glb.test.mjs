/* =====================================================================
   Bauteile einzeln austauschen (gemeinsam/glb.js)
   Kern der Prüfung: Ein getauschtes Teil ändert nur sich selbst. Alle anderen Teile müssen danach Zahl für Zahl gleich sein.
   Gegengeprüft wird mit glTF-Transform, also nicht mit dem eigenen Leser.
   Inhalt: 1. Hin und zurück ohne Änderung  2. Neue Form: Name, Eigenschaften, Werkstoff, Nachbarn  3. Dateien aus Blender & Co.
           4. Größe und Lage  5. Abwehr kaputter Dateien
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from '../app/vendor/three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptEncoder } from '../app/vendor/meshoptimizer/meshopt_encoder.module.js';
import { oeffnen, packen, bauteile, teilAlsGlb, neueForm, anpassung, teilErsetzen, zuordnungVorschlag } from '../gemeinsam/glb.js';
import { glbLesen } from '../gemeinsam/paket.js';
import { ROOT } from './hilfen.mjs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const laden = p => oeffnen(new Uint8Array(fs.readFileSync(path.join(ROOT, p)))), mit = { dekoder: MeshoptDecoder, packer: MeshoptEncoder };
const DATEIEN = ['produkte/kl26/modelle/unterbau.glb', 'produkte/kl26/modelle/ablage.glb', 'beispiele/materialschrank/modelle/schrank.glb', 'beispiele/serverschrank/modelle/rechenzentrum.glb'];
const teil = (g, name) => bauteile(g).find(t => t.name === name);
/** Alle Knoten mit Lage, Eigenschaften, Werkstoffen und sämtlichen Zahlen – gelesen mit glTF-Transform */
async function abdruck(bytes) {
  const d = await io.readBinary(bytes), aus = new Map();
  d.getRoot().listNodes().forEach((n, i) => aus.set(`${i} ${n.getName()}`, { lage: n.getMatrix(), eigen: n.getExtras(), netz: (n.getMesh()?.listPrimitives() || []).map(p => ({ stoff: p.getMaterial()?.getName(), bild: p.getMaterial()?.getBaseColorTexture()?.getImage()?.length, idx: [...p.getIndices().getArray()], ...Object.fromEntries(p.listSemantics().map(s => [s, [...p.getAttribute(s).getArray()]])) })) }));
  return aus;
}
/** Quader in Metern als GLB, wie ihn ein Zeichenprogramm ausgibt @param {Array<{ name: string, min: number[], max: number[], stoff?: string }>} koerper */
async function quader(koerper, { normalen = true } = {}) {
  const d = new Document(), b = d.createBuffer(), szene = d.createScene();
  for (const { name, min, max, stoff } of koerper) {
    const pos = [], nor = [], idx = [];
    for (let a = 0; a < 3; a++) for (const s of [0, 1]) { const e = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = []; p[a] = s ? max[a] : min[a]; p[(a + 1) % 3] = u ? max[(a + 1) % 3] : min[(a + 1) % 3]; p[(a + 2) % 3] = v ? max[(a + 2) % 3] : min[(a + 2) % 3]; pos.push(...p); const n = [0, 0, 0]; n[a] = s ? 1 : -1; nor.push(...n); } idx.push(...(s ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(x => x + e)); }
    const p = d.createPrimitive().setAttribute('POSITION', d.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(b)).setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(b));
    if (normalen) p.setAttribute('NORMAL', d.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(b));
    if (stoff) p.setMaterial(d.createMaterial(stoff));
    szene.addChild(d.createNode(name).setMesh(d.createMesh(name).addPrimitive(p)));
  }
  return oeffnen(await new NodeIO().writeBinary(d));
}
const nah = (a, b, e = 1e-5) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= e);

test('Verzeichnis: jedes sichtbare Netz ist ein Bauteil, gleiche Netze erscheinen einmal', () => {
  assert.deepEqual(bauteile(laden(DATEIEN[2])).map(t => t.name), ['Korpus', 'Fachboden', 'Tuer_links', 'Tuer_rechts']);
  assert.ok(teil(laden(DATEIEN[1]), 'stapel-arbeit'), 'ein Rahmen um ein einziges Netz gibt den Namen');
  const raum = bauteile(laden(DATEIEN[3])); assert.equal(raum.length, 8); assert.equal(raum.find(t => t.name === 'rack-10').anzahl, 6);
});

test('Herunterladen und unverändert zurück: Form bleibt, alle übrigen Teile bleiben Zahl für Zahl gleich', async () => {
  for (const datei of DATEIEN) {
    const g = laden(datei), vorher = await abdruck(packen(g));
    for (const t of bauteile(g)) {
      const einzeln = await teilAlsGlb(g, t.nr, MeshoptDecoder), offen = glbLesen(einzeln); assert.deepEqual(offen.teile, [t.name]);
      assert.equal(oeffnen(einzeln).json.extensionsRequired?.includes('EXT_meshopt_compression') || false, false, 'Blender muss die Datei öffnen können');
      const q = oeffnen(einzeln), form = await neueForm(q, t.name, MeshoptDecoder), an = anpassung(t, form); assert.deepEqual([an.groesse, an.lage], ['datei', 'datei'], t.name);
      const neu = packen(await teilErsetzen(g, t.nr, q, form, { ...mit, anpassung: an })), nachher = await abdruck(neu); glbLesen(neu);
      assert.deepEqual([...nachher.keys()], [...vorher.keys()]);
      for (const [k, a] of vorher) {
        const b = nachher.get(k), selbst = g.json.nodes[Number(k.split(' ')[0])].mesh === t.nr; assert.deepEqual(b.lage, a.lage, k);
        if (!selbst) assert.deepEqual(b, a, `${datei}: ${t.name} getauscht, ${k} hat sich mitgeändert`);
        else assert.deepEqual(b.netz.map(x => x.stoff).sort(), [...new Set(a.netz.map(x => x.stoff))].sort(), `${k}: Werkstoffe`);
      }
      const wieder = bauteile(oeffnen(neu)).find(x => x.nr === t.nr); assert.ok(nah([...wieder.min, ...wieder.max], [...t.min, ...t.max], 1e-3), `${datei} ${t.name}: Außenmaße`); assert.equal(wieder.dreiecke, t.dreiecke);
    }
  }
});

test('Mehrmals tauschen bläht die Datei nicht auf', async () => {
  let g = laden(DATEIEN[1]); const t = teil(g, 'stapel-arbeit'); let gross = [];
  for (let i = 0; i < 3; i++) { const q = oeffnen(await teilAlsGlb(g, t.nr, MeshoptDecoder)); g = oeffnen(packen(await teilErsetzen(g, t.nr, q, await neueForm(q, t.name, MeshoptDecoder), mit))); gross.push(packen(g).length); }
  assert.ok(Math.abs(gross[2] - gross[0]) < 0.01 * gross[0], gross.join(', ')); assert.equal(g.json.images.length, laden(DATEIEN[1]).json.images.length);
});

test('Neue Form: Name, Eigenschaften und Farbname bleiben, Außenmaße in den Eigenschaften ziehen mit', async () => {
  const g = laden('produkte/kl26/modelle/tuer-s-lochung.glb'), t = teil(g, 'tuer-s-lochung-300');
  const q = await quader([{ name: t.name + '.001', min: [-0.256, -0.8, 0], max: [0, 0.8, 0.021], stoff: 'tuer.001' }, { name: 'Dach', min: [-5, 5, -5], max: [5, 6, 5], stoff: 'x' }]), form = await neueForm(q, t.name);
  assert.deepEqual(form.ausgelassen, ['Dach'], 'nur das gleichnamige Teil zählt – ein mitgeliefertes Dach bleibt draußen');
  const neu = teil(oeffnen(packen(await teilErsetzen(g, t.nr, q, form, mit))), t.name), { min, max, ...rest } = neu.eigenschaften, { min: _, max: __, ...alt } = t.eigenschaften;
  assert.deepEqual(rest, alt, 'Band, Schloss, Breite … bleiben'); assert.deepEqual(neu.werkstoffe, ['tuer']); assert.deepEqual([min, max], [[-0.256, -0.8, 0], [0, 0.8, 0.021]]);
});

test('Werkstoffe: ein einziger gilt für alles, unbekannte kommen auf Wunsch aus der neuen Datei', async () => {
  const g = laden(DATEIEN[2]), t = teil(g, 'Korpus'), q = await quader([{ name: 'a', min: [0, 0, 0], max: [1, 1, 1], stoff: 'Material' }]), form = await neueForm(q, t.name);
  assert.deepEqual([...zuordnungVorschlag(g, t.nr, form).values()], ['Lack_Korpus']);
  const eigen = oeffnen(packen(await teilErsetzen(g, t.nr, q, form, { ...mit, zuordnung: new Map([[0, null]]) }))); assert.deepEqual(teil(eigen, 'Korpus').werkstoffe, ['Material']); assert.deepEqual(teil(eigen, 'Fachboden').werkstoffe, ['Lack_Korpus']);
  const zwei = teil(g, 'Tuer_rechts'), f2 = await neueForm(q, zwei.name); assert.deepEqual([...zuordnungVorschlag(g, zwei.nr, f2).values()], [null], 'bei mehreren Werkstoffen wird nicht geraten');
});

test('Dateien ohne Normalen bekommen welche; ohne Verdichter bleibt die Datei lesbar', async () => {
  const g = laden(DATEIEN[2]), t = teil(g, 'Korpus'), q = await quader([{ name: 'a', min: [0, 0, 0], max: [1, 1, 1] }], { normalen: false });
  const a = await abdruck(packen(await teilErsetzen(g, t.nr, q, await neueForm(q, t.name)))), n = a.get('0 Korpus').netz[0].NORMAL; assert.equal(n.length, 36 * 3);
  for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < 1e-5);
});

test('Größe und Lage: Millimeter erkennen, fremde Maßstäbe einpassen, am Befestigungspunkt anlegen', () => {
  const fuss = { min: [0, -0.1, -0.08], max: [0.08, 0, 0] }, an = (neu, o) => anpassung(fuss, neu, o);
  assert.deepEqual(an({ min: [0, -100, -80], max: [80, 0, 0] }), { faktor: 0.001, versatz: [0, 0, 0], drehen: 0, kippen: 0, groesse: 'einheit', lage: 'datei' });
  const fremd = an({ min: [-0.5, 0, -0.5], max: [0.5, 1.6, 0.5] }); assert.equal(fremd.groesse, 'hoehe'); assert.ok(Math.abs(fremd.faktor - 0.0625) < 1e-9);
  assert.ok(nah(fremd.versatz, [0.03125, -0.1, -0.03125], 1e-9), 'Oberkante und Ecke sitzen wieder am Nullpunkt: ' + fremd.versatz);
  assert.equal(an({ min: [0, -0.08, -0.08], max: [0.08, 0, 0] }).lage, 'datei', 'ein absichtlich kürzerer Fuß bleibt, wie er ist');
  assert.ok(nah(an({ min: [0, 0, 0], max: [0.08, 0.08, 0.1] }, { kippen: 1, lage: 'alt' }).versatz, [0, 0, -0.08], 1e-9), 'liegend geliefert, aufgerichtet');
});

test('Abwehr: falsche und unvollständige Dateien werden erklärt', async () => {
  assert.throws(() => oeffnen(new TextEncoder().encode('ISO-10303-21; eine STEP-Datei')), /keine GLB-Datei/);
  const b = fs.readFileSync(path.join(ROOT, DATEIEN[2])); assert.throws(() => oeffnen(new Uint8Array(b.subarray(0, b.length - 50))), /unvollständig/);
  const g = laden(DATEIEN[2]); await assert.rejects(teilErsetzen(g, 99, g, /** @type {any} */ ({ stuecke: [] })), /gibt es in der Datei nicht/);
});
