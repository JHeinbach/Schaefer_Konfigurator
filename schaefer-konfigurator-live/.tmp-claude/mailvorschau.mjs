import fs from 'node:fs';
import * as m from '../server/lib/mail-vorlagen.js';
const hinweis = 'Innenausstattung und Sonderausführung (Höhen = Mitte über Innenboden):\n3 Abteile à 400 mm, Korpusbreite 1.200 mm\nAlle 3 Abteile: Eine Tür – Fachboden 1369 mm, Kleiderstange 1302 mm; Trennwand transluzent an der Kleiderstange (92–1302 mm)\n\nZubehör (bitte mit anbieten, Passung zum BA26 prüfen):\n3 × Schuhschale (Schäfer Shop 408130)\n1 × Spindverbindungs-Set (Schäfer Shop 408131)';
const auswahl = [['Abteilbreite', '400 mm'], ['Anzahl Abteile', '3 Abteile'], ['Fachhöhe', 'Durchgehend'], ['Unterbau', 'Sockel'], ['Türlüftung', 'Gelocht'], ['Gehäusefarbe', 'Lichtgrau (RAL 7035)'], ['Türfarbe', 'Lichtgrau (RAL 7035)']];
const pos = [1, 2, 3].map(i => ({ nummer: `K26-0012${i}`, produkt: 'Kleiderspind BA26', titel: `Kleiderspind BA26 · ${i + 1} Abteile à 400 mm`, menge: i, auswahl, preis: 'auf Anfrage', code: ['Konfigurationscode', 'KLEID-JGF07HAQ-Z'], typ: 'KLEID 400 3 SOCKEL', bild: '', hinweis: i === 2 ? '' : hinweis }));
const k = m.requestReceived({ name: 'Max Muster', positionen: pos, kontakt: 'Frau Beispiel', telefon: '+49 2741 283-770' });
const v = m.requestToSales({ positionen: pos, kontakt: [['Firma', 'Muster GmbH'], ['Name', 'Max Muster'], ['E-Mail', 'max@example.com']], kommentar: 'Bitte bis März liefern.', page: 'https://example.test/mitarbeiter' });
fs.writeFileSync(process.argv[2] + '/mail-kunde.html', k.html); fs.writeFileSync(process.argv[2] + '/mail-vertrieb.html', v.html);
console.log(k.subject, '|', v.subject); console.log(v.text.split('\n').slice(0, 40).join('\n'));
