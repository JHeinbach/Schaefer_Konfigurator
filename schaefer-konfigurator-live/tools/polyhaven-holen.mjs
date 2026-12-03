/* =====================================================================
   SCHÄFER Konfigurator Live – Poly-Haven-Modelle (CC0) für die Räume des Kleiderspinds holen
   ---------------------------------------------------------------------
   Lädt die Modelle, die tools/ba26-raeume.py in der Liste POLYHAVEN nennt, als glTF mit 1k-Texturen in einen
   Arbeitsordner (je Modell ein Unterordner). Die Dateien kommen nicht ins Repository: das Raumskript setzt sie in die
   Räume, tools/ba26-zubehoer.mjs packt das Ergebnis.
   Inhalt
     1. Liste aus dem Raumskript lesen  2. Herunterladen
   Aufruf: node tools/polyhaven-holen.mjs <arbeitsordner>/polyhaven
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';

const ziel = process.argv[2];
if (!ziel) { console.error('Aufruf: node tools/polyhaven-holen.mjs <ordner>'); process.exit(1); }

/* 1. Liste aus dem Raumskript */
const skript = fs.readFileSync(new URL('./ba26-raeume.py', import.meta.url), 'utf8');
const liste = /POLYHAVEN = \[([^\]]+)\]/.exec(skript)?.[1].match(/'([a-z0-9_]+)'/gi)?.map(x => x.slice(1, -1)) || [];
if (!liste.length) { console.error('Keine Liste POLYHAVEN in tools/ba26-raeume.py'); process.exit(1); }

/* 2. Herunterladen (Poly-Haven-API: /files/<id> → glTF 1k samt Texturen) */
const kopf = { 'User-Agent': 'schaefer-konfigurator-build' };
for (const id of liste) {
  const info = await (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: kopf })).json();
  const g = info?.gltf?.['1k']?.gltf; if (!g) { console.warn('kein glTF:', id); continue; }
  const auftraege = [[g.url, path.basename(g.url)], ...Object.entries(g.include || {}).map(([k, v]) => [v.url, k])];
  for (const [url, datei] of auftraege) {
    const p = path.join(ziel, id, datei);
    if (fs.existsSync(p)) continue;
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const r = await fetch(url, { headers: kopf }); if (!r.ok) throw new Error(`${url}: ${r.status}`);
    fs.writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  }
  console.log('geholt:', id);
}
