/* =====================================================================
   Echte Produktfotos – gemeinsam für Server, Mitarbeiterbereich und beide Konfiguratoren
   ---------------------------------------------------------------------
   Inhalt
     1. Fotos: SCHÄFER-Studioaufnahmen je Produkt (Freisteller, geschlossen/offen) – productPhotos()
     2. Bild der Produktübersicht – produktBild(): welches Bild ein Produkt überall zeigt

   Reihenfolge (überall gleich, damit Übersicht, Konfigurator und Produktwelt dasselbe zeigen):
     im Bearbeiten-Modus gewähltes Produktbild → bewusst gewähltes Titelbild → eigene Produktbilder
     (z. B. aus ANTEROS) → echtes Studiofoto des Grundmodells → automatisch erstelltes 3D-Titelbild.
   Die Fotos liegen in public/assets/img/fotos (von schaefer-betriebseinrichtungen.com bzw.
   schaefer-it-systems.de, als WebP freigestellt).
   ===================================================================== */

/* ---------- 1. Fotos ---------- */
const F = n => `/assets/img/fotos/${n}.webp`;
/** Produkt → eigene Fotos (geschlossen, geöffnet, weitere Ausführungen) – geht vor den Familienfotos @type {Record<string, string[]>} */
const PRODUKT_FOTOS = { 'kleiderspind-ba26': ['spind-sitzbank', 'spind-sitzbank-offen', 'spind-sockel-4', 'spind-fuesse'] };
/** Grundmodell (Rack-Konfigurator) → Fotoname */
export const RACK_PHOTOS = { is1server: 'rack-server', is1network: 'rack-netzwerk', is1colo: 'rack-colocation', is1ip54: 'rack-ip54', px: 'rack-px', nt: 'rack-nt' };
// Je Familie mehrere Motive: gleiche Familien zeigen abwechselnd verschiedene Fotos (Paar = geschlossen, offen).
// Ohne passendes Foto (Registratur, Container, Lochblech …) bleibt das 3D-Titelbild – lieber das echte Produkt als ein ähnliches.
/** @type {Array<[RegExp, string[][] | null]>} */
const FAMILIES = [
  [/spind|garderobe/, [['spind-sockel', 'spind-sitzbank-offen'], ['spind-sitzbank', 'spind-sitzbank-offen'], ['spind-fuesse', 'spind-sockel-4'], ['spind-2-abteile', 'spind-sockel']]],
  [/umwelt|gefahrstoff/, [['umweltschrank', 'umweltschrank-t30'], ['umweltschrank-t30', 'umweltschrank']]],
  [/registratur|container|lochblech|regal/, null],
  [/werkstattschrank|materialschrank|magazinschrank|stahlschrank|werkstatt-/, [['materialschrank', 'materialschrank-offen'], ['fluegeltuerschrank', 'fluegeltuerschrank-offen']]],
  [/büroschrank|bueroschrank|aktenschrank|flügeltür|fluegeltuer/, [['fluegeltuerschrank', 'fluegeltuerschrank-offen']]],
];
/**
 * Echte Fotos eines Produkts (erstes = geschlossen, zweites = offen); leer, wenn es kein passendes gibt.
 * @param {{ id?: string, name?: string, category?: string, rackModel?: string, external?: string }} item
 * @param {Record<string, number>} [seen] Zähler je Familie (abwechselnde Motive)
 * @returns {string[]}
 */
export function productPhotos(item, seen = {}) {
  if (item.id && Object.hasOwn(PRODUKT_FOTOS, item.id)) return PRODUKT_FOTOS[item.id].map(F);
  if (item.rackModel && RACK_PHOTOS[item.rackModel]) { const n = RACK_PHOTOS[item.rackModel]; return item.rackModel === 'nt' ? [F(n)] : [F(n), F(n + '-offen')]; }
  if (item.external === '/rack') return [F('rack-server'), F('rack-server-offen')];
  if (item.external === '/') return [F('spind-sitzbank'), F('materialschrank-offen')];
  const t = `${item.name || ''} ${item.category || ''}`.toLowerCase();
  for (const [re, pairs] of FAMILIES) {
    if (!re.test(t)) continue;
    if (!pairs) return [];
    const k = String(re), i = seen[k] || 0; seen[k] = i + 1;
    return pairs[i % pairs.length].map(F);
  }
  return [];
}

/* ---------- 2. Bild der Produktübersicht ---------- */
/**
 * @param {{ produktbild?: string | null, cover?: { url: string, auto?: boolean } | null, images?: string[], rackModel?: string }} p
 * @returns {{ url: string | null, art: 'gewaehlt' | 'titelbild' | 'produktbild' | 'foto' | 'automatisch' | 'keins' }}
 */
export function produktBild(p) {
  if (p.produktbild) return { url: p.produktbild, art: 'gewaehlt' };
  if (p.cover && p.cover.url && !p.cover.auto) return { url: p.cover.url, art: 'titelbild' };
  if (p.images && p.images[0]) return { url: p.images[0], art: 'produktbild' };
  // Nur exakte Fotos des Grundmodells – Familienfotos (ähnliche Schränke) zeigt die Produktwelt, nicht die Übersicht
  if (p.rackModel && RACK_PHOTOS[p.rackModel]) return { url: F(RACK_PHOTOS[p.rackModel]), art: 'foto' };
  if (p.cover && p.cover.url) return { url: p.cover.url, art: 'automatisch' };
  return { url: null, art: 'keins' };
}
