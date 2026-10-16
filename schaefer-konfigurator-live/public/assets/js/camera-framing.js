/* =====================================================================
   KAMERAFÜHRUNG – Detailzoom und verlässlicher Produktmittelpunkt
   Inhalt: Rückführung beim Herauszoomen, blickrichtungsneutrale Verschiebung,
   zeitbasierte Kamerafahrten und bildratenunabhängige Dämpfung für Rad/Trackpad.
   ===================================================================== */
export function zoomReturnWeight(before, after, overview) {
  if (!(after > before) || !(overview > 0)) return 0;
  const span = overview - before;
  return span <= 1e-6 ? 1 : Math.min(1, Math.max(0, (after - before) / span));
}
export function recenteredPose(position, target, anchor, weight) {
  const w = Math.max(0, Math.min(1, weight));
  const shift = anchor.map((v, i) => (v - target[i]) * w);
  return { position: position.map((v, i) => v + shift[i]), target: target.map((v, i) => v + shift[i]) };
}
export function elapsedProgress(start, now, durationMs) {
  return durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - start) / durationMs));
}

// Geschlossene Lösung einer kritisch gedämpften Feder: unabhängig von der Bildrate,
// ohne Überschwingen und mit durchgehender Geschwindigkeit zwischen Radimpulsen.
export function dampedStep(position, velocity, target, seconds, frequency = 32) {
  const dt = Math.max(0, seconds), offset = position - target;
  const b = velocity + frequency * offset, decay = Math.exp(-frequency * dt);
  return { position: target + (offset + b * dt) * decay, velocity: (velocity - frequency * b * dt) * decay };
}
export function createWheelMotion() {
  let position = 0, velocity = 0, target = 0, time = null, delivered = 0;
  function advance(now) {
    if (time !== null) ({ position, velocity } = dampedStep(position, velocity, target, Math.max(0, now - time) / 1000));
    time = now;
  }
  return {
    push(delta, now) {
      advance(now);
      // Eine bewusste Richtungsumkehr bremst den bisherigen Nachlauf sofort.
      if (delta && Math.sign(delta) !== Math.sign(target - position) && Math.abs(target - position) > .01) { target = position; velocity = 0; }
      target += delta;
    },
    sample(now, immediate = false) {
      advance(now);
      if (immediate || (Math.abs(target - position) < .015 && Math.abs(velocity) < .15)) { position = target; velocity = 0; }
      const delta = position - delivered; delivered = position;
      return delta;
    },
    get active() { return Math.abs(target - position) > .001 || Math.abs(velocity) > .01 || position !== delivered; },
    reset() { position = velocity = target = delivered = 0; time = null; },
  };
}
