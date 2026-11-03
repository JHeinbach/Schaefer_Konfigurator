// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Produkt „IS-1 Serverrack“ aus echten ANTEROS-Daten (ohne SQL)
   ---------------------------------------------------------------------
   Inhalt
     1. rackProduktAusPim(): aus den Artikeln einer Produktreihe die Produktdefinition bauen
        • nur bestellbare Artikel (Verwendung nicht „intern“, Artikelnummer im IS-1-Schema B50…)
        • Auswahl = genau die vorhandenen Maßkombinationen und Farben (rack.allowed.combos/colors)
        • rack.articles = alle echten Bestellnummern; der Konfigurator meldet jede andere Nummer
        • Texte und Kennwerte aus dem PIM; keine erfundenen Preise, Vorlagen oder Bilder
     2. ARTIKEL_SCHEMA: Prüfung, dass die Bestellnummer des Konfigurators dem PIM-Code entspricht

   Grundlage für 3D und Regeln ist das Grundmodell is1server (rack/src, Katalog IT-Rack).
   ===================================================================== */

/** IS-1 Serverrack: B5 + Typ 0 + Breite/100 + Höhencode + Tiefe/100 + Türen + Seitenwand + Farbe (vgl. articleNumber in rack/src/11-products.js) */
export const ARTIKEL_SCHEMA = /^B50(\d)(\d\d)(\d\d)(\d)(\d)([02])([05])$/;
export const PRODUKT_ID = 'rack-is1-anteros';
// Höhe (mm) → Höheneinheiten nach Katalog; das PIM liefert beides, die HE aus dem PIM gewinnt
const HE_AUS_HOEHE = { 1200: 25, 2000: 43, 2200: 47 };

/**
 * @param {{ basis: Record<string, any>, reihe?: { code: string, name?: string, titel?: string, beschreibung?: string } | null,
 *   artikel: { code: string, name: string, parameter: Record<string, any>, attributes: Record<string, { label: string, wert: string }>, aktiv?: boolean }[], datum?: string }} e
 * @returns {{ definition: Record<string, any>, artikel: string[], uebersprungen: { code: string, grund: string }[] }}
 */
export function rackProduktAusPim({ basis, reihe = null, artikel, datum = new Date().toISOString().slice(0, 10) }) {
  /** @type {{ code: string, grund: string }[]} */
  const uebersprungen = [];
  const echt = [];
  for (const a of artikel) {
    const p = a.parameter || {}, attr = (/** @type {string} */ k) => String(a.attributes?.[k]?.wert || '').trim().toLowerCase();
    if (a.aktiv === false) { uebersprungen.push({ code: a.code, grund: 'nicht mehr aktiv' }); continue; }
    if (attr('SCHAEFERITCore/verwendung') === 'intern') { uebersprungen.push({ code: a.code, grund: 'Verwendung intern' }); continue; }
    const m = ARTIKEL_SCHEMA.exec(a.code);
    if (!m) { uebersprungen.push({ code: a.code, grund: 'Artikelnummer nicht im Schema IS-1 Serverrack' }); continue; }
    const w = Number(p.breite_mm), h = Number(p.hoehe_mm), d = Number(p.tiefe_mm), ral = String(p.ral || '');
    const he = Number(p.hoeheneinheiten) || HE_AUS_HOEHE[/** @type {1200} */ (h)];
    if (!w || !h || !d || !he || !['7035', '9005'].includes(ral)) { uebersprungen.push({ code: a.code, grund: 'Maße, Höheneinheiten oder Farbe fehlen' }); continue; }
    // Gegenprobe: Breite und Tiefe in der Nummer müssen zu den Parametern passen
    if (Number(m[1]) * 100 !== w || Number(m[3]) * 100 !== d || (m[7] === '5') !== (ral === '9005')) { uebersprungen.push({ code: a.code, grund: 'Artikelnummer passt nicht zu den Maßen/der Farbe im PIM' }); continue; }
    echt.push({ code: a.code, w, he, d, ral, seitenwand: m[6] === '2' });
  }
  const uniq = (/** @type {number[]} */ xs) => [...new Set(xs)].sort((x, y) => x - y);
  const combos = [...new Map(echt.map(e => [`${e.w}/${e.he}/${e.d}`, [e.w, e.he, e.d]])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const def = structuredClone(basis);
  def.id = PRODUKT_ID;
  def.name = 'IS-1 Serverrack';
  def.herkunft = 'echt';
  def.tagline = reihe?.titel || reihe?.name || 'Serverschrank IS-1 – Ausführungen laut ANTEROS';
  def.description = reihe?.beschreibung || '';
  def.images = [];
  const ip = [...new Set(artikel.map(a => a.parameter?.schutzart).filter(Boolean))];
  const last = [...new Set(artikel.map(a => a.parameter?.max_belastung_kg).filter(Boolean))];
  def.facts = [
    { label: 'Ausführungen', value: `${echt.length} Artikel` },
    { label: 'Farben', value: uniq(echt.map(e => Number(e.ral))).map(r => `RAL ${r}`).join(' / ') },
    ...(ip.length === 1 ? [{ label: 'Schutzart', value: String(ip[0]) }] : []),
    ...(last.length === 1 ? [{ label: 'Belastbarkeit', value: `${last[0]} kg` }] : []),
  ];
  def.sources = [{ title: 'ANTEROS-Export', date: datum }];
  def.pricing = { ...(def.pricing || {}), source: 'Preise auf Anfrage – im ANTEROS-Export ist kein Listenpreis gepflegt' };
  def.rack = {
    ...def.rack, model: 'is1server', presets: [], prices: {},
    allowed: { widths: uniq(echt.map(e => e.w)), hes: uniq(echt.map(e => e.he)), depths: uniq(echt.map(e => e.d)), colors: [...new Set(echt.map(e => e.ral))].sort(), ntVariants: [], combos },
    articles: echt.map(e => e.code).sort(),
    priceNote: 'Preise auf Anfrage',
  };
  return { definition: def, artikel: echt.map(e => e.code), uebersprungen };
}
