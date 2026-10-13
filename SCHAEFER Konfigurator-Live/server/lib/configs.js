/* =====================================================================
   SCHÄFER Konfigurator Live – Konfigurationen (Kunde ⇄ Vertrieb)
   ---------------------------------------------------------------------
   Inhalt
     1. Status und ihre Bedeutung (wer darf wann bearbeiten)
     2. Sichtbarkeit: Wer darf welche Konfiguration sehen / ändern
     3. Berechnen (Regel-Engine auf dem Server), Endproduktnummer registrieren
     4. Speichern mit Konfliktschutz (Revision) – beide Seiten arbeiten am selben Stand
     5. Verlauf (Nachrichten, Statuswechsel, Änderungen)
     6. Ausgabe für Kunde bzw. Mitarbeiter (interne Felder nur für Mitarbeiter)

   Grundsatz: Der Browser schickt nur die Auswahl { merkmal: wert }. Preise,
   Stückliste und Nummern berechnet ausschließlich der Server – manipulierte
   Preise aus dem Browser sind damit wirkungslos.
   ===================================================================== */
import { q, tx, nextCounter, audit } from './db.js';
import { HttpError } from './http.js';
import { evaluate, summarize, extendedNumber } from '../../shared/engine.js';
import { productRow, publishedDefinition, draftDefinition } from './products.js';
import { can } from './auth.js';

/* ---------------------------------------------------------------------
   1. Status
   --------------------------------------------------------------------- */
export const STATUS = {
  entwurf:        { name: 'In Arbeit', hint: 'Wird noch zusammengestellt. Kunde und Vertrieb können ändern.', customerEdit: true, staffEdit: true },
  uebermittelt:   { name: 'Angefragt', hint: 'Der Kunde hat die Konfiguration an SCHÄFER geschickt.', customerEdit: false, staffEdit: true },
  in_bearbeitung: { name: 'In Prüfung', hint: 'Der Vertrieb prüft die Konfiguration.', customerEdit: false, staffEdit: true },
  rueckfrage:     { name: 'Rückfrage', hint: 'Es gibt eine Frage an den Kunden. Beide Seiten können ändern.', customerEdit: true, staffEdit: true },
  angebot:        { name: 'Angebot erstellt', hint: 'Ein Angebot liegt vor. Änderungen bitte als Kopie.', customerEdit: false, staffEdit: false },
  bestellt:       { name: 'Bestellt', hint: 'Auftrag erteilt.', customerEdit: false, staffEdit: false },
  abgelehnt:      { name: 'Nicht realisierbar', hint: 'Kann so nicht geliefert werden – siehe Nachricht.', customerEdit: false, staffEdit: false },
  archiviert:     { name: 'Archiviert', hint: 'Abgeschlossen und abgelegt.', customerEdit: false, staffEdit: false },
};
const statusName = s => (STATUS[s] || { name: s }).name;

/* ---------------------------------------------------------------------
   2. Sichtbarkeit
   Vertrieb: eigene Konfigurationen, Konfigurationen eigener Kunden und der
   gemeinsame Eingang (neue Anfragen ohne betreuende Person).
   Verwaltung: alles. Produktmanagement: keine Kundendaten.
   Kunde: nur eigene und ihm ausdrücklich geteilte Konfigurationen.
   --------------------------------------------------------------------- */
/** SQL-Bedingung für die Liste der Mitarbeiterin/des Mitarbeiters (Tabellenalias c = configurations, k = customers) */
export function staffScope(user, startIndex = 1) {
  if (can(user, 'kunden_alle')) return { sql: 'TRUE', params: [] };
  if (!can(user, 'konfigurationen')) return { sql: 'FALSE', params: [] };
  const i = startIndex;
  return { sql: `(c.owner_id = $${i} OR k.owner_id = $${i} OR (c.owner_id IS NULL AND k.owner_id IS NULL))`, params: [user.id] };
}
export async function staffCanSee(user, conf) {
  if (!user || user.kind !== 'staff') return false;
  if (can(user, 'kunden_alle')) return true;
  if (!can(user, 'konfigurationen')) return false;
  if (conf.owner_id === user.id) return true;
  const k = conf.customer_id ? await q.one('SELECT owner_id FROM customers WHERE id = $1', conf.customer_id) : null;
  if (k && k.owner_id === user.id) return true;
  return conf.owner_id === null && (!k || k.owner_id === null);
}
export const customerCanSee = (user, conf) => !!(user && user.kind === 'kunde' && conf.customer_id === user.id && conf.shared);

/** Konfiguration laden und Zugriff prüfen – Nicht-Berechtigte erhalten „nicht gefunden“ (verrät nicht, dass es sie gibt) */
export async function loadForUser(user, id) {
  const c = await q.one('SELECT * FROM configurations WHERE id = $1', String(id || ''));
  const ok = c && (user?.kind === 'staff' ? await staffCanSee(user, c) : customerCanSee(user, c));
  if (!ok) throw new HttpError(404, 'Diese Konfiguration wurde nicht gefunden.', { hinweis: 'Vielleicht wurde sie gelöscht oder sie ist nicht für Ihr Konto freigegeben. Bitte die Liste neu laden.', code: 'konfiguration_fehlt' });
  return c;
}

/* ---------------------------------------------------------------------
   3. Berechnen und Nummern
   --------------------------------------------------------------------- */
export async function newConfigId() {
  const y = String(new Date().getFullYear()).slice(2);
  return `K${y}-${String(await nextCounter('konf' + y)).padStart(5, '0')}`;
}
export function computeConfiguration(def, values, rabatt = 0) {
  const ev = evaluate(def, values && typeof values === 'object' ? values : {}, { discount: rabatt ? rabatt / 100 : 0 });
  return { ev, rows: summarize(def, ev) };
}
/** Endproduktnummer dauerhaft registrieren (gleiche Auswahl → immer gleiche Nummer, Kollisionen werden verlängert) */
export async function registerNumber(def, ev) {
  const n = ev.numbers;
  const known = await q.one('SELECT nummer FROM product_numbers WHERE product_id = $1 AND canonical = $2 ORDER BY created_at LIMIT 1', def.id, n.canonical);
  if (known) { n.endNumber = known.nummer; return known.nummer; }
  let candidate = n.endNumber; const prefix = n.configuredNumber.split('-')[0];
  for (let bytes = 10; bytes <= 30; bytes += 5) {
    const ins = await q.run('INSERT INTO product_numbers(nummer, product_id, canonical, base, type_key) VALUES($1,$2,$3,$4,$5) ON CONFLICT (nummer) DO NOTHING', candidate, def.id, n.canonical, n.base || '', n.typeKey || '');
    if (ins) { n.endNumber = candidate; return candidate; }
    const ex = await q.one('SELECT product_id, canonical FROM product_numbers WHERE nummer = $1', candidate);
    if (ex && ex.product_id === def.id && ex.canonical === n.canonical) return candidate;
    candidate = extendedNumber(prefix, n.canonical, bytes);
  }
  throw new HttpError(409, 'Für diese Auswahl konnte keine eindeutige Nummer vergeben werden.', { hinweis: 'Bitte erneut speichern. Bleibt der Fehler, das Entwicklungsteam informieren.', code: 'nummer_kollision' });
}
function buildSummary(def, ev, rows) {
  return { productName: def.name, version: def._version || null, definition: def, technicalRows: rows,
    rows: rows.map(r => ({ g: r.group, n: r.name, v: r.valueName, c: r.c, val: r.value, code: r.code })),
    bom: ev.bom, numbers: ev.numbers, adjustments: ev.adjustments, problems: ev.problems };
}

/* ---------------------------------------------------------------------
   4. Speichern
   --------------------------------------------------------------------- */
const clip = (v, n) => String(v ?? '').slice(0, n);
const okThumb = t => (typeof t === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(t) && t.length <= 400_000) ? t : null;

/**
 * Neue Konfiguration oder Änderung einer bestehenden.
 * actor: { kind: 'kunde'|'staff'|'gast', id, name }
 */
export async function saveConfiguration({ id, expectedRevision, productId, values, title, quantity, kommentar, thumb, customerId, ownerId, shared, status, source, kontakt, actor, useDraft = false }) {
  return tx(async () => {
    const old = id ? await q.one('SELECT * FROM configurations WHERE id = $1 FOR UPDATE', id) : null;
    if (id && !old) throw new HttpError(404, 'Diese Konfiguration wurde nicht gefunden.', { code: 'konfiguration_fehlt' });
    if (old) {
      const st = STATUS[old.status] || {};
      if (actor.kind === 'kunde' && !st.customerEdit) throw new HttpError(409, `Die Konfiguration hat den Status „${statusName(old.status)}“ und kann nicht mehr geändert werden.`, { hinweis: 'Speichern Sie Ihre Änderung als Kopie („Als neue Konfiguration speichern“) oder schreiben Sie Ihrer Ansprechperson eine Nachricht.', code: 'gesperrt' });
      if (actor.kind === 'staff' && !st.staffEdit) throw new HttpError(409, `Die Konfiguration hat den Status „${statusName(old.status)}“ und ist abgeschlossen.`, { hinweis: 'Für Änderungen bitte eine Kopie anlegen. So bleibt das Angebot nachvollziehbar.', code: 'gesperrt' });
      if (expectedRevision !== undefined && Number(expectedRevision) !== old.revision) {
        throw new HttpError(409, `${old.updated_by || 'Jemand'} hat diese Konfiguration inzwischen geändert.`, { hinweis: 'Ihre Änderung wurde NICHT gespeichert, damit nichts überschrieben wird. Laden Sie den aktuellen Stand und übernehmen Sie Ihre Änderung erneut – oder speichern Sie Ihre Fassung als Kopie.', code: 'veraltet', details: { revision: old.revision, von: old.updated_by, am: old.updated_at } });
      }
    }
    const pid = old ? old.product_id : String(productId || '');
    const p = await productRow(pid);
    if (!p) throw new HttpError(404, 'Dieses Produkt gibt es nicht (mehr).', { code: 'produkt_fehlt' });
    // Bestehende Konfigurationen rechnen mit „ihrer“ Produktversion weiter; neue mit der veröffentlichten (Mitarbeiter optional Entwurf)
    const def = old ? (old.summary?.definition || await publishedDefinition(pid, old.product_version)) : useDraft ? await draftDefinition(pid) : await publishedDefinition(pid);
    if (!def) throw new HttpError(409, 'Dieses Produkt ist derzeit nicht veröffentlicht.', { hinweis: 'Bitte später erneut versuchen oder den Vertrieb kontaktieren.', code: 'nicht_veroeffentlicht' });
    const cid = old ? old.customer_id : (customerId ?? null);
    const cust = cid ? await q.one('SELECT rabatt FROM customers WHERE id = $1', cid) : null;
    const { ev, rows } = computeConfiguration(def, values, cust ? Number(cust.rabatt) : 0);
    const nummer = await registerNumber(def, ev);
    const summary = buildSummary(def, ev, rows);
    const qty = Math.max(1, Math.min(9999, Math.round(Number(quantity) || 1)));
    const who = clip(actor.name || '', 120);
    if (old) {
      await q.run(`UPDATE configurations SET nummer=$1, title=$2, vals=$3, quantity=$4, summary=$5, kommentar=COALESCE($6, kommentar), thumb=COALESCE($7, thumb),
        revision = revision + 1, updated_at = now(), updated_by = $8 WHERE id = $9`,
        nummer, clip(title || old.title, 160), JSON.stringify(ev.values), qty, JSON.stringify(summary), kommentar == null ? null : clip(kommentar, 2000), okThumb(thumb), who, old.id);
      await addEvent(old.id, actor, 'geaendert', changeText(old.summary, summary));
      return q.one('SELECT * FROM configurations WHERE id = $1', old.id);
    }
    const nid = await newConfigId();
    await q.run(`INSERT INTO configurations(id, nummer, product_id, product_version, title, vals, quantity, summary, customer_id, owner_id, shared, status, kommentar, kontakt, thumb, source, updated_by, submitted_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      nid, nummer, pid, def._version || null, clip(title || def.name, 160), JSON.stringify(ev.values), qty, JSON.stringify(summary), cid, ownerId ?? null, !!shared, status || 'entwurf',
      clip(kommentar, 2000), kontakt ? JSON.stringify(kontakt) : null, okThumb(thumb), source || 'kunde', who, status === 'uebermittelt' ? new Date().toISOString() : null);
    await addEvent(nid, actor, 'erstellt', status === 'uebermittelt' ? 'Anfrage an SCHÄFER gesendet' : 'Konfiguration angelegt');
    return q.one('SELECT * FROM configurations WHERE id = $1', nid);
  });
}
/** Kurzbeschreibung der Änderung für den Verlauf („Abteilbreite: 300 mm → 400 mm“) */
function changeText(a, b) {
  const before = new Map((a?.rows || []).map(r => [r.c, r.v])), out = [];
  for (const r of b.rows || []) if (before.has(r.c) && before.get(r.c) !== r.v) out.push(`${r.n}: ${before.get(r.c)} → ${r.v}`);
  return out.length ? out.slice(0, 6).join(' · ') + (out.length > 6 ? ` · … (${out.length - 6} weitere)` : '') : 'Konfiguration gespeichert';
}

export async function changeStatus(conf, to, actor, text = '') {
  if (!STATUS[to]) throw new HttpError(400, 'Unbekannter Status.', { code: 'status_unbekannt' });
  if (conf.status === to) return conf;
  await q.run("UPDATE configurations SET status = $1, revision = revision + 1, updated_at = now(), updated_by = $2, submitted_at = CASE WHEN $1 = 'uebermittelt' THEN COALESCE(submitted_at, now()) ELSE submitted_at END WHERE id = $3", to, clip(actor.name, 120), conf.id);
  await addEvent(conf.id, actor, 'status', `${statusName(conf.status)} → ${statusName(to)}${text ? ': ' + clip(text, 500) : ''}`);
  if (actor.kind === 'staff') await audit(actor.email, 'status', conf.id, { von: conf.status, nach: to });
  return q.one('SELECT * FROM configurations WHERE id = $1', conf.id);
}

/* ---------------------------------------------------------------------
   5. Verlauf
   --------------------------------------------------------------------- */
export async function addEvent(configId, actor, type, text = '', intern = false) {
  const name = actor ? (actor.kind === 'kunde' ? (actor.firma || actor.name) : actor.name) : 'System';
  await q.run('INSERT INTO config_events(config_id, actor_kind, actor_id, actor_name, type, text, intern) VALUES($1,$2,$3,$4,$5,$6,$7)',
    configId, actor ? actor.kind : 'system', actor && Number.isInteger(actor.id) ? actor.id : null, clip(name, 160), type, clip(text, 4000), !!intern);
}
export const eventsFor = (configId, includeIntern) => q.all(`SELECT id, at, actor_kind AS "actorKind", actor_name AS "actorName", type, text, intern FROM config_events WHERE config_id = $1 ${includeIntern ? '' : 'AND intern = false'} ORDER BY id`, configId);

/* ---------------------------------------------------------------------
   6. Ausgabe
   --------------------------------------------------------------------- */
export async function configOut(c, { staff = false, withDefinition = false } = {}) {
  const s = { ...(c.summary || {}) };
  if (!withDefinition) { delete s.definition; delete s.technicalRows; }
  const st = STATUS[c.status] || {};
  const out = {
    id: c.id, nummer: c.nummer, productId: c.product_id, productVersion: c.product_version, title: c.title, values: c.vals, quantity: c.quantity,
    status: c.status, statusName: statusName(c.status), statusHint: st.hint || '', customerEdit: !!st.customerEdit, staffEdit: !!st.staffEdit,
    revision: c.revision, shared: c.shared, kommentar: c.kommentar, thumb: c.thumb, source: c.source,
    createdAt: c.created_at, updatedAt: c.updated_at, updatedBy: c.updated_by, submittedAt: c.submitted_at, summary: s,
  };
  if (withDefinition) {
    const cust = c.customer_id ? await q.one('SELECT rabatt FROM customers WHERE id = $1', c.customer_id) : null;
    out.discount = cust ? Number(cust.rabatt) / 100 : 0; out.priceList = {};
  }
  const owner = c.owner_id ? await q.one('SELECT name, email, phone FROM staff WHERE id = $1', c.owner_id) : null;
  out.betreuung = owner ? { name: owner.name, email: owner.email, telefon: owner.phone } : null;
  if (staff) {
    out.ownerId = c.owner_id; out.customerId = c.customer_id; out.kontakt = c.kontakt;
    out.kunde = c.customer_id ? await q.one('SELECT id, kundennummer, firma, ansprechpartner, email, telefon, rabatt, login_status AS "loginStatus", owner_id AS "ownerId" FROM customers WHERE id = $1', c.customer_id) : null;
  }
  return out;
}
export { statusName };
