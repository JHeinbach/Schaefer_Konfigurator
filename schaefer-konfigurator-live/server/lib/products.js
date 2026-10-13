/* =====================================================================
   SCHÄFER Konfigurator Live – Produkte (Entwurf, Prüfung, Veröffentlichung)
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen: Produktzeile, Live-Definition, Entwurf, Katalog
     2. Anlegen aus Vorlage (Spind-Baukasten, eigenes GLB, Bilder, leer)
     3. Entwurf speichern – mit Konfliktschutz (Revision)
     4. Prüfen und veröffentlichen (Versionen bleiben unveränderlich erhalten)
     5. Status (offline, archivieren), Entwurf verwerfen, Version zurückholen

   Prinzip: Kunden sehen nur veröffentlichte Versionen. Jede Veröffentlichung
   erzeugt eine neue, unveränderliche Version; gespeicherte Konfigurationen
   behalten „ihre“ Version (Preise und Stückliste ändern sich nicht nachträglich).
   ===================================================================== */
import { q, tx, audit } from './db.js';
import { HttpError } from './http.js';
import { checkProduct, blocking } from '../../shared/product-check.js';
import { combinationCount } from '../../shared/engine.js';

/* ---------------------------------------------------------------------
   1. Lesen
   --------------------------------------------------------------------- */
export const productRow = id => q.one('SELECT * FROM products WHERE id = $1', String(id || ''));
export const isLive = p => !!(p && p.status === 'live' && p.published_version);

export async function publishedDefinition(id, version) {
  const p = await productRow(id); if (!p) return null;
  const v = version || p.published_version; if (!v) return null;
  const r = await q.one('SELECT definition, version, published_at FROM product_versions WHERE product_id = $1 AND version = $2', id, v);
  if (!r) return null;
  return { ...r.definition, _version: r.version, _publishedAt: r.published_at };
}
export async function draftDefinition(id) {
  const p = await productRow(id); if (!p) return null;
  if (p.draft) return { ...p.draft, _draft: true, _version: p.published_version || 0 };
  return publishedDefinition(id);
}
/** Kurzinfo für Listen (Katalog, Produktverwaltung) */
export function productListItem(p, def) {
  def = def || p.draft || {};
  return {
    id: p.id, name: def.name || p.name, status: p.status, live: isLive(p), sort: p.sort, publishedVersion: p.published_version,
    hasDraft: !!p.draft, revision: p.draft_revision, draftUpdatedAt: p.draft_updated_at, draftUpdatedBy: p.draft_updated_by,
    image: (def.images || [])[0] || null, tagline: def.tagline || '', category: def.category || '',
    modelType: def.model ? def.model.type : 'none', characteristics: (def.characteristics || []).length,
    articles: (def.positions || []).reduce((s, x) => s + (x.rows || []).length, 0),
  };
}
/** Katalog: Kunden sehen nur Veröffentlichtes, Mitarbeiter zusätzlich Entwürfe (gekennzeichnet) */
export async function catalog(user) {
  const staff = user && user.kind === 'staff';
  const rows = await q.all("SELECT * FROM products WHERE status <> 'archiviert' ORDER BY sort, name");
  const items = [];
  for (const p of rows) {
    if (!isLive(p) && !staff) continue;
    const def = isLive(p) ? await publishedDefinition(p.id) : await draftDefinition(p.id);
    if (!def) continue;
    items.push({ ...productListItem(p, def), description: def.description || '', facts: def.facts || [], images: def.images || [], combinations: combinationCount(def), brand: def.brand || '',
      presets: (def.presets || []).map(x => ({ id: x.id, name: x.name, description: x.description || '' })), priceFrom: priceFrom(def) });
  }
  return items;
}
function priceFrom(def) {
  let min = null;
  for (const pos of def.positions || []) if (pos.role === 'main') for (const r of pos.rows && pos.rows.length ? pos.rows : [pos]) {
    if (typeof r.price === 'number' && r.price > 0 && (min === null || r.price < min)) min = r.price;
  }
  return min;
}

/* ---------------------------------------------------------------------
   2. Anlegen
   --------------------------------------------------------------------- */
export const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'produkt';

export async function createProduct({ name, vorlage = 'spind', kopieVon }, actor) {
  name = String(name || '').trim().slice(0, 120);
  if (!name) throw new HttpError(400, 'Bitte einen Produktnamen eingeben.', { hinweis: 'Zum Beispiel „Kleiderspind Serie 3“. Der Name kann später geändert werden.', code: 'name_fehlt' });
  let def;
  if (kopieVon) {
    def = await draftDefinition(kopieVon);
    if (!def) throw new HttpError(404, 'Das Produkt, das kopiert werden soll, gibt es nicht mehr.', { code: 'vorlage_fehlt' });
    def = JSON.parse(JSON.stringify(def)); delete def._draft; delete def._version; delete def._publishedAt;
  } else def = blankDefinition(vorlage);
  def.name = name;
  let id = slug(name), k = 2;
  while (await productRow(id)) id = `${slug(name)}-${k++}`;
  def.id = id;
  def.numbering = { ...(def.numbering || {}), prefix: id.replace(/-/g, '').slice(0, 5).toUpperCase() };
  await q.run("INSERT INTO products(id, name, status, sort, draft, draft_revision, draft_updated_at, draft_updated_by, created_by) VALUES($1,$2,'entwurf',500,$3,1,now(),$4,$4)", id, name, JSON.stringify(def), actor.name);
  await audit(actor.email, 'produkt-angelegt', id, { vorlage, kopieVon: kopieVon || null });
  return id;
}

/** Startpunkte. „spind“ ist sofort vollständig (eine Zeile je Kombination wird im Assistenten erzeugt). */
export function blankDefinition(vorlage) {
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
export async function saveDraft(id, def, actor, expectedRevision) {
  if (!def || typeof def !== 'object' || Array.isArray(def)) throw new HttpError(400, 'Es wurden keine Produktdaten übermittelt.', { code: 'daten_fehlen' });
  const json = JSON.stringify({ ...def, id, _draft: undefined, _version: undefined, _publishedAt: undefined });
  if (json.length > MAX_DEF_BYTES) throw new HttpError(413, 'Die Produktdaten sind zu umfangreich (über 4 MB).', { hinweis: 'Meist liegt das an sehr großen Artikeltabellen. Bitte nicht lieferbare Kombinationen löschen oder Merkmale zusammenfassen.', code: 'zu_gross' });
  return tx(async () => {
    const p = await q.one('SELECT * FROM products WHERE id = $1 FOR UPDATE', id);
    if (!p) throw new HttpError(404, 'Dieses Produkt gibt es nicht mehr.', { code: 'produkt_fehlt' });
    assertRevision(p, expectedRevision);
    const parsed = JSON.parse(json);
    await q.run('UPDATE products SET draft = $1, name = $2, draft_revision = draft_revision + 1, draft_updated_at = now(), draft_updated_by = $3 WHERE id = $4',
      json, String(parsed.name || p.name).slice(0, 120), actor.name, id);
    const n = await q.one('SELECT draft_revision, draft_updated_at FROM products WHERE id = $1', id);
    return { revision: n.draft_revision, savedAt: n.draft_updated_at };
  });
}
/** Konfliktschutz: Hat jemand anderes inzwischen gespeichert, wird nicht still überschrieben */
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
export async function issuesFor(def, extra = []) { return [...checkProduct(def), ...extra]; }

export async function publishProduct(id, actor, note, expectedRevision, extraIssues = []) {
  return tx(async () => {
    const p = await q.one('SELECT * FROM products WHERE id = $1 FOR UPDATE', id);
    if (!p) throw new HttpError(404, 'Dieses Produkt gibt es nicht mehr.', { code: 'produkt_fehlt' });
    assertRevision(p, expectedRevision);
    if (!p.draft) throw new HttpError(409, 'Es gibt keine Änderungen zum Veröffentlichen.', { hinweis: 'Die aktuelle Version ist bereits veröffentlicht.', code: 'keine_aenderung' });
    const errors = blocking([...checkProduct(p.draft), ...extraIssues]);
    if (errors.length) throw new HttpError(422, `Das Produkt kann noch nicht veröffentlicht werden – ${errors.length} Punkt${errors.length === 1 ? '' : 'e'} offen.`, { hinweis: 'Die offenen Punkte stehen in der Liste; „Beheben“ führt direkt zur richtigen Stelle.', code: 'pruefung', details: { issues: errors } });
    const v = (await q.one('SELECT COALESCE(MAX(version), 0) + 1 AS v FROM product_versions WHERE product_id = $1', id)).v;
    await q.run('INSERT INTO product_versions(product_id, version, definition, published_by, note) VALUES($1,$2,$3,$4,$5)', id, v, JSON.stringify(p.draft), actor.name, String(note || '').slice(0, 500));
    await q.run("UPDATE products SET published_version = $1, status = 'live', draft = NULL, draft_revision = draft_revision + 1, name = $2 WHERE id = $3", v, p.draft.name || p.name, id);
    await audit(actor.email, 'produkt-veroeffentlicht', id, { version: v, note });
    return { version: v };
  });
}

/* ---------------------------------------------------------------------
   5. Status, verwerfen, zurückholen
   --------------------------------------------------------------------- */
export async function setProductStatus(id, status, actor, expectedRevision) {
  if (!['live', 'entwurf', 'archiviert'].includes(status)) throw new HttpError(400, 'Unbekannter Produktstatus.', { code: 'status_unbekannt' });
  return tx(async () => {
    const p = await q.one('SELECT * FROM products WHERE id = $1 FOR UPDATE', id);
    if (!p) throw new HttpError(404, 'Dieses Produkt gibt es nicht mehr.', { code: 'produkt_fehlt' });
    assertRevision(p, expectedRevision);
    if (status === 'live' && !p.published_version) throw new HttpError(409, 'Das Produkt war noch nie veröffentlicht.', { hinweis: 'Bitte zuerst im Schritt „Prüfen & Veröffentlichen“ freigeben.', code: 'nie_veroeffentlicht' });
    await q.run('UPDATE products SET status = $1, draft_revision = draft_revision + 1 WHERE id = $2', status, id);
    await audit(actor.email, 'produkt-status', id, { status });
  });
}
export async function discardDraft(id, actor, expectedRevision) {
  return tx(async () => {
    const p = await q.one('SELECT * FROM products WHERE id = $1 FOR UPDATE', id);
    if (!p) throw new HttpError(404, 'Dieses Produkt gibt es nicht mehr.', { code: 'produkt_fehlt' });
    assertRevision(p, expectedRevision);
    if (!p.published_version) throw new HttpError(409, 'Ein nie veröffentlichtes Produkt hat nur den Entwurf.', { hinweis: 'Zum Entfernen das Produkt archivieren.', code: 'nur_entwurf' });
    await q.run('UPDATE products SET draft = NULL, draft_revision = draft_revision + 1 WHERE id = $1', id);
    await audit(actor.email, 'entwurf-verworfen', id);
  });
}
export async function restoreVersion(id, version, actor, expectedRevision) {
  const def = await publishedDefinition(id, Number(version));
  if (!def) throw new HttpError(404, `Version ${version} gibt es nicht.`, { code: 'version_fehlt' });
  delete def._version; delete def._publishedAt;
  const r = await saveDraft(id, def, actor, expectedRevision);
  await audit(actor.email, 'version-zurueckgeholt', id, { version });
  return r;
}
