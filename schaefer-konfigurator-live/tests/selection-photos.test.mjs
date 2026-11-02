/* =====================================================================
   Originalbilder in der Auswahl
   Inhalt: Bilddateien und Quellen, Zuordnung, gepflegte Fotos und Schutz
   vor dem erneuten Überschreiben durch die 3D-Vorschau.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { characteristicPhoto, rackOptionPhoto, rackArticlePhoto, photoUrl, selectionPhotoHtml, PHOTO_NOTE } from '../public/assets/js/selection-photos.js';

const root = new URL('../', import.meta.url);
const exists = url => assert.ok(fs.existsSync(new URL('public' + url, root)), url);

test('Alle Originalabbildungen sind dekodierbar und besitzen einen nachvollziehbaren Quellenbeleg', async () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('public/assets/img/auswahl/quellen.json', root)));
  for (const [id, entry] of Object.entries(manifest)) {
    assert.ok(entry.source && entry.processing, id);
    assert.ok(entry.page || entry.imageUrl, id);
    const metadata = await sharp(fileURLToPath(new URL('public/assets/img/auswahl/' + entry.file, root))).metadata();
    assert.equal(metadata.format, 'webp', id);
    assert.equal(metadata.width, entry.width, id);
    assert.equal(metadata.height, entry.height, id);
  }
});

test('Schlösser, Rollen, Dächer und Kühloptionen laden für beide Farben vorhandene Originalbilder', () => {
  const options = {
    lock: ['std', 'cyl', 'eBasic', 'eStandalone', 'eWired', 'eWireless'],
    roof: ['entry', 'closed', 'closedRaised'],
    base: ['feet', 'plinth', 'plinthVent', 'plinth200', 'plinth200Vent', 'castors', 'wall', 'rubber'],
    cooling: ['roof2', 'roof4', 'roof6', 'filter', 'filterL', 'ntFan', 'slotIn', 'wallCooler', 'sideCooler', 'backCooler', 'dlc'],
  };
  for (const series of ['is1', 'is1ip54', 'px']) for (const color of ['7035', '9005']) {
    for (const [key, values] of Object.entries(options)) for (const value of values) exists(rackOptionPhoto({ series, color }, key, value));
  }
  for (const value of ['std', 'cyl']) exists(rackOptionPhoto({ series: 'nt' }, 'lock', value));
  assert.equal(rackOptionPhoto({ series: 'is1' }, 'cooling', 'passive'), '');
  assert.equal(rackOptionPhoto({ series: 'is1' }, 'type', 'unbekannt'), '');
});

test('Spind und FS verwenden passende Fotos, ein gepflegtes Bild hat Vorrang und fremde Produkte erben keine Schlösser', () => {
  for (const file of ['06-spind.json', '02-fs-serie.json', '03-fs-material.json']) {
    const def = JSON.parse(fs.readFileSync(new URL('data/seed/products/' + file, root)));
    const ch = def.characteristics.find(c => ['verschluss', 'schloss'].includes(c.id));
    for (const value of ch.values) exists(characteristicPhoto(def, ch.id, value.id));
    ch.values[0].image = '/media/eigenes-foto.webp';
    assert.equal(characteristicPhoto(def, ch.id, ch.values[0].id), '/media/eigenes-foto.webp');
    assert.equal(characteristicPhoto({ ...def, id: 'fremdes-produkt', characteristics: [] }, ch.id, 'zylinder'), '');
  }
});

test('Artikelbilder unterscheiden PX-Sockel, Fachböden und Lüfterregler', () => {
  assert.match(rackArticlePhoto({ model: 'plinth', fits: { series: ['px'] } }), /px-sockel/);
  assert.match(rackArticlePhoto({ id: '6750500', device: 'shelfPull2' }), /fachboden-auszug/);
  assert.match(rackArticlePhoto({ id: '6796000', device: 'shelfPull' }), /schwerlast-auszug/);
  assert.match(rackArticlePhoto({ device: 'fanCtrl' }), /19-luefterregler/);
  assert.equal(rackArticlePhoto({ id: 'unbekannt' }), '');
});

test('Kundenbilder erlauben sichere Adressen und escapen Attribute; fehlende Fotos haben einen sichtbaren Ersatz', () => {
  for (const value of ['javascript:alert(1)', '//fremd.example/img', 'data:text/html,test']) assert.equal(photoUrl(value), '');
  assert.match(selectionPhotoHtml('/media/a" onload="alert(1)', '<Foto>'), /&quot;/);
  assert.doesNotMatch(selectionPhotoHtml('/media/a" onload="alert(1)'), / onload="/);
  assert.match(selectionPhotoHtml(''), /Keine Produktabbildung/);
  assert.match(selectionPhotoHtml('/assets/a.webp'), /onerror="this.hidden=true;this.nextElementSibling.hidden=false"/);
});

test('Echte Kartenbilder werden in beiden Konfiguratoren weder an Previews angemeldet noch durch Renderbilder ersetzt', () => {
  for (const file of ['konfigurator/74-ui-options.js', 'rack/src/74-ui-options.js']) {
    const src = fs.readFileSync(new URL(file, root), 'utf8');
    const fn = src.slice(src.indexOf('function tiles('), src.indexOf('// Ausstattungszeile'));
    const context = vm.createContext({
      DEF: { id: 'spind' }, App: { state: {} }, PHOTO_NOTE,
      characteristicPhoto, selectionPhotoHtml, optImg: () => '', esc: s => s, icon: () => '',
      feasAttr: () => ({ r: { st: 'ok' }, attrs: 'aria-checked="true"' }), priceTag: () => '',
      Previews: { keyFor() { assert.fail('Ein Foto darf keinen Renderauftrag auslösen'); } },
    });
    vm.runInContext(fn, context);
    const html = context.tiles([{ patch: { verschluss: 'zylinder' }, img: '/media/original.webp', t: 'Original', checked: true }]);
    assert.match(html, /src="\/media\/original.webp"/);
    assert.doesNotMatch(html, /data-pv=/);
    assert.match(html, /aria-checked="true"/);
  }
});
