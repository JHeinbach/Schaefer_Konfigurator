/* =====================================================================
   Garderobe – hochaufgelöste Beispiel-Inhalte für Spinde (nur Darstellung,
   keine Artikel): Arbeitsjacke auf Holzbügel, Schutzhelm, Sicherheitsschuhe.
   Alles prozedural ohne Fremdmodelle: Formen über Lofts (Querschnitte entlang
   einer Achse) und Rohre mit veränderlichem Radius, Oberflächen über Canvas-
   Texturen (Köperbindung, Narbenleder, Profilsohle, Reflexstreifen).
   Maße in mm, Szene in Metern. Geometrien und Materialien werden zwischen-
   gespeichert (mehrere Abteile teilen sie – kaum Mehrlast).
   ---------------------------------------------------------------------
   Inhalt
     1. Hilfen: Interpolation, Loft, Rohr (sweep), Texturen
     2. jacket({ color, accent }) – Arbeitsjacke auf Holzbügel (hookTop = Auflagepunkt)
     3. helmet(color) – Industrieschutzhelm mit Rippen, Schirm und Innenausstattung
     4. shoes() – Paar Sicherheitshalbschuhe (Profilsohle, Zehenkappe, Schnürung)
   ===================================================================== */
import { THREE, MM, M, vnoise, pixelTex, woodMaterial, mergeStatic } from '../kit.js';

/* ---------- 1. Hilfen ---------- */
const cache = new Map();
const memo = (k, fn) => { let v = cache.get(k); if (v === undefined) { v = fn(); if (v && v.isBufferGeometry) v.userData.shared = true; cache.set(k, v); } return v; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = t => Math.min(1, Math.max(0, t));
const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
/** glatte Kurve durch Stützstellen [[u, wert], …] (Catmull-Rom, ungleichmäßige Abstände) */
function spline(list, u) {
  const n = list.length; if (u <= list[0][0]) return list[0][1]; if (u >= list[n - 1][0]) return list[n - 1][1];
  let i = 1; while (u > list[i][0]) i++;
  const [u0, v0] = list[i - 1], [u1, v1] = list[i], h = u1 - u0, t = (u - u0) / h;
  const m = k => { const a = list[Math.max(0, k - 1)], b = list[Math.min(n - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const m0 = m(i - 1) * h, m1 = m(i) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * m1;
}
/** Fläche aus Querschnitten (rings[i] = Punkte in mm, je Ring gleich viele). closed: Ring geschlossen, wrap: auch entlang
 *  der Achse geschlossen (z. B. Helmschirm rundum). us/vs: eigene UV-Werte je Ring bzw. je Punkt. */
function loft(rings, { closed = true, wrap = false, us = null, vs = null } = {}) {
  if (wrap) rings = [...rings, rings[0]];
  const n = rings.length, m = rings[0].length, cols = closed ? m + 1 : m;
  const pos = new Float32Array(n * cols * 3), uv = new Float32Array(n * cols * 2), idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < cols; j++) {
    const p = rings[i][j % m], k = i * cols + j;
    pos[k * 3] = p.x / 1000; pos[k * 3 + 1] = p.y / 1000; pos[k * 3 + 2] = p.z / 1000;
    uv[k * 2] = us ? us[i] : i / (n - 1); uv[k * 2 + 1] = vs ? vs[j] : j / (cols - 1);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const nr = g.attributes.normal;
  const weld = (a, b) => { const x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z) || 1; nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l); };
  if (closed) for (let i = 0; i < n; i++) weld(i * cols, i * cols + cols - 1);
  if (wrap) for (let j = 0; j < cols; j++) weld(j, (n - 1) * cols + j);
  // Flächennormalen nach außen (bezogen auf die Mitte des mittleren Rings)
  { const i = n >> 1, ring = rings[i], c = ring.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / ring.length), k = i * cols + (m >> 2);
    const p = V(pos[k * 3] * 1000, pos[k * 3 + 1] * 1000, pos[k * 3 + 2] * 1000), nv = V(nr.getX(k), nr.getY(k), nr.getZ(k));
    if (nv.dot(p.sub(c)) < 0) { const ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const s = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s; } for (let q = 0; q < nr.count; q++) nr.setXYZ(q, -nr.getX(q), -nr.getY(q), -nr.getZ(q)); } }
  return g;
}
/** Rohr entlang Punkten (mm) mit Radius r(t, winkel); ref legt die Lage des Querschnitts fest, fx/fy stauchen ihn */
function sweep(pts, radius, { segs = 48, radial = 20, ref = V(0, 0, 1), fx = 1, fy = 1, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  const rings = [];
  for (let i = 0; i <= (closed ? segs - 1 : segs); i++) {
    const t = i / segs, P = curve.getPointAt(t), T = curve.getTangentAt(t);
    const N = ref.clone().addScaledVector(T, -T.dot(ref)); if (N.lengthSq() < 1e-8) N.set(1, 0, 0); N.normalize();
    const B = V(0, 0, 0).crossVectors(T, N), ring = [];
    for (let j = 0; j < radial; j++) { const a = j / radial * Math.PI * 2, r = typeof radius === 'function' ? radius(t, a) : radius; ring.push(P.clone().addScaledVector(N, Math.cos(a) * r * fx).addScaledVector(B, Math.sin(a) * r * fy)); }
    rings.push(ring);
  }
  return loft(rings, { wrap: closed });
}
/** Canvas-Textur, gezeichnet im UV-Raum (0,0 unten links wie die Geometrie) */
function uvTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.translate(0, h); g.scale(1, -1); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const shade = (hex, f) => { const c = new THREE.Color(hex); return '#' + c.multiplyScalar(f).getHexString(); };
const tint = (hex, k) => { const c = new THREE.Color(hex); c.lerp(new THREE.Color('#ffffff'), k); return '#' + c.getHexString(); };
function stitch(g, pts, color, w = 1.4, dash = [5, 4]) { g.save(); g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore(); }

/* Gewebe (Köperbindung) als Relief – kachelbar, wird je Material mit eigener Wiederholung genutzt */
const weave = () => memo('weave', () => pixelTex(256, 256, (x, y) => {
  const tw = Math.sin((x + y * 0.5) * Math.PI * 2 / 8) * 0.5 + 0.5, cross = Math.sin(y * Math.PI * 2 / 4) * 0.25;
  return Math.max(0, Math.min(255, 128 + tw * 70 + cross * 40 + (vnoise(x / 3, y / 3, 86, 86, 3) - 0.5) * 60));
}, { srgb: false, gray: true }));
const ribTex = () => memo('rib', () => pixelTex(64, 64, (x) => 128 + Math.sin(x * Math.PI * 2 / 8) * 100, { srgb: false, gray: true }));
function fabric(name, map, { repeat = [30, 40], color = '#ffffff', rib = false } = {}) {
  const bump = (rib ? ribTex() : weave()).clone(); bump.needsUpdate = true; bump.repeat.set(...repeat);
  return new THREE.MeshPhysicalMaterial({ name, map, color, bumpMap: bump, bumpScale: rib ? 1.6 : 0.7, roughness: 0.9, metalness: 0, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#9aa3b5'), side: THREE.DoubleSide });
}

/* ---------- 2. Arbeitsjacke auf Holzbügel ----------
   Lokales System: Schultern entlang x, Vorderseite +z, Halsansatz y ≈ 0. Der Bügel bestimmt die Schulterlinie,
   der Rumpf hängt als abgeflachter Schlauch mit senkrechten Falten darunter, die Ärmel fallen leicht nach vorn. */
const HW = 205;                                                          // halbe Bügelbreite
const shoulderY = x => -12 - 44 * Math.pow(Math.min(1, Math.abs(x) / HW), 1.6);
function jacketGeo() {
  return memo('jkGeo', () => {
    const N = 64, Mr = 80, rings = [], us = [];
    for (let i = 0; i < N; i++) {
      const s = Math.pow(i / (N - 1), 1.35), y = lerp(-9, -742, s);
      // Schulterlinie folgt dem Bügel (3 mm Stoff darüber), darunter Brust → Saum
      let a = y > -53 ? Math.max(74, (HW + 7) * Math.pow(Math.max(0, (-9 - y) / 44), 0.625)) : HW + 7 + 10 * sm(-53, -150, y) - 8 * sm(-560, -742, y);
      // Tiefe: auf dem Bügel flach (Stoff liegt auf), zur Brust hin voller, unten leicht eingezogen
      const b = lerp(22, 50, sm(-9, -140, y)) + 8 * Math.sin(Math.PI * sm(-90, -742, y)) - 4 * sm(-700, -742, y);
      const amp = 0.012 + 0.055 * sm(-140, -720, y);
      const ring = [];
      for (let j = 0; j < Mr; j++) {
        const th = j / Mr * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
        let x = a * spow(c, 0.78), z = b * spow(sn, 0.78);
        const w = Math.sin(th * 6 + 0.7) * 0.5 + Math.sin(th * 11 + 2.3 + y * 0.004) * 0.3 + Math.sin(th * 3 + 1.1) * 0.2;
        z += Math.sign(sn) * b * amp * w * 2.4 * Math.pow(Math.abs(sn), 0.6);
        x += Math.sign(c) * a * amp * 0.25 * w * Math.abs(c);
        if (y < -715) { const k = sm(-715, -742, y); x *= 1 - 0.03 * k; z *= 1 - 0.08 * k; }   // Bündchen zieht leicht ein
        ring.push(V(x, y, z));
      }
      rings.push(ring); us.push(s);
    }
    const torso = loft(rings, { us });
    // Ärmel: von der Schulter leicht nach vorn fallend, Falten an Ellenbogen und Bündchen
    // Ärmel beginnt als schmale Kugel in der Schulter (verdeckt im Rumpf) und tritt darunter voll heraus
    // Querschnitt oval: flach zur Vorder-/Rückseite (z), oben noch flacher – der Ärmel legt sich an die Schulter an
    const sleeve = side => sweep([V(side * 194, -70, 2), V(side * 212, -170, 12), V(side * 217, -360, 24), V(side * 212, -540, 34), V(side * 203, -650, 40)], (t, a) => {
      const R = lerp(62, 46, Math.pow(t, 0.8)) * (0.35 + 0.65 * sm(0, 0.12, t));
      const rz = R * lerp(0.38, 0.74, sm(0, 0.45, t)), rx = R * 0.88;
      let r = 1 / Math.hypot(Math.cos(a) / rz, Math.sin(a) / rx);
      r *= 1 + 0.05 * Math.sin(a * 4 + t * 9) * t - 0.07 * Math.exp(-(((t - 0.52) / 0.05) ** 2)) + 0.045 * Math.sin(t * 46) * sm(0.72, 0.95, t);
      return r;
    }, { segs: 56, radial: 28, ref: V(0, 0, 1) });
    const cuff = side => sweep([V(side * 203, -646, 40), V(side * 202, -672, 40.5), V(side * 201, -698, 41)], 42, { segs: 6, radial: 28, ref: V(0, 0, 1), fx: 0.74, fy: 0.88 });
    // Stehkragen, vorn offen, oben mit umgelegter Kante
    const collar = (() => {
      const rr = [], gap = 0.24;
      for (const [y, a, b, dz] of [[-20, 76, 30, 0], [0, 70, 29, -2], [18, 66, 28, -5], [26, 65, 27.5, -7]]) {
        const ring = []; for (let j = 0; j <= 48; j++) { const th = Math.PI / 2 + gap + j / 48 * (Math.PI * 2 - 2 * gap); ring.push(V(a * Math.cos(th), y, b * Math.sin(th) + dz)); } rr.push(ring);
      }
      return loft(rr, { closed: false });
    })();
    const collarEdge = sweep(Array.from({ length: 25 }, (_, j) => { const th = Math.PI / 2 + 0.24 + j / 24 * (Math.PI * 2 - 0.48); return V(65 * Math.cos(th), 26, 27.5 * Math.sin(th) - 7); }), 3.2, { segs: 60, radial: 10, ref: V(0, 1, 0) });
    return { torso, sleeveR: sleeve(1), sleeveL: sleeve(-1), cuffR: cuff(1), cuffL: cuff(-1), collar, collarEdge };
  });
}
function hangerGeo() {
  return memo('hanger', () => {
    const s = new THREE.Shape(), top = [], bot = [];
    for (let x = -HW; x <= HW + 0.1; x += 8) { top.push([x, shoulderY(x) - 4]); bot.push([x, shoulderY(x) - 4 - (27 - 11 * Math.pow(Math.abs(x) / HW, 1.4))]); }
    s.moveTo(...top[0]); top.forEach(p => s.lineTo(...p));
    s.quadraticCurveTo(HW + 8, (top[top.length - 1][1] + bot[bot.length - 1][1]) / 2, ...bot[bot.length - 1]);
    for (let i = bot.length - 1; i >= 0; i--) s.lineTo(...bot[i]);
    s.quadraticCurveTo(-HW - 8, (top[0][1] + bot[0][1]) / 2, ...top[0]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 11, bevelEnabled: true, bevelThickness: 2.6, bevelSize: 2.4, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -5.5); g.scale(0.001, 0.001, 0.001);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1000, uv.getY(i) / 250);
    const hook = sweep([V(0, -16, 0), V(0, 20, 0), V(0, 58, 0), V(2, 72, 0), V(10, 86, 0), V(22, 92, 0), V(34, 88, 0), V(42, 76, 0), V(42, 64, 0), V(37, 56, 0)], 2.4, { segs: 60, radial: 12, ref: V(0, 0, 1) });
    const nut = new THREE.CylinderGeometry(MM(6), MM(6.5), MM(14), 20); nut.translate(0, MM(-10), 0);
    return { bar: g, hook, nut };
  });
}
function jacketMats(color, accent) {
  return memo('jkMat' + color + accent, () => {
    const dark = shade(color, 0.62), stitchC = tint(color, 0.28), refl = '#C9CED4';
    // Rumpf: U = Höhe (0 Hals → 1 Saum), V = Umfang (0 rechte Seite, 0.25 vorn, 0.5 links, 0.75 hinten)
    const body = uvTex(1024, 1024, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      g.fillStyle = accent; g.fillRect(0, 0, 0.12 * w, h);                                     // Schulterpasse
      stitch(g, [[0.12 * w, 0], [0.12 * w, h]], stitchC); stitch(g, [[0.126 * w, 0], [0.126 * w, h]], stitchC);
      g.fillStyle = refl; g.fillRect(0.405 * w, 0, 0.032 * w, h);                               // Reflexstreifen
      g.fillStyle = 'rgba(255,255,255,.18)'; for (let y = 0; y < h; y += 3) g.fillRect(0.405 * w, y, 0.032 * w, 1);
      for (const v of [0, 0.5, 1]) stitch(g, [[0, v * h], [w, v * h]], shade(color, 0.75), 1.2);  // Seitennähte
      // Brust- und Seitentaschen beidseits des Reißverschlusses
      for (const [u0, u1, v0, v1] of [[0.2, 0.33, 0.16, 0.225], [0.2, 0.33, 0.275, 0.34], [0.6, 0.78, 0.13, 0.215], [0.6, 0.78, 0.285, 0.37]]) {
        g.fillStyle = shade(color, 0.93); g.fillRect(u0 * w, v0 * h, (u1 - u0) * w, (v1 - v0) * h);
        g.fillStyle = shade(color, 0.82); g.fillRect(u0 * w, v0 * h, 0.035 * w, (v1 - v0) * h);    // Patte
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect((u0 + 0.035) * w, v0 * h, 2, (v1 - v0) * h);
        stitch(g, [[u0 * w + 3, v0 * h + 3], [u1 * w - 3, v0 * h + 3], [u1 * w - 3, v1 * h - 3], [u0 * w + 3, v1 * h - 3], [u0 * w + 3, v0 * h + 3]], stitchC, 1.2);
      }
      // Reißverschluss vorn mit Zähnen und Schieber
      g.fillStyle = '#121417'; g.fillRect(0, 0.244 * h, w, 0.012 * h);
      g.fillStyle = '#5a5f66'; for (let x = 0; x < w; x += 3) g.fillRect(x, 0.2465 * h, 1.4, 0.007 * h);
      stitch(g, [[0, 0.24 * h], [w, 0.24 * h]], stitchC, 1.2); stitch(g, [[0, 0.26 * h], [w, 0.26 * h]], stitchC, 1.2);
      g.fillStyle = '#2b2e33'; g.fillRect(0.02 * w, 0.241 * h, 0.03 * w, 0.018 * h);
      // Bündchen unten (Rippstrick)
      g.fillStyle = dark; g.fillRect(0.955 * w, 0, 0.045 * w, h);
      g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < h; y += 4) g.fillRect(0.955 * w, y, 0.045 * w, 1.5);
    });
    const sleeve = uvTex(512, 256, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      g.fillStyle = accent; g.fillRect(0, 0, 0.11 * w, h); stitch(g, [[0.11 * w, 0], [0.11 * w, h]], stitchC, 1.2);
      g.fillStyle = refl; g.fillRect(0.6 * w, 0, 0.045 * w, h); g.fillStyle = 'rgba(255,255,255,.18)'; for (let y = 0; y < h; y += 3) g.fillRect(0.6 * w, y, 0.045 * w, 1);
      stitch(g, [[0, 0.5 * h], [w, 0.5 * h]], shade(color, 0.75), 1.2);
    });
    const plain = uvTex(16, 16, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); });
    return {
      body: fabric('Jackenstoff', body, { repeat: [26, 50] }),
      sleeve: fabric('Jackenstoff Ärmel', sleeve, { repeat: [24, 12] }),
      collar: fabric('Kragen', plain, { color: accent, repeat: [10, 4] }),
      rib: fabric('Rippstrick', plain, { color: dark, repeat: [16, 1], rib: true }),
      inner: new THREE.MeshStandardMaterial({ name: 'Futter', color: shade(color, 0.35), roughness: 0.95, side: THREE.DoubleSide }),
    };
  });
}
function jacketRaw(color, accent) {
  const g = new THREE.Group(); g.name = 'Arbeitsjacke auf Bügel';
  const geo = jacketGeo(), mat = jacketMats(color, accent), hg = hangerGeo();
  const add = (gg, m, name) => { const o = new THREE.Mesh(gg, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; g.add(o); return o; };
  add(geo.torso, mat.body, 'Jacke'); add(geo.sleeveR, mat.sleeve, 'Ärmel'); add(geo.sleeveL, mat.sleeve, 'Ärmel');
  add(geo.cuffR, mat.rib); add(geo.cuffL, mat.rib); add(geo.collar, mat.collar, 'Kragen'); add(geo.collarEdge, mat.collar);
  // Ärmelöffnungen und Halsausschnitt dunkel (Futter)
  const disc = memo('jkDisc', () => new THREE.CircleGeometry(MM(40), 24));
  for (const sd of [1, -1]) { const d = add(disc, mat.inner); d.position.set(MM(sd * 201), MM(-699), MM(41)); d.rotation.x = Math.PI / 2; d.scale.set(0.88, 0.74, 1); }
  const neck = add(memo('jkNeck', () => new THREE.CircleGeometry(MM(66), 32)), mat.inner); neck.position.set(0, MM(-8), MM(-2)); neck.rotation.x = -Math.PI / 2; neck.scale.set(1.08, 0.4, 1);
  add(hg.bar, woodMaterial('buche'), 'Kleiderbügel'); add(hg.hook, M.chrome, 'Bügelhaken'); add(hg.nut, M.chrome);
  g.userData.hookTop = V(22, 89.6, 0);   // Innenseite des Hakens – liegt auf der Kleiderstange auf
  return g;
}

/* ---------- 3. Schutzhelm (EN 397) ----------
   Schale als Ellipsoid, drei Längsrippen, Schirm vorn ausgezogen, hinten kurzer Nackenschirm,
   Zubehörschlitze seitlich, Innenausstattung (Kopfband, Kreuzbänder, Drehrad hinten). Unterkante y = 0, vorn +z. */
const HA = 104, HH = 134, HC = 128, HY = 22;
function helmetGeo() {
  return memo('hmGeo', () => {
    const shell = new THREE.SphereGeometry(1, 80, 32, 0, Math.PI * 2, 0, Math.PI * 0.555); shell.scale(MM(HA), MM(HH), MM(HC)); shell.translate(0, MM(HY), 0);
    const ra = HA * 0.985, rc = HC * 0.985, prof = [[-0.06, 6.5], [0.3, 4.6], [0.72, 1.8], [0.95, -0.2], [1, -1.8], [0.96, -3.6], [0.72, -3.2], [0.3, -1.7], [-0.06, -0.8]];
    const rings = [];
    for (let i = 0; i < 160; i++) {
      const th = i / 160 * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
      const B = V(ra * c, 0, rc * sn), D = V(c / ra, 0, sn / rc).normalize();
      const ext = 9 + 46 * Math.pow(Math.max(0, sn), 3) + 14 * Math.pow(Math.max(0, -sn), 2.5), droop = 3 + 10 * Math.pow(Math.max(0, sn), 2);
      rings.push(prof.map(([t, y]) => B.clone().addScaledVector(D, t * ext).add(V(0, y - droop * Math.pow(Math.max(0, t), 1.5), 0))));
    }
    const brim = loft(rings, { wrap: true });
    const surf = (x, z, off = 0) => { const q = 1 - (x / HA) ** 2 - (z / HC) ** 2; return HY + HH * Math.sqrt(Math.max(0, q)) + off; };
    const ridge = (x, r, k) => { const zMax = HC * Math.sqrt(Math.max(0, 1 - (x / HA) ** 2)) * k; const pts = []; for (let i = 0; i <= 14; i++) { const z = lerp(-zMax, zMax * 0.92, i / 14); pts.push(V(x, surf(x, z, 1), z)); } return sweep(pts, t => r * Math.pow(Math.sin(Math.PI * t), 0.35), { segs: 64, radial: 16, ref: V(1, 0, 0), fy: 0.5 }); };
    const ridges = [ridge(0, 9, 0.94), ridge(36, 5.5, 0.86), ridge(-36, 5.5, 0.86)];
    const band = new THREE.TorusGeometry(1, 0.07, 10, 72); band.rotateX(Math.PI / 2); band.scale(MM(HA * 0.84), MM(130), MM(HC * 0.82)); band.translate(0, MM(20), 0);
    const strap = (ang) => { const pts = []; for (let i = 0; i <= 10; i++) { const t = lerp(-0.86, 0.86, i / 10), x = Math.cos(ang) * t * HA * 0.8, z = Math.sin(ang) * t * HC * 0.8; pts.push(V(x, surf(x, z, -22), z)); } return sweep(pts, 3.5, { segs: 30, radial: 8, ref: V(-Math.sin(ang), 0, Math.cos(ang)), fy: 0.35 }); };
    const knob = new THREE.CylinderGeometry(MM(17), MM(17), MM(13), 28); knob.rotateX(Math.PI / 2); knob.translate(0, MM(10), MM(-HC * 0.8));
    const slot = new THREE.BoxGeometry(MM(5), MM(9), MM(22));
    return { shell, brim, ridges, band, straps: [strap(0.6), strap(-0.6)], knob, slot };
  });
}
const helmetMat = color => memo('hmMat' + color, () => new THREE.MeshPhysicalMaterial({ name: 'Helmschale ABS', color, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.18, side: THREE.DoubleSide }));
function helmetRaw(color) {
  const g = new THREE.Group(); g.name = 'Schutzhelm';
  const geo = helmetGeo(), mat = helmetMat(color);
  const add = (gg, m) => { const o = new THREE.Mesh(gg, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(geo.shell, mat); add(geo.brim, mat); geo.ridges.forEach(r => add(r, mat));
  add(geo.band, M.plasticMatte); geo.straps.forEach(s => add(s, M.plasticMatte)); add(geo.knob, M.plasticBlack);
  for (const sd of [1, -1]) { const s = add(geo.slot, M.plasticMatte); s.position.set(MM(sd * HA * 0.975), MM(13), MM(8)); }
  return g;
}

/* ---------- 4. Sicherheitshalbschuhe (S3) ----------
   Sohle und Schaft als Lofts über die Schuhlänge (Ferse z = 0 → Spitze z = 295). Laufsohle schwarz mit Profil,
   PU-Zwischensohle mit Akzentlinie, Narbenleder mit Textil-Seitenteilen, Zehenschutzkappe, gepolsterter Einstieg,
   Zunge, Ösen und gekreuzte Schnürung mit Schleife, Fersenschlaufe. Linker Schuh = gespiegelter rechter. */
const SL = 295;
const footW = u => {
  const z = u * SL, base = spline([[0, 33], [0.18, 37], [0.38, 33.5], [0.5, 37], [0.68, 49], [0.82, 47], [0.93, 38], [1, 27]], u);
  const rh = 30, rt = 44;
  const fh = z < rh ? Math.sqrt(Math.max(0, 1 - ((rh - z) / rh) ** 2)) : 1, ft = z > SL - rt ? Math.sqrt(Math.max(0, 1 - ((z - (SL - rt)) / rt) ** 2)) : 1;
  return { w: base * fh * ft, fh, ft };
};
const footCx = u => -3 + 7 * Math.sin(Math.PI * u * 0.9);
const soleBot = u => (u > 0.72 ? 20 * ((u - 0.72) / 0.28) ** 2 : 0) + (u < 0.06 ? 5 * (1 - u / 0.06) ** 2 : 0);
const soleH = u => spline([[0, 34], [0.25, 33], [0.55, 22], [0.8, 18], [1, 16]], u);
const upH = u => spline([[0, 92], [0.12, 100], [0.28, 97], [0.42, 84], [0.58, 69], [0.74, 53], [0.88, 41], [1, 30]], u);
const EXP = 2 / 2.7;   // Querschnitt Schaft: Superellipse
function shoeGeo() {
  return memo('shoeGeo', () => {
    const NS = 72;
    const at = i => { const t = i / (NS - 1); return 0.5 - 0.5 * Math.cos(Math.PI * t); };   // dichter an Ferse und Spitze
    // Sohle: abgerundetes Rechteck je Station; UV v = Höhe in der Sohle (für Profil/Zwischensohle/Akzent)
    const soleRings = [], us = [];
    for (let i = 0; i < NS; i++) {
      const u = at(i), { w, fh, ft } = footW(u), cx = footCx(u), yb = soleBot(u), h = soleH(u), W2 = w + 2.5 * Math.min(fh, ft), r = Math.min(6, W2, h / 2), ring = [];
      const corner = (x0, y0, a0) => { for (let k = 0; k <= 4; k++) { const a = a0 + k / 4 * Math.PI / 2; ring.push(V(cx + x0 + Math.cos(a) * r, yb + y0 + Math.sin(a) * r, u * SL)); } };
      corner(W2 - r, h - r, 0); corner(-W2 + r, h - r, Math.PI / 2); corner(-W2 + r, r, Math.PI); corner(W2 - r, r, Math.PI * 1.5);
      soleRings.push(ring); us.push(u * 3.2);
    }
    const sole = loft(soleRings, { us });
    { const p = sole.attributes.position, uv = sole.attributes.uv, cols = soleRings[0].length + 1;
      for (let k = 0; k < p.count; k++) { const i = Math.floor(k / cols), u = at(i); uv.setY(k, clamp01((p.getY(k) * 1000 - soleBot(u)) / soleH(u))); } }
    // Schaft
    const upRings = [], uus = [], NR = 32;
    for (let i = 0; i < NS; i++) {
      const u = at(i), { w, ft } = footW(u), cx = footCx(u), yt = soleBot(u) + soleH(u) - 2.5, H = upH(u) * (0.3 + 0.7 * Math.pow(ft, 0.6)), W = Math.max(0, w), ring = [];
      for (let j = 0; j < NR; j++) { const th = j / (NR - 1) * Math.PI, c = Math.cos(th), s = Math.sin(th); ring.push(V(cx + W * spow(c, EXP), yt + H * Math.pow(s, EXP), u * SL)); }
      upRings.push(ring); uus.push(u);
    }
    const upper = loft(upRings, { closed: false, us: uus });
    // Oberkante/Einstieg: Punkt auf der Schaftoberfläche (seitlicher Anteil q: 0 Mitte, 1 Rand)
    const surfAt = (u, q, side) => { const { w, ft } = footW(u), H = upH(u) * (0.3 + 0.7 * Math.pow(ft, 0.6)), c = Math.pow(q, 1 / EXP), s = Math.sqrt(Math.max(0, 1 - c * c)); return V(footCx(u) + side * w * q, soleBot(u) + soleH(u) - 2.5 + H * Math.pow(s, EXP), u * SL); };
    const collarPts = []; for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, u = 0.21 + 0.15 * Math.cos(a), q = 0.78 * Math.abs(Math.sin(a)); const p = surfAt(u, q, Math.sign(Math.sin(a)) || 1); p.y += 2.5; collarPts.push(p); }
    const collar = sweep(collarPts, 7.5, { segs: 72, radial: 14, ref: V(0, 1, 0), fy: 0.8, closed: true });
    const open = (() => { const s = new THREE.Shape(); collarPts.forEach((p, k) => k ? s.lineTo(p.x, p.z) : s.moveTo(p.x, p.z)); const g = new THREE.ShapeGeometry(s, 4); const pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), z = pos.getY(k); let y = 0, n = 0; for (const p of collarPts) { const d = 1 / (1e-3 + (p.x - x) ** 2 + (p.z - z) ** 2); y += p.y * d; n += d; } pos.setXYZ(k, x / 1000, (y / n - 1) / 1000, z / 1000); }
      g.computeVertexNormals(); return g; })();
    // Zunge (gepolstert) unter der Schnürung
    const tongue = (() => { const rings = []; for (let i = 0; i <= 16; i++) { const u = lerp(0.33, 0.6, i / 16), ring = []; for (let j = 0; j <= 12; j++) { const q = lerp(-0.42, 0.42, j / 12), p = surfAt(u, Math.abs(q), Math.sign(q) || 1); p.y += 2.2 + 2.5 * Math.cos(q / 0.42 * Math.PI / 2) * Math.sin(Math.PI * i / 16); ring.push(p); } rings.push(ring); } return loft(rings, { closed: false }); })();
    // Ösen und Schnürung (über Kreuz), Schleife oben
    const eyes = [], lacePts = [];
    const EU = [0.37, 0.415, 0.46, 0.505, 0.55];
    EU.forEach(u => { for (const sd of [-1, 1]) { const p = surfAt(u, 0.5, sd); p.y += 3.4; eyes.push(p); } });
    const eye = new THREE.TorusGeometry(MM(3.3), MM(1.05), 6, 14);
    const laces = [];
    const lace = (a, b) => { const m = a.clone().lerp(b, 0.5); m.y += 3.2; laces.push(sweep([a, m, b], 1.55, { segs: 12, radial: 6, ref: V(0, 1, 0) })); };
    lace(eyes[0], eyes[1]);
    for (let k = 0; k < EU.length - 1; k++) { lace(eyes[2 * k], eyes[2 * k + 3]); lace(eyes[2 * k + 1], eyes[2 * k + 2]); }
    const top = eyes[eyes.length - 1].clone().lerp(eyes[eyes.length - 2], 0.5); top.y += 4;
    for (const sd of [-1, 1]) {
      laces.push(sweep([top, top.clone().add(V(sd * 12, 6, -4)), top.clone().add(V(sd * 26, 4, -10)), top.clone().add(V(sd * 20, 1, -2)), top.clone().add(V(sd * 4, 2, 2))], 1.55, { segs: 30, radial: 8, ref: V(0, 1, 0) }));   // Schlaufe
      laces.push(sweep([top, top.clone().add(V(sd * 10, -2, 8)), top.clone().add(V(sd * 22, -16, 14)), top.clone().add(V(sd * 30, -34, 10))], 1.55, { segs: 24, radial: 8, ref: V(0, 1, 0) }));   // loses Ende
    }
    const knot = new THREE.SphereGeometry(MM(3.6), 12, 8); knot.translate(MM(top.x), MM(top.y + 1), MM(top.z));
    // Fersenschlaufe
    const pull = (() => { const p = surfAt(0.004, 0, 1), pts = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; pts.push(V(p.x, p.y - 8 + Math.sin(a) * 14, p.z - 3 - Math.cos(a) * 0.5 - Math.sin(a) * 6)); } return sweep(pts, 3.5, { segs: 20, radial: 8, ref: V(1, 0, 0), fy: 0.35 }); })();
    return { sole, upper, collar, open, tongue, eyes, eye, laces, knot, pull };
  });
}
function shoeMats() {
  return memo('shoeMat', () => {
    // Schaft: U = Länge (Ferse → Spitze), V = Querschnitt (0 außen unten, 0.5 oben, 1 innen unten)
    const zones = (g, w, h, rough) => {
      const L = rough ? '#8a8a8a' : '#1C1D20', TX = rough ? '#e0e0e0' : '#3C4047', TOE = rough ? '#b8b8b8' : '#141517', ACC = rough ? '#707070' : '#E7B416', ST = rough ? '#909090' : '#5c5f66';
      g.fillStyle = L; g.fillRect(0, 0, w, h);
      for (const [v0, v1] of [[0.1, 0.36], [0.64, 0.9]]) {                     // Textil-Seitenteile
        g.fillStyle = TX; g.beginPath(); g.moveTo(0.17 * w, v0 * h); g.bezierCurveTo(0.3 * w, (v0 - 0.03) * h, 0.5 * w, (v0 - 0.02) * h, 0.66 * w, (v0 + 0.06) * h); g.lineTo(0.6 * w, v1 * h); g.bezierCurveTo(0.45 * w, (v1 + 0.02) * h, 0.3 * w, (v1 + 0.02) * h, 0.2 * w, v1 * h); g.closePath(); g.fill();
        if (!rough) { g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0.17 * w; x < 0.66 * w; x += 4) for (let y = v0 * h; y < v1 * h; y += 4) g.fillRect(x, y, 2, 2); }
      }
      g.fillStyle = TOE; g.beginPath(); g.moveTo(0.79 * w, 0); for (let k = 0; k <= 20; k++) { const v = k / 20; g.lineTo((0.79 + 0.035 * Math.cos(Math.PI * (v - 0.5))) * w, v * h); } g.lineTo(w, h); g.lineTo(w, 0); g.closePath(); g.fill();
      g.fillStyle = shade(L, 0.8); g.fillRect(0, 0, 0.12 * w, h);                                // Fersenkappe
      g.strokeStyle = ACC; g.lineWidth = rough ? 6 : 5;                                          // Akzentlinie
      for (const v of [0.2, 0.8]) { g.beginPath(); g.moveTo(0.12 * w, v * h); g.bezierCurveTo(0.35 * w, (v + (v < 0.5 ? 0.12 : -0.12)) * h, 0.55 * w, (v + (v < 0.5 ? 0.05 : -0.05)) * h, 0.76 * w, (v + (v < 0.5 ? 0.18 : -0.18)) * h); g.stroke(); }
      if (!rough) { stitch(g, [[0.12 * w, 0], [0.12 * w, h]], ST, 1.3); stitch(g, Array.from({ length: 21 }, (_, k) => [(0.785 + 0.035 * Math.cos(Math.PI * (k / 20 - 0.5))) * w, k / 20 * h]), ST, 1.3); }
    };
    const map = uvTex(1024, 512, (g, w, h) => zones(g, w, h, false));
    const rmap = uvTex(512, 256, (g, w, h) => zones(g, w, h, true), { srgb: false });
    const grain = pixelTex(512, 512, (x, y) => Math.max(0, Math.min(255, 128 + (vnoise(x / 2.2, y / 2.2, 233, 233, 21) - 0.5) * 150 + (vnoise(x / 9, y / 9, 57, 57, 22) - 0.5) * 70)), { srgb: false, gray: true });
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(6, 3);
    const upper = new THREE.MeshPhysicalMaterial({ name: 'Narbenleder', map, roughnessMap: rmap, roughness: 1, bumpMap: grain, bumpScale: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.45, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color('#555a60') });
    // Sohle: U = Länge (Profil wiederholt), V = Höhe (0 Lauffläche … 1 Oberkante Zwischensohle)
    const smap = uvTex(512, 256, (g, w, h) => {
      g.fillStyle = '#3A3D42'; g.fillRect(0, 0, w, h);                                         // PU-Zwischensohle
      g.fillStyle = '#121314'; g.fillRect(0, 0, w, 0.42 * h);                                  // Laufsohle
      g.fillStyle = '#050506'; for (let x = 0; x < w; x += 22) { g.fillRect(x, 0, 9, 0.3 * h); g.fillRect(x + 11, 0.06 * h, 5, 0.22 * h); }
      g.fillStyle = '#000'; g.fillRect(0, 0.42 * h, w, 0.03 * h);
      g.fillStyle = '#E7B416'; g.fillRect(0, 0.64 * h, w, 0.05 * h);                           // Akzent
      g.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 1400; i++) g.fillRect(Math.random() * w, (0.45 + Math.random() * 0.55) * h, 1, 1);
    });
    const sole = new THREE.MeshStandardMaterial({ name: 'Sohle PU/Gummi', map: smap, roughness: 0.82 });
    return {
      upper, sole,
      collar: new THREE.MeshPhysicalMaterial({ name: 'Polster', color: '#2A2C30', roughness: 0.9, sheen: 0.8, sheenColor: new THREE.Color('#6b7078') }),
      lining: new THREE.MeshStandardMaterial({ name: 'Futter', color: '#0B0B0C', roughness: 1, side: THREE.DoubleSide }),
      tongue: new THREE.MeshPhysicalMaterial({ name: 'Zunge', color: '#25272B', roughness: 0.75, sheen: 0.5, sheenColor: new THREE.Color('#5a5f66'), side: THREE.DoubleSide }),
      lace: new THREE.MeshStandardMaterial({ name: 'Schnürsenkel', color: '#1E1F22', roughness: 0.85 }),
      eyelet: new THREE.MeshStandardMaterial({ name: 'Öse', color: '#3a3d42', metalness: 0.85, roughness: 0.35 }),
      pull: new THREE.MeshStandardMaterial({ name: 'Schlaufe', color: '#E7B416', roughness: 0.7 }),
    };
  });
}
function shoe(left = false) {
  const g = new THREE.Group(); g.name = left ? 'Sicherheitsschuh links' : 'Sicherheitsschuh rechts';
  const geo = shoeGeo(), m = shoeMats();
  const add = (gg, mat) => { const o = new THREE.Mesh(gg, mat); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(geo.sole, m.sole); add(geo.upper, m.upper); add(geo.collar, m.collar); add(geo.open, m.lining); add(geo.tongue, m.tongue);
  geo.laces.forEach(l => add(l, m.lace)); add(geo.knot, m.lace); add(geo.pull, m.pull);
  geo.eyes.forEach(p => { const e = add(geo.eye, m.eyelet); e.position.set(MM(p.x), MM(p.y - 1.4), MM(p.z)); e.rotation.x = Math.PI / 2 - 0.25; });
  if (left) g.scale.x = -1;
  return g;
}
/** Paar Sicherheitsschuhe, Spitzen nach +z, Mitte des Paars im Ursprung */
function shoesRaw() {
  const g = new THREE.Group(); g.name = 'Sicherheitsschuhe';
  const r = shoe(false), l = shoe(true);
  r.position.set(MM(58), 0, MM(-SL / 2 + 6)); r.rotation.y = -0.05;
  l.position.set(MM(-58), 0, MM(-SL / 2 - 10)); l.rotation.y = 0.07;
  g.add(r, l); return g;
}

/* ---------- Gebackene Vorlagen ----------
   Jedes Teil wird einmal je Variante gebaut und je Material zu einer Geometrie zusammengefasst (Ärmel, Ösen, Schnürung …
   → wenige Zeichenaufrufe). Alle Abteile und alle späteren Modellwechsel teilen diese Geometrien – kein erneutes Hochladen. */
function bake(key, build) {
  const parts = memo('bake' + key, () => {
    const g = build(); mergeStatic(g);
    return { list: g.children.filter(o => o.isMesh).map(o => { o.geometry.userData.shared = true; return [o.geometry, o.material]; }), name: g.name, data: g.userData };
  });
  const out = new THREE.Group(); out.name = parts.name; Object.assign(out.userData, parts.data);
  for (const [geo, mat] of parts.list) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; out.add(m); }
  return out;
}
export const jacket = ({ color = '#1F2B45', accent = '#5E656D' } = {}) => bake('jk' + color + accent, () => jacketRaw(color, accent));
export const helmet = (color = '#F2F2EE') => bake('hm' + color, () => helmetRaw(color));
export const shoes = () => bake('shoes', shoesRaw);
