// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Raumprojekte des Raumplaners (Tabelle room_projects, Migration 0013)
   ---------------------------------------------------------------------
   Inhalt
     1. bereinigen(): Planungsstand aus dem Browser auf die erlaubte Form bringen (nur bekannte Felder, Zahlen, Grenzen)
     2. Rechte: Kunde sieht seine Projekte; Mitarbeiter wie bei Konfigurationen (eigene, betreute Kunden, Eingang)
     3. Lesen: Liste (ohne Planungsdaten, mit Raumumriss für das Vorschaubild), ein Projekt
     4. Schreiben: anlegen, speichern mit Versionsprüfung (nichts wird überschrieben), Anfrage vermerken, löschen
   Gelöschte Projekte legt die Datenbank vorher in den Papierkorb (Trigger keep_deleted_record).
   ===================================================================== */
import { q, tx } from '../db.js';
import { HttpError } from '../http.js';
import { produktKonfiguration } from '../../../shared/raum-produkte.js';
import { TUERARTEN } from '../../../shared/raumplan.js';
import { EINBAUTEN, BOEDEN, WANDFARBEN } from '../../../shared/raum-einbauten.js';
import { WANDARTEN } from '../../../shared/grundriss-ki.js';
import { can } from '../permissions.js';

/** @typedef {import('./database.types.js').Row<'room_projects'>} RoomRow */
/** @typedef {{ kind: 'kunde', id: string, name?: string } | { kind: 'staff', id: string, name?: string, perms?: string[], role?: string }} RoomActor */

/* ---------------------------------------------------------------------
   1. Planungsstand bereinigen
   --------------------------------------------------------------------- */
const zahl = (/** @type {unknown} */ v, lo = -1e6, hi = 1e6, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 10) / 10)) : d; };
const text = (/** @type {unknown} */ v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const kennung = (/** @type {unknown} */ v) => text(v, 40).replace(/[^\w-]/g, '') || 'x';
const WERTE = ['abteile', 'abteilbreite', 'unterbau', 'verschluss', 'korpus', 'tuer'];
const arr = (/** @type {unknown} */ v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
/** @param {unknown} raw @returns {Record<string, any>} */
export function bereinigen(raw) {
  const d = /** @type {Record<string, any>} */ (raw && typeof raw === 'object' ? raw : {});
  const r = d.raum && typeof d.raum === 'object' ? d.raum : {};
  const punkte = arr(r.punkte, 300).map(p => ({ x: zahl(p?.x), y: zahl(p?.y), ...(Number(p?.b) ? { b: zahl(p.b, -1e5, 1e5) } : {}) }));
  if (punkte.length < 3) throw new HttpError(400, 'Der Raum braucht mindestens drei Ecken.', { hinweis: 'Bitte im Raumplaner eine Raumform wählen.', code: 'raum_ungueltig' });
  const raum = {
    name: text(r.name, 80), hoehe: zahl(r.hoehe, 2000, 10000, 3000), wandstaerke: zahl(r.wandstaerke, 50, 1000, 240), punkte,
    pfeiler: arr(r.pfeiler, 100).map(p => ({ id: kennung(p?.id), form: p?.form === 'rund' ? 'rund' : 'rechteck', x: zahl(p?.x), y: zahl(p?.y), b: zahl(p?.b, 50, 5000, 400), t: zahl(p?.t, 50, 5000, 400), rot: zahl(p?.rot, -360, 360) })),
    oeffnungen: arr(r.oeffnungen, 200).map(o => ({ id: kennung(o?.id), art: ['tuer', 'fenster', 'durchgang'].includes(o?.art) ? o.art : 'tuer', ...(TUERARTEN[o?.typ] ? { typ: o.typ } : {}),
      // Nummer = Außenwand, Kennung = Zwischenwand
      wand: typeof o?.wand === 'string' && !/^\d+$/.test(o.wand) ? kennung(o.wand) : Math.max(0, Math.round(zahl(o?.wand, 0, 299))),
      pos: zahl(o?.pos, 0, 1e6), breite: zahl(o?.breite, 100, 20000, 1000), anschlag: o?.anschlag === 'rechts' ? 'rechts' : 'links', richtung: o?.richtung === 'aussen' ? 'aussen' : 'innen', hoehe: zahl(o?.hoehe, 100, r.hoehe || 3000, o?.art === 'fenster' ? 1200 : 2100), bruestung: zahl(o?.bruestung, 0, r.hoehe || 3000, o?.art === 'fenster' ? 900 : 0) })),
    innenwaende: arr(r.innenwaende, 300).map(w => ({ id: kennung(w?.id), a: { x: zahl(w?.a?.x), y: zahl(w?.a?.y) }, b: { x: zahl(w?.b?.x), y: zahl(w?.b?.y) }, dicke: zahl(w?.dicke, 40, 800, 115), art: WANDARTEN.includes(w?.art) ? w.art : 'wand', ...(Number(w?.hoehe) ? { hoehe: zahl(w.hoehe, 200, 10000) } : {}) })),
    objekte: arr(r.objekte, 200).filter(o => EINBAUTEN[o?.art]).map(o => ({ id: kennung(o.id), art: o.art, ...(o.name ? { name: text(o.name, 60) } : {}), x: zahl(o.x), y: zahl(o.y), rot: zahl(o.rot, -720, 720), b: zahl(o.b, 50, 50000, 1000), t: zahl(o.t, 50, 50000, 500), h: zahl(o.h, 0, 10000, 0) })),
    raeume: arr(r.raeume, 100).map(x => ({ id: kennung(x?.id), name: text(x?.name, 60), x: zahl(x?.x), y: zahl(x?.y), ...(BOEDEN[x?.boden] ? { boden: x.boden } : {}) })),
    ...(BOEDEN[r.boden] ? { boden: r.boden } : {}), ...(WANDFARBEN[r.wandfarbe] ? { wandfarbe: r.wandfarbe } : {}),
    ...(r.plan ? { plan: { papier: ['A4', 'A3', 'A2', 'A1', 'A0'].includes(r.plan.papier) ? r.plan.papier : 'A4', ausrichtung: r.plan.ausrichtung === 'hoch' ? 'hoch' : 'quer', massstab: zahl(r.plan.massstab, 1, 10000, 100) } } : {}),
    hinweise: arr(r.hinweise, 50).map(h => text(h, 300)),
    ...(typeof r.vorlage === 'string' ? { vorlage: kennung(r.vorlage) } : {}),
    ...(r.vorlageWerte && typeof r.vorlageWerte === 'object' ? { vorlageWerte: Object.fromEntries(Object.entries(r.vorlageWerte).slice(0, 10).map(([k, v]) => [kennung(k), zahl(v, 0, 1e6)])) } : {}),
  };
  const varianten = arr(d.varianten, 30).map(v => ({
    id: kennung(v?.id), name: text(v?.name, 60) || 'Variante', gang: zahl(v?.gang, 300, 5000, 1200), erstellt: zahl(v?.erstellt, 0, 1e14),
    typen: arr(v?.typen, 100).map(t => {
      try { return t?.produktId ? { id: kennung(t.id), ...produktKonfiguration(t) } : { id: kennung(t?.id), werte: Object.fromEntries(WERTE.filter(k => t?.werte?.[k] != null).map(k => [k, text(t.werte[k], 30)])) }; }
      catch (e) { throw new HttpError(400, /** @type {Error} */ (e).message, { code: 'raum_produkt', hinweis: 'Bitte die Ausführung im Produktkonfigurator erneut öffnen.' }); }
    }),
    elemente: arr(v?.elemente, 3000).map(e => ({ id: kennung(e?.id), typ: kennung(e?.typ), x: zahl(e?.x), y: zahl(e?.y), rot: zahl(e?.rot, -720, 720) })),
  }));
  if (!varianten.length) throw new HttpError(400, 'Das Raumprojekt hat keine Variante.', { hinweis: 'Bitte die Seite neu laden.', code: 'raum_ungueltig' });
  const aktiv = varianten.some(v => v.id === d.aktiv) ? String(d.aktiv) : varianten[0].id;
  return { raum, varianten, aktiv, ablage: d.ablage === 'angefangen' ? 'angefangen' : 'gespeichert' };
}

/* ---------------------------------------------------------------------
   2. Rechte
   --------------------------------------------------------------------- */
/** SQL-Bedingung, welche Projekte eine Person sehen darf (Alias r = room_projects, k = customers) @param {RoomActor} user @param {number} i */
function sicht(user, i = 1) {
  if (user.kind === 'kunde') return { sql: `r.customer_id = $${i}`, params: [user.id] };
  if (can(user, 'kunden_alle')) return { sql: 'TRUE', params: [] };
  if (!can(user, 'konfigurationen')) return { sql: 'FALSE', params: [] };
  return { sql: `(r.sales_user_id = $${i} OR k.assigned_sales_user_id = $${i} OR (r.sales_user_id IS NULL AND k.assigned_sales_user_id IS NULL))`, params: [user.id] };
}
const nichtGefunden = () => new HttpError(404, 'Dieses Raumprojekt wurde nicht gefunden.', { hinweis: 'Vielleicht wurde es gelöscht oder es gehört zu einem anderen Konto. Bitte die Projektliste neu laden.', code: 'raum_fehlt' });
const istUuid = (/** @type {unknown} */ s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s));

/* ---------------------------------------------------------------------
   3. Lesen
   --------------------------------------------------------------------- */
/** @param {any} r */
function dto(r, mitDaten = true) {
  return { id: r.id, name: r.name, version: r.version, kundeId: r.customer_id || null, status: r.status === 'SUBMITTED' ? 'angefragt' : 'entwurf', angefragtAm: r.submitted_at, vorgaenge: r.quote_numbers || [],
    geaendert: r.updated_at, erstellt: r.created_at, geaendertVon: r.updated_by_name, ablage: r.data?.ablage || r.ablage || 'gespeichert', kunde: r.firma || r.kontakt_firma || '',
    ...(mitDaten ? { daten: r.data } : { raum: r.raum || null, varianten: r.varianten ?? 0 }) };
}
/** @param {RoomActor} user @param {{ limit?: number }} [o] */
export async function liste(user, { limit = 200 } = {}) {
  const s = sicht(user);
  const rows = await q.all(`SELECT r.id, r.name, r.version, r.customer_id, r.status, r.submitted_at, r.quote_numbers, r.updated_at, r.created_at, r.updated_by_name,
      r.data ->> 'ablage' AS ablage, r.data -> 'raum' AS raum, jsonb_array_length(coalesce(r.data -> 'varianten', '[]'::jsonb)) AS varianten, k.company_name AS firma, r.contact ->> 'unternehmen' AS kontakt_firma
    FROM room_projects r LEFT JOIN customers k ON k.id = r.customer_id WHERE ${s.sql} ORDER BY r.updated_at DESC LIMIT ${Math.min(500, Math.max(1, limit | 0))}`, ...s.params);
  return rows.map(r => dto(r, false));
}
/** @param {RoomActor} user @param {string} id @returns {Promise<any>} */
async function zeile(user, id, sperren = false) {
  if (!istUuid(id)) throw nichtGefunden();
  const s = sicht(user, 2);
  const r = await q.one(`SELECT r.*, k.company_name AS firma FROM room_projects r LEFT JOIN customers k ON k.id = r.customer_id WHERE r.id = $1 AND ${s.sql}${sperren ? ' FOR UPDATE OF r' : ''}`, id, ...s.params);
  if (!r) throw nichtGefunden();
  return r;
}
/** @param {RoomActor} user @param {string} id */
export async function laden(user, id) { return dto(await zeile(user, id)); }

/* ---------------------------------------------------------------------
   4. Schreiben
   --------------------------------------------------------------------- */
/** Neues Projekt: Kunde = sein Konto; Mitarbeiter = von ihm betreut @param {RoomActor} user @param {{ name?: unknown, daten: unknown }} b */
export async function anlegen(user, b) {
  const daten = bereinigen(b.daten), name = text(b.name, 120) || 'Umkleide';
  const r = await q.one(`INSERT INTO room_projects(name, customer_id, sales_user_id, data, updated_by_name) VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING *`,
    name, user.kind === 'kunde' ? user.id : null, user.kind === 'staff' ? user.id : null, JSON.stringify(daten), text(user.name, 120));
  return dto(r);
}
/**
 * Speichern mit Versionsprüfung: Hat inzwischen jemand anderes gespeichert, wird nichts überschrieben (409).
 * @param {RoomActor} user @param {string} id @param {{ version?: unknown, name?: unknown, daten: unknown }} b
 */
export async function speichern(user, id, b) {
  const alt = await zeile(user, id);
  const daten = bereinigen(b.daten), name = text(b.name, 120) || alt.name;
  const r = await q.one(`UPDATE room_projects SET name = $2, data = $3::jsonb, version = version + 1, updated_at = now(), updated_by_name = $4,
      sales_user_id = CASE WHEN $5::uuid IS NOT NULL AND sales_user_id IS NULL THEN $5::uuid ELSE sales_user_id END
    WHERE id = $1 AND version = $6 RETURNING *`, id, name, JSON.stringify(daten), text(user.name, 120), user.kind === 'staff' ? user.id : null, Number(b.version) || 0);
  if (!r) throw new HttpError(409, `${alt.updated_by_name || 'Jemand'} hat dieses Raumprojekt inzwischen geändert.`, { hinweis: 'Ihre letzte Änderung wurde NICHT gespeichert, damit nichts überschrieben wird. Bitte den aktuellen Stand laden.', code: 'veraltet', details: { version: alt.version, von: alt.updated_by_name } });
  return dto(r);
}
/** Gast-Anfrage: Projekt ohne Konto, nur als Anfrage gespeichert @param {{ name: string, daten: unknown, kontakt: import('./domain.types.js').GuestContact }} b */
export async function gastAnlegen(b) {
  const r = await q.one(`INSERT INTO room_projects(name, data, status, contact, updated_by_name) VALUES ($1, $2::jsonb, 'SUBMITTED', $3::jsonb, $4) RETURNING *`,
    text(b.name, 120) || 'Umkleide', JSON.stringify(bereinigen(b.daten)), JSON.stringify(b.kontakt), text(b.kontakt.name, 120));
  return dto(r);
}
/** Gesendete Anfrage vermerken (Vorgänge anhängen) @param {string} id @param {{ variante: string, vorgaenge: string[] }} b */
export async function anfrageVermerken(id, b) {
  await q.run(`UPDATE room_projects SET status = 'SUBMITTED', submitted_at = now(), submitted_variant = $2, quote_numbers = quote_numbers || $3::text[] WHERE id = $1`,
    id, text(b.variante, 60), b.vorgaenge);
}
/** Löschen (vorher Papierkorb). Aufruf über trashService.withActor, damit „gelöscht von“ stimmt. @param {RoomActor} user @param {string} id */
export async function loeschen(user, id) {
  const r = await zeile(user, id);
  await q.run('DELETE FROM room_projects WHERE id = $1', r.id);
  return { id: r.id, name: r.name };
}
/** Raumprojekt zu einem Vorgang (für den Mitarbeiterbereich) @param {RoomActor} user @param {string} nummer */
export async function zuVorgang(user, nummer) {
  const s = sicht(user, 2);
  const r = await q.one(`SELECT r.id, r.name FROM room_projects r LEFT JOIN customers k ON k.id = r.customer_id WHERE $1 = ANY(r.quote_numbers) AND ${s.sql} ORDER BY r.updated_at DESC LIMIT 1`, text(nummer, 40), ...s.params);
  return r ? { id: r.id, name: r.name } : null;
}

/** Raum und zugehörige Vorgänge gemeinsam sichern; E-Mails erst nach Commit. @template T @param {() => Promise<T>} fn @returns {Promise<T>} */
export const anfrageAtomar = fn => tx(fn);
