/* =====================================================================
   SCHÄFER Konfigurator Live – Beschreibungen für Angebotsunterlagen
   ---------------------------------------------------------------------
   Inhalt
     1. produkttext(id, definition): Beschreibung aus dem Produkt (Mitarbeiterbereich), sonst der hier hinterlegte Text
   Nur belegte Eigenschaften nennen (keine Normen, Garantien oder Kennwerte, die nicht im Produkt stehen).
   ===================================================================== */
const TEXTE = {
  'kleiderspind-ba26': 'Der Kleiderspind KL26 aus pulverbeschichtetem Stahlblech ist ein Garderobenschrank für geordnete Umkleideräume. Türen mit Kiemenprägung, S-Lochung oder durchgehender Lochung belüften die Kleidung und schließen per Drehverschluss oder Zylinderschloss. Je nach Produktgruppe bietet jedes Abteil Hutboden, Kleiderstange und drei Haken, zwei Fächer übereinander (KL26-G), getrennte Bereiche für Straßen- und Arbeitskleidung (KL26-SW) oder vier Fachböden (KL26-W4FB, KL26-W8FB).',
};
/** @param {string} id @param {{ description?: string } | null} [definition] */
export const produkttext = (id, definition = null) => String((definition && definition.description) || TEXTE[/** @type {keyof typeof TEXTE} */ (id)] || '').trim();
