# =====================================================================
# SCHÄFER Produktwelt – 3D-Bausteine Bezirk „Produktion & Werkstatt“
# ---------------------------------------------------------------------
# Inhalt
#   1. Pfade, Grundwerte, Farbpalette (RAL / SCHÄFER) und Hilfsfunktionen
#   2. Materialien (Principled BSDF, Holz/Multiplex/Beton prozedural, gepackte Logos)
#   3. Geometrie-Baukasten (bmesh mit Bevel, Schrankkörper, Türen, Beschläge)
#   4. Produkt-Sammlungen:
#      - spind_ba26, spind_reihe
#      - werkbank, werkzeugschrank, werkstattwagen, materialschrank
#      - umweltschrank, schliessfach
#   5. Kundenbetrieb-Sammlung `fabrik` (Architektur-Schnittmodell mit 5 Zonen,
#      Außenanlage, `platz_micro_dc`, abnehmbare Dächer `dach` und `dach_buero`)
#   6. Vorschau-Rendering (Cycles Metal/CPU, 1600 × 1000, Hilfsobjekte in `_hilfe`)
#   7. Hauptablauf: Erzeugen, Bilder packen, betrieb.blend sichern, Vorschau rendern
#
# Ausführung (Blender 4.5 LTS headless):
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
#     --python welt/blender/assets/betrieb/betrieb.py
# =====================================================================

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# ---------- 1. Pfade, Grundwerte und Farben ----------

SEED = 20261127
RNG = random.Random(SEED)

ASSET_DIR = Path(__file__).resolve().parent
LIVE_ROOT = ASSET_DIR.parents[3]
IMG_DIR = LIVE_ROOT / "public" / "assets" / "img"
BLEND_PATH = ASSET_DIR / "betrieb.blend"
VORSCHAU_DIR = ASSET_DIR / "vorschau"
PRODUKTE_REAL_BLEND = ASSET_DIR.parent / "produkte_real" / "produkte_real.blend"

LOGO_BE_PATH = IMG_DIR / "schaefer-betriebseinrichtungen-logo.png"
LOGO_ZEICHEN_PATH = IMG_DIR / "schaefer-zeichen-180.png"

PRODUKT_SAMMLUNGEN = [
    "spind_ba26",
    "spind_reihe",
    "werkbank",
    "werkzeugschrank",
    "werkstattwagen",
    "materialschrank",
    "umweltschrank",
    "schliessfach",
]
ALLE_SAMMLUNGEN = PRODUKT_SAMMLUNGEN + ["fabrik"]


def srgb_ch(c: float) -> float:
    """Einzelnen sRGB-Kanal (0..1) in lineares RGB umrechnen."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str: str, alpha: float = 1.0) -> tuple:
    """Hex-Farbe (#RRGGBB) als lineares RGBA-Tupel für Principled BSDF."""
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (srgb_ch(r), srgb_ch(g), srgb_ch(b), alpha)


# Offizielle SCHÄFER- und RAL-Farben (für AgX-Tonemapping präzise abgestimmt)
FARBEN = {
    "lichtgrau": "#C5CACD",         # RAL 7035 Lichtgrau (klar abgesetzt von Weiß)
    "lichtgrau_innen": "#A7AEB3",   # Innenkorpus / Schattenzone
    "schaefer_blau": "#008BD0",     # SCHÄFER-Blau (#009FE3 satt unter AgX)
    "enzianblau": "#093E78",        # RAL 5010 Enzianblau (wie Referenzfotos)
    "signalgelb": "#E09700",        # RAL 1003 Signalgelb (wie umweltschrank.webp)
    "anthrazit": "#2A3036",         # RAL 7016 Anthrazitgrau
    "sockel_dunkel": "#1B1E22",     # dunkler Sockel / Sitzbankgestell
    "schwarz_gummi": "#141619",     # Gummi / Ergo-Lock / Netzwerkrack
    "weiss_fassade": "#EAECEF",     # RAL 9016 Verkehrsweiß
    "wandkopf": "#F8F9FA",          # leicht hellerer Schnittmodell-Wandkopf
    "innenwand": "#E3E7EA",         # saubere Innenwand
    "alu_silber": "#C6CCD0",        # eloxiertes Alu / Griffleisten
    "verzinkt": "#A8B0B6",          # verzinkter Stahl (Fachböden, RLT)
    "stahl_dunkel": "#3D444C",      # Maschinenstahl / Gitterboxen
    "rot_kiste": "#C4221E",         # Sichtlagerkästen / Stapler / Feuerlöscher
    "orange_regal": "#DE6214",      # Palettenregal-Traverse
    "karton": "#B48C5C",            # Kartonage / Holzpaletten
    "buche_hell": "#BE7E40",        # Buche-Multiplex / Sitzbankleisten
    "buche_dunkel": "#935924",      # Holzmaserung
    "beton_halle": "#8F969C",       # Industriebeton Montagehalle
    "werkstatt_boden": "#A6AEB5",   # Epoxidboden Werkstatt
    "umkleide_boden": "#DCE2E6",    # heller Boden Umkleide
    "buero_boden": "#C9B393",       # warmer Holz-/Vinylboden Büro
    "doppelboden": "#BDC4CA",       # Doppelboden Technikraum
    "asphalt": "#3B4046",           # Zufahrt / Parkplatz
    "pflaster": "#B7BDC2",          # Gehweg / Rampe
    "dach_folie": "#889098",        # Flachdach-Membran
    "pv_modul": "#0E1D38",          # dunkelblaue Photovoltaik-Zellen
    "gruen_rasen": "#587D49",       # Grünstreifen
    "gruen_hecke": "#3A5D30",       # Hecken / Bäume
    "gelb_markierung": "#E5AF14",   # Sicherheitsmarkierung / Hallenkran
    "weiss_markierung": "#EAECEE",  # Parkplatz-Streifen
    "rot_warn": "#C81E1A",          # GHS-Raute
    "keramik": "#F3F5F6",           # Waschbecken
}


# ---------- 2. Materialien ----------

MATS: dict[str, bpy.types.Material] = {}


def make_pbr_mat(
    name: str,
    color_hex: str,
    metallic: float = 0.0,
    roughness: float = 0.45,
    coat_weight: float = 0.0,
    coat_roughness: float = 0.2,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    """Physikalisch plausibles Principled-BSDF-Material anlegen."""
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(color_hex)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    MATS[name] = mat
    return mat


def make_wood_mat(name: str, light_hex: str, dark_hex: str, scale: float = 12.0, roughness: float = 0.36) -> bpy.types.Material:
    """Prozedurales Buchenholz mit warmer, realistischer Maserung."""
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.22
        bsdf.inputs["Coat Roughness"].default_value = 0.24

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.2, scale, scale)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.5
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.55
    wave = nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Y"
    wave.inputs["Scale"].default_value = 7.0
    wave.inputs["Distortion"].default_value = 4.2
    wave.inputs["Detail"].default_value = 3.5

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = hex_rgba(dark_hex)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = hex_rgba(light_hex)

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    bump.inputs["Distance"].default_value = 0.002

    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    MATS[name] = mat
    return mat


def make_multiplex_edge_mat(name: str) -> bpy.types.Material:
    """Geschichtete Buche-Multiplex-Kante (horizontale Furnierlagen über Z)."""
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.44

    tc = nodes.new("ShaderNodeTexCoord")
    wave = nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 180.0
    wave.inputs["Distortion"].default_value = 0.6

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.32
    ramp.color_ramp.elements[0].color = hex_rgba("#7F4B1E")
    ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[1].color = hex_rgba("#C88E54")

    links.new(tc.outputs["Object"], wave.inputs["Vector"])
    links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    MATS[name] = mat
    return mat


def make_pv_mat(name: str) -> bpy.types.Material:
    """Monokristallines PV-Modul mit feinem Zellraster und realistischer Glasreflexion."""
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = 0.25
    bsdf.inputs["Roughness"].default_value = 0.14
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.85
        bsdf.inputs["Coat Roughness"].default_value = 0.06

    tc = nodes.new("ShaderNodeTexCoord")
    brick = nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = 3.2
    brick.inputs["Mortar Size"].default_value = 0.03
    brick.inputs["Mortar Smooth"].default_value = 0.05
    brick.inputs["Brick Width"].default_value = 0.6
    brick.inputs["Row Height"].default_value = 0.6
    brick.inputs["Color1"].default_value = hex_rgba("#0D1C38")
    brick.inputs["Color2"].default_value = hex_rgba("#12264A")
    brick.inputs["Mortar"].default_value = hex_rgba("#7A8FA8")
    links.new(tc.outputs["Object"], brick.inputs["Vector"])
    links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    MATS[name] = mat
    return mat


def make_floor_mat(
    name: str,
    base_hex: str,
    tile_scale: float = 0.0,
    roughness: float = 0.55,
    noise_var: float = 0.06,
) -> bpy.types.Material:
    """Prozeduraler Industrieboden / Fliesen / Beton / Asphalt."""
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")

    tex_coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.6 if tile_scale == 0 else 4.0
    noise.inputs["Detail"].default_value = 5.0

    base_col = hex_rgba(base_hex)
    dark_col = (
        max(0.0, base_col[0] * (1.0 - noise_var)),
        max(0.0, base_col[1] * (1.0 - noise_var)),
        max(0.0, base_col[2] * (1.0 - noise_var)),
        1.0,
    )
    light_col = (
        min(1.0, base_col[0] * (1.0 + noise_var)),
        min(1.0, base_col[1] * (1.0 + noise_var)),
        min(1.0, base_col[2] * (1.0 + noise_var)),
        1.0,
    )

    mix_n = nodes.new("ShaderNodeMix")
    mix_n.data_type = "RGBA"
    mix_n.inputs["A"].default_value = dark_col
    mix_n.inputs["B"].default_value = light_col
    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], mix_n.inputs["Factor"])

    if tile_scale > 0.0:
        brick = nodes.new("ShaderNodeTexBrick")
        brick.offset = 0.0
        brick.inputs["Scale"].default_value = tile_scale
        brick.inputs["Mortar Size"].default_value = 0.016
        brick.inputs["Mortar Smooth"].default_value = 0.08
        brick.inputs["Brick Width"].default_value = 1.0
        brick.inputs["Row Height"].default_value = 1.0
        brick.inputs["Color1"].default_value = (1.0, 1.0, 1.0, 1.0)
        brick.inputs["Color2"].default_value = (0.95, 0.96, 0.97, 1.0)
        brick.inputs["Mortar"].default_value = (0.64, 0.67, 0.70, 1.0)
        links.new(tex_coord.outputs["Object"], brick.inputs["Vector"])

        mul = nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0
        links.new(mix_n.outputs["Result"], mul.inputs["A"])
        links.new(brick.outputs["Color"], mul.inputs["B"])
        links.new(mul.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        links.new(mix_n.outputs["Result"], bsdf.inputs["Base Color"])

    rough_map = nodes.new("ShaderNodeMapRange")
    rough_map.inputs["From Min"].default_value = 0.2
    rough_map.inputs["From Max"].default_value = 0.8
    rough_map.inputs["To Min"].default_value = max(0.15, roughness - 0.10)
    rough_map.inputs["To Max"].default_value = min(0.95, roughness + 0.10)
    links.new(noise.outputs["Fac"], rough_map.inputs["Value"])
    links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    MATS[name] = mat
    return mat


def make_glass_mat(
    name: str,
    tint_hex: str = "#DCECF0",
    roughness: float = 0.03,
    reflect_fac: float = 0.14,
) -> bpy.types.Material:
    """Klares Architektur-/Sicherheitsglas ohne Doppelbrechungs-Artefakte (Shadow-Bypass + saubere Reflexion)."""
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    out = nodes.get("Material Output")
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(tint_hex)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = 1.03  # Dünnglas-IOR: keine Verzerrung im Schrankinneren!
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = 0.94

    # Realistische Spiegelung über Layer-Weight + Schatten-Durchlass
    lw = nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = reflect_fac
    transp = nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = hex_rgba(tint_hex)
    glossy = nodes.new("ShaderNodeBsdfGlossy")
    glossy.inputs["Color"].default_value = (0.95, 0.98, 1.0, 1.0)
    glossy.inputs["Roughness"].default_value = roughness

    mix_thin = nodes.new("ShaderNodeMixShader")
    links.new(lw.outputs["Facing"], mix_thin.inputs["Fac"])
    links.new(transp.outputs["BSDF"], mix_thin.inputs[1])
    links.new(glossy.outputs["BSDF"], mix_thin.inputs[2])

    lp = nodes.new("ShaderNodeLightPath")
    mix_sh = nodes.new("ShaderNodeMixShader")
    links.new(lp.outputs["Is Shadow Ray"], mix_sh.inputs["Fac"])
    links.new(mix_thin.outputs["Shader"], mix_sh.inputs[1])
    links.new(transp.outputs["BSDF"], mix_sh.inputs[2])
    links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])

    MATS[name] = mat
    return mat


def make_logo_mat(name: str, image_path: Path, bg_hex: str = "#FFFFFF") -> bpy.types.Material:
    """Logo-Material aus Repository-PNG (wird in die .blend gepackt)."""
    if name in MATS:
        return MATS[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.35

    if image_path.exists():
        img = bpy.data.images.load(str(image_path), check_existing=True)
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.extension = "CLIP"
        mix_bg = nodes.new("ShaderNodeMix")
        mix_bg.data_type = "RGBA"
        mix_bg.inputs["A"].default_value = hex_rgba(bg_hex)
        links.new(tex.outputs["Alpha"], mix_bg.inputs["Factor"])
        links.new(tex.outputs["Color"], mix_bg.inputs["B"])
        links.new(mix_bg.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = hex_rgba(FARBEN["schaefer_blau"])

    MATS[name] = mat
    return mat


def init_materials() -> None:
    """Alle gemeinsamen Materialien anlegen."""
    # Pflicht-Material-Slot für Spind-Türen (Gesamtszene kann Farbe ändern)
    make_pbr_mat("tuer_farbe", FARBEN["lichtgrau"], metallic=0.14, roughness=0.38, coat_weight=0.14)
    make_pbr_mat("tuer_schaefer_blau", FARBEN["schaefer_blau"], metallic=0.10, roughness=0.36, coat_weight=0.16)
    make_pbr_mat("tuer_enzianblau", FARBEN["enzianblau"], metallic=0.10, roughness=0.36, coat_weight=0.16)
    make_pbr_mat("tuer_signalgelb", FARBEN["signalgelb"], metallic=0.08, roughness=0.36, coat_weight=0.18)

    # Standard-Lacke und Metalle
    make_pbr_mat("korpus_lichtgrau", FARBEN["lichtgrau"], metallic=0.14, roughness=0.40, coat_weight=0.10)
    make_pbr_mat("korpus_innen", FARBEN["lichtgrau_innen"], metallic=0.10, roughness=0.52)
    make_pbr_mat("sockel_dunkel", FARBEN["sockel_dunkel"], metallic=0.16, roughness=0.46)
    make_pbr_mat("anthrazit_metall", FARBEN["anthrazit"], metallic=0.24, roughness=0.40)
    make_pbr_mat("schwarz_gummi", FARBEN["schwarz_gummi"], metallic=0.0, roughness=0.72)
    make_pbr_mat("schwarz_lack", "#181B1F", metallic=0.18, roughness=0.36, coat_weight=0.12)
    make_pbr_mat("alu_silber", FARBEN["alu_silber"], metallic=0.92, roughness=0.26)
    make_pbr_mat("chrom", "#DCE1E5", metallic=1.0, roughness=0.16)
    make_pbr_mat("verzinkt", FARBEN["verzinkt"], metallic=0.88, roughness=0.34)
    make_pbr_mat("stahl_dunkel", FARBEN["stahl_dunkel"], metallic=0.85, roughness=0.36)
    make_pbr_mat("lueftung_dunkel", "#15181C", metallic=0.05, roughness=0.88)
    make_pbr_mat("etikett_weiss", "#F4F5F6", metallic=0.0, roughness=0.52)
    make_pbr_mat("rot_warn", FARBEN["rot_warn"], metallic=0.0, roughness=0.40)
    make_pbr_mat("rot_kiste", FARBEN["rot_kiste"], metallic=0.04, roughness=0.38)
    make_pbr_mat("blau_kiste", FARBEN["enzianblau"], metallic=0.04, roughness=0.38)
    make_pbr_mat("schaefer_blau_akzent", FARBEN["schaefer_blau"], metallic=0.12, roughness=0.36, coat_weight=0.14)
    make_pbr_mat("orange_regal", FARBEN["orange_regal"], metallic=0.12, roughness=0.40)
    make_pbr_mat("gelb_kran", FARBEN["gelb_markierung"], metallic=0.16, roughness=0.38)
    make_pbr_mat("karton", FARBEN["karton"], metallic=0.0, roughness=0.78)
    make_pbr_mat("keramik", FARBEN["keramik"], metallic=0.0, roughness=0.16, coat_weight=0.32)
    make_pbr_mat("spiegel", "#E5EAEE", metallic=1.0, roughness=0.04)

    # Holz (Buche Multiplex + Kante + Massiv)
    make_wood_mat("buche_multiplex", FARBEN["buche_hell"], FARBEN["buche_dunkel"], scale=10.0, roughness=0.36)
    make_multiplex_edge_mat("buche_kante")
    make_wood_mat("buche_leiste", "#C48242", "#9A5F28", scale=14.0, roughness=0.34)
    make_wood_mat("holz_palette", "#B58E5A", "#8F6B3E", scale=8.0, roughness=0.72)

    # Architektur-Materialien
    make_pbr_mat("fassade_weiss", FARBEN["weiss_fassade"], metallic=0.06, roughness=0.42)
    make_pbr_mat("innenwand", FARBEN["innenwand"], metallic=0.0, roughness=0.60)
    make_pbr_mat("wandkopf", FARBEN["wandkopf"], metallic=0.0, roughness=0.48)
    make_pbr_mat("moebel_weiss", "#EFF1F3", metallic=0.02, roughness=0.36, coat_weight=0.08)
    make_pbr_mat("dach_folie", FARBEN["dach_folie"], metallic=0.0, roughness=0.70)
    make_pv_mat("pv_modul")
    make_pbr_mat("gruen_rasen", FARBEN["gruen_rasen"], metallic=0.0, roughness=0.88)
    make_pbr_mat("gruen_hecke", FARBEN["gruen_hecke"], metallic=0.0, roughness=0.82)
    make_pbr_mat("markierung_gelb", FARBEN["gelb_markierung"], metallic=0.0, roughness=0.50)
    make_pbr_mat("markierung_weiss", FARBEN["weiss_markierung"], metallic=0.0, roughness=0.52)
    make_pbr_mat("stamm_holz", "#5B4433", metallic=0.0, roughness=0.85)

    # Böden
    make_floor_mat("beton_halle", FARBEN["beton_halle"], tile_scale=0.0, roughness=0.56, noise_var=0.08)
    make_floor_mat("werkstatt_boden", FARBEN["werkstatt_boden"], tile_scale=0.0, roughness=0.44, noise_var=0.05)
    make_floor_mat("umkleide_boden", FARBEN["umkleide_boden"], tile_scale=1.6, roughness=0.34, noise_var=0.03)
    make_floor_mat("buero_boden", FARBEN["buero_boden"], tile_scale=0.0, roughness=0.40, noise_var=0.06)
    make_floor_mat("doppelboden", FARBEN["doppelboden"], tile_scale=1.66, roughness=0.40, noise_var=0.03)
    make_floor_mat("asphalt", FARBEN["asphalt"], tile_scale=0.0, roughness=0.76, noise_var=0.08)
    make_floor_mat("pflaster", FARBEN["pflaster"], tile_scale=2.0, roughness=0.66, noise_var=0.05)
    make_floor_mat("beton_micro_dc", "#B2B7BC", tile_scale=0.0, roughness=0.60, noise_var=0.05)

    # Glas & selbstleuchtende Akzente (sparsam, SPEC)
    make_glass_mat("glas_klar", "#EAF4F7", roughness=0.02, reflect_fac=0.14)
    make_glass_mat("glas_fassade", "#9CBCD0", roughness=0.04, reflect_fac=0.30)
    make_glass_mat("glas_oberlicht", "#DCEBF2", roughness=0.10, reflect_fac=0.22)
    make_pbr_mat("led_gruen", "#18E05A", roughness=0.2, emission_hex="#18E05A", emission_strength=4.0)
    make_pbr_mat("led_blau", "#00B4FF", roughness=0.2, emission_hex="#00B4FF", emission_strength=4.0)
    make_pbr_mat("screen_ui", "#102840", roughness=0.18, emission_hex="#1E6EA8", emission_strength=1.5)
    make_pbr_mat("screen_hell", "#D8E8F4", roughness=0.20, emission_hex="#9CC8E8", emission_strength=1.1)

    # Gepackte SCHÄFER-Logos aus Repository
    make_logo_mat("logo_schaefer_be", LOGO_BE_PATH, bg_hex="#FFFFFF")
    make_logo_mat("logo_schaefer_zeichen", LOGO_ZEICHEN_PATH, bg_hex="#FFFFFF")


# ---------- 3. Geometrie-Baukasten ----------


def get_or_create_collection(name: str) -> bpy.types.Collection:
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def override_slot_mat(obj: bpy.types.Object, slot_idx: int, mat: bpy.types.Material) -> None:
    """Material-Slot auf Objektebene überschreiben (Mesh-Daten bleiben geteilt)."""
    slot = obj.material_slots[slot_idx]
    slot.link = "OBJECT"
    slot.material = mat


def bm_add_box(
    bm: bmesh.types.BMesh,
    size: tuple[float, float, float],
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.0,
    segments: int = 1,
    mat_idx: int = 0,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> list:
    """Quader (optional gefast) zum BMesh hinzufügen."""
    sx, sy, sz = size
    m_scale = Matrix.Diagonal((sx, sy, sz, 1.0))
    m_rot = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    m_trans = Matrix.Translation(Vector(center))
    mat = m_trans @ m_rot @ m_scale
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = res["verts"]
    vset = set(verts)
    faces = [f for f in bm.faces if all(v in vset for v in f.verts)]
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bev = bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel,
            offset_type="OFFSET",
            segments=segments,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
        for f in bev.get("faces", []):
            f.material_index = mat_idx
    return verts


def bm_add_wedge_ramp(
    bm: bmesh.types.BMesh,
    x0: float,
    x1: float,
    y0: float,
    y1: float,
    z_base: float,
    h_left: float,
    h_right: float,
    mat_idx: int = 0,
) -> None:
    """Solide Keil-Rampe mit absolut flacher Unterseite bei z_base (kein Eintauchen unter Z=0!)."""
    v_bl0 = bm.verts.new((x0, y0, z_base))
    v_br0 = bm.verts.new((x1, y0, z_base))
    v_br1 = bm.verts.new((x1, y1, z_base))
    v_bl1 = bm.verts.new((x0, y1, z_base))
    v_tl0 = bm.verts.new((x0, y0, z_base + h_left))
    v_tr0 = bm.verts.new((x1, y0, z_base + h_right))
    v_tr1 = bm.verts.new((x1, y1, z_base + h_right))
    v_tl1 = bm.verts.new((x0, y1, z_base + h_left))
    faces = [
        bm.faces.new((v_bl0, v_bl1, v_br1, v_br0)),  # Boden
        bm.faces.new((v_tl0, v_tr0, v_tr1, v_tl1)),  # Schräge Fahrfläche
        bm.faces.new((v_bl0, v_br0, v_tr0, v_tl0)),  # Südseite
        bm.faces.new((v_bl1, v_tl1, v_tr1, v_br1)),  # Nordseite
        bm.faces.new((v_bl0, v_tl0, v_tl1, v_bl1)),  # Linke Stirnseite
        bm.faces.new((v_br0, v_br1, v_tr1, v_tr0)),  # Rechte Stirnseite
    ]
    for f in faces:
        f.material_index = mat_idx


def bm_add_cyl(
    bm: bmesh.types.BMesh,
    radius: float,
    depth: float,
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    segs: int = 16,
    mat_idx: int = 0,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel_caps: float = 0.0,
) -> list:
    """Zylinder zum BMesh hinzufügen."""
    m_rot = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    m_trans = Matrix.Translation(Vector(center))
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=depth,
        matrix=m_trans @ m_rot,
    )
    verts = res["verts"]
    vset = set(verts)
    faces = [f for f in bm.faces if all(v in vset for v in f.verts)]
    for f in faces:
        f.material_index = mat_idx
    if bevel_caps > 0.0:
        cap_edges = [e for f in faces if len(f.verts) == segs for e in f.edges]
        if cap_edges:
            bev = bmesh.ops.bevel(
                bm,
                geom=list(set(cap_edges)),
                offset=bevel_caps,
                offset_type="OFFSET",
                segments=1,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            for f in bev.get("faces", []):
                f.material_index = mat_idx
    return verts


def finish_mesh(
    name: str,
    bm: bmesh.types.BMesh,
    col: bpy.types.Collection,
    materials: list[bpy.types.Material],
    location: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    smooth: bool = False,
) -> bpy.types.Object:
    """BMesh in Blender-Mesh-Objekt umwandeln, Normalen richten und in Sammlung legen."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    for m in materials:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    col.objects.link(obj)
    return obj


def create_empty(
    name: str,
    col: bpy.types.Collection,
    location: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object | None = None,
    abnehmbar: bool = False,
) -> bpy.types.Object:
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "PLAIN_AXES"
    empty.empty_display_size = 0.5
    empty.location = location
    empty.rotation_euler = rotation
    col.objects.link(empty)
    if parent is not None:
        empty.parent = parent
    if abnehmbar:
        empty["abnehmbar"] = True
    return empty


def create_uv_plane(
    name: str,
    width: float,
    height: float,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
    location: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> bpy.types.Object:
    """Rechteck mit sauberem 0..1-UV für Logos/Plaketten (zeigt standardmäßig nach -Y)."""
    bm = bmesh.new()
    hw, hh = width / 2.0, height / 2.0
    v0 = bm.verts.new((-hw, 0.0, -hh))
    v1 = bm.verts.new((hw, 0.0, -hh))
    v2 = bm.verts.new((hw, 0.0, hh))
    v3 = bm.verts.new((-hw, 0.0, hh))
    f = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    return finish_mesh(name, bm, col, [mat], location=location, rotation=rotation)


def add_cabinet_shell(
    bm: bmesh.types.BMesh,
    w: float,
    d: float,
    h: float,
    z0: float = 0.0,
    wall_t: float = 0.020,
    front_frame: float = 0.024,
    bevel: float = 0.0025,
    mat_outer: int = 0,
    mat_inner: int = 1,
    mullions_x: list[float] | None = None,
) -> None:
    """Offener Blechschrank-Korpus mit echter Wandstärke, Frontrahmen und optionalen Mittelstegen."""
    bm_add_box(bm, (wall_t, d, h), (-w / 2 + wall_t / 2, 0.0, z0 + h / 2), bevel=bevel, mat_idx=mat_outer)
    bm_add_box(bm, (wall_t, d, h), (w / 2 - wall_t / 2, 0.0, z0 + h / 2), bevel=bevel, mat_idx=mat_outer)
    bm_add_box(bm, (w - 2 * wall_t, d, wall_t), (0.0, 0.0, z0 + h - wall_t / 2), bevel=bevel * 0.7, mat_idx=mat_outer)
    bm_add_box(bm, (w - 2 * wall_t, d, wall_t), (0.0, 0.0, z0 + wall_t / 2), bevel=bevel * 0.7, mat_idx=mat_outer)
    bm_add_box(
        bm,
        (w - 2 * wall_t, wall_t, h - 2 * wall_t),
        (0.0, d / 2 - wall_t / 2, z0 + h / 2),
        bevel=0.0,
        mat_idx=mat_outer,
    )
    bm_add_box(
        bm,
        (w - 2 * wall_t - 0.004, 0.004, h - 2 * wall_t - 0.004),
        (0.0, d / 2 - wall_t - 0.002, z0 + h / 2),
        bevel=0.0,
        mat_idx=mat_inner,
    )
    if front_frame > wall_t:
        extra = front_frame - wall_t
        bm_add_box(
            bm,
            (extra, wall_t, h - 2 * wall_t),
            (-w / 2 + wall_t + extra / 2, -d / 2 + wall_t / 2, z0 + h / 2),
            bevel=bevel * 0.6,
            mat_idx=mat_outer,
        )
        bm_add_box(
            bm,
            (extra, wall_t, h - 2 * wall_t),
            (w / 2 - wall_t - extra / 2, -d / 2 + wall_t / 2, z0 + h / 2),
            bevel=bevel * 0.6,
            mat_idx=mat_outer,
        )
    for mx in mullions_x or []:
        bm_add_box(
            bm,
            (0.018, d - wall_t - 0.006, h - 2 * wall_t),
            (mx, 0.003, z0 + h / 2),
            bevel=bevel * 0.5,
            mat_idx=mat_outer,
        )


def add_vent_grid(
    bm: bmesh.types.BMesh,
    cx: float,
    y_front: float,
    cz: float,
    cols: int,
    rows: int,
    hole_w: float = 0.009,
    hole_h: float = 0.006,
    pitch_x: float = 0.016,
    pitch_z: float = 0.015,
    mat_idx: int = 1,
) -> None:
    """Sauberes Lüftungslochbild auf der Tür-/Sockelfront."""
    start_x = cx - (cols - 1) * pitch_x / 2.0
    start_z = cz - (rows - 1) * pitch_z / 2.0
    for r in range(rows):
        for c in range(cols):
            hx = start_x + c * pitch_x
            hz = start_z + r * pitch_z
            bm_add_box(bm, (hole_w, 0.003, hole_h), (hx, y_front - 0.0008, hz), bevel=0.0, mat_idx=mat_idx)


def add_ergo_lock(bm: bmesh.types.BMesh, x: float, y_front: float, z: float, mat_black: int, mat_metal: int) -> None:
    """SCHÄFER Ergo-Lock Drehgriff (wie Foto fluegeltuerschrank / umweltschrank)."""
    bm_add_box(bm, (0.056, 0.012, 0.068), (x, y_front - 0.004, z), bevel=0.003, segments=2, mat_idx=mat_black)
    bm_add_box(bm, (0.020, 0.024, 0.048), (x, y_front - 0.014, z), bevel=0.003, segments=2, mat_idx=mat_black)
    bm_add_cyl(
        bm,
        radius=0.0065,
        depth=0.006,
        center=(x, y_front - 0.026, z - 0.007),
        segs=10,
        mat_idx=mat_metal,
        rot_euler=(math.pi / 2, 0.0, 0.0),
    )


def add_drehriegel(bm: bmesh.types.BMesh, x: float, y_front: float, z: float, mat_black: int, mat_metal: int) -> None:
    """Drehriegel- / Zylinderschloss für BA26-Spindtür."""
    bm_add_cyl(
        bm,
        radius=0.016,
        depth=0.006,
        center=(x, y_front - 0.003, z),
        segs=14,
        mat_idx=mat_black,
        rot_euler=(math.pi / 2, 0.0, 0.0),
        bevel_caps=0.0015,
    )
    bm_add_cyl(
        bm,
        radius=0.011,
        depth=0.016,
        center=(x, y_front - 0.011, z),
        segs=12,
        mat_idx=mat_metal,
        rot_euler=(math.pi / 2, 0.0, 0.0),
        bevel_caps=0.0015,
    )
    bm_add_box(bm, (0.009, 0.017, 0.032), (x, y_front - 0.013, z - 0.004), bevel=0.002, mat_idx=mat_metal)


def add_badge_plate(
    bm: bmesh.types.BMesh,
    x: float,
    y_front: float,
    z: float,
    w: float = 0.056,
    h: float = 0.014,
    mat_idx: int = 2,
) -> None:
    """Kleines SCHÄFER-Typenschild oben links am Schrankrahmen."""
    bm_add_box(bm, (w, 0.003, h), (x, y_front - 0.0015, z), bevel=0.0008, mat_idx=mat_idx)


def place_collection_linked(
    src_col_name: str,
    dst_col: bpy.types.Collection,
    prefix: str,
    location: tuple[float, float, float],
    rot_z: float = 0.0,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """Sammlung als verknüpfte Duplikate (geteiltes object.data) unter einem Anchor-Empty platzieren.
    Kopiert explizit location/rotation_euler/scale, damit alle Relativlagen vor Depsgraph-Update exakt erhalten bleiben!"""
    src_col = bpy.data.collections[src_col_name]
    anchor = create_empty(f"{prefix}_anker", dst_col, location=location, rotation=(0.0, 0.0, rot_z), parent=parent)

    obj_map: dict[bpy.types.Object, bpy.types.Object] = {}
    for src in list(src_col.objects):
        dup = bpy.data.objects.new(f"{prefix}_{src.name}", src.data)
        dup.location = src.location.copy()
        dup.rotation_euler = src.rotation_euler.copy()
        dup.scale = src.scale.copy()
        if src.type == "EMPTY":
            dup.empty_display_type = src.empty_display_type
            dup.empty_display_size = src.empty_display_size
        if src.type == "MESH":
            for idx, slot in enumerate(src.material_slots):
                if slot.link == "OBJECT":
                    dup.material_slots[idx].link = "OBJECT"
                    dup.material_slots[idx].material = slot.material
        dst_col.objects.link(dup)
        obj_map[src] = dup

    for src, dup in obj_map.items():
        if src.parent in obj_map:
            dup.parent = obj_map[src.parent]
            dup.matrix_parent_inverse = src.matrix_parent_inverse.copy()
        else:
            dup.parent = anchor
    return anchor


# ---------- 4. Produkt-Sammlungen ----------


def build_spind_ba26() -> bpy.types.Collection:
    """1. Kleiderspind BA26: 2 Abteile à 300 mm (600 × 500 × 1800 mm + 100 mm Sockel = 1900 mm)."""
    col = get_or_create_collection("spind_ba26")
    W, D, H_BODY, H_SOCKEL = 0.600, 0.500, 1.800, 0.100

    # Sockel (100 mm, leicht eingerückt, dunkel anthrazit wie Foto spind-sockel.webp)
    bm_s = bmesh.new()
    bm_add_box(bm_s, (W - 0.004, D - 0.022, H_SOCKEL), (0.0, 0.009, H_SOCKEL / 2.0), bevel=0.002, mat_idx=0)
    add_vent_grid(bm_s, 0.0, -D / 2.0 + 0.020, H_SOCKEL * 0.48, cols=14, rows=2, hole_w=0.010, hole_h=0.005, pitch_x=0.020, pitch_z=0.012, mat_idx=1)
    finish_mesh("spind_ba26_sockel", bm_s, col, [MATS["sockel_dunkel"], MATS["lueftung_dunkel"]])

    # Korpus (600 × 500 × 1800 mm, lichtgrau RAL 7035, Z = 0.100..1.900)
    bm_k = bmesh.new()
    add_cabinet_shell(
        bm_k,
        W,
        D,
        H_BODY,
        z0=0.0,
        wall_t=0.018,
        front_frame=0.022,
        bevel=0.0025,
        mat_outer=0,
        mat_inner=1,
        mullions_x=[0.0],
    )
    # Innenleben: Hutboden + Kleiderstange je Abteil
    for cx in (-0.150, 0.150):
        bm_add_box(bm_k, (0.270, D - 0.055, 0.014), (cx, 0.005, 1.470), bevel=0.001, mat_idx=1)
        bm_add_cyl(
            bm_k,
            radius=0.010,
            depth=0.268,
            center=(cx, -0.02, 1.400),
            segs=10,
            mat_idx=2,
            rot_euler=(0.0, math.pi / 2.0, 0.0),
        )
    # SCHÄFER-Typenschild oben links im Rahmen (dunkle Plakette + silberner Rand)
    add_badge_plate(bm_k, -W / 2.0 + 0.052, -D / 2.0, H_BODY - 0.010, w=0.052, h=0.011, mat_idx=3)
    finish_mesh(
        "spind_ba26_korpus",
        bm_k,
        col,
        [MATS["korpus_lichtgrau"], MATS["korpus_innen"], MATS["alu_silber"], MATS["anthrazit_metall"]],
        location=(0.0, 0.0, H_SOCKEL),
    )

    # Geteiltes Tür-Mesh (Ursprung im Scharnier rechts, Breite 0.272 m × Höhe 1.756 m)
    DOOR_W = 0.272
    DOOR_H = 1.756
    DOOR_T = 0.018
    bm_d = bmesh.new()
    # Doppelt abgekantetes Türblatt mit sauberer Lichtkante
    bm_add_box(
        bm_d,
        (DOOR_W, DOOR_T, DOOR_H),
        (-DOOR_W / 2.0, 0.0, DOOR_H / 2.0),
        bevel=0.0035,
        segments=2,
        mat_idx=0,  # Slot 0 = tuer_farbe!
    )
    # Lüftungslochung oben & unten (10×5 Lochraster, wie Foto spind-sockel.webp)
    add_vent_grid(bm_d, -DOOR_W / 2.0, -DOOR_T / 2.0, DOOR_H - 0.100, cols=10, rows=5, hole_w=0.008, hole_h=0.006, pitch_x=0.016, pitch_z=0.016, mat_idx=1)
    add_vent_grid(bm_d, -DOOR_W / 2.0, -DOOR_T / 2.0, 0.112, cols=10, rows=5, hole_w=0.008, hole_h=0.006, pitch_x=0.016, pitch_z=0.016, mat_idx=1)
    # Namensschild-Rahmen (Edelstahl) + weißes Einsteckschild
    bm_add_box(bm_d, (0.072, 0.004, 0.036), (-DOOR_W / 2.0, -DOOR_T / 2.0 - 0.0015, DOOR_H - 0.215), bevel=0.0012, mat_idx=2)
    bm_add_box(bm_d, (0.060, 0.003, 0.025), (-DOOR_W / 2.0, -DOOR_T / 2.0 - 0.0030, DOOR_H - 0.215), bevel=0.0, mat_idx=3)
    # Drehriegel-/Zylinderschloss links an der Tür
    add_drehriegel(bm_d, -DOOR_W + 0.032, -DOOR_T / 2.0, 0.920, mat_black=4, mat_metal=2)
    # Scharnierstifte rechts
    for hz in (0.16, DOOR_H - 0.16):
        bm_add_cyl(bm_d, radius=0.0045, depth=0.036, center=(0.0, -DOOR_T / 2.0 + 0.002, hz), segs=8, mat_idx=2)

    tuer_mats = [
        MATS["tuer_farbe"],      # Slot 0: umfärbbar durch Gesamtszene!
        MATS["lueftung_dunkel"],
        MATS["chrom"],
        MATS["etikett_weiss"],
        MATS["sockel_dunkel"],
    ]
    tuer_l = finish_mesh(
        "tuer_spind_links",
        bm_d,
        col,
        tuer_mats,
        location=(-0.012, -D / 2.0 + DOOR_T / 2.0 + 0.002, H_SOCKEL + 0.022),
    )
    tuer_r = bpy.data.objects.new("tuer_spind_rechts", tuer_l.data)
    tuer_r.location = (W / 2.0 - 0.024, -D / 2.0 + DOOR_T / 2.0 + 0.002, H_SOCKEL + 0.022)
    col.objects.link(tuer_r)
    return col


def build_spind_reihe() -> bpy.types.Collection:
    """2. Reihe aus 6 BA26-Spinden (Instanzen) auf Unterbau-Sitzbank (Buche-Leisten, Stahlgestell)."""
    col = get_or_create_collection("spind_reihe")
    N = 6
    SPIND_W = 0.600
    SPIND_D = 0.500
    BENCH_OVERHANG = 0.350
    TOTAL_W = N * SPIND_W
    TOTAL_D = SPIND_D + BENCH_OVERHANG
    BENCH_H = 0.390

    Y_SPIND = BENCH_OVERHANG / 2.0
    Y_FRONT = -TOTAL_D / 2.0
    Y_BACK = TOTAL_D / 2.0

    # Stahlgestell der Unterbau-Sitzbank (Vierkantrohr 32 × 32 mm, Anthrazit/Schwarz)
    bm_g = bmesh.new()
    TUBE = 0.032
    LEG_XS = [-TOTAL_W / 2.0 + 0.04, -0.60, 0.60, TOTAL_W / 2.0 - 0.04]
    for lx in LEG_XS:
        bm_add_box(bm_g, (TUBE, TUBE, BENCH_H - 0.008), (lx, Y_BACK - 0.04, (BENCH_H + 0.008) / 2.0), bevel=0.002, mat_idx=0)
        bm_add_box(bm_g, (TUBE, TUBE, BENCH_H - 0.008), (lx, Y_FRONT + 0.04, (BENCH_H + 0.008) / 2.0), bevel=0.002, mat_idx=0)
        bm_add_box(bm_g, (TUBE + 0.006, TUBE + 0.006, 0.010), (lx, Y_BACK - 0.04, 0.005), bevel=0.001, mat_idx=1)
        bm_add_box(bm_g, (TUBE + 0.006, TUBE + 0.006, 0.010), (lx, Y_FRONT + 0.04, 0.005), bevel=0.001, mat_idx=1)
        bm_add_box(bm_g, (TUBE, TOTAL_D - 0.08, TUBE), (lx, 0.0, BENCH_H - TUBE / 2.0), bevel=0.002, mat_idx=0)
    for ly in (Y_BACK - 0.04, Y_SPIND - SPIND_D / 2.0 + 0.04, Y_FRONT + 0.04):
        bm_add_box(bm_g, (TOTAL_W - 0.06, TUBE, TUBE), (0.0, ly, BENCH_H - TUBE / 2.0), bevel=0.002, mat_idx=0)
    finish_mesh("sitzbank_gestell", bm_g, col, [MATS["sockel_dunkel"], MATS["schwarz_gummi"]])

    # 3 durchgehende Buche-Holzleisten vorn (abgerundete Kanten + Senkschrauben)
    bm_h = bmesh.new()
    SLAT_D = 0.096
    SLAT_H = 0.028
    for i in range(3):
        sy = Y_FRONT + 0.060 + i * 0.112
        bm_add_box(
            bm_h,
            (TOTAL_W, SLAT_D, SLAT_H),
            (0.0, sy, BENCH_H + SLAT_H / 2.0),
            bevel=0.0045,
            segments=2,
            mat_idx=0,
        )
        for lx in LEG_XS:
            bm_add_cyl(bm_h, radius=0.005, depth=0.003, center=(lx, sy, BENCH_H + SLAT_H + 0.001), segs=8, mat_idx=1)
    finish_mesh("sitzbank_holzleisten", bm_h, col, [MATS["buche_leiste"], MATS["chrom"]])

    # 6 BA26-Spinde als verknüpfte Instanzen (geteiltes Mesh von spind_ba26!)
    src_korpus = bpy.data.objects["spind_ba26_korpus"]
    src_tuer = bpy.data.objects["tuer_spind_links"]

    # Hochwertiger ruhiger Markenwechsel: Lichtgrau / SCHÄFER-Blau im Wechsel über alle 6 Spinde
    farben_folge = [
        None,                       # Lichtgrau (Standard tuer_farbe)
        MATS["tuer_schaefer_blau"], # SCHÄFER-Blau (#009FE3)
        None,
        MATS["tuer_schaefer_blau"],
        None,
        MATS["tuer_schaefer_blau"],
    ]
    DOOR_T = 0.018
    for i in range(N):
        cx = -TOTAL_W / 2.0 + (i + 0.5) * SPIND_W
        k_obj = bpy.data.objects.new(f"spind_reihe_korpus_{i + 1:02d}", src_korpus.data)
        k_obj.location = (cx, Y_SPIND, BENCH_H)
        col.objects.link(k_obj)

        for suffix, dx in [("l", -0.012), ("r", SPIND_W / 2.0 - 0.024)]:
            t_obj = bpy.data.objects.new(f"tuer_reihe_{i + 1:02d}_{suffix}", src_tuer.data)
            t_obj.location = (cx + dx, Y_SPIND - SPIND_D / 2.0 + DOOR_T / 2.0 + 0.002, BENCH_H + 0.022)
            col.objects.link(t_obj)
            if farben_folge[i] is not None:
                override_slot_mat(t_obj, 0, farben_folge[i])
    return col


def build_werkbank() -> bpy.types.Collection:
    """3. Werkbank 2000 × 750 × 850 mm: Buche-Multiplex mit Schichtholzkante, lichtgraues Gestell, blauer Hängeschrank, Schraubstock."""
    col = get_or_create_collection("werkbank")
    W, D, H = 2.000, 0.750, 0.850
    PLATTE_T = 0.042
    Z_PLATTE_U = H - PLATTE_T

    # Buche-Multiplex-Platte (2000 × 750 × 42 mm): Ober-/Unterseite Buche, 4 Seitenflächen Schichtholz-Kante!
    bm_p = bmesh.new()
    bm_add_box(bm_p, (W, D, PLATTE_T), (0.0, 0.0, Z_PLATTE_U + PLATTE_T / 2.0), bevel=0.003, segments=2, mat_idx=0)
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    for f in bm_p.faces:
        if abs(f.normal.z) < 0.55:
            f.material_index = 1  # Multiplex-Furnierkante!
    finish_mesh("werkbank_platte", bm_p, col, [MATS["buche_multiplex"], MATS["buche_kante"]])

    # Lichtgraues Stahlgestell (2 stabile H-Beinrahmen + Längszargen)
    bm_g = bmesh.new()
    LEG = 0.052
    LEG_X = W / 2.0 - 0.110
    LEG_YF = -D / 2.0 + 0.075
    LEG_YB = D / 2.0 - 0.075
    FOOT_H = 0.014
    for sx in (-1.0, 1.0):
        lx = sx * LEG_X
        bm_add_box(bm_g, (LEG, LEG, Z_PLATTE_U - FOOT_H), (lx, LEG_YF, FOOT_H + (Z_PLATTE_U - FOOT_H) / 2.0), bevel=0.0025, mat_idx=0)
        bm_add_box(bm_g, (LEG, LEG, Z_PLATTE_U - FOOT_H), (lx, LEG_YB, FOOT_H + (Z_PLATTE_U - FOOT_H) / 2.0), bevel=0.0025, mat_idx=0)
        bm_add_box(bm_g, (LEG + 0.008, LEG + 0.008, FOOT_H), (lx, LEG_YF, FOOT_H / 2.0), bevel=0.001, mat_idx=1)
        bm_add_box(bm_g, (LEG + 0.008, LEG + 0.008, FOOT_H), (lx, LEG_YB, FOOT_H / 2.0), bevel=0.001, mat_idx=1)
        depth_span = LEG_YB - LEG_YF - LEG
        bm_add_box(bm_g, (LEG, depth_span, 0.048), (lx, 0.0, Z_PLATTE_U - 0.024), bevel=0.002, mat_idx=0)
        bm_add_box(bm_g, (LEG * 0.85, depth_span, 0.044), (lx, 0.0, 0.210), bevel=0.002, mat_idx=0)
    span_x = 2 * LEG_X - LEG
    bm_add_box(bm_g, (span_x, 0.036, 0.065), (0.0, LEG_YB, Z_PLATTE_U - 0.032), bevel=0.002, mat_idx=0)
    bm_add_box(bm_g, (span_x, 0.032, 0.044), (0.0, LEG_YB, 0.210), bevel=0.002, mat_idx=0)
    bm_add_box(bm_g, (span_x, 0.030, 0.040), (0.0, LEG_YF + 0.04, Z_PLATTE_U - 0.020), bevel=0.0015, mat_idx=0)
    finish_mesh("werkbank_gestell", bm_g, col, [MATS["korpus_lichtgrau"], MATS["sockel_dunkel"]])

    # Hängeschrank rechts (bündig gefüllt mit 3 enzianblauen Schubladen + Alu-Griffleisten, wie welt-betrieb-2.webp!)
    CW, CD, CH = 0.620, 0.580, 0.480
    CX = LEG_X - LEG / 2.0 - CW / 2.0 - 0.012
    CY = -0.020
    CZ0 = Z_PLATTE_U - CH
    bm_c = bmesh.new()
    add_cabinet_shell(bm_c, CW, CD, CH, z0=CZ0, wall_t=0.020, front_frame=0.022, bevel=0.002, mat_outer=0, mat_inner=1)
    # Obere Schlossblende (34 mm) + 3 bündige Schubladen (100 + 132 + 190 = 422 mm, füllen bis zum Unterboden!)
    bm_add_box(bm_c, (CW - 0.040, 0.022, 0.028), (0.0, -CD / 2.0 + 0.011, CZ0 + CH - 0.032), bevel=0.001, mat_idx=0)
    drawer_heights = [0.100, 0.132, 0.184]
    gap = 0.005
    z_top = CZ0 + CH - 0.048
    for dh in drawer_heights:
        zc = z_top - dh / 2.0
        bm_add_box(bm_c, (CW - 0.048, 0.020, dh - gap), (0.0, -CD / 2.0 + 0.008, zc), bevel=0.002, segments=2, mat_idx=2)
        bm_add_box(bm_c, (CW - 0.048, 0.024, 0.020), (0.0, -CD / 2.0 - 0.004, z_top - 0.013), bevel=0.0015, mat_idx=3)
        bm_add_box(bm_c, (CW - 0.092, 0.003, 0.010), (0.0, -CD / 2.0 - 0.016, z_top - 0.013), bevel=0.0, mat_idx=4)
        z_top -= dh
    # Zylinderschloss + kleines Typenschild in oberer Blende
    bm_add_cyl(bm_c, radius=0.009, depth=0.008, center=(0.0, -CD / 2.0 - 0.002, CZ0 + CH - 0.032), segs=12, mat_idx=3, rot_euler=(math.pi / 2.0, 0.0, 0.0))
    add_badge_plate(bm_c, -CW / 2.0 + 0.060, -CD / 2.0, CZ0 + CH - 0.032, w=0.046, h=0.010, mat_idx=5)
    finish_mesh(
        "werkbank_haengeschrank",
        bm_c,
        col,
        [MATS["korpus_lichtgrau"], MATS["korpus_innen"], MATS["tuer_enzianblau"], MATS["alu_silber"], MATS["etikett_weiss"], MATS["anthrazit_metall"]],
        location=(CX, CY, 0.0),
    )

    # Schraubstock vorn links (raffiniertere Guss-Silhouette mit Amboss, gehärteten Backen & Chrom-Knebel)
    bm_v = bmesh.new()
    bm_add_box(bm_v, (0.148, 0.215, 0.018), (0.0, 0.025, 0.009), bevel=0.003, mat_idx=0)
    for bx in (-0.056, 0.056):
        for by in (-0.06, 0.11):
            bm_add_cyl(bm_v, radius=0.008, depth=0.010, center=(bx, by, 0.020), segs=6, mat_idx=1)
    # Fester Gusskörper + Ambossplatte
    bm_add_box(bm_v, (0.114, 0.155, 0.088), (0.0, 0.050, 0.060), bevel=0.008, segments=2, mat_idx=0)
    bm_add_box(bm_v, (0.092, 0.082, 0.014), (0.0, 0.082, 0.108), bevel=0.002, mat_idx=1)
    # Hinterer Backenturm + gehärtete Stahlbacke
    bm_add_box(bm_v, (0.128, 0.042, 0.072), (0.0, -0.018, 0.126), bevel=0.005, segments=2, mat_idx=0)
    bm_add_box(bm_v, (0.128, 0.012, 0.028), (0.0, -0.042, 0.148), bevel=0.001, mat_idx=1)
    # Prismatische Führungsschiene + vorderer beweglicher Backen
    bm_add_box(bm_v, (0.060, 0.220, 0.044), (0.0, -0.072, 0.056), bevel=0.004, mat_idx=1)
    bm_add_box(bm_v, (0.128, 0.042, 0.086), (0.0, -0.105, 0.120), bevel=0.005, segments=2, mat_idx=0)
    bm_add_box(bm_v, (0.128, 0.012, 0.028), (0.0, -0.081, 0.148), bevel=0.001, mat_idx=1)
    # Spindelkopf + Knebelstange + Endkappen
    bm_add_cyl(bm_v, radius=0.018, depth=0.048, center=(0.0, -0.148, 0.058), segs=14, mat_idx=2, rot_euler=(math.pi / 2.0, 0.0, 0.0), bevel_caps=0.002)
    bm_add_cyl(bm_v, radius=0.0065, depth=0.230, center=(0.0, -0.160, 0.058), segs=10, mat_idx=2, rot_euler=(0.0, math.pi / 2.0, 0.0))
    for ex in (-0.115, 0.115):
        bm_add_cyl(bm_v, radius=0.011, depth=0.016, center=(ex, -0.160, 0.058), segs=10, mat_idx=1, rot_euler=(0.0, math.pi / 2.0, 0.0))
    finish_mesh(
        "werkbank_schraubstock",
        bm_v,
        col,
        [MATS["tuer_enzianblau"], MATS["stahl_dunkel"], MATS["chrom"]],
        location=(-W / 2.0 + 0.28, -D / 2.0 + 0.17, H),
    )
    return col


def build_werkzeugschrank() -> bpy.types.Collection:
    """4a. Werkstattschrank / Schubladenschrank 1000 × 600 × 1950 mm: Flügeltüren lichtgrau + 5 blaue Schubladen."""
    col = get_or_create_collection("werkzeugschrank")
    W, D, H = 1.000, 0.600, 1.950
    SOCKEL_H = 0.090
    SPLIT_Z = 0.920

    bm = bmesh.new()
    bm_add_box(bm, (W, D - 0.010, SOCKEL_H), (0.0, 0.005, SOCKEL_H / 2.0), bevel=0.002, mat_idx=0)
    add_vent_grid(bm, 0.0, -D / 2.0 + 0.010, SOCKEL_H * 0.45, cols=22, rows=2, hole_w=0.010, hole_h=0.006, pitch_x=0.024, pitch_z=0.014, mat_idx=5)
    add_cabinet_shell(bm, W, D, H - SOCKEL_H, z0=SOCKEL_H, wall_t=0.022, front_frame=0.028, bevel=0.0025, mat_outer=0, mat_inner=1)
    # Stabiler Querriegel zwischen Flügeltüren (oben) und Schubladenblock (unten) — trägt Zylinderschloss!
    bm_add_box(bm, (W - 0.044, D - 0.044, 0.036), (0.0, 0.0, SPLIT_Z), bevel=0.0015, mat_idx=0)
    # 2 verzinkte Fachböden oben
    for sz in (1.28, 1.60):
        bm_add_box(bm, (W - 0.050, D - 0.065, 0.022), (0.0, 0.01, sz), bevel=0.001, mat_idx=3)
    # 5 blaue Schwerlast-Schubladen (Z = 0.115..0.900, lückenlos eingepasst)
    drawer_hs = [0.112, 0.128, 0.155, 0.180, 0.210]  # Summe = 0.785 m
    z_top = SPLIT_Z - 0.022
    for dh in drawer_hs:
        zc = z_top - dh / 2.0
        bm_add_box(bm, (W - 0.062, 0.022, dh - 0.006), (0.0, -D / 2.0 + 0.010, zc), bevel=0.0022, segments=2, mat_idx=2)
        bm_add_box(bm, (W - 0.062, 0.026, 0.022), (0.0, -D / 2.0 - 0.004, z_top - 0.015), bevel=0.0015, mat_idx=3)
        bm_add_box(bm, (W - 0.120, 0.003, 0.011), (0.0, -D / 2.0 - 0.017, z_top - 0.015), bevel=0.0, mat_idx=4)
        z_top -= dh
    # Sauber platziertes Zylinderschloss rechts im Mittelriegel + SCHÄFER-Typenschild oben links
    bm_add_cyl(bm, radius=0.009, depth=0.008, center=(0.43, -D / 2.0 + 0.018, SPLIT_Z), segs=12, mat_idx=3, rot_euler=(math.pi / 2.0, 0.0, 0.0))
    add_badge_plate(bm, -W / 2.0 + 0.065, -D / 2.0, H - 0.012, w=0.060, h=0.012, mat_idx=6)

    finish_mesh(
        "werkzeugschrank_korpus",
        bm,
        col,
        [
            MATS["korpus_lichtgrau"],
            MATS["korpus_innen"],
            MATS["tuer_enzianblau"],
            MATS["alu_silber"],
            MATS["etikett_weiss"],
            MATS["lueftung_dunkel"],
            MATS["anthrazit_metall"],
        ],
    )

    # Obere Flügeltüren lichtgrau (Ursprung im linken bzw. rechten Scharnier)
    DW = (W - 0.064) / 2.0
    DH = H - SPLIT_Z - 0.044
    DT = 0.020
    bm_dl = bmesh.new()
    bm_add_box(bm_dl, (DW - 0.003, DT, DH), ((DW - 0.003) / 2.0, 0.0, DH / 2.0), bevel=0.003, segments=2, mat_idx=0)
    finish_mesh(
        "tuer_wz_links",
        bm_dl,
        col,
        [MATS["korpus_lichtgrau"]],
        location=(-W / 2.0 + 0.030, -D / 2.0 + DT / 2.0 + 0.002, SPLIT_Z + 0.021),
    )

    bm_dr = bmesh.new()
    bm_add_box(bm_dr, (DW - 0.003, DT, DH), (-(DW - 0.003) / 2.0, 0.0, DH / 2.0), bevel=0.003, segments=2, mat_idx=0)
    add_ergo_lock(bm_dr, -DW + 0.055, -DT / 2.0, DH * 0.42, mat_black=1, mat_metal=2)
    finish_mesh(
        "tuer_wz_rechts",
        bm_dr,
        col,
        [MATS["korpus_lichtgrau"], MATS["schwarz_gummi"], MATS["chrom"]],
        location=(W / 2.0 - 0.030, -D / 2.0 + DT / 2.0 + 0.002, SPLIT_Z + 0.021),
    )
    return col


def build_werkstattwagen() -> bpy.types.Collection:
    """4b. Rollbarer Werkstattwagen mit 5 enzianblauen Schubladen, Gummimatte, Schiebegriff und 4 großen Industrierollen."""
    col = get_or_create_collection("werkstattwagen")
    W, D, H_KORPUS = 0.720, 0.480, 0.725
    WHEEL_R = 0.064
    CASTER_H = 0.155

    bm = bmesh.new()
    add_cabinet_shell(bm, W, D, H_KORPUS, z0=CASTER_H, wall_t=0.020, front_frame=0.024, bevel=0.003, mat_outer=0, mat_inner=1)
    Z_TOP = CASTER_H + H_KORPUS
    # Obere Blende fürs Zylinderschloss (schließt Lücke über oberster Schublade!)
    bm_add_box(bm, (W - 0.040, 0.024, 0.030), (0.0, -D / 2.0 + 0.012, Z_TOP - 0.032), bevel=0.001, mat_idx=0)
    # Schwarze Abrollrand-Gummimatte oben
    bm_add_box(bm, (W + 0.004, D + 0.004, 0.014), (0.0, 0.0, Z_TOP + 0.007), bevel=0.002, mat_idx=4)
    bm_add_box(bm, (W + 0.004, 0.014, 0.022), (0.0, D / 2.0 - 0.005, Z_TOP + 0.020), bevel=0.002, mat_idx=4)
    bm_add_box(bm, (0.014, D + 0.004, 0.022), (-W / 2.0 + 0.005, 0.0, Z_TOP + 0.020), bevel=0.002, mat_idx=4)
    bm_add_box(bm, (0.014, D + 0.004, 0.022), (W / 2.0 - 0.005, 0.0, Z_TOP + 0.020), bevel=0.002, mat_idx=4)

    # 5 graduierte Schubladen (Enzianblau RAL 5010, füllen bündig bis unten!)
    drawer_hs = [0.092, 0.105, 0.128, 0.148, 0.184]  # Summe = 0.657 m
    z_cur = Z_TOP - 0.048
    for dh in drawer_hs:
        zc = z_cur - dh / 2.0
        bm_add_box(bm, (W - 0.056, 0.022, dh - 0.006), (0.0, -D / 2.0 + 0.009, zc), bevel=0.0022, segments=2, mat_idx=2)
        bm_add_box(bm, (W - 0.056, 0.025, 0.020), (0.0, -D / 2.0 - 0.004, z_cur - 0.013), bevel=0.0015, mat_idx=3)
        bm_add_box(bm, (W - 0.110, 0.003, 0.010), (0.0, -D / 2.0 - 0.016, z_cur - 0.013), bevel=0.0, mat_idx=5)
        z_cur -= dh
    # Zentrales Schloss in oberer Blende
    bm_add_cyl(bm, radius=0.009, depth=0.008, center=(0.0, -D / 2.0 - 0.001, Z_TOP - 0.032), segs=12, mat_idx=3, rot_euler=(math.pi / 2.0, 0.0, 0.0))

    # Ergonomischer Schiebegriff an der linken Seite (-X)
    hx = -W / 2.0 - 0.055
    hz = Z_TOP - 0.035
    for hy in (-D / 2.0 + 0.065, D / 2.0 - 0.065):
        bm_add_box(bm, (0.065, 0.022, 0.022), (-W / 2.0 - 0.028, hy, hz), bevel=0.003, mat_idx=3)
    bm_add_cyl(bm, radius=0.014, depth=D - 0.110, center=(hx, 0.0, hz), segs=14, mat_idx=4, rot_euler=(math.pi / 2.0, 0.0, 0.0), bevel_caps=0.003)

    # 4 kräftige verzinkte Lenk-/Bockrollen-Gabeln + Feststellbremse vorn
    WHEEL_OFF_X = W / 2.0 - 0.082
    WHEEL_OFF_Y = D / 2.0 - 0.075
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            wx, wy = sx * WHEEL_OFF_X, sy * WHEEL_OFF_Y
            bm_add_box(bm, (0.098, 0.080, 0.010), (wx, wy, CASTER_H - 0.005), bevel=0.0015, mat_idx=6)
            bm_add_cyl(bm, radius=0.034, depth=0.016, center=(wx, wy, CASTER_H - 0.016), segs=14, mat_idx=6)
            for gx in (-0.028, 0.028):
                bm_add_box(bm, (0.008, 0.048, CASTER_H - WHEEL_R + 0.010), (wx + gx, wy, (CASTER_H + WHEEL_R) / 2.0 - 0.006), bevel=0.0015, mat_idx=6)
            if sy < 0:
                bm_add_box(bm, (0.032, 0.044, 0.008), (wx, wy - 0.056, WHEEL_R + 0.042), bevel=0.002, mat_idx=6, rot_euler=(math.radians(-18), 0.0, 0.0))

    finish_mesh(
        "werkstattwagen_korpus",
        bm,
        col,
        [
            MATS["korpus_lichtgrau"],
            MATS["korpus_innen"],
            MATS["tuer_enzianblau"],
            MATS["alu_silber"],
            MATS["schwarz_gummi"],
            MATS["etikett_weiss"],
            MATS["verzinkt"],
        ],
    )

    # 4 Räder als verknüpfte Instanzen (`rad_ww_*`, Ursprung in der Radachse!)
    bm_w = bmesh.new()
    bm_add_cyl(bm_w, radius=WHEEL_R, depth=0.038, center=(0.0, 0.0, 0.0), segs=22, mat_idx=0, rot_euler=(0.0, math.pi / 2.0, 0.0), bevel_caps=0.004)
    bm_add_cyl(bm_w, radius=WHEEL_R * 0.58, depth=0.042, center=(0.0, 0.0, 0.0), segs=16, mat_idx=1, rot_euler=(0.0, math.pi / 2.0, 0.0), bevel_caps=0.002)
    bm_add_cyl(bm_w, radius=0.011, depth=0.062, center=(0.0, 0.0, 0.0), segs=10, mat_idx=2, rot_euler=(0.0, math.pi / 2.0, 0.0))

    rad_1 = finish_mesh(
        "rad_ww_1",
        bm_w,
        col,
        [MATS["schwarz_gummi"], MATS["alu_silber"], MATS["stahl_dunkel"]],
        location=(-WHEEL_OFF_X, -WHEEL_OFF_Y, WHEEL_R),
        smooth=True,
    )
    for idx, (sx, sy) in enumerate([(1.0, -1.0), (-1.0, 1.0), (1.0, 1.0)], start=2):
        r_dup = bpy.data.objects.new(f"rad_ww_{idx}", rad_1.data)
        r_dup.location = (sx * WHEEL_OFF_X, sy * WHEEL_OFF_Y, WHEEL_R)
        col.objects.link(r_dup)
    return col


def build_materialschrank() -> bpy.types.Collection:
    """4c. Materialschrank 1000 × 500 × 1950 mm mit Sichtfenstertüren und sauber bestückten Fachböden."""
    col = get_or_create_collection("materialschrank")
    W, D, H = 1.000, 0.500, 1.950
    SOCKEL_H = 0.090

    bm = bmesh.new()
    bm_add_box(bm, (W, D - 0.010, SOCKEL_H), (0.0, 0.005, SOCKEL_H / 2.0), bevel=0.002, mat_idx=0)
    add_vent_grid(bm, 0.0, -D / 2.0 + 0.010, SOCKEL_H * 0.45, cols=22, rows=2, hole_w=0.010, hole_h=0.006, pitch_x=0.024, pitch_z=0.014, mat_idx=3)
    add_cabinet_shell(bm, W, D, H - SOCKEL_H, z0=SOCKEL_H, wall_t=0.022, front_frame=0.026, bevel=0.0025, mat_outer=0, mat_inner=1)
    add_badge_plate(bm, -W / 2.0 + 0.062, -D / 2.0, H - 0.012, w=0.056, h=0.012, mat_idx=4)

    for sz in (0.46, 0.83, 1.20, 1.56):
        bm_add_box(bm, (W - 0.048, D - 0.062, 0.022), (0.0, 0.008, sz), bevel=0.001, mat_idx=2)

    # Bestückung: Werkzeugkoffer, Sichtlagerkästen (rot/blau), Kartons, Ordner
    bm_add_box(bm, (0.38, 0.28, 0.24), (-0.21, 0.02, 0.232), bevel=0.008, mat_idx=4)
    bm_add_box(bm, (0.24, 0.30, 0.18), (0.22, 0.01, 0.202), bevel=0.004, mat_idx=5)
    bm_add_box(bm, (0.36, 0.30, 0.24), (-0.22, 0.02, 0.591), bevel=0.003, mat_idx=7)
    bm_add_box(bm, (0.32, 0.28, 0.14), (0.21, 0.02, 0.541), bevel=0.003, mat_idx=8)
    bm_add_box(bm, (0.32, 0.28, 0.12), (0.21, 0.02, 0.671), bevel=0.003, mat_idx=8)
    for bx in (-0.30, -0.10, 0.10):
        bm_add_box(bm, (0.17, 0.28, 0.14), (bx, 0.01, 0.911), bevel=0.004, mat_idx=6)
    bm_add_box(bm, (0.20, 0.28, 0.20), (0.32, 0.02, 0.941), bevel=0.005, mat_idx=5)
    bm_add_box(bm, (0.38, 0.30, 0.24), (-0.20, 0.02, 1.331), bevel=0.003, mat_idx=7)
    for bx in (0.14, 0.32):
        bm_add_box(bm, (0.15, 0.26, 0.12), (bx, 0.01, 1.271), bevel=0.003, mat_idx=6)
        bm_add_box(bm, (0.15, 0.26, 0.12), (bx, 0.01, 1.391), bevel=0.003, mat_idx=6)
    for k in range(6):
        ox = -0.38 + k * 0.068
        bm_add_box(bm, (0.056, 0.28, 0.30), (ox, 0.02, 1.721), bevel=0.002, mat_idx=4 if k % 2 == 0 else 5)
    bm_add_box(bm, (0.34, 0.28, 0.22), (0.24, 0.02, 1.681), bevel=0.003, mat_idx=8)

    finish_mesh(
        "materialschrank_korpus",
        bm,
        col,
        [
            MATS["korpus_lichtgrau"],
            MATS["korpus_innen"],
            MATS["verzinkt"],
            MATS["lueftung_dunkel"],
            MATS["anthrazit_metall"],
            MATS["blau_kiste"],
            MATS["rot_kiste"],
            MATS["karton"],
            MATS["etikett_weiss"],
        ],
    )

    DW = (W - 0.062) / 2.0
    DH = H - SOCKEL_H - 0.044
    DT = 0.020
    STILE = 0.070
    MID_Z0, MID_Z1 = 0.78, 0.90

    def make_window_door(name: str, sign_x: float, loc_x: float, has_lock: bool) -> bpy.types.Object:
        bm_d = bmesh.new()
        cx = sign_x * (DW / 2.0)
        x_in = sign_x * (STILE / 2.0)
        x_out = sign_x * (DW - STILE / 2.0)
        bm_add_box(bm_d, (STILE, DT, DH), (x_in, 0.0, DH / 2.0), bevel=0.0022, mat_idx=0)
        bm_add_box(bm_d, (STILE, DT, DH), (x_out, 0.0, DH / 2.0), bevel=0.0022, mat_idx=0)
        inner_w = DW - 2 * STILE
        bm_add_box(bm_d, (inner_w + 0.004, DT, 0.085), (cx, 0.0, 0.0425), bevel=0.0018, mat_idx=0)
        bm_add_box(bm_d, (inner_w + 0.004, DT, MID_Z1 - MID_Z0), (cx, 0.0, (MID_Z0 + MID_Z1) / 2.0), bevel=0.0018, mat_idx=0)
        bm_add_box(bm_d, (inner_w + 0.004, DT, 0.075), (cx, 0.0, DH - 0.0375), bevel=0.0018, mat_idx=0)
        # Kristallklare Glasscheiben mit umlaufender 4-seitiger schwarzer Dichtung
        for gz0, gz1 in [(0.085, MID_Z0), (MID_Z1, DH - 0.075)]:
            gh = gz1 - gz0
            gzc = (gz0 + gz1) / 2.0
            bm_add_box(bm_d, (inner_w - 0.004, 0.004, gh - 0.004), (cx, 0.0, gzc), bevel=0.0, mat_idx=1)
            bm_add_box(bm_d, (inner_w + 0.002, 0.013, 0.007), (cx, -0.002, gz0 + 0.003), mat_idx=2)
            bm_add_box(bm_d, (inner_w + 0.002, 0.013, 0.007), (cx, -0.002, gz1 - 0.003), mat_idx=2)
            bm_add_box(bm_d, (0.007, 0.013, gh), (cx - inner_w / 2.0 + 0.003, -0.002, gzc), mat_idx=2)
            bm_add_box(bm_d, (0.007, 0.013, gh), (cx + inner_w / 2.0 - 0.003, -0.002, gzc), mat_idx=2)
        if has_lock:
            add_ergo_lock(bm_d, sign_x * (DW - 0.048), -DT / 2.0, (MID_Z0 + MID_Z1) / 2.0, mat_black=2, mat_metal=3)
        return finish_mesh(
            name,
            bm_d,
            col,
            [MATS["korpus_lichtgrau"], MATS["glas_klar"], MATS["schwarz_gummi"], MATS["chrom"]],
            location=(loc_x, -D / 2.0 + DT / 2.0 + 0.002, SOCKEL_H + 0.020),
        )

    make_window_door("tuer_mat_links", +1.0, -W / 2.0 + 0.028, has_lock=False)
    make_window_door("tuer_mat_rechts", -1.0, W / 2.0 - 0.028, has_lock=True)
    return col


def build_umweltschrank() -> bpy.types.Collection:
    """5. Umwelt-/Gefahrstoffschrank 1000 × 500 × 1950 mm: lichtgrau/signalgelb mit rundem GHS-Warnschild."""
    col = get_or_create_collection("umweltschrank")
    W, D, H = 1.000, 0.500, 1.950
    SOCKEL_H = 0.095

    bm = bmesh.new()
    bm_add_box(bm, (W, D - 0.008, SOCKEL_H), (0.0, 0.004, SOCKEL_H / 2.0), bevel=0.002, mat_idx=0)
    add_cabinet_shell(bm, W, D, H - SOCKEL_H, z0=SOCKEL_H, wall_t=0.022, front_frame=0.026, bevel=0.0025, mat_outer=0, mat_inner=1)
    for sz in (0.14, 0.58, 1.02, 1.46):
        bm_add_box(bm, (W - 0.052, D - 0.065, 0.045), (0.0, 0.008, sz), bevel=0.0015, mat_idx=2)
    finish_mesh("umweltschrank_korpus", bm, col, [MATS["korpus_lichtgrau"], MATS["korpus_innen"], MATS["verzinkt"]])

    DW = (W - 0.062) / 2.0
    DH = H - SOCKEL_H - 0.040
    DT = 0.020

    # Linke Tür (Signalgelb) mit rundem GHS-Umweltschrank-Warnschild + Lüftungslochung
    bm_dl = bmesh.new()
    bm_add_box(bm_dl, (DW - 0.002, DT, DH), ((DW - 0.002) / 2.0, 0.0, DH / 2.0), bevel=0.003, segments=2, mat_idx=0)
    add_vent_grid(bm_dl, DW / 2.0, -DT / 2.0, 0.165, cols=9, rows=7, hole_w=0.007, hole_h=0.006, pitch_x=0.015, pitch_z=0.014, mat_idx=1)

    SX = DW / 2.0
    SZ = DH * 0.76
    SY = -DT / 2.0
    # Grauer Außenring + weiße Scheibe (wie umweltschrank.webp)
    bm_add_cyl(bm_dl, radius=0.145, depth=0.003, center=(SX, SY - 0.0015, SZ), segs=32, mat_idx=2, rot_euler=(math.pi / 2.0, 0.0, 0.0))
    bm_add_cyl(bm_dl, radius=0.122, depth=0.003, center=(SX, SY - 0.0025, SZ), segs=32, mat_idx=3, rot_euler=(math.pi / 2.0, 0.0, 0.0))
    # Rote GHS-Gefahrstoff-Raute + weißer Innenkern
    bm_add_box(bm_dl, (0.068, 0.0025, 0.068), (SX, SY - 0.0036, SZ + 0.026), mat_idx=4, rot_euler=(0.0, math.pi / 4.0, 0.0))
    bm_add_box(bm_dl, (0.052, 0.0025, 0.052), (SX, SY - 0.0044, SZ + 0.026), mat_idx=3, rot_euler=(0.0, math.pi / 4.0, 0.0))
    # GHS-Umwelt-Piktogramm (stilisierter kippender Baum + Wasserwelle + Fisch)
    bm_add_box(bm_dl, (0.036, 0.002, 0.005), (SX, SY - 0.0052, SZ + 0.011), mat_idx=1)
    bm_add_box(bm_dl, (0.005, 0.002, 0.026), (SX - 0.008, SY - 0.0052, SZ + 0.027), mat_idx=1, rot_euler=(0.0, math.radians(-14), 0.0))
    bm_add_box(bm_dl, (0.016, 0.002, 0.004), (SX - 0.005, SY - 0.0052, SZ + 0.036), mat_idx=1, rot_euler=(0.0, math.radians(28), 0.0))
    bm_add_box(bm_dl, (0.014, 0.002, 0.004), (SX - 0.012, SY - 0.0052, SZ + 0.032), mat_idx=1, rot_euler=(0.0, math.radians(-32), 0.0))
    bm_add_box(bm_dl, (0.016, 0.002, 0.009), (SX + 0.009, SY - 0.0052, SZ + 0.018), bevel=0.002, mat_idx=1)
    # Überschrift, Hinweistext-Zeilen & SCHÄFER-Blau-Signet im Schild
    bm_add_box(bm_dl, (0.114, 0.002, 0.007), (SX, SY - 0.0045, SZ + 0.084), mat_idx=1)
    bm_add_box(bm_dl, (0.145, 0.002, 0.0045), (SX, SY - 0.0045, SZ - 0.030), mat_idx=1)
    bm_add_box(bm_dl, (0.132, 0.002, 0.0045), (SX, SY - 0.0045, SZ - 0.044), mat_idx=1)
    bm_add_box(bm_dl, (0.118, 0.002, 0.0045), (SX, SY - 0.0045, SZ - 0.058), mat_idx=1)
    bm_add_box(bm_dl, (0.105, 0.002, 0.016), (SX, SY - 0.0045, SZ - 0.082), mat_idx=5)

    finish_mesh(
        "tuer_umwelt_links",
        bm_dl,
        col,
        [
            MATS["tuer_signalgelb"],
            MATS["lueftung_dunkel"],
            MATS["verzinkt"],
            MATS["etikett_weiss"],
            MATS["rot_warn"],
            MATS["schaefer_blau_akzent"],
        ],
        location=(-W / 2.0 + 0.028, -D / 2.0 + DT / 2.0 + 0.002, SOCKEL_H + 0.018),
    )

    bm_dr = bmesh.new()
    bm_add_box(bm_dr, (DW - 0.002, DT, DH), (-(DW - 0.002) / 2.0, 0.0, DH / 2.0), bevel=0.003, segments=2, mat_idx=0)
    add_vent_grid(bm_dr, -DW / 2.0, -DT / 2.0, 0.165, cols=9, rows=7, hole_w=0.007, hole_h=0.006, pitch_x=0.015, pitch_z=0.014, mat_idx=1)
    add_ergo_lock(bm_dr, -DW + 0.048, -DT / 2.0, DH * 0.49, mat_black=2, mat_metal=3)
    finish_mesh(
        "tuer_umwelt_rechts",
        bm_dr,
        col,
        [MATS["tuer_signalgelb"], MATS["lueftung_dunkel"], MATS["schwarz_gummi"], MATS["chrom"]],
        location=(W / 2.0 - 0.028, -D / 2.0 + DT / 2.0 + 0.002, SOCKEL_H + 0.018),
    )
    return col


def build_schliessfach() -> bpy.types.Collection:
    """6. Schließfachanlage 4 × 5 Fächer (1200 × 500 × 1840 mm): Korpus lichtgrau, 20 blaue Türen (Instanzen)."""
    col = get_or_create_collection("schliessfach")
    COLS, ROWS = 4, 5
    CELL_W = 0.290
    CELL_H = 0.340
    WALL = 0.020
    SOCKEL_H = 0.100
    W = COLS * CELL_W + 2 * WALL
    D = 0.500
    H_BODY = ROWS * CELL_H + 2 * WALL

    bm = bmesh.new()
    bm_add_box(bm, (W - 0.004, D - 0.022, SOCKEL_H), (0.0, 0.009, SOCKEL_H / 2.0), bevel=0.002, mat_idx=2)
    mullions = [-W / 2.0 + WALL + c * CELL_W for c in range(1, COLS)]
    add_cabinet_shell(bm, W, D, H_BODY, z0=SOCKEL_H, wall_t=WALL, front_frame=WALL, bevel=0.0022, mat_outer=0, mat_inner=1, mullions_x=mullions)
    for r in range(1, ROWS):
        rz = SOCKEL_H + WALL + r * CELL_H
        bm_add_box(bm, (W - 2 * WALL, D - WALL - 0.006, 0.014), (0.0, 0.003, rz), bevel=0.001, mat_idx=0)
    add_badge_plate(bm, -W / 2.0 + 0.056, -D / 2.0, SOCKEL_H + H_BODY - 0.010, w=0.052, h=0.011, mat_idx=3)
    finish_mesh(
        "schliessfach_korpus",
        bm,
        col,
        [MATS["korpus_lichtgrau"], MATS["korpus_innen"], MATS["sockel_dunkel"], MATS["anthrazit_metall"]],
    )

    DW = CELL_W - 0.020
    DH = CELL_H - 0.018
    DT = 0.016
    bm_d = bmesh.new()
    bm_add_box(bm_d, (DW, DT, DH), (-DW / 2.0, 0.0, DH / 2.0), bevel=0.0028, segments=2, mat_idx=0)
    bm_add_box(bm_d, (0.060, 0.003, 0.025), (-DW / 2.0, -DT / 2.0 - 0.0015, DH - 0.048), bevel=0.0008, mat_idx=2)
    bm_add_box(bm_d, (0.048, 0.003, 0.017), (-DW / 2.0, -DT / 2.0 - 0.0026, DH - 0.048), bevel=0.0, mat_idx=3)
    bm_add_cyl(bm_d, radius=0.010, depth=0.010, center=(-DW + 0.032, -DT / 2.0 - 0.004, DH / 2.0), segs=12, mat_idx=2, rot_euler=(math.pi / 2.0, 0.0, 0.0), bevel_caps=0.0015)
    add_vent_grid(bm_d, -DW / 2.0, -DT / 2.0, 0.032, cols=7, rows=1, hole_w=0.009, hole_h=0.005, pitch_x=0.018, pitch_z=0.012, mat_idx=1)

    tuer_proto = None
    for c in range(COLS):
        for r in range(ROWS):
            x_hinge = -W / 2.0 + WALL + (c + 1) * CELL_W - 0.010
            z_bot = SOCKEL_H + WALL + r * CELL_H + 0.009
            name = f"tuer_fach_{c + 1}_{r + 1}"
            if tuer_proto is None:
                tuer_proto = finish_mesh(
                    name,
                    bm_d,
                    col,
                    [MATS["tuer_schaefer_blau"], MATS["lueftung_dunkel"], MATS["chrom"], MATS["etikett_weiss"]],
                    location=(x_hinge, -D / 2.0 + DT / 2.0 + 0.002, z_bot),
                )
            else:
                dup = bpy.data.objects.new(name, tuer_proto.data)
                dup.location = (x_hinge, -D / 2.0 + DT / 2.0 + 0.002, z_bot)
                col.objects.link(dup)
    return col


# ---------- 5. Kundenbetrieb `fabrik` (Architektur-Schnittmodell) ----------


def add_cutaway_wall(
    bm: bmesh.types.BMesh,
    p1: tuple[float, float],
    p2: tuple[float, float],
    z0: float,
    h: float,
    thickness: float,
    mat_wall: int,
    mat_cap: int,
    cap_h: float = 0.06,
) -> None:
    """Saubere Wand mit sichtbarer Wanddicke und leicht hellerem, gefastem Wandkopf."""
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    length = math.hypot(dx, dy)
    if length < 0.02:
        return
    ang = math.atan2(dy, dx)
    cx, cy = (p1[0] + p2[0]) / 2.0, (p1[1] + p2[1]) / 2.0
    body_h = max(0.05, h - cap_h)
    bm_add_box(bm, (length, thickness, body_h), (cx, cy, z0 + body_h / 2.0), bevel=0.008, mat_idx=mat_wall, rot_euler=(0.0, 0.0, ang))
    bm_add_box(bm, (length + 0.006, thickness + 0.012, cap_h), (cx, cy, z0 + body_h + cap_h / 2.0), bevel=0.010, mat_idx=mat_cap, rot_euler=(0.0, 0.0, ang))


def add_wall_with_openings(
    bm: bmesh.types.BMesh,
    p1: tuple[float, float],
    p2: tuple[float, float],
    z0: float,
    h: float,
    thickness: float,
    openings: list[tuple[float, float, float, float]],
    mat_wall: int,
    mat_cap: int | None,
    cap_h: float = 0.06,
) -> None:
    """Wand mit nicht überlappenden Öffnungen (je Etage separat aufrufen): openings = [(s0, s1, z_bot, z_top)]."""
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    L = math.hypot(dx, dy)
    ux, uy = dx / L, dy / L
    ang = math.atan2(dy, dx)
    body_h = h - cap_h if mat_cap is not None else h

    if mat_cap is not None:
        cx, cy = (p1[0] + p2[0]) / 2.0, (p1[1] + p2[1]) / 2.0
        bm_add_box(bm, (L + 0.006, thickness + 0.012, cap_h), (cx, cy, z0 + body_h + cap_h / 2.0), bevel=0.010, mat_idx=mat_cap, rot_euler=(0.0, 0.0, ang))

    ops = sorted(openings, key=lambda o: o[0])
    cur = 0.0
    for s0, s1, oz0, oz1 in ops:
        s0 = max(cur, s0)
        if s0 > cur + 0.02:
            seg_l = s0 - cur
            sm = (cur + s0) / 2.0
            bm_add_box(bm, (seg_l, thickness, body_h), (p1[0] + ux * sm, p1[1] + uy * sm, z0 + body_h / 2.0), bevel=0.006, mat_idx=mat_wall, rot_euler=(0.0, 0.0, ang))
        sm = (s0 + s1) / 2.0
        ow = s1 - s0
        if oz0 > z0 + 0.02:
            bh = oz0 - z0
            bm_add_box(bm, (ow, thickness, bh), (p1[0] + ux * sm, p1[1] + uy * sm, z0 + bh / 2.0), bevel=0.005, mat_idx=mat_wall, rot_euler=(0.0, 0.0, ang))
        top_limit = z0 + body_h
        if oz1 < top_limit - 0.02:
            sh = top_limit - oz1
            bm_add_box(bm, (ow, thickness, sh), (p1[0] + ux * sm, p1[1] + uy * sm, oz1 + sh / 2.0), bevel=0.005, mat_idx=mat_wall, rot_euler=(0.0, 0.0, ang))
        cur = max(cur, s1)
    if cur < L - 0.02:
        seg_l = L - cur
        sm = (cur + L) / 2.0
        bm_add_box(bm, (seg_l, thickness, body_h), (p1[0] + ux * sm, p1[1] + uy * sm, z0 + body_h / 2.0), bevel=0.006, mat_idx=mat_wall, rot_euler=(0.0, 0.0, ang))


def build_fabrik_props_prototypes() -> dict[str, bpy.types.Mesh]:
    """Geteilte Mesh-Prototypen für wiederkehrende Industrie- und Büroeinrichtung in `fabrik`."""
    meshes: dict[str, bpy.types.Mesh] = {}

    def bake(name: str, bm: bmesh.types.BMesh, mats: list[bpy.types.Material], smooth: bool = False) -> bpy.types.Mesh:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        m = bpy.data.meshes.new(name)
        bm.to_mesh(m)
        bm.free()
        if smooth:
            m.polygons.foreach_set("use_smooth", [True] * len(m.polygons))
        for mt in mats:
            m.materials.append(mt)
        meshes[name] = m
        return m

    # 1) Euro-Gitterbox (1.24 × 0.84 × 0.97 m)
    bm = bmesh.new()
    GW, GD, GH = 1.24, 0.84, 0.97
    for sx in (-1, 1):
        for sy in (-1, 1):
            bm_add_box(bm, (0.055, 0.055, GH), (sx * (GW / 2 - 0.03), sy * (GD / 2 - 0.03), GH / 2), bevel=0.004, mat_idx=0)
    bm_add_box(bm, (GW, GD, 0.065), (0.0, 0.0, 0.135), bevel=0.004, mat_idx=0)
    bm_add_box(bm, (GW, GD, 0.035), (0.0, 0.0, GH - 0.018), bevel=0.003, mat_idx=0)
    for z in (0.34, 0.56, 0.78):
        bm_add_box(bm, (GW - 0.06, 0.012, 0.016), (0.0, -GD / 2 + 0.03, z), mat_idx=0)
        bm_add_box(bm, (GW - 0.06, 0.012, 0.016), (0.0, GD / 2 - 0.03, z), mat_idx=0)
        bm_add_box(bm, (0.012, GD - 0.06, 0.016), (-GW / 2 + 0.03, 0.0, z), mat_idx=0)
        bm_add_box(bm, (0.012, GD - 0.06, 0.016), (GW / 2 - 0.03, 0.0, z), mat_idx=0)
    bm_add_box(bm, (GW - 0.16, GD - 0.16, 0.45), (0.0, 0.0, 0.40), bevel=0.008, mat_idx=1)
    bake("mesh_gitterbox", bm, [MATS["stahl_dunkel"], MATS["karton"]])

    # 2) Schwerlast-Palettenregal-Feld (2.80 × 1.10 × 4.60 m mit Paletten & Ladung)
    bm = bmesh.new()
    RW, RD, RH = 2.80, 1.10, 4.60
    for sx in (-1, 1):
        for sy in (-1, 1):
            bm_add_box(bm, (0.09, 0.09, RH), (sx * (RW / 2 - 0.045), sy * (RD / 2 - 0.045), RH / 2), bevel=0.005, mat_idx=0)
        for z in (0.9, 2.1, 3.3, 4.3):
            bm_add_box(bm, (0.04, RD - 0.12, 0.05), (sx * (RW / 2 - 0.045), 0.0, z), mat_idx=0)
    for lvl_i, z in enumerate([1.25, 2.55, 3.85]):
        for sy in (-1, 1):
            bm_add_box(bm, (RW - 0.09, 0.055, 0.11), (0.0, sy * (RD / 2 - 0.05), z), bevel=0.004, mat_idx=1)
        for px in (-0.68, 0.68):
            bm_add_box(bm, (1.18, 0.98, 0.14), (px, 0.0, z + 0.125), bevel=0.005, mat_idx=2)
            box_h = 0.72 if (lvl_i + int(px > 0)) % 2 == 0 else 0.56
            mat_box = 3 if (lvl_i + int(px > 0)) % 3 == 0 else (4 if lvl_i == 1 else 5)
            bm_add_box(bm, (1.06, 0.88, box_h), (px, 0.0, z + 0.195 + box_h / 2), bevel=0.010, mat_idx=mat_box)
    for px in (-0.68, 0.68):
        bm_add_box(bm, (1.18, 0.98, 0.14), (px, 0.0, 0.07), bevel=0.005, mat_idx=2)
        bm_add_box(bm, (1.05, 0.88, 0.74), (px, 0.0, 0.51), bevel=0.010, mat_idx=3)
    bake("mesh_palettenregal", bm, [MATS["tuer_enzianblau"], MATS["orange_regal"], MATS["holz_palette"], MATS["karton"], MATS["blau_kiste"], MATS["korpus_lichtgrau"]])

    # 3) Montageplatz (stabiler Stahl-Montagetisch 3.6 × 1.7 × 0.85 m + Werkstück + Kleinteile)
    bm = bmesh.new()
    MW, MD, MH = 3.60, 1.70, 0.85
    bm_add_box(bm, (MW, MD, 0.055), (0.0, 0.0, MH - 0.028), bevel=0.006, mat_idx=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bm_add_box(bm, (0.08, 0.08, MH - 0.055), (sx * (MW / 2 - 0.12), sy * (MD / 2 - 0.12), (MH - 0.055) / 2), bevel=0.004, mat_idx=1)
    bm_add_box(bm, (MW - 0.30, MD - 0.30, 0.03), (0.0, 0.0, 0.22), bevel=0.003, mat_idx=1)
    # Geschweißter Stahlrahmen als Werkstück + Kisten
    bm_add_box(bm, (1.70, 0.95, 0.07), (-0.25, 0.05, MH + 0.035), bevel=0.004, mat_idx=2)
    bm_add_box(bm, (0.95, 0.65, 0.36), (-0.25, 0.05, MH + 0.24), bevel=0.008, mat_idx=3)
    for kx in (1.00, 1.32):
        bm_add_box(bm, (0.24, 0.38, 0.16), (kx, -0.35, MH + 0.08), bevel=0.005, mat_idx=4)
    bake("mesh_montageplatz", bm, [MATS["buche_multiplex"], MATS["anthrazit_metall"], MATS["verzinkt"], MATS["stahl_dunkel"], MATS["schaefer_blau_akzent"]])

    # 4) Moderne CNC-Bearbeitungsmaschine (4.5 × 2.8 × 2.65 m, weiß/anthrazit/SCHÄFER-blau)
    bm = bmesh.new()
    bm_add_box(bm, (4.50, 2.80, 0.32), (0.0, 0.0, 0.16), bevel=0.015, mat_idx=1)
    bm_add_box(bm, (4.30, 2.55, 2.25), (0.0, 0.06, 1.44), bevel=0.025, segments=2, mat_idx=0)
    bm_add_box(bm, (4.34, 2.58, 0.20), (0.0, 0.06, 2.38), bevel=0.010, mat_idx=2)
    bm_add_box(bm, (1.90, 0.08, 1.15), (-0.35, -1.23, 1.45), bevel=0.012, mat_idx=1)
    bm_add_box(bm, (1.70, 0.04, 0.96), (-0.35, -1.25, 1.45), mat_idx=3)
    bm_add_box(bm, (0.68, 0.26, 0.92), (1.38, -1.35, 1.38), bevel=0.012, mat_idx=1)
    bm_add_box(bm, (0.48, 0.02, 0.32), (1.38, -1.49, 1.56), mat_idx=4)
    bm_add_box(bm, (1.10, 0.70, 0.85), (2.60, 0.35, 0.425), bevel=0.012, mat_idx=1)
    bake("mesh_cnc_maschine", bm, [MATS["fassade_weiss"], MATS["anthrazit_metall"], MATS["schaefer_blau_akzent"], MATS["glas_fassade"], MATS["screen_ui"]])

    # 5) Abkantpresse / Blechbearbeitungs-Maschine (4.2 × 1.8 × 2.85 m, typisch Metallbau!)
    bm = bmesh.new()
    bm_add_box(bm, (4.20, 1.65, 1.05), (0.0, 0.15, 0.525), bevel=0.02, mat_idx=1)
    bm_add_box(bm, (4.10, 1.25, 1.75), (0.0, 0.35, 1.92), bevel=0.025, mat_idx=0)
    bm_add_box(bm, (3.60, 0.30, 0.80), (0.0, -0.35, 1.85), bevel=0.015, mat_idx=2)
    bm_add_box(bm, (3.80, 0.24, 0.12), (0.0, -0.35, 1.10), bevel=0.01, mat_idx=3)
    bm_add_box(bm, (0.55, 0.20, 0.42), (1.75, -0.82, 1.58), bevel=0.01, mat_idx=1)
    bm_add_box(bm, (0.42, 0.02, 0.28), (1.75, -0.93, 1.60), mat_idx=4)
    bake("mesh_abkantpresse", bm, [MATS["fassade_weiss"], MATS["anthrazit_metall"], MATS["schaefer_blau_akzent"], MATS["stahl_dunkel"], MATS["screen_ui"]])

    # 6) Büro-Schreibtisch-Arbeitsplatz (1.80 × 0.85 × 0.74 m + Doppelmonitor + Bürostuhl)
    bm = bmesh.new()
    bm_add_box(bm, (1.80, 0.85, 0.032), (0.0, 0.0, 0.724), bevel=0.004, mat_idx=0)
    for sx in (-0.82, 0.82):
        bm_add_box(bm, (0.05, 0.75, 0.04), (sx, 0.0, 0.02), bevel=0.003, mat_idx=1)
        bm_add_box(bm, (0.05, 0.05, 0.70), (sx, 0.0, 0.36), bevel=0.003, mat_idx=1)
    bm_add_box(bm, (0.44, 0.60, 0.56), (0.54, 0.02, 0.28), bevel=0.005, mat_idx=0)
    for mx in (-0.28, 0.26):
        bm_add_box(bm, (0.48, 0.025, 0.29), (mx, 0.24, 1.01), bevel=0.004, mat_idx=2)
        bm_add_box(bm, (0.44, 0.010, 0.25), (mx, 0.225, 1.01), mat_idx=3)
        bm_add_box(bm, (0.04, 0.04, 0.16), (mx, 0.26, 0.82), mat_idx=1)
        bm_add_box(bm, (0.18, 0.14, 0.012), (mx, 0.25, 0.746), mat_idx=1)
    bm_add_cyl(bm, radius=0.28, depth=0.03, center=(-0.10, -0.58, 0.06), segs=10, mat_idx=1)
    bm_add_cyl(bm, radius=0.03, depth=0.38, center=(-0.10, -0.58, 0.26), segs=8, mat_idx=1)
    bm_add_box(bm, (0.48, 0.46, 0.06), (-0.10, -0.58, 0.46), bevel=0.015, mat_idx=2)
    bm_add_box(bm, (0.46, 0.06, 0.64), (-0.10, -0.79, 0.80), bevel=0.015, mat_idx=2)
    bake("mesh_buero_tisch", bm, [MATS["moebel_weiss"], MATS["alu_silber"], MATS["anthrazit_metall"], MATS["screen_hell"]])

    # 7) Weißer Büroschrank (1.20 × 0.45 × 1.25 m)
    bm = bmesh.new()
    bm_add_box(bm, (1.20, 0.45, 1.25), (0.0, 0.0, 0.625), bevel=0.005, mat_idx=0)
    bm_add_box(bm, (0.005, 0.008, 1.18), (0.0, -0.226, 0.625), mat_idx=2)
    for gx in (-0.06, 0.06):
        bm_add_box(bm, (0.014, 0.022, 0.14), (gx, -0.236, 0.72), bevel=0.002, mat_idx=1)
    bake("mesh_buero_schrank", bm, [MATS["moebel_weiss"], MATS["alu_silber"], MATS["korpus_innen"]])

    # 8) PV-Modul-Tisch (2.7 × 1.65 m, +15° nach SÜDEN/-Y geneigt → dunkelblaue Solarzellen zeigen zur Sonne & Kamera!)
    bm = bmesh.new()
    for px in (-0.95, 0.95):
        bm_add_box(bm, (0.05, 1.45, 0.05), (px, 0.0, 0.025), mat_idx=1)
        bm_add_box(bm, (0.05, 0.05, 0.48), (px, 0.62, 0.26), mat_idx=1)
        bm_add_box(bm, (0.05, 0.05, 0.12), (px, -0.62, 0.08), mat_idx=1)
    tilt = math.radians(15.0)  # Positiver Winkel um X kippt Oberseite nach -Y (Süden)!
    bm_add_box(bm, (2.68, 1.62, 0.045), (0.0, 0.0, 0.28), bevel=0.005, mat_idx=1, rot_euler=(tilt, 0.0, 0.0))
    # Dunkelblaue Solarzellen sauber 10 mm ÜBER der Rahmenoberseite (keine Z-Überlappung!)
    nz = math.cos(tilt) * 0.026
    ny = -math.sin(tilt) * 0.026
    bm_add_box(bm, (2.56, 1.50, 0.012), (0.0, ny, 0.28 + nz), mat_idx=0, rot_euler=(tilt, 0.0, 0.0))
    bake("mesh_pv_modul", bm, [MATS["pv_modul"], MATS["alu_silber"]])

    # 9) Stilisierter Architektur-Baum
    bm = bmesh.new()
    bm_add_cyl(bm, radius=0.14, depth=2.6, center=(0.0, 0.0, 1.3), segs=10, mat_idx=0)
    for ox, oy, oz, r in [(0.0, 0.0, 3.9, 1.55), (0.75, 0.45, 3.4, 1.05), (-0.70, -0.35, 3.5, 1.10), (0.2, -0.65, 4.3, 0.95)]:
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation((ox, oy, oz)))
        vset = set(res["verts"])
        for f in bm.faces:
            if all(v in vset for v in f.verts):
                f.material_index = 1
    bake("mesh_baum", bm, [MATS["stamm_holz"], MATS["gruen_hecke"]], smooth=True)

    return meshes


def build_forklift(col: bpy.types.Collection, location: tuple[float, float, float], rot_z: float) -> bpy.types.Object:
    """Gabelstapler mit Mast, Schutzdach, 4 Rädern (`rad_stapler_*`) und geladener Palette."""
    root = create_empty("gabelstapler", col, location=location, rotation=(0.0, 0.0, rot_z))
    bm = bmesh.new()
    bm_add_box(bm, (1.16, 2.10, 0.62), (0.0, 0.22, 0.56), bevel=0.035, segments=2, mat_idx=0)
    bm_add_box(bm, (1.14, 0.62, 0.72), (0.0, 1.05, 0.68), bevel=0.06, segments=2, mat_idx=1)
    bm_add_box(bm, (0.48, 0.48, 0.14), (0.0, 0.32, 1.00), bevel=0.02, mat_idx=2)
    bm_add_box(bm, (0.46, 0.12, 0.46), (0.0, 0.52, 1.24), bevel=0.02, mat_idx=2)
    bm_add_cyl(bm, radius=0.035, depth=0.65, center=(0.0, -0.25, 1.12), segs=10, mat_idx=2, rot_euler=(math.radians(-22), 0.0, 0.0))
    for sx in (-0.50, 0.50):
        bm_add_box(bm, (0.055, 0.055, 1.32), (sx, -0.42, 1.52), bevel=0.005, mat_idx=1)
        bm_add_box(bm, (0.055, 0.055, 1.22), (sx, 0.85, 1.57), bevel=0.005, mat_idx=1)
    bm_add_box(bm, (1.06, 1.36, 0.05), (0.0, 0.22, 2.18), bevel=0.008, mat_idx=1)
    for sx in (-0.36, 0.36):
        bm_add_box(bm, (0.09, 0.12, 2.45), (sx, -0.92, 1.38), bevel=0.008, mat_idx=1)
    bm_add_box(bm, (0.86, 0.08, 0.34), (0.0, -1.00, 0.46), bevel=0.006, mat_idx=1)
    for sx in (-0.28, 0.28):
        bm_add_box(bm, (0.11, 1.15, 0.045), (sx, -1.58, 0.20), bevel=0.004, mat_idx=3)
    bm_add_box(bm, (1.20, 0.80, 0.14), (0.0, -1.52, 0.295), bevel=0.005, mat_idx=4)
    bm_add_box(bm, (1.08, 0.72, 0.68), (0.0, -1.52, 0.705), bevel=0.010, mat_idx=5)
    body = finish_mesh(
        "gabelstapler_rumpf",
        bm,
        col,
        [MATS["rot_kiste"], MATS["anthrazit_metall"], MATS["schwarz_gummi"], MATS["stahl_dunkel"], MATS["holz_palette"], MATS["karton"]],
    )
    body.parent = root

    bm_r = bmesh.new()
    bm_add_cyl(bm_r, radius=0.30, depth=0.22, center=(0.0, 0.0, 0.0), segs=20, mat_idx=0, rot_euler=(0.0, math.pi / 2.0, 0.0), bevel_caps=0.025)
    bm_add_cyl(bm_r, radius=0.16, depth=0.23, center=(0.0, 0.0, 0.0), segs=14, mat_idx=1, rot_euler=(0.0, math.pi / 2.0, 0.0))
    rad_proto = finish_mesh("rad_stapler_vl", bm_r, col, [MATS["schwarz_gummi"], MATS["alu_silber"]], location=(-0.56, -0.58, 0.30), smooth=True)
    rad_proto.parent = root
    for name, loc, scale_r in [
        ("rad_stapler_vr", (0.56, -0.58, 0.30), 1.0),
        ("rad_stapler_hl", (-0.52, 0.88, 0.24), 0.80),
        ("rad_stapler_hr", (0.52, 0.88, 0.24), 0.80),
    ]:
        rd = bpy.data.objects.new(name, rad_proto.data)
        rd.location = loc
        rd.scale = (1.0, scale_r, scale_r)
        rd.parent = root
        col.objects.link(rd)
    return root


def append_produkte_real_Protos(names: tuple[str, ...]) -> dict[str, list[bpy.types.Object]]:
    """Lädt echte detaillierte SCHÄFER CAD-Produkt-Prototypen aus produkte_real.blend."""
    out: dict[str, list[bpy.types.Object]] = {}
    if not PRODUKTE_REAL_BLEND.exists():
        return out
    with bpy.data.libraries.load(str(PRODUKTE_REAL_BLEND), link=False) as (src, dst):
        dst.collections = [n for n in names if n in src.collections]
    for c in dst.collections:
        out[c.name] = [o for o in c.all_objects if o.type == "MESH"]
    return out


def place_real_proto(objs: list[bpy.types.Object], dst_col: bpy.types.Collection, prefix: str,
                     loc: tuple[float, float, float], rot_z: float = 0.0, scale: float = 1.0) -> list[bpy.types.Object]:
    placed = []
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    for idx, src in enumerate(objs):
        dup = bpy.data.objects.new(f"{prefix}_{idx:02d}", src.data)
        lx, ly, lz = src.location.x * scale, src.location.y * scale, src.location.z * scale
        dup.location = (loc[0] + ca * lx - sa * ly, loc[1] + sa * lx + ca * ly, loc[2] + lz)
        dup.rotation_euler = (src.rotation_euler.x, src.rotation_euler.y, src.rotation_euler.z + rot_z)
        dup.scale = (src.scale.x * scale, src.scale.y * scale, src.scale.z * scale)
        for s_idx, slot in enumerate(src.material_slots):
            if slot.link == "OBJECT":
                dup.material_slots[s_idx].link = "OBJECT"
                dup.material_slots[s_idx].material = slot.material
        dst_col.objects.link(dup)
        placed.append(dup)
    return placed


def cleanup_imported_collections(names: tuple[str, ...]) -> None:
    """Entfernt temporäre Import-Sammlungen restlos vor pruefen.py."""
    for name in names:
        c = bpy.data.collections.get(name)
        if not c:
            continue
        for o in list(c.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(c)


def build_fabrik() -> bpy.types.Collection:
    """7. Kundenbetrieb `fabrik` (70 × 40 m Halle, 9 m Traufe + 2-gesch. Bürotrakt + Außenanlage + 5 Zonen + 2 abnehmbare Dächer)."""
    col = get_or_create_collection("fabrik")
    props = build_fabrik_props_prototypes()
    real_names = (
        "prod_spind_ba26_blau", "prod_spind_ba26_offen",
        "prod_ast31_real", "prod_nt_box_real", "prod_lochblech_gehaeuse",
    )
    real_protos = append_produkte_real_Protos(real_names)

    HX0, HX1 = -35.0, 35.0
    HY0, HY1 = -12.0, 28.0
    H_TRAUFE = 9.00
    Z_BODEN = 0.16

    BX0, BX1 = -35.0, -9.0
    BY0, BY1 = -22.0, -12.0
    B_TRAUFE = 7.20
    Z_OG = 3.72

    # --- A. Grundstück, Parkplätze, Grünstreifen, solide Keil-Rampe & `platz_micro_dc` ---
    bm_site = bmesh.new()
    # Asphalt-Grundplatte (96 × 68 m, Z = 0.000..0.040 → exakt min Z = 0.000!)
    bm_add_box(bm_site, (96.0, 68.0, 0.040), (0.0, 0.0, 0.020), bevel=0.008, mat_idx=0)
    bm_add_box(bm_site, (32.0, 4.5, 0.055), (-22.0, -24.2, 0.032), bevel=0.008, mat_idx=1)
    bm_add_box(bm_site, (96.0, 4.0, 0.080), (0.0, 32.0, 0.040), bevel=0.01, mat_idx=2)
    bm_add_box(bm_site, (6.5, 58.0, 0.080), (-44.75, 1.0, 0.040), bevel=0.01, mat_idx=2)
    bm_add_box(bm_site, (6.0, 58.0, 0.080), (45.0, 1.0, 0.040), bevel=0.01, mat_idx=2)
    bm_add_box(bm_site, (14.0, 6.0, 0.080), (-41.0, -31.0, 0.040), bevel=0.01, mat_idx=2)
    # Parkplatz-Markierungen (12 Stellplätze)
    for i in range(13):
        px = -33.0 + i * 2.60
        bm_add_box(bm_site, (0.12, 5.0, 0.008), (px, -29.6, 0.044), mat_idx=3)
    bm_add_box(bm_site, (31.3, 0.14, 0.008), (-17.4, -27.1, 0.044), mat_idx=3)
    # Gelbe Sicherheits-Fahrlinien vor Hallen- & Lkw-Tor
    for lx in (3.0, 10.5, 18.0, 27.5):
        bm_add_box(bm_site, (0.16, 14.0, 0.008), (lx, -19.5, 0.044), mat_idx=4)
    # Lkw-Betonrampe (Podest + saubere solide Keil-Auffahrt ab Z = 0.040!)
    bm_add_box(bm_site, (8.5, 3.6, 1.12), (22.75, -13.8, 0.60), bevel=0.02, mat_idx=1)
    bm_add_wedge_ramp(bm_site, x0=27.0, x1=33.8, y0=-15.6, y1=-12.0, z_base=0.040, h_left=1.12, h_right=0.02, mat_idx=1)
    # Geländer an Rampe + Gummipuffer + Poller
    bm_add_box(bm_site, (0.06, 3.4, 1.02), (18.6, -13.8, 1.67), mat_idx=4)
    for bx in (20.4, 25.1):
        bm_add_box(bm_site, (0.28, 0.18, 0.52), (bx, -15.65, 0.96), bevel=0.02, mat_idx=5)
    for px in (3.2, 9.8, 18.2, 27.4):
        bm_add_cyl(bm_site, radius=0.11, depth=1.05, center=(px, -12.6, 0.56), segs=12, mat_idx=4, bevel_caps=0.01)
    # Architektonische Hecken
    for hx, hy, hw, hd in [(-37.8, -24.5, 1.2, 8.0), (-41.0, -31.0, 9.0, 1.4), (-12.0, -23.0, 4.5, 0.9), (44.0, -20.0, 1.5, 14.0)]:
        bm_add_box(bm_site, (hw, hd, 0.85), (hx, hy, 0.46), bevel=0.14, segments=2, mat_idx=6)

    finish_mesh(
        "fabrik_aussenanlage",
        bm_site,
        col,
        [
            MATS["asphalt"],
            MATS["pflaster"],
            MATS["gruen_rasen"],
            MATS["markierung_weiss"],
            MATS["markierung_gelb"],
            MATS["schwarz_gummi"],
            MATS["gruen_hecke"],
        ],
    )

    # Pflicht-Objekt: `platz_micro_dc` (leere Betonfläche 3.0 × 2.0 m an der Ost-Seitenwand beim Technikraum!)
    bm_mdc = bmesh.new()
    bm_add_box(bm_mdc, (2.0, 3.0, 0.16), (0.0, 0.0, 0.08), bevel=0.015, segments=2, mat_idx=0)
    for sx in (-0.84, 0.84):
        for sy in (-1.34, 1.34):
            bm_add_box(bm_mdc, (0.24, 0.09, 0.006), (sx, sy, 0.163), mat_idx=1)
            bm_add_box(bm_mdc, (0.09, 0.24, 0.006), (sx, sy, 0.163), mat_idx=1)
    bm_add_box(bm_mdc, (0.50, 0.26, 0.09), (-1.18, 0.0, 0.085), bevel=0.01, mat_idx=2)
    finish_mesh(
        "platz_micro_dc",
        bm_mdc,
        col,
        [MATS["beton_micro_dc"], MATS["markierung_gelb"], MATS["anthrazit_metall"]],
        location=(HX1 + 1.45, 10.0, 0.04),
    )

    # (Kugelbäume entfernt – echte Bäume & Vegetation werden stadtweit über realgras/baeume ergänzt)

    # --- B. Bodenplatten nach Zonen ---
    bm_fl = bmesh.new()
    bm_add_box(bm_fl, (70.0, 40.0, Z_BODEN), (0.0, 8.0, Z_BODEN / 2.0), mat_idx=0)
    # Zone a) Umkleide (14 × 9.6 m, heller Fliesenboden)
    bm_add_box(bm_fl, (14.2, 9.6, 0.016), (-27.7, -7.0, Z_BODEN + 0.008), mat_idx=1)
    # Zone b) Werkstatt (21 × 12.6 m, sauberer Epoxidboden)
    bm_add_box(bm_fl, (21.0, 12.6, 0.016), (-10.0, -5.5, Z_BODEN + 0.008), mat_idx=2)
    # Zone d) Technikraum (4.6 × 4.6 m, Doppelboden)
    bm_add_box(bm_fl, (4.6, 4.6, 0.020), (32.4, 10.0, Z_BODEN + 0.010), mat_idx=3)
    # Zone e) Bürotrakt EG & OG
    bm_add_box(bm_fl, (26.0, 10.0, Z_BODEN), (-22.0, -17.0, Z_BODEN / 2.0), mat_idx=4)
    bm_add_box(bm_fl, (25.4, 9.4, 0.24), (-22.0, -17.0, Z_OG - 0.12), mat_idx=4)
    # Gelbe Fahrweg- & Zonenmarkierungen
    bm_add_box(bm_fl, (0.14, 24.0, 0.006), (3.8, 0.5, Z_BODEN + 0.005), mat_idx=5)
    bm_add_box(bm_fl, (0.14, 24.0, 0.006), (10.2, 0.5, Z_BODEN + 0.005), mat_idx=5)
    bm_add_box(bm_fl, (62.0, 0.14, 0.006), (0.0, 13.0, Z_BODEN + 0.005), mat_idx=5)
    bm_add_box(bm_fl, (62.0, 0.14, 0.006), (0.0, 17.5, Z_BODEN + 0.005), mat_idx=5)
    bm_add_box(bm_fl, (20.6, 0.12, 0.008), (-10.0, 0.55, Z_BODEN + 0.018), mat_idx=5)
    bm_add_box(bm_fl, (0.12, 12.1, 0.008), (0.35, -5.5, Z_BODEN + 0.018), mat_idx=5)

    finish_mesh(
        "fabrik_boeden",
        bm_fl,
        col,
        [
            MATS["beton_halle"],
            MATS["umkleide_boden"],
            MATS["werkstatt_boden"],
            MATS["doppelboden"],
            MATS["buero_boden"],
            MATS["markierung_gelb"],
        ],
    )

    # --- C. Außenwände Halle (70 × 40 m, Traufe 9 m) & Bürotrakt (2 separate Geschosse EG + OG!) ---
    bm_w = bmesh.new()
    WT = 0.34
    add_wall_with_openings(
        bm_w,
        (HX0, HY0),
        (HX1, HY0),
        0.0,
        H_TRAUFE,
        WT,
        openings=[
            (11.0, 15.0, Z_BODEN, 2.8),
            (39.0, 44.2, Z_BODEN, 5.1),
            (55.5, 60.0, 1.15, 5.2),
        ],
        mat_wall=0,
        mat_cap=1,
    )
    add_wall_with_openings(
        bm_w,
        (HX0, HY1),
        (HX1, HY1),
        0.0,
        H_TRAUFE,
        WT,
        openings=[(6.0, 22.0, 5.6, 7.6), (27.0, 43.0, 5.6, 7.6), (48.0, 64.0, 5.6, 7.6)],
        mat_wall=0,
        mat_cap=1,
    )
    add_wall_with_openings(
        bm_w,
        (HX0, HY0),
        (HX0, HY1),
        0.0,
        H_TRAUFE,
        WT,
        openings=[(12.0, 24.0, 5.4, 7.6), (27.0, 36.0, 5.4, 7.6)],
        mat_wall=0,
        mat_cap=1,
    )
    add_wall_with_openings(
        bm_w,
        (HX1, HY0),
        (HX1, HY1),
        0.0,
        H_TRAUFE,
        WT,
        openings=[(5.0, 18.0, 5.4, 7.6), (24.0, 36.0, 5.4, 7.6)],
        mat_wall=0,
        mat_cap=1,
    )

    # Anthrazitfarbener Außensockel (umlaufend) + SCHÄFER-Blau-Akzentstreifen unter Traufe
    bm_add_box(bm_w, (70.40, 0.04, 1.30), (0.0, HY1 + WT / 2 + 0.01, 0.69), mat_idx=2)
    bm_add_box(bm_w, (0.04, 40.40, 1.30), (HX0 - WT / 2 - 0.01, 8.0, 0.69), mat_idx=2)
    bm_add_box(bm_w, (0.04, 40.40, 1.30), (HX1 + WT / 2 + 0.01, 8.0, 0.69), mat_idx=2)
    # Südwand-Sockel rechts neben Bürotrakt (mit Aussparung an den Toren)
    bm_add_box(bm_w, (12.6, 0.04, 1.25), (-2.5, HY0 - WT / 2 - 0.01, 0.66), mat_idx=2)
    bm_add_box(bm_w, (10.6, 0.04, 1.25), (14.8, HY0 - WT / 2 - 0.01, 0.66), mat_idx=2)
    bm_add_box(bm_w, (9.6, 0.04, 1.25), (30.2, HY0 - WT / 2 - 0.01, 0.66), mat_idx=2)

    bm_add_box(bm_w, (70.44, 0.05, 0.24), (0.0, HY0 - WT / 2 - 0.01, 8.55), mat_idx=3)
    bm_add_box(bm_w, (70.44, 0.05, 0.24), (0.0, HY1 + WT / 2 + 0.01, 8.55), mat_idx=3)
    bm_add_box(bm_w, (0.05, 40.44, 0.24), (HX0 - WT / 2 - 0.01, 8.0, 8.55), mat_idx=3)
    bm_add_box(bm_w, (0.05, 40.44, 0.24), (HX1 + WT / 2 + 0.01, 8.0, 8.55), mat_idx=3)

    # Sektionaltore (anthrazit mit Lichtsektionen)
    for tx, tw, tz0, tz1 in [(6.6, 5.2, 2.8, 5.1), (22.75, 4.5, 1.15, 5.2)]:
        bm_add_box(bm_w, (tw + 0.30, 0.38, 0.16), (tx, HY0, tz1 + 0.08), mat_idx=2)
        for sx in (-1, 1):
            bm_add_box(bm_w, (0.16, 0.38, tz1 - Z_BODEN), (tx + sx * (tw / 2 + 0.08), HY0, (tz1 + Z_BODEN) / 2), mat_idx=2)
        bm_add_box(bm_w, (tw, 0.10, tz1 - tz0), (tx, HY0, (tz0 + tz1) / 2), bevel=0.01, mat_idx=2)
        bm_add_box(bm_w, (tw - 0.50, 0.12, 0.55), (tx, HY0, tz0 + 0.95 if tz0 < 2.0 else tz0 + 0.55), mat_idx=4)

    # Glas in den hohen Hallen-Lichtbändern
    for gx0, gx1 in [(-29.0, -13.0), (-8.0, 8.0), (13.0, 29.0)]:
        bm_add_box(bm_w, (gx1 - gx0, 0.06, 2.0), ((gx0 + gx1) / 2, HY1, 6.6), mat_idx=4)
        bm_add_box(bm_w, (gx1 - gx0 + 0.1, 0.20, 0.08), ((gx0 + gx1) / 2, HY1, 5.6), mat_idx=2)
        bm_add_box(bm_w, (gx1 - gx0 + 0.1, 0.20, 0.08), ((gx0 + gx1) / 2, HY1, 7.6), mat_idx=2)
    for x_w in (HX0, HX1):
        for gy0, gy1 in [(0.0, 12.0), (15.0, 24.0)]:
            bm_add_box(bm_w, (0.06, gy1 - gy0, 2.2), (x_w, (gy0 + gy1) / 2, 6.5), mat_idx=4)
            bm_add_box(bm_w, (0.20, gy1 - gy0 + 0.1, 0.08), (x_w, (gy0 + gy1) / 2, 5.4), mat_idx=2)
            bm_add_box(bm_w, (0.20, gy1 - gy0 + 0.1, 0.08), (x_w, (gy0 + gy1) / 2, 7.6), mat_idx=2)

    # Bürotrakt Außenwände — sauber in EG (0..3.65 m) und OG (3.65..7.20 m) getrennt, sodass BEIDE Geschosse durchgehende Fensterbänder erhalten!
    BWT = 0.30
    Z_SPLIT = 3.65
    # Südfront Bürotrakt EG + OG
    add_wall_with_openings(
        bm_w, (BX0, BY0), (BX1, BY0), 0.0, Z_SPLIT, BWT,
        openings=[(1.6, 9.8, 1.05, 3.15), (11.0, 15.0, 0.16, 3.15), (16.2, 24.4, 1.05, 3.15)],
        mat_wall=0, mat_cap=None,
    )
    add_wall_with_openings(
        bm_w, (BX0, BY0), (BX1, BY0), Z_SPLIT, B_TRAUFE - Z_SPLIT, BWT,
        openings=[(1.6, 12.0, 4.55, 6.60), (14.0, 24.4, 4.55, 6.60)],
        mat_wall=0, mat_cap=1,
    )
    # Westwand & Ostwand Bürotrakt EG + OG
    for x_side in (BX0, BX1):
        add_wall_with_openings(bm_w, (x_side, BY0), (x_side, BY1), 0.0, Z_SPLIT, BWT, openings=[(1.6, 8.4, 1.05, 3.15)], mat_wall=0, mat_cap=None)
        add_wall_with_openings(bm_w, (x_side, BY0), (x_side, BY1), Z_SPLIT, B_TRAUFE - Z_SPLIT, BWT, openings=[(1.6, 8.4, 4.55, 6.60)], mat_wall=0, mat_cap=1)

    # Büro-Fensterverglasung & anthrazitfarbene Rahmen + Pfosten
    for fx0, fx1, fz0, fz1 in [
        (BX0 + 1.6, BX0 + 9.8, 1.05, 3.15),
        (BX0 + 11.0, BX0 + 15.0, 0.16, 3.15),
        (BX0 + 16.2, BX0 + 24.4, 1.05, 3.15),
        (BX0 + 1.6, BX0 + 12.0, 4.55, 6.60),
        (BX0 + 14.0, BX0 + 24.4, 4.55, 6.60),
    ]:
        bm_add_box(bm_w, (fx1 - fx0, 0.05, fz1 - fz0), ((fx0 + fx1) / 2, BY0, (fz0 + fz1) / 2), mat_idx=4)
        bm_add_box(bm_w, (fx1 - fx0 + 0.08, 0.16, 0.07), ((fx0 + fx1) / 2, BY0, fz0 + 0.03), mat_idx=2)
        bm_add_box(bm_w, (fx1 - fx0 + 0.08, 0.16, 0.07), ((fx0 + fx1) / 2, BY0, fz1 - 0.03), mat_idx=2)
        n_mull = max(1, int((fx1 - fx0) / 2.2))
        for k in range(1, n_mull):
            mx = fx0 + (fx1 - fx0) * k / n_mull
            bm_add_box(bm_w, (0.06, 0.14, fz1 - fz0), (mx, BY0, (fz0 + fz1) / 2), mat_idx=2)
    for x_side in (BX0, BX1):
        for fz0, fz1 in [(1.05, 3.15), (4.55, 6.60)]:
            bm_add_box(bm_w, (0.05, 6.8, fz1 - fz0), (x_side, -17.0, (fz0 + fz1) / 2), mat_idx=4)
            bm_add_box(bm_w, (0.16, 6.9, 0.07), (x_side, -17.0, fz0 + 0.03), mat_idx=2)
            bm_add_box(bm_w, (0.16, 6.9, 0.07), (x_side, -17.0, fz1 - 0.03), mat_idx=2)

    # Eingangs-Vordach (kragt 2.8 m nach -Y über Haupteingang aus)
    bm_add_box(bm_w, (5.8, 2.8, 0.18), (-22.0, BY0 - 1.45, 3.42), bevel=0.015, mat_idx=2)
    bm_add_box(bm_w, (5.84, 0.06, 0.08), (-22.0, BY0 - 2.84, 3.42), mat_idx=3)
    bm_add_box(bm_w, (4.8, 2.1, 0.04), (-22.0, BY0 - 1.45, 3.44), mat_idx=4)
    for sx in (-2.5, 2.5):
        bm_add_cyl(bm_w, radius=0.07, depth=3.30, center=(-22.0 + sx, BY0 - 2.55, 1.70), segs=12, mat_idx=2)

    # Stahl-Hallstützen im Innenraster
    for sx in (-20.5, 0.5, 20.0):
        bm_add_box(bm_w, (0.34, 0.34, H_TRAUFE - 0.4), (sx, 12.0, (H_TRAUFE - 0.4) / 2 + Z_BODEN), bevel=0.01, mat_idx=2)

    finish_mesh(
        "fabrik_aussenwaende",
        bm_w,
        col,
        [MATS["fassade_weiss"], MATS["wandkopf"], MATS["anthrazit_metall"], MATS["schaefer_blau_akzent"], MATS["glas_fassade"]],
    )

    # --- D. Innenwände (Architektur-Schnittmodell: 3.55 m Höhe → maximale Übersicht in alle Räume, heller Wandkopf!) ---
    bm_iw = bmesh.new()
    IH = 3.55
    IWT = 0.24
    # 1) Umkleide: Nordwand (Y = -2.2) & Ostwand (X = -20.5)
    add_wall_with_openings(bm_iw, (-34.8, -2.2), (-20.5, -2.2), Z_BODEN, IH, IWT, openings=[(10.8, 12.6, Z_BODEN, 2.35)], mat_wall=0, mat_cap=1)
    add_wall_with_openings(bm_iw, (-20.5, -11.8), (-20.5, -2.2), Z_BODEN, IH, IWT, openings=[(1.5, 3.3, Z_BODEN, 2.35)], mat_wall=0, mat_cap=1)
    # 2) Werkstatt: Nordwand (Y = +0.8) & Ostwand (X = +0.5) mit breitem Zugang zur Montagehalle
    add_wall_with_openings(bm_iw, (-20.5, 0.8), (0.5, 0.8), Z_BODEN, IH, IWT, openings=[(16.5, 19.2, Z_BODEN, 2.65)], mat_wall=0, mat_cap=1)
    add_wall_with_openings(bm_iw, (0.5, -11.8), (0.5, 0.8), Z_BODEN, IH, IWT, openings=[(3.2, 8.8, Z_BODEN, 2.95)], mat_wall=0, mat_cap=1)
    # 3) Technikraum (4.6 × 4.6 m an Ostwand: X = 30.0..34.8, Y = 7.6..12.4, etwas kompakter 3.30 m für klaren Einblick!)
    add_cutaway_wall(bm_iw, (30.0, 12.4), (34.8, 12.4), Z_BODEN, 3.30, IWT, mat_wall=0, mat_cap=1)
    add_wall_with_openings(bm_iw, (30.0, 7.6), (34.8, 7.6), Z_BODEN, 3.30, IWT, openings=[(0.8, 2.4, Z_BODEN, 2.35)], mat_wall=0, mat_cap=1)
    add_wall_with_openings(bm_iw, (30.0, 7.6), (30.0, 12.4), Z_BODEN, 3.30, IWT, openings=[(1.1, 3.5, 1.05, 2.55)], mat_wall=0, mat_cap=1)
    bm_add_box(bm_iw, (0.04, 2.4, 1.50), (30.0, 9.9, 1.80), mat_idx=2)
    # 4) Bürotrakt OG Innenwand (verglast zwischen Großraumbüro & Besprechung)
    add_wall_with_openings(bm_iw, (-17.8, -21.8), (-17.8, -12.2), Z_OG, 3.15, 0.18, openings=[(1.4, 7.8, Z_OG + 0.1, Z_OG + 2.55)], mat_wall=0, mat_cap=1)
    bm_add_box(bm_iw, (0.04, 6.4, 2.45), (-17.8, -17.2, Z_OG + 1.32), mat_idx=2)

    finish_mesh("fabrik_innenwaende", bm_iw, col, [MATS["innenwand"], MATS["wandkopf"], MATS["glas_klar"]])

    # --- E. ZONE a) UMKLEIDE (14 × 9.6 m, X = -34.8..-20.5, Y = -11.8..-2.2) ---
    # Echte detaillierte SCHÄFER BA26 Spinde (inkl. offenem Spind mit Sicherheitsweste & Helm!)
    if "prod_spind_ba26_blau" in real_protos:
        row_coords = [(-32.2, -8.8), (-27.4, -8.8), (-32.2, -5.4), (-27.4, -5.4)]
        for r_i, (rx, ry) in enumerate(row_coords):
            for k in range(4):
                proto_key = "prod_spind_ba26_offen" if (r_i == 0 and k == 2 and "prod_spind_ba26_offen" in real_protos) else "prod_spind_ba26_blau"
                place_real_proto(real_protos[proto_key], col, f"umkleide_spind_real_{r_i}_{k}", (rx + k * 0.92, ry, Z_BODEN + 0.016), rot_z=0.0)
    else:
        for i, loc in enumerate([(-31.4, -8.8), (-26.4, -8.8), (-31.4, -5.4), (-26.4, -5.4)]):
            place_collection_linked("spind_reihe", col, f"umkleide_spinde_{i + 1}", (*loc, Z_BODEN + 0.016), rot_z=0.0)

    # 2 Schließfachanlagen am Eingang der Umkleide
    place_collection_linked("schliessfach", col, "umkleide_fach_1", (-21.05, -6.5, Z_BODEN + 0.016), rot_z=-math.pi / 2.0)
    place_collection_linked("schliessfach", col, "umkleide_fach_2", (-21.05, -5.0, Z_BODEN + 0.016), rot_z=-math.pi / 2.0)

    # Waschbereich an der Nordwand der Umkleide
    bm_wb = bmesh.new()
    bm_add_box(bm_wb, (5.6, 0.56, 0.22), (-29.8, -2.62, Z_BODEN + 0.82), bevel=0.015, mat_idx=0)
    for k in range(4):
        wx = -31.9 + k * 1.40
        bm_add_box(bm_wb, (0.62, 0.38, 0.04), (wx, -2.64, Z_BODEN + 0.92), bevel=0.008, mat_idx=3)
        bm_add_cyl(bm_wb, radius=0.018, depth=0.18, center=(wx, -2.42, Z_BODEN + 1.00), segs=10, mat_idx=1)
        bm_add_cyl(bm_wb, radius=0.012, depth=0.14, center=(wx, -2.50, Z_BODEN + 1.07), segs=8, mat_idx=1, rot_euler=(math.pi / 2.0, 0.0, 0.0))
    bm_add_box(bm_wb, (5.4, 0.03, 0.95), (-29.8, -2.35, Z_BODEN + 1.65), bevel=0.005, mat_idx=2)
    bm_add_box(bm_wb, (0.42, 0.28, 0.65), (-26.4, -2.60, Z_BODEN + 0.34), bevel=0.01, mat_idx=4)
    finish_mesh("umkleide_waschbereich", bm_wb, col, [MATS["keramik"], MATS["chrom"], MATS["spiegel"], MATS["korpus_innen"], MATS["anthrazit_metall"]])

    # --- F. ZONE b) WERKSTATT (21 × 12.6 m, X = -20.5..+0.5, Y = -11.8..+0.8) ---
    # 4 echte SCHÄFER AST 31 Arbeitstische in Reihe!
    if "prod_ast31_real" in real_protos:
        for i, wx in enumerate([-17.2, -13.6, -10.0, -6.4]):
            place_real_proto(real_protos["prod_ast31_real"], col, f"werkstatt_ast31_{i + 1}", (wx, -5.4, Z_BODEN + 0.016), rot_z=0.0)
    else:
        for i, wx in enumerate([-17.2, -13.6, -10.0, -6.4]):
            place_collection_linked("werkbank", col, f"werkstatt_werkbank_{i + 1}", (wx, -5.4, Z_BODEN + 0.016), rot_z=0.0)

    # 3 Werkzeugschränke an der Nordwand
    for i, sx in enumerate([-18.8, -17.6, -16.4]):
        place_collection_linked("werkzeugschrank", col, f"werkstatt_wzschrank_{i + 1}", (sx, 0.32, Z_BODEN + 0.016), rot_z=0.0)

    # 3 Materialschränke mit Sichtfenstern an der Nordwand
    for i, mx in enumerate([-9.4, -8.2, -7.0]):
        place_collection_linked("materialschrank", col, f"werkstatt_matschrank_{i + 1}", (mx, 0.36, Z_BODEN + 0.016), rot_z=0.0)

    # 1 Umweltschrank (Signal-Gelb!) als Blickfang in der Werkstatt-Ecke
    place_collection_linked("umweltschrank", col, "werkstatt_umweltschrank", (-5.4, 0.36, Z_BODEN + 0.016), rot_z=0.0)

    # 3 rollbare Werkstattwagen bei den Werkbänken
    place_collection_linked("werkstattwagen", col, "werkstatt_wagen_1", (-15.4, -7.6, Z_BODEN + 0.016), rot_z=math.radians(14))
    place_collection_linked("werkstattwagen", col, "werkstatt_wagen_2", (-11.8, -3.5, Z_BODEN + 0.016), rot_z=math.radians(-10))
    place_collection_linked("werkstattwagen", col, "werkstatt_wagen_3", (-4.3, -6.2, Z_BODEN + 0.016), rot_z=math.radians(-22))

    # Lochwand mit Werkzeug + Beistelltisch + Ständerbohrmaschine
    bm_lw = bmesh.new()
    bm_add_box(bm_lw, (4.4, 0.04, 1.45), (-12.9, 0.64, Z_BODEN + 1.80), bevel=0.008, mat_idx=0)
    bm_add_box(bm_lw, (4.24, 0.02, 1.32), (-12.9, 0.61, Z_BODEN + 1.80), mat_idx=1)
    for k in range(11):
        kx = -14.7 + k * 0.21
        kh = 0.22 + (k % 4) * 0.05
        bm_add_box(bm_lw, (0.034, 0.016, kh), (kx, 0.58, Z_BODEN + 2.12 - kh / 2), bevel=0.003, mat_idx=2)
    for k in range(6):
        bm_add_box(bm_lw, (0.24, 0.16, 0.14), (-14.5 + k * 0.34, 0.52, Z_BODEN + 1.35), bevel=0.005, mat_idx=3 if k % 2 == 0 else 4)
    bm_add_box(bm_lw, (4.4, 0.65, 0.04), (-12.9, 0.34, Z_BODEN + 0.85), bevel=0.005, mat_idx=5)
    for lx in (-14.9, -12.9, -10.9):
        bm_add_box(bm_lw, (0.06, 0.56, 0.83), (lx, 0.34, Z_BODEN + 0.415), bevel=0.003, mat_idx=6)
    bm_add_box(bm_lw, (0.65, 0.80, 0.12), (-2.0, -8.8, Z_BODEN + 0.07), bevel=0.01, mat_idx=0)
    bm_add_cyl(bm_lw, radius=0.075, depth=1.85, center=(-2.0, -8.6, Z_BODEN + 1.00), segs=12, mat_idx=2)
    bm_add_box(bm_lw, (0.48, 0.48, 0.06), (-2.0, -8.95, Z_BODEN + 1.05), bevel=0.006, mat_idx=0)
    bm_add_box(bm_lw, (0.42, 0.78, 0.44), (-2.0, -8.82, Z_BODEN + 1.85), bevel=0.02, mat_idx=3)
    finish_mesh(
        "werkstatt_lochwand_ausstattung",
        bm_lw,
        col,
        [
            MATS["anthrazit_metall"],
            MATS["tuer_enzianblau"],
            MATS["alu_silber"],
            MATS["schaefer_blau_akzent"],
            MATS["rot_kiste"],
            MATS["buche_multiplex"],
            MATS["korpus_lichtgrau"],
        ],
    )

    # SCHÄFER-Logos (gepackte Repository-PNGs!)
    create_uv_plane(
        "werkstatt_schaefer_tafel",
        2.60,
        0.52,
        col,
        MATS["logo_schaefer_be"],
        location=(-12.9, 0.62, Z_BODEN + 2.92),
    )
    create_uv_plane(
        "eingang_schaefer_zeichen",
        0.72,
        0.72,
        col,
        MATS["logo_schaefer_zeichen"],
        location=(-18.2, BY0 - 0.18, 2.25),
    )

    # --- G. ZONE c) MONTAGEHALLE (Montageplätze, CNC-Maschinen, Abkantpressen, Regale, Gitterboxen, Stapler, Kran) ---
    # 5 Montageplätze (3 links-Mitte + 2 rechts-Mitte → ausgewogen gefüllte Montagehalle!)
    for i, (mx, my) in enumerate([(-14.0, 7.5), (-6.5, 7.5), (1.0, 7.5), (17.5, 11.2), (24.5, 11.2)]):
        mp = bpy.data.objects.new(f"montageplatz_{i + 1}", props["mesh_montageplatz"])
        mp.location = (mx, my, Z_BODEN)
        col.objects.link(mp)

    # 3 CNC-Bearbeitungsmaschinen + 2 Abkantpressen (typisch Metallbau!)
    for i, (cx, cy, rz) in enumerate([(-28.5, 7.2, 0.0), (-28.5, 19.5, 0.0), (-18.0, 20.5, 0.0)]):
        cm = bpy.data.objects.new(f"cnc_maschine_{i + 1}", props["mesh_cnc_maschine"])
        cm.location = (cx, cy, Z_BODEN)
        cm.rotation_euler = (0.0, 0.0, rz)
        col.objects.link(cm)
    for i, (ax, ay, rz) in enumerate([(17.0, 2.5, 0.0), (24.5, 2.5, 0.0)]):
        ap = bpy.data.objects.new(f"abkantpresse_{i + 1}", props["mesh_abkantpresse"])
        ap.location = (ax, ay, Z_BODEN)
        ap.rotation_euler = (0.0, 0.0, rz)
        col.objects.link(ap)

    # 10 Schwerlast-Palettenregal-Felder entlang Nordwand & Nordost
    for i in range(6):
        rg = bpy.data.objects.new(f"palettenregal_nord_{i + 1:02d}", props["mesh_palettenregal"])
        rg.location = (-4.0 + i * 3.05, 25.8, Z_BODEN)
        col.objects.link(rg)
    for i in range(4):
        rg = bpy.data.objects.new(f"palettenregal_ost_{i + 1:02d}", props["mesh_palettenregal"])
        rg.location = (18.5 + i * 3.05, 21.0, Z_BODEN)
        col.objects.link(rg)

    # 14 Gitterboxen nahe Montage & Lkw-Verladung
    gbox_spots = [
        (13.0, 6.5, 0.0), (14.6, 6.5, 0.0), (13.0, 6.5, 0.97),
        (13.0, 8.2, 0.0), (14.6, 8.2, 0.0),
        (18.5, -6.5, 0.0), (20.1, -6.5, 0.0), (21.7, -6.5, 0.0), (18.5, -6.5, 0.97),
        (26.0, -3.5, 0.0), (27.6, -3.5, 0.0), (26.0, -3.5, 0.97),
        (29.8, -6.8, 0.0), (31.4, -6.8, 0.0),
    ]
    for i, (gx, gy, gz) in enumerate(gbox_spots):
        gb = bpy.data.objects.new(f"gitterbox_{i + 1:02d}", props["mesh_gitterbox"])
        gb.location = (gx, gy, Z_BODEN + gz)
        gb.rotation_euler = (0.0, 0.0, math.radians((i % 3 - 1) * 2.5))
        col.objects.link(gb)

    # Gabelstapler im Hauptfahrweg
    build_forklift(col, (7.0, -2.2, Z_BODEN), rot_z=math.radians(-165))

    # --- G2. AUTOMATISIERTE SCHÄFER-LOCHBLECH-FERTIGUNGSLINIE (animiert in rendern.py!) ---
    # Line entlang Y = +13.5, X = -27..+16: Coil-Haspel → Stanzpresse → Roboter 1 → Abkantpresse → Rollenband mit Lochblechgehäusen → Roboter 2
    bm_base = bmesh.new()
    # Gestell Abwickelhaspel (-26.5, 13.5)
    bm_add_box(bm_base, (2.2, 2.0, 1.45), (-26.5, 13.5, Z_BODEN + 0.72), bevel=0.02, mat_idx=0)
    # C-Gestell CNC-Lochblech-Stanzpresse (-18.5, 13.5)
    bm_add_box(bm_base, (5.2, 3.2, 1.05), (-18.5, 13.5, Z_BODEN + 0.52), bevel=0.02, mat_idx=0)
    bm_add_box(bm_base, (4.8, 2.6, 2.55), (-18.5, 14.1, Z_BODEN + 2.25), bevel=0.03, mat_idx=2)
    bm_add_box(bm_base, (4.9, 2.7, 0.25), (-18.5, 14.1, Z_BODEN + 3.45), bevel=0.015, mat_idx=1)
    bm_add_box(bm_base, (0.55, 0.28, 0.45), (-16.2, 11.75, Z_BODEN + 1.55), bevel=0.01, mat_idx=3)
    # Gestell Abkantpresse (-6.5, 13.5)
    bm_add_box(bm_base, (4.6, 2.2, 1.05), (-6.5, 13.5, Z_BODEN + 0.52), bevel=0.02, mat_idx=0)
    bm_add_box(bm_base, (4.4, 1.6, 2.10), (-6.5, 14.0, Z_BODEN + 2.05), bevel=0.025, mat_idx=2)
    bm_add_box(bm_base, (4.5, 1.7, 0.22), (-6.5, 14.0, Z_BODEN + 3.05), bevel=0.012, mat_idx=1)
    # Durchgehendes Rollenförderband (X = -2.0..+15.0, Y = 13.5, Z = 0.88 m)
    bm_add_box(bm_base, (17.2, 1.18, 0.16), (6.5, 13.5, Z_BODEN + 0.80), bevel=0.01, mat_idx=0)
    for lx in range(-1, 16, 2):
        bm_add_box(bm_base, (0.10, 1.08, 0.72), (float(lx), 13.5, Z_BODEN + 0.36), mat_idx=0)
    for rx_idx in range(34):
        bm_add_cyl(bm_base, radius=0.032, depth=1.06, center=(-1.8 + rx_idx * 0.50, 13.5, Z_BODEN + 0.90), segs=10, mat_idx=4, rot_euler=(math.pi / 2, 0.0, 0.0))
    # Sockel der 2 Schwenkarmroboter (-12.5, 10.6) und (+16.4, 11.5)
    for rx, ry in ((-12.5, 10.6), (16.4, 11.5)):
        bm_add_cyl(bm_base, radius=0.45, depth=0.65, center=(rx, ry, Z_BODEN + 0.32), segs=16, mat_idx=0)
        bm_add_cyl(bm_base, radius=0.32, depth=0.14, center=(rx, ry, Z_BODEN + 0.68), segs=16, mat_idx=1)
    finish_mesh(
        "fabrik_lochblech_linie_gestelle", bm_base, col,
        [MATS["anthrazit_metall"], MATS["schaefer_blau_akzent"], MATS["fassade_weiss"], MATS["screen_ui"], MATS["alu_silber"]],
    )

    # Animierbare Maschinengruppen (werden über Namespräfix `maschine_*` von rendern.py im 12s-Takt angetrieben!)
    bm_h = bmesh.new()
    bm_add_cyl(bm_h, radius=0.82, depth=1.25, center=(0.0, 0.0, 0.0), segs=24, mat_idx=0)
    bm_add_cyl(bm_h, radius=0.35, depth=1.35, center=(0.0, 0.0, 0.0), segs=16, mat_idx=1)
    finish_mesh("maschine_haspel_dreh_x", bm_h, col, [MATS["verzinkt"], MATS["schaefer_blau_akzent"]],
                location=(-26.5, 13.5, Z_BODEN + 1.55), smooth=True)

    bm_pr = bmesh.new()
    bm_add_box(bm_pr, (3.6, 1.2, 0.65), (0.0, 0.0, 0.0), bevel=0.02, mat_idx=0)
    for sx in (-1.2, -0.4, 0.4, 1.2):
        bm_add_cyl(bm_pr, radius=0.08, depth=0.35, center=(sx, 0.0, -0.45), segs=12, mat_idx=1)
    finish_mesh("maschine_presse_hub_z", bm_pr, col, [MATS["schaefer_blau_akzent"], MATS["stahl_dunkel"]],
                location=(-18.5, 13.5, Z_BODEN + 1.95))

    bm_sc = bmesh.new()
    bm_add_box(bm_sc, (3.2, 1.1, 0.015), (0.0, 0.0, 0.0), mat_idx=0)
    finish_mesh("maschine_presse_schieb_x", bm_sc, col, [MATS["verzinkt"]], location=(-21.5, 13.5, Z_BODEN + 1.08))

    bm_ab = bmesh.new()
    bm_add_box(bm_ab, (3.8, 0.45, 0.72), (0.0, 0.0, 0.0), bevel=0.015, mat_idx=0)
    bm_add_box(bm_ab, (3.6, 0.14, 0.25), (0.0, 0.0, -0.42), bevel=0.01, mat_idx=1)
    finish_mesh("maschine_abkant_hub_z", bm_ab, col, [MATS["schaefer_blau_akzent"], MATS["stahl_dunkel"]],
                location=(-6.5, 13.5, Z_BODEN + 1.85))

    # 2 Gelenkarmroboter (`maschine_rob1_arm_z/_y`, `maschine_rob2_arm_z/_y`)
    for r_i, (rx, ry) in enumerate([(-12.5, 10.6), (16.4, 11.5)], start=1):
        turret = create_empty(f"maschine_rob{r_i}_arm_z", col, location=(rx, ry, Z_BODEN + 0.75))
        bm_rt = bmesh.new()
        bm_add_box(bm_rt, (0.55, 0.55, 0.55), (0.0, 0.0, 0.27), bevel=0.04, mat_idx=0)
        rt_o = finish_mesh(f"rob{r_i}_turm", bm_rt, col, [MATS["orange_regal"]])
        rt_o.parent = turret

        arm = create_empty(f"maschine_rob{r_i}_arm_y", col, location=(0.0, 0.0, 0.48), parent=turret)
        bm_ra = bmesh.new()
        bm_add_box(bm_ra, (0.24, 0.24, 1.45), (0.0, 0.25, 0.72), bevel=0.03, mat_idx=0, rot_euler=(0.35, 0.0, 0.0))
        bm_add_box(bm_ra, (0.20, 1.35, 0.20), (0.0, 1.15, 1.32), bevel=0.03, mat_idx=1)
        bm_add_box(bm_ra, (0.55, 0.35, 0.08), (0.0, 1.85, 1.24), bevel=0.01, mat_idx=2)
        ra_o = finish_mesh(f"rob{r_i}_ausleger", bm_ra, col, [MATS["orange_regal"], MATS["anthrazit_metall"], MATS["alu_silber"]])
        ra_o.parent = arm

    # 6 echte `prod_lochblech_gehaeuse` entlang dem Rollenband (`maschine_lochblech_band_x_01..06`)
    if "prod_lochblech_gehaeuse" in real_protos:
        for b_i in range(6):
            bx = -1.2 + b_i * 2.75
            lb_anc = create_empty(f"maschine_lochblech_band_x_{b_i + 1:02d}", col, location=(bx, 13.5, Z_BODEN + 0.94))
            placed = place_real_proto(real_protos["prod_lochblech_gehaeuse"], col, f"band_gehaeuse_{b_i + 1:02d}", (0.0, 0.0, 0.0), rot_z=0.0, scale=0.88)
            for po in placed:
                po.location = (0.0, 0.0, 0.0)
                po.parent = lb_anc

    # Animierter Hallenkran (`maschine_kran_y` fährt über Nordbereich der Montagehalle!)
    kran_anc = create_empty("maschine_kran_y", col, location=(0.0, 19.45, 7.15))
    bm_kr = bmesh.new()
    bm_add_box(bm_kr, (68.0, 0.55, 0.65), (0.0, -0.65, 0.0), bevel=0.02, mat_idx=0)
    bm_add_box(bm_kr, (68.0, 0.55, 0.65), (0.0, 0.65, 0.0), bevel=0.02, mat_idx=0)
    bm_add_box(bm_kr, (2.2, 1.9, 0.55), (-5.0, 0.0, 0.47), bevel=0.02, mat_idx=1)
    bm_add_box(bm_kr, (0.35, 0.35, 0.45), (-5.0, 0.0, -1.95), bevel=0.02, mat_idx=0)
    bm_add_cyl(bm_kr, radius=0.02, depth=2.10, center=(-5.0, 0.0, -0.70), segs=8, mat_idx=2)
    kr_o = finish_mesh("montage_hallenkran", bm_kr, col, [MATS["gelb_kran"], MATS["anthrazit_metall"], MATS["stahl_dunkel"]])
    kr_o.parent = kran_anc

    bm_krs = bmesh.new()
    for kx in (HX0 + 0.55, HX1 - 0.55):
        bm_add_box(bm_krs, (0.36, 38.6, 0.45), (kx, 8.0, 6.60), bevel=0.015, mat_idx=0)
    finish_mesh("montage_kranbahn", bm_krs, col, [MATS["anthrazit_metall"]])

    # --- H. ZONE d) TECHNIKRAUM (4.6 × 4.6 m, X = 30.0..34.8, Y = 7.6..12.4) ---
    # Pflicht-Objekt 1: `technik_rack_ip54` (lichtgrau 600 × 600 × 2000 mm, geschlossene Tür)
    bm_ip = bmesh.new()
    RW, RD, RH = 0.600, 0.600, 2.000
    bm_add_box(bm_ip, (RW, RD, 0.10), (0.0, 0.0, 0.05), bevel=0.004, mat_idx=1)
    bm_add_box(bm_ip, (RW, RD, RH - 0.10), (0.0, 0.0, 0.10 + (RH - 0.10) / 2), bevel=0.006, segments=2, mat_idx=0)
    bm_add_box(bm_ip, (RW - 0.036, 0.018, RH - 0.15), (0.0, -RD / 2 - 0.004, 0.12 + (RH - 0.15) / 2), bevel=0.004, segments=2, mat_idx=0)
    bm_add_box(bm_ip, (RW - 0.030, 0.006, RH - 0.144), (0.0, -RD / 2 + 0.003, 0.12 + (RH - 0.15) / 2), mat_idx=2)
    bm_add_box(bm_ip, (0.036, 0.022, 0.16), (-RW / 2 + 0.06, -RD / 2 - 0.018, 1.05), bevel=0.004, mat_idx=2)
    bm_add_box(bm_ip, (RW - 0.06, 0.006, 0.030), (0.0, -RD / 2 - 0.014, RH - 0.06), mat_idx=3)
    finish_mesh(
        "technik_rack_ip54",
        bm_ip,
        col,
        [MATS["korpus_lichtgrau"], MATS["anthrazit_metall"], MATS["schwarz_gummi"], MATS["schaefer_blau_akzent"]],
        location=(31.50, 11.45, Z_BODEN + 0.020),
    )

    # Pflicht-Objekt 2: `technik_rack_netzwerk` (schwarz, 800 × 800 × 2000 mm, Glastür + sichtbare Switches/LEDs)
    bm_nw = bmesh.new()
    NW, ND, NH = 0.800, 0.800, 2.000
    bm_add_box(bm_nw, (NW, ND, 0.10), (0.0, 0.0, 0.05), bevel=0.004, mat_idx=0)
    add_cabinet_shell(bm_nw, NW, ND, NH - 0.10, z0=0.10, wall_t=0.028, front_frame=0.034, bevel=0.005, mat_outer=0, mat_inner=1)
    for sx in (-0.24, 0.24):
        bm_add_box(bm_nw, (0.024, 0.03, NH - 0.24), (sx, -ND / 2 + 0.11, 1.04), mat_idx=3)
    for sw_z in (0.45, 0.72, 1.02, 1.24, 1.46, 1.66):
        bm_add_box(bm_nw, (0.48, 0.42, 0.088), (0.0, -0.02, sw_z), bevel=0.003, mat_idx=1)
        bm_add_box(bm_nw, (0.020, 0.012, 0.020), (-0.18, -0.232, sw_z), mat_idx=4)
        bm_add_box(bm_nw, (0.020, 0.012, 0.020), (-0.13, -0.232, sw_z), mat_idx=5)
    ST = 0.095
    bm_add_box(bm_nw, (ST, 0.020, NH - 0.14), (-NW / 2 + ST / 2 + 0.01, -ND / 2 - 0.006, 1.05), bevel=0.003, mat_idx=0)
    bm_add_box(bm_nw, (ST, 0.020, NH - 0.14), (NW / 2 - ST / 2 - 0.01, -ND / 2 - 0.006, 1.05), bevel=0.003, mat_idx=0)
    bm_add_box(bm_nw, (NW - 2 * ST, 0.020, 0.09), (0.0, -ND / 2 - 0.006, 0.165), bevel=0.003, mat_idx=0)
    bm_add_box(bm_nw, (NW - 2 * ST, 0.020, 0.09), (0.0, -ND / 2 - 0.006, NH - 0.065), bevel=0.003, mat_idx=0)
    bm_add_box(bm_nw, (NW - 2 * ST - 0.01, 0.004, NH - 0.34), (0.0, -ND / 2 - 0.006, 1.05), mat_idx=2)
    bm_add_box(bm_nw, (0.036, 0.022, 0.16), (-NW / 2 + 0.055, -ND / 2 - 0.020, 1.05), bevel=0.004, mat_idx=1)
    finish_mesh(
        "technik_rack_netzwerk",
        bm_nw,
        col,
        [MATS["schwarz_lack"], MATS["anthrazit_metall"], MATS["glas_klar"], MATS["alu_silber"], MATS["led_gruen"], MATS["led_blau"]],
        location=(32.85, 11.40, Z_BODEN + 0.020),
    )

    bm_tr = bmesh.new()
    bm_add_box(bm_tr, (3.2, 0.28, 0.05), (32.3, 12.05, Z_BODEN + 2.40), mat_idx=0)
    bm_add_box(bm_tr, (0.18, 0.65, 0.85), (34.48, 9.6, Z_BODEN + 1.45), bevel=0.008, mat_idx=1)
    bm_add_cyl(bm_tr, radius=0.085, depth=0.52, center=(30.45, 8.2, Z_BODEN + 0.28), segs=12, mat_idx=2)
    finish_mesh("technikraum_zubehoer", bm_tr, col, [MATS["verzinkt"], MATS["korpus_lichtgrau"], MATS["rot_kiste"]])

    # Echte SCHÄFER NT Box im Technikraum der Fabrik!
    if "prod_nt_box_real" in real_protos:
        place_real_proto(real_protos["prod_nt_box_real"], col, "technik_nt_box_real", (34.15, 11.40, Z_BODEN + 1.05), rot_z=math.pi / 2)

    # SCHÄFER Lochblech-Sonnenschutzfassade am Bürotrakt-OG außen (Südfront Y = BY0 - 0.28)
    bm_lb = bmesh.new()
    for lx in (-29.5, -24.5, -16.5, -12.0):
        for bx in range(7):
            bm_add_box(bm_lb, (0.04, 0.03, 2.25), (lx - 1.2 + bx * 0.40, BY0 - 0.28, 5.55), mat_idx=0)
        for bz in range(5):
            bm_add_box(bm_lb, (2.6, 0.03, 0.04), (lx, BY0 - 0.28, 4.55 + bz * 0.50), mat_idx=0)
    finish_mesh("buero_lochblech_sonnenschutz", bm_lb, col, [MATS["schaefer_blau_akzent"]])

    # --- I. ZONE e) BÜROTRAKT (OG sichtbar beim Dach-Abnehmen) ---
    for i, (dx, dy, rz) in enumerate([
        (-32.0, -19.2, 0.0), (-28.6, -19.2, 0.0), (-25.2, -19.2, 0.0),
        (-32.0, -15.4, math.pi), (-28.6, -15.4, math.pi), (-25.2, -15.4, math.pi),
    ]):
        dt = bpy.data.objects.new(f"buero_schreibtisch_{i + 1}", props["mesh_buero_tisch"])
        dt.location = (dx, dy, Z_OG)
        dt.rotation_euler = (0.0, 0.0, rz)
        col.objects.link(dt)

    for i in range(5):
        bs = bpy.data.objects.new(f"buero_schrank_{i + 1}", props["mesh_buero_schrank"])
        bs.location = (-33.0 + i * 1.25, -12.65, Z_OG)
        col.objects.link(bs)

    bm_bf = bmesh.new()
    bm_add_box(bm_bf, (4.20, 1.45, 0.045), (-13.4, -17.0, Z_OG + 0.73), bevel=0.008, mat_idx=0)
    for lx in (-15.0, -11.8):
        bm_add_box(bm_bf, (0.08, 1.10, 0.71), (lx, -17.0, Z_OG + 0.355), bevel=0.004, mat_idx=1)
    for sx in (-14.7, -13.8, -12.9, -12.0):
        for sy, ry in [(-18.15, 0.0), (-15.85, math.pi)]:
            bm_add_box(bm_bf, (0.46, 0.46, 0.06), (sx, sy, Z_OG + 0.46), bevel=0.015, mat_idx=2)
            bm_add_box(bm_bf, (0.44, 0.06, 0.52), (sx, sy + (-0.21 if ry == 0.0 else 0.21), Z_OG + 0.75), bevel=0.015, mat_idx=2)
            bm_add_cyl(bm_bf, radius=0.03, depth=0.44, center=(sx, sy, Z_OG + 0.22), segs=8, mat_idx=1)
    bm_add_box(bm_bf, (0.06, 2.20, 1.25), (-9.28, -17.0, Z_OG + 1.55), bevel=0.01, mat_idx=2)
    bm_add_box(bm_bf, (0.02, 2.08, 1.14), (-9.32, -17.0, Z_OG + 1.55), mat_idx=3)
    bm_add_box(bm_bf, (3.20, 0.48, 0.82), (-13.4, -12.65, Z_OG + 0.41), bevel=0.006, mat_idx=0)
    bm_add_box(bm_bf, (3.40, 0.75, 1.08), (-22.0, -18.8, Z_BODEN + 0.54), bevel=0.012, mat_idx=0)
    bm_add_box(bm_bf, (3.42, 0.05, 0.16), (-22.0, -19.19, Z_BODEN + 0.96), mat_idx=4)
    finish_mesh(
        "buero_besprechung_empfang",
        bm_bf,
        col,
        [MATS["moebel_weiss"], MATS["alu_silber"], MATS["anthrazit_metall"], MATS["screen_ui"], MATS["schaefer_blau_akzent"]],
    )

    # --- J. ABNEHMBARES DACH HALLE (`dach`, obj["abnehmbar"] = True) ---
    dach_halle = create_empty("dach", col, location=(0.0, 8.0, H_TRAUFE), abnehmbar=True)
    bm_dh = bmesh.new()
    bm_add_box(bm_dh, (70.40, 40.40, 0.24), (0.0, 0.0, 0.12), bevel=0.015, mat_idx=0)
    bm_add_box(bm_dh, (70.60, 0.42, 0.52), (0.0, -20.08, 0.34), bevel=0.015, mat_idx=1)
    bm_add_box(bm_dh, (70.60, 0.42, 0.52), (0.0, 20.08, 0.34), bevel=0.015, mat_idx=1)
    bm_add_box(bm_dh, (0.42, 40.60, 0.52), (-35.08, 0.0, 0.34), bevel=0.015, mat_idx=1)
    bm_add_box(bm_dh, (0.42, 40.60, 0.52), (35.08, 0.0, 0.34), bevel=0.015, mat_idx=1)

    # 3 lange Lichtbänder / Oberlichter
    for ly in (-11.5, 0.0, 11.5):
        bm_add_box(bm_dh, (52.0, 3.4, 0.36), (0.0, ly, 0.42), bevel=0.01, mat_idx=1)
        bm_add_box(bm_dh, (51.8, 1.85, 0.06), (0.0, ly - 0.82, 0.84), mat_idx=2, rot_euler=(math.radians(24), 0.0, 0.0))
        bm_add_box(bm_dh, (51.8, 1.85, 0.06), (0.0, ly + 0.82, 0.84), mat_idx=2, rot_euler=(math.radians(-24), 0.0, 0.0))
        bm_add_box(bm_dh, (52.0, 0.14, 0.12), (0.0, ly, 1.22), bevel=0.01, mat_idx=3)
        for sx in range(-24, 25, 4):
            bm_add_box(bm_dh, (0.08, 3.44, 0.72), (float(sx), ly, 0.86), mat_idx=3)

    # 3 Dach-Lüftungsgeräte (RLT-Anlagen)
    for rx, ry in [(-24.0, 16.5), (-14.0, 16.5), (24.0, 16.5)]:
        bm_add_box(bm_dh, (4.8, 2.4, 1.65), (rx, ry, 1.06), bevel=0.025, mat_idx=4)
        bm_add_box(bm_dh, (1.2, 2.5, 1.10), (rx - 1.4, ry, 1.02), bevel=0.01, mat_idx=1)
        bm_add_box(bm_dh, (2.2, 1.1, 0.90), (rx + 3.2, ry, 0.69), bevel=0.015, mat_idx=4)
        bm_add_cyl(bm_dh, radius=0.45, depth=0.45, center=(rx + 0.8, ry, 2.05), segs=14, mat_idx=1, bevel_caps=0.01)

    dh_obj = finish_mesh(
        "dach_halle_aufbau",
        bm_dh,
        col,
        [MATS["dach_folie"], MATS["anthrazit_metall"], MATS["glas_oberlicht"], MATS["alu_silber"], MATS["verzinkt"]],
    )
    dh_obj.parent = dach_halle

    # PV-Anlage (dunkelblaue Südausrichtung, sauber aufgereiht als Instanzen, Kinder von `dach`!)
    pv_idx = 0
    for row_y in (-16.6, -7.2, -4.4, 4.4, 7.2):
        for col_x in range(-28, 29, 3):
            pv_idx += 1
            pv = bpy.data.objects.new(f"dach_pv_{pv_idx:03d}", props["mesh_pv_modul"])
            pv.location = (float(col_x), row_y, 0.24)
            pv.parent = dach_halle
            col.objects.link(pv)

    # --- K. ABNEHMBARES DACH BÜROTRAKT (`dach_buero`, obj["abnehmbar"] = True) ---
    dach_buero = create_empty("dach_buero", col, location=(-22.0, -17.0, B_TRAUFE), abnehmbar=True)
    bm_db = bmesh.new()
    bm_add_box(bm_db, (26.30, 10.30, 0.22), (0.0, 0.0, 0.11), bevel=0.015, mat_idx=0)
    bm_add_box(bm_db, (26.50, 0.34, 0.46), (0.0, -5.06, 0.30), bevel=0.012, mat_idx=1)
    bm_add_box(bm_db, (26.50, 0.34, 0.46), (0.0, 5.06, 0.30), bevel=0.012, mat_idx=1)
    bm_add_box(bm_db, (0.34, 10.50, 0.46), (-13.16, 0.0, 0.30), bevel=0.012, mat_idx=1)
    bm_add_box(bm_db, (0.34, 10.50, 0.46), (13.16, 0.0, 0.30), bevel=0.012, mat_idx=1)
    bm_add_box(bm_db, (26.56, 0.06, 0.16), (0.0, -5.24, 0.16), mat_idx=4)
    for lx in (-5.5, 4.5):
        bm_add_box(bm_db, (2.2, 2.2, 0.28), (lx, 0.0, 0.36), bevel=0.015, mat_idx=1)
        bm_add_box(bm_db, (2.0, 2.0, 0.22), (lx, 0.0, 0.56), bevel=0.08, segments=2, mat_idx=2)
    bm_add_box(bm_db, (1.6, 0.95, 0.95), (9.8, 2.4, 0.70), bevel=0.02, mat_idx=3)
    db_obj = finish_mesh(
        "dach_buero_aufbau",
        bm_db,
        col,
        [MATS["dach_folie"], MATS["anthrazit_metall"], MATS["glas_oberlicht"], MATS["verzinkt"], MATS["schaefer_blau_akzent"]],
    )
    db_obj.parent = dach_buero

    cleanup_imported_collections(real_names)
    return col


# ---------- 6. Vorschau-Rendering (`_hilfe`, Cycles 1600 × 1000) ----------


def configure_cycles(samples: int = 48) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8

    prefs = bpy.context.preferences.addons["cycles"].preferences
    device_set = False
    for backend in ("METAL", "CUDA", "OPTIX"):
        try:
            prefs.compute_device_type = backend
            prefs.refresh_devices()
            gpus = [d for d in prefs.devices if d.type == backend]
            if gpus:
                for d in prefs.devices:
                    d.use = (d.type == backend)
                scene.cycles.device = "GPU"
                device_set = True
                break
        except Exception:
            continue
    if not device_set:
        scene.cycles.device = "CPU"

    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.15


def set_collection_visibility(active_names: set[str]) -> None:
    for col in bpy.context.scene.collection.children:
        vis = col.name in active_names
        col.hide_render = not vis
        col.hide_viewport = not vis


def set_roofs_visible(visible: bool) -> None:
    col = bpy.data.collections["fabrik"]
    roots = [o for o in col.objects if o.name.startswith("dach") and o.get("abnehmbar") is True]

    def toggle_tree(obj: bpy.types.Object) -> None:
        obj.hide_render = not visible
        obj.hide_viewport = not visible
        for ch in obj.children:
            toggle_tree(ch)

    for r in roots:
        toggle_tree(r)


def collection_corners(col_name: str) -> list[Vector]:
    col = bpy.data.collections[col_name]
    bpy.context.view_layer.update()
    pts = []
    for obj in col.objects:
        if obj.type != "MESH" or obj.hide_render:
            continue
        for corner in obj.bound_box:
            pts.append(obj.matrix_world @ Vector(corner))
    return pts


def frame_camera_for_collection(
    cam_obj: bpy.types.Object,
    col_name: str,
    az: float,
    el: float,
    lens: float = 55.0,
    margin: float = 1.24,
) -> None:
    """Berechnet exakten Kameraabstand aus vertikaler UND horizontaler FOV (kein Abschneiden hoher Schränke!)."""
    pts = collection_corners(col_name)
    bmin = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    bmax = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (bmin + bmax) * 0.5

    # Blickrichtung von Kamera zum Objekt
    dir_to_cam = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))).normalized()
    up_world = Vector((0.0, 0.0, 1.0))
    right = up_world.cross(dir_to_cam).normalized()
    up_cam = dir_to_cam.cross(right).normalized()

    # Sensor 36 × 22.5 mm (1600×1000)
    sensor_w = 36.0
    sensor_h = sensor_w * (1000.0 / 1600.0)
    half_tan_x = (sensor_w * 0.5) / lens
    half_tan_y = (sensor_h * 0.5) / lens

    req_dist = 0.5
    for p in pts:
        rel = p - center
        dx = abs(rel.dot(right))
        dy = abs(rel.dot(up_cam))
        dz = rel.dot(dir_to_cam)  # positiv = näher an der Kamera
        d_need_x = dz + (dx * margin) / half_tan_x
        d_need_y = dz + (dy * margin) / half_tan_y
        req_dist = max(req_dist, d_need_x, d_need_y)

    pos = center + dir_to_cam * req_dist
    aim_camera(cam_obj, tuple(pos), tuple(center), lens=lens)


def aim_camera(cam_obj: bpy.types.Object, pos: tuple[float, float, float], target: tuple[float, float, float], lens: float = 50.0) -> None:
    cam_obj.location = Vector(pos)
    direction = Vector(target) - Vector(pos)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam_obj.data.lens = lens
    cam_obj.data.sensor_width = 36.0
    cam_obj.data.clip_start = 0.05
    cam_obj.data.clip_end = 1500.0


def setup_hilfe() -> dict:
    """Kamera, Studio-Lichter, Sonnenlicht und Studio-/Umgebungsböden ausschließlich in `_hilfe` anlegen."""
    col = get_or_create_collection("_hilfe")

    cam_data = bpy.data.cameras.new("hilfe_kamera")
    cam_obj = bpy.data.objects.new("hilfe_kamera", cam_data)
    col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    def add_area(name: str, loc: tuple, target: tuple, energy: float, size: float, color: tuple) -> bpy.types.Object:
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        col.objects.link(lo)
        return lo

    key = add_area("hilfe_studio_key", (-3.8, -4.6, 3.8), (0.0, 0.0, 0.9), 340.0, 3.0, (1.0, 0.98, 0.95))
    fill = add_area("hilfe_studio_fill", (4.0, -3.2, 2.5), (0.0, 0.0, 0.9), 150.0, 3.8, (0.90, 0.95, 1.0))
    rim = add_area("hilfe_studio_rim", (2.0, 4.0, 3.5), (0.0, 0.0, 1.0), 140.0, 2.6, (1.0, 1.0, 1.0))

    sun_d = bpy.data.lights.new("hilfe_sonne", type="SUN")
    sun_d.energy = 3.8
    sun_d.angle = math.radians(1.5)
    sun_o = bpy.data.objects.new("hilfe_sonne", sun_d)
    sun_o.rotation_euler = (math.radians(46), math.radians(10), math.radians(-36))
    col.objects.link(sun_o)

    # Großer nahtloser Studio-Boden für Einzelprodukte
    bm_st = bmesh.new()
    bm_add_box(bm_st, (80.0, 80.0, 0.02), (0.0, 0.0, -0.011), mat_idx=0)
    studio_mat = make_pbr_mat("hilfe_studio_boden", "#D4DBE0", metallic=0.0, roughness=0.74)
    studio_floor = finish_mesh("hilfe_studio_boden", bm_st, col, [studio_mat])

    # Neutraler Umgebungsboden für Fabrik-Luftbilder (verhindert schwarzes Nichts unter dem Horizont, nur in `_hilfe`!)
    bm_env = bmesh.new()
    bm_add_box(bm_env, (900.0, 900.0, 0.04), (0.0, 0.0, -0.025), mat_idx=0)
    env_mat = make_pbr_mat("hilfe_umgebung_boden", "#7B8E6E", metallic=0.0, roughness=0.92)
    env_floor = finish_mesh("hilfe_umgebung_boden", bm_env, col, [env_mat])

    return {
        "cam": cam_obj,
        "studio_lights": [key, fill, rim],
        "sun": sun_o,
        "studio_floor": studio_floor,
        "env_floor": env_floor,
    }


def set_preview_world(mode: str) -> None:
    """Temporäre Welt-Beleuchtung nur während Vorschau-Renderings ('studio' oder 'sky')."""
    scene = bpy.context.scene
    if scene.world is None:
        scene.world = bpy.data.worlds.new("VorschauWorld")
    w = scene.world
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    if mode == "studio":
        bg.inputs["Color"].default_value = hex_rgba("#DFE5EA")
        bg.inputs["Strength"].default_value = 0.45
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    else:
        sky = nt.nodes.new("ShaderNodeTexSky")
        sky.sky_type = "NISHITA"
        sky.sun_disc = False
        sky.sun_elevation = math.radians(44)
        sky.sun_rotation = math.radians(36)
        sky.air_density = 1.0
        sky.dust_density = 0.9
        bg.inputs["Strength"].default_value = 0.45
        nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def clear_world_for_save() -> None:
    """Welt-Einstellungen vor dem Speichern der .blend neutralisieren (SPEC: keine Welteinstellungen im Baustein)."""
    scene = bpy.context.scene
    if scene.world is not None:
        w = scene.world
        scene.world = None
        if w.users == 0:
            bpy.data.worlds.remove(w)


def render_previews(hilfe: dict, only: set[str] | None = None, samples_studio: int = 56, samples_fabrik: int = 64) -> list[Path]:
    """Alle geforderten Vorschaubilder rendern (1600 × 1000 Cycles)."""
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    rendered: list[Path] = []
    cam = hilfe["cam"]

    def want(key: str) -> bool:
        return only is None or key in only

    # --- 1) Einzelprodukte (Studio-Schrägansicht, exakte FOV-Rahmung ohne Abschneiden!) ---
    configure_cycles(samples=samples_studio)
    set_preview_world("studio")
    hilfe["sun"].hide_render = True
    hilfe["studio_floor"].hide_render = False
    hilfe["env_floor"].hide_render = True
    for l in hilfe["studio_lights"]:
        l.hide_render = False

    studio_angles = {
        "spind_ba26": (math.radians(-28), math.radians(12), 58.0, 1.24),
        "spind_reihe": (math.radians(-26), math.radians(16), 50.0, 1.20),
        "werkbank": (math.radians(-30), math.radians(20), 50.0, 1.20),
        "werkzeugschrank": (math.radians(-26), math.radians(12), 56.0, 1.24),
        "werkstattwagen": (math.radians(-32), math.radians(20), 54.0, 1.24),
        "materialschrank": (math.radians(-24), math.radians(11), 56.0, 1.24),
        "umweltschrank": (math.radians(-24), math.radians(11), 56.0, 1.24),
        "schliessfach": (math.radians(-26), math.radians(12), 54.0, 1.24),
    }

    for name in PRODUKT_SAMMLUNGEN:
        if not want(name):
            continue
        set_collection_visibility({name, "_hilfe"})
        az, el, lens, margin = studio_angles[name]
        frame_camera_for_collection(cam, name, az=az, el=el, lens=lens, margin=margin)
        out_path = VORSCHAU_DIR / f"{name}.png"
        bpy.context.scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        rendered.append(out_path)

    # --- 2) Fabrik-Ansichten ---
    configure_cycles(samples=samples_fabrik)
    set_preview_world("sky")
    hilfe["sun"].hide_render = False
    hilfe["studio_floor"].hide_render = True
    hilfe["env_floor"].hide_render = False
    for l in hilfe["studio_lights"]:
        l.hide_render = True

    set_collection_visibility({"fabrik", "_hilfe"})

    fabrik_shots = [
        # Luftbild mit Dach von Süd-Ost: zeigt Bürotrakt, Vordach, Parkplätze, Lkw-Tor & Rampe, platz_micro_dc, PV, Oberlichter & RLT!
        ("fabrik_luftbild", True, (56.0, -76.0, 50.0), (-2.0, 2.0, 3.0), 34.0),
        # 55° Schnittmodell-Ansicht ohne Dach aus ca. 48 m Entfernung (alle 5 Zonen + platz_micro_dc voll im Bild!)
        ("fabrik_aufschnitt", False, (2.0, -34.0, 48.0), (-2.0, 2.0, 1.0), 25.0),
        # Nahbild Umkleide aus ~12 m (Kamera sauber innerhalb der Südwand über dem Raum!)
        ("fabrik_umkleide", False, (-21.8, -11.4, 8.6), (-29.2, -5.8, 1.0), 30.0),
        # Nahbild Werkstatt aus ~12 m (Kamera sauber innerhalb der Südwand → alle 4 Werkbänke, Schränke, Wagen, Umweltschrank, Lochwand!)
        ("fabrik_werkstatt", False, (-3.6, -11.3, 8.2), (-12.2, -3.2, 1.1), 28.0),
    ]

    for shot_name, roofs_on, pos, target, lens in fabrik_shots:
        if not want(shot_name):
            continue
        set_roofs_visible(roofs_on)
        aim_camera(cam, pos, target, lens=lens)
        out_path = VORSCHAU_DIR / f"{shot_name}.png"
        bpy.context.scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        rendered.append(out_path)

    set_roofs_visible(True)
    set_collection_visibility(set(ALLE_SAMMLUNGEN) | {"_hilfe"})
    return rendered


# ---------- 7. Hauptablauf ----------


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def parse_args() -> tuple[bool, set[str] | None, int]:
    argv = sys.argv
    extra = argv[argv.index("--") + 1:] if "--" in argv else []
    skip_render = "--skip-render" in extra
    only = None
    samples = 56
    for i, tok in enumerate(extra):
        if tok == "--only" and i + 1 < len(extra):
            only = {s.strip() for s in extra[i + 1].split(",") if s.strip()}
        if tok == "--samples" and i + 1 < len(extra):
            samples = int(extra[i + 1])
    return skip_render, only, samples


def main() -> None:
    skip_render, only, samples = parse_args()
    reset_scene()
    init_materials()

    # 8 Produkt-Sammlungen bauen (alle am Ursprung 0,0,0, Z=0, vorn -Y)
    build_spind_ba26()
    build_spind_reihe()
    build_werkbank()
    build_werkzeugschrank()
    build_werkstattwagen()
    build_materialschrank()
    build_umweltschrank()
    build_schliessfach()

    # Depsgraph einmal aktualisieren vor Instanz-Platzierung in `fabrik`
    bpy.context.view_layer.update()

    # Kundenbetrieb `fabrik` bauen (nutzt verknüpfte Instanzen der Produkte!)
    build_fabrik()

    # Hilfsobjekte (Kamera, Lichter) ausschließlich in `_hilfe`
    hilfe = setup_hilfe()

    # Alle geladenen Bilder (SCHÄFER-Logos) fest in die .blend packen
    bpy.ops.file.pack_all()

    # Vorschau rendern
    if not skip_render:
        rendered = render_previews(hilfe, only=only, samples_studio=samples, samples_fabrik=max(samples, 64))
        print(f"[betrieb.py] {len(rendered)} Vorschaubilder gerendert:")
        for p in rendered:
            print(f"  - {p}")

    # Welt-Einstellungen neutralisieren & alle Sammlungen/Dächer sauber aktivieren
    clear_world_for_save()
    set_roofs_visible(True)
    set_collection_visibility(set(ALLE_SAMMLUNGEN) | {"_hilfe"})

    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))
    print(f"[betrieb.py] Gespeichert: {BLEND_PATH}")


if __name__ == "__main__":
    main()
