/* =====================================================================
   Tests Kleiderspind: Zubehör zum Dazukaufen (betriebseinrichtung/gemeinsam/spind-zubehoer.js)
   Zubehör verändert den Spind nicht (kein 3D) und geht als Wunsch mit der Anfrage an den Vertrieb – hier: Katalog,
   Bereinigen, Kurzform, Klartext.
   Inhalt
     1. Katalog und Fotos  2. Bereinigen  3. Kurzform für Adresse, Merkliste und Warenkorb  4. Klartext für die Anfrage
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ZUBEHOER, ZUBEHOER_MAX, zubehoerBild, zubehoerBereinigen, zubehoerAnzahl, zubehoerKurz, zubehoerAusKurz, zubehoerListe, zubehoerText,
} from '../betriebseinrichtung/gemeinsam/spind-zubehoer.js';

/* 1. Katalog */
test('Zubehör: eindeutige Kennungen und Kurzbuchstaben, jedes Foto liegt bereit', () => {
  assert.equal(new Set(ZUBEHOER.map(z => z.id)).size, ZUBEHOER.length);
  assert.equal(new Set(ZUBEHOER.map(z => z.kurz)).size, ZUBEHOER.length);
  for (const z of ZUBEHOER) {
    assert.match(z.kurz, /^[a-z]$/, z.id);
    const bild = zubehoerBild(z);
    if (bild) assert.ok(fs.existsSync(new URL(`../public${bild.split("?")[0]}`, import.meta.url)), bild);
  }
  assert.equal(zubehoerBild(ZUBEHOER.find(z => z.id === 'ladeanschluss')), '', 'Ladeanschluss noch ohne Foto');
});

/* 2. Bereinigen */
test('Zubehör: nur Katalogteile, Stückzahl 1–99, leer ergibt null', () => {
  assert.equal(zubehoerBereinigen(null), null);
  assert.equal(zubehoerBereinigen({}), null);
  assert.equal(zubehoerBereinigen({ schuhschale: 0, unbekannt: 3 }), null);
  const z = zubehoerBereinigen({ schuhschale: '3', handtuchhalter: 2.4, spindverbinder: 500, unbekannt: 1, latschenhalter: -1 });
  assert.deepEqual(z, { schuhschale: 3, handtuchhalter: 2, spindverbinder: ZUBEHOER_MAX });
  assert.equal(zubehoerAnzahl(z), 3);
  assert.equal(zubehoerAnzahl(null), 0);
});

/* 3. Kurzform */
test('Zubehör: Kurzform hin und zurück, Müll wird abgewiesen', () => {
  const z = zubehoerBereinigen({ spindverbinder: 1, schuhschale: 3, ladeanschluss: 12 });
  const kurz = zubehoerKurz(z);
  assert.equal(kurz, 's3-v1-u12', 'Reihenfolge wie der Katalog');
  assert.deepEqual(zubehoerAusKurz(kurz), z);
  assert.equal(zubehoerKurz(null), '');
  for (const roh of ['', 'x', 's', 's100', 'd7035-b-s-h', '<script>', 's1-'.repeat(40) + 's1', 's1;drop']) assert.equal(zubehoerAusKurz(roh), null, roh);
  assert.equal(zubehoerAusKurz('q3'), null, 'unbekannter Buchstabe ergibt nichts');
});

/* 4. Klartext */
test('Zubehör: Liste und Text für den Vertrieb mit Stückzahl und Artikelnummer', () => {
  const z = zubehoerBereinigen({ handtuchhalter: 3, ladeanschluss: 3 });
  assert.deepEqual(zubehoerListe(z).map(x => [x.id, x.menge]), [['handtuchhalter', 3], ['ladeanschluss', 3]]);
  const text = zubehoerText(z);
  assert.match(text, /^Zubehör \(bitte mit anbieten/);
  assert.match(text, /3 × Handtuchhalter \(Schäfer Shop 408138\)/);
  assert.match(text, /3 × Handy-Ladeanschluss$/m);
  assert.equal(zubehoerText(null), '');
});
