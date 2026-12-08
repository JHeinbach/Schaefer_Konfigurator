/* =====================================================================
   SCHÄFER Konfigurator Live – Datenbanktypen (Spiegel von supabase/migrations/*.sql)
   ---------------------------------------------------------------------
   Inhalt
     1. Grundtypen: Uuid, Timestamp, Numeric (pg liefert NUMERIC als Text – nie als Gleitkommazahl!)
     2. Aufzählungen (CHECK-Werte)
     3. Tabellen: Row (gelesen) je Tabelle
     4. Sichten: v_sap_quote_export, v_sap_quote_characteristics, v_catalog_data_issues
     5. Funktionen (RPC): save_quote_atomic, catalog_sync_projection, next_quote_number

   Pflege: Jede Schemaänderung (neue Migration) hier nachtragen. tests/database-types.test.mjs
   vergleicht diese Datei mit dem tatsächlichen Schema (information_schema) und schlägt bei
   jeder Abweichung fehl. JSONB-Strukturen sind in domain.types.d.ts beschrieben.
   ===================================================================== */
import type { ComponentSpecs, UiConfigState, RuleConditionPayload, CalculationSnapshot, BillingAddress, GuestContact,
  ProductDefinition, QuoteItemDetails, CharacteristicMetadata, ValueSpecs, AssetVariants, AssetReport } from './domain.types.js';

/* 1. Grundtypen */
export type Uuid = string;
/** ISO-Zeitpunkt; pg/PGlite liefern Date-Objekte */
export type Timestamp = Date | string;
/** NUMERIC als exakte Dezimalzahl in Textform, z. B. "1299.00" */
export type Numeric = string;
/** BIGINT: pg liefert Text, PGlite Zahl – im Service-Layer immer mit Number() lesen */
export type BigIntValue = string | number;
/** Herkunft des Titelbilds (Migration 0010): automatisch gerendert oder gewählt, von wem, wann */
export type CoverMeta = { auto?: boolean; v?: number; by?: string; at?: string };

/* 2. Aufzählungen */
export type RoleCode = 'ADMIN' | 'SALES' | 'PRODUCT' | 'TECHNICIAN';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'LOCKED';
export type PortalStatus = 'NONE' | 'INVITED' | 'ACTIVE' | 'LOCKED';
export type CustomerSource = 'SALES' | 'SELF_SERVICE';
export type ProductArea = 'betrieb' | 'rack';
/** Bereich einer Person aus Migration 0011 (beide = beide Konfiguratoren) */
export type StaffArea = ProductArea | 'beide';
export type ProductStatus = 'DRAFT' | 'LIVE' | 'ARCHIVED';
export type ValueType = 'CHOICE' | 'QUANTITY' | 'TEXT';
export type RuleType = 'REQUIRES' | 'EXCLUDES' | 'MIN_MAX_QUANTITY' | 'CONDITIONAL_SPEC';
export type Severity = 'ERROR' | 'WARNING';
export type PositionRole = 'MAIN' | 'OPTION';
export type QuoteStatus = 'DRAFT' | 'SUBMITTED' | 'IN_REVIEW' | 'CLARIFICATION' | 'VALIDATED' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'ARCHIVED';
export type QuoteSource = 'CUSTOMER' | 'SALES' | 'GUEST';
/** Raumprojekt: Entwurf oder als Anfrage gesendet (0013) */
export type RoomStatus = 'DRAFT' | 'SUBMITTED';
export type SapSyncStatus = 'NOT_SYNCED' | 'READY_FOR_SAP' | 'SYNCED' | 'SYNC_ERROR';
export type ActorKind = 'STAFF' | 'CUSTOMER' | 'GUEST' | 'SYSTEM';
export type EventType = 'CREATED' | 'CHANGED' | 'STATUS' | 'MESSAGE' | 'NOTE' | 'SHARED';
export type TokenPurpose = 'INVITE' | 'PASSWORD_RESET';
export type AssetKind = 'IMAGE' | 'MODEL';
export type MfaChallengePurpose = 'LOGIN' | 'SETUP';
export type SignupKind = 'STAFF' | 'CUSTOMER';

/* 3. Tabellen */
export interface Tables {
  schema_migrations: { version: string; name: string; applied_at: Timestamp };
  profiles: {
    id: Uuid; email: string; full_name: string; phone: string; role: RoleCode; account_status: AccountStatus; is_active: boolean;
    sap_sales_person_code: string | null; password_hash: string; approved_at: Timestamp | null; approved_by: Uuid | null;
    last_login_at: Timestamp | null; password_changed_at: Timestamp | null; created_at: Timestamp; updated_at: Timestamp;
    access_code_id: number | null;
    /** Bereich aus Migration 0011 – Verwaltung sieht unabhängig davon beide */
    staff_area: StaffArea;
  };
  customers: {
    id: Uuid; sap_debitor_id: string | null; company_name: string; contact_first_name: string; contact_last_name: string;
    email: string | null; phone: string; billing_address: BillingAddress; discount_percent: Numeric; notes: string;
    assigned_sales_user_id: Uuid | null; portal_password_hash: string | null; portal_status: PortalStatus; source: CustomerSource;
    created_by: Uuid | null; last_login_at: Timestamp | null; created_at: Timestamp; updated_at: Timestamp;
    access_code_id: number | null;
  };
  sessions: { id_hash: string; profile_id: Uuid | null; customer_id: Uuid | null; created_at: Timestamp; expires_at: Timestamp; ip: string; user_agent: string };
  auth_tokens: {
    hash: string; purpose: TokenPurpose; profile_id: Uuid | null; customer_id: Uuid | null; quote_id: Uuid | null;
    created_at: Timestamp; expires_at: Timestamp; used_at: Timestamp | null; created_by: Uuid | null;
    code_hash: string | null; code_attempts: number;
  };
  auth_throttle: { key: string; fails: number; first_at: Timestamp; locked_until: Timestamp | null };
  product_categories: {
    id: Uuid; slug: string; name: string; description: string; sort_order: number; is_required_step: boolean;
    metadata: { family?: string; [k: string]: unknown }; created_at: Timestamp; updated_at: Timestamp;
  };
  products: {
    id: string; name: string; category_id: Uuid | null; sort_order: number; status: ProductStatus; draft: ProductDefinition | null;
    draft_revision: number; draft_updated_at: Timestamp | null; draft_updated_by: string | null; published_version: number | null;
    created_by: string; created_at: Timestamp; updated_at: Timestamp;
    /** Bereich aus Migration 0009 – betrieb = Betriebseinrichtung, rack = IT-Racks */
    area: ProductArea;
    /** Datenherkunft aus Migration 0016 – echt (z. B. ANTEROS) oder generiert (Beispieldaten) */
    data_origin: 'echt' | 'generiert';
    /** Titelbild der Produktübersicht aus Migration 0010 (/media/<id>/bild) */
    cover_image: string | null;
    cover_meta: CoverMeta;
  };
  product_versions: { product_id: string; version: number; definition: ProductDefinition; published_at: Timestamp; published_by: string; note: string };
  components: {
    id: Uuid; sku: string; sap_material_nr: string | null; shop_article_nr: string | null; category_id: Uuid | null; name: string;
    description: string; base_price: Numeric | null; currency: string; specs: ComponentSpecs; image_url: string | null;
    is_active: boolean; sort_order: number; created_at: Timestamp; updated_at: Timestamp;
  };
  product_characteristics: {
    product_id: string; char_key: string; product_version: number; name: string; sap_characteristic: string | null; value_type: ValueType;
    unit: string | null; min_value: Numeric | null; max_value: Numeric | null; step_value: Numeric | null; default_value: string | null;
    group_key: string | null; group_name: string | null; affects_number: boolean; sort_order: number; metadata: CharacteristicMetadata;
  };
  product_characteristic_values: { product_id: string; char_key: string; value_key: string; name: string; code: string | null; sort_order: number; specs: ValueSpecs };
  compatibility_rules: {
    id: Uuid; product_id: string; product_version: number; rule_key: string; name: string; rule_type: RuleType;
    source_component_id: Uuid | null; target_component_id: Uuid | null; target_category_id: Uuid | null;
    source_characteristic: string | null; target_characteristic: string; condition_payload: RuleConditionPayload;
    error_message: string; severity: Severity; is_active: boolean; sort_order: number; created_at: Timestamp;
  };
  bom_positions: {
    product_id: string; position_key: string; product_version: number; role: PositionRole; name: string; item_group: string;
    quantity_expr: string; key_characteristics: string[]; condition_payload: { when: RuleConditionPayload['when'] }; sort_order: number;
  };
  variant_table_rows: {
    id: Uuid; product_id: string; position_key: string; row_index: number; characteristic_values: Record<string, string | string[]>;
    component_id: Uuid | null; material_text: string; list_price: Numeric | null; weight_kg: Numeric | null; note: string;
  };
  product_numbers: { product_number: string; product_id: string; canonical_key: string; base_material: string; type_key: string; created_at: Timestamp };
  quotes: {
    id: Uuid; quote_number: string; version: number; title: string; product_id: string; product_version: number | null;
    customer_id: Uuid | null; sales_user_id: Uuid | null; status: QuoteStatus; ui_config_state: UiConfigState;
    calculation_snapshot: CalculationSnapshot; quantity: number; product_number: string | null; currency: string; vat_rate: Numeric;
    discount_percent: Numeric; prices_complete: boolean; subtotal_net: Numeric | null; discount_total: Numeric | null;
    total_net: Numeric | null; total_gross: Numeric | null; valid_until: Timestamp | null; notes: string; contact: GuestContact | null;
    thumbnail: string | null; is_shared_with_customer: boolean; source: QuoteSource; submitted_at: Timestamp | null;
    copied_from_quote_id: Uuid | null; sap_document_nr: string | null; sap_sync_status: SapSyncStatus; sap_synced_at: Timestamp | null;
    sap_sync_error: string | null; created_at: Timestamp; updated_at: Timestamp; updated_by_name: string;
  };
  quote_items: {
    id: Uuid; quote_id: Uuid; position_nr: number; component_id: Uuid | null; item_role: PositionRole; item_group: string;
    sku_snapshot: string | null; sap_material_nr_snapshot: string | null; shop_article_nr_snapshot: string | null; description: string;
    quantity_per_unit: number; quantity: number; unit_price_snapshot: Numeric | null; price_on_request: boolean; discount_percent: Numeric;
    net_unit_price: Numeric | null; line_total_net: Numeric | null; is_material_missing: boolean; weight_kg: Numeric | null;
    configuration_details: QuoteItemDetails; created_at: Timestamp;
  };
  quote_characteristic_values: {
    quote_id: Uuid; char_key: string; sort_order: number; group_name: string; characteristic_name: string;
    sap_characteristic: string; value_key: string; value_code: string; value_name: string;
  };
  quote_events: {
    id: BigIntValue; quote_id: Uuid; at: Timestamp; actor_kind: ActorKind; profile_id: Uuid | null; customer_id: Uuid | null;
    actor_name: string; event_type: EventType; body: string; is_internal: boolean;
  };
  assets: {
    id: string; name: string; mime: string; size_bytes: BigIntValue; sha256: string; kind: AssetKind; storage_key: string;
    variants: AssetVariants; report: AssetReport | null; product_id: string | null; created_at: Timestamp; created_by: string;
  };
  audit_log: { id: BigIntValue; at: Timestamp; actor: string; action: string; object: string; details: Record<string, unknown> | null; ip: string };
  settings: { key: string; value: unknown };
  counters: { name: string; value: number };
  access_codes: {
    id: number; hash: string; hint: string; label: string; notiz: string; minutes: number; redeem_until: Timestamp;
    created_at: Timestamp; created_by: Uuid | null; used_at: Timestamp | null; used_ip: string; used_ua: string;
    access_until: Timestamp | null; revoked_at: Timestamp | null; revoked_by: Uuid | null;
  };
  staff_mfa: { profile_id: Uuid; secret_enc: string; confirmed_at: Timestamp | null; last_step: BigIntValue; created_at: Timestamp };
  staff_recovery_codes: { profile_id: Uuid; code_hash: string; created_at: Timestamp; used_at: Timestamp | null };
  staff_mfa_challenges: { id_hash: string; profile_id: Uuid; purpose: MfaChallengePurpose; created_at: Timestamp; expires_at: Timestamp; ip: string };
  pending_signups: {
    hash: string; kind: SignupKind; email: string; data: { name?: string; firma?: string; telefon?: string }; password_hash: string;
    return_path: string; access_code_id: number | null; ip: string; created_at: Timestamp; expires_at: Timestamp; used_at: Timestamp | null;
    code_hash: string | null; code_attempts: number;
  };
  deleted_records: {
    id: BigIntValue; table_name: string; record_id: string; label: string; data: Record<string, unknown>; related: Record<string, unknown>;
    deleted_at: Timestamp; deleted_by: string; restored_at: Timestamp | null; restored_by: string | null;
  };
  configuration_drafts: {
    id: Uuid; customer_id: Uuid | null; profile_id: Uuid | null; product_id: string; area: ProductArea; name: string; data: Record<string, unknown>; version: number; finished: boolean; created_at: Timestamp; updated_at: Timestamp;
  };
  /** Geteilte Warenkörbe des Kleiderspind-Konfigurators (Migration 0020; 0019 ist auf feat/zufaellige-vorgangsnummern vergeben) */
  shared_carts: {
    id: Uuid; key_hash: string; number: number; items: Record<string, unknown>[]; version: number; created_at: Timestamp; updated_at: Timestamp; opened_at: Timestamp;
  };
  room_projects: {
    id: Uuid; name: string; customer_id: Uuid | null; sales_user_id: Uuid | null; data: Record<string, unknown>; version: number;
    status: RoomStatus; submitted_at: Timestamp | null; submitted_variant: string; quote_numbers: string[]; contact: GuestContact | null;
    created_at: Timestamp; updated_at: Timestamp; updated_by_name: string;
  };
  /** PIM-Anbindung ANTEROS (Migration 0015) */
  pim_import_runs: {
    id: number | string; file_name: string; file_sha256: string; import_type: 'produkte' | 'relationen' | 'reihe' | 'sap-merkmale'; mode: 'voll' | 'delta'; source: 'upload' | 'verzeichnis' | 'sftp';
    scope: string; status: 'abgeschlossen' | 'mit_fehlern' | 'fehlgeschlagen'; counts: Record<string, number>; messages: Record<string, unknown>[]; started_by: string; created_at: Timestamp;
  };
  pim_product_series: {
    code: string; name: string; title: string; description: string; category: string; attributes: Record<string, unknown>; content_hash: string;
    last_import_run_id: number | string | null; created_at: Timestamp; updated_at: Timestamp;
    product_id: string | null; base_model: string; product_name: string; auto_sync: boolean; use_prices: boolean;
  };
  pim_accessory_groups: {
    accessory_code: string; cat: string; sub: string; hidden: boolean; source: 'manuell' | 'ki'; updated_by: string; created_at: Timestamp; updated_at: Timestamp;
  };
  pim_products: {
    code: string; name: string; name_external: string; description: string; series_code: string | null; category: string; kind: 'schrank' | 'zubehoer' | 'artikel';
    data_status: 'vollstaendig' | 'referenz'; lifecycle: string; active: boolean; params: Record<string, string | number>; attributes: Record<string, { label: string; wert: string }>;
    list_price_net: Numeric | null; anteros_import_id: string; source: string; content_hash: string; last_import_run_id: number | string | null; created_at: Timestamp; updated_at: Timestamp;
  };
  pim_product_relations: {
    id: number | string; from_code: string; to_code: string; relation_type: string; active: boolean; source: string; last_import_run_id: number | string | null; created_at: Timestamp; updated_at: Timestamp;
  };
  pim_product_assets: {
    id: number | string; product_code: string; kind: 'modell' | 'bild' | 'datenblatt'; ref: string; mount: Record<string, unknown>; sort: number; updated_by: string; created_at: Timestamp; updated_at: Timestamp;
    source: 'manuell' | 'anteros'; purpose: string; title: string; origin_url: string; asset_id: string | null;
    copy_status: '' | 'offen' | 'kopiert' | 'fehler' | 'verweis'; copy_error: string; active: boolean; last_import_run_id: number | string | null;
  };
  sap_option_values: {
    id: number | string; characteristic: string; characteristic_name: string; value: string; value_name: string; class_name: string;
    attributes: Record<string, unknown>; active: boolean; last_import_run_id: number | string | null; created_at: Timestamp; updated_at: Timestamp;
  };
  pim_configuration_rules: {
    id: number | string; product_code: string | null; series_code: string | null; accessory_code: string; min_qty: number; max_qty: number | null; conditions: Record<string, unknown>;
    mount_positions: unknown[]; depends_on: unknown[]; note: string; updated_by: string; created_at: Timestamp; updated_at: Timestamp;
  };
}
export type Row<T extends keyof Tables> = Tables[T];

/* 4. Sichten */
export interface Views {
  v_sap_quote_export: {
    quote_id: Uuid; quote_number: string; quote_version: number; quote_status: QuoteStatus; sap_sync_status: SapSyncStatus;
    sap_document_nr: string | null; quote_created_at: Timestamp; quote_submitted_at: Timestamp | null; valid_until: Timestamp | null;
    currency: string; vat_rate: Numeric; configuration_quantity: number; product_id: string; product_version: number | null;
    end_product_number: string | null; base_material: string | null; type_key: string | null; customer_id: Uuid | null;
    sap_debitor_id: string | null; customer_company: string | null; billing_address: BillingAddress | null; sales_user_id: Uuid | null;
    sales_user_name: string | null; sales_user_email: string | null; sap_sales_person_code: string | null; position_nr: number;
    item_role: PositionRole; item_group: string; sap_material_nr: string | null; shop_article_nr: string | null; sku: string | null;
    description: string; quantity: number; unit_of_measure: string; list_unit_price: Numeric | null; discount_percent: Numeric;
    net_unit_price: Numeric | null; line_total_net: Numeric | null; price_on_request: boolean; is_material_missing: boolean;
    quote_total_net: Numeric | null; quote_total_gross: Numeric | null;
  };
  v_sap_quote_characteristics: {
    quote_id: Uuid; quote_number: string; quote_version: number; sap_sync_status: SapSyncStatus; base_material: string | null;
    sort_order: number; char_key: string; group_name: string; characteristic_name: string; sap_characteristic: string; value_key: string;
    value_code: string; value_name: string;
  };
  v_catalog_data_issues: { issue: 'SAP_NR_MEHRFACH' | 'SHOP_NR_MEHRFACH' | 'PREIS_UNEINHEITLICH'; number: string; components: BigIntValue; details: string };
}

/* 5. Funktionen */
export interface QuoteSaveInput {
  id?: Uuid; quote_number?: string; title: string; product_id: string; product_version: number | null;
  customer_id?: Uuid | null; sales_user_id?: Uuid | null; status?: QuoteStatus; ui_config_state: UiConfigState;
  calculation_snapshot: CalculationSnapshot; quantity: number; product_number: string | null; currency: string; vat_rate: number;
  discount_percent: number; notes?: string; contact?: GuestContact | null; thumbnail?: string | null;
  is_shared_with_customer?: boolean; source?: QuoteSource; submitted_at?: string | null; copied_from_quote_id?: Uuid | null;
  updated_by_name: string;
}
export interface QuoteItemInput {
  position_nr: number; item_role: PositionRole; item_group: string; sap_material_nr: string | null; shop_article_nr: string | null;
  description: string; quantity_per_unit: number; unit_price: string | null; weight_kg: number | null;
  is_material_missing: boolean; configuration_details: QuoteItemDetails;
}
export interface QuoteCharacteristicInput {
  char_key: string; sort_order: number; group_name: string; characteristic_name: string; sap_characteristic: string;
  value_key: string; value_code: string; value_name: string;
}
export interface Functions {
  save_quote_atomic: { args: [QuoteSaveInput, QuoteItemInput[], QuoteCharacteristicInput[], number | null]; returns: Tables['quotes'] };
  catalog_sync_projection: { args: [string]; returns: { product: string; version: number | null; characteristics: number; values: number; rules: number; positions: number; rows: number; components: number } };
  next_quote_number: { args: []; returns: string };
}
