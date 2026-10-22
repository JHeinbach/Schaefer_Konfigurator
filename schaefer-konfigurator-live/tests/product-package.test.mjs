/* =====================================================================
   Produktpakete – vollständige Übergabe und parametrisierte GLB-Bauteile
   Inhalt
     1. Manifest/Dateien/Prüfsummen gegen echte GLB-Inhalte prüfen
     2. Fehlende, manipulierte und außerhalb liegende Dateien ablehnen
     3. Zahlenbereiche ohne Codeausführung; lokale Maße und Scharnierbewegung
     4. Regelwidrige Prüffälle, falsche Modellnamen und Fremd-URLs erkennen
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../public/vendor/three/build/three.module.js';
import { expressionRange, integerExpression } from '../shared/model-expressions.js';
import { packageIssues, packageCaseIssues, linkPackage } from '../shared/product-package.js';
import { normalizeImport, analyzeImport } from '../shared/ai-import.js';
import { inspectPackageFiles } from '../server/lib/product-package-files.js';
import { transformGlbNodes } from '../public/assets/js/builders/model-transforms.js';
import { attachJoint } from '../public/assets/js/builders/model-bindings.js';
import { inspectGlb } from '../server/lib/glb-inspect.js';
const manifestPath = fileURLToPath(new URL('../data/ki-import/produktpaket/produkt.json', import.meta.url));
const pack = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
const clone = () => structuredClone(pack);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, `${a} != ${b}`);

test('Vollständiges herstellerneutrales Demopaket besteht echte Datei-, GLB-, Regel- und Zuordnungsprüfung', async () => {
  assert.deepEqual(packageIssues(pack, ['modelle/schrank.glb']), []);
  assert.deepEqual(await inspectPackageFiles(pack, manifestPath), []);
  const def = normalizeImport(pack).definition;
  assert.equal(analyzeImport(def).ok, true);
  assert.deepEqual(packageCaseIssues(pack, def), []);
  assert.equal(def.importChecks.cases.length, 5);
  const linked = linkPackage(pack, new Map([['modelle/schrank.glb', {id:'abcdefgh',url:'/media/abcdefgh/web',urlUltra:'/media/abcdefgh/ultra'}]]));
  assert.equal(linked.model.assetId,'abcdefgh'); assert.equal(linked.model.file,undefined);
  assert.equal(pack.produkt.model.file,'modelle/schrank.glb');
});

test('KI-Produktpaket kann Baugruppe, Scharnierbezug und verankerten Button ohne GLB-Änderung importieren', async () => {
  const p = clone(), meta = inspectGlb(await fs.readFile(path.join(path.dirname(manifestPath), 'modelle/schrank.glb')));
  const ref = meta.nodes.find(n => n.name === 'Scharnier').ref;
  p.produkt.model.assemblies = [{ id: 'tuerbaugruppe', label: 'Tür mit Griff', refs: [ref], originRef: ref }];
  delete p.produkt.model.movements[0].name; p.produkt.model.movements[0].assembly = 'tuerbaugruppe';
  p.produkt.model.buttons = [{ id: 'oeffnen', label: 'Tür', assembly: 'tuerbaugruppe', animation: p.produkt.model.movements[0].id }];
  assert.deepEqual(await inspectPackageFiles(p, manifestPath), []);
  const def = normalizeImport(p).definition; assert.equal(analyzeImport(def).ok, true);
  assert.deepEqual(def.model.assemblies, p.produkt.model.assemblies); assert.deepEqual(def.model.buttons, p.produkt.model.buttons);
  p.produkt.model.buttons[0].animation = 'gibt-es-nicht'; assert.ok((await inspectPackageFiles(p, manifestPath)).some(i => /Animation fehlt/.test(i.message)));
});

test('Paketpfade, fehlende Abhängigkeiten, neue Versionen und fremde Modell-URLs werden abgelehnt', () => {
  assert.ok(packageIssues(pack, []).some(i=>i.message.includes('nicht mitgeliefert')));
  for (const ref of ['../ausserhalb.glb','/tmp/datei.glb','file:///tmp/x.glb','a/../x.glb','a\\x.glb','a/%2e.glb']) {
    const p=clone(); p.dateien[0].pfad=ref; p.produkt.model.file=ref;
    assert.ok(packageIssues(p).some(i=>/Pfad|pfad|Dateibezug/.test(i.message)),ref);
  }
  const imageOnly=clone(); imageOnly.produkt.model={type:'images'}; imageOnly.dateien=[]; assert.ok(packageIssues(imageOnly).some(i=>/3D-Darstellung/.test(i.message)));
  const p=clone(); p.produkt.model.url='https://fremd.example/model.glb'; p.version=99;
  assert.ok(packageIssues(p).length>=2);
  p.produkt.model.url=undefined; p.version=1; p.blocker=['Scharnier unbekannt']; assert.ok(packageIssues(p).length);
});

test('Offline-Prüfung bemerkt manipulierte Dateibytes und Symlinks außerhalb des Pakets', async () => {
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'ki-paket-'));
  try {
    const p=clone(); p.produkt.model.file='schrank.glb'; p.dateien[0].pfad='schrank.glb';
    await fs.writeFile(path.join(tmp,'schrank.glb'),'keine Geometrie');
    assert.match((await inspectPackageFiles(p,path.join(tmp,'produkt.json'))).map(i=>i.message).join('\n'),/SHA-256/);
    await fs.unlink(path.join(tmp,'schrank.glb'));
    await fs.symlink(path.join(path.dirname(manifestPath),'modelle/schrank.glb'),path.join(tmp,'schrank.glb'));
    assert.match((await inspectPackageFiles(p,path.join(tmp,'produkt.json'))).map(i=>i.message).join('\n'),/außerhalb/);
  } finally { await fs.rm(tmp,{recursive:true,force:true}); }
});

test('Arithmetik prüft alle Merkmalswerte, negative Skalierung, Code und mögliche Nulldivision', () => {
  assert.deepEqual(expressionRange('({breite.mm}-40)/760',pack.produkt),[1,1160/760]);
  assert.equal(integerExpression('{n}/2',{characteristics:[{id:'n',type:'quantity',min:0,max:6,step:1}]}),false);
  assert.equal(integerExpression('{n}/2',{characteristics:[{id:'n',type:'quantity',min:0,max:6,step:2}]}),true);
  for (const expression of ['process.exit()','Math.random()','1/0','1/({breite.mm}-1000)','{nichtvorhanden}','{farbe.hex}']) assert.throws(()=>expressionRange(expression,pack.produkt),undefined,expression);
  const p=clone(); p.produkt.model.transforms[0].scale=['{breite.mm}-1000',1,1];
  assert.equal(analyzeImport(normalizeImport(p).definition).ok,false);
});

test('Breitenänderung verschiebt Bauteile in mm, hält Wandstärke und Griffgröße; Tür dreht um neues Scharnier', () => {
  for (const scale of [1,.001]) {
    const scene=new THREE.Group(); scene.scale.setScalar(scale);
    const side=new THREE.Mesh(new THREE.BoxGeometry(.02/scale,1.8/scale,.5/scale),new THREE.MeshBasicMaterial()); side.name='Seite'; side.position.set(.39/scale,.9/scale,0); scene.add(side);
    const hinge=new THREE.Group(); hinge.name='Scharnier'; hinge.position.set(-.378/scale,.9/scale,.24/scale); scene.add(hinge);
    const handle=new THREE.Mesh(new THREE.BoxGeometry(.012/scale,.12/scale,.04/scale),new THREE.MeshBasicMaterial()); handle.name='Griff'; handle.position.set(.718/scale,0,.03/scale); hinge.add(handle);
    transformGlbNodes(THREE,scene,[{name:'Seite',position:[200,0,0]},{name:'Griff',position:[400,0,0]},{name:'Scharnier',position:[-200,0,0]}],v=>v);
    const sideSize=new THREE.Box3().setFromObject(side).getSize(new THREE.Vector3()); near(sideSize.x,.02);
    near(side.getWorldPosition(new THREE.Vector3()).x,.59);
    near(handle.getWorldPosition(new THREE.Vector3()).x,.54);
    near(new THREE.Box3().setFromObject(handle).getSize(new THREE.Vector3()).x,.012);
    const pivot=hinge.getWorldPosition(new THREE.Vector3());
    const joint=attachJoint(hinge,{id:'offen',type:'rotate',axis:'y',from:0,to:-90,pivot:[0,0,0]},THREE,1/scale);
    joint.set(1); scene.updateMatrixWorld(true);
    near(hinge.getWorldPosition(new THREE.Vector3()).distanceTo(pivot),0);
    assert.ok(handle.getWorldPosition(new THREE.Vector3()).z>1.3);
    joint.set(0); near(handle.getWorldPosition(new THREE.Vector3()).x,.54);
  }
});

test('Unzulässige Testkonfigurationen und falsche Bauteilnamen dürfen kein fertiges Paket ergeben', async () => {
  const p=clone(); p.prueffaelle[0].values.breite='999';
  assert.ok(packageCaseIssues(p,normalizeImport(p).definition).length);
  p.produkt.model.transforms[0].name='gibt-es-nicht';
  assert.ok((await inspectPackageFiles(p,manifestPath)).some(i=>/gibt-es-nicht/.test(i.message)));
});
