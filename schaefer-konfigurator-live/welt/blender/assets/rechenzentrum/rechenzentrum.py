"""
Inhalt: Prozeduraler Blender-4.5-Generator für die SCHÄFER-Produktwelt-Bausteine
im Bezirk Rechenzentrum und Edge (IS1-Serverrack, IS1-Netzwerkrack, Colocation-Rack,
IP54-Rack, Micro Data Center, Rechenzentrum-Gebäude mit abnehmbarem Dach und
Kaltgang-Einhausungen, Container-Rechenzentrum).

Aufruf (headless):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        --python welt/blender/assets/rechenzentrum/rechenzentrum.py

Ausgabe im selben Ordner:
    - rechenzentrum.blend (alle Bildtexturen gepackt)
    - vorschau/*.png (Cycles-Vorschaubilder, 1600 x 1000)
"""

from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


# ---------------------------------------------------------------------------
# Pfade und Konstanten
# ---------------------------------------------------------------------------

SCRIPT_DIR = Path(__file__).resolve().parent
APP_ROOT = SCRIPT_DIR.parents[3]  # .../schaefer-konfigurator-live
IMG_DIR = APP_ROOT / "public" / "assets" / "img"
BLEND_OUT = SCRIPT_DIR / "rechenzentrum.blend"
PREVIEW_DIR = SCRIPT_DIR / "vorschau"

LOGO_HELL = IMG_DIR / "schaefer-it-systems-logo.png"
LOGO_DUNKEL = IMG_DIR / "schaefer-it-systems-logo-dunkel.png"
ZEICHEN_PNG = IMG_DIR / "schaefer-zeichen-180.png"
LOGO_ASPECT = 983.0 / 195.0  # 5.0410

COLLECTION_NAMES = [
    "rack_is1_server",
    "rack_is1_netzwerk",
    "rack_colocation",
    "rack_ip54",
    "micro_dc",
    "rz_gebaeude",
    "container_rz",
]


def srgb_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


# ---------------------------------------------------------------------------
# Szenen- und Sammlungs-Helfer
# ---------------------------------------------------------------------------

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def make_collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def load_image_cached(path: Path) -> bpy.types.Image:
    if not path.exists():
        raise FileNotFoundError(f"Bilddatei nicht gefunden: {path}")
    for img in bpy.data.images:
        if img.filepath and Path(bpy.path.abspath(img.filepath)).resolve() == path.resolve():
            return img
    img = bpy.data.images.load(str(path), check_existing=True)
    img.name = path.name
    img.colorspace_settings.name = "sRGB"
    return img


# ---------------------------------------------------------------------------
# Materialien (physikalisch plausibel, Principled BSDF)
# ---------------------------------------------------------------------------

class MaterialLibrary:
    def __init__(self) -> None:
        self.mats: dict[str, bpy.types.Material] = {}
        self._build_all()

    def get(self, name: str) -> bpy.types.Material:
        return self.mats[name]

    def _new(self, name: str) -> tuple[bpy.types.Material, bpy.types.NodeTree, bpy.types.ShaderNodeBsdfPrincipled]:
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (450, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (100, 0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        self.mats[name] = mat
        return mat, nt, bsdf

    def _add_micro_bump(
        self,
        nt: bpy.types.NodeTree,
        bsdf: bpy.types.ShaderNodeBsdfPrincipled,
        scale: float = 400.0,
        strength: float = 0.02,
        detail: float = 4.0,
    ) -> None:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = detail
        noise.inputs["Roughness"].default_value = 0.55
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = strength
        bump.inputs["Distance"].default_value = 0.002
        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    def _build_all(self) -> None:
        # 1. RAL 9005 Tiefschwarz Pulverlack (echtes tiefes Schwarz mit klaren Glanzkanten!)
        _, nt, bsdf = self._new("ral_9005")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#121417")
        bsdf.inputs["Metallic"].default_value = 0.42
        bsdf.inputs["Roughness"].default_value = 0.30
        bsdf.inputs["Coat Weight"].default_value = 0.24
        bsdf.inputs["Coat Roughness"].default_value = 0.18
        self._add_micro_bump(nt, bsdf, scale=450.0, strength=0.015)

        # 2. EPDM-Dichtung & Griffe
        _, nt, bsdf = self._new("gummi_schwarz")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#0E1012")
        bsdf.inputs["Metallic"].default_value = 0.02
        bsdf.inputs["Roughness"].default_value = 0.65
        self._add_micro_bump(nt, bsdf, scale=300.0, strength=0.025)

        _, nt, bsdf = self._new("kunststoff_griff")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#141619")
        bsdf.inputs["Metallic"].default_value = 0.10
        bsdf.inputs["Roughness"].default_value = 0.34
        bsdf.inputs["Coat Weight"].default_value = 0.16

        # 3. RAL 7035 Lichtgrau Pulverlack (Netzwerk, IP54, Micro-DC, Rückkühler)
        _, nt, bsdf = self._new("ral_7035")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#CDD1D5")
        bsdf.inputs["Metallic"].default_value = 0.18
        bsdf.inputs["Roughness"].default_value = 0.36
        bsdf.inputs["Coat Weight"].default_value = 0.14
        bsdf.inputs["Coat Roughness"].default_value = 0.24
        self._add_micro_bump(nt, bsdf, scale=380.0, strength=0.012)

        # 4. Reinweiß RAL 9003 (Container-RZ, Innenwände, CDUs)
        _, nt, bsdf = self._new("weiss_ral9003")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#E4E8EC")
        bsdf.inputs["Metallic"].default_value = 0.12
        bsdf.inputs["Roughness"].default_value = 0.35
        bsdf.inputs["Coat Weight"].default_value = 0.12
        self._add_micro_bump(nt, bsdf, scale=280.0, strength=0.01)

        # 5. SCHÄFER-Blau #009FE3 (sRGB exakt)
        _, nt, bsdf = self._new("schaefer_blau")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#009FE3")
        bsdf.inputs["Metallic"].default_value = 0.20
        bsdf.inputs["Roughness"].default_value = 0.28
        bsdf.inputs["Coat Weight"].default_value = 0.28
        bsdf.inputs["Coat Roughness"].default_value = 0.14

        # 6. SCHÄFER-Blau Lichtfuge / Akzent-Emission
        _, nt, bsdf = self._new("schaefer_blau_licht")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#009FE3")
        bsdf.inputs["Roughness"].default_value = 0.18
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba("#00A8F0")
        bsdf.inputs["Emission Strength"].default_value = 5.5

        # 7. Anthrazit RAL 7016 Fassadenkassetten (edel, metallisch dunkelgrau – gut lesbar im Schatten)
        _, nt, bsdf = self._new("fassade_anthrazit")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#3D454E")
        bsdf.inputs["Metallic"].default_value = 0.58
        bsdf.inputs["Roughness"].default_value = 0.36
        bsdf.inputs["Coat Weight"].default_value = 0.14
        self._add_micro_bump(nt, bsdf, scale=95.0, strength=0.015)

        # 8. Dunkelgraues Metall (Lamellen, Attika, Rahmen)
        _, nt, bsdf = self._new("metall_dunkel")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#293038")
        bsdf.inputs["Metallic"].default_value = 0.80
        bsdf.inputs["Roughness"].default_value = 0.32

        # 9. Verzinkter Stahl / 19"-Profile / graue Kabeltrassen
        _, nt, bsdf = self._new("stahl_verzinkt")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#A8B0B9")
        bsdf.inputs["Metallic"].default_value = 0.90
        bsdf.inputs["Roughness"].default_value = 0.30
        self._add_micro_bump(nt, bsdf, scale=220.0, strength=0.015)

        # 10. Edelstahl / Chrom
        _, nt, bsdf = self._new("edelstahl")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#D4DAE0")
        bsdf.inputs["Metallic"].default_value = 0.96
        bsdf.inputs["Roughness"].default_value = 0.18

        # 11. Aluminium-Wärmetauscher-Lamellen (Rückkühler)
        _, nt, bsdf = self._new("alu_waermetauscher")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#7C848D")
        bsdf.inputs["Metallic"].default_value = 0.88
        bsdf.inputs["Roughness"].default_value = 0.38
        tc = nt.nodes.new("ShaderNodeTexCoord")
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = "BANDS"
        wave.bands_direction = "Z"
        wave.inputs["Scale"].default_value = 48.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.55
        bump.inputs["Distance"].default_value = 0.008
        nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
        nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        # 12. Serverfront / Technik gebürstet
        _, nt, bsdf = self._new("server_front")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#22262C")
        bsdf.inputs["Metallic"].default_value = 0.78
        bsdf.inputs["Roughness"].default_value = 0.34

        _, nt, bsdf = self._new("server_akzent_silber")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#8E97A1")
        bsdf.inputs["Metallic"].default_value = 0.88
        bsdf.inputs["Roughness"].default_value = 0.26

        # 13. LEDs (dezent selbstleuchtend, unter Tageslicht sauber lesbar)
        for name, hex_c, strength in [
            ("led_gruen", "#18F064", 6.5),
            ("led_blau", "#00B8FF", 7.0),
            ("led_amber", "#FF9A18", 5.0),
            ("led_rot", "#F03228", 5.5),
            ("led_weiss", "#EBF5FF", 7.5),
        ]:
            _, _, bsdf = self._new(name)
            bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_c)
            bsdf.inputs["Roughness"].default_value = 0.15
            bsdf.inputs["Emission Color"].default_value = hex_to_rgba(hex_c)
            bsdf.inputs["Emission Strength"].default_value = strength

        # 14. Leitwarte-Monitor-Dashboard (dunkles UI mit leuchtenden blauen/cyan/grünen Kacheln)
        self._build_noc_screen_mat()

        # 15. Sicherheitsglas (architektonisch, Schattenstrahlen frei für saubere Innenansicht)
        self._build_glass_mat("glas_klar", tint="#E4F1F6", roughness=0.04, tint_strength=0.11)
        self._build_glass_mat("glas_fassade", tint="#5A86A6", roughness=0.05, tint_strength=0.38)
        self._build_glass_mat("glas_kaltgang", tint="#CFE9F8", roughness=0.08, tint_strength=0.14)

        # 16. Wabenlochung RAL 9005 (echtes prozedurales Sechseck-Lochbild mit Alpha + Normal/Bump)
        self._build_honeycomb_mat("wabenlochung_ral9005", "#14161A", pitch_per_m=105.0)

        # 17. Architektur-Beton (Betonsockel Micro-DC, Container-Auflager, RZ-Fundament)
        self._build_concrete_mat("beton_sockel", "#8A8F95", scale=9.0, bump_str=0.14)

        # 18. Dachmembran + Wartungsweg
        self._build_concrete_mat("dach_membran", "#9DA4AC", scale=12.0, bump_str=0.07)
        self._build_concrete_mat("dach_weg", "#4E555E", scale=24.0, bump_str=0.09)

        # 19. Weißer Doppelboden mit klarem 600x600 mm Plattenraster
        self._build_raised_floor_mat("doppelboden_weiss", "#DDE2E8", "#8A95A2", tile_size=0.60, mortar=0.018)
        self._build_raised_floor_mat("doppelboden_kaltgang", "#B8CBE0", "#68829C", tile_size=0.60, mortar=0.022)
        self._build_raised_floor_mat("boden_flur", "#CFD6DD", "#96A1AC", tile_size=0.80, mortar=0.015)
        self._build_concrete_mat("boden_nshv", "#767E87", scale=18.0, bump_str=0.05)
        self._build_concrete_mat("boden_leitwarte", "#525A64", scale=35.0, bump_str=0.03)

        # 20. Innenwände, NSHV-Schränke, Trassen, Rohre, Kabel
        _, _, bsdf = self._new("innenwand_weiss")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#DDE1E6")
        bsdf.inputs["Roughness"].default_value = 0.65

        _, _, bsdf = self._new("schrank_nshv")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#B2B9C2")
        bsdf.inputs["Metallic"].default_value = 0.28
        bsdf.inputs["Roughness"].default_value = 0.36

        _, _, bsdf = self._new("trasse_gelb")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#F0B000")
        bsdf.inputs["Metallic"].default_value = 0.14
        bsdf.inputs["Roughness"].default_value = 0.34

        _, _, bsdf = self._new("rohr_blau")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#007CC8")
        bsdf.inputs["Metallic"].default_value = 0.42
        bsdf.inputs["Roughness"].default_value = 0.26
        bsdf.inputs["Coat Weight"].default_value = 0.18

        _, _, bsdf = self._new("rohr_rot")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#D02E20")
        bsdf.inputs["Metallic"].default_value = 0.42
        bsdf.inputs["Roughness"].default_value = 0.26
        bsdf.inputs["Coat Weight"].default_value = 0.18

        _, _, bsdf = self._new("kabel_blau")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#0074C4")
        bsdf.inputs["Roughness"].default_value = 0.42

        _, _, bsdf = self._new("kabel_gelb")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#F2BE00")
        bsdf.inputs["Roughness"].default_value = 0.40

        _, _, bsdf = self._new("kabel_grau")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#7E8690")
        bsdf.inputs["Roughness"].default_value = 0.46

        _, _, bsdf = self._new("kabel_schwarz")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#1A1D21")
        bsdf.inputs["Roughness"].default_value = 0.50

        _, _, bsdf = self._new("warn_gelb")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#E0A000")
        bsdf.inputs["Roughness"].default_value = 0.44

        _, _, bsdf = self._new("schild_basis_hell")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#E2E7EC")
        bsdf.inputs["Metallic"].default_value = 0.50
        bsdf.inputs["Roughness"].default_value = 0.26

        # 21. Logo-Materialien (relativ aus Repo geladen, gepackt)
        self._build_logo_mat("logo_it_hell", LOGO_HELL, bg_hex="#E2E7EC", bg_metallic=0.25, bg_rough=0.28)
        self._build_logo_mat("logo_it_weiss", LOGO_HELL, bg_hex="#E4E8EC", bg_metallic=0.10, bg_rough=0.34)
        self._build_logo_mat("logo_it_ral7035", LOGO_HELL, bg_hex="#CDD1D5", bg_metallic=0.18, bg_rough=0.36)
        self._build_logo_mat("logo_it_dunkel", LOGO_DUNKEL, bg_hex="#1E2329", bg_metallic=0.65, bg_rough=0.30, emit=0.55)
        self._build_logo_mat("zeichen_dunkel", ZEICHEN_PNG, bg_hex="#1E2329", bg_metallic=0.65, bg_rough=0.30, emit=0.45)

    def _build_glass_mat(self, name: str, tint: str, roughness: float, tint_strength: float) -> None:
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()

        out = nt.nodes.new("ShaderNodeOutputMaterial")
        lp = nt.nodes.new("ShaderNodeLightPath")

        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        transp.inputs["Color"].default_value = hex_to_rgba(tint)

        glossy = nt.nodes.new("ShaderNodeBsdfGlossy")
        glossy.inputs["Color"].default_value = hex_to_rgba(tint)
        glossy.inputs["Roughness"].default_value = roughness

        fresnel = nt.nodes.new("ShaderNodeLayerWeight")
        fresnel.inputs["Blend"].default_value = max(0.06, tint_strength)

        mix_vis = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(fresnel.outputs["Fresnel"], mix_vis.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mix_vis.inputs[1])
        nt.links.new(glossy.outputs["BSDF"], mix_vis.inputs[2])

        mix_shadow = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Shadow Ray"], mix_shadow.inputs["Fac"])
        nt.links.new(mix_vis.outputs["Shader"], mix_shadow.inputs[1])
        nt.links.new(transp.outputs["BSDF"], mix_shadow.inputs[2])
        nt.links.new(mix_shadow.outputs["Shader"], out.inputs["Surface"])

        self.mats[name] = mat

    def _build_honeycomb_mat(self, name: str, base_hex: str, pitch_per_m: float = 105.0) -> None:
        """Exaktes prozedurales Sechseck-Wabenlochbild mit Alpha-Transparenz und Kanten-Bump."""
        _, nt, bsdf = self._new(name)
        bsdf.inputs["Base Color"].default_value = hex_to_rgba(base_hex)
        bsdf.inputs["Metallic"].default_value = 0.68
        bsdf.inputs["Roughness"].default_value = 0.30
        bsdf.inputs["Coat Weight"].default_value = 0.22

        tc = nt.nodes.new("ShaderNodeTexCoord")
        scale_v = nt.nodes.new("ShaderNodeVectorMath")
        scale_v.operation = "SCALE"
        scale_v.inputs["Scale"].default_value = pitch_per_m
        nt.links.new(tc.outputs["UV"], scale_v.inputs[0])

        sqrt3 = math.sqrt(3.0)
        half_sqrt3 = sqrt3 * 0.5

        mod1 = nt.nodes.new("ShaderNodeVectorMath")
        mod1.operation = "MODULO"
        mod1.inputs[1].default_value = (1.0, sqrt3, 1.0)
        nt.links.new(scale_v.outputs["Vector"], mod1.inputs[0])

        p1 = nt.nodes.new("ShaderNodeVectorMath")
        p1.operation = "SUBTRACT"
        p1.inputs[1].default_value = (0.5, half_sqrt3, 0.0)
        nt.links.new(mod1.outputs["Vector"], p1.inputs[0])

        add_h = nt.nodes.new("ShaderNodeVectorMath")
        add_h.operation = "ADD"
        add_h.inputs[1].default_value = (0.5, half_sqrt3, 0.0)
        nt.links.new(scale_v.outputs["Vector"], add_h.inputs[0])

        mod2 = nt.nodes.new("ShaderNodeVectorMath")
        mod2.operation = "MODULO"
        mod2.inputs[1].default_value = (1.0, sqrt3, 1.0)
        nt.links.new(add_h.outputs["Vector"], mod2.inputs[0])

        p2 = nt.nodes.new("ShaderNodeVectorMath")
        p2.operation = "SUBTRACT"
        p2.inputs[1].default_value = (0.5, half_sqrt3, 0.0)
        nt.links.new(mod2.outputs["Vector"], p2.inputs[0])

        sep1 = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(p1.outputs["Vector"], sep1.inputs["Vector"])
        comb1 = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(sep1.outputs["X"], comb1.inputs["X"])
        nt.links.new(sep1.outputs["Y"], comb1.inputs["Y"])

        sep2 = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(p2.outputs["Vector"], sep2.inputs["Vector"])
        comb2 = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(sep2.outputs["X"], comb2.inputs["X"])
        nt.links.new(sep2.outputs["Y"], comb2.inputs["Y"])

        len1 = nt.nodes.new("ShaderNodeVectorMath")
        len1.operation = "DOT_PRODUCT"
        nt.links.new(comb1.outputs["Vector"], len1.inputs[0])
        nt.links.new(comb1.outputs["Vector"], len1.inputs[1])

        len2 = nt.nodes.new("ShaderNodeVectorMath")
        len2.operation = "DOT_PRODUCT"
        nt.links.new(comb2.outputs["Vector"], len2.inputs[0])
        nt.links.new(comb2.outputs["Vector"], len2.inputs[1])

        cmp_n = nt.nodes.new("ShaderNodeMath")
        cmp_n.operation = "LESS_THAN"
        nt.links.new(len1.outputs["Value"], cmp_n.inputs[0])
        nt.links.new(len2.outputs["Value"], cmp_n.inputs[1])

        mix_d = nt.nodes.new("ShaderNodeMix")
        mix_d.data_type = "VECTOR"
        nt.links.new(cmp_n.outputs["Value"], mix_d.inputs["Factor"])
        nt.links.new(comb2.outputs["Vector"], mix_d.inputs["A"])
        nt.links.new(comb1.outputs["Vector"], mix_d.inputs["B"])

        sepd = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(mix_d.outputs["Result"], sepd.inputs["Vector"])

        abs_x = nt.nodes.new("ShaderNodeMath")
        abs_x.operation = "ABSOLUTE"
        nt.links.new(sepd.outputs["X"], abs_x.inputs[0])

        abs_y = nt.nodes.new("ShaderNodeMath")
        abs_y.operation = "ABSOLUTE"
        nt.links.new(sepd.outputs["Y"], abs_y.inputs[0])

        mul_x = nt.nodes.new("ShaderNodeMath")
        mul_x.operation = "MULTIPLY"
        mul_x.inputs[1].default_value = 0.5
        nt.links.new(abs_x.outputs["Value"], mul_x.inputs[0])

        mul_y = nt.nodes.new("ShaderNodeMath")
        mul_y.operation = "MULTIPLY"
        mul_y.inputs[1].default_value = half_sqrt3
        nt.links.new(abs_y.outputs["Value"], mul_y.inputs[0])

        diag = nt.nodes.new("ShaderNodeMath")
        diag.operation = "ADD"
        nt.links.new(mul_x.outputs["Value"], diag.inputs[0])
        nt.links.new(mul_y.outputs["Value"], diag.inputs[1])

        hex_d = nt.nodes.new("ShaderNodeMath")
        hex_d.operation = "MAXIMUM"
        nt.links.new(abs_x.outputs["Value"], hex_d.inputs[0])
        nt.links.new(diag.outputs["Value"], hex_d.inputs[1])

        alpha_mr = nt.nodes.new("ShaderNodeMapRange")
        alpha_mr.clamp = True
        alpha_mr.inputs["From Min"].default_value = 0.402
        alpha_mr.inputs["From Max"].default_value = 0.418
        alpha_mr.inputs["To Min"].default_value = 0.0
        alpha_mr.inputs["To Max"].default_value = 1.0
        nt.links.new(hex_d.outputs["Value"], alpha_mr.inputs["Value"])
        nt.links.new(alpha_mr.outputs["Result"], bsdf.inputs["Alpha"])

        bump_mr = nt.nodes.new("ShaderNodeMapRange")
        bump_mr.clamp = True
        bump_mr.inputs["From Min"].default_value = 0.400
        bump_mr.inputs["From Max"].default_value = 0.455
        bump_mr.inputs["To Min"].default_value = 0.0
        bump_mr.inputs["To Max"].default_value = 1.0
        nt.links.new(hex_d.outputs["Value"], bump_mr.inputs["Value"])

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.38
        bump.inputs["Distance"].default_value = 0.0025
        nt.links.new(bump_mr.outputs["Result"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    def _build_concrete_mat(
        self,
        name: str,
        base_hex: str,
        scale: float = 8.0,
        bump_str: float = 0.12,
    ) -> None:
        _, nt, bsdf = self._new(name)
        base_col = hex_to_rgba(base_hex)
        dark_col = (base_col[0] * 0.76, base_col[1] * 0.77, base_col[2] * 0.79, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.80

        tc = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 8.0
        noise.inputs["Roughness"].default_value = 0.65
        nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

        mix_c = nt.nodes.new("ShaderNodeMix")
        mix_c.data_type = "RGBA"
        mix_c.inputs["A"].default_value = dark_col
        mix_c.inputs["B"].default_value = base_col
        nt.links.new(noise.outputs["Fac"], mix_c.inputs["Factor"])
        nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_str
        bump.inputs["Distance"].default_value = 0.010
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    def _build_raised_floor_mat(
        self,
        name: str,
        tile_hex: str,
        seam_hex: str,
        tile_size: float = 0.60,
        mortar: float = 0.018,
    ) -> None:
        """Doppelboden mit präzisem 600x600 mm Plattenraster und sichtbarer Fuge."""
        _, nt, bsdf = self._new(name)
        bsdf.inputs["Roughness"].default_value = 0.36
        bsdf.inputs["Coat Weight"].default_value = 0.14
        bsdf.inputs["Coat Roughness"].default_value = 0.25

        tc = nt.nodes.new("ShaderNodeTexCoord")
        brick = nt.nodes.new("ShaderNodeTexBrick")
        brick.offset = 0.0
        brick.inputs["Scale"].default_value = 1.0 / tile_size
        brick.inputs["Brick Width"].default_value = 1.0
        brick.inputs["Row Height"].default_value = 1.0
        brick.inputs["Mortar Size"].default_value = mortar
        brick.inputs["Mortar Smooth"].default_value = 0.12
        brick.inputs["Bias"].default_value = 0.0
        c1 = hex_to_rgba(tile_hex)
        brick.inputs["Color1"].default_value = c1
        brick.inputs["Color2"].default_value = (c1[0] * 0.93, c1[1] * 0.94, c1[2] * 0.95, 1.0)
        brick.inputs["Mortar"].default_value = hex_to_rgba(seam_hex)
        nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])

        nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.25
        bump.inputs["Distance"].default_value = 0.004
        nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    def _build_noc_screen_mat(self) -> None:
        """Kontrastreiches dunkles DC-Monitoring-Dashboard (blau/cyan/grün)."""
        _, nt, bsdf = self._new("monitor_telemetrie")
        bsdf.inputs["Base Color"].default_value = hex_to_rgba("#06101B")
        bsdf.inputs["Roughness"].default_value = 0.10

        tc = nt.nodes.new("ShaderNodeTexCoord")
        brick = nt.nodes.new("ShaderNodeTexBrick")
        brick.offset = 0.0
        brick.inputs["Scale"].default_value = 2.6
        brick.inputs["Brick Width"].default_value = 0.92
        brick.inputs["Row Height"].default_value = 0.56
        brick.inputs["Mortar Size"].default_value = 0.06
        brick.inputs["Color1"].default_value = hex_to_rgba("#092C4E")
        brick.inputs["Color2"].default_value = hex_to_rgba("#008AD8")
        brick.inputs["Mortar"].default_value = hex_to_rgba("#040B14")
        nt.links.new(tc.outputs["UV"], brick.inputs["Vector"])

        # Feine Telemetrie-Wellenlinien als Zusatzleuchten
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = "BANDS"
        wave.bands_direction = "Y"
        wave.inputs["Scale"].default_value = 12.0
        wave.inputs["Distortion"].default_value = 2.8
        nt.links.new(tc.outputs["UV"], wave.inputs["Vector"])

        mix_em = nt.nodes.new("ShaderNodeMix")
        mix_em.data_type = "RGBA"
        mix_em.inputs["B"].default_value = hex_to_rgba("#16E0A8")
        nt.links.new(brick.outputs["Color"], mix_em.inputs["A"])

        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.clamp = True
        mr.inputs["From Min"].default_value = 0.86
        mr.inputs["From Max"].default_value = 0.96
        mr.inputs["To Min"].default_value = 0.0
        mr.inputs["To Max"].default_value = 0.75
        nt.links.new(wave.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], mix_em.inputs["Factor"])

        nt.links.new(mix_em.outputs["Result"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 3.6

    def _build_logo_mat(
        self,
        name: str,
        img_path: Path,
        bg_hex: str,
        bg_metallic: float = 0.2,
        bg_rough: float = 0.32,
        emit: float = 0.0,
    ) -> None:
        _, nt, bsdf = self._new(name)
        img = load_image_cached(img_path)

        tc = nt.nodes.new("ShaderNodeTexCoord")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.extension = "CLIP"
        nt.links.new(tc.outputs["UV"], tex.inputs["Vector"])

        mix_c = nt.nodes.new("ShaderNodeMix")
        mix_c.data_type = "RGBA"
        mix_c.inputs["A"].default_value = hex_to_rgba(bg_hex)
        nt.links.new(tex.outputs["Alpha"], mix_c.inputs["Factor"])
        nt.links.new(tex.outputs["Color"], mix_c.inputs["B"])

        nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])
        bsdf.inputs["Metallic"].default_value = bg_metallic
        bsdf.inputs["Roughness"].default_value = bg_rough
        bsdf.inputs["Coat Weight"].default_value = 0.16

        if emit > 0.0:
            mix_e = nt.nodes.new("ShaderNodeMix")
            mix_e.data_type = "RGBA"
            mix_e.inputs["A"].default_value = (0.0, 0.0, 0.0, 1.0)
            nt.links.new(tex.outputs["Alpha"], mix_e.inputs["Factor"])
            nt.links.new(tex.outputs["Color"], mix_e.inputs["B"])
            nt.links.new(mix_e.outputs["Result"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = emit


# ---------------------------------------------------------------------------
# BMesh-Geometrie-Baukasten (O(1) Nachbarschaft, exakte Fasen, kein Z-Fighting)
# ---------------------------------------------------------------------------

class MeshBuilder:
    def __init__(self, mat_lib: MaterialLibrary) -> None:
        self.mat_lib = mat_lib
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.mat_index_map: dict[str, int] = {}
        self.mat_list: list[bpy.types.Material] = []

    def mat_idx(self, mat_name: str) -> int:
        if mat_name not in self.mat_index_map:
            idx = len(self.mat_list)
            self.mat_index_map[mat_name] = idx
            self.mat_list.append(self.mat_lib.get(mat_name))
        return self.mat_index_map[mat_name]

    def add_box(
        self,
        center: tuple[float, float, float],
        size: tuple[float, float, float],
        mat_name: str,
        bevel: float = 0.0,
        bevel_segments: int = 1,
        rot_euler: tuple[float, float, float] | None = None,
        smooth: bool = False,
    ) -> list[bmesh.types.BMFace]:
        sx, sy, sz = size
        if sx <= 1e-6 or sy <= 1e-6 or sz <= 1e-6:
            return []
        mi = self.mat_idx(mat_name)
        mat_s = Matrix.Diagonal((sx, sy, sz, 1.0))
        ret = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat_s)
        verts = ret["verts"]
        vset = set(verts)
        edges = list({e for v in verts for e in v.link_edges if e.verts[0] in vset and e.verts[1] in vset})
        faces = list({f for v in verts for f in v.link_faces if all(u in vset for u in f.verts)})

        if bevel > 0.0:
            max_b = min(sx, sy, sz) * 0.35
            b_amt = min(bevel, max_b)
            if b_amt > 1e-5:
                bev = bmesh.ops.bevel(
                    self.bm,
                    geom=edges,
                    offset=b_amt,
                    offset_type="OFFSET",
                    segments=bevel_segments,
                    profile=0.5,
                    affect="EDGES",
                    clamp_overlap=True,
                )
                valid_verts = {v for v in (set(bev["verts"]) | vset) if v.is_valid}
                faces = list({f for v in valid_verts for f in v.link_faces if f.is_valid})
                verts = list(valid_verts)

        if rot_euler is not None:
            rmat = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
            bmesh.ops.transform(self.bm, matrix=rmat, verts=verts)

        tmat = Matrix.Translation(center)
        bmesh.ops.transform(self.bm, matrix=tmat, verts=verts)

        for f in faces:
            f.material_index = mi
            f.smooth = smooth
        return faces

    def add_box_bounds(
        self,
        x0: float,
        x1: float,
        y0: float,
        y1: float,
        z0: float,
        z1: float,
        mat_name: str,
        bevel: float = 0.0,
        bevel_segments: int = 1,
    ) -> list[bmesh.types.BMFace]:
        return self.add_box(
            center=((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5),
            size=(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)),
            mat_name=mat_name,
            bevel=bevel,
            bevel_segments=bevel_segments,
        )

    def add_cylinder(
        self,
        center: tuple[float, float, float],
        radius: float,
        depth: float,
        mat_name: str,
        segments: int = 16,
        axis: str = "Z",
        rot_euler: tuple[float, float, float] | None = None,
        smooth: bool = True,
    ) -> None:
        mi = self.mat_idx(mat_name)
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=radius,
            radius2=radius,
            depth=depth,
        )
        verts = ret["verts"]
        vset = set(verts)
        faces = list({f for v in verts for f in v.link_faces if all(u in vset for u in f.verts)})

        if axis == "X":
            bmesh.ops.transform(self.bm, matrix=Euler((0.0, math.pi * 0.5, 0.0)).to_matrix().to_4x4(), verts=verts)
        elif axis == "Y":
            bmesh.ops.transform(self.bm, matrix=Euler((math.pi * 0.5, 0.0, 0.0)).to_matrix().to_4x4(), verts=verts)
        if rot_euler is not None:
            bmesh.ops.transform(self.bm, matrix=Euler(rot_euler, "XYZ").to_matrix().to_4x4(), verts=verts)
        bmesh.ops.transform(self.bm, matrix=Matrix.Translation(center), verts=verts)

        for f in faces:
            f.material_index = mi
            f.smooth = smooth and len(f.verts) == 4

    def add_uv_quad(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        p2: tuple[float, float, float],
        p3: tuple[float, float, float],
        mat_name: str,
        uv_scale: tuple[float, float] = (1.0, 1.0),
        double_sided: bool = False,
    ) -> None:
        mi = self.mat_idx(mat_name)
        u_max, v_max = uv_scale
        uvs = [(0.0, 0.0), (u_max, 0.0), (u_max, v_max), (0.0, v_max)]
        vs = [self.bm.verts.new(p) for p in (p0, p1, p2, p3)]
        f = self.bm.faces.new(vs)
        f.material_index = mi
        f.smooth = False
        for loop, uv in zip(f.loops, uvs):
            loop[self.uv_layer].uv = uv
        if double_sided:
            vs_b = [self.bm.verts.new(p) for p in (p3, p2, p1, p0)]
            fb = self.bm.faces.new(vs_b)
            fb.material_index = mi
            fb.smooth = False
            for loop, uv in zip(fb.loops, [(0.0, v_max), (u_max, v_max), (u_max, 0.0), (0.0, 0.0)]):
                loop[self.uv_layer].uv = uv

    def add_logo_plate(
        self,
        center: tuple[float, float, float],
        width: float,
        height: float,
        facing: str,
        mat_name: str,
        thickness: float = 0.002,
        backing_mat: str | None = None,
    ) -> None:
        cx, cy, cz = center
        hw, hh = width * 0.5, height * 0.5
        if backing_mat is not None:
            if facing in ("-Y", "+Y"):
                self.add_box((cx, cy, cz), (width + 0.014, thickness, height + 0.008), backing_mat, bevel=0.001)
            else:
                self.add_box((cx, cy, cz), (thickness, width + 0.014, height + 0.008), backing_mat, bevel=0.001)
        off = thickness * 0.5 + 0.0015
        if facing == "-Y":
            y = cy - off
            self.add_uv_quad((cx - hw, y, cz - hh), (cx + hw, y, cz - hh), (cx + hw, y, cz + hh), (cx - hw, y, cz + hh), mat_name)
        elif facing == "+Y":
            y = cy + off
            self.add_uv_quad((cx + hw, y, cz - hh), (cx - hw, y, cz - hh), (cx - hw, y, cz + hh), (cx + hw, y, cz + hh), mat_name)
        elif facing == "-X":
            x = cx - off
            self.add_uv_quad((x, cy + hw, cz - hh), (x, cy - hw, cz - hh), (x, cy - hw, cz + hh), (x, cy + hw, cz + hh), mat_name)
        elif facing == "+X":
            x = cx + off
            self.add_uv_quad((x, cy - hw, cz - hh), (x, cy + hw, cz - hh), (x, cy + hw, cz + hh), (x, cy - hw, cz + hh), mat_name)

    def add_pipe_segment(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        radius: float,
        mat_name: str,
        segments: int = 12,
    ) -> None:
        v0 = Vector(p0)
        v1 = Vector(p1)
        dv = v1 - v0
        length = dv.length
        if length < 1e-5:
            return
        mid = (v0 + v1) * 0.5
        q = Vector((0.0, 0.0, 1.0)).rotation_difference(dv.normalized())
        mi = self.mat_idx(mat_name)
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=radius,
            radius2=radius,
            depth=length,
        )
        verts = ret["verts"]
        vset = set(verts)
        faces = list({f for v in verts for f in v.link_faces if all(u in vset for u in f.verts)})
        bmesh.ops.transform(self.bm, matrix=Matrix.Translation(mid) @ q.to_matrix().to_4x4(), verts=verts)
        for f in faces:
            f.material_index = mi
            f.smooth = len(f.verts) == 4

    def add_polyline_pipe(
        self,
        points: list[tuple[float, float, float]],
        radius: float,
        mat_name: str,
        segments: int = 10,
        joints: bool = True,
    ) -> None:
        for a, b in zip(points[:-1], points[1:]):
            self.add_pipe_segment(a, b, radius, mat_name, segments=segments)
        if joints and len(points) > 2:
            mi = self.mat_idx(mat_name)
            for p in points[1:-1]:
                ret = bmesh.ops.create_uvsphere(
                    self.bm, u_segments=8, v_segments=6, radius=radius * 1.06, matrix=Matrix.Translation(p)
                )
                verts = ret["verts"]
                vset = set(verts)
                faces = list({f for v in verts for f in v.link_faces if all(u in vset for u in f.verts)})
                for f in faces:
                    f.material_index = mi
                    f.smooth = True

    def add_bezier_cable(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        p2: tuple[float, float, float],
        p3: tuple[float, float, float],
        radius: float,
        mat_name: str,
        steps: int = 8,
        segments: int = 7,
    ) -> None:
        """Weiche kubische Bézier-Kabelkurve ohne Knicke."""
        v0, v1, v2, v3 = Vector(p0), Vector(p1), Vector(p2), Vector(p3)
        pts: list[tuple[float, float, float]] = []
        for i in range(steps + 1):
            t = i / steps
            mt = 1.0 - t
            pt = (mt ** 3) * v0 + 3.0 * (mt ** 2) * t * v1 + 3.0 * mt * (t ** 2) * v2 + (t ** 3) * v3
            pts.append((pt.x, pt.y, pt.z))
        self.add_polyline_pipe(pts, radius=radius, mat_name=mat_name, segments=segments, joints=True)

    def finalize(self, name: str, col: bpy.types.Collection) -> bpy.types.Object:
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for mat in self.mat_list:
            mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        link_obj(obj, col)
        return obj


# ---------------------------------------------------------------------------
# Gemeinsame Rack-Baugruppen (überlappungsfrei, exakt nach SCHÄFER IS-1 Fotos)
# ---------------------------------------------------------------------------

def add_rack_feet_and_plinth(
    mb: MeshBuilder,
    width: float,
    depth: float,
    plinth_h: float,
    foot_h: float,
    body_mat: str,
    vented_front: bool = True,
) -> float:
    """4 Nivellierfüße + Sockel (Boden Z=0, ohne Überlappungen)."""
    hw = width * 0.5
    hd = depth * 0.5
    foot_inset_x = hw - 0.055
    foot_inset_y = hd - 0.055
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            fx, fy = sx * foot_inset_x, sy * foot_inset_y
            mb.add_cylinder((fx, fy, 0.004), 0.022, 0.008, "gummi_schwarz", segments=12)
            mb.add_cylinder((fx, fy, foot_h * 0.5 + 0.004), 0.008, foot_h, "edelstahl", segments=10)

    z0 = foot_h
    z1 = foot_h + plinth_h
    if plinth_h > 0.02:
        # Rückversetzter dunkler Sockelkern
        mb.add_box_bounds(-hw + 0.026, hw - 0.026, -hd + 0.026, hd - 0.026, z0 + 0.004, z1 - 0.002, "gummi_schwarz")
        # 4 Eckblöcke des Sockels
        c_w = 0.072
        for sx in (-1.0, 1.0):
            for sy in (-1.0, 1.0):
                x0 = sx * hw - (c_w if sx > 0 else 0.0)
                x1 = sx * hw + (0.0 if sx > 0 else c_w)
                y0 = sy * hd - (c_w if sy > 0 else 0.0)
                y1 = sy * hd + (0.0 if sy > 0 else c_w)
                mb.add_box_bounds(x0, x1, y0, y1, z0, z1, body_mat, bevel=0.002)
        # Seitenblenden (sauber zwischen Eckblöcken, kein Overlap!)
        mb.add_box_bounds(-hw, -hw + 0.016, -hd + c_w + 0.001, hd - c_w - 0.001, z0, z1, body_mat, bevel=0.0015)
        mb.add_box_bounds(hw - 0.016, hw, -hd + c_w + 0.001, hd - c_w - 0.001, z0, z1, body_mat, bevel=0.0015)
        mb.add_box_bounds(-hw + c_w + 0.001, hw - c_w - 0.001, hd - 0.016, hd, z0, z1, body_mat, bevel=0.0015)
        if vented_front:
            mb.add_box_bounds(-hw + c_w + 0.001, hw - c_w - 0.001, -hd, -hd + 0.016, z0, z0 + 0.016, body_mat, bevel=0.001)
            mb.add_box_bounds(-hw + c_w + 0.001, hw - c_w - 0.001, -hd, -hd + 0.016, z1 - 0.016, z1, body_mat, bevel=0.001)
            n_bars = 4
            inner_h = (z1 - 0.016) - (z0 + 0.016)
            for i in range(1, n_bars):
                bz = z0 + 0.016 + inner_h * (i / n_bars)
                mb.add_box_bounds(-hw + c_w + 0.001, hw - c_w - 0.001, -hd, -hd + 0.012, bz - 0.004, bz + 0.004, body_mat)
            for vx in (-0.18, 0.0, 0.18):
                mb.add_box_bounds(vx - 0.007, vx + 0.007, -hd + 0.013, -hd + 0.020, z0 + 0.016, z1 - 0.016, body_mat)
        else:
            mb.add_box_bounds(-hw + c_w + 0.001, hw - c_w - 0.001, -hd, -hd + 0.016, z0, z1, body_mat, bevel=0.0015)
    return z1


def add_rack_frame_and_sides(
    mb: MeshBuilder,
    width: float,
    depth: float,
    z_base: float,
    z_top: float,
    body_mat: str,
    split_sides: bool = True,
    roof_cable_entry: bool = True,
    ip54_glands: bool = False,
) -> tuple[float, float]:
    """Grundgerüst strikt hinter den Türen (y = -hd+0.027..+hd-0.027) → 0 Z-Fighting!"""
    hw = width * 0.5
    hd = depth * 0.5
    roof_h = 0.026
    z_roof_bot = z_top - roof_h
    z_body0 = z_base + 0.004
    door_clearance = 0.027
    frame_t = 0.032

    # 4 innere Eckprofile (strikt hinter Front- und Rücktür!)
    y_f0 = -hd + door_clearance
    y_f1 = hd - door_clearance
    for sx in (-1.0, 1.0):
        x0 = -hw + 0.016 if sx < 0 else hw - 0.016 - frame_t
        x1 = x0 + frame_t
        mb.add_box_bounds(x0, x1, y_f0, y_f0 + frame_t, z_body0 + 0.002, z_roof_bot - 0.002, body_mat, bevel=0.0015)
        mb.add_box_bounds(x0, x1, y_f1 - frame_t, y_f1, z_body0 + 0.002, z_roof_bot - 0.002, body_mat, bevel=0.0015)

    # Boden- und Oberrahmen sauber zwischen den Eckprofilen
    for rz0, rz1 in ((z_body0 + 0.002, z_body0 + 0.026), (z_roof_bot - 0.026, z_roof_bot - 0.002)):
        mb.add_box_bounds(-hw + 0.049, hw - 0.049, y_f0, y_f0 + 0.028, rz0, rz1, body_mat)
        mb.add_box_bounds(-hw + 0.049, hw - 0.049, y_f1 - 0.028, y_f1, rz0, rz1, body_mat)
        mb.add_box_bounds(-hw + 0.018, -hw + 0.046, y_f0 + frame_t + 0.001, y_f1 - frame_t - 0.001, rz0, rz1, body_mat)
        mb.add_box_bounds(hw - 0.046, hw - 0.018, y_f0 + frame_t + 0.001, y_f1 - frame_t - 0.001, rz0, rz1, body_mat)

    # Bodenblech innen
    mb.add_box_bounds(-hw + 0.049, hw - 0.049, y_f0 + 0.030, y_f1 - 0.030, z_body0 + 0.002, z_body0 + 0.018, body_mat)

    # Seitenwände außen (strikt in X = -hw..-hw+0.015 und hw-0.015..hw, Y = -hd+0.026..+hd-0.026)
    side_t = 0.015
    for sx in (-1.0, 1.0):
        x0 = -hw if sx < 0 else hw - side_t
        x1 = -hw + side_t if sx < 0 else hw
        if split_sides and depth >= 1.0:
            mb.add_box_bounds(x0, x1, y_f0, -0.002, z_body0 + 0.003, z_roof_bot - 0.003, body_mat, bevel=0.002)
            mb.add_box_bounds(x0, x1, 0.002, y_f1, z_body0 + 0.003, z_roof_bot - 0.003, body_mat, bevel=0.002)
        else:
            mb.add_box_bounds(x0, x1, y_f0, y_f1, z_body0 + 0.003, z_roof_bot - 0.003, body_mat, bevel=0.002)

    # 4 verzinkte 19"-Montageprofile innen
    rail_x = 0.241
    rail_y_front = -hd + 0.115
    rail_y_rear = hd - 0.145
    for sx in (-1.0, 1.0):
        for ry in (rail_y_front, rail_y_rear):
            mb.add_box((sx * rail_x, ry, (z_body0 + z_roof_bot) * 0.5), (0.022, 0.034, z_roof_bot - z_body0 - 0.06), "stahl_verzinkt", bevel=0.001)
    for sx in (-1.0, 1.0):
        for fz in (z_body0 + 0.22, (z_body0 + z_roof_bot) * 0.5, z_roof_bot - 0.22):
            mb.add_box((sx * (hw - 0.058), 0.0, fz), (0.018, depth - 0.18, 0.026), "stahl_verzinkt")

    # Dachblech (volle Breite & Tiefe über den Türen, saubere Kantenfase!)
    mb.add_box_bounds(-hw, hw, -hd, hd, z_roof_bot + 0.002, z_top, body_mat, bevel=0.0035)
    if roof_cable_entry:
        mb.add_box((0.0, hd - 0.17, z_top + 0.003), (width * 0.56, 0.11, 0.006), "metall_dunkel", bevel=0.001)
        mb.add_box((0.0, hd - 0.17, z_top + 0.007), (width * 0.48, 0.030, 0.003), "gummi_schwarz")
        mb.add_box((0.0, -0.05, z_top + 0.0025), (0.42, 0.42, 0.005), body_mat, bevel=0.0015)
        for sx in (-1.0, 1.0):
            mb.add_box((sx * (hw - 0.10), 0.12, z_top + 0.0025), (0.072, 0.28, 0.005), "metall_dunkel", bevel=0.001)

    if ip54_glands:
        mb.add_box((0.0, hd - 0.18, z_top + 0.005), (0.38, 0.14, 0.010), "stahl_verzinkt", bevel=0.002)
        for gx in (-0.12, -0.06, 0.0, 0.06, 0.12):
            mb.add_cylinder((gx, hd - 0.18, z_top + 0.020), 0.016, 0.020, "gummi_schwarz", segments=12)
            mb.add_cylinder((gx, hd - 0.18, z_top + 0.033), 0.012, 0.010, "metall_dunkel", segments=12)

    return z_body0 + 0.030, z_roof_bot - 0.030


def add_swinghandle(
    mb: MeshBuilder,
    x: float,
    y: float,
    z: float,
    facing: str = "-Y",
    scale: float = 1.0,
) -> None:
    sign = -1.0 if facing == "-Y" else 1.0
    h = 0.175 * scale
    w = 0.036 * scale
    d = 0.018 * scale
    mb.add_box((x, y + sign * (d * 0.36), z), (w, d * 0.70, h), "kunststoff_griff", bevel=0.005 * scale, bevel_segments=2)
    mb.add_box((x, y + sign * (d * 0.90), z - 0.006 * scale), (w * 0.66, d * 0.56, h * 0.70), "kunststoff_griff", bevel=0.004 * scale, bevel_segments=2)
    mb.add_cylinder((x, y + sign * (d * 1.22), z - h * 0.24), 0.007 * scale, 0.005, "edelstahl", segments=12, axis="Y")
    mb.add_box((x, y + sign * (d * 1.21), z + h * 0.12), (0.008 * scale, 0.002, h * 0.28), "edelstahl")


def add_hinges(
    mb: MeshBuilder,
    x: float,
    y: float,
    z_positions: list[float],
    facing: str = "-Y",
) -> None:
    sign = -1.0 if facing == "-Y" else 1.0
    for hz in z_positions:
        mb.add_box((x, y + sign * 0.006, hz), (0.018, 0.022, 0.048), "kunststoff_griff", bevel=0.002)


def add_framed_door(
    mb: MeshBuilder,
    x0: float,
    x1: float,
    z0: float,
    z1: float,
    y_outer: float,
    facing: str,
    frame_mat: str,
    infill_mat: str,
    border_lr: float = 0.068,
    border_tb: float = 0.060,
    door_t: float = 0.022,
    infill_uv_metric: bool = True,
) -> None:
    """Überlappungsfreie Rahmentür (4 sauber gestoßene Rahmenteile + Füllfläche)."""
    sign = -1.0 if facing == "-Y" else 1.0
    y_in = y_outer - sign * door_t
    ya, yb = min(y_outer, y_in), max(y_outer, y_in)

    # Linker & rechter Holm volle Höhe; oberer & unterer Querriegel strikt dazwischen (0 Overlap!)
    mb.add_box_bounds(x0, x0 + border_lr, ya, yb, z0, z1, frame_mat, bevel=0.0025)
    mb.add_box_bounds(x1 - border_lr, x1, ya, yb, z0, z1, frame_mat, bevel=0.0025)
    mb.add_box_bounds(x0 + border_lr + 0.0005, x1 - border_lr - 0.0005, ya, yb, z0, z0 + border_tb, frame_mat, bevel=0.002)
    mb.add_box_bounds(x0 + border_lr + 0.0005, x1 - border_lr - 0.0005, ya, yb, z1 - border_tb, z1, frame_mat, bevel=0.002)

    ix0 = x0 + border_lr - 0.001
    ix1 = x1 - border_lr + 0.001
    iz0 = z0 + border_tb - 0.001
    iz1 = z1 - border_tb + 0.001
    y_mid = y_outer - sign * (door_t * 0.45)
    uv_scale = (ix1 - ix0, iz1 - iz0) if infill_uv_metric else (1.0, 1.0)
    if facing == "-Y":
        mb.add_uv_quad((ix0, y_mid, iz0), (ix1, y_mid, iz0), (ix1, y_mid, iz1), (ix0, y_mid, iz1), infill_mat, uv_scale=uv_scale)
    else:
        mb.add_uv_quad((ix1, y_mid, iz0), (ix0, y_mid, iz0), (ix0, y_mid, iz1), (ix1, y_mid, iz1), infill_mat, uv_scale=uv_scale)


def add_server_stack(
    mb: MeshBuilder,
    z_min: float,
    z_max: float,
    y_front: float,
    y_back: float,
    rng: random.Random,
    rack_w_inner: float = 0.465,
) -> None:
    u_h = 0.04445
    z = z_min + 0.015
    if z + 3 * u_h < z_max:
        h = 3 * u_h - 0.004
        mb.add_box((0.0, (y_front + y_back) * 0.5, z + h * 0.5), (rack_w_inner, y_back - y_front, h), "server_front", bevel=0.002)
        mb.add_box((-0.14, y_front - 0.003, z + h * 0.5), (0.075, 0.004, 0.028), "led_blau")
        mb.add_box((0.08, y_front - 0.002, z + h * 0.5), (0.18, 0.004, h * 0.65), "gummi_schwarz")
        z += 3 * u_h + 0.008

    slot_idx = 0
    while z + u_h < z_max - 0.02:
        rem = z_max - 0.02 - z
        units = 2 if (rem > 2 * u_h and slot_idx % 3 != 0) else 1
        h = units * u_h - 0.0045
        depth_srv = (y_back - y_front) * (0.88 if units == 2 else 0.80)
        yc = y_front + depth_srv * 0.5
        mb.add_box((0.0, yc, z + h * 0.5), (rack_w_inner, depth_srv, h), "server_front", bevel=0.0015)

        n_bays = 8 if units == 1 else 6
        bay_w = (rack_w_inner - 0.08) / n_bays
        for bi in range(n_bays):
            bx = -rack_w_inner * 0.5 + 0.04 + (bi + 0.5) * bay_w
            mb.add_box((bx, y_front - 0.0025, z + h * 0.5), (bay_w - 0.007, 0.004, h * 0.72), "metall_dunkel")
            mb.add_box((bx - bay_w * 0.32, y_front - 0.005, z + h * 0.5), (0.006, 0.003, h * 0.50), "server_akzent_silber")

        for sx in (-1.0, 1.0):
            mb.add_box((sx * (rack_w_inner * 0.5 + 0.008), y_front + 0.006, z + h * 0.5), (0.015, 0.014, h * 0.88), "server_akzent_silber")

        mb.add_box((rack_w_inner * 0.5 - 0.016, y_front - 0.0055, z + h * 0.62), (0.009, 0.004, 0.007), "led_gruen")
        if slot_idx % 2 == 0:
            mb.add_box((rack_w_inner * 0.5 - 0.029, y_front - 0.0055, z + h * 0.62), (0.009, 0.004, 0.007), "led_blau")
        if rng.random() < 0.45:
            lx = -rack_w_inner * 0.5 + 0.06 + rng.randint(0, n_bays - 1) * bay_w
            led_m = "led_gruen" if rng.random() < 0.75 else "led_blau"
            mb.add_box((lx, y_front - 0.0055, z + h * 0.30), (0.007, 0.004, 0.005), led_m)
        if rng.random() < 0.14:
            mb.add_box((-rack_w_inner * 0.5 + 0.022, y_front - 0.0055, z + h * 0.62), (0.007, 0.004, 0.006), "led_amber")

        z += units * u_h + (0.012 if slot_idx % 5 == 4 else 0.002)
        slot_idx += 1


# ---------------------------------------------------------------------------
# 1. rack_is1_server – 42 HE Serverrack 800 x 1200 x 2000 mm, RAL 9005
# ---------------------------------------------------------------------------

def build_rack_is1_server(mat_lib: MaterialLibrary) -> bpy.types.Collection:
    col = make_collection("rack_is1_server")
    mb = MeshBuilder(mat_lib)
    rng = random.Random(101)

    w, d, h = 0.80, 1.20, 2.00
    hw, hd = w * 0.5, d * 0.5

    z_sockel = add_rack_feet_and_plinth(mb, w, d, plinth_h=0.092, foot_h=0.020, body_mat="ral_9005", vented_front=True)
    z_in0, z_in1 = add_rack_frame_and_sides(mb, w, d, z_sockel, h, "ral_9005", split_sides=True, roof_cable_entry=True)

    door_z0 = z_sockel + 0.008
    door_z1 = h - 0.030

    # Perforierte Fronttür (Wabenlochung, einflügelig, nach -Y)
    add_framed_door(
        mb,
        x0=-hw + 0.003,
        x1=hw - 0.003,
        z0=door_z0,
        z1=door_z1,
        y_outer=-hd,
        facing="-Y",
        frame_mat="ral_9005",
        infill_mat="wabenlochung_ral9005",
        border_lr=0.064,
        border_tb=0.068,
        door_t=0.022,
    )
    add_swinghandle(mb, -hw + 0.034, -hd, (door_z0 + door_z1) * 0.5, facing="-Y")
    add_hinges(mb, hw - 0.004, -hd, [door_z0 + 0.14, (door_z0 + door_z1) * 0.5, door_z1 - 0.14], facing="-Y")

    # Kleines SCHÄFER-Logo-Schild oben auf der Tür (schaefer-it-systems-logo.png)
    logo_h = 0.032
    logo_w = logo_h * LOGO_ASPECT
    mb.add_logo_plate(
        center=(0.0, -hd - 0.002, door_z1 - 0.034),
        width=logo_w,
        height=logo_h,
        facing="-Y",
        mat_name="logo_it_hell",
        thickness=0.003,
        backing_mat="schild_basis_hell",
    )

    # Geteilte perforierte Rücktüren (+Y)
    add_framed_door(
        mb,
        x0=-hw + 0.003,
        x1=-0.003,
        z0=door_z0,
        z1=door_z1,
        y_outer=hd,
        facing="+Y",
        frame_mat="ral_9005",
        infill_mat="wabenlochung_ral9005",
        border_lr=0.044,
        border_tb=0.060,
        door_t=0.022,
    )
    add_framed_door(
        mb,
        x0=0.003,
        x1=hw - 0.003,
        z0=door_z0,
        z1=door_z1,
        y_outer=hd,
        facing="+Y",
        frame_mat="ral_9005",
        infill_mat="wabenlochung_ral9005",
        border_lr=0.044,
        border_tb=0.060,
        door_t=0.022,
    )
    add_swinghandle(mb, 0.024, hd, (door_z0 + door_z1) * 0.5, facing="+Y", scale=0.90)
    add_hinges(mb, -hw + 0.004, hd, [door_z0 + 0.14, (door_z0 + door_z1) * 0.5, door_z1 - 0.14], facing="+Y")
    add_hinges(mb, hw - 0.004, hd, [door_z0 + 0.14, (door_z0 + door_z1) * 0.5, door_z1 - 0.14], facing="+Y")

    # Server-Innenleben mit dezenten grünen/blauen LEDs
    add_server_stack(mb, z_in0, z_in1, y_front=-hd + 0.125, y_back=hd - 0.16, rng=rng)
    mb.add_box((0.30, hd - 0.11, (z_in0 + z_in1) * 0.5), (0.046, 0.052, z_in1 - z_in0 - 0.08), "metall_dunkel", bevel=0.002)

    mb.finalize("is1_server_rack", col)
    return col


# ---------------------------------------------------------------------------
# 2. rack_is1_netzwerk – Netzwerkrack 800 x 800 x 2000 mm, Glastür, Patchpanels
# ---------------------------------------------------------------------------

def build_rack_is1_netzwerk(mat_lib: MaterialLibrary) -> bpy.types.Collection:
    col = make_collection("rack_is1_netzwerk")
    mb = MeshBuilder(mat_lib)

    w, d, h = 0.80, 0.80, 2.00
    hw, hd = w * 0.5, d * 0.5

    z_sockel = add_rack_feet_and_plinth(mb, w, d, plinth_h=0.095, foot_h=0.020, body_mat="ral_7035", vented_front=True)
    z_in0, z_in1 = add_rack_frame_and_sides(mb, w, d, z_sockel, h, "ral_7035", split_sides=False, roof_cable_entry=True)

    door_z0 = z_sockel + 0.008
    door_z1 = h - 0.030

    # Glastür vorn (-Y) mit breitem RAL-7035-Rahmen (wie rack-netzwerk.webp)
    add_framed_door(
        mb,
        x0=-hw + 0.003,
        x1=hw - 0.003,
        z0=door_z0,
        z1=door_z1,
        y_outer=-hd,
        facing="-Y",
        frame_mat="ral_7035",
        infill_mat="glas_klar",
        border_lr=0.105,
        border_tb=0.072,
        door_t=0.022,
        infill_uv_metric=False,
    )
    add_swinghandle(mb, -hw + 0.052, -hd, (door_z0 + door_z1) * 0.5, facing="-Y")
    add_hinges(mb, hw - 0.004, -hd, [door_z0 + 0.14, (door_z0 + door_z1) * 0.5, door_z1 - 0.14], facing="-Y")

    # SCHÄFER-Logo oben auf dem Glastürrahmen
    logo_h = 0.030
    logo_w = logo_h * LOGO_ASPECT
    mb.add_logo_plate(
        center=(0.0, -hd - 0.001, door_z1 - 0.036),
        width=logo_w,
        height=logo_h,
        facing="-Y",
        mat_name="logo_it_ral7035",
        thickness=0.002,
    )

    # Geschlossene Rücktür (+Y)
    mb.add_box_bounds(-hw + 0.004, hw - 0.004, hd - 0.022, hd, door_z0, door_z1, "ral_7035", bevel=0.0025)
    add_swinghandle(mb, hw - 0.055, hd, (door_z0 + door_z1) * 0.5, facing="+Y", scale=0.9)

    # Vertikale Kabelmanagement-Kanäle + gebündelte Stränge links & rechts
    y_front = -hd + 0.125
    for sx in (-1.0, 1.0):
        mb.add_box((sx * 0.308, y_front + 0.045, (z_in0 + z_in1) * 0.5), (0.064, 0.095, z_in1 - z_in0 - 0.04), "metall_dunkel", bevel=0.002)
        for dx, km in ((-0.015, "kabel_blau"), (0.0, "kabel_grau"), (0.015, "kabel_gelb")):
            mb.add_cylinder(
                (sx * (0.295 + dx * 0.65), y_front + 0.022, (z_in0 + z_in1) * 0.5),
                0.013,
                z_in1 - z_in0 - 0.06,
                km,
                segments=10,
            )

    # Patchpanels, Rangierbügel mit weichen Bézier-Kabelbögen & Core-Switches
    u_h = 0.04445
    z = z_in0 + 0.07
    row = 0
    while z + 3 * u_h < z_in1 - 0.04:
        if row % 3 == 0:
            # 1U 24-Port Patchpanel
            mb.add_box((0.0, y_front + 0.06, z + u_h * 0.5), (0.480, 0.12, u_h - 0.004), "server_front", bevel=0.0015)
            # Beschriftungsstreifen weiß oberhalb der Ports
            mb.add_box((0.0, y_front - 0.0015, z + u_h * 0.80), (0.43, 0.003, 0.006), "weiss_ral9003")
            for grp in range(4):
                gx = -0.165 + grp * 0.110
                mb.add_box((gx, y_front - 0.002, z + u_h * 0.42), (0.090, 0.005, 0.016), "server_akzent_silber")
                cable_mat = "kabel_blau" if grp < 2 else ("kabel_gelb" if grp == 2 else "kabel_grau")
                side_x = -0.295 if grp < 2 else 0.295
                # Weich geschwungenes Patchkabel-Bündel direkt ins Rangierpaneel darunter und zur Seite
                mb.add_bezier_cable(
                    (gx, y_front - 0.004, z + u_h * 0.42),
                    (gx, y_front - 0.048, z + u_h * 0.30),
                    (gx * 0.45 + side_x * 0.55, y_front - 0.046, z - u_h * 0.35),
                    (side_x, y_front + 0.006, z - u_h * 0.42),
                    radius=0.0052,
                    mat_name=cable_mat,
                    steps=7,
                    segments=7,
                )
            z += u_h + 0.002
        elif row % 3 == 1:
            # 1U Rangierpaneel mit 5 Kabel-Führungsbügeln + gebündeltem Horizontal-Kabelstrang
            mb.add_box((0.0, y_front + 0.028, z + u_h * 0.5), (0.480, 0.056, u_h - 0.004), "gummi_schwarz", bevel=0.001)
            for fx in (-0.20, -0.10, 0.0, 0.10, 0.20):
                mb.add_box((fx, y_front - 0.022, z + u_h * 0.5), (0.012, 0.042, 0.032), "metall_dunkel", bevel=0.002)
            mb.add_cylinder((0.0, y_front - 0.022, z + u_h * 0.58), 0.0095, 0.58, "kabel_blau", segments=8, axis="X")
            mb.add_cylinder((0.0, y_front - 0.020, z + u_h * 0.34), 0.0075, 0.56, "kabel_gelb", segments=8, axis="X")
            z += u_h + 0.002
        else:
            # 1U/2U Enterprise Switch mit Port-LEDs & Glasfaser-Uplinks
            sh = (2 if row % 6 == 2 else 1) * u_h - 0.004
            mb.add_box((0.0, y_front + 0.20, z + sh * 0.5), (0.478, 0.40, sh), "metall_dunkel", bevel=0.002)
            for grp in range(4):
                gx = -0.165 + grp * 0.105
                mb.add_box((gx, y_front - 0.003, z + sh * 0.44), (0.085, 0.006, 0.019), "gummi_schwarz")
                mb.add_box((gx, y_front - 0.005, z + sh * 0.72), (0.072, 0.004, 0.005), "led_gruen")
            mb.add_box((0.195, y_front - 0.003, z + sh * 0.5), (0.055, 0.008, 0.022), "server_akzent_silber")
            mb.add_box((0.215, y_front - 0.0055, z + sh * 0.72), (0.010, 0.004, 0.007), "led_blau")
            z += sh + 0.014
        row += 1

    mb.finalize("is1_netzwerk_rack", col)
    return col


# ---------------------------------------------------------------------------
# 3. rack_colocation – 3-geteiltes Colocation-Rack 800 x 1200 x 2200 mm
# ---------------------------------------------------------------------------

def build_rack_colocation(mat_lib: MaterialLibrary) -> bpy.types.Collection:
    col = make_collection("rack_colocation")
    mb = MeshBuilder(mat_lib)
    rng = random.Random(303)

    w, d, h = 0.80, 1.20, 2.20
    hw, hd = w * 0.5, d * 0.5

    z_sockel = add_rack_feet_and_plinth(mb, w, d, plinth_h=0.042, foot_h=0.024, body_mat="ral_9005", vented_front=False)
    add_rack_frame_and_sides(mb, w, d, z_sockel, h, "ral_9005", split_sides=True, roof_cable_entry=True)

    # Kopfblende oben über der obersten Abteiltür (vgl. rack-colocation.webp)
    header_h = 0.120
    z_doors_top = h - 0.028 - header_h
    mb.add_box_bounds(-hw + 0.003, hw - 0.003, -hd, -hd + 0.022, z_doors_top + 0.005, h - 0.030, "ral_9005", bevel=0.0025)
    mb.add_box_bounds(-hw + 0.003, hw - 0.003, hd - 0.022, hd, z_doors_top + 0.005, h - 0.030, "ral_9005", bevel=0.0025)

    logo_h = 0.038
    logo_w = logo_h * LOGO_ASPECT
    mb.add_logo_plate(
        center=(0.0, -hd - 0.002, (z_doors_top + h - 0.028) * 0.5),
        width=logo_w,
        height=logo_h,
        facing="-Y",
        mat_name="logo_it_hell",
        thickness=0.003,
        backing_mat="schild_basis_hell",
    )

    # 3 getrennte Kundenabteile mit eigenen Türen, Griffen, Scharnieren & Trennböden
    z_doors_bot = z_sockel + 0.008
    gap = 0.010
    comp_h = (z_doors_top - z_doors_bot - 2 * gap) / 3.0

    for ci in range(3):
        cz0 = z_doors_bot + ci * (comp_h + gap)
        cz1 = cz0 + comp_h
        add_framed_door(
            mb,
            x0=-hw + 0.003,
            x1=hw - 0.003,
            z0=cz0,
            z1=cz1,
            y_outer=-hd,
            facing="-Y",
            frame_mat="ral_9005",
            infill_mat="wabenlochung_ral9005",
            border_lr=0.072,
            border_tb=0.056,
            door_t=0.022,
        )
        add_swinghandle(mb, -hw + 0.036, -hd, (cz0 + cz1) * 0.5, facing="-Y", scale=0.92)
        add_hinges(mb, hw - 0.004, -hd, [cz0 + 0.095, cz1 - 0.095], facing="-Y")

        add_framed_door(
            mb,
            x0=-hw + 0.003,
            x1=hw - 0.003,
            z0=cz0,
            z1=cz1,
            y_outer=hd,
            facing="+Y",
            frame_mat="ral_9005",
            infill_mat="wabenlochung_ral9005",
            border_lr=0.072,
            border_tb=0.056,
            door_t=0.022,
        )
        add_swinghandle(mb, hw - 0.036, hd, (cz0 + cz1) * 0.5, facing="+Y", scale=0.90)
        add_hinges(mb, -hw + 0.004, hd, [cz0 + 0.095, cz1 - 0.095], facing="+Y")

        if ci < 2:
            mb.add_box_bounds(-hw + 0.048, hw - 0.048, -hd + 0.040, hd - 0.040, cz1 - 0.005, cz1 + gap + 0.005, "ral_9005", bevel=0.001)

        add_server_stack(mb, cz0 + 0.035, cz1 - 0.035, y_front=-hd + 0.125, y_back=hd - 0.16, rng=rng)

    mb.finalize("colocation_rack", col)
    return col


# ---------------------------------------------------------------------------
# 4. rack_ip54 – IP54-Industrierack RAL 7035, geschlossene Tür mit Dichtung
# ---------------------------------------------------------------------------

def build_rack_ip54(mat_lib: MaterialLibrary) -> bpy.types.Collection:
    col = make_collection("rack_ip54")
    mb = MeshBuilder(mat_lib)

    w, d, h = 0.80, 0.80, 2.00
    hw, hd = w * 0.5, d * 0.5

    z_sockel = add_rack_feet_and_plinth(mb, w, d, plinth_h=0.098, foot_h=0.022, body_mat="ral_7035", vented_front=False)
    add_rack_frame_and_sides(mb, w, d, z_sockel, h, "ral_7035", split_sides=False, roof_cable_entry=False, ip54_glands=True)

    door_z0 = z_sockel + 0.008
    door_z1 = h - 0.030

    # Umlaufende schwarze EPDM-Dichtung strikt zwischen Korpus (y=-hd+0.027) und Tür (y=-hd..-hd+0.019)
    # → sauber sichtbar als umlaufender schwarzer Dichtungsrahmen ohne Z-Fighting!
    for y_seal0, y_seal1 in ((-hd + 0.020, -hd + 0.0265), (hd - 0.0265, hd - 0.020)):
        mb.add_box_bounds(-hw + 0.004, hw - 0.004, y_seal0, y_seal1, door_z0, door_z1, "gummi_schwarz")

    # Geschlossene, abgedichtete Front- und Rücktür (leicht kleiner als Dichtungsrahmen, damit Dichtung rundum sichtbar bleibt!)
    mb.add_box_bounds(-hw + 0.014, hw - 0.014, -hd, -hd + 0.019, door_z0 + 0.010, door_z1 - 0.010, "ral_7035", bevel=0.004)
    mb.add_box_bounds(-hw + 0.014, hw - 0.014, hd - 0.019, hd, door_z0 + 0.010, door_z1 - 0.010, "ral_7035", bevel=0.004)

    # Schwerer IP54-Kompressionsgriff + 3 Industrie-Scharniere
    add_swinghandle(mb, -hw + 0.056, -hd, (door_z0 + door_z1) * 0.5, facing="-Y", scale=1.08)
    add_hinges(mb, hw - 0.008, -hd, [door_z0 + 0.14, (door_z0 + door_z1) * 0.5, door_z1 - 0.14], facing="-Y")
    add_swinghandle(mb, hw - 0.056, hd, (door_z0 + door_z1) * 0.5, facing="+Y", scale=1.0)

    # Blauer SCHÄFER-Akzentstreifen + Logo oben auf der Tür
    mb.add_box((0.0, -hd - 0.0015, door_z1 - 0.135), (w - 0.06, 0.003, 0.014), "schaefer_blau")
    logo_h = 0.044
    logo_w = logo_h * LOGO_ASPECT
    mb.add_logo_plate(
        center=(0.0, -hd - 0.001, door_z1 - 0.078),
        width=logo_w,
        height=logo_h,
        facing="-Y",
        mat_name="logo_it_ral7035",
        thickness=0.002,
    )

    # Industrielles IP54-Status- & Typenschild + Meldeleuchten
    mb.add_box((hw - 0.125, -hd - 0.003, door_z1 - 0.21), (0.095, 0.006, 0.048), "metall_dunkel", bevel=0.0015)
    mb.add_cylinder((hw - 0.148, -hd - 0.007, door_z1 - 0.21), 0.008, 0.008, "led_gruen", segments=12, axis="Y")
    mb.add_cylinder((hw - 0.102, -hd - 0.007, door_z1 - 0.21), 0.008, 0.008, "led_blau", segments=12, axis="Y")

    # Sockel-Eckschrauben
    for sx in (-1.0, 1.0):
        mb.add_cylinder((sx * (hw - 0.045), -hd - 0.002, z_sockel - 0.050), 0.006, 0.004, "edelstahl", segments=8, axis="Y")

    mb.finalize("ip54_rack", col)
    return col


# ---------------------------------------------------------------------------
# 5. micro_dc – Outdoor Edge / Micro Data Center ca. 2.4 x 1.4 x 2.5 m
#    überlappungsfrei, echtes Schauglas + HMI, eigenes Objekt `tuer_front`
# ---------------------------------------------------------------------------

def build_micro_dc(mat_lib: MaterialLibrary) -> tuple[bpy.types.Collection, bpy.types.Object]:
    col = make_collection("micro_dc")
    mb = MeshBuilder(mat_lib)
    rng = random.Random(505)

    # Betonsockel (Z = 0.00 .. 0.22 m) + 4 Edelstahl-Befestigungswinkel auf dem Sockel
    z_plinth = 0.22
    mb.add_box_bounds(-1.24, 1.24, -0.74, 0.74, 0.0, z_plinth, "beton_sockel", bevel=0.018)
    for sx in (-1.12, 0.52, 1.12):
        for sy in (-0.675, 0.675):
            mb.add_box((sx, sy, z_plinth + 0.014), (0.09, 0.06, 0.024), "edelstahl", bevel=0.002)

    # Hauptgehäuse isoliert (links: 2 Racks nebeneinander, X = -1.18 .. +0.58)
    gx0, gx1 = -1.18, 0.58
    gy0, gy1 = -0.66, 0.66
    gz0, gz1 = z_plinth, 2.38
    wt = 0.080  # Isolierwandstärke

    # Alle Außenwände sauber stumpf gestoßen (0 Overlap → keine schwarzen Z-Fighting-Streifen!)
    # Linke & rechte Außenwand volle Tiefe (Y = gy0..gy1)
    mb.add_box_bounds(gx0, gx0 + wt, gy0, gy1, gz0, gz1, "ral_7035", bevel=0.006)
    mb.add_box_bounds(gx1 - wt, gx1, gy0, gy1, gz0, gz1, "ral_7035", bevel=0.006)
    # Bodenplatte, Deckenplatte & Rückwand strikt zwischen linker/rechter Wand!
    ix0, ix1 = gx0 + wt + 0.001, gx1 - wt - 0.001
    mb.add_box_bounds(ix0, ix1, gy0, gy1, gz0, gz0 + 0.065, "ral_7035", bevel=0.003)
    mb.add_box_bounds(ix0, ix1, gy1 - wt, gy1, gz0 + 0.066, gz1, "ral_7035", bevel=0.005)
    # Weiße Innenauskleidung
    mb.add_box_bounds(ix0, ix1, gy1 - wt - 0.012, gy1 - wt - 0.001, gz0 + 0.066, gz1 - 0.06, "innenwand_weiss")
    mb.add_box_bounds(ix0, ix0 + 0.012, gy0 + 0.07, gy1 - wt - 0.013, gz0 + 0.066, gz1 - 0.06, "innenwand_weiss")
    mb.add_box_bounds(ix1 - 0.012, ix1, gy0 + 0.07, gy1 - wt - 0.013, gz0 + 0.066, gz1 - 0.06, "innenwand_weiss")
    # Decken-LED innen
    mb.add_box(((gx0 + gx1) * 0.5, -0.44, gz1 - 0.07), (1.40, 0.055, 0.018), "led_weiss")

    # Front-Kopfblende oberhalb der Tür (strikt zwischen linker & rechter Außenwand!)
    door_z0 = gz0 + 0.066
    door_z1 = gz1 - 0.25
    mb.add_box_bounds(ix0, ix1, gy0, gy0 + wt, door_z1, gz1, "ral_7035", bevel=0.004)

    # Türöffnung links (`tuer_front`, 1.04 m breit), rechts Service-Wand mit ECHTEM Schauglas & HMI!
    tuer_x0 = ix0 + 0.005
    tuer_x1 = tuer_x0 + 1.04
    # Rechtes festes Service-/Schauglas-Segment (X = tuer_x1+0.008 .. ix1)
    rx0, rx1 = tuer_x1 + 0.008, ix1
    # Rahmen um echtes verglastes Sichtfenster (zeigt das zweite Rack innen!)
    win_x0, win_x1 = rx0 + 0.09, rx1 - 0.09
    win_z0, win_z1 = door_z0 + 0.96, door_z1 - 0.16
    mb.add_box_bounds(rx0, rx1, gy0, gy0 + 0.055, door_z0, win_z0, "ral_7035", bevel=0.003)
    mb.add_box_bounds(rx0, rx1, gy0, gy0 + 0.055, win_z1, door_z1 - 0.001, "ral_7035", bevel=0.003)
    mb.add_box_bounds(rx0, win_x0, gy0, gy0 + 0.055, win_z0 + 0.001, win_z1 - 0.001, "ral_7035", bevel=0.002)
    mb.add_box_bounds(win_x1, rx1, gy0, gy0 + 0.055, win_z0 + 0.001, win_z1 - 0.001, "ral_7035", bevel=0.002)
    # Dunkler Fenster-Gummirahmen + klares Sicherheitsglas!
    mb.add_box_bounds(win_x0 - 0.014, win_x1 + 0.014, gy0 - 0.005, gy0 + 0.008, win_z0 - 0.014, win_z0 + 0.004, "metall_dunkel")
    mb.add_box_bounds(win_x0 - 0.014, win_x1 + 0.014, gy0 - 0.005, gy0 + 0.008, win_z1 - 0.004, win_z1 + 0.014, "metall_dunkel")
    mb.add_box_bounds(win_x0 - 0.014, win_x0 + 0.004, gy0 - 0.005, gy0 + 0.008, win_z0, win_z1, "metall_dunkel")
    mb.add_box_bounds(win_x1 - 0.004, win_x1 + 0.014, gy0 - 0.005, gy0 + 0.008, win_z0, win_z1, "metall_dunkel")
    mb.add_uv_quad((win_x0, gy0 + 0.010, win_z0), (win_x1, gy0 + 0.010, win_z0), (win_x1, gy0 + 0.010, win_z1), (win_x0, gy0 + 0.010, win_z1), "glas_klar")

    # Kompaktes 10-Zoll HMI-Statuspanel + RFID-Kartenleser unter dem Fenster
    hmi_x = (rx0 + rx1) * 0.5
    mb.add_box((hmi_x, gy0 - 0.006, door_z0 + 0.72), (0.28, 0.016, 0.20), "metall_dunkel", bevel=0.003)
    mb.add_uv_quad(
        (hmi_x - 0.12, gy0 - 0.016, door_z0 + 0.64),
        (hmi_x + 0.12, gy0 - 0.016, door_z0 + 0.64),
        (hmi_x + 0.12, gy0 - 0.016, door_z0 + 0.80),
        (hmi_x - 0.12, gy0 - 0.016, door_z0 + 0.80),
        "monitor_telemetrie",
    )
    mb.add_box((hmi_x, gy0 - 0.008, door_z0 + 0.52), (0.14, 0.016, 0.085), "gummi_schwarz", bevel=0.003)
    mb.add_cylinder((hmi_x - 0.032, gy0 - 0.018, door_z0 + 0.53), 0.009, 0.006, "led_gruen", segments=10, axis="Y")
    mb.add_cylinder((hmi_x + 0.032, gy0 - 0.018, door_z0 + 0.53), 0.009, 0.006, "led_blau", segments=10, axis="Y")

    # EPDM-Wetterdichtung im Türfalz (hinter der Tür)
    mb.add_box_bounds(tuer_x0, tuer_x0 + 0.014, gy0 + 0.058, gy0 + 0.072, door_z0, door_z1, "gummi_schwarz")
    mb.add_box_bounds(tuer_x1 - 0.014, tuer_x1, gy0 + 0.058, gy0 + 0.072, door_z0, door_z1, "gummi_schwarz")
    mb.add_box_bounds(tuer_x0 + 0.015, tuer_x1 - 0.015, gy0 + 0.058, gy0 + 0.072, door_z0, door_z0 + 0.014, "gummi_schwarz")
    mb.add_box_bounds(tuer_x0 + 0.015, tuer_x1 - 0.015, gy0 + 0.058, gy0 + 0.072, door_z1 - 0.014, door_z1, "gummi_schwarz")

    # Regenschutz-Dachhaube mit dunklem Abschlussrand (Z = 2.38 .. 2.50 m)
    mb.add_box_bounds(gx0 - 0.04, 1.22, gy0 - 0.04, gy1 + 0.04, gz1 + 0.001, 2.455, "ral_7035", bevel=0.006)
    mb.add_box_bounds(gx0 - 0.045, 1.225, gy0 - 0.045, gy1 + 0.045, 2.456, 2.50, "metall_dunkel", bevel=0.005)

    # Seitlich angebautes Outdoor-Kühlgerät rechts (X = +0.585 .. +1.18, sauber ohne Wand-Overlap!)
    cx0, cx1 = 0.585, 1.18
    cy0, cy1 = -0.62, 0.62
    cz0, cz1 = z_plinth + 0.06, 2.378
    mb.add_box_bounds(cx0, cx1, cy0, cy1, cz0, cz1, "ral_7035", bevel=0.008)
    for sy in (-0.44, 0.44):
        mb.add_box((0.88, sy, z_plinth + 0.03), (0.50, 0.10, 0.058), "metall_dunkel", bevel=0.002)

    # 2 große Lüftergitter an der Außenseite (+X) mit sichtbaren Flügelrädern dahinter
    for fz in (0.88, 1.66):
        mb.add_cylinder((cx1 - 0.01, 0.0, fz), 0.27, 0.04, "gummi_schwarz", segments=24, axis="X")
        mb.add_cylinder((cx1 + 0.002, 0.0, fz), 0.06, 0.03, "schaefer_blau", segments=14, axis="X")
        for bi in range(5):
            ang = bi * (math.tau / 5.0)
            mb.add_box(
                (cx1 + 0.002, math.cos(ang) * 0.145, fz + math.sin(ang) * 0.145),
                (0.010, 0.072, 0.17),
                "server_akzent_silber",
                rot_euler=(ang + 0.45, 0.0, 0.0),
            )
        # Rahmen + Schutzlamellen vor dem Lüfter
        mb.add_box((cx1 + 0.014, -0.30, fz), (0.016, 0.03, 0.62), "metall_dunkel")
        mb.add_box((cx1 + 0.014, 0.30, fz), (0.016, 0.03, 0.62), "metall_dunkel")
        mb.add_box((cx1 + 0.014, 0.0, fz - 0.30), (0.016, 0.58, 0.03), "metall_dunkel")
        mb.add_box((cx1 + 0.014, 0.0, fz + 0.30), (0.016, 0.58, 0.03), "metall_dunkel")
        for li in range(-5, 6):
            mb.add_box((cx1 + 0.020, 0.0, fz + li * 0.052), (0.008, 0.56, 0.010), "stahl_verzinkt")

    # Frontseitiges Ansauglüftergitter am Kühlgerät (-Y)
    mb.add_box((0.88, cy0 - 0.006, 1.24), (0.44, 0.014, 1.26), "metall_dunkel", bevel=0.002)
    for li in range(-11, 12):
        mb.add_box((0.88, cy0 - 0.015, 1.24 + li * 0.050), (0.40, 0.012, 0.014), "ral_7035")

    # SCHÄFER-Blauer Akzentstreifen umlaufend oben (sauber ohne Overlap!)
    stripe_z0, stripe_z1 = gz1 - 0.080, gz1 - 0.016
    mb.add_box_bounds(gx0 - 0.004, cx1 + 0.004, gy0 - 0.006, gy0 - 0.001, stripe_z0, stripe_z1, "schaefer_blau")
    mb.add_box_bounds(gx0 - 0.006, gx0 - 0.001, gy0 - 0.004, gy1 + 0.004, stripe_z0, stripe_z1, "schaefer_blau")
    mb.add_box_bounds(cx1 + 0.001, cx1 + 0.006, cy0 - 0.004, cy1 + 0.004, stripe_z0, stripe_z1, "schaefer_blau")
    mb.add_box_bounds(gx0 - 0.004, cx1 + 0.004, gy1 + 0.001, gy1 + 0.006, stripe_z0, stripe_z1, "schaefer_blau")

    # SCHÄFER IT-Systems Logo auf Front-Kopfblende und linker Seitenwand
    logo_h = 0.125
    logo_w = logo_h * LOGO_ASPECT
    mb.add_logo_plate(
        center=((gx0 + gx1) * 0.5, gy0 - 0.003, (door_z1 + stripe_z0) * 0.5),
        width=logo_w,
        height=logo_h,
        facing="-Y",
        mat_name="logo_it_ral7035",
        thickness=0.002,
    )
    mb.add_logo_plate(
        center=(gx0 - 0.003, 0.0, 1.90),
        width=0.88,
        height=0.88 / LOGO_ASPECT,
        facing="-X",
        mat_name="logo_it_ral7035",
        thickness=0.002,
    )

    # Wetterfester Kabelkanal in den Boden (links unten aus Seitenwand senkrecht bis Z = 0)
    mb.add_box((-1.25, 0.22, 0.44), (0.14, 0.24, 0.18), "metall_dunkel", bevel=0.004)
    mb.add_box((-1.31, 0.22, 0.22), (0.12, 0.20, 0.42), "stahl_verzinkt", bevel=0.004)
    mb.add_box((-1.31, 0.22, 0.015), (0.18, 0.28, 0.030), "metall_dunkel", bevel=0.002)
    for ky in (0.04, -0.06):
        mb.add_polyline_pipe([(-1.18, ky, 0.45), (-1.29, ky, 0.45), (-1.29, ky, 0.01)], 0.024, "gummi_schwarz", segments=10)

    # INNENLEBEN: 2 echte 19"-Serverracks nebeneinander (Rack 1 hinter tuer_front, Rack 2 hinter Schauglas + teils sichtbar bei offener Tür!)
    rack_w = 0.72
    rack_d = 0.94
    rack_z0 = gz0 + 0.068
    rack_z1 = door_z1 - 0.035
    for rx in (-0.66, 0.10):
        mb.add_box((rx, 0.05, (rack_z0 + rack_z1) * 0.5), (rack_w, rack_d, rack_z1 - rack_z0), "ral_9005", bevel=0.003)
        y_srv = 0.05 - rack_d * 0.5 - 0.003
        n_srv = 24
        sh = (rack_z1 - rack_z0 - 0.12) / n_srv
        for si in range(n_srv):
            sz = rack_z0 + 0.06 + (si + 0.5) * sh
            mb.add_box((rx, y_srv - 0.005, sz), (rack_w - 0.10, 0.014, sh - 0.007), "server_front", bevel=0.001)
            mb.add_box((rx - 0.04, y_srv - 0.013, sz), (0.38, 0.004, sh * 0.55), "metall_dunkel")
            mb.add_box((rx + 0.25, y_srv - 0.014, sz + sh * 0.12), (0.015, 0.005, 0.010), "led_gruen")
            if si % 2 == 0:
                mb.add_box((rx + 0.22, y_srv - 0.014, sz + sh * 0.12), (0.015, 0.005, 0.010), "led_blau")
            if rng.random() < 0.35:
                lx = rx - 0.22 + rng.random() * 0.34
                mb.add_box((lx, y_srv - 0.014, sz - sh * 0.12), (0.010, 0.004, 0.006), "led_gruen" if rng.random() < 0.7 else "led_blau")
        mb.add_cylinder((rx - 0.31, y_srv + 0.015, (rack_z0 + rack_z1) * 0.5), 0.014, rack_z1 - rack_z0 - 0.10, "kabel_blau", segments=8)
        mb.add_cylinder((rx + 0.31, y_srv + 0.015, (rack_z0 + rack_z1) * 0.5), 0.012, rack_z1 - rack_z0 - 0.10, "kabel_gelb", segments=8)

    mb.finalize("micro_dc_gehaeuse", col)

    # EIGENES OBJEKT `tuer_front` MIT URSPRUNG EXAKT IM SCHARNIER!
    hinge_pos = Vector((tuer_x0, gy0 - 0.003, (door_z0 + door_z1) * 0.5))
    tw = tuer_x1 - tuer_x0
    th = door_z1 - door_z0 - 0.004
    td = 0.052

    mb_door = MeshBuilder(mat_lib)
    mb_door.add_box_bounds(0.0, tw, 0.0, td, -th * 0.5, th * 0.5, "ral_7035", bevel=0.005)
    mb_door.add_box_bounds(0.018, tw - 0.018, td + 0.0005, td + 0.006, -th * 0.5 + 0.018, th * 0.5 - 0.018, "gummi_schwarz")
    mb_door.add_box_bounds(0.048, tw - 0.048, td + 0.0065, td + 0.010, -th * 0.5 + 0.048, th * 0.5 - 0.048, "innenwand_weiss")
    mb_door.add_box((tw * 0.5, -0.002, -th * 0.5 + 0.09), (tw - 0.06, 0.004, 0.026), "schaefer_blau")
    add_swinghandle(mb_door, tw - 0.072, 0.0, 0.0, facing="-Y", scale=1.25)
    for hz in (-th * 0.38, 0.0, th * 0.38):
        mb_door.add_cylinder((0.0, -0.008, hz), 0.014, 0.075, "edelstahl", segments=12)
        mb_door.add_box((0.022, -0.006, hz), (0.045, 0.014, 0.048), "metall_dunkel", bevel=0.002)

    tuer_obj = mb_door.finalize("tuer_front", col)
    tuer_obj.location = hinge_pos
    tuer_obj.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
    return col, tuer_obj


# ---------------------------------------------------------------------------
# 6. rz_gebaeude – Rechenzentrum 60 x 32 m, Höhe 9 m, abnehmbares `dach`,
#    8 Rückkühler mit 32 `luefter_*`, 4 Kaltgänge mit 96 instanzierten Racks
# ---------------------------------------------------------------------------

def create_fan_wheel_mesh(mat_lib: MaterialLibrary, radius: float = 0.64) -> bpy.types.Mesh:
    """Geteiltes Axiallüfterrad-Mesh (Ursprung exakt in der Z-Drehachse)."""
    mb = MeshBuilder(mat_lib)
    mb.add_cylinder((0.0, 0.0, 0.0), radius * 0.24, 0.14, "metall_dunkel", segments=18)
    mb.add_cylinder((0.0, 0.0, 0.08), radius * 0.18, 0.04, "schaefer_blau", segments=16)
    for i in range(6):
        ang = i * (math.tau / 6.0)
        bx = math.cos(ang) * (radius * 0.56)
        by = math.sin(ang) * (radius * 0.56)
        mb.add_box(
            center=(bx, by, 0.01),
            size=(radius * 0.72, radius * 0.26, 0.020),
            mat_name="server_akzent_silber",
            bevel=0.004,
            rot_euler=(0.48, 0.0, ang),
        )
    bmesh.ops.recalc_face_normals(mb.bm, faces=mb.bm.faces)
    mesh = bpy.data.meshes.new("luefter_rad_mesh")
    mb.bm.to_mesh(mesh)
    mb.bm.free()
    for mat in mb.mat_list:
        mesh.materials.append(mat)
    return mesh


def build_rz_gebaeude(
    mat_lib: MaterialLibrary,
    col_rack_server: bpy.types.Collection,
    col_rack_net: bpy.types.Collection,
) -> tuple[bpy.types.Collection, bpy.types.Object]:
    col = make_collection("rz_gebaeude")

    L, W = 60.0, 32.0
    hl, hw = L * 0.5, W * 0.5  # 30.0, 16.0
    z_floor = 0.30
    z_cut = 5.60
    z_attika = 8.45
    wt = 0.42

    mb = MeshBuilder(mat_lib)

    # Beton-Fundamentplatte (Boden exakt Z = 0)
    mb.add_box_bounds(-hl - 0.35, hl + 0.35, -hw - 0.35, hw + 0.35, 0.0, z_floor, "beton_sockel", bevel=0.025)

    # Bodenbeläge je Raum (sauber aneinander gestoßen, 0 Overlap!)
    z_f1 = z_floor + 0.022
    mb.add_box_bounds(-hl + wt, 7.40, -10.40, hw - wt, z_floor + 0.001, z_f1, "doppelboden_weiss")
    mb.add_box_bounds(-hl + wt, 7.40, -hw + wt, -10.41, z_floor + 0.001, z_f1, "boden_flur")
    mb.add_box_bounds(7.41, hl - wt, -hw + wt, -4.21, z_floor + 0.001, z_f1, "boden_leitwarte")
    mb.add_box_bounds(7.41, hl - wt, -4.20, 4.39, z_floor + 0.001, z_f1, "doppelboden_weiss")
    mb.add_box_bounds(7.41, hl - wt, 4.40, hw - wt, z_floor + 0.001, z_f1, "boden_nshv")

    # Sicherheits-Bodenmarkierungen im NSHV/USV-Raum
    mb.add_box_bounds(8.4, 28.6, 5.15, 5.34, z_f1 + 0.001, z_f1 + 0.008, "warn_gelb")
    mb.add_box_bounds(8.4, 28.6, 14.55, 14.74, z_f1 + 0.001, z_f1 + 0.008, "warn_gelb")

    # Außenwände unten (Z = z_floor .. z_cut) – alle Ecken sauber stumpf gestoßen (0 Overlap!)
    # Westwand (-X) volle Tiefe (-hw..+hw)
    mb.add_box_bounds(-hl, -hl + wt, -hw, hw, z_floor + 0.001, z_cut, "fassade_anthrazit", bevel=0.015)
    # Rückwand (+Y) strikt zwischen West- und Ostwand (-hl+wt .. +hl-wt)
    mb.add_box_bounds(-hl + wt + 0.002, hl - wt - 0.002, hw - wt, hw, z_floor + 0.001, z_cut, "fassade_anthrazit", bevel=0.015)
    # Ostwand (+X) volle Tiefe im hinteren Teil, verglast an der Leitwarte vorn
    mb.add_box_bounds(hl - wt, hl, -4.20, hw, z_floor + 0.001, z_cut, "fassade_anthrazit", bevel=0.015)
    mb.add_box_bounds(hl - wt, hl, -hw, -14.60, z_floor + 0.001, z_cut, "fassade_anthrazit", bevel=0.015)
    mb.add_box_bounds(hl - wt, hl, -14.59, -4.21, z_floor + 0.001, z_floor + 0.85, "fassade_anthrazit", bevel=0.01)
    mb.add_box_bounds(hl - wt, hl, -14.59, -4.21, z_cut - 0.50, z_cut, "fassade_anthrazit", bevel=0.01)
    mb.add_uv_quad(
        (hl - 0.14, -14.58, z_floor + 0.85),
        (hl - 0.14, -4.22, z_floor + 0.85),
        (hl - 0.14, -4.22, z_cut - 0.50),
        (hl - 0.14, -14.58, z_cut - 0.50),
        "glas_fassade",
        double_sided=True,
    )
    for py in (-12.5, -10.4, -8.3, -6.2):
        mb.add_box((hl - 0.14, py, (z_floor + 0.85 + z_cut - 0.50) * 0.5), (0.14, 0.10, z_cut - z_floor - 1.35), "metall_dunkel")

    # Südwand (-Y, Haupteingang + Leitwarte) strikt zwischen West- und Ostwand!
    mb.add_box_bounds(-hl + wt + 0.002, -6.0, -hw, -hw + wt, z_floor + 0.001, z_cut, "fassade_anthrazit", bevel=0.015)
    mb.add_box_bounds(28.6, hl - wt - 0.002, -hw, -hw + wt, z_floor + 0.001, z_cut, "fassade_anthrazit", bevel=0.015)
    mb.add_box_bounds(4.2, 28.59, -hw, -hw + wt, z_floor + 0.001, z_floor + 0.85, "fassade_anthrazit", bevel=0.01)
    mb.add_box_bounds(-5.99, 28.59, -hw, -hw + wt, z_cut - 0.50, z_cut, "fassade_anthrazit", bevel=0.01)
    mb.add_uv_quad(
        (-5.98, -hw + 0.14, z_floor),
        (4.18, -hw + 0.14, z_floor),
        (4.18, -hw + 0.14, z_cut - 0.50),
        (-5.98, -hw + 0.14, z_cut - 0.50),
        "glas_fassade",
        double_sided=True,
    )
    mb.add_uv_quad(
        (4.22, -hw + 0.14, z_floor + 0.85),
        (28.58, -hw + 0.14, z_floor + 0.85),
        (28.58, -hw + 0.14, z_cut - 0.50),
        (4.22, -hw + 0.14, z_cut - 0.50),
        "glas_fassade",
        double_sided=True,
    )
    for px in range(-4, 28, 3):
        z_bot = z_floor if px < 4 else z_floor + 0.85
        mb.add_box((float(px), -hw + 0.14, (z_bot + z_cut - 0.50) * 0.5), (0.10, 0.16, z_cut - 0.50 - z_bot), "metall_dunkel")

    # Auskragendes modernes Eingangs-Vordach (-Y) mit leuchtender blauer Kante + Pollern
    mb.add_box((-0.9, -hw - 1.65, 4.35), (11.4, 3.28, 0.34), "metall_dunkel", bevel=0.015)
    mb.add_box((-0.9, -hw - 3.31, 4.35), (11.36, 0.04, 0.10), "schaefer_blau_licht")
    for px in (-5.8, 4.0):
        mb.add_box((px, -hw - 2.95, 2.20), (0.24, 0.24, 4.36), "metall_dunkel", bevel=0.01)
    for px in (-4.2, -2.5, -0.8, 0.9, 2.6):
        mb.add_cylinder((px, -hw - 2.2, 0.45), 0.09, 0.90, "edelstahl", segments=12)
        mb.add_cylinder((px, -hw - 2.2, 0.82), 0.094, 0.06, "schaefer_blau_licht", segments=12)

    # Vertikale Architektur-Lamellen (Südwand links + Westwand) & Kassettenfugen
    for lx in [x * 0.85 for x in range(-34, -8)]:
        mb.add_box((lx, -hw - 0.17, (z_floor + 0.35 + z_cut) * 0.5), (0.08, 0.30, z_cut - z_floor - 0.40), "metall_dunkel", bevel=0.008)
    for ly in [y * 0.95 for y in range(-15, 16)]:
        mb.add_box((-hl - 0.15, ly, (z_floor + 0.35 + z_cut) * 0.5), (0.26, 0.075, z_cut - z_floor - 0.40), "metall_dunkel", bevel=0.008)
    for fz in (1.65, 3.00, 4.35):
        mb.add_box((0.0, hw + 0.02, fz), (L - 0.3, 0.03, 0.045), "metall_dunkel")
        mb.add_box((hl + 0.02, 5.8, fz), (0.03, 19.6, 0.045), "metall_dunkel")
    # Rolltor & Lüftungsgitter hinten
    mb.add_box((hl + 0.04, 10.2, 2.25), (0.08, 4.2, 3.90), "ral_7035", bevel=0.01)
    for rz in range(1, 9):
        mb.add_box((hl + 0.085, 10.2, 0.30 + rz * 0.44), (0.02, 4.10, 0.025), "metall_dunkel")
    for lx in (13.0, 19.0, 25.0):
        mb.add_box((lx, hw + 0.05, 3.1), (4.0, 0.10, 2.2), "metall_dunkel", bevel=0.01)
        for li in range(-6, 7):
            mb.add_box((lx, hw + 0.11, 3.1 + li * 0.16), (3.85, 0.04, 0.045), "stahl_verzinkt")

    # Helle Innenverkleidung der Außenwände (sauber abgesetzt, inkl. Ostwand NSHV/Netzwerk!)
    mb.add_box_bounds(-hl + wt + 0.06, hl - wt - 0.06, hw - wt - 0.05, hw - wt - 0.01, z_f1 + 0.01, z_cut - 0.10, "innenwand_weiss")
    mb.add_box_bounds(-hl + wt + 0.01, -hl + wt + 0.05, -hw + wt + 0.06, hw - wt - 0.06, z_f1 + 0.01, z_cut - 0.10, "innenwand_weiss")
    mb.add_box_bounds(hl - wt - 0.05, hl - wt - 0.01, -4.15, hw - wt - 0.06, z_f1 + 0.01, z_cut - 0.10, "innenwand_weiss")
    mb.add_box_bounds(-hl + wt + 0.06, -6.05, -hw + wt + 0.01, -hw + wt + 0.05, z_f1 + 0.01, z_cut - 0.10, "innenwand_weiss")

    # ------------------------------------------------------------------
    # B) Innen-Trennwände (Z = 3.55 m, sauber abgesetzt)
    # ------------------------------------------------------------------
    z_part = 3.55
    mb.add_box_bounds(-29.50, 7.34, -10.52, -10.34, z_f1, z_f1 + 0.88, "innenwand_weiss", bevel=0.008)
    mb.add_box_bounds(-29.50, 7.34, -10.52, -10.34, z_part - 0.18, z_part, "metall_dunkel", bevel=0.008)
    mb.add_box_bounds(-29.50, 7.34, -10.56, -10.30, z_f1 + 0.89, z_f1 + 0.99, "schaefer_blau")
    mb.add_uv_quad((-29.2, -10.43, z_f1 + 1.00), (7.2, -10.43, z_f1 + 1.00), (7.2, -10.43, z_part - 0.18), (-29.2, -10.43, z_part - 0.18), "glas_klar", double_sided=True)
    for px in range(-26, 8, 4):
        mb.add_box((float(px), -10.43, (z_f1 + z_part) * 0.5), (0.08, 0.14, z_part - z_f1), "metall_dunkel")

    # Längswand X = 7.45 (mit Durchgängen)
    mb.add_box_bounds(7.35, 7.55, -10.32, -1.8, z_f1, z_part, "innenwand_weiss", bevel=0.008)
    mb.add_box_bounds(7.35, 7.55, 0.2, 8.2, z_f1, z_part, "innenwand_weiss", bevel=0.008)
    mb.add_box_bounds(7.35, 7.55, 10.4, hw - wt - 0.06, z_f1, z_part, "innenwand_weiss", bevel=0.008)
    mb.add_box_bounds(7.35, 7.55, -hw + wt + 0.06, -13.0, z_f1, z_part, "innenwand_weiss", bevel=0.008)
    mb.add_uv_quad((7.45, -13.0, z_f1 + 0.05), (7.45, -10.5, z_f1 + 0.05), (7.45, -10.5, z_part - 0.20), (7.45, -13.0, z_part - 0.20), "glas_klar", double_sided=True)

    # Wand Leitwarte <-> Netzwerkraum (Y = -4.20)
    mb.add_box_bounds(7.56, hl - wt - 0.05, -4.30, -4.10, z_f1, z_f1 + 1.05, "innenwand_weiss", bevel=0.008)
    mb.add_box_bounds(7.56, hl - wt - 0.05, -4.30, -4.10, z_part - 0.20, z_part, "metall_dunkel", bevel=0.008)
    mb.add_uv_quad((9.0, -4.20, z_f1 + 1.05), (27.5, -4.20, z_f1 + 1.05), (27.5, -4.20, z_part - 0.20), (9.0, -4.20, z_part - 0.20), "glas_klar", double_sided=True)

    # Wand Netzwerkraum <-> NSHV/USV (Y = +4.40)
    mb.add_box_bounds(7.56, 22.0, 4.30, 4.54, z_f1, z_part, "innenwand_weiss", bevel=0.008)
    mb.add_box_bounds(24.0, hl - wt - 0.05, 4.30, 4.54, z_f1, z_part, "innenwand_weiss", bevel=0.008)
    mb.add_box_bounds(22.02, 23.98, 4.36, 4.48, z_f1, z_f1 + 2.35, "ral_7035", bevel=0.005)

    # ------------------------------------------------------------------
    # C) 4 KALTGANG-EINHAUSUNGEN (96 instanzierte rack_is1_server + In-Row-Kühler + DLC + Trassen)
    # ------------------------------------------------------------------
    pod_centers_x = [-22.6, -15.2, -7.8, -0.4]
    cold_w = 1.90
    rack_d = 1.20
    cooler_w = 0.60

    slot_types = [
        "R", "R", "R", "C",
        "R", "R", "R", "C",
        "R", "R", "R", "C",
        "R", "R", "R",
    ]
    slot_widths = [0.806 if t == "R" else 0.62 for t in slot_types]
    total_row_len = sum(slot_widths)
    row_y0 = 1.8 - total_row_len * 0.5
    row_y1 = 1.8 + total_row_len * 0.5
    z_rack_top = z_f1 + 2.00

    rack_placements: list[tuple[str, tuple[float, float, float], float]] = []

    for pi, px in enumerate(pod_centers_x):
        is_dlc = (pi == 3)  # Reihe 4: Direct Liquid Cooling!
        x_west_center = px - (cold_w * 0.5 + rack_d * 0.5)
        x_east_center = px + (cold_w * 0.5 + rack_d * 0.5)

        # Perforierte Kaltgang-Bodenplatten im Gang (leicht bläulich-grau abgesetzt)
        mb.add_box_bounds(px - cold_w * 0.5 + 0.04, px + cold_w * 0.5 - 0.04, row_y0, row_y1, z_f1 + 0.001, z_f1 + 0.007, "doppelboden_kaltgang")

        cur_y = row_y0
        r_idx = 0
        for st, sw in zip(slot_types, slot_widths):
            cy = cur_y + sw * 0.5
            if st == "R":
                r_idx += 1
                rack_placements.append((f"rz_rack_p{pi+1}_w{r_idx:02d}", (x_west_center, cy, z_f1), math.pi * 0.5))
                rack_placements.append((f"rz_rack_p{pi+1}_e{r_idx:02d}", (x_east_center, cy, z_f1), -math.pi * 0.5))
                if is_dlc:
                    # Direct Liquid Cooling: sichtbare blaue (Vorlauf) & rote (Rücklauf) Stichleitungen von oben!
                    for side_s, rx_c in ((-1.0, x_west_center), (1.0, x_east_center)):
                        mb.add_pipe_segment((rx_c - side_s * 0.18, cy - 0.10, z_rack_top), (rx_c - side_s * 0.18, cy - 0.10, z_rack_top + 0.90), 0.036, "rohr_blau", segments=8)
                        mb.add_pipe_segment((rx_c + side_s * 0.18, cy + 0.10, z_rack_top), (rx_c + side_s * 0.18, cy + 0.10, z_rack_top + 1.10), 0.036, "rohr_rot", segments=8)
                        # Ventil-Flansche + Manifold-Anschlussbox auf dem Rackdach
                        mb.add_cylinder((rx_c - side_s * 0.18, cy - 0.10, z_rack_top + 0.38), 0.055, 0.06, "edelstahl", segments=8)
                        mb.add_cylinder((rx_c + side_s * 0.18, cy + 0.10, z_rack_top + 0.38), 0.055, 0.06, "edelstahl", segments=8)
                        mb.add_box((rx_c, cy, z_rack_top + 0.065), (0.58, 0.34, 0.11), "metall_dunkel", bevel=0.005)
            else:
                # In-Row-Kühlgerät (Seitenkühler) mit SCHÄFER-Blau-Kopfleiste & Wärmetauscher-Register
                for side_s, rx_c in ((-1.0, x_west_center), (1.0, x_east_center)):
                    mb.add_box((rx_c, cy, z_f1 + 1.00), (rack_d, cooler_w - 0.01, 2.00), "ral_7035", bevel=0.008)
                    mb.add_box((rx_c, cy, z_rack_top + 0.020), (rack_d - 0.08, cooler_w - 0.08, 0.035), "schaefer_blau")
                    # Dunkles Lamellengitter kaltgang- & warmgangseitig
                    mb.add_box((rx_c - side_s * (rack_d * 0.5 + 0.004), cy, z_f1 + 1.00), (0.012, cooler_w - 0.10, 1.72), "alu_waermetauscher")
                    mb.add_box((rx_c + side_s * (rack_d * 0.5 + 0.004), cy, z_f1 + 1.00), (0.012, cooler_w - 0.10, 1.72), "metall_dunkel")
                    mb.add_pipe_segment((rx_c, cy - 0.12, z_rack_top + 0.03), (rx_c, cy - 0.12, z_rack_top + 0.90), 0.038, "rohr_blau", segments=8)
                    mb.add_pipe_segment((rx_c, cy + 0.12, z_rack_top + 0.03), (rx_c, cy + 0.12, z_rack_top + 1.10), 0.038, "rohr_rot", segments=8)
            cur_y += sw

        # KALTGANG-EINHAUSUNG (Dachrahmen + Glasdach + blaue Akzentkante + Schiebetüren)
        z_ce0 = z_rack_top + 0.01
        z_ce1 = z_rack_top + 0.25
        cw_h = cold_w * 0.5
        for sx in (-1.0, 1.0):
            mb.add_box_bounds(px + sx * cw_h - 0.045, px + sx * cw_h + 0.045, row_y0 - 0.03, row_y1 + 0.03, z_ce0, z_ce1, "metall_dunkel", bevel=0.005)
            mb.add_box_bounds(px + sx * cw_h - 0.024, px + sx * cw_h + 0.024, row_y0 - 0.04, row_y1 + 0.04, z_ce1 + 0.002, z_ce1 + 0.052, "schaefer_blau_licht")
        n_ribs = 9
        for ri in range(n_ribs):
            ry = row_y0 + (row_y1 - row_y0) * (ri / (n_ribs - 1))
            mb.add_box((px, ry, z_ce1 - 0.05), (cold_w - 0.09, 0.055, 0.075), "metall_dunkel")
        mb.add_uv_quad(
            (px - cw_h + 0.046, row_y0, z_ce1 - 0.015),
            (px + cw_h - 0.046, row_y0, z_ce1 - 0.015),
            (px + cw_h - 0.046, row_y1, z_ce1 - 0.015),
            (px - cw_h + 0.046, row_y1, z_ce1 - 0.015),
            "glas_kaltgang",
            double_sided=True,
        )

        # Doppelflügelige Schiebetüren an beiden Gangenden mit SCHÄFER-blauem Kopfbalken
        for end_y in (row_y0, row_y1):
            out_dir = -1.0 if end_y == row_y0 else 1.0
            for sx in (-1.0, 1.0):
                mb.add_box((px + sx * (cw_h - 0.045), end_y + out_dir * 0.05, (z_f1 + z_ce1) * 0.5), (0.09, 0.10, z_ce1 - z_f1), "metall_dunkel", bevel=0.005)
            mb.add_box((px, end_y + out_dir * 0.06, z_ce1 - 0.05), (cold_w + 0.08, 0.14, 0.22), "metall_dunkel", bevel=0.006)
            mb.add_box((px, end_y + out_dir * 0.135, z_ce1 - 0.01), (cold_w + 0.04, 0.025, 0.085), "schaefer_blau_licht")
            for sx in (-1.0, 1.0):
                fx0 = px + (0.018 if sx > 0 else -cw_h + 0.09)
                fx1 = px + (cw_h - 0.09 if sx > 0 else -0.018)
                mb.add_uv_quad((fx0, end_y + out_dir * 0.04, z_f1 + 0.10), (fx1, end_y + out_dir * 0.04, z_f1 + 0.10), (fx1, end_y + out_dir * 0.04, z_ce0 - 0.08), (fx0, end_y + out_dir * 0.04, z_ce0 - 0.08), "glas_kaltgang", double_sided=True)
                mb.add_box(((fx0 + fx1) * 0.5, end_y + out_dir * 0.04, z_f1 + 0.06), (fx1 - fx0, 0.04, 0.09), "stahl_verzinkt")
                mb.add_box(((fx0 + fx1) * 0.5, end_y + out_dir * 0.04, z_ce0 - 0.04), (fx1 - fx0, 0.04, 0.07), "stahl_verzinkt")
                mb.add_cylinder((px + sx * 0.09, end_y + out_dir * 0.085, z_f1 + 1.15), 0.015, 0.58, "edelstahl", segments=8)

        # KABELTRASSEN ÜBER DEN REIHEN (graue Stromtrasse + gelbe Glasfasertrasse mit Kabelbündeln!)
        z_tray_power = z_rack_top + 0.50
        z_tray_fiber = z_rack_top + 0.70
        for side_s, rx_c in ((-1.0, x_west_center), (1.0, x_east_center)):
            # Graue Stromtrasse mit dunklem Stromkabel-Bündel darin
            mb.add_box((rx_c, (row_y0 + row_y1) * 0.5, z_tray_power), (0.34, total_row_len + 0.6, 0.06), "stahl_verzinkt", bevel=0.004)
            mb.add_box((rx_c, (row_y0 + row_y1) * 0.5, z_tray_power + 0.042), (0.24, total_row_len + 0.4, 0.026), "kabel_schwarz")
            # Gelbe Glasfaser-Kabelrinne (U-Profil-Optik mit blauen/gelben LWL-Strängen)
            fx_t = rx_c - side_s * 0.34
            mb.add_box((fx_t, (row_y0 + row_y1) * 0.5, z_tray_fiber), (0.24, total_row_len + 0.6, 0.075), "trasse_gelb", bevel=0.005)
            mb.add_box((fx_t, (row_y0 + row_y1) * 0.5, z_tray_fiber + 0.045), (0.14, total_row_len + 0.4, 0.022), "kabel_blau")
            for sy in (row_y0 + 0.8, row_y0 + total_row_len * 0.35, row_y0 + total_row_len * 0.65, row_y1 - 0.8):
                mb.add_cylinder((rx_c, sy, (z_rack_top + z_tray_fiber) * 0.5), 0.016, z_tray_fiber - z_rack_top, "stahl_verzinkt", segments=8)

        # DIRECT LIQUID COOLING – prominente blaue & rote Hauptleitungen über Pod 4!
        if is_dlc:
            z_pipe_b = z_rack_top + 0.90
            z_pipe_r = z_rack_top + 1.10
            for side_s, rx_c in ((-1.0, x_west_center), (1.0, x_east_center)):
                mb.add_polyline_pipe(
                    [
                        (rx_c - side_s * 0.18, row_y0 + 0.2, z_pipe_b),
                        (rx_c - side_s * 0.18, row_y1 + 2.8, z_pipe_b),
                        (rx_c - side_s * 0.18, row_y1 + 2.8, z_f1 + 1.9),
                    ],
                    radius=0.095,
                    mat_name="rohr_blau",
                    segments=12,
                )
                mb.add_polyline_pipe(
                    [
                        (rx_c + side_s * 0.18, row_y0 + 0.2, z_pipe_r),
                        (rx_c + side_s * 0.18, row_y1 + 3.4, z_pipe_r),
                        (rx_c + side_s * 0.18, row_y1 + 3.4, z_f1 + 1.9),
                    ],
                    radius=0.095,
                    mat_name="rohr_rot",
                    segments=12,
                )

    # Übergeordnete Quer-Kabeltrassen (sauber von Pod 1 bis Netzwerkraum bzw. NSHV, kein freies Überstehen!)
    mb.add_box_bounds(-24.4, 17.5, -2.18, -1.82, z_rack_top + 0.80, z_rack_top + 0.885, "trasse_gelb", bevel=0.005)
    mb.add_box_bounds(-24.4, 19.5, 7.94, 8.46, z_rack_top + 0.60, z_rack_top + 0.695, "stahl_verzinkt", bevel=0.005)
    # Stützen an der Trennwand-Durchführung für Quertrassen
    mb.add_box((7.45, -2.0, z_rack_top + 0.84), (0.30, 0.54, 0.24), "metall_dunkel")
    mb.add_box((7.45, 8.2, z_rack_top + 0.65), (0.30, 0.72, 0.26), "metall_dunkel")

    # ------------------------------------------------------------------
    # D) Rückwärtige CDU- & Kühlwasser-Verteilerstation (Y = +11.2 .. +14.8)
    # ------------------------------------------------------------------
    for cx in (-18.5, -10.5, -2.0, 2.2):
        mb.add_box((cx, 12.6, z_f1 + 1.15), (2.25, 1.35, 2.30), "weiss_ral9003", bevel=0.015)
        mb.add_box((cx, 11.91, z_f1 + 2.04), (2.15, 0.03, 0.22), "schaefer_blau")
        mb.add_box((cx - 0.55, 11.90, z_f1 + 1.44), (0.50, 0.03, 0.34), "monitor_telemetrie")
        mb.add_box((cx + 0.52, 11.91, z_f1 + 1.05), (0.82, 0.03, 1.25), "alu_waermetauscher")
        mb.add_pipe_segment((cx - 0.35, 12.6, z_f1 + 2.30), (cx - 0.35, 12.6, z_rack_top + 0.90), 0.095, "rohr_blau", segments=10)
        mb.add_pipe_segment((cx + 0.35, 12.6, z_f1 + 2.30), (cx + 0.35, 12.6, z_rack_top + 1.10), 0.095, "rohr_rot", segments=10)

    mb.add_polyline_pipe([(-24.0, 12.6, z_rack_top + 0.90), (4.5, 12.6, z_rack_top + 0.90)], 0.13, "rohr_blau", segments=12)
    mb.add_polyline_pipe([(-24.0, 13.3, z_rack_top + 1.10), (4.5, 13.3, z_rack_top + 1.10)], 0.13, "rohr_rot", segments=12)
    for sx in (-24.0, 4.5):
        mb.add_pipe_segment((sx, 12.6, z_rack_top + 0.90), (sx, 12.6, z_cut - 0.08), 0.14, "rohr_blau", segments=12)
        mb.add_pipe_segment((sx, 13.3, z_rack_top + 1.10), (sx, 13.3, z_cut - 0.08), 0.14, "rohr_rot", segments=12)

    # ------------------------------------------------------------------
    # E) NSHV / USV-RAUM (X = +7.5..+29.5, Y = +4.5..+15.5)
    # ------------------------------------------------------------------
    for si in range(14):
        sx = 10.2 + si * 1.22
        mb.add_box((sx, 13.6, z_f1 + 0.08), (1.18, 1.06, 0.16), "metall_dunkel")
        mb.add_box((sx, 13.6, z_f1 + 1.24), (1.16, 1.04, 2.16), "schrank_nshv", bevel=0.01)
        mb.add_box((sx, 13.07, z_f1 + 1.62), (0.38, 0.03, 0.26), "metall_dunkel")
        mb.add_box((sx + 0.34, 13.07, z_f1 + 1.18), (0.06, 0.04, 0.24), "gummi_schwarz")
        mb.add_box((sx - 0.32, 13.07, z_f1 + 1.94), (0.14, 0.03, 0.14), "warn_gelb")
        mb.add_cylinder((sx + 0.14, 13.06, z_f1 + 1.94), 0.025, 0.02, "led_gruen", segments=8, axis="Y")
    mb.add_box((18.2, 13.5, z_f1 + 2.66), (17.6, 0.50, 0.26), "stahl_verzinkt", bevel=0.01)

    for ui in range(5):
        ux = 10.6 + ui * 3.1
        mb.add_box((ux, 9.5, z_f1 + 1.05), (2.25, 1.12, 2.10), "schrank_nshv", bevel=0.012)
        mb.add_box((ux, 8.93, z_f1 + 1.84), (2.10, 0.03, 0.15), "schaefer_blau")
        mb.add_box((ux - 0.55, 8.92, z_f1 + 1.40), (0.44, 0.03, 0.26), "monitor_telemetrie")
        mb.add_box((ux + 0.45, 8.93, z_f1 + 0.90), (0.85, 0.03, 1.10), "metall_dunkel")
    for bi in range(8):
        bx = 10.2 + bi * 1.65
        mb.add_box((bx, 6.4, z_f1 + 0.95), (1.42, 0.85, 1.90), "metall_dunkel", bevel=0.01)
        mb.add_box((bx, 5.96, z_f1 + 0.95), (1.30, 0.03, 1.66), "schrank_nshv")

    # ------------------------------------------------------------------
    # F) NETZWERKRAUM (20 instanzierte rack_is1_netzwerk + gelbe Trassen!)
    # ------------------------------------------------------------------
    net_placements: list[tuple[str, tuple[float, float, float], float]] = []
    for ni in range(10):
        nx = 10.8 + ni * 1.55
        net_placements.append((f"rz_net_n{ni+1:02d}", (nx, 2.1, z_f1), 0.0))
        net_placements.append((f"rz_net_s{ni+1:02d}", (nx, -2.0, z_f1), math.pi))
    mb.add_box((17.8, 2.1, z_rack_top + 0.55), (16.5, 0.30, 0.08), "trasse_gelb", bevel=0.004)
    mb.add_box((17.8, -2.0, z_rack_top + 0.55), (16.5, 0.30, 0.08), "trasse_gelb", bevel=0.004)

    # ------------------------------------------------------------------
    # G) LEITWARTE / NOC (große Videowand + Konsolenpulte + Monitore + Flur-Empfang)
    # ------------------------------------------------------------------
    mb.add_box((18.5, -4.60, z_f1 + 1.95), (11.4, 0.24, 2.44), "metall_dunkel", bevel=0.015)
    for row_s in range(2):
        for col_s in range(5):
            sx = 13.7 + col_s * 2.15
            sz = z_f1 + 1.38 + row_s * 1.12
            mb.add_uv_quad(
                (sx - 1.00, -4.74, sz - 0.49),
                (sx + 1.00, -4.74, sz - 0.49),
                (sx + 1.00, -4.74, sz + 0.49),
                (sx - 1.00, -4.74, sz + 0.49),
                "monitor_telemetrie",
            )
    for desk_y, desk_w in ((-8.6, 11.2), (-12.2, 8.8)):
        mb.add_box((18.5, desk_y, z_f1 + 0.74), (desk_w, 1.08, 0.08), "weiss_ral9003", bevel=0.01)
        mb.add_box((18.5, desk_y + 0.28, z_f1 + 0.38), (desk_w - 0.3, 0.44, 0.70), "metall_dunkel", bevel=0.01)
        mb.add_box((18.5, desk_y - 0.55, z_f1 + 0.70), (desk_w - 0.1, 0.03, 0.055), "schaefer_blau_licht")
        n_op = 4 if desk_w > 10 else 3
        for oi in range(n_op):
            ox = 18.5 + (oi - (n_op - 1) * 0.5) * 2.55
            for mdx in (-0.36, 0.36):
                mb.add_box((ox + mdx, desk_y + 0.18, z_f1 + 1.05), (0.64, 0.04, 0.38), "metall_dunkel", bevel=0.004)
                mb.add_uv_quad(
                    (ox + mdx - 0.29, desk_y + 0.155, z_f1 + 0.89),
                    (ox + mdx + 0.29, desk_y + 0.155, z_f1 + 0.89),
                    (ox + mdx + 0.29, desk_y + 0.155, z_f1 + 1.21),
                    (ox + mdx - 0.29, desk_y + 0.155, z_f1 + 1.21),
                    "monitor_telemetrie",
                )
            mb.add_cylinder((ox, desk_y - 0.95, z_f1 + 0.22), 0.28, 0.06, "metall_dunkel", segments=10)
            mb.add_box((ox, desk_y - 0.95, z_f1 + 0.48), (0.52, 0.50, 0.10), "gummi_schwarz", bevel=0.02)
            mb.add_box((ox, desk_y - 1.18, z_f1 + 0.88), (0.48, 0.10, 0.72), "gummi_schwarz", bevel=0.02)

    # Besprechungs- & Schichtübergabetisch rechts in der Leitwarte (X = +26.2, Y = -9.6)
    mb.add_box((26.2, -9.6, z_f1 + 0.74), (2.2, 4.0, 0.08), "weiss_ral9003", bevel=0.015)
    mb.add_box((26.2, -9.6, z_f1 + 0.36), (0.9, 2.8, 0.70), "metall_dunkel", bevel=0.01)
    for cy_t in (-11.0, -9.6, -8.2):
        for sx_t in (-1.45, 1.45):
            mb.add_box((26.2 + sx_t, cy_t, z_f1 + 0.46), (0.48, 0.48, 0.10), "gummi_schwarz", bevel=0.02)
            mb.add_box((26.2 + sx_t * 1.15, cy_t, z_f1 + 0.84), (0.10, 0.46, 0.66), "gummi_schwarz", bevel=0.02)

    # Empfängt-Tresen + Flur-Leitlinie + Lochblech-Sonnenschutzlamellen außen an Süd-Foyerfassade (-Y)
    mb.add_box((-0.9, -12.6, z_f1 + 0.52), (4.6, 0.96, 1.04), "weiss_ral9003", bevel=0.015)
    mb.add_box((-0.9, -13.10, z_f1 + 0.92), (4.5, 0.03, 0.08), "schaefer_blau_licht")
    mb.add_box_bounds(-28.0, 6.8, -12.85, -12.70, z_f1 + 0.002, z_f1 + 0.010, "schaefer_blau")
    for lbx in (-24.5, -18.5, -12.5, 2.5):
        for s_v in range(7):
            mb.add_box((lbx - 1.2 + s_v * 0.40, -hw - 0.16, z_f1 + 2.55), (0.045, 0.035, 3.60), "edelstahl")
        for s_h in range(6):
            mb.add_box((lbx, -hw - 0.16, z_f1 + 0.85 + s_h * 0.65), (2.6, 0.035, 0.045), "edelstahl")

    mb.finalize("rz_gebaeude_koerper", col)

    # Echte wandhängende SCHÄFER NT Box (`prod_nt_box_real`) im Netzwerkraum!
    nt_blend = SCRIPT_DIR.parent / "produkte_real" / "produkte_real.blend"
    if nt_blend.exists():
        with bpy.data.libraries.load(str(nt_blend), link=False) as (src, dst):
            dst.collections = ["prod_nt_box_real"] if "prod_nt_box_real" in src.collections else []
        if dst.collections:
            imp_nt = dst.collections[0]
            nt_srcs = [o for o in imp_nt.all_objects if o.type == "MESH"]
            for ni_box, bx_pos in enumerate((25.2, 26.8), start=1):
                for s_i, so in enumerate(nt_srcs):
                    dup = bpy.data.objects.new(f"rz_net_ntbox_{ni_box:02d}_{s_i:02d}", so.data)
                    dup.location = (bx_pos + so.location.x, 3.65 + so.location.y, z_f1 + 1.15 + so.location.z)
                    dup.rotation_euler = so.rotation_euler.copy()
                    dup.scale = so.scale.copy()
                    link_obj(dup, col)
            for o in list(imp_nt.objects):
                bpy.data.objects.remove(o, do_unlink=True)
            bpy.data.collections.remove(imp_nt)

    # H) Rack-Instanzen (`instance_type='COLLECTION'`)
    for name, loc, rot_z in rack_placements:
        inst = bpy.data.objects.new(name, None)
        inst.instance_type = "COLLECTION"
        inst.instance_collection = col_rack_server
        inst.location = loc
        inst.rotation_euler = Euler((0.0, 0.0, rot_z), "XYZ")
        link_obj(inst, col)

    for name, loc, rot_z in net_placements:
        inst = bpy.data.objects.new(name, None)
        inst.instance_type = "COLLECTION"
        inst.instance_collection = col_rack_net
        inst.location = loc
        inst.rotation_euler = Euler((0.0, 0.0, rot_z), "XYZ")
        link_obj(inst, col)

    # ------------------------------------------------------------------
    # I) ABNEHMBARES DACH (`dach`, Empty, abnehmbar=True, alle Teile Kinder!)
    # ------------------------------------------------------------------
    dach = bpy.data.objects.new("dach", None)
    dach.empty_display_type = "PLAIN_AXES"
    dach.empty_display_size = 2.0
    dach.location = (0.0, 0.0, z_cut)
    dach["abnehmbar"] = True
    link_obj(dach, col)

    mb_dach = MeshBuilder(mat_lib)
    h_band = z_attika - z_cut  # 2.85 m
    z_deck = h_band - 0.55     # 2.30 m rel -> Z_welt = 7.90 m

    # Obere Attika-Wände stumpf gestoßen (0 Overlap an den Ecken!)
    mb_dach.add_box_bounds(-hl, -hl + wt, -hw, hw, 0.001, h_band, "fassade_anthrazit", bevel=0.018)
    mb_dach.add_box_bounds(hl - wt, hl, -hw, hw, 0.001, h_band, "fassade_anthrazit", bevel=0.018)
    mb_dach.add_box_bounds(-hl + wt + 0.002, hl - wt - 0.002, -hw, -hw + wt, 0.001, h_band, "fassade_anthrazit", bevel=0.018)
    mb_dach.add_box_bounds(-hl + wt + 0.002, hl - wt - 0.002, hw - wt, hw, 0.001, h_band, "fassade_anthrazit", bevel=0.018)

    # Attika-Abdeckbleche oben (stumpf gestoßen!)
    cap_t = wt + 0.08
    mb_dach.add_box_bounds(-hl - 0.05, -hl + cap_t, -hw - 0.05, hw + 0.05, h_band + 0.002, h_band + 0.14, "metall_dunkel", bevel=0.015)
    mb_dach.add_box_bounds(hl - cap_t, hl + 0.05, -hw - 0.05, hw + 0.05, h_band + 0.002, h_band + 0.14, "metall_dunkel", bevel=0.015)
    mb_dach.add_box_bounds(-hl + cap_t + 0.002, hl - cap_t - 0.002, -hw - 0.05, -hw + cap_t, h_band + 0.002, h_band + 0.14, "metall_dunkel", bevel=0.015)
    mb_dach.add_box_bounds(-hl + cap_t + 0.002, hl - cap_t - 0.002, hw - cap_t, hw + 0.05, h_band + 0.002, h_band + 0.14, "metall_dunkel", bevel=0.015)

    # Durchlaufende leuchtende BLAUE LICHTFUGE (#009FE3) an allen 4 Fassaden
    z_fuge = h_band - 0.36
    mb_dach.add_box_bounds(-hl - 0.03, hl + 0.03, -hw - 0.04, -hw - 0.002, z_fuge, z_fuge + 0.16, "schaefer_blau_licht")
    mb_dach.add_box_bounds(-hl - 0.03, hl + 0.03, hw + 0.002, hw + 0.04, z_fuge, z_fuge + 0.16, "schaefer_blau_licht")
    mb_dach.add_box_bounds(-hl - 0.04, -hl - 0.002, -hw - 0.02, hw + 0.02, z_fuge, z_fuge + 0.16, "schaefer_blau_licht")
    mb_dach.add_box_bounds(hl + 0.002, hl + 0.04, -hw - 0.02, hw + 0.02, z_fuge, z_fuge + 0.16, "schaefer_blau_licht")

    # Vertikale Lamellen-Fortsetzung oben
    for lx in [x * 0.85 for x in range(-34, -8)]:
        mb_dach.add_box((lx, -hw - 0.17, (z_fuge - 0.06) * 0.5), (0.08, 0.30, z_fuge - 0.10), "metall_dunkel", bevel=0.008)
    for ly in [y * 0.95 for y in range(-15, 16)]:
        mb_dach.add_box((-hl - 0.15, ly, (z_fuge - 0.06) * 0.5), (0.26, 0.075, z_fuge - 0.10), "metall_dunkel", bevel=0.008)

    # Großes beleuchtetes SCHÄFER IT-Systems Fassadenlogo vorn (-Y) & Zeichen (+X)
    mb_dach.add_logo_plate(
        center=(8.5, -hw - 0.03, h_band * 0.44),
        width=9.6,
        height=9.6 / LOGO_ASPECT,
        facing="-Y",
        mat_name="logo_it_dunkel",
        thickness=0.04,
        backing_mat="metall_dunkel",
    )
    mb_dach.add_logo_plate(
        center=(hl + 0.03, -8.5, h_band * 0.44),
        width=1.90,
        height=1.90,
        facing="+X",
        mat_name="zeichen_dunkel",
        thickness=0.04,
        backing_mat="metall_dunkel",
    )

    # Dachfläche (helle TPO-Membran) + überlappungsfreie Wartungswege (kein Z-Fighting!)
    mb_dach.add_box_bounds(-hl + wt + 0.002, hl - wt - 0.002, -hw + wt + 0.002, hw - wt - 0.002, z_deck - 0.28, z_deck, "dach_membran")
    # Wartungswege in 3 getrennten, nicht überlappenden Rechtecken
    mb_dach.add_box_bounds(-27.5, 16.95, -1.65, 1.65, z_deck + 0.002, z_deck + 0.032, "dach_weg")
    mb_dach.add_box_bounds(17.0, 26.2, -13.0, 13.0, z_deck + 0.002, z_deck + 0.032, "dach_weg")
    mb_dach.add_box_bounds(-27.5, 16.95, 12.2, 13.6, z_deck + 0.002, z_deck + 0.032, "dach_weg")

    # Dach-Technikausstieg / Treppenhaus-Haube rechts + Notstrom-Schalldämpfer/Abgaskamine (typisch RZ!)
    mb_dach.add_box((22.5, -9.5, z_deck + 0.68), (4.8, 3.6, 1.32), "ral_7035", bevel=0.02)
    mb_dach.add_box((22.5, -9.5, z_deck + 1.38), (5.0, 3.8, 0.10), "metall_dunkel", bevel=0.01)
    # 2 kompakte Rückkühler-Pumpenskids / Ausdehnungsgefäße rechts hinten auf dem Dach
    mb_dach.add_box((22.5, 7.2, z_deck + 0.72), (5.4, 6.2, 1.40), "ral_7035", bevel=0.02)
    mb_dach.add_box((22.5, 7.2, z_deck + 1.44), (5.5, 6.3, 0.08), "metall_dunkel", bevel=0.01)
    mb_dach.add_box((22.5, 4.08, z_deck + 1.15), (5.1, 0.04, 0.16), "schaefer_blau")
    for kx in (20.8, 22.5, 24.2):
        mb_dach.add_cylinder((kx, 11.4, z_deck + 0.95), 0.28, 1.85, "edelstahl", segments=14)

    # 8 RÜCKKÜHLER / FREIKÜHLER (2 Reihen à 4 große Industrie-Rückkühler)
    cooler_xs = [-21.0, -10.0, 1.0, 12.0]
    cooler_ys = [-7.4, 7.4]
    c_len = 8.4
    c_wid = 2.8
    c_h = 1.48
    fan_positions: list[tuple[str, tuple[float, float, float]]] = []

    cooler_idx = 0
    for cy in cooler_ys:
        for cx in cooler_xs:
            cooler_idx += 1
            for sy in (-1.15, 1.15):
                mb_dach.add_box((cx, cy + sy, z_deck + 0.16), (c_len + 0.2, 0.24, 0.30), "metall_dunkel", bevel=0.01)
            z_c0 = z_deck + 0.31
            z_c1 = z_c0 + c_h
            mb_dach.add_box((cx, cy, z_c0 + c_h * 0.42), (c_len - 0.18, c_wid - 0.28, c_h * 0.78), "alu_waermetauscher", bevel=0.015)
            for sx in (-1.0, 1.0):
                for sy in (-1.0, 1.0):
                    mb_dach.add_box((cx + sx * (c_len * 0.5 - 0.08), cy + sy * (c_wid * 0.5 - 0.08), (z_c0 + z_c1) * 0.5), (0.16, 0.16, c_h), "ral_7035", bevel=0.008)
            mb_dach.add_box((cx, cy, z_c1 - 0.12), (c_len, c_wid, 0.24), "ral_7035", bevel=0.015)
            for sy in (-1.0, 1.0):
                mb_dach.add_box((cx, cy + sy * (c_wid * 0.5 + 0.015), z_c1 - 0.12), (c_len - 0.18, 0.03, 0.12), "schaefer_blau")
            mb_dach.add_box((cx + c_len * 0.5 + 0.22, cy, z_c0 + 0.72), (0.42, 1.10, 1.25), "ral_7035", bevel=0.01)

            # 4 große Lüfter-Düsenringe oben auf jedem Rückkühler
            for fi in range(4):
                fx = cx + (fi - 1.5) * 1.95
                mb_dach.add_cylinder((fx, cy, z_c1 + 0.08), 0.78, 0.22, "metall_dunkel", segments=24)
                mb_dach.add_cylinder((fx, cy, z_c1 + 0.05), 0.68, 0.20, "gummi_schwarz", segments=20)
                mb_dach.add_box((fx, cy, z_c1 + 0.195), (1.42, 0.032, 0.022), "stahl_verzinkt")
                mb_dach.add_box((fx, cy, z_c1 + 0.195), (0.032, 1.42, 0.022), "stahl_verzinkt")
                fan_positions.append((f"luefter_{cooler_idx:02d}_{fi+1}", (fx, cy, z_c1 + 0.11)))

    # ROHRLEITUNGEN AUF DEM DACH (kräftige blaue & rote Vor-/Rücklauf-Sammelleitungen)
    z_p_blue = z_deck + 0.58
    z_p_red = z_deck + 0.96
    mb_dach.add_polyline_pipe([(-24.0, -2.5, z_p_blue), (19.5, -2.5, z_p_blue)], 0.18, "rohr_blau", segments=14)
    mb_dach.add_polyline_pipe([(-24.0, -3.2, z_p_red), (19.5, -3.2, z_p_red)], 0.18, "rohr_rot", segments=14)
    mb_dach.add_polyline_pipe([(-24.0, 2.5, z_p_blue), (19.5, 2.5, z_p_blue)], 0.18, "rohr_blau", segments=14)
    mb_dach.add_polyline_pipe([(-24.0, 3.2, z_p_red), (19.5, 3.2, z_p_red)], 0.18, "rohr_rot", segments=14)
    mb_dach.add_polyline_pipe([(-24.0, -2.5, z_p_blue), (-24.0, 12.6, z_p_blue), (-24.0, 12.6, z_deck - 0.18)], 0.18, "rohr_blau", segments=14)
    mb_dach.add_polyline_pipe([(-24.6, -3.2, z_p_red), (-24.6, 13.3, z_p_red), (-24.6, 13.3, z_deck - 0.18)], 0.18, "rohr_rot", segments=14)
    mb_dach.add_polyline_pipe([(19.5, -2.5, z_p_blue), (19.5, 5.2, z_p_blue)], 0.18, "rohr_blau", segments=14)
    mb_dach.add_polyline_pipe([(20.1, -3.2, z_p_red), (20.1, 5.2, z_p_red)], 0.18, "rohr_rot", segments=14)

    for cx in cooler_xs:
        for cy_s, sign_y in ((-7.4, -1.0), (7.4, 1.0)):
            mb_dach.add_polyline_pipe([(cx - 2.6, sign_y * 2.5, z_p_blue), (cx - 2.6, cy_s - sign_y * 1.35, z_p_blue)], 0.11, "rohr_blau", segments=10)
            mb_dach.add_polyline_pipe([(cx - 1.8, sign_y * 3.2, z_p_red), (cx - 1.8, cy_s - sign_y * 1.35, z_p_red)], 0.11, "rohr_rot", segments=10)
        for py in (-2.85, 2.85):
            mb_dach.add_box((cx, py, z_deck + 0.48), (0.14, 1.35, 0.92), "stahl_verzinkt")

    dach_mesh_obj = mb_dach.finalize("dach_konstruktion", col)
    dach_mesh_obj.parent = dach

    fan_mesh = create_fan_wheel_mesh(mat_lib, radius=0.64)
    rng_f = random.Random(606)
    for fname, flocal in fan_positions:
        fobj = bpy.data.objects.new(fname, fan_mesh)
        fobj.location = flocal
        fobj.rotation_euler = Euler((0.0, 0.0, rng_f.uniform(0.0, math.tau)), "XYZ")
        fobj.parent = dach
        link_obj(fobj, col)

    return col, dach


# ---------------------------------------------------------------------------
# 7. container_rz – 20-Fuß Container-Rechenzentrum (weiß/blau, Logo, Dachkühler)
# ---------------------------------------------------------------------------

def build_container_rz(mat_lib: MaterialLibrary) -> bpy.types.Collection:
    col = make_collection("container_rz")
    mb = MeshBuilder(mat_lib)

    L = 6.06
    W = 2.44
    hl, hw = L * 0.5, W * 0.5
    z_pad = 0.14
    z_top = z_pad + 2.80  # 2.94 m Containeroberkante

    # 4 Beton-Fundamentblöcke (Boden exakt Z = 0)
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            mb.add_box((sx * (hl - 0.34), sy * (hw - 0.28), z_pad * 0.5), (0.70, 0.56, z_pad), "beton_sockel", bevel=0.014)

    # 8 authentische ISO-Eckbeschläge (stumpf abgesetzt, 0 Overlap!)
    cc = 0.18
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            for cz0, cz1 in ((z_pad + 0.001, z_pad + cc), (z_top - cc, z_top)):
                x0 = sx * hl - (cc if sx > 0 else 0.0)
                x1 = sx * hl + (0.0 if sx > 0 else cc)
                y0 = sy * hw - (cc if sy > 0 else 0.0)
                y1 = sy * hw + (0.0 if sy > 0 else cc)
                mb.add_box_bounds(x0, x1, y0, y1, cz0, cz1, "metall_dunkel", bevel=0.008)

    # Boden- & Dach-Längsträger strikt zwischen den ISO-Eckbeschlägen!
    mb.add_box_bounds(-hl + cc + 0.002, hl - cc - 0.002, -hw, hw, z_pad + 0.001, z_pad + 0.16, "metall_dunkel", bevel=0.006)
    mb.add_box_bounds(-hl, -hl + cc, -hw + cc + 0.002, hw - cc - 0.002, z_pad + 0.001, z_pad + 0.16, "metall_dunkel", bevel=0.006)
    mb.add_box_bounds(hl - cc, hl, -hw + cc + 0.002, hw - cc - 0.002, z_pad + 0.001, z_pad + 0.16, "metall_dunkel", bevel=0.006)

    mb.add_box_bounds(-hl + cc + 0.002, hl - cc - 0.002, -hw, hw, z_top - 0.15, z_top, "weiss_ral9003", bevel=0.006)
    mb.add_box_bounds(-hl, -hl + cc, -hw + cc + 0.002, hw - cc - 0.002, z_top - 0.15, z_top, "weiss_ral9003", bevel=0.006)
    mb.add_box_bounds(hl - cc, hl, -hw + cc + 0.002, hw - cc - 0.002, z_top - 0.15, z_top, "weiss_ral9003", bevel=0.006)

    # 4 vertikale Eckpfosten strikt zwischen unterem und oberem Eckbeschlag!
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            x0 = sx * hl - (0.16 if sx > 0 else 0.0)
            x1 = sx * hl + (0.0 if sx > 0 else 0.16)
            y0 = sy * hw - (0.16 if sy > 0 else 0.0)
            y1 = sy * hw + (0.0 if sy > 0 else 0.16)
            mb.add_box_bounds(x0, x1, y0, y1, z_pad + cc + 0.002, z_top - cc - 0.002, "weiss_ral9003", bevel=0.008)

    # Hauptkörper (weiß RAL 9003, leicht zurückgesetzt für saubere Sicken)
    mb.add_box_bounds(-hl + 0.06, hl - 0.06, -hw + 0.055, hw - 0.055, z_pad + 0.162, z_top - 0.152, "weiss_ral9003")

    # Trapez-Sickenblech (Corrugated Container Walls)
    rib_z0 = z_pad + 0.25
    rib_z1 = z_top - 0.26
    n_ribs = 28
    for ri in range(n_ribs):
        rx = -hl + 0.28 + ri * ((L - 0.56) / (n_ribs - 1))
        mb.add_box((rx, hw - 0.025, (rib_z0 + rib_z1) * 0.5), (0.092, 0.048, rib_z1 - rib_z0), "weiss_ral9003", bevel=0.008)
        if not (-2.68 < rx < -1.35) and not (-0.98 < rx < 1.40) and not (1.58 < rx < 2.70):
            mb.add_box((rx, -hw + 0.025, (rib_z0 + rib_z1) * 0.5), (0.092, 0.048, rib_z1 - rib_z0), "weiss_ral9003", bevel=0.008)
    for ri in range(10):
        ry = -hw + 0.30 + ri * ((W - 0.60) / 9.0)
        mb.add_box((-hl + 0.025, ry, (rib_z0 + rib_z1) * 0.5), (0.048, 0.092, rib_z1 - rib_z0), "weiss_ral9003", bevel=0.008)

    # Markante SCHÄFER-Blau-Streifen umlaufend (sauber abgesetzt auf den Außenflächen!)
    for z0s, z1s in ((z_top - 0.25, z_top - 0.07), (z_pad + 0.17, z_pad + 0.25)):
        mb.add_box_bounds(-hl + cc + 0.01, hl - cc - 0.01, -hw - 0.008, -hw - 0.001, z0s, z1s, "schaefer_blau")
        mb.add_box_bounds(-hl + cc + 0.01, hl - cc - 0.01, hw + 0.001, hw + 0.008, z0s, z1s, "schaefer_blau")
        mb.add_box_bounds(-hl - 0.008, -hl - 0.001, -hw + cc + 0.01, hw - cc - 0.01, z0s, z1s, "schaefer_blau")

    # Glattes Marken-Schildfeld + großes SCHÄFER IT-Systems Logo auf Front (-Y) und Rückseite (+Y)
    mb.add_box((0.20, -hw + 0.025, 1.88), (2.36, 0.055, 0.68), "weiss_ral9003", bevel=0.008)
    mb.add_logo_plate(
        center=(0.20, -hw - 0.004, 1.88),
        width=2.08,
        height=2.08 / LOGO_ASPECT,
        facing="-Y",
        mat_name="logo_it_weiss",
        thickness=0.004,
    )
    mb.add_box((0.0, hw - 0.025, 1.88), (2.48, 0.055, 0.72), "weiss_ral9003", bevel=0.008)
    mb.add_logo_plate(
        center=(0.0, hw + 0.004, 1.88),
        width=2.16,
        height=2.16 / LOGO_ASPECT,
        facing="+Y",
        mat_name="logo_it_weiss",
        thickness=0.004,
    )

    # Front (-Y) links: isolierte Stahltür mit Fenster, Griff, Zutrittsleser & Gitterrost-Trittstufe
    door_x = -2.02
    mb.add_box((door_x, -hw + 0.02, z_pad + 1.24), (1.06, 0.07, 2.12), "metall_dunkel", bevel=0.006)
    mb.add_box((door_x, -hw - 0.012, z_pad + 1.24), (0.98, 0.045, 2.04), "ral_7035", bevel=0.006)
    # Kleines dunkles Sicherheits-Bullauge/Fenster mit dezentem Status-Display
    mb.add_box((door_x, -hw - 0.036, z_pad + 1.66), (0.34, 0.016, 0.42), "metall_dunkel", bevel=0.003)
    mb.add_uv_quad((door_x - 0.13, -hw - 0.046, z_pad + 1.49), (door_x + 0.13, -hw - 0.046, z_pad + 1.49), (door_x + 0.13, -hw - 0.046, z_pad + 1.83), (door_x - 0.13, -hw - 0.046, z_pad + 1.83), "monitor_telemetrie")
    add_swinghandle(mb, door_x + 0.36, -hw - 0.036, z_pad + 1.15, facing="-Y", scale=1.15)
    # Zutrittsleser + Status-LEDs neben der Tür
    mb.add_box((door_x + 0.62, -hw + 0.01, z_pad + 1.30), (0.12, 0.03, 0.16), "gummi_schwarz", bevel=0.003)
    mb.add_cylinder((door_x + 0.62, -hw - 0.008, z_pad + 1.34), 0.010, 0.008, "led_gruen", segments=10, axis="Y")
    # Gitterrost-Trittstufe vor der Tür (auf Z = 0)
    mb.add_box((door_x, -hw - 0.28, 0.09), (1.10, 0.48, 0.18), "metall_dunkel", bevel=0.006)
    mb.add_box((door_x, -hw - 0.28, 0.188), (1.04, 0.42, 0.018), "stahl_verzinkt")

    # Front (-Y) rechts: großes Wetterschutz-Lüftungsgitter
    mb.add_box((2.14, -hw + 0.01, 1.56), (1.02, 0.06, 1.36), "metall_dunkel", bevel=0.006)
    for li in range(-10, 11):
        mb.add_box((2.14, -hw - 0.025, 1.56 + li * 0.058), (0.94, 0.020, 0.022), "stahl_verzinkt")

    # Externer Strom-/LWL-Anschlusskasten an linker Stirnseite (-X)
    mb.add_box((-hl - 0.14, -0.35, 1.25), (0.26, 0.65, 0.85), "ral_7035", bevel=0.01)
    mb.add_box((-hl - 0.275, -0.35, 1.45), (0.015, 0.18, 0.18), "warn_gelb")
    mb.add_polyline_pipe([(-hl - 0.14, -0.35, 0.85), (-hl - 0.14, -0.35, 0.02)], 0.042, "gummi_schwarz", segments=10)

    # Rechte Stirnseite (+X): authentische ISO-Doppeltüren mit 4 vertikalen Stangenverschlüssen!
    mb.add_box((hl - 0.02, -hw * 0.46, (z_pad + z_top) * 0.5), (0.055, W * 0.42, z_top - z_pad - 0.34), "weiss_ral9003", bevel=0.006)
    mb.add_box((hl - 0.02, hw * 0.46, (z_pad + z_top) * 0.5), (0.055, W * 0.42, z_top - z_pad - 0.34), "weiss_ral9003", bevel=0.006)
    mb.add_box((hl + 0.012, 0.0, (z_pad + z_top) * 0.5), (0.022, 0.04, z_top - z_pad - 0.32), "gummi_schwarz")
    # Blauer Streifen quer über die ISO-Stirntüren
    mb.add_box((hl + 0.010, 0.0, z_top - 0.24), (0.015, W - 0.36, 0.14), "schaefer_blau")
    for ry in (-0.80, -0.26, 0.26, 0.80):
        mb.add_cylinder((hl + 0.045, ry, (z_pad + z_top) * 0.5), 0.018, z_top - z_pad - 0.32, "edelstahl", segments=10)
        mb.add_box((hl + 0.072, ry + 0.06, 1.24), (0.03, 0.18, 0.04), "metall_dunkel", bevel=0.004)
        # Obere & untere Verriegelungsnocken
        mb.add_box((hl + 0.042, ry, z_top - 0.20), (0.045, 0.06, 0.06), "metall_dunkel")
        mb.add_box((hl + 0.042, ry, z_pad + 0.20), (0.045, 0.06, 0.06), "metall_dunkel")

    # KÜHLGERÄT AUF DEM DACH (Z = 2.94 .. 3.92 m)
    for sy in (-0.88, 0.88):
        mb.add_box((0.35, sy, z_top + 0.06), (3.85, 0.14, 0.12), "metall_dunkel", bevel=0.006)
    z_ch0 = z_top + 0.122
    z_ch1 = z_ch0 + 0.80
    mb.add_box((0.35, 0.0, (z_ch0 + z_ch1) * 0.5), (3.60, 1.98, 0.80), "ral_7035", bevel=0.016)
    for sy in (-1.0, 1.0):
        mb.add_box((0.35, sy * 1.005, z_ch1 - 0.11), (3.52, 0.025, 0.13), "schaefer_blau")
        mb.add_box((0.35, sy * 0.995, z_ch0 + 0.30), (3.12, 0.035, 0.44), "alu_waermetauscher")
    for fx in (-0.75, 0.35, 1.45):
        mb.add_cylinder((fx, 0.0, z_ch1 + 0.055), 0.46, 0.12, "metall_dunkel", segments=20)
        mb.add_cylinder((fx, 0.0, z_ch1 + 0.035), 0.39, 0.10, "gummi_schwarz", segments=16)
        mb.add_cylinder((fx, 0.0, z_ch1 + 0.065), 0.11, 0.06, "schaefer_blau", segments=12)
        for bi in range(5):
            ang = bi * (math.tau / 5.0)
            mb.add_box((fx + math.cos(ang) * 0.22, math.sin(ang) * 0.22, z_ch1 + 0.065), (0.28, 0.11, 0.016), "server_akzent_silber", rot_euler=(0.4, 0.0, ang))
        mb.add_box((fx, 0.0, z_ch1 + 0.120), (0.86, 0.024, 0.018), "stahl_verzinkt")
        mb.add_box((fx, 0.0, z_ch1 + 0.120), (0.024, 0.86, 0.018), "stahl_verzinkt")

    # Vor- und Rücklaufleitungen (blau/rot) links UND kompakte Bypass-/Entlüftungsleitung rechts am Dachkühler!
    mb.add_polyline_pipe([(-1.45, -0.35, z_ch0 + 0.36), (-1.94, -0.35, z_ch0 + 0.36), (-1.94, -0.35, z_top - 0.02)], 0.055, "rohr_blau", segments=12)
    mb.add_polyline_pipe([(-1.45, 0.35, z_ch0 + 0.36), (-1.94, 0.35, z_ch0 + 0.36), (-1.94, 0.35, z_top - 0.02)], 0.055, "rohr_rot", segments=12)
    mb.add_polyline_pipe([(2.15, -0.38, z_ch0 + 0.32), (2.48, -0.38, z_ch0 + 0.32), (2.48, -0.38, z_top - 0.02)], 0.050, "rohr_blau", segments=12)
    mb.add_polyline_pipe([(2.15, 0.12, z_ch0 + 0.32), (2.48, 0.12, z_ch0 + 0.32), (2.48, 0.12, z_top - 0.02)], 0.050, "rohr_rot", segments=12)
    for px, py in ((-1.94, -0.35), (-1.94, 0.35), (2.48, -0.38), (2.48, 0.12)):
        mb.add_cylinder((px, py, z_top + 0.04), 0.092, 0.08, "metall_dunkel", segments=12)

    mb.finalize("container_rz_einheit", col)
    return col


# ---------------------------------------------------------------------------
# Vorschau-Rendering (`_hilfe`, Cycles Metal GPU, 1600 x 1000, echte Belichtung!)
# ---------------------------------------------------------------------------

def configure_cycles(samples: int = 64) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    if hasattr(prefs, "metalrt"):
        prefs.metalrt = "OFF"
    if hasattr(prefs, "kernel_optimization_level"):
        prefs.kernel_optimization_level = "OFF"
    prefs.get_devices()
    has_gpu = False
    for dev in prefs.devices:
        if dev.type == "METAL":
            dev.use = True
            has_gpu = True
        else:
            dev.use = False
    scene.cycles.device = "GPU" if has_gpu else "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 8
    scene.cycles.transparent_max_bounces = 16
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = -0.25


def setup_preview_helpers() -> tuple[bpy.types.Collection, bpy.types.Object, bpy.types.Object, bpy.types.Object]:
    col_h = make_collection("_hilfe")

    # Physikalisch kalibrierter Nishita-Himmel (saubere Tageslichtbelichtung ohne Ausfressen!)
    world = bpy.data.worlds.new("Vorschau_Welt")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.065
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_size = math.radians(1.4)
    sky.sun_intensity = 1.0
    sky.sun_elevation = math.radians(33.0)
    sky.sun_rotation = math.radians(220.0)  # Sonne schräg von SW auf die Front (-Y)
    sky.air_density = 1.2
    sky.dust_density = 1.0
    sky.ozone_density = 1.4
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Kamera in _hilfe
    cam_data = bpy.data.cameras.new("vorschau_kamera")
    cam_data.lens = 45.0
    cam_data.clip_start = 0.1
    cam_data.clip_end = 1500.0
    cam_obj = bpy.data.objects.new("vorschau_kamera", cam_data)
    link_obj(cam_obj, col_h)
    bpy.context.scene.camera = cam_obj

    # Dezentes Studio-Aufhelllicht für Produkt-Nahaufnahmen (nicht überstrahlend!)
    fill_data = bpy.data.lights.new("vorschau_fill", type="AREA")
    fill_data.energy = 60.0
    fill_data.size = 3.2
    fill_data.color = (0.95, 0.98, 1.0)
    fill_obj = bpy.data.objects.new("vorschau_fill", fill_data)
    fill_obj.location = (2.6, -2.8, 2.4)
    link_obj(fill_obj, col_h)

    # Neutraler Architektur-Boden (mittelhelles Grau, damit weiße & schwarze Bausteine optimal stehen)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=450.0)
    gmesh = bpy.data.meshes.new("vorschau_boden")
    bm.to_mesh(gmesh)
    bm.free()
    gmat = bpy.data.materials.new("vorschau_boden_mat")
    gmat.use_nodes = True
    bsdf = gmat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hex_to_rgba("#90979F")
    bsdf.inputs["Roughness"].default_value = 0.72
    gmesh.materials.append(gmat)
    ground_obj = bpy.data.objects.new("vorschau_boden", gmesh)
    ground_obj.location = (0.0, 0.0, -0.002)
    link_obj(ground_obj, col_h)

    return col_h, cam_obj, fill_obj, ground_obj


def point_camera(cam: bpy.types.Object, loc: tuple[float, float, float], target: tuple[float, float, float], lens: float = 45.0) -> None:
    cam.location = Vector(loc)
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens


def set_dach_visible(dach: bpy.types.Object, visible: bool) -> None:
    stack = [dach]
    while stack:
        o = stack.pop()
        o.hide_viewport = not visible
        o.hide_render = not visible
        stack.extend(o.children)


def render_previews(
    tuer_front: bpy.types.Object,
    dach: bpy.types.Object,
    only_shots: set[str] | None = None,
    samples: int = 64,
) -> list[Path]:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    configure_cycles(samples=samples)
    _, cam, fill_light, _ = setup_preview_helpers()

    def show_only(target_col: str) -> None:
        for lc in bpy.context.view_layer.layer_collection.children:
            if lc.name in COLLECTION_NAMES:
                lc.exclude = (lc.name != target_col)
                bpy.data.collections[lc.name].hide_render = False
                bpy.data.collections[lc.name].hide_viewport = False

    shots = [
        # Alle 4 Racks voll im Bild (Nivellierfüße bis Dachblech, Kabelverschraubungen & Logo mit sauberem Rand!)
        ("rack_is1_server.png", "rack_is1_server", (-2.42, -3.95, 1.44), (0.0, 0.0, 1.00), 42.0, 55.0, None),
        ("rack_is1_server_rueck.png", "rack_is1_server", (2.42, 3.95, 1.44), (0.0, 0.0, 1.00), 42.0, 55.0, None),
        ("rack_is1_netzwerk.png", "rack_is1_netzwerk", (-2.25, -3.75, 1.38), (0.0, 0.0, 1.00), 42.0, 35.0, None),
        ("rack_colocation.png", "rack_colocation", (-2.60, -4.30, 1.56), (0.0, 0.0, 1.10), 42.0, 55.0, None),
        ("rack_ip54.png", "rack_ip54", (-2.25, -3.75, 1.38), (0.0, 0.0, 1.00), 42.0, 35.0, None),
        # Micro-DC geschlossen & geöffnet (voll mit Betonsockel, Kabelkanal, Kühlgerät & Racks innen!)
        ("micro_dc_geschlossen.png", "micro_dc", (-3.65, -5.25, 2.25), (0.0, 0.0, 1.24), 40.0, 45.0, "door_closed"),
        ("micro_dc_offen.png", "micro_dc", (2.75, -5.35, 2.00), (-0.15, -0.05, 1.24), 38.0, 80.0, "door_open"),
        # RZ-Gebäude: Luftbild (mit Dach), 300-m-Fern-Luftbild, Nahbild innen (ohne Dach, 40 m schräg), Detail innen
        ("rz_gebaeude_luftbild.png", "rz_gebaeude", (-56.0, -78.0, 54.0), (0.0, 0.0, 4.2), 40.0, 0.0, "roof_on"),
        ("rz_gebaeude_luftbild_300m.png", "rz_gebaeude", (-145.0, -210.0, 160.0), (0.0, 0.0, 4.5), 45.0, 0.0, "roof_on"),
        ("rz_gebaeude_innen.png", "rz_gebaeude", (-24.0, -45.0, 39.0), (0.5, 0.5, 1.8), 34.0, 0.0, "roof_off"),
        ("rz_gebaeude_innen_detail.png", "rz_gebaeude", (-13.0, -23.5, 19.5), (-3.0, 2.0, 1.8), 35.0, 0.0, "roof_off"),
        # Container-RZ (Front -Y + rechte ISO-Stirntüren + Dachkühler mit Rohren!)
        ("container_rz.png", "container_rz", (6.1, -8.2, 3.55), (0.0, 0.0, 1.92), 42.0, 0.0, None),
    ]

    rendered: list[Path] = []
    for fname, cname, cloc, ctgt, clens, f_energy, mode in shots:
        if only_shots and fname not in only_shots and Path(fname).stem not in only_shots:
            continue
        show_only(cname)
        fill_light.hide_render = (f_energy <= 0.0)
        fill_light.data.energy = max(f_energy, 1.0)
        if f_energy > 0.0:
            fill_light.location = Vector(cloc) + Vector((1.8, -0.5, 1.2))
            d_l = Vector(ctgt) - fill_light.location
            fill_light.rotation_euler = d_l.to_track_quat("-Z", "Y").to_euler()

        if mode == "door_closed":
            tuer_front.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
        elif mode == "door_open":
            tuer_front.rotation_euler = Euler((0.0, 0.0, math.radians(-112.0)), "XYZ")
        elif mode == "roof_on":
            set_dach_visible(dach, True)
        elif mode == "roof_off":
            set_dach_visible(dach, False)

        point_camera(cam, cloc, ctgt, lens=clens)
        out_path = PREVIEW_DIR / fname
        bpy.context.scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        rendered.append(out_path)
        print(f"[vorschau] gerendert: {out_path.name}")

    # Ausgangszustand wiederherstellen (Tür zu, Dach drauf, alle Sammlungen aktiv!)
    tuer_front.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
    set_dach_visible(dach, True)
    for lc in bpy.context.view_layer.layer_collection.children:
        lc.exclude = False
    for cname in COLLECTION_NAMES:
        col = bpy.data.collections[cname]
        col.hide_render = False
        col.hide_viewport = False
    return rendered


# ---------------------------------------------------------------------------
# Hauptablauf
# ---------------------------------------------------------------------------

def parse_args() -> tuple[set[str] | None, int, bool]:
    argv = sys.argv
    extra = argv[argv.index("--") + 1 :] if "--" in argv else []
    only_shots: set[str] | None = None
    samples = 80
    skip_render = False
    i = 0
    while i < len(extra):
        if extra[i] == "--only" and i + 1 < len(extra):
            only_shots = set(extra[i + 1].split(","))
            i += 2
        elif extra[i] == "--samples" and i + 1 < len(extra):
            samples = int(extra[i + 1])
            i += 2
        elif extra[i] == "--no-render":
            skip_render = True
            i += 1
        else:
            i += 1
    return only_shots, samples, skip_render


def main() -> None:
    only_shots, samples, skip_render = parse_args()
    clear_scene()
    mat_lib = MaterialLibrary()

    col_srv = build_rack_is1_server(mat_lib)
    col_net = build_rack_is1_netzwerk(mat_lib)
    build_rack_colocation(mat_lib)
    build_rack_ip54(mat_lib)
    _, tuer_front = build_micro_dc(mat_lib)
    _, dach = build_rz_gebaeude(mat_lib, col_srv, col_net)
    build_container_rz(mat_lib)

    bpy.ops.file.pack_all()

    if not skip_render:
        render_previews(tuer_front, dach, only_shots=only_shots, samples=samples)
    else:
        setup_preview_helpers()

    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"[fertig] gespeichert: {BLEND_OUT}")


if __name__ == "__main__":
    main()
