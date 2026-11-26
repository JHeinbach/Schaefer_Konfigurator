/* =====================================================================
   Raumplaner – feste Einbauten im Grundriss (Treppe, Heizkörper, Waschtisch …)
   ---------------------------------------------------------------------
   Läuft in Browser, Server und Tests. Maße in Millimetern. Ein Einbau steht wie ein Produkt mit der Mitte seiner
   Rückseite auf (x, y); rot dreht ihn. flach = keine Höhe (versperrt keinen Gang vor der Front),
   weich = Überschneidung ist nur ein Hinweis, wand = rastet mit dem Rücken an der Wand ein.
   Inhalt
     1. EINBAUTEN (Art → Name, Standardmaße, Eigenschaften)  2. einbau(art)  3. Bodenbeläge und Wandfarben
   ===================================================================== */
/** @type {Record<string, { name: string, b: number, t: number, h: number, flach?: boolean, weich?: boolean, wand?: boolean }>} */
export const EINBAUTEN = {
  treppe: { name: 'Treppe', b: 1200, t: 3000, h: 3000 },
  aufzug: { name: 'Aufzug', b: 1800, t: 2000, h: 3000, wand: true },
  heizkoerper: { name: 'Heizkörper', b: 1200, t: 110, h: 600, weich: true, wand: true },
  waschtisch: { name: 'Waschtisch', b: 600, t: 480, h: 850, wand: true },
  wc: { name: 'WC', b: 400, t: 600, h: 800, wand: true },
  dusche: { name: 'Dusche', b: 900, t: 900, h: 2050, wand: true },
  tisch: { name: 'Tisch', b: 1600, t: 800, h: 740 },
  bank: { name: 'Sitzbank', b: 1500, t: 400, h: 450 },
  technik: { name: 'Verteilerschrank', b: 800, t: 300, h: 2000, wand: true },
  sperrflaeche: { name: 'Freizuhaltende Fläche', b: 2000, t: 1500, h: 0, flach: true },
};
export const einbau = (/** @type {string} */ art) => EINBAUTEN[art] || EINBAUTEN.sperrflaeche;

/* 3. Oberflächen des Raums */
export const BOEDEN = { fliese: { name: 'Fliesen', hex: '#CFCBC3' }, estrich: { name: 'Estrich', hex: '#B9BAB8' }, holz: { name: 'Holz', hex: '#C9A57A' }, vinyl: { name: 'Vinyl grau', hex: '#9AA0A4' } };
export const WANDFARBEN = { weiss: { name: 'Weiß', hex: '#F6F5F1' }, sand: { name: 'Sand', hex: '#E9E1D3' }, blau: { name: 'Hellblau', hex: '#DCE8EE' }, gruen: { name: 'Salbei', hex: '#DDE5DA' } };
