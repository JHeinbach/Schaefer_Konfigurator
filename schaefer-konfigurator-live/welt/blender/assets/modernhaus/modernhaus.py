"""
SCHÄFER Produktwelt – Baustein „modernhaus“: Moderne, durchdachte Architektur (MFH, Eckhaus, Reihenhäuser, EFH, Büro)

Sammlungen (Boden Z = 0, Front -Y, echte Öffnungen/Leibungen, Fotomaterialien aus Poly Haven, beleuchtete Fenster, Lochblech):
  - modern_mfh_1, modern_mfh_2, modern_mfh_3, modern_mfh_4
  - modern_eckhaus_1 (geschwungene runde Ecke + Laden-EG)
  - modern_reihe_1     (4 versetzte Architekten-Reihenhäuser mit Holzterrassen & Gärten)
  - modern_efh_1       (Bauhaus-Kubus Putz & Eiche mit Carport & Garten)
  - modern_efh_2       (Schiefer-Satteldach ohne Dachüberstand, Wintergarten & Lochblech-Carport)
  - modern_buero_1     (Holz-Hybrid-Bürobau mit Lochblech-Sonnenschutz & Dachterrasse)

Aufruf:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/modernhaus/modernhaus.py
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent
sys.path.insert(0, str(ASSETS / "polyhaven"))
import pbr  # noqa: E402

REALGRAS_BLEND = ASSETS / "realgras" / "realgras.blend"
BLEND_OUT = HERE / "modernhaus.blend"
JSON_OUT = HERE / "modernhaus.json"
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


def make_mat(name, hex_col, metallic=0.0, roughness=0.45, coat=0.0, emission=None, emit_str=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(hex_col)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission and emit_str > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def build_palette():
    return {
        "putz_weiss": pbr.material("painted_plaster_wall", "mh_putz_weiss", farbe="#ECEAE4", farb_anteil=0.92, rauheit=0.82, ersatz="#ECEAE4"),
        "putz_warm": pbr.material("beige_wall_001", "mh_putz_warm", farbe="#E4D9C8", farb_anteil=0.85, rauheit=0.85, ersatz="#E4D9C8"),
        "putz_grau": pbr.material("grey_plaster", "mh_putz_grau", farbe="#B8BCB8", farb_anteil=0.80, rauheit=0.84, ersatz="#B8BCB8"),
        "klinker_dunkel": pbr.material("brick_wall_003", "mh_klinker_dunkel", farbe="#5C524E", farb_anteil=0.75, rauheit=0.85, ersatz="#5C524E"),
        "klinker_rot": pbr.material("red_brick_03", "mh_klinker_rot", farbe="#A46B58", farb_anteil=0.70, rauheit=0.82, ersatz="#A46B58"),
        "beton_hell": pbr.material("concrete_panels", "mh_beton_hell", farbe="#D6D5D0", farb_anteil=0.85, rauheit=0.72, ersatz="#D6D5D0"),
        "holz_eiche": pbr.material("oak_wood_planks", "mh_holz_eiche", farbe="#C59868", farb_anteil=0.85, rauheit=0.65, ersatz="#C59868"),
        "schiefer_dach": pbr.material("roof_slates_02", "mh_schiefer", farbe="#3E444A", farb_anteil=0.85, rauheit=0.58, ersatz="#3E444A"),
        "schiefer_weg": pbr.material("slate_driveway", "mh_zufahrt", farbe="#62666A", farb_anteil=0.75, rauheit=0.78, ersatz="#62666A"),
        "kies_dach": pbr.material("gravel_ground_01", "mh_dachkies", farbe="#9A968E", farb_anteil=0.80, rauheit=0.90, ersatz="#9A968E"),
        "rasen": pbr.material("leafy_grass", "mh_rasen", farbe="#6B9442", farb_anteil=0.85, rauheit=0.90, ersatz="#6B9442"),
        "anthrazit": make_mat("mh_anthrazit", "#24292E", metallic=0.45, roughness=0.35),
        "bronze": make_mat("mh_bronze", "#9A7B56", metallic=0.82, roughness=0.32),
        "lochblech": make_mat("mh_lochblech_alu", "#BDC4C8", metallic=0.88, roughness=0.28),
        "glas_wohn": pbr.glas("ph_fensterglas", toenung="#18242e", innen_hell=0.16, licht_anteil=0.36, licht_staerke=2.6),
        "glas_laden": pbr.glas_warm_laden("ph_ladenglas", staerke=2.1),
        "glas_bruestung": make_mat("mh_bruestung_glas", "#1A2A34", metallic=0.0, roughness=0.03, coat=0.95),
        "hecke": make_mat("mh_hecke", "#304F24", roughness=0.88),
        "pv": make_mat("mh_pv", "#12243E", metallic=0.4, roughness=0.14, coat=0.7),
        "schaefer_blau": make_mat("mh_blau", "#008BD0", roughness=0.35),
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


def add_lochblech_screen(bm, cx, cy, cz, w, h, thick=0.03, nx=5, nz=5, mi=0, axis="Y"):
    """Echtes 3D-gelochtes SCHÄFER-Lochblech-Sichtschutz-/Sonnenschutzpanel."""
    bw = w / (nx * 2.1)
    bh = h / (nz * 2.1)
    for ix in range(nx + 1):
        u = -w * 0.5 + ix * (w / nx)
        if axis == "Y":
            add_box(bm, (cx + u, cy, cz), (bw, thick, h), mi)
        else:
            add_box(bm, (cx, cy + u, cz), (thick, bw, h), mi)
    for iz in range(nz + 1):
        z = cz - h * 0.5 + iz * (h / nz)
        if axis == "Y":
            add_box(bm, (cx, cy, z), (w, thick, bh), mi)
        else:
            add_box(bm, (cx, cy, z), (thick, w, bh), mi)


def add_windowed_storey(bm, cx, cy, z0, h_floor, W, D, bays_x, bays_y,
                        mi_wall, mi_frame, mi_glass, mi_sill,
                        h_sill=0.22, h_lintel=0.45, bays_ratio=0.62,
                        open_front=True, open_back=True, open_sides=True):
    """
    Baut ein echtes Geschoss mit ZURÜCKGESETZTEM Glaskern (0.22 m Leibungstiefe!)
    und echten Außenwand-Pfeilern, Brüstungen und Stürzen rund um die Fensteröffnungen.
    So ist jedes Fenster tief, plastisch und niemals von einer Wandbox verdeckt!
    """
    wt = 0.24
    # 1) Zurückgesetzter verglaster Innenkern (inset 0.22 m rundum)
    add_box(bm, (cx, cy, z0 + h_floor * 0.5), (W - 0.44, D - 0.44, h_floor - 0.04), mi_glass)

    h_win = h_floor - h_sill - h_lintel
    z_win = z0 + h_sill + h_win * 0.5

    def add_wall_y(y_face, norm_s, n_bays, do_open):
        y_c = y_face - norm_s * (wt * 0.5)
        if not do_open or n_bays <= 0:
            add_box(bm, (cx, y_c, z0 + h_floor * 0.5), (W, wt, h_floor), mi_wall)
            return
        # Brüstung unten & Sturz oben durchlaufend
        if h_sill > 0.02:
            add_box(bm, (cx, y_c, z0 + h_sill * 0.5), (W, wt, h_sill), mi_wall)
        if h_lintel > 0.02:
            add_box(bm, (cx, y_c, z0 + h_floor - h_lintel * 0.5), (W, wt, h_lintel), mi_wall)
        # Fensterbucht-Aufteilung über die Wandbreite
        span = W - 2.0 * wt
        step = span / n_bays
        win_w = step * bays_ratio
        pier_w = step * (1.0 - bays_ratio)
        # Eckpfeiler
        add_box(bm, (cx - W * 0.5 + wt + pier_w * 0.25, y_c, z_win), (pier_w * 0.5 + wt, wt, h_win + 0.02), mi_wall)
        add_box(bm, (cx + W * 0.5 - wt - pier_w * 0.25, y_c, z_win), (pier_w * 0.5 + wt, wt, h_win + 0.02), mi_wall)
        for i in range(1, n_bays):
            px = cx - span * 0.5 + i * step
            add_box(bm, (px, y_c, z_win), (pier_w, wt, h_win + 0.02), mi_wall)
        # Fensterrahmen, Mittelpfosten & Fensterbank IM echten Fensterloch!
        y_fr = y_face - norm_s * 0.14
        for i in range(n_bays):
            wx = cx - span * 0.5 + (i + 0.5) * step
            add_box(bm, (wx - win_w * 0.5 + 0.03, y_fr, z_win), (0.06, 0.10, h_win), mi_frame)
            add_box(bm, (wx + win_w * 0.5 - 0.03, y_fr, z_win), (0.06, 0.10, h_win), mi_frame)
            add_box(bm, (wx, y_fr, z0 + h_sill + h_win - 0.03), (win_w, 0.10, 0.06), mi_frame)
            add_box(bm, (wx, y_fr, z0 + h_sill + 0.03), (win_w, 0.10, 0.06), mi_frame)
            if win_w > 1.35:
                add_box(bm, (wx, y_fr, z_win), (0.055, 0.09, h_win), mi_frame)
            add_box(bm, (wx, y_face - norm_s * 0.04, z0 + h_sill - 0.025), (win_w + 0.10, 0.16, 0.05), mi_sill)

    def add_wall_x(x_face, norm_s, n_bays, do_open):
        x_c = x_face - norm_s * (wt * 0.5)
        if not do_open or n_bays <= 0:
            add_box(bm, (x_c, cy, z0 + h_floor * 0.5), (wt, D - 2.0 * wt, h_floor), mi_wall)
            return
        d_in = D - 2.0 * wt
        if h_sill > 0.02:
            add_box(bm, (x_c, cy, z0 + h_sill * 0.5), (wt, d_in, h_sill), mi_wall)
        if h_lintel > 0.02:
            add_box(bm, (x_c, cy, z0 + h_floor - h_lintel * 0.5), (wt, d_in, h_lintel), mi_wall)
        step = d_in / n_bays
        win_w = step * (bays_ratio * 0.85)
        pier_w = step - win_w
        add_box(bm, (x_c, cy - d_in * 0.5 + pier_w * 0.25, z_win), (wt, pier_w * 0.5, h_win + 0.02), mi_wall)
        add_box(bm, (x_c, cy + d_in * 0.5 - pier_w * 0.25, z_win), (wt, pier_w * 0.5, h_win + 0.02), mi_wall)
        for i in range(1, n_bays):
            py = cy - d_in * 0.5 + i * step
            add_box(bm, (x_c, py, z_win), (wt, pier_w, h_win + 0.02), mi_wall)
        x_fr = x_face - norm_s * 0.14
        for i in range(n_bays):
            wy = cy - d_in * 0.5 + (i + 0.5) * step
            add_box(bm, (x_fr, wy - win_w * 0.5 + 0.03, z_win), (0.10, 0.06, h_win), mi_frame)
            add_box(bm, (x_fr, wy + win_w * 0.5 - 0.03, z_win), (0.10, 0.06, h_win), mi_frame)
            add_box(bm, (x_fr, wy, z0 + h_sill + h_win - 0.03), (0.10, win_w, 0.06), mi_frame)
            add_box(bm, (x_fr, wy, z0 + h_sill + 0.03), (0.10, win_w, 0.06), mi_frame)
            add_box(bm, (x_face - norm_s * 0.04, wy, z0 + h_sill - 0.025), (0.16, win_w + 0.10, 0.05), mi_sill)

    add_wall_y(cy - D * 0.5, -1, bays_x, open_front)
    add_wall_y(cy + D * 0.5, 1, bays_x, open_back)
    add_wall_x(cx - W * 0.5, -1, bays_y, open_sides)
    add_wall_x(cx + W * 0.5, 1, bays_y, open_sides)


def add_balcony(bm, cx, cy, z, w, d, mi_slab, mi_wood, mi_rail, mi_glass, lochblech_mi=None, front_sign=-1):
    """Kragender moderner Balkon mit Holz-Untersicht, Glas-/Lochblech-Brüstung & Schiebeladen."""
    add_box(bm, (cx, cy + front_sign * d * 0.5, z), (w, d, 0.20), mi_slab)
    add_box(bm, (cx, cy + front_sign * d * 0.5, z - 0.10), (w - 0.06, d - 0.06, 0.04), mi_wood)
    by = cy + front_sign * (d - 0.04)
    add_box(bm, (cx, by, z + 0.56), (w - 0.08, 0.04, 0.96), mi_glass)
    add_box(bm, (cx, by, z + 1.05), (w, 0.07, 0.05), mi_rail)
    for sx in (-1, 1):
        add_box(bm, (cx + sx * (w * 0.5 - 0.03), cy + front_sign * d * 0.5, z + 0.56), (0.04, d, 0.96), mi_glass)
        add_box(bm, (cx + sx * (w * 0.5 - 0.03), cy + front_sign * d * 0.5, z + 1.05), (0.07, d, 0.05), mi_rail)
    if lochblech_mi is not None:
        add_lochblech_screen(bm, cx + w * 0.34, by - front_sign * 0.05, z + 1.45, w * 0.28, 2.45, 0.025, 4, 7, lochblech_mi)


def add_organic_hedge(bm, cx, cy, z0, length, width=0.58, height=1.05, mi=0, axis="X"):
    """Organische, dicht geschlossene Gartenhecke aus geformtem Kern und unregelmäßigen Blattpolstern."""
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
        rx = width * 0.46 * (0.90 + 0.16 * ((i * 7) % 3) * 0.5)
        ry = (step * 0.78) if axis == "X" else rx
        rx_f = rx if axis == "Y" else (step * 0.78)
        rz = height * 0.42 * (0.90 + 0.14 * ((i * 5) % 3) * 0.5)
        m = Matrix.Translation((ox, oy, z0 + rz * 1.10)) @ Matrix.Diagonal((rx_f, ry, rz, 1.0))
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0, matrix=m)
        vs = set(res["verts"])
        for f in bm.faces:
            if all(v in vs for v in f.verts):
                f.material_index = mi
                f.smooth = True


def finish_building(col, name, bm, mats_list, bevel_w=0.025):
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
        bev.angle_limit = math.radians(30)
        bev.use_clamp_overlap = True
    col.objects.link(o)
    return o


def load_realgras_shrubs():
    """Lädt zierstrauch_1 und topfpflanze_design als Mesh-Prototypen aus realgras.blend."""
    if not REALGRAS_BLEND.exists():
        return {}
    out = {}
    with bpy.data.libraries.load(str(REALGRAS_BLEND), link=False) as (src, dst):
        dst.collections = [n for n in ("zierstrauch_1", "topfpflanze_design") if n in src.collections]
    for c in dst.collections:
        out[c.name] = c
    return out


def place_col_meshes_into(src_col, target_col, name_prefix, loc, rot_z=0.0, scale=1.0):
    for idx, src in enumerate(src_col.all_objects):
        if src.type != "MESH":
            continue
        o = bpy.data.objects.new(f"{name_prefix}_{idx}", src.data)
        o.location = loc
        o.rotation_euler = (0.0, 0.0, rot_z)
        o.scale = (scale, scale, scale)
        target_col.objects.link(o)


def build_mfh_1(pal):
    """modern_mfh_1 (18 × 14 m, 5 Geschosse, Staffelgeschoss, echte Fensterleibungen, Lochblech-Balkone, Laden-EG)."""
    col = make_col("modern_mfh_1")
    bm = bmesh.new()
    # 0: putz_weiss, 1: holz_eiche, 2: anthrazit, 3: glas_wohn, 4: glas_laden, 5: lochblech, 6: glas_bruestung, 7: kies_dach, 8: pv, 9: hecke
    W, D = 18.0, 14.0
    # EG (0..3.8 m): große beleuchtete Laden-/Café-Glasfront mit Eichenpfeilern & Vordach
    add_windowed_storey(bm, 0, 0.2, 0.0, 3.8, W - 0.4, D - 0.6, 4, 2,
                        mi_wall=0, mi_frame=2, mi_glass=4, mi_sill=2, h_sill=0.10, h_lintel=0.45, bays_ratio=0.78)
    add_box(bm, (0, -D * 0.5 - 0.45, 3.65), (W + 0.4, 1.3, 0.22), 2)
    # 3 Regelgeschosse mit echten tiefen Fenstern & Lochblech-Schiebeläden
    for g in range(3):
        z0 = 3.8 + g * 3.2
        add_windowed_storey(bm, 0, 0, z0 + 0.12, 3.06, W, D, 5, 3,
                            mi_wall=0, mi_frame=2, mi_glass=3, mi_sill=2, h_sill=0.22, h_lintel=0.38, bays_ratio=0.64)
        add_box(bm, (0, 0, z0 + 0.06), (W + 0.16, D + 0.16, 0.14), 2)
        bx = -4.2 if g % 2 == 0 else 4.2
        add_balcony(bm, bx, -D * 0.5, z0 + 0.12, 5.4, 1.5, 0, 1, 2, 6, lochblech_mi=5, front_sign=-1)
        add_balcony(bm, -bx, D * 0.5, z0 + 0.12, 5.4, 1.5, 0, 1, 2, 6, lochblech_mi=5, front_sign=1)
    # Staffelgeschoss (Penthouse in Eiche, 13.4..16.6 m)
    add_windowed_storey(bm, -1.2, 0.8, 13.4, 3.2, W - 4.4, D - 3.6, 3, 2,
                        mi_wall=1, mi_frame=2, mi_glass=3, mi_sill=2, h_sill=0.18, h_lintel=0.40, bays_ratio=0.68)
    # Dachterrassen-Glasbrüstung mit Handlauf & Endpfosten
    add_box(bm, (0, -D * 0.5 + 0.18, 13.92), (W - 0.4, 0.04, 0.96), 6)
    add_box(bm, (0, -D * 0.5 + 0.18, 14.42), (W - 0.3, 0.07, 0.05), 2)
    for px_b in (-W * 0.5 + 0.2, -3.0, 3.0, W * 0.5 - 0.2):
        add_box(bm, (px_b, -D * 0.5 + 0.18, 13.92), (0.07, 0.07, 1.0), 2)
    add_organic_hedge(bm, 4.8, -4.5, 13.45, 4.6, width=0.95, height=0.65, mi=9, axis="X")
    # Flachdach + Attika + Kies + PV
    add_box(bm, (-1.2, 0.8, 16.75), (W - 4.1, D - 3.3, 0.35), 2)
    add_box(bm, (-1.2, 0.8, 16.85), (W - 4.7, D - 3.9, 0.15), 7)
    for px in (-4.0, 0.5):
        add_box(bm, (px, 1.0, 17.05), (3.4, 1.6, 0.08), 8, rot_x=0.28)
    finish_building(col, "modern_mfh_1", bm, [
        pal["putz_weiss"], pal["holz_eiche"], pal["anthrazit"], pal["glas_wohn"],
        pal["glas_laden"], pal["lochblech"], pal["glas_bruestung"], pal["kies_dach"], pal["pv"], pal["hecke"]
    ])
    return col, (W, D, 17.2)


def build_mfh_2(pal):
    """modern_mfh_2 (22 × 15 m, 6 Geschosse, dunkler Klinker + Bronze-Finnen + echte tiefe Loggien)."""
    col = make_col("modern_mfh_2")
    bm = bmesh.new()
    W, D = 22.0, 15.0
    add_windowed_storey(bm, 0, 0, 0.0, 3.8, W - 0.2, D - 0.2, 5, 3,
                        mi_wall=0, mi_frame=1, mi_glass=4, mi_sill=2, h_sill=0.12, h_lintel=0.45, bays_ratio=0.76)
    for g in range(4):
        z0 = 3.8 + g * 3.15
        add_windowed_storey(bm, 0, 0, z0 + 0.10, 3.04, W, D, 6, 3,
                            mi_wall=0, mi_frame=1, mi_glass=3, mi_sill=2, h_sill=0.22, h_lintel=0.38, bays_ratio=0.62)
        add_box(bm, (0, 0, z0 + 0.05), (W + 0.16, D + 0.16, 0.12), 1)
        for lx in (-5.5, 5.5):
            add_balcony(bm, lx, -D * 0.5, z0 + 0.10, 4.4, 1.35, 2, 1, 1, 6, lochblech_mi=5, front_sign=-1)
    # 6. Geschoss zurückgesetzt (Penthouse)
    add_windowed_storey(bm, 0, 0.6, 16.4, 3.0, W - 3.6, D - 3.2, 5, 2,
                        mi_wall=2, mi_frame=1, mi_glass=3, mi_sill=1, h_sill=0.18, h_lintel=0.38, bays_ratio=0.68)
    add_box(bm, (0, 0.6, 19.55), (W - 3.4, D - 3.0, 0.30), 1)
    add_box(bm, (0, 0.6, 19.62), (W - 4.0, D - 3.6, 0.12), 7)
    add_organic_hedge(bm, 0, -D * 0.5 + 1.1, 16.45, W - 3.0, width=0.90, height=0.60, mi=8, axis="X")
    finish_building(col, "modern_mfh_2", bm, [
        pal["klinker_dunkel"], pal["bronze"], pal["anthrazit"], pal["glas_wohn"],
        pal["glas_laden"], pal["lochblech"], pal["glas_bruestung"], pal["kies_dach"], pal["hecke"]
    ])
    return col, (W, D, 19.7)


def build_mfh_3(pal):
    """modern_mfh_3 (20 × 15 m, 4 Geschosse, weiße Terrassen-Kaskade mit Begrünung & Eiche)."""
    col = make_col("modern_mfh_3")
    bm = bmesh.new()
    W, D = 20.0, 15.0
    tiers = [
        (0.0, 3.6, W, D),
        (3.6, 6.8, W - 1.2, D - 1.2),
        (6.8, 10.0, W - 3.2, D - 2.6),
        (10.0, 13.2, W - 5.6, D - 4.2),
    ]
    for idx, (z0, z1, tw, td) in enumerate(tiers):
        add_windowed_storey(bm, 0, idx * 0.6, z0, z1 - z0 - 0.18, tw, td, max(3, 5 - idx), 3,
                            mi_wall=0, mi_frame=2, mi_glass=3, mi_sill=2, h_sill=0.18, h_lintel=0.36, bays_ratio=0.68)
        add_box(bm, (0, idx * 0.4, z1 - 0.09), (tw + 0.45, td + 0.45, 0.18), 1)
        if idx > 0:
            add_organic_hedge(bm, 0, idx * 0.4 - td * 0.5 - 0.5, z0 + 0.04, tw * 0.72, width=0.72, height=0.58, mi=5, axis="X")
            add_lochblech_screen(bm, -tw * 0.35, idx * 0.4 - td * 0.5 - 0.2, z0 + 1.2, 2.4, 2.2, 0.025, 4, 6, 7)
    add_box(bm, (0, 1.8, 13.35), (W - 6.0, D - 4.6, 0.16), 6)
    finish_building(col, "modern_mfh_3", bm, [
        pal["beton_hell"], pal["holz_eiche"], pal["anthrazit"], pal["glas_wohn"],
        pal["glas_bruestung"], pal["hecke"], pal["kies_dach"], pal["lochblech"]
    ])
    return col, (W, D, 13.5)


def build_mfh_4(pal):
    """modern_mfh_4 (24 × 15 m, 5 Geschosse, Twin-Baukörper mit Glasfuge & Schiefer-Penthouse)."""
    col = make_col("modern_mfh_4")
    bm = bmesh.new()
    W, D = 24.0, 15.0
    for sx in (-1, 1):
        bx = sx * 6.4
        bw = 10.2
        for g in range(5):
            z0 = g * 3.04
            m_g = 4 if g == 0 else 3
            add_windowed_storey(bm, bx, 0, z0, 3.00, bw, D, 3, 3,
                                mi_wall=0, mi_frame=2, mi_glass=m_g, mi_sill=2, h_sill=0.22, h_lintel=0.38, bays_ratio=0.64)
            add_box(bm, (bx, 0, z0 + 3.02), (bw + 0.10, D + 0.10, 0.08), 2)
            if g >= 1:
                add_balcony(bm, bx, -D * 0.5, z0 + 0.12, 4.6, 1.25, 0, 2, 2, 6, lochblech_mi=5 if g % 2 else None, front_sign=-1)
        add_windowed_storey(bm, bx, 0.5, 15.2, 2.8, bw - 1.6, D - 2.6, 2, 2,
                            mi_wall=1, mi_frame=2, mi_glass=3, mi_sill=2, h_sill=0.20, h_lintel=0.35, bays_ratio=0.65)
        add_box(bm, (bx, 0.5, 18.08), (bw - 1.4, D - 2.4, 0.18), 2)
    add_box(bm, (0, 0.2, 7.2), (2.8, D - 1.6, 14.4), 3)
    add_box(bm, (0, 0.2, 14.5), (3.0, D - 1.4, 0.22), 2)
    finish_building(col, "modern_mfh_4", bm, [
        pal["putz_warm"], pal["schiefer_dach"], pal["anthrazit"], pal["glas_wohn"],
        pal["glas_laden"], pal["lochblech"], pal["glas_bruestung"], pal["kies_dach"]
    ])
    return col, (W, D, 18.2)


def build_eckhaus_1(pal):
    """modern_eckhaus_1 (18 × 18 m, 5 Geschosse, sauber geschwungene runde Ecke mit Bändern, Sprossen & Café-EG)."""
    col = make_col("modern_eckhaus_1")
    bm = bmesh.new()
    W, D = 18.0, 18.0
    R = 5.5

    def add_rounded_slab(z0, z1, inset=0.0, mi=0):
        pts = []
        cx, cy = -W * 0.5 + R, -D * 0.5 + R
        r_use = max(1.0, R - inset)
        n_arc = 12
        for k in range(n_arc + 1):
            a = math.radians(180 + k * (90.0 / n_arc))
            pts.append((cx + math.cos(a) * r_use, cy + math.sin(a) * r_use))
        pts.extend([
            (W * 0.5 - inset, -D * 0.5 + inset),
            (W * 0.5 - inset, D * 0.5 - inset),
            (-W * 0.5 + inset, D * 0.5 - inset),
        ])
        bot = [bm.verts.new((x, y, z0)) for x, y in pts]
        top = [bm.verts.new((x, y, z1)) for x, y in pts]
        f_bot = bm.faces.new(list(reversed(bot)))
        f_bot.material_index = mi
        f_bot.smooth = False
        f_top = bm.faces.new(top)
        f_top.material_index = mi
        f_top.smooth = False
        n = len(pts)
        for i in range(n):
            inxt = (i + 1) % n
            f = bm.faces.new((bot[i], bot[inxt], top[inxt], top[i]))
            f.material_index = mi
            f.smooth = (i < n_arc)

    add_rounded_slab(0.0, 3.6, 0.35, mi=4)
    add_rounded_slab(3.6, 3.9, -0.15, mi=0)
    for g in range(1, 5):
        z0 = 3.9 + (g - 1) * 3.1
        add_rounded_slab(z0, z0 + 2.45, 0.22, mi=3)
        add_rounded_slab(z0 + 2.45, z0 + 3.1, 0.0, mi=0)
    cx, cy = -W * 0.5 + R, -D * 0.5 + R
    for k in range(0, 13, 2):
        a = math.radians(180 + k * (90.0 / 12))
        fx, fy = cx + math.cos(a) * (R + 0.08), cy + math.sin(a) * (R + 0.08)
        add_box(bm, (fx, fy, 10.1), (0.14, 0.32, 12.6), 1, rot_z=a + math.pi * 0.5)
    # Feine Fenstersprossen an geraden Süd- und West-Fassaden
    for sx in (-2.0, 1.0, 4.0, 7.0):
        add_box(bm, (sx, -D * 0.5 + 0.16, 10.0), (0.09, 0.16, 12.6), 2)
    for sy in (-2.0, 1.5, 5.0):
        add_box(bm, (-W * 0.5 + 0.16, sy, 10.0), (0.16, 0.09, 12.6), 2)
    # Penthouse + Lochblech-Technikhaube
    add_rounded_slab(16.3, 19.2, 2.2, mi=2)
    add_rounded_slab(19.2, 19.45, 2.0, mi=1)
    add_box(bm, (2.5, 2.5, 20.1), (4.5, 4.0, 1.3), 5)

    o = finish_building(col, "modern_eckhaus_1", bm, [
        pal["putz_weiss"], pal["bronze"], pal["anthrazit"], pal["glas_wohn"],
        pal["glas_laden"], pal["lochblech"], pal["kies_dach"]
    ], bevel_w=0.0)
    es = o.modifiers.new("EdgeSplit", "EDGE_SPLIT")
    es.split_angle = math.radians(32)
    return col, (W, D, 20.8)


def build_reihe_1(pal, shrubs):
    """modern_reihe_1 (30 × 23 m Parzelle: 4 versetzte moderne Reihenhäuser mit Holzterrassen & Gärten)."""
    col = make_col("modern_reihe_1")
    bm = bmesh.new()
    W, D = 30.0, 23.0
    add_box(bm, (0, 0, 0.04), (W, D, 0.08), 7)
    add_organic_hedge(bm, 0, -D * 0.5 + 0.45, 0.06, W - 0.6, width=0.55, height=0.85, mi=8, axis="X")
    add_organic_hedge(bm, 0, D * 0.5 - 0.45, 0.06, W - 0.6, width=0.55, height=0.95, mi=8, axis="X")

    hw = 7.1
    for i in range(4):
        hx = -10.8 + i * 7.2
        y_off = -0.6 if i % 2 == 0 else 0.6
        h_floors = 9.4 if i % 2 == 0 else 8.8
        mi_w = 0 if i % 2 == 0 else 1
        fl_h = h_floors / 3.0
        for g in range(3):
            add_windowed_storey(bm, hx, y_off, g * fl_h, fl_h - 0.02, hw, 10.5, 2, 1,
                                mi_wall=mi_w, mi_frame=4, mi_glass=5, mi_sill=4,
                                h_sill=0.20, h_lintel=0.38, bays_ratio=0.65, open_sides=False)
        add_box(bm, (hx, y_off - 5.28, 4.8), (hw * 0.22, 0.06, 2.7), 2)
        add_box(bm, (hx, y_off - 5.9, 2.85), (2.4, 1.3, 0.14), 4)
        add_box(bm, (hx, y_off, h_floors + 0.18), (hw + 0.16, 10.7, 0.36), 3)
        add_box(bm, (hx, -D * 0.5 + 3.0, 0.08), (1.8, 5.8, 0.06), 6)
        add_lochblech_screen(bm, hx + hw * 0.46, -6.2, 1.15, 2.4, 2.1, 0.03, 5, 5, 9, axis="X")
        add_box(bm, (hx, y_off + 7.2, 0.12), (hw - 0.6, 3.6, 0.14), 2)
        if i < 3:
            add_organic_hedge(bm, hx + hw * 0.5 + 0.05, 7.6, 0.06, 5.8, width=0.45, height=1.35, mi=8, axis="Y")
    finish_building(col, "modern_reihe_1", bm, [
        pal["putz_weiss"], pal["putz_grau"], pal["holz_eiche"], pal["schiefer_dach"],
        pal["anthrazit"], pal["glas_wohn"], pal["schiefer_weg"], pal["rasen"], pal["hecke"], pal["lochblech"]
    ])
    if "topfpflanze_design" in shrubs:
        for i in range(4):
            place_col_meshes_into(shrubs["topfpflanze_design"], col, f"reihe_topf_{i}", (-10.8 + i * 7.2 + 1.3, -6.1, 0.08), scale=0.9)
    return col, (W, D, 9.8)


def build_efh_1(pal, shrubs):
    """modern_efh_1 (18 × 26 m Parzelle: Bauhaus-Architektenhaus Putz & Eiche, tiefe Panoramafenster, Carport & Garten)."""
    col = make_col("modern_efh_1")
    bm = bmesh.new()
    W, D = 18.0, 26.0
    add_box(bm, (0, 0, 0.04), (W, D, 0.08), 5)
    # Organische Hecken + niedrige Sockelränder statt grüner Kisten!
    add_organic_hedge(bm, -W * 0.5 + 0.45, 0, 0.06, D - 1.2, width=0.65, height=1.05, mi=6, axis="Y")
    add_organic_hedge(bm, W * 0.5 - 0.45, 0, 0.06, D - 1.2, width=0.65, height=1.05, mi=6, axis="Y")
    add_organic_hedge(bm, 0, D * 0.5 - 0.45, 0.06, W - 1.2, width=0.65, height=1.05, mi=6, axis="X")
    add_organic_hedge(bm, -4.6, -D * 0.5 + 0.45, 0.06, 6.4, width=0.65, height=0.95, mi=6, axis="X")

    add_box(bm, (5.2, -5.5, 0.08), (4.6, 14.5, 0.06), 4)
    add_box(bm, (-1.8, -8.5, 0.08), (1.8, 8.5, 0.06), 4)

    # Kubisches EG (11.4 × 9.4 m) mit echter Fenstergliederung & Panoramaverglasung
    add_windowed_storey(bm, -1.5, 0.5, 0.1, 3.25, 11.4, 9.4, 3, 2,
                        mi_wall=0, mi_frame=2, mi_glass=3, mi_sill=2, h_sill=0.14, h_lintel=0.40, bays_ratio=0.72)
    add_box(bm, (-1.5, 0.5, 3.45), (12.6, 10.6, 0.28), 2)
    # Auskragendes OG in warmer Eichenschalung
    add_windowed_storey(bm, -2.2, 0.8, 3.6, 3.0, 9.2, 8.0, 2, 2,
                        mi_wall=1, mi_frame=2, mi_glass=3, mi_sill=2, h_sill=0.20, h_lintel=0.38, bays_ratio=0.66)
    add_box(bm, (-2.2, 0.8, 6.72), (9.6, 8.4, 0.28), 2)
    for px in (-4.2, -0.5):
        add_box(bm, (px, 0.8, 6.95), (2.8, 1.5, 0.08), 8, rot_x=0.25)

    # Moderner Carport rechts mit SCHÄFER-Lochblech-Seitenwand
    add_box(bm, (5.4, -1.0, 2.95), (4.4, 6.4, 0.20), 2)
    add_lochblech_screen(bm, 7.5, -1.0, 1.5, 5.8, 2.7, 0.03, 10, 6, 7, axis="X")
    for cx, cy in ((3.4, -3.8), (3.4, 1.8), (7.5, -3.8), (7.5, 1.8)):
        add_box(bm, (cx, cy, 1.45), (0.14, 0.14, 2.9), 2)
    add_box(bm, (-1.5, 7.4, 0.12), (9.0, 4.2, 0.14), 1)
    add_box(bm, (-1.5, 7.4, 2.85), (8.6, 3.8, 0.10), 2)

    finish_building(col, "modern_efh_1", bm, [
        pal["putz_weiss"], pal["holz_eiche"], pal["anthrazit"], pal["glas_wohn"],
        pal["schiefer_weg"], pal["rasen"], pal["hecke"], pal["lochblech"], pal["pv"]
    ])
    if "zierstrauch_1" in shrubs:
        for i, loc in enumerate([(-6.0, -7.2, 0.08), (-5.2, 7.8, 0.08), (2.8, 8.2, 0.08)]):
            place_col_meshes_into(shrubs["zierstrauch_1"], col, f"efh1_strauch_{i}", loc, rot_z=i * 1.4, scale=0.85)
    if "topfpflanze_design" in shrubs:
        place_col_meshes_into(shrubs["topfpflanze_design"], col, "efh1_topf", (-0.6, -4.6, 0.08), scale=1.0)
    return col, (W, D, 7.1)


def build_efh_2(pal, shrubs):
    """modern_efh_2 (18 × 26 m Parzelle: modernes Schiefer-Satteldachhaus ohne Dachüberstand, Wintergarten, Carport)."""
    col = make_col("modern_efh_2")
    bm = bmesh.new()
    W, D = 18.0, 26.0
    add_box(bm, (0, 0, 0.04), (W, D, 0.08), 6)
    add_organic_hedge(bm, -W * 0.5 + 0.45, 0, 0.06, D - 1.2, width=0.65, height=1.0, mi=7, axis="Y")
    add_organic_hedge(bm, W * 0.5 - 0.45, 0, 0.06, D - 1.2, width=0.65, height=1.0, mi=7, axis="Y")
    add_organic_hedge(bm, 0, D * 0.5 - 0.45, 0.06, W - 1.2, width=0.65, height=1.0, mi=7, axis="X")
    add_box(bm, (5.2, -5.5, 0.08), (4.4, 14.5, 0.06), 5)
    add_box(bm, (-1.8, -8.5, 0.08), (1.8, 8.5, 0.06), 5)

    hw, hd, z_tr, z_fi = 5.6, 4.4, 5.8, 9.2
    add_windowed_storey(bm, -1.6, 0.0, 0.08, 2.86, hw * 2, hd * 2, 3, 2,
                        mi_wall=0, mi_frame=3, mi_glass=4, mi_sill=3, h_sill=0.22, h_lintel=0.35, bays_ratio=0.62)
    add_windowed_storey(bm, -1.6, 0.0, 2.94, 2.86, hw * 2, hd * 2, 3, 2,
                        mi_wall=0, mi_frame=3, mi_glass=4, mi_sill=3, h_sill=0.22, h_lintel=0.35, bays_ratio=0.62)

    v0 = bm.verts.new((-1.6 - hw, -hd, z_tr))
    v1 = bm.verts.new((-1.6 + hw, -hd, z_tr))
    v2 = bm.verts.new((-1.6 + hw, hd, z_tr))
    v3 = bm.verts.new((-1.6 - hw, hd, z_tr))
    v4 = bm.verts.new((-1.6 - hw, 0.0, z_fi))
    v5 = bm.verts.new((-1.6 + hw, 0.0, z_fi))
    for f_vs, mi in (((v0, v1, v5, v4), 1), ((v2, v3, v4, v5), 1), ((v3, v0, v4), 0), ((v1, v2, v5), 0)):
        bm.faces.new(f_vs).material_index = mi
    add_box(bm, (-1.6, -2.0, z_tr + 1.15), (4.8, 3.0, 2.1), 3)
    add_box(bm, (-1.6, -3.52, z_tr + 1.15), (4.2, 0.1, 1.7), 4)
    add_box(bm, (-1.6, hd + 1.8, 1.55), (6.4, 3.6, 2.9), 4)
    add_box(bm, (-1.6, hd + 1.8, 3.05), (6.6, 3.8, 0.16), 3)
    add_box(bm, (5.2, -0.5, 2.9), (4.2, 6.2, 0.18), 3)
    add_lochblech_screen(bm, 7.25, -0.5, 1.45, 5.6, 2.6, 0.03, 9, 6, 8, axis="X")
    add_box(bm, (-1.6, hd + 5.2, 0.12), (8.2, 3.2, 0.14), 2)
    finish_building(col, "modern_efh_2", bm, [
        pal["putz_warm"], pal["schiefer_dach"], pal["holz_eiche"], pal["anthrazit"],
        pal["glas_wohn"], pal["schiefer_weg"], pal["rasen"], pal["hecke"], pal["lochblech"]
    ], bevel_w=0.015)
    if "zierstrauch_1" in shrubs:
        for i, loc in enumerate([(-6.2, -7.2, 0.08), (2.4, 8.6, 0.08)]):
            place_col_meshes_into(shrubs["zierstrauch_1"], col, f"efh2_strauch_{i}", loc, rot_z=i * 1.1, scale=0.85)
    return col, (W, D, 9.4)


def build_buero_1(pal, shrubs):
    """modern_buero_1 (28 × 18 m, 6 Geschosse, Holz-Hybrid-Büro mit Sprossenraster, Lochblech-Lamellen & Dachterrasse)."""
    col = make_col("modern_buero_1")
    bm = bmesh.new()
    W, D = 28.0, 18.0
    step_x = W / 12.0  # exakt 2.333 m Achsmaß → bündig bis ±14.0 m ohne Überstand!
    # EG Lobby
    add_box(bm, (0, 0, 2.2), (W - 0.5, D - 0.5, 4.4), 4)
    for ix in range(-6, 7):
        px = ix * step_x
        add_box(bm, (px, -D * 0.5 + 0.18, 2.2), (0.14, 0.22, 4.4), 2)
    add_box(bm, (0, 0, 4.45), (W + 0.4, D + 0.4, 0.26), 0)

    for g in range(1, 5):
        z0 = 4.5 + (g - 1) * 3.5
        add_box(bm, (0, 0, z0 + 1.65), (W - 0.4, D - 0.4, 3.2), 3)
        add_box(bm, (0, 0, z0 + 3.35), (W + 0.3, D + 0.3, 0.32), 0)
        # Feine horizontale Sprosse & Brüstungsriegel für realistischen Bürobau
        add_box(bm, (0, 0, z0 + 0.85), (W - 0.26, D - 0.26, 0.07), 2)
        for ix in range(-6, 7):
            px = ix * step_x
            add_box(bm, (px, -D * 0.5 - 0.04, z0 + 1.65), (0.18, 0.24, 3.2), 1)
            add_box(bm, (px, D * 0.5 + 0.04, z0 + 1.65), (0.18, 0.24, 3.2), 1)
        for py in range(-4, 5):
            add_box(bm, (-W * 0.5 - 0.04, py * (D / 8.0), z0 + 1.65), (0.24, 0.16, 3.2), 1)
            add_box(bm, (W * 0.5 + 0.04, py * (D / 8.0), z0 + 1.65), (0.24, 0.16, 3.2), 1)
        # Gelochte SCHÄFER-Lochblech-Sonnenschutzpaneele streng innerhalb der Feldgrenzen (-6..+5 → 12 Felder)
        for ix in range(-6, 6):
            if (ix + g) % 3 == 0:
                panel_cx = (ix + 0.5) * step_x
                add_lochblech_screen(bm, panel_cx, -D * 0.5 - 0.15, z0 + 1.65, step_x - 0.28, 2.95, 0.03, 5, 7, 5)

    # 6. Geschoss zurückgesetzt + Dachbegrünung
    add_box(bm, (0, 0, 20.2), (W - 5.0, D - 4.0, 3.4), 3)
    for ix in range(-4, 5):
        add_box(bm, (ix * 2.8, -(D - 4.0) * 0.5, 20.2), (0.14, 0.22, 3.4), 2)
    add_box(bm, (0, 0, 22.0), (W - 4.6, D - 3.6, 0.35), 2)
    add_box(bm, (0, 0, 22.1), (W - 5.4, D - 4.4, 0.15), 6)
    add_organic_hedge(bm, 0, -D * 0.5 + 1.1, 18.6, W - 4.0, width=0.95, height=0.65, mi=7, axis="X")
    finish_building(col, "modern_buero_1", bm, [
        pal["beton_hell"], pal["holz_eiche"], pal["anthrazit"], pal["glas_wohn"],
        pal["glas_laden"], pal["lochblech"], pal["kies_dach"], pal["hecke"]
    ])
    return col, (W, D, 22.3)


def build_all():
    clear_scene()
    pal = build_palette()
    shrubs = load_realgras_shrubs()

    specs = [
        ("mfh", True, build_mfh_1(pal)),
        ("mfh", False, build_mfh_2(pal)),
        ("mfh", False, build_mfh_3(pal)),
        ("mfh", False, build_mfh_4(pal)),
        ("eckhaus", True, build_eckhaus_1(pal)),
        ("reihenhaus", False, build_reihe_1(pal, shrubs)),
        ("efh", False, build_efh_1(pal, shrubs)),
        ("efh", False, build_efh_2(pal, shrubs)),
        ("buero", False, build_buero_1(pal, shrubs)),
    ]

    meta = []
    for art, anbaubar, (col, (b, t, h)) in specs:
        meta.append({
            "name": col.name,
            "art": art,
            "breite": round(b, 2),
            "tiefe": round(t, 2),
            "hoehe": round(h, 2),
            "anbaubar": anbaubar,
        })

    with open(JSON_OUT, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # Nie ph:* Bilder einpacken; nur echte gepackte wie realgras-Blatttexturen behalten
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    for img in bpy.data.images:
        if img.filepath and not img.packed_file and not img.name.startswith("ph:"):
            try:
                img.pack()
            except RuntimeError:
                pass
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT), compress=True)

    print("=== MODERNHAUS SUMMARY ===")
    for col in bpy.data.collections:
        if col.name in ("zierstrauch_1", "topfpflanze_design"):
            continue
        tris = sum(len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
        print(f"  {col.name}: objs={len(col.all_objects)} polys={tris}")

    render_previews()


def render_previews():
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    hilfe = make_col("_hilfe")

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=200.0)
    me = bpy.data.meshes.new("_boden")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(make_mat("_b", "#5c605a", roughness=0.85))
    hilfe.objects.link(bpy.data.objects.new("_boden", me))

    sun = bpy.data.lights.new("_sun", "SUN")
    sun.energy = 3.2
    sun.color = (1.0, 0.91, 0.78)
    so = bpy.data.objects.new("_sun", sun)
    so.rotation_euler = (math.radians(56), 0.0, math.radians(40))
    hilfe.objects.link(so)

    world = bpy.data.worlds.new("_w")
    world.use_nodes = True
    sky = world.node_tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    world.node_tree.links.new(sky.outputs["Color"], world.node_tree.nodes["Background"].inputs["Color"])
    sc.world = world

    cam_d = bpy.data.cameras.new("_cam")
    cam_d.lens = 42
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

    shots = [
        ("modern_mfh_1", (20.0, -24.0, 16.0), (0.0, 0.0, 7.5)),
        ("modern_eckhaus_1", (-22.0, -24.0, 17.0), (0.0, 0.0, 8.5)),
        ("modern_efh_1", (20.0, -24.0, 12.0), (0.0, 1.0, 2.8)),
        ("modern_buero_1", (28.0, -28.0, 20.0), (0.0, 0.0, 10.0)),
    ]
    for cname, cam_loc, look_at in shots:
        for c in all_cols:
            if c.name in vl_children:
                vl_children[c.name].exclude = (c.name != cname)
        cam.location = cam_loc
        cam.rotation_euler = (Vector(look_at) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(VORSCHAU_DIR / f"{cname}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_all()
