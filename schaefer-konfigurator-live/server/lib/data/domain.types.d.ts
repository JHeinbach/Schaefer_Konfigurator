/* =====================================================================
   SCHÄFER Konfigurator Live – Fachliche Typen und JSONB-Strukturen
   ---------------------------------------------------------------------
   Inhalt
     1. Produktdefinition (products.draft, product_versions.definition) – Format der Regel-Engine
     2. JSONB-Spalten des Katalogs: ComponentSpecs, CharacteristicMetadata, ValueSpecs, RuleConditionPayload
     3. JSONB-Spalten der Angebote: UiConfigState, CalculationSnapshot, QuoteItemDetails, GuestContact, BillingAddress
     4. Ergebnis der Regel-Engine (shared/engine.js → evaluate)
     5. Angemeldete Person (Actor) und Medien

   Beispiele mit echten Werten stehen in docs/DATABASE_AND_SAP_ARCHITECTURE.md, Abschnitt „JSONB“.
   ===================================================================== */

/* 1. Produktdefinition */
/** Bedingung: Merkmal c hat einen der Werte (in) / keinen der Werte (notIn) / liegt in Grenzen */
export interface Condition { c: string; in?: Array<string | number>; notIn?: Array<string | number>; min?: number; max?: number; filled?: boolean }
/** Wirkung einer Regel auf Merkmal c */
export interface Effect { c: string; only?: Array<string | number>; not?: Array<string | number>; set?: string | number; min?: number; max?: number; hide?: boolean }
export interface Rule { id?: string; message: string; when: Condition[]; then: Effect | Effect[]; enabled?: boolean }
export interface CharacteristicValue { id: string; name?: string; code?: string; default?: boolean; [attribute: string]: unknown }
export interface Characteristic {
  id: string; name: string; group?: string; type?: 'choice' | 'quantity' | 'text'; display?: string; sapName?: string;
  default?: string | number; unit?: string; min?: number; max?: number; step?: number; values?: CharacteristicValue[];
  showIf?: Condition[]; showIfMessage?: string; neutral?: string | number; affectsNumber?: boolean; scene?: boolean;
  internal?: boolean; help?: string; code?: string; liveAnim?: string; maxLength?: number;
}
export interface VariantRow { v: Record<string, string | string[]>; sap?: string; shop?: string; text?: string; price?: number | null; weight?: number; note?: string }
export interface Position {
  id: string; role?: 'main' | 'option'; name?: string; group?: string; qty?: number | string; keys?: string[];
  rows?: VariantRow[]; when?: Condition[]; sap?: string; shop?: string; text?: string; price?: number | null;
  restrict?: boolean; missing?: 'ignore'; missingMessage?: string;
}
/** Montage: Millimeter/Grad im Koordinatensystem des Ziel-Verbindungspunkts. Leerer parent = Produktursprung. */
export interface GlbMount {
  parent?: string; targetNode?: string; sourceNode?: string; replaceNode?: string; origin?: 'file' | 'center';
  position?: [number, number, number]; rotation?: [number, number, number]; scale?: number;
}
/** Eine GLB-Datei als konfigurationsabhängiges Bauteil oder exklusive Variante einer Gruppe. */
export interface GlbComponent {
  id: string; label: string; slot?: string; when?: Condition[]; positionId?: string; mount?: GlbMount;
  model: { type: 'glb'; assetId?: string; url?: string; urlUltra?: string; scale?: number; [k: string]: unknown };
}
export interface ProductModel {
  type: string; builder?: string; params?: Record<string, unknown>; components?: GlbComponent[]; [k: string]: unknown;
}
export interface ProductDefinition {
  schema: 1; id: string; name: string; family?: string; category?: string; brand?: string; tagline?: string; description?: string;
  facts?: Array<{ label: string; value: string }>; dataStatus?: string; sources?: Array<{ title: string; url?: string; date?: string }>;
  images?: string[]; groups?: Array<{ id: string; name: string }>; characteristics: Characteristic[]; rules: Rule[]; positions: Position[];
  pricing?: { currency?: string; vat?: number; source?: string }; numbering?: { prefix?: string; typeKey?: string; typeKeyPrefix?: string; typeKeyOrder?: string[] };
  model?: ProductModel; presets?: Array<{ id: string; name: string; description?: string; values: Record<string, string | number> }>;
  /** Anordnung im Konfigurator (shared/anordnung.js): Reihenfolge, Bezeichnungen, Ausgeblendetes, eigene Hinweise */
  anordnung?: Record<string, unknown>;
  /** SAP-Stammdaten (Vorschlag, shared/sap-stammdaten.js → sapProduktangaben): KMAT, Variantenklasse, Produkthierarchie, Merkmalsnamen */
  sap?: { status: 'vorschlag' | 'angelegt'; kmat: string; klasse: string; klassenart: string; produkthierarchie: string; materialgruppe: string; variantentabelle?: string; merkmale: string[] };
  /** Nur in data/seed/products/*.json: Startzustand und Reihenfolge bei der Erstbefüllung */
  _seedStatus?: 'live' | 'offline' | 'entwurf'; _sort?: number;
  /** Datenherkunft der Startdatei (Migration 0016): echt = aus echten Unterlagen */
  _herkunft?: 'echt' | 'generiert'; herkunft?: 'echt' | 'generiert';
  /** Laufzeitangaben (nicht gespeichert) */
  _version?: number; _draft?: boolean; _publishedAt?: string;
}

/* 2. Katalog-JSONB */
/** components.specs */
export interface ComponentSpecs { weight_kg?: number; products?: string[]; [k: string]: unknown }
/** product_characteristics.metadata – alle Darstellungsangaben eines Merkmals */
export interface CharacteristicMetadata { display?: string; help?: string; showIf?: Condition[]; neutral?: string | number; scene?: boolean; liveAnim?: string; code?: string; [k: string]: unknown }
/** product_characteristic_values.specs – technische Attribute eines Werts (z. B. ral, lock, w) */
export type ValueSpecs = Record<string, unknown>;
/** compatibility_rules.condition_payload */
export interface RuleConditionPayload { when?: Condition[]; showIf?: Condition[]; then: Effect[]; rule_index?: number }

/* 3. Angebots-JSONB */
/** quotes.ui_config_state – genügt, um die Konfiguration 1:1 im Konfigurator zu öffnen */
export interface UiConfigState { productId: string; productVersion: number | null; values: Record<string, string | number>; quantity: number }
/** Eine Stücklistenzeile der Engine (Preise in Euro für die Anzeige, *Cents für Berechnungen) */
export interface BomLine {
  pos: string; role: 'main' | 'option'; group: string; sap: string; shop: string; text: string; qty: number;
  unit: number | null; total: number | null; listUnit: number | null; listUnitCents: number | null; unitCents: number | null; totalCents: number | null;
  weight?: number | null; missing?: boolean; variant?: Record<string, string | string[]> | null;
}
export interface Bom { lines: BomLine[]; net: number; netCents: number; complete: boolean; gross: number; grossCents: number; vat: number; currency: string; mainMissing: boolean; discount: number }
export interface Numbers { canonical: string; base: string; typeKey: string; endNumber: string; configuredNumber: string; isCatalogItem: boolean }
export interface SummaryRow { group: string; c: string; name: string; value: string | number; valueName: string; sapName: string; code: string | number }
/** quotes.calculation_snapshot – Ergebnis der Engine beim Speichern (Anzeige, Verlauf, Export) */
export interface CalculationSnapshot {
  productName?: string; version?: number | null; technicalRows?: SummaryRow[];
  rows?: Array<{ g: string; n: string; v: string; c: string; val: string | number; code: string | number }>;
  bom?: Bom; numbers?: Numbers; adjustments?: Adjustment[]; problems?: Problem[];
  /** Nur bei Entwurfsprodukten (product_version NULL): eingefrorene Definition */
  definition?: ProductDefinition;
}
/** quote_items.configuration_details */
export interface QuoteItemDetails { position_key?: string; variant_values?: Record<string, string | string[]> | null; source?: 'table' | 'fixed' | 'missing'; legacy?: boolean }
/** quotes.contact – Gast-Anfrage */
export interface GuestContact { name: string; unternehmen?: string; email: string; telefon?: string; plz?: string; ort?: string }
/** customers.billing_address */
export interface BillingAddress { street?: string; postal_code?: string; city?: string; country?: string }

/* 4. Engine-Ergebnis */
export interface Adjustment { c: string; from: string | number; to: string | number; reason: string; hidden?: boolean }
export interface Problem { level: 'fehler' | 'hinweis'; message: string }
export interface Evaluation { values: Record<string, string | number>; state: Record<string, unknown>; adjustments: Adjustment[]; valid: boolean; problems: Problem[]; bom: Bom; numbers: Numbers }

/* 5. Personen und Medien */
/** bereiche: Konfiguratoren, die die Person sehen darf (Verwaltung immer beide); bereich: betrieb | rack | beide */
export interface StaffActor { kind: 'staff'; id: string; name: string; email: string; role: string; roleName: string; perms: string[]; bereiche?: ('betrieb' | 'rack')[]; bereich?: string }
export interface CustomerActor { kind: 'kunde'; id: string; name: string; firma: string; email: string; kundennummer: string; rabatt: number; ownerId: string | null }
export interface GuestActor { kind: 'gast'; id: null; name: string }
export type Actor = StaffActor | CustomerActor | GuestActor;
export type AssetVariants = Record<string, { key: string; size: number; mime: string; w?: number; h?: number; sha256?: string }>;
export type AssetReport = Record<string, unknown> & { bauteile?: string[]; materialien?: string[]; animationen?: string[] };
