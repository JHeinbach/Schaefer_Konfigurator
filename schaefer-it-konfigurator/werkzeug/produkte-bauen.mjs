/* Erzeugt die Produktordner unter produkte/ aus den Definitionen in werkzeug/pakete/ und den Bauteilen in werkzeug/bau/.
   Aufruf: npm run produkte [-- id …]. Bilder unter produkte/<id>/bilder/ bleiben erhalten. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { STARTBILDER } from './pakete/startbilder.mjs';
const W = path.dirname(fileURLToPath(import.meta.url)), P = path.join(W, '..', 'produkte'), nur = process.argv.slice(2);
for (const id of fs.readdirSync(path.join(W, 'pakete')).filter(n => fs.existsSync(path.join(W, 'pakete', n, 'def.mjs')) && (!nur.length || nur.includes(n)))) {
  const q = path.join(W, 'pakete', id), z = path.join(P, id), { default: d } = await import(pathToFileURL(path.join(q, 'def.mjs')).href);
  fs.mkdirSync(path.join(z, 'bau'), { recursive: true }); fs.mkdirSync(path.join(z, 'modelle'), { recursive: true });
  // Nur gebrauchte Bauteile beilegen: Verweise ab aufbau.js verfolgen
  const code = fs.readFileSync(path.join(q, 'aufbau.js'), 'utf8'), gesehen = new Set(), folgen = (t, ort) => { for (const [, f] of t.matchAll(/from '\.\/([^']+)'/g)) { const n = ort === '' ? f.replace(/^bau\//, '') : f; if (gesehen.has(n)) continue; gesehen.add(n); folgen(fs.readFileSync(path.join(W, 'bau', n), 'utf8'), 'bau'); } }; folgen(code, '');
  for (const n of fs.readdirSync(path.join(z, 'bau'))) if (!gesehen.has(n)) fs.rmSync(path.join(z, 'bau', n));
  for (const n of gesehen) fs.copyFileSync(path.join(W, 'bau', n), path.join(z, 'bau', n)); fs.writeFileSync(path.join(z, 'aufbau.js'), code); fs.copyFileSync(path.join(W, 'pakete', 'rechenzentrum.glb'), path.join(z, 'modelle', 'rechenzentrum.glb'));
  const bilder = path.join(z, 'bilder'), da = new Set(fs.existsSync(bilder) ? fs.readdirSync(bilder).map(n => 'bilder/' + n) : []), def = { id, adresse: id, ...d };
  def.startseite = (STARTBILDER[id] || []).map(([n, text, werte]) => ({ bild: `bilder/start-${n}.webp`, text, werte })).filter(s => da.has(s.bild)); fs.writeFileSync(path.join(z, 'produkt.json'), JSON.stringify(def, null, 1) + '\n'); console.log(`${id}: ${def.characteristics.length} Merkmale, ${def.rules.length} Regeln, ${def.positions.reduce((s, p) => s + (p.rows?.length || 1), 0)} Artikel, ${gesehen.size} Bauteildateien`);
}
