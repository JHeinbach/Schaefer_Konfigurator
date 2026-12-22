/* =====================================================================
   IT-Bauteile – Zukaufteile als CAD-Körper (Griffe, Scharniere, Verschluss, Füße …)
   ---------------------------------------------------------------------
   Gebaut mit OpenCascade in werkzeug/cad/ („npm run cad“). Je Teil zwei Dateien in koerper/: <name>.json (Netz für die Ansicht) und
   <name>-step.json (Volumenkörper, erst beim CAD-Download geladen). Welche Teile ein Produkt mitbringt, steht in koerper/liste.js.
   Inhalt: koerperLaden(holen) vor dem ersten Aufbau · koerper(name) Netze · stepLaden(namen, holen), stepKoerper(name) für cad.js
   holen(datei) liefert den Inhalt einer Datei aus koerper/: im Konfigurator k.daten, in den Werkzeugen werkzeug/koerper-datei.mjs
   ===================================================================== */
import { KOERPER } from './koerper/liste.js';
const netze = new Map(), step = new Map();
const entpacken = async t => { const b = Uint8Array.from(atob(t), c => c.charCodeAt(0)); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); };
/** Netz: Punkte als Bruchteil der Kantenlänge sp ab lo (16 Bit), Normalen (8 Bit), Dreiecke (16 Bit), jeweils nach Achsen sortiert */
function lesen(teile, puffer) {
  return teile.map(t => { const n = t.n, [a, b, c] = t.p, q = new Uint16Array(puffer, a, n * 3), m = new Int8Array(puffer, b, n * 3), k = new Uint16Array(puffer, c, t.d * 3), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(t.d * 3);
    for (let i = 0; i < n; i++) { let l = 0; for (let j = 0; j < 3; j++) { pos[i * 3 + j] = t.lo[j] + q[j * n + i] / 65535 * t.sp; l += m[j * n + i] ** 2; } l = Math.sqrt(l) || 1; for (let j = 0; j < 3; j++) nor[i * 3 + j] = m[j * n + i] / l; }
    for (let i = 0; i < t.d; i++) for (let j = 0; j < 3; j++) idx[i * 3 + j] = k[j * t.d + i]; return { name: t.name, stoff: t.stoff, huelle: t.huelle, pos, nor, idx }; });
}
/** Alle Netze dieses Produkts laden (einmal je Seite) */
export const koerperLaden = holen => Promise.all(KOERPER.map(async n => { if (netze.has(n)) return; const m = await holen(`${n}.json`); netze.set(n, lesen(m.teile, await entpacken(m.daten))); }));
export const stepLaden = (namen, holen) => Promise.all([...namen].map(async n => { if (!step.has(n)) step.set(n, JSON.parse(new TextDecoder().decode(await entpacken((await holen(`${n}-step.json`)).daten)))); }));
/** Teile eines Körpers: [{ name, stoff, huelle, pos, nor, idx }] oder null, wenn (noch) nicht geladen */
export const koerper = name => netze.get(name) || null;
export const stepKoerper = name => step.get(name) || null;
