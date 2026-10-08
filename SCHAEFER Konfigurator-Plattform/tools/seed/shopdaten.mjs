/* Zugriff auf den Shop-Abruf (tools/shop-abruf.mjs → data/seed/quellen/shop) für den Seed-Generator:
   SCHÄFER-Produktseiten mit ihren Varianten, Zuordnung zu Produktfamilien, Hilfen zum Lesen der technischen Daten. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, 'data/seed/quellen/shop');
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch { return {}; } };
export const PAGES = read('seiten.json');
export const ARTS = read('artikel.json');
export const HAS_SHOP = Object.keys(ARTS).length > 0;

// Produktfamilie einer Shopseite (nach Titel/Adresse)
const FAM = [
  ['tetris', /tetris/i],
  ['werkbank', /werkbank(?!-schubladen)|kastenwerkbank|pwi? \d/i],
  ['schubladenschrank', /schubladenschr|schubladen-schr|wsk |\bsf \d|\bsfr \d|\bsb 58/i],
  ['ast31', /ast31|ast 31/i],
  ['umwelt', /umweltschrank|gefahrstoff|pflanzenschutz|chemikalien|sicherheitsfach|einlegewanne|wanne/i],
  ['spind', /spind|sitzbank|schuhrost|schrägdach|trennwand f(ü|ue)r spinde|sockel f(ü|ue)r kleider|f(ü|ue)(ss|ß)e f(ü|ue)r kleider|garderobenspind/i],
  ['registratur', /registratur|h(ä|ae)ngeregist/i],
  ['ms-buero', /iconomy|icolour|ms-i \d|aktenschrank|aufsatzschrank serie msi|aufsatzregal ms|abdeckplatte ms|zwischenboden, f(ü|ue)r schiebet|regalschrank ms/i],
  ['fs', /\bfs\b|fs-|putzmittelschr(ä|ae)nke|materialschr(ä|ae)nke(?! serie ms)/i],
  ['ms-betrieb', /\bmsi?\b|materialschrank|magazinschrank|wandschrank|stahlschrank|universalschrank|garderobenschrank|putzmittelschrank|medikamenten|bodentr(ä|ae)ger|t(ü|ue)rregalb/i],
];
export function familyOf(title, url) { const t = `${title} ${url}`; for (const [f, re] of FAM) if (re.test(t)) return f; return 'sonstige'; }

export function sasPages() {
  return Object.entries(PAGES).filter(([, v]) => /Ausstattungssysteme/i.test(v.maker || '')).map(([url, v]) => ({ url, title: v.title || url, ids: v.ids || [], imgs: v.imgs || [], fam: familyOf(v.title || '', url) }));
}
export function articlesOf(page) { return page.ids.map(id => ARTS[id]).filter(a => a && !a.missing && !a.err); }
// Zahl aus technischen Daten („1.055 mm“, „1055“, „725-1150“ → erste Zahl)
export const num = v => { const m = String(v ?? '').replace(/\./g, '').match(/\d+(?:,\d+)?/); return m ? Number(m[0].replace(',', '.')) : null; };
// Bild eines Artikels (Scene7), sofern die Seite eines kennt
export function imageOf(page, id) {
  const n = page.imgs.find(x => new RegExp(`_SI_0*${id}_A(_cut)?$`).test(x)) || page.imgs.find(x => new RegExp(`_SI_0*${id}_`).test(x));
  return n ? `https://media.schaefer-shop.de/is/image/schaefershop/webp1200/${n}` : null;
}
// Preis- und Nummernindex über alle Artikel (für die bestehenden Generatoren: Shop-Nr. → Artikel)
export const BY_SHOP = Object.fromEntries(Object.values(ARTS).filter(a => a && a.id && !a.missing).map(a => [String(a.id), a]));
