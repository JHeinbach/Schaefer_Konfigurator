/* =====================================================================
   SCHÄFER Konfigurator Live – Erstbefüllung
   ---------------------------------------------------------------------
   Inhalt
     1. ensureSeed(): legt beim allerersten Start das Startprodukt an
        (Kleiderspind aus data/seed/products/spind.json, veröffentlicht als Version 1)

   Es werden KEINE Benutzer oder Passwörter angelegt. Das erste
   Verwaltungskonto entsteht durch Registrierung mit der E-Mail-Adresse aus
   ERSTER_ADMIN_EMAIL oder lokal mit „npm run admin“ (siehe README).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { q, tx } from './db.js';
import { ROOT } from './config.js';
import { checkProduct, blocking } from '../../shared/product-check.js';

let done = null;
export function ensureSeed() {
  done ||= (async () => {
    const n = (await q.one('SELECT COUNT(*)::int AS n FROM products')).n;
    if (n) return;
    const dir = path.join(ROOT, 'data', 'seed', 'products');
    for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort()) {
      const def = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      delete def._sort;
      const errors = blocking(checkProduct(def));
      if (errors.length) throw new Error(`Startprodukt ${f} ist fehlerhaft: ${errors.map(e => e.message).join(' | ')}`);
      await tx(async () => {
        // ON CONFLICT: parallel startende Instanzen legen das Produkt nicht doppelt an
        const ins = await q.run("INSERT INTO products(id, name, status, sort, published_version, draft_revision, created_by) VALUES($1,$2,'live',10,1,1,'Erstbefüllung') ON CONFLICT (id) DO NOTHING", def.id, def.name);
        if (ins) await q.run("INSERT INTO product_versions(product_id, version, definition, published_by, note) VALUES($1, 1, $2, 'Erstbefüllung', 'Startprodukt der Live-Umgebung')", def.id, JSON.stringify(def));
      });
    }
  })().catch(e => { done = null; throw e; });
  return done;
}
