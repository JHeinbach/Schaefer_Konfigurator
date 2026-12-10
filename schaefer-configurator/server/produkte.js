/* =====================================================================
   Produkte und Produktpakete
   ---------------------------------------------------------------------
   Ein Produkt ist ein Ordner (docs/PRODUKTPAKET.md). Hochgeladen wird Datei für Datei in einen Eingang, dann geprüft und als neue
   Version abgelegt: DATEN/pakete/<produkt>/<stand>/. „stand“ ist die Prüfsumme des Inhalts – gleiche Adresse, gleicher Inhalt,
   deshalb dürfen Browser die Dateien dauerhaft speichern. Kunden sehen nur die veröffentlichte Version.
   Inhalt
     1. Lesen: katalog(), produktFuer(), paketDatei()
     2. Eingang: eingangNeu(), eingangDatei(), eingangPruefen(), uebernehmen()
     3. Verwalten: liste(), veroeffentlichen(), sichtbarkeit(), loeschen(), dateienVon(), dateiAendern(), alsZip()
     4. erstbefuellen(): mitgelieferte Produkte (Ordner produkte/) beim ersten Start anlegen
     5. SCHÄFER-Codes: nummerFuer(), nummerSuchen()
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { einstellungen as E, ROOT } from './einstellungen.js';
import { q, tx, protokoll } from './db.js';
import { fail } from './http.js';
import { merken, leeren } from './kurzspeicher.js';
import { writeZip } from './tabellen.js';
import { paketPruefen, pfadOk, endung, ARTEN, MAX } from '../gemeinsam/paket.js';
import { extendedNumber } from '../gemeinsam/engine.js';

const PAKETE = () => path.join(E.daten, 'pakete'), EINGANG = () => path.join(E.daten, 'eingang');
const ID = /^[a-z0-9][a-z0-9-]{1,40}$/, STAND = /^[a-f0-9]{32}$/;
const basis = v => `/pakete/${v.produkt}/${v.stand}/`;
const fehlt = () => fail(404, 'Dieses Produkt gibt es nicht.', { code: 'produkt_fehlt', hinweis: 'Bitte zur Produktauswahl zurückkehren.' });

/* ---------- 1. Lesen ---------- */
/** Preise bleiben auf dem Server: im Konfigurator heißt es immer „Auf Anfrage“ */
const ohnePreise = d => ({ ...d, positions: d.positions.map(p => ({ ...p, price: null, rows: (p.rows || []).map(r => ({ ...r, price: null })) })) });
/** Produktauswahl: alles, was Kunden sehen */
export const katalog = () => merken('katalog', async () => (await q.alle(`SELECT p.adresse, v.* FROM produkte p JOIN versionen v ON v.produkt = p.id AND v.version = p.live_version WHERE p.sichtbar ORDER BY p.reihenfolge, p.name`))
  .map(v => { const d = v.produktdaten; return { id: v.produkt, adresse: v.adresse, name: d.name, kategorie: d.category || '', zeile: d.tagline || '', bilder: (d.startseite || []).map(s => ({ bild: basis(v) + s.bild, text: s.text || '', werte: s.werte || {} })) }; }));
/** Produktdaten für den Konfigurator @param {string} adresse Adresse oder Kennung @param {boolean} [entwurf] neueste statt veröffentlichte Version */
export async function produktFuer(adresse, entwurf = false) {
  const laden = async () => {
    const v = await q.eine(`SELECT p.adresse, v.* FROM produkte p JOIN versionen v ON v.produkt = p.id AND v.version = ${entwurf ? '(SELECT max(version) FROM versionen WHERE produkt = p.id)' : 'p.live_version AND p.sichtbar'} WHERE p.adresse = $1 OR p.id = $1 ORDER BY p.adresse = $1 DESC LIMIT 1`, String(adresse).toLowerCase());
    return v ? { ...ohnePreise(v.produktdaten), id: v.produkt, adresse: v.adresse, basis: basis(v), version: v.version } : fehlt();
  };
  return entwurf ? laden() : merken('produkt:' + adresse, laden);
}
/** Datei eines Pakets für die Auslieferung (oder null) */
export function paketDatei(id, stand, pfad) { if (!ID.test(id) || !STAND.test(stand) || !pfadOk(pfad)) return null; const f = path.join(PAKETE(), id, stand, pfad); return fs.existsSync(f) ? f : null; }

/* ---------- 2. Eingang ---------- */
const eingangOrdner = e => (/^[a-f0-9]{24}$/.test(e) && fs.existsSync(path.join(EINGANG(), e)) ? path.join(EINGANG(), e) : fail(404, 'Dieser Upload ist abgelaufen.', { code: 'eingang_fehlt', hinweis: 'Bitte den Ordner noch einmal hochladen.' }));
export function eingangNeu() {
  fs.mkdirSync(EINGANG(), { recursive: true });
  for (const e of fs.readdirSync(EINGANG())) { const p = path.join(EINGANG(), e); if (Date.now() - fs.statSync(p).mtimeMs > 24 * 3600e3) fs.rmSync(p, { recursive: true, force: true }); }
  const id = crypto.randomBytes(12).toString('hex'); fs.mkdirSync(path.join(EINGANG(), id)); return id;
}
export function eingangDatei(e, pfad, inhalt) {
  const o = eingangOrdner(e);
  if (!pfadOk(pfad)) fail(400, `„${String(pfad).slice(0, 80)}“ kann nicht übernommen werden.`, { code: 'datei_ungueltig', hinweis: `Erlaubt sind ${Object.keys(ARTEN).join(', ')}; Namen ohne Leerzeichen und Umlaute.` });
  const f = path.join(o, pfad); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, inhalt);
}
/** Ordner → Map(Pfad → Inhalt) @returns {Map<string, Buffer>} */
export function ordnerLesen(o) {
  const m = new Map(); let summe = 0;
  const gehen = (d, r) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = path.join(d, e.name), rel = r ? `${r}/${e.name}` : e.name; if (e.isDirectory()) gehen(p, rel); else if (e.isFile()) { summe += fs.statSync(p).size; if (summe > MAX.paket) fail(413, 'Das Paket ist größer als 400 MB.', { code: 'paket_gross' }); m.set(rel, fs.readFileSync(p)); } } };
  gehen(o, ''); return m;
}
const neueste = id => q.eine('SELECT v.* FROM versionen v WHERE v.produkt = $1 ORDER BY version DESC LIMIT 1', id);
/** Paket zusammenstellen: Hochgeladenes, auf Wunsch ergänzt um unveränderte Dateien der letzten Version */
async function zusammenstellen(dateien, ergaenzen) {
  let id = ''; const uebernommen = [];
  if (ergaenzen) {
    try { id = JSON.parse(dateien.get('produkt.json')?.toString('utf8') || '{}').id || ''; } catch { /* meldet die Prüfung */ }
    const alt = ID.test(id) ? await neueste(id) : null;
    if (alt) for (const [p, b] of ordnerLesen(path.join(PAKETE(), id, alt.stand))) if (!dateien.has(p)) { dateien.set(p, b); uebernommen.push(p); }
  }
  return { dateien, uebernommen };
}
/** Schreibfehler im Code finden, bevor Kunden sie sehen (Node prüft nur, es führt nichts aus) */
async function syntax(dateien) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paket-')), aus = [];
  try {
    for (const [p, b] of dateien) if (endung(p) === '.js') {
      const f = path.join(tmp, 'm.mjs'); fs.writeFileSync(f, b);
      try { await promisify(execFile)(process.execPath, ['--check', f], { timeout: 20000, env: {} }); }
      catch (e) { const z = String(e.stderr || ''), zeile = /m\.mjs:(\d+)/.exec(z); aus.push({ art: 'fehler', datei: p, text: `Schreibfehler${zeile ? ` in Zeile ${zeile[1]}` : ''}: ${(/(\w*Error: .*)/.exec(z) || [0, 'nicht lesbar'])[1]}` }); }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return aus;
}
/** @param {Map<string, Buffer>} roh @param {boolean} ergaenzen */
export async function pruefen(roh, ergaenzen = true) {
  const { dateien, uebernommen } = await zusammenstellen(roh, ergaenzen), r = paketPruefen(dateien), d = r.produkt;
  r.befunde.push(...await syntax(dateien));
  let vorhanden = null;
  if (d && ID.test(d.id || '')) {
    vorhanden = await q.eine('SELECT id, name, live_version, (SELECT max(version) FROM versionen WHERE produkt = p.id) AS version FROM produkte p WHERE id = $1', d.id);
    const belegt = await q.eine('SELECT name FROM produkte WHERE (adresse = $1 OR id = $1) AND id <> $2', String(d.adresse || ''), d.id);
    if (belegt) r.befunde.push({ art: 'fehler', datei: 'produkt.json', text: `Die Adresse „${d.adresse}“ gehört schon zu „${belegt.name}“.` });
  }
  r.befunde.sort((a, b) => Number(a.art !== 'fehler') - Number(b.art !== 'fehler'));
  return { ok: !r.befunde.some(b => b.art === 'fehler'), befunde: r.befunde.slice(0, 80), modelle: r.modelle.map(m => ({ ...m, teile: m.teile.slice(0, 200) })), uebernommen, vorhanden,
    produkt: d ? { id: d.id, adresse: d.adresse, name: d.name, merkmale: (d.characteristics || []).map(c => ({ name: c.name, werte: (c.values || []).length })) } : null, dateien, daten: d };
}
export const eingangPruefen = async (e, ergaenzen) => { const { dateien, daten, ...r } = await pruefen(ordnerLesen(eingangOrdner(e)), ergaenzen); return { ...r, anzahl: dateien.size }; };
/** Geprüftes Paket als neue Version ablegen @param {Map<string, Buffer>} roh @param {{ wer: string, notiz?: string, live?: boolean, ergaenzen?: boolean }} o */
export async function uebernehmen(roh, { wer, notiz = '', live = false, ergaenzen = true }) {
  const r = await pruefen(roh, ergaenzen), d = r.daten;
  if (!r.ok) fail(422, 'Das Paket hat noch Fehler und wurde nicht übernommen.', { code: 'paket_fehler', hinweis: 'Bitte die Befunde beheben und erneut hochladen.', details: r.befunde });
  const h = crypto.createHash('sha256'), pfade = [...r.dateien.keys()].sort();
  for (const p of pfade) h.update(p + '\0' + r.dateien.get(p).length + '\0').update(r.dateien.get(p));
  const stand = h.digest('hex').slice(0, 32), ziel = path.join(PAKETE(), d.id, stand);
  if (!fs.existsSync(ziel)) {
    // erst vollständig danebenschreiben, dann umbenennen: ein abgebrochener Upload hinterlässt nie ein halbes Paket
    const halb = `${ziel}.${crypto.randomBytes(4).toString('hex')}`;
    for (const p of pfade) { const f = path.join(halb, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, r.dateien.get(p)); }
    try { fs.renameSync(halb, ziel); } catch (e) { fs.rmSync(halb, { recursive: true, force: true }); if (!fs.existsSync(ziel)) throw e; }
  }
  const version = await tx(async () => {
    await q.tun('INSERT INTO produkte(id, adresse, name) VALUES($1, $2, $3) ON CONFLICT (id) DO NOTHING', d.id, d.adresse, d.name);
    await q.eine('SELECT 1 FROM produkte WHERE id = $1 FOR UPDATE', d.id);
    const alt = await neueste(d.id);
    if (alt && alt.stand === stand) return alt.version;   // derselbe Inhalt noch einmal: keine neue Version
    const n = (alt ? alt.version : 0) + 1;
    await q.tun('INSERT INTO versionen(produkt, version, stand, produktdaten, dateien, notiz, von) VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7)', d.id, n, stand, JSON.stringify(d), JSON.stringify(pfade.map(p => ({ pfad: p, groesse: r.dateien.get(p).length }))), String(notiz).slice(0, 300), wer);
    await protokoll(wer, 'Version hochgeladen', `${d.id} · ${n}`);
    return n;
  });
  if (live) await veroeffentlichen(d.id, version, wer);
  return { id: d.id, adresse: d.adresse, name: d.name, version, live };
}
export async function eingangUebernehmen(e, o) { const ordner = eingangOrdner(e), r = await uebernehmen(ordnerLesen(ordner), o); fs.rmSync(ordner, { recursive: true, force: true }); return r; }

/* ---------- 3. Verwalten ---------- */
export async function liste() {
  const [ps, vs] = await Promise.all([q.alle('SELECT * FROM produkte ORDER BY reihenfolge, name'), q.alle('SELECT produkt, version, stand, notiz, von, angelegt, dateien, produktdaten->\'startseite\' AS startseite, produktdaten->>\'category\' AS kategorie FROM versionen ORDER BY version DESC')]);
  return ps.map(p => { const v = vs.filter(x => x.produkt === p.id), n = v[0]; return { id: p.id, adresse: p.adresse, name: p.name, sichtbar: p.sichtbar, live: p.live_version, neueste: n?.version, reihenfolge: p.reihenfolge, kategorie: n?.kategorie || '',
    bild: n?.startseite?.[0]?.bild ? basis(n) + n.startseite[0].bild : '', versionen: v.map(x => ({ version: x.version, notiz: x.notiz, von: x.von, am: x.angelegt, dateien: x.dateien.length, mb: Math.round(x.dateien.reduce((a, f) => a + f.groesse, 0) / 104857.6) / 10 })) }; });
}
export async function veroeffentlichen(id, version, wer) {
  const v = await q.eine('SELECT produktdaten FROM versionen WHERE produkt = $1 AND version = $2', id, Number(version) || 0); if (!v) fehlt();
  const belegt = await q.eine('SELECT name FROM produkte WHERE (adresse = $1 OR id = $1) AND id <> $2', v.produktdaten.adresse, id);
  if (belegt) fail(409, `Die Adresse „${v.produktdaten.adresse}“ gehört schon zu „${belegt.name}“.`, { code: 'adresse_belegt' });
  await q.tun('UPDATE produkte SET live_version = $2, sichtbar = true, name = $3, adresse = $4 WHERE id = $1', id, Number(version), v.produktdaten.name, v.produktdaten.adresse);
  await protokoll(wer, 'Version veröffentlicht', `${id} · ${version}`); leeren();
}
export async function sichtbarkeit(id, an, wer) {
  const p = await q.eine('SELECT live_version FROM produkte WHERE id = $1', id); if (!p) fehlt();
  if (an && !p.live_version) fail(409, 'Es ist noch keine Version veröffentlicht.', { code: 'nicht_veroeffentlicht', hinweis: 'Bitte zuerst eine Version veröffentlichen.' });
  await q.tun('UPDATE produkte SET sichtbar = $2 WHERE id = $1', id, !!an); await protokoll(wer, an ? 'Produkt eingeblendet' : 'Produkt ausgeblendet', id); leeren();
}
export async function reihenfolge(ids, wer) { await tx(async () => { for (const [i, id] of ids.entries()) await q.tun('UPDATE produkte SET reihenfolge = $2 WHERE id = $1', String(id), (i + 1) * 10); }); await protokoll(wer, 'Reihenfolge geändert'); leeren(); }
/** Produkt samt Versionen und Codes entfernen; Anfragen behalten ihre eigene Kopie. Die Dateien wandern nach DATEN/papierkorb */
export async function loeschen(id, wer) {
  if (!(await q.eine('SELECT 1 FROM produkte WHERE id = $1', id))) fehlt();
  await tx(async () => { for (const t of ['nummern', 'versionen']) await q.tun(`DELETE FROM ${t} WHERE produkt = $1`, id); await q.tun('DELETE FROM produkte WHERE id = $1', id); });
  const von = path.join(PAKETE(), id); if (fs.existsSync(von)) { const korb = path.join(E.daten, 'papierkorb'); fs.mkdirSync(korb, { recursive: true }); fs.renameSync(von, path.join(korb, `${id}-${Date.now()}`)); }
  await protokoll(wer, 'Produkt gelöscht', id); leeren();
}
export async function dateienVon(id, version) {
  const v = version ? await q.eine('SELECT * FROM versionen WHERE produkt = $1 AND version = $2', id, Number(version) || 0) : await neueste(id); if (!v) fehlt();
  return { version: v.version, stand: v.stand, basis: basis(v), dateien: v.dateien, inhalte: () => ordnerLesen(path.join(PAKETE(), id, v.stand)) };
}
/** Eine Textdatei im Browser geändert → neue Version */
export async function dateiAendern(id, pfad, text, o) {
  if (ARTEN[endung(pfad)] !== 'text' || !pfadOk(pfad)) fail(400, 'Nur Textdateien lassen sich hier bearbeiten.', { code: 'datei_ungueltig' });
  const m = (await dateienVon(id)).inhalte(); m.set(pfad, Buffer.from(text, 'utf8'));
  let neu = ''; try { neu = JSON.parse(m.get('produkt.json').toString('utf8')).id; } catch { /* meldet die Prüfung */ }
  if (neu && neu !== id) fail(400, 'Die Kennung („id“) eines Produkts lässt sich nicht ändern.', { code: 'id_fest', hinweis: 'Für ein neues Produkt bitte einen eigenen Ordner hochladen.' });
  return uebernehmen(m, { ...o, ergaenzen: false });
}
export async function alsZip(id, version) { const v = await dateienVon(id, version); return { name: `${id}-v${v.version}.zip`, zip: writeZip(Object.fromEntries([...v.inhalte()].map(([p, b]) => [`${id}/${p}`, b]))) }; }

/* ---------- 4. Erstbefüllung ---------- */
export async function erstbefuellen(ordner = path.join(ROOT, 'produkte')) {
  const schon = new Set((await q.eine("SELECT wert FROM werte WHERE name = 'erstbefuellt'"))?.wert || []);
  for (const n of fs.existsSync(ordner) ? fs.readdirSync(ordner).sort() : []) {
    if (schon.has(n) || !fs.existsSync(path.join(ordner, n, 'produkt.json'))) continue;
    if (!(await q.eine('SELECT 1 FROM produkte WHERE id = $1', n))) { const r = await uebernehmen(ordnerLesen(path.join(ordner, n)), { wer: 'Erstbefüllung', notiz: 'Mitgeliefert', live: true }); console.log(`Produkt angelegt: ${r.name} → /${r.adresse}`); }
    schon.add(n); await q.tun("INSERT INTO werte(name, wert) VALUES('erstbefuellt', $1::jsonb) ON CONFLICT (name) DO UPDATE SET wert = EXCLUDED.wert", JSON.stringify([...schon]));
  }
}

/* ---------- 5. SCHÄFER-Codes ---------- */
/** @param {any} def @param {any} ev Ergebnis von evaluate() @returns {Promise<string>} */
export async function nummerFuer(def, ev) {
  const n = ev.numbers, da = await q.eine('SELECT nummer FROM nummern WHERE produkt = $1 AND kanonisch = $2', def.id, n.canonical); if (da) return da.nummer;
  let nummer = n.endNumber; const vorn = n.configuredNumber.split('-')[0];
  for (let bytes = 10; bytes <= 30; bytes += 5) {
    await q.tun('INSERT INTO nummern(nummer, produkt, kanonisch, typ, werte) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING', nummer, def.id, n.canonical, n.typeKey || '', JSON.stringify(ev.values));
    const r = await q.eine('SELECT nummer FROM nummern WHERE produkt = $1 AND kanonisch = $2', def.id, n.canonical); if (r) return r.nummer;
    nummer = extendedNumber(vorn, n.canonical, bytes);
  }
  return fail(409, 'Für diese Auswahl konnte kein Code vergeben werden.', { code: 'nummer_kollision' });
}
/** Vollständige Produktdaten (mit Preisen) der veröffentlichten Version – nur für den Server */
export const datenFuerAnfrage = async id => (await q.eine('SELECT v.produktdaten FROM produkte p JOIN versionen v ON v.produkt = p.id AND v.version = p.live_version WHERE p.id = $1 AND p.sichtbar', String(id || '')))?.produktdaten || null;
export async function nummerSuchen(nr) {
  const s = String(nr).toUpperCase().trim(); if (!/^[A-Z0-9][A-Z0-9-]{3,79}$/.test(s)) return null;
  const r = await q.eine('SELECT n.*, p.adresse FROM nummern n JOIN produkte p ON p.id = n.produkt WHERE n.nummer = $1 OR n.nummer = $2', s, s.replace(/O/g, '0').replace(/[IL]/g, '1'));
  return r && { nummer: r.nummer, produkt: r.produkt, adresse: r.adresse, werte: r.werte, typ: r.typ };
}
