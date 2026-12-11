/* =====================================================================
   Zentrale Farben und Texturen (Browser; Produktpakete importieren sie als „konfigurator/farben“)
   ---------------------------------------------------------------------
   Die Exporte sind Vertrag mit hochgeladenen Paketen und dürfen nicht wegfallen.
   Inhalt
     1. Bekannte RAL-Farben und Holzmaserungen als Ausgangsbestand
     2. Laufzeitbestand und Auswahl aktiver Oberflächen
   ===================================================================== */
/* ---------- 1. Ausgangsbestand ---------- */
export const DEFAULT_COLORS = {
  '1004': { name: 'Goldgelb', hex: '#E2A70B' }, '1021': { name: 'Rapsgelb', hex: '#EEB200' }, '1023': { name: 'Verkehrsgelb', hex: '#F0B400' }, '2004': { name: 'Reinorange', hex: '#E25303' },
  '3000': { name: 'Feuerrot', hex: '#A72920' }, '3003': { name: 'Rubinrot', hex: '#9B1B24' }, '3020': { name: 'Verkehrsrot', hex: '#C1121C' },
  '5010': { name: 'Enzianblau', hex: '#0E4C92' }, '5012': { name: 'Lichtblau', hex: '#3B83BD' }, '5015': { name: 'Himmelblau', hex: '#1E6FB0' },
  '6011': { name: 'Resedagrün', hex: '#587F40' }, '6018': { name: 'Gelbgrün', hex: '#57A639' }, '6016': { name: 'Türkisgrün', hex: '#00694C' }, '6024': { name: 'Verkehrsgrün', hex: '#008754' },
  '6027': { name: 'Lichtgrün', hex: '#7EBAB5' },
  '7016': { name: 'Anthrazitgrau', hex: '#3A3E41' }, '7021': { name: 'Schwarzgrau', hex: '#2F3234' }, '7035': { name: 'Lichtgrau', hex: '#CDCFCC' },
  '7012': { name: 'Basaltgrau', hex: '#575D5E' }, '7024': { name: 'Graphitgrau', hex: '#45494E' }, '9003': { name: 'Signalweiß', hex: '#ECECE7' },
  '9005': { name: 'Tiefschwarz', hex: '#0E0E10' }, '9006': { name: 'Weißaluminium', hex: '#C4C7C8', metallic: true }, '9007': { name: 'Graualuminium', hex: '#8F8F8C', metallic: true },
  '9010': { name: 'Reinweiß', hex: '#F1EDE1' }, '9016': { name: 'Verkehrsweiß', hex: '#F1F0EA' },
};
export const DEFAULT_TEXTURES = {
  buche: { name: 'Buche', type: 'wood', early: [222,178,132], late: [196,140,96], ring: 9, pores: .25, rays: 1, warp: 7, roughness: .62 },
  eiche: { name: 'Eiche', type: 'wood', early: [205,166,116], late: [158,116,72], ring: 6, pores: 1, rays: .25, warp: 10, roughness: .62 },
  ahorn: { name: 'Ahorn', type: 'wood', early: [236,214,176], late: [214,186,142], ring: 10, pores: .12, rays: .4, warp: 5, roughness: .62 },
  kirsche: { name: 'Kirsche', type: 'wood', early: [190,120,82], late: [150,86,54], ring: 8, pores: .3, rays: .3, warp: 8, roughness: .62 },
};
/* ---------- 2. Laufzeitbestand ---------- */
export const COLORS = structuredClone(DEFAULT_COLORS), TEXTURES = structuredClone(DEFAULT_TEXTURES);
/** Bestand komplett ersetzen @param {{ colors: object, textures: object }} library */
export function applySurfaceLibrary(library) {
  for (const [target, source] of [[COLORS, library.colors], [TEXTURES, library.textures]]) {
    for (const key of Object.keys(target)) delete target[key];
    for (const [key, value] of Object.entries(source)) target[key] = { ...value };
  }
}
/** Auswahlliste [id, Anzeigename] aller aktiven Oberflächen; die aktuelle bleibt auch dann drin, wenn sie gelöscht ist */
export const surfaceOptions = (current) => [
  ...Object.entries(COLORS).filter(([id,v]) => v.active !== false || id === current).map(([id,v]) => [id, `${/^\d{4}$/.test(id) ? 'RAL ' : ''}${id} ${v.name}${v.active === false ? ' (gelöscht)' : ''}`]),
  ...Object.entries(TEXTURES).filter(([id,v]) => v.active !== false || id === current).map(([id,v]) => [id, `Textur: ${v.name}${v.active === false ? ' (gelöscht)' : ''}`]),
];
