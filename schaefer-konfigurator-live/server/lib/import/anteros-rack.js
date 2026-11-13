// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Produkt aus echten ANTEROS-Daten (ohne SQL)
   ---------------------------------------------------------------------
   Inhalt
     1. rackProduktAusPim(): aus den Artikeln einer Produktreihe die Produktdefinition bauen
        • nur bestellbare Artikel (Verwendung nicht „intern“), deren Bestellnummer es als Ausführung des Grundmodells gibt
          (Prüfung „passt“: Standard ist das Schema IS-1 Serverrack; die Verwaltung übergibt die Prüfung der Rack-Engine
          für jedes Grundmodell – rackVariante in server/lib/rack-engine.js)
        • Auswahl = genau die vorhandenen Maßkombinationen und Farben (rack.allowed.combos/colors)
        • rack.articles = alle echten Bestellnummern; der Konfigurator meldet jede andere Nummer
        • Texte und Kennwerte aus dem PIM; Preise nur, wenn ANTEROS Listenpreise liefert (rack.prices), sonst „auf Anfrage“
        • Produktbilder (images) aus den Bildern der bestellbaren Ausführungen, die schon im eigenen Speicher liegen (bilder)
        • SAP-Angaben (definition.sap: KMAT, Klasse, Produkthierarchie, Merkmalsnamen) aus shared/sap-stammdaten.js, wenn für das
          Grundmodell festgelegt (bisher IS-1 Serverrack) – Vorschlag, siehe docs/SAP-KONFIGURATOR-GRUNDLAGE.md
     2. ARTIKEL_SCHEMA: Bestellnummer IS-1 Serverrack (Standardprüfung ohne Rack-Engine, z. B. tools/catalog/anteros-rack.mjs)

   Grundlage für 3D und Regeln ist das Grundmodell (rack/src, Katalog IT-Rack).
   ===================================================================== */
import { sapProduktangaben } from '../../../shared/sap-stammdaten.js';

/** IS-1 Serverrack: B5 + Typ 0 + Breite/100 + Höhencode + Tiefe/100 + Türen + Seitenwand + Farbe (vgl. articleNumber in rack/src/11-products.js) */
export const ARTIKEL_SCHEMA = /^B50(\d)(\d\d)(\d\d)(\d)(\d)([02])([05])$/;
export const PRODUKT_ID = 'rack-is1-anteros';
/** Standardprüfung ohne Rack-Engine: Schema IS-1 Serverrack, Breite/Tiefe/Farbe in der Nummer müssen zu den PIM-Werten passen
    @param {string} code @param {{ w: number, d: number, ral: string }} m */
export function passtIs1Server(code, m) {
  const x = ARTIKEL_SCHEMA.exec(code);
  return !!x && ['7035', '9005'].includes(m.ral) && Number(x[1]) * 100 === m.w && Number(x[3]) * 100 === m.d && (x[7] === '5') === (m.ral === '9005');
}
// Höhe (mm) → Höheneinheiten nach Katalog; das PIM liefert beides, die HE aus dem PIM gewinnt
const HE_AUS_HOEHE = { 1200: 25, 2000: 43, 2200: 47 };

/**
 * @param {{ basis: Record<string, any>, reihe?: { code: string, name?: string, titel?: string, beschreibung?: string } | null,
 *   artikel: { code: string, name: string, parameter: Record<string, any>, attributes: Record<string, { label: string, wert: string }>, aktiv?: boolean }[], datum?: string,
 *   produktId?: string, name?: string, passt?: (code: string, m: { w: number, he: number, d: number, ral: string }) => unknown, preise?: Record<string, number>,
 *   bilder?: Record<string, string[]> }} e
 *   bilder: eigene Bildadressen (/media/<id>/bild) je Bestellnummer; leer = keine Produktbilder
 *   preise: Listenpreise netto je Bestellnummer (Schränke und Zubehör); leer = Preise auf Anfrage
 * @returns {{ definition: Record<string, any>, artikel: string[], uebersprungen: { code: string, grund: string }[] }}
 */
export function rackProduktAusPim({ basis, reihe = null, artikel, datum = new Date().toISOString().slice(0, 10), produktId = PRODUKT_ID, name = 'IS-1 Serverrack', passt = passtIs1Server, preise = {}, bilder = {} }) {
  /** @type {{ code: string, grund: string }[]} */
  const uebersprungen = [];
  const echt = [];
  for (const a of artikel) {
    const p = a.parameter || {}, attr = (/** @type {string} */ k) => String(a.attributes?.[k]?.wert || '').trim().toLowerCase();
    if (a.aktiv === false) { uebersprungen.push({ code: a.code, grund: 'nicht mehr aktiv' }); continue; }
    if (attr('SCHAEFERITCore/verwendung') === 'intern') { uebersprungen.push({ code: a.code, grund: 'Verwendung intern' }); continue; }
    const w = Number(p.breite_mm), h = Number(p.hoehe_mm), d = Number(p.tiefe_mm), ral = String(p.ral || '');
    const he = Number(p.hoeheneinheiten) || HE_AUS_HOEHE[/** @type {1200} */ (h)];
    if (!w || !h || !d || !he || !ral) { uebersprungen.push({ code: a.code, grund: 'Maße, Höheneinheiten oder Farbe fehlen' }); continue; }
    // Gegenprobe: Die Bestellnummer muss es mit diesen Maßen und dieser Farbe als Ausführung des Grundmodells geben
    if (!passt(a.code, { w, he, d, ral })) { uebersprungen.push({ code: a.code, grund: 'Artikelnummer passt zu keiner Ausführung des Grundmodells mit diesen Maßen/dieser Farbe' }); continue; }
    echt.push({ code: a.code, w, he, d, ral });
  }
  const uniq = (/** @type {number[]} */ xs) => [...new Set(xs)].sort((x, y) => x - y);
  const combos = [...new Map(echt.map(e => [`${e.w}/${e.he}/${e.d}`, [e.w, e.he, e.d]])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const def = structuredClone(basis);
  def.id = produktId;
  def.name = name;
  def.herkunft = 'echt';
  def.tagline = reihe?.titel || reihe?.name || (produktId === PRODUKT_ID ? 'Serverschrank IS-1 – Ausführungen laut ANTEROS' : `${name} – Ausführungen laut ANTEROS`);
  def.description = reihe?.beschreibung || '';
  // Bilder der bestellbaren Ausführungen, Reihenfolge nach Bestellnummer, ohne Doppelte, höchstens 8
  def.images = [...new Set(echt.map(e => e.code).sort().flatMap(c => (bilder[c] || []).filter(u => /^\/media\/[a-z0-9]{6,30}\/bild$/.test(u))))].slice(0, 8);
  const ip = [...new Set(artikel.map(a => a.parameter?.schutzart).filter(Boolean))];
  const last = [...new Set(artikel.map(a => a.parameter?.max_belastung_kg).filter(Boolean))];
  def.facts = [
    { label: 'Ausführungen', value: `${echt.length} Artikel` },
    { label: 'Farben', value: uniq(echt.map(e => Number(e.ral))).map(r => `RAL ${r}`).join(' / ') },
    ...(ip.length === 1 ? [{ label: 'Schutzart', value: String(ip[0]) }] : []),
    ...(last.length === 1 ? [{ label: 'Belastbarkeit', value: `${last[0]} kg` }] : []),
  ];
  def.sources = [{ title: 'ANTEROS-Export', date: datum }];
  // Preise: nur Bestellnummern dieses Produkts (Schränke) und mitgelieferte Zubehörpreise; nie erfunden
  const codes = new Set(echt.map(e => e.code));
  const prices = Object.fromEntries(Object.entries(preise).filter(([, v]) => Number.isFinite(Number(v)) && Number(v) >= 0).map(([k, v]) => [k, Math.round(Number(v) * 100) / 100]).sort(([a], [b]) => String(a).localeCompare(String(b))));
  const hatPreise = Object.keys(prices).some(k => codes.has(k));
  def.pricing = { ...(def.pricing || {}), source: hatPreise ? 'Listenpreise netto aus ANTEROS' : 'Preise auf Anfrage – im ANTEROS-Export ist kein Listenpreis gepflegt' };
  def.rack = {
    ...def.rack, model: basis.rack.model, presets: [], prices,
    allowed: { widths: uniq(echt.map(e => e.w)), hes: uniq(echt.map(e => e.he)), depths: uniq(echt.map(e => e.d)), colors: [...new Set(echt.map(e => e.ral))].sort(), ntVariants: [], combos },
    articles: echt.map(e => e.code).sort(),
    priceNote: hatPreise ? '' : 'Preise auf Anfrage',
  };
  const sap = sapProduktangaben(String(basis.rack.model || ''));
  if (sap) def.sap = sap; else delete def.sap;
  return { definition: def, artikel: echt.map(e => e.code), uebersprungen };
}
