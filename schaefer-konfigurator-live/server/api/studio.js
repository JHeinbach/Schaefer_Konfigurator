/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Konfigurations-Studio (Mitarbeiterbereich)
   ---------------------------------------------------------------------
   Inhalt
     1. Übersicht                         GET  /api/intern/studio
     2. Anlegen (Vorlage oder Klon)       POST /api/intern/studio
     3. Projekt lesen, speichern          GET|PUT /api/intern/studio/:id
     4. Entwurfsverlauf                   GET  /api/intern/studio/:id/stand/:v
                                          POST /api/intern/studio/:id/wiederherstellen
     5. Prüfen (alle Konfigurationen)     POST /api/intern/studio/:id/pruefen
     6. Status (archivieren)              POST /api/intern/studio/:id/status
     7. In Produkt übernehmen (Entwurf)   POST /api/intern/studio/:id/uebernehmen

   Das Studio gibt es im Bereich Betriebseinrichtung. Lesen dürfen alle Mitarbeitenden,
   ändern nur mit Recht „produkte“. Datenzugriff ausschließlich über server/lib/data/.
   ===================================================================== */
import { readJson, sendJson, fail } from '../lib/http.js';
import { requireStaff, requireArea, can } from '../lib/auth.js';
import * as studio from '../lib/data/studioService.js';
import * as catalog from '../lib/data/catalogService.js';
import { studioIssues, studioCheck } from '../../shared/studio-model.js';
import { TEMPLATES } from '../../shared/studio-library.js';
import { evaluate, validateDefinition } from '../../shared/engine.js';

/** Bereich der Seite: das Studio arbeitet mit Produkten der Betriebseinrichtung */
const areaOf = (req, user) => {
  const a = catalog.normArea(req.headers['x-bereich']); requireArea(user, a);
  if (a !== 'betrieb') fail(404, 'Das Konfigurations-Studio gibt es im Bereich Betriebseinrichtung.', { hinweis: 'Im Konto-Menü „Zum Bereich Betriebseinrichtung“ wählen.', code: 'studio_bereich' });
  return a;
};
/** Befunde fürs Studio: Studio-Modell und die Merkmale/Regeln, auf die es sich stützt (Artikel und Preise prüft der Produkt-Assistent) */
const findings = def => [...studioIssues(def?.model, def), ...(def ? validateDefinition(def, { catalogBase: true }).filter(i => i.level === 'fehler' && ['Auswahlmöglichkeiten', 'Regeln'].includes(i.area)).slice(0, 20) : [])];

export function registerStudio(r) {
  /* 1. Übersicht: Projekte, Vorlagen und Produkte (zum Klonen und als Ziel) */
  r.get('/api/intern/studio', async (req, res, { user }) => {
    requireStaff(user);
    const area = areaOf(req, user);
    const produkte = (await catalog.listForStaff(area)).map(p => ({ id: p.id, name: p.name, status: p.status, modelType: p.modelType, revision: p.revision, image: p.image, category: p.category }));
    sendJson(res, 200, { items: await studio.list(area), vorlagen: TEMPLATES, produkte, darfBearbeiten: can(user, 'produkte') });
  });

  /* 2. Anlegen */
  r.post('/api/intern/studio', async (req, res, { user }) => {
    requireStaff(user, 'produkte');
    const area = areaOf(req, user);
    const b = await readJson(req, 16 * 1024);
    sendJson(res, 200, { id: await studio.create({ name: b.name, vorlage: b.vorlage, kopieVon: b.kopieVon ? String(b.kopieVon).slice(0, 60) : '' }, user, area) });
  });

  /* 3. Lesen und speichern */
  r.get('/api/intern/studio/:id', async (req, res, { user, params }) => {
    requireStaff(user);
    const p = await studio.get(params.id, areaOf(req, user));
    sendJson(res, 200, { projekt: { id: p.id, name: p.name, status: p.status === 'ARCHIVIERT' ? 'archiviert' : 'aktiv', quelle: p.source_product_id, ziel: p.target_product_id, geaendert: p.updated_at, geaendertVon: p.updated_by },
      definition: p.definition, revision: p.revision, versionen: await studio.versions(p.id), befunde: findings(p.definition), darfBearbeiten: can(user, 'produkte') });
  });
  r.put('/api/intern/studio/:id', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await studio.get(params.id, areaOf(req, user));
    const b = await readJson(req, 5 * 1024 * 1024);
    const saved = await studio.save(params.id, b.definition, user, b.expectedRevision, { stand: b.stand ? String(b.stand) : '', notiz: b.notiz ? String(b.notiz) : '' });
    sendJson(res, 200, { ok: true, ...saved, befunde: findings(b.definition), ...(saved.stand ? { versionen: await studio.versions(params.id) } : {}) });
  });

  /* 4. Verlauf */
  r.get('/api/intern/studio/:id/stand/:v', async (req, res, { user, params }) => {
    requireStaff(user);
    await studio.get(params.id, areaOf(req, user));
    sendJson(res, 200, { definition: await studio.versionDefinition(params.id, Number(params.v)) });
  });
  r.post('/api/intern/studio/:id/wiederherstellen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await studio.get(params.id, areaOf(req, user));
    const b = await readJson(req, 4096);
    if (!Number.isInteger(Number(b.version)) || Number(b.version) < 1) fail(400, 'Bitte einen gültigen Stand wählen.', { code: 'stand_fehlt' });
    const r2 = await studio.restore(params.id, Number(b.version), user, b.expectedRevision);
    sendJson(res, 200, { ok: true, ...r2, versionen: await studio.versions(params.id), befunde: findings(r2.definition) });
  });

  /* 5. Prüfen: verbindliche Modellprüfung und alle (bzw. typische) Konfigurationen mit der echten Regel-Engine */
  r.post('/api/intern/studio/:id/pruefen', async (req, res, { user, params }) => {
    requireStaff(user);
    const p = await studio.get(params.id, areaOf(req, user));
    const b = await readJson(req, 5 * 1024 * 1024);
    const def = b.definition && typeof b.definition === 'object' ? b.definition : p.definition;
    const issues = findings(def);
    const kombinationen = def.model?.type === 'studio' && !issues.some(i => i.level === 'fehler' && i.area === 'Darstellung')
      ? studioCheck(def.model, def, { normalize: v => evaluate(def, v).values }) : null;
    sendJson(res, 200, { befunde: issues, kombinationen });
  });

  /* 6. Archivieren / wieder aktivieren */
  r.post('/api/intern/studio/:id/status', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    await studio.get(params.id, areaOf(req, user));
    const b = await readJson(req, 4096);
    sendJson(res, 200, { ok: true, ...(await studio.setStatus(params.id, b.status, user)) });
  });

  /* 7. In ein Produkt übernehmen – immer als Entwurf; veröffentlicht wird im Produkt-Assistenten */
  r.post('/api/intern/studio/:id/uebernehmen', async (req, res, { user, params }) => {
    requireStaff(user, 'produkte');
    const area = areaOf(req, user);
    const b = await readJson(req, 8192);
    if (!b.ziel || typeof b.ziel !== 'string') fail(400, 'Bitte wählen, in welches Produkt übernommen wird.', { hinweis: '„Neues Produkt“ oder ein bestehendes Produkt.', code: 'ziel_fehlt' });
    const umfang = b.umfang === 'alles' ? 'alles' : 'modell';
    const out = await studio.transfer(params.id, { ziel: String(b.ziel).slice(0, 60), umfang, produktRevision: b.produktRevision === undefined ? undefined : Number(b.produktRevision), name: b.name ? String(b.name) : '' }, user, area);
    sendJson(res, 200, { ok: true, ...out });
  });
}
