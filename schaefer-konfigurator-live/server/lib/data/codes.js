// @ts-check
/* =====================================================================
   SCHÄFER Konfigurator Live – Codes: Datenbank ⇄ Schnittstelle
   ---------------------------------------------------------------------
   Inhalt
     1. Zweiseitige Zuordnung (codeMap): DB-Code (GROSS, englisch, SAP-tauglich) ⇄ API-Code
     2. Alle Aufzählungen: Rollen, Kontostatus, Portalstatus, Herkunft, Vorgangsstatus,
        Ereignisarten, Akteure, Produktstatus, Einmal-Link-Zweck, Medienart

   Warum zwei Schreibweisen? Die Datenbank verwendet stabile englische Codes (Vorgabe für die
   SAP-Anbindung, siehe docs/DATABASE_AND_SAP_ARCHITECTURE.md). Oberfläche und JSON-Schnittstelle
   behalten ihre bisherigen deutschen Codes, damit Browser, gespeicherte Links und Exporte
   unverändert funktionieren. Die Übersetzung geschieht ausschließlich hier.
   ===================================================================== */

/**
 * @template {string} D
 * @template {string} A
 * @param {Record<D, A>} dbToApi
 */
function codeMap(dbToApi) {
  /** @type {Record<string, D>} */
  const apiToDb = {};
  for (const [db, api] of Object.entries(dbToApi)) apiToDb[/** @type {string} */ (api)] = /** @type {D} */ (db);
  return {
    /** @param {string | null | undefined} db @returns {A} */
    api: db => { const v = dbToApi[/** @type {D} */ (db)]; if (v === undefined) throw new Error(`Unbekannter Datenbank-Code: ${db}`); return v; },
    /** @param {string | null | undefined} api @returns {D} */
    db: api => { const v = apiToDb[String(api)]; if (v === undefined) throw new Error(`Unbekannter Code: ${api}`); return v; },
    /** @param {string | null | undefined} api */
    has: api => Object.prototype.hasOwnProperty.call(apiToDb, String(api)),
    apiValues: /** @type {A[]} */ (Object.values(dbToApi)),
    dbValues: /** @type {D[]} */ (Object.keys(dbToApi)),
  };
}

export const ROLE = codeMap(/** @type {const} */ ({ ADMIN: 'admin', SALES: 'vertrieb', PRODUCT: 'produkt', TECHNICIAN: 'technik' }));
export const ACCOUNT_STATUS = codeMap(/** @type {const} */ ({ PENDING: 'wartet', ACTIVE: 'aktiv', LOCKED: 'gesperrt' }));
export const PORTAL_STATUS = codeMap(/** @type {const} */ ({ NONE: 'ohne', INVITED: 'eingeladen', ACTIVE: 'aktiv', LOCKED: 'gesperrt' }));
export const CUSTOMER_SOURCE = codeMap(/** @type {const} */ ({ SALES: 'vertrieb', SELF_SERVICE: 'selbst' }));
export const QUOTE_STATUS = codeMap(/** @type {const} */ ({
  DRAFT: 'entwurf', SUBMITTED: 'uebermittelt', IN_REVIEW: 'in_bearbeitung', CLARIFICATION: 'rueckfrage', VALIDATED: 'geprueft',
  SENT: 'angebot', ACCEPTED: 'bestellt', REJECTED: 'abgelehnt', ARCHIVED: 'archiviert',
}));
export const QUOTE_SOURCE = codeMap(/** @type {const} */ ({ CUSTOMER: 'kunde', SALES: 'vertrieb', GUEST: 'gast' }));
export const EVENT_TYPE = codeMap(/** @type {const} */ ({ CREATED: 'erstellt', CHANGED: 'geaendert', STATUS: 'status', MESSAGE: 'nachricht', NOTE: 'notiz', SHARED: 'geteilt' }));
export const ACTOR_KIND = codeMap(/** @type {const} */ ({ STAFF: 'staff', CUSTOMER: 'kunde', GUEST: 'gast', SYSTEM: 'system' }));
export const PRODUCT_STATUS = codeMap(/** @type {const} */ ({ DRAFT: 'entwurf', LIVE: 'live', ARCHIVED: 'archiviert' }));
export const TOKEN_PURPOSE = codeMap(/** @type {const} */ ({ INVITE: 'einladung', PASSWORD_RESET: 'passwort' }));
export const ASSET_KIND = codeMap(/** @type {const} */ ({ IMAGE: 'bild', MODEL: 'modell' }));

/** Abgeschlossene Vorgänge (inhaltlich gesperrt) – identisch mit quote_is_locked() in der Datenbank */
export const LOCKED_QUOTE_STATUSES = /** @type {const} */ (['SENT', 'ACCEPTED', 'REJECTED', 'ARCHIVED']);
/** Offene Vorgänge (Arbeitsliste des Vertriebs) */
export const OPEN_QUOTE_STATUSES = /** @type {const} */ (['SUBMITTED', 'IN_REVIEW', 'CLARIFICATION', 'VALIDATED']);
