/* =====================================================================
   TESTS – Schwebende 3D-Ansicht auf dem Telefon (Geometrie)
   Inhalt: Fenstergröße im Hoch- und Querformat, Einrasten an der näheren Seite,
   Parken beim Schnippen an den Rand, Grenzen unter der Kopfleiste.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { floatSize, floatBounds, settleFloat, floatPosition, FLOAT_MARGIN } from '../public/assets/js/stage-float.js';

const phone = { vw: 390, vh: 844 };
test('Fenster bleibt auf dem iPhone handlich und behält das Seitenverhältnis der Bühne', () => {
  const s = floatSize({ ...phone, aspect: 1 });
  assert.ok(s.w >= 136 && s.w <= 200, `Breite ${s.w}`);
  assert.equal(s.h, s.w);
  const wide = floatSize({ ...phone, aspect: 1.6 });
  assert.equal(wide.h, Math.round(wide.w / 1.6));
  // Zwei Finger vergrößern, aber nie über die Bildschirmbreite hinaus
  const big = floatSize({ ...phone, aspect: 1, scale: 5 });
  assert.ok(big.w <= phone.vw - 2 * FLOAT_MARGIN);
  const small = floatSize({ ...phone, aspect: 1, scale: .1 });
  assert.ok(small.w >= 112);
  // Querformat: flaches Fenster, das nicht die halbe Höhe verdeckt
  const land = floatSize({ vw: 844, vh: 390, aspect: 1.6 });
  assert.ok(land.h <= 390 * .62, `Höhe ${land.h}`);
});
test('Loslassen rastet an der näheren Seite ein und bleibt unter der Kopfleiste', () => {
  const bounds = floatBounds({ ...phone, top: 58, bottom: 34 });
  assert.equal(bounds.minY, 58 + FLOAT_MARGIN);
  const left = settleFloat({ x: 60, y: 10, w: 160, h: 160, bounds });
  assert.deepEqual(left, { side: 'left', top: bounds.minY, parked: false });
  const right = settleFloat({ x: 210, y: 900, w: 160, h: 160, bounds });
  assert.equal(right.side, 'right'); assert.equal(right.top, bounds.maxY - 160); assert.equal(right.parked, false);
  const p = floatPosition({ ...right, w: 160, vw: phone.vw, bounds });
  assert.equal(p.x, phone.vw - FLOAT_MARGIN - 160);
});
test('Schnippen an den Rand parkt das Fenster außerhalb des Bildschirms', () => {
  const bounds = floatBounds({ ...phone, top: 58 });
  const flick = settleFloat({ x: 220, y: 300, w: 160, h: 160, vx: 1.4, bounds });
  assert.equal(flick.side, 'right'); assert.equal(flick.parked, true);
  assert.ok(floatPosition({ ...flick, w: 160, vw: phone.vw, bounds }).x >= phone.vw);
  const pushed = settleFloat({ x: -110, y: 300, w: 160, h: 160, bounds });
  assert.equal(pushed.side, 'left'); assert.equal(pushed.parked, true);
  assert.ok(floatPosition({ ...pushed, w: 160, vw: phone.vw, bounds }).x <= -160);
  // langsames Ziehen knapp über den Rand parkt nicht
  const nudge = settleFloat({ x: 250, y: 300, w: 160, h: 160, vx: .05, bounds });
  assert.equal(nudge.parked, false);
});
