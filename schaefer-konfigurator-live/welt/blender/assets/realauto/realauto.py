"""
SCHÄFER Produktwelt – Baustein „realauto“: Fotorealistische Fahrzeuge (PKW, Porsche GT3 RS, Bus, Transporter) & Züge

Sammlungen (Boden Z = 0, Front -Y; bei Zugwagen Heck Y = 0 bis Front Y = -Länge):
  - auto_limousine, auto_kombi, auto_suv, auto_kompakt, auto_coupe (Porsche GT3 RS)
  - auto_transporter, auto_bus
  - zug_ice_kopf (25 m), zug_ice_wagen (25 m)
  - zug_gueter_lok (19 m), zug_gueter_container (18 m), zug_gueter_coils (18 m)

Aufruf:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/realauto/realauto.py
"""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
LIVE_ROOT = HERE.parents[3]
PORSCHE_GLB = Path("/Users/jakobheinbach/Documents/Documents/3D Modelle/Umwandlung 3D modell/porsche_gt3_rs.glb")
BLEND_OUT = HERE / "realauto.blend"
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


def make_car_paint(name, hex_col, metallic=0.78, roughness=0.18):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(hex_col)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.025
    return m


def make_mat(name, hex_col, metallic=0.0, roughness=0.4, coat=0.0, coat_rough=0.04,
             emission=None, emit_str=0.0, ior=1.52):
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
    if "Specular IOR Level" in bsdf.inputs and coat > 0.5:
        bsdf.inputs["Specular IOR Level"].default_value = 0.50 if name == "auto_glas" else 0.95
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
    if emission and emit_str > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def build_shared_mats():
    return {
        "gummi": make_mat("auto_gummi", "#141618", roughness=0.78),
        "alu": make_mat("auto_alu", "#D2D7DC", metallic=0.95, roughness=0.16),
        "chrom": make_mat("auto_chrom", "#E8ECF0", metallic=1.0, roughness=0.08),
        "scheibe": make_mat("auto_scheibe_bremse", "#5E646B", metallic=0.88, roughness=0.32),
        "sattel_rot": make_mat("auto_bremssattel_rot", "#C81E1A", metallic=0.2, roughness=0.28, coat=0.7),
        "schwarz_glanz": make_mat("auto_klavierlack", "#080A0D", metallic=0.12, roughness=0.06, coat=0.95, coat_rough=0.02),
        "plastik_matt": make_mat("auto_radhaus_matt", "#141619", roughness=0.80),
        # Tiefdunkles, hochglänzend spiegelndes Fahrzeug-Obsidianglas (keine graue Milchscheibe!)
        "glas": make_mat("auto_glas", "#020406", metallic=0.08, roughness=0.01, coat=0.75, coat_rough=0.008, ior=1.50),
        "scheinwerfer": make_mat("auto_led_weiss", "#FFFFFF", emission="#F2F7FF", emit_str=18.0),
        "ruecklicht": make_mat("auto_led_rot", "#A00606", emission="#FF1810", emit_str=15.0),
        "blinker": make_mat("auto_blinker", "#E07800", emission="#FF8C00", emit_str=8.0),
        "kennzeichen": make_mat("auto_kennzeichen", "#EAECE9", roughness=0.45),
        "schaefer_blau": make_mat("auto_schaefer_blau", "#008BD0", metallic=0.15, roughness=0.26, coat=0.75),
        # Zug-Materialien
        "ice_weiss": make_car_paint("zug_ice_weiss", "#ECEFF2", metallic=0.10, roughness=0.22),
        "ice_rot": make_mat("zug_ice_rot", "#C81E24", roughness=0.26, coat=0.6),
        "zug_glas_warm": make_mat("zug_glas_warm", "#080E14", roughness=0.018, coat=1.0, coat_rough=0.01,
                                  emission="#FFD494", emit_str=1.6),
        "zug_stahl": make_mat("zug_fahrwerk", "#22262B", metallic=0.72, roughness=0.46),
        "zug_lok_rot": make_car_paint("zug_lok_rot", "#B81D24", metallic=0.24, roughness=0.26),
        "zug_lok_grau": make_mat("zug_lok_grau", "#444A50", metallic=0.48, roughness=0.38),
        "zug_coil": make_mat("zug_coil_stahl", "#C4C9CE", metallic=0.95, roughness=0.20),
        "bus_anzeige": make_mat("bus_zielanzeige", "#FFAA10", emission="#FF9900", emit_str=9.0),
    }


def make_wheel_mesh(name, mats, radius=0.33, width=0.22, spokes=10, red_caliper=True):
    bm = bmesh.new()
    seg = 32
    r_rim = radius * 0.69
    hw = width * 0.5
    tire_prof = [
        (-hw * 0.86, r_rim), (-hw * 1.00, r_rim + (radius - r_rim) * 0.42),
        (-hw * 0.93, radius * 0.985), (-hw * 0.74, radius),
        (hw * 0.74, radius), (hw * 0.93, radius * 0.985),
        (hw * 1.00, r_rim + (radius - r_rim) * 0.42), (hw * 0.86, r_rim),
    ]
    rings = []
    for k in range(seg):
        a = math.tau * k / seg
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((px, ca * pr, sa * pr)) for (px, pr) in tire_prof])
    for k in range(seg):
        kn = (k + 1) % seg
        for j in range(len(tire_prof) - 1):
            f = bm.faces.new((rings[k][j], rings[kn][j], rings[kn][j + 1], rings[k][j + 1]))
            f.material_index = 0
            f.smooth = True

    rim_prof = [
        (-hw * 0.85, r_rim * 0.91), (-hw * 0.85, r_rim * 1.01),
        (hw * 0.85, r_rim * 1.01), (hw * 0.85, r_rim * 0.91),
        (hw * 0.52, r_rim * 0.86), (-hw * 0.52, r_rim * 0.86),
    ]
    frings = []
    for k in range(seg):
        a = math.tau * k / seg
        ca, sa = math.cos(a), math.sin(a)
        frings.append([bm.verts.new((px, ca * pr, sa * pr)) for (px, pr) in rim_prof])
    for k in range(seg):
        kn = (k + 1) % seg
        for j in range(len(rim_prof)):
            jn = (j + 1) % len(rim_prof)
            f = bm.faces.new((frings[k][j], frings[kn][j], frings[kn][jn], frings[k][jn]))
            f.material_index = 1
            f.smooth = True

    # Bremsscheibe innen
    res_disc = bmesh.ops.create_cone(
        bm, cap_ends=True, segments=24, radius1=r_rim * 0.78, radius2=r_rim * 0.78, depth=width * 0.14,
        matrix=Matrix.Rotation(math.pi / 2, 4, "Y"),
    )
    vs = set(res_disc["verts"])
    for f in bm.faces:
        if all(v in vs for v in f.verts):
            f.material_index = 2

    # Nabenkappe + 5 Doppelspeichen außen
    sx = -hw * 0.68
    res_cap = bmesh.ops.create_cone(
        bm, cap_ends=True, segments=16, radius1=r_rim * 0.22, radius2=r_rim * 0.22, depth=width * 0.16,
        matrix=Matrix.Translation((sx, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Y"),
    )
    vs = set(res_cap["verts"])
    for f in bm.faces:
        if all(v in vs for v in f.verts):
            f.material_index = 1

    for s in range(spokes):
        ang = s * math.tau / spokes
        rm = r_rim * 0.54
        mat_s = (Matrix.Translation((sx, math.cos(ang) * rm, math.sin(ang) * rm))
                 @ Matrix.Rotation(ang, 4, "X")
                 @ Matrix.Diagonal((width * 0.11, r_rim * 0.78, r_rim * 0.085, 1.0)))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_s)
        vs = set(res["verts"])
        for f in bm.faces:
            if all(v in vs for v in f.verts):
                f.material_index = 1

    mat_cal = Matrix.Translation((-hw * 0.25, r_rim * 0.56, 0.04)) @ Matrix.Diagonal((width * 0.34, r_rim * 0.36, r_rim * 0.44, 1.0))
    res_cal = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_cal)
    vs = set(res_cal["verts"])
    for f in bm.faces:
        if all(v in vs for v in f.verts):
            f.material_index = 3

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mats["gummi"])
    me.materials.append(mats["alu"])
    me.materials.append(mats["scheibe"])
    me.materials.append(mats["sattel_rot"] if red_caliper else mats["scheibe"])
    return me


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


def loft_mesh(name, sections, mat_list, face_mat_fn=None, close_caps=True, bevel_w=0.025):
    """Präzises, schrumpffreies Loft-Mesh mit optionaler flächenweiser Materialzuordnung & WeightedNormal."""
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in sec] for sec in sections]
    n = len(rings[0])
    for i in range(len(rings) - 1):
        for j in range(n):
            jn = (j + 1) % n
            f = bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
            f.smooth = True
            if face_mat_fn is not None:
                f.material_index = face_mat_fn(i, j)
    if close_caps:
        f0 = bm.faces.new(list(reversed(rings[0])))
        f0.smooth = True
        f1 = bm.faces.new(rings[-1])
        f1.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mat_list:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    if bevel_w > 0:
        bev = o.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_w
        bev.segments = 2
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(26)
        bev.use_clamp_overlap = True
    wn = o.modifiers.new("WN", "WEIGHTED_NORMAL")
    wn.keep_sharp = False
    return o


def build_pkw(name, mats, paint_mat, length, width, ground_cl, wheel_r, wheel_w,
              profile_body, cabin_stations, has_rails=False, suv_trim=False):
    """
    Baut einen aerodynamischen, skulptierten modernen Pkw (Front -Y) mit:
    - fließendem Unterbau inkl. echten kreisrunden Radhaus-Ausschnitten
    - EINER bündigen Kabinen-/Glas-Schale (Windschutzscheibe, Seitenscheiben, B-Säulen, Dachhaut nahtlos integriert!)
    - zurückgesetztem Kühlergrill & schlanken Matrix-LED-Scheinwerfern unterhalb der Haubenkante
    """
    col = make_col(name)
    hw = width * 0.5
    hl = length * 0.5
    y_va = -length * 0.305
    y_ha = length * 0.295
    track_x = hw - wheel_w * 0.45

    def arch_lift(y):
        best = 0.0
        arch_r = wheel_r + 0.065
        for ay in (y_va, y_ha):
            dy = abs(y - ay)
            if dy < arch_r:
                # Saubere Kreisbogen-Aussparung um Radmitte Z = wheel_r
                z_arc = wheel_r * 0.96 + math.sqrt(max(0.0, arch_r * arch_r - dy * dy)) - (ground_cl + 0.02)
                best = max(best, z_arc)
        return best

    # 1. Unterbau-Karosserie mit engem Radhaus-Ausschnitt und Schulterkante
    # Jeder Ring hat 12 Punkte gegen den Uhrzeigersinn (Boden -> Schweller -> Radhauslippe -> Schulter -> Haube -> ...):
    body_secs = []
    for (yf, wf, zb, zbe, zd) in profile_body:
        y = yf * hl
        w = hw * wf
        lift = arch_lift(y)
        z_bot = ground_cl + zb
        z_arch = min(ground_cl + zbe - 0.07, ground_cl + zb + lift)
        in_arch = lift > 0.04
        w_in = w * (0.78 if in_arch else 0.88)
        w_lip = w * (0.96 if in_arch else 0.99)
        w_sh = w * 0.97
        w_hood = w * 0.78
        body_secs.append([
            (-w_in, y, z_bot),
            (-w_lip, y, z_arch),
            (-w, y, ground_cl + zbe * 0.65),
            (-w_sh, y, ground_cl + zbe),
            (-w_hood, y, ground_cl + zd - 0.025),
            (-w_hood * 0.42, y, ground_cl + zd),
            (w_hood * 0.42, y, ground_cl + zd),
            (w_hood, y, ground_cl + zd - 0.025),
            (w_sh, y, ground_cl + zbe),
            (w, y, ground_cl + zbe * 0.65),
            (w_lip, y, z_arch),
            (w_in, y, z_bot),
        ])

    # Dunkle Radhaus-Innenschale tief hinter dem Rad (Material Schwarz matt), außen sauber in Wagenfarbe!
    def body_mat_fn(si, fi):
        y_mid = 0.5 * (profile_body[si][0] + profile_body[si + 1][0]) * hl
        in_wheel = (abs(y_mid - y_va) < wheel_r + 0.05 or abs(y_mid - y_ha) < wheel_r + 0.05)
        if in_wheel and fi in (0, 10):
            return 1
        return 0

    body_obj = loft_mesh(f"{name}_karosserie", body_secs, [paint_mat, mats["plastik_matt"]],
                         face_mat_fn=body_mat_fn, close_caps=True, bevel_w=0.022)
    col.objects.link(body_obj)

    # 2. Nahtloses Kabinen-Greenhouse mit integrierten Scheiben, B-Säulen & Lackdach!
    # cabin_stations = [(yf, w_belt, w_roof, z_belt, z_roof, kind), ...]
    # Segmenttypen zwischen Station si und si+1: 'A_ws' (Frontscheibe), 'side_f' (vordere Tür), 'B' (B-Säule),
    #                                         'side_r' (hintere Tür), 'C_rw' (Heckscheibe)
    cab_secs = []
    for (yf, wfb, wfr, zb, zr, _) in cabin_stations:
        y = yf * hl
        wb = hw * wfb
        wr = hw * wfr
        z_gl_t = ground_cl + zr - 0.045
        cab_secs.append([
            (-wb, y, ground_cl + zb - 0.02),     # 0: links Gürtellinie
            (-wr, y, z_gl_t),                    # 1: links Dachkantrail (Fenster-Oberkante)
            (-wr * 0.72, y, ground_cl + zr),     # 2: links Dachkante
            (wr * 0.72, y, ground_cl + zr),      # 3: rechts Dachkante
            (wr, y, z_gl_t),                     # 4: rechts Dachkantrail
            (wb, y, ground_cl + zb - 0.02),      # 5: rechts Gürtellinie
        ])

    # Querschnitts-Kanten:
    # j=0: links Seitenscheibe (Belt->Cantrail)
    # j=1: links Cantrail/A-C-Säulenrahmen
    # j=2: Dachhaut (links->rechts)
    # j=3: rechts Cantrail/A-C-Säulenrahmen
    # j=4: rechts Seitenscheibe (Cantrail->Belt)
    # j=5: Unterseite (verdeckt in Karosserie)
    # Material-Indizes: 0=Lack, 1=Obsidianglas, 2=Klavierlack
    def cab_mat_fn(si, fi):
        seg_kind = cabin_stations[si][5]
        if seg_kind == "B":
            return 2 if fi in (0, 1, 3, 4) else 0
        if seg_kind in ("side_f", "side_r"):
            if fi in (0, 4):
                return 1
            if fi in (1, 3):
                return 0
            return 0
        if seg_kind in ("A_ws", "C_rw"):
            # Front-/Heckscheiben-Säulen links/rechts (fi in 1,3) Lack/Klavierlack; Glas in fi in 0,2,4?
            # Beachte: bei Station 0/Endstation kippt Segment nach vorn/hinten, cap f0 / f1 oder fi=2 schräg!
            if fi in (1, 3):
                return 2
            return 1
        return 0

    bm_c = bmesh.new()
    rings = [[bm_c.verts.new(p) for p in sec] for sec in cab_secs]
    for i in range(len(rings) - 1):
        for j in range(6):
            jn = (j + 1) % 6
            f = bm_c.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
            f.smooth = True
            f.material_index = cab_mat_fn(i, j)
    f0 = bm_c.faces.new(list(reversed(rings[0])))
    f0.material_index = 1  # Frontscheibe!
    f0.smooth = True
    f1 = bm_c.faces.new(rings[-1])
    f1.material_index = 1  # Heckscheibe!
    f1.smooth = True
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    me_c = bpy.data.meshes.new(f"{name}_kabine_mesh")
    bm_c.to_mesh(me_c)
    bm_c.free()
    for m in (paint_mat, mats["glas"], mats["schwarz_glanz"]):
        me_c.materials.append(m)
    cab_o = bpy.data.objects.new(f"{name}_kabine", me_c)
    bev = cab_o.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.015
    bev.segments = 2
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(28)
    bev.use_clamp_overlap = True
    wn = cab_o.modifiers.new("WN", "WEIGHTED_NORMAL")
    wn.keep_sharp = False
    col.objects.link(cab_o)

    # 3. Konturierte Front- & Heckdetails (Kühlergrill mit Lamellen, schlanke Matrix-LEDs IN der Frontschürze,
    #    LED-Rücklichtband, Sport-Diffusor, Außenspiegel mit lackierter Kappe, Türgriffe)
    bm = bmesh.new()
    # Front-Kühlergrill: bündig in der Schürze bei -hl * 0.992, sicher UNTERHALB Haube
    z_front_top = ground_cl + profile_body[0][4]
    z_grille = ground_cl + profile_body[0][3] * 0.72
    add_box(bm, (0.0, -hl * 0.992, z_grille), (hw * 0.94, 0.04, 0.22), 0)
    # 3 feine Chrom-Lamellen + Logo-Akzent im Kühlergrill
    for gz in (-0.055, 0.0, 0.055):
        add_box(bm, (0.0, -hl * 1.002, z_grille + gz), (hw * 0.88, 0.015, 0.016), 1)
    # Untere Frontspoiler-Lippe
    add_box(bm, (0.0, -hl * 0.985, ground_cl + profile_body[0][2] + 0.03), (hw * 1.48, 0.08, 0.045), 0)

    # Matrix-LED-Scheinwerfer: sauber in der Frontschürze unterhalb Haubenkante
    z_hl = ground_cl + profile_body[0][3] + 0.05
    for sx in (-1, 1):
        hx = sx * hw * 0.60
        add_box(bm, (hx, -hl * 0.962, z_hl), (0.30, 0.08, 0.075), 0, rot_z=sx * 0.14)
        add_box(bm, (hx, -hl * 0.985, z_hl + 0.014), (0.26, 0.024, 0.018), 2, rot_z=sx * 0.14)
        add_box(bm, (hx - sx * 0.02, -hl * 0.985, z_hl - 0.014), (0.18, 0.024, 0.018), 2, rot_z=sx * 0.14)

    # Durchgehendes LED-Rücklichtband bündig unterhalb der Kofferraumkante (+hl)
    z_rear_top = ground_cl + profile_body[-1][4]
    z_tl = z_rear_top - 0.07
    add_box(bm, (0.0, hl * 0.978, z_tl), (hw * 1.50, 0.06, 0.07), 0)
    add_box(bm, (0.0, hl * 0.992, z_tl), (hw * 1.44, 0.02, 0.016), 3)
    for sx in (-1, 1):
        add_box(bm, (sx * hw * 0.62, hl * 0.990, z_tl), (0.28, 0.022, 0.045), 3)

    # Heckdiffusor & Doppel-Auspuffrohre
    add_box(bm, (0.0, hl * 0.965, ground_cl + profile_body[-1][2] + 0.04), (hw * 1.24, 0.09, 0.10), 4)
    for sx in (-1, 1):
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=14, radius1=0.036, radius2=0.036, depth=0.08,
            matrix=Matrix.Translation((sx * hw * 0.50, hl * 0.985, ground_cl + profile_body[-1][2] + 0.03))
            @ Matrix.Rotation(math.pi / 2, 4, "X"),
        )

    # Aerodynamische Seitenspiegel & bündige Türgriffe
    y_a_bot = cabin_stations[0][0] * hl
    y_b_mid = cabin_stations[2][0] * hl
    y_c_top = cabin_stations[4][0] * hl
    z_belt_f = ground_cl + cabin_stations[1][3]
    z_roof_top = ground_cl + cabin_stations[2][4]
    for sx in (-1, 1):
        # Bündiger Seitenspiegel am Türdreieck
        add_box(bm, (sx * (hw * 0.94), y_a_bot + 0.38, z_belt_f - 0.02), (0.09, 0.04, 0.022), 0, rot_z=-sx * 0.18)
        add_box(bm, (sx * (hw * 0.995), y_a_bot + 0.40, z_belt_f), (0.13, 0.085, 0.065), 6, rot_z=-sx * 0.14)
        # Bündige Türgriffe
        for gy in (y_b_mid - 0.10, y_c_top - 0.25):
            add_box(bm, (sx * (hw * 0.982), gy, z_belt_f - 0.12), (0.020, 0.16, 0.024), 1)
        # Radhaus-Innenblende tiefschwarz hinter dem Rad (damit kein Spalt durchscheint)
        for ay in (y_va, y_ha):
            add_box(bm, (sx * (track_x - 0.14), ay, wheel_r * 1.02), (0.18, wheel_r * 1.60, wheel_r * 1.15), 4)

    if has_rails:
        rail_cy = 0.5 * (cabin_stations[1][0] + cabin_stations[4][0]) * hl
        rail_len = (cabin_stations[4][0] - cabin_stations[1][0]) * hl * 0.78
        for sx in (-1, 1):
            add_box(bm, (sx * hw * 0.54, rail_cy, z_roof_top + 0.020), (0.026, rail_len, 0.026), 1)

    add_box(bm, (0.0, -hl * 0.996, ground_cl + 0.22), (0.46, 0.02, 0.095), 5)
    add_box(bm, (0.0, hl * 0.996, ground_cl + 0.28), (0.46, 0.02, 0.095), 5)
    add_box(bm, (0.0, y_c_top - 0.10, z_roof_top + 0.025), (0.036, 0.14, 0.050), 0, rot_x=0.22)

    me_det = bpy.data.meshes.new(f"{name}_details_mesh")
    bm.to_mesh(me_det)
    bm.free()
    for m in (mats["schwarz_glanz"], mats["chrom"], mats["scheinwerfer"],
              mats["ruecklicht"], mats["plastik_matt"], mats["kennzeichen"], paint_mat):
        me_det.materials.append(m)
    col.objects.link(bpy.data.objects.new(f"{name}_details", me_det))

    wheel_me = make_wheel_mesh(f"{name}_rad_mesh", mats, radius=wheel_r, width=wheel_w, red_caliper=True)
    for rn, rx, ry in (("rad_vl", -track_x, y_va), ("rad_vr", track_x, y_va),
                       ("rad_hl", -track_x, y_ha), ("rad_hr", track_x, y_ha)):
        rw = bpy.data.objects.new(f"{name}_{rn}", wheel_me)
        rw.location = (rx, ry, wheel_r)
        if rx > 0:
            rw.rotation_euler = (0.0, 0.0, math.pi)
        col.objects.link(rw)
    return col


def build_porsche_coupe(mats, name="auto_coupe"):
    """Importiert den echten skulptierten Porsche GT3 RS (~15k Polygone, Z=0, Front -Y, 4.57 m lang)."""
    if not PORSCHE_GLB.exists():
        return None
    col = make_col(name)
    tmp = make_col("_tmp_porsche")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(PORSCHE_GLB))
    bpy.context.view_layer.update()
    imported = [o for o in bpy.data.objects if o not in before]

    meshes = []
    for o in imported:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        tmp.objects.link(o)
        if o.type == "MESH":
            pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
            # Schattenebene unter dem Auto verwerfen
            if min(p.z for p in pts) < -0.15 and (max(p.z for p in pts) - min(p.z for p in pts)) < 0.15:
                continue
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
            if o.data.users > 1:
                o.data = o.data.copy()
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            o.select_set(False)
            meshes.append(o)

    if not meshes:
        return col
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name

    xs = [v.co.x for v in joined.data.vertices]
    ys = [v.co.y for v in joined.data.vertices]
    zs = [v.co.z for v in joined.data.vertices]
    cur_len = max(ys) - min(ys)
    scale_f = 4.57 / cur_len if cur_len > 0.1 else 1.0
    cx, cy, mz = 0.5 * (min(xs) + max(xs)), 0.5 * (min(ys) + max(ys)), min(zs)
    for v in joined.data.vertices:
        v.co.x = (v.co.x - cx) * scale_f
        v.co.y = (v.co.y - cy) * scale_f
        v.co.z = (v.co.z - mz) * scale_f

    if len(joined.data.polygons) > 120000:
        mod = joined.modifiers.new("dec", "DECIMATE")
        mod.ratio = 120000.0 / len(joined.data.polygons)
        bpy.ops.object.modifier_apply(modifier="dec")

    for slot in joined.material_slots:
        m = slot.material
        if not m:
            continue
        mn = m.name.lower()
        if "carpaint" in mn or "paint" in mn:
            slot.material = make_car_paint("porsche_gt3_silber", "#CFD4D8", metallic=0.86, roughness=0.14)
        elif "glass" in mn or "window" in mn:
            slot.material = mats["glas"]

    tmp.objects.unlink(joined)
    col.objects.link(joined)
    for o in list(tmp.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(tmp)
    return col


def build_van(name, mats):
    """Moderner SCHÄFER Sprinter-Transporter (5.95 × 2.02 × 2.65 m, Front -Y)."""
    col = make_col(name)
    paint = make_car_paint("van_weiss", "#F0F2F4", metallic=0.18, roughness=0.26)
    length, width, gc = 5.95, 2.02, 0.22
    hw, hl = width * 0.5, length * 0.5
    y_va, y_ha = -hl * 0.62, hl * 0.55
    wr, ww = 0.36, 0.24
    track_x = hw - ww * 0.45

    prof = [
        (-1.00, 0.84, 0.06, 0.55, 0.80), (-0.92, 0.96, 0.02, 0.80, 1.02),
        (-0.70, 0.99, 0.00, 0.95, 1.16), (-0.46, 1.00, 0.00, 1.25, 2.38),
        (0.00, 1.00, 0.00, 1.25, 2.40), (0.55, 1.00, 0.00, 1.25, 2.38),
        (0.95, 0.98, 0.02, 1.22, 2.34), (1.00, 0.90, 0.08, 1.15, 2.26),
    ]
    secs = []
    for (yf, wf, zb, zbe, zd) in prof:
        y = yf * hl
        w = hw * wf - (0.03 if (abs(y - y_va) < wr or abs(y - y_ha) < wr) else 0.0)
        secs.append([
            (-w * 0.9, y, gc + zb), (-w, y, gc + zbe * 0.45), (-w, y, gc + zbe),
            (-w * 0.95, y, gc + zd - 0.12), (-w * 0.80, y, gc + zd),
            (w * 0.80, y, gc + zd), (w * 0.95, y, gc + zd - 0.12),
            (w, y, gc + zbe), (w, y, gc + zbe * 0.45), (w * 0.9, y, gc + zb),
        ])
    col.objects.link(loft_mesh(f"{name}_aufbau", secs, [paint], close_caps=True, bevel_w=0.04))

    bm = bmesh.new()
    add_box(bm, (0.0, -hl * 0.58, gc + 1.68), (width * 0.88, 0.72, 0.82), 0, rot_x=0.45)
    add_box(bm, (0.0, -hl * 0.98, gc + 0.58), (width * 0.62, 0.06, 0.28), 1)
    for sx in (-1, 1):
        add_box(bm, (sx * hw * 0.70, -hl * 0.97, gc + 0.68), (0.24, 0.08, 0.14), 2)
        add_box(bm, (sx * hw * 0.82, hl * 0.99, gc + 0.85), (0.14, 0.05, 0.34), 3)
        add_box(bm, (sx * (hw + 0.005), 0.55, gc + 1.15), (0.02, 3.35, 0.14), 4)
        add_box(bm, (sx * (hw * 1.04), -hl * 0.46, gc + 1.28), (0.15, 0.09, 0.16), 1)
        for ay in (y_va, y_ha):
            add_box(bm, (sx * (track_x - 0.14), ay, wr * 0.95), (0.16, wr * 1.6, wr * 1.1), 1)
    add_box(bm, (0.0, hl + 0.005, gc + 1.55), (1.10, 0.02, 0.24), 4)
    me = bpy.data.meshes.new(f"{name}_det_mesh")
    bm.to_mesh(me)
    bm.free()
    for m in (mats["glas"], mats["plastik_matt"], mats["scheinwerfer"], mats["ruecklicht"], mats["schaefer_blau"]):
        me.materials.append(m)
    col.objects.link(bpy.data.objects.new(f"{name}_details", me))

    wme = make_wheel_mesh(f"{name}_rad_mesh", mats, radius=wr, width=ww)
    for rn, rx, ry in (("rad_vl", -track_x, y_va), ("rad_vr", track_x, y_va), ("rad_hl", -track_x, y_ha), ("rad_hr", track_x, y_ha)):
        rw = bpy.data.objects.new(f"{name}_{rn}", wme)
        rw.location = (rx, ry, wr)
        if rx > 0:
            rw.rotation_euler = (0.0, 0.0, math.pi)
        col.objects.link(rw)
    return col


def build_bus(name, mats):
    col = make_col(name)
    paint = make_car_paint("bus_silberweiss", "#EDF0F2", metallic=0.25, roughness=0.28)
    L, W, H = 12.0, 2.55, 3.10
    hw, hl = W * 0.5, L * 0.5
    wr, ww = 0.48, 0.28
    y_va, y_ha = -3.7, 3.2
    track_x = hw - ww * 0.5

    bm = bmesh.new()
    add_box(bm, (0, 0, 0.72), (W, L, 0.88), 0)
    add_box(bm, (0, 0, H - 0.22), (W - 0.04, L - 0.06, 0.44), 0)
    add_box(bm, (0, -1.2, H + 0.14), (1.75, 3.4, 0.28), 3)
    add_box(bm, (0, 2.8, H + 0.12), (1.65, 2.6, 0.24), 3)
    add_box(bm, (0, 0.02, 1.92), (W - 0.02, L - 0.04, 1.54), 1)
    add_box(bm, (0, -hl - 0.005, 1.90), (W - 0.14, 0.04, 1.50), 1)
    add_box(bm, (0, -hl - 0.015, 2.74), (1.65, 0.04, 0.24), 5)
    add_box(bm, (0, -hl + 0.02, 0.48), (W - 0.2, 0.12, 0.30), 3)
    for sx in (-1, 1):
        add_box(bm, (sx * (hw - 0.28), -hl - 0.005, 0.62), (0.34, 0.04, 0.12), 6)
        add_box(bm, (sx * (hw - 0.25), hl + 0.005, 0.82), (0.28, 0.04, 0.36), 7)
        add_box(bm, (sx * (hw + 0.005), 0.2, 1.05), (0.02, L - 0.4, 0.18), 4)
        for px in range(-4, 5):
            add_box(bm, (sx * hw, px * 1.32, 1.92), (0.04, 0.12, 1.52), 2)
        for ay in (y_va, y_ha):
            add_box(bm, (sx * (track_x - 0.16), ay, wr), (0.22, wr * 1.8, wr * 1.2), 3)
    me = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(me)
    bm.free()
    for m in (paint, mats["glas"], mats["schwarz_glanz"], mats["plastik_matt"],
              mats["schaefer_blau"], mats["bus_anzeige"], mats["scheinwerfer"], mats["ruecklicht"]):
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bev = o.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.05
    bev.segments = 2
    bev.limit_method = "ANGLE"
    col.objects.link(o)

    wme = make_wheel_mesh(f"{name}_rad_mesh", mats, radius=wr, width=ww, spokes=8)
    for rn, rx, ry in (("rad_vl", -track_x, y_va), ("rad_vr", track_x, y_va), ("rad_hl", -track_x, y_ha), ("rad_hr", track_x, y_ha)):
        rw = bpy.data.objects.new(f"{name}_{rn}", wme)
        rw.location = (rx, ry, wr)
        if rx > 0:
            rw.rotation_euler = (0.0, 0.0, math.pi)
        col.objects.link(rw)
    return col


def add_pantograph(bm, cy, z_base, mi_stahl, mi_rot):
    """Dach-Stromabnehmer mit Isolatoren, Unter-/Oberholm und Doppelschleifstück."""
    # Grundrahmen & 3 Isolatoren
    for sx in (-0.52, 0.52):
        add_box(bm, (sx, cy - 0.45, z_base + 0.08), (0.10, 0.10, 0.16), mi_rot)
    add_box(bm, (0.0, cy + 0.45, z_base + 0.08), (0.10, 0.10, 0.16), mi_rot)
    add_box(bm, (0.0, cy, z_base + 0.18), (1.15, 0.95, 0.05), mi_stahl)
    # Scheren-Holme (Unterarm nach hinten +Y, Oberarm nach vorn -Y)
    add_box(bm, (0.0, cy + 0.35, z_base + 0.42), (0.12, 1.05, 0.055), mi_rot, rot_x=math.radians(-30))
    add_box(bm, (0.0, cy + 0.25, z_base + 0.85), (0.08, 1.25, 0.045), mi_stahl, rot_x=math.radians(26))
    # Schleifleiste / Wippe oben
    for dy in (-0.10, 0.10):
        add_box(bm, (0.0, cy - 0.25 + dy, z_base + 1.12), (1.58, 0.045, 0.04), mi_stahl)


def build_trains(mats):
    """Züge exakt im Vertrag von karte.py: Heck Y = 0, Front Y = -Länge, Z = 0 Schienenoberkante."""
    def build_ice(col_name, is_head):
        col = make_col(col_name)
        L = 25.0
        bm_b = bmesh.new()
        add_box(bm_b, (0, -L * 0.49 if is_head else -L * 0.5, 0.68), (2.64, L - 0.9 if is_head else L - 1.0, 0.56), 0)
        if is_head:
            add_box(bm_b, (0, -24.3, 0.62), (1.70, 1.35, 0.42), 0)
        for dy in (-4.0, -20.5):
            add_box(bm_b, (0, dy, 0.46), (2.45, 3.2, 0.50), 0)
            for sx in (-0.75, 0.75):
                for wy in (dy - 1.0, dy + 1.0):
                    bmesh.ops.create_cone(
                        bm_b, cap_ends=True, segments=18, radius1=0.44, radius2=0.44, depth=0.14,
                        matrix=Matrix.Translation((sx, wy, 0.44)) @ Matrix.Rotation(math.pi / 2, 4, "Y"),
                    )

        if is_head:
            stations = [
                (0.0, 1.46, 0.90, 3.85, False),
                (-15.8, 1.46, 0.90, 3.85, False),
                (-18.2, 1.42, 0.90, 3.55, True),    # bündige Cockpit-Windschutzscheibe!
                (-21.2, 1.32, 0.88, 2.75, True),    # Scheibenunterkante
                (-23.0, 1.15, 0.84, 2.05, False),
                (-24.3, 0.88, 0.82, 1.48, False),
                (-24.95, 0.52, 0.80, 1.12, False),
            ]
        else:
            stations = [(0.0, 1.46, 0.90, 3.85, False), (-L, 1.46, 0.90, 3.85, False)]

        secs = []
        for (y, hw, zb, zt, _) in stations:
            secs.append([
                (-hw * 0.88, y, zb), (-hw, y, zb + 0.35), (-hw, y, zt - 0.55),
                (-hw * 0.65, y, zt), (hw * 0.65, y, zt),
                (hw, y, zt - 0.55), (hw, y, zb + 0.35), (hw * 0.88, y, zb),
            ])

        def ice_mat_fn(si, fi):
            # Bündige schräge Cockpitscheibe exakt im Nasen-Loft!
            if is_head and stations[si][4] and fi == 3:
                return 1
            if is_head and stations[si][4] and fi in (2, 4):
                return 2
            return 0

        col.objects.link(loft_mesh(
            f"{col_name}_kasten", secs,
            [mats["ice_weiss"], mats["glas"], mats["schwarz_glanz"]],
            face_mat_fn=ice_mat_fn, close_caps=True, bevel_w=0.04,
        ))

        # Dunkles durchgehendes Fensterband + einzelne warm leuchtende Passagierfenster
        band_len = 14.8 if is_head else 23.4
        band_cy = -8.4 if is_head else -12.5
        add_box(bm_b, (0, band_cy, 2.52), (2.93, band_len, 0.92), 5)
        n_win = 8 if is_head else 12
        for w_i in range(n_win):
            wy = -1.8 - w_i * 1.80
            add_box(bm_b, (0, wy, 2.52), (2.95, 1.34, 0.74), 1)
        stripe_len = 15.6 if is_head else 23.6
        add_box(bm_b, (0, -stripe_len * 0.5 - 0.5, 1.72), (2.95, stripe_len, 0.22), 2)

        if is_head:
            # 3 bündige LED-Spitzenlichter in der Nasenkontur (kein schwebender Kasten mehr!)
            for lx in (-0.60, 0.60):
                add_box(bm_b, (lx, -24.15, 1.28), (0.28, 0.14, 0.11), 4, rot_x=0.28)
            add_box(bm_b, (0.0, -18.25, 3.55), (0.32, 0.12, 0.08), 4, rot_x=0.22)
        else:
            # Hochspannungswanne + Stromabnehmer auf Speise-/Stromabnehmerwagen
            add_box(bm_b, (0, -12.5, 3.88), (1.5, 5.2, 0.14), 0)
            add_pantograph(bm_b, -12.5, 3.92, 6, 2)

        me = bpy.data.meshes.new(f"{col_name}_det_mesh")
        bm_b.to_mesh(me)
        bm_b.free()
        for m in (mats["zug_stahl"], mats["zug_glas_warm"], mats["ice_rot"],
                  mats["glas"], mats["scheinwerfer"], mats["schwarz_glanz"], mats["alu"]):
            me.materials.append(m)
        col.objects.link(bpy.data.objects.new(f"{col_name}_details", me))
        return col

    build_ice("zug_ice_kopf", True)
    build_ice("zug_ice_wagen", False)

    # Moderne Vectron-E-Lok (19 m) mit schrägen Führerstandsnasen & 2 Scheren-Stromabnehmern
    col_lok = make_col("zug_gueter_lok")
    L_lok = 19.0
    lok_secs = []
    for (y, hw, zb, zt) in [
        (0.0, 1.38, 1.05, 2.20), (-0.45, 1.46, 1.05, 3.20), (-1.40, 1.48, 1.05, 3.88),
        (-L_lok + 1.40, 1.48, 1.05, 3.88), (-L_lok + 0.45, 1.46, 1.05, 3.20), (-L_lok, 1.38, 1.05, 2.20),
    ]:
        lok_secs.append([
            (-hw * 0.92, y, zb), (-hw, y, zb + 0.25), (-hw, y, zt - 0.35),
            (-hw * 0.78, y, zt), (hw * 0.78, y, zt),
            (hw, y, zt - 0.35), (hw, y, zb + 0.25), (hw * 0.92, y, zb),
        ])

    def lok_mat_fn(si, fi):
        if si in (1, 3) and fi == 3:
            return 1  # bündige schräge Führerstands-Windschutzscheibe
        if si in (0, 4):
            return 2  # weiß/lichtgrauer Kontrastbalken vorn/hinten
        return 0

    col_lok.objects.link(loft_mesh(
        "zug_gueter_lok_kasten", lok_secs,
        [mats["zug_lok_rot"], mats["glas"], mats["ice_weiss"]],
        face_mat_fn=lok_mat_fn, close_caps=True, bevel_w=0.035,
    ))

    bm_l = bmesh.new()
    add_box(bm_l, (0, -L_lok * 0.5, 0.72), (2.78, L_lok - 0.5, 0.65), 0)
    for dy in (-3.6, -L_lok + 3.6):
        add_box(bm_l, (0, dy, 0.46), (2.48, 3.4, 0.52), 0)
        for sx in (-0.75, 0.75):
            for wy in (dy - 1.1, dy + 1.1):
                bmesh.ops.create_cone(
                    bm_l, cap_ends=True, segments=18, radius1=0.46, radius2=0.46, depth=0.14,
                    matrix=Matrix.Translation((sx, wy, 0.46)) @ Matrix.Rotation(math.pi / 2, 4, "Y"),
                )
    # Seitliche Lüftungsgitter & Maschinenraumfenster (keine Passagierfensterreihe!)
    for ky in (-4.8, -9.5, -14.2):
        add_box(bm_l, (0, ky, 2.75), (2.98, 2.6, 1.05), 1)
    # 3 LED-Spitzenlichter + DB-Scheibenrahmen vorn (-Y) und hinten (0)
    for fy, sgn in ((-0.28, 1), (-L_lok + 0.28, -1)):
        for lx in (-0.82, 0.82):
            add_box(bm_l, (lx, fy, 1.60), (0.28, 0.14, 0.16), 3)
        add_box(bm_l, (0.0, fy - sgn * 0.55, 3.45), (0.28, 0.10, 0.10), 3)
    # 2 echte Scheren-Stromabnehmer auf dem Lokdach (Z=3.88)
    add_box(bm_l, (0, -L_lok * 0.5, 3.92), (2.0, L_lok - 4.0, 0.10), 1)
    for py in (-4.5, -14.5):
        add_pantograph(bm_l, py, 3.96, 4, 2)

    me_l = bpy.data.meshes.new("zug_gueter_lok_det_mesh")
    bm_l.to_mesh(me_l)
    bm_l.free()
    for m in (mats["zug_stahl"], mats["zug_lok_grau"], mats["ice_rot"], mats["scheinwerfer"], mats["alu"]):
        me_l.materials.append(m)
    col_lok.objects.link(bpy.data.objects.new("zug_gueter_lok_details", me_l))

    # Containerwagen (18 m)
    col_ct = make_col("zug_gueter_container")
    bm_c = bmesh.new()
    L_w = 18.0
    add_box(bm_c, (0, -L_w * 0.5, 1.05), (2.65, L_w - 0.4, 0.35), 0)
    for dy in (-2.5, -15.5):
        add_box(bm_c, (0, dy, 0.46), (2.40, 2.6, 0.52), 0)
    add_box(bm_c, (0, -5.6, 2.55), (2.44, 6.2, 2.58), 1)
    add_box(bm_c, (0, -12.4, 2.55), (2.44, 6.2, 2.58), 2)
    me_c = bpy.data.meshes.new("zug_gueter_container_mesh")
    bm_c.to_mesh(me_c)
    bm_c.free()
    for m in (mats["zug_stahl"], mats["schaefer_blau"], mats["zug_lok_rot"]):
        me_c.materials.append(m)
    col_ct.objects.link(bpy.data.objects.new("zug_gueter_container", me_c))

    # Coil-Wagen EMW Stahl (18 m)
    col_co = make_col("zug_gueter_coils")
    bm_co = bmesh.new()
    add_box(bm_co, (0, -L_w * 0.5, 1.10), (2.68, L_w - 0.4, 0.42), 0)
    for dy in (-2.5, -15.5):
        add_box(bm_co, (0, dy, 0.46), (2.40, 2.6, 0.52), 0)
    for k in range(4):
        cy = -3.2 - k * 3.85
        add_box(bm_co, (0, cy, 1.42), (2.05, 1.75, 0.32), 0)
        res = bmesh.ops.create_cone(
            bm_co, cap_ends=True, segments=28, radius1=0.82, radius2=0.82, depth=1.35,
            matrix=Matrix.Translation((0, cy, 2.28)) @ Matrix.Rotation(math.pi / 2, 4, "Y"),
        )
        vs = set(res["verts"])
        for f in bm_co.faces:
            if all(v in vs for v in f.verts):
                f.material_index = 1
    me_co = bpy.data.meshes.new("zug_gueter_coils_mesh")
    bm_co.to_mesh(me_co)
    bm_co.free()
    for m in (mats["zug_stahl"], mats["zug_coil"]):
        me_co.materials.append(m)
    col_co.objects.link(bpy.data.objects.new("zug_gueter_coils", me_co))


def build_all():
    clear_scene()
    mats = build_shared_mats()

    # 12+ dichte Karosseriestationen entlang Y (yf, w_frac, z_bot, z_belt, z_deck)
    p_limo_b = [
        (-1.00, 0.78, 0.04, 0.44, 0.56), (-0.95, 0.90, 0.02, 0.56, 0.68), (-0.84, 0.96, 0.00, 0.68, 0.78),
        (-0.62, 0.98, 0.00, 0.74, 0.84), (-0.42, 0.99, 0.00, 0.77, 0.85), (0.00, 1.00, 0.00, 0.79, 0.85),
        (0.45, 0.99, 0.00, 0.81, 0.88), (0.62, 0.98, 0.00, 0.83, 0.92), (0.84, 0.95, 0.02, 0.83, 0.93),
        (0.95, 0.88, 0.05, 0.78, 0.90), (1.00, 0.76, 0.09, 0.68, 0.82),
    ]
    p_limo_c = [
        (-0.46, 0.86, 0.72, 0.84, 0.86, "A_ws"),
        (-0.18, 0.84, 0.68, 0.84, 1.28, "side_f"),
        (0.06, 0.84, 0.68, 0.85, 1.28, "B"),
        (0.11, 0.84, 0.68, 0.85, 1.28, "side_r"),
        (0.36, 0.83, 0.68, 0.87, 1.26, "C_rw"),
        (0.68, 0.80, 0.70, 0.92, 0.95, "end"),
    ]
    build_pkw("auto_limousine", mats, make_car_paint("lack_obsidian", "#161A20"),
              4.84, 1.86, 0.14, 0.34, 0.23, p_limo_b, p_limo_c)

    p_kombi_c = [
        (-0.46, 0.86, 0.72, 0.84, 0.86, "A_ws"),
        (-0.18, 0.84, 0.68, 0.84, 1.30, "side_f"),
        (0.06, 0.84, 0.68, 0.85, 1.30, "B"),
        (0.11, 0.84, 0.68, 0.85, 1.30, "side_r"),
        (0.62, 0.83, 0.66, 0.87, 1.27, "C_rw"),
        (0.86, 0.80, 0.68, 0.91, 0.95, "end"),
    ]
    build_pkw("auto_kombi", mats, make_car_paint("lack_graphit", "#464C54"),
              4.88, 1.86, 0.14, 0.34, 0.23, p_limo_b, p_kombi_c, has_rails=True)

    p_suv_b = [
        (-1.00, 0.80, 0.05, 0.52, 0.66), (-0.94, 0.92, 0.02, 0.68, 0.82), (-0.82, 0.97, 0.00, 0.82, 0.94),
        (-0.58, 0.99, 0.00, 0.88, 0.98), (-0.35, 1.00, 0.00, 0.90, 0.99), (0.00, 1.00, 0.00, 0.91, 0.99),
        (0.42, 0.99, 0.00, 0.93, 1.02), (0.65, 0.98, 0.00, 0.95, 1.04), (0.85, 0.96, 0.02, 0.95, 1.04),
        (0.95, 0.90, 0.06, 0.88, 1.00), (1.00, 0.80, 0.10, 0.78, 0.92),
    ]
    p_suv_c = [
        (-0.46, 0.86, 0.72, 0.96, 0.99, "A_ws"),
        (-0.16, 0.85, 0.70, 0.96, 1.46, "side_f"),
        (0.08, 0.85, 0.70, 0.97, 1.46, "B"),
        (0.13, 0.85, 0.70, 0.97, 1.46, "side_r"),
        (0.64, 0.84, 0.68, 0.99, 1.43, "C_rw"),
        (0.88, 0.82, 0.70, 1.02, 1.06, "end"),
    ]
    build_pkw("auto_suv", mats, make_car_paint("lack_perlweiss", "#ECEEEB", metallic=0.28),
              4.76, 1.94, 0.19, 0.37, 0.25, p_suv_b, p_suv_c, has_rails=True, suv_trim=True)

    p_komp_c = [
        (-0.48, 0.86, 0.72, 0.82, 0.85, "A_ws"),
        (-0.18, 0.84, 0.68, 0.82, 1.28, "side_f"),
        (0.06, 0.84, 0.68, 0.83, 1.28, "B"),
        (0.11, 0.84, 0.68, 0.83, 1.28, "side_r"),
        (0.58, 0.83, 0.67, 0.86, 1.25, "C_rw"),
        (0.84, 0.80, 0.68, 0.90, 0.94, "end"),
    ]
    build_pkw("auto_kompakt", mats, make_car_paint("lack_tiefblau", "#163B66"),
              4.32, 1.80, 0.14, 0.32, 0.21, p_limo_b, p_komp_c)

    if not build_porsche_coupe(mats, "auto_coupe"):
        build_pkw("auto_coupe", mats, make_car_paint("lack_silber_gt", "#CBD1D6", metallic=0.88, roughness=0.16),
                  4.64, 1.92, 0.12, 0.35, 0.25, p_limo_b, p_limo_c)

    build_van("auto_transporter", mats)
    build_bus("auto_bus", mats)
    build_trains(mats)

    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT), compress=True)

    print("=== REALAUTO SUMMARY ===")
    for col in bpy.data.collections:
        tris = sum(len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
        print(f"  {col.name}: objs={len(col.all_objects)} polys={tris}")

    render_previews()


def render_previews():
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    hilfe = make_col("_hilfe")

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=90.0)
    me = bpy.data.meshes.new("_boden")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(make_mat("_boden_mat", "#5f6368", roughness=0.72))
    hilfe.objects.link(bpy.data.objects.new("_boden", me))

    sun = bpy.data.lights.new("_sun", "SUN")
    sun.energy = 3.2
    so = bpy.data.objects.new("_sun", sun)
    so.rotation_euler = (math.radians(48), 0.0, math.radians(38))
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
    for c in all_cols:
        if c.name in vl_children:
            vl_children[c.name].exclude = True

    lineup = [
        ("auto_coupe", (-5.8, 0.0, 0.0), 32),
        ("auto_limousine", (-2.9, 0.0, 0.0), 32),
        ("auto_kombi", (0.0, 0.0, 0.0), 32),
        ("auto_suv", (2.9, 0.0, 0.0), 32),
        ("auto_kompakt", (5.8, 0.0, 0.0), 32),
    ]
    insts = []
    for cname, loc, deg in lineup:
        o = bpy.data.objects.new("prev_" + cname, None)
        o.instance_type = "COLLECTION"
        o.instance_collection = bpy.data.collections[cname]
        o.location = loc
        o.rotation_euler = (0, 0, math.radians(deg))
        hilfe.objects.link(o)
        insts.append(o)
    cam.location = (0.0, -14.8, 3.3)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.7)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(VORSCHAU_DIR / "pkw_galerie.png")
    bpy.ops.render.render(write_still=True)

    # Nahaufnahme Porsche GT3 RS + Limousine
    cam_d.lens = 55
    cam.location = (-6.8, -6.2, 1.75)
    cam.rotation_euler = (Vector((-4.2, 0.0, 0.65)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(VORSCHAU_DIR / "pkw_closeup.png")
    bpy.ops.render.render(write_still=True)

    for o in insts:
        bpy.data.objects.remove(o, do_unlink=True)

    cam_d.lens = 42
    train_insts = [
        ("zug_ice_kopf", (-2.6, 0.0, 0.0)),
        ("zug_ice_wagen", (-2.6, 25.8, 0.0)),
        ("zug_gueter_lok", (3.2, 0.0, 0.0)),
        ("zug_gueter_coils", (3.2, 19.8, 0.0)),
    ]
    for cname, loc in train_insts:
        o = bpy.data.objects.new("prev_" + cname, None)
        o.instance_type = "COLLECTION"
        o.instance_collection = bpy.data.collections[cname]
        o.location = loc
        hilfe.objects.link(o)
    cam.location = (-16.0, -34.0, 9.5)
    cam.rotation_euler = (Vector((0.0, -8.0, 1.8)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(VORSCHAU_DIR / "zuege_galerie.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_all()
