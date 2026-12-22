/* =====================================================================
   KAMERAFÜHRUNG – reine Rechenfunktionen ohne Three.js
   Genutzt von product-stage.js (Kamerafahrten, Mausrad) und
   product-controls.js (Dämpfung von Drehen und Verschieben).
   Inhalt
     1. elapsedProgress: Fortschritt 0…1 einer zeitbasierten Animation
     2. dampedStep, createWheelMotion: bildratenunabhängige Dämpfung für Rad/Trackpad
     3. sampleCameraPath, nearestAngle: unterbrechbare Kamerafahrten
   ===================================================================== */
// Anteil (0…1) einer Animation mit Startzeit und Dauer in Millisekunden
export function elapsedProgress(start, now, durationMs) {
  return durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - start) / durationMs));
}

// Geschlossene Lösung einer kritisch gedämpften Feder: unabhängig von der Bildrate,
// ohne Überschwingen und mit durchgehender Geschwindigkeit zwischen Radimpulsen.
/* frequency: Steifigkeit in 1/s (Standard 32, Mausrad; product-controls.js nutzt 65). Höher = folgt schneller, weniger Nachlauf.
   Nach etwa 5/frequency Sekunden ist das Ziel praktisch erreicht (32 → ~0,16 s). Rückgabe: neue Position und Geschwindigkeit. */
export function dampedStep(position, velocity, target, seconds, frequency = 32) {
  const dt = Math.max(0, seconds), offset = position - target;
  const b = velocity + frequency * offset, decay = Math.exp(-frequency * dt);
  return { position: target + (offset + b * dt) * decay, velocity: (velocity - frequency * b * dt) * decay };
}
// Mausrad und Trackpad: Impulse sammeln (push) und je Bild gedämpft abholen (sample).
// sample liefert die Änderung seit dem letzten Aufruf, die Bühne setzt sie in Zoom um.
export function createWheelMotion() {
  let position = 0, velocity = 0, target = 0, time = null, delivered = 0;
  // Feder bis zum Zeitpunkt now (ms) weiterrechnen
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
      // Unter 0,015 px Rest und 0,15 px/s gilt die Bewegung als beendet
      if (immediate || (Math.abs(target - position) < .015 && Math.abs(velocity) < .15)) { position = target; velocity = 0; }
      const delta = position - delivered; delivered = position;
      return delta;
    },
    get active() { return Math.abs(target - position) > .001 || Math.abs(velocity) > .01 || position !== delivered; },
    reset() { position = velocity = target = delivered = 0; time = null; },
  };
}

// Quintische Bahn mit übernommener Anfangsgeschwindigkeit: erneute Auswahl fährt
// ohne Zwischenstopp weiter. Am Ziel sind Geschwindigkeit und Beschleunigung null.
// from/to: Zahlenlisten (Winkel, Höhe, log. Abstand, Ziel x/y/z); velocity: Anfangsgeschwindigkeit je Wert; progress 0–1; seconds: Dauer
export function sampleCameraPath(from, to, velocity, progress, seconds) {
  const t = Math.max(0, Math.min(1, progress)), d = Math.max(.001, seconds);
  const k = t * t * t * (10 + t * (-15 + 6 * t));
  const dk = 30 * t * t * (1 - t) * (1 - t);
  const h = t - 6 * t ** 3 + 8 * t ** 4 - 3 * t ** 5;
  const dh = 1 - 18 * t * t + 32 * t ** 3 - 15 * t ** 4;
  return {
    position: from.map((v, i) => v + (to[i] - v) * k + (velocity[i] || 0) * d * h),
    velocity: from.map((v, i) => (to[i] - v) * dk / d + (velocity[i] || 0) * dh),
  };
}
// Zielwinkel auf den kürzesten Drehweg von from aus legen (nie mehr als eine halbe Umdrehung)
export function nearestAngle(from, to) { return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)); }
