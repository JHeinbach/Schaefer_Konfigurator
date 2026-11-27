# Inhalt: Blender-4.5-Skript zur prozeduralen Erzeugung der 5 SCHAEFER-Fahrzeug-Bausteine
# (lkw_sattelzug_it, lkw_sattelzug_be, lkw_sattelzug_werke, lkw_keg, transporter)
# fuer die interaktive SCHAEFER-Produktwelt inkl. Cycles-Vorschaubildern und Selbstpruefung.
#
# Aufruf (headless):
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python lkw.py

import math
import os
import random
import time

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# Fester Seed fuer deterministische Erzeugung
RANDOM_SEED = 20261127
random.seed(RANDOM_SEED)

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
IMG_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "..", "..", "..", "public", "assets", "img"))
BLEND_OUT = os.path.join(SCRIPT_DIR, "lkw.blend")
PREVIEW_DIR = os.path.join(SCRIPT_DIR, "vorschau")

LOGO_IT_PATH = os.path.join(IMG_DIR, "schaefer-it-systems-logo.png")
LOGO_BE_PATH = os.path.join(IMG_DIR, "schaefer-betriebseinrichtungen-logo.png")
LOGO_ZEICHEN_PATH = os.path.join(IMG_DIR, "schaefer-zeichen-180.png")

COLLECTION_NAMES = [
    "lkw_sattelzug_it",
    "lkw_sattelzug_be",
    "lkw_sattelzug_werke",
    "lkw_keg",
    "transporter",
]

RENDER_SAMPLES = int(os.environ.get("LKW_SAMPLES", "64"))
RENDER_W = int(os.environ.get("LKW_WIDTH", "1600"))
RENDER_H = int(os.environ.get("LKW_HEIGHT", "1000"))
SKIP_RENDER = os.environ.get("LKW_SKIP_RENDER", "0") == "1"


# =============================================================================
# 1. Hilfsfunktionen: Farben, Szene, Sammlungen, BMesh & Materialien
# =============================================================================

def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def ensure_collection(name):
    if name in bpy.data.collections:
        col = bpy.data.collections[name]
    else:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def link_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def get_world_translation(obj):
    pos = Vector((0.0, 0.0, 0.0))
    cur = obj
    while cur is not None:
        pos += cur.location
        cur = cur.parent
    return pos


def make_empty(name, col, location=(0.0, 0.0, 0.0), parent=None, display_size=0.5):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = display_size
    link_to_collection(obj, col)
    if parent is not None:
        obj.parent = parent
        obj.location = Vector(location) - get_world_translation(parent)
    else:
        obj.location = Vector(location)
    return obj


def make_mesh_object(name, mesh, col, location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0),
                     parent=None, shadow=True):
    obj = bpy.data.objects.new(name, mesh)
    link_to_collection(obj, col)
    obj.visible_shadow = shadow
    if parent is not None:
        obj.parent = parent
        obj.location = Vector(location) - get_world_translation(parent)
    else:
        obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    return obj


def smooth_by_angle(bm, angle_deg=35.0):
    thresh = math.radians(angle_deg)
    bm.normal_update()
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0.0) < thresh
        else:
            e.smooth = False


def mesh_from_bm(name, bm, materials=None, smooth_angle=35.0, recalc_normals=True):
    if recalc_normals:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if smooth_angle is not None:
        smooth_by_angle(bm, smooth_angle)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if materials:
        for m in materials:
            mesh.materials.append(m)
    mesh.update()
    return mesh


def add_bevel_box(bm, center, size, bevel=0.012, segments=2, mat_idx=0):
    cx, cy, cz = center
    sx, sy, sz = size
    mat = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    edges = list({e for v in verts for e in v.link_edges})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0.0:
        max_b = min(sx, sy, sz) * 0.42
        b_amt = min(bevel, max_b)
        b_ret = bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=b_amt,
            segments=segments,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
        for f in b_ret.get("faces", []):
            f.material_index = mat_idx
    return verts


def add_cylinder(bm, center, radius, depth, segments=24, axis="Z", bevel=0.006,
                 bevel_segs=2, mat_idx=0, cap_ends=True):
    rot = Matrix.Identity(4)
    if axis == "X":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "Y")
    elif axis == "Y":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "X")
    mat = Matrix.Translation(center) @ rot
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
        matrix=mat,
    )
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0.0 and cap_ends:
        cap_edges = []
        for e in {e for v in verts for e in v.link_edges}:
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(50):
                cap_edges.append(e)
        if cap_edges:
            b_amt = min(bevel, radius * 0.35, depth * 0.35)
            b_ret = bmesh.ops.bevel(
                bm,
                geom=cap_edges,
                offset=b_amt,
                segments=bevel_segs,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            for f in b_ret.get("faces", []):
                f.material_index = mat_idx
    return verts


def add_tube_loft(bm, rings, closed_ends=True, mat_idx=0):
    """Verbindet geordnete 3D-Profilringe gleicher Laenge zu einem geschlossenen Volumen."""
    n = len(rings[0])
    vert_rings = []
    for ring in rings:
        assert len(ring) == n
        vert_rings.append([bm.verts.new(Vector(p)) for p in ring])
    bm.verts.ensure_lookup_table()
    created_faces = []
    for i in range(len(vert_rings) - 1):
        r0 = vert_rings[i]
        r1 = vert_rings[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            try:
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.material_index = mat_idx
                created_faces.append(f)
            except ValueError:
                pass
    if closed_ends:
        try:
            f0 = bm.faces.new(list(reversed(vert_rings[0])))
            f0.material_index = mat_idx
            created_faces.append(f0)
        except ValueError:
            pass
        try:
            f1 = bm.faces.new(vert_rings[-1])
            f1.material_index = mat_idx
            created_faces.append(f1)
        except ValueError:
            pass
    return created_faces


def add_lathe_profile(bm, profile_rz, segments=28, axis="Z", center=(0.0, 0.0, 0.0),
                      mat_idx=0, cap_bottom=False, cap_top=False):
    """Erzeugt einen Rotationskoerper aus (radius, axial_pos)-Punkten."""
    cx, cy, cz = center
    rings = []
    for r, a in profile_rz:
        ring = []
        for s in range(segments):
            th = (2.0 * math.pi * s) / segments
            c = math.cos(th) * r
            sn = math.sin(th) * r
            if axis == "Z":
                p = (cx + c, cy + sn, cz + a)
            elif axis == "X":
                p = (cx + a, cy + c, cz + sn)
            else:
                p = (cx + c, cy + a, cz + sn)
            ring.append(p)
        rings.append(ring)

    n = segments
    v_rings = [[bm.verts.new(Vector(p)) for p in ring] for ring in rings]
    for i in range(len(v_rings) - 1):
        r0, r1 = v_rings[i], v_rings[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            try:
                f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.material_index = mat_idx
            except ValueError:
                pass
    if cap_bottom and profile_rz[0][0] > 1e-4:
        try:
            f = bm.faces.new(list(reversed(v_rings[0])))
            f.material_index = mat_idx
        except ValueError:
            pass
    if cap_top and profile_rz[-1][0] > 1e-4:
        try:
            f = bm.faces.new(v_rings[-1])
            f.material_index = mat_idx
        except ValueError:
            pass


def add_fender_arch(bm, x_center, y_axle, z_axle, radius, width, thickness=0.036,
                    ang_start_deg=8.0, ang_end_deg=172.0, segs=12, mat_idx=4):
    """Erzeugt einen sauberen, durchgehenden bogenfoermigen Kotfluegel ohne Lücken."""
    hw = width * 0.5
    inner_pts_l, outer_pts_l = [], []
    inner_pts_r, outer_pts_r = [], []
    r_in = radius
    r_out = radius + thickness
    for k in range(segs + 1):
        a = math.radians(ang_start_deg + (ang_end_deg - ang_start_deg) * (k / segs))
        ca, sa = math.cos(a), math.sin(a)
        yi, zi = y_axle - ca * r_in, z_axle + sa * r_in
        yo, zo = y_axle - ca * r_out, z_axle + sa * r_out
        inner_pts_l.append(bm.verts.new((x_center + hw, yi, zi)))
        outer_pts_l.append(bm.verts.new((x_center + hw, yo, zo)))
        inner_pts_r.append(bm.verts.new((x_center - hw, yi, zi)))
        outer_pts_r.append(bm.verts.new((x_center - hw, yo, zo)))
    for k in range(segs):
        quads = [
            (outer_pts_r[k], outer_pts_l[k], outer_pts_l[k + 1], outer_pts_r[k + 1]),
            (inner_pts_l[k], inner_pts_r[k], inner_pts_r[k + 1], inner_pts_l[k + 1]),
            (inner_pts_l[k], outer_pts_l[k], outer_pts_l[k + 1], inner_pts_l[k + 1]),
            (outer_pts_r[k], inner_pts_r[k], inner_pts_r[k + 1], outer_pts_r[k + 1]),
        ]
        for q in quads:
            try:
                f = bm.faces.new(q)
                f.material_index = mat_idx
            except ValueError:
                pass
    # Endkappen
    for end_q in (
        (inner_pts_r[0], outer_pts_r[0], outer_pts_l[0], inner_pts_l[0]),
        (inner_pts_l[-1], outer_pts_l[-1], outer_pts_r[-1], inner_pts_r[-1]),
    ):
        try:
            f = bm.faces.new(end_q)
            f.material_index = mat_idx
        except ValueError:
            pass


def create_decal_mesh(name, corners_uv, mat):
    """Erzeugt ein UV-gemapptes Quad mit exakt vorgegebenen Ecken (p0,p1,p2,p3) und UVs."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    verts = [bm.verts.new(Vector(p)) for p, _ in corners_uv]
    face = bm.faces.new(verts)
    face.smooth = False
    face.material_index = 0
    for loop, (_, uv) in zip(face.loops, corners_uv):
        loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    mesh.update()
    return mesh


def make_side_logo_decal(name, side, x_wall, y_center, z_center, width, height, mat,
                         col, parent, offset=0.005):
    """
    Seitenrichtige Seitenlogo-Flaeche fuer beide Seitenwaende (+X links, -X rechts).
    Vorne = -Y, Hinten = +Y:
      - Links (+X): u=0 bei y_front (Nase links), u=1 bei y_rear (Heck rechts).
      - Rechts (-X): u=0 bei y_rear (Heck links), u=1 bei y_front (Nase rechts).
    """
    y_front = y_center - width * 0.5
    y_rear = y_center + width * 0.5
    z_bot = z_center - height * 0.5
    z_top = z_center + height * 0.5

    if side == "left":
        x = x_wall + offset
        corners_uv = [
            ((x, y_front, z_bot), (0.0, 0.0)),
            ((x, y_rear, z_bot), (1.0, 0.0)),
            ((x, y_rear, z_top), (1.0, 1.0)),
            ((x, y_front, z_top), (0.0, 1.0)),
        ]
    else:
        x = x_wall - offset
        corners_uv = [
            ((x, y_rear, z_bot), (0.0, 0.0)),
            ((x, y_front, z_bot), (1.0, 0.0)),
            ((x, y_front, z_top), (1.0, 1.0)),
            ((x, y_rear, z_top), (0.0, 1.0)),
        ]
    mesh = create_decal_mesh(name + "_mesh", corners_uv, mat)
    return make_mesh_object(name, mesh, col, location=(0.0, 0.0, 0.0), parent=parent, shadow=False)


def make_rear_logo_decal(name, y_wall, x_center, z_center, width, height, mat,
                         col, parent, offset=0.006):
    y = y_wall + offset
    x_left = x_center + width * 0.5
    x_right = x_center - width * 0.5
    z_bot = z_center - height * 0.5
    z_top = z_center + height * 0.5
    corners_uv = [
        ((x_left, y, z_bot), (0.0, 0.0)),
        ((x_right, y, z_bot), (1.0, 0.0)),
        ((x_right, y, z_top), (1.0, 1.0)),
        ((x_left, y, z_top), (0.0, 1.0)),
    ]
    mesh = create_decal_mesh(name + "_mesh", corners_uv, mat)
    return make_mesh_object(name, mesh, col, location=(0.0, 0.0, 0.0), parent=parent, shadow=False)


def make_front_logo_decal(name, y_wall, x_center, z_center, width, height, mat,
                          col, parent, offset=0.006):
    y = y_wall - offset
    x_left = x_center - width * 0.5
    x_right = x_center + width * 0.5
    z_bot = z_center - height * 0.5
    z_top = z_center + height * 0.5
    corners_uv = [
        ((x_left, y, z_bot), (0.0, 0.0)),
        ((x_right, y, z_bot), (1.0, 0.0)),
        ((x_right, y, z_top), (1.0, 1.0)),
        ((x_left, y, z_top), (0.0, 1.0)),
    ]
    mesh = create_decal_mesh(name + "_mesh", corners_uv, mat)
    return make_mesh_object(name, mesh, col, location=(0.0, 0.0, 0.0), parent=parent, shadow=False)


def make_roof_logo_decal(name, z_roof, x_center, y_center, size_x, size_y, mat,
                         col, parent, offset=0.006):
    z = z_roof + offset
    x_left = x_center + size_x * 0.5
    x_right = x_center - size_x * 0.5
    y_bot = y_center + size_y * 0.5
    y_top = y_center - size_y * 0.5
    corners_uv = [
        ((x_left, y_bot, z), (0.0, 0.0)),
        ((x_right, y_bot, z), (1.0, 0.0)),
        ((x_right, y_top, z), (1.0, 1.0)),
        ((x_left, y_top, z), (0.0, 1.0)),
    ]
    mesh = create_decal_mesh(name + "_mesh", corners_uv, mat)
    return make_mesh_object(name, mesh, col, location=(0.0, 0.0, 0.0), parent=parent, shadow=False)


def build_materials():
    """Physikalisch kalibrierte Cycles-Materialien fuer Nishita-Sonnenlicht (PBR + Clearcoat)."""
    mats = {}

    def make_pbr(name, color, metallic=0.0, roughness=0.4, coat=0.0, coat_rough=0.08,
                 transmission=0.0, ior=1.45, emission=None, em_strength=0.0,
                 noise_scale=0.0, bump_strength=0.0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["IOR"].default_value = ior
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
        bsdf.inputs["Transmission Weight"].default_value = transmission
        if emission is not None and em_strength > 0.0:
            bsdf.inputs["Emission Color"].default_value = emission
            bsdf.inputs["Emission Strength"].default_value = em_strength
        if noise_scale > 0.0 and bump_strength > 0.0:
            tc = nt.nodes.new("ShaderNodeTexCoord")
            ns = nt.nodes.new("ShaderNodeTexNoise")
            ns.inputs["Scale"].default_value = noise_scale
            ns.inputs["Detail"].default_value = 6.0
            ns.inputs["Roughness"].default_value = 0.65
            bmp = nt.nodes.new("ShaderNodeBump")
            bmp.inputs["Strength"].default_value = bump_strength
            bmp.inputs["Distance"].default_value = 0.005
            nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
            nt.links.new(ns.outputs["Fac"], bmp.inputs["Height"])
            nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
        mats[name] = m
        return m

    # Lacke (kalibriertes Reinweiss ~0.78 linear, damit Sonnenreflexe nicht ausfressen; Clearcoat!)
    make_pbr("lack_weiss", hex_rgba("#E8EDF2"), metallic=0.02, roughness=0.26, coat=0.92, coat_rough=0.04)
    make_pbr("lack_weiss_koffer", hex_rgba("#E4E9EF"), metallic=0.0, roughness=0.34, coat=0.72, coat_rough=0.07)
    # Exaktes SCHAEFER-Blau #009FE3 (sRGB -> linear) mit tiefem Klarlack
    make_pbr("lack_blau", hex_rgba("#009FE3"), metallic=0.05, roughness=0.22, coat=0.95, coat_rough=0.04)
    make_pbr("lack_blau_dunkel", hex_rgba("#004A78"), metallic=0.08, roughness=0.25, coat=0.88, coat_rough=0.05)

    # Dunkel getoentes Sicherheitsglas (leicht spiegelnd, dezenter Einblick)
    make_pbr("glas_dunkel", (0.008, 0.013, 0.020, 1.0), metallic=0.0, roughness=0.025,
             coat=1.0, coat_rough=0.015, transmission=0.22, ior=1.52)
    make_pbr("glas_klar", (0.92, 0.96, 1.0, 1.0), metallic=0.0, roughness=0.02,
             coat=0.85, coat_rough=0.015, transmission=0.92, ior=1.50)

    # Leuchten (sparsame Emission)
    make_pbr("led_drl", (0.95, 0.98, 1.0, 1.0), roughness=0.1,
             emission=(0.95, 0.98, 1.0, 1.0), em_strength=8.0)
    make_pbr("led_rot", (0.42, 0.015, 0.015, 1.0), roughness=0.14, coat=0.85, transmission=0.25,
             emission=(0.88, 0.03, 0.02, 1.0), em_strength=3.0)
    make_pbr("led_gelb", (0.72, 0.28, 0.008, 1.0), roughness=0.16, coat=0.75,
             emission=(0.95, 0.40, 0.02, 1.0), em_strength=3.2)
    make_pbr("reflektor_ece_gelb", hex_rgba("#F2BE00"), metallic=0.25, roughness=0.22, coat=0.65)
    make_pbr("reflektor_ece_rot", hex_rgba("#C41616"), metallic=0.25, roughness=0.22, coat=0.65)
    make_pbr("kontur_weiss", hex_rgba("#F5F7FA"), metallic=0.35, roughness=0.18, coat=0.8)

    # Gummi, Kunststoffe, Innenraum (sattes Tiefschwarz / Anthrazit, nicht grau!)
    make_pbr("gummi_reifen", (0.015, 0.016, 0.018, 1.0), metallic=0.0, roughness=0.82,
             noise_scale=70.0, bump_strength=0.14)
    make_pbr("kunststoff_schwarz", (0.022, 0.024, 0.028, 1.0), metallic=0.0, roughness=0.50,
             noise_scale=95.0, bump_strength=0.05)
    make_pbr("kunststoff_glanz", (0.009, 0.010, 0.013, 1.0), metallic=0.06, roughness=0.10,
             coat=0.88, coat_rough=0.03)
    make_pbr("innenraum_dunkel", (0.018, 0.020, 0.024, 1.0), metallic=0.0, roughness=0.82)
    make_pbr("kennzeichen_weiss", hex_rgba("#EBEEF2"), metallic=0.04, roughness=0.28, coat=0.4)
    make_pbr("kennzeichen_eu", hex_rgba("#003399"), metallic=0.04, roughness=0.28, coat=0.4)

    # Metalle: Chassis, Chrom, Aluminium, Edelstahl, Gebuersteter Stahl-Coil
    make_pbr("chassis_dunkel", (0.032, 0.035, 0.040, 1.0), metallic=0.62, roughness=0.44,
             noise_scale=35.0, bump_strength=0.03)
    make_pbr("chrom", (0.90, 0.92, 0.94, 1.0), metallic=1.0, roughness=0.09)
    make_pbr("alu_felge", (0.74, 0.77, 0.80, 1.0), metallic=1.0, roughness=0.24)
    make_pbr("alu_rahmen", (0.64, 0.67, 0.71, 1.0), metallic=1.0, roughness=0.32)
    make_pbr("stahl_verzinkt", (0.56, 0.59, 0.63, 1.0), metallic=1.0, roughness=0.36,
             noise_scale=28.0, bump_strength=0.04)

    # Edelstahl KEG (fein gebuerstet, hoher metallischer Glanz)
    m_keg = make_pbr("edelstahl_keg", (0.76, 0.78, 0.81, 1.0), metallic=1.0, roughness=0.22)
    nt = m_keg.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (12.0, 12.0, 180.0)
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 9.0
    ns.inputs["Detail"].default_value = 6.0
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.045
    bmp.inputs["Distance"].default_value = 0.002
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])
    nt.links.new(ns.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])

    # Gebuersteter Stahl-Coil (konzentrische Blechlagen-Optik auf Stirnseite + heller Walzglanz)
    m_coil = make_pbr("stahl_coil", (0.64, 0.67, 0.71, 1.0), metallic=1.0, roughness=0.25)
    nt = m_coil.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "RINGS"
    wv.rings_direction = "X"
    wv.inputs["Scale"].default_value = 34.0
    wv.inputs["Distortion"].default_value = 0.35
    wv.inputs["Detail"].default_value = 3.0
    mp_c = nt.nodes.new("ShaderNodeMapping")
    mp_c.inputs["Scale"].default_value = (2.5, 45.0, 45.0)
    ns_c = nt.nodes.new("ShaderNodeTexNoise")
    ns_c.inputs["Scale"].default_value = 20.0
    ns_c.inputs["Detail"].default_value = 5.0
    mr_mix = nt.nodes.new("ShaderNodeMix")
    mr_mix.data_type = "FLOAT"
    mr_mix.inputs["Factor"].default_value = 0.35
    mr_map = nt.nodes.new("ShaderNodeMapRange")
    mr_map.inputs["To Min"].default_value = 0.20
    mr_map.inputs["To Max"].default_value = 0.38
    bmp_c = nt.nodes.new("ShaderNodeBump")
    bmp_c.inputs["Strength"].default_value = 0.09
    bmp_c.inputs["Distance"].default_value = 0.003
    nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], mp_c.inputs["Vector"])
    nt.links.new(mp_c.outputs["Vector"], ns_c.inputs["Vector"])
    nt.links.new(wv.outputs["Fac"], mr_mix.inputs["A"])
    nt.links.new(ns_c.outputs["Fac"], mr_mix.inputs["B"])
    nt.links.new(mr_mix.outputs["Result"], mr_map.inputs["Value"])
    nt.links.new(mr_map.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(wv.outputs["Fac"], bmp_c.inputs["Height"])
    nt.links.new(bmp_c.outputs["Normal"], bsdf.inputs["Normal"])

    # Holz-Palette, Siebdruck-Ladeflaeche, Plane, Zurrgurt, Kabel
    m_holz = make_pbr("holz_palette", (0.40, 0.27, 0.14, 1.0), metallic=0.0, roughness=0.78)
    nt = m_holz.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp_h = nt.nodes.new("ShaderNodeMapping")
    mp_h.inputs["Scale"].default_value = (12.0, 2.0, 8.0)
    ns_h = nt.nodes.new("ShaderNodeTexNoise")
    ns_h.inputs["Scale"].default_value = 14.0
    ns_h.inputs["Detail"].default_value = 6.0
    col_mix = nt.nodes.new("ShaderNodeMix")
    col_mix.data_type = "RGBA"
    col_mix.inputs["A"].default_value = (0.31, 0.20, 0.10, 1.0)
    col_mix.inputs["B"].default_value = (0.48, 0.34, 0.18, 1.0)
    bmp_h = nt.nodes.new("ShaderNodeBump")
    bmp_h.inputs["Strength"].default_value = 0.08
    nt.links.new(tc.outputs["Object"], mp_h.inputs["Vector"])
    nt.links.new(mp_h.outputs["Vector"], ns_h.inputs["Vector"])
    nt.links.new(ns_h.outputs["Fac"], col_mix.inputs["Factor"])
    nt.links.new(col_mix.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(ns_h.outputs["Fac"], bmp_h.inputs["Height"])
    nt.links.new(bmp_h.outputs["Normal"], bsdf.inputs["Normal"])

    make_pbr("siebdruck", (0.055, 0.040, 0.032, 1.0), metallic=0.0, roughness=0.66,
             noise_scale=55.0, bump_strength=0.08)
    make_pbr("plane_weiss", hex_rgba("#E2E7ED"), metallic=0.0, roughness=0.48,
             noise_scale=42.0, bump_strength=0.03)
    make_pbr("plane_blau", hex_rgba("#009FE3"), metallic=0.0, roughness=0.45,
             noise_scale=42.0, bump_strength=0.03)
    make_pbr("gurt_orange", hex_rgba("#E05300"), metallic=0.0, roughness=0.72,
             noise_scale=80.0, bump_strength=0.06)
    make_pbr("kabel_rot", hex_rgba("#B81D1D"), metallic=0.0, roughness=0.45)
    make_pbr("kabel_gelb", hex_rgba("#D69E00"), metallic=0.0, roughness=0.45)

    # Logo-Decal-Materialien (Transparent-Mix + Clearcoat, STRAIGHT alpha)
    def make_logo_mat(name, filepath):
        if not os.path.exists(filepath):
            raise FileNotFoundError(f"Logo-Datei fehlt: {filepath}")
        img = bpy.data.images.load(filepath, check_existing=True)
        img.alpha_mode = "STRAIGHT"
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()

        out = nt.nodes.new("ShaderNodeOutputMaterial")
        mix = nt.nodes.new("ShaderNodeMixShader")
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = 0.28
        bsdf.inputs["Coat Weight"].default_value = 0.72
        bsdf.inputs["Coat Roughness"].default_value = 0.06

        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.extension = "CLIP"

        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
        nt.links.new(bsdf.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
        mats[name] = m
        return m

    make_logo_mat("logo_it", LOGO_IT_PATH)
    make_logo_mat("logo_be", LOGO_BE_PATH)
    make_logo_mat("logo_zeichen", LOGO_ZEICHEN_PATH)
    return mats


# =============================================================================
# 2. Prozedurale Raeder (Profil, Felge, Radmuttern, Achse exakt in X)
# =============================================================================

def build_single_tire_bmesh(bm, r_outer, width, x_offset=0.0, segments=32, mat_rubber=0):
    """Reifen mit abgerundeter Flanke, 4 umlaufenden Profilrillen und Schulter-Profilbloecken."""
    r_rim = r_outer * 0.56
    hw = width * 0.5
    shoulder = width * 0.38
    grooves = [-width * 0.25, -width * 0.085, width * 0.085, width * 0.25]
    gw = width * 0.026
    gd = 0.012

    prof = [
        (r_rim, -hw * 0.88),
        (r_rim + (r_outer - r_rim) * 0.35, -hw * 0.99),
        (r_rim + (r_outer - r_rim) * 0.72, -hw),
        (r_outer - 0.022, -shoulder - 0.015),
        (r_outer, -shoulder),
    ]
    for g in grooves:
        prof.append((r_outer, g - gw))
        prof.append((r_outer - gd, g - gw * 0.6))
        prof.append((r_outer - gd, g + gw * 0.6))
        prof.append((r_outer, g + gw))
    prof.extend([
        (r_outer, shoulder),
        (r_outer - 0.022, shoulder + 0.015),
        (r_rim + (r_outer - r_rim) * 0.72, hw),
        (r_rim + (r_outer - r_rim) * 0.35, hw * 0.99),
        (r_rim, hw * 0.88),
        (r_rim, -hw * 0.88),
    ])
    prof_shifted = [(r, a + x_offset) for (r, a) in prof]
    add_lathe_profile(bm, prof_shifted, segments=segments, axis="X", center=(0.0, 0.0, 0.0),
                      mat_idx=mat_rubber, cap_bottom=False, cap_top=False)

    # Umlaufende Quer-Profilstollen auf beiden Reifenschultern
    n_lugs = 28
    lug_w = width * 0.14
    lug_h = 0.009
    for i in range(n_lugs):
        ang = (2.0 * math.pi * i) / n_lugs
        for side_s in (-1.0, 1.0):
            lx = x_offset + side_s * (shoulder - lug_w * 0.45)
            ly = math.cos(ang) * (r_outer - lug_h * 0.42)
            lz = math.sin(ang) * (r_outer - lug_h * 0.42)
            rot = Matrix.Rotation(ang, 4, "X")
            mat_m = Matrix.Translation((lx, ly, lz)) @ rot @ Matrix.Diagonal((lug_w, lug_h, 0.042, 1.0))
            ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_m)
            for f in {f for v in ret["verts"] for f in v.link_faces}:
                f.material_index = mat_rubber


def build_wheel_mesh(name, r_outer, width, mats, side="left", dual=False, style="truck_steer"):
    """Rad-Mesh mit Ursprung exakt in (0, 0, 0) und Rotationsachse X (rotation_euler=(0,0,0))."""
    bm = bmesh.new()
    out_sign = 1.0 if side == "left" else -1.0
    r_rim = r_outer * 0.565

    if dual:
        gap = 0.032
        off = width * 0.5 + gap * 0.5
        build_single_tire_bmesh(bm, r_outer, width, x_offset=-off, segments=30, mat_rubber=0)
        build_single_tire_bmesh(bm, r_outer, width, x_offset=off, segments=30, mat_rubber=0)
        total_w = width * 2.0 + gap
    else:
        build_single_tire_bmesh(bm, r_outer, width, x_offset=0.0, segments=30, mat_rubber=0)
        total_w = width

    hw = total_w * 0.5
    if style == "truck_dual":
        rim_prof = [
            (r_rim * 0.99, -out_sign * hw * 0.85),
            (r_rim * 0.99, out_sign * hw * 0.82),
            (r_rim * 0.88, out_sign * hw * 0.78),
            (r_rim * 0.78, out_sign * hw * 0.18),
            (r_rim * 0.34, out_sign * hw * 0.15),
            (r_rim * 0.34, out_sign * hw * 0.62),
            (r_rim * 0.28, out_sign * hw * 0.65),
            (0.01, out_sign * hw * 0.65),
        ]
        nut_x = out_sign * (hw * 0.22)
        nut_r = r_rim * 0.56
        n_nuts = 10
    elif style == "truck_steer":
        rim_prof = [
            (r_rim * 0.99, -out_sign * hw * 0.82),
            (r_rim * 0.99, out_sign * hw * 0.84),
            (r_rim * 0.88, out_sign * hw * 0.88),
            (r_rim * 0.74, out_sign * hw * 0.95),
            (r_rim * 0.42, out_sign * hw * 0.94),
            (r_rim * 0.34, out_sign * hw * 0.72),
            (r_rim * 0.28, out_sign * hw * 0.96),
            (0.01, out_sign * hw * 0.96),
        ]
        nut_x = out_sign * (hw * 0.95)
        nut_r = r_rim * 0.57
        n_nuts = 10
    elif style == "truck_trailer":
        rim_prof = [
            (r_rim * 0.99, -out_sign * hw * 0.82),
            (r_rim * 0.99, out_sign * hw * 0.76),
            (r_rim * 0.88, out_sign * hw * 0.70),
            (r_rim * 0.72, out_sign * hw * 0.42),
            (r_rim * 0.38, out_sign * hw * 0.40),
            (r_rim * 0.30, out_sign * hw * 0.68),
            (0.01, out_sign * hw * 0.68),
        ]
        nut_x = out_sign * (hw * 0.48)
        nut_r = r_rim * 0.56
        n_nuts = 10
    else:  # van
        rim_prof = [
            (r_rim * 0.99, -out_sign * hw * 0.80),
            (r_rim * 0.99, out_sign * hw * 0.84),
            (r_rim * 0.86, out_sign * hw * 0.88),
            (r_rim * 0.74, out_sign * hw * 0.74),
            (r_rim * 0.35, out_sign * hw * 0.70),
            (r_rim * 0.24, out_sign * hw * 0.84),
            (0.01, out_sign * hw * 0.84),
        ]
        nut_x = out_sign * (hw * 0.75)
        nut_r = r_rim * 0.50
        n_nuts = 6

    if out_sign < 0:
        rim_prof = list(reversed(rim_prof))
    add_lathe_profile(bm, rim_prof, segments=26, axis="X", center=(0.0, 0.0, 0.0), mat_idx=1)

    add_cylinder(bm, (-out_sign * hw * 0.15, 0.0, 0.0), r_rim * 0.72, hw * 0.65,
                 segments=18, axis="X", bevel=0.005, mat_idx=2)
    for k in range(n_nuts):
        ang = (2.0 * math.pi * k) / n_nuts
        ny = math.cos(ang) * nut_r
        nz = math.sin(ang) * nut_r
        add_cylinder(bm, (nut_x, ny, nz), 0.016 if n_nuts == 10 else 0.011, 0.030,
                     segments=6, axis="X", bevel=0.002, mat_idx=3)
    n_vents = 10 if n_nuts == 10 else 8
    vent_r = r_rim * 0.77
    vent_x = out_sign * (hw * (0.48 if style == "truck_dual" else 0.88 if style == "truck_steer" else 0.58 if style == "truck_trailer" else 0.78))
    for k in range(n_vents):
        ang = (2.0 * math.pi * (k + 0.5)) / n_vents
        vy = math.cos(ang) * vent_r
        vz = math.sin(ang) * vent_r
        add_cylinder(bm, (vent_x, vy, vz), r_rim * 0.078, 0.014,
                     segments=10, axis="X", bevel=0.0, mat_idx=2)

    hub_x = out_sign * (hw * (0.64 if style == "truck_dual" else 0.96 if style == "truck_steer" else 0.68 if style == "truck_trailer" else 0.85))
    add_cylinder(bm, (hub_x, 0.0, 0.0), r_rim * 0.24, 0.026, segments=16, axis="X", bevel=0.004, mat_idx=2)

    wheel_mats = [mats["gummi_reifen"], mats["alu_felge"], mats["chassis_dunkel"], mats["chrom"]]
    return mesh_from_bm(name, bm, materials=wheel_mats, smooth_angle=38.0)


def build_shared_wheel_library(mats):
    lib = {}
    lib["steer_l"] = build_wheel_mesh("mesh_rad_lenk_l", 0.525, 0.315, mats, side="left", dual=False, style="truck_steer")
    lib["steer_r"] = build_wheel_mesh("mesh_rad_lenk_r", 0.525, 0.315, mats, side="right", dual=False, style="truck_steer")
    lib["drive_l"] = build_wheel_mesh("mesh_rad_antrieb_l", 0.525, 0.295, mats, side="left", dual=True, style="truck_dual")
    lib["drive_r"] = build_wheel_mesh("mesh_rad_antrieb_r", 0.525, 0.295, mats, side="right", dual=True, style="truck_dual")
    lib["trailer_l"] = build_wheel_mesh("mesh_rad_auflieger_l", 0.525, 0.385, mats, side="left", dual=False, style="truck_trailer")
    lib["trailer_r"] = build_wheel_mesh("mesh_rad_auflieger_r", 0.525, 0.385, mats, side="right", dual=False, style="truck_trailer")
    lib["keg_steer_l"] = build_wheel_mesh("mesh_rad_keg_lenk_l", 0.495, 0.315, mats, side="left", dual=False, style="truck_steer")
    lib["keg_steer_r"] = build_wheel_mesh("mesh_rad_keg_lenk_r", 0.495, 0.315, mats, side="right", dual=False, style="truck_steer")
    lib["keg_drive_l"] = build_wheel_mesh("mesh_rad_keg_antrieb_l", 0.495, 0.295, mats, side="left", dual=True, style="truck_dual")
    lib["keg_drive_r"] = build_wheel_mesh("mesh_rad_keg_antrieb_r", 0.495, 0.295, mats, side="right", dual=True, style="truck_dual")
    lib["van_l"] = build_wheel_mesh("mesh_rad_van_l", 0.365, 0.235, mats, side="left", dual=False, style="van")
    lib["van_r"] = build_wheel_mesh("mesh_rad_van_r", 0.365, 0.235, mats, side="right", dual=False, style="van")
    return lib


# =============================================================================
# 3. Moderne europaeische Sattelzugmaschine (Actros/TGX-Klasse, verfeinert)
# =============================================================================

def build_cab_body_mesh(name, mats, y_front=-8.20, y_rear=-5.88, y_front_axle=-6.76,
                        r_front_wheel=0.525, z_base=1.12, z_roof=3.66, with_high_spoiler=True):
    """
    Modern skulpturierte europaeische Frontlenker-Kabine:
    - Gewoelbte Front, geneigte Windschutzscheibe mit schwarzen Dichtungen & Wischern
    - Trapezfoermiger dunkler 5-Lamellen-Kuehlergrill mit Chromspangen & SCHAEFER-Emblem
    - Moderne LED-Scheinwerfer mit C-DRL + Nebelscheinwerfer
    - Sauberer Radlaufbogen ueber der Vorderachse + 3-stufiger Einstieg VOR dem Rad (kein Clipping!)
    - MirrorCams, Sonnenblende, Dachspoiler, SCHAEFER-Blau Akzente & blauer Dachstreifen.
    """
    bm = bmesh.new()
    # 0=lack_weiss, 1=lack_blau, 2=lack_blau_dunkel, 3=glas_dunkel, 4=kunststoff_schwarz,
    # 5=kunststoff_glanz, 6=chrom, 7=alu_rahmen, 8=glas_klar, 9=led_drl, 10=led_gelb,
    # 11=innenraum_dunkel, 12=kennzeichen_weiss, 13=kennzeichen_eu

    cab_len = y_rear - y_front

    def xy_cab_ring(z_val, x_hw, y_f, y_r, r_f=0.22, r_r=0.14, bow=0.09, segs=4):
        pts = []
        corners = [
            (-x_hw + r_f, y_f + r_f, r_f, math.pi, 1.5 * math.pi, True),
            (x_hw - r_f, y_f + r_f, r_f, 1.5 * math.pi, 2.0 * math.pi, True),
            (x_hw - r_r, y_r - r_r, r_r, 0.0, 0.5 * math.pi, False),
            (-x_hw + r_r, y_r - r_r, r_r, 0.5 * math.pi, math.pi, False),
        ]
        for idx, (cx, cy, rad, a0, a1, is_front) in enumerate(corners):
            if idx == 1:
                for f_k in (1, 2, 3):
                    fx = -x_hw + r_f + (2.0 * (x_hw - r_f)) * (f_k / 4.0)
                    fb = bow * (1.0 - (fx / max(x_hw, 1e-4)) ** 2)
                    pts.append((fx, y_f - fb, z_val))
            for k in range(segs + 1):
                t = k / segs
                ang = a0 + (a1 - a0) * t
                px = cx + rad * math.cos(ang)
                py = cy + rad * math.sin(ang)
                if is_front:
                    fb = bow * max(0.0, 1.0 - (px / max(x_hw, 1e-4)) ** 2)
                    py -= fb
                pts.append((px, py, z_val))
        return pts

    # --- A) Haupt-Kabinenkoerper (Z = 1.12 .. z_roof) ---
    z_stations = [
        (z_base,   1.225, y_front + 0.07, y_rear,        0.22, 0.12, 0.08),
        (1.48,     1.245, y_front + 0.04, y_rear,        0.22, 0.12, 0.095),
        (2.02,     1.245, y_front + 0.05, y_rear,        0.22, 0.12, 0.095),
        (2.55,     1.210, y_front + 0.16, y_rear,        0.20, 0.12, 0.075),
        (3.04,     1.170, y_front + 0.28, y_rear,        0.19, 0.12, 0.06),
        (3.38,     1.135, y_front + 0.37, y_rear,        0.18, 0.13, 0.05),
        (3.58,     1.050, y_front + 0.48, y_rear - 0.03, 0.16, 0.12, 0.04),
        (z_roof,   0.920, y_front + 0.62, y_rear - 0.08, 0.14, 0.10, 0.02),
    ]
    add_tube_loft(bm, [xy_cab_ring(*st) for st in z_stations], closed_ends=True, mat_idx=0)

    # Blauer Dach-Akzentstreifen auch auf flacher Kabine (fuer Luftbild bei _werke)
    if not with_high_spoiler:
        for sx in (-0.72, 0.72):
            add_bevel_box(bm, (sx, 0.5 * (y_front + 0.70 + y_rear - 0.10), z_roof + 0.004),
                          (0.11, (y_rear - y_front) - 0.88, 0.008), bevel=0.002, mat_idx=1)

    # --- B) Frontstossfaenger (endet sauber VOR dem Vorderrad bei y_front_axle - 0.62!) ---
    y_bump_rear = min(y_front + 0.80, y_front_axle - r_front_wheel - 0.12)
    bumper_stations = [
        (0.42, 1.21,  y_front + 0.05, y_bump_rear, 0.18, 0.05, 0.06),
        (0.54, 1.248, y_front + 0.00, y_bump_rear, 0.20, 0.05, 0.085),
        (0.98, 1.255, y_front + 0.01, y_bump_rear, 0.20, 0.05, 0.095),
        (1.14, 1.240, y_front + 0.05, y_bump_rear, 0.21, 0.05, 0.085),
    ]
    add_tube_loft(bm, [xy_cab_ring(*st) for st in bumper_stations], closed_ends=True, mat_idx=0)
    # Dunkle Stossfaenger-Unterlippe & zentraler Lufteinlass
    add_bevel_box(bm, (0.0, y_front + 0.22, 0.39), (2.28, 0.42, 0.08), bevel=0.016, mat_idx=4)
    add_bevel_box(bm, (0.0, y_front - 0.05, 0.60), (1.14, 0.12, 0.26), bevel=0.016, mat_idx=5)
    for gsz in (0.54, 0.61, 0.68):
        add_bevel_box(bm, (0.0, y_front - 0.105, gsz), (1.04, 0.025, 0.022), bevel=0.004, mat_idx=4)
    # Radar-Sensorbox
    add_bevel_box(bm, (0.0, y_front - 0.11, 0.60), (0.24, 0.03, 0.13), bevel=0.006, mat_idx=5)
    # EU-Kennzeichen vorne
    add_bevel_box(bm, (0.0, y_front - 0.102, 0.80), (0.52, 0.024, 0.11), bevel=0.004, mat_idx=12)
    add_bevel_box(bm, (-0.23, y_front - 0.108, 0.80), (0.055, 0.018, 0.106), bevel=0.002, mat_idx=13)

    # --- C) Moderner trapezfoermiger 5-Lamellen-Kuehlergrill (tiefschwarz + Chrom + Blau) ---
    # Trapezfoermiges Grill-Inlay: oben 1.88 m breit, unten 1.56 m breit
    for idx, (lz, lw) in enumerate(((1.08, 1.56), (1.28, 1.64), (1.48, 1.72), (1.68, 1.80), (1.88, 1.86))):
        # Tiefschwarzer Hintergrund je Zone
        add_bevel_box(bm, (0.0, y_front - 0.045, lz), (lw + 0.06, 0.11, 0.19), bevel=0.016, mat_idx=5)
        # Kräftige anthrazitfarbene Lamelle mit Chrom-Vorderkante
        add_bevel_box(bm, (0.0, y_front - 0.095, lz), (lw - 0.02, 0.045, 0.072), bevel=0.010, mat_idx=4)
        add_bevel_box(bm, (0.0, y_front - 0.118, lz + 0.014), (lw - 0.08, 0.014, 0.016), bevel=0.003, mat_idx=6)

    # Markante seitliche Eck-Windleitkiemen neben dem Kuehlergrill (modernes Actros-Detail!)
    for sx in (-1.0, 1.0):
        for kz in (1.24, 1.50, 1.76):
            add_bevel_box(bm, (sx * 1.12, y_front + 0.04, kz), (0.14, 0.08, 0.06), bevel=0.012, mat_idx=5)

    # Kraeftige SCHAEFER-Blau Designspange oben ueber dem Kuehlergrill
    add_bevel_box(bm, (0.0, y_front - 0.092, 1.99), (1.92, 0.055, 0.068), bevel=0.012, mat_idx=1)
    # Heller runder Emblem-Sockel mit Chromring fuer schaefer-zeichen-180.png (deutlich vor dem Grill!)
    add_cylinder(bm, (0.0, y_front - 0.112, 1.80), 0.145, 0.036, segments=28, axis="Y", bevel=0.008, mat_idx=6)
    add_cylinder(bm, (0.0, y_front - 0.125, 1.80), 0.130, 0.018, segments=28, axis="Y", bevel=0.004, mat_idx=0)

    # --- D) LED-Scheinwerfer (scharfe dunkle Gehaeuse + helles C-DRL + Nebelscheinwerfer) ---
    for sx in (-1.0, 1.0):
        hx = sx * 0.91
        hy = y_front - 0.025
        add_bevel_box(bm, (hx, hy, 0.74), (0.48, 0.14, 0.24), bevel=0.020, mat_idx=5)
        # Doppel-LED-Projektoren mit Chromringen
        add_cylinder(bm, (hx - sx * 0.08, hy - 0.056, 0.74), 0.058, 0.028, segments=16, axis="Y", bevel=0.004, mat_idx=6)
        add_cylinder(bm, (hx - sx * 0.08, hy - 0.064, 0.74), 0.036, 0.018, segments=14, axis="Y", bevel=0.002, mat_idx=9)
        add_cylinder(bm, (hx + sx * 0.08, hy - 0.048, 0.74), 0.050, 0.028, segments=16, axis="Y", bevel=0.004, mat_idx=6)
        # Markante C-foermige LED-Tagfahrlicht-Signatur (klar sichtbar hinter Klarglas)
        add_bevel_box(bm, (hx, hy - 0.068, 0.835), (0.42, 0.020, 0.026), bevel=0.004, mat_idx=9)
        add_bevel_box(bm, (hx + sx * 0.20, hy - 0.066, 0.74), (0.026, 0.020, 0.18), bevel=0.004, mat_idx=9)
        add_bevel_box(bm, (hx + sx * 0.16, hy - 0.066, 0.645), (0.11, 0.018, 0.036), bevel=0.004, mat_idx=10)
        # Klarglas-Deckscheibe sauber davor
        add_bevel_box(bm, (hx, hy - 0.082, 0.74), (0.46, 0.006, 0.22), bevel=0.002, mat_idx=8)
        # Nebelscheinwerfer tiefer im Stossfaenger
        add_bevel_box(bm, (sx * 0.88, y_front - 0.055, 0.51), (0.22, 0.06, 0.085), bevel=0.010, mat_idx=5)
        add_bevel_box(bm, (sx * 0.88, y_front - 0.088, 0.51), (0.15, 0.012, 0.055), bevel=0.004, mat_idx=9)

    # --- E) Windschutzscheibe (dunkel getoent) + Rahmen + Flachbalkenwischer ---
    def build_windshield_panel(inset_x, z0, z1, y_off, mat_idx):
        n_seg = 6
        bot_v, top_v = [], []
        for k in range(n_seg + 1):
            tx = -1.0 + 2.0 * (k / n_seg)
            x0 = tx * (1.11 - inset_x)
            x1 = tx * (1.04 - inset_x)
            bow0 = 0.095 * max(0.0, 1.0 - (x0 / 1.245) ** 2)
            bow1 = 0.060 * max(0.0, 1.0 - (x1 / 1.170) ** 2)
            t0 = (z0 - 2.02) / (3.04 - 2.02)
            t1 = (z1 - 2.02) / (3.04 - 2.02)
            y0 = (y_front + 0.05 + 0.23 * t0) - bow0 - y_off
            y1 = (y_front + 0.05 + 0.23 * t1) - bow1 - y_off
            bot_v.append(bm.verts.new((x0, y0, z0)))
            top_v.append(bm.verts.new((x1, y1, z1)))
        for k in range(n_seg):
            f = bm.faces.new((bot_v[k], bot_v[k + 1], top_v[k + 1], top_v[k]))
            f.material_index = mat_idx

    build_windshield_panel(0.0, 2.03, 3.01, 0.008, mat_idx=5)
    build_windshield_panel(0.05, 2.08, 2.95, 0.016, mat_idx=3)
    # Scheibenwischer (2 geneigte moderne Flachbalkenwischer)
    for wx in (-0.42, 0.36):
        rot_w = Matrix.Rotation(math.radians(-6.0), 4, "Y")
        m_w = Matrix.Translation((wx, y_front - 0.052, 2.11)) @ rot_w @ Matrix.Diagonal((0.68, 0.022, 0.024, 1.0))
        ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m_w)
        for f in {f for v in ret["verts"] for f in v.link_faces}:
            f.material_index = 4
        add_cylinder(bm, (wx - 0.30, y_front - 0.035, 2.06), 0.018, 0.06, segments=10, axis="Y", bevel=0.002, mat_idx=4)

    # --- F) Seitenscheiben, Tuerfugen, sauberer Radlaufbogen ueber Achse 1 & Einstieg ---
    for sx in (-1.0, 1.0):
        def side_win_quad(y0, y1, z0_f, z0_r, z1_f, z1_r, x_off, mat_idx):
            def wall_x(z):
                t = (z - 2.02) / (3.04 - 2.02)
                return sx * (1.245 - 0.075 * t + x_off)
            p0 = (wall_x(z0_f), y0, z0_f)
            p1 = (wall_x(z0_r), y1, z0_r)
            p2 = (wall_x(z1_r), y1, z1_r)
            p3 = (wall_x(z1_f), y0, z1_f)
            vs = [bm.verts.new(p) for p in (p0, p1, p2, p3)]
            if sx < 0:
                vs = list(reversed(vs))
            f = bm.faces.new(vs)
            f.material_index = mat_idx

        # Seitenscheibe mit modernem abfallendem vorderem Totwinkel-Ausschnitt
        side_win_quad(y_front + 0.30, y_front + 1.54, 1.96, 2.06, 2.97, 2.98, 0.006, 5)
        side_win_quad(y_front + 0.36, y_front + 1.46, 2.02, 2.11, 2.92, 2.93, 0.012, 3)
        if cab_len > 2.20:
            side_win_quad(y_front + 1.62, y_rear - 0.16, 2.16, 2.16, 2.86, 2.86, 0.008, 5)

        # Feine vertikale Tuerfuge & vertikaler Tuergiff
        add_bevel_box(bm, (sx * 1.248, y_front + 1.54, 1.58), (0.008, 0.010, 0.92), bevel=0.0, mat_idx=4)
        add_bevel_box(bm, (sx * 1.258, y_front + 1.40, 1.72), (0.04, 0.06, 0.22), bevel=0.008, mat_idx=4)

        # Geschwungener schwarzer Kotfluegelbogen exakt ueber dem Vorderrad (kein Clipping!)
        add_fender_arch(
            bm, x_center=sx * 1.12, y_axle=y_front_axle, z_axle=r_front_wheel,
            radius=r_front_wheel + 0.075, width=0.34, thickness=0.048,
            ang_start_deg=8.0, ang_end_deg=172.0, segs=14, mat_idx=4,
        )
        # 3-stufiger Einstieg sauber VOR dem Vorderrad (im Raum zwischen Stossfaenger und Radlauf)
        y_step_c = 0.5 * (y_front + 0.24 + (y_front_axle - r_front_wheel - 0.14))
        step_len = max(0.32, (y_front_axle - r_front_wheel - 0.16) - (y_front + 0.24))
        add_bevel_box(bm, (sx * 1.19, y_step_c, 0.78), (0.12, step_len, 0.62), bevel=0.015, mat_idx=4)
        for sz in (0.50, 0.74, 0.98):
            add_bevel_box(bm, (sx * 1.23, y_step_c, sz), (0.09, step_len * 0.85, 0.032), bevel=0.004, mat_idx=7)

        # SCHAEFER-Blau dynamischer Seitenstreifen an der Kabinentuer (vorn aerodynamisch angeschraegt!)
        y_st0 = y_front + 0.34
        y_st1 = y_rear - 0.08
        for (zb, zt, lead, mi) in ((1.38, 1.54, 0.14, 1), (1.31, 1.36, 0.10, 2)):
            xs = sx * 1.253
            pts_s = [(xs, y_st0 + lead, zb), (xs, y_st1, zb), (xs, y_st1, zt), (xs, y_st0, zt)]
            vs = [bm.verts.new(p) for p in pts_s]
            if sx < 0:
                vs = list(reversed(vs))
            f = bm.faces.new(vs)
            f.material_index = mi

    # --- G) Sonnenblende + SCHAEFER-Blau Stirnband + Positionsleuchten ---
    add_bevel_box(bm, (0.0, y_front + 0.15, 3.07), (2.22, 0.28, 0.20), bevel=0.03, mat_idx=5)
    add_bevel_box(bm, (0.0, y_front + 0.30, 3.30), (2.10, 0.10, 0.17), bevel=0.02, mat_idx=1)
    for sx in (-0.92, -0.32, 0.32, 0.92):
        add_bevel_box(bm, (sx, y_front + 0.02, 3.13), (0.11, 0.03, 0.035), bevel=0.006, mat_idx=9)

    # --- H) Moderne MirrorCams (schlanke aerodynamische Fluegel + Chrom-Akzent) + Anfahrspiegel ---
    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * 1.27, y_front + 0.56, 3.04), (0.34, 0.085, 0.068), bevel=0.016, mat_idx=4)
        add_bevel_box(bm, (sx * 1.40, y_front + 0.58, 2.93), (0.058, 0.078, 0.22), bevel=0.014, mat_idx=5)
        add_bevel_box(bm, (sx * 1.425, y_front + 0.54, 2.96), (0.014, 0.028, 0.14), bevel=0.003, mat_idx=6)
    add_bevel_box(bm, (-0.72, y_front + 0.04, 3.04), (0.22, 0.12, 0.12), bevel=0.02, mat_idx=4)

    # --- I) Aerodynamischer Dachspoiler & Seiten-Windleitbleche (4-m-Sattelzug) ---
    if with_high_spoiler:
        sp_rings = [
            xy_cab_ring(3.62, 1.06, y_front + 0.72, y_rear - 0.02, 0.14, 0.08, 0.02, segs=3),
            xy_cab_ring(3.84, 1.09, y_front + 1.18, y_rear + 0.06, 0.12, 0.06, 0.01, segs=3),
            xy_cab_ring(3.96, 1.10, y_front + 1.72, y_rear + 0.10, 0.10, 0.05, 0.00, segs=3),
        ]
        add_tube_loft(bm, sp_rings, closed_ends=True, mat_idx=0)
        add_bevel_box(bm, (0.0, y_rear - 0.16, 3.965), (2.06, 0.26, 0.022), bevel=0.005, mat_idx=1)
        for sx in (-1.0, 1.0):
            add_bevel_box(bm, (sx * 1.17, y_rear + 0.16, 2.45), (0.08, 0.34, 2.38), bevel=0.018, mat_idx=0)
            add_bevel_box(bm, (sx * 1.21, y_rear + 0.16, 1.46), (0.016, 0.32, 0.16), bevel=0.003, mat_idx=1)

    # --- J) Dezent sichtbarer Innenraum (Armaturenbrett, Sitze, Lenkrad links +X) ---
    add_bevel_box(bm, (0.0, y_front + 0.42, 2.02), (2.00, 0.55, 0.35), bevel=0.03, mat_idx=11)
    for sx in (-0.58, 0.58):
        add_bevel_box(bm, (sx, y_front + 1.12, 2.15), (0.50, 0.45, 0.85), bevel=0.05, mat_idx=11)
    add_cylinder(bm, (0.58, y_front + 0.65, 2.22), 0.22, 0.04, segments=16, axis="Y", bevel=0.008, mat_idx=4)

    cab_mats = [
        mats["lack_weiss"],        # 0
        mats["lack_blau"],         # 1
        mats["lack_blau_dunkel"],  # 2
        mats["glas_dunkel"],       # 3
        mats["kunststoff_schwarz"],# 4
        mats["kunststoff_glanz"],  # 5
        mats["chrom"],             # 6
        mats["alu_rahmen"],        # 7
        mats["glas_klar"],         # 8
        mats["led_drl"],           # 9
        mats["led_gelb"],          # 10
        mats["innenraum_dunkel"],  # 11
        mats["kennzeichen_weiss"], # 12
        mats["kennzeichen_eu"],    # 13
    ]
    return mesh_from_bm(name, bm, materials=cab_mats, smooth_angle=35.0)


def build_tractor_chassis_mesh(name, mats):
    """Rahmen, Seitenverkleidung, Tanks, Kotfluegel, Laufsteg, Sattelkupplung & Spiralkabel."""
    bm = bmesh.new()
    # 0=chassis_dunkel, 1=lack_weiss, 2=lack_blau, 3=lack_blau_dunkel, 4=kunststoff_schwarz,
    # 5=alu_rahmen, 6=alu_felge, 7=led_rot, 8=led_gelb, 9=kabel_rot, 10=kabel_gelb

    for sx in (-0.42, 0.42):
        add_bevel_box(bm, (sx, -5.05, 0.82), (0.11, 5.90, 0.28), bevel=0.012, mat_idx=0)
    for qy in (-7.65, -6.10, -4.60, -3.10, -2.18):
        add_bevel_box(bm, (0.0, qy, 0.82), (0.86, 0.14, 0.22), bevel=0.01, mat_idx=0)

    # Vorderachse (-6.76) & Antriebsachse (-3.10)
    add_cylinder(bm, (0.0, -6.76, 0.525), 0.065, 1.75, segments=14, axis="X", bevel=0.005, mat_idx=0)
    add_cylinder(bm, (0.0, -3.10, 0.525), 0.095, 1.55, segments=16, axis="X", bevel=0.008, mat_idx=0)
    add_cylinder(bm, (0.0, -3.10, 0.525), 0.22, 0.34, segments=16, axis="Y", bevel=0.02, mat_idx=0)

    # Tanks & Druckluftkessel
    add_bevel_box(bm, (-0.82, -4.95, 0.72), (0.58, 1.85, 0.54), bevel=0.06, mat_idx=6)
    add_bevel_box(bm, (0.82, -4.95, 0.72), (0.56, 1.65, 0.52), bevel=0.05, mat_idx=0)
    for tz in (0.62, 0.78):
        add_cylinder(bm, (0.0, -4.95, tz), 0.11, 0.72, segments=14, axis="X", bevel=0.01, mat_idx=0)

    # Aerodynamische Seitenverkleidung (weiss + SCHAEFER-Blau + dunkler Sockel)
    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * 1.21, -4.93, 0.74), (0.09, 2.16, 0.66), bevel=0.022, mat_idx=1)
        add_bevel_box(bm, (sx * 1.21, -4.93, 0.42), (0.095, 2.14, 0.07), bevel=0.01, mat_idx=4)
        add_bevel_box(bm, (sx * 1.258, -4.93, 0.87), (0.014, 2.04, 0.12), bevel=0.003, mat_idx=2)
        add_bevel_box(bm, (sx * 1.258, -4.93, 0.77), (0.014, 1.90, 0.036), bevel=0.002, mat_idx=3)
        add_bevel_box(bm, (sx * 1.26, -4.93, 0.56), (0.016, 0.10, 0.035), bevel=0.004, mat_idx=8)

    # Saubere durchgehende Kotfluegel ueber der Antriebsachse (-3.10)
    for sx in (-1.0, 1.0):
        add_fender_arch(
            bm, x_center=sx * 0.94, y_axle=-3.10, z_axle=0.525,
            radius=0.59, width=0.68, thickness=0.042,
            ang_start_deg=-8.0, ang_end_deg=188.0, segs=14, mat_idx=4,
        )
        add_bevel_box(bm, (sx * 0.94, -2.48, 0.34), (0.64, 0.025, 0.34), bevel=0.004, mat_idx=4)

    # Catwalk & Sattelkupplung (Koenigszapfen bei Y = -3.65, Z = 1.15)
    add_bevel_box(bm, (0.0, -5.05, 0.98), (1.36, 1.38, 0.035), bevel=0.008, mat_idx=5)
    add_bevel_box(bm, (0.0, -3.65, 1.02), (0.86, 0.72, 0.14), bevel=0.02, mat_idx=0)
    add_cylinder(bm, (0.0, -3.65, 1.135), 0.44, 0.075, segments=24, axis="Z", bevel=0.015, mat_idx=0)
    for sx in (-0.26, 0.26):
        add_bevel_box(bm, (sx, -3.26, 1.12), (0.24, 0.34, 0.065), bevel=0.012, mat_idx=0)

    # Spiralkabel
    add_bevel_box(bm, (0.0, -5.76, 1.95), (0.64, 0.08, 0.10), bevel=0.01, mat_idx=0)
    for cx_k, mat_k in ((-0.16, 9), (0.0, 10), (0.16, 4)):
        for seg in range(6):
            t = seg / 5.0
            ky = -5.74 + t * 0.38
            kz = 1.92 - math.sin(t * math.pi) * 0.24 - t * 0.22
            add_cylinder(bm, (cx_k, ky, kz), 0.022, 0.08, segments=8, axis="Y", bevel=0.003, mat_idx=mat_k)

    # Rueckleuchten der Zugmaschine
    for sx in (-0.82, 0.82):
        add_bevel_box(bm, (sx, -2.14, 0.72), (0.42, 0.08, 0.14), bevel=0.01, mat_idx=4)
        add_bevel_box(bm, (sx - 0.06, -2.10, 0.72), (0.22, 0.02, 0.09), bevel=0.003, mat_idx=7)
        add_bevel_box(bm, (sx + 0.12, -2.10, 0.72), (0.09, 0.02, 0.09), bevel=0.003, mat_idx=8)

    chassis_mats = [
        mats["chassis_dunkel"],     # 0
        mats["lack_weiss"],         # 1
        mats["lack_blau"],          # 2
        mats["lack_blau_dunkel"],   # 3
        mats["kunststoff_schwarz"], # 4
        mats["alu_rahmen"],         # 5
        mats["alu_felge"],          # 6
        mats["led_rot"],            # 7
        mats["led_gelb"],           # 8
        mats["kabel_rot"],          # 9
        mats["kabel_gelb"],         # 10
    ]
    return mesh_from_bm(name, bm, materials=chassis_mats, smooth_angle=35.0)


def instantiate_tractor(suffix, col, tractor_meshes, wheel_lib, mats, high_spoiler=True):
    root = make_empty(f"zugmaschine_{suffix}", col, location=(0.0, -5.20, 0.0), display_size=0.8)

    cab_mesh = tractor_meshes["cab_high"] if high_spoiler else tractor_meshes["cab_low"]
    make_mesh_object(f"kabine_{suffix}", cab_mesh, col, location=(0.0, 0.0, 0.0), parent=root)
    make_mesh_object(f"fahrgestell_zm_{suffix}", tractor_meshes["chassis"], col,
                     location=(0.0, 0.0, 0.0), parent=root)

    # Front-Zeichen deutlich vor dem weissen Emblem-Sockel (-8.20 - 0.125 - 0.009 = -8.334)
    make_front_logo_decal(
        f"logo_front_zm_{suffix}",
        y_wall=-8.334,
        x_center=0.0,
        z_center=1.80,
        width=0.22,
        height=0.22,
        mat=mats["logo_zeichen"],
        col=col,
        parent=root,
        offset=0.006,
    )

    make_mesh_object(f"rad_1_l_{suffix}", wheel_lib["steer_l"], col, location=(1.06, -6.76, 0.525), parent=root)
    make_mesh_object(f"rad_1_r_{suffix}", wheel_lib["steer_r"], col, location=(-1.06, -6.76, 0.525), parent=root)
    make_mesh_object(f"rad_2_l_{suffix}", wheel_lib["drive_l"], col, location=(0.92, -3.10, 0.525), parent=root)
    make_mesh_object(f"rad_2_r_{suffix}", wheel_lib["drive_r"], col, location=(-0.92, -3.10, 0.525), parent=root)
    return root


# =============================================================================
# 4. 13,6-m-Kofferauflieger (geteilt zwischen _it und _be, dynamische Welle BEIDSEITIG!)
# =============================================================================

def add_curved_livery_wave(bm, side, x_half_wall, y_start, y_end, z_func_bot, z_func_top,
                           steps=36, mat_idx=1, offset=0.003):
    """
    Erzeugt einen glatten, flaechenbuendigen dynamischen Farbbogen auf einer Seitenwand.
    x_half_wall ist der positive Abstand von X=0; side='left' -> +X, side='right' -> -X!
    """
    x = (x_half_wall + offset) if side == "left" else (-x_half_wall - offset)
    bot_v, top_v = [], []
    for k in range(steps + 1):
        t = k / steps
        y = y_start + (y_end - y_start) * t
        bot_v.append(bm.verts.new((x, y, z_func_bot(t))))
        top_v.append(bm.verts.new((x, y, z_func_top(t))))
    for k in range(steps):
        if side == "left":
            f = bm.faces.new((bot_v[k], bot_v[k + 1], top_v[k + 1], top_v[k]))
        else:
            f = bm.faces.new((bot_v[k + 1], bot_v[k], top_v[k], top_v[k + 1]))
        f.material_index = mat_idx


def build_box_trailer_mesh(name, mats):
    bm = bmesh.new()
    # 0=lack_weiss_koffer, 1=lack_blau, 2=lack_blau_dunkel, 3=alu_rahmen, 4=chassis_dunkel,
    # 5=kunststoff_schwarz, 6=chrom, 7=led_rot, 8=led_gelb, 9=reflektor_ece_gelb,
    # 10=reflektor_ece_rot, 11=kennzeichen_weiss, 12=kennzeichen_eu, 13=kontur_weiss

    y_f, y_r = -5.35, 8.25
    y_mid = 0.5 * (y_f + y_r)  # +1.45
    length = y_r - y_f          # 13.60 m
    width = 2.55
    hw = width * 0.5            # 1.275
    z_bot, z_top = 1.24, 4.00
    box_h = z_top - z_bot       # 2.76 m
    z_mid = 0.5 * (z_bot + z_top)

    # --- A) Haupt-Kofferaufbau ---
    add_bevel_box(bm, (0.0, y_mid, z_mid), (width, length, box_h), bevel=0.026, segments=2, mat_idx=0)

    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * (hw - 0.015), y_mid, z_top - 0.055), (0.055, length - 0.02, 0.105),
                      bevel=0.010, mat_idx=3)
        add_bevel_box(bm, (sx * (hw - 0.015), y_mid, z_bot + 0.065), (0.060, length - 0.02, 0.130),
                      bevel=0.010, mat_idx=3)
        add_bevel_box(bm, (sx * (hw - 0.02), y_f + 0.04, z_mid), (0.07, 0.10, box_h - 0.04),
                      bevel=0.014, mat_idx=3)
        add_bevel_box(bm, (sx * (hw - 0.02), y_r - 0.04, z_mid), (0.07, 0.10, box_h - 0.04),
                      bevel=0.014, mat_idx=3)
        for p_i in range(1, 8):
            py = y_f + p_i * (length / 8.0)
            add_bevel_box(bm, (sx * (hw + 0.001), py, z_mid), (0.006, 0.008, box_h - 0.24),
                          bevel=0.0, mat_idx=3)
        # ECE-104 reflektierende Konturmarkierung entlang des Unterholms
        add_bevel_box(bm, (sx * (hw + 0.005), y_mid, z_bot + 0.08), (0.008, length - 0.35, 0.045),
                      bevel=0.001, mat_idx=13)
        for ly in (-3.6, -1.0, 1.6, 4.2, 6.8):
            add_bevel_box(bm, (sx * (hw + 0.012), ly, z_bot + 0.03), (0.018, 0.11, 0.032),
                          bevel=0.004, mat_idx=8)

    # Stirnwand vorne
    add_bevel_box(bm, (0.0, y_f - 0.015, 1.72), (0.85, 0.04, 0.34), bevel=0.008, mat_idx=3)
    add_bevel_box(bm, (0.0, y_f - 0.015, 3.62), (1.30, 0.04, 0.28), bevel=0.008, mat_idx=5)

    # --- B) Dynamischer SCHAEFER-Blau Bogen auf BEIDEN Seitenwaenden (kein Ueberlappen mit Logo!) ---
    # Logo sitzt mittig-vorne (y = -3.95 .. +4.25, z = 2.15 .. 3.79).
    # Die blaue Welle laeuft elegant darunter (z = 1.38 .. 1.88) und schwingt im hinteren Drittel
    # (y > 3.8 m, t > 0.68) dynamisch bis auf z = 3.15 m hoch!
    def wave_bot(t):
        return 1.38 + 0.18 * (t ** 3.0)

    def wave_top(t):
        base = 1.74 + 0.12 * math.sin(t * math.pi * 0.75)
        rise = 1.28 * (max(0.0, (t - 0.56) / 0.44) ** 2.1)
        return min(3.84, base + rise)

    def thin_bot(t):
        return wave_top(t) + 0.045

    def thin_top(t):
        return wave_top(t) + 0.115

    def top_strip_bot(t):
        return 3.77 - 0.06 * (t ** 2.0)

    def top_strip_top(t):
        return 3.89

    for side in ("left", "right"):
        add_curved_livery_wave(bm, side, hw, y_f + 0.08, y_r - 0.08, wave_bot, wave_top,
                               steps=40, mat_idx=1, offset=0.003)
        add_curved_livery_wave(bm, side, hw, y_f + 0.08, y_r - 0.08, thin_bot, thin_top,
                               steps=40, mat_idx=2, offset=0.003)
        add_curved_livery_wave(bm, side, hw, y_f + 0.08, y_r - 0.08, top_strip_bot, top_strip_top,
                               steps=24, mat_idx=1, offset=0.003)

    # --- C) Dach-Gestaltung (weiss mit klarem blauen Rahmen fuer 150-300 m Luftbild) ---
    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * (hw - 0.18), y_mid, z_top + 0.004), (0.16, length - 0.35, 0.008),
                      bevel=0.002, mat_idx=1)
    add_bevel_box(bm, (0.0, y_f + 0.62, z_top + 0.004), (2.26, 0.70, 0.008), bevel=0.002, mat_idx=1)
    add_bevel_box(bm, (0.0, y_r - 0.62, z_top + 0.004), (2.26, 0.70, 0.008), bevel=0.002, mat_idx=1)

    # --- D) Heckportal & Doppeltueren (Drehstangen aussen bei +/-0.72 & +/-1.00 -> Mitte frei fuer Logo!) ---
    add_bevel_box(bm, (0.0, y_r + 0.003, z_mid), (0.028, 0.010, box_h - 0.14), bevel=0.002, mat_idx=5)
    add_bevel_box(bm, (0.0, y_r + 0.002, 1.66), (width - 0.16, 0.008, 0.52), bevel=0.002, mat_idx=1)
    add_bevel_box(bm, (0.0, y_r + 0.002, 1.96), (width - 0.16, 0.008, 0.065), bevel=0.002, mat_idx=2)
    for rx in (-1.00, -0.74, 0.74, 1.00):
        add_cylinder(bm, (rx, y_r + 0.032, z_mid), 0.016, box_h - 0.18, segments=10, axis="Z",
                     bevel=0.002, mat_idx=6)
        add_bevel_box(bm, (rx + (0.05 if rx > 0 else -0.05), y_r + 0.048, 1.72),
                      (0.13, 0.025, 0.042), bevel=0.005, mat_idx=6)
        for kz in (1.42, 2.25, 3.15, 3.82):
            add_bevel_box(bm, (rx, y_r + 0.022, kz), (0.06, 0.035, 0.045), bevel=0.005, mat_idx=6)
    for sx in (-1.0, 1.0):
        for hz in (1.52, 2.24, 2.96, 3.68):
            add_bevel_box(bm, (sx * (hw - 0.04), y_r + 0.024, hz), (0.14, 0.038, 0.065),
                          bevel=0.006, mat_idx=6)
    for sx in (-1.08, -0.45, 0.45, 1.08):
        add_bevel_box(bm, (sx, y_r + 0.045, 1.24), (0.12, 0.08, 0.18), bevel=0.015, mat_idx=5)
    for sx in (-0.86, 0.86):
        add_bevel_box(bm, (sx, y_r + 0.008, 1.38), (0.52, 0.012, 0.13), bevel=0.002, mat_idx=10)
        add_bevel_box(bm, (sx, y_r + 0.012, 1.38), (0.44, 0.010, 0.085), bevel=0.002, mat_idx=9)
    for sx in (-1.18, 1.18):
        add_bevel_box(bm, (sx, y_r + 0.015, 3.92), (0.09, 0.03, 0.045), bevel=0.005, mat_idx=7)

    # --- E) Unterbau: Chassis, Stuetzwinden, Palettenkasten, Unterfahrschutz, 3 Achsen ---
    for sx in (-0.54, 0.54):
        add_bevel_box(bm, (sx, 2.90, 1.02), (0.12, 10.60, 0.38), bevel=0.012, mat_idx=4)
    add_bevel_box(bm, (0.0, -3.75, 1.18), (1.35, 2.80, 0.10), bevel=0.012, mat_idx=4)
    add_cylinder(bm, (0.0, -3.65, 1.12), 0.045, 0.10, segments=14, axis="Z", bevel=0.005, mat_idx=6)

    for sx in (-0.72, 0.72):
        add_bevel_box(bm, (sx, -2.35, 0.84), (0.14, 0.16, 0.76), bevel=0.014, mat_idx=4)
        add_bevel_box(bm, (sx, -2.35, 0.44), (0.24, 0.28, 0.05), bevel=0.008, mat_idx=4)
        add_bevel_box(bm, (sx, -1.90, 0.92), (0.06, 0.86, 0.08), bevel=0.006, mat_idx=4)
    add_cylinder(bm, (0.0, -2.35, 0.86), 0.032, 1.56, segments=12, axis="X", bevel=0.003, mat_idx=4)

    add_bevel_box(bm, (0.0, -0.75, 0.82), (2.28, 2.25, 0.54), bevel=0.02, mat_idx=5)

    for sx in (-1.0, 1.0):
        for gz in (0.52, 0.72, 0.92):
            add_bevel_box(bm, (sx * 1.21, 1.48, gz), (0.038, 2.15, 0.095), bevel=0.006, mat_idx=3)
        for gy in (0.65, 2.25):
            add_bevel_box(bm, (sx * 1.14, gy, 0.86), (0.06, 0.06, 0.68), bevel=0.006, mat_idx=4)

    for ay in (3.30, 4.61, 5.92):
        add_cylinder(bm, (0.0, ay, 0.525), 0.072, 1.88, segments=14, axis="X", bevel=0.005, mat_idx=4)
        for sx in (-0.54, 0.54):
            add_cylinder(bm, (sx, ay + 0.30, 0.72), 0.14, 0.34, segments=14, axis="Z", bevel=0.015, mat_idx=5)
            add_bevel_box(bm, (sx, ay - 0.10, 0.60), (0.09, 0.85, 0.12), bevel=0.01, mat_idx=4)
        for sx in (-1.0, 1.0):
            add_fender_arch(
                bm, x_center=sx * 1.06, y_axle=ay, z_axle=0.525,
                radius=0.58, width=0.46, thickness=0.034,
                ang_start_deg=6.0, ang_end_deg=174.0, segs=12, mat_idx=5,
            )

    for sx in (-1.06, 1.06):
        add_bevel_box(bm, (sx, 6.53, 0.36), (0.44, 0.025, 0.38), bevel=0.004, mat_idx=5)

    # Hinterer Unterfahrschutz fest mit Rahmenstreben verbunden
    add_bevel_box(bm, (0.0, y_r - 0.08, 0.52), (2.42, 0.14, 0.14), bevel=0.014, mat_idx=3)
    for sx in (-0.54, 0.54):
        add_bevel_box(bm, (sx, y_r - 0.12, 0.78), (0.10, 0.14, 0.48), bevel=0.01, mat_idx=4)
    for sx in (-0.96, 0.96):
        add_bevel_box(bm, (sx, y_r - 0.02, 0.86), (0.46, 0.10, 0.15), bevel=0.012, mat_idx=5)
        add_bevel_box(bm, (sx - 0.06, y_r + 0.032, 0.86), (0.24, 0.016, 0.10), bevel=0.004, mat_idx=7)
        add_bevel_box(bm, (sx + 0.13, y_r + 0.032, 0.86), (0.10, 0.016, 0.10), bevel=0.004, mat_idx=8)
    add_bevel_box(bm, (0.0, y_r - 0.02, 0.84), (0.52, 0.024, 0.11), bevel=0.004, mat_idx=11)
    add_bevel_box(bm, (0.23, y_r - 0.012, 0.84), (0.055, 0.018, 0.106), bevel=0.002, mat_idx=12)

    trailer_mats = [
        mats["lack_weiss_koffer"],  # 0
        mats["lack_blau"],          # 1
        mats["lack_blau_dunkel"],   # 2
        mats["alu_rahmen"],         # 3
        mats["chassis_dunkel"],     # 4
        mats["kunststoff_schwarz"], # 5
        mats["chrom"],              # 6
        mats["led_rot"],            # 7
        mats["led_gelb"],           # 8
        mats["reflektor_ece_gelb"], # 9
        mats["reflektor_ece_rot"],  # 10
        mats["kennzeichen_weiss"],  # 11
        mats["kennzeichen_eu"],     # 12
        mats["kontur_weiss"],       # 13
    ]
    return mesh_from_bm(name, bm, materials=trailer_mats, smooth_angle=35.0)


def instantiate_box_trailer(suffix, col, box_mesh, wheel_lib, logo_mat, mats):
    root = make_empty(f"auflieger_{suffix}", col, location=(0.0, -3.65, 1.15), display_size=0.9)
    make_mesh_object(f"kofferaufbau_{suffix}", box_mesh, col, location=(0.0, 0.0, 0.0), parent=root)

    # Grosses seitenrichtiges Logo auf BEIDEN Seiten (grosszuegiger Abstand zur blauen Welle!)
    logo_w = 8.05
    logo_h = logo_w * (196.0 / 983.0)  # ~1.605 m
    make_side_logo_decal(
        f"logo_seite_l_{suffix}", "left",
        x_wall=1.275, y_center=-0.05, z_center=2.99,
        width=logo_w, height=logo_h, mat=logo_mat, col=col, parent=root, offset=0.006,
    )
    make_side_logo_decal(
        f"logo_seite_r_{suffix}", "right",
        x_wall=-1.275, y_center=-0.05, z_center=2.99,
        width=logo_w, height=logo_h, mat=logo_mat, col=col, parent=root, offset=0.006,
    )

    # Freistehendes Heck-Zeichen zwischen den aeuss. Drehstangen (+/-0.74)
    make_rear_logo_decal(
        f"logo_heck_{suffix}",
        y_wall=8.25, x_center=0.0, z_center=2.96,
        width=1.24, height=1.24, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.008,
    )

    # Dach-Zeichen fuer Luftbild-Lesbarkeit (150-300 m)
    make_roof_logo_decal(
        f"logo_dach_{suffix}",
        z_roof=4.00, x_center=0.0, y_center=1.45,
        size_x=2.00, size_y=2.00, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.008,
    )

    for idx, ay in enumerate((3.30, 4.61, 5.92), start=3):
        make_mesh_object(f"rad_{idx}_l_{suffix}", wheel_lib["trailer_l"], col,
                         location=(1.06, ay, 0.525), parent=root)
        make_mesh_object(f"rad_{idx}_r_{suffix}", wheel_lib["trailer_r"], col,
                         location=(-1.06, ay, 0.525), parent=root)
    return root


# =============================================================================
# 5. EMW Stahl / SCHAEFER Werke Coil-Auflieger (3 Stahlcoils in Muldenlagerung)
# =============================================================================

def build_steel_coil_mesh(name, mats):
    bm = bmesh.new()
    r_out, r_in, hw, bev = 0.80, 0.305, 0.65, 0.015
    prof = [
        (r_in, -hw + bev),
        (r_in + bev, -hw),
        (r_in + 0.12, -hw),
        (r_in + 0.125, -hw + 0.006),
        (r_in + 0.24, -hw + 0.006),
        (r_in + 0.245, -hw),
        (r_in + 0.37, -hw),
        (r_in + 0.375, -hw + 0.006),
        (r_out - bev, -hw),
        (r_out, -hw + bev),
        (r_out, hw - bev),
        (r_out - bev, hw),
        (r_in + 0.375, hw - 0.006),
        (r_in + 0.37, hw),
        (r_in + 0.245, hw),
        (r_in + 0.24, hw - 0.006),
        (r_in + 0.125, hw - 0.006),
        (r_in + 0.12, hw),
        (r_in + bev, hw),
        (r_in, hw - bev),
        (r_in, -hw + bev),
    ]
    add_lathe_profile(bm, prof, segments=48, axis="X", center=(0.0, 0.0, 0.0), mat_idx=0)

    # 3 Umfangs-Stahlumreifungsbaender
    for sx in (-0.42, 0.0, 0.42):
        band_prof = [
            (r_out + 0.004, sx - 0.018),
            (r_out + 0.010, sx - 0.016),
            (r_out + 0.010, sx + 0.016),
            (r_out + 0.004, sx + 0.018),
            (r_out + 0.004, sx - 0.018),
        ]
        add_lathe_profile(bm, band_prof, segments=48, axis="X", center=(0.0, 0.0, 0.0), mat_idx=1)

    for ang_deg in (35.0, 215.0):
        ang = math.radians(ang_deg)
        rot = Matrix.Rotation(ang, 4, "X")
        for dx, dy, sx_b, sy_b, sz_b in (
            (0.0, r_out + 0.012, 1.32, 0.014, 0.032),
            (0.0, r_in - 0.012, 1.32, 0.014, 0.032),
            (-hw - 0.010, 0.5 * (r_in + r_out), 0.014, r_out - r_in + 0.025, 0.032),
            (hw + 0.010, 0.5 * (r_in + r_out), 0.014, r_out - r_in + 0.025, 0.032),
        ):
            m = rot @ Matrix.Translation((dx, dy, 0.0)) @ Matrix.Diagonal((sx_b, sy_b, sz_b, 1.0))
            ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
            for f in {f for v in ret["verts"] for f in v.link_faces}:
                f.material_index = 1

    return mesh_from_bm(name, bm, materials=[mats["stahl_coil"], mats["chassis_dunkel"]], smooth_angle=35.0)


def build_coil_trailer_mesh(name, mats, coil_ys):
    bm = bmesh.new()
    # 0=chassis_dunkel, 1=siebdruck, 2=lack_weiss, 3=lack_blau, 4=lack_blau_dunkel,
    # 5=alu_rahmen, 6=stahl_verzinkt, 7=holz_palette, 8=kunststoff_schwarz, 9=gurt_orange,
    # 10=led_rot, 11=led_gelb, 12=reflektor_ece_gelb, 13=reflektor_ece_rot,
    # 14=kennzeichen_weiss, 15=kennzeichen_eu, 16=chrom

    y_f, y_r = -5.35, 8.25
    y_mid = 0.5 * (y_f + y_r)
    length = y_r - y_f
    hw = 1.275
    z_deck = 1.38

    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * 0.96, y_mid, z_deck - 0.04), (0.56, length - 0.16, 0.08), bevel=0.008, mat_idx=1)
        add_bevel_box(bm, (sx * (hw - 0.03), y_mid, z_deck - 0.08), (0.07, length, 0.22), bevel=0.012, mat_idx=3)
        add_bevel_box(bm, (sx * (hw + 0.004), y_mid, z_deck - 0.17), (0.012, length - 0.06, 0.04), bevel=0.003, mat_idx=4)
        add_bevel_box(bm, (sx * (hw - 0.025), -3.85, z_deck + 0.22), (0.055, 2.85, 0.44), bevel=0.010, mat_idx=5)
        add_bevel_box(bm, (sx * (hw - 0.025), 6.90, z_deck + 0.22), (0.055, 2.55, 0.44), bevel=0.010, mat_idx=5)
        for ly in (-3.6, -1.0, 1.6, 4.2, 6.8):
            add_bevel_box(bm, (sx * (hw + 0.012), ly, z_deck - 0.14), (0.018, 0.10, 0.03), bevel=0.004, mat_idx=11)

    add_bevel_box(bm, (0.0, -3.55, z_deck - 0.04), (1.40, 3.45, 0.08), bevel=0.008, mat_idx=1)
    add_bevel_box(bm, (0.0, 6.85, z_deck - 0.04), (1.40, 2.75, 0.08), bevel=0.008, mat_idx=1)

    # Abgesenkte Coilmulde
    mulde_y0, mulde_y1 = -1.85, 5.50
    mulde_ym = 0.5 * (mulde_y0 + mulde_y1)
    mulde_len = mulde_y1 - mulde_y0
    add_bevel_box(bm, (0.0, mulde_ym, 1.04), (1.44, mulde_len, 0.08), bevel=0.01, mat_idx=0)
    for sx in (-0.70, 0.70):
        add_bevel_box(bm, (sx, mulde_ym, 1.21), (0.06, mulde_len, 0.34), bevel=0.008, mat_idx=0)

    z_coil_c = 1.88
    for cy in coil_ys:
        for dy in (-0.48, 0.48):
            rot = Matrix.Rotation(math.radians(28 if dy < 0 else -28), 4, "X")
            m = Matrix.Translation((0.0, cy + dy, 1.24)) @ rot @ Matrix.Diagonal((1.34, 0.24, 0.16, 1.0))
            ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
            for f in {f for v in ret["verts"] for f in v.link_faces}:
                f.material_index = 7
        for sx in (-0.54, 0.54):
            for dy in (-0.88, 0.88):
                add_bevel_box(bm, (sx, cy + dy, 1.72), (0.085, 0.085, 1.36), bevel=0.010, mat_idx=6)
        for gx in (-0.36, 0.36):
            n_g = 12
            r_g = 0.818
            for k in range(n_g):
                a0 = math.radians(25 + k * (130.0 / n_g))
                a1 = math.radians(25 + (k + 1) * (130.0 / n_g))
                am = 0.5 * (a0 + a1)
                gy = cy - math.cos(am) * r_g
                gz = z_coil_c + math.sin(am) * r_g
                rot = Matrix.Rotation(-am + math.pi * 0.5, 4, "X")
                m = Matrix.Translation((gx, gy, gz)) @ rot @ Matrix.Diagonal((0.055, r_g * (a1 - a0) * 1.12, 0.014, 1.0))
                ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
                for f in {f for v in ret["verts"] for f in v.link_faces}:
                    f.material_index = 9
            for dy_s in (-1.0, 1.0):
                p_top = Vector((gx, cy + dy_s * 0.74, z_coil_c + 0.34))
                p_bot = Vector((gx * 1.65, cy + dy_s * 0.98, z_deck))
                vec = p_top - p_bot
                mid = 0.5 * (p_top + p_bot)
                q = vec.to_track_quat("Z", "X").to_matrix().to_4x4()
                m = Matrix.Translation(mid) @ q @ Matrix.Diagonal((0.055, 0.012, vec.length, 1.0))
                ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
                for f in {f for v in ret["verts"] for f in v.link_faces}:
                    f.material_index = 9
                # Ratschenspanner an der Bodenverankerung
                add_bevel_box(bm, (gx * 1.60, cy + dy_s * 0.96, z_deck + 0.06), (0.075, 0.14, 0.065),
                              bevel=0.008, mat_idx=6)

    # Verstaerkte Stirnwand vorne (ohne Mittelrippe -> glatte Flaeche fuers SCHAEFER-Zeichen!)
    add_bevel_box(bm, (0.0, y_f + 0.06, 2.16), (2.52, 0.14, 1.58), bevel=0.018, mat_idx=2)
    for sx in (-1.20, -0.68, 0.68, 1.20):
        add_bevel_box(bm, (sx, y_f + 0.12, 2.16), (0.09, 0.10, 1.54), bevel=0.01, mat_idx=5)
    add_bevel_box(bm, (0.0, y_f + 0.06, 2.86), (2.54, 0.16, 0.22), bevel=0.015, mat_idx=3)

    # Chassis, Stuetzwinden, Werkzeugkasten mit blauem Streifen, Unterfahrschutz, 3 Achsen
    for sx in (-0.54, 0.54):
        add_bevel_box(bm, (sx, 2.85, 0.94), (0.12, 10.60, 0.34), bevel=0.012, mat_idx=0)
    add_bevel_box(bm, (0.0, -3.75, 1.20), (1.35, 2.80, 0.14), bevel=0.012, mat_idx=0)
    add_cylinder(bm, (0.0, -3.65, 1.12), 0.045, 0.10, segments=14, axis="Z", bevel=0.005, mat_idx=16)

    for sx in (-0.72, 0.72):
        add_bevel_box(bm, (sx, -2.35, 0.84), (0.14, 0.16, 0.76), bevel=0.014, mat_idx=0)
        add_bevel_box(bm, (sx, -2.35, 0.44), (0.24, 0.28, 0.05), bevel=0.008, mat_idx=0)
    add_cylinder(bm, (0.0, -2.35, 0.86), 0.032, 1.56, segments=12, axis="X", bevel=0.003, mat_idx=0)

    add_bevel_box(bm, (0.0, -1.15, 0.80), (2.22, 1.35, 0.48), bevel=0.02, mat_idx=8)
    # SCHAEFER-Blau & weisser Marken-Streifen auf dem seitlichen Werkzeugkasten des Coil-Aufliegers
    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * 1.116, -1.15, 0.88), (0.012, 1.24, 0.085), bevel=0.003, mat_idx=3)
        add_bevel_box(bm, (sx * 1.116, -1.15, 0.79), (0.012, 1.14, 0.028), bevel=0.002, mat_idx=2)
    for sx in (-1.0, 1.0):
        for gz in (0.52, 0.72, 0.92):
            add_bevel_box(bm, (sx * 1.21, 1.10, gz), (0.038, 2.85, 0.095), bevel=0.006, mat_idx=5)
        for gy in (0.0, 2.15):
            add_bevel_box(bm, (sx * 1.14, gy, 0.86), (0.06, 0.06, 0.68), bevel=0.006, mat_idx=0)

    for ay in (3.30, 4.61, 5.92):
        add_cylinder(bm, (0.0, ay, 0.525), 0.072, 1.88, segments=14, axis="X", bevel=0.005, mat_idx=0)
        for sx in (-0.54, 0.54):
            add_cylinder(bm, (sx, ay + 0.30, 0.72), 0.14, 0.34, segments=14, axis="Z", bevel=0.015, mat_idx=8)
        for sx in (-1.0, 1.0):
            add_fender_arch(
                bm, x_center=sx * 1.06, y_axle=ay, z_axle=0.525,
                radius=0.58, width=0.46, thickness=0.034,
                ang_start_deg=6.0, ang_end_deg=174.0, segs=12, mat_idx=8,
            )
    for sx in (-1.06, 1.06):
        add_bevel_box(bm, (sx, 6.53, 0.36), (0.44, 0.025, 0.38), bevel=0.004, mat_idx=8)

    # Heckabschluss + fest verschraubter Unterfahrschutz mit Stahlkonsolen!
    add_bevel_box(bm, (0.0, y_r - 0.05, 1.24), (2.54, 0.14, 0.28), bevel=0.012, mat_idx=3)
    add_bevel_box(bm, (0.0, y_r - 0.08, 0.52), (2.42, 0.14, 0.14), bevel=0.014, mat_idx=5)
    for sx in (-0.54, 0.54):
        add_bevel_box(bm, (sx, y_r - 0.14, 0.78), (0.10, 0.16, 0.50), bevel=0.010, mat_idx=0)
    for sx in (-0.96, 0.96):
        add_bevel_box(bm, (sx, y_r - 0.02, 0.86), (0.46, 0.10, 0.15), bevel=0.012, mat_idx=8)
        add_bevel_box(bm, (sx - 0.06, y_r + 0.032, 0.86), (0.24, 0.016, 0.10), bevel=0.004, mat_idx=10)
        add_bevel_box(bm, (sx + 0.13, y_r + 0.032, 0.86), (0.10, 0.016, 0.10), bevel=0.004, mat_idx=11)
        add_bevel_box(bm, (sx, y_r + 0.024, 1.24), (0.48, 0.012, 0.12), bevel=0.002, mat_idx=13)
        add_bevel_box(bm, (sx, y_r + 0.028, 1.24), (0.40, 0.010, 0.075), bevel=0.002, mat_idx=12)
    add_bevel_box(bm, (0.0, y_r - 0.02, 0.84), (0.52, 0.024, 0.11), bevel=0.004, mat_idx=14)
    add_bevel_box(bm, (0.23, y_r - 0.012, 0.84), (0.055, 0.018, 0.106), bevel=0.002, mat_idx=15)

    coil_t_mats = [
        mats["chassis_dunkel"],     # 0
        mats["siebdruck"],          # 1
        mats["lack_weiss"],         # 2
        mats["lack_blau"],          # 3
        mats["lack_blau_dunkel"],   # 4
        mats["alu_rahmen"],         # 5
        mats["stahl_verzinkt"],     # 6
        mats["holz_palette"],       # 7
        mats["kunststoff_schwarz"], # 8
        mats["gurt_orange"],        # 9
        mats["led_rot"],            # 10
        mats["led_gelb"],           # 11
        mats["reflektor_ece_gelb"], # 12
        mats["reflektor_ece_rot"],  # 13
        mats["kennzeichen_weiss"],  # 14
        mats["kennzeichen_eu"],     # 15
        mats["chrom"],              # 16
    ]
    return mesh_from_bm(name, bm, materials=coil_t_mats, smooth_angle=35.0)


def instantiate_coil_trailer(suffix, col, coil_trailer_mesh, coil_mesh, wheel_lib, mats, coil_ys):
    root = make_empty(f"auflieger_{suffix}", col, location=(0.0, -3.65, 1.15), display_size=0.9)
    make_mesh_object(f"pritschenaufbau_{suffix}", coil_trailer_mesh, col,
                     location=(0.0, 0.0, 0.0), parent=root)

    for i, cy in enumerate(coil_ys, start=1):
        make_mesh_object(f"stahlcoil_{i}_{suffix}", coil_mesh, col,
                         location=(0.0, cy, 1.88), parent=root)

    make_rear_logo_decal(
        f"logo_stirnwand_{suffix}",
        y_wall=-5.22, x_center=0.0, z_center=2.14,
        width=0.98, height=0.98, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.016,
    )

    for idx, ay in enumerate((3.30, 4.61, 5.92), start=3):
        make_mesh_object(f"rad_{idx}_l_{suffix}", wheel_lib["trailer_l"], col,
                         location=(1.06, ay, 0.525), parent=root)
        make_mesh_object(f"rad_{idx}_r_{suffix}", wheel_lib["trailer_r"], col,
                         location=(-1.06, ay, 0.525), parent=root)
    return root


# =============================================================================
# 6. Getraenke-Lkw mit Edelstahl-KEGs (Motorwagen ~10 m, durchgehende Faltplane!)
# =============================================================================

def build_keg_50l_mesh(name, mats):
    """
    Originalgetreues 50-l-Edelstahl-KEG (Ø 0.408 m, H 0.600 m), polygon-effizient (~740 Tris
    pro Instanz -> 80 Instanzen = ~59k Tris, sodass lkw_keg auch inkl. Instanzen < 150k bleibt!).
    """
    bm = bmesh.new()
    # 0=edelstahl_keg, 1=lack_blau, 2=chassis_dunkel
    r_chime = 0.204
    r_body = 0.197
    r_bead = 0.205

    prof = [
        (0.190, 0.000),
        (r_chime, 0.006),
        (r_chime, 0.068),
        (r_body, 0.092),
        # Unterer Mittelwulst
        (r_body, 0.198),
        (r_bead, 0.214),
        (r_body, 0.236),
        # Oberer Mittelwulst
        (r_body, 0.364),
        (r_bead, 0.386),
        (r_body, 0.402),
        # Schulter -> Oberring (Chime)
        (r_body, 0.505),
        (r_chime, 0.524),
        (r_chime, 0.594),
        (r_chime - 0.014, 0.600),
        (r_chime - 0.016, 0.532),
        # KEG-Dom & Zapf-Fitting
        (0.120, 0.550),
        (0.042, 0.556),
        (0.040, 0.588),
        (0.006, 0.590),
    ]
    add_lathe_profile(bm, prof, segments=18, axis="Z", center=(0.0, 0.0, 0.0),
                      mat_idx=0, cap_bottom=True, cap_top=True)

    # SCHAEFER-Blau Bauchstreifen + blaue Schutzkappe auf dem Fitting
    band_prof = [
        (r_body + 0.002, 0.270),
        (r_body + 0.002, 0.330),
    ]
    add_lathe_profile(bm, band_prof, segments=18, axis="Z", center=(0.0, 0.0, 0.0), mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 0.588), 0.036, 0.015, segments=12, axis="Z", bevel=0.0, mat_idx=1)

    # Zwei Griffloch-Vertiefungen im Oberring
    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * (r_chime - 0.001), 0.0, 0.560), (0.014, 0.102, 0.030),
                      bevel=0.0, mat_idx=2)

    return mesh_from_bm(name, bm, materials=[mats["edelstahl_keg"], mats["lack_blau"], mats["chassis_dunkel"]],
                        smooth_angle=38.0)


def build_pallet_mesh(name, mats):
    bm = bmesh.new()
    w, d = 0.96, 0.96
    for sx in (-0.40, 0.0, 0.40):
        add_bevel_box(bm, (sx, 0.0, 0.012), (0.12, d, 0.024), bevel=0.0, mat_idx=0)
    for sx in (-0.40, 0.0, 0.40):
        for sy in (-0.40, 0.0, 0.40):
            add_bevel_box(bm, (sx, sy, 0.068), (0.12, 0.12, 0.088), bevel=0.0, mat_idx=0)
    for sy in (-0.40, 0.0, 0.40):
        add_bevel_box(bm, (0.0, sy, 0.118), (w, 0.12, 0.020), bevel=0.0, mat_idx=0)
    for sx in (-0.40, -0.20, 0.0, 0.20, 0.40):
        add_bevel_box(bm, (sx, 0.0, 0.135), (0.13, d, 0.020), bevel=0.0, mat_idx=0)
    return mesh_from_bm(name, bm, materials=[mats["holz_palette"]], smooth_angle=30.0)


def build_keg_interlayer_mesh(name, mats):
    bm = bmesh.new()
    add_bevel_box(bm, (0.0, 0.0, 0.014), (0.94, 0.94, 0.028), bevel=0.003, segments=1, mat_idx=0)
    return mesh_from_bm(name, bm, materials=[mats["holz_palette"]], smooth_angle=30.0)


def add_pleated_curtain(bm, side_s, x_base, y0, y1, z_bot, z_split, z_top,
                        n_waves=9, amp=0.065, thick=0.012, mat_top=7, mat_bot=8):
    """
    Erzeugt eine geschlossene, realistisch harmonikagefaltete Schiebeplane (keine Luecken!)
    mit weissem Oberteil und SCHAEFER-Blau Unterteil.
    """
    steps = n_waves * 6
    z_levels = [z_bot, z_split, z_top]
    # Aeussere und innere Flaeche der gefalteten PVC-Plane
    out_rows = [[] for _ in z_levels]
    in_rows = [[] for _ in z_levels]
    for k in range(steps + 1):
        t = k / steps
        y = y0 + (y1 - y0) * t
        # Sanfte Faltenwelle + leichter Durchhang mittig
        wave = math.sin(t * n_waves * 2.0 * math.pi) * amp
        xo = side_s * (x_base + wave)
        xi = side_s * (x_base + wave - thick)
        for zi, z in enumerate(z_levels):
            out_rows[zi].append(bm.verts.new((xo, y, z)))
            in_rows[zi].append(bm.verts.new((xi, y, z)))

    for band_idx, mat_i in ((0, mat_bot), (1, mat_top)):
        for k in range(steps):
            o00, o01 = out_rows[band_idx][k], out_rows[band_idx][k + 1]
            o10, o11 = out_rows[band_idx + 1][k], out_rows[band_idx + 1][k + 1]
            i00, i01 = in_rows[band_idx][k], in_rows[band_idx][k + 1]
            i10, i11 = in_rows[band_idx + 1][k], in_rows[band_idx + 1][k + 1]
            if side_s > 0:
                f_out = bm.faces.new((o00, o01, o11, o10))
                f_in = bm.faces.new((i01, i00, i10, i11))
            else:
                f_out = bm.faces.new((o01, o00, o10, o11))
                f_in = bm.faces.new((i00, i01, i11, i10))
            f_out.material_index = mat_i
            f_in.material_index = mat_i
    # Obere & untere Kante schliessen
    for k in range(steps):
        for r_o, r_i, mi in ((out_rows[0], in_rows[0], mat_bot), (out_rows[2], in_rows[2], mat_top)):
            try:
                f = bm.faces.new((r_o[k], r_i[k], r_i[k + 1], r_o[k + 1]))
                f.material_index = mi
            except ValueError:
                pass


def build_keg_truck_body_mesh(name, mats):
    bm = bmesh.new()
    # 0=chassis_dunkel, 1=lack_weiss_koffer, 2=lack_blau, 3=lack_blau_dunkel, 4=alu_rahmen,
    # 5=siebdruck, 6=kunststoff_schwarz, 7=plane_weiss, 8=plane_blau, 9=chrom,
    # 10=led_rot, 11=led_gelb, 12=reflektor_ece_gelb, 13=reflektor_ece_rot,
    # 14=kennzeichen_weiss, 15=kennzeichen_eu, 16=gurt_orange

    y_f, y_r = -2.62, 5.00
    y_mid = 0.5 * (y_f + y_r)  # +1.19
    body_len = y_r - y_f        # 7.62 m
    hw = 1.275
    z_floor = 1.20
    z_roof = 3.85

    # 3-Achs-Chassis (6x2)
    for sx in (-0.42, 0.42):
        add_bevel_box(bm, (sx, 0.0, 0.80), (0.11, 9.50, 0.28), bevel=0.012, mat_idx=0)
    for qy in (-4.4, -2.5, -0.5, 1.75, 3.10, 4.65):
        add_bevel_box(bm, (0.0, qy, 0.80), (0.86, 0.14, 0.22), bevel=0.01, mat_idx=0)

    for ay in (-3.56, 1.75, 3.10):
        add_cylinder(bm, (0.0, ay, 0.495), 0.075, 1.80, segments=14, axis="X", bevel=0.005, mat_idx=0)
    add_cylinder(bm, (0.0, 1.75, 0.495), 0.20, 0.30, segments=14, axis="Y", bevel=0.02, mat_idx=0)

    # Tanks & seitlicher Alu-Unterfahrschutz
    add_bevel_box(bm, (-0.78, -1.55, 0.72), (0.56, 1.45, 0.50), bevel=0.05, mat_idx=4)
    add_bevel_box(bm, (0.78, -1.55, 0.72), (0.54, 1.25, 0.48), bevel=0.04, mat_idx=0)
    add_bevel_box(bm, (0.0, 0.05, 0.76), (1.95, 1.25, 0.46), bevel=0.02, mat_idx=6)
    for sx in (-1.0, 1.0):
        for gz in (0.50, 0.70, 0.90):
            add_bevel_box(bm, (sx * 1.21, -0.80, gz), (0.036, 3.35, 0.09), bevel=0.006, mat_idx=4)
        for gy in (-2.05, -0.80, 0.45):
            add_bevel_box(bm, (sx * 1.14, gy, 0.84), (0.06, 0.06, 0.65), bevel=0.006, mat_idx=0)

    # Durchgehende Kotfluegel ueber Achse 2 & 3
    for ay, fw, fx in ((1.75, 0.66, 0.92), (3.10, 0.44, 1.04)):
        for sx in (-1.0, 1.0):
            add_fender_arch(
                bm, x_center=sx * fx, y_axle=ay, z_axle=0.495,
                radius=0.555, width=fw, thickness=0.034,
                ang_start_deg=6.0, ang_end_deg=174.0, segs=12, mat_idx=6,
            )
    for sx in (-1.04, 1.04):
        add_bevel_box(bm, (sx, 3.68, 0.34), (0.42, 0.025, 0.34), bevel=0.004, mat_idx=6)

    # Pritschenboden + blauer Aussenrahmen + Alu-Abrollkante
    add_bevel_box(bm, (0.0, y_mid, z_floor - 0.05), (2.46, body_len - 0.08, 0.10), bevel=0.010, mat_idx=5)
    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * (hw - 0.035), y_mid, z_floor - 0.04), (0.075, body_len, 0.22), bevel=0.012, mat_idx=2)
        add_bevel_box(bm, (sx * (hw + 0.002), y_mid, z_floor - 0.13), (0.012, body_len - 0.06, 0.04), bevel=0.003, mat_idx=3)
        add_bevel_box(bm, (sx * (hw - 0.025), y_mid, z_floor + 0.09), (0.045, body_len - 0.12, 0.09), bevel=0.008, mat_idx=4)
        for ly in (-1.8, 0.2, 2.2, 4.2):
            add_bevel_box(bm, (sx * (hw + 0.012), ly, z_floor - 0.11), (0.018, 0.10, 0.03), bevel=0.004, mat_idx=11)

    # Stirnwand & Dach
    add_bevel_box(bm, (0.0, y_f + 0.06, 2.52), (2.54, 0.12, 2.66), bevel=0.02, mat_idx=1)
    add_bevel_box(bm, (0.0, y_f + 0.06, 3.74), (2.55, 0.14, 0.20), bevel=0.015, mat_idx=2)

    add_bevel_box(bm, (0.0, y_mid, z_roof - 0.055), (2.54, body_len, 0.11), bevel=0.02, mat_idx=1)
    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * (hw - 0.02), y_mid, z_roof - 0.09), (0.07, body_len, 0.18), bevel=0.012, mat_idx=2)
        add_bevel_box(bm, (sx * (hw - 0.03), y_mid, z_roof - 0.19), (0.05, body_len - 0.14, 0.04), bevel=0.005, mat_idx=4)
        add_bevel_box(bm, (sx * (hw - 0.18), y_mid, z_roof + 0.004), (0.16, body_len - 0.30, 0.008), bevel=0.002, mat_idx=2)
        add_bevel_box(bm, (sx * (hw - 0.04), y_f + 0.05, 2.52), (0.09, 0.11, 2.66), bevel=0.014, mat_idx=4)
        add_bevel_box(bm, (sx * (hw - 0.04), y_r - 0.05, 2.52), (0.09, 0.11, 2.66), bevel=0.014, mat_idx=4)
        add_bevel_box(bm, (sx * (hw - 0.035), 3.48, 2.50), (0.06, 0.08, 2.58), bevel=0.008, mat_idx=4)

    add_bevel_box(bm, (0.0, y_f + 0.44, z_roof + 0.004), (2.26, 0.48, 0.008), bevel=0.002, mat_idx=2)
    add_bevel_box(bm, (0.0, y_r - 0.44, z_roof + 0.004), (2.26, 0.48, 0.008), bevel=0.002, mat_idx=2)

    # Durchgehende harmonikagefaltete Schiebeplane hinten auf beiden Seiten (keine Luecken!)
    for side_s in (-1.0, 1.0):
        add_pleated_curtain(
            bm, side_s=side_s, x_base=hw - 0.045,
            y0=3.52, y1=4.90, z_bot=1.24, z_split=1.96, z_top=3.66,
            n_waves=8, amp=0.055, thick=0.014, mat_top=7, mat_bot=8,
        )
        # Schwarze Planen-Spannschnallen am unteren Rand der gefalteten Plane
        for sy in (3.72, 4.12, 4.52, 4.82):
            add_bevel_box(bm, (side_s * (hw + 0.018), sy, 1.26), (0.022, 0.045, 0.14), bevel=0.004, mat_idx=6)

    # Ladungssicherungs-Spanngurte ueber den KEG-Palettenreihen
    for row_y in (-1.92, -0.82, 0.28, 1.38, 2.48):
        add_bevel_box(bm, (0.0, row_y, 2.59), (2.18, 0.05, 0.016), bevel=0.003, mat_idx=16)

    # Hecktueren (Drehstangen aussen +/-0.72 & +/-0.98 -> Mitte frei fuer SCHAEFER-Zeichen!)
    add_bevel_box(bm, (0.0, y_r - 0.04, 2.52), (2.46, 0.08, 2.60), bevel=0.015, mat_idx=1)
    add_bevel_box(bm, (0.0, y_r + 0.004, 2.52), (0.028, 0.010, 2.52), bevel=0.002, mat_idx=6)
    add_bevel_box(bm, (0.0, y_r + 0.003, 1.58), (2.38, 0.008, 0.46), bevel=0.002, mat_idx=2)
    for rx in (-0.98, -0.72, 0.72, 0.98):
        add_cylinder(bm, (rx, y_r + 0.030, 2.52), 0.015, 2.46, segments=10, axis="Z", bevel=0.002, mat_idx=9)
        add_bevel_box(bm, (rx + (0.05 if rx > 0 else -0.05), y_r + 0.046, 1.68),
                      (0.12, 0.024, 0.04), bevel=0.004, mat_idx=9)

    # Fest verbundener hinterer Unterfahrschutz mit Stahlkonsolen + Leuchten
    add_bevel_box(bm, (0.0, y_r - 0.08, 0.50), (2.40, 0.14, 0.14), bevel=0.014, mat_idx=4)
    for sx in (-0.42, 0.42):
        add_bevel_box(bm, (sx, y_r - 0.14, 0.72), (0.10, 0.16, 0.42), bevel=0.010, mat_idx=0)
    for sx in (-0.96, 0.96):
        add_bevel_box(bm, (sx, y_r - 0.02, 0.84), (0.44, 0.10, 0.14), bevel=0.010, mat_idx=6)
        add_bevel_box(bm, (sx - 0.05, y_r + 0.032, 0.84), (0.22, 0.016, 0.09), bevel=0.004, mat_idx=10)
        add_bevel_box(bm, (sx + 0.12, y_r + 0.032, 0.84), (0.09, 0.016, 0.09), bevel=0.004, mat_idx=11)
        add_bevel_box(bm, (sx, y_r + 0.008, 1.32), (0.48, 0.012, 0.12), bevel=0.002, mat_idx=13)
        add_bevel_box(bm, (sx, y_r + 0.012, 1.32), (0.40, 0.010, 0.075), bevel=0.002, mat_idx=12)
    add_bevel_box(bm, (0.0, y_r - 0.02, 0.82), (0.52, 0.024, 0.11), bevel=0.004, mat_idx=14)
    add_bevel_box(bm, (0.23, y_r - 0.012, 0.82), (0.055, 0.018, 0.106), bevel=0.002, mat_idx=15)

    body_mats = [
        mats["chassis_dunkel"],     # 0
        mats["lack_weiss_koffer"],  # 1
        mats["lack_blau"],          # 2
        mats["lack_blau_dunkel"],   # 3
        mats["alu_rahmen"],         # 4
        mats["siebdruck"],          # 5
        mats["kunststoff_schwarz"], # 6
        mats["plane_weiss"],        # 7
        mats["plane_blau"],         # 8
        mats["chrom"],              # 9
        mats["led_rot"],            # 10
        mats["led_gelb"],           # 11
        mats["reflektor_ece_gelb"], # 12
        mats["reflektor_ece_rot"],  # 13
        mats["kennzeichen_weiss"],  # 14
        mats["kennzeichen_eu"],     # 15
        mats["gurt_orange"],        # 16
    ]
    return mesh_from_bm(name, bm, materials=body_mats, smooth_angle=35.0)


def build_lkw_keg_collection(col, wheel_lib, mats):
    root = make_empty("zugmaschine_keg", col, location=(0.0, 0.0, 0.0), display_size=0.8)

    cab_mesh = build_cab_body_mesh(
        "mesh_kabine_keg", mats,
        y_front=-4.96, y_rear=-2.86, y_front_axle=-3.56, r_front_wheel=0.495,
        z_base=1.10, z_roof=3.56, with_high_spoiler=False,
    )
    make_mesh_object("kabine_keg", cab_mesh, col, location=(0.0, 0.0, 0.0), parent=root)

    # Aerodynamisch geschwungener Dach-Windabweiser (Loft von Kabinendach 3.56 m auf 3.84 m)
    bm_sp = bmesh.new()
    sp_rings = []
    for (z_s, xw_s, yf_s, yr_s) in (
        (3.52, 0.96, -4.18, -2.90),
        (3.69, 1.04, -3.72, -2.84),
        (3.84, 1.12, -3.22, -2.78),
    ):
        r_c = 0.10
        ring = [
            (-xw_s + r_c, yf_s, z_s), (xw_s - r_c, yf_s, z_s),
            (xw_s, yf_s + r_c, z_s), (xw_s, yr_s - r_c, z_s),
            (xw_s - r_c, yr_s, z_s), (-xw_s + r_c, yr_s, z_s),
            (-xw_s, yr_s - r_c, z_s), (-xw_s, yf_s + r_c, z_s),
        ]
        sp_rings.append(ring)
    add_tube_loft(bm_sp, sp_rings, closed_ends=True, mat_idx=0)
    add_bevel_box(bm_sp, (0.0, -2.96, 3.845), (2.06, 0.24, 0.020), bevel=0.005, mat_idx=1)
    sp_mesh = mesh_from_bm("mesh_spoiler_keg", bm_sp, [mats["lack_weiss"], mats["lack_blau"]], smooth_angle=35.0)
    make_mesh_object("dachspoiler_keg", sp_mesh, col, location=(0.0, 0.0, 0.0), parent=root)

    body_mesh = build_keg_truck_body_mesh("mesh_aufbau_keg", mats)
    make_mesh_object("aufbau_keg", body_mesh, col, location=(0.0, 0.0, 0.0), parent=root)

    # Logos (Front deutlich vor Emblem-Sockel, Heck frei zwischen Drehstangen, Dach fuer Luftbild)
    make_front_logo_decal(
        "logo_front_keg", y_wall=-5.094, x_center=0.0, z_center=1.80,
        width=0.22, height=0.22, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.006,
    )
    make_rear_logo_decal(
        "logo_heck_keg", y_wall=5.00, x_center=0.0, z_center=2.84,
        width=1.20, height=1.20, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.008,
    )
    make_roof_logo_decal(
        "logo_dach_keg", z_roof=3.85, x_center=0.0, y_center=1.18,
        size_x=1.85, size_y=1.85, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.008,
    )

    pallet_mesh = build_pallet_mesh("mesh_palette_keg", mats)
    inter_mesh = build_keg_interlayer_mesh("mesh_zwischenlage_keg", mats)
    keg_mesh = build_keg_50l_mesh("mesh_keg_50l", mats)

    z_floor = 1.20
    row_ys = (-1.92, -0.82, 0.28, 1.38, 2.48)
    col_xs = (-0.56, 0.56)
    keg_offs = ((-0.22, -0.22), (0.22, -0.22), (-0.22, 0.22), (0.22, 0.22))

    p_idx = 0
    k_idx = 0
    for ry in row_ys:
        for cx in col_xs:
            p_idx += 1
            make_mesh_object(f"palette_{p_idx:02d}_keg", pallet_mesh, col,
                             location=(cx, ry, z_floor), parent=root)
            z_l1 = z_floor + 0.145
            for ox, oy in keg_offs:
                k_idx += 1
                make_mesh_object(f"keg_{k_idx:02d}_l1", keg_mesh, col,
                                 location=(cx + ox, ry + oy, z_l1), parent=root)
            z_inter = z_l1 + 0.600
            make_mesh_object(f"zwischenlage_{p_idx:02d}_keg", inter_mesh, col,
                             location=(cx, ry, z_inter), parent=root)
            z_l2 = z_inter + 0.028
            for ox, oy in keg_offs:
                k_idx += 1
                make_mesh_object(f"keg_{k_idx:02d}_l2", keg_mesh, col,
                                 location=(cx + ox, ry + oy, z_l2), parent=root)

    make_mesh_object("rad_1_l_keg", wheel_lib["keg_steer_l"], col, location=(1.05, -3.56, 0.495), parent=root)
    make_mesh_object("rad_1_r_keg", wheel_lib["keg_steer_r"], col, location=(-1.05, -3.56, 0.495), parent=root)
    make_mesh_object("rad_2_l_keg", wheel_lib["keg_drive_l"], col, location=(0.92, 1.75, 0.495), parent=root)
    make_mesh_object("rad_2_r_keg", wheel_lib["keg_drive_r"], col, location=(-0.92, 1.75, 0.495), parent=root)
    make_mesh_object("rad_3_l_keg", wheel_lib["keg_steer_l"], col, location=(1.05, 3.10, 0.495), parent=root)
    make_mesh_object("rad_3_r_keg", wheel_lib["keg_steer_r"], col, location=(-1.05, 3.10, 0.495), parent=root)
    return root


# =============================================================================
# 7. Transporter / Kastenwagen (~6,0 m, Hochdach, exakt buendige Scheiben & freie Raeder!)
# =============================================================================

# Stationen der Transporter-Karosserie (gemeinsame Quelle fuer Loft, Scheiben & Logo!)
VAN_STATIONS = [
    # (y,     x_bot, x_mid, x_top, z_bot, z_mid, z_top, bow_x)
    (-2.90,   0.82,  0.89,  0.76,  0.34,  0.72,  0.96, -0.09),  # Frontnase
    (-2.72,   0.92,  0.97,  0.86,  0.32,  0.82,  1.14, -0.05),  # Vorderkante Haube
    (-2.12,   0.96,  1.00,  0.90,  0.30,  0.96,  1.34, -0.02),  # Scheibenfuss
    (-1.42,   0.97,  1.01,  0.88,  0.30,  1.14,  2.12, -0.01),  # Oberkante Windschutzscheibe
    (-0.90,   0.97,  1.01,  0.86,  0.30,  1.24,  2.54,  0.00),  # Uebergang Hochdach
    (-0.30,   0.97,  1.01,  0.86,  0.30,  1.26,  2.64,  0.00),  # Hochdach voll
    (1.40,    0.97,  1.01,  0.86,  0.30,  1.26,  2.65,  0.00),  # Laderaum Mitte
    (2.74,    0.95,  0.99,  0.84,  0.31,  1.25,  2.62,  0.02),  # Heck-Schulter
    (2.94,    0.88,  0.93,  0.78,  0.34,  1.22,  2.52,  0.05),  # Heckabschluss
]


def van_interp_station(y):
    """Interpoliert (x_bot, x_mid, x_top, z_bot, z_mid, z_top, bow_x) an Position y."""
    if y <= VAN_STATIONS[0][0]:
        return VAN_STATIONS[0][1:]
    if y >= VAN_STATIONS[-1][0]:
        return VAN_STATIONS[-1][1:]
    for i in range(len(VAN_STATIONS) - 1):
        s0, s1 = VAN_STATIONS[i], VAN_STATIONS[i + 1]
        if s0[0] <= y <= s1[0]:
            t = (y - s0[0]) / max(s1[0] - s0[0], 1e-6)
            return tuple(s0[j] + (s1[j] - s0[j]) * t for j in range(1, 8))
    return VAN_STATIONS[-1][1:]


def van_side_x(y, z):
    """Exakte positive X-Koordinate der Transporter-Seitenwand an (y, z)."""
    x_bot, x_mid, x_top, z_bot, z_mid, z_top, _ = van_interp_station(y)
    z_sh = z_mid + (z_top - z_mid) * 0.62
    x_sh = x_mid - (x_mid - x_top) * 0.42
    pts = [
        (z_bot + 0.08, x_bot),
        (z_mid, x_mid),
        (z_sh, x_sh),
        (z_top - 0.14, x_top),
    ]
    if z <= pts[0][0]:
        return pts[0][1]
    if z >= pts[-1][0]:
        return pts[-1][1]
    for i in range(len(pts) - 1):
        za, xa = pts[i]
        zb, xb = pts[i + 1]
        if za <= z <= zb:
            t = (z - za) / max(zb - za, 1e-6)
            return xa + (xb - xa) * t
    return x_mid


def van_top_surface_xyz(y, x):
    """
    Exakte 3D-Oberflaechenkoordinate (x, y_surf, z_surf) auf dem Dach-/Windschutzscheiben-Loft
    der Transporter-Karosserie (identisch zu den 5 oberen Punkten von van_section!).
    """
    x_bot, x_mid, x_top, z_bot, z_mid, z_top, bow_x = van_interp_station(y)
    ax = abs(x)
    x_k = x_top * 0.72
    if ax <= x_k:
        t = ax / max(x_k, 1e-6)
        z_surf = z_top - 0.025 * t
    else:
        t = min(1.0, (ax - x_k) / max(x_top - x_k, 1e-6))
        z_surf = (z_top - 0.025) - 0.115 * t
    dy = bow_x * (1.0 - (x / max(x_mid, 1e-4)) ** 2)
    return Vector((x, y + dy, z_surf))


def build_transporter_body_mesh(name, mats):
    bm = bmesh.new()
    # 0=lack_weiss, 1=lack_blau, 2=lack_blau_dunkel, 3=glas_dunkel, 4=kunststoff_schwarz,
    # 5=kunststoff_glanz, 6=chrom, 7=glas_klar, 8=led_drl, 9=led_rot, 10=led_gelb,
    # 11=innenraum_dunkel, 12=chassis_dunkel, 13=kennzeichen_weiss, 14=kennzeichen_eu

    def van_section(y_val, x_bot, x_mid, x_top, z_bot, z_mid, z_top, bow_x=0.0):
        z_sh = z_mid + (z_top - z_mid) * 0.62
        x_sh = x_mid - (x_mid - x_top) * 0.42
        pts_2d = [
            (-x_bot * 0.86, z_bot),
            (0.0, z_bot - 0.01),
            (x_bot * 0.86, z_bot),
            (x_bot, z_bot + 0.08),
            (x_mid, z_mid),
            (x_sh, z_sh),
            (x_top, z_top - 0.14),
            (x_top * 0.72, z_top - 0.025),
            (0.0, z_top),
            (-x_top * 0.72, z_top - 0.025),
            (-x_top, z_top - 0.14),
            (-x_sh, z_sh),
            (-x_mid, z_mid),
            (-x_bot, z_bot + 0.08),
        ]
        ring = []
        for px, pz in pts_2d:
            dy = bow_x * (1.0 - (px / max(x_mid, 1e-4)) ** 2)
            ring.append((px, y_val + dy, pz))
        return ring

    add_tube_loft(bm, [van_section(*st) for st in VAN_STATIONS], closed_ends=True, mat_idx=0)

    # --- B) Gerundeter Front- & Heckstossfaenger, geteilte Seitenschweller & Radlaeufe ---
    # Aerodynamisch geschwungener Frontstossfaenger (endet sauber VOR Achse 1!)
    def van_bumper_ring(z_val, x_hw, bow=0.08):
        pts = []
        y_f_b, y_r_b = -2.93, -2.42
        for k in range(7):
            tx = -1.0 + 2.0 * (k / 6.0)
            px = tx * x_hw
            py = y_f_b - bow * (1.0 - tx * tx)
            pts.append((px, py, z_val))
        pts.extend([(x_hw, y_r_b, z_val), (-x_hw, y_r_b, z_val)])
        return pts

    add_tube_loft(bm, [
        van_bumper_ring(0.30, 0.94, 0.07),
        van_bumper_ring(0.40, 0.98, 0.09),
        van_bumper_ring(0.56, 0.97, 0.08),
        van_bumper_ring(0.62, 0.94, 0.06),
    ], closed_ends=True, mat_idx=4)
    add_bevel_box(bm, (0.0, -2.995, 0.39), (1.10, 0.07, 0.12), bevel=0.014, mat_idx=5)
    add_bevel_box(bm, (0.0, -3.015, 0.51), (0.50, 0.024, 0.11), bevel=0.004, mat_idx=13)
    add_bevel_box(bm, (-0.22, -3.022, 0.51), (0.052, 0.018, 0.105), bevel=0.002, mat_idx=14)

    for sx in (-1.0, 1.0):
        add_bevel_box(bm, (sx * 0.99, -0.13, 0.44), (0.065, 2.74, 0.26), bevel=0.016, mat_idx=4)
        add_bevel_box(bm, (sx * 0.97, 2.54, 0.44), (0.065, 0.76, 0.26), bevel=0.016, mat_idx=4)
        for ay in (-1.96, 1.70):
            add_fender_arch(
                bm, x_center=sx * 0.985, y_axle=ay, z_axle=0.365,
                radius=0.405, width=0.11, thickness=0.065,
                ang_start_deg=8.0, ang_end_deg=172.0, segs=14, mat_idx=4,
            )
            add_cylinder(bm, (sx * 0.64, ay, 0.44), 0.35, 0.16, segments=16, axis="X", bevel=0.0, mat_idx=12)

    add_bevel_box(bm, (0.0, 2.91, 0.42), (1.94, 0.22, 0.24), bevel=0.04, mat_idx=4)
    add_bevel_box(bm, (0.0, 2.96, 0.542), (1.20, 0.10, 0.014), bevel=0.004, mat_idx=6)  # Alu-Trittstufe hinten
    add_bevel_box(bm, (0.0, 0.0, 0.31), (1.30, 5.20, 0.10), bevel=0.02, mat_idx=12)

    # --- C) Moderner Kuehlergrill (tiefschwarz + Chrom + dezente blaue Oberleiste) & LED-Scheinwerfer ---
    add_bevel_box(bm, (0.0, -2.92, 0.80), (1.16, 0.15, 0.29), bevel=0.025, mat_idx=5)
    for gz in (0.70, 0.80, 0.90):
        add_bevel_box(bm, (0.0, -2.990, gz), (1.06, 0.026, 0.022), bevel=0.005, mat_idx=6 if gz == 0.80 else 4)
    # Schlanke buendige SCHAEFER-Blau Zierleiste direkt auf der Grill-Oberkante (kein Ueberhang!)
    add_bevel_box(bm, (0.0, -2.945, 0.942), (1.14, 0.09, 0.028), bevel=0.006, mat_idx=1)
    add_cylinder(bm, (0.0, -2.998, 0.80), 0.076, 0.022, segments=20, axis="Y", bevel=0.004, mat_idx=6)
    add_cylinder(bm, (0.0, -3.005, 0.80), 0.066, 0.012, segments=20, axis="Y", bevel=0.002, mat_idx=0)

    for sx in (-1.0, 1.0):
        # Leicht nach aussen zurueckgeschwungene Scheinwerfer-Cluster mit LED-DRL & Projektor
        add_bevel_box(bm, (sx * 0.72, -2.84, 0.82), (0.38, 0.23, 0.18), bevel=0.024, mat_idx=5)
        add_cylinder(bm, (sx * 0.70, -2.945, 0.81), 0.042, 0.022, segments=14, axis="Y", bevel=0.003, mat_idx=6)
        add_bevel_box(bm, (sx * 0.72, -2.952, 0.885), (0.34, 0.018, 0.024), bevel=0.004, mat_idx=8)
        add_bevel_box(bm, (sx * 0.88, -2.945, 0.82), (0.024, 0.022, 0.12), bevel=0.004, mat_idx=10)
        add_bevel_box(bm, (sx * 0.72, -2.962, 0.82), (0.36, 0.006, 0.16), bevel=0.002, mat_idx=7)
        add_bevel_box(bm, (sx * 0.74, -2.97, 0.44), (0.16, 0.04, 0.07), bevel=0.008, mat_idx=5)
        add_bevel_box(bm, (sx * 0.74, -2.992, 0.44), (0.11, 0.012, 0.045), bevel=0.004, mat_idx=8)

    # --- D) Mathematisch exakt buendige Windschutzscheibe (Gitter folgt exakt van_top_surface_xyz!) ---
    def van_windshield_grid(x_frac, t0, t1, normal_off, mat_idx):
        # Normale der Windschutzscheiben-Schraege (dz=0.78 ueber dy=0.70 -> Normale (0, -0.744, +0.668))
        nrm = Vector((0.0, -0.744, 0.668))
        # Wichtige X-Stuetzstellen inkl. exakt 0.0 und +/-0.72*x_top (wo van_section abknickt!)
        u_vals = [-1.0, -0.72, -0.36, 0.0, 0.36, 0.72, 1.0]
        v_vals = [t0 + (t1 - t0) * (k / 5.0) for k in range(6)]
        grid = []
        for tv in v_vals:
            y = -2.12 + (-1.42 - (-2.12)) * tv
            _, _, x_top, _, _, _, _ = van_interp_station(y)
            row = []
            for u in u_vals:
                px = u * (x_top * x_frac)
                p = van_top_surface_xyz(y, px) + nrm * normal_off
                row.append(bm.verts.new(p))
            grid.append(row)
        for iv in range(len(v_vals) - 1):
            for iu in range(len(u_vals) - 1):
                f = bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
                f.material_index = mat_idx

    van_windshield_grid(x_frac=0.88, t0=0.04, t1=0.95, normal_off=0.014, mat_idx=5)
    van_windshield_grid(x_frac=0.81, t0=0.09, t1=0.90, normal_off=0.022, mat_idx=3)
    # Scheibenwischer buendig auf dem unteren Scheibenrand
    for wx in (-0.28, 0.26):
        pw = van_top_surface_xyz(-2.06, wx) + Vector((0.0, -0.028, 0.025))
        add_bevel_box(bm, tuple(pw), (0.48, 0.022, 0.020), bevel=0.004, mat_idx=4)

    # --- E) Mathematisch exakt buendige Seitenfenster (subdividiertes Flaechengitter auf van_side_x!) ---
    for sx in (-1.0, 1.0):
        def van_side_win_grid(y_vals, z_bot_fn, z_top_fn, x_off, mat_idx):
            # Jeder (y, z)-Knoten liegt exakt auf der gekruemmten Seitenhaut + x_off -> 0% Durchstechen!
            nz = 5
            grid = []
            for py in y_vals:
                zb, zt = z_bot_fn(py), z_top_fn(py)
                col_v = []
                for kz in range(nz + 1):
                    pz = zb + (zt - zb) * (kz / nz)
                    px = sx * (van_side_x(py, pz) + x_off)
                    col_v.append(bm.verts.new((px, py, pz)))
                grid.append(col_v)
            for iy in range(len(y_vals) - 1):
                for iz in range(nz):
                    q = (grid[iy][iz], grid[iy + 1][iz], grid[iy + 1][iz + 1], grid[iy][iz + 1])
                    if sx < 0:
                        q = tuple(reversed(q))
                    f = bm.faces.new(q)
                    f.material_index = mat_idx

        # Spalten inkl. exakter Knickstelle y = -1.42!
        ys_out = [-1.96, -1.70, -1.42, -1.16, -0.92]
        ys_in = [-1.90, -1.66, -1.42, -1.18, -0.96]

        def z_top_win_out(y):
            # Folgt exakt der A-Saeule von (-1.96, 1.36) hoch bis (-1.42, 1.94), dann flach bis (-0.92, 1.98)
            if y <= -1.42:
                t = (y - (-1.96)) / (-1.42 - (-1.96))
                return 1.36 + (1.94 - 1.36) * t
            t = (y - (-1.42)) / (-0.92 - (-1.42))
            return 1.94 + (1.98 - 1.94) * t

        def z_bot_win_out(y):
            t = (y - (-1.96)) / (-0.92 - (-1.96))
            return 1.24 + 0.04 * t

        van_side_win_grid(ys_out, z_bot_win_out, z_top_win_out, x_off=0.012, mat_idx=5)
        van_side_win_grid(
            ys_in,
            lambda y: z_bot_win_out(y) + 0.045,
            lambda y: z_top_win_out(y) - 0.045,
            x_off=0.020,
            mat_idx=3,
        )

        # Aussenspiegel (schwarz + Blinker)
        add_bevel_box(bm, (sx * 1.05, -1.94, 1.34), (0.14, 0.055, 0.055), bevel=0.012, mat_idx=4)
        add_bevel_box(bm, (sx * 1.14, -1.94, 1.44), (0.085, 0.095, 0.22), bevel=0.022, mat_idx=4)
        add_bevel_box(bm, (sx * 1.17, -1.98, 1.44), (0.02, 0.03, 0.075), bevel=0.004, mat_idx=10)

        # Tuergriffe & Tuerfuge
        add_bevel_box(bm, (sx * (van_side_x(-1.04, 1.12) + 0.015), -1.04, 1.12), (0.032, 0.14, 0.045), bevel=0.008, mat_idx=4)
        add_bevel_box(bm, (sx * (van_side_x(-0.88, 1.24) + 0.004), -0.88, 1.24), (0.008, 0.008, 1.42), bevel=0.0, mat_idx=4)

        # Dynamische SCHAEFER-Blau Seitenlinie auf BEIDEN Seiten (exakt der Seitenwand folgend!)
        def add_van_wave(z_b_fn, z_t_fn, mat_i, off=0.008):
            steps = 28
            y0, y1 = -2.40, 2.72
            bv, tv = [], []
            for k in range(steps + 1):
                t = k / steps
                y = y0 + (y1 - y0) * t
                zb, zt = z_b_fn(t), z_t_fn(t)
                xb = sx * (van_side_x(y, zb) + off)
                xt = sx * (van_side_x(y, zt) + off)
                bv.append(bm.verts.new((xb, y, zb)))
                tv.append(bm.verts.new((xt, y, zt)))
            for k in range(steps):
                if sx > 0:
                    f = bm.faces.new((bv[k], bv[k + 1], tv[k + 1], tv[k]))
                else:
                    f = bm.faces.new((bv[k + 1], bv[k], tv[k], tv[k + 1]))
                f.material_index = mat_i

        def vl_b(t):
            return 0.74 + 0.24 * (max(0.0, (t - 0.56) / 0.44) ** 1.8)
        def vl_t(t):
            return 0.90 + 0.36 * (max(0.0, (t - 0.54) / 0.46) ** 1.8)
        add_van_wave(vl_b, vl_t, mat_i=1, off=0.007)
        add_van_wave(lambda t: vl_t(t) + 0.032, lambda t: vl_t(t) + 0.072, mat_i=2, off=0.007)

    # Schiebetuerschiene auf der Beifahrerseite (-X)
    add_bevel_box(bm, (-1.012, 1.55, 1.18), (0.022, 1.48, 0.042), bevel=0.006, mat_idx=4)
    add_bevel_box(bm, (-1.018, 0.18, 1.12), (0.032, 0.14, 0.045), bevel=0.008, mat_idx=4)

    # --- F) Dach-Akzentstreifen exakt flaechenbuendig auf der gewoelbten Hochdach-Krone ---
    def add_roof_strip_grid(x0, x1, y0, y1, z_off=0.006, mat_i=1):
        xs = [x0, 0.5 * (x0 + x1), x1]
        if x0 < 0.0 < x1:
            xs = [x0, 0.5 * x0, 0.0, 0.5 * x1, x1]
        ys = [y0 + (y1 - y0) * (k / 8.0) for k in range(9)]
        grid = []
        for py in ys:
            row = [bm.verts.new(van_top_surface_xyz(py, px) + Vector((0.0, 0.0, z_off))) for px in xs]
            grid.append(row)
        for iy in range(len(ys) - 1):
            for ix in range(len(xs) - 1):
                f = bm.faces.new((grid[iy][ix + 1], grid[iy][ix], grid[iy + 1][ix], grid[iy + 1][ix + 1]))
                f.material_index = mat_i

    add_roof_strip_grid(-0.62, -0.50, -0.18, 2.48, z_off=0.007, mat_i=1)
    add_roof_strip_grid(0.50, 0.62, -0.18, 2.48, z_off=0.007, mat_i=1)
    add_roof_strip_grid(-0.62, 0.62, -0.18, 0.02, z_off=0.007, mat_i=1)
    add_roof_strip_grid(-0.62, 0.62, 2.28, 2.48, z_off=0.007, mat_i=1)

    # --- G) Heck: Fluegeltueren, hohe vertikale LED-Rueckleuchten, 3. Bremslicht, Kennzeichen ---
    add_bevel_box(bm, (0.0, 2.985, 1.48), (0.022, 0.012, 1.82), bevel=0.002, mat_idx=4)
    add_bevel_box(bm, (0.0, 2.982, 0.94), (1.68, 0.010, 0.18), bevel=0.002, mat_idx=1)
    for sx in (-0.80, 0.80):
        add_bevel_box(bm, (sx, 2.93, 1.08), (0.16, 0.10, 0.68), bevel=0.018, mat_idx=5)
        add_bevel_box(bm, (sx, 2.982, 1.12), (0.12, 0.016, 0.44), bevel=0.006, mat_idx=9)
        add_bevel_box(bm, (sx, 2.982, 0.84), (0.12, 0.016, 0.12), bevel=0.006, mat_idx=10)
    add_bevel_box(bm, (0.0, 2.95, 2.46), (0.36, 0.05, 0.065), bevel=0.010, mat_idx=9)
    add_bevel_box(bm, (0.0, 2.99, 0.72), (0.50, 0.022, 0.11), bevel=0.004, mat_idx=13)
    add_bevel_box(bm, (0.22, 2.996, 0.72), (0.052, 0.018, 0.105), bevel=0.002, mat_idx=14)

    van_mats = [
        mats["lack_weiss"],         # 0
        mats["lack_blau"],          # 1
        mats["lack_blau_dunkel"],   # 2
        mats["glas_dunkel"],        # 3
        mats["kunststoff_schwarz"], # 4
        mats["kunststoff_glanz"],   # 5
        mats["chrom"],              # 6
        mats["glas_klar"],          # 7
        mats["led_drl"],            # 8
        mats["led_rot"],            # 9
        mats["led_gelb"],           # 10
        mats["innenraum_dunkel"],   # 11
        mats["chassis_dunkel"],     # 12
        mats["kennzeichen_weiss"],  # 13
        mats["kennzeichen_eu"],     # 14
    ]
    return mesh_from_bm(name, bm, materials=van_mats, smooth_angle=35.0)


def build_transporter_collection(col, wheel_lib, mats):
    root = make_empty("fahrzeug_tr", col, location=(0.0, 0.0, 0.0), display_size=0.6)
    body_mesh = build_transporter_body_mesh("mesh_karosserie_tr", mats)
    make_mesh_object("karosserie_tr", body_mesh, col, location=(0.0, 0.0, 0.0), parent=root)

    # Seitenrichtiges IT-Systems-Logo auf BEIDEN Laderaum-Seitenwaenden (exakt buendig auf van_side_x!)
    logo_w = 2.85
    logo_h = logo_w * (195.0 / 983.0)

    def make_sloped_van_logo(name, side, y_center, z_center, w, h):
        yf = y_center - w * 0.5
        yr = y_center + w * 0.5
        zb = z_center - h * 0.5
        zt = z_center + h * 0.5
        off = 0.012
        xb = van_side_x(y_center, zb) + off
        xt = van_side_x(y_center, zt) + off
        if side == "left":
            corners_uv = [
                ((xb, yf, zb), (0.0, 0.0)),
                ((xb, yr, zb), (1.0, 0.0)),
                ((xt, yr, zt), (1.0, 1.0)),
                ((xt, yf, zt), (0.0, 1.0)),
            ]
        else:
            corners_uv = [
                ((-xb, yr, zb), (0.0, 0.0)),
                ((-xb, yf, zb), (1.0, 0.0)),
                ((-xt, yf, zt), (1.0, 1.0)),
                ((-xt, yr, zt), (0.0, 1.0)),
            ]
        mesh = create_decal_mesh(name + "_mesh", corners_uv, mats["logo_it"])
        return make_mesh_object(name, mesh, col, location=(0.0, 0.0, 0.0), parent=root, shadow=False)

    make_sloped_van_logo("logo_seite_l_tr", "left", y_center=0.92, z_center=1.70, w=logo_w, h=logo_h)
    make_sloped_van_logo("logo_seite_r_tr", "right", y_center=0.92, z_center=1.70, w=logo_w, h=logo_h)

    make_front_logo_decal(
        "logo_front_tr", y_wall=-3.012, x_center=0.0, z_center=0.80,
        width=0.11, height=0.11, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.005,
    )
    make_rear_logo_decal(
        "logo_heck_tr", y_wall=2.99, x_center=0.0, z_center=1.82,
        width=0.72, height=0.72, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.012,
    )
    make_roof_logo_decal(
        "logo_dach_tr", z_roof=2.648, x_center=0.0, y_center=1.05,
        size_x=1.08, size_y=1.08, mat=mats["logo_zeichen"], col=col, parent=root, offset=0.010,
    )

    make_mesh_object("rad_1_l_tr", wheel_lib["van_l"], col, location=(0.89, -1.96, 0.365), parent=root)
    make_mesh_object("rad_1_r_tr", wheel_lib["van_r"], col, location=(-0.89, -1.96, 0.365), parent=root)
    make_mesh_object("rad_2_l_tr", wheel_lib["van_l"], col, location=(0.89, 1.70, 0.365), parent=root)
    make_mesh_object("rad_2_r_tr", wheel_lib["van_r"], col, location=(-0.89, 1.70, 0.365), parent=root)
    return root


# =============================================================================
# 8. Cycles-Vorschaurenderer (_hilfe Sammlung) + Weltbereinigung
# =============================================================================

def configure_cycles_metal():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = RENDER_SAMPLES
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8

    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.refresh_devices()
        has_gpu = False
        for d in prefs.devices:
            if d.type == "METAL":
                d.use = True
                has_gpu = True
            else:
                d.use = False
        scene.cycles.device = "GPU" if has_gpu else "CPU"
    except Exception:
        scene.cycles.device = "CPU"

    scene.render.resolution_x = RENDER_W
    scene.render.resolution_y = RENDER_H
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    # Korrekte physikalische Belichtung fuer Blender-4.5-Nishita-Sonnenhimmel!
    scene.view_settings.exposure = -2.2


def setup_preview_helpers():
    hilfe = ensure_collection("_hilfe")

    # Realistischer mittelgrauer Asphalt-Hof, damit weisse Fahrzeuge & SCHAEFER-Blau klar wirken!
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=240.0)
    m_ground = bpy.data.materials.new("_hilfe_asphalt")
    m_ground.use_nodes = True
    nt = m_ground.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.072, 0.076, 0.084, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.86
    tc = nt.nodes.new("ShaderNodeTexCoord")
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 45.0
    ns.inputs["Detail"].default_value = 7.0
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.06
    nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    nt.links.new(ns.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])

    g_mesh = mesh_from_bm("_hilfe_boden_mesh", bm, [m_ground], smooth_angle=None, recalc_normals=False)
    make_mesh_object("_hilfe_boden", g_mesh, hilfe, location=(0.0, 0.0, -0.002))

    cam_data = bpy.data.cameras.new("_hilfe_kamera_data")
    cam_data.clip_start = 0.2
    cam_data.clip_end = 1000.0
    cam_obj = bpy.data.objects.new("_hilfe_kamera", cam_data)
    link_to_collection(cam_obj, hilfe)
    bpy.context.scene.camera = cam_obj

    world = bpy.data.worlds.new("_hilfe_nishita_world")
    world.use_nodes = True
    wnt = world.node_tree
    wnt.nodes.clear()
    out = wnt.nodes.new("ShaderNodeOutputWorld")
    bg = wnt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.28
    sky = wnt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_elevation = math.radians(36.0)
    sky.sun_rotation = math.radians(135.0)
    sky.air_density = 1.2
    sky.dust_density = 1.0
    wnt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    wnt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    bpy.context.scene.world = world

    return hilfe, cam_obj, sky


def aim_camera(cam_obj, loc, target, lens=42.0):
    cam_obj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam_obj.data.lens = lens


def set_only_collection_visible(target_name):
    for name in COLLECTION_NAMES:
        col = bpy.data.collections[name]
        hide = (name != target_name)
        col.hide_render = hide
        col.hide_viewport = hide


def render_all_previews(hilfe, cam_obj, sky):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    scene = bpy.context.scene

    configs = {
        "lkw_sattelzug_it": [
            ("schraeg_vorn",   (13.5, -15.5, 4.2), (0.0, -0.4, 1.85), 40.0, 145.0),
            ("seite",          (-25.5, 0.0, 2.4),  (0.0, 0.0, 2.00),  44.0, -45.0),
            ("schraeg_hinten", (-12.8, 15.2, 4.4), (0.0, 1.2, 1.90),  40.0, -35.0),
            ("luftbild_150m",  (75.0, -90.0, 95.0), (0.0, 0.0, 1.80), 85.0, 135.0),
        ],
        "lkw_sattelzug_be": [
            ("schraeg_vorn",   (13.5, -15.5, 4.2), (0.0, -0.4, 1.85), 40.0, 145.0),
            ("seite",          (-25.5, 0.0, 2.4),  (0.0, 0.0, 2.00),  44.0, -45.0),
            ("schraeg_hinten", (-12.8, 15.2, 4.4), (0.0, 1.2, 1.90),  40.0, -35.0),
            ("luftbild_150m",  (75.0, -90.0, 95.0), (0.0, 0.0, 1.80), 85.0, 135.0),
        ],
        "lkw_sattelzug_werke": [
            ("schraeg_vorn",   (13.5, -15.0, 5.0), (0.0, 0.2, 1.65),  40.0, 145.0),
            ("seite",          (-25.5, 0.0, 2.6),  (0.0, 0.0, 1.75),  44.0, -45.0),
            ("schraeg_hinten", (11.2, 13.8, 5.2),  (0.0, 1.4, 1.65),  42.0, 135.0),
            ("luftbild_150m",  (75.0, -90.0, 95.0), (0.0, 0.0, 1.50), 85.0, 135.0),
        ],
        "lkw_keg": [
            ("schraeg_vorn",   (10.0, -10.8, 3.5), (0.0, 0.2, 1.75),  40.0, 145.0),
            ("seite",          (-16.8, 0.0, 2.2),  (0.0, 0.0, 1.85),  44.0, -45.0),
            ("schraeg_hinten", (9.5, 10.5, 3.6),   (0.0, 0.5, 1.80),  42.0, 135.0),
            ("luftbild_150m",  (75.0, -90.0, 95.0), (0.0, 0.0, 1.70), 105.0, 135.0),
        ],
        "transporter": [
            ("schraeg_vorn",   (6.5, -7.2, 2.3),   (0.0, 0.0, 1.25),  42.0, 145.0),
            ("seite",          (-10.8, 0.0, 1.5),  (0.0, 0.0, 1.30),  46.0, -45.0),
            ("schraeg_hinten", (-6.2, 7.0, 2.3),   (0.0, 0.2, 1.25),  42.0, -35.0),
            ("luftbild_150m",  (75.0, -90.0, 95.0), (0.0, 0.0, 1.20), 135.0, 135.0),
        ],
    }

    for col_name, shots in configs.items():
        set_only_collection_visible(col_name)
        for shot_name, loc, tgt, lens, sun_rot in shots:
            sky.sun_rotation = math.radians(sun_rot)
            aim_camera(cam_obj, loc, tgt, lens=lens)
            out_path = os.path.join(PREVIEW_DIR, f"{col_name}_{shot_name}.png")
            scene.render.filepath = out_path
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"[RENDER] {os.path.basename(out_path)} ({time.time() - t0:.1f}s)")


def cleanup_world_for_save(hilfe):
    for name in COLLECTION_NAMES:
        col = bpy.data.collections[name]
        col.hide_render = False
        col.hide_viewport = False
    hilfe.hide_render = True
    hilfe.hide_viewport = True

    scene = bpy.context.scene
    old_world = scene.world
    scene.world = None
    if old_world and old_world.users == 0:
        bpy.data.worlds.remove(old_world)
    scene.camera = None


def main():
    t_start = time.time()
    clear_scene()

    mats = build_materials()
    wheel_lib = build_shared_wheel_library(mats)

    tractor_meshes = {
        "cab_high": build_cab_body_mesh("mesh_kabine_sattel_hoch", mats, with_high_spoiler=True),
        "cab_low": build_cab_body_mesh("mesh_kabine_sattel_flach", mats, with_high_spoiler=False),
        "chassis": build_tractor_chassis_mesh("mesh_fahrgestell_sattel", mats),
    }
    box_trailer_mesh = build_box_trailer_mesh("mesh_kofferauflieger_13m6", mats)

    coil_ys = (-0.30, 1.80, 3.90)
    coil_mesh = build_steel_coil_mesh("mesh_stahlcoil_emw", mats)
    coil_trailer_mesh = build_coil_trailer_mesh("mesh_coilauflieger_13m6", mats, coil_ys)

    # 1. lkw_sattelzug_it
    col_it = ensure_collection("lkw_sattelzug_it")
    instantiate_tractor("it", col_it, tractor_meshes, wheel_lib, mats, high_spoiler=True)
    instantiate_box_trailer("it", col_it, box_trailer_mesh, wheel_lib, mats["logo_it"], mats)

    # 2. lkw_sattelzug_be
    col_be = ensure_collection("lkw_sattelzug_be")
    instantiate_tractor("be", col_be, tractor_meshes, wheel_lib, mats, high_spoiler=True)
    instantiate_box_trailer("be", col_be, box_trailer_mesh, wheel_lib, mats["logo_be"], mats)

    # 3. lkw_sattelzug_werke
    col_we = ensure_collection("lkw_sattelzug_werke")
    instantiate_tractor("werke", col_we, tractor_meshes, wheel_lib, mats, high_spoiler=False)
    instantiate_coil_trailer("werke", col_we, coil_trailer_mesh, coil_mesh, wheel_lib, mats, coil_ys)

    # 4. lkw_keg
    col_keg = ensure_collection("lkw_keg")
    build_lkw_keg_collection(col_keg, wheel_lib, mats)

    # 5. transporter
    col_tr = ensure_collection("transporter")
    build_transporter_collection(col_tr, wheel_lib, mats)

    bpy.ops.file.pack_all()

    hilfe, cam_obj, sky = setup_preview_helpers()
    if not SKIP_RENDER:
        configure_cycles_metal()
        render_all_previews(hilfe, cam_obj, sky)

    cleanup_world_for_save(hilfe)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"[FERTIG] Gespeichert: {BLEND_OUT} in {time.time() - t_start:.1f}s")


if __name__ == "__main__":
    main()
