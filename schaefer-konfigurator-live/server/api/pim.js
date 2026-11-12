/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen PIM (ANTEROS-Dateiimport) und Konfigurator-Daten
   ---------------------------------------------------------------------
   Inhalt
     1. Konfigurator (lesen, ohne Konto, hinter dem Entwicklerzugang; keine Preise)
        GET /api/konfigurator/schraenke?reihe=&suche=
        GET /api/konfigurator/schraenke/:code
        GET /api/konfigurator/schraenke/:code/zubehoer?kategorie=&suche=&eigenschaft=Name:Wert&mitModell=1
        GET /api/konfigurator/produktreihen/:code?breite_mm=&hoehe_mm=&tiefe_mm=&ral=&hoeheneinheiten=
     2. Importverwaltung (Recht „freigabe“, Bereich IT Systems; Datei roh im Anfragekörper, Angaben in der Adresse)
        POST /api/intern/pim/pruefen      Vorschau ohne Schreiben
        POST /api/intern/pim/importieren  Import ausführen
        GET  /api/intern/pim/importe, /api/intern/pim/importe/:id
        GET  /api/intern/pim/artikel
     3. Manuell gepflegt (Recht „freigabe“): PUT /api/intern/pim/artikel/:code/assets, PUT /api/intern/pim/regeln,
        PUT /api/intern/pim/artikel/:code/bild { url } – Bild aus der Galerie zuordnen (leer = Bild aus ANTEROS)
     5. SAP-Konfigurationsmöglichkeiten (Upload über /pruefen bzw. /importieren mit typ=sap-merkmale): GET /api/intern/pim/sap-merkmale
     4. Echtes Rack-Produkt aus einer Reihe: GET /api/intern/pim/rack-produkt/:reihe (Vorschau), POST … (anlegen/veröffentlichen)
     6. Produktgruppen (Reihe ↔ Produkt im Konfigurator, automatischer Abgleich nach jedem Import)
        GET /api/intern/pim/gruppen · PUT /api/intern/pim/gruppen/:reihe · POST /api/intern/pim/gruppen/:reihe/abgleichen
     8. Bilder aus ANTEROS (BMEcat): nach dem Import werden offene Bilder in den eigenen Speicher kopiert (server/lib/pim-medien.js);
        GET /api/intern/pim/medien (Stand) · POST /api/intern/pim/medien/kopieren (übrige offene Bilder, z. B. nach Zeitüberschreitung)
     7. Zubehör in Konfigurationsgruppen: GET /api/intern/pim/zubehoer-gruppen?reihe=&offen=1 · PUT /api/intern/pim/zubehoer-gruppen
        Beim Import: gruppe=1 richtet die Reihe als Produktgruppe ein, modell= legt das Grundmodell fest (sonst automatisch)

   Datenzugriff ausschließlich über server/lib/data/pimService.js – hier steht kein SQL.
   ===================================================================== */
import { sendJson, readBody, readJson, fail } from '../lib/http.js';
import { requireStaff, requireArea } from '../lib/auth.js';
import { audit } from '../lib/data/system.js';
import * as pim from '../lib/data/pimService.js';
import { medienKopieren } from '../lib/pim-medien.js';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
// Vercel nimmt Anfragekörper nur bis ca. 4,5 MB an
const UPLOAD_MAX = 4 * 1024 * 1024;
const verwaltung = user => { requireStaff(user, 'freigabe'); requireArea(user, 'rack'); return user; };

async function datei(req, query, user, vorschau) {
  const name = clip(query.get('name'), 300);
  if (!/\.(xlsx|csv|xml|txt)$/i.test(name)) fail(400, 'Bitte eine XLSX-, CSV- oder XML-Datei auswählen.', { hinweis: 'Dateiname mit Endung mitsenden (?name=export.xlsx).', code: 'pim_dateityp' });
  const buf = await readBody(req, UPLOAD_MAX);
  return pim.importieren({ buf, dateiname: name, typ: clip(query.get('typ'), 20), modus: clip(query.get('modus'), 10), reihe: clip(query.get('reihe'), 80),
    reiheName: clip(query.get('reiheName'), 300), produktart: clip(query.get('produktart'), 20), kategorie: clip(query.get('kategorie'), 300), vorschau, von: user.email,
    gruppe: query.get('gruppe') === '1', modell: clip(query.get('modell'), 40), actor: user });
}

export function registerPim(r) {
  /* 1. Konfigurator */
  r.get('/api/konfigurator/schraenke', async (req, res, { query }) => {
    sendJson(res, 200, { items: await pim.schraenke({ reihe: clip(query.get('reihe'), 80), suche: clip(query.get('suche'), 100) }) });
  });
  r.get('/api/konfigurator/schraenke/:code', async (req, res, { params }) => sendJson(res, 200, { item: await pim.schrank(clip(params.code, 80)) }));
  r.get('/api/konfigurator/schraenke/:code/zubehoer', async (req, res, { params, query }) => {
    sendJson(res, 200, await pim.zubehoer(clip(params.code, 80), { kategorie: clip(query.get('kategorie'), 300), suche: clip(query.get('suche'), 100),
      eigenschaft: clip(query.get('eigenschaft'), 200), nurMitModell: query.get('mitModell') === '1' }));
  });
  r.get('/api/konfigurator/produktreihen/:code', async (req, res, { params, query }) => {
    const filter = {};
    for (const k of ['breite_mm', 'hoehe_mm', 'tiefe_mm', 'ral', 'hoeheneinheiten']) if (query.get(k)) filter[k] = clip(query.get(k), 20);
    sendJson(res, 200, { item: await pim.reihe(clip(params.code, 80), filter) });
  });

  /* 2. Importverwaltung */
  r.post('/api/intern/pim/pruefen', async (req, res, { user, query }) => sendJson(res, 200, await datei(req, query, verwaltung(user), true)));
  r.post('/api/intern/pim/importieren', async (req, res, { user, query }) => {
    const out = await datei(req, query, verwaltung(user), false);
    if (out.zaehler?.bilder) {
      // Bilder gleich übernehmen; danach die Produktgruppen erneut abgleichen, damit Schrankbilder ins Produkt kommen
      out.medien = await medienKopieren({ actor: user, budgetMs: 200_000 });
      if (out.medien.kopiert) out.abgleich = await pim.abgleichen(user);
    }
    await audit(user.email, 'pim-import', `${query.get('name')} (${out.typ}, ${out.modus})`, { lauf: out.lauf, zaehler: out.zaehler });
    sendJson(res, 200, out);
  });
  /* 8. Bilder aus ANTEROS */
  r.get('/api/intern/pim/medien', async (req, res, { user }) => { verwaltung(user); sendJson(res, 200, await pim.medienStand()); });
  r.post('/api/intern/pim/medien/kopieren', async (req, res, { user }) => {
    verwaltung(user);
    const medien = await medienKopieren({ actor: user, budgetMs: 200_000 });
    sendJson(res, 200, { medien, abgleich: medien.kopiert ? await pim.abgleichen(user) : [] });
  });
  r.get('/api/intern/pim/importe', async (req, res, { user }) => { verwaltung(user); sendJson(res, 200, { items: await pim.laeufe(100) }); });
  r.get('/api/intern/pim/importe/:id', async (req, res, { user, params }) => { verwaltung(user); sendJson(res, 200, { item: await pim.lauf(Number(params.id)) }); });
  r.get('/api/intern/pim/artikel', async (req, res, { user, query }) => {
    verwaltung(user);
    sendJson(res, 200, { items: await pim.verwaltungsListe({ suche: clip(query.get('suche'), 100), status: clip(query.get('status'), 20) }) });
  });

  /* 3. Manuell gepflegt */
  r.put('/api/intern/pim/artikel/:code/bild', async (req, res, { user, params }) => {
    verwaltung(user);
    const b = await readJson(req, 4096);
    const out = await pim.bildSetzen(clip(params.code, 80), clip(b.url, 200), user.email);
    await audit(user.email, 'pim-bild', `${out.code}: ${out.bild || 'Bild aus ANTEROS'}`, {});
    sendJson(res, 200, out);
  });
  r.put('/api/intern/pim/artikel/:code/assets', async (req, res, { user, params }) => {
    verwaltung(user);
    await pim.assetSetzen(clip(params.code, 80), await readJson(req, 20000), user.email);
    sendJson(res, 200, { ok: true });
  });
  /* 4. Rack-Produkt */
  r.get('/api/intern/pim/rack-produkt/:reihe', async (req, res, { user, params }) => {
    verwaltung(user);
    const out = await pim.rackProduktVorschau(clip(params.reihe, 80));
    sendJson(res, 200, { artikel: out.artikel, uebersprungen: out.uebersprungen, auswahl: out.definition.rack.allowed, name: out.definition.name, modell: out.modell, produktId: out.produktId });
  });
  r.post('/api/intern/pim/rack-produkt/:reihe', async (req, res, { user, params }) => {
    verwaltung(user);
    sendJson(res, 200, await pim.rackProduktAnlegen(clip(params.reihe, 80), user));
  });
  r.get('/api/intern/pim/sap-merkmale', async (req, res, { user, query }) => {
    verwaltung(user);
    sendJson(res, 200, { items: await pim.sapMerkmale({ klasse: clip(query.get('klasse'), 120), alle: query.get('alle') === '1' }) });
  });
  r.put('/api/intern/pim/regeln', async (req, res, { user }) => {
    verwaltung(user);
    await pim.regelSetzen(await readJson(req, 50000), user.email);
    sendJson(res, 200, { ok: true });
  });

  /* 6. Produktgruppen */
  r.get('/api/intern/pim/gruppen', async (req, res, { user }) => { verwaltung(user); sendJson(res, 200, await pim.gruppen()); });
  r.put('/api/intern/pim/gruppen/:reihe', async (req, res, { user, params }) => {
    verwaltung(user);
    const b = await readJson(req, 5000), reihe = clip(params.reihe, 80);
    const out = await pim.gruppeSetzen(reihe, { name: b.name === undefined ? undefined : clip(b.name, 200), modell: b.modell === undefined ? undefined : clip(b.modell, 40),
      autoAbgleich: b.autoAbgleich, preise: b.preise, produktId: clip(b.produktId, 61), abgleichen: b.abgleichen, anlegen: !!b.anlegen }, user);
    await audit(user.email, 'pim-gruppe', reihe, { produkt: out.produktId });
    sendJson(res, 200, out);
  });
  r.post('/api/intern/pim/gruppen/:reihe/abgleichen', async (req, res, { user, params }) => {
    verwaltung(user);
    sendJson(res, 200, await pim.gruppeAbgleichen(clip(params.reihe, 80), user));
  });
  /* 7. Zubehör in Konfigurationsgruppen */
  r.get('/api/intern/pim/zubehoer-gruppen', async (req, res, { user, query }) => {
    verwaltung(user);
    sendJson(res, 200, await pim.zubehoerGruppen({ reihe: clip(query.get('reihe'), 80), nurOffen: query.get('offen') === '1' }));
  });
  r.put('/api/intern/pim/zubehoer-gruppen', async (req, res, { user }) => {
    verwaltung(user);
    const b = await readJson(req, 400000);
    const out = await pim.zubehoerGruppenSetzen(b.items, user.email, b.quelle === 'ki' ? 'ki' : 'manuell');
    await audit(user.email, 'pim-zubehoer-gruppen', `${out.geaendert} Zuordnungen`, {});
    sendJson(res, 200, out);
  });
}
