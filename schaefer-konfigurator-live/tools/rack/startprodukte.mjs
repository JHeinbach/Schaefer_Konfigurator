/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Startprodukte erzeugen („node tools/rack/startprodukte.mjs“)
   ---------------------------------------------------------------------
   Inhalt
     1. Die sechs Katalog-Grundmodelle (Serverrack, Netzwerkrack, Colocation-Rack, Schutzschrank IP54,
        PX Rack, NT Box) als Produktdefinitionen aus rack/src (rackDefinition in 13-produkte.js)
     2. Schreiben nach data/seed/products/2N-rack-*.json (veröffentlicht, Reihenfolge 600 …)

   Die Erstbefüllung (catalogService.ensureSeed) legt fehlende Produkte einmal an und überschreibt nie
   vorhandene – Änderungen erfolgen danach ausschließlich im Rack-Mitarbeiterbereich (/rack/intern).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rackDefinitions } from '../../server/lib/rack-engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'data', 'seed', 'products');

/* 1. + 2. */
rackDefinitions().forEach((def, i) => {
  const file = path.join(OUT, `${20 + i}-${def.id}.json`);
  fs.writeFileSync(file, JSON.stringify({ ...def, _seedStatus: 'live', _sort: 600 + i * 10 }, null, 2) + '\n');
  console.log('geschrieben:', path.relative(ROOT, file));
});
