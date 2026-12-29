/* =====================================================================
   3D-Bild der Klimasimulation auf der gemeinsamen Bühne (szene/motor.js)
   ---------------------------------------------------------------------
   klimaBild3d(api) → { zeigen({ aufgabe, raster, linien, skala, skalaT, boden, vergleich }), einstellen(e), wertUnter(ereignis), griffe(), imBild(x, y, z), leeren(), weg() }
     raster   gleichmäßiges Feld aus kern/luft/feld.js, wird zur 3D-Textur      linien   Strömungsbahnen, werden zu Kometen und Linien
     einstellen({ schnitte: { x, y, z } (0–1 oder null), teilchen, linien, tueren, wolke (°C oder null) })
   Schnitte, Türen und Teilchen färbt die Grafikkarte: alle lesen dieselbe 3D-Textur und dieselbe Farbtafel.
   Die Teilchen wandern in wirklicher Geschwindigkeit auf den Bahnen; ihre Lage rechnet der Shader, deshalb sind Zehntausende flüssig.
   ===================================================================== */
import { flaecheBei, wertBei } from '../../kern/luft/feld.js';
import { palette } from './farben.js';

const KOMETEN = 16000;
const GLIEDER = 7;
const ACHSEN = ['x', 'y', 'z'];

const FARBE = /* glsl */`
  uniform sampler2D tafel; uniform vec2 grenzen;
  vec3 farbeZu(float w) { return texture(tafel, vec2(clamp((w - grenzen.x) / (grenzen.y - grenzen.x), 0.002, 0.998), 0.5)).rgb; }`;
const FELD = /* glsl */`
  precision highp sampler3D;
  uniform sampler3D feld; uniform vec3 von; uniform vec3 bis; uniform float modus;
  vec4 feldBei(vec3 p) { return texture(feld, clamp((p - von) / (bis - von), 0.0, 1.0)); }
  float wertAus(vec4 f) { return modus < 0.5 ? f.r : f.g; }`;

export function klimaBild3d(api) {
  const { THREE } = api;
  const gruppe = api.gruppe('klima');
  const wurzel = new THREE.Group();
  gruppe.add(wurzel);
  const gemeinsam = { feld: { value: null }, von: { value: new THREE.Vector3() }, bis: { value: new THREE.Vector3(1, 1, 1) }, modus: { value: 0 }, tafel: { value: null }, grenzen: { value: new THREE.Vector2(18, 40) } };
  let daten = null;
  let einstellung = {};
  let kometen = null;
  let striche = null;
  let wolke = null;
  let wolkeZu = null;
  let tueren = null;
  let zeit = 0;

  /* ---------- Schnittebenen ---------- */
  const schnittStoff = new THREE.ShaderMaterial({
    uniforms: { ...gemeinsam, linien: { value: new THREE.Vector4(27, 32, 0, 0) }, staerke: { value: 0.93 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'varying vec3 ort; varying vec2 lage; void main() { vec4 w = modelMatrix * vec4(position, 1.0); ort = w.xyz; lage = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      varying vec3 ort; varying vec2 lage; uniform vec4 linien; uniform float staerke; uniform float hoehe0; ${FELD} ${FARBE}
      float strich(float w, float g) { float d = fwidth(w); return d > 0.0 ? 1.0 - smoothstep(0.0, 1.6, abs(w - g) / d) : 0.0; }
      void main() {
        vec4 f = feldBei(ort - vec3(0.0, hoehe0, 0.0));
        if (f.b < 0.5) discard;
        float w = wertAus(f);
        vec3 c = farbeZu(w);
        if (linien.z > 0.5) { c = mix(c, vec3(0.08, 0.09, 0.11), 0.55 * strich(w, linien.x)); c = mix(c, vec3(0.35, 0.0, 0.03), 0.75 * strich(w, linien.y)); }
        vec2 r = min(lage, 1.0 - lage) / max(fwidth(lage), vec2(1e-5));
        float rand = 1.0 - smoothstep(1.0, 2.5, min(r.x, r.y));
        gl_FragColor = vec4(mix(c, vec3(1.0), 0.6 * rand), staerke);
      }`,
  });
  schnittStoff.uniforms.hoehe0 = { value: 0 };
  const schnitte = Object.fromEntries(ACHSEN.map((a, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), schnittStoff);
    m.visible = false;
    m.renderOrder = 3 + i;
    if (a === 'y') m.rotation.x = -Math.PI / 2;
    if (a === 'x') m.rotation.y = Math.PI / 2;
    wurzel.add(m);
    return [a, m];
  }));
  function schnitteLegen() {
    if (!daten) return;
    const { von, bis } = daten.raster;
    const h0 = daten.boden;
    const groesse = [0, 1, 2].map(i => bis[i] - von[i]);
    const mitte = [0, 1, 2].map(i => (bis[i] + von[i]) / 2);
    ACHSEN.forEach((a, i) => {
      const m = schnitte[a];
      const lage = einstellung.schnitte?.[a];
      m.visible = lage !== null && lage !== undefined;
      if (!m.visible) return;
      const p = [...mitte];
      p[i] = von[i] + groesse[i] * Math.min(0.995, Math.max(0.005, lage));
      m.position.set(p[0], p[1] + h0, p[2]);
      m.scale.set(...(a === 'y' ? [groesse[0], groesse[2]] : a === 'x' ? [groesse[2], groesse[1]] : [groesse[0], groesse[1]]), 1);
    });
  }

  /* ---------- Eintritt auf den Racktüren ---------- */
  const tuerStoff = new THREE.ShaderMaterial({
    uniforms: { ...gemeinsam, hoehe0: schnittStoff.uniforms.hoehe0 }, transparent: true, side: THREE.DoubleSide, depthWrite: true,
    vertexShader: 'varying vec3 ort; varying vec2 lage; attribute vec3 innen; varying vec3 probe; void main() { ort = position; probe = innen; lage = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 ort; varying vec3 probe; varying vec2 lage; uniform float hoehe0; ${FELD} ${FARBE}
      void main() {
        vec3 c = farbeZu(wertAus(feldBei(probe - vec3(0.0, hoehe0, 0.0))));
        vec2 r = min(lage, 1.0 - lage) / max(fwidth(lage), vec2(1e-5));
        float rand = 1.0 - smoothstep(0.8, 2.2, min(r.x, r.y));
        gl_FragColor = vec4(mix(c, vec3(0.05, 0.07, 0.09), 0.55 * rand), 0.94);
      }`,
  });
  function tuerenBauen() {
    if (tueren) {
      wurzel.remove(tueren);
      tueren.geometry.dispose();
      tueren = null;
    }
    if (!daten?.aufgabe.racks.length) return;
    const ort = [];
    const innen = [];
    const uv = [];
    const index = [];
    for (const q of daten.aufgabe.racks) {
      const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.r];
      const [vx, vz] = [q.x + dx * (q.t / 2 + 0.012), q.z + dz * (q.t / 2 + 0.012)];
      const [hx, hz] = [dz * (q.b / 2 - 0.012), -dx * (q.b / 2 - 0.012)];
      const n = ort.length / 3;
      for (const [s, y] of [[-1, 0.04], [1, 0.04], [1, q.h - 0.02], [-1, q.h - 0.02]]) {
        ort.push(vx + s * hx, y + daten.boden, vz + s * hz);
        innen.push(vx + s * hx * 0.86 - dx * 0.07, y + daten.boden, vz + s * hz * 0.86 - dz * 0.07);
      }
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3));
    g.setAttribute('innen', new THREE.Float32BufferAttribute(innen, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    tueren = new THREE.Mesh(g, tuerStoff);
    tueren.renderOrder = 2;
    tueren.visible = einstellung.tueren !== false;
    wurzel.add(tueren);
  }

  /* ---------- Kometen und Linien ---------- */
  const bahnen = { ort: { value: null }, zeitTafel: { value: null }, punkte: { value: 128 }, hoehe0: schnittStoff.uniforms.hoehe0 };
  const BAHN = /* glsl */`
    uniform highp sampler2D ort; uniform highp sampler2D zeitTafel; uniform float punkte; uniform float hoehe0;
    vec4 bahnBei(float zeile, float anteil) {
      float t = clamp(anteil, 0.0, 1.0) * (punkte - 1.0); float i = min(floor(t), punkte - 2.0);
      float s = mix(texelFetch(zeitTafel, ivec2(int(i), int(zeile)), 0).r, texelFetch(zeitTafel, ivec2(int(i) + 1, int(zeile)), 0).r, t - i) * (punkte - 1.0);
      float k = min(floor(s), punkte - 2.0);
      return mix(texelFetch(ort, ivec2(int(k), int(zeile)), 0), texelFetch(ort, ivec2(int(k) + 1, int(zeile)), 0), s - k) + vec4(0.0, hoehe0, 0.0, 0.0);
    }`;
  // Teilchen tragen ihre Temperatur selbst und behalten immer die Temperaturfarben
  const eigen = { tafel: { value: null }, grenzen: { value: new THREE.Vector2(18, 40) } };
  const kometStoff = new THREE.ShaderMaterial({
    uniforms: { ...eigen, ...bahnen, zeit: { value: 0 }, bild: { value: new THREE.Vector2(1, 1) }, breite: { value: 2.6 }, schweif: { value: 0.55 }, deckung: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 komet; uniform float zeit; uniform vec2 bild; uniform float breite; uniform float schweif; varying vec3 c; varying float a; varying float quer; ${BAHN} ${FARBE}
      void main() {
        float dauer = komet.z; float kopf = fract(komet.y + zeit / dauer); float glied = position.x;
        float u = kopf - glied * schweif / dauer;
        vec4 p = bahnBei(komet.x, u); vec4 v = bahnBei(komet.x, u + 0.06 / dauer);
        vec4 q0 = projectionMatrix * viewMatrix * vec4(p.xyz, 1.0); vec4 q1 = projectionMatrix * viewMatrix * vec4(v.xyz, 1.0);
        vec2 d = (q1.xy / q1.w - q0.xy / q0.w) * bild; float l = length(d); d = l > 0.0005 ? d / l : vec2(1.0, 0.0);
        float nah = clamp(5.0 / q0.w, 0.35, 2.4);
        float dick = breite * komet.w * nah * (1.0 - 0.75 * glied);
        q0.xy += vec2(-d.y, d.x) * position.y * dick / bild * q0.w;
        gl_Position = q0; quer = position.y; c = farbeZu(p.w);
        a = (1.0 - glied) * (1.0 - glied) * smoothstep(0.0, 0.03, kopf) * smoothstep(1.0, 0.97, kopf) * (u < 0.0 ? 0.0 : 1.0) * smoothstep(0.35, 0.9, q0.w);
      }`,
    fragmentShader: 'varying vec3 c; varying float a; varying float quer; uniform float deckung; void main() { float k = 1.0 - quer * quer; gl_FragColor = vec4(mix(c, vec3(1.0), 0.25 * k * a), a * k * deckung); if (gl_FragColor.a < 0.01) discard; }',
  });
  const strichStoff = new THREE.ShaderMaterial({
    uniforms: { ...eigen, ...bahnen, zeit: kometStoff.uniforms.zeit }, transparent: true, depthWrite: false,
    vertexShader: `attribute float zeile; varying vec3 c; varying float s; ${BAHN} ${FARBE} void main() { vec4 p = texelFetch(ort, ivec2(int(position.x), int(zeile)), 0); c = farbeZu(p.w); s = position.x / punkte; gl_Position = projectionMatrix * viewMatrix * vec4(p.xyz + vec3(0.0, hoehe0, 0.0), 1.0); }`,
    fragmentShader: 'varying vec3 c; varying float s; void main() { gl_FragColor = vec4(c, 0.5 * smoothstep(0.0, 0.04, s) * smoothstep(1.0, 0.96, s)); }',
  });
  function bahnenBauen(l) {
    for (const m of [kometen, striche]) if (m) {
      wurzel.remove(m);
      m.geometry.dispose();
    }
    kometen = null;
    striche = null;
    bahnen.ort.value?.dispose();
    bahnen.zeitTafel.value?.dispose();
    if (!l?.anzahl) return;
    const textur = (feld, form) => {
      const t = new THREE.DataTexture(feld, l.punkte, l.anzahl, form, THREE.FloatType);
      t.needsUpdate = true;
      return t;
    };
    bahnen.ort.value = textur(l.ort, THREE.RGBAFormat);
    bahnen.zeitTafel.value = textur(l.zeit, THREE.RedFormat);
    bahnen.punkte.value = l.punkte;
    // Ein Komet: ein Band aus Gliedern, x = Stelle im Schweif 0–1, y = Rand −1/1
    const g = new THREE.InstancedBufferGeometry();
    const band = [];
    const index = [];
    for (let i = 0; i <= GLIEDER; i++) band.push(i / GLIEDER, -1, 0, i / GLIEDER, 1, 0);
    for (let i = 0; i < GLIEDER; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(band, 3));
    g.setIndex(index);
    const summe = l.dauer.reduce((a, b) => a + Math.min(40, b), 0);
    const daten1 = new Float32Array(KOMETEN * 4);
    let n = 0;
    let rest = 0;
    let s = 1234567;
    const wuerfel = () => {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      return (s >>> 8) / 16777216;
    };
    for (let z = 0; z < l.anzahl; z++) {
      rest += Math.min(40, l.dauer[z]) / summe * KOMETEN;
      const zahl = Math.floor(rest);
      rest -= zahl;
      for (let i = 0; i < zahl && n < KOMETEN; i++, n++) daten1.set([z, (i + wuerfel()) / zahl, l.dauer[z], 0.6 + 0.8 * wuerfel()], n * 4);
    }
    g.setAttribute('komet', new THREE.InstancedBufferAttribute(daten1, 4));
    g.instanceCount = n;
    kometen = new THREE.Mesh(g, kometStoff);
    kometen.frustumCulled = false;
    kometen.renderOrder = 8;
    const jede = Math.max(1, Math.round(l.anzahl / 320));
    const ort = [];
    const zeile = [];
    for (let z = 0; z < l.anzahl; z += jede) for (let i = 0; i < l.punkte - 1; i++) {
      ort.push(i, 0, 0, i + 1, 0, 0);
      zeile.push(z, z);
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3));
    g2.setAttribute('zeile', new THREE.Float32BufferAttribute(zeile, 1));
    striche = new THREE.LineSegments(g2, strichStoff);
    striche.frustumCulled = false;
    striche.renderOrder = 7;
    wurzel.add(kometen, striche);
    sichtbar();
  }

  /* ---------- Wärmewolke ---------- */
  const wolkeStoff = new THREE.ShaderMaterial({
    uniforms: { ...eigen, wert: { value: 30 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n; varying vec3 b; void main() { vec4 w = modelMatrix * vec4(position, 1.0); n = normalize(mat3(modelMatrix) * normal); b = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 n; varying vec3 b; uniform float wert; ${FARBE} void main() { float k = 1.0 - abs(dot(normalize(n), normalize(b))); gl_FragColor = vec4(mix(farbeZu(wert + 1.0), vec3(1.0), 0.25 * k), 0.12 + 0.5 * k * k); }`,
  });
  function wolkeBauen() {
    const wert = einstellung.wolke;
    const schluessel = daten && wert ? `${wert}|${daten.nr}` : null;
    if (schluessel === wolkeZu) return;
    wolkeZu = schluessel;
    if (wolke) {
      wurzel.remove(wolke);
      wolke.geometry.dispose();
      wolke = null;
    }
    if (!schluessel) return;
    const f = flaecheBei(daten.raster, wert);
    if (!f.index.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(f.ort, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(f.normale, 3));
    g.setIndex(new THREE.BufferAttribute(f.index, 1));
    wolke = new THREE.Mesh(g, wolkeStoff);
    wolke.position.y = daten.boden;
    wolke.renderOrder = 6;
    wolkeStoff.uniforms.wert.value = wert;
    wurzel.add(wolke);
  }

  /* ---------- Zusammenspiel ---------- */
  function sichtbar() {
    if (kometen) kometen.visible = einstellung.teilchen !== false;
    if (striche) striche.visible = Boolean(einstellung.linien);
    if (tueren) tueren.visible = einstellung.tueren !== false;
    uhrStellen();
  }
  /** Dauernd neu zeichnen nur, solange Teilchen zu sehen sind */
  let uhr = null;
  function uhrStellen() {
    const an = Boolean(kometen?.visible);
    if (an && !uhr) uhr = api.jedesBild(ticken);
    else if (!an && uhr) {
      uhr();
      uhr = null;
    }
  }
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  function ticken(dt) {
    if (!ruhig.matches) zeit += dt;
    kometStoff.uniforms.zeit.value = zeit;
    kometStoff.uniforms.bild.value.set(api.canvas.clientWidth || 1, api.canvas.clientHeight || 1);
  }
  let nr = 0;
  function zeigen({ aufgabe, raster, linien, skala, skalaT = skala, boden, vergleich = null, nurFeld = false }) {
    nr++;
    const alt = daten;
    daten = { aufgabe, raster, skala, boden, vergleich, nr };
    const { nx, ny, nz } = raster;
    const n = nx * ny * nz;
    const f = new Uint16Array(n * 4);
    const halb = THREE.DataUtils.toHalfFloat;
    const eins = halb(1);
    const T = vergleich || raster.T;
    for (let i = 0; i < n; i++) {
      f[4 * i] = halb(T[i]);
      f[4 * i + 1] = halb(raster.tempo[i]);
      f[4 * i + 2] = raster.maske[i] ? eins : 0;
      f[4 * i + 3] = eins;
    }
    const t = new THREE.Data3DTexture(f, nx, ny, nz);
    Object.assign(t, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1 });
    t.needsUpdate = true;
    gemeinsam.feld.value?.dispose();
    gemeinsam.feld.value = t;
    gemeinsam.von.value.set(...raster.von);
    gemeinsam.bis.value.set(...raster.bis);
    schnittStoff.uniforms.hoehe0.value = boden;
    farbenSetzen(skala, skalaT);
    if (!alt || alt.aufgabe !== aufgabe || alt.boden !== boden) tuerenBauen();
    if (!nurFeld) bahnenBauen(linien);
    schnitteLegen();
    wolkeBauen();
    sichtbar();
    api.neuZeichnen();
  }
  function tafelSetzen(ziel, s) {
    const t = new THREE.DataTexture(palette(s), 256, 1, THREE.RGBAFormat);
    Object.assign(t, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    t.needsUpdate = true;
    ziel.tafel.value?.dispose();
    ziel.tafel.value = t;
    ziel.grenzen.value.set(s.von, s.bis);
  }
  /** s = Farben der Schnitte und Türen, sT = Temperaturfarben für Teilchen, Linien und Wolke */
  function farbenSetzen(s, sT = s) {
    tafelSetzen(gemeinsam, s);
    tafelSetzen(eigen, sT);
    gemeinsam.modus.value = s.art === 'v' ? 1 : 0;
    schnittStoff.uniforms.linien.value.set(27, s.marken[2]?.wert ?? 32, s.art === 'T' ? 1 : 0, 0);
    if (daten) daten.skala = s;
  }
  function einstellen(e) {
    einstellung = { ...einstellung, ...e };
    schnitteLegen();
    wolkeBauen();
    sichtbar();
    api.neuZeichnen();
  }
  /** Nichts zeigen, zum Beispiel solange noch kein Ergebnis da ist */
  function leeren() {
    if (!daten) return;
    daten = null;
    tuerenBauen();
    bahnenBauen(null);
    wolkeBauen();
    for (const a of ACHSEN) schnitte[a].visible = false;
    sichtbar();
    api.neuZeichnen();
  }

  const strahl = new THREE.Raycaster();
  const maus = new THREE.Vector2();
  /** Wert unter dem Mauszeiger auf der vordersten Schnittebene oder Racktür */
  function wertUnter(e) {
    if (!daten) return null;
    const r = api.canvas.getBoundingClientRect();
    maus.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    strahl.setFromCamera(maus, api.camera);
    const ziele = [...ACHSEN.map(a => schnitte[a]), tueren].filter(m => m?.visible);
    for (const t of strahl.intersectObjects(ziele, false)) {
      const [x, y, z] = [t.point.x, t.point.y - daten.boden, t.point.z];
      const q = daten.raster;
      if (t.object !== tueren && wertBei(q, q.maske, x, y, z) < 0.5) continue;
      return { T: wertBei(q, q.T, x, y, z), tempo: wertBei(q, q.tempo, x, y, z), unterschied: daten.vergleich ? wertBei(q, daten.vergleich, x, y, z) : null, tuer: t.object === tueren };
    }
    return null;
  }
  const v = new THREE.Vector3();
  /** Lage eines Punkts im Bild in Pixeln, null hinter der Kamera */
  function imBild(x, y, z) {
    v.set(x, y, z).project(api.camera);
    if (v.z > 1) return null;
    return [(v.x + 1) / 2 * api.canvas.clientWidth, (1 - v.y) / 2 * api.canvas.clientHeight];
  }
  /** Griffe zum Ziehen der Schnittebenen: { achse, lage [px, py], jeMeter [dx, dy], laenge (m) } */
  function griffe() {
    if (!daten) return [];
    const { von, bis } = daten.raster;
    const h0 = daten.boden;
    return ACHSEN.flatMap((a, i) => {
      const m = schnitte[a];
      if (!m.visible) return [];
      // Griff sitzt an der Kante, die der Kamera am nächsten ist
      const p = [m.position.x, m.position.y, m.position.z];
      const kam = [api.camera.position.x, api.camera.position.y, api.camera.position.z];
      const andere = [0, 1, 2].filter(q => q !== i);
      const kante = andere.includes(1) ? 1 : andere[0];
      if (kante === 1) {
        // Senkrechter Schnitt: oben am Ende zur Kamera hin, damit sich die Griffe zweier Schnitte nicht überdecken
        const quer = i === 0 ? 2 : 0;
        p[1] = bis[1] + h0;
        p[quer] = kam[quer] > p[quer] ? bis[quer] : von[quer];
      } else {
        p[0] = kam[0] > 0 ? bis[0] : von[0];
        p[2] = kam[2] > 0 ? bis[2] : von[2];
      }
      const p2 = [...p];
      p2[i] += 0.1;
      const [s, s2] = [imBild(...p), imBild(...p2)];
      if (!s || !s2) return [];
      return [{ achse: a, lage: s, jeMeter: [(s2[0] - s[0]) * 10, (s2[1] - s[1]) * 10], laenge: bis[i] - von[i] }];
    });
  }
  return {
    zeigen, einstellen, farbenSetzen, wertUnter, griffe, imBild, leeren,
    weg() {
      uhr?.();
      gruppe.remove(wurzel);
      for (const m of [kometen, striche, wolke, tueren, ...Object.values(schnitte)]) m?.geometry.dispose();
      for (const s of [schnittStoff, tuerStoff, kometStoff, strichStoff, wolkeStoff]) s.dispose();
      for (const t of [gemeinsam.feld, gemeinsam.tafel, eigen.tafel, bahnen.ort, bahnen.zeitTafel]) t.value?.dispose();
      api.neuZeichnen();
    },
  };
}
