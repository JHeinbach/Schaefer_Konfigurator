/* Transactional CMS workflow. A scheduled release never hides the current public version. */
import { q, tx, now, parse, audit, getSetting } from './db.js';
import { HttpError } from './http.js';
import { validateDefinition } from '../../shared/engine.js';

export function assertRevision(product, expected) {
  if (expected === undefined) return; // Backwards compatible imports and legacy clients.
  if (!Number.isInteger(expected) || expected !== product.draft_revision) {
    throw new HttpError(409, 'Dieses Produkt wurde inzwischen geändert. Ihre Eingaben bleiben erhalten. Bitte den aktuellen Stand laden und die Änderungen vergleichen.', { revision: product.draft_revision, updatedBy: product.draft_updated_by });
  }
}
const clean = def => {
  const d = structuredClone(def);
  delete d._draft; delete d._version; delete d._publishedAt;
  return d;
};
const product = id => {
  const p = q.get('SELECT * FROM products WHERE id = ?', id);
  if (!p) throw new HttpError(404, 'Produkt nicht gefunden.');
  return p;
};
export function retainDraft(p, reason) {
  if (p.draft) q.run('INSERT OR IGNORE INTO product_draft_history(product_id,revision,definition,saved_at,saved_by,reason) VALUES(?,?,?,?,?,?)', p.id, p.draft_revision, p.draft, p.draft_updated_at || now(), p.draft_updated_by || '', reason);
}
export function writeDraft(id, definition, actor, expectedRevision) {
  return tx(() => {
    const p = product(id); assertRevision(p, expectedRevision);
    const def = clean(definition); def.id = id;
    if (!def.name || typeof def.name !== 'string') throw new HttpError(400, 'Bitte einen Produktnamen eingeben.');
    const json = JSON.stringify(def);
    if (p.draft === json) return { revision: p.draft_revision, savedAt: p.draft_updated_at };
    retainDraft(p, 'Vor Bearbeitung');
    const t = now(), revision = p.draft_revision + 1;
    q.run('UPDATE products SET draft=?,draft_revision=?,draft_updated_at=?,draft_updated_by=?,name=?,family=? WHERE id=?', json, revision, t, actor?.name || '', def.name, def.family || null, id);
    audit(actor?.username, 'produkt-entwurf-gespeichert', id, { revision });
    return { revision, savedAt: t };
  });
}
export function cancelReleaseJobs(id, actor) {
  const p = product(id);
  const jobs = q.all("SELECT id, version FROM product_release_jobs WHERE product_id=? AND state IN ('planned','active')", id);
  for (const job of jobs) q.run("UPDATE product_release_jobs SET state='cancelled',completed_at=? WHERE id=?", now(), job.id);
  if (jobs.length) audit(actor?.username, 'produkt-planung-aufgehoben', p.id, { jobs });
  return jobs.length;
}
function dateValue(value, label) {
  if (!value) return null;
  // Require an offset: ambiguous local dates must not silently depend on server timezone.
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) throw new HttpError(400, `${label}: Bitte ein gültiges Datum mit Zeitzone angeben.`);
  const [year, month, day] = value.slice(0,10).split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year,month,0)).getUTCDate()) throw new HttpError(400, `${label}: Dieser Kalendertag existiert nicht.`);
  return new Date(value).toISOString();
}
export function releaseProduct(id, actor, note, { liveAb = null, liveBis = null, expectedRevision } = {}) {
  const start = dateValue(liveAb, 'Veröffentlichen ab'), end = dateValue(liveBis, 'Sichtbar bis');
  const at = now();
  if (end && end <= (start && start > at ? start : at)) throw new HttpError(400, 'Das Ende muss nach dem Veröffentlichungszeitpunkt liegen.');
  return tx(() => {
    const p = product(id); assertRevision(p, expectedRevision);
    if (p.status === 'archiviert') throw new HttpError(409, 'Archiviertes Produkt zuerst wieder als Entwurf bearbeiten.');
    const current = p.draft ? parse(p.draft) : parse(q.get('SELECT definition FROM product_versions WHERE product_id=? AND version=?', id, p.published_version)?.definition);
    if (!current) throw new HttpError(409, 'Kein Produktstand zum Freigeben.');
    const def = clean(current);
    const issues = validateDefinition(def, { priceList: getSetting('priceList', { list: {} }).list });
    if (issues.some(i => i.level === 'fehler')) throw new HttpError(422, 'Freigabe nicht möglich. Bitte die markierten Fehler unter „Prüfen & Testen“ beheben.', { issues });
    retainDraft(p, 'Vor Freigabe');
    const version = (q.get('SELECT MAX(version) v FROM product_versions WHERE product_id=?', id).v || 0) + 1;
    q.run('INSERT INTO product_versions(product_id,version,definition,published_at,published_by,note) VALUES(?,?,?,?,?,?)', id, version, JSON.stringify(def), at, actor?.name || 'System', note || '');
    cancelReleaseJobs(id, actor);
    const scheduled = !!(start && start > at);
    if (!scheduled) q.run("UPDATE products SET published_version=?,status='live',live_from=NULL,name=?,family=? WHERE id=?", version, def.name, def.family || null, id);
    q.run('UPDATE products SET draft=NULL,draft_updated_at=NULL,draft_updated_by=NULL,draft_revision=draft_revision+1 WHERE id=?', id);
    if (scheduled || end) q.run('INSERT INTO product_release_jobs(product_id,version,publish_at,expire_at,state,created_at,created_by) VALUES(?,?,?,?,?,?,?)', id, version, scheduled ? start : at, end, scheduled ? 'planned' : 'active', at, actor?.name || 'System');
    audit(actor?.username, scheduled ? 'produkt-eingeplant' : 'freigabe', id, { version, publishAt: scheduled ? start : at, expireAt: end, note });
    return { version, scheduled, publishAt: scheduled ? start : at, expireAt: end };
  });
}
export function runDueReleases(at = now()) {
  return tx(() => {
    const results = [];
    const jobs = q.all("SELECT * FROM product_release_jobs WHERE (state='planned' AND publish_at<=?) OR (state='active' AND expire_at IS NOT NULL AND expire_at<=?) ORDER BY publish_at,id", at, at);
    for (const job of jobs) {
      const p = product(job.product_id);
      if (p.status === 'archiviert') {
        q.run("UPDATE product_release_jobs SET state='cancelled',completed_at=? WHERE id=?", at, job.id); continue;
      }
      if (job.state === 'planned') {
        const row = q.get('SELECT definition FROM product_versions WHERE product_id=? AND version=?', p.id, job.version);
        if (!row) { q.run("UPDATE product_release_jobs SET state='failed',error=?,completed_at=? WHERE id=?", 'Freigegebene Version fehlt.', at, job.id); continue; }
        // If the server was stopped throughout a campaign, never expose an expired release.
        if (job.expire_at && job.expire_at <= at) {
          q.run("UPDATE product_release_jobs SET state='expired',completed_at=? WHERE id=?", at, job.id);
          audit('System', 'produkt-planung-abgelaufen', p.id, { version: job.version }); continue;
        }
        const def = parse(row.definition);
        q.run("UPDATE products SET published_version=?,status='live',live_from=NULL WHERE id=?", job.version, p.id);
        // Preserve independently edited draft metadata.
        if (!p.draft) q.run('UPDATE products SET name=?,family=? WHERE id=?', def.name, def.family || null, p.id);
        q.run('UPDATE product_release_jobs SET state=?,completed_at=? WHERE id=?', job.expire_at ? 'active' : 'completed', at, job.id);
        audit('System', 'produkt-planung-veroeffentlicht', p.id, { version: job.version });
        results.push({ productId: p.id, version: job.version, action: 'published' });
      } else {
        if (p.published_version === job.version) q.run("UPDATE products SET status='entwurf' WHERE id=?", p.id);
        q.run("UPDATE product_release_jobs SET state='expired',completed_at=? WHERE id=?", at, job.id);
        audit('System', 'produkt-planung-beendet', p.id, { version: job.version });
        results.push({ productId: p.id, version: job.version, action: 'expired' });
      }
    }
    return results;
  });
}
export function plannedRelease(id) {
  return q.get("SELECT id,version,publish_at AS publishAt,expire_at AS expireAt,state,created_by AS createdBy FROM product_release_jobs WHERE product_id=? AND state IN ('planned','active') ORDER BY id DESC LIMIT 1", id);
}
export function restoreDraftHistory(id, historyId, actor, expectedRevision) {
  return tx(() => {
    const p = product(id); assertRevision(p, expectedRevision);
    const row = q.get('SELECT definition FROM product_draft_history WHERE product_id=? AND id=?', id, historyId);
    if (!row) throw new HttpError(404, 'Dieser Arbeitsstand wurde nicht gefunden.');
    const result = writeDraft(id, parse(row.definition), actor, expectedRevision);
    audit(actor?.username, 'produkt-arbeitsstand-wiederhergestellt', id, { historyId });
    return result;
  });
}
export function discardDraft(id, actor, expectedRevision) {
  return tx(() => {
    const p = product(id); assertRevision(p, expectedRevision);
    if (!p.published_version) throw new HttpError(409, 'Das Produkt hat noch keine Live-Version. Verwenden Sie „Archivieren“.');
    retainDraft(p, 'Vor Zurücksetzen');
    const def = parse(q.get('SELECT definition FROM product_versions WHERE product_id=? AND version=?', id, p.published_version).definition);
    q.run('UPDATE products SET draft=NULL,draft_updated_at=NULL,draft_updated_by=NULL,draft_revision=draft_revision+1,name=?,family=? WHERE id=?', def.name, def.family || null, id);
    audit(actor?.username, 'entwurf-verworfen', id);
  });
}
