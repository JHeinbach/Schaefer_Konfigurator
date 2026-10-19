// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Zusammenarbeit: Team-Freigaben, Anwesenheit, Änderungsstand
   ---------------------------------------------------------------------
   Inhalt
     1. Team-Freigaben (quote_members): Konfiguration mit Teammitgliedern teilen, Liste, entfernen
     2. Anwesenheit (quote_presence): Herzschlag je Browser-Tab, wer ist gerade dabei, verlassen
     3. Änderungsstand („Marke“) für Listen: ändert sich, sobald irgendetwas Sichtbares geändert wurde –
        der Browser fragt alle paar Sekunden nach und lädt nur dann neu

   Gemeinsames Bearbeiten selbst (Änderungen zusammenführen, speichern) steht in quoteService.applyLivePatch,
   weil es wie jedes Speichern über save_quote_atomic laufen muss.
   ===================================================================== */
import { q } from '../db.js';
import { fail } from '../http.js';
import { isUuid } from './profileService.js';
import { staffScope, addEvent, touch } from './quoteService.js';

/** @typedef {import('./database.types.js').Row<'quotes'>} QuoteRow */
/** @typedef {import('./domain.types.js').Actor} Actor */
/** @typedef {import('./domain.types.js').StaffActor} StaffActor */

const clip = (/** @type {unknown} */ v, /** @type {number} */ n) => String(v ?? '').trim().slice(0, n);
/** Anwesend = letzte Meldung jünger als … Sekunden */
export const PRESENCE_SECONDS = 30;

/* ---------------------------------------------------------------------
   1. Team-Freigaben
   --------------------------------------------------------------------- */
/** @param {string} quoteId */
export async function membersOf(quoteId) {
  const rows = await q.all(`SELECT m.profile_id, m.added_at, p.full_name, p.email, p.role, a.full_name AS added_by_name
      FROM quote_members m JOIN profiles p ON p.id = m.profile_id LEFT JOIN profiles a ON a.id = m.added_by
      WHERE m.quote_id = $1 ORDER BY m.added_at`, quoteId);
  return rows.map(r => ({ id: r.profile_id, name: r.full_name, email: r.email, seit: r.added_at, von: r.added_by_name || '' }));
}
/** Teammitglieder, mit denen geteilt werden kann (aktiv, mit Zugriff auf Konfigurationen) @param {string[]} exclude */
export async function shareableTeam(exclude = []) {
  const rows = await q.all(`SELECT id, full_name AS name, email FROM profiles
      WHERE account_status = 'ACTIVE' AND role IN ('SALES', 'TECHNICIAN', 'ADMIN') AND NOT (id = ANY($1::uuid[])) ORDER BY full_name`, exclude.filter(isUuid));
  return rows.map(r => ({ id: r.id, name: r.name, email: r.email }));
}
/** @param {QuoteRow} c @param {string} profileId @param {StaffActor} actor */
export async function addMember(c, profileId, actor) {
  const p = isUuid(profileId) ? await q.one("SELECT id, full_name, role, account_status FROM profiles WHERE id = $1", profileId) : null;
  if (!p || p.account_status !== 'ACTIVE' || !['SALES', 'TECHNICIAN', 'ADMIN'].includes(p.role)) fail(404, 'Dieses Teammitglied wurde nicht gefunden.', { hinweis: 'Nur aktive Konten aus Vertrieb, Technik oder Verwaltung können Konfigurationen erhalten.', code: 'mitglied_fehlt' });
  if (p.id === c.sales_user_id) fail(409, `${p.full_name} betreut diese Konfiguration bereits.`, { hinweis: 'Betreuende Personen sehen die Konfiguration ohnehin.', code: 'schon_betreut' });
  const added = await q.one('INSERT INTO quote_members(quote_id, profile_id, added_by) VALUES($1, $2, $3) ON CONFLICT DO NOTHING RETURNING profile_id', c.id, p.id, actor.id);
  if (added) {
    await addEvent(c.id, actor, 'notiz', `${actor.name} hat die Konfiguration mit ${p.full_name} geteilt`, true);
    await touch(c);
  }
  return membersOf(c.id);
}
/** @param {QuoteRow} c @param {string} profileId @param {StaffActor} actor */
export async function removeMember(c, profileId, actor) {
  if (!isUuid(profileId)) fail(404, 'Dieses Teammitglied wurde nicht gefunden.', { code: 'mitglied_fehlt' });
  const gone = await q.one('DELETE FROM quote_members WHERE quote_id = $1 AND profile_id = $2 RETURNING profile_id', c.id, profileId);
  if (gone) {
    const p = await q.one('SELECT full_name FROM profiles WHERE id = $1', profileId);
    await addEvent(c.id, actor, 'notiz', profileId === actor.id ? `${actor.name} hat die Freigabe für sich beendet` : `${actor.name} hat die Freigabe für ${p ? p.full_name : 'ein Teammitglied'} beendet`, true);
    await touch(c);
  }
  return membersOf(c.id);
}
/** Ist die Person Mitglied (Freigabe)? @param {string} quoteId @param {string} profileId */
export async function isMember(quoteId, profileId) {
  return !!(await q.one('SELECT 1 FROM quote_members WHERE quote_id = $1 AND profile_id = $2', quoteId, profileId));
}

/* ---------------------------------------------------------------------
   2. Anwesenheit
   --------------------------------------------------------------------- */
const PLACES = /** @type {Record<string, 'KONFIGURATOR' | 'INTERN' | 'PORTAL'>} */ ({ konfigurator: 'KONFIGURATOR', intern: 'INTERN', portal: 'PORTAL' });
const PLACE_API = { KONFIGURATOR: 'konfigurator', INTERN: 'intern', PORTAL: 'portal' };
/** Gültiger Sitzungsschlüssel eines Browser-Tabs (Zufallswert aus dem Browser) @param {unknown} v */
export const validSession = v => typeof v === 'string' && /^[a-z0-9]{8,40}$/.test(v);

/**
 * Herzschlag: „ich habe diese Konfiguration offen“ und Liste der anderen Anwesenden
 * @param {QuoteRow} c @param {Actor} actor @param {string} session @param {string} place
 */
export async function heartbeat(c, actor, session, place) {
  if (validSession(session) && (actor.kind === 'staff' || actor.kind === 'kunde')) {
    const name = actor.kind === 'kunde' ? (actor.firma ? `${actor.name} (${actor.firma})` : actor.name) : actor.name;
    await q.run(`INSERT INTO quote_presence(quote_id, session_key, viewer_kind, viewer_id, viewer_name, place, seen_at) VALUES($1,$2,$3,$4,$5,$6, now())
        ON CONFLICT (quote_id, session_key) DO UPDATE SET viewer_name = EXCLUDED.viewer_name, place = EXCLUDED.place, seen_at = now()`,
      c.id, session, actor.kind === 'staff' ? 'STAFF' : 'CUSTOMER', actor.id, clip(name, 160), PLACES[place] || 'KONFIGURATOR');
  }
  // Gelegentlich aufräumen (reine Anzeige-Hilfe, keine Fachdaten)
  if (Math.random() < 0.02) await q.run("DELETE FROM quote_presence WHERE seen_at < now() - interval '1 hour'");
  return present(c, actor, session);
}
/** Wer ist gerade dabei (ohne den eigenen Tab)? Kunden sehen nur, ob jemand von SCHÄFER dabei ist, und den eigenen Kreis.
    @param {QuoteRow} c @param {Actor} actor @param {string} session */
export async function present(c, actor, session) {
  const rows = await q.all(`SELECT session_key, viewer_kind, viewer_id, viewer_name, place, seen_at FROM quote_presence
      WHERE quote_id = $1 AND seen_at > now() - make_interval(secs => $2) ORDER BY seen_at DESC`, c.id, PRESENCE_SECONDS);
  /** @type {Map<string, { name: string, art: 'mitarbeiter' | 'kunde', ort: string, ich: boolean }>} */
  const people = new Map();
  for (const r of rows) {
    if (r.session_key === session) continue;
    const key = `${r.viewer_kind}:${r.viewer_id}`;
    const me = r.viewer_id === actor.id;
    // Eine Person mit mehreren Tabs nur einmal; der Konfigurator (dort wird bearbeitet) hat Vorrang
    const prev = people.get(key);
    if (prev && prev.ort === 'konfigurator') continue;
    people.set(key, { name: r.viewer_name, art: r.viewer_kind === 'STAFF' ? 'mitarbeiter' : 'kunde', ort: PLACE_API[/** @type {'KONFIGURATOR'} */ (r.place)] || 'konfigurator', ich: me });
  }
  return [...people.values()];
}
/** Tab geschlossen @param {QuoteRow} c @param {string} session */
export async function leave(c, session) {
  if (validSession(session)) await q.run('DELETE FROM quote_presence WHERE quote_id = $1 AND session_key = $2', c.id, session);
}

/* ---------------------------------------------------------------------
   3. Änderungsstand für Listen
   --------------------------------------------------------------------- */
/**
 * Marke über alles, was die Person in Listen sieht: Anzahl + letzte Änderung der sichtbaren Vorgänge
 * (Nachrichten setzen updated_at ebenfalls) und bei Mitarbeitern zusätzlich der Kunden.
 * @param {Actor} user
 */
export async function marker(user) {
  if (user.kind === 'kunde') {
    const r = await q.one(`SELECT count(*)::int AS n, coalesce(max(updated_at), 'epoch') AS m FROM quotes
        WHERE customer_id = $1 AND is_shared_with_customer = true`, user.id);
    return `${r.n}.${new Date(r.m).getTime()}`;
  }
  if (user.kind !== 'staff') return '0';
  const sc = staffScope(user);
  const a = await q.one(`SELECT count(*)::int AS n, coalesce(max(c.updated_at), 'epoch') AS m
      FROM quotes c LEFT JOIN customers k ON k.id = c.customer_id WHERE ${sc.sql}`, ...sc.params);
  const b = await q.one("SELECT count(*)::int AS n, coalesce(max(updated_at), 'epoch') AS m FROM customers");
  return `${a.n}.${new Date(a.m).getTime()}.${b.n}.${new Date(b.m).getTime()}`;
}
