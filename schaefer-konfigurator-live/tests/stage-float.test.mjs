/* =====================================================================
   TESTS – Schwebende 3D-Ansicht auf dem Telefon (Geometrie)
   Inhalt: Fenster in Kartenbreite und flacher als die Bühne, Querformat,
   Einrasten oben/unten, Parken beim Schnippen oder weiten Ziehen zur Seite,
   Ausschnitt-Zoom bei unveränderter Leinwand, stetiger scrollgekoppelter Übergang in beide Richtungen.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { floatFrame, floatStops, settleFloat, floatZoom, morphFrame, FLOAT_GAP, FLOAT_RATIO } from '../public/assets/js/stage-float.js';

const phone = { vw: 390, vh: 844, left: 16, width: 358, top: 58, bottom: 34 };
test('Fenster hat auf dem iPhone die volle Kartenbreite und ist flacher als die Bühne', () => {
  const f = floatFrame(phone);
  assert.equal(f.x, 16); assert.equal(f.w, 358);
  assert.equal(f.h, Math.round(358 * FLOAT_RATIO));
  assert.ok(f.h < 358 * .7, `Höhe ${f.h}`);
  // Kleines iPhone: das Fenster nimmt nie mehr als gut ein Drittel der nutzbaren Höhe ein
  const se = floatFrame({ vw: 320, vh: 568, left: 16, width: 288, top: 58 });
  assert.ok(se.h <= Math.round((568 - 58) * .36));
});
test('Querformat: schmaler, rechtsbündig, höchstens die halbe Höhe', () => {
  const f = floatFrame({ vw: 844, vh: 390, left: 20, width: 804, top: 56 });
  assert.ok(f.h <= Math.round((390 - 56) * .5));
  assert.ok(f.w < 804);
  assert.equal(f.x + f.w, 20 + 804);
});
test('Loslassen rastet oben unter der Kopfleiste oder unten über der Home-Leiste ein', () => {
  const h = 208, stops = floatStops({ vh: 844, h, top: 58, bottom: 34 });
  assert.equal(stops.top, 58 + FLOAT_GAP);
  assert.equal(stops.bottom, 844 - 34 - FLOAT_GAP - h);
  assert.deepEqual(settleFloat({ dx: 10, y: 200, w: 358, stops }), { edge: 'top', parked: null });
  assert.deepEqual(settleFloat({ dx: -20, y: 500, w: 358, stops }), { edge: 'bottom', parked: null });
  // Schwung nach unten zählt mit
  assert.equal(settleFloat({ dx: 0, y: 260, vy: 1.6, w: 358, stops }).edge, 'bottom');
});
test('Zur Seite schnippen oder weit ziehen parkt das Fenster am Rand', () => {
  const stops = floatStops({ vh: 844, h: 208, top: 58 });
  assert.equal(settleFloat({ dx: 60, y: 70, vx: 1.2, w: 358, stops }).parked, 'right');
  assert.equal(settleFloat({ dx: -140, y: 70, w: 358, stops }).parked, 'left');
  // Leichtes seitliches Wackeln beim Verschieben parkt nicht
  assert.equal(settleFloat({ dx: 30, y: 400, vx: .2, vy: .8, w: 358, stops }).parked, null);
});
test('Ausschnitt-Zoom bringt das Bild der unveränderten Leinwand genau ins flachere Band', () => {
  // iPhone: Leinwand bleibt 358 × 358, Fenster 358 × 208 → Produkt um 208/358 verkleinert, nie vergrößert
  assert.equal(floatZoom({ h: 208, slotH: 358 }), 208 / 358);
  assert.equal(floatZoom({ h: 400, slotH: 358 }), 1);
  // Querformat: Leinwand auf Fensterbreite skaliert, Zoom bezieht sich auf die skalierte Höhe
  const z = floatZoom({ h: 167, slotH: 502, scale: 288 / 804 });
  assert.ok(z > .9 && z <= 1, `Zoom ${z}`);
});
test('Scrollgekoppelter Übergang ist stetig und endet exakt im Bild des schwebenden Fensters', () => {
  const slotH = 358, y0 = 66, h0 = 208;
  // Ganz sichtbar: kein Ausschnitt, kein Zoom
  assert.deepEqual(morphFrame({ s: 120, slotH, y0, h0 }), { clip: 0, h: 358, p: 0, hostTop: 0, zoom: 1, floating: false });
  // In 1-px-Schritten nach unten und zurück: keine Größe springt um mehr als den Scrollschritt
  let prev = null;
  for (const dir of [-1, 1]) {
    for (let i = 0; i <= 260; i++) {
      const s = dir < 0 ? 120 - i : -140 + i, m = morphFrame({ s, slotH, y0, h0 });
      if (prev) { assert.ok(Math.abs(m.h - prev.h) <= 1.0001); assert.ok(Math.abs(m.hostTop - prev.hostTop) <= .5001); assert.ok(Math.abs(m.zoom - prev.zoom) <= 1 / slotH + 1e-9); }
      prev = m;
    }
  }
  // Wechselpunkt: sichtbarer Teil = Fensterhöhe, Inhalt mittig, Zoom wie im Fenster
  const edge = morphFrame({ s: y0 + h0 - slotH, slotH, y0, h0 });
  assert.equal(edge.h, h0); assert.equal(edge.floating, true); assert.equal(edge.p, 1);
  assert.equal(edge.hostTop, (slotH - h0) / 2);
  assert.equal(edge.zoom, floatZoom({ h: h0, slotH }));
  // Innerhalb des Fensters liegt das Bild genau dort, wo es beim Schweben liegt: (h0 − slotH) / 2 unter der Fensteroberkante
  assert.equal(-edge.clip + edge.hostTop, (h0 - slotH) / 2);
});
