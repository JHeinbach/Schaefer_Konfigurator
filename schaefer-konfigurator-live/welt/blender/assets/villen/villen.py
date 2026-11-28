"""
SCHÄFER Produktwelt – Baustein „villen“: Moderne Designer-Villen mit echtem Smart-Home-Technikraum (NT Box)

Sammlungen (Boden Z = 0, Front -Y, 30×26 m bis 34×28 m Grundstücke, Poly Haven PBR, Infinity-Pools, Lochblech):
  - villa_horizon     (HERO-Aufschnitt mit `dach_villa_horizon` abnehmbar=True: zeigt echte `prod_nt_box_real` zuhause!)
  - villa_cantilever  (auskragendes Penthouse über Pool & Schieferterrasse)
  - villa_atrium      (U-förmige Hof-Villa mit reflektierendem Wasserbecken & Eichenfassade)
  - villa_hang        (3-stufige Terrassen-Villa mit Travertin & Panoramaglas)
  - villa_pavillon    (Mies'scher Glaspavillon mit flachem Kragdach & Bronze-Lochblech)

Aufruf:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/villen/villen.py
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent
sys.path.insert(0, str(ASSETS / "polyhaven"))
import pbr  # noqa: E402

PRODUKTE_BLEND = ASSETS / "produkte_real" / "produkte_real.blend"
REALGRAS_BLEND = ASSETS / "realgras" / "realgras.blend"
REALAUTO_BLEND = ASSETS / "realauto" / "realauto.blend"
BLEND_OUT = HERE / "villen.blend"
VORSCHAU_DIR = HERE / "vorschau"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0


def make_col(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c


def srgb(hex_str):
    h = hex_str.lstrip("#")
    vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals) + (1.0,)


def make_mat(name, hex_col, metallic=0.0, roughness=0.4, coat=0.0, emission=None, emit_str=0.0,
             transmission=0.0, alpha=1.0, ior=1.50):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(hex_col)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if transmission > 0.0 and "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if alpha < 1.0 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission and emit_str > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def build_palette():
    return {
        "putz_weiss": pbr.material("painted_plaster_wall", "v_putz_weiss", farbe="#F0EEE8", farb_anteil=0.92, rauheit=0.80, ersatz="#F0EEE8"),
        "beton_hell": pbr.material("concrete_panels", "v_beton_hell", farbe="#DCDAD4", farb_anteil=0.85, rauheit=0.70, ersatz="#DCDAD4"),
        "travertin": pbr.material("marble_01", "v_travertin", farbe="#E4DDD0", farb_anteil=0.85, rauheit=0.58, ersatz="#E4DDD0"),
        "holz_eiche": pbr.material("oak_wood_planks", "v_holz_eiche", farbe="#C59664", farb_anteil=0.85, rauheit=0.62, ersatz="#C59664"),
        "schiefer_weg": pbr.material("slate_driveway", "v_zufahrt", farbe="#54585D", farb_anteil=0.80, rauheit=0.75, ersatz="#54585D"),
        "schiefer_boden": pbr.material("slate_floor", "v_terrasse", farbe="#727578", farb_anteil=0.80, rauheit=0.68, ersatz="#727578"),
        "kies_dach": pbr.material("gravel_ground_01", "v_kies", farbe="#9A968E", farb_anteil=0.80, rauheit=0.90, ersatz="#9A968E"),
        "rasen": pbr.material("leafy_grass", "v_rasen", farbe="#6E9A44", farb_anteil=0.85, rauheit=0.90, ersatz="#6E9A44"),
        "anthrazit": make_mat("v_anthrazit", "#22262B", metallic=0.45, roughness=0.34),
        "bronze_loch": make_mat("v_bronze_lochblech", "#A8885C", metallic=0.86, roughness=0.28, coat=0.3),
        "alu_loch": make_mat("v_alu_lochblech", "#C4CACF", metallic=0.90, roughness=0.25),
        "glas_villa": pbr.glas("ph_fensterglas", toenung="#0c141c", innen_hell=0.14, licht_anteil=0.30, licht_staerke=0.52),
        "glas_panorama": pbr.glas_warm_laden("ph_ladenglas", staerke=0.55),
        "glas_klar": make_mat("v_glas_klar", "#EAF5F8", roughness=0.015, coat=0.95, transmission=0.95, alpha=0.26, ior=1.48),
        "pool_fliese": make_mat("v_pool_fliese", "#1B6B7C", roughness=0.26, coat=0.6),
        "pool_wasser": make_mat("v_pool_wasser", "#22C4D4", roughness=0.02, coat=1.0, emission="#1AAFC0", emit_str=0.42),
        "innen_wand": make_mat("v_innen_wand", "#F2F0EC", roughness=0.75),
        "sofa_stoff": make_mat("v_sofa_creme", "#D8D2C6", roughness=0.85),
        "hecke": make_mat("v_hecke", "#2E4E22", roughness=0.88),
        "licht_warm": make_mat("v_licht_warm", "#FFE2A8", emission="#FFC878", emit_str=12.0),
        "wallbox_led": make_mat("v_wallbox_led", "#00A8FF", emission="#00A8FF", emit_str=14.0),
        "pv": make_mat("v_pv", "#102038", metallic=0.4, roughness=0.15, coat=0.7),
    }


def add_box(bm, c, s, mi, rot_x=0.0, rot_y=0.0, rot_z=0.0):
    m = Matrix.Translation(Vector(c))
    if rot_z:
        m = m @ Matrix.Rotation(rot_z, 4, "Z")
    if rot_y:
        m = m @ Matrix.Rotation(rot_y, 4, "Y")
    if rot_x:
        m = m @ Matrix.Rotation(rot_x, 4, "X")
    m = m @ Matrix.Diagonal((s[0], s[1], s[2], 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    vs = set(res["verts"])
    for f in bm.faces:
        if all(v in vs for v in f.verts):
            f.material_index = mi


def add_lochblech_screen(bm, cx, cy, cz, w, h, thick=0.03, nx=6, nz=6, mi=0, axis="Y"):
    bw = w / (nx * 2.1)
    bh = h / (nz * 2.1)
    for ix in range(nx + 1):
        u = -w * 0.5 + ix * (w / nx)
        add_box(bm, (cx + u, cy, cz) if axis == "Y" else (cx, cy + u, cz),
                (bw, thick, h) if axis == "Y" else (thick, bw, h), mi)
    for iz in range(nz + 1):
        z = cz - h * 0.5 + iz * (h / nz)
        add_box(bm, (cx, cy, z),
                (w, thick, bh) if axis == "Y" else (thick, w, bh), mi)


def add_organic_hedge(bm, cx, cy, z0, length, width=0.58, height=1.0, mi=0, axis="X"):
    if axis == "X":
        add_box(bm, (cx, cy, z0 + height * 0.44), (length, width * 0.72, height * 0.88), mi)
    else:
        add_box(bm, (cx, cy, z0 + height * 0.44), (width * 0.72, length, height * 0.88), mi)
    step = 0.34
    n = max(3, int(length / step))
    for i in range(n):
        t = -length * 0.5 + (i + 0.5) * (length / n)
        jitter = ((i * 11) % 5 - 2) * 0.035
        ox = cx + (t if axis == "X" else jitter)
        oy = cy + (t if axis == "Y" else jitter)
        rx = width * 0.46 * (0.90 + 0.16 * ((i * 5) % 3) * 0.5)
        ry = (step * 0.78) if axis == "X" else rx
        rx_f = rx if axis == "Y" else (step * 0.78)
        rz = height * 0.42 * (0.90 + 0.14 * ((i * 7) % 3) * 0.5)
        m = Matrix.Translation((ox, oy, z0 + rz * 1.10)) @ Matrix.Diagonal((rx_f, ry, rz, 1.0))
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0, matrix=m)
        vs = set(res["verts"])
        for f in bm.faces:
            if all(v in vs for v in f.verts):
                f.material_index = mi
                f.smooth = True


def add_pool(bm, cx, cy, w, d, z_deck, mi_deck, mi_tile, mi_water, mi_light):
    """Infinity-Pool klar über Terrassenniveau mit Beckenrand, Fliesen & türkis leuchtendem Wasser."""
    # Beckenboden + erhöhte Beckenränder (z_deck + 0.05) + kristallklares Wasser oben drauf!
    add_box(bm, (cx, cy, z_deck + 0.015), (w + 0.55, d + 0.55, 0.05), mi_tile)
    for sy in (-1, 1):
        add_box(bm, (cx, cy + sy * (d * 0.5 + 0.15), z_deck + 0.035), (w + 0.6, 0.30, 0.11), mi_deck)
    for sx in (-1, 1):
        add_box(bm, (cx + sx * (w * 0.5 + 0.15), cy, z_deck + 0.035), (0.30, d, 0.11), mi_deck)
    add_box(bm, (cx, cy, z_deck + 0.045), (w - 0.04, d - 0.04, 0.06), mi_water)
    add_box(bm, (cx, cy + d * 0.5 - 0.05, z_deck + 0.075), (w - 0.4, 0.05, 0.04), mi_light)


def add_windowed_wall_band(bm, cx, cy, z0, h, W, D, bays_x, bays_y, mi_wall, mi_frame, mi_glass):
    wt = 0.24
    add_box(bm, (cx, cy, z0 + h * 0.5), (W - 0.42, D - 0.42, h - 0.04), mi_glass)
    h_sill, h_lintel = 0.18, 0.36
    h_win = h - h_sill - h_lintel
    z_win = z0 + h_sill + h_win * 0.5
    for sy in (-1, 1):
        yf = cy + sy * (D * 0.5 - wt * 0.5)
        add_box(bm, (cx, yf, z0 + h_sill * 0.5), (W, wt, h_sill), mi_wall)
        add_box(bm, (cx, yf, z0 + h - h_lintel * 0.5), (W, wt, h_lintel), mi_wall)
        step = (W - 2 * wt) / bays_x
        pw = step * 0.28
        for i in range(bays_x + 1):
            px = cx - (W * 0.5 - wt) + i * step
            add_box(bm, (px, yf, z_win), (pw if 0 < i < bays_x else wt * 1.4, wt, h_win + 0.02), mi_wall)
        for i in range(bays_x):
            wx = cx - (W * 0.5 - wt) + (i + 0.5) * step
            ww = step * 0.70
            add_box(bm, (wx, cy + sy * (D * 0.5 - 0.14), z_win), (0.06, 0.10, h_win), mi_frame)
    for sx in (-1, 1):
        xf = cx + sx * (W * 0.5 - wt * 0.5)
        add_box(bm, (xf, cy, z0 + h_sill * 0.5), (wt, D - 2 * wt, h_sill), mi_wall)
        add_box(bm, (xf, cy, z0 + h - h_lintel * 0.5), (wt, D - 2 * wt, h_lintel), mi_wall)
        step = (D - 2 * wt) / bays_y
        pw = step * 0.30
        for i in range(bays_y + 1):
            py = cy - (D * 0.5 - wt) + i * step
            add_box(bm, (xf, py, z_win), (wt, pw if 0 < i < bays_y else wt * 1.4, h_win + 0.02), mi_wall)


def finish_mesh(col, name, bm, mats_list, parent=None, bevel_w=0.02):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(me)
    bm.free()
    for m in mats_list:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    if bevel_w > 0:
        bev = o.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_w
        bev.segments = 1
        bev.limit_method = "ANGLE"
        bev.use_clamp_overlap = True
    if parent is not None:
        o.parent = parent
    col.objects.link(o)
    return o


def load_shared_libs():
    libs = {}
    if PRODUKTE_BLEND.exists():
        with bpy.data.libraries.load(str(PRODUKTE_BLEND), link=False) as (src, dst):
            dst.collections = [n for n in ("prod_nt_box_real",) if n in src.collections]
        for c in dst.collections:
            libs[c.name] = c
    if REALGRAS_BLEND.exists():
        with bpy.data.libraries.load(str(REALGRAS_BLEND), link=False) as (src, dst):
            dst.collections = [n for n in ("zierstrauch_1", "zierstrauch_2", "topfpflanze_design") if n in src.collections]
        for c in dst.collections:
            libs[c.name] = c
    if REALAUTO_BLEND.exists():
        with bpy.data.libraries.load(str(REALAUTO_BLEND), link=False) as (src, dst):
            dst.collections = [n for n in ("auto_coupe", "auto_suv", "auto_limousine") if n in src.collections]
        for c in dst.collections:
            libs[c.name] = c
    return libs


def place_copied_collection(src_col, dst_col, name_prefix, loc, rot_z=0.0, scale=1.0, parent=None):
    """Kopiert die Meshes einer Baustein-Sammlung direkt als Objekte in dst_col (unter Erhalt der relativen Lage)."""
    for idx, src in enumerate(src_col.all_objects):
        if src.type != "MESH":
            continue
        o = bpy.data.objects.new(f"{name_prefix}_{idx:02d}_{src.name}", src.data)
        ca, sa = math.cos(rot_z), math.sin(rot_z)
        lx, ly, lz = src.location.x * scale, src.location.y * scale, src.location.z * scale
        o.location = (loc[0] + ca * lx - sa * ly, loc[1] + sa * lx + ca * ly, loc[2] + lz)
        o.rotation_euler = (src.rotation_euler.x, src.rotation_euler.y, src.rotation_euler.z + rot_z)
        o.scale = (src.scale.x * scale, src.scale.y * scale, src.scale.z * scale)
        if parent is not None:
            o.parent = parent
        dst_col.objects.link(o)


def build_villa_horizon(pal, libs):
    """
    HERO VILLA (`villa_horizon`, 34 × 28 m Grundstück):
    - Erdgeschoss offen einsehbar unter abnehmbarem Obergeschoss/Dach (`dach_villa_horizon`, abnehmbar=True)!
    - Links: Designer-Wohnzimmer + offene Marmor-Küche + Kamin
    - Rechts: Smart-Home-Technikraum mit echter `prod_nt_box_real` (`villa_nt_box_*`) + Wallbox-Carport
    - Außen: Infinity-Pool, Eichen-Sonnendeck, SCHÄFER Bronze-Lochblech-Screens, Porsche GT3 RS
    """
    col = make_col("villa_horizon")
    W, D = 34.0, 28.0
    # 0:rasen, 1:schiefer_weg, 2:schiefer_boden, 3:holz_eiche, 4:putz_weiss, 5:travertin, 6:anthrazit,
    # 7:innen_wand, 8:sofa_stoff, 9:pool_fliese, 10:pool_wasser, 11:licht_warm, 12:wallbox_led, 13:hecke, 14:glas_klar
    mats_eg = [
        pal["rasen"], pal["schiefer_weg"], pal["schiefer_boden"], pal["holz_eiche"], pal["putz_weiss"],
        pal["travertin"], pal["anthrazit"], pal["innen_wand"], pal["sofa_stoff"], pal["pool_fliese"],
        pal["pool_wasser"], pal["licht_warm"], pal["wallbox_led"], pal["hecke"], pal["glas_klar"],
    ]
    bm = bmesh.new()
    # Grundstück Rasen + niedrige Naturstein-Einfassung + organische Hecken
    add_box(bm, (0, 0, 0.04), (W, D, 0.08), 0)
    add_box(bm, (-W * 0.5 + 0.15, 0, 0.24), (0.30, D, 0.36), 5)
    add_box(bm, (W * 0.5 - 0.15, 0, 0.24), (0.30, D, 0.36), 5)
    add_box(bm, (0, D * 0.5 - 0.15, 0.24), (W, 0.30, 0.36), 5)
    add_organic_hedge(bm, -W * 0.5 + 0.65, 0, 0.08, D - 1.5, width=0.65, height=1.15, mi=13, axis="Y")
    add_organic_hedge(bm, W * 0.5 - 0.65, 0, 0.08, D - 1.5, width=0.65, height=1.15, mi=13, axis="Y")
    add_organic_hedge(bm, 0, D * 0.5 - 0.65, 0.08, W - 2.0, width=0.65, height=1.15, mi=13, axis="X")

    # Schiefer-Zufahrt links (-X) zum Carport & Eingangsweg
    add_box(bm, (-11.8, -5.5, 0.09), (5.6, 16.8, 0.06), 1)
    add_box(bm, (-6.8, -9.8, 0.09), (3.8, 8.0, 0.06), 1)
    # Carport-Stahlstützen + Wallbox mit blauer Status-LED
    for cx, cy in ((-14.4, -4.5), (-14.4, 2.5), (-9.2, -4.5), (-9.2, 2.5)):
        add_box(bm, (cx, cy, 1.55), (0.14, 0.14, 3.0), 6)
    add_box(bm, (-8.85, -1.0, 1.35), (0.18, 0.34, 0.50), 6)
    add_box(bm, (-8.95, -1.0, 1.48), (0.04, 0.22, 0.04), 12)

    # Erhöhte Sonnenterrasse (X = -8.5..+11.5, Y = -11.5..+6.5, Z = 0.28)
    add_box(bm, (1.5, -5.0, 0.16), (20.2, 13.0, 0.24), 2)
    add_box(bm, (-1.0, -4.2, 0.29), (11.5, 5.2, 0.05), 3)
    # Infinity Pool im Südgarten (Y = -9.2, X = -6.5..+4.5)
    add_pool(bm, -1.0, -9.2, 10.6, 4.2, 0.28, 2, 9, 10, 11)
    # 2 Holz-Sonnenliegen mit cremefarbenen Polstern + Beistelltisch
    for lx in (5.6, 7.2):
        add_box(bm, (lx, -7.8, 0.42), (0.85, 2.05, 0.10), 3)
        add_box(bm, (lx, -7.8, 0.50), (0.76, 1.92, 0.08), 8)
        add_box(bm, (lx, -7.0, 0.72), (0.76, 0.65, 0.08), 8, rot_x=-0.52)

    # HAUPTHAUS ERDGESCHOSS (X = -8.5..+11.0, Y = -2.8..+6.2, Z = 0.28..3.58)
    # Wohn-/Küchenboden (Eiche) + Smart-Home-Technikraum-Boden (Schiefer hell)
    add_box(bm, (-1.6, 1.7, 0.31), (13.6, 8.8, 0.06), 3)
    add_box(bm, (8.0, 1.2, 0.31), (5.6, 7.6, 0.06), 2)
    # Außenwände Nord (+Y), West (-X) und Travertin-Trennwand zum Technikraum (X = 5.2)
    add_box(bm, (1.2, 6.1, 1.94), (19.6, 0.28, 3.30), 4)
    add_box(bm, (-8.4, 1.7, 1.94), (0.28, 9.0, 3.30), 5)
    add_box(bm, (10.9, 1.2, 1.94), (0.28, 7.8, 3.30), 4)
    add_box(bm, (5.2, 1.7, 1.94), (0.24, 8.6, 3.30), 7)
    # Boden-Decken-Panoramascheibe vorn (-Y) vor Wohnzimmer & Technikraum (klares Glas für freien Einblick!)
    add_box(bm, (-1.6, -2.7, 1.94), (13.2, 0.04, 3.20), 14)
    add_box(bm, (8.0, -2.6, 1.94), (5.4, 0.04, 3.20), 14)
    for sx in (-8.2, -4.8, -1.4, 2.0, 5.2, 8.0, 10.8):
        add_box(bm, (sx, -2.7, 1.94), (0.10, 0.14, 3.30), 6)

    # Wohnzimmer-Einrichtung (sichtbar im Aufschnitt!): Designer-Ecksofa, Teppich, Kaminwand, Couchtisch
    add_box(bm, (-4.8, 1.8, 0.35), (4.2, 3.2, 0.02), 8)
    add_box(bm, (-5.4, 2.8, 0.56), (3.4, 1.05, 0.42), 8)
    add_box(bm, (-5.4, 3.2, 0.86), (3.4, 0.25, 0.38), 8)
    add_box(bm, (-6.6, 1.6, 0.56), (1.05, 2.4, 0.42), 8)
    add_box(bm, (-4.5, 1.5, 0.50), (1.3, 0.85, 0.22), 5)
    # Kamin / Medienwand
    add_box(bm, (-2.2, 5.65, 1.65), (2.4, 0.48, 2.6), 5)
    add_box(bm, (-2.2, 5.38, 0.72), (1.2, 0.12, 0.45), 11)
    # Marmor-Kücheninsel & Esstisch (Mitte-Rechts)
    add_box(bm, (2.2, 3.8, 0.78), (3.2, 1.15, 0.90), 5)
    add_box(bm, (2.2, 0.2, 1.08), (2.4, 1.05, 0.06), 3)
    for lx in (1.2, 3.2):
        add_box(bm, (lx, 0.2, 0.68), (0.08, 0.8, 0.74), 6)

    # Smart-Home Technikraum Ausstattung: Server-Podest, Kabelkanal, Beleuchtung über der NT Box!
    add_box(bm, (8.0, 4.78, 2.45), (3.4, 0.14, 0.12), 11)  # LED-Voute über der SCHÄFER NT Box
    add_box(bm, (8.0, 4.55, 0.72), (2.8, 0.62, 0.78), 7)   # Lowboard/Patchfeld-Konsole darunter
    add_box(bm, (6.5, 4.65, 1.55), (0.35, 0.18, 1.40), 6)   # Batteriespeicher / Wechselrichter

    # Garten-Pollerleuchten
    for gx, gy in ((-8.2, -10.8), (-4.0, -11.8), (4.8, -11.8), (11.2, -8.5)):
        add_box(bm, (gx, gy, 0.42), (0.12, 0.12, 0.75), 6)
        add_box(bm, (gx, gy, 0.74), (0.10, 0.10, 0.10), 11)

    finish_mesh(col, "villa_horizon_eg", bm, mats_eg, bevel_w=0.015)

    # SCHÄFER LOCHBLECH PRIVACY SCREENS (separate benannte Meshes für ANKER `villen_horizon__villa_lochblech*`)
    bm_lb = bmesh.new()
    add_lochblech_screen(bm_lb, -14.5, -1.0, 1.55, 6.2, 2.8, 0.03, 12, 6, 0, axis="X")
    add_lochblech_screen(bm_lb, 9.5, -5.5, 1.55, 4.2, 2.5, 0.03, 9, 6, 0, axis="Y")
    finish_mesh(col, "villa_lochblech_screens", bm_lb, [pal["bronze_loch"]], bevel_w=0.0)

    # ECHTE SCHÄFER NT BOX (`prod_nt_box_real`) im Technikraum an der Rückwand (Y = 4.55, Z = 1.38)!
    if "prod_nt_box_real" in libs:
        place_copied_collection(
            libs["prod_nt_box_real"], col, "villa_nt_box",
            loc=(8.0, 4.50, 1.38), rot_z=0.0, scale=1.35,
        )

    # Sträucher, Topfpflanzen & geparkter Porsche GT3 RS (`auto_coupe`) in der Einfahrt
    if "zierstrauch_1" in libs:
        for i, loc in enumerate([(-15.2, -11.5, 0.08), (13.2, -11.0, 0.08), (13.2, 4.5, 0.08)]):
            place_copied_collection(libs["zierstrauch_1"], col, f"vh_strauch_{i}", loc, rot_z=i * 1.3, scale=1.0)
    if "topfpflanze_design" in libs:
        for i, loc in enumerate([(-7.8, -3.4, 0.28), (5.0, -3.4, 0.28)]):
            place_copied_collection(libs["topfpflanze_design"], col, f"vh_topf_{i}", loc, scale=1.1)
    if "auto_coupe" in libs:
        place_copied_collection(libs["auto_coupe"], col, "vh_porsche", loc=(-11.8, -5.6, 0.12), rot_z=math.radians(5))

    # --- ABNEHMBARES OBERGESCHOSS & FLACHDACH (`dach_villa_horizon`, abnehmbar=True) ---
    dach = bpy.data.objects.new("dach_villa_horizon", None)
    dach.empty_display_type = "PLAIN_AXES"
    dach.empty_display_size = 1.5
    dach.location = (0.0, 0.0, 3.60)
    dach["abnehmbar"] = True
    col.objects.link(dach)

    bm_og = bmesh.new()
    # Kragende EG-Decke / OG-Terrassenplatte + Carportdach über Westflügel (alles in Z_rel = 0..3.6)
    add_box(bm_og, (-1.2, 1.5, 0.16), (25.5, 11.4, 0.32), 0)       # kragendes Betondach EG/Carport
    add_box(bm_og, (-1.2, 1.5, -0.02), (25.2, 11.0, 0.04), 1)      # warme Eichen-Untersicht!
    # Auskragender OG-Körper (X = -8.2..+4.8, Y = -2.2..+5.8) → Technikraum (+5.2..+11.0) bleibt eingeschossig frei!
    add_windowed_wall_band(bm_og, -1.7, 1.8, 0.32, 3.0, 13.0, 8.0, 3, 2, mi_wall=0, mi_frame=2, mi_glass=3)
    # Bronzefarbenes Lochblech-Schiebepanel im OG
    add_lochblech_screen(bm_og, -5.2, -2.35, 1.82, 3.4, 2.8, 0.03, 7, 6, 4)
    # Dachterrassen-Glasbrüstung über dem Technikraum (+5.2..+11.2)
    add_box(bm_og, (8.2, -3.9, 0.82), (6.0, 0.05, 0.96), 5)
    add_box(bm_og, (11.2, 1.5, 0.82), (0.05, 10.8, 0.96), 5)
    # Flachdach + Kies + PV auf dem OG
    add_box(bm_og, (-1.7, 1.8, 3.45), (13.8, 8.8, 0.28), 2)
    add_box(bm_og, (-1.7, 1.8, 3.55), (12.8, 7.8, 0.12), 6)
    for px in (-4.8, 0.5):
        add_box(bm_og, (px, 1.8, 3.74), (3.8, 1.8, 0.08), 7, rot_x=0.22)
    finish_mesh(col, "dach_villa_horizon_koerper", bm_og, [
        pal["beton_hell"], pal["holz_eiche"], pal["anthrazit"], pal["glas_villa"],
        pal["bronze_loch"], pal["glas_klar"], pal["kies_dach"], pal["pv"],
    ], parent=dach, bevel_w=0.02)
    return col


def build_standard_villa(name, style, pal, libs):
    """Baut 4 individuelle moderne Architekten-Villen (cantilever, atrium, hang, pavillon)."""
    col = make_col(name)
    W, D = 32.0, 26.0
    mats = [
        pal["rasen"], pal["schiefer_weg"], pal["schiefer_boden"], pal["holz_eiche"],
        pal["putz_weiss"], pal["travertin"], pal["anthrazit"], pal["glas_villa"],
        pal["glas_panorama"], pal["bronze_loch"], pal["alu_loch"], pal["pool_fliese"],
        pal["pool_wasser"], pal["licht_warm"], pal["hecke"], pal["kies_dach"],
    ]
    bm = bmesh.new()
    add_box(bm, (0, 0, 0.04), (W, D, 0.08), 0)
    add_organic_hedge(bm, -W * 0.5 + 0.6, 0, 0.08, D - 1.5, width=0.65, height=1.1, mi=14, axis="Y")
    add_organic_hedge(bm, W * 0.5 - 0.6, 0, 0.08, D - 1.5, width=0.65, height=1.1, mi=14, axis="Y")
    add_organic_hedge(bm, 0, D * 0.5 - 0.6, 0.08, W - 1.5, width=0.65, height=1.1, mi=14, axis="X")
    add_box(bm, (-10.8, -6.0, 0.09), (5.0, 14.0, 0.06), 1)
    add_box(bm, (1.0, -4.5, 0.16), (18.5, 11.5, 0.24), 2)
    add_pool(bm, -0.5, -8.5, 9.2, 3.8, 0.28, 2, 11, 12, 13)

    if style == "cantilever":
        add_windowed_wall_band(bm, -1.0, 2.0, 0.28, 3.3, 15.0, 9.0, 3, 2, 5, 6, 8)
        add_box(bm, (-0.5, 1.5, 3.72), (17.5, 10.6, 0.30), 6)
        add_box(bm, (-0.5, 1.5, 3.55), (17.2, 10.2, 0.05), 3)
        add_windowed_wall_band(bm, 1.5, 1.8, 3.88, 3.1, 12.5, 8.4, 3, 2, 4, 6, 7)
        add_box(bm, (1.5, 1.8, 7.12), (13.4, 9.2, 0.30), 6)
        add_lochblech_screen(bm, -6.5, -2.5, 5.4, 3.0, 2.8, 0.03, 6, 6, 9)
    elif style == "atrium":
        # U-förmiges Eichen- & Putz-Atrium um einen geschützten Gartenhof
        add_windowed_wall_band(bm, 0.0, 5.2, 0.28, 3.4, 18.0, 5.5, 4, 1, 3, 6, 8)
        add_windowed_wall_band(bm, -6.5, 0.2, 0.28, 3.4, 5.2, 9.5, 1, 2, 4, 6, 7)
        add_windowed_wall_band(bm, 6.5, 0.2, 0.28, 3.4, 5.2, 9.5, 1, 2, 4, 6, 7)
        add_box(bm, (0.0, 5.2, 3.80), (18.8, 6.2, 0.28), 6)
        add_box(bm, (-6.5, 0.2, 3.80), (5.8, 10.0, 0.28), 6)
        add_box(bm, (6.5, 0.2, 3.80), (5.8, 10.0, 0.28), 6)
        add_lochblech_screen(bm, 0.0, -3.5, 1.9, 6.4, 3.1, 0.03, 12, 6, 10)
    elif style == "hang":
        # 3 kaskadierende Travertin-Terrassengeschosse
        add_windowed_wall_band(bm, 0.0, 2.5, 0.28, 3.2, 18.0, 10.0, 4, 2, 5, 6, 8)
        add_box(bm, (0.0, 2.5, 3.55), (18.6, 10.6, 0.22), 3)
        add_windowed_wall_band(bm, -1.0, 3.6, 3.66, 3.1, 14.5, 8.2, 3, 2, 4, 6, 7)
        add_box(bm, (-1.0, 3.6, 6.82), (15.0, 8.6, 0.22), 6)
        add_windowed_wall_band(bm, 1.5, 4.8, 6.92, 2.9, 9.0, 6.2, 2, 1, 4, 6, 7)
        add_box(bm, (1.5, 4.8, 9.95), (9.6, 6.8, 0.26), 6)
        add_lochblech_screen(bm, 5.5, 0.2, 5.1, 4.0, 2.7, 0.03, 8, 6, 9)
    else:  # pavillon
        add_windowed_wall_band(bm, 0.0, 1.5, 0.28, 3.8, 18.5, 10.5, 5, 3, 5, 6, 8)
        add_box(bm, (0.0, 1.5, 4.22), (21.5, 13.0, 0.34), 4)
        add_box(bm, (0.0, 1.5, 4.04), (21.0, 12.6, 0.05), 3)
        add_box(bm, (0.0, 1.5, 4.44), (19.5, 11.2, 0.14), 15)
        add_lochblech_screen(bm, -6.5, -4.5, 2.1, 4.8, 3.6, 0.03, 10, 7, 9)

    finish_mesh(col, f"{name}_koerper", bm, mats, bevel_w=0.015)

    if "zierstrauch_2" in libs:
        for i, loc in enumerate([(-14.2, -10.2, 0.08), (12.2, -10.2, 0.08)]):
            place_copied_collection(libs["zierstrauch_2"], col, f"{name}_str_{i}", loc, rot_z=i * 1.6, scale=1.0)
    car_key = "auto_suv" if style in ("cantilever", "hang") else "auto_limousine"
    if car_key in libs:
        place_copied_collection(libs[car_key], col, f"{name}_pkw", loc=(-10.8, -6.2, 0.12), rot_z=math.radians(-4))
    return col


def build_all():
    clear_scene()
    pal = build_palette()
    libs = load_shared_libs()

    build_villa_horizon(pal, libs)
    build_standard_villa("villa_cantilever", "cantilever", pal, libs)
    build_standard_villa("villa_atrium", "atrium", pal, libs)
    build_standard_villa("villa_hang", "hang", pal, libs)
    build_standard_villa("villa_pavillon", "pavillon", pal, libs)

    # Hilfs-Sammlungen für `load_shared_libs` wieder entfernen
    for k in list(libs.keys()):
        c = bpy.data.collections.get(k)
        if c and c.name not in ("villa_horizon", "villa_cantilever", "villa_atrium", "villa_hang", "villa_pavillon"):
            for o in list(c.objects):
                bpy.data.objects.remove(o, do_unlink=True)
            bpy.data.collections.remove(c)

    bpy.ops.outliner.orphans_purge(do_recursive=True)
    for img in bpy.data.images:
        if img.filepath and not img.packed_file and not img.name.startswith("ph:"):
            try:
                img.pack()
            except RuntimeError:
                pass
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT), compress=True)

    print("=== VILLEN SUMMARY ===")
    for col in bpy.data.collections:
        tris = sum(len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
        print(f"  {col.name}: objs={len(col.all_objects)} polys={tris}")

    render_previews()


def render_previews():
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    hilfe = make_col("_hilfe")

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=240.0)
    me = bpy.data.meshes.new("_boden")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(make_mat("_boden_mat", "#54683a", roughness=0.9))
    hilfe.objects.link(bpy.data.objects.new("_boden", me))

    sun = bpy.data.lights.new("_sun", "SUN")
    sun.energy = 3.2
    sun.color = (1.0, 0.90, 0.76)
    so = bpy.data.objects.new("_sun", sun)
    so.rotation_euler = (math.radians(56), 0.0, math.radians(38))
    hilfe.objects.link(so)

    world = bpy.data.worlds.new("_w")
    world.use_nodes = True
    sky = world.node_tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    world.node_tree.links.new(sky.outputs["Color"], world.node_tree.nodes["Background"].inputs["Color"])
    sc.world = world

    cam_d = bpy.data.cameras.new("_cam")
    cam_d.lens = 40
    cam = bpy.data.objects.new("_cam", cam_d)
    hilfe.objects.link(cam)
    sc.camera = cam

    sc.render.engine = "CYCLES"
    sc.cycles.device = "GPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
    except Exception:
        pass
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 1600
    sc.render.resolution_y = 1000

    vl_children = bpy.context.view_layer.layer_collection.children
    all_cols = [c for c in bpy.data.collections if c.name != "_hilfe"]

    # 1. villa_horizon Außenansicht
    for c in all_cols:
        if c.name in vl_children:
            vl_children[c.name].exclude = (c.name != "villa_horizon")
    cam.location = (22.0, -32.0, 16.0)
    cam.rotation_euler = (Vector((0.0, 0.0, 2.5)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(VORSCHAU_DIR / "villa_horizon_aussen.png")
    bpy.ops.render.render(write_still=True)

    # 2. villa_horizon Aufschnitt (Dach ab -> Blick in Wohnraum & Technikraum mit SCHÄFER NT Box!)
    dach = bpy.data.objects.get("dach_villa_horizon")
    if dach:
        dach.hide_render = True
        for ch in dach.children_recursive:
            ch.hide_render = True
    cam_d.lens = 45
    cam.location = (13.0, -18.0, 14.5)
    cam.rotation_euler = (Vector((2.5, 1.5, 1.4)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(VORSCHAU_DIR / "villa_horizon_aufschnitt.png")
    bpy.ops.render.render(write_still=True)
    if dach:
        dach.hide_render = False
        for ch in dach.children_recursive:
            ch.hide_render = False

    # 3. Villen-Straße Übersicht (alle 5 Villen nebeneinander)
    for c in all_cols:
        if c.name in vl_children:
            vl_children[c.name].exclude = True
    xs = [-70, -35, 0, 35, 70]
    names = ["villa_cantilever", "villa_horizon", "villa_atrium", "villa_hang", "villa_pavillon"]
    for n, x in zip(names, xs):
        o = bpy.data.objects.new("prev_" + n, None)
        o.instance_type = "COLLECTION"
        o.instance_collection = bpy.data.collections[n]
        o.location = (x, 0.0, 0.0)
        hilfe.objects.link(o)
    cam_d.lens = 42
    cam.location = (38.0, -112.0, 56.0)
    cam.rotation_euler = (Vector((0.0, 0.0, 3.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(VORSCHAU_DIR / "villen_galerie.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_all()
