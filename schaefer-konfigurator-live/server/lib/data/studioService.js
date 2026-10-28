// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Konfigurations-Studio: Projekte und Entwurfsverlauf (Migration 0012)
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen: Projektliste je Bereich, ein Projekt, Verlauf, ein älterer Stand
     2. Anlegen: aus Vorlage (Kleiderschrank, Regal, Spind, leer) oder als Klon eines Produkts
        (Baukasten-Schränke und -Spinde werden dabei als Studio-Bauteile nachgebaut, das Original bleibt erhalten)
     3. Speichern mit Konfliktschutz (Revision); gesicherte Stände landen unveränderlich im Verlauf.
        Zwischensicherungen (automatisch) höchstens alle 15 Minuten und nur bei Änderungen; wechselt die
        bearbeitende Person, wird der Arbeitsstand der vorigen vorher gesichert
     4. Wiederherstellen eines älteren Stands (neuer Stand, nichts wird überschrieben), umbenennen, archivieren
     5. In ein Produkt übernehmen: nur das 3D-Modell oder alles – immer als ENTWURF über catalogService;
        veröffentlicht wird wie gewohnt im Produkt-Assistenten

   Für Kunden ist nichts sichtbar. SQL steht nur hier.
   ===================================================================== */
import { q, tx } from '../db.js';
import { HttpError } from '../http.js';
import { audit } from './system.js';
import * as catalog from './catalogService.js';
import { solveStudio, studioIssues, stableJson } from '../../../shared/studio-model.js';
import { templateDefinition, studioFromBuilder, TEMPLATES } from '../../../shared/studio-library.js';

/** @typedef {import('./database.types.js').Row<'studio_projects'>} StudioRow */
/** @typedef {import('./database.types.js').StudioVersionKind} VersionKind */
/** @typedef {import('./domain.types.js').ProductDefinition} ProductDefinition */
/** @typedef {{ name: string, email: string }} Editor */

const MAX_BYTES = 4 * 1024 * 1024;
const AUTO_MINUTES = 15;
const KINDS = new Set(['manuell', 'automatisch', 'ki', 'code']);

/* ---------------------------------------------------------------------
   1. Lesen
   --------------------------------------------------------------------- */
/** @param {StudioRow} p @param {{ versions?: number, last?: any }} [extra] */
function toDto(p, extra = {}) {
  return { id: p.id, name: p.name, status: p.status === 'ARCHIVIERT' ? 'archiviert' : 'aktiv', revision: p.revision, bereich: p.area,
    quelle: p.source_product_id, ziel: p.target_product_id, angelegt: p.created_at, angelegtVon: p.created_by, geaendert: p.updated_at, geaendertVon: p.updated_by,
    versionen: extra.versions ?? null, letzterStand: extra.last ?? null };
}
/** @param {string} area */
export async function list(area) {
  const rows = await q.all(`SELECT p.*, (SELECT count(*)::int FROM studio_versions v WHERE v.project_id = p.id) AS n,
      (SELECT jsonb_build_object('version', v.version, 'kind', v.kind, 'summary', v.summary, 'am', v.created_at) FROM studio_versions v WHERE v.project_id = p.id ORDER BY v.version DESC LIMIT 1) AS last,
      jsonb_build_object('parts', jsonb_array_length(coalesce(p.definition #> '{model,parts}', '[]'::jsonb)), 'type', p.definition #>> '{model,type}') AS model
    FROM studio_projects p WHERE p.area = $1 ORDER BY p.status, p.updated_at DESC`, area);
  return rows.map((/** @type {any} */ r) => ({ ...toDto(r, { versions: r.n, last: r.last }), modell: r.model }));
}
/** @param {string} id */
export const row = id => /** @type {Promise<StudioRow | null>} */ (q.one('SELECT * FROM studio_projects WHERE id = $1', String(id || '')));
/** @param {string} id @param {string} area */
export async function get(id, area) {
  const p = await row(id);
  if (!p || p.area !== area) throw new HttpError(404, 'Dieses Studio-Projekt gibt es nicht (mehr).', { hinweis: 'Zur Studio-Übersicht zurückkehren und das Projekt dort wählen.', code: 'studio_fehlt' });
  return p;
}
/** @param {string} id */
export async function versions(id) {
  const rows = await q.all('SELECT version, kind, note, summary, created_at, created_by FROM studio_versions WHERE project_id = $1 ORDER BY version DESC', id);
  return rows.map((/** @type {any} */ r) => ({ version: r.version, art: r.kind, notiz: r.note, kurz: r.summary, am: r.created_at, von: r.created_by }));
}
/** @param {string} id @param {number} version @returns {Promise<ProductDefinition>} */
export async function versionDefinition(id, version) {
  const r = await q.one('SELECT definition FROM studio_versions WHERE project_id = $1 AND version = $2', id, Number(version));
  if (!r) throw new HttpError(404, `Stand ${version} gibt es in diesem Projekt nicht.`, { code: 'stand_fehlt' });
  return r.definition;
}

/* ---------------------------------------------------------------------
   2. Anlegen
   --------------------------------------------------------------------- */
/** Kurzfassung für den Verlauf: Bauteile, Größen, Außenmaße, geänderte Bauteile gegenüber dem vorigen Stand
    @param {ProductDefinition} def @param {ProductDefinition | null} [prev] */
export function summarize(def, prev = null) {
  const m = /** @type {any} */ (def.model || {});
  if (m.type !== 'studio') return { parts: 0, params: 0 };
  /** @type {{ w: number, h: number, d: number } | undefined} */ let dims;
  try { dims = solveStudio(m, { definition: def, values: {} }).dims; } catch { dims = undefined; }
  const pm = /** @type {any} */ (prev?.model || {}), before = new Map((pm.type === 'studio' ? pm.parts || [] : []).map((/** @type {any} */ p) => [p.id, stableJson(p)]));
  const changed = prev ? [...(m.parts || []).filter((/** @type {any} */ p) => before.get(p.id) !== stableJson(p)).map((/** @type {any} */ p) => String(p.name || p.id)),
    ...[...before.keys()].filter(id => !(m.parts || []).some((/** @type {any} */ p) => p.id === id)).map(id => `${id} (entfernt)`)].slice(0, 12) : [];
  return { parts: (m.parts || []).length, params: (m.params || []).length, ...(dims ? { dims } : {}), ...(prev ? { changed } : {}) };
}
/** @param {unknown} def */
function checkSize(def) {
  if (!def || typeof def !== 'object' || Array.isArray(def)) throw new HttpError(400, 'Es wurden keine Projektdaten übermittelt.', { code: 'daten_fehlen' });
  const json = JSON.stringify(def);
  if (json.length > MAX_BYTES) throw new HttpError(413, 'Das Projekt ist zu umfangreich (über 4 MB).', { hinweis: 'Meist liegt das an sehr großen Artikeltabellen oder vielen Bauteilen.', code: 'zu_gross' });
  return json;
}
/**
 * @param {{ name?: string, vorlage?: string, kopieVon?: string }} p
 * @param {Editor} actor @param {'betrieb' | 'rack'} area
 */
export async function create({ name, vorlage = 'kleiderschrank', kopieVon = '' }, actor, area) {
  name = String(name || '').trim().slice(0, 120);
  /** @type {ProductDefinition} */ let def; /** @type {VersionKind} */ let kind = 'angelegt'; let note = '';
  if (kopieVon) {
    const src = await catalog.productRow(kopieVon);
    if (!src || catalog.normArea(src.area) !== area) throw new HttpError(404, 'Das Produkt, das geklont werden soll, gibt es in diesem Bereich nicht.', { code: 'vorlage_fehlt' });
    const source = await catalog.draftDefinition(kopieVon);
    if (!source) throw new HttpError(404, 'Das Produkt hat keinen lesbaren Stand.', { code: 'vorlage_fehlt' });
    def = JSON.parse(JSON.stringify(source)); delete def._draft; delete def._version; delete def._publishedAt; delete def._seedStatus; delete def._sort;
    // Baukasten-Produkte als Studio-Bauteile nachbauen; das Original bleibt unter modelAlternatives erhalten
    const built = studioFromBuilder(def.model);
    const extra = /** @type {any} */ (def);
    if (built && def.model) { extra.modelAlternatives = { ...(extra.modelAlternatives || {}), [def.model.type]: def.model }; def.model = built; }
    if (!name) name = `${src.name} (Studio-Kopie)`;
    kind = 'geklont'; note = `Klon von „${src.name}“${built ? ' – Baukasten als Studio-Bauteile nachgebaut' : ''}`;
  } else {
    if (!TEMPLATES.some(t => t.id === vorlage)) throw new HttpError(400, 'Diese Vorlage gibt es nicht.', { hinweis: `Möglich: ${TEMPLATES.map(t => t.name).join(', ')}.`, code: 'vorlage_fehlt' });
    if (!name) throw new HttpError(400, 'Bitte einen Projektnamen eingeben.', { hinweis: 'Zum Beispiel „Kleiderschrank 2 Türen – Test“.', code: 'name_fehlt' });
    def = /** @type {ProductDefinition} */ (templateDefinition(vorlage, name));
    note = `Vorlage „${TEMPLATES.find(t => t.id === vorlage)?.name}“`;
  }
  def.name = name;
  let id = catalog.slug(name).slice(0, 50) || 'studio', k = 2;
  while (await row(id)) id = `${catalog.slug(name).slice(0, 50)}-${k++}`;
  const json = checkSize(def);
  await tx(async () => {
    await q.run('INSERT INTO studio_projects(id, name, area, definition, revision, source_product_id, created_by, updated_by) VALUES($1,$2,$3,$4,1,$5,$6,$6)', id, name, area, json, kopieVon || null, actor.name);
    await q.run('INSERT INTO studio_versions(project_id, version, kind, note, definition, summary, created_by) VALUES($1,1,$2,$3,$4,$5,$6)', id, kind, note, json, JSON.stringify(summarize(def)), actor.name);
  });
  await audit(actor.email, kind === 'geklont' ? 'studio-geklont' : 'studio-angelegt', id, { vorlage: kopieVon ? null : vorlage, kopieVon: kopieVon || null });
  return id;
}

/* ---------------------------------------------------------------------
   3. Speichern
   --------------------------------------------------------------------- */
/** @param {StudioRow} p @param {unknown} expected */
function assertRevision(p, expected) {
  if (expected === undefined || expected === null) return;
  if (Number(expected) !== Number(p.revision)) throw new HttpError(409, `${p.updated_by || 'Jemand'} hat dieses Studio-Projekt inzwischen geändert.`, {
    hinweis: 'Ihre letzte Änderung wurde NICHT gespeichert. Bitte neu laden – der neuere Stand erscheint, Ihr Stand bleibt im Browser als Sicherung angeboten.', code: 'veraltet', details: { revision: p.revision, von: p.updated_by, am: p.updated_at } });
}
/**
 * Arbeitsstand speichern. stand: 'manuell' | 'ki' | 'code' legen immer einen Stand im Verlauf an,
 * 'automatisch' nur, wenn der letzte Stand älter als 15 Minuten ist und sich etwas geändert hat; ohne stand nur Arbeitsstand.
 * @param {string} id @param {ProductDefinition} def @param {Editor} actor @param {number | undefined} expectedRevision
 * @param {{ stand?: string, notiz?: string }} [opts]
 */
export async function save(id, def, actor, expectedRevision, { stand = '', notiz = '' } = {}) {
  const json = checkSize(def);
  if (stand && !KINDS.has(stand)) throw new HttpError(400, 'Unbekannte Art des gesicherten Stands.', { code: 'stand_art' });
  return tx(async () => {
    const p = /** @type {StudioRow | null} */ (await q.one('SELECT * FROM studio_projects WHERE id = $1 FOR UPDATE', id));
    if (!p) throw new HttpError(404, 'Dieses Studio-Projekt gibt es nicht (mehr).', { code: 'studio_fehlt' });
    if (p.status === 'ARCHIVIERT') throw new HttpError(409, 'Das Projekt ist archiviert.', { hinweis: 'Zuerst in der Studio-Übersicht wieder aktivieren.', code: 'archiviert' });
    assertRevision(p, expectedRevision);
    const parsed = JSON.parse(json), name = String(parsed.name || p.name).trim().slice(0, 120) || p.name;
    // Arbeitet jetzt eine andere Person weiter, wird der ungesicherte Arbeitsstand der vorigen Person zuerst in den Verlauf gelegt
    if (p.updated_by && p.updated_by !== actor.name) {
      const prev = /** @type {any} */ (await q.one('SELECT version, definition FROM studio_versions WHERE project_id = $1 ORDER BY version DESC LIMIT 1', id));
      if (prev && stableJson(prev.definition) !== stableJson(p.definition)) await q.run('INSERT INTO studio_versions(project_id, version, kind, note, definition, summary, created_by) VALUES($1,$2,$3,$4,$5,$6,$7)',
        id, prev.version + 1, 'automatisch', `Arbeitsstand von ${p.updated_by} (gesichert, bevor ${actor.name} weiterarbeitet)`, JSON.stringify(p.definition), JSON.stringify(summarize(p.definition, prev.definition)), p.updated_by);
    }
    const n = await q.one('UPDATE studio_projects SET definition = $1, name = $2, revision = revision + 1, updated_at = now(), updated_by = $3 WHERE id = $4 RETURNING revision, updated_at', json, name, actor.name, id);
    /** @type {any} */ let version = null;
    if (stand) {
      const last = /** @type {any} */ (await q.one('SELECT version, kind, created_at, definition FROM studio_versions WHERE project_id = $1 ORDER BY version DESC LIMIT 1', id));
      const same = last && stableJson(last.definition) === stableJson(parsed);
      const recent = last && Date.now() - new Date(last.created_at).getTime() < AUTO_MINUTES * 60000;
      if (!(stand === 'automatisch' && (same || recent))) {
        const v = (last?.version || 0) + 1;
        await q.run('INSERT INTO studio_versions(project_id, version, kind, note, definition, summary, created_by) VALUES($1,$2,$3,$4,$5,$6,$7)', id, v, stand, String(notiz || '').slice(0, 500), json, JSON.stringify(summarize(parsed, last?.definition || null)), actor.name);
        version = v;
      }
    }
    return { revision: n.revision, gespeichert: n.updated_at, stand: version };
  });
}

/* ---------------------------------------------------------------------
   4. Wiederherstellen, umbenennen, archivieren
   --------------------------------------------------------------------- */
/** @param {string} id @param {number} version @param {Editor} actor @param {number | undefined} expectedRevision */
export async function restore(id, version, actor, expectedRevision) {
  const def = await versionDefinition(id, version);
  return tx(async () => {
    const p = /** @type {StudioRow | null} */ (await q.one('SELECT * FROM studio_projects WHERE id = $1 FOR UPDATE', id));
    if (!p) throw new HttpError(404, 'Dieses Studio-Projekt gibt es nicht (mehr).', { code: 'studio_fehlt' });
    assertRevision(p, expectedRevision);
    const json = JSON.stringify(def), last = /** @type {any} */ (await q.one('SELECT version, definition FROM studio_versions WHERE project_id = $1 ORDER BY version DESC LIMIT 1', id));
    // Der bisherige Arbeitsstand geht nie verloren: weicht er vom letzten Stand ab, wird er vorher gesichert
    let v = last?.version || 0;
    if (stableJson(last?.definition) !== stableJson(p.definition)) {
      v++; await q.run('INSERT INTO studio_versions(project_id, version, kind, note, definition, summary, created_by) VALUES($1,$2,$3,$4,$5,$6,$7)', id, v, 'automatisch', 'Sicherung vor dem Wiederherstellen', JSON.stringify(p.definition), JSON.stringify(summarize(p.definition, last?.definition || null)), actor.name);
    }
    v++;
    await q.run('INSERT INTO studio_versions(project_id, version, kind, note, definition, summary, created_by) VALUES($1,$2,$3,$4,$5,$6,$7)', id, v, 'wiederhergestellt', `Stand ${version} wiederhergestellt`, json, JSON.stringify(summarize(def, p.definition)), actor.name);
    const n = await q.one('UPDATE studio_projects SET definition = $1, name = $2, revision = revision + 1, updated_at = now(), updated_by = $3 WHERE id = $4 RETURNING revision', json, String(def.name || p.name).slice(0, 120), actor.name, id);
    await audit(actor.email, 'studio-wiederhergestellt', id, { version });
    return { revision: n.revision, stand: v, definition: def };
  });
}
/** @param {string} id @param {'aktiv' | 'archiviert'} status @param {Editor} actor */
export async function setStatus(id, status, actor) {
  if (!['aktiv', 'archiviert'].includes(status)) throw new HttpError(400, 'Unbekannter Status.', { code: 'status_unbekannt' });
  const r = await q.one('UPDATE studio_projects SET status = $1, revision = revision + 1, updated_at = now(), updated_by = $2 WHERE id = $3 RETURNING revision', status === 'archiviert' ? 'ARCHIVIERT' : 'AKTIV', actor.name, id);
  if (!r) throw new HttpError(404, 'Dieses Studio-Projekt gibt es nicht (mehr).', { code: 'studio_fehlt' });
  await audit(actor.email, 'studio-status', id, { status });
  return { revision: r.revision };
}

/* ---------------------------------------------------------------------
   5. In ein Produkt übernehmen
   --------------------------------------------------------------------- */
/**
 * @param {string} id
 * @param {{ ziel: string, umfang?: 'modell' | 'alles', produktRevision?: number, name?: string }} o ziel = 'neu' oder Produkt-ID
 * @param {Editor} actor @param {'betrieb' | 'rack'} area
 */
export async function transfer(id, { ziel, umfang = 'modell', produktRevision, name = '' }, actor, area) {
  const p = await get(id, area);
  const def = /** @type {ProductDefinition} */ (JSON.parse(JSON.stringify(p.definition)));
  if (/** @type {any} */ (def.model)?.type !== 'studio') throw new HttpError(409, 'Das Projekt hat noch kein Studio-3D-Modell.', { hinweis: 'Zuerst Bauteile anlegen oder aus dem Original erkennen lassen.', code: 'kein_studio_modell' });
  /** @type {{ id: string, revision: number, neu: boolean }} */ let r;
  let issues;
  if (ziel === 'neu') {
    def.name = String(name || def.name || p.name).trim().slice(0, 120) || p.name;
    def.id = catalog.slug(def.name);
    r = await catalog.importDraft(def, actor, {});
    issues = studioIssues(def.model, def);
  } else {
    const prod = await catalog.productRow(ziel);
    if (!prod || catalog.normArea(prod.area) !== area) throw new HttpError(404, 'Das Zielprodukt gibt es in diesem Bereich nicht.', { code: 'produkt_fehlt' });
    const current = await catalog.draftDefinition(ziel);
    if (!current) throw new HttpError(404, 'Das Zielprodukt hat keinen lesbaren Stand.', { code: 'produkt_fehlt' });
    /** @type {any} */ let next;
    if (umfang === 'alles') next = { ...def, id: ziel };
    else {
      // Nur das 3D-Modell: Merkmale, Regeln, Artikel und Preise des Produkts bleiben; das bisherige Modell bleibt umschaltbar erhalten
      next = { ...current, id: ziel }; delete next._draft; delete next._version; delete next._publishedAt;
      const prevModel = /** @type {any} */ (current.model);
      if (prevModel && prevModel.type !== 'studio') next.modelAlternatives = { ...(next.modelAlternatives || {}), [prevModel.type]: prevModel };
      next.model = def.model;
    }
    const saved = await catalog.saveDraft(ziel, next, actor, produktRevision ?? prod.draft_revision);
    r = { id: ziel, revision: saved.revision, neu: false };
    issues = studioIssues(next.model, next);
  }
  await tx(async () => {
    await q.run('UPDATE studio_projects SET target_product_id = $1, updated_at = now(), updated_by = $2 WHERE id = $3', r.id, actor.name, id);
    const last = /** @type {any} */ (await q.one('SELECT version, definition FROM studio_versions WHERE project_id = $1 ORDER BY version DESC LIMIT 1', id));
    await q.run('INSERT INTO studio_versions(project_id, version, kind, note, definition, summary, created_by) VALUES($1,$2,$3,$4,$5,$6,$7)', id, (last?.version || 0) + 1, 'uebernommen',
      `${umfang === 'alles' || ziel === 'neu' ? 'Alles' : '3D-Modell'} als Entwurf in Produkt „${r.id}“ übernommen`, JSON.stringify(p.definition), JSON.stringify(summarize(p.definition, last?.definition || null)), actor.name);
  });
  await audit(actor.email, 'studio-uebernommen', id, { produkt: r.id, umfang: ziel === 'neu' ? 'alles' : umfang });
  return { produkt: r.id, revision: r.revision, neu: r.neu, befunde: issues };
}
