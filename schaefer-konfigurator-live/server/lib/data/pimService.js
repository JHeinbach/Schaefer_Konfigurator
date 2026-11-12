// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – PIM-Daten (ANTEROS) in der Datenbank (Migration 0015)
   ---------------------------------------------------------------------
   Inhalt
     1. importieren(): Datei prüfen (Vorschau) oder importieren – Produkte, Relationen, Produktreihen
        idempotent über Artikelcode und Inhalts-Hash; vollständiger Export deaktiviert nur, löscht nie
     2. Importläufe: Liste, ein Lauf
     3. Konfigurator-Lesen: Schränke, Schrank, Zubehör (mit Regeln/Modellen), Produktreihe mit gültigen Varianten
     4. Manuell gepflegtes (vom Import nie angefasst): Modell-/Bildzuordnung, Konfigurationsregeln
     5. Zubehör für die Rack-Engine (Server) und Produktliste für die Verwaltung
     7. SAP-Konfigurationsmöglichkeiten (Merkmal → Werte): importieren (Typ sap-merkmale) und lesen
     8. ensureStartdaten(): einmal je Datenbank die mitgelieferten ANTEROS-Exporte (data/seed/anteros) einspielen
     6. Produktgruppen: gruppen(), gruppeSetzen(), gruppeAbgleichen(), abgleichen() – Reihe ↔ Produkt im Konfigurator;
        nach jedem Import wird das Produkt automatisch neu gebaut und veröffentlicht (neue/entfallene Artikel, Preise)
     9. Zubehör in Konfigurationsgruppen: zubehoerGruppen(), zubehoerGruppenSetzen() (von Hand/KI, sonst Stichwortregeln)
    10. Bilder und Dokumente aus BMEcat (Migration 0018): medienVerarbeiten() beim Import, offeneMedien()/medienErgebnis() für das
        Kopieren in den eigenen Speicher (server/lib/pim-medien.js), pimBildFreigegeben() für die Auslieferung über /media
   Preise (list_price_net) gehen nur an die Verwaltung und – wenn die Produktgruppe es erlaubt – als Preise in das Produkt (rack.prices).
   ===================================================================== */
import { q, tx } from '../db.js';
import { HttpError } from '../http.js';
import { leseAnterosDatei, AnterosLeseFehler, inhaltsHash, UNTERSTUETZTE_RELATIONEN } from '../import/anteros-lesen.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, config } from '../config.js';
import { registriereExternesZubehoer, rackDefinitions, rackVariante, rackModelle, rackUntergruppen } from '../rack-engine.js';
import { KATEGORIEN, gruppeVorschlagen, gruppePruefen } from '../import/zubehoer-gruppen.js';
import { rackProduktAusPim, PRODUKT_ID } from '../import/anteros-rack.js';
import * as catalog from './catalogService.js';
import { leseSapMerkmale, istSapListe } from '../import/sap-merkmale.js';

/** @typedef {{ stufe: 'fehler' | 'warnung' | 'hinweis', text: string, zeile?: number, code?: string }} Meldung */
const MAX_MELDUNGEN = 200;
const num = (/** @type {unknown} */ v) => Number(v);
/** Vergleich unabhängig von der Schlüsselreihenfolge (jsonb sortiert Schlüssel um) @param {unknown} v @returns {string} */
const kanonisch = v => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));
/** Artikelnummer im Rack-Katalog: ohne führendes „B“ @param {string} code */
export const artikelId = code => code.replace(/^B(?=\d)/, '');

/* ---------------------------------------------------------------------
   1. Import
   --------------------------------------------------------------------- */
/**
 * @param {{ buf: Buffer, dateiname: string, typ?: string, modus?: string, reihe?: string, reiheName?: string, produktart?: string,
 *   kategorie?: string, vorschau?: boolean, von?: string, quelle?: string, gruppe?: boolean, modell?: string, ohneAbgleich?: boolean, actor?: { name: string, email: string } }} o
 *   gruppe: Reihe nach dem Import als Produktgruppe einrichten (Produkt im Konfigurator); ohne Angabe der Reihe wird sie
 *   aus den bereits bekannten Artikeln der Datei erkannt.
 */
export async function importieren(o) {
  const modus = o.modus === 'voll' ? 'voll' : 'delta';
  let reihe = String(o.reihe || '').trim();
  const art = ['schrank', 'zubehoer', 'artikel'].includes(String(o.produktart)) ? String(o.produktart) : '';
  const typ = ['produkte', 'relationen', 'reihe'].includes(String(o.typ)) ? /** @type {'produkte' | 'relationen' | 'reihe'} */ (o.typ) : '';
  const vorschau = !!o.vorschau;
  const sha = crypto.createHash('sha256').update(o.buf).digest('hex');
  if (o.typ === 'sap-merkmale' || (!o.typ && !/\.xml$/i.test(o.dateiname) && istSapListe(o.buf, o.dateiname))) return sapImportieren(o, modus, sha);
  /** @type {import('../import/anteros-lesen.js').PimLesung} */
  let l;
  try { l = leseAnterosDatei(o.buf, o.dateiname, typ); }
  catch (e) {
    if (!(e instanceof AnterosLeseFehler)) throw e;
    if (!vorschau) await q.run(`INSERT INTO pim_import_runs(file_name, file_sha256, import_type, mode, source, scope, status, messages, started_by) VALUES($1,$2,$3,$4,$5,$6,'fehlgeschlagen',$7,$8)`,
      o.dateiname.slice(0, 300), sha, typ || 'produkte', modus, o.quelle || 'upload', reihe.slice(0, 200), JSON.stringify([{ stufe: 'fehler', text: e.message }]), o.von || '');
    throw new HttpError(422, e.message, { hinweis: e.hint || 'Bitte die Datei prüfen.', code: 'pim_datei' });
  }
  // BMEcat ergänzt Bilder, Dokumente und Texte; als vollständiger Stand einer Reihe gilt nur der Excel-Produktexport (nie deaktivieren)
  const ergaenzung = l.format === 'xml' && modus === 'voll';
  const modusL = l.format === 'xml' ? 'delta' : modus;
  let reiheErkannt = false;
  if (l.typ === 'produkte' && !reihe && l.produkte.length) { reihe = await reiheErkennen(l.produkte.map(p => p.code)); reiheErkannt = !!reihe; }
  if (l.typ === 'produkte' && modusL === 'voll' && !reihe) throw new HttpError(422, 'Diese Artikel gehören noch zu keiner Produktgruppe.', { hinweis: 'Bei „Produktgruppe“ eine bestehende Gruppe oder „Neue Produktgruppe …“ wählen (Schnittstelle: reihe=…). Nur so weiß das System, welche Artikel als entfallen gelten, wenn sie im Export fehlen.', code: 'pim_reihe_fehlt' });
  const zaehler = { zeilen: l.zeilen, neu: 0, aktualisiert: 0, unveraendert: 0, fehlerhaft: l.fehler.length, deaktiviert: 0, unvollstaendig: 0, doppelt: 0 };
  /** @type {Meldung[]} */
  const meldungen = [...l.fehler.map(f => ({ stufe: /** @type {'fehler'} */ ('fehler'), ...f })), ...l.warnungen.map(f => ({ stufe: /** @type {'warnung'} */ ('warnung'), ...f }))];
  const melde = (/** @type {Meldung} */ m) => { if (meldungen.length < MAX_MELDUNGEN) meldungen.push(m); };

  const lauf = async () => {
    /** @type {number | null} */
    let runId = null;
    if (!vorschau) {
      const r = await q.one(`INSERT INTO pim_import_runs(file_name, file_sha256, import_type, mode, source, scope, status, started_by) VALUES($1,$2,$3,$4,$5,$6,'abgeschlossen',$7) RETURNING id`,
        o.dateiname.slice(0, 300), sha, l.typ, modus, o.quelle || 'upload', reihe.slice(0, 200), o.von || '');
      runId = num(r.id);
    }
    const w = (/** @type {string} */ sql, /** @type {any[]} */ ...p) => (vorschau ? Promise.resolve(0) : q.run(sql, ...p));
    if (l.reihen.length || (l.typ !== 'reihe' && reihe)) await reihenVerarbeiten(l, reihe, o.reiheName || '', o.kategorie || '', runId, zaehler, vorschau, w);
    if (l.typ !== 'reihe' && l.typ !== 'relationen') await produkteVerarbeiten(l, { reihe, art, kategorie: o.kategorie || '', modus: modusL, runId, zaehler, melde, vorschau, w });
    if (l.relationen.length || l.typ === 'relationen') await relationenVerarbeiten(l, { modus: modusL, runId, zaehler, melde, vorschau, w });
    if (l.format === 'xml' && l.produkte.length) await medienVerarbeiten(l, { runId, zaehler, melde, vorschau, w });
    zaehler.fehlerhaft = l.fehler.length;
    const status = zaehler.fehlerhaft ? 'mit_fehlern' : 'abgeschlossen';
    if (runId) await q.run('UPDATE pim_import_runs SET status = $2, counts = $3, messages = $4 WHERE id = $1', runId, status, JSON.stringify(zaehler), JSON.stringify(meldungen));
    return { runId, status };
  };
  const { runId, status } = vorschau ? await lauf() : await tx(lauf);
  if (ergaenzung) meldungen.unshift({ stufe: 'hinweis', text: 'BMEcat-Dateien ergänzen Bilder, Dokumente und Texte. Artikel, die in der Datei fehlen, bleiben unverändert – den vollständigen Stand einer Reihe liefert der Excel-Produktexport.' });
  if (reiheErkannt) meldungen.unshift({ stufe: 'hinweis', text: `Produktreihe „${reihe}“ aus den bereits bekannten Artikeln erkannt.` });
  /** @type {Awaited<ReturnType<typeof abgleichen>>} */
  let abgleich = [];
  if (!vorschau) {
    await engineAktualisieren(true);
    if (!o.ohneAbgleich) {
      const actor = o.actor || { name: o.von || 'ANTEROS-Import', email: o.von || '' };
      // Neue Produktgruppe: Reihe mit einem Produkt im Konfigurator verknüpfen; danach alle verknüpften Gruppen nachziehen
      if (o.gruppe && reihe && l.typ !== 'relationen') {
        try { await gruppeSetzen(reihe, { name: o.reiheName, modell: o.modell, abgleichen: false }, actor); }
        catch (e) { melde({ stufe: 'warnung', text: `Produktgruppe nicht eingerichtet: ${/** @type {Error} */ (e).message}` }); }
      }
      abgleich = await abgleichen(actor);
      if (runId && abgleich.length) await q.run('UPDATE pim_import_runs SET messages = $2 WHERE id = $1', runId, JSON.stringify([...meldungen, ...abgleich.map(abgleichMeldung)].slice(0, MAX_MELDUNGEN)));
    }
  }
  return { lauf: runId, vorschau, typ: l.typ, format: l.format, modus: modusL, reihe, status: vorschau ? (zaehler.fehlerhaft ? 'mit_fehlern' : 'abgeschlossen') : status, zaehler, meldungen, abgleich };
}
/** Reihe einer Produktdatei ohne Angabe: die Reihe, zu der mindestens die Hälfte der bereits bekannten Artikel gehört @param {string[]} codes */
async function reiheErkennen(codes) {
  const rows = await q.all('SELECT series_code, count(*)::int AS n FROM pim_products WHERE code = ANY($1) AND series_code IS NOT NULL GROUP BY series_code ORDER BY n DESC', codes);
  const bekannt = (await q.one('SELECT count(*)::int AS n FROM pim_products WHERE code = ANY($1)', codes)).n;
  return rows.length && rows[0].n * 2 >= bekannt ? String(rows[0].series_code) : '';
}

/** @typedef {{ zeilen: number, neu: number, aktualisiert: number, unveraendert: number, fehlerhaft: number, deaktiviert: number, unvollstaendig: number, doppelt: number, bilder?: number, dokumente?: number }} Zaehler */
/** @typedef {(sql: string, ...p: any[]) => Promise<number>} Schreiber */

/** @param {import('../import/anteros-lesen.js').PimLesung} l @param {string} reihe @param {string} reiheName @param {string} kategorie @param {number | null} runId @param {Zaehler} z @param {boolean} vorschau @param {Schreiber} w */
async function reihenVerarbeiten(l, reihe, reiheName, kategorie, runId, z, vorschau, w) {
  for (const r of l.reihen) {
    const h = inhaltsHash({ n: r.name, t: r.titel, b: r.beschreibung, a: r.attributes, k: kategorie });
    const alt = await q.one('SELECT content_hash FROM pim_product_series WHERE code = $1', r.code);
    if (!alt) { z.neu++; await w(`INSERT INTO pim_product_series(code, name, title, description, category, attributes, content_hash, last_import_run_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, r.code, r.name, r.titel, r.beschreibung, kategorie, JSON.stringify(r.attributes), h, runId); }
    else if (alt.content_hash === h) z.unveraendert++;
    else { z.aktualisiert++; await w(`UPDATE pim_product_series SET name=$2, title=$3, description=$4, category=$5, attributes=$6, content_hash=$7, last_import_run_id=$8, updated_at=now() WHERE code=$1`, r.code, r.name, r.titel, r.beschreibung, kategorie, JSON.stringify(r.attributes), h, runId); }
  }
  // Produkte verweisen auf die Reihe: bei Bedarf als leere Reihe anlegen, Stammdaten kommen mit dem Reihen-Export
  if (reihe && !l.reihen.some(r => r.code === reihe) && !(await q.one('SELECT 1 AS x FROM pim_product_series WHERE code = $1', reihe))) {
    z.neu++;
    await w(`INSERT INTO pim_product_series(code, name, category, last_import_run_id) VALUES($1,$2,$3,$4)`, reihe, reiheName || reihe, kategorie, runId);
  }
}

/** @param {import('../import/anteros-lesen.js').PimLesung} l @param {{ reihe: string, art: string, kategorie: string, modus: string, runId: number | null, zaehler: Zaehler, melde: (m: Meldung) => void, vorschau: boolean, w: Schreiber }} c */
async function produkteVerarbeiten(l, c) {
  const { zaehler: z, w } = c;
  const kind = c.art || (c.reihe ? 'schrank' : 'artikel');
  const bestand = new Map((await q.all('SELECT code, content_hash, series_code, kind, category, active, data_status FROM pim_products')).map(r => [r.code, r]));
  const imFile = new Set();
  for (const p of l.produkte) {
    imFile.add(p.code);
    const alt = bestand.get(p.code);
    const reiheNeu = c.reihe || alt?.series_code || null, kindNeu = c.art || (alt?.kind && alt.kind !== 'artikel' ? alt.kind : kind), kat = c.kategorie || alt?.category || '';
    const status = p.vollstaendig ? 'vollstaendig' : (alt?.data_status === 'vollstaendig' ? 'vollstaendig' : 'referenz');
    if (alt && alt.data_status === 'vollstaendig' && !p.vollstaendig) {
      // Eine Datei ohne technische Daten (z. B. nur Code und Name) überschreibt nie vollständige Stammdaten
      z.unveraendert++; continue;
    }
    const h = inhaltsHash({ n: p.name, e: p.nameExtern, b: p.beschreibung, p: p.parameter, a: p.attributes, l: p.lebenszyklus, pr: p.listenpreis, s: reiheNeu, k: kindNeu, c: kat, st: status });
    if (!alt) {
      z.neu++; if (status === 'referenz') { z.unvollstaendig++; c.melde({ stufe: 'warnung', zeile: p.zeile, code: p.code, text: 'Nur Code/Name vorhanden – ohne technische Stammdaten als unvollständig gespeichert.' }); }
      await w(`INSERT INTO pim_products(code, name, name_external, description, series_code, category, kind, data_status, lifecycle, params, attributes, list_price_net, anteros_import_id, content_hash, last_import_run_id)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`, p.code, p.name, p.nameExtern, p.beschreibung, reiheNeu, kat, kindNeu, status, p.lebenszyklus, JSON.stringify(p.parameter), JSON.stringify(p.attributes), p.listenpreis, p.importId, h, c.runId);
    } else if (alt.content_hash === h && alt.active) z.unveraendert++;
    else {
      z.aktualisiert++;
      await w(`UPDATE pim_products SET name=$2, name_external=$3, description=$4, series_code=$5, category=$6, kind=$7, data_status=$8, lifecycle=$9, params=$10, attributes=$11, list_price_net=$12,
        anteros_import_id=$13, content_hash=$14, active=true, last_import_run_id=$15, updated_at=now() WHERE code=$1`, p.code, p.name, p.nameExtern, p.beschreibung, reiheNeu, kat, kindNeu, status, p.lebenszyklus, JSON.stringify(p.parameter), JSON.stringify(p.attributes), p.listenpreis, p.importId, h, c.runId);
    }
  }
  // Vollständiger Export einer Reihe: was fehlt, gilt als nicht mehr geliefert – deaktiviert, nie gelöscht
  if (c.modus === 'voll' && c.reihe) {
    for (const [code, r] of bestand) if (r.series_code === c.reihe && r.active && !imFile.has(code)) {
      z.deaktiviert++; c.melde({ stufe: 'hinweis', code, text: 'Fehlt im vollständigen Export der Reihe – als nicht mehr aktiv markiert (nicht gelöscht).' });
      await w('UPDATE pim_products SET active = false, last_import_run_id = $2, updated_at = now() WHERE code = $1', code, c.runId);
    }
  }
}

/** @param {import('../import/anteros-lesen.js').PimLesung} l @param {{ modus: string, runId: number | null, zaehler: Zaehler, melde: (m: Meldung) => void, vorschau: boolean, w: Schreiber }} c */
async function relationenVerarbeiten(l, c) {
  const { zaehler: z, w } = c;
  const bestand = new Map((await q.all('SELECT code, data_status, name, description FROM pim_products')).map(r => [r.code, r]));
  const vorhanden = new Map((await q.all('SELECT from_code, to_code, relation_type, active FROM pim_product_relations')).map(r => [`${r.from_code}\u0000${r.to_code}\u0000${r.relation_type}`, r]));
  const fehlend = new Set(), nichtUnterstuetzt = new Set(), gesehen = new Set();
  /** @type {Map<string, Set<string>>} */
  const hauptTypen = new Map();
  /** Artikel als Referenz anlegen oder Referenz-Angaben ergänzen (vollständige Stammdaten bleiben unangetastet) */
  const sichern = async (/** @type {string} */ code, /** @type {string} */ name, /** @type {string} */ text, /** @type {string} */ kind) => {
    const a = bestand.get(code);
    if (!a) {
      bestand.set(code, { code, data_status: 'referenz', name, description: text });
      z.unvollstaendig++; fehlend.add(code);
      await w(`INSERT INTO pim_products(code, name, description, kind, data_status, content_hash, last_import_run_id) VALUES($1,$2,$3,$4,'referenz','',$5)`, code, name, text, kind, c.runId);
    } else if (a.data_status === 'referenz' && ((!a.name && name) || (!a.description && text))) {
      await w(`UPDATE pim_products SET name = CASE WHEN name = '' THEN $2 ELSE name END, description = CASE WHEN description = '' THEN $3 ELSE description END, updated_at = now() WHERE code = $1`, code, name, text);
      bestand.set(code, { ...a, name: a.name || name, description: a.description || text });
    }
    if (kind === 'zubehoer') await w(`UPDATE pim_products SET kind = 'zubehoer' WHERE code = $1 AND kind = 'artikel'`, code);
  };
  for (const r of l.relationen) {
    if (!UNTERSTUETZTE_RELATIONEN.includes(r.typ)) { nichtUnterstuetzt.add(r.typ); continue; }
    const k = `${r.von}\u0000${r.ziel}\u0000${r.typ}`;
    if (gesehen.has(k)) { z.doppelt++; continue; }
    gesehen.add(k);
    if (!hauptTypen.has(r.von)) hauptTypen.set(r.von, new Set());
    /** @type {Set<string>} */ (hauptTypen.get(r.von)).add(r.typ);
    await sichern(r.von, r.vonName, '', 'schrank');
    await sichern(r.ziel, r.zielName, r.zielBeschreibung, 'zubehoer');
    const alt = vorhanden.get(k);
    if (!alt) { z.neu++; await w(`INSERT INTO pim_product_relations(from_code, to_code, relation_type, last_import_run_id) VALUES($1,$2,$3,$4)`, r.von, r.ziel, r.typ, c.runId); }
    else if (alt.active) z.unveraendert++;
    else { z.aktualisiert++; await w('UPDATE pim_product_relations SET active = true, last_import_run_id = $4, updated_at = now() WHERE from_code=$1 AND to_code=$2 AND relation_type=$3', r.von, r.ziel, r.typ, c.runId); }
  }
  for (const t of nichtUnterstuetzt) c.melde({ stufe: 'warnung', text: `Beziehungstyp „${t}“ wird noch nicht importiert (unterstützt: ${UNTERSTUETZTE_RELATIONEN.join(', ')}).` });
  if (fehlend.size) c.melde({ stufe: 'warnung', text: `${fehlend.size} Artikel sind nur als Referenz bekannt (Stammdaten fehlen noch): ${[...fehlend].slice(0, 8).join(', ')}${fehlend.size > 8 ? ' …' : ''}. Bitte den Produktexport dieser Artikel nachliefern.` });
  // Vollständiger Export: Beziehungen der Hauptartikel in der Datei, die nicht mehr vorkommen, werden deaktiviert
  if (c.modus === 'voll') {
    for (const [k, r] of vorhanden) {
      if (!r.active || gesehen.has(k) || !hauptTypen.get(r.from_code)?.has(r.relation_type)) continue;
      z.deaktiviert++;
      await w('UPDATE pim_product_relations SET active = false, last_import_run_id = $4, updated_at = now() WHERE from_code=$1 AND to_code=$2 AND relation_type=$3', r.from_code, r.to_code, r.relation_type, c.runId);
    }
  }
}

/* ---------------------------------------------------------------------
   2. Importläufe
   --------------------------------------------------------------------- */
const laufOut = (/** @type {any} */ r, mitMeldungen = false) => ({ id: num(r.id), datei: r.file_name, typ: r.import_type, modus: r.mode, quelle: r.source, reihe: r.scope, status: r.status, zaehler: r.counts, von: r.started_by, am: r.created_at, ...(mitMeldungen ? { meldungen: r.messages } : {}) });
/** Bilder und Dokumente der Artikel einer BMEcat-Datei (nur Artikel, die es schon gibt bzw. gerade angelegt wurden).
    Bilder: copy_status „offen“ – das Kopieren in den eigenen Speicher übernimmt server/lib/pim-medien.js nach dem Import.
    Dokumente: nur die Adresse („verweis“). Was im Export eines Artikels nicht mehr vorkommt, wird inaktiv (nie gelöscht).
    Von Hand gepflegte Zeilen (source = manuell) bleiben unberührt.
    @param {import('../import/anteros-lesen.js').PimLesung} l @param {{ runId: number | null, zaehler: Zaehler, melde: (m: Meldung) => void, vorschau: boolean, w: Schreiber }} c */
async function medienVerarbeiten(l, c) {
  const { zaehler: z, w } = c;
  z.bilder = 0; z.dokumente = 0;
  const bekannt = new Set((await q.all('SELECT code FROM pim_products')).map(r => String(r.code)));
  let ohneAdresse = 0;
  for (const p of l.produkte) {
    if (!c.vorschau && !bekannt.has(p.code)) continue;
    const medien = p.medien || [];
    for (const m of medien) {
      if (m.art === 'bild') z.bilder++; else z.dokumente++;
      const status = m.art !== 'bild' ? 'verweis' : m.url ? 'offen' : 'fehler';
      if (m.art === 'bild' && !m.url) ohneAdresse++;
      // Gleiche Adresse und schon kopiert: nicht erneut laden. Neue Adresse oder früherer Fehler: neu kopieren.
      await w(`INSERT INTO pim_product_assets(product_code, kind, ref, sort, updated_by, source, purpose, title, origin_url, copy_status, copy_error, active, last_import_run_id)
        VALUES($1,$2,$3,$4,'ANTEROS-Import','anteros',$5,$6,$7,$8,$9,true,$10)
        ON CONFLICT (product_code, kind, ref) DO UPDATE SET sort = EXCLUDED.sort, purpose = EXCLUDED.purpose, title = EXCLUDED.title, active = true,
          last_import_run_id = EXCLUDED.last_import_run_id, updated_at = now(),
          copy_status = CASE WHEN pim_product_assets.origin_url = EXCLUDED.origin_url AND pim_product_assets.copy_status IN ('kopiert', 'verweis') THEN pim_product_assets.copy_status ELSE EXCLUDED.copy_status END,
          copy_error = CASE WHEN pim_product_assets.origin_url = EXCLUDED.origin_url AND pim_product_assets.copy_status IN ('kopiert', 'verweis') THEN pim_product_assets.copy_error ELSE EXCLUDED.copy_error END,
          origin_url = EXCLUDED.origin_url
        WHERE pim_product_assets.source = 'anteros'`,
      p.code, m.art, m.datei, m.sort, m.zweck, m.titel, m.url, status, m.art === 'bild' && !m.url ? 'Keine Adresse: Im Export fehlt MIME_ROOT.' : '', c.runId);
    }
    await w(`UPDATE pim_product_assets SET active = false, last_import_run_id = $3, updated_at = now() WHERE source = 'anteros' AND product_code = $1 AND active AND NOT (ref = ANY($2::text[]))`,
      p.code, medien.map(m => m.datei), c.runId);
  }
  if (z.bilder || z.dokumente) c.melde({ stufe: 'hinweis', text: `${z.bilder} Bild${z.bilder === 1 ? '' : 'er'} und ${z.dokumente} Dokument${z.dokumente === 1 ? '' : 'e'} im Export. Bilder werden in den eigenen Speicher kopiert, Dokumente als Verweis gespeichert.` });
  if (ohneAdresse) c.melde({ stufe: 'warnung', text: `${ohneAdresse} Bild${ohneAdresse === 1 ? '' : 'er'} ohne Adresse – im Export fehlt die Basisadresse (MIME_ROOT).` });
}

export async function laeufe(limit = 50) {
  return (await q.all('SELECT id, file_name, import_type, mode, source, scope, status, counts, started_by, created_at FROM pim_import_runs ORDER BY id DESC LIMIT $1', Math.max(1, Math.min(200, Math.trunc(limit))))).map(r => laufOut(r));
}
/** @param {number} id */
export async function lauf(id) {
  const r = Number.isInteger(id) ? await q.one('SELECT * FROM pim_import_runs WHERE id = $1', id) : null;
  if (!r) throw new HttpError(404, 'Diesen Importlauf gibt es nicht.', { code: 'unbekannt' });
  return laufOut(r, true);
}

/* ---------------------------------------------------------------------
   3. Konfigurator lesen
   --------------------------------------------------------------------- */
/** @param {any} r @param {Map<string, any[]>} assets */
function artikelOut(r, assets) {
  const a = assets.get(r.code) || [];
  const p = r.params || {};
  return {
    code: r.code, artikelId: artikelId(r.code), name: r.name, nameExtern: r.name_external, beschreibung: r.description, kategorie: r.category, art: r.kind,
    reihe: r.series_code, datenstatus: r.data_status, unvollstaendig: r.data_status !== 'vollstaendig', lebenszyklus: r.lifecycle, aktiv: r.active,
    abmessungen: { breiteMm: p.breite_mm ?? null, hoeheMm: p.hoehe_mm ?? null, tiefeMm: p.tiefe_mm ?? null }, farbeRal: p.ral ?? null, hoeheneinheiten: p.hoeheneinheiten ?? null,
    parameter: p, eigenschaften: Object.values(r.attributes || {}),
    modell: a.find(x => x.kind === 'modell')?.ref || null, bilder: bilderVon(a), foto: bilderVon(a)[0] || null, dokumente: dokumenteVon(a), montage: a.find(x => x.kind === 'modell')?.mount || null,
  };
}
/** Bilder eines Artikels als eigene Adressen: aus ANTEROS nur, was schon in den eigenen Speicher kopiert ist (/media/<id>/bild);
    von Hand gepflegte Zeilen wie eingetragen. ANTEROS-Bilder zuerst (Hauptbild vorn). @param {any[]} a @returns {string[]} */
const bilderVon = a => {
  const hand = a.filter(x => x.kind === 'bild' && x.source !== 'anteros').map(x => String(x.ref));
  // Im Konfigurator zugeordnetes Bild (eigene Adresse) zuerst – es ersetzt das Bild aus ANTEROS
  return [...hand.filter(u => u.startsWith('/media/')), ...a.filter(x => x.kind === 'bild' && x.source === 'anteros' && x.asset_id).map(x => `/media/${x.asset_id}/bild`),
    ...hand.filter(u => !u.startsWith('/media/'))];
};
/** Dokumente (Datenblätter, Anleitungen): Adresse bei ANTEROS bzw. von Hand eingetragen @param {any[]} a */
const dokumenteVon = a => a.filter(x => x.kind === 'datenblatt').map(x => ({ titel: String(x.title || x.ref), zweck: String(x.purpose || ''), url: String(x.origin_url || x.ref) }));
async function assetMap() {
  /** @type {Map<string, any[]>} */
  const m = new Map();
  for (const a of await q.all('SELECT product_code, kind, ref, mount, source, purpose, title, origin_url, asset_id, copy_status FROM pim_product_assets WHERE active ORDER BY sort, id')) (m.get(a.product_code) || m.set(a.product_code, []).get(a.product_code))?.push(a);
  return m;
}
/** @param {{ reihe?: string, suche?: string, alle?: boolean }} [f] */
export async function schraenke(f = {}) {
  const rows = await q.all(`SELECT * FROM pim_products WHERE kind = 'schrank' ${f.alle ? '' : 'AND active'} ${f.reihe ? 'AND series_code = $1' : ''} ORDER BY code`, ...(f.reihe ? [f.reihe] : []));
  const assets = await assetMap();
  const anzahl = new Map((await q.all(`SELECT from_code, count(*)::int n FROM pim_product_relations WHERE active GROUP BY from_code`)).map(r => [r.from_code, r.n]));
  const s = String(f.suche || '').trim().toLowerCase();
  return rows.filter(r => !s || `${r.code} ${r.name} ${r.name_external}`.toLowerCase().includes(s)).map(r => ({ ...artikelOut(r, assets), zubehoerAnzahl: anzahl.get(r.code) || 0 }));
}
/** @param {string} code */
export async function schrank(code) {
  const r = await q.one(`SELECT * FROM pim_products WHERE code = $1 AND kind = 'schrank'`, code);
  if (!r) throw new HttpError(404, 'Diesen Schrank gibt es in den PIM-Daten nicht.', { hinweis: 'Artikelnummer prüfen oder den Produktexport in der Importverwaltung einspielen.', code: 'unbekannt' });
  return artikelOut(r, await assetMap());
}
/** Zubehör eines Schranks. Filter: kategorie (Anfang), suche (Code/Name/Beschreibung), eigenschaft ('Name:Wert'), nurMitModell
    @param {string} code @param {{ kategorie?: string, suche?: string, eigenschaft?: string, nurMitModell?: boolean }} [f] */
export async function zubehoer(code, f = {}) {
  const haupt = await schrank(code);
  // Zubehör gilt für die ganze Produktreihe: Beziehungen eines Schranks der Reihe gelten für alle ihre Schränke
  const rows = await q.all(`SELECT DISTINCT ON (p.code) p.*, r.relation_type FROM pim_product_relations r JOIN pim_products p ON p.code = r.to_code
    JOIN pim_products h ON h.code = r.from_code
    WHERE r.active AND p.active AND (r.from_code = $1 OR ($2::text IS NOT NULL AND h.series_code = $2 AND h.active)) ORDER BY p.code`, code, haupt.reihe || null);
  const assets = await assetMap();
  const regeln = await q.all(`SELECT * FROM pim_configuration_rules WHERE product_code = $1 OR series_code = $2`, code, haupt.reihe);
  const regelFuer = (/** @type {string} */ ac) => { const x = regeln.find(r => r.accessory_code === ac && r.product_code) || regeln.find(r => r.accessory_code === ac); return x ? regelOut(x) : null; };
  const s = String(f.suche || '').trim().toLowerCase(), [ek, ...ev] = String(f.eigenschaft || '').split(':'), evw = ev.join(':').trim().toLowerCase(), ekn = (ek || '').trim().toLowerCase();
  const gr = await gruppenMap();
  const items = rows.filter(r => !gr.get(r.code)?.hidden).map(r => ({ ...artikelOut(r, assets), beziehung: r.relation_type, regeln: regelFuer(r.code), gruppe: gruppeFuer(r, gr) })).filter(a =>
    (!f.kategorie || a.kategorie.toLowerCase().startsWith(String(f.kategorie).toLowerCase())) &&
    (!s || `${a.code} ${a.name} ${a.beschreibung}`.toLowerCase().includes(s)) &&
    (!f.nurMitModell || a.modell) &&
    (!ekn || String(a.parameter[ekn] ?? '').toLowerCase() === evw || a.eigenschaften.some((/** @type {any} */ e) => String(e.label).toLowerCase() === ekn && String(e.wert).toLowerCase().includes(evw))));
  return { schrank: haupt.code, anzahl: items.length, unvollstaendig: items.filter(a => a.unvollstaendig).length, items };
}
const regelOut = (/** @type {any} */ r) => ({ id: num(r.id), produkt: r.product_code, reihe: r.series_code, zubehoer: r.accessory_code, mengeMin: r.min_qty, mengeMax: r.max_qty, bedingungen: r.conditions, montagepositionen: r.mount_positions, abhaengigkeiten: r.depends_on, notiz: r.note });
/** Gültige Ausführungen einer Reihe; je Merkmal nur Werte, die mit den übrigen Filtern wirklich als Artikel existieren
    @param {string} reihe @param {Record<string, string>} [filter] z. B. { breite_mm: '700', ral: '9005' } */
export async function reihe(reihe, filter = {}) {
  const s = await q.one('SELECT * FROM pim_product_series WHERE code = $1', reihe);
  if (!s) throw new HttpError(404, 'Diese Produktreihe gibt es nicht.', { code: 'unbekannt' });
  const ausf = (await schraenke({ reihe })).filter(a => a.datenstatus === 'vollstaendig');
  const achsen = ['breite_mm', 'hoehe_mm', 'tiefe_mm', 'ral', 'hoeheneinheiten'];
  const passt = (/** @type {any} */ a, /** @type {string} */ ohne) => Object.entries(filter).every(([k, v]) => k === ohne || !achsen.includes(k) || String(a.parameter[k] ?? '') === String(v));
  /** @type {Record<string, (string | number)[]>} */
  const optionen = {};
  for (const k of achsen) optionen[k] = [...new Set(ausf.filter(a => passt(a, k)).map(a => a.parameter[k]).filter(v => v !== undefined))].sort((a, b) => Number(a) - Number(b));
  return { code: s.code, name: s.name, titel: s.title, beschreibung: s.description, kategorie: s.category, anzahlAusfuehrungen: ausf.length, optionen, ausfuehrungen: ausf.filter(a => passt(a, '')) };
}

/* ---------------------------------------------------------------------
   4. Manuell gepflegt: Modelle/Bilder, Regeln
   --------------------------------------------------------------------- */
/** @param {string} code @param {{ art?: string, ref?: string, montage?: Record<string, unknown>, sort?: number }} b @param {string} von */
export async function assetSetzen(code, b, von) {
  if (!(await q.one('SELECT 1 AS x FROM pim_products WHERE code = $1', code))) throw new HttpError(404, 'Diesen Artikel gibt es nicht.', { code: 'unbekannt' });
  const art = String(b.art), ref = String(b.ref || '').trim().slice(0, 500);
  if (!['modell', 'bild', 'datenblatt'].includes(art) || !ref) throw new HttpError(400, 'Art (modell, bild, datenblatt) und Verweis sind nötig.', { hinweis: 'Für 3D-Modelle den Dateinamen oder die Adresse aus der Medienverwaltung eintragen.', code: 'pim_asset' });
  await q.run(`INSERT INTO pim_product_assets(product_code, kind, ref, mount, sort, updated_by) VALUES($1,$2,$3,$4,$5,$6)
    ON CONFLICT (product_code, kind, ref) DO UPDATE SET mount = EXCLUDED.mount, sort = EXCLUDED.sort, updated_by = EXCLUDED.updated_by, updated_at = now()`, code, art, ref, JSON.stringify(b.montage || {}), Math.trunc(Number(b.sort) || 0), von);
}
/** Bild eines Artikels im Konfigurator festlegen (Galerie im Bearbeiten-Modus): ersetzt frühere Zuordnungen von Hand;
    leere Adresse = zurück zum Bild aus ANTEROS. Nur Bilder der Medienbibliothek (/media/<id>/bild). Nie gelöscht, nur inaktiv.
    @param {string} code @param {string} url @param {string} von */
export async function bildSetzen(code, url, von) {
  if (!(await q.one('SELECT 1 AS x FROM pim_products WHERE code = $1', code))) throw new HttpError(404, 'Diesen Artikel gibt es in den ANTEROS-Daten nicht.', { code: 'unbekannt' });
  const m = /^\/media\/([a-z0-9]{6,30})\/bild$/.exec(String(url || ''));
  if (url && !m) throw new HttpError(400, 'Bitte ein Bild aus der Medienbibliothek wählen.', { hinweis: 'Erwartet wird eine Adresse wie /media/<id>/bild.', code: 'pim_bild' });
  if (m && !(await q.one('SELECT 1 AS x FROM assets WHERE id = $1', m[1]))) throw new HttpError(404, 'Dieses Bild gibt es nicht.', { code: 'datei_fehlt' });
  await q.run(`UPDATE pim_product_assets SET active = false, updated_by = $2, updated_at = now() WHERE product_code = $1 AND kind = 'bild' AND source = 'manuell' AND active AND ref <> $3`, code, von, url || '');
  if (m) await q.run(`INSERT INTO pim_product_assets(product_code, kind, ref, sort, updated_by, source, asset_id, active) VALUES($1,'bild',$2,-1,$3,'manuell',$4,true)
    ON CONFLICT (product_code, kind, ref) DO UPDATE SET active = true, asset_id = EXCLUDED.asset_id, sort = -1, updated_by = EXCLUDED.updated_by, updated_at = now()`, code, url, von, m[1]);
  return { code, bild: url || null };
}
/** @param {{ produkt?: string, reihe?: string, zubehoer?: string, mengeMin?: number, mengeMax?: number | null, bedingungen?: object, montagepositionen?: unknown[], abhaengigkeiten?: unknown[], notiz?: string }} b @param {string} von */
export async function regelSetzen(b, von) {
  const produkt = String(b.produkt || '').trim() || null, serie = String(b.reihe || '').trim() || null, ac = String(b.zubehoer || '').trim();
  if (!ac || !!produkt === !!serie) throw new HttpError(400, 'Entweder Produkt oder Produktreihe und dazu das Zubehör angeben.', { code: 'pim_regel' });
  const min = Math.max(0, Math.trunc(Number(b.mengeMin) || 0)), max = b.mengeMax === null || b.mengeMax === undefined ? null : Math.max(0, Math.trunc(Number(b.mengeMax)));
  if (max !== null && max < min) throw new HttpError(400, 'Die größte Menge darf nicht kleiner sein als die kleinste.', { code: 'pim_regel' });
  const ziel = produkt ? 'product_code' : 'series_code';
  await q.run(`INSERT INTO pim_configuration_rules(${ziel}, accessory_code, min_qty, max_qty, conditions, mount_positions, depends_on, note, updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
    ON CONFLICT (${ziel}, accessory_code) WHERE ${ziel} IS NOT NULL DO UPDATE SET min_qty = EXCLUDED.min_qty, max_qty = EXCLUDED.max_qty, conditions = EXCLUDED.conditions,
    mount_positions = EXCLUDED.mount_positions, depends_on = EXCLUDED.depends_on, note = EXCLUDED.note, updated_by = EXCLUDED.updated_by, updated_at = now()`,
  produkt || serie, ac, min, max, JSON.stringify(b.bedingungen || {}), JSON.stringify(b.montagepositionen || []), JSON.stringify(b.abhaengigkeiten || []), String(b.notiz || '').slice(0, 1000), von);
}

/* ---------------------------------------------------------------------
   5. Rack-Engine und Verwaltung
   --------------------------------------------------------------------- */
/** Alle aktiven Zubehörartikel als Katalogeinträge für die Rack-Engine (Server). Unbekannte Artikel würden dort sonst still verworfen. */
export async function zubehoerFuerEngine() {
  // Für jeden Schrank der Reihe des Hauptartikels (Zubehör gilt reihenweit), ohne Reihe nur für den Hauptartikel
  const rows = await q.all(`SELECT DISTINCT p.code, p.name, p.description, s.code AS from_code FROM pim_product_relations r
    JOIN pim_products p ON p.code = r.to_code AND p.active
    JOIN pim_products h ON h.code = r.from_code
    JOIN pim_products s ON s.code = h.code OR (h.series_code IS NOT NULL AND s.series_code = h.series_code AND s.kind = 'schrank' AND s.active)
    WHERE r.active AND r.relation_type = 'ACC' ORDER BY p.code, s.code`);
  const gr = await gruppenMap();
  /** @type {Map<string, { id: string, name: string, code: string, fuer: string[], cat: string, sub: string, fest: boolean }>} */
  const m = new Map();
  for (const r of rows) {
    if (gr.get(r.code)?.hidden) continue;
    if (!m.has(r.code)) m.set(r.code, { id: artikelId(r.code), name: r.name || r.code, code: r.code, fuer: [], ...gruppeFuer(r, gr) });
    /** @type {any} */ (m.get(r.code)).fuer.push(r.from_code);
  }
  return [...m.values()];
}
/** @param {{ suche?: string, status?: string, limit?: number }} [f] */
export async function verwaltungsListe(f = {}) {
  const rows = await q.all(`SELECT code, name, kind, data_status, active, series_code, list_price_net, updated_at FROM pim_products ${f.status ? 'WHERE data_status = $2' : ''} ORDER BY code LIMIT $1`, Math.max(1, Math.min(2000, Math.trunc(f.limit || 500))), ...(f.status ? [f.status] : []));
  const s = String(f.suche || '').trim().toLowerCase();
  return rows.filter(r => !s || `${r.code} ${r.name}`.toLowerCase().includes(s)).map(r => ({ code: r.code, name: r.name, art: r.kind, datenstatus: r.data_status, aktiv: r.active, reihe: r.series_code, listenpreisNetto: r.list_price_net, geaendert: r.updated_at }));
}

/** Rack-Engine auf dem Server mit dem PIM-Zubehör abgleichen (höchstens einmal je Minute und Instanz; nach einem Import sofort). Fehler stören die Anfrage nicht. */
let engineStand = 0;
export async function engineAktualisieren(erzwingen = false) {
  if (!erzwingen && Date.now() - engineStand < 60_000) return;
  engineStand = Date.now();
  try { registriereExternesZubehoer(await zubehoerFuerEngine(), { ersetzen: true }); }
  catch (e) { engineStand = 0; console.error('PIM-Zubehör für die Rack-Engine nicht geladen:', /** @type {Error} */ (e).message); }
}

/* ---------------------------------------------------------------------
   6. Produktgruppen: Reihe ↔ Produkt im Konfigurator
   --------------------------------------------------------------------- */
/** Reihen, deren Produkt schon feststeht (Startprodukt aus data/seed/products) */
const STANDARD_GRUPPEN = /** @type {Record<string, { produktId: string, modell: string, name: string }>} */ ({ 'is-1_serverracks': { produktId: PRODUKT_ID, modell: 'is1server', name: 'IS-1 Serverrack' } });
const PRODUKT_ID_RE = /^[a-z0-9][a-z0-9-]{1,60}$/;
const slug = (/** @type {string} */ t) => String(t).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
/** Kennung einer neuen Reihe aus ihrem Namen (für Reihen, die ANTEROS noch nicht als Reihe exportiert hat) @param {string} name */
export const reiheCodeAus = name => slug(name).replace(/-/g, '_');

/** @param {string} code */
async function reiheRow(code) {
  const s = await q.one('SELECT * FROM pim_product_series WHERE code = $1', code);
  if (!s) throw new HttpError(404, 'Diese Produktreihe gibt es noch nicht.', { hinweis: 'Zuerst den Produktexport mit Angabe der Produktreihe importieren.', code: 'unbekannt' });
  return s;
}
/** Definition bauen (ohne Schreiben). Grundmodell: festgelegt oder das Modell, zu dem die meisten Bestellnummern passen.
    @param {any} s Zeile aus pim_product_series @param {{ produktId?: string, modell?: string, name?: string }} [o] */
async function gruppeBauen(s, o = {}) {
  const rows = await q.all(`SELECT code, name, params, attributes, active, list_price_net FROM pim_products WHERE series_code = $1 AND data_status = 'vollstaendig' ORDER BY code`, s.code);
  const std = STANDARD_GRUPPEN[s.code];
  const artikel = rows.map(r => ({ code: r.code, name: r.name, parameter: r.params, attributes: r.attributes, aktiv: r.active }));
  const masse = (/** @type {any} */ p) => ({ w: Number(p.breite_mm), he: Number(p.hoeheneinheiten), d: Number(p.tiefe_mm), ral: String(p.ral || '') });
  let modell = o.modell || s.base_model || '';
  /** @type {Record<string, number>} */
  const treffer = {};
  if (!modell) {
    for (const m of rackModelle()) treffer[m.id] = artikel.filter(a => a.aktiv && rackVariante(m.id, a.code, masse(a.parameter))).length;
    modell = Object.entries(treffer).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    if (!treffer[modell]) modell = std?.modell || '';
  }
  const basis = /** @type {Record<string, any> | undefined} */ (rackDefinitions().find(d => /** @type {any} */ (d).rack?.model === modell));
  if (!basis) throw new HttpError(422, 'Zu den Artikeln dieser Reihe passt kein Grundmodell des Rack-Konfigurators.', { hinweis: 'Geprüft wird, ob es die Bestellnummer mit den Maßen und der Farbe aus ANTEROS als Ausführung eines Grundmodells gibt (IS-1, PX, NT). Für eine neue Bauform braucht der Konfigurator zuerst ein Grundmodell.', code: 'pim_kein_modell' });
  /** @type {Record<string, number>} */
  const preise = {};
  if (s.use_prices) {
    const zub = await q.all(`SELECT DISTINCT p.code, p.list_price_net FROM pim_product_relations r JOIN pim_products a ON a.code = r.from_code AND a.series_code = $1 AND a.active
      JOIN pim_products p ON p.code = r.to_code AND p.active WHERE r.active AND p.list_price_net IS NOT NULL`, s.code);
    for (const r of [...rows.filter(x => x.active && x.list_price_net !== null), ...zub]) { preise[r.code] = Number(r.list_price_net); preise[artikelId(r.code)] = Number(r.list_price_net); }
  }
  const produktId = o.produktId || s.product_id || std?.produktId || `rack-${slug(s.code)}`;
  const name = o.name || s.product_name || std?.name || s.title || s.name || s.code;
  // Bilder der bestellbaren Ausführungen (schon in den eigenen Speicher kopiert)
  const am = await assetMap();
  /** @type {Record<string, string[]>} */
  const bilder = Object.fromEntries(rows.map(r => [String(r.code), bilderVon(am.get(r.code) || []).filter(u => u.startsWith('/media/'))]).filter(([, b]) => b.length));
  const out = rackProduktAusPim({ basis, reihe: { code: s.code, name: s.name, titel: s.title, beschreibung: s.description }, artikel, produktId, name, preise, bilder,
    passt: (code, m) => rackVariante(modell, code, m) });
  return { ...out, modell, produktId, name };
}
/** Vorschau: Was würde aus der Reihe als Produkt entstehen? @param {string} reiheCode */
export async function rackProduktVorschau(reiheCode) {
  const out = await gruppeBauen(await reiheRow(reiheCode));
  if (!out.artikel.length) throw new HttpError(422, 'In dieser Reihe gibt es keine bestellbaren Artikel für den Konfigurator.', { hinweis: 'Geprüft werden aktive Artikel mit Maßen, Farbe und einer Bestellnummer, die es als Ausführung des Grundmodells gibt (Verwendung nicht „intern“).', code: 'pim_keine_artikel' });
  return out;
}

/** Alle Reihen mit ihrer Verknüpfung zum Konfigurator (Übersicht der Verwaltung) */
export async function gruppen() {
  const rows = await q.all(`SELECT s.*, (SELECT count(*)::int FROM pim_products p WHERE p.series_code = s.code AND p.active) AS aktiv,
      (SELECT count(*)::int FROM pim_products p WHERE p.series_code = s.code) AS gesamt,
      (SELECT count(DISTINCT r.to_code)::int FROM pim_product_relations r JOIN pim_products p ON p.code = r.from_code WHERE p.series_code = s.code AND r.active) AS zubehoer,
      (SELECT count(DISTINCT r.from_code)::int FROM pim_product_relations r JOIN pim_products p ON p.code = r.from_code WHERE p.series_code = s.code AND r.active) AS mit_zubehoer
    FROM pim_product_series s ORDER BY s.code`);
  const out = [];
  for (const s of rows) {
    const p = s.product_id ? await catalog.productRow(s.product_id) : null;
    const def = p?.published_version ? /** @type {any} */ (await catalog.publishedDefinition(s.product_id)) : null;
    out.push({ reihe: s.code, name: s.name, titel: s.title, produktId: s.product_id, produktName: s.product_name || STANDARD_GRUPPEN[s.code]?.name || s.title || s.name, modell: s.base_model, autoAbgleich: s.auto_sync, preise: s.use_prices,
      artikelAktiv: s.aktiv, artikelGesamt: s.gesamt, zubehoer: s.zubehoer, schraenkeMitZubehoer: s.mit_zubehoer,
      produkt: p ? { status: p.status, version: p.published_version, entwurfOffen: !!p.draft, ausfuehrungen: def?.rack?.articles?.length ?? 0, modell: def?.rack?.model || '' } : null });
  }
  return { modelle: rackModelle(), items: out };
}

/** Reihe als Produktgruppe einrichten oder Einstellungen ändern; legt bei Bedarf die Reihe an (neue Gruppe ohne Reihen-Export).
    @param {string} code @param {{ name?: string, modell?: string, autoAbgleich?: boolean, preise?: boolean, produktId?: string, abgleichen?: boolean, anlegen?: boolean }} b @param {{ name: string, email: string }} actor */
export async function gruppeSetzen(code, b, actor) {
  let s = await q.one('SELECT * FROM pim_product_series WHERE code = $1', code);
  if (!s && b.anlegen && /^[^\u0000-\u001f\u007f]{1,80}$/.test(code)) { await q.run('INSERT INTO pim_product_series(code, name) VALUES($1,$2)', code, String(b.name || code).slice(0, 300)); s = await reiheRow(code); }
  if (!s) s = await reiheRow(code);
  const modell = b.modell === undefined ? s.base_model : String(b.modell || '');
  if (modell && !rackModelle().some(m => m.id === modell)) throw new HttpError(400, 'Dieses Grundmodell gibt es nicht.', { hinweis: `Möglich: ${rackModelle().map(m => m.id).join(', ')} oder leer für automatische Erkennung.`, code: 'pim_modell' });
  const produktId = s.product_id || String(b.produktId || '').trim() || STANDARD_GRUPPEN[code]?.produktId || `rack-${slug(code)}`;
  if (!PRODUKT_ID_RE.test(produktId)) throw new HttpError(400, 'Die Produktkennung ist ungültig.', { hinweis: 'Kleinbuchstaben, Ziffern und Bindestriche, z. B. rack-px-netzwerk.', code: 'pim_produkt_id' });
  if (!s.product_id) {
    // Kein fremdes Produkt übernehmen: Die Kennung darf nur frei sein oder zum mitgelieferten Startprodukt dieser Reihe gehören
    if (await q.one('SELECT 1 AS x FROM pim_product_series WHERE product_id = $1', produktId)) throw new HttpError(409, 'Dieses Produkt gehört schon zu einer anderen Produktreihe.', { code: 'pim_produkt_vergeben' });
    if (STANDARD_GRUPPEN[code]?.produktId !== produktId && await catalog.productRow(produktId)) throw new HttpError(409, `Die Produktkennung „${produktId}“ ist schon vergeben.`, { hinweis: 'Eine andere Kennung angeben.', code: 'pim_produkt_vergeben' });
  }
  const name = String(b.name || s.product_name || STANDARD_GRUPPEN[code]?.name || s.title || s.name || code).trim().slice(0, 200);
  await q.run('UPDATE pim_product_series SET product_id = $2, base_model = $3, product_name = $4, auto_sync = $5, use_prices = $6, updated_at = now() WHERE code = $1',
    code, produktId, modell, name, b.autoAbgleich === undefined ? s.auto_sync : !!b.autoAbgleich, b.preise === undefined ? s.use_prices : !!b.preise);
  return b.abgleichen === false ? { reihe: code, produktId, name } : gruppeAbgleichen(code, actor);
}

/** @typedef {{ reihe: string, produktId: string, id?: string, name: string, neu: boolean, unveraendert: boolean, version: number | null, artikel: number, hinzu: string[], entfallen: string[],
 *   preiseGeaendert: number, uebersprungen: { code: string, grund: string }[], fehler?: string }} Abgleich */
const ohneMeta = (/** @type {any} */ d) => { const x = { ...d }; delete x._version; delete x._publishedAt; delete x.sources; return kanonisch(x); };
/** Produkt der Gruppe neu bauen und veröffentlichen – nur wenn sich etwas geändert hat; ein offener Entwurf wird nie überschrieben.
    @param {string} reiheCode @param {{ name: string, email: string }} actor @returns {Promise<Abgleich>} */
export async function gruppeAbgleichen(reiheCode, actor) {
  const s = await reiheRow(reiheCode);
  if (!s.product_id) throw new HttpError(409, 'Diese Produktreihe ist noch keine Produktgruppe.', { hinweis: 'Zuerst als Produktgruppe einrichten.', code: 'pim_keine_gruppe' });
  const id = String(s.product_id);
  const out = await gruppeBauen(s);
  if (!out.artikel.length) throw new HttpError(422, 'In dieser Reihe gibt es keine bestellbaren Artikel für den Konfigurator.', { hinweis: 'Geprüft werden aktive Artikel mit Maßen, Farbe und einer Bestellnummer, die es als Ausführung des Grundmodells gibt (Verwendung nicht „intern“). Das veröffentlichte Produkt bleibt unverändert.', code: 'pim_keine_artikel' });
  const def = /** @type {import('./domain.types.js').ProductDefinition} */ (/** @type {unknown} */ (out.definition));
  let p = await catalog.productRow(id), neu = false;
  const alt = /** @type {any} */ (p ? await catalog.publishedDefinition(id) : null);
  // Was im Konfigurator eingerichtet wurde (Reihenfolge, Namen, Ausgeblendetes), kommt nicht aus ANTEROS und bleibt erhalten
  if (alt?.anordnung) /** @type {any} */ (def).anordnung = alt.anordnung;
  // Ohne Bilder aus ANTEROS bleiben die bisherigen Produktbilder (z. B. in der Produktpflege hinterlegt)
  if (!(/** @type {any} */ (def).images || []).length && Array.isArray(alt?.images) && alt.images.length) /** @type {any} */ (def).images = alt.images;
  const vorher = new Set(/** @type {string[]} */ (alt?.rack?.articles || [])), jetzt = new Set(out.artikel);
  const pa = alt?.rack?.prices || {}, pn = out.definition.rack.prices;
  const basis = { reihe: reiheCode, produktId: id, name: out.name, artikel: out.artikel.length, hinzu: alt ? out.artikel.filter(c => !vorher.has(c)) : [], entfallen: [...vorher].filter(c => !jetzt.has(c)),
    preiseGeaendert: alt ? [...new Set([...Object.keys(pa), ...Object.keys(pn)])].filter(k => k.startsWith('B') && pa[k] !== pn[k]).length : 0, uebersprungen: out.uebersprungen };
  if (!p) { await catalog.importDraft(def, actor); neu = true; p = await catalog.productRow(id); }
  else {
    if (p.draft) throw new HttpError(409, `Für das Produkt „${out.name}“ ist gerade ein Entwurf offen.`, { hinweis: 'Den Entwurf im Produkt-Assistenten veröffentlichen oder verwerfen, dann erneut abgleichen.', code: 'entwurf_offen' });
    if (alt && ohneMeta(alt) === ohneMeta(def)) { await catalog.setOrigin(id, 'echt', actor); return { ...basis, id, neu: false, unveraendert: true, version: alt._version }; }
    await catalog.saveDraft(id, def, actor, p.draft_revision);
    p = await catalog.productRow(id);
  }
  if (!p) throw new HttpError(500, 'Das Produkt konnte nicht angelegt werden.', { code: 'pim_rack' });
  const v = await catalog.publishProduct(id, actor, `Aus ANTEROS-Reihe ${reiheCode}: ${out.artikel.length} Artikel${basis.hinzu.length ? `, ${basis.hinzu.length} neu` : ''}${basis.entfallen.length ? `, ${basis.entfallen.length} entfallen` : ''}${basis.preiseGeaendert ? `, ${basis.preiseGeaendert} Preise geändert` : ''}`, p.draft_revision);
  await catalog.setOrigin(id, 'echt', actor);
  return { ...basis, id, neu, unveraendert: false, version: v.version };
}
/** Bisherige Schnittstelle „Rack-Produkt übernehmen“: Reihe bei Bedarf als Gruppe einrichten, dann abgleichen
    @param {string} reiheCode @param {{ name: string, email: string }} actor */
export async function rackProduktAnlegen(reiheCode, actor) {
  const s = await reiheRow(reiheCode);
  return s.product_id ? gruppeAbgleichen(reiheCode, actor) : /** @type {Promise<Abgleich>} */ (gruppeSetzen(reiheCode, {}, actor));
}
/** Alle Produktgruppen mit automatischem Abgleich nachziehen (nach jedem Import). Ein Fehler in einer Gruppe hält die anderen nicht auf.
    @param {{ name: string, email: string }} actor @returns {Promise<Abgleich[]>} */
export async function abgleichen(actor) {
  /** @type {Abgleich[]} */
  const out = [];
  for (const s of await q.all('SELECT code, product_id, product_name FROM pim_product_series WHERE product_id IS NOT NULL AND auto_sync ORDER BY code')) {
    try { out.push(await gruppeAbgleichen(s.code, actor)); }
    catch (e) {
      // Neue Gruppe, deren Artikel erst mit der nächsten Datei kommen: noch nichts zu melden
      if (/** @type {any} */ (e).code === 'pim_keine_artikel' && !(await catalog.productRow(s.product_id))) continue;
      out.push({ reihe: s.code, produktId: s.product_id, name: s.product_name || s.code, neu: false, unveraendert: true, version: null, artikel: 0, hinzu: [], entfallen: [], preiseGeaendert: 0, uebersprungen: [], fehler: /** @type {Error} */ (e).message });
    }
  }
  return out;
}
/** @param {Abgleich} a @returns {Meldung} */
const abgleichMeldung = a => (a.fehler ? { stufe: 'warnung', text: `Produkt „${a.name}“ nicht abgeglichen: ${a.fehler}` }
  : { stufe: 'hinweis', text: a.unveraendert ? `Produkt „${a.name}“: unverändert (Version ${a.version}).`
    : `Produkt „${a.name}“ ${a.neu ? 'angelegt' : 'aktualisiert'} und veröffentlicht (Version ${a.version}): ${a.artikel} Ausführungen${a.hinzu.length ? `, neu: ${a.hinzu.slice(0, 10).join(', ')}${a.hinzu.length > 10 ? ' …' : ''}` : ''}${a.entfallen.length ? `, entfallen: ${a.entfallen.slice(0, 10).join(', ')}${a.entfallen.length > 10 ? ' …' : ''}` : ''}${a.preiseGeaendert ? `, ${a.preiseGeaendert} Preise geändert` : ''}.` });

/* ---------------------------------------------------------------------
   9. Zubehör in Konfigurationsgruppen
   --------------------------------------------------------------------- */
async function gruppenMap() { return new Map((await q.all('SELECT accessory_code, cat, sub, hidden, source FROM pim_accessory_groups')).map(r => [String(r.accessory_code), r])); }
/** Gruppe eines Zubehörartikels: von Hand/KI festgelegt (fest), sonst nach den Stichwortregeln
    @param {{ code: string, name?: string, description?: string }} r @param {Map<string, any>} gr */
function gruppeFuer(r, gr) {
  const g = gr.get(r.code);
  if (g && g.cat && g.sub) return { cat: String(g.cat), sub: String(g.sub), fest: true };
  const v = gruppeVorschlagen(r.name || '', r.description || '');
  return { cat: v.cat, sub: v.sub, fest: false };
}
/** Alle Zubehörartikel mit ihrer Gruppe (Verwaltung, KI). @param {{ reihe?: string, nurOffen?: boolean }} [f] */
export async function zubehoerGruppen(f = {}) {
  const rows = await q.all(`SELECT p.code, p.name, p.description, p.list_price_net, count(DISTINCT r.from_code)::int AS schraenke FROM pim_products p
    JOIN pim_product_relations r ON r.to_code = p.code AND r.active AND r.relation_type = 'ACC' JOIN pim_products h ON h.code = r.from_code
    WHERE p.active ${f.reihe ? 'AND h.series_code = $1' : ''} GROUP BY p.code ORDER BY p.code`, ...(f.reihe ? [f.reihe] : []));
  const gr = await gruppenMap();
  const items = rows.map(r => {
    const g = gr.get(r.code), v = gruppeVorschlagen(r.name, r.description), fest = !!(g && g.cat && g.sub);
    return { code: r.code, name: r.name, cat: fest ? g.cat : v.cat, sub: fest ? g.sub : v.sub, quelle: fest ? String(g.source) : 'regel', offen: !fest && v.offen, ausgeblendet: !!g?.hidden,
      schraenke: r.schraenke, listenpreisNetto: r.list_price_net };
  }).filter(i => !f.nurOffen || i.offen);
  const untergruppen = rackUntergruppen();
  for (const i of items) if (KATEGORIEN[i.cat] && !(untergruppen[i.cat] ||= []).includes(i.sub)) untergruppen[i.cat].push(i.sub);
  return { kategorien: KATEGORIEN, untergruppen, anzahl: items.length, offen: items.filter(i => i.offen).length, items };
}
/** Zuordnung setzen. Je Eintrag: code und (cat + sub) und/oder ausblenden; zuruecksetzen entfernt die Festlegung (dann gelten wieder die Regeln).
    @param {{ code?: string, cat?: string, sub?: string, ausblenden?: boolean, zuruecksetzen?: boolean }[]} liste @param {string} von @param {'manuell' | 'ki'} [quelle] */
export async function zubehoerGruppenSetzen(liste, von, quelle = 'manuell') {
  if (!Array.isArray(liste) || !liste.length || liste.length > 2000) throw new HttpError(400, 'Eine Liste mit 1 bis 2.000 Zuordnungen ist nötig.', { code: 'pim_gruppen' });
  const bekannt = new Set((await q.all('SELECT code FROM pim_products')).map(r => r.code));
  let geaendert = 0;
  await tx(async () => {
    for (const e of liste) {
      const code = String(e?.code || '').trim();
      if (!bekannt.has(code)) throw new HttpError(404, `Den Artikel „${code.slice(0, 80)}“ gibt es in den PIM-Daten nicht.`, { code: 'unbekannt' });
      if (e.zuruecksetzen) { geaendert += await q.run('DELETE FROM pim_accessory_groups WHERE accessory_code = $1', code); continue; }
      const g = e.cat || e.sub ? gruppePruefen(e) : null;
      if ((e.cat || e.sub) && !g) throw new HttpError(400, `Ungültige Gruppe für ${code}.`, { hinweis: `Kategorie (${Object.keys(KATEGORIEN).join(', ')}) und Untergruppe angeben.`, code: 'pim_gruppen' });
      if (!g && e.ausblenden === undefined) throw new HttpError(400, `Für ${code} fehlt die Gruppe.`, { code: 'pim_gruppen' });
      await q.run(`INSERT INTO pim_accessory_groups(accessory_code, cat, sub, hidden, source, updated_by) VALUES($1,$2,$3,$4,$5,$6)
        ON CONFLICT (accessory_code) DO UPDATE SET cat = CASE WHEN $7 THEN EXCLUDED.cat ELSE pim_accessory_groups.cat END, sub = CASE WHEN $7 THEN EXCLUDED.sub ELSE pim_accessory_groups.sub END,
          hidden = CASE WHEN $8 THEN EXCLUDED.hidden ELSE pim_accessory_groups.hidden END, source = EXCLUDED.source, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      code, g?.cat || '', g?.sub || '', !!e.ausblenden, quelle === 'ki' ? 'ki' : 'manuell', von, !!g, e.ausblenden !== undefined);
      geaendert++;
    }
  });
  await engineAktualisieren(true);
  return { geaendert };
}

/* ---------------------------------------------------------------------
   7. SAP-Konfigurationsmöglichkeiten
   --------------------------------------------------------------------- */
/** @param {{ buf: Buffer, dateiname: string, vorschau?: boolean, von?: string, quelle?: string }} o @param {'voll' | 'delta'} modus @param {string} sha */
async function sapImportieren(o, modus, sha) {
  const vorschau = !!o.vorschau;
  /** @type {ReturnType<typeof leseSapMerkmale>} */
  let l;
  try { l = leseSapMerkmale(o.buf, o.dateiname); }
  catch (e) { throw new HttpError(422, /** @type {Error} */ (e).message, { hinweis: /** @type {any} */ (e).hint || 'Bitte die SAP-Liste prüfen.', code: 'sap_datei' }); }
  const z = { zeilen: l.zeilen, neu: 0, aktualisiert: 0, unveraendert: 0, fehlerhaft: l.fehler.length, deaktiviert: 0, unvollstaendig: 0, doppelt: 0 };
  /** @type {Meldung[]} */
  const meldungen = [...l.fehler.map(f => ({ stufe: /** @type {'fehler'} */ ('fehler'), ...f })), ...l.warnungen.map(f => ({ stufe: /** @type {'warnung'} */ ('warnung'), ...f }))].slice(0, MAX_MELDUNGEN);
  const lauf = async () => {
    /** @type {number | null} */ let runId = null;
    if (!vorschau) runId = num((await q.one(`INSERT INTO pim_import_runs(file_name, file_sha256, import_type, mode, source, status, started_by) VALUES($1,$2,'sap-merkmale',$3,$4,'abgeschlossen',$5) RETURNING id`, o.dateiname.slice(0, 300), sha, modus, o.quelle || 'upload', o.von || '')).id);
    const w = (/** @type {string} */ sql, /** @type {any[]} */ ...p) => (vorschau ? Promise.resolve(0) : q.run(sql, ...p));
    const bestand = new Map((await q.all('SELECT id, class_name, characteristic, value, characteristic_name, value_name, attributes, active FROM sap_option_values')).map(r => [`${r.class_name}\u0000${r.characteristic}\u0000${r.value}`, r]));
    const gesehen = new Set(), klassen = new Set();
    for (const v of l.werte) {
      const k = `${v.klasse}\u0000${v.merkmal}\u0000${v.wert}`; gesehen.add(k); klassen.add(v.klasse);
      const alt = bestand.get(k);
      if (!alt) { z.neu++; await w(`INSERT INTO sap_option_values(class_name, characteristic, characteristic_name, value, value_name, attributes, last_import_run_id) VALUES($1,$2,$3,$4,$5,$6,$7)`, v.klasse, v.merkmal, v.merkmalName, v.wert, v.wertName, JSON.stringify(v.attributes), runId); }
      else if (alt.active && alt.characteristic_name === v.merkmalName && alt.value_name === v.wertName && kanonisch(alt.attributes) === kanonisch(v.attributes)) z.unveraendert++;
      else { z.aktualisiert++; await w(`UPDATE sap_option_values SET characteristic_name=$2, value_name=$3, attributes=$4, active=true, last_import_run_id=$5, updated_at=now() WHERE id=$1`, alt.id, v.merkmalName, v.wertName, JSON.stringify(v.attributes), runId); }
    }
    // Vollständige Liste: Werte der Klassen in der Datei, die fehlen, werden deaktiviert (nie gelöscht)
    if (modus === 'voll') for (const [k, r] of bestand) if (r.active && klassen.has(r.class_name) && !gesehen.has(k)) { z.deaktiviert++; await w('UPDATE sap_option_values SET active=false, last_import_run_id=$2, updated_at=now() WHERE id=$1', r.id, runId); }
    const status = z.fehlerhaft ? 'mit_fehlern' : 'abgeschlossen';
    if (runId) await q.run('UPDATE pim_import_runs SET status = $2, counts = $3, messages = $4 WHERE id = $1', runId, status, JSON.stringify(z), JSON.stringify(meldungen));
    return { runId, status };
  };
  const { runId, status } = vorschau ? await lauf() : await tx(lauf);
  const merkmale = new Set(l.werte.map(v => v.merkmal)).size;
  return { lauf: runId, vorschau, typ: 'sap-merkmale', format: l.format, modus, reihe: '', status, zaehler: z, meldungen: [{ stufe: /** @type {'hinweis'} */ ('hinweis'), text: `${merkmale} Merkmale mit ${l.werte.length} Werten erkannt.` }, ...meldungen] };
}
/** Konfigurationsmöglichkeiten aus SAP, gruppiert nach Klasse und Merkmal @param {{ klasse?: string, alle?: boolean }} [f] */
export async function sapMerkmale(f = {}) {
  const rows = await q.all(`SELECT class_name, characteristic, characteristic_name, value, value_name, active FROM sap_option_values ${f.alle ? '' : 'WHERE active'} ORDER BY class_name, characteristic, id`);
  /** @type {Map<string, { klasse: string, merkmal: string, bezeichnung: string, werte: { wert: string, bezeichnung: string, aktiv: boolean }[] }>} */
  const m = new Map();
  for (const r of rows) {
    if (f.klasse && r.class_name !== f.klasse) continue;
    const k = `${r.class_name}\u0000${r.characteristic}`;
    if (!m.has(k)) m.set(k, { klasse: r.class_name, merkmal: r.characteristic, bezeichnung: r.characteristic_name, werte: [] });
    /** @type {any} */ (m.get(k)).werte.push({ wert: r.value, bezeichnung: r.value_name, aktiv: r.active });
  }
  return [...m.values()];
}

/* ---------------------------------------------------------------------
   8. Startdaten: ANTEROS-Exporte aus data/seed/anteros (Produktreihe, IS-1-Produkte, Zubehör B50720103325)
   --------------------------------------------------------------------- */
export const STARTDATEN = path.join(ROOT, 'data', 'seed', 'anteros');
const START = [
  { datei: 'reihe-is1.xlsx', typ: 'reihe' },
  { datei: 'produkte-is1.xlsx', typ: 'produkte', reihe: 'is-1_serverracks', reiheName: 'IS-1 Serverracks', produktart: 'schrank', kategorie: 'Betriebseinrichtungen/Serverschränke/IS-1 Racks' },
  { datei: 'zubehoer-B50720103325.xlsx', typ: 'relationen' },
];
/** @type {Promise<number> | null} */
let gestartet = null;
/** Nur wenn noch nie ein PIM-Import lief (neue oder bisher leere Datenbank). Spätere Uploads ersetzen die Startdaten wie jeder Import.
    In Tests aus (eigene Testdaten), außer erzwingen. @param {{ erzwingen?: boolean }} [o] @returns {Promise<number>} Zahl der eingespielten Dateien */
export function ensureStartdaten(o = {}) {
  if (config.stage === 'test' && !o.erzwingen) return Promise.resolve(0);
  gestartet ||= (async () => {
    if ((await q.one('SELECT count(*)::int AS n FROM pim_import_runs')).n > 0) return 0;
    let n = 0;
    for (const s of START) {
      const f = path.join(STARTDATEN, s.datei);
      if (!fs.existsSync(f)) continue;
      await importieren({ ...s, buf: fs.readFileSync(f), dateiname: s.datei, modus: 'delta', quelle: 'verzeichnis', von: 'Erstbefüllung', ohneAbgleich: true });
      n++;
    }
    // Das Startprodukt „IS-1 Serverrack“ (data/seed/products) gehört zu dieser Reihe; abgeglichen wird erst beim nächsten Import
    for (const [code, g] of Object.entries(STANDARD_GRUPPEN)) await q.run('UPDATE pim_product_series SET product_id = $2, base_model = $3, product_name = $4 WHERE code = $1 AND product_id IS NULL', code, g.produktId, g.modell, g.name);
    return n;
  })().catch(e => { gestartet = null; console.error('ANTEROS-Startdaten nicht eingespielt:', /** @type {Error} */ (e).message); return 0; });
  return gestartet;
}

/* ---------------------------------------------------------------------
   10. Bilder aus ANTEROS in den eigenen Speicher (das Herunterladen selbst steht in server/lib/pim-medien.js)
   --------------------------------------------------------------------- */
/** Noch zu kopierende Bilder (älteste zuerst) @param {number} [limit] @returns {Promise<{ id: number, code: string, datei: string, url: string }[]>} */
export async function offeneMedien(limit = 20) {
  return (await q.all(`SELECT a.id, a.product_code, a.ref, a.origin_url FROM pim_product_assets a JOIN pim_products p ON p.code = a.product_code
    WHERE a.source = 'anteros' AND a.kind = 'bild' AND a.active AND a.copy_status = 'offen' ORDER BY a.id LIMIT $1`, Math.max(1, Math.min(200, Math.trunc(limit)))))
    .map(r => ({ id: num(r.id), code: String(r.product_code), datei: String(r.ref), url: String(r.origin_url) }));
}
/** Ergebnis des Kopierens vermerken @param {number} id @param {{ assetId?: string, fehler?: string }} e */
export async function medienErgebnis(id, e) {
  if (e.assetId) await q.run(`UPDATE pim_product_assets SET asset_id = $2, copy_status = 'kopiert', copy_error = '', updated_at = now() WHERE id = $1 AND source = 'anteros'`, id, e.assetId);
  else await q.run(`UPDATE pim_product_assets SET copy_status = 'fehler', copy_error = $2, updated_at = now() WHERE id = $1 AND source = 'anteros'`, id, String(e.fehler || 'Unbekannter Fehler').slice(0, 500));
}
/** Übersicht für Verwaltung und Kommandozeile */
export async function medienStand() {
  const r = await q.all(`SELECT kind, copy_status, count(*)::int AS n FROM pim_product_assets WHERE source = 'anteros' AND active GROUP BY kind, copy_status`);
  const n = (/** @type {string} */ k, /** @type {string} */ st) => r.filter(x => x.kind === k && x.copy_status === st).reduce((a, x) => a + num(x.n), 0);
  const fehler = (await q.all(`SELECT product_code, ref, copy_error FROM pim_product_assets WHERE source = 'anteros' AND active AND copy_status = 'fehler' ORDER BY id LIMIT 50`))
    .map(x => ({ code: String(x.product_code), datei: String(x.ref), grund: String(x.copy_error) }));
  return { bilder: { offen: n('bild', 'offen'), kopiert: n('bild', 'kopiert'), fehler: n('bild', 'fehler') }, dokumente: n('datenblatt', 'verweis'), fehler };
}
/** Darf ein Bild aus dem eigenen Speicher ohne Anmeldung ausgeliefert werden? Ja, wenn es zu einem aktiven ANTEROS-Artikel gehört.
    @param {string} assetId */
export async function pimBildFreigegeben(assetId) {
  return !!(await q.one(`SELECT 1 AS ok FROM pim_product_assets a JOIN pim_products p ON p.code = a.product_code AND p.active
    WHERE a.asset_id = $1 AND a.active AND a.kind = 'bild' LIMIT 1`, assetId));
}
