/* =====================================================================
   Abruf des bestellbaren SCHÄFER-Sortiments aus dem SCHÄFER Shop
   (Hersteller „SCHÄFER Ausstattungssysteme GmbH“) – Grundlage für
   Produktdefinitionen, Artikeltabellen, Preise und 3D-Abgleich.

   Aufruf:  node tools/shop-abruf.mjs            (setzt einen unterbrochenen Abruf fort)
            node tools/shop-abruf.mjs --neu      (alles neu abrufen)
   Ablage:  data/seed/quellen/shop/seiten.json   Produktseiten: Titel, Hersteller, Artikelnummern
            data/seed/quellen/shop/artikel.json  Artikel: SAP-Material, Preis netto, Lieferzeit, technische Daten, Bilder
   Ablauf:  Produkt-Sitemap → Vorauswahl nach Produktlinien → Hersteller je Seite prüfen →
            Varianten (Artikelnummern) → Artikeldaten + Preis je Variante. Gebremst, mit Pause bei Drosselung.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data/seed/quellen/shop');
const BASE = 'https://www.schaefer-shop.de';
const H = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36', 'Accept-Language': 'de-DE,de;q=0.9' };
const MAKER = /Ausstattungssysteme/i;
// Produktlinien und Begriffe, unter denen SCHÄFER-Schränke, -Tische und -Spinde im Shop stehen
const LINES = /(kleiderspind|garderobenspind|spind|tetris|iconomy|icolour|ms-i-|msi-|-ms-|-fs-|fs-stahl|ast31|ast-31|umweltschrank|gefahrstoff|werkstattschrank|materialschrank|magazinschrank|mehrzweckschrank|reinigungsmittelschrank|putzmittelschrank|universalschrank|werkbank|arbeitstisch|packtisch|montagetisch|schubladenschrank|schubladen-schraenke|registraturschrank|rollladenschrank|rolladenschrank|schiebetuerenschrank|fluegeltuer|aktenschrank|stahlschrank|regalschrank|aufsatzregal|aufsatzschrank|stahlregal|beistellschrank|container|medikamenten|chemikalien|pflanzenschutz|sicherheitsfach|ssi-schaefer|schwerlast|sitzbank|sockel-fuer|fuesse-fuer|schreibtisch|besprechungstisch|hochcontainer|rollcontainer|standcontainer|sideboard)/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const load = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch { return d; } };
const save = (f, v) => { fs.mkdirSync(DIR, { recursive: true }); const tmp = path.join(DIR, f + '.tmp'); fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, path.join(DIR, f)); };
const fresh = process.argv.includes('--neu');
const pages = fresh ? {} : load('seiten.json', {});
const arts = fresh ? {} : load('artikel.json', {});
const st = { throttled: 0, errors: 0 };

// Drosselung erkennt man an einer kurzen HTML-Fehlerseite statt der erwarteten Antwort → warten und wiederholen
async function get(url, { json = false, until = null } = {}) {
  for (let k = 0; k < 7; k++) {
    let r;
    try { r = await fetch(BASE + url, { headers: json ? { ...H, Accept: 'application/json' } : H }); }
    catch (e) { await sleep(3000 * (k + 1)); continue; }
    if (r.status === 404 || r.status === 410) return null;
    if (!until) {
      const t = await r.text();
      if (r.ok && (!json || /^[[{]/.test(t))) return json ? JSON.parse(t) : t;
      if (r.ok && !t.trim()) return null;                    // unbekannte Nummer: leere Antwort, keine Drosselung
      if (r.status === 400) return null;
    } else {
      // Seiten sind > 1 MB – nur bis zur gesuchten Stelle lesen
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      while (true) {
        const { value, done } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        const res = until(buf); if (res) { rd.cancel().catch(() => {}); return res; }
        if (buf.length > 2_000_000) { rd.cancel().catch(() => {}); break; }
      }
      if (r.ok && buf.length > 50_000) return until(buf, true) || { title: '', ids: [], maker: '(nicht gefunden)' };
    }
    st.throttled++; await sleep(8000 * (k + 1));
  }
  throw new Error('gedrosselt: ' + url);
}
function parsePage(buf, end = false) {
  const i = buf.indexOf('Artikelnummern </div>');
  const m0 = buf.indexOf('Hersteller Name');
  if (i < 0 && !end) return null;
  const j = i >= 0 ? buf.indexOf('</div>', buf.indexOf('<div', i + 22) + 4) : -1;
  if (i >= 0 && j < 0 && !end) return null;
  if (i >= 0 && buf.length < i + 90000 && !end) return null;   // dahinter folgt die Bildergalerie der ersten Variante
  const title = ((buf.match(/<title>([^<]*)<\/title>/) || [])[1] || '').replace(/ günstig kaufen.*$/, '').replace(/\s*\|.*$/, '').trim();
  const mk = m0 >= 0 ? (buf.slice(m0, m0 + 500).match(/<div[^>]*>\s*([^<]+?)\s*<\/div>\s*<\/div>/) || [])[1] : null;
  let ids = i >= 0 && j > 0 ? [...buf.slice(i, j).matchAll(/>\s*([0-9A-Z]{5,9})<\/span>/g)].map(m => m[1]) : [];
  if (!ids.length) { const m = buf.match(/data-article-id="([0-9A-Z]+)"/); if (m) ids = [m[1]]; }
  // Bilder (Scene7): …-img_SI_<Artikel>_<A–Z>[_cut] → https://media.schaefer-shop.de/is/image/schaefershop/<Name>
  const imgs = [...new Set([...buf.matchAll(/schaefershop\/(?:shop\d+\/)?([A-Za-z0-9_\-]*img_SI_[0-9A-Z]+_[A-Z](?:_cut)?)\b/g)].map(m => m[1]))].slice(0, 30);
  return { title, maker: (mk || '?').trim(), ids, imgs };
}
let PQ = 'quantity=1&campaignCode=&promoCode=&profile=B2B&language=de-DE&legalCountry=de&deliveryCountry=de&identitySub=&tenant=ssh_de&username=&isGuest=true&design=v3&type=0';
async function article(id) {
  const j = await get('/product/article/' + id, { json: true }); if (!j || !j[0]) return { id, missing: true };
  const a = j[0];
  const pr = await get('/pricing/article/' + id + '?' + PQ);
  const pm = pr && (pr.match(/price-detail-offer[^>]*>\s*([\d.,]+)\s*€/) || pr.match(/([\d.]+,\d{2})\s*€/));
  const tech = {}; for (const f of a.features || []) if (f.inTechData !== false && f.value != null && f.name) tech[f.name] = f.unit ? `${f.value} ${f.unit}` : String(f.value);
  const imgs = [];
  for (const m of a.assetModels || a.assets || []) { const u = m.url || m.originalUrl || (m.image && m.image.url) || m.src; if (u && !imgs.includes(u)) imgs.push(u); }
  return {
    id: a.id, productId: a.productId, name: a.name, sap: a.supplierArticleId || '', maker: a.sapSupplierName || '', ean: a.ean || '',
    price: pm ? Number(pm[1].replace(/\./g, '').replace(',', '.')) : null, lieferzeit: a.stock ? (a.stock.deliveyPeriodText || a.stock.deliveryPeriodText || '') : '',
    status: a.status ? a.status.status : '', url: a.mainUrl ? a.mainUrl.originalUrl : '', tech, imgs: imgs.slice(0, 12),
    text: String(a.description || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, m => ({ '&auml;': 'ä', '&ouml;': 'ö', '&uuml;': 'ü', '&Auml;': 'Ä', '&Ouml;': 'Ö', '&Uuml;': 'Ü', '&szlig;': 'ß', '&amp;': '&', '&nbsp;': ' ' }[m] || ' ')).replace(/\s+/g, ' ').trim().slice(0, 1500),
  };
}
async function pool(list, n, fn, label, every = 25) {
  let i = 0, done = 0; const t0 = Date.now();
  const w = async () => { while (i < list.length) { const x = list[i++]; try { await fn(x); } catch (e) { st.errors++; } done++; if (done % every === 0) { process.stdout.write(`\r${label}: ${done}/${list.length} (${Math.round((Date.now() - t0) / 1000)} s, Drosselungen ${st.throttled}, Fehler ${st.errors})   `); } } };
  await Promise.all(Array.from({ length: n }, w));
  process.stdout.write(`\r${label}: ${done}/${list.length} fertig (${Math.round((Date.now() - t0) / 1000)} s)                      \n`);
}

const sm = await get('/product/sitemap/products.xml');
const urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(BASE, ''));
const cand = urls.filter(u => LINES.test(u));
console.log(`Sitemap: ${urls.length} Produktseiten, Vorauswahl ${cand.length}`);
let since = 0;
await pool(cand.filter(u => !pages[u]), 5, async u => {
  pages[u] = (await get(u, { until: parsePage })) || { gone: true };
  await sleep(120);
  if (++since % 50 === 0) save('seiten.json', pages);
}, 'Seiten');
save('seiten.json', pages);
const sas = Object.entries(pages).filter(([, v]) => MAKER.test(v.maker || ''));
const ids = [...new Set(sas.flatMap(([, v]) => v.ids || []))];
console.log(`SCHÄFER-Produktseiten: ${sas.length}, Varianten: ${ids.length}`);
since = 0;
await pool(ids.filter(id => !arts[id] || arts[id].err), 4, async id => {
  try { arts[id] = await article(id); } catch (e) { arts[id] = { id, err: String(e.message || e) }; }
  await sleep(100);
  if (++since % 40 === 0) save('artikel.json', arts);
}, 'Artikel', 10);
save('artikel.json', arts);
const ok = Object.values(arts).filter(a => a.sap || a.price != null).length;
console.log(`Fertig: ${ok} Artikel mit Daten, ${Object.values(arts).filter(a => a.err).length} Fehler. Ablage: ${path.relative(ROOT, DIR)}/`);
