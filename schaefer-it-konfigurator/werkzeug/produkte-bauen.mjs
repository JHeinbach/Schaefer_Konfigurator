/* Erzeugt die Produktordner unter produkte/ aus den Definitionen in werkzeug/pakete/ und den Bauteilen in werkzeug/bau/.
   Aufruf: npm run produkte [-- id …]. Bilder unter produkte/<id>/bilder/ bleiben erhalten.
   CAD-Körper (bau/koerper/) bringt jedes Produkt nur mit, wenn eine seiner Ausführungen sie verwendet: dafür baut das Skript jede Auswahlmöglichkeit einmal auf. */
import fs from 'node:fs'; import path from 'node:path'; import { registerHooks } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { evaluate } from '../gemeinsam/engine.js';
registerHooks({ resolve(s, c, n) { return s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c); } });
import { STARTBILDER } from './pakete/startbilder.mjs';
const W = path.dirname(fileURLToPath(import.meta.url)), P = path.join(W, '..', 'produkte'), nur = process.argv.slice(2), { KOERPER: ALLE } = await import('./bau/koerper/liste.js');
const liste = namen => fs.readFileSync(path.join(W, 'bau', 'koerper', 'liste.js'), 'utf8').replace(/KOERPER = \[[^\]]*\]/, `KOERPER = [${namen.map(n => `'${n}'`).join(', ')}]`);
/** Körper aller Ausführungen: Startauswahl, jeder Wert jedes Merkmals zu jedem Wert des ersten Merkmals, dazu 150 gewürfelte Ausführungen und die „proben“ aus def.mjs (Pläne aus unsichtbaren Merkmalen) */
async function gebraucht(z, d, proben = []) {
  const { default: mach } = await import(pathToFileURL(path.join(z, 'aufbau.js')).href), { jedesTeil } = await import(pathToFileURL(path.join(z, 'bau', 'kern.js')).href), l = new Set(), werte = c => (c.internal ? [d.start?.[c.id] ?? c.default ?? ''] : c.type === 'quantity' ? [c.min, c.max] : c.type === 'text' ? [''] : c.values.map(v => v.id)), [c0, ...cs] = d.characteristics, start = d.start || {}; let w = {}, saat = 11; const pk = mach({ def: d, esc: String, werte: () => w }), wuerfel = n => (saat = (saat * 1103515245 + 12345) % 2147483648, (saat >>> 12) % n);
  const auswahl = [start, ...proben.map(p => ({ ...start, ...p })), ...werte(c0).flatMap(v0 => cs.flatMap(c => werte(c).map(v => ({ ...start, ...(c0.values?.find(x => x.id === v0)?.vorgaben || {}), [c0.id]: v0, [c.id]: v })))), ...Array.from({ length: 150 }, () => Object.fromEntries(d.characteristics.map(c => { const x = werte(c); return [c.id, x[wuerfel(x.length)]]; })))];
  for (const a of auswahl) { w = evaluate(d, a).values; jedesTeil(pk.aufbauen(null, w), t => { if (t.cad) l.add(t.cad.id); }); } return ALLE.filter(n => l.has(n));
}
/** Nicht mehr gebrauchte Bauteildateien löschen, auch in Unterordnern; leere Unterordner entfallen. bau/koerper/ hat eigene Regeln */
function aufraeumen(ordner, gebrauchte, rel = '') {
  for (const e of fs.readdirSync(path.join(ordner, rel), { withFileTypes: true })) { const n = rel ? `${rel}/${e.name}` : e.name; if (n === 'koerper') continue;
    if (!e.isDirectory()) { if (!gebrauchte.has(n)) fs.rmSync(path.join(ordner, n)); continue; } aufraeumen(ordner, gebrauchte, n); if (!fs.readdirSync(path.join(ordner, n)).length) fs.rmdirSync(path.join(ordner, n)); }
}
for (const id of fs.readdirSync(path.join(W, 'pakete')).filter(n => fs.existsSync(path.join(W, 'pakete', n, 'def.mjs')) && (!nur.length || nur.includes(n)))) {
  const q = path.join(W, 'pakete', id), z = path.join(P, id), { default: d, proben } = await import(pathToFileURL(path.join(q, 'def.mjs')).href);
  fs.mkdirSync(path.join(z, 'bau'), { recursive: true }); fs.mkdirSync(path.join(z, 'modelle'), { recursive: true });
  // Nur gebrauchte Bauteile beilegen: Verweise ab aufbau.js verfolgen
  const code = fs.readFileSync(path.join(q, 'aufbau.js'), 'utf8'), gesehen = new Set(), folgen = (t, ort) => { for (const [, f] of t.matchAll(/from '(\.\.?\/[^']+)'/g)) { const n = path.posix.join(ort, f).replace(/^bau\//, ''); if (gesehen.has(n)) continue; gesehen.add(n); folgen(fs.readFileSync(path.join(W, 'bau', n), 'utf8'), path.posix.join('bau', path.posix.dirname(n))); } }; folgen(code, ''); // Verweise gelten ab dem Ordner der Datei (bau/, bau/technik/, bau/planbar/ …)
  aufraeumen(path.join(z, 'bau'), gesehen); fs.mkdirSync(path.join(z, 'bau', 'koerper'), { recursive: true });
  for (const n of gesehen) { fs.mkdirSync(path.dirname(path.join(z, 'bau', n)), { recursive: true }); fs.copyFileSync(path.join(W, 'bau', n), path.join(z, 'bau', n)); } fs.writeFileSync(path.join(z, 'aufbau.js'), code); fs.copyFileSync(path.join(W, 'pakete', 'rechenzentrum.glb'), path.join(z, 'modelle', 'rechenzentrum.glb'));
  const bilder = path.join(z, 'bilder'), da = new Set(fs.existsSync(bilder) ? fs.readdirSync(bilder).map(n => 'bilder/' + n) : []), def = { id, adresse: id, ...d };
  def.startseite = (STARTBILDER[id] || []).map(([n, text, werte]) => ({ bild: `bilder/start-${n}.webp`, text, werte })).filter(s => da.has(s.bild)); fs.writeFileSync(path.join(z, 'produkt.json'), JSON.stringify(def, null, 1) + '\n');
  const kp = await gebraucht(z, def, proben), soll = new Set(['liste.js', ...kp.flatMap(n => [`${n}.json`, `${n}-step.json`])]), kz = path.join(z, 'bau', 'koerper'); for (const n of fs.readdirSync(kz)) if (!soll.has(n)) fs.rmSync(path.join(kz, n)); for (const n of soll) if (n !== 'liste.js') fs.copyFileSync(path.join(W, 'bau', 'koerper', n), path.join(kz, n)); fs.writeFileSync(path.join(kz, 'liste.js'), liste(kp));
  console.log(`${id}: ${def.characteristics.length} Merkmale, ${def.rules.length} Regeln, ${def.positions.reduce((s, p) => s + (p.rows?.length || 1), 0)} Artikel, ${gesehen.size} Bauteildateien, ${kp.length} CAD-Körper`);
}
