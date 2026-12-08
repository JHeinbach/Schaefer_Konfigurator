/* =====================================================================
   SCHÄFER Konfigurator Live – Poly-Haven-Vorlagen für die Räume des Kleiderspinds KL26 holen
   ---------------------------------------------------------------------
   Lädt die freien Modelle und Texturen (Poly Haven, Lizenz CC0 – frei nutzbar, ohne Namensnennung), die
   tools/ba26-raeume.py in die vier Räume einbaut, in einen Arbeitsordner (nicht ins Repository; Jakob, 08.12.2026:
   „Texturen und Modelle“ von Poly Haven erlaubt). Bereits vorhandene Dateien werden übersprungen.
   Modelle als glTF (1k-Texturen), Texturen als JPG: Farbe (diff), Normalen (nor_gl, OpenGL), Rauheit (rough) und
   Größe in cm (info.json → dimensions, für den Maßstab der Kachel).
   Inhalt
     1. Liste  2. Laden
   Aufruf: node tools/ba26-polyhaven.mjs <arbeitsordner>   → <ordner>/polyhaven/{modelle,texturen}/<id>/…
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';

/* ---------- 1. Liste ---------- */
export const MODELLE = [
  'potted_plant_01', 'potted_plant_02', 'potted_plant_04', 'ceramic_vase_01', 'ceramic_vase_02', 'ceramic_vase_03', 'ceramic_vase_04',
  'mid_century_lounge_chair', 'modern_ceiling_lamp_01', 'modern_wooden_cabinet', 'steel_frame_shelves_01', 'steel_frame_shelves_02',
  'wall_clock', 'standing_picture_frame_01', 'hanging_picture_frame_01', 'wicker_basket_01', 'coffee_table_round_01',
  'screwdrivers_02', 'pliers', 'combination_wrench', 'cross_pein_hammer', 'measuring_tape_01', 'Drill_01', 'rollershutter_door', 'cardboard_box_01',
  'fern_02', 'planter_pot_clay', 'modern_arm_chair_01',
];
export const TEXTUREN = {
  '2k': ['concrete_floor_01', 'laminate_floor_02', 'herringbone_parquet', 'garage_floor', 'plastered_wall', 'concrete_wall_004', 'painted_brick'],
  '1k': ['white_plaster_02', 'concrete_slab_wall', 'terrazzo_tiles', 'rough_linen', 'velour_velvet', 'wool_boucle', 'terry_cloth', 'white_maple_veneer',
    'natural_walnut_veneer', 'oak_veneer_01', 'kitchen_wood', 'poly_wool_herringbone', 'knitted_fleece', 'leather_white', 'ash_veneer',
    'cotton_jersey', 'denim_fabric'],
};
const KARTEN = { diff: 'Diffuse', nor: 'nor_gl', rough: 'Rough' };

/* ---------- 2. Laden ---------- */
const json = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
async function datei(url, ziel) {
  if (fs.existsSync(ziel) && fs.statSync(ziel).size > 0) return false;
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  fs.writeFileSync(ziel, Buffer.from(await r.arrayBuffer()));
  return true;
}
const ordner = process.argv[2];
if (!ordner) { console.error('Aufruf: node tools/ba26-polyhaven.mjs <arbeitsordner>'); process.exit(1); }
const basis = path.join(ordner, 'polyhaven');
let neu = 0;
for (const id of MODELLE) {
  const f = await json(`https://api.polyhaven.com/files/${id}`), d = path.join(basis, 'modelle', id);
  const g = f.gltf?.['1k']?.gltf || f.gltf?.['2k']?.gltf;
  if (!g) { console.warn('ohne glTF, übersprungen:', id, Object.keys(f.gltf || {})); continue; }
  neu += await datei(g.url, path.join(d, path.basename(g.url)));
  for (const [rel, x] of Object.entries(g.include)) neu += await datei(x.url, path.join(d, rel));
  fs.writeFileSync(path.join(d, 'info.json'), JSON.stringify(await json(`https://api.polyhaven.com/info/${id}`)));
  console.log('Modell', id);
}
for (const [aufl, ids] of Object.entries(TEXTUREN)) for (const id of ids) {
  const f = await json(`https://api.polyhaven.com/files/${id}`), d = path.join(basis, 'texturen', id);
  for (const [k, n] of Object.entries(KARTEN)) { const q = f[n]?.[aufl] || f[n]?.['1k']; if (q) neu += await datei(q.jpg.url, path.join(d, `${k}.jpg`)); else console.warn('fehlt:', id, n); }
  fs.writeFileSync(path.join(d, 'info.json'), JSON.stringify(await json(`https://api.polyhaven.com/info/${id}`)));
  console.log('Textur', id, aufl);
}
console.log('fertig,', neu, 'Dateien neu geladen →', basis);
