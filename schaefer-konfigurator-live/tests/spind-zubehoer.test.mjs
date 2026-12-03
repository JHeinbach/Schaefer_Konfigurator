/* =====================================================================
   Tests Kleiderspind: Zubehör (betriebseinrichtung/gemeinsam/spind-zubehoer.js)
   Zubehör geht als Wunsch mit der Anfrage an den Vertrieb (nicht in die Engine) – hier: Regeln, Kurzform, Klartext.
   Inhalt
     1. Bereinigen und Regeln  2. Kurzform für Adresse, Merkliste und Warenkorb  3. Klartext für die Anfrage
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZUBEHOER, DACH_FARBEN, zubehoerLeer, zubehoerSperre, zubehoerBereinigen, zubehoerLeerIst, zubehoerAnzahl,
  zubehoerKurz, zubehoerAusKurz, zubehoerListe, zubehoerText,
} from '../betriebseinrichtung/gemeinsam/spind-zubehoer.js';

/* 1. Bereinigen und Regeln */
test('Zubehör: leere Auswahl, fremde Werte fallen heraus, Schrägdach nur in Katalogfarben', () => {
  const leer = zubehoerLeer();
  assert.equal(leer.dach, '');
  assert.ok(zubehoerLeerIst(leer));
  assert.equal(zubehoerAnzahl(leer), 0);
  const z = zubehoerBereinigen({ dach: 'RAL 9006', teile: { schuhschale: 3, unbekannt: 1, handtuch: '1' } });
  assert.equal(z.dach, '9006');
  assert.deepEqual(Object.keys(z.teile).sort(), ZUBEHOER.filter(t => t.wo === 'abteil').map(t => t.id).sort());
  assert.equal(z.teile.schuhschale, 1, 'je Abteil höchstens eins');
  assert.equal(z.teile.handtuch, 1);
  assert.equal(zubehoerAnzahl(z), 3);
  assert.equal(zubehoerBereinigen({ dach: '3000' }).dach, '', 'Farbe außerhalb des Katalogs');
  assert.equal(zubehoerBereinigen({ dach: true }).dach, DACH_FARBEN[0]);
});

test('Zubehör: Türzubehör nur bei durchgehender Tür, Trennwand und Latschenhalter schließen sich aus', () => {
  assert.match(zubehoerSperre('handtuch', 'halb', zubehoerLeer()), /durchgehender Tür/);
  assert.equal(zubehoerSperre('schuhschale', 'halb', zubehoerLeer()), '');
  const halb = zubehoerBereinigen({ teile: { handtuch: 1, latschen: 1, trennwand: 1, schuhboden: 1 } }, 'halb');
  assert.deepEqual(halb.teile, { schuhboden: 1, schuhschale: 0, latschen: 0, handtuch: 0, trennwand: 0 });
  const beide = zubehoerBereinigen({ teile: { latschen: 1, trennwand: 1 } }, 'durchgehend');
  assert.equal(beide.teile.latschen + beide.teile.trennwand, 1, 'nur eins von beiden bleibt');
  assert.match(zubehoerSperre('trennwand', 'durchgehend', { dach: '', teile: { latschen: 1 } }), /passt nicht zusammen/);
  assert.match(zubehoerSperre('gibtsnicht', 'durchgehend', zubehoerLeer()), /Unbekannt/);
});

/* 2. Kurzform */
test('Zubehör: Kurzform hin und zurück, Müll wird abgewiesen', () => {
  const z = zubehoerBereinigen({ dach: '7035', teile: { schuhboden: 1, schuhschale: 1, handtuch: 1 } });
  const kurz = zubehoerKurz(z);
  assert.equal(kurz, 'd7035-b-s-h');
  assert.deepEqual(zubehoerAusKurz(kurz), z);
  assert.equal(zubehoerKurz(zubehoerLeer()), '');
  for (const roh of ['', 'x', 'd70-b', '<script>', 'b-s-'.repeat(200) + 'q', 'd7035;drop']) assert.equal(zubehoerAusKurz(roh), null, roh);
  assert.equal(zubehoerAusKurz('d3000'), null, 'nur Katalogfarbe ergibt nichts');
  // Regeln gelten auch beim Lesen aus der Adresse
  assert.equal(zubehoerAusKurz('h', 'halb'), null);
  assert.equal(zubehoerAusKurz('l-t').teile.trennwand, 0);
});

/* 3. Klartext */
test('Zubehör: Liste und Text für den Vertrieb nennen Menge je Abteil und Farbe', () => {
  const z = zubehoerBereinigen({ dach: '7021', teile: { schuhboden: 1, trennwand: 1 } });
  const l = zubehoerListe(z, 3, c => `Farbe ${c}`);
  assert.deepEqual(l.map(x => [x.id, x.menge, x.text]), [['dach', 1, 'Farbe 7021'], ['schuhboden', 3, 'je Abteil'], ['trennwand', 3, 'je Abteil']]);
  assert.equal(zubehoerListe(z, 1)[1].text, '');
  const text = zubehoerText(z, 3, c => `RAL ${c}`);
  assert.match(text, /^Zubehör \(Lieferbarkeit für BA26 bitte bestätigen\):/);
  assert.match(text, /1 × Schrägdachaufsatz \(RAL 7021\)/);
  assert.match(text, /3 × Schuhboden \(je Abteil\)/);
  assert.equal(zubehoerText(zubehoerLeer(), 3), '');
});
