/* SCHÄFER Produktwelt – Test der Medien-Pipeline
   Inhalt
   1. Kleine Renderbilder mit FFmpeg erstellen
   2. Größen, Manifest, Bildfolge und Übergangsbilder vergleichen
   3. Zwischenspeicher, Auswahl und Fehler beim Prüfen testen
*/
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { medienErstellen } from '../welt/werkzeuge/medien.mjs';

const ausfuehren = promisify(execFile);
const werkzeug = path.resolve(import.meta.dirname, '../welt/werkzeuge/medien.mjs');

async function ffmpegSuchen() {
  for (const befehl of ['ffmpeg', '/opt/homebrew/bin/ffmpeg']) {
    try {
      await ausfuehren(befehl, ['-version']);
      return befehl;
    } catch (fehler) {
      if (fehler.code !== 'ENOENT') throw fehler;
    }
  }
}

function abstand(a, b) {
  assert.equal(a.length, b.length);
  let summe = 0;
  for (let i = 0; i < a.length; i++) summe += Math.abs(a[i] - b[i]);
  return summe / a.length;
}

test('Medien aus Blender-Bildfolgen erzeugen und prüfen', async t => {
  const ffmpeg = await ffmpegSuchen();
  if (!ffmpeg) return t.skip('FFmpeg ist nicht installiert.');
  const temp = await mkdtemp(path.join(tmpdir(), 'welt medien-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const eingabe = path.join(temp, '.render');
  const ausgabe = path.join(temp, 'medien');
  const bild = path.join(eingabe, 'standbild', 'stadt.png');
  const fahrt = path.join(eingabe, 'fahrt', 'hin', '%04d.png');
  const schleife = path.join(eingabe, 'schleife', 'stadt', '%04d.png');
  const manifestPfad = path.join(ausgabe, 'medien.json');
  const laden = async () => JSON.parse(await readFile(manifestPfad, 'utf8'));
  const meldungen = [];
  const optionen = { eingabe, ausgabe, standbreiten: [320, 256, 160, 96], videobreiten: [320, 160], melden: text => meldungen.push(text) };
  const cli = (...argumente) => ausfuehren(process.execPath, [werkzeug, '--eingabe', eingabe, '--ausgabe', ausgabe,
    '--standbreiten', '320,256,160,96', '--videobreiten', '320,160', ...argumente]);
  const prueffehler = muster => assert.rejects(cli('--pruefen'), fehler => fehler.code === 1 && muster.test(fehler.stderr));

  for (const [ziel, anzahl] of [[bild, 1], [fahrt, 12], [schleife, 8]]) {
    await mkdir(path.dirname(ziel), { recursive: true });
    await ausfuehren(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30',
      '-frames:v', String(anzahl), '-pix_fmt', anzahl === 1 ? 'rgb48be' : 'rgb24', ziel]);
  }
  assert.equal((await sharp(bild).metadata()).depth, 'ushort');
  await writeFile(path.join(eingabe, 'auftrag.json'), JSON.stringify({ fahrten: { hin: { rueckwaerts: 'zurueck' } } }));

  await medienErstellen(optionen);
  const manifest = await laden();
  const erwartet = [];
  for (const [datei, breite] of [['stadt-320.avif', 320], ...optionen.standbreiten.map(b => [`stadt-${b}.webp`, b])]) {
    erwartet.push(datei);
    const info = await sharp(path.join(ausgabe, datei)).metadata();
    assert.equal(info.width, breite);
    assert.equal(info.format, datei.endsWith('avif') ? 'heif' : 'webp');
    assert.deepEqual(manifest.dateien[datei], { breite, hoehe: info.height, bytes: (await stat(path.join(ausgabe, datei))).size });
  }
  // Die 16-Bit-Umwandlung soll Helligkeit und Farbkanäle erhalten.
  const rgb = datei => sharp(datei).removeAlpha().toColourspace('srgb').raw().toBuffer();
  assert.ok(abstand(await rgb(bild), await rgb(path.join(ausgabe, 'stadt-320.webp'))) < 6);

  for (const [name, anzahl] of [['hin', 12], ['zurueck', 12], ['stadt', 8]]) {
    for (const [endung, breite] of [['.mp4', 320], ['-90.mp4', 160], ['-start.webp', 320], ['-ende.webp', 320]]) {
      const datei = name + endung;
      erwartet.push(datei);
      const bytes = (await stat(path.join(ausgabe, datei))).size;
      const daten = { breite, hoehe: breite * 9 / 16, bytes };
      if (endung.endsWith('.mp4')) Object.assign(daten, { dauer: Number((anzahl / 30).toFixed(6)), bildanzahl: anzahl, fps: 30 });
      assert.deepEqual(manifest.dateien[datei], daten, datei);
    }
  }
  assert.deepEqual(Object.keys(manifest.dateien).sort(), erwartet.sort());
  assert.deepEqual((await readdir(ausgabe)).sort(), [...erwartet, 'medien.json'].sort());
  assert.ok(Number.isFinite(Date.parse(manifest.erzeugtAm)));
  assert.equal(manifest.gesamtBytes, Object.values(manifest.dateien).reduce((summe, d) => summe + d.bytes, 0));

  // Wirklich die MP4-Bilder dekodieren. Ein vertauschtes Start- und Endbild muss auffallen.
  async function videobilder(datei, anzahl) {
    const { stdout } = await ausfuehren(ffmpeg, ['-v', 'error', '-i', path.join(ausgabe, datei), '-pix_fmt', 'rgb24',
      '-f', 'rawvideo', 'pipe:1'], { encoding: 'buffer', maxBuffer: 4 * 1024 * 1024 });
    const laenge = 320 * 180 * 3;
    assert.equal(stdout.length, laenge * anzahl);
    return Array.from({ length: anzahl }, (_, i) => stdout.subarray(i * laenge, (i + 1) * laenge));
  }
  const hin = await videobilder('hin.mp4', 12);
  const zurueck = await videobilder('zurueck.mp4', 12);
  assert.ok(abstand(hin[0], hin.at(-1)) > 8);
  for (const [i, einzelbild] of hin.entries()) assert.ok(abstand(einzelbild, zurueck[11 - i]) < 4, `Rückfahrt, Bild ${i + 1}`);
  const rund = await videobilder('stadt.mp4', 8);
  assert.ok(abstand(rund[0], rund.at(-1)) > 6);
  for (const [name, folge] of [['hin', hin], ['zurueck', zurueck], ['stadt', rund]]) {
    assert.ok(abstand(folge[0], await rgb(path.join(ausgabe, `${name}-start.webp`))) < 5);
    assert.ok(abstand(folge.at(-1), await rgb(path.join(ausgabe, `${name}-ende.webp`))) < 5);
  }

  const zeit = async datei => (await stat(path.join(ausgabe, datei), { bigint: true })).mtimeNs;
  const standVorher = await zeit('stadt-320.webp');
  const videoVorher = await zeit('hin.mp4');
  const manifestVorher = await zeit('medien.json');
  assert.match((await cli('--pruefen')).stdout, /Prüfung erfolgreich/);
  await medienErstellen(optionen);
  assert.equal(meldungen.at(-1), 'Fertig. 0 Mediendateien erzeugt.');
  assert.equal(await zeit('medien.json'), manifestVorher);
  assert.equal(await zeit('hin.mp4'), videoVorher);
  assert.equal(await zeit('stadt-320.webp'), standVorher);

  const quelle = path.join(path.dirname(fahrt), '0003.png');
  const geaendert = new Date(Date.now() + 60000);
  await utimes(quelle, geaendert, geaendert);
  await prueffehler(/Quelle für „hin“ wurde geändert/);
  await cli('--nur', 'hin');
  assert.notEqual(await zeit('hin.mp4'), videoVorher);
  assert.equal(await zeit('stadt-320.webp'), standVorher);
  assert.deepEqual(Object.keys((await laden()).dateien).sort(), erwartet);
  assert.match((await cli('--nur', 'zurueck', '--alles')).stdout, /4 Mediendateien erzeugt/);

  const mp4 = path.join(ausgabe, 'hin.mp4');
  const intakt = await readFile(mp4);
  await writeFile(mp4, Buffer.alloc(intakt.length));
  await prueffehler(/ffprobe/);
  await writeFile(mp4, intakt);
  const manifestText = await readFile(manifestPfad, 'utf8');
  const falschesManifest = JSON.parse(manifestText);
  falschesManifest.dateien['hin.mp4'].fps = 15;
  await writeFile(manifestPfad, JSON.stringify(falschesManifest));
  await prueffehler(/Manifesteintrag für hin.mp4/);
  await writeFile(manifestPfad, manifestText);
  await rm(path.join(ausgabe, 'hin-start.webp'));
  await prueffehler(/hin-start\.webp/);
  await cli('--nur', 'hin');
  await access(path.join(ausgabe, 'hin-start.webp'));
  assert.match((await cli('--pruefen')).stdout, /Prüfung erfolgreich/);
  await rename(quelle, quelle + '.pause');
  await prueffehler(/lückenlos/);
  await rename(quelle + '.pause', quelle);
  const schleifenOrdner = path.dirname(schleife);
  await writeFile(path.join(schleifenOrdner, '0008.png'), await readFile(path.join(schleifenOrdner, '0001.png')));
  await assert.rejects(cli('--nur', 'stadt'), fehler => fehler.code === 1 && /Doppeltes Übergangsbild/.test(fehler.stderr));
  assert.equal(await zeit('stadt-320.webp'), standVorher);
});
