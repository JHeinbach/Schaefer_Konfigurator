// @ts-check
/* =====================================================================
   Angefangene Konfigurationen
   Inhalt: eigene Arbeitsstände lesen und automatisch mit Versionsprüfung sichern.
   Keine Preisübernahme, kein Angebotsvorgang, kein Zugriff auf fremde Arbeitsstände.
   ===================================================================== */
import { q } from '../db.js';
import { HttpError } from '../http.js';
import { canArea } from '../permissions.js';
import * as catalog from './catalogService.js';
/** @typedef {{kind:string,id:string, [key:string]:any}} Actor */
const uid = (/** @type {unknown} */ s) => /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(String(s));
const fehlt = () => new HttpError(404, 'Dieser Arbeitsstand wurde nicht gefunden.', { code: 'entwurf_fehlt', hinweis: 'Bitte die Liste neu öffnen.' });
const eigentuemer = (/** @type {Actor} */ u) => u.kind === 'kunde' ? 'customer_id' : 'profile_id';
/** @param {any} r */
const dto = r => ({ id: r.id, productId: r.product_id, bereich: r.area, name: r.name, daten: r.data, version: r.version, geaendert: r.updated_at, fertig: r.finished });
/** @param {Actor} user */
export async function liste(user) {
  return (await q.all(`SELECT * FROM configuration_drafts WHERE ${eigentuemer(user)} = $1 AND NOT finished ORDER BY updated_at DESC LIMIT 200`, user.id)).map(dto);
}
/** @param {Actor} user @param {string} id */
export async function laden(user, id) {
  if (!uid(id)) throw fehlt();
  const r = await q.one(`SELECT * FROM configuration_drafts WHERE id = $1 AND ${eigentuemer(user)} = $2`, id, user.id);
  if (!r) throw fehlt();
  return dto(r);
}
/** @param {Actor} user @param {string} id @param {any} b */
export async function speichern(user, id, b) {
  if (!uid(id)) throw fehlt();
  const p = await catalog.productRow(String(b.productId || ''));
  if (!p || !catalog.isLive(p) || user.kind === 'staff' && !canArea(user, p.area)) throw new HttpError(404, 'Das Produkt ist für diese Ablage nicht verfügbar.', { code: 'produkt_fehlt', hinweis: 'Bitte ein veröffentlichtes Produkt wählen.' });
  const values = b.daten?.values;
  if (!values || typeof values !== 'object' || Array.isArray(values) || JSON.stringify(values).length > 150000) throw new HttpError(400, 'Ungültiger Arbeitsstand.', { code: 'entwurf_ungueltig', hinweis: 'Bitte das Produkt erneut öffnen.' });
  const daten = JSON.stringify({ values, quantity: Math.max(1, Math.min(9999, Math.round(Number(b.daten.quantity) || 1))), savedId: String(b.daten.savedId || '').slice(0, 40) });
  const name = String(b.name || p.name).slice(0, 160), version = Number(b.version) || 0;
  let r;
  if (version === 0) r = await q.one(`INSERT INTO configuration_drafts(id, customer_id, profile_id, product_id, area, name, data, finished)
    VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8) ON CONFLICT (id) DO NOTHING RETURNING *`, id, user.kind === 'kunde' ? user.id : null, user.kind === 'staff' ? user.id : null, p.id, p.area, name, daten, !!b.fertig);
  else r = await q.one(`UPDATE configuration_drafts SET name=$3, data=$4::jsonb, version=version+1, updated_at=now(), finished=$5
    WHERE id=$1 AND ${eigentuemer(user)}=$2 AND version=$6 AND product_id=$7 AND NOT finished RETURNING *`, id, user.id, name, daten, !!b.fertig, version, p.id);
  if (!r) { await laden(user, id); throw new HttpError(409, 'Dieser Arbeitsstand wurde auf einem anderen Gerät geändert.', { code: 'veraltet', hinweis: 'Ihre lokale Auswahl bleibt erhalten. Den aktuellen Arbeitsstand neu öffnen oder als neue Konfiguration speichern.' }); }
  return dto(r);
}
