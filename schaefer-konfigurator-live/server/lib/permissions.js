// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Rollen und Rechte
   ---------------------------------------------------------------------
   Inhalt
     1. ROLES: Rolle (API-Code) → Anzeigename, Erklärung, Rechte
     2. can(user, recht): darf diese Person das?

   Rechte
     team             Mitarbeiter freischalten, Rollen ändern
     kunden           eigene Kunden und den gemeinsamen Eingang sehen und pflegen
     kunden_alle      alle Kunden und Vorgänge (Verwaltung, Technik/Innendienst)
     konfigurationen  Vorgänge bearbeiten, teilen, Status ändern
     produkte         Produkte pflegen (Entwurf)   · freigabe  Produkte veröffentlichen
     medien           Bilder und 3D-Modelle hochladen · protokoll Protokoll einsehen
   Datenbank-Codes der Rollen: ADMIN, SALES, PRODUCT, TECHNICIAN (server/lib/data/codes.js).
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
