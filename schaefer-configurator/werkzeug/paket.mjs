/* =====================================================================
   Werkzeug für Produktpakete
   ---------------------------------------------------------------------
   npm run paket -- neu <ordner>            Gerüst für ein neues Produkt anlegen (Kopie von beispiele/materialschrank)
   npm run paket -- modell <datei.glb>      Teile, Maße und Werkstoffe anzeigen
   npm run paket -- verkleinern <ein> <aus> Modell für das Web aufbereiten (auch Draco-Dateien); Namen und Teile bleiben
   npm run paket -- pruefen <ordner>        gleiche Prüfung wie beim Hochladen
   npm run paket -- packen <ordner>         prüfen und als ZIP neben den Ordner legen
   Die Modell-Befehle brauchen die Entwickler-Abhängigkeiten (npm ci ohne --omit=dev).
   Inhalt: 1. Ordner lesen und prüfen  2. Modell lesen und verkleinern  3. Befehle
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { paketPruefen, endung } from '../gemeinsam/paket.js';
import { writeZip } from '../server/tabellen.js';

// Aufruf: npm run paket -- <befehl> … (package.json). Läuft lokal mit Node, nicht im Server.
const [befehl, a, b] = process.argv.slice(2), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Fehlermeldung ausgeben und mit Code 1 beenden
const ende = t => { console.error(t); process.exit(1); };

/* ---------- 1. Ordner lesen und prüfen ---------- */
// Ordner rekursiv lesen (ohne versteckte Dateien) → Map Pfad → Buffer
function lesen(ordner, rel = '') { const m = new Map(); for (const e of fs.readdirSync(path.join(ordner, rel), { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) for (const [k, v] of lesen(ordner, p)) m.set(k, v); else m.set(p, fs.readFileSync(path.join(ordner, p))); } return m; }
// Wie die Prüfung beim Hochladen (gemeinsam/paket.js + Syntax). Die strengere Namensliste VERBOTEN aus server/produkte.js
// (z. B. location, innerHTML, import()) prüft erst der Server – ein Paket kann hier „in Ordnung“ sein und beim Hochladen scheitern.
function pruefen(ordner) {
  if (!ordner || !fs.existsSync(ordner)) ende('Bitte den Produktordner angeben.');
  const dateien = lesen(ordner), r = paketPruefen(dateien);
  for (const p of dateien.keys()) if (endung(p) === '.js') { try { parse(dateien.get(p).toString('utf8'), { ecmaVersion: 'latest', sourceType: 'module' }); } catch (e) { r.befunde.push({ art: 'fehler', datei: p, text: 'Schreibfehler: ' + e.message }); } }
  for (const x of r.befunde) console.log(`${x.art === 'fehler' ? 'FEHLER ' : 'Hinweis'} ${x.datei ? x.datei + ': ' : ''}${x.text}`);
  const fehler = r.befunde.filter(x => x.art === 'fehler').length;
  console.log(fehler ? `${fehler} Fehler.` : `In Ordnung: ${r.produkt.name} → /${r.produkt.adresse} (${dateien.size} Dateien).`);
  if (fehler) process.exit(1);
  return { dateien, produkt: r.produkt };
}

/* ---------- 2. Modell lesen und verkleinern ---------- */
// gltf-transform mit allen Erweiterungen, Draco zum Lesen alter Dateien, Meshopt zum Lesen und Schreiben
async function io() {
  const [{ NodeIO }, { ALL_EXTENSIONS }, draco, { MeshoptDecoder, MeshoptEncoder }] = await Promise.all([import('@gltf-transform/core'), import('@gltf-transform/extensions'), import('draco3dgltf'), import('meshoptimizer')]);
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco.default.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}
// Größe, Dreiecke, Werkstoffe und Teile (mit Umriss) einer GLB anzeigen
async function modell(datei) {
  const { getBounds } = await import('@gltf-transform/core'), doc = await (await io()).read(datei), z = v => Math.round(v * 1000) / 1000;
  let dreiecke = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) dreiecke += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  console.log(`${path.basename(datei)} · ${(fs.statSync(datei).size / 1048576).toFixed(1)} MB · ${Math.round(dreiecke).toLocaleString('de-DE')} Dreiecke`);
  console.log(`Werkstoffe: ${doc.getRoot().listMaterials().map(m => `${m.getName() || '(ohne Namen)'} ${m.getBaseColorHex?.() ?? JSON.stringify(m.getBaseColorFactor().slice(0, 3).map(z))}`).join(', ') || 'keine'}`);
  console.log('Teile (Umriss in Einheiten der Datei, Achsen der Datei; liegt die Größe um 1000 statt um 1, ist die Datei in mm):');
  const zeile = (n, t) => { const u = getBounds(n), w = n.getMesh() ? ` [${[...new Set(n.getMesh().listPrimitives().map(p => p.getMaterial()?.getName() || '–'))].join(', ')}]` : ''; console.log(`${'  '.repeat(t + 1)}${n.getName() || '(ohne Namen)'}${w}  x ${z(u.min[0])}…${z(u.max[0])}  y ${z(u.min[1])}…${z(u.max[1])}  z ${z(u.min[2])}…${z(u.max[2])}`); if (t < 6) n.listChildren().forEach(k => zeile(k, t + 1)); };
  for (const s of doc.getRoot().listScenes()) s.listChildren().forEach(n => zeile(n, 0));
}
// Doppelte Daten zusammenfassen, Punkte verschweißen, Ungenutztes entfernen, Texturen als WebP mit höchstens 2048 × 2048 px,
// Geometrie mit Meshopt (Stufe „medium“) komprimieren. Größere Texturen = schärfer, aber längere Ladezeit auf dem Telefon.
async function verkleinern(ein, aus) {
  const f = await import('@gltf-transform/functions'), { MeshoptEncoder } = await import('meshoptimizer'), { default: sharp } = await import('sharp'), i = await io(), doc = await i.read(ein);
  for (const x of doc.getRoot().listExtensionsUsed()) if (x.extensionName === 'KHR_draco_mesh_compression') x.dispose();
  await doc.transform(f.dedup(), f.weld(), f.prune({ keepLeaves: true }), f.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048] }), f.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await i.write(aus, doc); console.log(`${(fs.statSync(ein).size / 1048576).toFixed(1)} MB → ${(fs.statSync(aus).size / 1048576).toFixed(1)} MB: ${aus}`);
}

/* ---------- 3. Befehle ---------- */
if (befehl === 'neu') {
  const id = path.basename(a || ''); if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(id)) ende('Bitte einen Ordnernamen aus a–z, 0–9 und Bindestrich angeben.'); if (fs.existsSync(a)) ende(`${a} gibt es schon.`);
  fs.cpSync(path.join(ROOT, 'beispiele', 'materialschrank'), a, { recursive: true }); const f = path.join(a, 'produkt.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); fs.writeFileSync(f, JSON.stringify({ ...d, id, adresse: id, name: id }, null, 2) + '\n'); console.log(`Angelegt: ${a}. Weiter mit docs/PRODUKTPAKET.md.`);
} else if (befehl === 'modell' && a) await modell(a);
else if (befehl === 'verkleinern' && a && b) await verkleinern(a, b);
else if (befehl === 'pruefen') pruefen(a);
else if (befehl === 'packen') { const { dateien, produkt } = pruefen(a), ziel = `${path.resolve(a)}.zip`; fs.writeFileSync(ziel, writeZip(Object.fromEntries([...dateien].map(([p, x]) => [`${produkt.id}/${p}`, x])))); console.log('Fertig zum Hochladen: ' + ziel); }
else ende('Befehle: neu <ordner> · modell <datei.glb> · verkleinern <ein.glb> <aus.glb> · pruefen <ordner> · packen <ordner>');
