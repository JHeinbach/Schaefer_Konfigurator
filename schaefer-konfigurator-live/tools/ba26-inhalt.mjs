/* =====================================================================
   SCHÄFER Konfigurator Live – Beispielbestückung für den Kleiderspind KL26
   ---------------------------------------------------------------------
   Fasst die Beispielbestückung zu einer kompakten Datei zusammen: public/assets/modelle/ba26-inhalt.glb
     • Poly Haven (polyhaven.com, Lizenz CC0 – frei nutzbar, ohne Namensnennung): garden_gloves_01 (Arbeitshandschuhe) → „handschuhe“
     • eigene Modelle: tools/ba26-jacke.py (Arbeitsjacke auf Kleiderbügel als Stoffsimulation → „jacke-warn“, „jacke-dunkel“,
       „buegel“, „haken“; Schutzhelm → „helm“), tools/ba26-schuhe.py (Arbeitsschuhe → „schuhe“)
   Die Stoffe der Jacke (Farbflächen, Reflexstreifen, Nähte, Reißverschluss, Taschen) zeichnet dieses Werkzeug auf den Schnitt.
   Texturen als WebP, Geometrie verlustfrei verdichtet (meshopt).
   Inhalt
     1. Aufruf  2. Quellen lesen und aufräumen  3. Jackenstoff zeichnen  4. Jacke, Helm und Schuhe übernehmen  5. Verkleinern und schreiben
   Aufruf: node tools/ba26-inhalt.mjs <ordner-mit-polyhaven-gltf> <ordner-aus-ba26-jacke.py> <ordner-aus-ba26-schuhe.py> [ziel.glb]
     Erwartet <ordner>/garden_gloves_01/garden_gloves_01_1k.gltf (Download: https://polyhaven.com/a/garden_gloves_01, glTF 1k)
   ===================================================================== */
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, reorder, textureCompress, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

/* ---------- 1. Aufruf ---------- */
const [quelle, eigen, schuhe, ziel = 'public/assets/modelle/ba26-inhalt.glb'] = process.argv.slice(2);
if (!quelle || !eigen || !schuhe) { console.error('Aufruf: node tools/ba26-inhalt.mjs <polyhaven-ordner> <jacke-ordner> <schuhe-ordner> [ziel.glb]'); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/* ---------- 2. Quellen ---------- */
const doc = await io.read(path.join(quelle, 'garden_gloves_01', 'garden_gloves_01_1k.gltf'));
const root = doc.getRoot(), szene = root.listScenes()[0];
const hs = doc.createNode('handschuhe');
for (const n of [...szene.listChildren()]) { szene.removeChild(n); hs.addChild(n); }
szene.addChild(hs);
function uebernehmen(quellDoc) { mergeDocuments(doc, quellDoc); const s = root.listScenes().at(-1), k = [...s.listChildren()]; k.forEach(n => s.removeChild(n)); s.dispose(); return k; }

/* ---------- 3. Jackenstoff zeichnen (Schnitt in Metern → Bild; links Vorderteil, rechts Rückenteil) ---------- */
const BW = 2560, BH = 931, PX = BW / 2 / 1.1;
const X = x => (x + 0.55) * PX, Y = y => BH - (y + 0.72) * PX;
const vieleck = (pts, f, extra = '') => `<polygon points="${pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}" fill="${f}" ${extra}/>`;
const beide = (pts, f, extra) => vieleck(pts, f, extra) + vieleck(pts.map(([x, y]) => [-x, y]), f, extra);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const AUSSEN = [[0.30, -0.175], [0.51, -0.595]], INNEN = [[0.262, -0.245], [0.385, -0.64]];
const aermel = (t0, t1) => [lerp(...AUSSEN, t0), lerp(...AUSSEN, t1), lerp(...INNEN, t1), lerp(...INNEN, t0)];
const naht = (pts, f, o = 0.55) => [1, -1].map(s => `<polyline points="${pts.map(([x, y]) => `${X(x * s).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}" fill="none" stroke="${f}" stroke-opacity="${o}" stroke-width="1.6" stroke-dasharray="4.2 2.4"/>`).join('');
const kante = (pts, o = 0.4) => [1, -1].map(s => `<polyline points="${pts.map(([x, y]) => `${X(x * s).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="2.6"/>`).join('');
const STREIFEN = [[-0.36, -0.31], [-0.50, -0.45]];
function reflex(f) {
  let s = STREIFEN.map(([u, o]) => vieleck([[-0.272, u], [0.272, u], [0.272, o], [-0.272, o]], f)).join('');
  s += beide(aermel(0.16, 0.28), f) + beide(aermel(0.52, 0.64), f);
  return s + beide([[0.115, 0], [0.163, 0], [0.163, -0.31], [0.115, -0.31]], f);
}
function seite(v, vorn) {
  let s = vieleck([[-0.55, 0.08], [0.55, 0.08], [0.55, -0.72], [-0.55, -0.72]], v.grund);
  if (v.schulter) s += vieleck([[-0.33, 0.0], [0.33, 0.0], [0.33, -0.15], [0, -0.17], [-0.33, -0.15]], v.schulter) + naht([[0, -0.176], [0.33, -0.156]], v.faden) + (v.paspel ? `<polyline points="${[[-0.33, -0.15], [0, -0.17], [0.33, -0.15]].map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}" fill="none" stroke="${v.paspel}" stroke-width="4"/>` : '');
  if (v.unten) s += vieleck([[-0.32, -0.56], [0.32, -0.56], [0.32, -0.72], [-0.32, -0.72]], v.unten) + beide(aermel(0.74, 1.12), v.unten);
  s += vieleck([[-0.1, 0.08], [0.1, 0.08], [0.092, 0.0], [-0.092, 0.0]], v.kragen);
  if (v.reflex) {
    s += reflex('#C9CDCF');
    for (const [u, o] of STREIFEN) for (const y of [u + 0.003, o - 0.003]) s += naht([[0, y], [0.272, y]], '#5b6063', 0.7);
    for (const x of [0.118, 0.16]) s += naht([[x, 0], [x, -0.31]], '#5b6063', 0.7);
  }
  // Nähte: Ärmelansatz, Saum, Kragenansatz, Bündchen
  s += kante([[0.232, -0.06], [0.245, -0.15], [0.268, -0.255]]) + naht([[0.224, -0.06], [0.237, -0.15], [0.26, -0.255]], v.faden);
  s += kante([[0, -0.676], [0.3, -0.676]], 0.3) + naht([[0, -0.682], [0.3, -0.682]], v.faden) + kante([[0, 0.0], [0.092, 0.0]], 0.45) + naht([[0, -0.007], [0.1, -0.007]], v.faden);
  s += kante([lerp(...AUSSEN, 0.9), lerp(...INNEN, 0.9)], 0.35);
  if (!vorn) return s + `<rect x="${X(-0.035)}" y="${Y(0.03)}" width="${0.07 * PX}" height="${0.022 * PX}" fill="${v.etikett}" rx="2"/>`;
  // Reißverschluss mit Abdeckleiste
  s += `<rect x="${X(-0.026)}" y="${Y(0.08)}" width="${0.052 * PX}" height="${0.8 * PX}" fill="${v.leiste}"/>` + naht([[0.022, 0.06], [0.022, -0.7]], v.faden) + kante([[0.027, 0.06], [0.027, -0.7]], 0.35);
  s += `<rect x="${X(-0.0055)}" y="${Y(0.08)}" width="${0.011 * PX}" height="${0.8 * PX}" fill="#17191b"/><line x1="${X(0)}" y1="0" x2="${X(0)}" y2="${BH}" stroke="#8b9094" stroke-width="5" stroke-dasharray="1.6 1.6"/>`;
  // Brusttasche mit Klappe (rechts), Schubtaschen mit Schrägeingriff
  s += `<g transform="translate(${X(0.06)} ${Y(-0.185)})"><rect width="${0.115 * PX}" height="${0.105 * PX}" fill="${v.tasche}" stroke="#000" stroke-opacity=".35" stroke-width="2" rx="5"/><path d="M0 0h${0.115 * PX}v${0.032 * PX}l-8 8h-${0.115 * PX - 16}l-8 -8z" fill="${v.tasche}" stroke="#000" stroke-opacity=".5" stroke-width="2.4"/><circle cx="${0.0575 * PX}" cy="${0.024 * PX}" r="5" fill="#2a2d30"/></g>`;
  for (const q of [1, -1]) s += `<polyline points="${X(q * 0.215)},${Y(-0.545)} ${X(q * 0.165)},${Y(-0.655)}" stroke="#000" stroke-opacity=".55" stroke-width="5" fill="none"/>`;
  return s + naht([[0.222, -0.545], [0.172, -0.655]], v.faden) + naht([[0.208, -0.545], [0.158, -0.655]], v.faden);
}
const STOFFE = {
  'jacke-warn': { grund: '#E4581A', unten: '#20262E', kragen: '#20262E', leiste: '#CF4C12', tasche: '#D95014', faden: '#FFB088', etikett: '#E8EAEB', reflex: true },
  'jacke-dunkel': { grund: '#3A424B', schulter: '#252B32', kragen: '#252B32', leiste: '#2C333A', tasche: '#333A42', faden: '#9AA4AD', paspel: '#009FE3', etikett: '#009FE3', reflex: false },
};
const gewebe = `<pattern id="g" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4 4 0" stroke="#000" stroke-opacity=".16" stroke-width="1"/><path d="M0 2 2 0M2 4 4 2" stroke="#fff" stroke-opacity=".10" stroke-width="1"/></pattern>`;
async function stoff(v) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="${BH}"><defs>${gewebe}<clipPath id="l"><rect width="${BW / 2}" height="${BH}"/></clipPath></defs><g clip-path="url(#l)">${seite(v, true)}</g><g transform="translate(${BW / 2} 0)"><g clip-path="url(#l)">${seite(v, false)}</g></g><rect width="${BW}" height="${BH}" fill="url(#g)"/></svg>`;
  // Verschattung aus Blender einrechnen (Falten), leicht aufgehellt
  const ao = await sharp(path.join(eigen, 'jacke-ao.png')).removeAlpha().resize(BW, BH).median(3).blur(0.8).linear(0.62, 255 * 0.38).png().toBuffer();
  const rausch = await sharp({ create: { width: BW, height: BH, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 13 } } }).png().toBuffer();
  return sharp(Buffer.from(svg)).removeAlpha().composite([{ input: rausch, blend: 'soft-light' }, { input: ao, blend: 'multiply' }]).webp({ quality: 84 }).toBuffer();
}
// Rauheit (Grün) und Metall (Blau): Reflexstreifen glänzen, Stoff ist matt
async function glanz(v) {
  const m = `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="${BH}"><rect width="${BW}" height="${BH}" fill="rgb(255,232,0)"/>${v.reflex ? [0, BW / 2].map(x => `<g transform="translate(${x} 0)">${reflex('rgb(255,104,70)')}</g>`).join('') : ''}</svg>`;
  return sharp(Buffer.from(m)).removeAlpha().resize(BW / 2).webp({ quality: 80 }).toBuffer();
}

/* ---------- 4. Jacke, Helm und Schuhe übernehmen ---------- */
for (const n of uebernehmen(await io.read(path.join(eigen, 'eigen.glb')))) {
  if (['helm', 'buegel', 'haken'].includes(n.getName())) { szene.addChild(n); continue; }
  if (n.getName() !== 'jacke') { n.dispose(); continue; }
  const basis = n.getMesh();
  const futter = doc.createMaterial('futter').setBaseColorFactor([0.02, 0.023, 0.028, 1]).setRoughnessFactor(0.85).setMetallicFactor(0).setDoubleSided(true);
  for (const [name, v] of Object.entries(STOFFE)) {
    const mat = doc.createMaterial(name).setRoughnessFactor(1).setMetallicFactor(1).setDoubleSided(true)
      .setBaseColorTexture(doc.createTexture(name).setImage(await stoff(v)).setMimeType('image/webp'))
      .setMetallicRoughnessTexture(doc.createTexture(name + '-glanz').setImage(await glanz(v)).setMimeType('image/webp'));
    const mesh = doc.createMesh(name);
    for (const p of basis.listPrimitives()) { const q = p.clone(); q.setMaterial(/futter/.test(p.getMaterial()?.getName() || '') ? futter : mat); mesh.addPrimitive(q); }
    szene.addChild(doc.createNode(name).setMesh(mesh));
  }
  n.dispose();
}
/* ---------- Schuhe: Werkstoffe mit feiner Oberflächenstruktur (kachelbar, 4 cm) ---------- */
async function struktur(art) {
  const n = 512, h = new Float32Array(n * n), zufall = (i => () => { i = (i * 1664525 + 1013904223) >>> 0; return i / 4294967296; })(7);
  if (art === 'leder') {
    // Ledernarbung: Zellen mit weichen Furchen
    const p = Array.from({ length: 620 }, () => [zufall() * n, zufall() * n]), gitter = new Map(), g = 32;
    p.forEach(q => { const k = `${Math.floor(q[0] / g)},${Math.floor(q[1] / g)}`; (gitter.get(k) || gitter.set(k, []).get(k)).push(q); });
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let a = 1e9, b = 1e9; const cx = Math.floor(x / g), cy = Math.floor(y / g), m = n / g;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) for (const q of gitter.get(`${(cx + ox + m) % m},${(cy + oy + m) % m}`) || []) { let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      h[y * n + x] = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 7) * 1.2 + zufall() * 0.08;
    }
  } else for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = art === 'textil' ? 0.5 + 0.5 * Math.sin(x * Math.PI / 8) * Math.sin(y * Math.PI / 8) : zufall() * 0.5 + 0.5 * Math.sin(x * 0.7 + zufall()) * 0.1;
  const px = Buffer.alloc(n * n * 3), kraft = art === 'leder' ? 1.5 : art === 'textil' ? 2 : 0.9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * kraft, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * kraft, l = Math.hypot(dx, dy, 1);
    px[(y * n + x) * 3] = 127.5 - dx / l * 127.5; px[(y * n + x) * 3 + 1] = 127.5 + dy / l * 127.5; px[(y * n + x) * 3 + 2] = 127.5 + 127.5 / l;
  }
  return sharp(px, { raw: { width: n, height: n, channels: 3 } }).webp({ quality: 82 }).toBuffer();
}
const STRUKTUR = { leder: 'leder', kappe: 'rau', sohle: 'rau', textil: 'textil' }, gemacht = {}, heller = new Set();   // heller: im Spindinneren soll das Leder erkennbar bleiben
for (const n of uebernehmen(await io.read(path.join(schuhe, 'schuhe.glb')))) {
  szene.addChild(n);
  n.traverse(k => { for (const p of k.getMesh()?.listPrimitives() || []) { const m = p.getMaterial(), a = STRUKTUR[m.getName()]; if (!heller.has(m) && !/oese|akzent|innen/.test(m.getName())) { heller.add(m); const c = m.getBaseColorFactor(); m.setBaseColorFactor([c[0] * 2.1, c[1] * 2.1, c[2] * 2.05, 1]); } if (a) gemacht[a] = gemacht[a] || { mats: new Set() }, gemacht[a].mats.add(m); } });
}
for (const [art, g] of Object.entries(gemacht)) { const t = doc.createTexture('schuh-' + art).setImage(await struktur(art)).setMimeType('image/webp'); for (const m of g.mats) m.setNormalTexture(t).setNormalScale(art === 'leder' ? 0.55 : 0.7); }
root.setDefaultScene(szene);

/* ---------- 5. Verkleinern und schreiben ---------- */
await doc.transform(prune(), dedup(), unpartition(), weld(), reorder({ encoder: MeshoptEncoder, target: 'performance' }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 86, pattern: /^(?!jacke|schuh)/ }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
doc.getRoot().getAsset().copyright = 'Handschuhe: Poly Haven (polyhaven.com), CC0 · Jacke, Schuhe, Helm: SCHÄFER Konfigurator';
fs.mkdirSync(path.dirname(ziel), { recursive: true });
await io.write(ziel, doc);
console.log('geschrieben:', ziel, (fs.statSync(ziel).size / 1048576).toFixed(2), 'MB', root.listNodes().map(n => n.getName()).join(', '));
