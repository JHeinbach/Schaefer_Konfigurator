/* =====================================================================
   SCHÄFER Konfigurator Live – 3D-Zubehör für den Kleiderspind KL26 (Türmuster, schwarze Unterbauten, Räume)
   ---------------------------------------------------------------------
   Rahmen um die Blender-Skripte tools/ba26-tuermuster.py, tools/ba26-unterbau.py und tools/ba26-raeume.py:
     • entpacken: Bausatz und Beispielbestückung (meshopt) für Blender lesbar schreiben – Türen und Unterbauten werden aus dem
                  Bausatz abgeleitet, die Garderobe der Umkleide trägt die Jacken der Beispielbestückung
     • packen:    Rohdateien aus Blender verlustfrei verdichten (meshopt wie der Bausatz, Texturen als WebP) und prüfen
   Ergebnis (nur Dateien, eingebunden wird später in betriebseinrichtung/seite/js/bausatz.js bzw. room-scenes.js):
     public/assets/modelle/ba26-tuer-<muster>.glb  je Muster (s-lochung, kiemen, lochung) vier Türen: 300/400 × durchgehend/halb
     public/assets/modelle/ba26-tuer-<muster>-ohne.glb  je Muster 300 mm durchgehend/halb ohne Schloss und Schlossloch
                  (linke Tür der Doppel-Abteile, lädt nur dort)
     public/assets/modelle/ba26-unterbau.glb       fuss, sitzbank, sockel – schwarz (Werkstoff „unterbau“, RAL 9005)
     public/assets/modelle/ba26-ablage.glb         Beispielbestückung der Fachböden (tools/ba26-ablage.py): Kleidungsstapel, Handtücher, Brotdose, Thermoskanne
     public/assets/modelle/raeume/ba26-raum-*.glb  umkleide, werkstatt, buero, beton
   Inhalt
     1. Aufruf  2. Entpacken  3. Packen und prüfen
   Aufruf (alles nacheinander, Ordner frei wählbar):
     node tools/ba26-zubehoer.mjs entpacken /tmp/ba26
     Blender -b --python tools/ba26-tuermuster.py -- /tmp/ba26/bausatz-roh.glb /tmp/ba26/tuermuster-roh.glb
     Blender -b --python tools/ba26-unterbau.py -- /tmp/ba26/bausatz-roh.glb /tmp/ba26/unterbau-roh.glb
     Blender -b --python tools/ba26-raeume.py -- /tmp/ba26
     Blender -b --python tools/ba26-ablage.py -- /tmp/ba26/ablage-roh.glb
     node tools/ba26-zubehoer.mjs packen /tmp/ba26
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, reorder, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

/* ---------- 1. Aufruf ---------- */
const [befehl, ordner] = process.argv.slice(2);
if (!['entpacken', 'packen'].includes(befehl) || !ordner) {
  console.error('Aufruf: node tools/ba26-zubehoer.mjs entpacken|packen <arbeitsordner>');
  process.exit(1);
}
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const MODELLE = 'public/assets/modelle';

/* ---------- 2. Entpacken ---------- */
if (befehl === 'entpacken') {
  fs.mkdirSync(ordner, { recursive: true });
  // Bausatz (Türen, Unterbauten) und Beispielbestückung (Jacken für die Garderobe der Umkleide)
  for (const [datei, roh] of [['ba26-bausatz.glb', 'bausatz-roh.glb'], ['ba26-inhalt.glb', 'inhalt-roh.glb']]) {
    const doc = await io.read(path.join(MODELLE, datei));
    for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
    const ziel = path.join(ordner, roh);
    await io.write(ziel, doc);
    console.log('entpackt:', ziel);
  }
}

/* ---------- 3. Packen und prüfen ---------- */
if (befehl === 'packen') {
  // Türen je Muster in eine eigene Datei: die Seite lädt nur das gewählte Muster
  const MUSTER = ['s-lochung', 'kiemen', 'lochung'];
  const auftraege = [
    ...MUSTER.map(m => ['tuermuster-roh.glb', path.join(MODELLE, `ba26-tuer-${m}.glb`), new RegExp(`^tuer-${m}-(?!.*-ohne$)`)]),
    ...MUSTER.map(m => ['tuermuster-roh.glb', path.join(MODELLE, `ba26-tuer-${m}-ohne.glb`), new RegExp(`^tuer-${m}-.*-ohne$`)]),
    ['unterbau-roh.glb', path.join(MODELLE, 'ba26-unterbau.glb')],
    ['ablage-roh.glb', path.join(MODELLE, 'ba26-ablage.glb')],
    ...['umkleide', 'werkstatt', 'buero', 'beton'].map(r => [`raum-${r}-roh.glb`, path.join(MODELLE, 'raeume', `ba26-raum-${r}.glb`)]),
  ];
  for (const [quelle, ziel, nur] of auftraege) {
    const q = path.join(ordner, quelle);
    if (!fs.existsSync(q)) { console.warn('fehlt, übersprungen:', q); continue; }
    const doc = await io.read(q);
    if (nur) for (const n of doc.getRoot().listNodes()) if (!nur.test(n.getName())) n.dispose();
    const knoten = doc.getRoot().listNodes();
    // Prüfen: Namen eindeutig, Türen und Unterbauten tragen die Angaben für den Aufbau
    const namen = new Set();
    for (const n of knoten) {
      if (namen.has(n.getName())) throw new Error(`${quelle}: Name doppelt: ${n.getName()}`);
      namen.add(n.getName());
      if (/^tuermuster/.test(quelle) && /^tuer-/.test(n.getName())) for (const k of ['breite', 'hoehe', 'mitteX', 'unterkante', 'z', 'band', 'schloss', 'muster'])
        if (!(k in n.getExtras())) throw new Error(`${quelle}: ${n.getName()} ohne extras.${k}`);
    }
    // Räume: große Flächen (Boden, Wände, Decke) 1024 px, Möbel und Deko 512 px – sonst würden die Dateien zu groß
    const raum = /^raum-/.test(quelle), gross = /^(concrete|plastered|white_plaster|laminate|herringbone|garage|painted_brick|aussen|logo)/;   // logo: SCHÄFER-Logo bleibt scharf
    await doc.transform(prune(), dedup({ keepUniqueNames: true }), weld(), reorder({ encoder: MeshoptEncoder, target: 'performance' }),
      ...(raum ? [textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80, resize: [1024, 1024], pattern: gross }),
        textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 78, resize: [512, 512], pattern: new RegExp(`^(?!${gross.source.slice(1)}).+`) })]   // .+: die leere URI eingebetteter Bilder darf nicht treffen (sonst wird alles 512 px)
        : [textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, ...(/^ablage/.test(quelle) ? { resize: [512, 512] } : {}) })]));   // Ablage: kleine Stapel, 512 px genügen
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    fs.mkdirSync(path.dirname(ziel), { recursive: true });
    await io.write(ziel, doc);
    const ecken = doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + p.getAttribute('POSITION').getCount(), 0);
    console.log(`${ziel.padEnd(52)} ${(fs.statSync(ziel).size / 1048576).toFixed(2).padStart(6)} MB  ${String(ecken).padStart(7)} Ecken  ${doc.getRoot().listTextures().length} Texturen`);
  }
}
