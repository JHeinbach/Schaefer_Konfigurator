// @ts-check
/* =====================================================================
   Farben und Texturen – zentrale, versionierte Bibliothek
   Inhalt
     1. Bekannte Oberflächen mit gespeicherten Anpassungen zusammenführen
     2. Eingaben prüfen; Änderungen atomar mit Revision und Protokoll speichern
     3. Löschen als Deaktivierung: bestehende Produkte behalten ihre Darstellung
   ===================================================================== */
import { findById } from './assetService.js';
import { q, tx } from '../db.js';
import { audit } from './system.js';
import { fail } from '../http.js';
import { DEFAULT_COLORS, DEFAULT_TEXTURES } from '../../../shared/surface-library.js';

export async function library() {
  const result = { colors: structuredClone(DEFAULT_COLORS), textures: structuredClone(DEFAULT_TEXTURES) };
  for (const row of await q.all("SELECT key, value FROM settings WHERE key LIKE 'surface:%'")) {
    const kind = row.value.kind, id = row.key.slice('surface:'.length);
    if (kind === 'colors' || kind === 'textures') result[kind][id] = row.value;
  }
  return result;
}
const invalid = () => fail(400, 'Die Oberfläche enthält ungültige Angaben.', { hinweis: 'Name, Kennung, RGB-Werte (0–255) und Texturparameter prüfen.', code: 'oberflaeche_ungueltig' });
const rgb = value => Array.isArray(value) && value.length === 3 && value.every(v => Number.isInteger(v) && v >= 0 && v <= 255);
const number = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
function normalize(kind, id, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid();
  if (!['colors','textures'].includes(kind) || !/^[a-z0-9][a-z0-9_-]{0,49}$/.test(id) || ['__proto__','constructor','prototype'].includes(id)) invalid();
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 || !Number.isInteger(body.expectedRevision) || body.expectedRevision < 0) invalid();
  const item = { kind, name: body.name.trim(), active: body.active !== false, revision: body.expectedRevision + 1 };
  if (kind === 'colors') {
    if (!rgb(body.rgb) || typeof body.metallic !== 'boolean') invalid();
    return { ...item, rgb: body.rgb, hex: '#' + body.rgb.map(v => v.toString(16).padStart(2,'0')).join('').toUpperCase(), metallic: body.metallic };
  }
  if (!['wood','image'].includes(body.type) || !number(body.roughness,0,1)) invalid();
  if (body.type === 'wood') {
    if (!rgb(body.early) || !rgb(body.late) || !number(body.ring,1,40) || !number(body.pores,0,2) || !number(body.rays,0,2) || !number(body.warp,0,30)) invalid();
    return { ...item, type: 'wood', early: body.early, late: body.late, ring: body.ring, pores: body.pores, rays: body.rays, warp: body.warp, roughness: body.roughness };
  }
  if (typeof body.imageUrl !== 'string' || !/^\/media\/[a-zA-Z0-9/_\-.]+$/.test(body.imageUrl) || body.imageUrl.includes('..') || !number(body.repeat, .1, 100)) invalid();
  return { ...item, type: 'image', imageUrl: body.imageUrl, repeat: body.repeat, roughness: body.roughness };
}
export async function save(kind, id, body, actor) {
  const item = normalize(kind,id,body);
  if (kind === 'textures' && 'imageUrl' in item) {
    const match = /^\/media\/([^/]+)\/bild$/.exec(item.imageUrl);
    const asset = match ? await findById(match[1]) : null;
    if (!asset || asset.kind !== 'IMAGE') fail(400, 'Das Texturbild wurde nicht gefunden.', { hinweis: 'Bitte ein Bild hochladen.', code: 'texturbild_fehlt' });
  }
  return tx(async () => {
    const key = `surface:${id}`;
    const all = await library();
    const previous = all[kind][id];
    if ((body.isNew && previous) || all[kind === 'colors' ? 'textures' : 'colors'][id]) fail(409, 'Die Kennung ist bereits vergeben.', { hinweis: 'Bitte eine andere Kennung wählen.', code: 'oberflaeche_kennung' });
    if ((previous?.revision || 0) !== body.expectedRevision) fail(409, 'Die Oberfläche wurde inzwischen geändert.', { hinweis: 'Seite neu laden und die aktuelle Fassung bearbeiten.', code: 'oberflaeche_konflikt' });
    const row = await q.one(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value WHERE (settings.value->>'revision')::int = $3 RETURNING key`, key, JSON.stringify(item), body.expectedRevision);
    if (!row) fail(409, 'Die Oberfläche wurde inzwischen geändert.', { hinweis: 'Bitte neu laden.', code: 'oberflaeche_konflikt' });
    await audit(actor, item.active ? 'oberflaeche-gespeichert' : 'oberflaeche-geloescht', `${kind}/${id}`, { vorher: previous || null, nachher: item });
    return item;
  });
}

/** Texturbilder gehören zur öffentlichen Oberflächenbibliothek, auch nach Deaktivierung. */
export async function isSurfaceImage(id) {
  return !!(await q.one("SELECT 1 AS ok FROM settings WHERE key LIKE 'surface:%' AND value->>'kind' = 'textures' AND value->>'imageUrl' = $1 LIMIT 1", `/media/${id}/bild`));
}
