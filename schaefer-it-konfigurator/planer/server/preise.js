/* =====================================================================
   IT-Planer – Preise: nur für Angemeldete mit dem Recht „planung“
   ---------------------------------------------------------------------
   Quellen, die spätere geht vor:
     1. Produktdaten: Preise, die im Admin-Bereich an den Artikelzeilen der Produkte stehen (rows[].price). Öffentlich werden sie nie ausgeliefert.
     2. Preisliste: im Angebot als CSV geladen, liegt in der Tabelle „werte“ unter planer_preisliste. Ändern braucht das Recht „produkte“.
   Ohne Preis bleibt eine Zeile „auf Anfrage“. Kosten sind nur intern und stehen in keiner Ausgabe für Kunden.

     GET    /preise   → { waehrung, mwst (%), preise: { Artikelnummer: { preis, kosten? } }, liste: { name, stand, von, anzahl } | null, produkte: Zahl aus den Produktdaten, darfAendern }
     PUT    /preise     { name, stand (JJJJ-MM-TT), preise: [{ sap, preis?, kosten? }] }   ersetzt die Liste
     DELETE /preise     entfernt die Liste
   ===================================================================== */
import { fail, readJson } from '../../server/http.js';
import { protokoll, q } from '../../server/db.js';
import { darf } from '../../server/konten.js';

const NAME = 'planer_preisliste';
export const GRENZEN = { artikel: 20000, koerper: 3 * 1024 * 1024, preis: 1e7 };
const SAP = /^[A-Za-z0-9][A-Za-z0-9 ._/-]{1,39}$/;
const kurz = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

/** Feste Artikelnummern mit Preis aus einer Produktdefinition. Nummern mit Platzhaltern ({breite.nr}) haben keinen eigenen Preis */
export function preiseAusProdukt(def) {
  const aus = {};
  for (const pos of def?.positions || []) {
    for (const z of [...(pos.rows || []), pos]) {
      const sap = String(z.sap || '');
      if (SAP.test(sap) && typeof z.price === 'number' && Number.isFinite(z.price) && z.price >= 0) aus[sap] = { preis: z.price };
    }
  }
  return aus;
}

const betrag = (v, sap, was) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > GRENZEN.preis) fail(400, `Artikel ${sap}: ${was} ist keine gültige Zahl.`, { code: 'preis_ungueltig' });
  return Math.round(n * 100) / 100;
};
/** Preisliste aus dem Browser prüfen. Rückgabe: { Artikelnummer: { preis?, kosten? } } */
export function listePruefen(liste) {
  if (!Array.isArray(liste) || !liste.length) fail(400, 'Die Preisliste ist leer.', { code: 'preise_leer' });
  if (liste.length > GRENZEN.artikel) fail(400, `Höchstens ${GRENZEN.artikel.toLocaleString('de-DE')} Artikel je Preisliste.`, { code: 'preise_zuviele' });
  const aus = new Map();
  for (const x of liste) {
    const sap = kurz(x?.sap, 60);
    if (!SAP.test(sap)) fail(400, `„${sap.slice(0, 30)}“ ist keine Artikelnummer.`, { code: 'preis_nummer' });
    if (aus.has(sap)) fail(400, `Artikel ${sap} steht zweimal in der Liste.`, { code: 'preis_doppelt' });
    const preis = betrag(x.preis, sap, 'Der Preis');
    const kosten = betrag(x.kosten, sap, 'Der Wert für die Kosten');
    if (preis === null && kosten === null) continue;
    aus.set(sap, { ...(preis === null ? {} : { preis }), ...(kosten === null ? {} : { kosten }) });
  }
  if (!aus.size) fail(400, 'In der Liste steht kein Preis.', { code: 'preise_leer' });
  return Object.fromEntries(aus);
}

export function preiseRouten(r, { angemeldet }) {
  void r;
  angemeldet('planung')('get', '/preise', async ({ ich }) => {
    const zeilen = await q.alle('SELECT v.produktdaten FROM produkte p JOIN versionen v ON v.produkt = p.id AND v.version = p.live_version WHERE p.sichtbar');
    const ausProdukten = Object.assign({}, ...zeilen.map(z => preiseAusProdukt(z.produktdaten)));
    const liste = (await q.eine('SELECT wert FROM werte WHERE name = $1', NAME))?.wert || null;
    const preise = { ...ausProdukten };
    for (const [sap, x] of Object.entries(liste?.preise || {})) preise[sap] = { ...preise[sap], ...x };
    return {
      waehrung: 'EUR', mwst: 19, preise, produkte: Object.keys(ausProdukten).length, darfAendern: darf(ich, 'produkte'),
      liste: liste && { name: liste.name, stand: liste.stand, von: liste.von, anzahl: Object.keys(liste.preise).length },
    };
  });
  angemeldet('produkte')('put', '/preise', async ({ req, ich, wer }) => {
    const b = await readJson(req, GRENZEN.koerper);
    const preise = listePruefen(b?.preise);
    const liste = { name: kurz(b.name, 120) || 'Preisliste', stand: /^\d{4}-\d{2}-\d{2}$/.test(b.stand) ? b.stand : new Date().toISOString().slice(0, 10), von: ich.name || wer, preise };
    await q.tun('INSERT INTO werte(name, wert) VALUES($1, $2::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert', NAME, JSON.stringify(liste));
    await protokoll(wer, 'Preisliste des IT-Planers geladen', `${liste.name}, ${Object.keys(preise).length} Artikel`);
    return { anzahl: Object.keys(preise).length, name: liste.name, stand: liste.stand };
  });
  angemeldet('produkte')('del', '/preise', async ({ wer }) => {
    await q.tun('DELETE FROM werte WHERE name = $1', NAME);
    await protokoll(wer, 'Preisliste des IT-Planers entfernt');
    return { ok: true };
  });
}
