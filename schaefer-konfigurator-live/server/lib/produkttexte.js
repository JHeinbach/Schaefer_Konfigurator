/* =====================================================================
   SCHÄFER Konfigurator Live – Beschreibungen für Angebotsunterlagen
   ---------------------------------------------------------------------
   Inhalt
     1. produkttext(id, definition): Beschreibung aus dem Produkt (Mitarbeiterbereich), sonst der hier hinterlegte Text
   Nur belegte Eigenschaften nennen (keine Normen, Garantien oder Kennwerte, die nicht im Produkt stehen).
   ===================================================================== */
const TEXTE = {
  'kleiderspind-ba26': 'Der Kleiderspind BA26 aus pulverbeschichtetem Stahlblech ist ein Garderobenschrank für geordnete Umkleideräume. Türen mit S-Lochung belüften die Kleidung und schließen per Drehverschluss. Innen bieten Kleiderstange, drei Haken und bei durchgehender Tür ein Hutboden übersichtlichen Stauraum.',
};
/** @param {string} id @param {{ description?: string } | null} [definition] */
export const produkttext = (id, definition = null) => String((definition && definition.description) || TEXTE[/** @type {keyof typeof TEXTE} */ (id)] || '').trim();
