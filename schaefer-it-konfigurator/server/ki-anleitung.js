/* =====================================================================
   Anleitung für KI-Werkzeuge (Admin → Produkte → „Anleitung herunterladen“)
   ---------------------------------------------------------------------
   Eine Markdown-Datei mit allem, was eine KI-Entwicklungsumgebung für einen Produktordner braucht. Sie wird bei jedem
   Abruf aus den Quellen zusammengesetzt und veraltet deshalb nie:
     docs/KI-AUFTRAG.md          Auftrag, Aussehen für Kunden, Qualitätsregeln, Prüfen
     docs/PRODUKTPAKET.md        Ordner, produkt.json, aufbau.js
     app/konfigurator/produkt.js Vertrag zwischen Oberfläche und Paket (Kopfkommentar)
     gemeinsam/farben.js         RAL-Farben, die als Farbfelder erscheinen
     beispiele/*                 vollständige Vorlagen (produkt.json, aufbau.js)
   ===================================================================== */
// Aufgerufen von: server/api.js (GET /api/admin/ki-anleitung).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './einstellungen.js';
import { COLORS } from '../gemeinsam/farben.js';

// Datei aus dem Konfigurator-Ordner als Text
const lesen = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8').trim();
// Text als Markdown-Codeblock
const block = (sprache, text) => '```' + sprache + '\n' + text + '\n```';

// Achtung Abhängigkeit: Der erste /* … */-Kommentar in app/konfigurator/produkt.js wird wörtlich übernommen.
// Dort darf kein anderer Blockkommentar davor stehen. Auch die Kommentare in beispiele/*/aufbau.js landen in der Anleitung.
/** @returns {string} Markdown */
export function kiAnleitung() {
  const farben = Object.entries(COLORS).map(([ral, f]) => `| ${ral} | ${f.name} | ${f.hex} |`).join('\n');
  const vertrag = /\/\*[\s\S]*?\*\//.exec(lesen('app/konfigurator/produkt.js'))?.[0]
    .split('\n').slice(1, -1).map(z => z.replace(/^\s{0,3}/, '')).join('\n').trim() || '';
  const vorlagen = fs.readdirSync(path.join(ROOT, 'beispiele'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
  const teile = [
    lesen('docs/KI-AUFTRAG.md'),
    '---\n\n' + lesen('docs/PRODUKTPAKET.md').replace(/^# .*\n/, '# Technische Beschreibung: Produktordner\n'),
    '---\n\n# Schnittstelle zwischen Konfigurator und Paket\n\nAlles, was `aufbau.js` außer `laden` und `aufbauen` liefern kann:\n\n' + block('text', vertrag),
    '---\n\n# RAL-Farben\n\nDiese Werte-IDs erscheinen als Farbfelder (`gemeinsam/farben.js`); `k.lack(ral)` färbt im 3D-Modell.\n\n| RAL | Name | Farbe |\n|---|---|---|\n' + farben,
    '---\n\n# Vorlagen\n\nVollständige Vorlagen zum Abschauen. Ihre Modelle und Fotos sind hier nicht enthalten.',
    ...vorlagen.map(v => [`## Vorlage: ${v}`, ...['produkt.json', 'aufbau.js'].filter(d => fs.existsSync(path.join(ROOT, 'beispiele', v, d)))
      .map(d => `### ${v}/${d}\n\n` + block(d.endsWith('.json') ? 'json' : 'js', lesen(`beispiele/${v}/${d}`)))].join('\n\n')),
  ];
  return teile.join('\n\n') + '\n';
}
