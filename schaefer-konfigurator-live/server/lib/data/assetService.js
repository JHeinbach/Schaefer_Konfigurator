// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Medien-Verzeichnis (assets)
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen: per ID, per Prüfsumme (Duplikate), Liste je Art
     2. Anlegen nach erfolgreicher Verarbeitung (server/lib/assets.js)
     3. Ausgabeformat (AssetDto, API-Art „bild“/„modell“)

   Die Dateien selbst liegen im Speicher (Vercel Blob bzw. lokaler Ordner, server/lib/storage.js);
   hier steht nur das Verzeichnis mit Varianten und Prüfbericht.
   ===================================================================== */
import { q } from '../db.js';
import { ASSET_KIND } from './codes.js';

/** @typedef {import('./database.types.js').Row<'assets'>} AssetRow */

/* 1. Lesen */
/** @param {string} id @returns {Promise<AssetRow | null>} */
export const findById = id => q.one('SELECT * FROM assets WHERE id = $1', String(id || '').slice(0, 30));
/** @param {string} sha @returns {Promise<AssetRow | null>} */
export const findBySha = sha => q.one('SELECT * FROM assets WHERE sha256 = $1 ORDER BY created_at LIMIT 1', sha);
/** @param {'bild' | 'modell' | null} kind API-Art oder alle */
export async function list(kind) {
  const rows = kind ? await q.all('SELECT * FROM assets WHERE kind = $1 ORDER BY created_at DESC LIMIT 1000', ASSET_KIND.db(kind)) : await q.all('SELECT * FROM assets ORDER BY created_at DESC LIMIT 300');
  return rows.map(toDto);
}

/* 2. Anlegen */
/**
 * @param {{ id: string, name: string, mime: string, size: number, sha256: string, kind: 'bild' | 'modell', storageKey: string,
 *   variants: import('./domain.types.js').AssetVariants, report: import('./domain.types.js').AssetReport | null, productId: string | null, createdBy: string }} a
 */
export async function create(a) {
  const row = await q.one(`INSERT INTO assets(id, name, mime, size_bytes, sha256, kind, storage_key, variants, report, product_id, created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    a.id, a.name, a.mime, a.size, a.sha256, ASSET_KIND.db(a.kind), a.storageKey, JSON.stringify(a.variants), a.report ? JSON.stringify(a.report) : null, a.productId, a.createdBy);
  return toDto(row);
}
/** Prüfbericht eines Modells (Bauteil-, Material-, Animationsnamen) für die Produktprüfung @param {string} id */
export async function modelReport(id) { const r = await q.one('SELECT report FROM assets WHERE id = $1', id); return r ? (r.report || {}) : null; }

/* 3. Ausgabe */
/** @param {AssetRow} a */
export function toDto(a) {
  const v = a.variants || {}, kind = ASSET_KIND.api(a.kind);
  return {
    id: a.id, name: a.name, kind, size: Number(a.size_bytes), createdAt: a.created_at, createdBy: a.created_by, productId: a.product_id,
    url: kind === 'bild' ? `/media/${a.id}/bild` : `/media/${a.id}/web`,
    urlUltra: kind === 'modell' ? `/media/${a.id}/ultra` : null,
    varianten: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { size: x.size, w: x.w, h: x.h }])),
    report: a.report || null,
  };
}
