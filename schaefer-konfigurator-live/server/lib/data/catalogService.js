// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Katalog: Produkte, Versionen, Projektion, Endproduktnummern
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen: Produktzeile, veröffentlichte Definition, Entwurf, Katalog für Kunden/Mitarbeiter
     2. Anlegen aus Vorlage (Spind-Baukasten, eigenes GLB, Bilder, leer)
     3. Entwurf speichern – mit Konfliktschutz (Revision); die Anordnung (shared/anordnung.js) wird dabei bereinigt
     4. Prüfen und veröffentlichen (Versionen unveränderlich); Status, Titelbild (Migration 0010), verwerfen, zurückholen
     5. Katalog-Projektion (components, Merkmale, Regeln, Artikeltabellen) über catalog_sync_projection()
     6. Erstbefüllung aus data/seed/products/*.json (fehlende Produkte, nie überschreiben); einmalige Umstellung
        bestehender Produkte nur, wenn die Startdatei sie ausdrücklich verlangt („_umstellung“, seedUmstellen())
     7. Endproduktnummern registrieren und nachschlagen
     8. Abfragen für Mitarbeiter: Materialstamm, Regeln, Datenqualität
     9. Bereiche (Migration 0009): betrieb = Betriebseinrichtung, rack = IT-Racks. Rack-Produkte haben eine
        eigene Definition (engine: 'rack', Prüfung und Berechnung in server/lib/rack-engine.js).

   Prinzip: Gepflegt wird die Produktdefinition (Produkt-Assistent). Jede Veröffentlichung
   erzeugt eine neue, unveränderliche Version und baut in derselben Transaktion die abfragbare
   Katalog-Projektion neu auf. Angebote behalten „ihre“ Version.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { q, tx } from '../db.js';
import { HttpError } from '../http.js';
import { ROOT } from '../config.js';
import { PRODUCT_STATUS } from './codes.js';
import { audit } from './system.js';
import { checkProduct, blocking } from '../../../shared/product-check.js';
import { produktBild } from '../../../shared/produktfotos.js';
import { combinationCount, extendedNumber } from '../../../shared/engine.js';
import { checkRackDefinition, rackDefinitions } from '../rack-engine.js';
import { anordnungBereinigen } from '../../../shared/anordnung.js';

/** @typedef {import('./database.types.js').Row<'products'>} ProductRow */
/** @typedef {import('./domain.types.js').ProductDefinition} ProductDefinition */
/** @typedef {{ name: string, email: string }} Editor */

/* ---------------------------------------------------------------------
   9. Bereiche – vor allem anderen, weil Lesen, Anlegen und Prüfen davon abhängen
   --------------------------------------------------------------------- */
/** @typedef {import('./database.types.js').ProductArea} ProductArea */
/** @param {unknown} a @returns {ProductArea} */
export const normArea = a => (a === 'rack' ? 'rack' : 'betrieb');
/** Bereich einer Produktdefinition @param {Partial<ProductDefinition> | null | undefined} def @returns {ProductArea} */
export const areaOf = def => (def && (/** @type {any} */ (def).engine === 'rack' || def.family === 'rack') ? 'rack' : 'betrieb');
const RACK_AREA = { darstellung: 'Darstellung', grunddaten: 'Grunddaten', ausfuehrungen: 'Ausführungen', vorlagen: 'Vorlagen', preise: 'Artikel & Preise' };
/** Prüfung je Bereich: Rack-Produkte mit der Rack-Engine, alle anderen mit shared/product-check.js @param {ProductDefinition} def */
export function checkDefinition(def) {
  if (areaOf(def) !== 'rack') return checkProduct(def);
  return checkRackDefinition(/** @type {any} */ (def)).map(i => ({ level: i.level, area: RACK_AREA[/** @type {keyof typeof RACK_AREA} */ (i.step || 'grunddaten')] || 'Grunddaten', ref: i.step || '', message: i.message, hint: /** @type {any} */ (i).hint || '' }));
}

/* ---------------------------------------------------------------------
   1. Lesen
   --------------------------------------------------------------------- */
/** @param {unknown} id @returns {Promise<ProductRow | null>} */
export const productRow = id => q.one('SELECT * FROM products WHERE id = $1', String(id || ''));
/** @param {ProductRow | null} p */
export const isLive = p => !!(p && p.status === 'LIVE' && p.published_version);

/** @param {string} id @param {number | null} [version] @returns {Promise<ProductDefinition | null>} */
export async function publishedDefinition(id, version) {
  const v = version || (await productRow(id))?.published_version;
  if (!v) return null;
  const r = await q.one('SELECT definition, version, published_at FROM product_versions WHERE product_id = $1 AND version = $2', id, v);
  if (!r) return null;
  return { ...r.definition, _version: r.version, _publishedAt: r.published_at };
}
/** @param {string} id @returns {Promise<ProductDefinition | null>} */
export async function draftDefinition(id) {
  const p = await productRow(id); if (!p) return null;
  if (p.draft) return { ...p.draft, _draft: true, _version: p.published_version || 0 };
  return publishedDefinition(id);
}
/** Kurzinfo für Listen (Katalog, Produktverwaltung) @param {ProductRow} p @param {ProductDefinition | null} [def] */
export function productListItem(p, def) {
  const d = def || p.draft || /** @type {Partial<ProductDefinition>} */ ({});
  return {
    id: p.id, name: d.name || p.name, area: normArea(p.area), herkunft: p.data_origin === 'echt' ? 'echt' : 'generiert', status: PRODUCT_STATUS.api(p.status), live: isLive(p), sort: p.sort_order, publishedVersion: p.published_version,
    hasDraft: !!p.draft, revision: p.draft_revision, draftUpdatedAt: p.draft_updated_at, draftUpdatedBy: p.draft_updated_by,
    // Bild der Übersicht: gewähltes Produktbild → bewusst gewähltes Titelbild → Produktbilder → echtes Foto → automatisches 3D-Titelbild (shared/produktfotos.js)
    ...(() => {
      const cover = p.cover_image ? { url: p.cover_image, auto: !!(p.cover_meta || {}).auto, v: Number((p.cover_meta || {}).v) || 1 } : null;
      const bild = produktBild({ produktbild: (/** @type {any} */ (d).anordnung || {}).produktbild || null, cover, images: d.images || [], rackModel: areaOf(d) === 'rack' ? ((/** @type {any} */ (d).rack || {}).model || '') : '' });
      return { image: bild.url, imageArt: bild.art, cover };
    })(),
    tagline: d.tagline || '', category: d.category || '',
    modelType: d.model ? d.model.type : 'none', characteristics: (d.characteristics || []).length,
    // Racks: bestellbare Artikel (ANTEROS-Artikelliste, sonst Preistabelle) und Ausführungen (erlaubte Maßkombinationen)
    articles: areaOf(d) === 'rack' ? (((/** @type {any} */ (d).rack || {}).articles || []).length || Object.keys((/** @type {any} */ (d).rack || {}).prices || {}).length) : (d.positions || []).reduce((s, x) => s + (x.rows || []).length, 0),
    ausfuehrungen: areaOf(d) === 'rack' ? ((((/** @type {any} */ (d).rack || {}).allowed || {}).combos || []).length) : combinationCount(/** @type {ProductDefinition} */ (d)),
    rackModel: areaOf(d) === 'rack' ? ((/** @type {any} */ (d).rack || {}).model || '') : '',
    presetCount: areaOf(d) === 'rack' ? (((/** @type {any} */ (d).rack || {}).presets || []).length) : (d.presets || []).length,
  };
}
/** Katalog eines Bereichs: Kunden sehen nur Veröffentlichtes, Mitarbeiter zusätzlich Entwürfe (gekennzeichnet)
    datenquelle: nur Produkte dieser Herkunft (Schalter in der Kundensicht, Migration 0016); ohne Angabe alle
    @param {{ kind: string } | null} user @param {ProductArea} [area] @param {{ withDefinition?: boolean, datenquelle?: 'echt' | 'generiert' }} [opts] Rack-Konfigurator braucht die Definitionen */
export async function catalog(user, area = 'betrieb', { withDefinition = false, datenquelle } = {}) {
  const staff = !!user && user.kind === 'staff';
  const rows = await q.all("SELECT * FROM products WHERE status <> 'ARCHIVED' AND area = $1 ORDER BY sort_order, name", normArea(area));
  const items = [];
  for (const p of rows) {
    if (!isLive(p) && !staff) continue;
    if (datenquelle && (p.data_origin === 'echt' ? 'echt' : 'generiert') !== datenquelle) continue;
    const def = isLive(p) ? await publishedDefinition(p.id) : await draftDefinition(p.id);
    if (!def) continue;
    items.push({ ...productListItem(p, def), description: def.description || '', facts: def.facts || [], images: def.images || [], combinations: combinationCount(def), brand: def.brand || '',
      presets: (def.presets || []).map(x => ({ id: x.id, name: x.name, description: x.description || '' })), priceFrom: priceFrom(def),
      ...(withDefinition ? { definition: def, preview: !!def._draft } : {}) });
  }
  return items;
}
/** @param {ProductDefinition} def */
function priceFrom(def) {
  if (areaOf(def) === 'rack') return null;   // Rack: Preis hängt von Maßen und Ausstattung ab, der Konfigurator rechnet selbst
  /** @type {number | null} */ let min = null;
  for (const pos of def.positions || []) if (pos.role === 'main') for (const r of pos.rows && pos.rows.length ? pos.rows : [pos]) {
    if (typeof r.price === 'number' && r.price > 0 && (min === null || r.price < min)) min = r.price;
  }
  return min;
}
/* Prüfergebnis je Produktstand merken: die vollständige Produktprüfung ist teuer (bei großen Artikeltabellen mehrere
   hundert Millisekunden je Liste) und ändert sich nur mit dem Stand des Produkts. Schlüssel: Produkt, Entwurfsstand,
   veröffentlichte Version, Zeitpunkt der letzten Änderung – jede Änderung rechnet automatisch neu. */
/** @type {Map<string, { fehler: number, warnungen: number }>} */
const pruefSpeicher = new Map();
/** @param {any} p @param {ProductDefinition | null} def */
function offenePunkte(p, def) {
  const key = `${p.id}|${p.draft_revision ?? ''}|${p.published_version ?? ''}|${p.draft_updated_at ? new Date(p.draft_updated_at).getTime() : ''}|${p.draft ? 'e' : 'v'}`;
  const hit = pruefSpeicher.get(key); if (hit) return hit;
  let issues = { fehler: 0, warnungen: 0 };
  try { const all = def ? checkDefinition(def) : []; issues = { fehler: all.filter(i => i.level === 'fehler').length, warnungen: all.filter(i => i.level === 'warnung').length }; } catch { /* Prüfung ist ein Zusatz */ }
  if (pruefSpeicher.size > 500) pruefSpeicher.clear();
  pruefSpeicher.set(key, issues);
  return issues;
}
/** Produktliste im Mitarbeiterbereich eines Bereichs (mit Anzahl Vorgänge)
    @param {ProductArea} [area] @param {{ pruefen?: boolean }} [opts] pruefen: false = ohne offene Punkte (nur Zählen, z. B. Übersicht) */
export async function listForStaff(area = 'betrieb', { pruefen = true } = {}) {
  const rows = await q.all("SELECT p.*, v.definition AS published_definition, (SELECT count(*)::int FROM quotes c WHERE c.product_id = p.id) AS n FROM products p LEFT JOIN product_versions v ON v.product_id = p.id AND v.version = p.published_version WHERE p.area = $1 ORDER BY p.status = 'ARCHIVED', p.sort_order, p.name", normArea(area));
  return rows.map(p => {
    const def = p.draft || p.published_definition;
    // Offene Punkte je Produkt (gleiche Prüfung wie im Assistenten) – für Filter „Mit Fehlern“ und Hinweis in der Liste
    return { ...productListItem(p, def), konfigurationen: p.n, offen: pruefen ? offenePunkte(p, def) : null };
  });
}
/** @param {string} id */
export const versions = id => q.all('SELECT version, published_at AS "publishedAt", published_by AS "publishedBy", note FROM product_versions WHERE product_id = $1 ORDER BY version DESC', id);

/* ---------------------------------------------------------------------
   2. Anlegen
   --------------------------------------------------------------------- */
/** @param {unknown} s */
export const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'produkt';

/** @param {{ name?: string, vorlage?: string, kopieVon?: string }} p @param {Editor} actor */
export async function createProduct({ name, vorlage = 'spind', kopieVon }, actor) {
  name = String(name || '').trim().slice(0, 120);
  if (!name) throw new HttpError(400, 'Bitte einen Produktnamen eingeben.', { hinweis: 'Zum Beispiel „Kleiderspind Serie 3“. Der Name kann später geändert werden.', code: 'name_fehlt' });
  /** @type {ProductDefinition} */ let def;
  if (kopieVon) {
    const source = await draftDefinition(kopieVon);
    if (!source) throw new HttpError(404, 'Das Produkt, das kopiert werden soll, gibt es nicht mehr.', { code: 'vorlage_fehlt' });
    def = JSON.parse(JSON.stringify(source)); delete def._draft; delete def._version; delete def._publishedAt;
  } else if (String(vorlage).startsWith('rack:')) {
    // Rack-Produkt auf Basis eines Katalog-Grundmodells: Ausführungen, Vorlagen und Preise werden übernommen und angepasst
    const base = rackDefinitions().find(d => /** @type {any} */ (d).rack.model === String(vorlage).slice(5));
    if (!base) throw new HttpError(400, 'Dieses Grundmodell gibt es nicht.', { hinweis: 'Bitte eines der angebotenen Grundmodelle wählen.', code: 'vorlage_fehlt' });
    def = base;
  } else def = blankDefinition(vorlage);
  def.name = name;
  let id = slug(name), k = 2;
  while (await productRow(id)) id = `${slug(name)}-${k++}`;
  def.id = id;
  if (areaOf(def) === 'rack') {
    // Vorlagen-Kennungen sind je Produkt eindeutig (Vorlagen erscheinen im Konfigurator produktweise)
    const r = /** @type {any} */ (def).rack; r.presets = (r.presets || []).map((/** @type {any} */ x) => ({ ...x, id: `${id.replace(/[^a-z0-9]/g, '').slice(0, 12)}_${x.id}`.slice(0, 40) }));
  }
  def.numbering = { ...(def.numbering || {}), prefix: id.replace(/-/g, '').slice(0, 5).toUpperCase() };
  await q.run("INSERT INTO products(id, name, status, sort_order, draft, draft_revision, draft_updated_at, draft_updated_by, created_by, area) VALUES($1,$2,'DRAFT',500,$3,1,now(),$4,$4,$5)", id, name, JSON.stringify(def), actor.name, areaOf(def));
  await audit(actor.email, 'produkt-angelegt', id, { vorlage, kopieVon: kopieVon || null });
  return id;
}

/** Startpunkte. „spind“ ist sofort vollständig (eine Zeile je Kombination wird im Assistenten erzeugt). @param {string} vorlage @returns {ProductDefinition} */
export function blankDefinition(vorlage) {
  /** @type {ProductDefinition} */
  const base = {
    schema: 1, id: 'neu', name: 'Neues Produkt', family: 'betrieb', category: vorlage === 'spind' ? 'Spinde & Garderobe' : '', brand: 'SCHÄFER Betriebseinrichtungen', tagline: '', description: '',
    images: [], facts: [], sources: [],
    groups: [{ id: 'masse', name: 'Abteile & Maße' }, { id: 'ausstattung', name: 'Ausstattung' }, { id: 'farbe', name: 'Farben' }],
    characteristics: [], rules: [],
    positions: [{ id: 'grundartikel', role: 'main', name: 'Grundartikel', group: 'Grundartikel', qty: 1, keys: [], rows: [], restrict: true }],
    pricing: { currency: 'EUR', vat: 0.19, source: '' }, numbering: { prefix: 'NEU' }, presets: [], model: { type: 'none' },
  };
  if (vorlage === 'spind') {
    base.model = { type: 'builder', builder: 'locker', params: { compartments: '{abteile}', compWidth: '{abteilbreite}', tiers: '1', height: 1700, depth: 500, base: '{unterbau}', doorStyle: 'schlitze', lock: '{verschluss.lock}', bodyColor: '{korpus}', doorColor: '{tuer}', baseColor: '9005', nameplate: true } };
    base.characteristics = [
      { id: 'abteile', name: 'Anzahl Abteile', group: 'masse', type: 'choice', display: 'buttons', default: '2', values: [{ id: '2', name: '2 Abteile', code: '2' }, { id: '3', name: '3 Abteile', code: '3' }] },
      { id: 'abteilbreite', name: 'Abteilbreite', group: 'masse', type: 'choice', display: 'buttons', default: '300', values: [{ id: '300', name: '300 mm', code: '30' }, { id: '400', name: '400 mm', code: '40' }] },
      { id: 'unterbau', name: 'Unterbau', group: 'ausstattung', type: 'choice', display: 'cards', default: 'sockel', values: [{ id: 'sockel', name: 'Sockel (H 100 mm)', code: 'S' }, { id: 'sitzbank', name: 'Sitzbank', code: 'B' }] },
      { id: 'verschluss', name: 'Verschluss', group: 'ausstattung', type: 'choice', display: 'cards', default: 'zylinder', values: [{ id: 'zylinder', name: 'Zylinderschloss', code: 'Z', lock: 'zylinder' }, { id: 'drehriegel', name: 'Drehriegel für Vorhängeschloss', code: 'D', lock: 'drehriegel' }] },
      { id: 'korpus', name: 'Farbe Korpus', group: 'farbe', type: 'choice', display: 'swatches', default: '7035', values: [{ id: '7035', name: 'Lichtgrau RAL 7035', code: '7035' }] },
      { id: 'tuer', name: 'Farbe Türen', group: 'farbe', type: 'choice', display: 'swatches', default: '7035', values: [{ id: '7035', name: 'Lichtgrau RAL 7035', code: '7035' }, { id: '5010', name: 'Enzianblau RAL 5010', code: '5010' }] },
    ];
    base.positions[0].keys = ['abteile', 'abteilbreite', 'unterbau', 'verschluss', 'korpus', 'tuer'];
  } else if (vorlage === 'glb') {
    base.model = { type: 'glb', url: '', urlUltra: '', assetId: '', scale: 1, rotateY: 0, nodes: [], materials: [], movements: [], animations: [] };
  } else if (vorlage === 'bilder') {
    base.model = { type: 'images', images: [] };
  }
  return base;
}

/* ---------------------------------------------------------------------
   3. Entwurf speichern
   --------------------------------------------------------------------- */
const MAX_DEF_BYTES = 4 * 1024 * 1024;
/** @param {string} id @param {ProductDefinition} def @param {Editor} actor @param {number | undefined} expectedRevision */
export async function saveDraft(id, def, actor, expectedRevision) {
  if (!def || typeof def !== 'object' || Array.isArray(def)) throw new HttpError(400, 'Es wurden keine Produktdaten übermittelt.', { code: 'daten_fehlen' });
  // Anordnung (im Konfigurator bearbeitet): nur bekannte Felder, begrenzte Texte, Bilder nur von eigenen Adressen
  const anordnung = anordnungBereinigen(/** @type {any} */ (def).anordnung) || undefined;
  const json = JSON.stringify({ ...def, id, anordnung, _draft: undefined, _version: undefined, _publishedAt: undefined });
  if (json.length > MAX_DEF_BYTES) throw new HttpError(413, 'Die Produktdaten sind zu umfangreich (über 4 MB).', { hinweis: 'Meist liegt das an sehr großen Artikeltabellen. Bitte nicht lieferbare Kombinationen löschen oder Merkmale zusammenfassen.', code: 'zu_gross' });
  return tx(async () => {
    const p = await lockProduct(id);
    assertRevision(p, expectedRevision);
    const parsed = JSON.parse(json);
    const n = await q.one('UPDATE products SET draft = $1, name = $2, draft_revision = draft_revision + 1, draft_updated_at = now(), draft_updated_by = $3 WHERE id = $4 RETURNING draft_revision, draft_updated_at',
      json, String(parsed.name || p.name).slice(0, 120), actor.name, id);
    return { revision: n.draft_revision, savedAt: n.draft_updated_at };
  });
}
/** @param {string} id @returns {Promise<ProductRow>} */
async function lockProduct(id) {
  const p = await q.one('SELECT * FROM products WHERE id = $1 FOR UPDATE', id);
  if (!p) throw new HttpError(404, 'Dieses Produkt gibt es nicht mehr.', { code: 'produkt_fehlt' });
  return p;
}
/** Konfliktschutz: Hat jemand anderes inzwischen gespeichert, wird nicht still überschrieben @param {ProductRow} p @param {unknown} expected */
export function assertRevision(p, expected) {
  if (expected === undefined || expected === null) return;
  if (Number(expected) !== Number(p.draft_revision)) {
    throw new HttpError(409, `${p.draft_updated_by || 'Jemand'} hat dieses Produkt inzwischen geändert.`, {
      hinweis: 'Ihre letzte Änderung wurde NICHT gespeichert. Bitte die Seite neu laden (der neue Stand erscheint) und die Änderung erneut eintragen.',
      code: 'veraltet', details: { revision: p.draft_revision, von: p.draft_updated_by, am: p.draft_updated_at },
    });
  }
}

/* ---------------------------------------------------------------------
   4. Prüfen und veröffentlichen
   --------------------------------------------------------------------- */
/** @param {ProductDefinition} def @param {Array<Record<string, unknown>>} [extra] */
export async function issuesFor(def, extra = []) { return [...checkDefinition(def), ...extra]; }

/** @param {string} id @param {Editor} actor @param {string} note @param {number | undefined} expectedRevision @param {Array<Record<string, unknown>>} [extraIssues] */
export async function publishProduct(id, actor, note, expectedRevision, extraIssues = []) {
  return tx(async () => {
    const p = await lockProduct(id);
    assertRevision(p, expectedRevision);
    if (!p.draft) throw new HttpError(409, 'Es gibt keine Änderungen zum Veröffentlichen.', { hinweis: 'Die aktuelle Version ist bereits veröffentlicht.', code: 'keine_aenderung' });
    const errors = blocking([...checkDefinition(p.draft), ...extraIssues]);
    if (errors.length) throw new HttpError(422, `Das Produkt kann noch nicht veröffentlicht werden – ${errors.length} Punkt${errors.length === 1 ? '' : 'e'} offen.`, { hinweis: 'Die offenen Punkte stehen in der Liste; „Beheben“ führt direkt zur richtigen Stelle.', code: 'pruefung', details: { issues: errors } });
    const v = (await q.one('SELECT coalesce(max(version), 0) + 1 AS v FROM product_versions WHERE product_id = $1', id)).v;
    await q.run('INSERT INTO product_versions(product_id, version, definition, published_by, note) VALUES($1,$2,$3,$4,$5)', id, v, JSON.stringify(p.draft), actor.name, String(note || '').slice(0, 500));
    await q.run("UPDATE products SET published_version = $1, status = 'LIVE', draft = NULL, draft_revision = draft_revision + 1, name = $2 WHERE id = $3", v, p.draft.name || p.name, id);
    await syncProjection(id);
    await audit(actor.email, 'produkt-veroeffentlicht', id, { version: v, note });
    return { version: v };
  });
}
/** @param {string} id @param {string} status API-Code (live|entwurf|archiviert) @param {Editor} actor @param {number | undefined} expectedRevision */
export async function setProductStatus(id, status, actor, expectedRevision) {
  if (!PRODUCT_STATUS.has(status)) throw new HttpError(400, 'Unbekannter Produktstatus.', { code: 'status_unbekannt' });
  return tx(async () => {
    const p = await lockProduct(id);
    assertRevision(p, expectedRevision);
    if (status === 'live' && !p.published_version) throw new HttpError(409, 'Das Produkt war noch nie veröffentlicht.', { hinweis: 'Bitte zuerst im Schritt „Prüfen & Veröffentlichen“ freigeben.', code: 'nie_veroeffentlicht' });
    await q.run('UPDATE products SET status = $1, draft_revision = draft_revision + 1 WHERE id = $2', PRODUCT_STATUS.db(status), id);
    await syncProjection(id);
    await audit(actor.email, 'produkt-status', id, { status });
  });
}
/** Titelbild der Produktübersicht setzen oder entfernen – unabhängig von Versionen, sofort sichtbar.
    auto = vom Mitarbeiterbereich selbst aus der Kundenansicht gerendert (darf später automatisch erneuert werden).
    v = Fassung des automatischen Bildaufbaus (ältere automatische Bilder werden neu erstellt).
    @param {string} id @param {string | null} url @param {Editor} actor @param {{ auto?: boolean, v?: number }} [opts] */
export async function setCover(id, url, actor, { auto = false, v = 1 } = {}) {
  if (url !== null && !(typeof url === 'string' && /^\/media\/[A-Za-z0-9_-]{1,64}\/bild$/.test(url))) {
    throw new HttpError(400, 'Das Titelbild muss ein hochgeladenes Bild sein.', { hinweis: 'Bitte ein Bild aus der Medienverwaltung wählen oder die Ansicht neu aufnehmen.', code: 'titelbild_ungueltig' });
  }
  return tx(async () => {
    await lockProduct(id);
    const version = Number.isInteger(v) && v > 0 && v < 1000 ? v : 1;
    const meta = url ? { auto: !!auto, v: version, by: actor.name, at: new Date().toISOString() } : {};
    await q.run('UPDATE products SET cover_image = $1, cover_meta = $2 WHERE id = $3', url, JSON.stringify(meta), id);
    await audit(actor.email, 'produkt-titelbild', id, { url, auto: !!auto });
    return { cover: url ? { url, auto: !!auto, v: version } : null };
  });
}
/** @param {string} id @param {Editor} actor @param {number | undefined} expectedRevision */
export async function discardDraft(id, actor, expectedRevision) {
  return tx(async () => {
    const p = await lockProduct(id);
    assertRevision(p, expectedRevision);
    if (!p.draft) throw new HttpError(409, 'Es gibt keinen gespeicherten Entwurf zu löschen.', { hinweis: 'Die veröffentlichte Version bleibt erhalten.', code: 'kein_entwurf' });
    if (!p.published_version) {
      const used = await q.one('SELECT (SELECT count(*) FROM quotes WHERE product_id = $1) + (SELECT count(*) FROM product_numbers WHERE product_id = $1) AS n', id);
      if (Number(used.n)) throw new HttpError(409, 'Dieser Entwurf wird bereits von gespeicherten Vorgängen oder Endproduktnummern verwendet.', { hinweis: 'Das Produkt stattdessen archivieren. Bestehende Konfigurationen bleiben dann erhalten.', code: 'entwurf_verwendet' });
      await q.run('DELETE FROM products WHERE id = $1', id);
      await audit(actor.email, 'entwurf-geloescht', id, { produktEntfernt: true });
      return { removed: true };
    }
    const published = await publishedDefinition(id, p.published_version);
    await q.run('UPDATE products SET draft = NULL, name = $2, draft_revision = draft_revision + 1, draft_updated_at = NULL, draft_updated_by = NULL WHERE id = $1', id, published?.name || p.name);
    await audit(actor.email, 'entwurf-geloescht', id, { produktEntfernt: false });
    return { removed: false };
  });
}
/** @param {string} id @param {number} version @param {Editor} actor @param {number | undefined} expectedRevision */
export async function restoreVersion(id, version, actor, expectedRevision) {
  const def = await publishedDefinition(id, Number(version));
  if (!def) throw new HttpError(404, `Version ${version} gibt es nicht.`, { code: 'version_fehlt' });
  delete def._version; delete def._publishedAt;
  const r = await saveDraft(id, def, actor, expectedRevision);
  await audit(actor.email, 'version-zurueckgeholt', id, { version });
  return r;
}

/* ---------------------------------------------------------------------
   4b. KI-Import: Produktdefinition aus einem KI-Werkzeug als ENTWURF übernehmen
   Prüfung: shared/ai-import.js (identisch im Browser). Veröffentlicht wird nur über publishProduct.
   --------------------------------------------------------------------- */
/**
 * @param {ProductDefinition} def bereits normalisierte Definition
 * @param {Editor} actor
 * @param {{ targetId?: string | null, expectedRevision?: number }} opts targetId = Entwurf eines bestehenden Produkts ersetzen
 * @returns {Promise<{ id: string, revision: number, neu: boolean }>}
 */
export async function importDraft(def, actor, { targetId = null, expectedRevision } = {}) {
  if (targetId) {
    const p = await productRow(targetId);
    if (!p) throw new HttpError(404, 'Das Zielprodukt gibt es nicht mehr.', { code: 'produkt_fehlt' });
    const r = await saveDraft(targetId, { ...def, id: targetId }, actor, expectedRevision);
    await audit(actor.email, 'produkt-ki-import', targetId, { ziel: 'entwurf-ersetzt' });
    return { id: targetId, revision: r.revision, neu: false };
  }
  let id = slug(def.id || def.name), k = 2;
  while (await productRow(id)) id = `${slug(def.id || def.name)}-${k++}`;
  const json = JSON.stringify({ ...def, id });
  if (json.length > MAX_DEF_BYTES) throw new HttpError(413, 'Die Produktdaten sind zu umfangreich (über 4 MB).', { code: 'zu_gross' });
  await q.run("INSERT INTO products(id, name, status, sort_order, draft, draft_revision, draft_updated_at, draft_updated_by, created_by, area) VALUES($1,$2,'DRAFT',500,$3,1,now(),$4,$4,$5)",
    id, String(def.name || id).slice(0, 120), json, actor.name, areaOf(def));
  await syncProjection(id);
  await audit(actor.email, 'produkt-ki-import', id, { ziel: 'neu' });
  return { id, revision: 1, neu: true };
}

/* ---------------------------------------------------------------------
   5. Katalog-Projektion
   --------------------------------------------------------------------- */
/** @param {string} id @returns {Promise<import('./database.types.js').Functions['catalog_sync_projection']['returns']>} */
export async function syncProjection(id) { return (await q.one('SELECT catalog_sync_projection($1) AS r', id)).r; }
export async function syncAllProjections() {
  const out = [];
  for (const p of await q.all('SELECT id FROM products ORDER BY sort_order, id')) out.push(await syncProjection(p.id));
  return out;
}

/* ---------------------------------------------------------------------
   6. Erstbefüllung
   --------------------------------------------------------------------- */
export const SEED_DIR = path.join(ROOT, 'data', 'seed', 'products');
/** @typedef {{ kennung: string, felder: string[], notiz?: string }} Umstellung */
/** Seed-Dateien lesen: [{ file, def, status: 'live'|'offline'|'entwurf', sort, herkunft: 'echt'|'generiert' (_herkunft),
    umstellung: Umstellung | null (_umstellung) }]. Mit Umstellung trägt die Definition deren Kennung („umstellung“), damit
    ein neu angelegtes Produkt nicht noch einmal umgestellt wird. */
export function seedProducts() {
  return fs.readdirSync(SEED_DIR).filter(f => f.endsWith('.json')).sort().map(file => {
    /** @type {ProductDefinition} */
    const def = JSON.parse(fs.readFileSync(path.join(SEED_DIR, file), 'utf8'));
    const status = def._seedStatus || 'offline', sort = Number(def._sort) || 100, herkunft = def._herkunft === 'echt' ? 'echt' : 'generiert';
    const u = /** @type {any} */ (def)._umstellung;
    /** @type {Umstellung | null} */
    const umstellung = u && typeof u.kennung === 'string' && u.kennung && Array.isArray(u.felder) && u.felder.length ? { kennung: u.kennung, felder: u.felder.map(String), notiz: String(u.notiz || '') } : null;
    delete def._seedStatus; delete def._sort; delete def._herkunft; delete /** @type {any} */ (def)._umstellung;
    if (umstellung) /** @type {any} */ (def).umstellung = umstellung.kennung;
    return { file, def, status, sort, herkunft, umstellung };
  });
}
/** @type {Promise<string[]> | null} */
let seeded = null;
/** Fehlende Startprodukte anlegen (einmal je Prozess). Vorhandene Produkte werden nie überschrieben. */
export function ensureSeed() {
  seeded ||= (async () => {
    /** @type {string[]} */ const added = [];
    for (const { file, def, status, sort, herkunft } of seedProducts()) {
      if (status !== 'entwurf') {
        const errors = blocking(checkDefinition(def));
        if (errors.length) throw new Error(`Startprodukt ${file} ist fehlerhaft: ${errors.map(e => e.message).join(' | ')}`);
      }
      await tx(async () => {
        // Absichtlich gelöschte Start-Entwürfe bleiben gelöscht, auch nach einem Neustart.
        if (await q.one("SELECT 1 AS x FROM deleted_records WHERE table_name = 'products' AND record_id = $1 AND restored_at IS NULL LIMIT 1", def.id)) return;
        // ON CONFLICT: parallel startende Instanzen legen das Produkt nicht doppelt an
        const ins = status === 'entwurf'
          ? await q.run("INSERT INTO products(id, name, status, sort_order, draft, draft_revision, draft_updated_at, draft_updated_by, created_by, area) VALUES($1,$2,'DRAFT',$3,$4,1,now(),'Erstbefüllung','Erstbefüllung',$5) ON CONFLICT (id) DO NOTHING", def.id, def.name, sort, JSON.stringify(def), areaOf(def))
          : await q.run("INSERT INTO products(id, name, status, sort_order, published_version, draft_revision, created_by, area) VALUES($1,$2,$3,$4,1,1,'Erstbefüllung',$5) ON CONFLICT (id) DO NOTHING", def.id, def.name, status === 'live' ? 'LIVE' : 'DRAFT', sort, areaOf(def));
        if (!ins) return;
        if (herkunft === 'echt') await q.run("UPDATE products SET data_origin = 'echt' WHERE id = $1", def.id);
        if (status !== 'entwurf') await q.run("INSERT INTO product_versions(product_id, version, definition, published_by, note) VALUES($1, 1, $2, 'Erstbefüllung', 'Startprodukt der Live-Umgebung')", def.id, JSON.stringify(def));
        await syncProjection(def.id);
        added.push(def.id);
      });
    }
    // Einmalige Umstellungen bestehender Produkte: darf die Seite nie aufhalten – Fehler nur protokollieren
    try {
      for (const r of await seedUmstellen()) if (r.stand === 'umgestellt' || r.stand.startsWith('übersprungen')) console.log(`Umstellung ${r.kennung} für ${r.id}: ${r.stand}${r.version ? ` (Version ${r.version})` : ''}`);
    } catch (e) { console.error('Umstellung bestehender Produkte fehlgeschlagen:', /** @type {Error} */ (e).message); }
    return added;
  })().catch(e => { seeded = null; throw e; });
  return seeded;
}

/**
 * Einmalige Umstellung bestehender, veröffentlichter Produkte nach der Startdatei (z. B. Kleiderspind BA26 → KL26). Nur für
 * Startdateien mit „_umstellung“: { kennung, felder, notiz }. Übernommen werden ausschließlich die genannten Felder; alles
 * andere (3D-Modell, Artikelnummern, Bilder, Anordnung) bleibt, wie es im Mitarbeiterbereich gepflegt ist. Wie dort:
 * Entwurf speichern → prüfen → neue Version veröffentlichen. Die Kennung wird in der Version gespeichert – danach passiert
 * nichts mehr, auch wenn die Felder später im Mitarbeiterbereich geändert werden. Offener Entwurf → übersprungen.
 * Starten mehrere Instanzen gleichzeitig, gewinnt eine; die anderen scheitern am Revisionsschutz und überspringen.
 * Zurück: im Mitarbeiterbereich unter „Versionen“ die vorige Version als Entwurf holen und veröffentlichen.
 * @param {{ anzeigen?: boolean }} [o] anzeigen = nur melden, was geschähe
 * @returns {Promise<Array<{ id: string, kennung: string, stand: string, felder?: string[], version?: number }>>}
 */
export async function seedUmstellen({ anzeigen = false } = {}) {
  const out = [];
  for (const { def, umstellung } of seedProducts()) {
    if (!umstellung) continue;
    const id = def.id, kennung = umstellung.kennung;
    const row = await productRow(id);
    if (!row || !row.published_version) continue;   // nie veröffentlicht: die Erstbefüllung legt es mit Kennung an
    const alt = /** @type {any} */ (await publishedDefinition(id, row.published_version));
    if (!alt) continue;
    if (alt.umstellung === kennung) { out.push({ id, kennung, stand: 'schon umgestellt' }); continue; }
    if (row.draft) { out.push({ id, kennung, stand: 'übersprungen: offener Entwurf im Mitarbeiterbereich' }); continue; }
    const { _draft, _version, _publishedAt, ...rest } = alt;
    /** @type {any} */ const neu = { ...rest, umstellung: kennung };
    const felder = umstellung.felder.filter(f => /** @type {any} */ (def)[f] !== undefined);
    for (const f of felder) neu[f] = /** @type {any} */ (def)[f];
    const fehler = blocking(checkDefinition(neu));
    if (fehler.length) { out.push({ id, kennung, stand: 'übersprungen: Prüfung meldet ' + fehler.map(e => e.message).join(' | ') }); continue; }
    if (anzeigen) { out.push({ id, kennung, stand: 'würde umstellen', felder }); continue; }
    const actor = { name: `Umstellung ${kennung}`, email: 'system@konfigurator' };
    try {
      const { revision } = await saveDraft(id, neu, actor, row.draft_revision);
      const { version } = await publishProduct(id, actor, umstellung.notiz || `Umstellung ${kennung}`, revision);
      out.push({ id, kennung, stand: 'umgestellt', felder, version });
    } catch (e) {
      // Revisionskonflikt: eine andere Instanz stellt gerade um (oder jemand speichert) – dann nicht dazwischenfunken
      if (/** @type {any} */ (e).code === 'veraltet') { out.push({ id, kennung, stand: 'übersprungen: gleichzeitig geändert' }); continue; }
      throw e;
    }
  }
  return out;
}

/** Datenherkunft eines Produkts festlegen (echt = aus echten Unterlagen, generiert = Beispieldaten)
    @param {string} id @param {string} herkunft @param {{ email: string }} actor */
export async function setOrigin(id, herkunft, actor) {
  const h = herkunft === 'echt' ? 'echt' : herkunft === 'generiert' ? 'generiert' : null;
  if (!h) throw new HttpError(400, 'Herkunft muss „echt“ oder „generiert“ sein.', { code: 'herkunft' });
  if (!(await q.run('UPDATE products SET data_origin = $2 WHERE id = $1', id, h))) throw new HttpError(404, 'Dieses Produkt gibt es nicht.', { code: 'produkt_fehlt' });
  await audit(actor.email, 'produkt-herkunft', id, { herkunft: h });
  return { id, herkunft: h };
}

/* ---------------------------------------------------------------------
   7. Endproduktnummern
   --------------------------------------------------------------------- */
/**
 * Endproduktnummer dauerhaft registrieren (gleiche Auswahl → immer gleiche Nummer, Kollisionen werden verlängert)
 * @param {ProductDefinition} def @param {import('./domain.types.js').Evaluation} ev @returns {Promise<string>}
 */
export async function registerProductNumber(def, ev) {
  const n = ev.numbers;
  const known = await q.one('SELECT product_number FROM product_numbers WHERE product_id = $1 AND canonical_key = $2 ORDER BY created_at LIMIT 1', def.id, n.canonical);
  if (known) { n.endNumber = known.product_number; return known.product_number; }
  let candidate = n.endNumber; const prefix = n.configuredNumber.split('-')[0];
  for (let bytes = 10; bytes <= 30; bytes += 5) {
    const ins = await q.run('INSERT INTO product_numbers(product_number, product_id, canonical_key, base_material, type_key) VALUES($1,$2,$3,$4,$5) ON CONFLICT (product_number) DO NOTHING', candidate, def.id, n.canonical, n.base || '', n.typeKey || '');
    if (ins) { n.endNumber = candidate; return candidate; }
    const ex = await q.one('SELECT product_id, canonical_key FROM product_numbers WHERE product_number = $1', candidate);
    if (ex && ex.product_id === def.id && ex.canonical_key === n.canonical) return candidate;
    candidate = extendedNumber(prefix, n.canonical, bytes);
  }
  throw new HttpError(409, 'Für diese Auswahl konnte keine eindeutige Nummer vergeben werden.', { hinweis: 'Bitte erneut speichern. Bleibt der Fehler, das Entwicklungsteam informieren.', code: 'nummer_kollision' });
}
/** Nummer nachschlagen (Tippfehler O/0, I/L/1 werden toleriert) @param {string} nr */
export async function lookupProductNumber(nr) {
  const row = await q.one('SELECT * FROM product_numbers WHERE product_number = $1 OR product_number = $2', nr, nr.replace(/O/g, '0').replace(/[IL]/g, '1'));
  if (!row) return null;
  /** @type {Record<string, string>} */ const values = {};
  for (const part of row.canonical_key.slice(row.canonical_key.indexOf('|') + 1).split(';')) { const i = part.indexOf('='); if (i > 0) values[part.slice(0, i)] = part.slice(i + 1); }
  return { nummer: row.product_number, productId: row.product_id, values, typenschluessel: row.type_key };
}

/* ---------------------------------------------------------------------
   8. Abfragen für Mitarbeiter
   --------------------------------------------------------------------- */
/** Materialstamm durchsuchen @param {{ search?: string, productId?: string }} opts */
export async function listComponents({ search = '', productId = '' } = {}) {
  const p = [], where = ['TRUE'];
  const s = String(search).trim().slice(0, 80);
  if (s) { const i = p.push('%' + s.replace(/[%_\\]/g, '\\$&') + '%'); where.push(`(c.sku ILIKE $${i} OR c.sap_material_nr ILIKE $${i} OR c.shop_article_nr ILIKE $${i} OR c.name ILIKE $${i})`); }
  if (productId) where.push(`c.specs -> 'products' ? $${p.push(String(productId))}`);
  const rows = await q.all(`SELECT c.id, c.sku, c.sap_material_nr AS "sapMaterialNr", c.shop_article_nr AS "shopArtikel", c.name, c.base_price AS "listenpreis", c.currency AS "waehrung",
      c.is_active AS "aktiv", c.specs AS "angaben", pc.name AS "kategorie"
    FROM components c LEFT JOIN product_categories pc ON pc.id = c.category_id WHERE ${where.join(' AND ')} ORDER BY c.sku LIMIT 500`, ...p);
  return rows;
}
/** Regeln eines Produkts in der typisierten Sicht @param {string} productId */
export const listRules = productId => q.all(`SELECT rule_key AS "regel", rule_type AS "art", name, source_characteristic AS "wennMerkmal", target_characteristic AS "dannMerkmal",
    condition_payload AS "bedingung", error_message AS "meldung", severity AS "schwere", is_active AS "aktiv"
  FROM compatibility_rules WHERE product_id = $1 ORDER BY sort_order, rule_type`, String(productId));
/** Datenqualität des Materialstamms (v_catalog_data_issues) */
export const dataIssues = () => q.all('SELECT issue AS "befund", number AS "nummer", components::int AS "anzahl", details FROM v_catalog_data_issues ORDER BY issue, number');
/** Wird ein Medium von einem für Kunden sichtbaren Produkt verwendet? @param {string} assetId */
export async function assetIsPublished(assetId) {
  return !!(await q.one("SELECT 1 AS ok FROM products p JOIN product_versions v ON v.product_id = p.id AND v.version = p.published_version WHERE p.status = 'LIVE' AND strpos(v.definition::text, $1) > 0 LIMIT 1", `/media/${assetId}/`));
}
