/* =====================================================================
   Produktpaket offline prüfen
   Inhalt
     1. Ausschließlich Dateien innerhalb des Paketordners lesen, auch bei Symlinks
     2. SHA-256 und echte GLB-Inhalte mit Khronos prüfen; keine Datenbank/Uploads
     3. Modellzuordnungen und Montageanker gegen die realen Dateien prüfen
   ===================================================================== */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { packageIssues, packageReferences, packageModels, linkPackage, validPackagePath } from '../../shared/product-package.js';
import { modelIssues } from '../../shared/model-contract.js';
import { assemblyIssues } from '../../shared/model-assembly.js';
import { validateGlb } from './glb-inspect.js';

export async function inspectPackageFiles(input, manifestPath) {
  const issues = packageIssues(input), metadata = new Map(), root = await fs.realpath(path.dirname(manifestPath));
  const add = message => issues.push({ level: 'fehler', area: 'Produktpaket', message });
  if (issues.length) return issues;
  for (const ref of packageReferences(input)) {
    try {
      if (!validPackagePath(ref.path)) throw new Error('Unsicherer Pfad.');
      const actual = await fs.realpath(path.join(root, ref.path));
      if (!actual.startsWith(root + path.sep)) throw new Error('Die Datei liegt außerhalb des Paketordners.');
      const stat = await fs.stat(actual), max = (ref.kind === 'modell' ? 150 : 25) * 1048576;
      if (!stat.isFile() || !stat.size || stat.size > max) throw new Error('Keine reguläre Datei oder ungültige Größe.');
      const bytes = await fs.readFile(actual);
      if (crypto.createHash('sha256').update(bytes).digest('hex') !== input.dateien.find(f => f.pfad === ref.path).sha256) throw new Error('SHA-256 stimmt nicht mit dem Manifest überein.');
      if (ref.kind === 'modell') metadata.set(ref.path, await validateGlb(bytes, { allowCompressed: true }));
      else {
        const { default: sharp } = await import('sharp');
        await sharp(bytes, { limitInputPixels: 80e6 }).webp().toBuffer();
      }
    } catch (e) { add(`„${ref.path}“: ${e.message}`); }
  }
  const def = linkPackage(input), models = packageModels(input.produkt), linked = packageModels(def), byId = new Map();
  for (const [i, m] of models.entries()) if (metadata.has(m.file)) issues.push(...modelIssues(linked[i], metadata.get(m.file), def, true));
  if (input.produkt.model?.file) byId.set('base', metadata.get(input.produkt.model.file));
  for (const part of input.produkt.model?.components || []) if (metadata.has(part.model?.file)) byId.set(part.id, metadata.get(part.model.file));
  issues.push(...assemblyIssues(def.model, def, byId));
  return issues;
}
