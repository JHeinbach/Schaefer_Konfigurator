/* Einzelteile aus GLB-Baugruppen.
   Inhalt: GLB lesen, ein Teil für die Bearbeitung exportieren, Geometrie in bestehende Knoten einsetzen.
   Die Namen, Drehpunkte, Extras und Materialrollen des Zielmodells gehören zum Vertrag mit aufbau.js. */
/* Aufgerufen von: server/teile.js (Teileverwaltung im Admin), nur bei Bedarf geladen (import()), weil gltf-transform groß ist.
   Einheiten: GLB-Koordinaten in Metern; Versatz in anpassen() in mm, Größe in Prozent. */
import { Document, Logger, NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { copyToDocument, prune, transformMesh, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { fail, HttpError } from './http.js';
import { glbLesen, MAX } from '../gemeinsam/paket.js';

// Nur Fehler von gltf-transform ausgeben. io liest/schreibt GLB mit allen Erweiterungen, Meshopt für komprimierte Geometrie.
const logger = new Logger(Logger.Verbosity.ERROR);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setLogger(logger)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
// Wirft 422 „Teil passt nicht“ mit Hinweis für den Admin
const unpassend = (text, hinweis = 'Lade das bisherige Teil herunter und verwende es als Vorlage.') =>
  fail(422, text, { code: 'teil_unpassend', hinweis });

/* GLB prüfen und als gltf-transform-Dokument laden. Prüft vorher grob, ob Größen und Anzahlen plausibel sind,
   damit eine präparierte Datei den Server nicht mit riesigen Puffern lahmlegt (Grenze: MAX.paket = 400 MB entpackt,
   höchstens MAX.paket/2 Zahlenwerte). Wirft 422 bei jedem Problem. */
export async function modellLesen(bytes) {
  try {
    glbLesen(bytes);
    const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    if (json.asset?.version !== '2.0' || !json.meshes?.length || !json.scenes?.length) unpassend('Das Modell enthält keine 3D-Geometrie.');
    if ([...json.images || [], ...json.buffers || []].some(x => x.uri)) unpassend('Bilder und Geometrie müssen in der GLB eingebettet sein.');
    if (json.extensionsUsed?.some(x => !ALL_EXTENSIONS.some(e => e.EXTENSION_NAME === x))) unpassend('Die GLB enthält eine Erweiterung, die beim Bearbeiten verloren gehen würde.');
    let gesamt = 0;
    for (const v of json.bufferViews || []) {
      if (!Number.isSafeInteger(v.byteLength) || v.byteLength < 1) unpassend('Ungültige Größe im Modell.');
      const ext = v.extensions?.EXT_meshopt_compression;
      if (ext && ext.count * ext.byteStride !== v.byteLength) unpassend('Die komprimierten Daten sind beschädigt.');
      gesamt += v.byteLength;
    }
    if (!Number.isSafeInteger(gesamt) || gesamt > MAX.paket) unpassend('Das entpackte Modell ist zu groß.');
    let werte = 0;
    for (const a of json.accessors || []) {
      if (!Number.isSafeInteger(a.count) || a.count < 1) unpassend('Ungültige Anzahl von Modellpunkten.');
      werte += a.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 })[a.type];
    }
    if (!Number.isSafeInteger(werte) || werte > MAX.paket / 2) unpassend('Das Modell enthält zu viele Datenpunkte.');
    await MeshoptDecoder.ready;
    const doc = await io.readBinary(bytes);
    doc.setLogger(logger);
    return doc;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    unpassend('Die GLB lässt sich nicht lesen. ' + e.message);
  }
}

// Standardszene des Dokuments, sonst die erste
const szene = doc => doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
// Knoten Nummer nr (Reihenfolge wie in der GLB, so nummeriert auch baumVon/glbLesen) oder 422
function knoten(doc, nr) {
  const node = doc.getRoot().listNodes()[nr];
  if (!node) unpassend('Dieses Teil fehlt im Modell.');
  return node;
}
// Alle Knoten mit Netz unter nr (null = ganze Szene); verformbare Netze (Skin, Morph-Ziele) werden abgelehnt
function netze(doc, nr) {
  const liste = [];
  (nr === null ? szene(doc) : knoten(doc, nr)).traverse(n => {
    if (!n.getMesh()) return;
    if (n.getSkin() || n.getMesh().listPrimitives().some(p => p.listTargets().length))
      unpassend('Verformbare Netze lassen sich nur im vollständigen Produktpaket ändern.');
    liste.push(n);
  });
  if (!liste.length) unpassend('Dieses Teil hat keine Geometrie.');
  return liste;
}
// Erweiterungen der Quelle im Ziel anmelden (ohne Meshopt; geschrieben wird unkomprimiert)
function erweiterungen(ziel, quelle) {
  for (const e of quelle.getRoot().listExtensionsUsed()) {
    if (e.extensionName === EXTMeshoptCompression.EXTENSION_NAME) continue;
    const ext = ziel.createExtension(e.constructor);
    if (e.isRequired()) ext.setRequired(true);
  }
}
// Ungenutzte Netze, Materialien, Texturen usw. entfernen und als eine GLB mit einem Puffer schreiben
async function schreiben(doc) {
  await MeshoptEncoder.ready;
  // Keine Knoten entfernen oder umnummerieren. Andere Varianten verweisen auf die Knoten der Ausgangsdatei.
  const propertyTypes = ['MESH','PRIMITIVE','PRIMITIVE_TARGET','MATERIAL','TEXTURE','ACCESSOR','BUFFER'].map(k => PropertyType[k]);
  await doc.transform(prune({ propertyTypes, keepAttributes: true, keepSolidTextures: true }), unpartition());
  return Buffer.from(await io.writeBinary(doc));
}

/** Einzelne Baugruppe in lokalen Koordinaten, ohne die übrigen Modelle und ohne Meshopt-Kompression. */
export async function einzeln(doc, nr) {
  netze(doc, nr);
  const teil = knoten(doc, nr), aus = new Document().setLogger(logger);
  erweiterungen(aus, doc);
  const kopie = copyToDocument(aus, doc, [teil]).get(teil);
  aus.createScene().addChild(kopie);
  return schreiben(aus);
}

// Die Lage bezieht sich auf den gewählten Teilbaum. Zusätzliche leere Gruppen ohne Transformation sind unschädlich.
// Liste aller Transformationsmatrizen von node bis stopp (Einheitsmatrizen ausgelassen), zum Vergleich von Drehpunkten
function lageVon(node, stopp) {
  const folge = [];
  for (let n = node; n && n !== stopp; n = n.getParentNode()) {
    const m = n.getMatrix();
    // i % 5 === 0 sind die Diagonalstellen einer 4×4-Matrix; Toleranz 1e-6
    if (m.some((x, i) => Math.abs(x - (i % 5 === 0 ? 1 : 0)) > 1e-6)) folge.push(...m);
  }
  return folge;
}

/* Prüft, ob ein Ersatznetz an die Stelle des alten passt: gleiche Transformation (Toleranz 1e-5), gleiche Materialrollen
   (bei mehreren), Dreiecksnetz, gültige Koordinaten und Indizes, Normalen, wenn das Original welche hat. Wirft 422. */
function zuordnen(ziel, quelle, stopp) {
  const alt = ziel.getMesh().listPrimitives(), neu = quelle.getMesh().listPrimitives();
  const rollen = new Set(alt.map(p => p.getMaterial()?.getName() || ''));
  const name = ziel.getName() || 'Bauteil';
  const matrix = lageVon(ziel, stopp), ersatz = lageVon(quelle, null);
  if (ersatz.length !== matrix.length || ersatz.some((x, i) => Math.abs(x - matrix[i]) > 1e-5))
    unpassend('Der Drehpunkt oder die Transformation von „' + name + '“ weicht ab.', 'Wende die Transformation in der 3D-Software auf das Netz an. Behalte den ursprünglichen Drehpunkt bei.');
  const namen = neu.map(p => p.getMaterial()?.getName() || '');
  if (rollen.size > 1 && (namen.some(n => !rollen.has(n)) || new Set(namen).size !== rollen.size))
    unpassend('Für „' + name + '“ werden die Materialien ' + [...rollen].join(', ') + ' benötigt.');
  for (const p of neu) {
    const pos = p.getAttribute('POSITION');
    if (!pos || pos.getCount() < 3 || p.getMode() !== 4 || (p.getIndices() || pos).getCount() % 3)
      unpassend('„' + name + '“ braucht ein Dreiecksnetz.');
    if (pos.getType() !== 'VEC3' || !pos.getArray()?.every(Number.isFinite) || p.listAttributes().some(a => a.getCount() !== pos.getCount()))
      unpassend('Das Netz „' + name + '“ enthält ungültige Koordinaten.');
    if (p.getIndices()?.getMax([])[0] >= pos.getCount()) unpassend('Ungültiger Dreiecksindex in „' + name + '“.');
    if (alt.some(a => a.getAttribute('NORMAL')) && !p.getAttribute('NORMAL')) unpassend('Die Flächennormalen für „' + name + '“ fehlen.');
  }
}

/** Vorhandene Knoten und ihre Hierarchie bleiben bestehen. Mehrere Netze nur nach eindeutigen Namen zuordnen. */
// Rückgabe: Paare [alter Knoten, neuer Knoten]. Ein einzelnes Netz passt immer zum einzigen Netz; mehrere nach Namen.
export function passung(doc, nr, quelle) {
  const alt = netze(doc, nr), neu = netze(quelle, null);
  if (quelle.getRoot().listAnimations().length) unpassend('Die Ersatzdatei enthält eigene Animationen.', 'Exportiere nur das statische Netz. Die vorhandenen Animationen bleiben am Produkt.');
  if (alt.length !== neu.length) unpassend('Die Auswahl enthält ' + alt.length + ' Netze, die Ersatzdatei ' + neu.length + '.');
  const nachName = new Map(neu.map(x => [x.getName(), x]));
  const paare = alt.map(n => {
    const k = neu.length === 1 ? neu[0] : n.getName() && nachName.get(n.getName());
    if (!k) unpassend('In der Ersatzdatei fehlt das Netz „' + n.getName() + '“.');
    return [n, k];
  });
  if (new Set(paare.map(([, k]) => k)).size !== neu.length) unpassend('Die Netznamen sind nicht eindeutig.');
  const stopp = nr === null ? null : knoten(doc, nr).getParentNode();
  for (const [ziel, von] of paare) zuordnen(ziel, von, stopp);
  return paare;
}

// Setzt die Netze der Quelle in doc ein; Name und Extras des alten Netzes bleiben (Vertrag mit aufbau.js). Rückgabe: neue GLB als Buffer.
export async function einsetzen(doc, nr, quelle) {
  const paare = passung(doc, nr, quelle);
  erweiterungen(doc, quelle);
  for (const [ziel, von] of paare) {
    const original = ziel.getMesh(), mesh = von.getMesh();
    const kopie = copyToDocument(doc, quelle, [mesh]).get(mesh);
    kopie.setName(original.getName()).setExtras(original.getExtras());
    const rollen = new Set(original.listPrimitives().map(p => p.getMaterial()?.getName() || ''));
    // Bei genau einer Rolle darf die Ersatzdatei auch ein anders benanntes Material haben.
    if (rollen.size === 1) for (const p of kopie.listPrimitives()) {
      if (p.getMaterial()) p.getMaterial().setName([...rollen][0]);
      else p.setMaterial(original.listPrimitives()[0].getMaterial());
    }
    ziel.setMesh(kopie);
  }
  return schreiben(doc);
}

/** Skalierung um den lokalen Ursprung und Versatz in mm als eigene, wieder wählbare Datei. */
// lage = [größe in % (1–1000), x, y, z in mm (je höchstens ±10 000)]. Nur ein einzelnes Netz mit Float-Koordinaten (5126 = FLOAT).
export async function anpassen(doc, lage) {
  const [k, x, y, z] = lage;
  if (lage.length !== 4 || !lage.every(Number.isFinite) || k < 1 || k > 1000 || lage.slice(1).some(v => Math.abs(v) > 10000))
    unpassend('Die Größe oder der Versatz liegt außerhalb des erlaubten Bereichs.');
  const teile = netze(doc, null);
  if (teile.length !== 1 || teile[0].getMesh().listPrimitives().some(p => p.getAttribute('POSITION').getComponentType() !== 5126))
    unpassend('Die Anpassung erfordert ein einzelnes Netz mit unquantisierten Koordinaten.');
  const s = k / 100;
  transformMesh(teile[0].getMesh(), [s,0,0,0, 0,s,0,0, 0,0,s,0, x/1000,y/1000,z/1000,1]);
  return schreiben(doc);
}
