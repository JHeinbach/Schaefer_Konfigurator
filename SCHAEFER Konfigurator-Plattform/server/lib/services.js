/* Fachlogik des Servers: Produkte laden, Konfigurationen berechnen und speichern, Status, Nummern */
import crypto from 'node:crypto';
import { q, now, parse, tx, nextCounter, getSetting, audit } from './db.js';
import { evaluate, summarize, validateDefinition, extendedNumber } from '../../shared/engine.js';
import { HttpError } from './http.js';
import { writeDraft, releaseProduct, plannedRelease } from './product-workflow.js';

export const STATUS = {
  entwurf:        { name: 'Entwurf', hint: 'Nur für den Kunden sichtbar, noch nicht übermittelt.', color: 'grau', customerEdit: true },
  uebermittelt:   { name: 'Übermittelt', hint: 'Beim Vertrieb eingegangen, wartet auf Bearbeitung.', color: 'blau' },
  in_bearbeitung: { name: 'In Bearbeitung', hint: 'Der Vertrieb prüft die Konfiguration.', color: 'blau' },
  rueckfrage:     { name: 'Rückfrage', hint: 'Es gibt eine Frage an den Kunden.', color: 'gelb', customerEdit: true },
  angebot:        { name: 'Angebot erstellt', hint: 'Ein Angebot wurde erstellt bzw. versendet.', color: 'gruen' },
  bestellt:       { name: 'Bestellt', hint: 'Auftrag erteilt.', color: 'gruen' },
  abgelehnt:      { name: 'Nicht realisierbar', hint: 'Kann so nicht geliefert werden.', color: 'rot' },
  archiviert:     { name: 'Archiviert', hint: 'Abgeschlossen und abgelegt.', color: 'grau' },
};
export const statusName = s => (STATUS[s] || { name: s }).name;

/* ---------------- Produkte ---------------- */
export function productRow(id) { return q.get('SELECT * FROM products WHERE id = ?', id); }

/** Veröffentlichte (live) Definition – oder null */
export function publishedDefinition(id, version) {
  const p = productRow(id); if (!p) return null;
  const v = version || p.published_version; if (!v) return null;
  const r = q.get('SELECT definition, version, published_at FROM product_versions WHERE product_id = ? AND version = ?', id, v);
  if (!r) return null;
  const def = parse(r.definition); def._version = r.version; def._publishedAt = r.published_at; return def;
}
/** Entwurf (Arbeitsstand) – falls keiner existiert, die Live-Version */
export function draftDefinition(id) {
  const p = productRow(id); if (!p) return null;
  if (p.draft) { const d = parse(p.draft); d._draft = true; d._version = p.published_version || 0; return d; }
  return publishedDefinition(id);
}
export function isLive(p) { return p && p.status === 'live' && p.published_version && (!p.live_from || p.live_from <= now()); }

/** Zentrale Preisliste (aus SAP importiert) – nur die für diese Definition relevanten Nummern */
export function priceListFor(def) {
  const all = getSetting('priceList', { list: {} }).list || {};
  if (!Object.keys(all).length) return {};
  const out = {};
  for (const p of def.positions || []) for (const r of p.rows || []) {
    const s = String(r.sap || '');
    if (!s.includes('{')) { if (all[s] !== undefined) out[s] = all[s]; }
    else { const pre = s.split('{')[0]; for (const k of Object.keys(all)) if (k.startsWith(pre)) out[k] = all[k]; }
  }
  return out;
}

/* ---------------- Konfigurationen ---------------- */
export function newConfigId() { const y = String(new Date().getFullYear()).slice(2); return `K${y}-${String(nextCounter('konf' + y)).padStart(5, '0')}`; }

/** Werte serverseitig neu berechnen (Regeln, Stückliste, Nummern). Der Browser liefert nur die Auswahl. */
export function computeConfiguration(def, values, customer) {
  const ev = evaluate(def, values || {}, { priceList: priceListFor(def), discount: customer && customer.rabatt ? customer.rabatt / 100 : 0 });
  const rows = summarize(def, ev);
  return { ev, rows };
}
export function registerNumber(def, ev) {
  const n = ev.numbers;
  // Keep registered legacy references stable, and never let a collision alias another product.
  const registered = q.get('SELECT * FROM product_numbers WHERE product_id=? AND canonical=? ORDER BY created_at LIMIT 1', def.id, n.canonical);
  if (registered) { n.endNumber=registered.nummer; n.isCatalogItem=n.isCatalogItem && n.endNumber===n.base; return n.endNumber; }
  let candidate=n.endNumber;
  const prefix=n.configuredNumber.split('-')[0];
  for (let bytes=10; bytes<=30; bytes+=5) {
    const existing=q.get('SELECT * FROM product_numbers WHERE nummer=?',candidate);
    if (!existing) {
      q.run('INSERT INTO product_numbers(nummer, product_id, canonical, base, type_key, created_at) VALUES(?,?,?,?,?,?)',candidate,def.id,n.canonical,n.base || '',n.typeKey || '',now());
      n.endNumber=candidate;n.isCatalogItem=n.isCatalogItem && candidate===n.base;return candidate;
    }
    if (existing.product_id===def.id && existing.canonical===n.canonical) return candidate;
    candidate=extendedNumber(prefix,n.canonical,bytes);
  }
  throw new HttpError(409,'Konfigurationsreferenz konnte nicht eindeutig registriert werden.');
}
export function buildSummary(def, ev, rows) {
  return {
    productName: def.name, version: def._version || null, definition: def, technicalRows: rows,
    rows: rows.map(r => ({ g: r.group, n: r.name, v: r.valueName, c: r.c, val: r.value, code: r.code })),
    bom: ev.bom, numbers: ev.numbers, adjustments: ev.adjustments, problems: ev.problems,
  };
}
export function eventsFor(configId, includeInternal) {
  return q.all(`SELECT * FROM config_events WHERE config_id = ? ${includeInternal ? '' : 'AND public = 1'} ORDER BY id`, configId);
}
export function addEvent(configId, actor, type, data = {}) {
  q.run('INSERT INTO config_events(config_id, at, actor_kind, actor_id, actor_name, type, from_status, to_status, text, public) VALUES(?,?,?,?,?,?,?,?,?,?)',
    configId, now(), actor ? actor.kind : 'system', actor ? actor.id : null, actor ? (actor.kind === 'kunde' ? (actor.firma || actor.name) : actor.name) : 'System', type, data.from || null, data.to || null, data.text || null, data.public === false ? 0 : 1);
}
/** Datensatz für die Ausgabe (Kunde sieht keine internen Felder) */
export function configOut(c, { internal = false, withDefinition = false } = {}) {
  if (!c) return null;
  const s = parse(c.summary, {});
  if (withDefinition) s.definition ||= c.product_version ? publishedDefinition(c.product_id,c.product_version) : null;
  else { delete s.definition; delete s.technicalRows; }
  const out = {
    id: c.id, nummer: c.nummer, productId: c.product_id, productVersion: c.product_version, title: c.title, values: parse(c.vals, {}), quantity: c.quantity,
    status: c.status, statusName: statusName(c.status), statusHint: (STATUS[c.status] || {}).hint || '', customerEdit: !!(STATUS[c.status] || {}).customerEdit,
    kommentar: c.kommentar || '', thumb: c.thumb || null, source: c.source, createdAt: c.created_at, updatedAt: c.updated_at, submittedAt: c.submitted_at,
    summary: s,
  };
  if (withDefinition && s.definition) {
    out.priceList = priceListFor(s.definition);
    out.discount = c.customer_id ? (q.get('SELECT rabatt FROM customers WHERE id=?',c.customer_id)?.rabatt || 0) / 100 : 0;
  }
  if (internal) {
    out.internNotiz = c.intern_notiz || ''; out.bearbeiterId = c.bearbeiter_id; out.kontakt = parse(c.kontakt, null); out.customerId = c.customer_id;
    if (c.customer_id) { const k = q.get('SELECT id, kundennummer, firma, ansprechpartner, email, telefon, rabatt FROM customers WHERE id = ?', c.customer_id); out.kunde = k; }
    if (c.bearbeiter_id) { const u = q.get('SELECT id, name FROM users WHERE id = ?', c.bearbeiter_id); out.bearbeiter = u ? u.name : ''; }
  }
  return out;
}

export function saveConfiguration({ id, customer, productId, values, title, quantity, kommentar, thumb, status, source, kontakt, actor, useDraft }) {
  const p = productRow(productId);
  if (!p) throw new HttpError(404, 'Das Produkt gibt es nicht (mehr).');
  const old = id ? q.get('SELECT * FROM configurations WHERE id = ?', id) : null;
  if (id && !old) throw new HttpError(404, 'Konfiguration nicht gefunden.');
  if (old && old.product_id !== productId) throw new HttpError(409, 'Das Produkt einer gespeicherten Konfiguration kann nicht gewechselt werden.');
  const snapshot = old ? parse(old.summary, {}) : null;
  const def = useDraft ? draftDefinition(productId) : old ? (snapshot.definition || (old.product_version ? publishedDefinition(productId, old.product_version) : null)) : publishedDefinition(productId);
  if (!def) throw new HttpError(409, 'Dieses Produkt ist derzeit nicht freigegeben.');
  const { ev, rows } = computeConfiguration(def, values, customer);
  const nummer = registerNumber(def, ev);
  const summary = buildSummary(def, ev, rows);
  const qty = Math.max(1, Math.min(9999, Number(quantity) || 1));
  const t = now();
  if (thumb && (typeof thumb !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(thumb) || thumb.length > 400000)) thumb = null;
  return tx(() => {
    if (id) {
      const old = q.get('SELECT * FROM configurations WHERE id = ?', id);
      if (!old) throw new HttpError(404, 'Konfiguration nicht gefunden.');
      q.run('UPDATE configurations SET nummer=?, product_version=?, title=?, vals=?, quantity=?, summary=?, kommentar=COALESCE(?, kommentar), thumb=COALESCE(?, thumb), updated_at=? WHERE id=?',
        nummer, def._version || null, title || old.title, JSON.stringify(ev.values), qty, JSON.stringify(summary), kommentar ?? null, thumb || null, t, id);
      addEvent(id, actor, 'geaendert', { text: 'Konfiguration geändert', public: true });
      return q.get('SELECT * FROM configurations WHERE id = ?', id);
    }
    const nid = newConfigId();
    q.run('INSERT INTO configurations(id, nummer, customer_id, product_id, product_version, title, vals, quantity, summary, status, kommentar, kontakt, source, thumb, created_at, updated_at, submitted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      nid, nummer, customer ? customer.id : null, productId, def._version || null, title || def.name, JSON.stringify(ev.values), qty, JSON.stringify(summary), status || 'entwurf', kommentar || null, kontakt ? JSON.stringify(kontakt) : null, source || 'konfigurator', thumb || null, t, t, status && status !== 'entwurf' ? t : null);
    addEvent(nid, actor, 'erstellt', { to: status || 'entwurf', text: status === 'uebermittelt' ? 'Konfiguration übermittelt' : 'Konfiguration gespeichert' });
    return q.get('SELECT * FROM configurations WHERE id = ?', nid);
  });
}

export function changeStatus(conf, to, actor, text, { notify = true } = {}) {
  if (!STATUS[to]) throw new HttpError(400, 'Unbekannter Status.');
  const t = now();
  q.run('UPDATE configurations SET status = ?, updated_at = ?, submitted_at = COALESCE(submitted_at, CASE WHEN ? = \'uebermittelt\' THEN ? END) WHERE id = ?', to, t, to, t, conf.id);
  addEvent(conf.id, actor, 'status', { from: conf.status, to, text: text || '', public: true });
  if (actor && actor.kind === 'mitarbeiter') audit(actor.username, 'status', conf.id, { from: conf.status, to });
  return q.get('SELECT * FROM configurations WHERE id = ?', conf.id);
}

/* ---------------- Produktverwaltung ---------------- */
export function saveDraft(id, def, actor, expectedRevision) {
  return writeDraft(id, def, actor, expectedRevision);
}
export function publishProduct(id, actor, note, options) {
  return releaseProduct(id, actor, note, options).version;
}
export function productListItem(p, definition) {
  const def = definition || (p.draft ? parse(p.draft, {}) : (publishedDefinition(p.id) || {}));
  return {
    id: p.id, name: def.name || p.name, family: def.family || p.family, revision: p.draft_revision, planned: plannedRelease(p.id), status: p.status, sort: p.sort, publishedVersion: p.published_version, hasDraft: !!p.draft,
    draftUpdatedAt: p.draft_updated_at, draftUpdatedBy: p.draft_updated_by, liveFrom: p.live_from, image: (def.images || [])[0] || def.thumb || null,
    tagline: def.tagline || '', category: def.category || '', modelType: def.model ? def.model.type : 'none', builder: def.model ? def.model.builder : null,
    characteristics: (def.characteristics || []).length, articles: (def.positions || []).reduce((s, x) => s + (x.rows || []).length, 0), dataStatus: def.dataStatus || '',
  };
}
export const randomId = (n = 10) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, '').slice(0, n).toLowerCase();
