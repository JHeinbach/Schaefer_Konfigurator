"""
SCHÄFER Produktwelt – Fotomaterialien aus Poly Haven (PBR) für Welt und Bausteine

Inhalt:
  - material(kennung, …): Principled-Material aus den geladenen Karten (diff, nor, rough, ao),
    Box-Projektion in Objektkoordinaten (keine UVs nötig), Maßstab in Metern, optional Einfärben
    und großflächige Helligkeitsschwankung gegen sichtbare Kachelung
  - glas(name, …): Fensterglas mit Spiegelung und zufälliger Innenraum-Helligkeit je Fenster
  - bilder_neu_verknuepfen(): setzt alle Poly-Haven-Bilder einer Datei auf den lokalen Ordner
    (nach dem Anhängen von Bausteinen und auf anderen Geräten aufrufen)
  - vorhanden(kennung): ob die Karten lokal liegen (sonst liefert material() Ersatzfarbe)
  Bilder heißen „ph:<kennung>:<karte>“, so findet bilder_neu_verknuepfen() sie wieder.
  Dateien holt holen.py (gleicher Ordner).
"""
import glob
import os

import bpy

ORDNER = os.path.dirname(os.path.abspath(__file__))

# Reale Kantenlänge einer Textur-Kachel in Metern (Poly-Haven-Angaben, gerundet)
GROESSE = {
    'leafy_grass': 2.0, 'grass_ground': 2.5, 'forest_floor': 2.1, 'dry_mud_field_001': 3.0, 'coast_sand_01': 15.0,
    'aerial_beach_01': 30.0, 'gravel_ground_01': 3.0, 'aerial_asphalt_01': 30.0, 'asphalt_02': 3.0,
    'brick_pavement_02': 2.0, 'concrete_pavement': 1.8, 'concrete_floor_01': 2.0, 'cobblestone_floor_08': 2.0,
    'clay_roof_tiles': 4.0, 'clay_roof_tiles_02': 2.5, 'clay_roof_tiles_03': 2.6, 'ceramic_roof_01': 3.5,
    'bitumen': 20.0, 'box_profile_metal_sheet': 2.0, 'beige_wall_001': 3.0, 'beige_wall_002': 3.0,
    'painted_plaster_wall': 2.0, 'grey_plaster': 1.0, 'clay_plaster': 2.0, 'brick_wall_001': 3.0,
    'brick_wall_003': 4.0, 'red_brick_03': 2.0, 'concrete_tile_facade': 2.1, 'concrete_panels': 8.0,
}
FARBRAUM_DATEN = 'Non-Color'


def datei(kennung, karte):
    treffer = sorted(glob.glob(os.path.join(ORDNER, kennung, f'{kennung}_{karte}_*.*')))
    return treffer[-1] if treffer else None


def vorhanden(kennung):
    return datei(kennung, 'diff') is not None


def _bild(kennung, karte):
    name = f'ph:{kennung}:{karte}'
    img = bpy.data.images.get(name)
    if img:
        return img
    pfad = datei(kennung, karte)
    if not pfad:
        return None
    img = bpy.data.images.load(pfad, check_existing=False)
    img.name = name
    if karte != 'diff':
        img.colorspace_settings.name = FARBRAUM_DATEN
    return img


def _hex(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)


def material(kennung, name=None, skala_m=None, farbe=None, farb_anteil=1.0, rauheit=None, schwankung=0.18,
             normal_staerke=1.0, ersatz='#b0aca4', koordinaten='Object'):
    """Fotomaterial. farbe färbt die Textur ein (Multiplikation, farb_anteil 0…1); schwankung = großflächige
    Helligkeitsänderung (0 = aus). koordinaten 'Object' (Bausteine) oder 'Generated'."""
    name = name or f'ph_{kennung}' + (f'_{farbe.lstrip("#")}' if farbe else '')
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    diff = _bild(kennung, 'diff')
    if diff is None:
        bsdf.inputs['Base Color'].default_value = _hex(ersatz)
        bsdf.inputs['Roughness'].default_value = rauheit if rauheit is not None else 0.8
        return m
    groesse = skala_m or GROESSE.get(kennung, 2.5)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    tc.location = (-1300, 0)
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.location = (-1100, 0)
    for i in range(3):
        mp.inputs['Scale'].default_value[i] = 1.0 / groesse
    nt.links.new(tc.outputs[koordinaten], mp.inputs['Vector'])

    def textur(karte, y):
        img = _bild(kennung, karte)
        if img is None:
            return None
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        t.projection = 'BOX'
        t.projection_blend = 0.25
        t.location = (-800, y)
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t
    t_diff = textur('diff', 300)
    farbe_aus = t_diff.outputs['Color']
    t_ao = textur('ao', 600)
    if t_ao:
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.location = (-500, 450)
        mix.inputs['Factor'].default_value = 0.6
        nt.links.new(farbe_aus, mix.inputs['A'])
        nt.links.new(t_ao.outputs['Color'], mix.inputs['B'])
        farbe_aus = mix.outputs['Result']
    if farbe:
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.location = (-350, 450)
        mix.inputs['Factor'].default_value = farb_anteil
        nt.links.new(farbe_aus, mix.inputs['A'])
        mix.inputs['B'].default_value = _hex(farbe)
        farbe_aus = mix.outputs['Result']
    if schwankung:
        rau = nt.nodes.new('ShaderNodeTexNoise')
        rau.location = (-800, 800)
        rau.inputs['Scale'].default_value = 1.0 / (groesse * 9)
        rau.inputs['Detail'].default_value = 3.0
        nt.links.new(tc.outputs[koordinaten], rau.inputs['Vector'])
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.location = (-200, 450)
        rampe = nt.nodes.new('ShaderNodeMapRange')
        rampe.location = (-500, 800)
        rampe.inputs['To Min'].default_value = 1.0 - schwankung
        rampe.inputs['To Max'].default_value = 1.0 + schwankung
        nt.links.new(rau.outputs['Fac'], rampe.inputs['Value'])
        nt.links.new(rampe.outputs['Result'], hsv.inputs['Value'])
        nt.links.new(farbe_aus, hsv.inputs['Color'])
        farbe_aus = hsv.outputs['Color']
    nt.links.new(farbe_aus, bsdf.inputs['Base Color'])
    t_rau = textur('rough', 0)
    if t_rau and rauheit is None:
        nt.links.new(t_rau.outputs['Color'], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = rauheit if rauheit is not None else 0.8
    t_nor = textur('nor', -300)
    if t_nor:
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-400, -300)
        nm.inputs['Strength'].default_value = normal_staerke
        nt.links.new(t_nor.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def glas(name='ph_fensterglas', toenung='#5d6d78', innen_hell=0.25):
    """Fensterglas: glatte Spiegelung, dahinter zufällig helle oder dunkle Räume (je Objekt und Position)."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    pos = nt.nodes.new('ShaderNodeNewGeometry')
    pos.location = (-900, 0)
    zelle = nt.nodes.new('ShaderNodeTexVoronoi')
    zelle.location = (-700, 0)
    zelle.inputs['Scale'].default_value = 0.6
    nt.links.new(pos.outputs['Position'], zelle.inputs['Vector'])
    rampe = nt.nodes.new('ShaderNodeValToRGB')
    rampe.location = (-450, 0)
    rampe.color_ramp.elements[0].color = _hex('#1b2228')
    rampe.color_ramp.elements[1].color = tuple(min(1.0, c * (1 + innen_hell * 3)) for c in _hex(toenung)[:3]) + (1.0,)
    nt.links.new(zelle.outputs['Color'], rampe.inputs['Fac'])
    nt.links.new(rampe.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.04
    bsdf.inputs['Metallic'].default_value = 0.0
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.9
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = 0.6
        bsdf.inputs['Coat Roughness'].default_value = 0.02
    return m


def bilder_neu_verknuepfen():
    """Alle Bilder „ph:<kennung>:<karte>“ auf die Dateien in diesem Ordner zeigen lassen (geräteunabhängig)."""
    n = 0
    for img in bpy.data.images:
        if not img.name.startswith('ph:'):
            continue
        try:
            _, kennung, karte = img.name.split(':')[:3]
        except ValueError:
            continue
        karte = karte.split('.')[0]
        pfad = datei(kennung, karte)
        if pfad and bpy.path.abspath(img.filepath) != pfad:
            img.filepath = pfad
            img.reload()
            n += 1
    return n
