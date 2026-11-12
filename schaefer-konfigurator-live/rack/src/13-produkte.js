/* =====================================================================
   PRODUKTE – Rack-Produkte aus der Datenbank (Produktdefinitionen mit engine: 'rack')
   ---------------------------------------------------------------------
   Inhalt
     1. Produktliste: installProducts(definitions), productOf(state), productList()
        Ein Produkt beruht immer auf einem Grundmodell (MODELS) und legt fest: Name, Beschreibung,
        erlaubte Breiten/Höhen/Tiefen/Farben, Vorlagen und Preise je Bestellnummer.
     2. Startdefinitionen: rackDefinition(model) – die sechs Katalog-Grundmodelle mit Vorlagen
        und den öffentlichen Shop-Preisen (Erstbefüllung der Datenbank, Rückfall ohne Server)
     3. Einschränkungen: allowedEntry() (Portfolio, bei echten Daten nur vorhandene Maßkombinationen), allowedColors(), allowedNt()
        rack.articles: Bestellnummern, die es laut PIM (ANTEROS) wirklich gibt – articleStatus() meldet alles andere
        nurAnteros(s): Produkt aus echten ANTEROS-Daten – der Konfigurator bietet dann nur an, was importiert ist
        (Maße, Farbe, Seitenwände laut Artikeln, Zubehör laut Beziehungen).
        anterosOption(s, patch): Eine Auswahl des Grundmodells (Sockel, Rollen, Lüfter, Anreihung, Dach …) gilt nur, wenn
        die Stückliste dadurch einen Artikel bekommt, den ANTEROS für diesen Schrank führt (Artikel oder Zubehör-Beziehung)
     4. Merkmalsbewertung für SAP und Verlauf: rackSummary(state)
     5. Eindeutiger Schlüssel einer Auswahl: rackCanonical(state)

   Läuft unverändert im Browser (Rack-Konfigurator) und auf dem Server (server/lib/rack-engine.js),
   damit Preise und Stückliste beim Speichern identisch neu berechnet werden.
   ===================================================================== */

/* ---------- 1. Produktliste ---------- */
const RACK_PRODUCTS = [];
const PRODUCT_MAP = new Map();
const BUILTIN_PRESETS = clone(PRESETS);
const ART_RE = /^[A-Z0-9]{5,20}$/i;
const numList = v => (Array.isArray(v) ? v.map(Number).filter(n => Number.isFinite(n) && n > 0) : []);
const strList = v => (Array.isArray(v) ? v.map(String) : []);

/** Produktdefinition (Datenbank) → Laufzeitprodukt; ungültige Definitionen werden übersprungen */
function rackProduct(def) {
  const r = def && def.rack;
  if (!r || !MODELS[r.model] || !def.id) return null;
  const prices = {};
  for (const [k, v] of Object.entries(r.prices || {})) { const n = Number(v); if (ART_RE.test(artKey(k)) && Number.isFinite(n) && n >= 0) prices[artKey(k)] = Math.round(n * 100) / 100; }
  const a = r.allowed || {};
  return {
    id: String(def.id), model: r.model, name: String(def.name || MODELS[r.model].name), line: String(def.tagline || MODELS[r.model].line),
    // Produktbild: im Bearbeiten-Modus gewählt (Anordnung) vor Titelbild und Produktbildern
    description: String(def.description || ''), image: (def.anordnung && def.anordnung.produktbild) || def._cover || (def.images || [])[0] || null, version: def._version || null, draft: !!def._draft,
    allowed: { widths: numList(a.widths), hes: numList(a.hes), depths: numList(a.depths), colors: strList(a.colors), ntVariants: strList(a.ntVariants),
      // Maßkombinationen [Breite, HE, Tiefe] aus echten Artikeln: nur diese Schränke sind wählbar (nicht jede Kombination der Einzelwerte)
      combos: (Array.isArray(a.combos) ? a.combos : []).map(numList).filter(c => c.length === 3) },
    articles: strList(r.articles), herkunft: def.herkunft === 'echt' ? 'echt' : '',
    presets: (Array.isArray(r.presets) ? r.presets : []).filter(p => p && p.id && p.state && typeof p.state === 'object')
      .map(p => ({ id: String(p.id), name: String(p.name || p.id), text: String(p.text || ''), state: p.state })),
    definition: def, modelSettings: def.model || {}, prices, priceNote: String(r.priceNote || ''),
  };
}
/** Produkte übernehmen (Reihenfolge = Reihenfolge der Liste). Vorlagen gelten je Produkt. Ohne gültige Produkte:
    die sechs Grundmodelle des Katalogs (Rückfall, z. B. ohne Server). */
function installProducts(defs) {
  RACK_PRODUCTS.length = 0; PRODUCT_MAP.clear();
  for (const d of defs || []) { const p = rackProduct(d); if (p && !PRODUCT_MAP.has(p.id)) { RACK_PRODUCTS.push(p); PRODUCT_MAP.set(p.id, p); } }
  if (!RACK_PRODUCTS.length) for (const m of MODEL_ORDER) { const p = rackProduct(rackDefinition(m)); RACK_PRODUCTS.push(p); PRODUCT_MAP.set(p.id, p); }
  for (const k of Object.keys(PRESETS)) delete PRESETS[k];
  for (const p of RACK_PRODUCTS) for (const v of p.presets) if (!PRESETS[v.id]) PRESETS[v.id] = { model: p.model, product: p.id, name: v.name, text: v.text, state: { ...v.state, model: p.model } };
  return RACK_PRODUCTS;
}
const productList = () => RACK_PRODUCTS;
/** Produkt einer Auswahl: gewähltes Produkt, sonst das erste Produkt des Grundmodells */
function productOf(s) {
  if (!s) return RACK_PRODUCTS[0] || null;
  const p = PRODUCT_MAP.get(s.product);
  if (p && (!s.model || p.model === s.model)) return p;
  return RACK_PRODUCTS.find(x => x.model === s.model) || null;
}
const productName = s => { const p = productOf(s); return p ? p.name : (MODELS[s.model] || {}).name || ''; };
/** Produkt nach ID (Auswahlkarten, Produktübersicht); productById ist die Zubehör-Suche aus 11-products.js */
const rackProductById = id => PRODUCT_MAP.get(id) || null;

/* ---------- 2. Startdefinitionen ---------- */
const MODEL_PREFIX = { is1server: 'RSV', is1network: 'RNW', is1colo: 'RCO', is1ip54: 'RIP', px: 'RPX', nt: 'RNT' };
/** Definition eines Katalog-Grundmodells (Erstbefüllung): alle Ausführungen erlaubt, Vorlagen und Shop-Preise */
function rackDefinition(model) {
  const M = MODELS[model], S = SERIES[M.series];
  const prices = {};
  for (const [k, v] of Object.entries(PUBLIC_PRICES)) prices[k] = v.price;
  return {
    schema: 1, id: `rack-${model}`, engine: 'rack', family: 'rack', name: M.name, brand: 'SCHÄFER IT-Systems', category: 'IT-Racks',
    tagline: M.line, description: `${M.name} aus dem Katalog IT-Rack (Dr.-Nr. 0109/05.24). ${S.tagline}.`, images: [],
    facts: [{ label: 'Schutzart', value: S.ip }, { label: 'Farben', value: S.colors.map(c => COLORS[c].ral).join(' / ') }, { label: 'Lieferung', value: S.delivery }],
    sources: [M.src], characteristics: [], rules: [], positions: [], presets: [],
    pricing: { currency: 'EUR', vat: BRAND.vat, source: SHOP_SRC }, numbering: { prefix: MODEL_PREFIX[model] || 'RACK' }, model: { type: 'rack' },
    rack: {
      model, allowed: { widths: [], hes: [], depths: [], colors: [], ntVariants: [] },
      presets: Object.entries(BUILTIN_PRESETS).filter(([, p]) => p.model === model).map(([id, p]) => ({ id, name: p.name, text: p.text, state: clone(p.state) })),
      prices, priceNote: '',
    },
  };
}

/* ---------- 3. Einschränkungen je Produkt (leere Liste = alles aus dem Katalog) ---------- */
/** Produkt aus echten ANTEROS-Daten (Bestellnummern laut Export): nur Importiertes ist wählbar */
function nurAnteros(s) { const p = productOf(s); return !!(p && p.articles && p.articles.length); }
/** Grundstand je Auswahl (ohne Extras); Gruppen gehören zusammen (Monitoring mit Sensoren, Anreihung) */
const ECHT_GRUND = { base: 'feet', cooling: 'passive', roof: 'entry', doorStyle: 'single', lock: 'std', fire: 'none', rms: 'none', sensors: {},
  pdu: { cls: 'none', count: 1, id: null }, containment: 'none', racksPerRow: 1, rows: 1, sides: 'closed' };
// Reihenfolge: zuerst, was Schrankzahl und Ausführung bestimmt (Anreihung, Einhausung, Türen) – die übrigen Prüfungen
// beziehen sich dann schon auf den endgültigen Schrank
const ECHT_GRUPPEN = [['racksPerRow', 'rows', 'sides'], ['containment'], ['doorStyle'], ['roof'], ['base'], ['cooling'], ['lock'], ['fire'], ['rms', 'sensors'], ['pdu']];
/** Führt ANTEROS diesen Artikel für den gewählten Schrank (Bestellnummer des Schranks oder Zubehör-Beziehung)? */
function anterosBekannt(s, id) {
  const p = productOf(s), a = String(id || ''); if (!p || !a) return false;
  if (p.articles.includes(a) || p.articles.includes('B' + a)) return true;
  const z = productById(a) || productById(a.replace(/^B(?=\d)/, ''));
  let code = ''; try { code = articleNumber(s); } catch (e) { return false; }
  return !!(z && (z.pimFor || []).includes(code));
}
/** Darf diese Auswahl beim echten Produkt angeboten werden? Ja, wenn sie dem Grundstand entspricht oder ihr neuer
    Stücklistenartikel in ANTEROS geführt wird (Positionen ohne Bestellnummer schließen die Auswahl aus). */
function anterosOption(s, patch) {
  const keys = Object.keys(patch || {}).filter(k => k in ECHT_GRUND);
  if (!keys.length || !nurAnteros(s)) return true;
  if (keys.every(k => JSON.stringify(patch[k]) === JSON.stringify(ECHT_GRUND[k]))) return true;
  const mit = normalize(Object.assign(clone(s), clone(patch)), { roh: true });
  // Wahl nicht erreichbar (Regeln setzen sie zurück) oder sie erzwingt einen anderen Schrank: nicht anbieten
  if (keys.every(k => JSON.stringify(mit[k]) === JSON.stringify(ECHT_GRUND[k]))) return false;
  let vorherNr = '', mitNr = '';
  try { vorherNr = articleNumber(s); mitNr = articleNumber(mit); } catch (e) { return false; }
  if (mitNr !== vorherNr && !keys.some(k => k === 'sides' || k === 'doorStyle')) return false;
  if (['width', 'he', 'depth', 'color'].some(k => mit[k] !== s[k])) return false;
  const ohne = normalize(Object.assign(clone(mit), clone(Object.fromEntries(keys.map(k => [k, ECHT_GRUND[k]])))), { roh: true });
  const vorher = new Set(bom(ohne, { roh: true }).lines.map(l => l.id));
  const neu = bom(mit, { roh: true }).lines.filter(l => !vorher.has(l.id));
  if (!neu.length || neu.some(l => !l.id)) return false;
  // Nur ein anderer (vorhandener) Schrank, z. B. ohne Seitenwände: angeboten. Sonst muss ein Zubehörartikel aus ANTEROS dazukommen.
  const p = productOf(s), schrank = l => p.articles.includes(l.id) || p.articles.includes('B' + l.id);
  const extra = neu.filter(l => !schrank(l));
  return extra.length ? extra.some(l => anterosBekannt(mit, l.id)) : true;
}
/** Seitenwände, die es bei diesen Maßen und dieser Farbe als ANTEROS-Artikel gibt (beidseitig/ohne) */
function anterosSeiten(s) {
  const p = productOf(s); if (!p || !p.articles.length) return [];
  return ['closed', 'none'].filter(sd => { try { return p.articles.includes(articleNumber(Object.assign(clone(s), { sides: sd }))); } catch (e) { return false; } });
}
function allowedEntry(s, e) {
  const p = productOf(s); if (!p) return true;
  const a = p.allowed;
  if (a.combos.length && (e.dbl || !a.combos.some(c => c[0] === e.w && c[1] === e.he && c[2] === e.d))) return false;
  return (!a.widths.length || a.widths.includes(e.w)) && (!a.hes.length || a.hes.includes(e.he)) && (!a.depths.length || a.depths.includes(e.d));
}
function allowedColors(s) {
  const S = SERIES[s.series], p = productOf(s);
  const list = p && p.allowed.colors.length ? S.colors.filter(c => p.allowed.colors.includes(c)) : S.colors;
  return list.length ? list : S.colors;
}
/** NT Box: erlaubte Varianten, Höhen und Tiefen */
function allowedNt(s, values, key) {
  const p = productOf(s); if (!p) return values;
  const a = key === 'variant' ? p.allowed.ntVariants : key === 'he' ? p.allowed.hes : p.allowed.depths;
  const out = a.length ? values.filter(v => a.includes(key === 'variant' ? v : Number(v))) : values;
  return out.length ? out : values;
}

/* ---------- 4. Merkmalsbewertung (SAP E1CUVAL, Verlauf „Breite: 600 mm → 800 mm“) ---------- */
function rackSummary(s) {
  const p = productOf(s), S = SERIES[s.series], art = articleNumber(s);
  const row = (group, c, name, value, valueName, code = value) => ({ group, c, name, value: value ?? '', valueName: String(valueName ?? ''), sapName: 'RK_' + c.toUpperCase(), code: code ?? '' });
  const L = LOCKS[s.lock] || {}, C = COOLING[s.cooling] || {}, B = BASES[s.base] || {}, pp = pduProduct(s);
  const rows = [
    row('Schrank', 'produkt', 'Produkt', p ? p.id : s.model, p ? p.name : MODELS[s.model].name),
    row('Schrank', 'modell', 'Grundmodell', s.model, MODELS[s.model].name, art),
    row('Maße', 'breite', 'Breite', s.width, `${fmtNum(s.width)} mm`),
    row('Maße', 'hoehe', 'Höhe', s.he, `${s.he} HE · ${fmtNum(rackHeightMm(s))} mm`),
    row('Maße', 'tiefe', 'Tiefe', s.depth, `${fmtNum(s.depth)} mm`),
    row('Farbe', 'farbe', 'Farbe', s.color, `${COLORS[s.color].ral} ${COLORS[s.color].name}`),
    row('Türen', 'tuer_vorne', 'Fronttür', s.doorFront, (DOORS[s.doorFront] || {}).name || s.doorFront),
    row('Türen', 'tuer_hinten', 'Rückseite', s.doorRear, s.cooling === 'backCooler' ? 'BackCooler' : (DOORS[s.doorRear] || {}).name || s.doorRear),
    row('Türen', 'tuer_teilung', 'Türteilung', s.doorStyle, s.doorStyle === 'double' ? 'zweiflügelig' : 'einflügelig'),
    row('Aufstellung', 'aufstellung', 'Aufstellung', s.base, B.name || s.base),
    row('Aufstellung', 'anordnung', 'Anordnung', `${s.racksPerRow}x${s.rows}`, `${s.racksPerRow * s.rows} ${s.racksPerRow * s.rows === 1 ? 'Schrank' : 'Schränke'}${s.rows === 2 ? ' in 2 Reihen' : ''}`),
    row('Aufstellung', 'einhausung', 'Einhausung', s.containment, s.containment === 'none' ? 'keine' : s.containment === 'cold' ? 'Kaltgang' : 'Warmgang'),
    row('Klima', 'kuehlung', 'Kühlung', s.cooling, C.name || s.cooling),
    row('Energie', 'pdu', 'Stromverteilung', pp ? pp.id : 'none', pp ? `${s.pdu.count} × ${pp.name}` : 'ohne'),
    row('Sicherheit', 'schloss', 'Schließsystem', s.lock, L.name || s.lock),
    row('Sicherheit', 'brandschutz', 'Brandschutz', s.fire, s.fire === 'none' ? 'ohne' : s.fire === 'fire' ? 'mit Löschung' : 'Früherkennung'),
    row('Monitoring', 'monitoring', 'Monitoring', s.rms, s.rms === 'none' ? 'ohne' : (RMS_UNITS[s.rms] || {}).name || s.rms),
    row('Bestückung', 'geraete', 'Geräte', s.devices.length, `${s.devices.length} Geräte, ${s.devices.reduce((n, d) => n + ((DEVICES[d.type] || {}).u || 0), 0)} HE belegt`),
  ];
  if (s.series === 'nt') rows.splice(2, 0, row('Schrank', 'variante', 'Ausführung', s.ntVariant, (S.variants[s.ntVariant] || {}).name || s.ntVariant));
  if (s.compartments > 1) rows.splice(2, 0, row('Schrank', 'abteile', 'Abteile', s.compartments, `${s.compartments} Abteile`));
  if (p?.definition) rows.push(...ProductEngine.summarize(p.definition, ProductEngine.evaluate(p.definition, s)));
  return rows;
}

/* ---------- 5. Eindeutiger Schlüssel (gleiche Auswahl → gleiche Endproduktnummer) ---------- */
function rackCanonical(s) {
  const keep = { ...s }; for (const k of Object.keys(keep)) if (k.startsWith('_') || k === 'preset') delete keep[k];
  keep.devices = (s.devices || []).map(d => `${d.type}@${d.u}`).sort();
  const sorted = o => Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o;
  return `${(productOf(s) || {}).id || s.model}|${JSON.stringify(sorted(keep))}`;
}
