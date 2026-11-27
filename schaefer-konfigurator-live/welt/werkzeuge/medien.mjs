/* SCHÄFER Produktwelt – Medien aus Blender-Renderbildern erzeugen
   Inhalt
   1. Quellen und Ausgabedateien zuordnen
   2. Standbilder, Videos und Übergangsbilder erstellen
   3. Medien prüfen, Manifest und Zwischenspeicher pflegen
   4. Aufruf über die Kommandozeile
*/
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs, promisify, isDeepStrictEqual } from 'node:util';
import sharp from 'sharp';

const ausfuehren = promisify(execFile);
const welt = path.resolve(import.meta.dirname, '..');
const fps = 30;
const standard = { standbreiten: [3840, 2560, 1600, 960], videobreiten: [2560, 1280] };

async function optional(lesen, ersatz) {
  try {
    return await lesen();
  } catch (fehler) {
    if (fehler.code === 'ENOENT') return ersatz;
    throw fehler;
  }
}

async function jsonLesen(pfad) {
  const inhalt = await readFile(pfad, 'utf8');
  try {
    return JSON.parse(inhalt);
  } catch {
    throw new Error(`Ungültiges JSON in ${pfad}. Bitte die Datei prüfen.`);
  }
}

async function programm(name, argumente) {
  const optionen = { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 };
  try {
    try {
      return (await ausfuehren(name, argumente, optionen)).stdout;
    } catch (fehler) {
      if (fehler.code !== 'ENOENT') throw fehler;
      return (await ausfuehren(`/opt/homebrew/bin/${name}`, argumente, optionen)).stdout;
    }
  } catch (fehler) {
    if (fehler.code === 'ENOENT') throw new Error(`${name} fehlt. Bitte FFmpeg mit ffprobe installieren und in den PATH aufnehmen.`);
    throw new Error(`${name} meldet einen Fehler. Bitte Eingabebilder und Codec prüfen.\n${String(fehler.stderr || fehler.message).trim()}`);
  }
}

/* 1. Eine Fahrt und ihre Rückfahrt verwenden dieselbe nummerierte Bildfolge. */
function namePruefen(name) {
  if (typeof name !== 'string' || !name || name.startsWith('.') || /[\\/\x00-\x1f]/.test(name)) {
    throw new Error(`Ungültiger Medienname „${name}“. Bitte einen einzelnen Dateinamen angeben.`);
  }
  return name;
}

function ziel(datei, breite) {
  return { datei, breite, hoehe: Math.round(breite * 9 / 16) };
}

async function planLesen(eingabe, standbreiten, videobreiten) {
  if (!(await optional(() => stat(eingabe), null))?.isDirectory()) {
    throw new Error(`Renderordner fehlt: ${eingabe}. Bitte zuerst die Renderbilder ablegen.`);
  }
  const auftrag = await optional(() => jsonLesen(path.join(eingabe, 'auftrag.json')), {});
  const fahrten = new Map(Object.entries(auftrag.fahrten ?? {}));
  const plan = [];
  for (const art of ['standbild', 'fahrt', 'schleife']) {
    const ordner = path.join(eingabe, art);
    const eintraege = await optional(() => readdir(ordner, { withFileTypes: true }), []);
    for (const eintrag of eintraege.sort((a, b) => a.name.localeCompare(b.name))) {
      const quelle = path.join(ordner, eintrag.name);
      if (art === 'standbild') {
        if (!eintrag.isFile() || !eintrag.name.endsWith('.png')) continue;
        const name = namePruefen(path.basename(quelle, '.png'));
        const ziele = [ziel(`${name}-${standbreiten[0]}.avif`, standbreiten[0])];
        for (const breite of standbreiten) ziele.push(ziel(`${name}-${breite}.webp`, breite));
        plan.push({ art, quelle, name, quellname: name, ziele });
      } else {
        if (!eintrag.isDirectory() || eintrag.name.startsWith('.')) continue;
        const quellname = namePruefen(eintrag.name);
        const namen = [quellname];
        if (art === 'fahrt' && fahrten.has(quellname)) {
          const einstellungen = fahrten.get(quellname);
          if (einstellungen.rueckwaerts !== undefined) namen.push(namePruefen(einstellungen.rueckwaerts));
          fahrten.delete(quellname);
        }
        for (const [index, name] of namen.entries()) {
          const [gross, klein] = videobreiten;
          const ziele = [ziel(`${name}.mp4`, gross), ziel(`${name}-${Math.round(klein * 9 / 16)}.mp4`, klein),
            ziel(`${name}-start.webp`, gross), ziel(`${name}-ende.webp`, gross)];
          plan.push({ art, quelle, name, quellname, rueckwaerts: index === 1, ziele });
        }
      }
    }
  }
  if (fahrten.size) throw new Error(`Fahrt „${fahrten.keys().next().value}“ fehlt. Bitte auftrag.json und fahrt/ abgleichen.`);
  if (!plan.length) throw new Error(`Keine Renderbilder in ${eingabe}. Bitte standbild/, fahrt/ oder schleife/ befüllen.`);
  const vergeben = new Set();
  for (const { ziele } of plan) {
    for (const { datei } of ziele) {
      const schluessel = datei.normalize('NFC').toLowerCase();
      if (vergeben.has(schluessel)) throw new Error(`Doppeltes Ziel ${datei}. Bitte verschiedene Mediennamen wählen.`);
      vergeben.add(schluessel);
    }
  }
  return plan;
}

async function quellstand(teil) {
  const stand = teil.art === 'standbild';
  const namen = stand ? [path.basename(teil.quelle)] : (await readdir(teil.quelle))
    .filter(name => name.endsWith('.png')).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  if (!stand && (!namen.length || namen.some((name, i) => name !== String(i + 1).padStart(4, '0') + '.png'))) {
    throw new Error(`Bildfolge in ${teil.quelle} unvollständig. Bitte lückenlos ab 0001.png nummerieren.`);
  }
  // Version bei Änderungen an den Encodereinstellungen erhöhen.
  const hash = createHash('sha256').update(JSON.stringify([1, teil.art, teil.quellname, teil.rueckwaerts, teil.ziele]));
  for (const name of namen) {
    const info = await stat(stand ? teil.quelle : path.join(teil.quelle, name), { bigint: true });
    hash.update(`\n${name}:${info.size}:${info.mtimeNs}`);
  }
  return { signatur: hash.digest('hex'), anzahl: namen.length };
}

async function schleifenendePruefen(teil, anzahl) {
  if (teil.art !== 'schleife' || anzahl < 2) return;
  // Blender kann identische Pixel mit unterschiedlichen PNG-Metadaten speichern.
  async function pixelHash(nummer) {
    const pfad = path.join(teil.quelle, String(nummer).padStart(4, '0') + '.png');
    const pixel = await sharp(pfad).removeAlpha().toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer();
    return createHash('sha256').update(pixel).digest('hex');
  }
  if (await pixelHash(1) === await pixelHash(anzahl)) {
    throw new Error(`Doppeltes Übergangsbild in „${teil.name}“. Bitte die Schleife ohne Wiederholung des Startbilds rendern.`);
  }
}

/* 2. 16-Bit-Farbverläufe erst nach dem Verkleinern auf acht Bit runden.
   Eine Bayer-Matrix verteilt den Rundungsrest über benachbarte Pixel. */
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

async function standbild(quelle, breite, hoehe, sechzehnBit) {
  const bild = sharp(quelle).removeAlpha().resize(breite, hoehe);
  if (!sechzehnBit) return bild;
  const { data } = await bild.pipelineColourspace('rgb16').toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
  const werte = new Uint16Array(data.buffer, data.byteOffset, data.length / 2);
  const rgb = Buffer.allocUnsafe(werte.length);
  let i = 0;
  for (let y = 0; y < hoehe; y++) {
    for (let x = 0; x < breite; x++) {
      const schwelle = (bayer[(y % 4) * 4 + x % 4] + 0.5) / 16;
      for (let kanal = 0; kanal < 3; kanal++, i++) rgb[i] = Math.floor(werte[i] / 257 + schwelle);
    }
  }
  return sharp(rgb, { raw: { width: breite, height: hoehe, channels: 3 } });
}

async function bilderErzeugen(teil, ordner) {
  const { depth } = await sharp(teil.quelle).metadata();
  for (const breite of new Set(teil.ziele.map(z => z.breite))) {
    const ziele = teil.ziele.filter(z => z.breite === breite);
    const bild = await standbild(teil.quelle, breite, ziele[0].hoehe, depth === 'ushort');
    for (const { datei } of ziele) {
      const pfad = path.join(ordner, datei);
      if (datei.endsWith('.avif')) {
        await bild.clone().avif({ quality: 72, effort: 5 }).toFile(pfad);
      } else {
        const webp = quality => bild.clone().webp({ quality, effort: 6, smartSubsample: true }).toFile(pfad);
        const { size } = await webp(84);
        if (breite === 3840 && size > 1_500_000) await webp(77);
      }
    }
  }
}

async function videoErzeugen(teil, anzahl, ordner) {
  await schleifenendePruefen(teil, anzahl);
  const [gross, klein, start, ende] = teil.ziele;
  for (const { datei, breite, hoehe } of [gross, klein]) {
    const filter = [`scale=${breite}:${hoehe}:flags=lanczos:out_color_matrix=bt709`, 'format=yuv420p', 'setsar=1'];
    if (teil.rueckwaerts) filter.push('reverse');
    await programm('ffmpeg', ['-nostdin', '-v', 'error', '-framerate', String(fps), '-start_number', '1',
      '-i', path.join(teil.quelle.replaceAll('%', '%%'), '%04d.png'), '-vf', filter.join(','),
      '-frames:v', String(anzahl), '-fps_mode', 'passthrough', '-an', '-c:v', 'libx264', '-profile:v', 'high',
      '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1',
      '-crf', String(Number(process.env.WELT_CRF) || 22), '-preset', 'slow', '-g', '15', '-keyint_min', '15', '-sc_threshold', '0',
      '-movie_timescale', '30000', '-movflags', '+faststart', path.join(ordner, datei)]);
  }
  // Aus dem fertigen großen Video lesen, einschließlich seiner Farbumwandlung.
  for (const [bild, index] of [[start, 0], [ende, anzahl - 1]]) {
    const zeit = (Math.floor(index * 1e6 / fps) / 1e6).toString();
    const png = await programm('ffmpeg', ['-nostdin', '-v', 'error', '-ss', zeit, '-i', path.join(ordner, gross.datei),
      '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', 'pipe:1']);
    await sharp(png).webp({ quality: 90, effort: 6, smartSubsample: true }).toFile(path.join(ordner, bild.datei));
  }
}

/* 3. Für das Manifest die fertigen Dateien messen. Bei Videos zählt ffprobe die Bilder. */
async function messen(ordner, ziel, anzahl) {
  const { datei, breite, hoehe } = ziel;
  const pfad = path.join(ordner, datei);
  const daten = { breite, hoehe, bytes: (await stat(pfad)).size };
  if (datei.endsWith('.mp4')) {
    const rohdaten = await programm('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', pfad]);
    const { streams } = JSON.parse(rohdaten);
    const [video] = streams;
    if (streams.length !== 1 || video.codec_name !== 'h264' || video.profile !== 'High' || video.pix_fmt !== 'yuv420p'
        || video.width !== breite || video.height !== hoehe) throw new Error(`Unerwartetes Videoformat in ${datei}.`);
    const [zaehler, nenner] = video.avg_frame_rate.split('/').map(Number);
    Object.assign(daten, { dauer: Number(video.duration), bildanzahl: Number(video.nb_read_frames), fps: zaehler / nenner });
    if (daten.fps !== fps || daten.bildanzahl !== anzahl || !Number.isFinite(daten.dauer)
        || Math.abs(daten.dauer - anzahl / fps) > 0.001) {
      throw new Error(`${datei} hat ${daten.bildanzahl} Bilder, ${daten.fps} fps und ${daten.dauer} s. Erwartet sind ${anzahl} Bilder mit ${fps} fps.`);
    }
  } else {
    const info = await sharp(pfad).metadata();
    const formatStimmt = datei.endsWith('.avif') ? info.format === 'heif' && info.compression === 'av1' : info.format === 'webp';
    if (!formatStimmt || info.width !== breite || info.height !== hoehe) throw new Error(`Bildformat oder Auflösung in ${datei} stimmt nicht.`);
  }
  return daten;
}

function summe(dateien) {
  return Object.values(dateien).reduce((bytes, eintrag) => bytes + eintrag.bytes, 0);
}

async function verwaisteMedienPruefen(teile, ausgabe, dateien = {}) {
  const erwartet = new Set(teile.flatMap(teil => teil.ziele.map(z => z.datei)));
  const medien = (await readdir(ausgabe)).filter(name => /\.(mp4|webp|avif)$/i.test(name));
  for (const datei of [...Object.keys(dateien), ...medien]) {
    if (!erwartet.has(datei)) throw new Error(`Für ${datei} fehlt eine Quelle. Bitte den Renderordner ergänzen oder veraltete Medien aus dem Ausgabeordner nehmen.`);
  }
}

async function pruefen(teile, ausgabe, manifest, cache, nur) {
  if (!manifest?.dateien || !Number.isFinite(Date.parse(manifest.erzeugtAm)) || manifest.gesamtBytes !== summe(manifest.dateien)) {
    throw new Error('Das Manifest fehlt oder seine Gesamtgröße oder Erzeugungszeit ist ungültig.');
  }
  for (const teil of teile) {
    const { anzahl, signatur } = await quellstand(teil);
    await schleifenendePruefen(teil, anzahl);
    if (cache[teil.ziele[0].datei] && cache[teil.ziele[0].datei] !== signatur) throw new Error(`Quelle für „${teil.name}“ wurde geändert.`);
    for (const ziel of teil.ziele) {
      const daten = await messen(ausgabe, ziel, anzahl);
      if (!isDeepStrictEqual(manifest.dateien[ziel.datei], daten)) throw new Error(`Manifesteintrag für ${ziel.datei} stimmt nicht.`);
    }
  }
  if (!nur) await verwaisteMedienPruefen(teile, ausgabe, manifest.dateien);
}

async function schreiben(pfad, inhalt) {
  const temp = pfad + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temp, JSON.stringify(inhalt, null, 2) + '\n');
    await rename(temp, pfad);
  } finally {
    await rm(temp, { force: true });
  }
}

// Zwei Standbilder gleichzeitig halten den Speicherbedarf bei 4K begrenzt.
async function erzeugen(teile, optionen) {
  const { ausgabe, manifestPfad, cachePfad, nur, alles, melden } = optionen;
  if (!nur) await verwaisteMedienPruefen(teile, ausgabe);
  const manifest = await optional(() => jsonLesen(manifestPfad), {});
  const cache = await optional(() => jsonLesen(cachePfad), {});
  const dateien = nur ? { ...manifest.dateien } : {};
  const neueSignaturen = nur ? { ...cache } : {};
  const temp = await mkdtemp(path.join(ausgabe, '.erzeugen-'));
  const neu = [];
  async function bearbeiten(teil) {
    const { signatur, anzahl } = await quellstand(teil);
    const schluessel = teil.ziele[0].datei;
    let aktuell = !alles && cache[schluessel] === signatur;
    for (const { datei } of teil.ziele) {
      if (aktuell) {
        const info = await optional(() => stat(path.join(ausgabe, datei)), null);
        aktuell = info?.isFile() && info.size === manifest.dateien?.[datei]?.bytes;
      }
    }
    neueSignaturen[schluessel] = signatur;
    if (aktuell) {
      melden(`Unverändert: ${teil.name} (${teil.art}).`);
      for (const { datei } of teil.ziele) dateien[datei] = manifest.dateien[datei];
      return;
    }
    melden(`Erzeuge ${teil.art === 'standbild' ? 'Standbild' : 'Video'} „${teil.name}“.`);
    if (teil.art === 'standbild') await bilderErzeugen(teil, temp);
    else await videoErzeugen(teil, anzahl, temp);
    for (const ziel of teil.ziele) {
      dateien[ziel.datei] = await messen(temp, ziel, anzahl);
      neu.push(ziel.datei);
    }
    if (signatur !== (await quellstand(teil)).signatur) {
      throw new Error(`Die Quelle für „${teil.name}“ hat sich während der Verarbeitung geändert. Bitte nach dem Rendern erneut starten.`);
    }
  }
  try {
    const bilder = teile.filter(teil => teil.art === 'standbild');
    for (let i = 0; i < bilder.length; i += 2) {
      const resultate = await Promise.allSettled(bilder.slice(i, i + 2).map(bearbeiten));
      for (const r of resultate) if (r.status === 'rejected') throw r.reason;
    }
    for (const teil of teile.filter(teil => teil.art !== 'standbild')) await bearbeiten(teil);
    for (const datei of neu) await rename(path.join(temp, datei), path.join(ausgabe, datei));
    if (neu.length || !isDeepStrictEqual(dateien, manifest.dateien) || manifest.gesamtBytes !== summe(dateien) || !Number.isFinite(Date.parse(manifest.erzeugtAm))) {
      const sortiert = Object.fromEntries(Object.entries(dateien).sort(([a], [b]) => a.localeCompare(b, 'de')));
      await schreiben(manifestPfad, { erzeugtAm: new Date().toISOString(), gesamtBytes: summe(dateien), dateien: sortiert });
    }
    if (!isDeepStrictEqual(cache, neueSignaturen)) await schreiben(cachePfad, neueSignaturen);
    melden(`Fertig. ${neu.length} Mediendateien erzeugt.`);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function medienErstellen({
  eingabe = path.join(welt, '.render'), ausgabe = path.join(welt, 'medien'), standbreiten = standard.standbreiten,
  videobreiten = standard.videobreiten, nur, alles = false, pruefen: nurPruefen = false, melden = console.log,
} = {}) {
  eingabe = path.resolve(eingabe);
  ausgabe = path.resolve(ausgabe);
  if (!standbreiten.length || videobreiten.length !== 2 || [...standbreiten, ...videobreiten].some(b => !Number.isSafeInteger(b) || b <= 0)
      || videobreiten.some(b => b % 2 || Math.round(b * 9 / 16) % 2)
      || [standbreiten, videobreiten].some(breiten => breiten.some((b, i) => i > 0 && b >= breiten[i - 1]))) {
    throw new Error('Bitte absteigende positive Zielbreiten angeben. Für Videos werden zwei Auflösungen mit gerader Breite und Höhe benötigt.');
  }
  const plan = await planLesen(eingabe, standbreiten, videobreiten);
  const teile = nur === undefined ? plan : plan.filter(teil => teil.name === nur || teil.quellname === nur);
  if (!teile.length) throw new Error(`Quelle „${nur}“ fehlt. Bitte den Namen unter ${eingabe} prüfen.`);
  const manifestPfad = path.join(ausgabe, 'medien.json');
  const kennung = createHash('sha256').update(ausgabe).digest('hex').slice(0, 16);
  const cachePfad = path.join(eingabe, `.medien-cache-${kennung}.json`);
  if (nurPruefen) {
    try {
      await pruefen(teile, ausgabe, await jsonLesen(manifestPfad), await optional(() => jsonLesen(cachePfad), {}), nur);
    } catch (fehler) {
      throw new Error(`Prüfung fehlgeschlagen: ${fehler.message}\nBitte Quellen und Manifest prüfen und die betroffenen Medien mit --alles neu erzeugen.`);
    }
    melden('Prüfung erfolgreich. Alle ausgewählten Medien stimmen mit dem Manifest überein.');
    return;
  }
  await mkdir(ausgabe, { recursive: true });
  const sperre = path.join(ausgabe, '.medien-sperre');
  try {
    await (await open(sperre, 'wx')).close();
  } catch (fehler) {
    if (fehler.code !== 'EEXIST') throw fehler;
    throw new Error(`Medienordner ist reserviert. Bitte den laufenden Aufruf abwarten. Nach einem Abbruch die Sperrdatei ${sperre} prüfen.`);
  }
  try {
    await erzeugen(teile, { ausgabe, manifestPfad, cachePfad, nur, alles, melden });
  } finally {
    await rm(sperre, { force: true });
  }
}

/* 4. Ohne Optionen nur neue oder geänderte Quellen verarbeiten. */
const hilfe = `SCHÄFER Produktwelt – Medien aus Renderbildern erzeugen
Aufruf: node welt/werkzeuge/medien.mjs [Optionen]

Ohne Optionen werden nur geänderte oder fehlende Medien erzeugt.
  --nur <name>          Nur diese Ansicht oder Fahrt (einschließlich ihrer Rückfahrt)
  --alles               Ausgewählte Medien neu erzeugen
  --pruefen             Quellen, Medien und Manifest prüfen (Fehler: Exit-Code 1)
  --eingabe <ordner>    Renderordner (Standard: welt/.render)
  --ausgabe <ordner>    Medienordner (Standard: welt/medien)
  --standbreiten <n,…>  Absteigende Bildbreiten (Standard: 3840,2560,1600,960)
  --videobreiten <n,n>  Breiten für großes und kleines Video (Standard: 2560,1280)
  --hilfe               Diese Hilfe anzeigen

Quellen: standbild/<name>.png, fahrt/<name>/0001.png und schleife/<name>/0001.png.
Bildfolgen laufen mit 30 Bildern pro Sekunde. Für eine nahtlose Schleife das
Startbild beim Rendern am Ende weglassen. Jede gelieferte Bildnummer bleibt erhalten.
Optionale Rückfahrt in auftrag.json: {"fahrten":{"hin":{"rueckwaerts":"zurueck"}}}
Das Manifest medien.json enthält Maße und Bytes der Medien, bei Videos auch
Dauer in Sekunden, Bildanzahl und fps. Die Gesamtgröße ist die Summe der Medien.`;

if (import.meta.main) {
  try {
    const { values } = parseArgs({ options: {
      hilfe: { type: 'boolean' }, alles: { type: 'boolean' }, pruefen: { type: 'boolean' },
      nur: { type: 'string' }, eingabe: { type: 'string' }, ausgabe: { type: 'string' },
      standbreiten: { type: 'string' }, videobreiten: { type: 'string' },
    } });
    if (values.hilfe) console.log(hilfe);
    else {
      for (const key of ['standbreiten', 'videobreiten']) if (values[key]) values[key] = values[key].split(',').map(Number);
      await medienErstellen(values);
    }
  } catch (fehler) {
    console.error(`Medienwerkzeug: ${fehler.message}\nHinweise zur Bedienung: --hilfe`);
    process.exitCode = 1;
  }
}
