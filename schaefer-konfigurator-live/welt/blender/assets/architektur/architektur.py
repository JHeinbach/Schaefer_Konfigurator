"""
SCHÄFER Produktwelt – Baustein „architektur“: 3 ikonische moderne Architekturprojekte (Wahrzeichen)

Sammlungen (Boden Z = 0, Front -Y, Poly Haven PBR, warmes Licht, echtes 3D-SCHÄFER-Lochblech):
  - arch_wellen_museum       (~74×44×22 m: Geschwungenes Wellen-Kulturforum mit Glas-Atrium, Wasserbecken & Lochblech-Segel)
  - arch_helix_turm          (~34×34×70 m: Gedrehter 18-Geschoss-Wohnturm mit spiralförmigen Sky-Gärten & Bronze-Lochblech)
  - arch_innovations_bruecke (~66×38×28 m: Zwillingspavillons verbunden durch gläserne Bogen-Himmelsbrücke mit Lochblech-Exoskelett)

Aufruf:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/architektur/architektur.py
"""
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
BLEND_OUT = HERE / "architektur.blend"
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


def make_mat(name, hex_col, metallic=0.0, roughness=0.4, coat=0.0, emission=None, emit_str=0.0):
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
        "beton_weiss": pbr.material("concrete_panels", "arch_beton_weiss", farbe="#EEECE6", farb_anteil=0.90, rauheit=0.58, ersatz="#EEECE6"),
        "travertin": pbr.material("marble_01", "arch_travertin", farbe="#E2D9CB", farb_anteil=0.85, rauheit=0.55, ersatz="#E2D9CB"),
        "holz_eiche": pbr.material("oak_wood_planks", "arch_holz_eiche", farbe="#C49460", farb_anteil=0.85, rauheit=0.60, ersatz="#C49460"),
        "schiefer_plaza": pbr.material("slate_driveway", "arch_plaza", farbe="#6C7074", farb_anteil=0.80, rauheit=0.72, ersatz="#6C7074"),
        "anthrazit": make_mat("arch_anthrazit", "#20252A", metallic=0.55, roughness=0.32),
        "loch_champagner": make_mat("arch_loch_champagner", "#C4AB82", metallic=0.88, roughness=0.25, coat=0.35),
        "loch_bronze": make_mat("arch_loch_bronze", "#96744C", metallic=0.85, roughness=0.30, coat=0.30),
        "loch_alu": make_mat("arch_loch_alu", "#CBD2D6", metallic=0.92, roughness=0.22),
        "glas_turm": pbr.glas("ph_fensterglas", toenung="#0c141c", innen_hell=0.14, licht_anteil=0.30, licht_staerke=0.52),
        "glas_atrium": pbr.glas_warm_laden("ph_ladenglas", staerke=0.55),
        "wasser": make_mat("arch_wasser", "#1E8898", roughness=0.02, coat=1.0),
        "gruen": make_mat("arch_gruen", "#3D622A", roughness=0.86),
        "licht_warm": make_mat("arch_licht_warm", "#FFE2A8", emission="#FFC872", emit_str=10.0),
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


def add_lochblech_band(bm, cx, cy, cz, w, h, thick=0.04, nx=8, nz=6, mi=0, rot_z=0.0):
    """Frei drehbares 3D-SCHÄFER-Lochblech-Architekturelement."""
    bw = w / (nx * 2.15)
    bh = h / (nz * 2.15)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    for ix in range(nx + 1):
        u = -w * 0.5 + ix * (w / nx)
        add_box(bm, (cx + ca * u, cy + sa * u, cz), (bw, thick, h), mi, rot_z=rot_z)
    for iz in range(nz + 1):
        z = cz - h * 0.5 + iz * (h / nz)
        add_box(bm, (cx, cy, z), (w, thick, bh), mi, rot_z=rot_z)


def finish_mesh(col, name, bm, mats_list, bevel_w=0.02, edge_split=False):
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
    if edge_split:
        es = o.modifiers.new("EdgeSplit", "EDGE_SPLIT")
        es.split_angle = math.radians(34)
    col.objects.link(o)
    return o


def build_wellen_museum(pal):
    """
    1. arch_wellen_museum (~74 × 44 × 22 m):
    Geschwungenes Kulturforum / Kunsthalle am Wasser mit doppelgekrümmtem Wellendach,
    Eichenholz-Untersicht, Diagrid-Glashalle & geschwungener Champagner-Lochblech-Fassade.
    """
    col = make_col("arch_wellen_museum")
    bm = bmesh.new()
    # 0:schiefer_plaza, 1:travertin, 2:beton_weiss, 3:holz_eiche, 4:anthrazit, 5:glas_atrium, 6:glas_turm, 7:wasser, 8:gruen, 9:licht_warm
    W, D = 74.0, 44.0
    # Gestufter Travertin-Plazasockel & reflektierendes Wasserbecken vorn (-Y)
    add_box(bm, (0, 0, 0.25), (W, D, 0.50), 0)
    add_box(bm, (0, 2.0, 0.70), (W - 6.0, D - 8.0, 0.45), 1)
    add_box(bm, (-8.0, -14.8, 0.48), (44.0, 10.5, 0.14), 7)  # Wasserbecken
    for sy in (-20.2, -9.4):
        add_box(bm, (-8.0, sy, 0.52), (44.6, 0.45, 0.28), 1)
    # Freitreppe rechts ins Forum
    for k in range(5):
        add_box(bm, (22.0, -15.5 + k * 0.9, 0.45 + k * 0.16), (12.0, 1.0, 0.20), 1)

    # Doppelgekrümmtes Wellendach als echtes Volumen-Mesh (Oberschale Betonweiß, Unterschale Eiche)
    nx, ny = 28, 16
    span_x, span_y = 66.0, 30.0
    top_grid = []
    bot_grid = []

    def roof_z(x, y):
        u = x / (span_x * 0.5)
        v = y / (span_y * 0.5)
        # Dynamische Doppelwelle: hohe Galerie links (+19 m), geschwungener Sattel Mitte (+11 m), Schwung rechts (+16 m)
        wave = 13.8 + 4.8 * math.cos(u * 2.15 + 0.55) - 2.2 * (v * v) + 1.8 * math.sin(u * 1.4) * (1.0 - v)
        return wave

    for iy in range(ny + 1):
        y = 2.0 + (-0.5 + iy / ny) * span_y
        row_t, row_b = [], []
        for ix in range(nx + 1):
            x = (-0.5 + ix / nx) * span_x
            zt = roof_z(x, y)
            thick = 1.15 + 0.35 * (1.0 - abs(y - 2.0) / (span_y * 0.5))
            row_t.append(bm.verts.new((x, y, zt)))
            row_b.append(bm.verts.new((x, y, zt - thick)))
        top_grid.append(row_t)
        bot_grid.append(row_b)

    for iy in range(ny):
        for ix in range(nx):
            f_t = bm.faces.new((top_grid[iy][ix], top_grid[iy][ix + 1], top_grid[iy + 1][ix + 1], top_grid[iy + 1][ix]))
            f_t.material_index = 2
            f_t.smooth = True
            f_b = bm.faces.new((bot_grid[iy + 1][ix], bot_grid[iy + 1][ix + 1], bot_grid[iy][ix + 1], bot_grid[iy][ix]))
            f_b.material_index = 3
            f_b.smooth = True

    # Geschlossene geschwungene Stirnkanten des Dachs (Anthrazit/Weiß)
    for ix in range(nx):
        for r_y in (0, ny):
            if r_y == 0:
                f = bm.faces.new((bot_grid[0][ix], bot_grid[0][ix + 1], top_grid[0][ix + 1], top_grid[0][ix]))
            else:
                f = bm.faces.new((top_grid[ny][ix], top_grid[ny][ix + 1], bot_grid[ny][ix + 1], bot_grid[ny][ix]))
            f.material_index = 2
            f.smooth = True
    for iy in range(ny):
        for r_x in (0, nx):
            if r_x == 0:
                f = bm.faces.new((top_grid[iy][0], top_grid[iy + 1][0], bot_grid[iy + 1][0], bot_grid[iy][0]))
            else:
                f = bm.faces.new((bot_grid[iy][nx], bot_grid[iy + 1][nx], top_grid[iy + 1][nx], top_grid[iy][nx]))
            f.material_index = 2
            f.smooth = True

    # Verglastes Diagrid-Atrium unter dem Wellendach + skulpturale Stützen + warm leuchtende Galerie-Ebenen
    aw, ad = 56.0, 22.0
    add_box(bm, (0, 2.0, 6.2), (aw, ad, 10.6), 5)
    add_box(bm, (0, 2.0, 4.6), (aw - 2.0, ad - 2.0, 0.35), 3)
    add_box(bm, (0, 2.0, 8.6), (aw - 4.0, ad - 4.0, 0.35), 3)
    # Schräge Diagrid-Stahlstreben rundum
    for k in range(-10, 11):
        px = k * 2.6
        add_box(bm, (px, 2.0 - ad * 0.5 - 0.12, 6.8), (0.22, 0.30, 12.6), 4, rot_y=0.32 if k % 2 == 0 else -0.32)
        add_box(bm, (px, 2.0 + ad * 0.5 + 0.12, 6.8), (0.22, 0.30, 12.6), 4, rot_y=-0.32 if k % 2 == 0 else 0.32)
    # Leuchtendes Eingangsportal-Band
    add_box(bm, (0.0, -9.2, 4.3), (14.0, 0.35, 0.18), 9)
    finish_mesh(col, "arch_wellen_koerper", bm, [
        pal["schiefer_plaza"], pal["travertin"], pal["beton_weiss"], pal["holz_eiche"],
        pal["anthrazit"], pal["glas_atrium"], pal["glas_turm"], pal["wasser"], pal["gruen"], pal["licht_warm"]
    ], bevel_w=0.0, edge_split=True)

    # Geschwungener SCHÄFER-Lochblech-Sonnenveil an der West-/Südostseite
    bm_lb = bmesh.new()
    for k in range(6):
        ang = math.radians(-18 + k * 7.2)
        cx = -24.0 + k * 4.5
        add_lochblech_band(bm_lb, cx, -10.8 + math.sin(ang) * 1.4, 7.2, 3.8, 7.6, 0.04, 8, 12, 0, rot_z=ang * 0.5)
    finish_mesh(col, "arch_lochblech_wellen", bm_lb, [pal["loch_champagner"]], bevel_w=0.0)
    return col


def build_helix_turm(pal, shrubs):
    """
    2. arch_helix_turm (~34 × 34 × 70 m):
    Drehender 18-Geschoss-Architektur-Turm (4.5° Twist je Geschoss) mit versetzten Sky-Garden-Balkonen,
    warm leuchtenden Glasfassaden, Bronze-Lochblech-Lamellen & gläserner Dachkrone.
    """
    col = make_col("arch_helix_turm")
    bm = bmesh.new()
    # 0:schiefer_plaza, 1:travertin, 2:beton_weiss, 3:holz_eiche, 4:anthrazit, 5:glas_turm, 6:glas_atrium, 7:gruen, 8:licht_warm
    # Dreigeschossiges offenes Lobby-Podium (34 × 34 × 7.6 m)
    add_box(bm, (0, 0, 0.2), (34.0, 34.0, 0.4), 0)
    add_box(bm, (0, 0, 3.8), (28.0, 24.0, 7.0), 6)
    add_box(bm, (0, 0, 7.45), (30.0, 26.0, 0.45), 2)
    for sx in (-13.0, -6.5, 0.0, 6.5, 13.0):
        add_box(bm, (sx, -12.2, 3.8), (0.45, 0.55, 7.2), 1)
        add_box(bm, (sx, 12.2, 3.8), (0.45, 0.55, 7.2), 1)

    bm_lb = bmesh.new()
    fl_h = 3.45
    z_base = 7.6
    # 17 gedrehte Obergeschosse mit breiten weißen Deckenbändern & Terrassen
    for g in range(17):
        z0 = z_base + g * fl_h
        rot = math.radians(g * 4.2)
        taper = 1.0 - g * 0.008
        w = 21.0 * taper
        d = 17.0 * taper
        # Verglaster Turmkern
        add_box(bm, (0, 0, z0 + fl_h * 0.5), (w - 1.4, d - 1.4, fl_h - 0.34), 5, rot_z=rot)
        # Kragende weiße Deckenplatte + Holz-Untersicht + Balkon-Brüstung
        add_box(bm, (0, 0, z0 + fl_h - 0.16), (w + 1.2, d + 1.2, 0.32), 2, rot_z=rot)
        add_box(bm, (0, 0, z0 + fl_h - 0.33), (w + 0.9, d + 0.9, 0.04), 3, rot_z=rot)
        # Vertikale Mullions & Sky-Terrassen
        ca, sa = math.cos(rot), math.sin(rot)
        for dy in (-d * 0.25, 0.0, d * 0.25):
            for sgn_x in (-1, 1):
                mx = sgn_x * (w * 0.5 - 0.68)
                add_box(bm, (ca * mx - sa * dy, sa * mx + ca * dy, z0 + fl_h * 0.5), (0.09, 0.12, fl_h - 0.34), 4, rot_z=rot)
        for dx in (-w * 0.28, 0.0, w * 0.28):
            for sgn_y in (-1, 1):
                my = sgn_y * (d * 0.5 - 0.68)
                add_box(bm, (ca * dx - sa * my, sa * dx + ca * my, z0 + fl_h * 0.5), (0.12, 0.09, fl_h - 0.34), 4, rot_z=rot)
        if g % 2 == 0 and g > 0:
            for sx, sy in ((w * 0.42, -d * 0.42), (-w * 0.42, d * 0.42)):
                px, py = ca * sx - sa * sy, sa * sx + ca * sy
                add_box(bm, (px, py, z0 + 0.45), (3.2, 2.2, 0.80), 7, rot_z=rot)
            # SCHÄFER Bronze-Lochblech-Sonnenschutz auf der Südwest-Ecke
            lx, ly = ca * (-w * 0.46) - sa * (-d * 0.50 - 0.15), sa * (-w * 0.46) + ca * (-d * 0.50 - 0.15)
            add_lochblech_band(bm_lb, lx, ly, z0 + fl_h * 0.48, 4.2, fl_h - 0.36, 0.035, 7, 7, 0, rot_z=rot)

    # Leuchtendes Penthouse-Observatorium / Krone (Z = 66..71 m)
    z_top = z_base + 17 * fl_h
    rot_top = math.radians(17 * 4.2)
    add_box(bm, (0, 0, z_top + 2.1), (13.5, 11.0, 4.2), 6, rot_z=rot_top)
    add_box(bm, (0, 0, z_top + 4.4), (14.4, 11.8, 0.42), 2, rot_z=rot_top)
    add_box(bm, (0, 0, z_top + 4.7), (14.6, 12.0, 0.12), 8, rot_z=rot_top)

    finish_mesh(col, "arch_helix_koerper", bm, [
        pal["schiefer_plaza"], pal["travertin"], pal["beton_weiss"], pal["holz_eiche"],
        pal["anthrazit"], pal["glas_turm"], pal["glas_atrium"], pal["gruen"], pal["licht_warm"]
    ], bevel_w=0.015)
    finish_mesh(col, "arch_lochblech_helix", bm_lb, [pal["loch_bronze"]], bevel_w=0.0)

    if "zierstrauch_1" in shrubs:
        for i, (sx, sy) in enumerate([(-13.5, -13.5), (13.5, -13.5), (-13.5, 13.5), (13.5, 13.5)]):
            for idx, src in enumerate(shrubs["zierstrauch_1"].all_objects):
                if src.type == "MESH":
                    o = bpy.data.objects.new(f"helix_str_{i}_{idx}", src.data)
                    o.location = (sx, sy, 0.40)
                    o.scale = (1.3, 1.3, 1.3)
                    col.objects.link(o)
    return col


def build_innovations_bruecke(pal, shrubs):
    """
    3. arch_innovations_bruecke (~66 × 38 × 28 m):
    Zwei schräg geschnittene Travertin-Glas-Pavillons verbunden in 16 m Höhe durch
    eine 28 m weite gläserne Himmelsbrücke mit parametrischem SCHÄFER Lochblech-Exoskelett.
    """
    col = make_col("arch_innovations_bruecke")
    bm = bmesh.new()
    # 0:schiefer_plaza, 1:travertin, 2:beton_weiss, 3:holz_eiche, 4:anthrazit, 5:glas_turm, 6:glas_atrium, 7:wasser, 8:licht_warm
    add_box(bm, (0, 0, 0.22), (66.0, 38.0, 0.44), 0)
    # Zentraler Innenhof mit Wasserbecken & Holzdeck
    add_box(bm, (0, -3.5, 0.48), (18.0, 22.0, 0.14), 7)
    add_box(bm, (0, 10.5, 0.48), (22.0, 7.0, 0.16), 3)

    # Zwei 5-geschossige Flügelbauten (West X=-21, Ost X=+21) mit leicht gedrehter Dynamik (±6°)
    for sx in (-1, 1):
        px = sx * 21.0
        rz = math.radians(-sx * 6.0)
        add_box(bm, (px, 0, 2.2), (18.5, 28.0, 4.0), 6, rot_z=rz)
        add_box(bm, (px, 0, 4.35), (19.6, 29.2, 0.35), 1, rot_z=rz)
        for g in range(3):
            z0 = 4.5 + g * 3.8
            add_box(bm, (px, 0, z0 + 1.75), (18.0, 27.0, 3.3), 5, rot_z=rz)
            add_box(bm, (px, 0, z0 + 3.58), (19.4, 28.8, 0.36), 2, rot_z=rz)
            # Vertikale Travertin-Lisenen & dunkle Fassaden-Mullions rundum
            ca, sa = math.cos(rz), math.sin(rz)
            for dy in (-12.0, -4.0, 4.0, 12.0):
                lx, ly = px - sa * dy, ca * dy
                add_box(bm, (lx + ca * (-sx * 9.2), ly + sa * (-sx * 9.2), z0 + 1.8), (0.65, 0.35, 3.6), 1, rot_z=rz)
            for dy in range(-12, 13, 4):
                for sgn_x in (-1, 1):
                    lx, ly = px + ca * (sgn_x * 9.02) - sa * dy, sa * (sgn_x * 9.02) + ca * dy
                    add_box(bm, (lx, ly, z0 + 1.75), (0.10, 0.14, 3.32), 4, rot_z=rz)
            for dx in (-6.0, -2.0, 2.0, 6.0):
                for sgn_y in (-1, 1):
                    lx, ly = px + ca * dx - sa * (sgn_y * 13.52), sa * dx + ca * (sgn_y * 13.52)
                    add_box(bm, (lx, ly, z0 + 1.75), (0.14, 0.10, 3.32), 4, rot_z=rz)
        # Kragendes 5. Geschoss (Brückenanschluss Z=15.9..20.5)
        add_box(bm, (px, 0, 18.2), (19.0, 28.0, 4.6), 5, rot_z=rz)
        add_box(bm, (px, 0, 20.65), (20.2, 29.4, 0.42), 2, rot_z=rz)

    # Dramatische verglaste Skybridge zwischen West & Ost (X = -15..+15, Z = 15.8..24.5 m)
    add_box(bm, (0, 0, 16.05), (30.0, 11.4, 0.55), 4)
    add_box(bm, (0, 0, 18.8), (28.0, 10.6, 5.2), 6)
    # Nahtlose glatte Bogen-Obergurte über der Skybridge (ohne überlappende Boxen!)
    n_arc = 18
    for sy in (-5.5, 5.5):
        pts_arc = [(-15.5 + 31.0 * i / n_arc, 25.6 - 3.6 * ((-1.0 + 2.0 * i / n_arc) ** 2)) for i in range(n_arc + 1)]
        for i in range(n_arc):
            x0, z0 = pts_arc[i]
            x1, z1 = pts_arc[i + 1]
            dx, dz = x1 - x0, z1 - z0
            seglen = math.hypot(dx, dz) - 0.04
            add_box(bm, (0.5 * (x0 + x1), sy, 0.5 * (z0 + z1)), (seglen, 0.48, 0.52), 2, rot_y=-math.atan2(dz, dx))
    add_box(bm, (0, -5.8, 16.05), (26.0, 0.14, 0.14), 8)  # Leuchtende Brückenunterkante

    finish_mesh(col, "arch_innovations_koerper", bm, [
        pal["schiefer_plaza"], pal["travertin"], pal["beton_weiss"], pal["holz_eiche"],
        pal["anthrazit"], pal["glas_turm"], pal["glas_atrium"], pal["wasser"], pal["licht_warm"]
    ], bevel_w=0.015)

    # SCHÄFER-Lochblech-Exoskelett an der Skybridge-Süd- und Nordfront
    bm_lb = bmesh.new()
    for sx_p in (-11.0, -5.5, 0.0, 5.5, 11.0):
        add_lochblech_band(bm_lb, sx_p, -5.55, 18.9, 4.8, 5.1, 0.04, 8, 9, 0)
        add_lochblech_band(bm_lb, sx_p, 5.55, 18.9, 4.8, 5.1, 0.04, 8, 9, 0)
    finish_mesh(col, "arch_lochblech_bruecke", bm_lb, [pal["loch_alu"]], bevel_w=0.0)

    if "zierstrauch_2" in shrubs:
        for i, (sx, sy) in enumerate([(-8.5, 11.5), (0.0, 12.2), (8.5, 11.5)]):
            for idx, src in enumerate(shrubs["zierstrauch_2"].all_objects):
                if src.type == "MESH":
                    o = bpy.data.objects.new(f"br_str_{i}_{idx}", src.data)
                    o.location = (sx, sy, 0.55)
                    o.scale = (1.2, 1.2, 1.2)
                    col.objects.link(o)
    return col


def build_all():
    clear_scene()
    pal = build_palette()
    shrubs = {}
    if REALGRAS_BLEND.exists():
        with bpy.data.libraries.load(str(REALGRAS_BLEND), link=False) as (src, dst):
            dst.collections = [n for n in ("zierstrauch_1", "zierstrauch_2") if n in src.collections]
        for c in dst.collections:
            shrubs[c.name] = c

    build_wellen_museum(pal)
    build_helix_turm(pal, shrubs)
    build_innovations_bruecke(pal, shrubs)

    for k in list(shrubs.keys()):
        c = bpy.data.collections.get(k)
        if c:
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

    print("=== ARCHITEKTUR SUMMARY ===")
    for col in bpy.data.collections:
        tris = sum(len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
        print(f"  {col.name}: objs={len(col.all_objects)} polys={tris}")

    render_previews()


def render_previews():
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    hilfe = make_col("_hilfe")

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=320.0)
    me = bpy.data.meshes.new("_boden")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(make_mat("_boden_mat", "#5c605c", roughness=0.85))
    hilfe.objects.link(bpy.data.objects.new("_boden", me))

    sun = bpy.data.lights.new("_sun", "SUN")
    sun.energy = 3.2
    sun.color = (1.0, 0.91, 0.78)
    so = bpy.data.objects.new("_sun", sun)
    so.rotation_euler = (math.radians(58), 0.0, math.radians(38))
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

    shots = [
        ("arch_wellen_museum", (42.0, -56.0, 26.0), (0.0, 0.0, 7.0)),
        ("arch_helix_turm", (46.0, -58.0, 44.0), (0.0, 0.0, 32.0)),
        ("arch_innovations_bruecke", (36.0, -54.0, 24.0), (0.0, 0.0, 11.0)),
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
