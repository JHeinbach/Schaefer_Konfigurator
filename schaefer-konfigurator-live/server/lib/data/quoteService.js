// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Vorgänge / Angebote (quotes, quote_items, quote_events)
   ---------------------------------------------------------------------
   Inhalt
     1. Status: Bedeutung und wer in welchem Status ändern darf
     2. Sichtbarkeit: Vertrieb eigene + Kunden + gemeinsamer Eingang; Verwaltung/Technik alles;
        Kunde nur eigene, ausdrücklich geteilte; Mitarbeiter nur im eigenen Bereich (Betriebseinrichtungen / IT Systems)
     3. Speichern: Engine neu rechnen → Endproduktnummer → save_quote_atomic (Kopf + Positionen +
        Merkmalsbewertung in EINER Transaktion); Verlauf; saveMany: mehrere Vorgänge zusammen (Warenkorb)
     4. Kopfänderungen: Titel/Menge, Kunde, Status, teilen, Betreuung übernehmen, kopieren, löschen
     5. Verlauf (Nachrichten, Notizen, Statuswechsel)
     6. Listen und Kennzahlen – je Bereich (betrieb/rack, über das Produkt, Migration 0009)
     7. Ausgabe (QuoteDto, bisherige Feldnamen) und Exportdaten (aus den gespeicherten Positionen);
        SAP-Übertragung per REST: Sperre gegen Doppelversand, Ergebnis festhalten

   Architekturregeln (AGENTS.md): Speichern NUR über save_quote_atomic – so bleiben
   quotes.ui_config_state (Wiederladen im Konfigurator) und quote_items (SQL/SAP-Stückliste) immer
   gleich. Positionen werden nie geändert; jede inhaltliche Änderung erzeugt eine neue Version.
   Nach außen heißt ein Vorgang „K26-4837291“ (quote_number, zufällig seit Migration 0019; ältere „K26-00001“); die UUID bleibt intern.
   ===================================================================== */
import { q, tx } from '../db.js';
import { HttpError, fail } from '../http.js';
import { can } from '../permissions.js';
import { QUOTE_STATUS, QUOTE_SOURCE, EVENT_TYPE, ACTOR_KIND, OPEN_QUOTE_STATUSES, PORTAL_STATUS, LOCKED_QUOTE_STATUSES } from './codes.js';
import { audit } from './system.js';
import * as catalog from './catalogService.js';
import * as customers from './customerService.js';
import { contactOf, isUuid } from './profileService.js';
import { evaluateConfiguration, buildSnapshot, toQuoteItems, toCharacteristicValues } from './ruleEngineService.js';

/** @typedef {import('./database.types.js').Row<'quotes'>} QuoteRow */
/** @typedef {import('./domain.types.js').Actor} Actor */
/** @typedef {import('./domain.types.js').StaffActor} StaffActor */
/** @typedef {import('./domain.types.js').CustomerActor} CustomerActor */

/* ---------------------------------------------------------------------
   1. Status (API-Codes; Datenbank-Codes siehe codes.js)
   --------------------------------------------------------------------- */
export const STATUS = {
  entwurf:        { name: 'In Arbeit', hint: 'Wird noch zusammengestellt. Kunde und Vertrieb können ändern.', customerEdit: true, staffEdit: true },
  uebermittelt:   { name: 'Angefragt', hint: 'Der Kunde hat die Konfiguration an SCHÄFER geschickt.', customerEdit: false, staffEdit: true },
  in_bearbeitung: { name: 'In Prüfung', hint: 'Der Vertrieb prüft die Konfiguration.', customerEdit: false, staffEdit: true },
  rueckfrage:     { name: 'Rückfrage', hint: 'Es gibt eine Frage an den Kunden. Beide Seiten können ändern.', customerEdit: true, staffEdit: true },
  geprueft:       { name: 'Geprüft', hint: 'Technisch geprüft und machbar – bereit für das Angebot.', customerEdit: false, staffEdit: true },
  angebot:        { name: 'Angebot erstellt', hint: 'Ein Angebot liegt vor. Änderungen bitte als Kopie.', customerEdit: false, staffEdit: false },
  bestellt:       { name: 'Bestellt', hint: 'Auftrag erteilt. Zur Übergabe an SAP vorgemerkt.', customerEdit: false, staffEdit: false },
  abgelehnt:      { name: 'Nicht realisierbar', hint: 'Kann so nicht geliefert werden – siehe Nachricht.', customerEdit: false, staffEdit: false },
  archiviert:     { name: 'Archiviert', hint: 'Abgeschlossen und abgelegt.', customerEdit: false, staffEdit: false },
};
/** @typedef {keyof typeof STATUS} StatusCode */
/** @param {string} s */
export const statusName = s => (/** @type {Record<string, { name: string }>} */ (STATUS))[s]?.name || s;
/** @param {QuoteRow} row @returns {StatusCode} */
const apiStatus = row => /** @type {StatusCode} */ (QUOTE_STATUS.api(row.status));
export const toApiStatus = apiStatus;
const clip = (/** @type {unknown} */ v, /** @type {number} */ n) => String(v ?? '').trim().slice(0, n);
/** @param {unknown} v */
const qtyOf = v => Math.max(1, Math.min(9999, Math.round(Number(v) || 1)));

/* ---------------------------------------------------------------------
   2. Sichtbarkeit
   --------------------------------------------------------------------- */
/** SQL-Bedingung für Mitarbeiterlisten (Alias c = quotes, k = customers) @param {StaffActor} user @param {number} [i] */
export function staffScope(user, i = 1) {
  const only = singleArea(user);
  // Bereich der Person (Betriebseinrichtungen oder IT Systems): fester Wert aus areasOf(), deshalb direkt im SQL
  const inArea = only ? ` AND c.product_id IN (SELECT id FROM products WHERE area = '${only}')` : '';
  if (can(user, 'kunden_alle')) return { sql: only ? `(TRUE${inArea})` : 'TRUE', params: [] };
  if (!can(user, 'konfigurationen')) return { sql: 'FALSE', params: [] };
  return { sql: `((c.sales_user_id = $${i} OR k.assigned_sales_user_id = $${i} OR (c.sales_user_id IS NULL AND k.assigned_sales_user_id IS NULL))${inArea})`, params: [user.id] };
}
/** Einziger Bereich einer Person – null, wenn sie beide sehen darf @param {StaffActor} user @returns {'betrieb' | 'rack' | null} */
function singleArea(user) {
  const b = user.bereiche || ['betrieb', 'rack'];
  return b.includes('betrieb') && b.includes('rack') ? null : b.includes('rack') ? 'rack' : 'betrieb';
}
/** @param {StaffActor} user @param {QuoteRow} c */
async function staffCanSee(user, c) {
  const only = singleArea(user);
  if (only && (await areaOfProduct(c.product_id)) !== only) return false;
  if (can(user, 'kunden_alle')) return true;
  if (!can(user, 'konfigurationen')) return false;
  if (c.sales_user_id === user.id) return true;
  const k = c.customer_id ? await q.one('SELECT assigned_sales_user_id FROM customers WHERE id = $1', c.customer_id) : null;
  if (k && k.assigned_sales_user_id === user.id) return true;
  return c.sales_user_id === null && (!k || k.assigned_sales_user_id === null);
}
/** @param {Actor | null} user @param {QuoteRow} c */
const customerCanSee = (user, c) => !!(user && user.kind === 'kunde' && c.customer_id === user.id && c.is_shared_with_customer);

/** Vorgang laden und Zugriff prüfen – Nicht-Berechtigte erhalten „nicht gefunden“ @param {Actor | null} user @param {unknown} number @returns {Promise<QuoteRow>} */
export async function loadForUser(user, number) {
  const c = await q.one('SELECT * FROM quotes WHERE quote_number = $1', String(number || '').slice(0, 40));
  const ok = c && (user?.kind === 'staff' ? await staffCanSee(user, c) : customerCanSee(user, c));
  if (!c || !ok) return fail(404, 'Diese Konfiguration wurde nicht gefunden.', { hinweis: 'Vielleicht wurde sie gelöscht oder sie ist nicht für Ihr Konto freigegeben. Bitte die Liste neu laden.', code: 'konfiguration_fehlt' });
  return c;
}
/** @param {string} id @returns {Promise<QuoteRow>} */
const reload = async id => /** @type {QuoteRow} */ (await q.one('SELECT * FROM quotes WHERE id = $1', id));

/* ---------------------------------------------------------------------
   3. Speichern
   --------------------------------------------------------------------- */
/**
 * @typedef {{ number?: string, expectedRevision?: number | string, productId?: string, values?: Record<string, unknown>, title?: string, quantity?: unknown,
 *   kommentar?: string | null, thumb?: string | null, customerId?: string | null, ownerId?: string | null, shared?: boolean, status?: StatusCode,
 *   source?: 'kunde' | 'vertrieb' | 'gast', kontakt?: import('./domain.types.js').GuestContact | null, actor: Actor, useDraft?: boolean,
 *   customerOverride?: string | null, copiedFrom?: string | null }} SaveInput
 */
const okThumb = (/** @type {unknown} */ t) => (typeof t === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(t) && t.length <= 400_000) ? t : null;

/** Neuer Vorgang oder Änderung – Engine rechnet neu, Speichern atomar über save_quote_atomic @param {SaveInput} input @returns {Promise<QuoteRow>} */
export async function save(input) {
  const { number, expectedRevision, productId, values, title, quantity, kommentar, thumb, customerId, ownerId, shared, status, source, kontakt, actor, useDraft = false, customerOverride, copiedFrom = null } = input;
  return tx(async () => {
    const old = number ? await q.one('SELECT * FROM quotes WHERE quote_number = $1 FOR UPDATE', number) : null;
    if (number && !old) throw new HttpError(404, 'Diese Konfiguration wurde nicht gefunden.', { code: 'konfiguration_fehlt' });
    if (old) {
      const st = STATUS[apiStatus(old)];
      if (actor.kind === 'kunde' && !st.customerEdit) throw new HttpError(409, `Die Konfiguration hat den Status „${st.name}“ und kann nicht mehr geändert werden.`, { hinweis: 'Speichern Sie Ihre Änderung als Kopie („Als neue Konfiguration“) oder schreiben Sie Ihrer Ansprechperson eine Nachricht.', code: 'gesperrt' });
      if (actor.kind === 'staff' && !st.staffEdit) throw new HttpError(409, `Die Konfiguration hat den Status „${st.name}“ und ist abgeschlossen.`, { hinweis: 'Für Änderungen bitte eine Kopie anlegen. So bleibt das Angebot nachvollziehbar.', code: 'abgeschlossen' });
      if (expectedRevision !== undefined && expectedRevision !== null && Number(expectedRevision) !== old.version) {
        throw new HttpError(409, `${old.updated_by_name || 'Jemand'} hat diese Konfiguration inzwischen geändert.`, { hinweis: 'Ihre Änderung wurde NICHT gespeichert, damit nichts überschrieben wird. Laden Sie den aktuellen Stand und übernehmen Sie Ihre Änderung erneut.', code: 'veraltet', details: { revision: old.version, von: old.updated_by_name } });
      }
    }
    const pid = old ? old.product_id : String(productId || '');
    const p = await catalog.productRow(pid);
    if (!p) throw new HttpError(404, 'Dieses Produkt gibt es nicht (mehr).', { code: 'produkt_fehlt' });
    // Kunden und Gäste nur für sichtbare Produkte; Mitarbeiter dürfen auch offline geschaltete (z. B. zum Testen)
    if (!old && actor.kind !== 'staff' && !catalog.isLive(p)) throw new HttpError(409, 'Dieses Produkt ist derzeit nicht veröffentlicht.', { hinweis: 'Bitte später erneut versuchen oder den Vertrieb kontaktieren.', code: 'nicht_veroeffentlicht' });
    // Bestehende Vorgänge rechnen mit „ihrer“ Produktversion weiter; neue mit der veröffentlichten (Mitarbeiter optional Entwurf)
    const def = old
      ? (old.product_version ? await catalog.publishedDefinition(pid, old.product_version) : (old.calculation_snapshot.definition || null))
      : useDraft ? await catalog.draftDefinition(pid) : await catalog.publishedDefinition(pid);
    if (!def) throw new HttpError(409, 'Dieses Produkt ist derzeit nicht veröffentlicht.', { hinweis: 'Bitte später erneut versuchen oder den Vertrieb kontaktieren.', code: 'nicht_veroeffentlicht' });
    const productVersion = def._draft || !def._version ? null : def._version;
    const cid = customerOverride !== undefined ? customerOverride : old ? old.customer_id : (customerId ?? null);
    const discount = await customers.discountPercent(cid);
    const { ev, rows } = evaluateConfiguration(def, values ?? (old ? old.ui_config_state.values : {}), discount);
    const productNumber = await catalog.registerProductNumber(def, ev);
    const snapshot = buildSnapshot(def, ev, rows, { includeDefinition: productVersion === null });
    const qty = quantity !== undefined ? qtyOf(quantity) : (old ? old.quantity : 1);
    /** @type {import('./database.types.js').QuoteSaveInput} */
    const header = {
      ...(old ? { id: old.id } : {}),
      title: clip(title || (old ? old.title : def.name), 160) || def.name, product_id: pid, product_version: productVersion,
      ...(customerOverride !== undefined || !old ? { customer_id: cid } : {}),
      ui_config_state: { productId: pid, productVersion, values: /** @type {Record<string, string | number>} */ (ev.values), quantity: qty },
      calculation_snapshot: snapshot, quantity: qty, product_number: productNumber,
      currency: ev.bom.currency, vat_rate: ev.bom.vat, discount_percent: Number(discount),
      ...(kommentar !== undefined && kommentar !== null ? { notes: clip(kommentar, 2000) } : {}),
      ...(okThumb(thumb) ? { thumbnail: okThumb(thumb) } : {}),
      updated_by_name: clip(actor.name || '', 120),
      ...(old ? {} : {
        sales_user_id: ownerId ?? null, status: QUOTE_STATUS.db(status || 'entwurf'), contact: kontakt || null, is_shared_with_customer: !!shared,
        source: QUOTE_SOURCE.db(source || 'kunde'), submitted_at: status === 'uebermittelt' ? new Date().toISOString() : null, copied_from_quote_id: copiedFrom,
      }),
    };
    const saved = /** @type {QuoteRow} */ (await q.one('SELECT * FROM save_quote_atomic($1, $2, $3, $4)',
      JSON.stringify(header), JSON.stringify(toQuoteItems(ev)), JSON.stringify(toCharacteristicValues(rows)), old ? old.version : null));
    if (old) await addEvent(saved.id, actor, 'geaendert', changeText(old.calculation_snapshot, snapshot));
    else await addEvent(saved.id, actor, 'erstellt', status === 'uebermittelt' ? 'Anfrage an SCHÄFER gesendet' : (copiedFrom ? 'Als Kopie angelegt' : 'Konfiguration angelegt'));
    return saved;
  });
}
/** Mehrere neue Vorgänge auf einmal (Warenkorb): alle oder keiner – scheitert einer, wird nichts angelegt
    @param {SaveInput[]} inputs @returns {Promise<QuoteRow[]>} */
export async function saveMany(inputs) {
  return tx(async () => { const out = []; for (const i of inputs) out.push(await save(i)); return out; });
}
/** Kurzbeschreibung der Änderung für den Verlauf („Abteilbreite: 300 mm → 400 mm“) @param {import('./domain.types.js').CalculationSnapshot} a @param {import('./domain.types.js').CalculationSnapshot} b */
function changeText(a, b) {
  const before = new Map((a?.rows || []).map(r => [r.c, r.v])), out = [];
  for (const r of b.rows || []) if (before.has(r.c) && before.get(r.c) !== r.v) out.push(`${r.n}: ${before.get(r.c)} → ${r.v}`);
  return out.length ? out.slice(0, 6).join(' · ') + (out.length > 6 ? ` · … (${out.length - 6} weitere)` : '') : 'Konfiguration gespeichert';
}

/* ---------------------------------------------------------------------
   4. Kopfänderungen
   --------------------------------------------------------------------- */
/** Titel und/oder Menge ändern. Menge ändert Preise → neu rechnen; der Titel geht auch bei abgeschlossenen Vorgängen.
    @param {QuoteRow} c @param {{ title?: string, quantity?: unknown, revision?: unknown }} b @param {StaffActor} actor */
export async function updateTitleAndQuantity(c, b, actor) {
  if (b.revision !== undefined && Number(b.revision) !== c.version) fail(409, `${c.updated_by_name || 'Jemand'} hat diese Konfiguration inzwischen geändert.`, { hinweis: 'Bitte neu laden und erneut ändern.', code: 'veraltet' });
  if (b.quantity !== undefined && qtyOf(b.quantity) !== c.quantity) return save({ number: c.quote_number, title: b.title, quantity: b.quantity, actor });
  await q.run('UPDATE quotes SET title = $1, version = version + 1, updated_by_name = $2 WHERE id = $3', clip(b.title ?? c.title, 160) || c.title, clip(actor.name, 120), c.id);
  return reload(c.id);
}
/** Kunden zuordnen/entfernen – der Rabatt ändert sich, deshalb wird neu gerechnet @param {QuoteRow} c @param {string | null} customerId @param {StaffActor} actor */
export async function setCustomer(c, customerId, actor) {
  if (LOCKED_QUOTE_STATUSES.includes(/** @type {any} */ (c.status))) fail(409, `Die Konfiguration hat den Status „${statusName(apiStatus(c))}“; der Kunde kann nicht mehr geändert werden.`, { hinweis: 'Für einen anderen Kunden bitte eine Kopie anlegen.', code: 'abgeschlossen' });
  return tx(async () => {
    await save({ number: c.quote_number, actor, customerOverride: customerId });
    if (!customerId) await q.run('UPDATE quotes SET is_shared_with_customer = false WHERE id = $1', c.id);
    await addEvent(c.id, actor, 'notiz', customerId ? 'Kunde zugeordnet' : 'Kundenzuordnung entfernt', true);
    return reload(c.id);
  });
}
/** @param {QuoteRow} conf @param {StatusCode} to @param {Actor} actor @param {string} [text] */
export async function changeStatus(conf, to, actor, text = '') {
  if (!STATUS[to]) throw new HttpError(400, 'Unbekannter Status.', { code: 'status_unbekannt' });
  const from = apiStatus(conf);
  if (from === to) return conf;
  await q.run(`UPDATE quotes SET status = $1, version = version + 1, updated_by_name = $2,
      submitted_at = CASE WHEN $1 = 'SUBMITTED' THEN coalesce(submitted_at, now()) ELSE submitted_at END WHERE id = $3`, QUOTE_STATUS.db(to), clip(actor.name, 120), conf.id);
  await addEvent(conf.id, actor, 'status', `${statusName(from)} → ${statusName(to)}${text ? ': ' + clip(text, 500) : ''}`);
  if (actor.kind === 'staff') await audit(actor.email, 'status', conf.quote_number, { von: from, nach: to });
  return reload(conf.id);
}
/** Für den Kunden freigeben bzw. Freigabe aufheben @param {QuoteRow} c @param {boolean} on @param {StaffActor} actor */
export async function setShared(c, on, actor) {
  await q.run('UPDATE quotes SET is_shared_with_customer = $1, sales_user_id = CASE WHEN $1 THEN coalesce(sales_user_id, $2::uuid) ELSE sales_user_id END, version = version + 1 WHERE id = $3', on, actor.id, c.id);
  await addEvent(c.id, actor, on ? 'geteilt' : 'notiz', on ? `${actor.name} hat Ihnen diese Konfiguration freigegeben. Sie können sie ansehen, ändern und an SCHÄFER zurücksenden.` : 'Freigabe für den Kunden aufgehoben', !on);
}
/** Betreuung übernehmen (auch für den Kunden, falls noch niemand zugeordnet) @param {QuoteRow} c @param {StaffActor} actor */
export async function takeOver(c, actor) {
  if (c.sales_user_id && c.sales_user_id !== actor.id) fail(409, 'Diese Konfiguration wird bereits betreut.', { code: 'schon_betreut' });
  await tx(async () => {
    await q.run('UPDATE quotes SET sales_user_id = $1, version = version + 1 WHERE id = $2', actor.id, c.id);
    if (c.customer_id) await customers.assignIfUnowned(c.customer_id, actor.id);
    if (c.status === 'SUBMITTED') await changeStatus(await reload(c.id), 'in_bearbeitung', actor, 'Betreuung übernommen');
    await addEvent(c.id, actor, 'notiz', `Betreuung übernommen von ${actor.name}`, true);
  });
}
/** Kopie als neuer Vorgang (Version 1, Status „In Arbeit“) @param {QuoteRow} c @param {Actor} actor @param {{ customerId: string | null, ownerId: string | null, shared: boolean, source: 'kunde' | 'vertrieb' }} target */
export async function copy(c, actor, target) {
  return save({ productId: c.product_id, values: c.ui_config_state.values, title: `${c.title} (Kopie)`.slice(0, 160), quantity: c.quantity, thumb: c.thumbnail,
    customerId: target.customerId, ownerId: target.ownerId, shared: target.shared, source: target.source, actor, copiedFrom: c.id, useDraft: !c.product_version && actor.kind === 'staff' });
}
/** Eigenen Entwurf löschen (nur Kunde, nur „In Arbeit“, nur selbst angelegt) @param {QuoteRow} c */
export async function deleteCustomerDraft(c) {
  if (c.status !== 'DRAFT' || c.source !== 'CUSTOMER') fail(409, 'Diese Konfiguration kann nicht gelöscht werden.', { hinweis: c.source !== 'CUSTOMER' ? 'Sie wurde von Ihrer Ansprechperson angelegt. Bitte eine Nachricht schreiben, wenn sie nicht mehr gebraucht wird.' : 'Bereits gesendete Konfigurationen bleiben für die Nachvollziehbarkeit erhalten.', code: 'nicht_loeschbar' });
  await q.run('DELETE FROM quotes WHERE id = $1', c.id);
}
/** Zuletzt-geändert-Zeitpunkt setzen (z. B. nach einer Nachricht) @param {QuoteRow} c */
export async function touch(c) { await q.run('UPDATE quotes SET updated_at = now() WHERE id = $1', c.id); }

/* ---------------------------------------------------------------------
   5. Verlauf
   --------------------------------------------------------------------- */
/** @param {string} quoteId @param {Actor | null} actor @param {'erstellt' | 'geaendert' | 'status' | 'nachricht' | 'notiz' | 'geteilt'} type @param {string} [text] @param {boolean} [intern] */
export async function addEvent(quoteId, actor, type, text = '', intern = false) {
  const name = actor ? (actor.kind === 'kunde' ? (actor.firma || actor.name) : actor.name) : 'System';
  await q.run('INSERT INTO quote_events(quote_id, actor_kind, profile_id, customer_id, actor_name, event_type, body, is_internal) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    quoteId, ACTOR_KIND.db(actor ? actor.kind : 'system'), actor && actor.kind === 'staff' ? actor.id : null, actor && actor.kind === 'kunde' ? actor.id : null,
    clip(name, 160), EVENT_TYPE.db(type), clip(text, 4000), !!intern);
}
/** @param {string} quoteId @param {boolean} includeIntern */
export async function eventsFor(quoteId, includeIntern) {
  const rows = await q.all(`SELECT id, at, actor_kind, actor_name, event_type, body, is_internal FROM quote_events WHERE quote_id = $1 ${includeIntern ? '' : 'AND is_internal = false'} ORDER BY id`, quoteId);
  return rows.map(r => ({ id: Number(r.id), at: r.at, actorKind: ACTOR_KIND.api(r.actor_kind), actorName: r.actor_name, type: EVENT_TYPE.api(r.event_type), text: r.body, intern: r.is_internal }));
}

/* ---------------------------------------------------------------------
   6. Listen und Kennzahlen
   --------------------------------------------------------------------- */
const LIST_SQL = `SELECT c.*, k.company_name AS firma, k.sap_debitor_id AS kundennummer, s.full_name AS owner_name, pr.area AS bereich
  FROM quotes c LEFT JOIN customers k ON k.id = c.customer_id LEFT JOIN profiles s ON s.id = c.sales_user_id JOIN products pr ON pr.id = c.product_id`;
/** Bereich eines Vorgangs (über sein Produkt) @param {string} productId @returns {Promise<'betrieb' | 'rack'>} */
async function areaOfProduct(productId) { const r = await q.one('SELECT area FROM products WHERE id = $1', productId); return r && r.area === 'rack' ? 'rack' : 'betrieb'; }
/** @param {QuoteRow & { firma?: string | null, kundennummer?: string | null, owner_name?: string | null, bereich?: string | null }} c */
function listItem(c) {
  const s = c.calculation_snapshot || {};
  return { id: c.quote_number, nummer: c.product_number, bereich: c.bereich === 'rack' ? 'rack' : 'betrieb', status: apiStatus(c), statusName: statusName(apiStatus(c)), title: c.title, productId: c.product_id, productName: s.productName || c.product_id,
    quantity: c.quantity, net: c.total_net === null ? null : Number(c.total_net), shared: c.is_shared_with_customer, source: QUOTE_SOURCE.api(c.source), revision: c.version,
    firma: c.firma || (c.contact ? `${c.contact.unternehmen || c.contact.name} (ohne Konto)` : ''), kundennummer: c.kundennummer || '', customerId: c.customer_id,
    ownerId: c.sales_user_id, owner: c.owner_name || '', thumb: c.thumbnail, updatedAt: c.updated_at, updatedBy: c.updated_by_name, submittedAt: c.submitted_at, createdAt: c.created_at,
    sapStatus: c.sap_sync_status };
}
/** @param {StaffActor} user @param {{ filter?: string, status?: string, customerId?: string, search?: string, limit?: number, includeArchived?: boolean, area?: string | null }} f */
export async function listForStaff(user, { filter = 'meine', status = '', customerId = '', search = '', limit = 500, includeArchived = false, area = 'betrieb' } = {}) {
  const sc = staffScope(user);
  /** @type {unknown[]} */
  const p = [...sc.params];
  const where = [sc.sql];
  if (area) where.push(`pr.area = $${p.push(area === 'rack' ? 'rack' : 'betrieb')}`);
  if (filter === 'meine') where.push(`(c.sales_user_id = $${p.push(user.id)} OR k.assigned_sales_user_id = $${p.length})`);
  if (filter === 'eingang') where.push('(c.sales_user_id IS NULL AND k.assigned_sales_user_id IS NULL)');
  if (status === 'offen') where.push(`c.status = ANY($${p.push([...OPEN_QUOTE_STATUSES])})`);
  else if (status && QUOTE_STATUS.has(status)) where.push(`c.status = $${p.push(QUOTE_STATUS.db(status))}`);
  else if (!includeArchived) where.push("c.status <> 'ARCHIVED'");
  if (customerId) where.push(isUuid(customerId) ? `c.customer_id = $${p.push(customerId)}` : 'FALSE');
  const s = String(search || '').trim().slice(0, 80);
  if (s) { const i = p.push('%' + s.replace(/[%_\\]/g, '\\$&') + '%'); where.push(`(c.quote_number ILIKE $${i} OR c.product_number ILIKE $${i} OR c.title ILIKE $${i} OR k.company_name ILIKE $${i} OR k.sap_debitor_id ILIKE $${i} OR c.contact::text ILIKE $${i})`); }
  const rows = await q.all(`${LIST_SQL} WHERE ${where.join(' AND ')} ORDER BY c.updated_at DESC LIMIT ${Math.max(1, Math.min(500, limit))}`, ...p);
  return rows.map(listItem);
}
/** Alle Vorgänge eines Kunden (Kundendetail im Mitarbeiterbereich) @param {string} customerId */
export async function listForCustomerRecord(customerId) { return (await q.all(`${LIST_SQL} WHERE c.customer_id = $1 ORDER BY c.updated_at DESC`, customerId)).map(listItem); }
/** Kundenportal: eigene, geteilte, nicht archivierte Vorgänge @param {CustomerActor} user */
export async function listForPortal(user) {
  const rows = await q.all("SELECT * FROM quotes WHERE customer_id = $1 AND is_shared_with_customer = true AND status <> 'ARCHIVED' ORDER BY updated_at DESC LIMIT 300", user.id);
  return Promise.all(rows.map(c => toDto(c)));
}
/** Kennzahlen der Übersicht eines Bereichs @param {StaffActor} user @param {string} [area] */
export async function stats(user, area = 'betrieb') {
  const sc = staffScope(user), ar = area === 'rack' ? 'rack' : 'betrieb';
  const base = `FROM quotes c LEFT JOIN customers k ON k.id = c.customer_id JOIN products pr ON pr.id = c.product_id WHERE ${sc.sql} AND pr.area = $${sc.params.length + 2}`;
  const open = (await q.one(`SELECT count(*)::int AS n ${base} AND c.status = ANY($${sc.params.length + 1})`, ...sc.params, [...OPEN_QUOTE_STATUSES], ar)).n;
  const inbox = (await q.one("SELECT count(*)::int AS n FROM quotes c LEFT JOIN customers k ON k.id = c.customer_id JOIN products pr ON pr.id = c.product_id WHERE c.sales_user_id IS NULL AND k.assigned_sales_user_id IS NULL AND c.status <> 'ARCHIVED' AND pr.area = $1", ar)).n;
  return { offen: open, eingang: inbox, zuletzt: await listForStaff(user, { filter: 'alle', limit: 8, includeArchived: true, area: ar }) };
}

/* ---------------------------------------------------------------------
   7. Ausgabe und Export
   --------------------------------------------------------------------- */
/** @param {QuoteRow} c @param {{ staff?: boolean, withDefinition?: boolean }} [opts] */
export async function toDto(c, { staff = false, withDefinition = false } = {}) {
  const s = { ...(c.calculation_snapshot || {}) };
  if (!withDefinition) { delete s.definition; delete s.technicalRows; }
  else if (!s.definition) {
    const def = c.product_version ? await catalog.publishedDefinition(c.product_id, c.product_version) : null;
    if (def) s.definition = def;
  }
  const code = apiStatus(c), st = STATUS[code];
  /** @type {Record<string, unknown>} */
  const out = {
    id: c.quote_number, nummer: c.product_number, bereich: await areaOfProduct(c.product_id), productId: c.product_id, productVersion: c.product_version, title: c.title, values: c.ui_config_state.values, quantity: c.quantity,
    status: code, statusName: st.name, statusHint: st.hint, customerEdit: st.customerEdit, staffEdit: st.staffEdit,
    revision: c.version, shared: c.is_shared_with_customer, kommentar: c.notes, thumb: c.thumbnail, source: QUOTE_SOURCE.api(c.source),
    createdAt: c.created_at, updatedAt: c.updated_at, updatedBy: c.updated_by_name, submittedAt: c.submitted_at, summary: s,
    summen: { vollstaendig: c.prices_complete, listenpreis: num(c.subtotal_net), rabatt: num(c.discount_total), netto: num(c.total_net), brutto: num(c.total_gross), rabattProzent: Number(c.discount_percent), waehrung: c.currency },
  };
  if (withDefinition) {
    // Gespeicherte Belegpositionen – genau das, was Export, SAP und Angebot verwenden
    out.positionen = await itemsOf(c.id);
    // Bearbeitbar: aktueller Kundenrabatt (so rechnet auch das nächste Speichern); abgeschlossen: der gespeicherte
    const editable = !LOCKED_QUOTE_STATUSES.includes(/** @type {any} */ (c.status));
    out.discount = (editable ? Number(await customers.discountPercent(c.customer_id)) : Number(c.discount_percent)) / 100; out.priceList = {};
  }
  out.betreuung = await contactOf(c.sales_user_id);
  if (staff) {
    out.ownerId = c.sales_user_id; out.customerId = c.customer_id; out.kontakt = c.contact;
    out.sap = { status: c.sap_sync_status, beleg: c.sap_document_nr, synchronisiert: c.sap_synced_at, fehler: c.sap_sync_error && !c.sap_sync_error.startsWith('LAEUFT ') ? c.sap_sync_error : null };
    const k = c.customer_id ? await customers.findById(c.customer_id) : null;
    out.kunde = k ? { id: k.id, kundennummer: k.sap_debitor_id || '', firma: k.company_name, ansprechpartner: customers.contactName(k), email: k.email || '', telefon: k.phone,
      rabatt: Number(k.discount_percent), loginStatus: PORTAL_STATUS.api(k.portal_status), ownerId: k.assigned_sales_user_id } : null;
  }
  return out;
}
/** Belegpositionen in Schnittstellenform @param {string} quoteId */
export async function itemsOf(quoteId) {
  const rows = await q.all('SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY position_nr', quoteId);
  return rows.map(i => ({ position: i.position_nr, rolle: i.item_role === 'MAIN' ? 'main' : 'option', gruppe: i.item_group, artikel: i.sap_material_nr_snapshot || i.shop_article_nr_snapshot || '',
    sapMaterial: i.sap_material_nr_snapshot || '', shopArtikel: i.shop_article_nr_snapshot || '', bezeichnung: i.description, mengeJeStueck: i.quantity_per_unit, menge: i.quantity,
    listenpreis: num(i.unit_price_snapshot), rabattProzent: Number(i.discount_percent), einzelpreis: num(i.net_unit_price), gesamtpreis: num(i.line_total_net), aufAnfrage: i.price_on_request, ohneArtikel: i.is_material_missing }));
}
/** @param {string | null} v */
const num = v => (v === null || v === undefined ? null : Number(v));

/** Gespeicherte Positionen und Merkmalsbewertung für den Export (spätere Preisänderungen wirken nicht) @param {QuoteRow} c */
export async function exportData(c) {
  const items = await q.all('SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY position_nr', c.id);
  const characteristics = await q.all('SELECT * FROM quote_characteristic_values WHERE quote_id = $1 ORDER BY sort_order', c.id);
  const customer = c.customer_id ? await customers.findById(c.customer_id) : null;
  const numbers = await q.one('SELECT * FROM product_numbers WHERE product_number = $1', c.product_number);
  const owner = c.sales_user_id ? await q.one('SELECT full_name, email, sap_sales_person_code FROM profiles WHERE id = $1', c.sales_user_id) : null;
  return { quote: c, statusCode: apiStatus(c), sourceCode: QUOTE_SOURCE.api(c.source), items, characteristics, customer, numbers, owner };
}
/* SAP-Übertragung über REST (server/lib/sap-rest.js). Ein laufender Versuch wird in sap_sync_error mit „LAEUFT <Zeit>“
   markiert, damit zwei gleichzeitige Klicks keinen doppelten Beleg in SAP anlegen; nach 5 Minuten gilt die Marke als verwaist. */
const SAP_LAEUFT = 'LAEUFT ';
/** Übertragung beginnen – nur aus „bereit für SAP“ oder „Fehler“ und nur einmal gleichzeitig @param {QuoteRow} c @returns {Promise<boolean>} */
export async function beginSapTransfer(c) {
  const r = await q.one(`UPDATE quotes SET sap_sync_error = $2 || now()::text
    WHERE id = $1 AND sap_sync_status IN ('READY_FOR_SAP', 'SYNC_ERROR')
      AND (sap_sync_error IS NULL OR sap_sync_error NOT LIKE 'LAEUFT %' OR substring(sap_sync_error from 8)::timestamptz < now() - interval '5 minutes')
    RETURNING id`, c.id, SAP_LAEUFT);
  return !!r;
}
/** Ergebnis der Übertragung festhalten (Status, Belegnummer bzw. Fehler) und im internen Verlauf vermerken
 * @param {QuoteRow} c @param {{ belegnummer?: string, fehler?: string, belegart?: string }} result @param {StaffActor} actor @returns {Promise<QuoteRow>} */
export async function setSapResult(c, result, actor) {
  if (result.belegnummer) {
    const nr = clip(result.belegnummer, 40);
    await q.run(`UPDATE quotes SET sap_sync_status = 'SYNCED', sap_document_nr = $2, sap_synced_at = now(), sap_sync_error = NULL WHERE id = $1`, c.id, nr);
    await addEvent(c.id, actor, 'notiz', `An SAP übertragen: ${result.belegart || 'Beleg'} ${nr}`, true);
    await audit(actor.email, 'sap-uebertragen', c.quote_number, { beleg: nr });
  } else {
    const text = clip(result.fehler || 'Unbekannter Fehler', 1000);
    await q.run(`UPDATE quotes SET sap_sync_status = 'SYNC_ERROR', sap_sync_error = $2 WHERE id = $1`, c.id, text);
    await addEvent(c.id, actor, 'notiz', `Übertragung an SAP fehlgeschlagen: ${text}`, true);
    await audit(actor.email, 'sap-fehler', c.quote_number, { fehler: text.slice(0, 200) });
  }
  return reload(c.id);
}
/**
 * SAP-Exportzeilen (v_sap_quote_export) der für diese Person sichtbaren Vorgänge:
 * ausgewählte Vorgangsnummern oder – ohne Auswahl – alle „bereit für SAP“ (bestellt, noch nicht übertragen)
 * @param {StaffActor} user @param {string[]} numbers
 * @returns {Promise<import('./database.types.js').Views['v_sap_quote_export'][]>}
 */
export async function sapExportForStaff(user, numbers = []) {
  const sc = staffScope(user);
  /** @type {unknown[]} */
  const p = [...sc.params];
  const where = [sc.sql];
  if (numbers.length) where.push(`c.quote_number = ANY($${p.push(numbers.map(n => String(n).slice(0, 40)))}::text[])`);
  else where.push("c.sap_sync_status = 'READY_FOR_SAP'");
  return q.all(`SELECT e.* FROM v_sap_quote_export e JOIN quotes c ON c.id = e.quote_id LEFT JOIN customers k ON k.id = c.customer_id
    WHERE ${where.join(' AND ')} ORDER BY e.quote_number, e.position_nr`, ...p);
}
