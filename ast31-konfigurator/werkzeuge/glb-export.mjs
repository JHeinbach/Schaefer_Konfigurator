// Exportiert die 3D-Modelle als GLB (Meter, Y oben, Vorderseite +Z) nach modelle/.
// Aufruf: node --import ./tests/three-loader.mjs werkzeuge/glb-export.mjs [ziel] [--alle]
import './node-browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { modellBauen } from '../js/modell/index.js';
import { pruefen, grundzustand, codeAus } from '../js/regeln.js';
import { VORLAGEN, BREITEN, ANTRIEBE } from '../js/daten.js';

const ziel = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : fileURLToPath(new URL('../modelle/', import.meta.url));   // fileURLToPath: Pfade mit Umlauten (Schäfer) nicht kodieren
mkdirSync(ziel, { recursive: true });
const liste = [];
// Grundtische: Antrieb × Breite × Platte × Gestellfarbe (Typenkatalog S. 2/4)
for (const antrieb of ['manuell', 'el']) for (const breite of BREITEN) for (const platte of ['D11', 'MP']) for (const gestell of ANTRIEBE[antrieb].farben)
  liste.push([`AST31${antrieb === 'el' ? '-EL' : ''}_${breite}_${platte}_G${gestell}`, { antrieb, breite, platte, gestell }, false]);
// Beispielkonfigurationen und Vollausstattung je Breite
for (const v of VORLAGEN) liste.push([`Beispiel_${v.id}`, { ...grundzustand(), ...v.s }, true]);
for (const breite of BREITEN) liste.push([`Vollausstattung_${breite}`, { breite, gestell: '9006', aufbau: 'hoch', lochwaende: 1, lochwandFarbe: '9006', boeden: 2, bodenFarbe: '9006', laufschienen: 2, energie: true, lightbar: true, seitenblende: 'beide', blendeFarbe: '7016', block: breite === 750 ? 'rechts' : 'beide', blockFarbe: '210', einsatz: 2, ablage: 'MP', rollwagen: 'rechts', halter: { monitorTast: 1, handy: 1, becherZu: 1 } }, true]);
const nur = process.argv.includes('--alle') ? liste : liste.filter(([n]) => !n.startsWith('AST31') || n.includes('_1500_'));
const ex = new GLTFExporter();
for (const [name, eingabe, deko] of nur) {
  const s = pruefen(eingabe);
  const m = modellBauen(s, { deko });
  m.wurzel.userData = { konfigurationscode: codeAus(s), hersteller: 'SCHÄFER Betriebseinrichtungen', hinweis: 'Rekonstruktion aus Katalog-, Shop- und Webdaten (Belegklassen in QUELLEN.md)' };
  const glb = await ex.parseAsync(m.wurzel, { binary: true, maxTextureSize: 1024 });
  writeFileSync(`${ziel}/${name}.glb`, Buffer.from(glb));
  console.log(`${name}.glb  ${(glb.byteLength / 1024).toFixed(0)} KB  ${codeAus(s)}`);
}
