/* Produktdefinitionen direkt aus dem Ordner produkte/ (Tests, Werkzeuge). Die App bekommt sie über /api/planer/produkte aus der Datenbank */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ORDNER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'produkte');
export const produkteAusOrdner = (ordner = ORDNER) => fs.readdirSync(ordner).filter(n => fs.existsSync(path.join(ordner, n, 'produkt.json'))).map(n => JSON.parse(fs.readFileSync(path.join(ordner, n, 'produkt.json'), 'utf8')));
