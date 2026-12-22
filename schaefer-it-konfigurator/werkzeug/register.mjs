/* Schreibt docs/MASSREGISTER.md aus dem Maßregister (werkzeug/bau/masse.js) und den Produktdaten. Aufruf: npm run register */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { REGISTER } from './bau/masse.js'; import { WIDERSPRUECHE, FEHLT } from './pakete/widersprueche.mjs';
const W = path.dirname(fileURLToPath(import.meta.url)), P = path.join(W, '..', 'produkte'), KLASSE = { K: 'Katalog oder Datenblatt', N: 'Norm', Z: 'aus Katalogzeichnung gemessen', F: 'aus Produktfoto, ± 5 mm (IS-1 eingemessen, ± 1,5 mm)', A: 'Annahme', O: 'nicht veröffentlicht' };
const wert = v => (Array.isArray(v) ? v.map(x => (typeof x === 'object' ? `(${wert(x)})` : wert(x))).join(' × ') : v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => `${k}: ${wert(x)}`).join('; ') : typeof v === 'number' ? v.toLocaleString('de-DE', { maximumFractionDigits: 3 }) : String(v)), zelle = t => String(t).replaceAll('|', '/').replaceAll('\n', ' ');
const alle = Object.entries(REGISTER).flatMap(([g, x]) => Object.entries(x.m).map(([n, [w, k, b]]) => ({ g, n, w, k, b, titel: x.titel }))), zahl = k => alle.filter(e => e.k === k).length, offen = alle.filter(e => 'FAO'.includes(e.k));
for (const e of alle) if (!KLASSE[e.k]) throw new Error(`${e.g}.${e.n}: Klasse ${e.k} unbekannt`);
const produkte = fs.readdirSync(P).filter(n => fs.existsSync(path.join(P, n, 'produkt.json'))).map(n => JSON.parse(fs.readFileSync(path.join(P, n, 'produkt.json'), 'utf8'))), nummern = d => new Set(d.positions.flatMap(p => [p.sap, ...(p.rows || []).map(r => r.sap)]).filter(Boolean)), gesamt = new Set(produkte.flatMap(d => [...nummern(d)]));
const zeile = e => `| \`${e.g}.${e.n}\` | ${zelle(wert(e.w))} | ${zelle(e.b)} |`;
const t = `# Maßregister

Erzeugt mit \`npm run register\` aus \`werkzeug/bau/masse.js\`. Nicht von Hand ändern.

Jedes Hauptmaß der 3D-Modelle steht hier genau einmal, mit Herkunft. 3D-Ansicht, STEP und DXF benutzen dieselben Werte. Wird ein Maß im Register geändert, ändern sich alle Modelle mit (\`npm run produkte\`).

| Klasse | Bedeutung | Anzahl | Für die Fertigung |
|---|---|---|---|
| K | ${KLASSE.K} | ${zahl('K')} | belegt |
| N | ${KLASSE.N} | ${zahl('N')} | belegt |
| Z | ${KLASSE.Z} | ${zahl('Z')} | mit der Fertigungszeichnung abgleichen |
| F | ${KLASSE.F} | ${zahl('F')} | **von der Konstruktion bestätigen lassen** |
| A | ${KLASSE.A} | ${zahl('A')} | **von der Konstruktion festlegen lassen** |
| O | ${KLASSE.O} | ${zahl('O')} | **Maß fehlt** |

Wichtig: Kataloge enthalten keine Fertigungszeichnungen. Biegeradien, Innenteile, Schweiß- und Schraubpunkte sind deshalb nicht belegt, solange sie hier nicht mit K oder N stehen. Eine Fertigung direkt aus diesen Daten ist erst nach Freigabe der ${offen.length} offenen Einträge sinnvoll. Außerdem stehen Maße einzelner Bauteile (z. B. Bohrungen an Zukaufteilen, Lage von Schrauben, Beschriftungen) direkt im Code der Bauteile unter \`werkzeug/bau/\`; auch sie sind nach Foto oder Annahme gesetzt und nicht fertigungsreif.

## Offene Einträge (${offen.length})

| Kennung | gebaut mit (mm) | Bemerkung |
|---|---|---|
${['O', 'A', 'F'].flatMap(k => [`| **${KLASSE[k]}** | | |`, ...offen.filter(e => e.k === k).map(zeile)]).join('\n')}

## Fehlende Angaben

${FEHLT.map(x => `- ${x}`).join('\n')}

## Widersprüche in den Unterlagen

${WIDERSPRUECHE.map(x => `- ${x}`).join('\n')}

## Produkte (${produkte.length}, ${gesamt.size.toLocaleString('de-DE')} verschiedene Artikelnummern)

| Produkt | Adresse | Merkmale | Regeln | Artikelnummern |
|---|---|---|---|---|
${produkte.map(d => `| ${d.name} | \`/${d.adresse}\` | ${d.characteristics.length} | ${d.rules.length} | ${nummern(d).size || 'keine veröffentlicht'} |`).join('\n')}

## Alle Maße
${Object.entries(REGISTER).map(([g, x]) => `\n### ${x.titel}\n\n| Kennung | Klasse | Maß (mm) | Beleg |\n|---|---|---|---|\n${Object.entries(x.m).map(([n, [w, k, b]]) => `| \`${g}.${n}\` | ${k} | ${zelle(wert(w))} | ${zelle(b)} |`).join('\n')}`).join('\n')}
`;
fs.writeFileSync(path.join(W, '..', 'docs', 'MASSREGISTER.md'), t); console.log(`docs/MASSREGISTER.md: ${alle.length} Maße, ${offen.length} offen, ${produkte.length} Produkte, ${gesamt.size} Artikelnummern`);
