/* =====================================================================
   TESTS – Schwebende 3D-Ansicht auf dem Telefon (Geometrie)
   Inhalt: Fensterhöhe in Kartenbreite und flacher als die Bühne, Querformat,
   Haftlinie (sichtbarer Streifen direkt unter der Leiste, Inhalt mittig, Zoom),
   Einrasten oben/unten, Parken beim Schnippen oder weiten Ziehen zur Seite,
   Gestenverständnis (obere Hälfte oder kräftiges Wischen verschiebt, ruhiges Wischen unten dreht).
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { floatHeight, stickGeometry, floatStops, settleFloat, floatZoom, classifyGesture, FLOAT_GAP, FLOAT_RATIO, GESTURE_SLOP } from '../public/assets/js/stage-float.js';

test('Fenster ist auf dem iPhone flacher als die Bühne und nie zu hoch', () => {
  assert.equal(floatHeight({ vw: 390, vh: 844, width: 358, top: 58, slotH: 358 }), Math.round(358 * FLOAT_RATIO));
  // Kleines iPhone: höchstens gut ein Drittel der nutzbaren Höhe
  assert.ok(floatHeight({ vw: 320, vh: 568, width: 288, top: 58, slotH: 288 }) <= Math.round((568 - 58) * .36));
  // Querformat: höchstens die halbe Höhe, nie höher als die Bühne
  const land = floatHeight({ vw: 844, vh: 390, width: 804, top: 56, slotH: 502 });
  assert.ok(land <= Math.round((390 - 56) * .5) && land <= 502);
});
test('Haftlinie: sichtbarer Streifen steht direkt unter der Leiste, Inhalt mittig, Zoom passend', () => {
  const g = stickGeometry({ barBottom: 58, slotH: 358, h0: 208 });
  assert.equal(g.y0, 58 + FLOAT_GAP);
  // Bühne haftet so hoch, dass genau ihr unterer Streifen ab y0 sichtbar ist
  assert.equal(g.stickTop + 358 - g.y0, 208);
  // Inhalt rückt um die halbe verdeckte Höhe nach unten: Bildmitte = Streifenmitte
  assert.equal(g.stickTop + 358 / 2 + g.shift, g.y0 + 208 / 2);
  assert.equal(g.zoom, floatZoom({ h: 208, slotH: 358 }));
  assert.equal(floatZoom({ h: 400, slotH: 358 }), 1);
});
test('Loslassen rastet oben unter der Leiste oder unten über der Home-Leiste ein', () => {
  const h = 208, stops = floatStops({ vh: 844, h, top: 58, bottom: 34 });
  assert.equal(stops.top, 58 + FLOAT_GAP);
  assert.equal(stops.bottom, 844 - 34 - FLOAT_GAP - h);
  assert.deepEqual(settleFloat({ dx: 10, y: 200, w: 358, stops }), { edge: 'top', parked: null });
  assert.deepEqual(settleFloat({ dx: -20, y: 500, w: 358, stops }), { edge: 'bottom', parked: null });
  assert.equal(settleFloat({ dx: 0, y: 260, vy: 1.6, w: 358, stops }).edge, 'bottom');
});
test('Zur Seite schnippen oder weit ziehen parkt das Fenster am Rand', () => {
  const stops = floatStops({ vh: 844, h: 208, top: 58 });
  assert.equal(settleFloat({ dx: 60, y: 70, vx: 1.2, w: 358, stops }).parked, 'right');
  assert.equal(settleFloat({ dx: -140, y: 70, w: 358, stops }).parked, 'left');
  assert.equal(settleFloat({ dx: 30, y: 400, vx: .2, vy: .8, w: 358, stops }).parked, null);
});

test('Gestenverständnis: obere Hälfte oder kräftiges Wischen verschiebt, ruhiges Wischen unten dreht', () => {
  // Ruhig (≈ 0,3 px/ms) in der unteren Hälfte: drehen – in jede Richtung
  assert.equal(classifyGesture({ rel: .7, dx: GESTURE_SLOP, dy: 0, dt: 30 }), 'rotate');
  assert.equal(classifyGesture({ rel: .9, dx: 0, dy: -GESTURE_SLOP, dt: 40 }), 'rotate');
  // Obere Hälfte: verschieben, auch langsam
  assert.equal(classifyGesture({ rel: .2, dx: 3, dy: GESTURE_SLOP, dt: 80 }), 'move');
  // Kräftig zur Seite geschnippt, auch unten: verschieben (und damit parken)
  assert.equal(classifyGesture({ rel: .8, dx: 12, dy: 2, dt: 8 }), 'move');
  // Grenzfall genau auf der Mitte gehört zum Drehen; Zeit 0 ergibt keine Division durch null
  assert.equal(classifyGesture({ rel: .5, dx: 4, dy: 0, dt: 20 }), 'rotate');
  assert.equal(classifyGesture({ rel: .8, dx: 9, dy: 0, dt: 0 }), 'move');
});
