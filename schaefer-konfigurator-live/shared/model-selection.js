/* =====================================================================
   Bauteilauswahl für gemeinsame Sichtbarkeitsregeln
   Inhalt
     1. Alte Einzelzuordnungen und neue Mehrfachzuordnungen lesen
     2. Auswahlnamen ohne Duplikate zusammenführen
   ===================================================================== */
export const nodeRuleNames = rule => Array.isArray(rule.names) ? [...new Set(rule.names)] : rule.name ? [rule.name] : [];
export const mergeNodeNames = (rule, names) => ({ ...rule, names: [...new Set([...nodeRuleNames(rule),...names])] });
