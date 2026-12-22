/* Inhalt: Einzelteil-Export, Austausch, mehrere Varianten, Versionsschutz, echte KL26-Montage und Türanimation.
   Eigene Testdatenbank im Speicher. Keine Verbindung zu einem produktiven Speicher. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { DATEN, ROOT } from './hilfen.mjs';

const { vorbereiten } = await import('../server/start.js');
const { dbSchliessen } = await import('../server/db.js');
const { ablegen, inhalt } = await import('../server/ablage.js');
const { dateienVon, produktFuer, dateiAendern, veroeffentlichen } = await import('../server/produkte.js');
const { speichern, einzeldatei, verzeichnis } = await import('../server/teile.js');
const { anpassen, modellLesen, einzeln, einsetzen } = await import('../server/modell.js');
const { evaluate } = await import('../gemeinsam/engine.js');
const pfad = 'modelle/bausatz.glb', wer = 'test@example.org';
const original = fs.readFileSync(ROOT + '/beispiele/kl26/' + pfad);
// JSON-Teil einer GLB
const json = b => JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
// Knotennummer eines benannten Teils im Bausatz
const teil = (v, name) => v.dateien.find(f => f.pfad === pfad).baum.find(t => t.name === name).nr;
// Einzelteil (Knoten nr) einer Version als Bytes
const lesen = async (version, nr) => (await einzeldatei('kl26', version, pfad, nr)).bytes;
// Grundangaben einer Änderung an der Variante des Fachbodens
const basis = v => ({ version: v.version, stand: v.stand, pfad, nr: teil(v, 'fachboden') });
// Änderung an Varianten speichern
const sichern = (v, daten) => speichern('kl26', { ...basis(v), ...daten }, wer);
// Ganze Bausatz-Datei einer Version
const paket = async v => inhalt(await einzeldatei('kl26', v.version, pfad, null));
// Verzeichnis der Teile von kl26
const daten = async () => verzeichnis('kl26');

test.before(async () => vorbereiten());
test.after(async () => { await dbSchliessen(); fs.rmSync(DATEN, { recursive: true, force: true }); });

test('Einzel-GLB enthält nur den Fachboden und seine eigenen Materialien', async () => {
  const v = await daten(), nr = teil(v, 'fachboden'), b = await lesen(v.version, nr);
  // Der flache KL26-Bausatz enthält auch reine Bezugspunkte für die Türen.
  const netze = json(original).nodes.flatMap((n, nr) => n.mesh === undefined ? [] : [[nr, n.name]]);
  assert.deepEqual(v.dateien.find(x => x.pfad === pfad).baum.map(t => [t.nr, t.name]), netze);
  assert.deepEqual(json(b).nodes.map(n => n.name), ['fachboden']);
  assert.deepEqual(json(b).nodes[0].extras, json(original).nodes[nr].extras);
  assert.equal(json(b).meshes.length, 1);
  assert.ok(b.length < original.length / 5);
  assert.ok(!json(b).extensionsRequired?.includes('EXT_meshopt_compression'));
  await assert.rejects(lesen(v.version, 5000), { code: 'teil_ungueltig' });
});

test('Zwei GLBs am selben Teil speichern, wechseln und das Original zurückholen', async () => {
  const v = await daten(), nr = teil(v, 'fachboden');
  const vorher = await produktFuer('kl26'), b = await lesen(v.version, nr);
  const neu = [];
  for (const mm of [4, 9]) {
    const doc = await modellLesen(b);
    doc.getRoot().listNodes()[0].setName('Mein Import').setExtras({});
    doc.getRoot().listMaterials()[0].setName('Anderer Name');
    const sha = await ablegen(await anpassen(doc, [100, 0, mm, 0]), '.glb');
    neu.push({ sha, name: mm + ' mm.glb' });
  }
  const r = await sichern(v, { neu, aktiv: neu[1].sha });
  assert.equal(r.live, false);
  assert.equal((await produktFuer('kl26')).version, v.version);
  const n = await daten(), nachher = await produktFuer('kl26', true);
  assert.equal(n.varianten[0].liste.length, 3);
  assert.equal(n.varianten[0].aktiv, neu[1].sha);
  assert.deepEqual(n.dateien.filter(x => x.pfad !== pfad), v.dateien.filter(x => x.pfad !== pfad));
  assert.deepEqual(evaluate(vorher, vorher.start), evaluate(nachher, vorher.start));
  const aus = await paket(n);
  assert.deepEqual(json(aus).scenes, json(original).scenes);
  assert.deepEqual(json(aus).nodes.map(x => [x.name, x.extras]), json(original).nodes.map(x => [x.name, x.extras]));
  const stand = async bytes => (await modellLesen(bytes)).getRoot().listNodes().map(node =>
    node.getMesh()?.listPrimitives().map(p => [p.getMaterial()?.getName(), p.getAttribute('POSITION').getArray()]));
  const a = await stand(original), z = await stand(aus);
  assert.equal(z[nr][0][0], a[nr][0][0]);
  assert.ok(Math.abs(z[nr][0][1][1] - a[nr][0][1][1] - .009) < 1e-6);
  assert.deepEqual(z.filter((_, i) => i !== nr), a.filter((_, i) => i !== nr));
  await assert.rejects(sichern(v, { aktiv: '' }), { code: 'stand_veraltet' });
  await assert.rejects(sichern(n, { aktiv: 'x'.repeat(64) }), { code: 'teil_ungueltig' });
  await assert.rejects(einzeldatei('kl26', n.version, pfad, nr + 1, neu[0].sha), { code: 'teil_ungueltig' });
  await sichern(n, { aktiv: neu[0].sha });
  const a2 = await daten();
  assert.equal(a2.varianten[0].aktiv, neu[0].sha);
  assert.ok(Math.abs((await stand(await paket(a2)))[nr][0][1][1] - a[nr][0][1][1] - .004) < 1e-6);
  await sichern(a2, { aktiv: n.varianten[0].liste[0].sha, entfernen: [neu[1].sha] });
  const a3 = await daten();
  assert.deepEqual(await stand(await paket(a3)), a);
  assert.equal(a3.varianten[0].liste.length, 2);
  assert.equal((await dateienVon('kl26', n.version)).varianten[0].liste.length, 3);
  assert.deepEqual(await paket(v), original);
});

test('Defekte und nicht passende Dateien erzeugen keine neue Version', async () => {
  const v = await daten();
  for (const bytes of [Buffer.from('kein Modell'), original]) {
    const sha = await ablegen(bytes, '.glb');
    await assert.rejects(sichern(v, { aktiv: sha, neu: [{ sha, name: 'Falsch' }] }), { code: 'teil_unpassend' });
  }
  await assert.rejects(sichern(v, { aktiv: '', lage: [0, 0, 0, 0] }), { code: 'teil_unpassend' });
  await assert.rejects(sichern(v, { pfad: 'aufbau.js', nr: null, aktiv: '' }), { code: 'teil_ungueltig' });
  assert.equal((await daten()).version, v.version);
});

test('Bilder, Quelltext und 3D-Varianten bleiben voneinander unabhängig', async () => {
  const v = await daten();
  const bilder = v.dateien.filter(f => f.pfad.startsWith('bilder/') && f.pfad.endsWith('.webp'));
  const [ziel, quelle] = bilder;
  const datenBild = { pfad: ziel.pfad, nr: null, aktiv: quelle.sha, neu: [{ sha: quelle.sha, name: 'Beispiel' }] };
  const kaputt = await ablegen(Buffer.from('kein Bild'), '.webp');
  await assert.rejects(sichern(v, { ...datenBild, neu: [{ sha: kaputt }], aktiv: kaputt }), { code: 'bild_format' });
  await sichern(v, datenBild);
  const n = await daten();
  assert.equal(n.dateien.find(x => x.pfad === ziel.pfad).sha, quelle.sha);
  assert.deepEqual(n.varianten.filter(g => g.pfad !== ziel.pfad), v.varianten);
  const text = fs.readFileSync(ROOT + '/beispiele/kl26/aufbau.js', 'utf8') + '\n// Test';
  await dateiAendern('kl26', 'aufbau.js', text, { wer, basisVersion: n.version, basisStand: n.stand });
  assert.deepEqual((await daten()).varianten, n.varianten);
  await assert.rejects(dateiAendern('kl26', 'aufbau.js', text, { wer, basisVersion: n.version, basisStand: n.stand }), { code: 'stand_veraltet' });
});

test('Verschachtelter Export übernimmt die Bilder und alle Unterteile der Baugruppe', async () => {
  const bytes = fs.readFileSync(ROOT + '/beispiele/kl26/modelle/ablage.glb');
  const doc = await modellLesen(bytes), nr = json(bytes).nodes.findIndex(n => n.name === 'stapel-arbeit');
  const b = await einzeln(doc, nr);
  assert.equal(json(b).nodes.length, 2);
  assert.ok(json(b).images.length);
  const neu = await einsetzen(doc, nr, await modellLesen(b));
  assert.deepEqual(json(neu).nodes.map(n => n.name), json(bytes).nodes.map(n => n.name));
  await modellLesen(neu);
});

test('Austausch der Baugruppe und eines Unterteils behält die gespeicherten Alternativen', async () => {
  const v = await daten(), pfad = 'modelle/ablage.glb';
  const datei = v.dateien.find(f => f.pfad === pfad);
  const gruppe = datei.baum.find(x => x.name === 'stapel-arbeit');
  const kind = datei.baum.find(x => x.eltern === gruppe.nr);
  await sichern(v, { pfad, nr: gruppe.nr, aktiv: '', lage: [102, 0, 0, 0] });
  const a = await daten();
  await sichern(a, { pfad, nr: kind.nr, aktiv: '', lage: [100, 0, 1, 0] });
  const b = await daten();
  const slot = (stand, n) => stand.varianten.find(g => g.pfad === pfad && g.nr === n.nr);
  assert.deepEqual(slot(b, gruppe).liste, slot(a, gruppe).liste);
  assert.equal(slot(b, gruppe).aktiv, '');
  assert.ok(slot(b, kind).aktiv);
  await sichern(b, { pfad, nr: gruppe.nr, aktiv: slot(a, gruppe).aktiv });
  const c = await daten();
  assert.equal(slot(c, kind).aktiv, '');
  assert.equal(slot(c, gruppe).aktiv, slot(a, gruppe).aktiv);
});

test('Geänderter Bausatz läuft mit dem realen Produktaufbau, zwei Breiten und beweglichen Türen', async t => {
  const v = await daten();
  const r = await sichern(v, { aktiv: v.varianten.find(x => x.pfad === pfad && x.nr === teil(v, 'fachboden'))?.aktiv || '', lage: [100, 0, 2, 0] });
  const neu = await paket(await daten());
  const app = new URL('../app/', import.meta.url);
  const hooks = registerHooks({ resolve(name, context, next) {
    if (name === 'three') return next(new URL('vendor/three/build/three.module.js', app).href, context);
    if (name.startsWith('three/addons/')) return next(new URL(name.replace('three/addons/', 'vendor/three/examples/jsm/'), app).href, context);
    if (name === 'konfigurator/farben') return next(new URL('../gemeinsam/farben.js', app).href, context);
    if (name === 'konfigurator/kit') return next(new URL('buehne/kit.js', app).href, context);
    if (name.startsWith('/gemeinsam/')) return next(new URL('..' + name, app).href, context);
    return next(name, context);
  } });
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { bausatzLaden, aufbauen, auswahlAus } = await import('../beispiele/kl26/bausatz.js');
  const vorher = GLTFLoader.prototype.loadAsync;
  t.after(() => { GLTFLoader.prototype.loadAsync = vorher; hooks.deregister(); });
  GLTFLoader.prototype.loadAsync = function (url) {
    const b = url.endsWith('/' + pfad) ? neu : fs.readFileSync(new URL(url));
    return this.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  };
  const bausatz = await bausatzLaden();
  for (const breite of ['300', '400']) {
    const root = aufbauen(bausatz, auswahlAus({ abteilbreite: breite, 'anzahl-abteile': '2' }));
    assert.equal(root.userData.dims.w, 2 * Number(breite));
    assert.ok(root.getObjectByName('fachboden'));
    const tuer = Object.values(root.userData.anims).find(x => x.door);
    assert.ok(tuer);
    const pivot = root.getObjectByName(tuer.label), rotation = pivot.rotation.y;
    tuer.set(1); assert.notEqual(pivot.rotation.y, rotation);
    tuer.set(0); assert.equal(pivot.rotation.y, rotation);
  }
  await veroeffentlichen('kl26', r.version, wer);
  assert.equal((await produktFuer('kl26')).version, r.version);
  await veroeffentlichen('kl26', 1, wer);
  assert.equal((await produktFuer('kl26')).version, 1);
});
