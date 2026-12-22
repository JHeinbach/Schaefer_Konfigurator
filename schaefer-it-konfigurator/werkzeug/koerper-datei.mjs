/* Liest CAD-Körper für die Werkzeuge von der Platte: koerperLaden(ausOrdner(ordner)), ordner = bau/ des Werkzeugs oder eines Produkts */
import fs from 'node:fs'; import path from 'node:path';
export const ausOrdner = bau => async datei => JSON.parse(await fs.promises.readFile(path.join(bau, 'koerper', datei), 'utf8'));
