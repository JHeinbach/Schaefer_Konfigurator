// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Zubehör aus ANTEROS in Konfigurationsgruppen einordnen (ohne SQL)
   ---------------------------------------------------------------------
   Inhalt
     1. KATEGORIEN: Konfigurationsgruppen des Rack-Konfigurators (Schlüssel wie CATS in rack/src/11-products.js)
     2. REGELN: Stichwörter im Artikelnamen → Kategorie und Untergruppe (erste passende Regel gilt)
     3. gruppeVorschlagen(name, text): Einordnung nach den Regeln; ohne Treffer „Weiteres Zubehör“ (offen)
     4. gruppePruefen(): Eingabe aus Verwaltung/KI prüfen

   Die Einordnung von Hand oder per KI (Tabelle pim_accessory_groups) hat immer Vorrang vor diesen Regeln.
   Neue Stichwörter hier ergänzen – sie gelten sofort für alle noch nicht von Hand eingeordneten Artikel.
   ===================================================================== */

/** @type {Record<string, string>} */
export const KATEGORIEN = {
  acc: 'Rack-Systemzubehör', inner: '19"-Innenausbau', cable: 'Kabelmanagement', power: 'IT-Power', cooling: 'Cooling',
  monitor: 'Monitoring', security: 'Security', contain: 'Einhausung', network: 'Netzwerktechnik',
};
export const OFFEN = { cat: 'acc', sub: 'Weiteres Zubehör' };

/** @type {[RegExp, string, string][]} */
const REGELN = [
  [/steckdose|\bpdu\b|stromverteil|stromleiste|netzleiste/, 'power', 'Steckdosenleisten'],
  [/\busv\b|unterbrechungsfrei/, 'power', 'USV'],
  [/fachb|schubl/, 'inner', 'Fachböden'],
  [/blindbl|blindplatte|kabeleinführbl/, 'inner', 'Blindplatten'],
  [/leuchte|beleuchtung/, 'inner', 'Beleuchtung'],
  [/gleitsch|montagewinkel|befestigungsset|schraubenset|käfigmutter/, 'inner', 'Befestigung'],
  [/schott|luftführ/, 'inner', 'Luftführung'],
  [/rangierp|rangier|ranigerdurchf|kabelmanager 19|ül-abl|überlängen/, 'cable', 'Horizontal'],
  [/bügelschelle|kabelabfang|c-profilschiene/, 'cable', 'Kabelabfangung'],
  [/klett|kabelbinder|kabelclip/, 'cable', 'Zubehör'],
  [/kabelführungsbügel|kabelrinne|kabelsprosse|kabelmanager|kabeltrasse|kabelkanal/, 'cable', 'Vertikal'],
  [/lüfter|thermostat|kühl|cooler|klima/, 'cooling', 'Luftkühlung'],
  [/potentialausgleich|erdung|leiteranschlussklemme/, 'acc', 'Erdung'],
  [/anreih|dachverbinder/, 'acc', 'Anreihung'],
  [/lenkrolle|rackrolle|sockel|\bboden\b|nivellier|bodenblech/, 'acc', 'Bodengruppen'],
  [/systemstr|systemprofil|trennwand|lochwinkel|profilschiene/, 'inner', '19"-Ebenen'],
  [/türkontakt|sensor|fühler|melder/, 'monitor', 'Sensoren'],
  [/schloss|schließ|zylinder|schwenkhebel|e-lock/, 'security', 'Türschließsysteme'],
  [/\btür|seitenwand|rückwand|\bdach/, 'acc', 'Verkleidungsteile'],
  [/kranöse|transport/, 'acc', 'Transport'],
];

/** @param {string} name @param {string} [text] @returns {{ cat: string, sub: string, offen: boolean }} */
export function gruppeVorschlagen(name, text = '') {
  const n = String(name || '').toLowerCase();
  for (const [re, cat, sub] of REGELN) if (re.test(n)) return { cat, sub, offen: false };
  // Der Beschreibungstext hilft nur, wenn der Name nichts hergibt (erste Zeile = meist der Name in Langform)
  const t = String(text || '').toLowerCase().split('\n')[0];
  if (t && t !== n) for (const [re, cat, sub] of REGELN) if (re.test(t)) return { cat, sub, offen: false };
  return { ...OFFEN, offen: true };
}

/** @param {{ cat?: unknown, sub?: unknown }} g @returns {{ cat: string, sub: string } | null} */
export function gruppePruefen(g) {
  const cat = String(g?.cat || '').trim(), sub = String(g?.sub || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80);
  return KATEGORIEN[cat] && sub ? { cat, sub } : null;
}
