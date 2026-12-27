/* Hilfen für die Tests des IT-Planers: CAD-Körper und Produktdefinitionen laden, anzeige.js (three) ersetzen */
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
registerHooks({ resolve: (s, c, n) => (s.endsWith('/anzeige.js') ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
const { ausOrdner } = await import('../werkzeug/koerper-datei.mjs');
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(path.join(ROOT, 'werkzeug', 'bau')));
const { produkteSetzen } = await import('../planer/kern/produkte.js'), { produkteAusOrdner } = await import('../planer/server/produkte.js');
produkteSetzen(produkteAusOrdner());
export const modell = await import('../planer/kern/modell.js'), { ausfuehren, BEFEHLE } = await import('../planer/kern/befehle.js');
/** Kleine Klammer um ein Projekt: tun('raum.neu', {…}) liefert den Wert, projekt den Stand */
export function planer(start = modell.neuesProjekt()) { const s = { projekt: start, text: '', tun(name, args) { const r = ausfuehren(s.projekt, name, args); s.projekt = r.projekt; s.text = r.text; return r.wert; } }; return s; }
