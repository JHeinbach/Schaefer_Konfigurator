// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Bilder aus ANTEROS in den eigenen Speicher kopieren (ohne SQL)
   ---------------------------------------------------------------------
   Inhalt
     1. adressePruefen(): nur https und nur freigegebene Server (config.pimMedienHosts)
     2. bildHolen(): Datei laden – ohne Weiterleitungen, mit Zeit- und Größengrenze, nur Bilder
     3. medienKopieren(): offene Bilder der Reihe nach übernehmen (Zeitbudget), Ergebnis je Bild in der Datenbank

   Warum kopieren statt verlinken: Die Seite lädt Bilder nur von der eigenen Adresse (Content-Security-Policy img-src 'self'),
   der Konfigurator hängt nicht von der Erreichbarkeit von ANTEROS ab, und jedes Bild wird wie ein Upload neu kodiert (sharp,
   ohne Metadaten). Dokumente (PDF) werden nicht kopiert – PDF kann Skripte enthalten; gespeichert wird nur die Adresse.
   Datenbankzugriff ausschließlich über server/lib/data/pimService.js.
   ===================================================================== */
import path from 'node:path';
import { config } from './config.js';
import { ingestAsset } from './assets.js';
import { audit } from './data/system.js';
import * as pim from './data/pimService.js';

const GRENZE_BYTES = 20 * 1024 * 1024;
const ZEIT_JE_BILD_MS = 20_000;
const ENDUNG = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

/* ---------------------------------------------------------------------
   1. Adresse prüfen
   --------------------------------------------------------------------- */
/** @param {string} url @returns {URL} */
export function adressePruefen(url) {
  let u;
  try { u = new URL(url); } catch { throw new Error('Die Adresse ist ungültig.'); }
  if (u.protocol !== 'https:') throw new Error('Bilder werden nur über https geladen.');
  if (u.username || u.password || (u.port && u.port !== '443')) throw new Error('Die Adresse enthält Zugangsdaten oder einen eigenen Port.');
  if (!config.pimMedienHosts.includes(u.hostname.toLowerCase())) throw new Error(`Der Server „${u.hostname}“ ist nicht freigegeben (PIM_MEDIEN_HOSTS).`);
  return u;
}

/* ---------------------------------------------------------------------
   2. Bild laden
   --------------------------------------------------------------------- */
/** @param {string} url @param {typeof fetch} holen @returns {Promise<{ buf: Buffer, typ: string }>} */
export async function bildHolen(url, holen = fetch) {
  const u = adressePruefen(url);
  let r;
  try { r = await holen(u.href, { redirect: 'error', signal: AbortSignal.timeout(ZEIT_JE_BILD_MS), headers: { Accept: 'image/webp,image/png,image/jpeg' } }); }
  catch (e) { throw new Error(/** @type {any} */ (e)?.name === 'TimeoutError' ? 'Zeitüberschreitung beim Laden.' : 'Der Server war nicht erreichbar oder hat weitergeleitet.'); }
  if (!r.ok) throw new Error(r.status === 404 ? 'Datei bei ANTEROS nicht gefunden (404).' : `ANTEROS antwortet mit Status ${r.status}.`);
  const typ = String(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!(typ in ENDUNG)) throw new Error(`Kein unterstütztes Bild (${typ || 'ohne Dateityp'}); erlaubt sind JPG, PNG und WebP.`);
  const laenge = Number(r.headers.get('content-length') || 0);
  if (laenge > GRENZE_BYTES) throw new Error('Das Bild ist größer als 20 MB.');
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > GRENZE_BYTES) throw new Error('Das Bild ist größer als 20 MB.');
  if (!buf.length) throw new Error('Die Datei ist leer.');
  return { buf, typ };
}

/* ---------------------------------------------------------------------
   3. Offene Bilder übernehmen
   --------------------------------------------------------------------- */
/**
 * Kopiert offene Bilder, bis keine mehr offen sind oder das Zeitbudget aufgebraucht ist (Vercel: Funktion höchstens 300 s).
 * @param {{ actor: { name: string, email: string }, budgetMs?: number, holen?: typeof fetch }} o
 * @returns {Promise<{ kopiert: number, fehler: number, offen: number, gruende: { code: string, datei: string, grund: string }[] }>}
 */
export async function medienKopieren({ actor, budgetMs = 200_000, holen = fetch }) {
  const ende = Date.now() + budgetMs;
  let kopiert = 0, fehler = 0;
  /** @type {{ code: string, datei: string, grund: string }[]} */
  const gruende = [];
  const versucht = new Set();
  while (Date.now() < ende) {
    const liste = (await pim.offeneMedien(20)).filter(m => !versucht.has(m.id));
    if (!liste.length) break;
    for (const m of liste) {
      if (Date.now() >= ende) break;
      versucht.add(m.id);
      try {
        const { buf, typ } = await bildHolen(m.url, holen);
        // Dateiname aus ANTEROS, Endung nach dem tatsächlichen Dateityp (z. B. „…_jpg.webp“ bleibt WebP)
        const basis = path.basename(m.datei).replace(/\.[a-z0-9]{2,5}$/i, '') || m.code;
        const { item } = await ingestAsset(buf, `${basis}${ENDUNG[/** @type {keyof typeof ENDUNG} */ (typ)]}`, actor, { stumm: true });
        await pim.medienErgebnis(m.id, { assetId: item.id });
        kopiert++;
      } catch (e) {
        const grund = String(/** @type {Error} */ (e)?.message || 'Unbekannter Fehler');
        await pim.medienErgebnis(m.id, { fehler: grund });
        if (gruende.length < 20) gruende.push({ code: m.code, datei: m.datei, grund });
        fehler++;
      }
    }
  }
  const offen = (await pim.medienStand()).bilder.offen;
  if (kopiert || fehler) await audit(actor.email, 'pim-bilder-kopiert', `${kopiert} Bilder übernommen`, { kopiert, fehler, offen });
  return { kopiert, fehler, offen, gruende };
}
