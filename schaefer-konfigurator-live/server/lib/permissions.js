// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Rollen und Rechte
   ---------------------------------------------------------------------
   Inhalt
     1. ROLES: Rolle (API-Code) → Anzeigename, Erklärung, Rechte
     2. can(user, recht): darf diese Person das?
     3. Bereiche: AREAS, areasOf(rolle, bereich), canArea(user, bereich) – welcher Konfigurator

   Rechte
     team             Mitarbeiter freischalten, Rollen ändern
     kunden           eigene Kunden und den gemeinsamen Eingang sehen und pflegen
     kunden_alle      alle Kunden und Vorgänge (Verwaltung, Technik/Innendienst)
     konfigurationen  Vorgänge bearbeiten, teilen, Status ändern
     produkte         Produkte pflegen (Entwurf)   · freigabe  Produkte veröffentlichen
     medien           Bilder und 3D-Modelle hochladen · protokoll Protokoll einsehen
   Datenbank-Codes der Rollen: ADMIN, SALES, PRODUCT, TECHNICIAN (server/lib/data/codes.js).

   Bereiche (Migration 0011): Jede Person arbeitet für Betriebseinrichtungen (/intern), IT Systems
   (/rack/intern) oder beide. Die Verwaltung sieht immer beide. Rolle und Bereich ergänzen sich:
   die Rolle sagt, WAS jemand darf, der Bereich, WO (welche Produkte und Konfigurationen).
   ===================================================================== */

export const ROLES = {
  admin:    { name: 'Verwaltung', hint: 'Alle Rechte: Team freischalten, Zugangscodes, alle Kunden und Konfigurationen, Produkte, Protokoll.', can: ['team', 'zugang', 'kunden_alle', 'kunden', 'konfigurationen', 'produkte', 'freigabe', 'medien', 'protokoll'] },
  produkt:  { name: 'Produktmanagement', hint: 'Produkte anlegen, pflegen und veröffentlichen. Keine Kundendaten.', can: ['produkte', 'freigabe', 'medien'] },
  vertrieb: { name: 'Vertrieb', hint: 'Eigene Kunden und deren Konfigurationen; neue Anfragen übernehmen.', can: ['kunden', 'konfigurationen'] },
  technik:  { name: 'Technik / Innendienst', hint: 'Alle Kunden und Konfigurationen technisch prüfen und bearbeiten; keine Team- und Produktverwaltung.', can: ['kunden_alle', 'kunden', 'konfigurationen'] },
};

/**
 * @param {{ kind: string, role?: string } | null | undefined} user
 * @param {string} perm
 */
export const can = (user, perm) => !!(user && user.kind === 'staff' && user.role && /** @type {Record<string, { can: string[] }>} */ (ROLES)[user.role]?.can.includes(perm));

/* 3. Bereiche */
export const AREAS = {
  betrieb: { name: 'Betriebseinrichtungen', hint: 'Nur der Konfigurator Betriebseinrichtungen (/intern): Spinde, Werkstatt- und Büroschränke.' },
  rack:    { name: 'IT Systems', hint: 'Nur der Konfigurator IT Systems (/rack/intern): Serverracks, Netzwerkschränke, Kühlung.' },
  beide:   { name: 'Beide Konfiguratoren', hint: 'Betriebseinrichtungen und IT Systems. Die Verwaltung hat immer beide.' },
};
/** Bereiche, die eine Person sehen darf @param {string} role API-Code der Rolle @param {string | null | undefined} area Wert aus profiles.staff_area @returns {('betrieb' | 'rack')[]} */
export const areasOf = (role, area) => (role === 'admin' || !area || area === 'beide') ? ['betrieb', 'rack'] : area === 'rack' ? ['rack'] : ['betrieb'];
/**
 * @param {{ kind: string, bereiche?: string[] } | null | undefined} user
 * @param {string} area 'betrieb' oder 'rack'
 */
export const canArea = (user, area) => !!(user && user.kind === 'staff' && (user.bereiche || ['betrieb', 'rack']).includes(area === 'rack' ? 'rack' : 'betrieb'));
