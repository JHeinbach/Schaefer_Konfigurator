# ==============================================================================
# SCHAEFER Produktwelt – 3D-Bausteine Bezirk "SCHAEFER WERKE" (Blender 4.5 LTS)
# ------------------------------------------------------------------------------
# Inhalt:
#   1. Konfiguration, Pfade, Farb- und Geometriehilfen (bmesh, Instanzen, Text)
#   2. Physikalische Materialien (Principled BSDF, prozedurales Rv-Lochblech,
#      Verzinkung, Trapezblech, Architekturglas, gepacktes SCHAEFER-Zeichen)
#   3. Sammlung `coil` (Einzel-Stahlcoil Ø 1,6 m x 1,3 m mit Umreifungsbaendern)
#   4. Sammlung `blechpaket` (Blechstapel 2,5 x 1,25 x 0,3 m auf Kanthoelzern)
#   5. Sammlung `werk_halle` (Produktionshalle 90 x 45 m, Sheddach abnehmbar,
#      Laderampen, Fertigungsstrasse mit Laser, Abkantpressen, Kran, Staplern)
#   6. Sammlung `stahl_service` (EMW Stahl-Service-Center 70 x 35 m, Traufe 14 m,
#      abnehmbares Dach, Spalt- & Querteilanlage, 2 C-Haken-Krane, Coil-Lager,
#      ueberdachte Coil-Verladung)
#   7. Sammlung `verwaltung_lochblech` (4-geschossige Verwaltung 40 x 16 m mit
#      vorgehaengter Rundloch-Lochblechfassade, Schiebeladen, 3D-Dachschriftzug
#      "SCHAEFER WERKE", Photovoltaik & Technik)
#   8. Sammlung `werk_aussen` (Pfoertnerhaus mit Schranken, Lkw-Parkplaetze,
#      3 Fahnenmasten mit wehenden SCHAEFER-Fahnen, 10 m Stabgitterzaun-Segment)
#   9. Speichern (werk.blend mit gepackten Bildern) & Cycles-Vorschaurenderings
# ==============================================================================

import bpy
import bmesh
import math
import random
import sys
from pathlib import Path
from mathutils import Vector, Matrix, Euler

# ------------------------------------------------------------------------------
# 1. KONFIGURATION & HILFSFUNKTIONEN
# ------------------------------------------------------------------------------

SEED = 42
SCRIPT_DIR = Path(__file__).resolve().parent
REPO_LIVE_DIR = SCRIPT_DIR.parents[3]  # schaefer-konfigurator-live
LOGO_ZEICHEN_PATH = REPO_LIVE_DIR / "public" / "assets" / "img" / "schaefer-zeichen-180.png"
FONT_OPENSANS_PATH = REPO_LIVE_DIR / "server" / "fonts" / "OpenSans-SemiBold.ttf"
OUT_BLEND = SCRIPT_DIR / "werk.blend"
VORSCHAU_DIR = SCRIPT_DIR / "vorschau"

RENDER_SAMPLES = 56
RENDER_W = 1600
RENDER_H = 1000


def srgb_to_linear_channel(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_col(h: str, alpha: float = 1.0):
    h = h.lstrip("#")
    r = srgb_to_linear_channel(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear_channel(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear_channel(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if not bpy.data.worlds:
        w = bpy.data.worlds.new("World")
        bpy.context.scene.world = w
    else:
        bpy.context.scene.world = bpy.data.worlds[0]


def make_collection(name: str):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def make_empty(name: str, col, loc=(0.0, 0.0, 0.0), parent=None, abnehmbar=False):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'PLAIN_AXES'
    empty.empty_display_size = 1.5
    empty.location = loc
    link_obj(empty, col)
    if parent is not None:
        empty.parent = parent
    if abnehmbar:
        empty["abnehmbar"] = True
    return empty


def assign_box_uv_meters(bm, uv_layer=None):
    if uv_layer is None:
        uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            v = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (v.x, v.y)
            elif ax >= ay and ax >= az:
                loop[uv_layer].uv = (v.y, v.z)
            else:
                loop[uv_layer].uv = (v.x, v.z)


def finalize_bm(name: str, bm, mats=None):
    bm.normal_update()
    assign_box_uv_meters(bm)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if mats:
        if isinstance(mats, (list, tuple)):
            for m in mats:
                mesh.materials.append(m)
        else:
            mesh.materials.append(mats)
    mesh.update()
    return mesh


def make_mesh_obj(name: str, bm, col, mats=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    mesh = finalize_bm(name + "_mesh", bm, mats=mats)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    link_obj(obj, col)
    if parent is not None:
        obj.parent = parent
    return obj


def make_instance(name: str, mesh_data, col, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1),
                  parent=None, mat_overrides=None):
    obj = bpy.data.objects.new(name, mesh_data)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    link_obj(obj, col)
    if parent is not None:
        obj.parent = parent
    if mat_overrides:
        for idx, mat in mat_overrides.items():
            if idx < len(obj.material_slots):
                obj.material_slots[idx].link = 'OBJECT'
                obj.material_slots[idx].material = mat
    return obj


def add_box(bm, cx, cy, cz, sx, sy, sz, mat_idx=0, bevel=0.0, segs=1, rot_euler=None):
    """Fuegt einen optional gefasten Quader in bm ein."""
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    scale_m = Matrix.Diagonal((sx, sy, sz, 1.0))
    if rot_euler is not None:
        rot_m = Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    else:
        rot_m = Matrix.Identity(4)
    trans_m = Matrix.Translation((cx, cy, cz))
    bmesh.ops.transform(bm, matrix=trans_m @ rot_m @ scale_m, verts=verts)

    vert_set = set(verts)
    faces = [f for f in bm.faces if all(v in vert_set for v in f.verts)]
    edges = list({e for f in faces for e in f.edges})
    for f in faces:
        f.material_index = mat_idx
        f.smooth = False

    if bevel > 0.0:
        max_b = min(sx, sy, sz) * 0.35
        b_amt = min(bevel, max_b)
        if b_amt > 1e-4:
            bres = bmesh.ops.bevel(
                bm, geom=edges, offset=b_amt, offset_type='OFFSET',
                segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True
            )
            for f in bres.get("faces", []):
                f.material_index = mat_idx
                f.smooth = (segs >= 2)
    return verts


def add_prism_y(bm, pts_xz, y0, y1, mat_idx=0, bevel=0.0):
    """Extrudiert ein 2D-Polygon (x, z) entlang Y von y0 nach y1."""
    v_front = [bm.verts.new((x, y0, z)) for (x, z) in pts_xz]
    v_back = [bm.verts.new((x, y1, z)) for (x, z) in pts_xz]
    n = len(pts_xz)
    faces = [bm.faces.new(v_front), bm.faces.new(list(reversed(v_back)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new([v_front[i], v_back[i], v_back[j], v_front[j]]))
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    for f in faces:
        f.material_index = mat_idx
        f.smooth = False
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bres = bmesh.ops.bevel(
            bm, geom=edges, offset=bevel, offset_type='OFFSET',
            segments=1, profile=0.5, affect='EDGES', clamp_overlap=True
        )
        for f in bres.get("faces", []):
            f.material_index = mat_idx
            f.smooth = False


def add_prism_x(bm, pts_yz, x0, x1, mat_idx=0, bevel=0.0):
    """Extrudiert ein 2D-Polygon (y, z) entlang X von x0 nach x1."""
    v_left = [bm.verts.new((x0, y, z)) for (y, z) in pts_yz]
    v_right = [bm.verts.new((x1, y, z)) for (y, z) in pts_yz]
    n = len(pts_yz)
    faces = [bm.faces.new(list(reversed(v_left))), bm.faces.new(v_right)]
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new([v_left[i], v_left[j], v_right[j], v_right[i]]))
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    for f in faces:
        f.material_index = mat_idx
        f.smooth = False
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bres = bmesh.ops.bevel(
            bm, geom=edges, offset=bevel, offset_type='OFFSET',
            segments=1, profile=0.5, affect='EDGES', clamp_overlap=True
        )
        for f in bres.get("faces", []):
            f.material_index = mat_idx
            f.smooth = False


def add_cyl(bm, cx, cy, cz, r1, r2, length, segs=24, axis='Z', mat_idx=0, bevel=0.0, smooth=True):
    """Fuegt einen Zylinder/Kegelstumpf entlang X, Y oder Z hinzu."""
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r1, radius2=r2, depth=length
    )
    verts = ret["verts"]
    if axis == 'X':
        rot_m = Euler((0.0, math.pi / 2.0, 0.0), 'XYZ').to_matrix().to_4x4()
    elif axis == 'Y':
        rot_m = Euler((-math.pi / 2.0, 0.0, 0.0), 'XYZ').to_matrix().to_4x4()
    else:
        rot_m = Matrix.Identity(4)
    trans_m = Matrix.Translation((cx, cy, cz))
    bmesh.ops.transform(bm, matrix=trans_m @ rot_m, verts=verts)

    vset = set(verts)
    faces = [f for f in bm.faces if all(v in vset for v in f.verts)]
    cap_edges = []
    for f in faces:
        f.material_index = mat_idx
        if len(f.verts) > 4:
            f.smooth = False
            cap_edges.extend(f.edges)
        else:
            f.smooth = smooth

    if bevel > 0.0 and cap_edges:
        b_amt = min(bevel, min(r1, r2) * 0.25, length * 0.25)
        if b_amt > 1e-4:
            bres = bmesh.ops.bevel(
                bm, geom=list(set(cap_edges)), offset=b_amt, offset_type='OFFSET',
                segments=1, profile=0.5, affect='EDGES', clamp_overlap=True
            )
            for f in bres.get("faces", []):
                f.material_index = mat_idx
                f.smooth = smooth
    return verts


def add_hollow_cyl(bm, cx, cy, cz, r_out, r_in, length, segs=64, axis='X',
                   mat_outer=0, mat_side=0, bevel=0.015, side_grooves=True):
    """Erzeugt ein realistisches hohles Stahlcoil mit konzentrischen Wickelrillen an den Stirnseiten."""
    half = length * 0.5
    if side_grooves:
        n_layers = 7
        r_steps = [r_in + (r_out - r_in) * (k / n_layers) for k in range(n_layers + 1)]
    else:
        r_steps = [r_in, r_out]

    def ring_verts(r, z_pos):
        vs = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            vs.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z_pos)))
        return vs

    b = min(bevel, (r_out - r_in) * 0.12, length * 0.08)
    v_out_m0 = ring_verts(r_out - b, -half)
    v_out_m1 = ring_verts(r_out, -half + b)
    v_out_p1 = ring_verts(r_out, half - b)
    v_out_p0 = ring_verts(r_out - b, half)

    v_in_m0 = ring_verts(r_in + b, -half)
    v_in_m1 = ring_verts(r_in, -half + b)
    v_in_p1 = ring_verts(r_in, half - b)
    v_in_p0 = ring_verts(r_in + b, half)

    all_verts = []
    for rg in (v_out_m0, v_out_m1, v_out_p1, v_out_p0, v_in_m0, v_in_m1, v_in_p1, v_in_p0):
        all_verts.extend(rg)

    def bridge_rings(r1, r2, mat_i, smooth_f=True, flip=False):
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new([r1[i], r1[j], r2[j], r2[i]] if not flip else [r1[j], r1[i], r2[i], r2[j]])
            f.material_index = mat_i
            f.smooth = smooth_f

    bridge_rings(v_out_m0, v_out_m1, mat_outer, smooth_f=True)
    bridge_rings(v_out_m1, v_out_p1, mat_outer, smooth_f=True)
    bridge_rings(v_out_p1, v_out_p0, mat_outer, smooth_f=True)

    bridge_rings(v_in_m0, v_in_m1, mat_outer, smooth_f=True, flip=True)
    bridge_rings(v_in_m1, v_in_p1, mat_outer, smooth_f=True, flip=True)
    bridge_rings(v_in_p1, v_in_p0, mat_outer, smooth_f=True, flip=True)

    def build_end_cap(z_sign, inner_edge, outer_edge):
        prev_ring = inner_edge
        if len(r_steps) > 2:
            for idx in range(1, len(r_steps) - 1):
                r_mid = r_steps[idx]
                z_base = z_sign * half
                rg_a = ring_verts(r_mid - 0.004, z_base)
                rg_g = ring_verts(r_mid, z_base - z_sign * 0.004)
                rg_b = ring_verts(r_mid + 0.004, z_base)
                all_verts.extend(rg_a + rg_g + rg_b)
                bridge_rings(prev_ring, rg_a, mat_side, smooth_f=False, flip=(z_sign < 0))
                bridge_rings(rg_a, rg_g, mat_side, smooth_f=False, flip=(z_sign < 0))
                bridge_rings(rg_g, rg_b, mat_side, smooth_f=False, flip=(z_sign < 0))
                prev_ring = rg_b
        bridge_rings(prev_ring, outer_edge, mat_side, smooth_f=False, flip=(z_sign < 0))

    build_end_cap(-1.0, v_in_m0, v_out_m0)
    build_end_cap(+1.0, v_in_p0, v_out_p0)

    if axis == 'X':
        rot_m = Euler((0.0, math.pi / 2.0, 0.0), 'XYZ').to_matrix().to_4x4()
    elif axis == 'Y':
        rot_m = Euler((-math.pi / 2.0, 0.0, 0.0), 'XYZ').to_matrix().to_4x4()
    else:
        rot_m = Matrix.Identity(4)
    trans_m = Matrix.Translation((cx, cy, cz))
    bmesh.ops.transform(bm, matrix=trans_m @ rot_m, verts=all_verts)


def add_strapping_band_circum(bm, cx, cy, cz, r, band_w, band_t, pos_along_axis, segs=64, axis='X', mat_idx=2):
    """Umreifungsband aussen um ein Coil (buendig ohne Luecke)."""
    add_hollow_cyl(
        bm,
        cx + (pos_along_axis if axis == 'X' else 0.0),
        cy + (pos_along_axis if axis == 'Y' else 0.0),
        cz + (pos_along_axis if axis == 'Z' else 0.0),
        r_out=r + band_t,
        r_in=r - 0.002,
        length=band_w,
        segs=segs,
        axis=axis,
        mat_outer=mat_idx,
        mat_side=mat_idx,
        bevel=0.001,
        side_grooves=False,
    )


def add_strapping_band_radial(bm, cx, cy, cz, r_in, r_out, length, angle_rad, band_w=0.030, band_t=0.005,
                              axis='X', mat_idx=2, mat_guard=4):
    """Sauber anliegendes radiales Umreifungsband durch das Coilauge + Verschlusshuelse + Kantenschutz."""
    half = length * 0.5
    r_o = r_out + band_t * 0.5
    r_i = r_in - band_t * 0.5
    rad_h = (r_out - r_in) + band_t
    r_mid = 0.5 * (r_out + r_in)

    rot_a = Euler((angle_rad, 0.0, 0.0), 'XYZ').to_matrix().to_4x4() if axis == 'X' else Euler((0.0, angle_rad, 0.0), 'XYZ').to_matrix().to_4x4()
    trans_c = Matrix.Translation((cx, cy, cz))

    def band_piece(px, py, pz, sx, sy, sz, m_i):
        ret = bmesh.ops.create_cube(bm, size=1.0)
        vs = ret["verts"]
        m = trans_c @ rot_a @ Matrix.Translation((px, py, pz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.transform(bm, matrix=m, verts=vs)
        vset = set(vs)
        for f in bm.faces:
            if all(v in vset for v in f.verts):
                f.material_index = m_i
                f.smooth = False

    if axis == 'X':
        # Aussenband buendig auf dem Mantel (endet exakt an den Stirnseiten!)
        band_piece(0.0, 0.0, r_o, length + band_t * 1.4, band_w, band_t, mat_idx)
        # Innenband buendig im Coilauge
        band_piece(0.0, 0.0, r_i, length + band_t * 1.4, band_w, band_t, mat_idx)
        # Stirnseiten sauber zwischen r_in und r_out
        band_piece(-(half + band_t * 0.4), 0.0, r_mid, band_t, band_w, rad_h, mat_idx)
        band_piece(+(half + band_t * 0.4), 0.0, r_mid, band_t, band_w, rad_h, mat_idx)
        # Verschlusshuelse (Crimp) aussen
        band_piece(0.0, 0.0, r_o + 0.005, 0.075, band_w * 1.35, 0.011, mat_idx)
        # SCHAEFER-Blau Kantenschutz-Klammern an den Aussenkanten
        for sx in (-half, +half):
            band_piece(sx, 0.0, r_out - 0.005, 0.036, band_w * 1.5, 0.036, mat_guard)


def make_text_mesh_obj(name: str, text: str, size: float, extrude: float, col, mat,
                       loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), bevel=0.015,
                       align_x='CENTER', font=None, parent=None, space_char=1.05):
    """Erzeugt 3D-Schriftzug mit Open Sans und wandelt ihn direkt in ein sauberes Mesh um."""
    curve = bpy.data.curves.new(name=name + "_crv", type='FONT')
    curve.body = text
    curve.size = size
    curve.extrude = extrude * 0.5
    curve.bevel_depth = bevel
    curve.bevel_resolution = 2
    curve.resolution_u = 6
    curve.align_x = align_x
    curve.align_y = 'BOTTOM'
    curve.space_character = space_char
    if font is not None:
        curve.font = font

    tmp_obj = bpy.data.objects.new(name + "_tmp", curve)
    bpy.context.scene.collection.objects.link(tmp_obj)
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = tmp_obj.evaluated_get(deps)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    mesh.name = name + "_mesh"
    mesh.materials.clear()
    mesh.materials.append(mat)

    bpy.data.objects.remove(tmp_obj, do_unlink=True)
    bpy.data.curves.remove(curve, do_unlink=True)

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    link_obj(obj, col)
    if parent is not None:
        obj.parent = parent
    return obj


# ------------------------------------------------------------------------------
# 2. PHYSIKALISCHE MATERIALIEN
# ------------------------------------------------------------------------------

def build_materials():
    mats = {}

    def new_mat(name):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes["Principled BSDF"]
        out = nt.nodes["Material Output"]
        return m, nt, bsdf, out

    def add_noise_roughness(nt, bsdf, base_r, delta, scale=8.0, bump_strength=0.0):
        tc = nt.nodes.new("ShaderNodeTexCoord")
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 6.0
        n.inputs["Roughness"].default_value = 0.6
        nt.links.new(tc.outputs["Object"], n.inputs["Vector"])

        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 0.25
        mr.inputs["From Max"].default_value = 0.75
        mr.inputs["To Min"].default_value = max(0.02, base_r - delta)
        mr.inputs["To Max"].default_value = min(0.98, base_r + delta)
        nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

        if bump_strength > 0.0:
            b = nt.nodes.new("ShaderNodeBump")
            b.inputs["Strength"].default_value = bump_strength
            b.inputs["Distance"].default_value = 0.01
            nt.links.new(n.outputs["Fac"], b.inputs["Height"])
            nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
        return tc, n

    # 2.1 SCHAEFER-Blau #009FE3 (sattes Markenblau fuer Sockel, Fries, Maschinen)
    m, nt, bsdf, _ = new_mat("mat_schaefer_blau")
    bsdf.inputs["Base Color"].default_value = hex_col("#009FE3")
    bsdf.inputs["Metallic"].default_value = 0.14
    bsdf.inputs["Coat Weight"].default_value = 0.30
    bsdf.inputs["Coat Roughness"].default_value = 0.14
    add_noise_roughness(nt, bsdf, 0.32, 0.04, scale=4.0, bump_strength=0.015)
    mats["blau"] = m

    # 2.2 SCHAEFER-Blau fuer 3D-Schriftzuege (glaenzendes Acryl / Lack)
    m, nt, bsdf, _ = new_mat("mat_schaefer_blau_schild")
    bsdf.inputs["Base Color"].default_value = hex_col("#009FE3")
    bsdf.inputs["Metallic"].default_value = 0.06
    bsdf.inputs["Roughness"].default_value = 0.18
    bsdf.inputs["Coat Weight"].default_value = 0.75
    bsdf.inputs["Coat Roughness"].default_value = 0.06
    mats["blau_schild"] = m

    # 2.3 Architekturweiss fuer 3D-Schrift & Schild-Akzente
    m, nt, bsdf, _ = new_mat("mat_weiss_arch")
    bsdf.inputs["Base Color"].default_value = hex_col("#E8EDF2")
    bsdf.inputs["Metallic"].default_value = 0.04
    bsdf.inputs["Roughness"].default_value = 0.24
    bsdf.inputs["Coat Weight"].default_value = 0.35
    mats["weiss_arch"] = m

    # 2.4 Hellgraues Sandwich-/Trapezblech mit horizontaler Fuge (werk_halle)
    m, nt, bsdf, _ = new_mat("mat_fassade_sandwich")
    bsdf.inputs["Metallic"].default_value = 0.35
    bsdf.inputs["Coat Weight"].default_value = 0.12
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])

    # Deutliche horizontale Panelfuge alle 1.0 m (Wave/Modulo in Z)
    mod = nt.nodes.new("ShaderNodeMath")
    mod.operation = 'FLOORED_MODULO'
    mod.inputs[1].default_value = 1.0
    nt.links.new(sep.outputs["Z"], mod.inputs[0])

    gt = nt.nodes.new("ShaderNodeMapRange")
    gt.clamp = True
    gt.inputs["From Min"].default_value = 0.016
    gt.inputs["From Max"].default_value = 0.055
    gt.inputs["To Min"].default_value = 0.0
    gt.inputs["To Max"].default_value = 1.0
    nt.links.new(mod.outputs["Value"], gt.inputs["Value"])

    # Feine Mikro-Linierung
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'Z'
    wave.wave_profile = 'SIN'
    wave.inputs["Scale"].default_value = 3.0
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.18
    noise.inputs["Detail"].default_value = 4.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = 'RGBA'
    mix_col.inputs["A"].default_value = hex_col("#76808B")  # markante Fuge
    mix_col.inputs["B"].default_value = hex_col("#C9D1D9")  # hellgraues Sandwichblech RAL 9006/7035
    nt.links.new(gt.outputs["Result"], mix_col.inputs["Factor"])

    mix_var = nt.nodes.new("ShaderNodeMix")
    mix_var.data_type = 'RGBA'
    mix_var.inputs["Factor"].default_value = 0.10
    mix_var.inputs["B"].default_value = hex_col("#B6C0CA")
    nt.links.new(mix_col.outputs["Result"], mix_var.inputs["A"])
    nt.links.new(mix_var.outputs["Result"], bsdf.inputs["Base Color"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.30
    mr.inputs["To Max"].default_value = 0.42
    nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

    mul_w = nt.nodes.new("ShaderNodeMath")
    mul_w.operation = 'MULTIPLY'
    mul_w.inputs[1].default_value = 0.18
    nt.links.new(wave.outputs["Fac"], mul_w.inputs[0])

    add_h = nt.nodes.new("ShaderNodeMath")
    add_h.operation = 'ADD'
    nt.links.new(gt.outputs["Result"], add_h.inputs[0])
    nt.links.new(mul_w.outputs["Value"], add_h.inputs[1])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.45
    bump.inputs["Distance"].default_value = 0.03
    nt.links.new(add_h.outputs["Value"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["sandwich"] = m

    # 2.5 Metallisches Trapezblech EMW Stahl-Service-Center (vertikal gerippt)
    m, nt, bsdf, _ = new_mat("mat_fassade_trapez_emw")
    bsdf.inputs["Metallic"].default_value = 0.65
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    add_xy = nt.nodes.new("ShaderNodeMath")
    add_xy.operation = 'ADD'
    nt.links.new(sep.outputs["X"], add_xy.inputs[0])
    nt.links.new(sep.outputs["Y"], add_xy.inputs[1])

    mul_f = nt.nodes.new("ShaderNodeMath")
    mul_f.operation = 'MULTIPLY'
    mul_f.inputs[1].default_value = 2.0 * math.pi / 0.32
    nt.links.new(add_xy.outputs["Value"], mul_f.inputs[0])

    sin_n = nt.nodes.new("ShaderNodeMath")
    sin_n.operation = 'SINE'
    nt.links.new(mul_f.outputs["Value"], sin_n.inputs[0])

    trap = nt.nodes.new("ShaderNodeMapRange")
    trap.clamp = True
    trap.inputs["From Min"].default_value = -0.50
    trap.inputs["From Max"].default_value = 0.50
    trap.inputs["To Min"].default_value = 0.0
    trap.inputs["To Max"].default_value = 1.0
    nt.links.new(sin_n.outputs["Value"], trap.inputs["Value"])

    mix_c = nt.nodes.new("ShaderNodeMix")
    mix_c.data_type = 'RGBA'
    mix_c.inputs["A"].default_value = hex_col("#9EA8B2")
    mix_c.inputs["B"].default_value = hex_col("#C2CBD4")
    nt.links.new(trap.outputs["Result"], mix_c.inputs["Factor"])
    nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])

    bsdf.inputs["Roughness"].default_value = 0.30
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.65
    bump.inputs["Distance"].default_value = 0.04
    nt.links.new(trap.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["trapez_emw"] = m

    # 2.6 Dachdeckung Stehfalz / Trapezblech (mittleres Architektursilber, nicht ueberstrahlt)
    m, nt, bsdf, _ = new_mat("mat_dach_metall")
    bsdf.inputs["Base Color"].default_value = hex_col("#A9B2BC")
    bsdf.inputs["Metallic"].default_value = 0.52
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type = 'BANDS'
    w.bands_direction = 'Y'
    w.inputs["Scale"].default_value = 1.5
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    bsdf.inputs["Roughness"].default_value = 0.38
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.35
    b.inputs["Distance"].default_value = 0.025
    nt.links.new(w.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    mats["dach_metall"] = m

    # 2.7 Anthrazit RAL 7016
    m, nt, bsdf, _ = new_mat("mat_anthrazit_alu")
    bsdf.inputs["Base Color"].default_value = hex_col("#2B3139")
    bsdf.inputs["Metallic"].default_value = 0.58
    add_noise_roughness(nt, bsdf, 0.32, 0.05, scale=6.0, bump_strength=0.02)
    mats["anthrazit"] = m

    # 2.8 Dunkles Gummi / Torabdichtung / Reifen
    m, nt, bsdf, _ = new_mat("mat_gummi_dunkel")
    bsdf.inputs["Base Color"].default_value = hex_col("#1A1E22")
    bsdf.inputs["Metallic"].default_value = 0.02
    add_noise_roughness(nt, bsdf, 0.68, 0.08, scale=18.0, bump_strength=0.04)
    mats["gummi"] = m

    # 2.9 Stahlbau Grau (Stuetzen, Kranbahn, Binder)
    m, nt, bsdf, _ = new_mat("mat_stahl_grau")
    bsdf.inputs["Base Color"].default_value = hex_col("#49525D")
    bsdf.inputs["Metallic"].default_value = 0.72
    add_noise_roughness(nt, bsdf, 0.34, 0.06, scale=8.0, bump_strength=0.02)
    mats["stahl_grau"] = m

    # 2.10 Verzinkter Stahl (Leitplanken, Regale, Luftkanaele)
    m, nt, bsdf, _ = new_mat("mat_verzinkt_bau")
    bsdf.inputs["Base Color"].default_value = hex_col("#B6BFC8")
    bsdf.inputs["Metallic"].default_value = 0.90
    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 35.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.24
    mr.inputs["To Max"].default_value = 0.40
    nt.links.new(vor.outputs["Color"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    mats["verzinkt_bau"] = m

    # 2.11 Hallenboden Epoxid-Industriebeton mit Dehnungsfugen
    m, nt, bsdf, _ = new_mat("mat_hallenboden")
    bsdf.inputs["Metallic"].default_value = 0.0
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = 0.1667
    brick.inputs["Mortar Size"].default_value = 0.008
    brick.inputs["Mortar Smooth"].default_value = 0.2
    brick.inputs["Brick Width"].default_value = 1.0
    brick.inputs["Row Height"].default_value = 1.0
    brick.inputs["Color1"].default_value = hex_col("#7C838B")
    brick.inputs["Color2"].default_value = hex_col("#757C84")
    brick.inputs["Mortar"].default_value = hex_col("#4E545B")
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.35
    noise.inputs["Detail"].default_value = 7.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    mix_b = nt.nodes.new("ShaderNodeMix")
    mix_b.data_type = 'RGBA'
    mix_b.inputs["Factor"].default_value = 0.16
    mix_b.inputs["B"].default_value = hex_col("#646B73")
    nt.links.new(brick.outputs["Color"], mix_b.inputs["A"])
    nt.links.new(mix_b.outputs["Result"], bsdf.inputs["Base Color"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.32
    mr.inputs["To Max"].default_value = 0.46
    nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.015
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    mats["hallenboden"] = m

    # 2.12 Schwerlast-Hallenboden EMW
    m, nt, bsdf, _ = new_mat("mat_hallenboden_emw")
    bsdf.inputs["Metallic"].default_value = 0.0
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Scale"].default_value = 0.1667
    brick.inputs["Mortar Size"].default_value = 0.008
    brick.inputs["Brick Width"].default_value = 1.0
    brick.inputs["Row Height"].default_value = 1.0
    brick.inputs["Color1"].default_value = hex_col("#6B727A")
    brick.inputs["Color2"].default_value = hex_col("#646B73")
    brick.inputs["Mortar"].default_value = hex_col("#43484F")
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    add_noise_roughness(nt, bsdf, 0.42, 0.07, scale=0.45, bump_strength=0.04)
    mats["hallenboden_emw"] = m

    # 2.13 Architekturbeton Hell
    m, nt, bsdf, _ = new_mat("mat_beton_hell")
    bsdf.inputs["Base Color"].default_value = hex_col("#A6ACB2")
    add_noise_roughness(nt, bsdf, 0.70, 0.08, scale=2.5, bump_strength=0.06)
    mats["beton_hell"] = m

    # 2.14 Flachdach-Kies / EPDM
    m, nt, bsdf, _ = new_mat("mat_flachdach_kies")
    bsdf.inputs["Base Color"].default_value = hex_col("#767B80")
    add_noise_roughness(nt, bsdf, 0.88, 0.06, scale=18.0, bump_strength=0.25)
    mats["flachdach_kies"] = m

    # 2.15 Asphalt
    m, nt, bsdf, _ = new_mat("mat_asphalt")
    bsdf.inputs["Base Color"].default_value = hex_col("#2D3237")
    add_noise_roughness(nt, bsdf, 0.82, 0.08, scale=24.0, bump_strength=0.14)
    mats["asphalt"] = m

    # 2.16 Architektur-Glas (duenne Verglasung mit Himmelsreflex)
    m, nt, bsdf, out = new_mat("mat_glas_arch")
    nt.nodes.remove(bsdf)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.28
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = hex_col("#7EA3BF")
    gloss = nt.nodes.new("ShaderNodeBsdfGlossy")
    gloss.inputs["Color"].default_value = hex_col("#C8E0F4")
    gloss.inputs["Roughness"].default_value = 0.035
    mix_s = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lw.outputs["Fresnel"], mix_s.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix_s.inputs[1])
    nt.links.new(gloss.outputs["BSDF"], mix_s.inputs[2])
    nt.links.new(mix_s.outputs["Shader"], out.inputs["Surface"])
    mats["glas_arch"] = m

    # 2.17 Sheddach-Glas
    m, nt, bsdf, out = new_mat("mat_glas_shed")
    nt.nodes.remove(bsdf)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.38
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = hex_col("#8FBAD8")
    gloss = nt.nodes.new("ShaderNodeBsdfGlossy")
    gloss.inputs["Color"].default_value = hex_col("#BCE0F8")
    gloss.inputs["Roughness"].default_value = 0.04
    mix_s = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lw.outputs["Fresnel"], mix_s.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix_s.inputs[1])
    nt.links.new(gloss.outputs["BSDF"], mix_s.inputs[2])
    nt.links.new(mix_s.outputs["Shader"], out.inputs["Surface"])
    mats["glas_shed"] = m

    # 2.18 Dunkles Bruestungsglas (Verwaltung)
    m, nt, bsdf, _ = new_mat("mat_glas_spandrel")
    bsdf.inputs["Base Color"].default_value = hex_col("#18222C")
    bsdf.inputs["Metallic"].default_value = 0.25
    bsdf.inputs["Roughness"].default_value = 0.08
    bsdf.inputs["Coat Weight"].default_value = 0.85
    bsdf.inputs["Coat Roughness"].default_value = 0.03
    mats["glas_spandrel"] = m

    # 2.19 Laser-Schutzglas (tiefgruen)
    m, nt, bsdf, _ = new_mat("mat_glas_laser")
    bsdf.inputs["Base Color"].default_value = hex_col("#0A582C")
    bsdf.inputs["Roughness"].default_value = 0.08
    bsdf.inputs["Transmission Weight"].default_value = 0.45
    bsdf.inputs["Coat Weight"].default_value = 0.75
    mats["glas_laser"] = m

    # 2.20 Kran- & Sicherheitsgelb
    m, nt, bsdf, _ = new_mat("mat_kran_gelb")
    bsdf.inputs["Base Color"].default_value = hex_col("#E8A200")
    bsdf.inputs["Metallic"].default_value = 0.16
    bsdf.inputs["Coat Weight"].default_value = 0.28
    add_noise_roughness(nt, bsdf, 0.32, 0.04, scale=5.0)
    mats["kran_gelb"] = m

    # 2.21 Markierungen & Akzentfarben
    for k, hx, rgh in [
        ("mark_gelb", "#E6B400", 0.48),
        ("mark_weiss", "#E6EAEF", 0.52),
        ("mark_gruen", "#287448", 0.50),
        ("warn_rot", "#C8221B", 0.32),
        ("regal_orange", "#DD6014", 0.36),
    ]:
        m, nt, bsdf, _ = new_mat(f"mat_{k}")
        bsdf.inputs["Base Color"].default_value = hex_col(hx)
        bsdf.inputs["Roughness"].default_value = rgh
        bsdf.inputs["Metallic"].default_value = 0.10 if k in ("warn_rot", "regal_orange") else 0.0
        mats[k] = m

    # 2.22 Maschinenlack Hell & Dunkel & Mittelgrau
    m, nt, bsdf, _ = new_mat("mat_maschine_hell")
    bsdf.inputs["Base Color"].default_value = hex_col("#D8DFE6")
    bsdf.inputs["Metallic"].default_value = 0.12
    bsdf.inputs["Coat Weight"].default_value = 0.35
    add_noise_roughness(nt, bsdf, 0.28, 0.04, scale=6.0)
    mats["maschine_hell"] = m

    m, nt, bsdf, _ = new_mat("mat_maschine_dunkel")
    bsdf.inputs["Base Color"].default_value = hex_col("#272D34")
    bsdf.inputs["Metallic"].default_value = 0.45
    add_noise_roughness(nt, bsdf, 0.32, 0.05, scale=8.0)
    mats["maschine_dunkel"] = m

    # 2.23 HMI-Bildschirm & Statusleuchte Gruen
    m, nt, bsdf, _ = new_mat("mat_hmi_screen")
    bsdf.inputs["Base Color"].default_value = hex_col("#0E2638")
    bsdf.inputs["Roughness"].default_value = 0.12
    bsdf.inputs["Emission Color"].default_value = hex_col("#32B8FF")
    bsdf.inputs["Emission Strength"].default_value = 1.6
    mats["hmi"] = m

    # 2.24 Warmes Innenlicht-Deckenband (dezent fuer Verwaltungs-Fenster)
    m, nt, bsdf, _ = new_mat("mat_buero_licht")
    bsdf.inputs["Base Color"].default_value = hex_col("#FFF2DA")
    bsdf.inputs["Emission Color"].default_value = hex_col("#FFE2B0")
    bsdf.inputs["Emission Strength"].default_value = 1.2
    mats["buero_licht"] = m

    # 2.25 Stahlcoil: Gebuersteter Blankstahl / Kaltband
    m, nt, bsdf, _ = new_mat("mat_coil_blank")
    bsdf.inputs["Base Color"].default_value = hex_col("#C4CCD4")
    bsdf.inputs["Metallic"].default_value = 0.96
    bsdf.inputs["Anisotropic"].default_value = 0.65
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (18.0, 2.0, 2.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 12.0
    n.inputs["Detail"].default_value = 8.0
    nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.18
    mr.inputs["To Max"].default_value = 0.30
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.06
    b.inputs["Distance"].default_value = 0.004
    nt.links.new(n.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    mats["coil_blank"] = m

    # 2.26 Stahlcoil: Verzinkter Stahl mit Zinkblume (Voronoi)
    m, nt, bsdf, _ = new_mat("mat_coil_verzinkt")
    bsdf.inputs["Metallic"].default_value = 0.95
    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 38.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    mix_z = nt.nodes.new("ShaderNodeMix")
    mix_z.data_type = 'RGBA'
    mix_z.inputs["A"].default_value = hex_col("#9CA8B5")
    mix_z.inputs["B"].default_value = hex_col("#C8D1DA")
    nt.links.new(vor.outputs["Color"], mix_z.inputs["Factor"])
    nt.links.new(mix_z.outputs["Result"], bsdf.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.20
    mr.inputs["To Max"].default_value = 0.36
    nt.links.new(vor.outputs["Color"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    mats["coil_verzinkt"] = m

    # 2.27 Stahlcoil: Warmband / gebeizter Stahl dunkel
    m, nt, bsdf, _ = new_mat("mat_coil_dunkel")
    bsdf.inputs["Base Color"].default_value = hex_col("#6B747E")
    bsdf.inputs["Metallic"].default_value = 0.92
    add_noise_roughness(nt, bsdf, 0.34, 0.06, scale=16.0, bump_strength=0.05)
    mats["coil_dunkel"] = m

    # 2.28 Stahlcoil-Stirnseite (konzentrische Bandlagen)
    m, nt, bsdf, _ = new_mat("mat_coil_stirn")
    bsdf.inputs["Base Color"].default_value = hex_col("#A2ACB6")
    bsdf.inputs["Metallic"].default_value = 0.94
    bsdf.inputs["Roughness"].default_value = 0.28
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type = 'RINGS'
    w.rings_direction = 'X'
    w.inputs["Scale"].default_value = 30.0
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.50
    b.inputs["Distance"].default_value = 0.008
    nt.links.new(w.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    mats["coil_stirn"] = m

    # 2.29 Blechpaket-Seitenkante (feine horizontale Blechlagen)
    m, nt, bsdf, _ = new_mat("mat_blech_kante")
    bsdf.inputs["Metallic"].default_value = 0.92
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type = 'BANDS'
    w.bands_direction = 'Z'
    w.inputs["Scale"].default_value = 46.0
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    mix_k = nt.nodes.new("ShaderNodeMix")
    mix_k.data_type = 'RGBA'
    mix_k.inputs["A"].default_value = hex_col("#7B848E")
    mix_k.inputs["B"].default_value = hex_col("#C2CBD4")
    nt.links.new(w.outputs["Fac"], mix_k.inputs["Factor"])
    nt.links.new(mix_k.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.30
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.65
    b.inputs["Distance"].default_value = 0.006
    nt.links.new(w.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    mats["blech_kante"] = m

    # 2.30 Umreifungsband (bruenierter Federstahl)
    m, nt, bsdf, _ = new_mat("mat_umreifung")
    bsdf.inputs["Base Color"].default_value = hex_col("#1B2128")
    bsdf.inputs["Metallic"].default_value = 0.88
    bsdf.inputs["Roughness"].default_value = 0.26
    mats["umreifung"] = m

    # 2.31 Kantholz / Euro-Palette
    m, nt, bsdf, _ = new_mat("mat_holz")
    bsdf.inputs["Metallic"].default_value = 0.0
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.5, 10.0, 10.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 4.0
    n.inputs["Detail"].default_value = 8.0
    nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    mix_h = nt.nodes.new("ShaderNodeMix")
    mix_h.data_type = 'RGBA'
    mix_h.inputs["A"].default_value = hex_col("#8C6238")
    mix_h.inputs["B"].default_value = hex_col("#BA8E5B")
    nt.links.new(n.outputs["Fac"], mix_h.inputs["Factor"])
    nt.links.new(mix_h.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.74
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.16
    b.inputs["Distance"].default_value = 0.008
    nt.links.new(n.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    mats["holz"] = m

    # 2.32 Photovoltaik-Modul
    m, nt, bsdf, _ = new_mat("mat_pv_modul")
    bsdf.inputs["Metallic"].default_value = 0.18
    bsdf.inputs["Roughness"].default_value = 0.12
    bsdf.inputs["Coat Weight"].default_value = 0.85
    bsdf.inputs["Coat Roughness"].default_value = 0.05
    tc = nt.nodes.new("ShaderNodeTexCoord")
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.inputs["Scale"].default_value = 5.5
    br.inputs["Mortar Size"].default_value = 0.025
    br.inputs["Brick Width"].default_value = 1.0
    br.inputs["Row Height"].default_value = 1.0
    br.inputs["Color1"].default_value = hex_col("#0D1B30")
    br.inputs["Color2"].default_value = hex_col("#11223C")
    br.inputs["Mortar"].default_value = hex_col("#7B8FA6")
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"])
    nt.links.new(br.outputs["Color"], bsdf.inputs["Base Color"])
    mats["pv_modul"] = m

    # 2.33 Eloxiertes Aluminium
    m, nt, bsdf, _ = new_mat("mat_alu_eloxal")
    bsdf.inputs["Base Color"].default_value = hex_col("#BCC4CC")
    bsdf.inputs["Metallic"].default_value = 0.90
    add_noise_roughness(nt, bsdf, 0.24, 0.04, scale=12.0)
    mats["alu_eloxal"] = m

    # 2.34 SCHAEFER LOCHBLECH (60-Grad versetzte Rundlochung Rv!)
    def make_lochblech_mat(name: str, base_hex: str, pitch_m: float = 0.145, hole_r: float = 0.050,
                           rough: float = 0.25, metallic: float = 0.88):
        m, nt, bsdf, out = new_mat(name)
        bsdf.inputs["Base Color"].default_value = hex_col(base_hex)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Coat Weight"].default_value = 0.15

        uv_m = nt.nodes.new("ShaderNodeUVMap")
        uv_m.uv_map = "UVMeters"
        sep_m = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(uv_m.outputs["UV"], sep_m.inputs["Vector"])

        uv_n = nt.nodes.new("ShaderNodeUVMap")
        uv_n.uv_map = "UVNorm"
        sep_n = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(uv_n.outputs["UV"], sep_n.inputs["Vector"])

        P = pitch_m
        V = P * math.sqrt(3.0) * 0.5
        V2 = 2.0 * V

        def grid_dist(u_sock, v_sock, u_off, v_off):
            if u_off != 0.0:
                ua = nt.nodes.new("ShaderNodeMath")
                ua.operation = 'ADD'
                ua.inputs[1].default_value = u_off
                nt.links.new(u_sock, ua.inputs[0])
                u_in = ua.outputs["Value"]
            else:
                u_in = u_sock
            if v_off != 0.0:
                va = nt.nodes.new("ShaderNodeMath")
                va.operation = 'ADD'
                va.inputs[1].default_value = v_off
                nt.links.new(v_sock, va.inputs[0])
                v_in = va.outputs["Value"]
            else:
                v_in = v_sock

            um = nt.nodes.new("ShaderNodeMath")
            um.operation = 'FLOORED_MODULO'
            um.inputs[1].default_value = P
            nt.links.new(u_in, um.inputs[0])
            us = nt.nodes.new("ShaderNodeMath")
            us.operation = 'SUBTRACT'
            us.inputs[1].default_value = P * 0.5
            nt.links.new(um.outputs["Value"], us.inputs[0])

            vm = nt.nodes.new("ShaderNodeMath")
            vm.operation = 'FLOORED_MODULO'
            vm.inputs[1].default_value = V2
            nt.links.new(v_in, vm.inputs[0])
            vs = nt.nodes.new("ShaderNodeMath")
            vs.operation = 'SUBTRACT'
            vs.inputs[1].default_value = V
            nt.links.new(vm.outputs["Value"], vs.inputs[0])

            ux2 = nt.nodes.new("ShaderNodeMath")
            ux2.operation = 'MULTIPLY'
            nt.links.new(us.outputs["Value"], ux2.inputs[0])
            nt.links.new(us.outputs["Value"], ux2.inputs[1])

            vy2 = nt.nodes.new("ShaderNodeMath")
            vy2.operation = 'MULTIPLY'
            nt.links.new(vs.outputs["Value"], vy2.inputs[0])
            nt.links.new(vs.outputs["Value"], vy2.inputs[1])

            s2 = nt.nodes.new("ShaderNodeMath")
            s2.operation = 'ADD'
            nt.links.new(ux2.outputs["Value"], s2.inputs[0])
            nt.links.new(vy2.outputs["Value"], s2.inputs[1])

            sq = nt.nodes.new("ShaderNodeMath")
            sq.operation = 'SQRT'
            nt.links.new(s2.outputs["Value"], sq.inputs[0])
            return sq.outputs["Value"]

        d_a = grid_dist(sep_m.outputs["X"], sep_m.outputs["Y"], 0.0, 0.0)
        d_b = grid_dist(sep_m.outputs["X"], sep_m.outputs["Y"], P * 0.5, V)
        d_min = nt.nodes.new("ShaderNodeMath")
        d_min.operation = 'MINIMUM'
        nt.links.new(d_a, d_min.inputs[0])
        nt.links.new(d_b, d_min.inputs[1])

        hole_mask = nt.nodes.new("ShaderNodeMapRange")
        hole_mask.clamp = True
        hole_mask.inputs["From Min"].default_value = hole_r - 0.002
        hole_mask.inputs["From Max"].default_value = hole_r + 0.002
        hole_mask.inputs["To Min"].default_value = 0.0
        hole_mask.inputs["To Max"].default_value = 1.0
        nt.links.new(d_min.outputs["Value"], hole_mask.inputs["Value"])

        def edge_solid(sock, margin):
            lo = nt.nodes.new("ShaderNodeMath")
            lo.operation = 'LESS_THAN'
            lo.inputs[1].default_value = margin
            nt.links.new(sock, lo.inputs[0])
            hi = nt.nodes.new("ShaderNodeMath")
            hi.operation = 'GREATER_THAN'
            hi.inputs[1].default_value = 1.0 - margin
            nt.links.new(sock, hi.inputs[0])
            mx = nt.nodes.new("ShaderNodeMath")
            mx.operation = 'MAXIMUM'
            nt.links.new(lo.outputs["Value"], mx.inputs[0])
            nt.links.new(hi.outputs["Value"], mx.inputs[1])
            return mx.outputs["Value"]

        ex = edge_solid(sep_n.outputs["X"], 0.055)
        ey = edge_solid(sep_n.outputs["Y"], 0.035)
        border = nt.nodes.new("ShaderNodeMath")
        border.operation = 'MAXIMUM'
        nt.links.new(ex, border.inputs[0])
        nt.links.new(ey, border.inputs[1])

        solid = nt.nodes.new("ShaderNodeMath")
        solid.operation = 'MAXIMUM'
        nt.links.new(hole_mask.outputs["Result"], solid.inputs[0])
        nt.links.new(border.outputs["Value"], solid.inputs[1])

        rim = nt.nodes.new("ShaderNodeMapRange")
        rim.clamp = True
        rim.inputs["From Min"].default_value = hole_r
        rim.inputs["From Max"].default_value = hole_r + 0.010
        rim.inputs["To Min"].default_value = 0.0
        rim.inputs["To Max"].default_value = 1.0
        nt.links.new(d_min.outputs["Value"], rim.inputs["Value"])

        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.25
        bump.inputs["Distance"].default_value = 0.004
        nt.links.new(rim.outputs["Result"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix_s = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(solid.outputs["Value"], mix_s.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mix_s.inputs[1])
        nt.links.new(bsdf.outputs["BSDF"], mix_s.inputs[2])
        nt.links.new(mix_s.outputs["Shader"], out.inputs["Surface"])
        return m

    mats["lochblech_silber"] = make_lochblech_mat(
        "mat_lochblech_silber", "#C2CAD2", pitch_m=0.145, hole_r=0.050, rough=0.25, metallic=0.88
    )
    mats["lochblech_anthrazit"] = make_lochblech_mat(
        "mat_lochblech_anthrazit", "#323A44", pitch_m=0.135, hole_r=0.047, rough=0.30, metallic=0.84
    )

    # 2.35 SCHAEFER-Zeichen Bildmaterial (aus Repo, relativ aufgeloest & gepackt)
    if not LOGO_ZEICHEN_PATH.exists():
        raise FileNotFoundError(f"Logo nicht gefunden: {LOGO_ZEICHEN_PATH}")
    img_zeichen = bpy.data.images.load(str(LOGO_ZEICHEN_PATH), check_existing=True)
    img_zeichen.name = "schaefer_zeichen_180.png"

    m, nt, bsdf, out = new_mat("mat_logo_zeichen")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img_zeichen
    tex.extension = 'CLIP'
    bsdf.inputs["Roughness"].default_value = 0.22
    bsdf.inputs["Coat Weight"].default_value = 0.50
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix_s = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(tex.outputs["Alpha"], mix_s.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix_s.inputs[1])
    nt.links.new(bsdf.outputs["BSDF"], mix_s.inputs[2])
    nt.links.new(mix_s.outputs["Shader"], out.inputs["Surface"])
    mats["logo_zeichen"] = m

    # 2.36 Fahnenstoff Weiss mit blauem SCHAEFER-Zeichen & blauem Fussstreifen
    m, nt, bsdf, out = new_mat("mat_fahne_schaefer")
    bsdf.inputs["Roughness"].default_value = 0.72
    bsdf.inputs["Subsurface Weight"].default_value = 0.14
    bsdf.inputs["Subsurface Scale"].default_value = 0.02

    uv = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.vector_type = 'POINT'
    # Zeichen gross und klar zentriert auf der Hochformat-Fahne (u=[0.10..0.90], v=[0.38..0.82])
    mp.inputs["Location"].default_value = (-0.12, -0.86, 0.0)
    mp.inputs["Scale"].default_value = (1.25, 2.25, 1.0)
    nt.links.new(uv.outputs["UV"], mp.inputs["Vector"])

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img_zeichen
    tex.extension = 'CLIP'
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])

    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv.outputs["UV"], sep.inputs["Vector"])
    stripe = nt.nodes.new("ShaderNodeMath")
    stripe.operation = 'LESS_THAN'
    stripe.inputs[1].default_value = 0.17
    nt.links.new(sep.outputs["Y"], stripe.inputs[0])

    mix_base = nt.nodes.new("ShaderNodeMix")
    mix_base.data_type = 'RGBA'
    mix_base.inputs["A"].default_value = hex_col("#EFF2F6")
    mix_base.inputs["B"].default_value = hex_col("#009FE3")
    nt.links.new(stripe.outputs["Value"], mix_base.inputs["Factor"])

    mix_logo = nt.nodes.new("ShaderNodeMix")
    mix_logo.data_type = 'RGBA'
    nt.links.new(tex.outputs["Alpha"], mix_logo.inputs["Factor"])
    nt.links.new(mix_base.outputs["Result"], mix_logo.inputs["A"])
    nt.links.new(tex.outputs["Color"], mix_logo.inputs["B"])
    nt.links.new(mix_logo.outputs["Result"], bsdf.inputs["Base Color"])
    mats["fahne"] = m

    # 2.37 Schrankenbaum Rot-Weiss gestreift
    m, nt, bsdf, _ = new_mat("mat_schranke_streifen")
    bsdf.inputs["Roughness"].default_value = 0.28
    bsdf.inputs["Coat Weight"].default_value = 0.4
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type = 'BANDS'
    w.bands_direction = 'X'
    w.inputs["Scale"].default_value = 1.15
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    gt = nt.nodes.new("ShaderNodeMath")
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = 0.5
    nt.links.new(w.outputs["Fac"], gt.inputs[0])
    mix_s = nt.nodes.new("ShaderNodeMix")
    mix_s.data_type = 'RGBA'
    mix_s.inputs["A"].default_value = hex_col("#ECEFF2")
    mix_s.inputs["B"].default_value = hex_col("#CE201A")
    nt.links.new(gt.outputs["Value"], mix_s.inputs["Factor"])
    nt.links.new(mix_s.outputs["Result"], bsdf.inputs["Base Color"])
    mats["schranke_streifen"] = m

    # 2.38 Warnstreifen Gelb-Schwarz
    m, nt, bsdf, _ = new_mat("mat_warn_streifen")
    bsdf.inputs["Roughness"].default_value = 0.36
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type = 'BANDS'
    w.bands_direction = 'DIAGONAL'
    w.inputs["Scale"].default_value = 2.8
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    gt = nt.nodes.new("ShaderNodeMath")
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = 0.5
    nt.links.new(w.outputs["Fac"], gt.inputs[0])
    mix_s = nt.nodes.new("ShaderNodeMix")
    mix_s.data_type = 'RGBA'
    mix_s.inputs["A"].default_value = hex_col("#1C2024")
    mix_s.inputs["B"].default_value = hex_col("#EAB000")
    nt.links.new(gt.outputs["Value"], mix_s.inputs["Factor"])
    nt.links.new(mix_s.outputs["Result"], bsdf.inputs["Base Color"])
    mats["warn_streifen"] = m

    return mats


# ------------------------------------------------------------------------------
# GEMEINSAME WIEDERVERWENDBARE MESH-FABRIKEN (INSTANZEN)
# ------------------------------------------------------------------------------

def build_coil_mesh(name: str, diameter: float, width: float, mats,
                    steel_mat_key="coil_verzinkt", segs=72):
    """Erzeugt ein Stahlcoil (Boden exakt Z = 0.000, Mitte XY = 0)."""
    r_out = diameter * 0.5
    r_in = min(0.254, r_out * 0.36)
    band_t = 0.005
    # Hebe Mittelpunkt um band_t an, sodass tiefste Stelle (Umreifung) exakt >= 0.000 liegt!
    cz = r_out + band_t
    bm = bmesh.new()
    # Slots: 0 = Mantel, 1 = Stirnseite, 2 = Umreifungsband, 3 = Etikett Weiss, 4 = Kantenschutz Blau
    add_hollow_cyl(
        bm, 0.0, 0.0, cz, r_out=r_out, r_in=r_in, length=width,
        segs=segs, axis='X', mat_outer=0, mat_side=1, bevel=0.016, side_grooves=True
    )
    # 2 Umfangs-Umreifungsbaender
    for x_off in (-width * 0.30, width * 0.30):
        add_strapping_band_circum(bm, 0.0, 0.0, cz, r_out, 0.032, band_t, x_off, segs=segs, axis='X', mat_idx=2)
    # 3 radiale Umreifungsbaender (oben/seitlich verteilt, keines schneidet Z < 0)
    for deg in (0.0, 120.0, 240.0):
        add_strapping_band_radial(bm, 0.0, 0.0, cz, r_in, r_out, width, math.radians(deg),
                                  band_w=0.030, band_t=band_t, axis='X', mat_idx=2, mat_guard=4)
    # Kleines weisses Ident-Etikett mit blauem Balken aussen am Mantel
    add_box(bm, 0.0, -r_out - 0.004, cz + 0.06, 0.24, 0.005, 0.15, mat_idx=3)
    add_box(bm, 0.0, -r_out - 0.006, cz + 0.11, 0.24, 0.005, 0.04, mat_idx=4)

    # Sicherheit: tiefsten Vertex exakt auf Z = 0.0 schieben
    min_z = min(v.co.z for v in bm.verts)
    if abs(min_z) > 1e-5:
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0.0, 0.0, -min_z))

    return finalize_bm(
        name, bm,
        mats=[mats[steel_mat_key], mats["coil_stirn"], mats["umreifung"], mats["weiss_arch"], mats["blau"]]
    )


def build_blechpaket_mesh(name: str, lx: float, ly: float, hz: float, mats):
    """Blechpaket (2,5 x 1,25 x 0,3 m) auf 3 Kanthoelzern mit Umreifung, Crimps & Etikett, Boden Z = 0."""
    bearer_h = 0.08
    bearer_w = 0.09
    bm = bmesh.new()
    # Slots: 0 = Oberflaeche verzinkt, 1 = Seitenkante Blechlagen, 2 = Kantholz,
    #        3 = Umreifung, 4 = Kantenschutz Blau, 5 = Etikett Weiss
    for bx in (-lx * 0.38, 0.0, lx * 0.38):
        add_box(bm, bx, 0.0, bearer_h * 0.5, bearer_w, ly * 0.96, bearer_h, mat_idx=2, bevel=0.006)

    stack_cz = bearer_h + hz * 0.5
    add_box(bm, 0.0, 0.0, stack_cz, lx, ly, hz, mat_idx=1, bevel=0.005)
    add_box(bm, 0.0, 0.0, bearer_h + hz - 0.004, lx - 0.004, ly - 0.004, 0.010, mat_idx=0, bevel=0.002)

    band_t = 0.005
    band_w = 0.025
    total_h = bearer_h + hz
    for bx in (-lx * 0.38, 0.0, lx * 0.38):
        add_box(bm, bx, 0.0, total_h + band_t, band_w, ly + 0.012, band_t * 2, mat_idx=3)
        add_box(bm, bx, 0.0, bearer_h - 0.004, band_w, ly + 0.012, band_t * 2, mat_idx=3)
        # Metall-Verschlusshuelse (Crimp) oben
        add_box(bm, bx, -0.18, total_h + band_t * 2.4, 0.042, 0.070, 0.012, mat_idx=3, bevel=0.002)
        for sy in (-ly * 0.5 - band_t, ly * 0.5 + band_t):
            add_box(bm, bx, sy, stack_cz, band_w, band_t * 2, hz + 0.012, mat_idx=3)
            add_box(bm, bx, sy * 0.995, total_h + 0.004, 0.075, 0.038, 0.028, mat_idx=4, bevel=0.003)

    add_box(bm, 0.0, 0.0, total_h + band_t * 1.8, lx + 0.012, band_w, band_t * 2, mat_idx=3)
    for sx in (-lx * 0.5 - band_t, lx * 0.5 + band_t):
        add_box(bm, sx, 0.0, stack_cz, band_t * 2, band_w, hz + 0.012, mat_idx=3)
        add_box(bm, sx * 0.995, 0.0, total_h + 0.004, 0.038, 0.075, 0.028, mat_idx=4, bevel=0.003)

    # Begleit-Etikett vorne rechts
    add_box(bm, lx * 0.25, -ly * 0.5 - 0.004, stack_cz, 0.22, 0.004, 0.14, mat_idx=5)

    return finalize_bm(
        name, bm,
        mats=[mats["coil_verzinkt"], mats["blech_kante"], mats["holz"],
              mats["umreifung"], mats["blau"], mats["weiss_arch"]]
    )


def build_gitterbox_mesh(name: str, mats):
    """DIN-Gitterbox (1,24 x 0,835 x 0,97 m)."""
    lx, ly, hz = 1.24, 0.835, 0.97
    bm = bmesh.new()
    for sx in (-lx / 2 + 0.03, lx / 2 - 0.03):
        for sy in (-ly / 2 + 0.03, ly / 2 - 0.03):
            add_box(bm, sx, sy, 0.07, 0.07, 0.07, 0.14, mat_idx=0, bevel=0.005)
            add_box(bm, sx, sy, 0.555, 0.045, 0.045, 0.83, mat_idx=0, bevel=0.004)
    for z in (0.14, hz - 0.025):
        add_box(bm, 0.0, -ly / 2 + 0.02, z, lx, 0.04, 0.04, mat_idx=0)
        add_box(bm, 0.0, +ly / 2 - 0.02, z, lx, 0.04, 0.04, mat_idx=0)
        add_box(bm, -lx / 2 + 0.02, 0.0, z, 0.04, ly, 0.04, mat_idx=0)
        add_box(bm, +lx / 2 - 0.02, 0.0, z, 0.04, ly, 0.04, mat_idx=0)
    for z in (0.34, 0.54, 0.74):
        add_box(bm, 0.0, -ly / 2 + 0.015, z, lx - 0.06, 0.016, 0.016, mat_idx=0)
        add_box(bm, 0.0, +ly / 2 - 0.015, z, lx - 0.06, 0.016, 0.016, mat_idx=0)
        add_box(bm, -lx / 2 + 0.015, 0.0, z, 0.016, ly - 0.06, 0.016, mat_idx=0)
        add_box(bm, +lx / 2 - 0.015, 0.0, z, 0.016, ly - 0.06, 0.016, mat_idx=0)
    for ix in (-0.42, -0.21, 0.0, 0.21, 0.42):
        add_box(bm, ix, -ly / 2 + 0.015, 0.55, 0.016, 0.016, 0.78, mat_idx=0)
        add_box(bm, ix, +ly / 2 - 0.015, 0.55, 0.016, 0.016, 0.78, mat_idx=0)
    for iy in (-0.20, 0.0, 0.20):
        add_box(bm, -lx / 2 + 0.015, iy, 0.55, 0.016, 0.016, 0.78, mat_idx=0)
        add_box(bm, +lx / 2 - 0.015, iy, 0.55, 0.016, 0.016, 0.78, mat_idx=0)
    add_box(bm, 0.0, 0.0, 0.165, lx - 0.06, ly - 0.06, 0.035, mat_idx=1)
    add_box(bm, -0.15, 0.0, 0.44, 0.52, 0.62, 0.48, mat_idx=2, bevel=0.01)
    add_box(bm, +0.28, 0.04, 0.38, 0.38, 0.54, 0.36, mat_idx=2, bevel=0.01)
    add_box(bm, 0.0, -ly / 2 + 0.008, 0.72, 0.28, 0.012, 0.18, mat_idx=3)

    return finalize_bm(name, bm, mats=[mats["stahl_grau"], mats["holz"], mats["coil_blank"], mats["blau"]])


def build_gabelstapler_mesh(name: str, mats):
    """Detaillierter Gegengewichts-Gabelstapler (~3,4 m lang inkl. Gabeln, Front nach -Y)."""
    bm = bmesh.new()
    add_box(bm, 0.0, 0.20, 0.55, 1.18, 2.05, 0.62, mat_idx=0, bevel=0.06, segs=2)
    add_box(bm, 0.0, 1.12, 0.72, 1.16, 0.58, 0.78, mat_idx=3, bevel=0.08, segs=2)
    add_box(bm, 0.0, 0.38, 1.06, 0.46, 0.44, 0.12, mat_idx=2, bevel=0.03)
    add_box(bm, 0.0, 0.58, 1.32, 0.44, 0.10, 0.46, mat_idx=2, bevel=0.03)
    add_cyl(bm, 0.0, -0.25, 1.12, 0.045, 0.045, 0.55, segs=12, axis='Z', mat_idx=1)
    add_cyl(bm, 0.0, -0.22, 1.38, 0.18, 0.18, 0.035, segs=16, axis='Z', mat_idx=2)
    for sx in (-0.50, 0.50):
        add_box(bm, sx, -0.45, 1.48, 0.06, 0.06, 1.30, mat_idx=1, bevel=0.008)
        add_box(bm, sx, +0.92, 1.56, 0.06, 0.06, 1.14, mat_idx=1, bevel=0.008)
        add_box(bm, sx, +0.24, 2.12, 0.06, 1.44, 0.06, mat_idx=1, bevel=0.008)
    for iy in (-0.42, -0.10, 0.22, 0.54, 0.88):
        add_box(bm, 0.0, iy, 2.13, 1.06, 0.05, 0.04, mat_idx=1)
    add_cyl(bm, 0.0, 0.82, 2.24, 0.06, 0.05, 0.14, segs=14, axis='Z', mat_idx=3)
    for sx in (-0.58, 0.58):
        add_cyl(bm, sx, -0.62, 0.34, 0.34, 0.34, 0.24, segs=24, axis='X', mat_idx=2, bevel=0.04)
        add_cyl(bm, sx, -0.62, 0.34, 0.18, 0.18, 0.26, segs=16, axis='X', mat_idx=4, bevel=0.01)
        add_cyl(bm, sx, +0.90, 0.26, 0.26, 0.26, 0.20, segs=24, axis='X', mat_idx=2, bevel=0.03)
        add_cyl(bm, sx, +0.90, 0.26, 0.13, 0.13, 0.22, segs=16, axis='X', mat_idx=4, bevel=0.01)
    for sx in (-0.38, 0.38):
        add_box(bm, sx, -0.92, 1.38, 0.10, 0.14, 2.35, mat_idx=1, bevel=0.01)
    add_box(bm, 0.0, -0.92, 2.48, 0.84, 0.12, 0.10, mat_idx=1)
    add_box(bm, 0.0, -0.92, 1.30, 0.84, 0.10, 0.10, mat_idx=1)
    add_cyl(bm, 0.0, -0.84, 1.25, 0.055, 0.055, 1.85, segs=12, axis='Z', mat_idx=4)
    add_box(bm, 0.0, -1.02, 0.42, 0.98, 0.07, 0.42, mat_idx=1, bevel=0.008)
    for sx in (-0.28, 0.28):
        add_box(bm, sx, -1.07, 0.34, 0.12, 0.045, 0.42, mat_idx=4)
        add_box(bm, sx, -1.62, 0.15, 0.12, 1.15, 0.045, mat_idx=4, bevel=0.005)
    for sx in (-0.42, 0.42):
        add_box(bm, sx, 1.42, 0.92, 0.14, 0.04, 0.08, mat_idx=5)

    return finalize_bm(
        name, bm,
        mats=[mats["blau"], mats["anthrazit"], mats["gummi"], mats["kran_gelb"], mats["stahl_grau"], mats["warn_rot"]]
    )


def build_logo_plate_obj(name: str, w: float, h: float, col, mats, loc, rot=(math.pi / 2, 0, 0), parent=None):
    """UV-gemappte transparente Logo-Platte fuer schaefer-zeichen-180.png."""
    bm = bmesh.new()
    v0 = bm.verts.new((-w / 2, -h / 2, 0.0))
    v1 = bm.verts.new((+w / 2, -h / 2, 0.0))
    v2 = bm.verts.new((+w / 2, +h / 2, 0.0))
    v3 = bm.verts.new((-w / 2, +h / 2, 0.0))
    f = bm.faces.new([v0, v1, v2, v3])
    f.material_index = 0
    uv = bm.loops.layers.uv.verify()
    for loop, c in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv].uv = c
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mats["logo_zeichen"])
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    link_obj(obj, col)
    if parent is not None:
        obj.parent = parent
    return obj


# ------------------------------------------------------------------------------
# 3. SAMMLUNG `coil` & 4. SAMMLUNG `blechpaket`
# ------------------------------------------------------------------------------

def build_collection_coil(mats):
    col = make_collection("coil")
    mesh = build_coil_mesh("coil_einzel_mesh", diameter=1.60, width=1.30, mats=mats,
                           steel_mat_key="coil_verzinkt", segs=72)
    obj = bpy.data.objects.new("stahl_coil_1600x1300", mesh)
    obj.location = (0.0, 0.0, 0.0)
    link_obj(obj, col)
    return col, mesh


def build_collection_blechpaket(mats):
    col = make_collection("blechpaket")
    mesh = build_blechpaket_mesh("blechpaket_einzel_mesh", lx=2.50, ly=1.25, hz=0.30, mats=mats)
    obj = bpy.data.objects.new("blechpaket_2500x1250x300", mesh)
    obj.location = (0.0, 0.0, 0.0)
    link_obj(obj, col)
    return col, mesh


# ------------------------------------------------------------------------------
# 5. SAMMLUNG `werk_halle` (PRODUKTIONSHALLE 90 x 45 m, SHEDDACH ABNEHMBAR)
# ------------------------------------------------------------------------------

def build_collection_werk_halle(mats, font, mesh_gitterbox, mesh_stapler, mesh_blechpaket):
    col = make_collection("werk_halle")

    L = 90.0
    W = 45.0
    H = 12.0
    WT = 0.42
    HX, HY = L * 0.5, W * 0.5
    dock_ys = [-13.5, -4.5, 4.5, 13.5]

    # --- 5.1 Bodenplatte & Beton-Vorstreifen an den Laderampen ---
    bm_floor = bmesh.new()
    add_box(bm_floor, 0.0, 0.0, 0.12, L - 0.2, W - 0.2, 0.24, mat_idx=0)
    add_box(bm_floor, 0.0, 0.0, 0.08, L + 0.6, W + 0.6, 0.16, mat_idx=1, bevel=0.02)
    # Beton-Anfahrstreifen vor den 4 Laderampen auf +X
    add_box(bm_floor, HX + 1.9, 0.0, 0.02, 3.6, 36.0, 0.04, mat_idx=2, bevel=0.01)
    make_mesh_obj("werk_halle_bodenplatte", bm_floor, col,
                  mats=[mats["hallenboden"], mats["beton_hell"], mats["asphalt"]])

    # --- 5.2 Aussenwaende (Sandwichblech + blauer Sockelstreifen + umlaufendes Fensterband) ---
    z_sockel_top = 1.95
    z_win_bot = 5.75
    z_win_top = 8.35
    z_band_blue_bot = 11.40

    bm_walls = bmesh.new()
    def add_long_wall(y_center, sign_y):
        add_box(bm_walls, 0.0, y_center, (0.16 + z_sockel_top) * 0.5, L, WT, z_sockel_top - 0.16, mat_idx=1, bevel=0.02)
        add_box(bm_walls, 0.0, y_center, (z_sockel_top + z_win_bot) * 0.5, L, WT, z_win_bot - z_sockel_top, mat_idx=0, bevel=0.02)
        add_box(bm_walls, 0.0, y_center, (z_win_top + z_band_blue_bot) * 0.5, L, WT, z_band_blue_bot - z_win_top, mat_idx=0, bevel=0.02)
        add_box(bm_walls, 0.0, y_center, (z_band_blue_bot + 11.88) * 0.5, L + 0.08, WT + 0.06, 11.88 - z_band_blue_bot, mat_idx=1, bevel=0.015)
        add_box(bm_walls, 0.0, y_center, 11.94, L + 0.12, WT + 0.10, 0.12, mat_idx=2, bevel=0.01)
        y_gl = y_center - sign_y * 0.10
        add_box(bm_walls, 0.0, y_gl, (z_win_bot + z_win_top) * 0.5, L - 1.6, 0.06, z_win_top - z_win_bot - 0.12, mat_idx=3)
        add_box(bm_walls, 0.0, y_center + sign_y * 0.06, z_win_bot + 0.04, L - 0.8, WT + 0.14, 0.09, mat_idx=2, bevel=0.01)
        add_box(bm_walls, 0.0, y_center + sign_y * 0.04, z_win_top - 0.04, L - 0.8, WT + 0.10, 0.09, mat_idx=2, bevel=0.01)
        add_box(bm_walls, 0.0, y_gl + sign_y * 0.04, 7.05, L - 1.6, 0.08, 0.07, mat_idx=2)
        for x_end in (-HX + 0.5, HX - 0.5):
            add_box(bm_walls, x_end, y_center, (z_win_bot + z_win_top) * 0.5, 1.0, WT, z_win_top - z_win_bot, mat_idx=0)
        # Vertikale Architektur-Lisenen + Regenfallrohre alle 10 m (passend zu den Shed-Rinnen!)
        for lx in range(-35, 36, 10):
            add_cyl(bm_walls, float(lx), y_center + sign_y * (WT * 0.5 + 0.10), 6.0, 0.085, 0.085, 11.75,
                    segs=12, axis='Z', mat_idx=2)

    add_long_wall(-HY + WT * 0.5, -1.0)
    add_long_wall(+HY - WT * 0.5, +1.0)

    # West-Stirnwand (-X)
    x_w = -HX + WT * 0.5
    add_box(bm_walls, x_w, 0.0, (0.16 + z_sockel_top) * 0.5, WT, W - 2 * WT, z_sockel_top - 0.16, mat_idx=1, bevel=0.02)
    add_box(bm_walls, x_w, 0.0, (z_sockel_top + z_win_bot) * 0.5, WT, W - 2 * WT, z_win_bot - z_sockel_top, mat_idx=0, bevel=0.02)
    add_box(bm_walls, x_w, 0.0, (z_win_top + z_band_blue_bot) * 0.5, WT, W - 2 * WT, z_band_blue_bot - z_win_top, mat_idx=0, bevel=0.02)
    add_box(bm_walls, x_w, 0.0, (z_band_blue_bot + 11.88) * 0.5, WT + 0.06, W + 0.08, 11.88 - z_band_blue_bot, mat_idx=1, bevel=0.015)
    add_box(bm_walls, x_w, 0.0, 11.94, WT + 0.10, W + 0.12, 0.12, mat_idx=2, bevel=0.01)
    add_box(bm_walls, x_w + 0.10, 0.0, (z_win_bot + z_win_top) * 0.5, 0.06, W - 2.0, z_win_top - z_win_bot - 0.12, mat_idx=3)
    add_box(bm_walls, x_w - 0.06, 0.0, z_win_bot + 0.04, WT + 0.14, W - 1.2, 0.09, mat_idx=2)
    add_box(bm_walls, x_w - 0.04, 0.0, z_win_top - 0.04, WT + 0.10, W - 1.2, 0.09, mat_idx=2)
    add_box(bm_walls, x_w + 0.06, 0.0, 7.05, 0.08, W - 2.0, 0.07, mat_idx=2)

    # Ost-Stirnwand (+X) mit 4 Laderampen
    x_e = +HX - WT * 0.5
    add_box(bm_walls, x_e, 0.0, (5.0 + z_win_bot) * 0.5, WT, W - 2 * WT, z_win_bot - 5.0, mat_idx=0, bevel=0.02)
    add_box(bm_walls, x_e, 0.0, (z_win_top + z_band_blue_bot) * 0.5, WT, W - 2 * WT, z_band_blue_bot - z_win_top, mat_idx=0, bevel=0.02)
    add_box(bm_walls, x_e, 0.0, (z_band_blue_bot + 11.88) * 0.5, WT + 0.06, W + 0.08, 11.88 - z_band_blue_bot, mat_idx=1, bevel=0.015)
    add_box(bm_walls, x_e, 0.0, 11.94, WT + 0.10, W + 0.12, 0.12, mat_idx=2, bevel=0.01)
    add_box(bm_walls, x_e - 0.10, 0.0, (z_win_bot + z_win_top) * 0.5, 0.06, W - 2.0, z_win_top - z_win_bot - 0.12, mat_idx=3)
    add_box(bm_walls, x_e + 0.06, 0.0, z_win_bot + 0.04, WT + 0.14, W - 1.2, 0.09, mat_idx=2)
    add_box(bm_walls, x_e + 0.04, 0.0, z_win_top - 0.04, WT + 0.10, W - 1.2, 0.09, mat_idx=2)

    y_cursor = -HY + WT
    for dy in dock_ys:
        y_open_a, y_open_b = dy - 1.6, dy + 1.6
        seg_w = y_open_a - y_cursor
        if seg_w > 0.1:
            ym = 0.5 * (y_cursor + y_open_a)
            add_box(bm_walls, x_e, ym, (0.16 + z_sockel_top) * 0.5, WT, seg_w, z_sockel_top - 0.16, mat_idx=1, bevel=0.015)
            add_box(bm_walls, x_e, ym, (z_sockel_top + 5.0) * 0.5, WT, seg_w, 5.0 - z_sockel_top, mat_idx=0, bevel=0.015)
        add_box(bm_walls, x_e, dy, 0.68, WT, 3.2, 1.04, mat_idx=1)
        add_box(bm_walls, x_e, dy, 4.75, WT, 3.2, 0.50, mat_idx=0)
        y_cursor = y_open_b
    seg_w = (+HY - WT) - y_cursor
    if seg_w > 0.1:
        ym = 0.5 * (y_cursor + HY - WT)
        add_box(bm_walls, x_e, ym, (0.16 + z_sockel_top) * 0.5, WT, seg_w, z_sockel_top - 0.16, mat_idx=1, bevel=0.015)
        add_box(bm_walls, x_e, ym, (z_sockel_top + 5.0) * 0.5, WT, seg_w, 5.0 - z_sockel_top, mat_idx=0, bevel=0.015)

    make_mesh_obj(
        "werk_halle_waende", bm_walls, col,
        mats=[mats["sandwich"], mats["blau"], mats["anthrazit"], mats["glas_arch"]]
    )

    # --- 5.3 Fensterpfosten & innere Stahlstuetzen (Instanzen) ---
    bm_mull = bmesh.new()
    add_box(bm_mull, 0.0, 0.0, (z_win_bot + z_win_top) * 0.5, 0.09, 0.14, z_win_top - z_win_bot, mat_idx=0, bevel=0.01)
    mesh_mull = finalize_bm("werk_halle_pfosten_mesh", bm_mull, mats=[mats["anthrazit"]])
    idx_m = 0
    for ix in range(-42, 43, 3):
        for sy in (-1.0, 1.0):
            idx_m += 1
            make_instance(f"werk_halle_fenstpfosten_{idx_m:03d}", mesh_mull, col,
                          loc=(float(ix), sy * (HY - 0.25), 0.0))
    for iy in range(-19, 20, 3):
        for sx in (-1.0, 1.0):
            idx_m += 1
            make_instance(f"werk_halle_fenstpfosten_{idx_m:03d}", mesh_mull, col,
                          loc=(sx * (HX - 0.25), float(iy), 0.0), rot=(0, 0, math.pi / 2))

    bm_col = bmesh.new()
    add_box(bm_col, 0.0, 0.0, 5.95, 0.36, 0.44, 11.65, mat_idx=0, bevel=0.015)
    add_box(bm_col, 0.0, 0.48, 8.65, 0.32, 0.65, 0.52, mat_idx=0, bevel=0.015)
    add_box(bm_col, 0.0, 0.0, 0.70, 0.44, 0.52, 1.15, mat_idx=1, bevel=0.02)
    mesh_col = finalize_bm("werk_halle_stuetze_mesh", bm_col, mats=[mats["stahl_grau"], mats["warn_streifen"]])
    for i, x_pos in enumerate(range(-40, 41, 10)):
        make_instance(f"werk_halle_stuetze_s_{i:02d}", mesh_col, col, loc=(float(x_pos), -HY + 0.65, 0.0))
        make_instance(f"werk_halle_stuetze_n_{i:02d}", mesh_col, col, loc=(float(x_pos), +HY - 0.65, 0.0),
                      rot=(0, 0, math.pi))

    # --- 5.4 SCHAEFER 3D-Schriftzug + grosses SCHAEFER-Zeichen + Personaleingang an -Y ---
    # Authentisches Corporate-Lockup: grosser blauer 3D-Schriftzug "SCHÄFER" + grosses Zeichen rechts daneben
    make_text_mesh_obj(
        "werk_halle_schriftzug_schaefer", "SCHÄFER",
        size=2.60, extrude=0.28, col=col, mat=mats["blau_schild"],
        loc=(-4.0, -HY - 0.22, 8.58), rot=(math.pi / 2, 0.0, 0.0),
        bevel=0.022, align_x='CENTER', font=font, space_char=1.06
    )
    build_logo_plate_obj(
        "werk_halle_logo_zeichen", w=3.10, h=3.10, col=col, mats=mats,
        loc=(+11.2, -HY - 0.20, 9.85), rot=(math.pi / 2, 0.0, 0.0)
    )
    # Feine dunkle Abstandshalter-Bolzen hinter den Buchstaben + Personaleingang West
    bm_tr = bmesh.new()
    for sx in (-10.5, -6.5, -2.5, +1.5, +5.5):
        add_cyl(bm_tr, sx, -HY - 0.10, 9.80, 0.04, 0.04, 0.20, segs=8, axis='Y', mat_idx=0)
    add_box(bm_tr, -34.0, -HY - 0.05, 1.60, 4.2, 0.18, 3.0, mat_idx=1)
    add_box(bm_tr, -34.0, -HY - 0.12, 1.55, 0.10, 0.16, 3.0, mat_idx=0)
    add_box(bm_tr, -36.05, -HY - 0.12, 1.55, 0.10, 0.16, 3.0, mat_idx=0)
    add_box(bm_tr, -31.95, -HY - 0.12, 1.55, 0.10, 0.16, 3.0, mat_idx=0)
    add_box(bm_tr, -34.0, -HY - 1.35, 3.45, 5.4, 2.7, 0.24, mat_idx=0, bevel=0.02)
    add_box(bm_tr, -34.0, -HY - 2.68, 3.45, 5.44, 0.08, 0.26, mat_idx=2, bevel=0.01)
    add_box(bm_tr, -34.0, -HY - 1.10, 0.08, 5.2, 2.2, 0.16, mat_idx=3, bevel=0.02)
    make_mesh_obj("werk_halle_eingang_montage", bm_tr, col,
                  mats=[mats["anthrazit"], mats["glas_arch"], mats["blau"], mats["beton_hell"]])

    # --- 5.5 4 Laderampen mit Sektionaltoren, Torabdichtungen & Nummern an Stirnseite (+X) ---
    bm_dock = bmesh.new()
    for k in range(6):
        z_lam = 1.20 + 0.275 + k * 0.55
        add_box(bm_dock, -0.04, 0.0, z_lam, 0.10, 3.16, 0.52, mat_idx=1, bevel=0.008)
    for wy in (-1.05, -0.35, 0.35, 1.05):
        add_box(bm_dock, 0.03, wy, 2.85, 0.04, 0.54, 0.32, mat_idx=2)
    add_box(bm_dock, 0.36, -1.62, 2.90, 0.68, 0.34, 3.55, mat_idx=0, bevel=0.03)
    add_box(bm_dock, 0.36, +1.62, 2.90, 0.68, 0.34, 3.55, mat_idx=0, bevel=0.03)
    add_box(bm_dock, 0.36, 0.0, 4.56, 0.68, 3.58, 0.44, mat_idx=0, bevel=0.03)
    for sy in (-1.62, 1.62):
        add_box(bm_dock, 0.71, sy, 2.70, 0.02, 0.10, 2.60, mat_idx=7)
    add_box(bm_dock, 0.28, 0.0, 0.60, 0.65, 3.60, 1.20, mat_idx=3, bevel=0.02)
    add_box(bm_dock, 0.62, -1.25, 1.05, 0.16, 0.24, 0.46, mat_idx=0, bevel=0.02)
    add_box(bm_dock, 0.62, +1.25, 1.05, 0.16, 0.24, 0.46, mat_idx=0, bevel=0.02)
    for sy in (-1.50, +1.50):
        add_cyl(bm_dock, 1.85, sy, 0.16, 0.09, 0.09, 2.20, segs=12, axis='X', mat_idx=4, bevel=0.01)
        add_box(bm_dock, 0.85, sy, 0.16, 0.16, 0.16, 0.32, mat_idx=4)
        add_box(bm_dock, 2.85, sy, 0.16, 0.16, 0.16, 0.32, mat_idx=4)
    add_box(bm_dock, 0.10, 0.0, 5.15, 0.08, 0.90, 0.55, mat_idx=5, bevel=0.01)

    mesh_dock = finalize_bm(
        "werk_halle_laderampe_mesh", bm_dock,
        mats=[mats["gummi"], mats["maschine_hell"], mats["glas_arch"], mats["beton_hell"],
              mats["warn_streifen"], mats["blau"], mats["anthrazit"], mats["mark_weiss"]]
    )
    for idx_d, dy in enumerate(dock_ys, 1):
        make_instance(f"werk_halle_laderampe_{idx_d:02d}", mesh_dock, col, loc=(HX, dy, 0.0))
        make_text_mesh_obj(
            f"werk_halle_tor_nr_{idx_d:02d}", str(idx_d),
            size=0.42, extrude=0.03, col=col, mat=mats["weiss_arch"],
            loc=(HX + 0.15, dy, 4.98), rot=(math.pi / 2, 0.0, math.pi / 2),
            bevel=0.004, align_x='CENTER', font=font
        )

    bm_dcan = bmesh.new()
    add_box(bm_dcan, HX + 1.35, 0.0, 5.55, 2.75, 34.0, 0.22, mat_idx=0, bevel=0.02)
    add_box(bm_dcan, HX + 2.72, 0.0, 5.55, 0.08, 34.04, 0.24, mat_idx=1, bevel=0.01)
    for dy in (-16.0, -9.0, 0.0, 9.0, 16.0):
        add_box(bm_dcan, HX + 1.15, dy, 6.45, 2.40, 0.07, 0.07, mat_idx=0, rot_euler=(0, 0.72, 0))
    make_mesh_obj("werk_halle_rampendach", bm_dcan, col, mats=[mats["anthrazit"], mats["blau"]])

    # --- 5.6 ABNEHMBARES SHEDDACH (`dach_werk_halle`, Ursprung Z = 12.0 m) ---
    dach_empty = make_empty("dach_werk_halle", col, loc=(0.0, 0.0, H), abnehmbar=True)
    shed_w = 10.0
    shed_h = 3.60
    dx_s = 8.6
    dz_s = shed_h - 0.25
    roof_len = math.hypot(dx_s, dz_s)
    roof_ang = math.atan2(dz_s, dx_s)
    dx_g = shed_w - dx_s
    dz_g = shed_h - 0.25
    gl_len = math.hypot(dx_g, dz_g)
    gl_ang = math.atan2(dz_g, dx_g)

    bm_shed = bmesh.new()
    add_box(bm_shed, dx_s * 0.5, 0.0, 0.25 + dz_s * 0.5 + 0.10,
            roof_len + 0.35, W + 0.25, 0.22, mat_idx=0, bevel=0.015, rot_euler=(0.0, -roof_ang, 0.0))
    add_box(bm_shed, dx_s, 0.0, shed_h + 0.14, 0.42, W + 0.35, 0.16, mat_idx=2, bevel=0.015)
    add_box(bm_shed, 0.05, 0.0, 0.14, 0.55, W + 0.20, 0.26, mat_idx=2, bevel=0.01)
    add_box(bm_shed, dx_s + dx_g * 0.5, 0.0, 0.25 + dz_g * 0.5,
            gl_len - 0.16, W - 0.80, 0.06, mat_idx=1, rot_euler=(0.0, gl_ang, 0.0))
    for iy in range(-21, 22, 3):
        add_box(bm_shed, dx_s + dx_g * 0.5 + 0.03, float(iy), 0.25 + dz_g * 0.5,
                gl_len, 0.09, 0.11, mat_idx=2, rot_euler=(0.0, gl_ang, 0.0))
    add_box(bm_shed, dx_s + dx_g * 0.5 + 0.03, 0.0, 0.25 + dz_g * 0.5, 0.09, W - 0.8, 0.09, mat_idx=2)

    tri_pts = [(0.0, 0.0), (shed_w, 0.0), (dx_s, shed_h)]
    add_prism_y(bm_shed, tri_pts, -HY, -HY + 0.38, mat_idx=3, bevel=0.01)
    add_prism_y(bm_shed, tri_pts, +HY - 0.38, +HY, mat_idx=3, bevel=0.01)
    for sy_edge in (-HY - 0.04, +HY + 0.04):
        add_box(bm_shed, dx_s * 0.5, sy_edge, 0.25 + dz_s * 0.5 + 0.16, roof_len + 0.35, 0.18, 0.18,
                mat_idx=2, rot_euler=(0.0, -roof_ang, 0.0))
        add_box(bm_shed, dx_s + dx_g * 0.5, sy_edge, 0.25 + dz_g * 0.5 + 0.06, gl_len + 0.15, 0.18, 0.18,
                mat_idx=2, rot_euler=(0.0, gl_ang, 0.0))

    add_box(bm_shed, dx_s, 0.0, 0.15, 0.24, W - 1.0, 0.30, mat_idx=4)
    add_box(bm_shed, dx_s, 0.0, shed_h - 0.35, 0.24, W - 1.0, 0.28, mat_idx=4)
    for iy in (-18.0, -12.0, -6.0, 0.0, 6.0, 12.0, 18.0):
        add_box(bm_shed, dx_s, iy, shed_h * 0.5 - 0.1, 0.16, 0.16, shed_h - 0.6, mat_idx=4)

    mesh_shed = finalize_bm(
        "werk_halle_shed_feld_mesh", bm_shed,
        mats=[mats["dach_metall"], mats["glas_shed"], mats["anthrazit"], mats["sandwich"], mats["stahl_grau"]]
    )
    for i in range(9):
        make_instance(f"dach_werk_halle_shed_{i + 1:02d}", mesh_shed, col,
                      loc=(-HX + i * shed_w, 0.0, 0.0), parent=dach_empty)

    bm_rwa = bmesh.new()
    add_box(bm_rwa, 0.0, 0.0, 0.32, 1.8, 2.4, 0.64, mat_idx=0, bevel=0.03)
    add_box(bm_rwa, 0.0, 0.0, 0.68, 1.95, 2.55, 0.12, mat_idx=1, bevel=0.02)
    mesh_rwa = finalize_bm("werk_halle_rwa_mesh", bm_rwa, mats=[mats["verzinkt_bau"], mats["anthrazit"]])
    for i in (1, 3, 5, 7):
        for sy in (-11.0, 11.0):
            make_instance(f"dach_werk_halle_rwa_{i}_{int(sy)}", mesh_rwa, col,
                          loc=(-HX + i * shed_w + 4.3, sy, 2.05), rot=(0, -roof_ang, 0), parent=dach_empty)

    # --- 5.7 INNENRAUM: Bodenmarkierungen & Wege ---
    z_m = 0.245
    bm_mark = bmesh.new()
    for sy in (-2.25, +2.25):
        add_box(bm_mark, -3.0, sy, z_m, 78.0, 0.18, 0.008, mat_idx=0)
    add_box(bm_mark, -4.0, -3.00, z_m - 0.001, 74.0, 1.25, 0.006, mat_idx=1)
    add_box(bm_mark, 35.8, 0.0, z_m, 0.18, 38.0, 0.008, mat_idx=0)
    for dy in dock_ys:
        add_box(bm_mark, 39.6, dy - 2.3, z_m, 7.2, 0.14, 0.008, mat_idx=0)
        add_box(bm_mark, 39.6, dy + 2.3, z_m, 7.2, 0.14, 0.008, mat_idx=0)
    for qx in (-32.0, +14.0):
        for sx in (qx - 1.6, qx + 1.6):
            add_box(bm_mark, sx, 11.2, z_m, 0.15, 17.5, 0.008, mat_idx=0)
            add_box(bm_mark, sx, -11.8, z_m, 0.15, 16.0, 0.008, mat_idx=0)
    for k in range(5):
        add_box(bm_mark, 14.0, -1.6 + k * 0.8, z_m + 0.001, 1.6, 0.36, 0.008, mat_idx=2)
        add_box(bm_mark, -32.0, -1.6 + k * 0.8, z_m + 0.001, 1.6, 0.36, 0.008, mat_idx=2)

    def add_zone_rect(x0, x1, y0, y1):
        cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
        wx, wy = abs(x1 - x0), abs(y1 - y0)
        add_box(bm_mark, cx, y0, z_m, wx, 0.13, 0.008, mat_idx=0)
        add_box(bm_mark, cx, y1, z_m, wx, 0.13, 0.008, mat_idx=0)
        add_box(bm_mark, x0, cy, z_m, 0.13, wy, 0.008, mat_idx=0)
        add_box(bm_mark, x1, cy, z_m, 0.13, wy, 0.008, mat_idx=0)

    add_zone_rect(-29.5, 11.5, 4.0, 15.8)
    add_zone_rect(-29.5, 11.5, -18.5, -5.0)
    add_zone_rect(17.5, 34.0, 4.0, 19.5)
    add_zone_rect(17.5, 34.0, -19.0, -5.0)
    make_mesh_obj("werk_halle_bodenmarkierungen", bm_mark, col,
                  mats=[mats["mark_gelb"], mats["mark_gruen"], mats["mark_weiss"]])

    # --- 5.8 Hallenkran-Bahn laengs + Brueckenkran (mit Gelaenderpfosten & Lasttraverse!) ---
    bm_kranbahn = bmesh.new()
    for sy in (-HY + 1.25, +HY - 1.25):
        add_box(bm_kranbahn, 0.0, sy, 9.25, L - 1.6, 0.36, 0.68, mat_idx=0, bevel=0.015)
        add_box(bm_kranbahn, 0.0, sy, 9.64, L - 1.6, 0.10, 0.12, mat_idx=1)
    make_mesh_obj("werk_halle_kranbahn", bm_kranbahn, col, mats=[mats["stahl_grau"], mats["coil_blank"]])

    bm_kran = bmesh.new()
    span = W - 2.5
    for dx in (-1.05, +1.05):
        add_box(bm_kran, dx, 0.0, 10.25, 0.42, span, 0.92, mat_idx=0, bevel=0.02)
        add_box(bm_kran, dx, 0.0, 9.76, 0.44, span - 0.6, 0.08, mat_idx=2)  # Gelb-schwarzer Untergurt-Warnstreifen
    for sy in (-span * 0.5, +span * 0.5):
        add_box(bm_kran, 0.0, sy, 9.85, 3.60, 0.48, 0.46, mat_idx=1, bevel=0.02)
        for wx in (-1.45, +1.45):
            add_cyl(bm_kran, wx, sy, 9.72, 0.22, 0.22, 0.18, segs=16, axis='Y', mat_idx=3)
    # Wartungslaufsteg + komplettes Gelaender mit Pfosten alle 3.5 m
    add_box(bm_kran, 1.60, 0.0, 9.95, 0.65, span - 1.4, 0.06, mat_idx=1)
    add_box(bm_kran, 1.90, 0.0, 10.95, 0.05, span - 1.4, 0.05, mat_idx=0)
    add_box(bm_kran, 1.90, 0.0, 10.48, 0.05, span - 1.4, 0.05, mat_idx=0)
    for py in range(-18, 19, 3):
        add_box(bm_kran, 1.90, float(py), 10.46, 0.05, 0.05, 1.02, mat_idx=0)
    # Laufkatze + Seile + Hakenflasche + kleine Blech-Traverse
    ty = -3.0
    add_box(bm_kran, 0.0, ty, 10.95, 2.50, 1.95, 0.52, mat_idx=1, bevel=0.02)
    add_cyl(bm_kran, 0.0, ty, 11.05, 0.34, 0.34, 1.30, segs=20, axis='Y', mat_idx=3)
    for sx in (-0.24, 0.24):
        add_cyl(bm_kran, sx, ty, 7.60, 0.024, 0.024, 6.20, segs=8, axis='Z', mat_idx=1)
    add_box(bm_kran, 0.0, ty, 4.45, 0.68, 0.38, 0.72, mat_idx=2, bevel=0.03)
    add_cyl(bm_kran, 0.0, ty, 3.85, 0.12, 0.09, 0.48, segs=12, axis='Z', mat_idx=3)
    make_mesh_obj("werk_halle_hallenkran", bm_kran, col,
                  mats=[mats["kran_gelb"], mats["anthrazit"], mats["warn_streifen"], mats["stahl_grau"]],
                  loc=(-4.0, 0.0, 0.0))

    # --- 5.9 Laser-Schneidanlagen (Flachbett + automatischer Sauger-Belader!) ---
    bm_laser = bmesh.new()
    add_box(bm_laser, -1.8, 0.0, 1.32, 6.60, 3.20, 2.55, mat_idx=0, bevel=0.04, segs=2)
    add_box(bm_laser, -1.8, 0.0, 2.52, 6.68, 3.28, 0.28, mat_idx=1, bevel=0.02)
    add_box(bm_laser, -1.8, 0.0, 0.22, 6.66, 3.26, 0.44, mat_idx=2, bevel=0.015)  # Dunkler Maschinensockel
    for sy in (-1.61, +1.61):
        add_box(bm_laser, -1.8, sy, 1.48, 4.60, 0.06, 1.25, mat_idx=3)
        add_box(bm_laser, -1.8, sy, 2.15, 4.72, 0.09, 0.08, mat_idx=2)
        add_box(bm_laser, -1.8, sy, 0.82, 4.72, 0.09, 0.08, mat_idx=2)
    # Paletten-Wechseltisch mit Schneidrosten & Blechtafel mit ausgeschnittenen Teilen
    add_box(bm_laser, +3.7, 0.0, 0.55, 4.80, 2.35, 0.62, mat_idx=2, bevel=0.02)
    add_box(bm_laser, +3.7, 0.0, 0.90, 4.30, 1.95, 0.05, mat_idx=4, bevel=0.005)
    # Kontrastreiche Ausschnitte (dunkle Raster-Luecken auf dem geschnittenen Blech!)
    for cx_s in (2.3, 3.3, 4.3, 5.2):
        for cy_s in (-0.48, +0.48):
            add_box(bm_laser, cx_s, cy_s, 0.926, 0.68, 0.52, 0.012, mat_idx=2)
    # Automatisches Be-/Entladeportal ueber dem Wechseltisch (typische moderne Laserzelle!)
    for sx in (1.5, 6.0):
        add_box(bm_laser, sx, +1.85, 1.95, 0.24, 0.24, 3.85, mat_idx=2, bevel=0.01)
    add_box(bm_laser, 3.75, +1.85, 3.75, 4.80, 0.28, 0.34, mat_idx=1, bevel=0.015)  # Blauer Beladetraeger
    add_box(bm_laser, 3.75, +0.55, 3.55, 3.20, 2.60, 0.16, mat_idx=2, bevel=0.01)   # Saugerrahmen
    # Filter-/Absauganlage + Rohre hinten
    add_box(bm_laser, -3.4, +2.65, 1.50, 2.20, 1.65, 2.85, mat_idx=2, bevel=0.03)
    add_cyl(bm_laser, -3.4, +1.70, 2.25, 0.22, 0.22, 1.40, segs=14, axis='Y', mat_idx=4)
    # Schaltschrank, Bedienpult & Statusleuchte
    add_box(bm_laser, -5.8, -0.5, 1.15, 1.10, 2.10, 2.15, mat_idx=0, bevel=0.02)
    add_box(bm_laser, +0.9, -2.25, 1.10, 0.72, 0.58, 1.45, mat_idx=2, bevel=0.02)
    add_box(bm_laser, +0.9, -2.56, 1.52, 0.58, 0.04, 0.38, mat_idx=5)
    add_cyl(bm_laser, +1.2, -1.35, 2.95, 0.06, 0.06, 0.45, segs=10, axis='Z', mat_idx=5)
    for px, py in ((1.4, -1.7), (6.4, -1.7), (6.4, +1.7), (1.4, +1.7)):
        add_box(bm_laser, px, py, 0.78, 0.14, 0.14, 1.56, mat_idx=6, bevel=0.01)

    mesh_laser = finalize_bm(
        "werk_halle_laser_mesh", bm_laser,
        mats=[mats["maschine_hell"], mats["blau"], mats["maschine_dunkel"], mats["glas_laser"],
              mats["coil_blank"], mats["hmi"], mats["kran_gelb"]]
    )
    make_instance("werk_halle_laser_01", mesh_laser, col, loc=(-21.0, 9.2, 0.24))
    make_instance("werk_halle_laser_02", mesh_laser, col, loc=(-4.5, 9.2, 0.24))

    # --- 5.10 CNC-Abkantpressen (4 Einheiten + Blechstapel-Paletten!) ---
    bm_press = bmesh.new()
    for sx in (-2.05, +2.05):
        add_box(bm_press, sx, 0.15, 1.55, 0.52, 1.75, 3.10, mat_idx=0, bevel=0.03)
        add_box(bm_press, sx, 0.15, 2.75, 0.56, 1.80, 0.42, mat_idx=1, bevel=0.02)
    add_box(bm_press, 0.0, -0.35, 2.15, 4.35, 0.52, 1.05, mat_idx=1, bevel=0.03)
    for sx in (-1.55, +1.55):
        add_cyl(bm_press, sx, -0.30, 3.25, 0.22, 0.22, 1.15, segs=18, axis='Z', mat_idx=2, bevel=0.02)
    add_box(bm_press, 0.0, -0.30, 0.55, 4.35, 0.62, 1.10, mat_idx=2, bevel=0.02)
    add_box(bm_press, 0.0, -0.35, 1.22, 3.80, 0.18, 0.24, mat_idx=3)
    add_box(bm_press, 0.0, -0.35, 1.54, 3.80, 0.12, 0.22, mat_idx=3)
    add_box(bm_press, 0.0, +0.85, 1.35, 3.80, 0.45, 2.40, mat_idx=2, bevel=0.02)
    add_box(bm_press, +2.55, -0.65, 1.72, 0.85, 0.12, 0.12, mat_idx=2)
    add_box(bm_press, +2.90, -0.82, 1.55, 0.64, 0.18, 0.50, mat_idx=2, bevel=0.015)
    add_box(bm_press, +2.90, -0.92, 1.55, 0.52, 0.03, 0.36, mat_idx=4)
    add_box(bm_press, 0.0, -1.25, 0.10, 0.45, 0.32, 0.20, mat_idx=5, bevel=0.01)
    add_box(bm_press, -2.95, -0.95, 0.45, 1.35, 0.90, 0.88, mat_idx=2, bevel=0.015)
    add_box(bm_press, -2.95, -0.95, 0.94, 1.15, 0.70, 0.12, mat_idx=3)
    # Gekantete Schrankgehaeuse-Rohlinge auf Palette neben der Presse
    add_box(bm_press, +2.95, -1.95, 0.08, 1.20, 0.80, 0.15, mat_idx=6)  # Europalette
    add_box(bm_press, +2.95, -1.95, 0.52, 1.08, 0.72, 0.72, mat_idx=3, bevel=0.015)

    mesh_press = finalize_bm(
        "werk_halle_abkantpresse_mesh", bm_press,
        mats=[mats["maschine_hell"], mats["blau"], mats["maschine_dunkel"],
              mats["coil_blank"], mats["hmi"], mats["kran_gelb"], mats["holz"]]
    )
    for i, px in enumerate((-23.5, -13.0, -2.5, +8.0), 1):
        make_instance(f"werk_halle_abkantpresse_{i:02d}", mesh_press, col,
                      loc=(px, -11.5, 0.24), rot=(0, 0, math.pi))

    # --- 5.11 Hochregal-Blechlager ---
    bm_rack = bmesh.new()
    bay_w, bay_d, bay_h = 3.20, 1.65, 6.20
    for sx in (-bay_w * 0.5, +bay_w * 0.5):
        for sy in (-bay_d * 0.5, +bay_d * 0.5):
            add_box(bm_rack, sx, sy, bay_h * 0.5, 0.12, 0.12, bay_h, mat_idx=0, bevel=0.01)
        for hz in (1.2, 2.6, 4.0, 5.4):
            add_box(bm_rack, sx, 0.0, hz, 0.07, bay_d, 0.07, mat_idx=0)
    for hz in (0.45, 1.65, 2.85, 4.05, 5.25):
        for sy in (-bay_d * 0.45, +bay_d * 0.45):
            add_box(bm_rack, 0.0, sy, hz, bay_w, 0.08, 0.14, mat_idx=1, bevel=0.008)
        add_box(bm_rack, 0.0, 0.0, hz + 0.24, bay_w - 0.38, bay_d - 0.20, 0.30, mat_idx=2, bevel=0.008)

    mesh_rack = finalize_bm("werk_halle_blechlager_feld_mesh", bm_rack,
                            mats=[mats["blau"], mats["regal_orange"], mats["coil_verzinkt"]])
    for i in range(10):
        make_instance(f"werk_halle_blechlager_{i + 1:02d}", mesh_rack, col,
                      loc=(-39.0 + i * 3.25, +19.5, 0.24))
    for i in range(4):
        make_instance(f"werk_halle_blechlager_west_{i + 1:02d}", mesh_rack, col,
                      loc=(-40.5, -14.0 + i * 3.30, 0.24), rot=(0, 0, math.pi / 2))

    # --- 5.12 Montage- & Pruefplaetze (SCHAEFER Werkbaenke + Materialschraenke!) ---
    bm_bench = bmesh.new()
    add_box(bm_bench, 0.0, 0.0, 0.45, 2.40, 0.90, 0.86, mat_idx=0, bevel=0.015)
    add_box(bm_bench, -0.55, -0.45, 0.45, 0.95, 0.04, 0.72, mat_idx=1, bevel=0.006)
    add_box(bm_bench, +0.55, -0.45, 0.45, 0.95, 0.04, 0.72, mat_idx=1, bevel=0.006)
    add_box(bm_bench, 0.0, 0.0, 0.91, 2.48, 0.96, 0.06, mat_idx=2, bevel=0.008)
    add_box(bm_bench, 0.0, +0.44, 1.48, 2.38, 0.06, 1.08, mat_idx=3, bevel=0.01)
    # Beistehender hoher SCHAEFER Material-/Werkzeugschrank neben jeder Werkbank!
    add_box(bm_bench, +1.70, +0.05, 0.98, 0.92, 0.62, 1.95, mat_idx=1, bevel=0.015)
    add_box(bm_bench, +1.70, -0.27, 0.98, 0.84, 0.04, 1.82, mat_idx=0, bevel=0.008)
    mesh_bench = finalize_bm("werk_halle_werkbank_mesh", bm_bench,
                             mats=[mats["blau"], mats["maschine_hell"], mats["holz"], mats["anthrazit"]])
    for row_y in (8.5, 14.8):
        for i, bx in enumerate((20.0, 24.5, 29.0), 1):
            make_instance(f"werk_halle_werkbank_{int(row_y)}_{i}", mesh_bench, col, loc=(bx, row_y, 0.24))

    # --- 5.13 Gitterboxen & Blechpakete (Instanzen) ---
    gb_positions = [
        (19.5, -8.0, 0), (21.1, -8.0, 0), (22.7, -8.0, 0), (24.3, -8.0, 0),
        (19.5, -8.0, 1), (21.1, -8.0, 1), (22.7, -8.0, 1),
        (19.5, -10.5, 0), (21.1, -10.5, 0), (22.7, -10.5, 0), (24.3, -10.5, 0),
        (19.5, -10.5, 1), (24.3, -10.5, 1),
        (28.5, -13.5, 0), (30.1, -13.5, 0), (31.7, -13.5, 0),
        (28.5, -13.5, 1), (30.1, -13.5, 1),
        (-18.5, -7.2, 0), (-8.0, -7.2, 0), (2.5, -7.2, 0), (12.0, -7.2, 0),
        (38.5, -13.5, 0), (40.2, -13.5, 0), (38.5, -13.5, 1),
        (38.5, -4.5, 0), (40.2, -4.5, 0),
        (38.5, +4.5, 0), (40.2, +4.5, 0), (40.2, +4.5, 1),
        (38.5, +13.5, 0), (40.2, +13.5, 0),
    ]
    for idx_g, (gx, gy, tier) in enumerate(gb_positions, 1):
        make_instance(f"werk_halle_gitterbox_{idx_g:02d}", mesh_gitterbox, col,
                      loc=(gx, gy, 0.24 + tier * 0.96))

    for idx_p, (px, py, tier) in enumerate([
        (-28.0, 14.5, 0), (-28.0, 14.5, 1),
        (-12.5, 14.5, 0), (-12.5, 14.5, 1),
        (+4.5, 10.0, 0), (+4.5, 10.0, 1), (+4.5, 12.2, 0),
    ], 1):
        make_instance(f"werk_halle_blechpaket_{idx_p:02d}", mesh_blechpaket, col,
                      loc=(px, py, 0.24 + tier * 0.39))

    # --- 5.14 2 Gabelstapler ---
    make_instance("werk_halle_gabelstapler_01", mesh_stapler, col,
                  loc=(8.5, 0.2, 0.24), rot=(0.0, 0.0, math.pi / 2))
    make_instance("werk_halle_gabelstapler_02", mesh_stapler, col,
                  loc=(34.5, -4.5, 0.24), rot=(0.0, 0.0, math.pi / 2 + 0.22))

    return col


# ------------------------------------------------------------------------------
# 6. SAMMLUNG `stahl_service` (EMW STAHL-SERVICE-CENTER 70 x 35 m, TRAUFE 14 m)
# ------------------------------------------------------------------------------

def build_collection_stahl_service(mats, font, mesh_coil_ref, mesh_blechpaket):
    col = make_collection("stahl_service")

    L_HALL = 70.0
    W_HALL = 35.0
    H = 14.0
    CAN_L = 12.0
    X0 = -41.0
    X1 = X0 + L_HALL  # +29.0
    XC = 0.5 * (X0 + X1)  # -6.0
    HY = W_HALL * 0.5  # 17.5
    WT = 0.46

    # --- 6.1 Bodenplatte + Verladehof ---
    bm_fl = bmesh.new()
    add_box(bm_fl, XC, 0.0, 0.14, L_HALL - 0.2, W_HALL - 0.2, 0.28, mat_idx=0)
    add_box(bm_fl, XC, 0.0, 0.08, L_HALL + 0.6, W_HALL + 0.6, 0.16, mat_idx=1, bevel=0.02)
    add_box(bm_fl, X1 + CAN_L * 0.5, 0.0, 0.06, CAN_L + 0.4, 24.0, 0.12, mat_idx=2, bevel=0.02)
    for sy in (-4.8, -1.2, +1.2, +4.8):
        add_box(bm_fl, X1 + CAN_L * 0.5, sy, 0.125, CAN_L - 0.8, 0.14, 0.008, mat_idx=3)
    make_mesh_obj("stahl_service_bodenplatte", bm_fl, col,
                  mats=[mats["hallenboden_emw"], mats["beton_hell"], mats["asphalt"], mats["mark_gelb"]])

    # --- 6.2 Hallenwaende (EMW Trapezblech + hoher SCHAEFER-Blau Dachfries) ---
    z_sock = 1.75
    z_win_b = 9.40
    z_win_t = 11.65
    z_blue_b = 11.95
    z_blue_t = 13.78

    bm_w = bmesh.new()
    def add_emw_long_wall(y_c, sign_y):
        add_box(bm_w, XC, y_c, (0.16 + z_sock) * 0.5, L_HALL, WT, z_sock - 0.16, mat_idx=1, bevel=0.02)
        add_box(bm_w, XC, y_c, (z_sock + z_win_b) * 0.5, L_HALL, WT, z_win_b - z_sock, mat_idx=0, bevel=0.02)
        add_box(bm_w, XC, y_c, (z_win_t + z_blue_b) * 0.5, L_HALL, WT, z_blue_b - z_win_t, mat_idx=0, bevel=0.01)
        add_box(bm_w, XC, y_c, (z_blue_b + z_blue_t) * 0.5, L_HALL + 0.10, WT + 0.08, z_blue_t - z_blue_b, mat_idx=1, bevel=0.02)
        add_box(bm_w, XC, y_c, 13.89, L_HALL + 0.16, WT + 0.14, 0.22, mat_idx=2, bevel=0.015)
        y_g = y_c - sign_y * 0.10
        add_box(bm_w, XC, y_g, (z_win_b + z_win_t) * 0.5, L_HALL - 2.0, 0.06, z_win_t - z_win_b - 0.14, mat_idx=3)
        add_box(bm_w, XC, y_c + sign_y * 0.05, z_win_b + 0.05, L_HALL - 1.0, WT + 0.12, 0.10, mat_idx=2)
        add_box(bm_w, XC, y_c + sign_y * 0.05, z_win_t - 0.05, L_HALL - 1.0, WT + 0.12, 0.10, mat_idx=2)
        for xe in (X0 + 0.5, X1 - 0.5):
            add_box(bm_w, xe, y_c, (z_win_b + z_win_t) * 0.5, 1.0, WT, z_win_t - z_win_b, mat_idx=0)
        for lx in range(int(X0) + 10, int(X1), 10):
            add_box(bm_w, float(lx), y_c + sign_y * (WT * 0.5 + 0.06), 6.0, 0.34, 0.14, 11.7, mat_idx=2, bevel=0.01)

    add_emw_long_wall(-HY + WT * 0.5, -1.0)
    add_emw_long_wall(+HY - WT * 0.5, +1.0)

    xw = X0 + WT * 0.5
    add_box(bm_w, xw, 0.0, (0.16 + z_sock) * 0.5, WT, W_HALL - 2 * WT, z_sock - 0.16, mat_idx=1, bevel=0.02)
    add_box(bm_w, xw, 0.0, (z_sock + z_win_b) * 0.5, WT, W_HALL - 2 * WT, z_win_b - z_sock, mat_idx=0, bevel=0.02)
    add_box(bm_w, xw, 0.0, (z_win_t + z_blue_b) * 0.5, WT, W_HALL - 2 * WT, z_blue_b - z_win_t, mat_idx=0, bevel=0.01)
    add_box(bm_w, xw, 0.0, (z_blue_b + z_blue_t) * 0.5, WT + 0.08, W_HALL + 0.10, z_blue_t - z_blue_b, mat_idx=1, bevel=0.02)
    add_box(bm_w, xw, 0.0, 13.89, WT + 0.14, W_HALL + 0.16, 0.22, mat_idx=2, bevel=0.015)
    add_box(bm_w, xw + 0.10, 0.0, (z_win_b + z_win_t) * 0.5, 0.06, W_HALL - 2.0, z_win_t - z_win_b - 0.14, mat_idx=3)

    xe = X1 - WT * 0.5
    for y_a, y_b in ((-HY + WT, -3.6), (+3.6, +HY - WT)):
        ym = 0.5 * (y_a + y_b)
        yw = abs(y_b - y_a)
        add_box(bm_w, xe, ym, (0.16 + z_sock) * 0.5, WT, yw, z_sock - 0.16, mat_idx=1, bevel=0.02)
        add_box(bm_w, xe, ym, (z_sock + 6.2) * 0.5, WT, yw, 6.2 - z_sock, mat_idx=0, bevel=0.02)
    add_box(bm_w, xe, 0.0, (6.2 + z_win_b) * 0.5, WT, W_HALL - 2 * WT, z_win_b - 6.2, mat_idx=0, bevel=0.02)
    add_box(bm_w, xe, 0.0, (z_win_t + z_blue_b) * 0.5, WT, W_HALL - 2 * WT, z_blue_b - z_win_t, mat_idx=0, bevel=0.01)
    add_box(bm_w, xe, 0.0, (z_blue_b + z_blue_t) * 0.5, WT + 0.08, W_HALL + 0.10, z_blue_t - z_blue_b, mat_idx=1, bevel=0.02)
    add_box(bm_w, xe, 0.0, 13.89, WT + 0.14, W_HALL + 0.16, 0.22, mat_idx=2, bevel=0.015)
    add_box(bm_w, xe - 0.10, 0.0, (z_win_b + z_win_t) * 0.5, 0.06, W_HALL - 2.0, z_win_t - z_win_b - 0.14, mat_idx=3)
    add_box(bm_w, xe + 0.12, -3.72, 3.10, 0.30, 0.24, 6.20, mat_idx=2)
    add_box(bm_w, xe + 0.12, +3.72, 3.10, 0.30, 0.24, 6.20, mat_idx=2)
    add_box(bm_w, xe + 0.08, 0.0, 6.22, 0.36, 7.68, 0.32, mat_idx=2)
    add_box(bm_w, xe - 0.04, 0.0, 5.40, 0.12, 7.10, 1.55, mat_idx=2, bevel=0.01)

    make_mesh_obj("stahl_service_waende", bm_w, col,
                  mats=[mats["trapez_emw"], mats["blau"], mats["anthrazit"], mats["glas_arch"]])

    # Schriftzug "EMW STAHL-SERVICE" sauber im blauen Dachfries eingerahmt + SCHAEFER-Zeichen auf der Fassade
    make_text_mesh_obj(
        "stahl_service_schriftzug_emw", "EMW STAHL-SERVICE",
        size=1.22, extrude=0.18, col=col, mat=mats["weiss_arch"],
        loc=(XC - 3.5, -HY - 0.16, 12.35), rot=(math.pi / 2, 0.0, 0.0),
        bevel=0.014, align_x='CENTER', font=font, space_char=1.06
    )
    build_logo_plate_obj(
        "stahl_service_logo_zeichen", w=3.20, h=3.20, col=col, mats=mats,
        loc=(XC + 24.5, -HY - 0.18, 6.40), rot=(math.pi / 2, 0.0, 0.0)
    )

    # --- 6.3 Ueberdachte Coil-Verladung an der Stirnseite (+X) ---
    bm_can = bmesh.new()
    can_w, can_h = 22.0, 9.20
    for sx in (X1 + 4.2, X1 + 8.0, X1 + CAN_L - 0.5):
        for sy in (-can_w * 0.5 + 0.4, +can_w * 0.5 - 0.4):
            add_box(bm_can, sx, sy, can_h * 0.5, 0.46, 0.46, can_h, mat_idx=0, bevel=0.02)
            add_box(bm_can, sx, sy, 0.72, 0.56, 0.56, 1.30, mat_idx=4, bevel=0.02)
    for sx in (X1 + 4.2, X1 + 8.0, X1 + CAN_L - 0.5):
        add_box(bm_can, sx, 0.0, can_h - 0.35, 0.40, can_w, 0.75, mat_idx=0, bevel=0.02)
    add_box(bm_can, X1 + CAN_L * 0.5, 0.0, can_h + 0.18, CAN_L + 0.4, can_w + 0.4, 0.34, mat_idx=1, bevel=0.02)
    add_box(bm_can, X1 + CAN_L + 0.22, 0.0, can_h + 0.22, 0.12, can_w + 0.50, 0.65, mat_idx=2, bevel=0.015)
    for sy in (-can_w * 0.5 - 0.22, +can_w * 0.5 + 0.22):
        add_box(bm_can, X1 + CAN_L * 0.5, sy, can_h + 0.22, CAN_L + 0.50, 0.12, 0.65, mat_idx=2, bevel=0.015)
    for sy in (-2.4, +2.4):
        add_box(bm_can, X1 + CAN_L * 0.5 - 0.2, sy, can_h - 1.05, CAN_L - 0.6, 0.26, 0.55, mat_idx=5, bevel=0.015)
    for sy in (-can_w * 0.5 + 0.1, +can_w * 0.5 - 0.1):
        add_box(bm_can, X1 + CAN_L * 0.5, sy, can_h - 1.50, CAN_L - 0.6, 0.16, 2.20, mat_idx=3, bevel=0.01)
    for cy_s in (-7.2, +7.2):
        add_box(bm_can, X1 + 5.8, cy_s, 0.26, 8.2, 2.2, 0.32, mat_idx=3, bevel=0.02)
    make_mesh_obj(
        "stahl_service_verladung_vordach", bm_can, col,
        mats=[mats["stahl_grau"], mats["dach_metall"], mats["blau"],
              mats["anthrazit"], mats["warn_streifen"], mats["kran_gelb"]]
    )

    # --- 6.4 ABNEHMBARES DACH (`dach_stahl_service`, Ursprung Traufe Z = 14.0 m) ---
    dach_emw = make_empty("dach_stahl_service", col, loc=(XC, 0.0, H), abnehmbar=True)
    bm_rd = bmesh.new()
    slope_w = HY + 0.25
    ridge_h = 2.10
    slope_len = math.hypot(slope_w, ridge_h)
    slope_ang = math.atan2(ridge_h, slope_w)

    add_box(bm_rd, 0.0, -slope_w * 0.5, ridge_h * 0.5 + 0.12, L_HALL + 0.4, slope_len, 0.28,
            mat_idx=0, bevel=0.02, rot_euler=(+slope_ang, 0, 0))
    add_box(bm_rd, 0.0, +slope_w * 0.5, ridge_h * 0.5 + 0.12, L_HALL + 0.4, slope_len, 0.28,
            mat_idx=0, bevel=0.02, rot_euler=(-slope_ang, 0, 0))
    add_box(bm_rd, 0.0, 0.0, ridge_h + 0.28, L_HALL + 0.45, 0.65, 0.22, mat_idx=2, bevel=0.02)
    for sy_l in (-7.5, +7.5):
        z_l = ridge_h * (1.0 - abs(sy_l) / slope_w) + 0.42
        add_box(bm_rd, 0.0, sy_l, z_l, L_HALL - 8.0, 3.20, 0.45, mat_idx=1, bevel=0.04)
        add_box(bm_rd, 0.0, sy_l - 1.62, z_l - 0.14, L_HALL - 7.8, 0.14, 0.36, mat_idx=2)
        add_box(bm_rd, 0.0, sy_l + 1.62, z_l - 0.14, L_HALL - 7.8, 0.14, 0.36, mat_idx=2)
        for lx in range(-30, 31, 5):
            add_box(bm_rd, float(lx), sy_l, z_l + 0.02, 0.10, 3.32, 0.50, mat_idx=2)
    # Dach-Entluefterhauben am First
    for lx in (-22.0, -7.0, +8.0, +22.0):
        add_box(bm_rd, lx, 0.0, ridge_h + 0.62, 1.8, 1.4, 0.68, mat_idx=2, bevel=0.03)
    gable_pts = [(-HY, 0.0), (+HY, 0.0), (0.0, ridge_h)]
    add_prism_x(bm_rd, gable_pts, -L_HALL * 0.5, -L_HALL * 0.5 + 0.42, mat_idx=2, bevel=0.01)
    add_prism_x(bm_rd, gable_pts, +L_HALL * 0.5 - 0.42, +L_HALL * 0.5, mat_idx=2, bevel=0.01)
    for lx in range(-30, 31, 10):
        add_box(bm_rd, float(lx), 0.0, 0.0, 0.30, W_HALL - 1.0, 0.45, mat_idx=3)
        add_box(bm_rd, float(lx), -slope_w * 0.48, ridge_h * 0.46, 0.26, slope_len - 0.8, 0.32,
                mat_idx=3, rot_euler=(+slope_ang, 0, 0))
        add_box(bm_rd, float(lx), +slope_w * 0.48, ridge_h * 0.46, 0.26, slope_len - 0.8, 0.32,
                mat_idx=3, rot_euler=(-slope_ang, 0, 0))
    make_mesh_obj(
        "dach_stahl_service_konstruktion", bm_rd, col,
        mats=[mats["dach_metall"], mats["glas_shed"], mats["anthrazit"], mats["stahl_grau"]],
        parent=dach_emw
    )

    # --- 6.5 INNENRAUM: Schwere Stahlstuetzen, Kranbahn & Bodenmarkierungen ---
    bm_st = bmesh.new()
    add_box(bm_st, 0.0, 0.0, 6.85, 0.48, 0.58, 13.4, mat_idx=0, bevel=0.02)
    add_box(bm_st, 0.0, 0.62, 10.10, 0.42, 0.85, 0.72, mat_idx=0, bevel=0.02)
    add_box(bm_st, 0.0, 0.0, 0.80, 0.56, 0.66, 1.30, mat_idx=1, bevel=0.02)
    mesh_st = finalize_bm("stahl_service_stuetze_mesh", bm_st, mats=[mats["stahl_grau"], mats["warn_streifen"]])
    for i, lx in enumerate(range(int(X0) + 5, int(X1), 10)):
        make_instance(f"stahl_service_stuetze_s_{i:02d}", mesh_st, col, loc=(float(lx), -HY + 0.78, 0.0))
        make_instance(f"stahl_service_stuetze_n_{i:02d}", mesh_st, col, loc=(float(lx), +HY - 0.78, 0.0),
                      rot=(0, 0, math.pi))

    bm_kb = bmesh.new()
    for sy in (-HY + 1.48, +HY - 1.48):
        add_box(bm_kb, XC, sy, 10.90, L_HALL - 1.6, 0.46, 0.92, mat_idx=0, bevel=0.02)
        add_box(bm_kb, XC, sy, 11.42, L_HALL - 1.6, 0.14, 0.14, mat_idx=1)
    z_m = 0.285
    for sy in (-1.2, +2.0):
        add_box(bm_kb, XC + 3.0, sy, z_m, 62.0, 0.18, 0.008, mat_idx=2)
    add_box(bm_kb, -22.0, 0.0, z_m, 0.18, 31.0, 0.008, mat_idx=2)
    # Schienen fuer Coil-Hubwagen zum Abwickelhaspel
    for sy_r in (7.8, 9.8):
        add_box(bm_kb, -19.8, sy_r, z_m + 0.02, 6.2, 0.12, 0.05, mat_idx=1)
    make_mesh_obj("stahl_service_kranbahn_mark", bm_kb, col,
                  mats=[mats["stahl_grau"], mats["coil_blank"], mats["mark_gelb"]])

    # --- 6.6 2 Schwere Brueckenkrane mit markanten C-Haken (Instanzen) ---
    bm_crane = bmesh.new()
    c_span = W_HALL - 2.95
    for dx in (-1.30, +1.30):
        add_box(bm_crane, dx, 0.0, 12.10, 0.56, c_span, 1.15, mat_idx=0, bevel=0.025)
        add_box(bm_crane, dx, 0.0, 11.48, 0.58, c_span - 0.8, 0.10, mat_idx=3)
    for sy in (-c_span * 0.5, +c_span * 0.5):
        add_box(bm_crane, 0.0, sy, 11.68, 4.20, 0.58, 0.54, mat_idx=1, bevel=0.02)
        for wx in (-1.75, +1.75):
            add_cyl(bm_crane, wx, sy, 11.52, 0.26, 0.26, 0.22, segs=16, axis='Y', mat_idx=4)
    add_box(bm_crane, 1.95, 0.0, 11.75, 0.72, c_span - 1.8, 0.07, mat_idx=1)
    add_box(bm_crane, 2.28, 0.0, 12.80, 0.06, c_span - 1.8, 0.06, mat_idx=0)
    add_box(bm_crane, 2.28, 0.0, 12.30, 0.06, c_span - 1.8, 0.06, mat_idx=0)
    for py in range(-14, 15, 3):
        add_box(bm_crane, 2.28, float(py), 12.28, 0.06, 0.06, 1.06, mat_idx=0)
    add_box(bm_crane, 0.0, 0.0, 12.90, 3.10, 2.35, 0.64, mat_idx=1, bevel=0.025)
    add_cyl(bm_crane, 0.0, 0.0, 13.05, 0.42, 0.42, 1.65, segs=20, axis='Y', mat_idx=4)
    for sx in (-0.34, +0.34):
        for sy in (-0.28, +0.28):
            add_cyl(bm_crane, sx, sy, 9.10, 0.028, 0.028, 7.20, segs=8, axis='Z', mat_idx=1)
    add_box(bm_crane, 0.0, 0.0, 5.45, 0.96, 0.72, 0.88, mat_idx=3, bevel=0.03)
    # Markanter schwerer C-Haken in Signalrot + Gegengewicht
    add_box(bm_crane, -0.35, 0.0, 4.72, 2.15, 0.30, 0.40, mat_idx=2, bevel=0.035)
    add_box(bm_crane, -1.35, 0.0, 4.72, 0.75, 0.48, 0.62, mat_idx=1, bevel=0.035)
    add_box(bm_crane, -1.10, 0.0, 3.85, 0.42, 0.32, 1.90, mat_idx=2, bevel=0.035)
    add_box(bm_crane, -0.05, 0.0, 2.95, 2.25, 0.32, 0.36, mat_idx=2, bevel=0.04)
    add_box(bm_crane, -0.84, 0.0, 3.80, 0.12, 0.40, 1.25, mat_idx=3)

    mesh_crane = finalize_bm(
        "stahl_service_brueckenkran_chaken_mesh", bm_crane,
        mats=[mats["kran_gelb"], mats["anthrazit"], mats["warn_rot"], mats["warn_streifen"], mats["stahl_grau"]]
    )
    make_instance("stahl_service_kran_01", mesh_crane, col, loc=(-24.5, 0.0, 0.0))
    make_instance("stahl_service_kran_02", mesh_crane, col, loc=(+6.5, 0.0, 0.0))
    make_instance("stahl_service_coil_am_haken", mesh_coil_ref, col,
                  loc=(+6.5, 0.0, 2.05), scale=(0.95, 0.95, 0.95),
                  mat_overrides={0: mats["coil_blank"]})

    # --- 6.7 Coil-Spaltanlage (Nord-Haelfte Y = +8.8 m, 40 m Laenge) ---
    bm_slit = bmesh.new()
    y_sl = +8.8
    z0 = 0.28
    # 1) Abwickelhaspel + Coil-Hubwagen
    add_box(bm_slit, -17.5, y_sl, z0 + 0.35, 3.6, 2.6, 0.70, mat_idx=1, bevel=0.02)
    add_box(bm_slit, -16.8, y_sl + 1.85, z0 + 1.45, 2.6, 1.5, 2.90, mat_idx=0, bevel=0.04)
    add_box(bm_slit, -16.8, y_sl + 1.85, z0 + 0.30, 2.8, 1.7, 0.60, mat_idx=1, bevel=0.02)
    add_cyl(bm_slit, -16.8, y_sl + 0.10, z0 + 1.55, 0.24, 0.24, 2.20, segs=20, axis='Y', mat_idx=3)
    add_hollow_cyl(bm_slit, -16.8, y_sl, z0 + 1.55, 0.85, 0.25, 1.50, segs=36, axis='Y',
                   mat_outer=3, mat_side=3, bevel=0.015, side_grooves=False)
    # 2) Einfuehr- & Richtgeruest
    add_box(bm_slit, -11.5, y_sl, z0 + 0.40, 3.8, 3.0, 0.80, mat_idx=1, bevel=0.02)
    add_box(bm_slit, -11.5, y_sl, z0 + 1.45, 3.4, 2.6, 1.45, mat_idx=2, bevel=0.03)
    add_box(bm_slit, -11.5, y_sl, z0 + 2.26, 3.55, 2.75, 0.24, mat_idx=0, bevel=0.02)
    for rx in (-12.5, -11.5, -10.5):
        add_cyl(bm_slit, rx, y_sl, z0 + 1.40, 0.16, 0.16, 2.2, segs=16, axis='Y', mat_idx=3)
    # 3) Kreismesserschere / Messerwelle (Slitter Head)
    add_box(bm_slit, -5.0, y_sl, z0 + 0.45, 4.0, 3.3, 0.90, mat_idx=1, bevel=0.02)
    add_box(bm_slit, -5.0, y_sl, z0 + 1.60, 3.8, 3.1, 1.75, mat_idx=0, bevel=0.04)
    add_box(bm_slit, -5.0, y_sl, z0 + 1.45, 2.0, 2.4, 1.10, mat_idx=1, bevel=0.02)
    for mz in (z0 + 1.62, z0 + 1.18):
        add_cyl(bm_slit, -5.0, y_sl, mz, 0.12, 0.12, 2.3, segs=16, axis='Y', mat_idx=3)
    for iy_k in (-0.70, -0.50, -0.30, -0.10, +0.10, +0.30, +0.50, +0.70):
        add_cyl(bm_slit, -5.0, y_sl + iy_k, z0 + 1.58, 0.25, 0.25, 0.038, segs=18, axis='Y', mat_idx=3)
    # 4) Schlingengrube & Bremsgeruest
    add_box(bm_slit, +1.2, y_sl, z0 + 0.10, 4.4, 2.5, 0.20, mat_idx=1)
    add_box(bm_slit, +6.2, y_sl, z0 + 0.40, 3.0, 3.0, 0.80, mat_idx=1, bevel=0.02)
    add_box(bm_slit, +6.2, y_sl, z0 + 1.45, 2.7, 2.6, 1.45, mat_idx=2, bevel=0.03)
    add_box(bm_slit, +6.2, y_sl, z0 + 2.26, 2.85, 2.85, 0.22, mat_idx=0, bevel=0.015)
    # 5) Aufwickler mit 6 gespaltenen Ringen
    add_box(bm_slit, +12.5, y_sl + 1.85, z0 + 0.35, 3.0, 1.8, 0.70, mat_idx=1, bevel=0.02)
    add_box(bm_slit, +12.5, y_sl + 1.85, z0 + 1.65, 2.8, 1.6, 2.30, mat_idx=0, bevel=0.04)
    add_cyl(bm_slit, +12.5, y_sl + 0.10, z0 + 1.55, 0.24, 0.24, 2.20, segs=20, axis='Y', mat_idx=3)
    for k in range(6):
        ry = y_sl - 0.65 + k * 0.26
        add_hollow_cyl(bm_slit, +12.5, ry, z0 + 1.55, 0.78, 0.25, 0.21, segs=32, axis='Y',
                       mat_outer=3, mat_side=3, bevel=0.008, side_grooves=False)
    # 6) Durchlaufendes Stahlband (breit -> 6 schmale Spaltbaender)
    add_box(bm_slit, -10.8, y_sl, z0 + 1.42, 12.2, 1.48, 0.028, mat_idx=3)
    for k in range(6):
        ry = y_sl - 0.65 + k * 0.26
        add_box(bm_slit, +3.8, ry, z0 + 1.42, 17.5, 0.19, 0.028, mat_idx=3)
    # 7) 3-Arm-Drehkreuz (Turnstile) mit fertigen Spaltcoils
    add_cyl(bm_slit, +18.2, y_sl, z0 + 1.35, 0.36, 0.42, 2.70, segs=20, axis='Z', mat_idx=0, bevel=0.02)
    for deg in (0.0, 120.0, 240.0):
        ra = math.radians(deg)
        dx, dy = math.cos(ra) * 1.15, math.sin(ra) * 1.15
        add_box(bm_slit, +18.2 + dx, y_sl + dy, z0 + 1.60, 2.20, 0.24, 0.24, mat_idx=1,
                rot_euler=(0.0, 0.0, ra), bevel=0.02)
    for k in range(3):
        add_hollow_cyl(bm_slit, +19.1 + k * 0.26, y_sl, z0 + 1.60, 0.66, 0.24, 0.21, segs=28, axis='X',
                       mat_outer=3, mat_side=3, bevel=0.008, side_grooves=False)
    # 8) Steuerpult & gelber Schutzzaun
    add_box(bm_slit, -3.5, y_sl - 3.6, z0 + 0.95, 2.8, 1.2, 1.90, mat_idx=1, bevel=0.02)
    add_box(bm_slit, -3.5, y_sl - 3.1, z0 + 1.45, 2.1, 0.08, 0.48, mat_idx=5)
    for px in (-18.5, -13.0, -7.5, -2.0, +4.0, +10.0, +16.0):
        add_box(bm_slit, px, y_sl - 2.35, z0 + 0.72, 0.10, 0.10, 1.44, mat_idx=4)
    add_box(bm_slit, -1.2, y_sl - 2.35, z0 + 1.35, 34.8, 0.06, 0.06, mat_idx=4)
    add_box(bm_slit, -1.2, y_sl - 2.35, z0 + 0.75, 34.8, 0.06, 0.06, mat_idx=4)

    make_mesh_obj(
        "stahl_service_coil_spaltanlage", bm_slit, col,
        mats=[mats["blau"], mats["maschine_dunkel"], mats["maschine_hell"],
              mats["coil_blank"], mats["kran_gelb"], mats["hmi"]]
    )

    # --- 6.8 Querteilanlage (Y = -6.8 m fuer optimale Sichtbarkeit von schraeg oben!) ---
    bm_ctl = bmesh.new()
    y_q = -6.8
    add_box(bm_ctl, -11.5, y_q - 1.75, z0 + 1.35, 2.4, 1.4, 2.70, mat_idx=0, bevel=0.03)
    add_box(bm_ctl, -11.5, y_q - 1.75, z0 + 0.30, 2.6, 1.6, 0.60, mat_idx=1, bevel=0.02)
    add_hollow_cyl(bm_ctl, -11.5, y_q, z0 + 1.45, 0.80, 0.25, 1.40, segs=36, axis='Y',
                   mat_outer=3, mat_side=3, bevel=0.015, side_grooves=False)
    # Vielwalzen-Richtmaschine
    add_box(bm_ctl, -5.5, y_q, z0 + 0.45, 4.4, 3.0, 0.90, mat_idx=1, bevel=0.02)
    add_box(bm_ctl, -5.5, y_q, z0 + 1.55, 4.1, 2.7, 1.50, mat_idx=2, bevel=0.04)
    add_box(bm_ctl, -5.5, y_q, z0 + 2.42, 4.25, 2.85, 0.28, mat_idx=0, bevel=0.02)
    # Querteilschere
    add_box(bm_ctl, +0.5, y_q, z0 + 1.45, 2.6, 3.0, 2.90, mat_idx=0, bevel=0.04)
    add_box(bm_ctl, +0.5, y_q, z0 + 1.25, 1.6, 2.3, 1.20, mat_idx=1, bevel=0.02)
    # Rollgang mit frisch geschnittenen Blechtafeln
    add_box(bm_ctl, +6.5, y_q, z0 + 0.65, 9.2, 2.1, 0.45, mat_idx=1, bevel=0.02)
    for rx in range(2, 12):
        add_cyl(bm_ctl, float(rx) + 0.3, y_q, z0 + 0.94, 0.08, 0.08, 1.95, segs=12, axis='Y', mat_idx=3)
    for tx in (3.6, 6.6, 9.6):
        add_box(bm_ctl, tx, y_q, z0 + 1.04, 2.45, 1.25, 0.028, mat_idx=3)
    # Stapelanlage
    add_box(bm_ctl, +14.8, y_q, z0 + 0.45, 5.4, 3.2, 0.90, mat_idx=1, bevel=0.02)
    add_box(bm_ctl, +14.8, y_q, z0 + 1.75, 5.1, 3.0, 1.95, mat_idx=2, bevel=0.03)
    add_box(bm_ctl, +14.8, y_q, z0 + 2.84, 5.26, 3.16, 0.28, mat_idx=0, bevel=0.02)
    add_box(bm_ctl, +14.8, y_q, z0 + 0.32, 2.6, 1.35, 0.38, mat_idx=3)
    # Steuerpult
    add_box(bm_ctl, +2.8, y_q + 2.8, z0 + 0.90, 1.8, 0.95, 1.80, mat_idx=1, bevel=0.02)
    add_box(bm_ctl, +2.8, y_q + 2.32, z0 + 1.38, 1.3, 0.06, 0.42, mat_idx=5)

    make_mesh_obj(
        "stahl_service_querteilanlage", bm_ctl, col,
        mats=[mats["blau"], mats["maschine_dunkel"], mats["maschine_hell"],
              mats["coil_blank"], mats["holz"], mats["hmi"]]
    )

    # --- 6.9 Coil-Lager in Mulden (Coils Ø 1,2–1,8 m, gebuerstet/verzinkt/dunkel) ---
    bm_mulde = bmesh.new()
    add_box(bm_mulde, 0.0, -0.58, 0.16, 1.65, 0.42, 0.32, mat_idx=0, bevel=0.02, rot_euler=(+0.28, 0, 0))
    add_box(bm_mulde, 0.0, +0.58, 0.16, 1.65, 0.42, 0.32, mat_idx=0, bevel=0.02, rot_euler=(-0.28, 0, 0))
    add_box(bm_mulde, 0.0, 0.0, 0.05, 1.72, 1.68, 0.10, mat_idx=1, bevel=0.01)
    mesh_mulde = finalize_bm("stahl_service_coilmulde_mesh", bm_mulde, mats=[mats["kran_gelb"], mats["anthrazit"]])

    rng = random.Random(SEED)
    coil_mat_choices = [mats["coil_verzinkt"], mats["coil_blank"], mats["coil_dunkel"]]
    coil_idx = 0
    for row_x in (-37.5, -33.5, -29.5, -25.5):
        for col_y in (-12.5, -7.5, -2.5, +2.5, +7.5, +12.5):
            coil_idx += 1
            make_instance(f"stahl_service_mulde_{coil_idx:02d}", mesh_mulde, col, loc=(row_x, col_y, z0))
            dia_s = rng.uniform(0.76, 1.12)
            wid_s = rng.uniform(0.68, 1.18)
            mat_c = coil_mat_choices[(coil_idx + int(row_x)) % len(coil_mat_choices)]
            make_instance(
                f"stahl_service_coil_{coil_idx:02d}", mesh_coil_ref, col,
                loc=(row_x, col_y, z0 + 0.12),
                scale=(wid_s, dia_s, dia_s),
                mat_overrides={0: mat_c}
            )

    for k, (cx_e, cy_e, mat_c) in enumerate([
        (X1 + 3.5, -7.2, mats["coil_verzinkt"]),
        (X1 + 6.2, -7.2, mats["coil_blank"]),
        (X1 + 3.5, +7.2, mats["coil_blank"]),
        (X1 + 6.2, +7.2, mats["coil_verzinkt"]),
    ], 1):
        make_instance(f"stahl_service_verladung_mulde_{k:02d}", mesh_mulde, col, loc=(cx_e, cy_e, 0.42))
        make_instance(f"stahl_service_verladung_coil_{k:02d}", mesh_coil_ref, col,
                      loc=(cx_e, cy_e, 0.54), scale=(0.95, 1.02, 1.02), mat_overrides={0: mat_c})

    # --- 6.10 Blechpakete auf Holzunterlagen ---
    bp_spots = [
        (21.5, -13.0, 3), (24.8, -13.0, 2),
        (21.5, -10.5, 2), (24.8, -10.5, 3),
        (21.5, -7.8, 2),  (24.8, -7.8, 2),
        (23.2, +11.5, 2), (23.2, +13.8, 3),
        (X1 + 9.2, -7.2, 2), (X1 + 9.2, +7.2, 2),
    ]
    bp_cnt = 0
    for bx, by, layers in bp_spots:
        z_base = 0.42 if bx > X1 else z0
        for tier in range(layers):
            bp_cnt += 1
            make_instance(f"stahl_service_blechpaket_{bp_cnt:02d}", mesh_blechpaket, col,
                          loc=(bx, by, z_base + tier * 0.39))

    return col


# ------------------------------------------------------------------------------
# 7. SAMMLUNG `verwaltung_lochblech` (4 GESCHOSSE, 40 x 16 m, LOCHBLECH-FASSADE)
# ------------------------------------------------------------------------------

def make_lochblech_cassette_mesh(name: str, w: float, h: float, thick: float, frame_w: float,
                                 mat_perf, mat_frame, with_brackets=False):
    """Architektonische SCHAEFER-Lochblech-Kassette mit gekantetem Rahmen, Haltern & Rv-UVs."""
    bm = bmesh.new()
    add_box(bm, 0.0, 0.0, h * 0.5 - frame_w * 0.5, w, thick, frame_w, mat_idx=1, bevel=0.008)
    add_box(bm, 0.0, 0.0, -h * 0.5 + frame_w * 0.5, w, thick, frame_w, mat_idx=1, bevel=0.008)
    add_box(bm, -w * 0.5 + frame_w * 0.5, 0.0, 0.0, frame_w, thick, h - 2 * frame_w, mat_idx=1, bevel=0.008)
    add_box(bm, +w * 0.5 - frame_w * 0.5, 0.0, 0.0, frame_w, thick, h - 2 * frame_w, mat_idx=1, bevel=0.008)

    if with_brackets:
        # Obere & untere Schiebeladen-Laufwagen / Haltearme Richtung Fassade (+Y)
        for sx in (-w * 0.34, +w * 0.34):
            add_box(bm, sx, +0.08, +h * 0.5 + 0.04, 0.08, 0.22, 0.09, mat_idx=1)
            add_box(bm, sx, +0.08, -h * 0.5 - 0.03, 0.07, 0.22, 0.07, mat_idx=1)

    iw = w - 2 * frame_w + 0.01
    ih = h - 2 * frame_w + 0.01
    y_sheet = -thick * 0.35
    v0 = bm.verts.new((-iw * 0.5, y_sheet, -ih * 0.5))
    v1 = bm.verts.new((+iw * 0.5, y_sheet, -ih * 0.5))
    v2 = bm.verts.new((+iw * 0.5, y_sheet, +ih * 0.5))
    v3 = bm.verts.new((-iw * 0.5, y_sheet, +ih * 0.5))
    f_perf = bm.faces.new([v0, v1, v2, v3])
    f_perf.material_index = 0
    f_perf.smooth = False

    bm.normal_update()
    uv_norm = bm.loops.layers.uv.new("UVNorm")
    uv_met = bm.loops.layers.uv.new("UVMeters")
    for f in bm.faces:
        if f is f_perf:
            norm_pts = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
            met_pts = [(0.0, 0.0), (iw, 0.0), (iw, ih), (0.0, ih)]
            for lp, np_, mp_ in zip(f.loops, norm_pts, met_pts):
                lp[uv_norm].uv = np_
                lp[uv_met].uv = mp_
        else:
            for lp in f.loops:
                lp[uv_norm].uv = (0.0, 0.0)
                lp[uv_met].uv = (lp.vert.co.x, lp.vert.co.z)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat_perf)
    mesh.materials.append(mat_frame)
    mesh.update()
    return mesh


def build_collection_verwaltung_lochblech(mats, font):
    col = make_collection("verwaltung_lochblech")

    L, W = 40.0, 16.0
    HX, HY = L * 0.5, W * 0.5
    z_floors = [0.0, 4.2, 7.9, 11.6, 15.3]
    H_PARAPET = 16.2

    # --- 7.1 Sockel, Gebaeudekern, Glasbaender, Laufschienen & Eingangsvordach ---
    bm_core = bmesh.new()
    # Vorplatz-Podest mit sauberer Treppenkante
    add_box(bm_core, 0.0, -0.9, 0.08, L + 1.4, W + 2.8, 0.16, mat_idx=0, bevel=0.02)

    for idx_f, zf in enumerate(z_floors):
        slab_h = 0.38 if idx_f > 0 else 0.24
        add_box(bm_core, 0.0, 0.0, zf + slab_h * 0.5, L - 0.12, W - 0.12, slab_h, mat_idx=1)
        if idx_f < 4:
            z_next = z_floors[idx_f + 1]
            fl_h = z_next - zf
            add_box(bm_core, 0.0, 0.0, zf + fl_h * 0.5, L - 5.2, W - 5.2, fl_h - 0.1, mat_idx=4)
            for sy in (-HY + 1.6, +HY - 1.6):
                add_box(bm_core, 0.0, sy, z_next - 0.18, L - 4.0, 0.35, 0.06, mat_idx=5)
            if idx_f >= 1:
                add_box(bm_core, 0.0, -HY + 0.12, zf + 0.55, L - 0.16, 0.20, 1.05, mat_idx=3)
                add_box(bm_core, 0.0, +HY - 0.12, zf + 0.55, L - 0.16, 0.20, 1.05, mat_idx=3)
                add_box(bm_core, -HX + 0.12, 0.0, zf + 0.55, 0.20, W - 0.16, 1.05, mat_idx=3)
                add_box(bm_core, +HX - 0.12, 0.0, zf + 0.55, 0.20, W - 0.16, 1.05, mat_idx=3)
                z_gl_c = zf + 1.05 + (fl_h - 1.05) * 0.5
                gl_h = fl_h - 1.10
                add_box(bm_core, 0.0, -HY + 0.08, z_gl_c, L - 0.24, 0.06, gl_h, mat_idx=2)
                add_box(bm_core, 0.0, +HY - 0.08, z_gl_c, L - 0.24, 0.06, gl_h, mat_idx=2)
                add_box(bm_core, -HX + 0.08, 0.0, z_gl_c, 0.06, W - 0.24, gl_h, mat_idx=2)
                add_box(bm_core, +HX - 0.08, 0.0, z_gl_c, 0.06, W - 0.24, gl_h, mat_idx=2)
                # Durchlaufende Geschoss-Gesimsbaender & obere/untere Schiebeladen-Laufschienen!
                add_box(bm_core, 0.0, 0.0, zf + 0.12, L + 1.04, W + 1.04, 0.16, mat_idx=1, bevel=0.015)
                add_box(bm_core, 0.0, 0.0, zf + 1.03, L + 1.02, W + 1.02, 0.08, mat_idx=1)  # untere Laufschiene
                add_box(bm_core, 0.0, 0.0, z_next - 0.06, L + 1.02, W + 1.02, 0.09, mat_idx=1)  # obere Laufschiene

    # Erdgeschoss vollverglast (eingerueckt) + Empfangstresen im Foyer
    eg_h = z_floors[1] - 0.20
    add_box(bm_core, 0.0, -HY + 0.58, 0.20 + eg_h * 0.5, L - 1.15, 0.08, eg_h, mat_idx=2)
    add_box(bm_core, 0.0, +HY - 0.58, 0.20 + eg_h * 0.5, L - 1.15, 0.08, eg_h, mat_idx=2)
    add_box(bm_core, -HX + 0.58, 0.0, 0.20 + eg_h * 0.5, 0.08, W - 1.15, eg_h, mat_idx=2)
    add_box(bm_core, +HX - 0.58, 0.0, 0.20 + eg_h * 0.5, 0.08, W - 1.15, eg_h, mat_idx=2)
    add_box(bm_core, 0.0, -HY + 3.2, 0.72, 4.4, 0.85, 1.10, mat_idx=4, bevel=0.02)  # Empfangstresen
    add_box(bm_core, 0.0, -HY + 2.75, 0.72, 4.42, 0.06, 0.35, mat_idx=7)           # blauer Empfangsstreifen

    for sx in (-HX + 0.35, -10.0, +10.0, +HX - 0.35):
        for sy in (-HY + 0.35, +HY - 0.35):
            add_cyl(bm_core, sx, sy, 2.10, 0.18, 0.18, 4.10, segs=16, axis='Z', mat_idx=1)

    for ix in range(-20, 21, 2):
        for sy in (-HY + 0.06, +HY - 0.06):
            add_box(bm_core, float(ix), sy, 9.75, 0.09, 0.14, 11.15, mat_idx=1)
        for sy in (-HY + 0.56, +HY - 0.56):
            if abs(ix) <= 19:
                add_box(bm_core, float(ix), sy, 2.15, 0.09, 0.14, 4.05, mat_idx=1)
    for iy in range(-8, 9, 2):
        for sx in (-HX + 0.06, +HX - 0.06):
            add_box(bm_core, sx, float(iy), 9.75, 0.14, 0.09, 11.15, mat_idx=1)
        for sx in (-HX + 0.56, +HX - 0.56):
            if abs(iy) <= 7:
                add_box(bm_core, sx, float(iy), 2.15, 0.14, 0.09, 4.05, mat_idx=1)

    # Sauber auf Gehrung stossende Flachdach-Attika (keine ueberstehenden Eckbloecke!)
    add_box(bm_core, 0.0, 0.0, 15.55, L - 0.4, W - 0.4, 0.26, mat_idx=6)
    att_w = 0.44
    att_lx = L + 1.04
    att_ly = W + 1.04
    add_box(bm_core, 0.0, -(att_ly * 0.5 - att_w * 0.5), 15.78, att_lx, att_w, 0.84, mat_idx=1, bevel=0.02)
    add_box(bm_core, 0.0, +(att_ly * 0.5 - att_w * 0.5), 15.78, att_lx, att_w, 0.84, mat_idx=1, bevel=0.02)
    add_box(bm_core, -(att_lx * 0.5 - att_w * 0.5), 0.0, 15.78, att_w, att_ly - 2 * att_w, 0.84, mat_idx=1, bevel=0.02)
    add_box(bm_core, +(att_lx * 0.5 - att_w * 0.5), 0.0, 15.78, att_w, att_ly - 2 * att_w, 0.84, mat_idx=1, bevel=0.02)
    # Feiner blauer SCHAEFER-Architekturstreifen in der Attika-Fuge
    add_box(bm_core, 0.0, 0.0, 15.32, L + 1.08, W + 1.08, 0.20, mat_idx=7, bevel=0.01)

    # Verglaster Eingangsbereich mit Vordach & Pollern (-Y)
    add_box(bm_core, 0.0, -HY - 0.10, 1.85, 8.20, 1.35, 3.65, mat_idx=2)
    for sx in (-4.10, -2.05, 0.0, +2.05, +4.10):
        add_box(bm_core, sx, -HY - 0.78, 1.85, 0.10, 0.14, 3.65, mat_idx=1)
    add_box(bm_core, 0.0, -HY - 1.80, 3.92, 12.2, 3.60, 0.30, mat_idx=1, bevel=0.025)
    add_box(bm_core, 0.0, -HY - 3.62, 3.92, 12.24, 0.08, 0.32, mat_idx=7, bevel=0.01)
    add_box(bm_core, 0.0, -HY - 1.90, 3.76, 10.6, 0.24, 0.04, mat_idx=5)
    for sx in (-5.4, +5.4):
        add_cyl(bm_core, sx, -HY - 3.15, 1.95, 0.13, 0.13, 3.75, segs=18, axis='Z', mat_idx=1)
    for sx in (-0.35, +0.35):
        add_cyl(bm_core, sx, -HY - 0.86, 1.15, 0.025, 0.025, 1.10, segs=10, axis='Z', mat_idx=7)
    # 4 elegante Edelstahl-Eingangspoller vor dem Vordach
    for sx in (-4.5, -2.5, +2.5, +4.5):
        add_cyl(bm_core, sx, -HY - 3.75, 0.45, 0.065, 0.065, 0.90, segs=14, axis='Z', mat_idx=1, bevel=0.01)

    make_mesh_obj(
        "verwaltung_lochblech_kern", bm_core, col,
        mats=[mats["beton_hell"], mats["anthrazit"], mats["glas_arch"], mats["glas_spandrel"],
              mats["weiss_arch"], mats["buero_licht"], mats["flachdach_kies"], mats["blau"]]
    )

    # --- 7.2 Vorgehaengte Lochblech-Fassade & Schiebeladen (mit Laufwagen-Haltern!) ---
    mesh_cass_silber = make_lochblech_cassette_mesh(
        "verwaltung_lochblech_kassette_silber_mesh",
        w=1.94, h=3.54, thick=0.07, frame_w=0.07,
        mat_perf=mats["lochblech_silber"], mat_frame=mats["alu_eloxal"], with_brackets=True
    )
    mesh_shutter_silber = make_lochblech_cassette_mesh(
        "verwaltung_lochblech_schiebeladen_silber_mesh",
        w=1.48, h=2.56, thick=0.06, frame_w=0.06,
        mat_perf=mats["lochblech_silber"], mat_frame=mats["alu_eloxal"], with_brackets=True
    )
    mesh_shutter_anthr = make_lochblech_cassette_mesh(
        "verwaltung_lochblech_schiebeladen_anthrazit_mesh",
        w=1.48, h=2.56, thick=0.06, frame_w=0.06,
        mat_perf=mats["lochblech_anthrazit"], mat_frame=mats["anthrazit"], with_brackets=True
    )

    front_pattern = [
        "FF.SS.A..SS.K..A.SFF",
        "FFSS..K.SS..A.SS..FF",
        "FF.A.SS..K.SS..A.SFF",
    ]
    back_pattern = [
        "FF.SS..A.SS..A.SS.FF",
        "FF..SS.A..SS.A..SSFF",
        "FF.A..SS.A..SS.A..FF",
    ]
    side_pattern = [
        "FF.SS.FF",
        "FF.A.SFF",
        "FF.SS.FF",
    ]

    panel_id = 0
    for fl_idx in range(3):
        zf = z_floors[fl_idx + 1]
        z_full = zf + 1.86
        z_shut = zf + 2.34

        for side_sign, pat in ((-1.0, front_pattern[fl_idx]), (+1.0, back_pattern[fl_idx])):
            rot_z = 0.0 if side_sign < 0 else math.pi
            y_base = side_sign * (HY + 0.38)
            for col_i, code in enumerate(pat):
                if code == '.':
                    continue
                px = -19.0 + col_i * 2.0
                panel_id += 1
                if code == 'F':
                    make_instance(f"verwaltung_lochblech_p_{panel_id:03d}", mesh_cass_silber, col,
                                  loc=(px, y_base, z_full), rot=(0, 0, rot_z))
                elif code == 'S':
                    make_instance(f"verwaltung_lochblech_p_{panel_id:03d}", mesh_shutter_silber, col,
                                  loc=(px + 0.14, y_base + side_sign * 0.08, z_shut), rot=(0, 0, rot_z))
                elif code == 'A':
                    make_instance(f"verwaltung_lochblech_p_{panel_id:03d}", mesh_shutter_anthr, col,
                                  loc=(px - 0.12, y_base + side_sign * 0.11, z_shut), rot=(0, 0, rot_z))
                elif code == 'K':
                    make_instance(f"verwaltung_lochblech_p_{panel_id:03d}", mesh_shutter_silber, col,
                                  loc=(px - 0.22, y_base + side_sign * 0.22, z_shut),
                                  rot=(0, 0, rot_z + side_sign * 0.36))

        for x_sign in (-1.0, +1.0):
            rot_z = -math.pi / 2 if x_sign < 0 else math.pi / 2
            x_base = x_sign * (HX + 0.38)
            for col_i, code in enumerate(side_pattern[fl_idx]):
                if code == '.':
                    continue
                py = -7.0 + col_i * 2.0
                panel_id += 1
                if code == 'F':
                    make_instance(f"verwaltung_lochblech_p_{panel_id:03d}", mesh_cass_silber, col,
                                  loc=(x_base, py, z_full), rot=(0, 0, rot_z))
                elif code == 'S':
                    make_instance(f"verwaltung_lochblech_p_{panel_id:03d}", mesh_shutter_silber, col,
                                  loc=(x_base + x_sign * 0.08, py, z_shut), rot=(0, 0, rot_z))
                elif code == 'A':
                    make_instance(f"verwaltung_lochblech_p_{panel_id:03d}", mesh_shutter_anthr, col,
                                  loc=(x_base + x_sign * 0.10, py, z_shut), rot=(0, 0, rot_z))

    # --- 7.3 Grosser 3D-Schriftzug "SCHAEFER WERKE" auf dem Dachrand (KEIN it-systems-logo!) ---
    make_text_mesh_obj(
        "verwaltung_schriftzug_schaefer", "SCHÄFER",
        size=1.68, extrude=0.22, col=col, mat=mats["blau_schild"],
        loc=(-3.8, -HY - 0.22, H_PARAPET + 0.14), rot=(math.pi / 2, 0.0, 0.0),
        bevel=0.018, align_x='CENTER', font=font, space_char=1.05
    )
    make_text_mesh_obj(
        "verwaltung_schriftzug_werke", "WERKE",
        size=1.68, extrude=0.22, col=col, mat=mats["weiss_arch"],
        loc=(+4.4, -HY - 0.22, H_PARAPET + 0.14), rot=(math.pi / 2, 0.0, 0.0),
        bevel=0.018, align_x='CENTER', font=font, space_char=1.06
    )
    bm_sign = bmesh.new()
    add_box(bm_sign, +0.2, -HY - 0.06, H_PARAPET + 0.20, 17.6, 0.14, 0.14, mat_idx=0)
    for sx in (-8.2, -4.0, 0.0, +4.0, +8.4):
        add_box(bm_sign, sx, -HY + 0.32, H_PARAPET + 0.06, 0.10, 0.85, 0.12, mat_idx=0)
    make_mesh_obj("verwaltung_schriftzug_traeger", bm_sign, col, mats=[mats["anthrazit"]])

    # --- 7.4 Flachdach: Photovoltaik & Haustechnik (eingehaust in echtem SCHAEFER Lochblech!) ---
    bm_pv = bmesh.new()
    tilt = math.radians(16.0)
    add_box(bm_pv, 0.0, 0.0, 0.34, 1.72, 1.04, 0.04, mat_idx=0, rot_euler=(tilt, 0, 0))
    add_box(bm_pv, 0.0, 0.0, 0.335, 1.76, 1.08, 0.036, mat_idx=1, bevel=0.004, rot_euler=(tilt, 0, 0))
    for sx in (-0.65, +0.65):
        add_box(bm_pv, sx, 0.0, 0.04, 0.06, 1.00, 0.06, mat_idx=2)
        add_box(bm_pv, sx, +0.42, 0.25, 0.05, 0.05, 0.42, mat_idx=2)
        add_box(bm_pv, sx, -0.42, 0.11, 0.05, 0.05, 0.15, mat_idx=2)
    mesh_pv = finalize_bm("verwaltung_pv_modul_mesh", bm_pv,
                          mats=[mats["pv_modul"], mats["alu_eloxal"], mats["verzinkt_bau"]])

    pv_idx = 0
    for ry in (-5.2, -2.5, +0.2, +2.9, +5.4):
        for col_k in range(13):
            px = -6.5 + col_k * 1.85
            pv_idx += 1
            make_instance(f"verwaltung_pv_{pv_idx:03d}", mesh_pv, col, loc=(px, ry, 15.68))

    # Haustechnik (RLT-Geraete + Luftkanaele + Dachausstieg)
    bm_tech = bmesh.new()
    z_roof = 15.68
    add_box(bm_tech, -14.2, -2.2, z_roof + 0.95, 5.2, 2.3, 1.85, mat_idx=0, bevel=0.04)
    add_box(bm_tech, -14.2, +2.4, z_roof + 0.85, 4.6, 2.1, 1.65, mat_idx=0, bevel=0.04)
    for lx in (-15.5, -13.0):
        add_cyl(bm_tech, lx, -2.2, z_roof + 1.95, 0.62, 0.62, 0.22, segs=20, axis='Z', mat_idx=2, bevel=0.02)
        add_cyl(bm_tech, lx, +2.4, z_roof + 1.75, 0.56, 0.56, 0.22, segs=20, axis='Z', mat_idx=2, bevel=0.02)
    add_box(bm_tech, -10.5, -2.2, z_roof + 0.75, 2.2, 0.80, 0.70, mat_idx=1, bevel=0.02)
    add_box(bm_tech, -10.5, +2.4, z_roof + 0.70, 2.0, 0.75, 0.65, mat_idx=1, bevel=0.02)
    add_box(bm_tech, -10.5, +0.1, z_roof + 0.60, 0.85, 5.2, 0.68, mat_idx=1, bevel=0.02)
    add_box(bm_tech, -18.2, +5.0, z_roof + 0.55, 1.5, 1.5, 1.10, mat_idx=2, bevel=0.02)
    make_mesh_obj("verwaltung_dachtechnik", bm_tech, col,
                  mats=[mats["maschine_hell"], mats["verzinkt_bau"], mats["anthrazit"]])

    # Dach-Technik-Sichtschutz aus echten Lochblech-Kassetten (Instanzen!)
    mesh_roof_screen = make_lochblech_cassette_mesh(
        "verwaltung_dach_lochblech_mesh", w=2.12, h=2.15, thick=0.06, frame_w=0.07,
        mat_perf=mats["lochblech_anthrazit"], mat_frame=mats["anthrazit"], with_brackets=False
    )
    sc_id = 0
    for ix in range(4):
        sx = -16.8 + ix * 2.18
        for sy, rz in ((-4.8, 0.0), (+4.8, math.pi)):
            sc_id += 1
            make_instance(f"verwaltung_technik_schirm_{sc_id:02d}", mesh_roof_screen, col,
                          loc=(sx, sy, z_roof + 1.10), rot=(0, 0, rz))
    for iy in range(4):
        sy = -3.3 + iy * 2.20
        for sx, rz in ((-17.9, -math.pi / 2), (-9.1, math.pi / 2)):
            sc_id += 1
            make_instance(f"verwaltung_technik_schirm_{sc_id:02d}", mesh_roof_screen, col,
                          loc=(sx, sy, z_roof + 1.10), rot=(0, 0, rz))

    return col


# ------------------------------------------------------------------------------
# 8. SAMMLUNG `werk_aussen` (PFOERTNERHAUS, SCHRANKE, LKW-PARKPLAETZE, FAHNEN, ZAUN)
# ------------------------------------------------------------------------------

def build_collection_werk_aussen(mats, font):
    col = make_collection("werk_aussen")

    # --- 8.1 Pfoertnerhaus mit Ueberdachung & Einfahrtsspur ---
    g_pfoertner = make_empty("pfoertnerhaus", col, loc=(-1.5, 0.0, 0.0))
    bm_pf = bmesh.new()
    # Slots: 0 = Sandwich hellgrau, 1 = Anthrazit, 2 = Glas Arch, 3 = SCHAEFER-Blau,
    #        4 = Beton hell, 5 = Holz, 6 = HMI, 7 = Flachdach Kies, 8 = Asphalt Spur, 9 = Markierung Weiss
    add_box(bm_pf, 0.0, 0.0, 0.08, 6.8, 4.2, 0.16, mat_idx=4, bevel=0.02)
    # Zufahrtsspur Asphalt neben dem Pfoertnerhaus unter dem Vordach
    add_box(bm_pf, +5.1, 0.0, 0.015, 4.8, 12.0, 0.03, mat_idx=8, bevel=0.008)
    add_box(bm_pf, +5.1, -3.5, 0.034, 4.0, 0.25, 0.006, mat_idx=9)  # Haltelinie
    # Pfoertner-Korpus
    add_box(bm_pf, 0.0, 0.0, 0.42, 6.2, 3.6, 0.52, mat_idx=3, bevel=0.015)
    add_box(bm_pf, 0.0, 0.0, 0.88, 6.2, 3.6, 0.42, mat_idx=0, bevel=0.015)
    # Panorama-Verglasung
    add_box(bm_pf, 0.0, -1.72, 1.92, 5.9, 0.06, 1.60, mat_idx=2)
    add_box(bm_pf, 0.0, +1.72, 1.92, 5.9, 0.06, 1.60, mat_idx=2)
    add_box(bm_pf, -3.02, 0.0, 1.92, 0.06, 3.3, 1.60, mat_idx=2)
    add_box(bm_pf, +3.02, 0.0, 1.92, 0.06, 3.3, 1.60, mat_idx=2)
    for sx in (-3.05, -1.0, +1.0, +3.05):
        for sy in (-1.76, +1.76):
            add_box(bm_pf, sx, sy, 1.92, 0.12, 0.12, 1.66, mat_idx=1)
    # Innenleben (Rueckwand, Schreibtisch, 2 Monitore)
    add_box(bm_pf, -1.6, +0.95, 1.55, 2.2, 1.0, 2.75, mat_idx=0)
    add_box(bm_pf, +0.9, -0.85, 0.78, 3.4, 0.90, 0.06, mat_idx=5)
    add_box(bm_pf, +0.3, -1.05, 1.06, 0.56, 0.05, 0.36, mat_idx=6)
    add_box(bm_pf, +1.1, -1.05, 1.06, 0.56, 0.05, 0.36, mat_idx=6)
    # Dach mit Kiesmulde oben & sauberer SCHAEFER-Blau Umlaufblende an den 4 Kanten!
    add_box(bm_pf, +2.0, 0.0, 3.12, 11.4, 5.4, 0.42, mat_idx=1, bevel=0.025)
    add_box(bm_pf, +2.0, 0.0, 3.36, 10.6, 4.6, 0.12, mat_idx=7)  # Dachkies-Flaeche oben
    # 4 umlaufende blaue Attikablenden
    add_box(bm_pf, +2.0, -2.72, 3.38, 11.50, 0.14, 0.34, mat_idx=3, bevel=0.015)
    add_box(bm_pf, +2.0, +2.72, 3.38, 11.50, 0.14, 0.34, mat_idx=3, bevel=0.015)
    add_box(bm_pf, -3.72, 0.0, 3.38, 0.14, 5.46, 0.34, mat_idx=3, bevel=0.015)
    add_box(bm_pf, +7.72, 0.0, 3.38, 0.14, 5.46, 0.34, mat_idx=3, bevel=0.015)
    for sy in (-2.2, +2.2):
        add_cyl(bm_pf, +7.35, sy, 1.50, 0.13, 0.13, 3.00, segs=16, axis='Z', mat_idx=1)

    make_mesh_obj(
        "werk_aussen_pfoertnerhaus_bau", bm_pf, col,
        mats=[mats["sandwich"], mats["anthrazit"], mats["glas_arch"], mats["blau"],
              mats["beton_hell"], mats["holz"], mats["hmi"], mats["flachdach_kies"],
              mats["asphalt"], mats["mark_weiss"]],
        parent=g_pfoertner
    )
    make_text_mesh_obj(
        "werk_aussen_pfoertner_schrift", "SCHÄFER",
        size=0.34, extrude=0.04, col=col, mat=mats["weiss_arch"],
        loc=(+2.0, -2.81, 3.24), rot=(math.pi / 2, 0.0, 0.0),
        bevel=0.004, align_x='CENTER', font=font, parent=g_pfoertner
    )

    # Schranke Einfahrt + Sprechsaeule + Ampel + Poller
    g_schranke = make_empty("schranke_einfahrt", col, loc=(+2.2, -2.0, 0.0))
    bm_sch_base = bmesh.new()
    add_box(bm_sch_base, 0.0, 0.0, 0.56, 0.44, 0.38, 1.12, mat_idx=0, bevel=0.025)
    add_box(bm_sch_base, 0.0, 0.0, 1.14, 0.48, 0.42, 0.08, mat_idx=1, bevel=0.01)
    add_box(bm_sch_base, 0.0, 0.0, 0.06, 0.56, 0.50, 0.12, mat_idx=1, bevel=0.01)
    add_box(bm_sch_base, +4.40, 0.0, 0.48, 0.10, 0.10, 0.96, mat_idx=1)
    add_box(bm_sch_base, +4.40, 0.0, 0.96, 0.16, 0.22, 0.08, mat_idx=3)
    # Lkw-/Pkw-Sprechsaeule + kleine Einfahrts-Ampel
    add_box(bm_sch_base, -0.35, -1.80, 1.25, 0.22, 0.22, 2.50, mat_idx=1, bevel=0.015)
    add_box(bm_sch_base, +0.05, -1.80, 1.95, 0.56, 0.18, 0.34, mat_idx=0, bevel=0.01)
    add_box(bm_sch_base, +0.05, -1.80, 1.15, 0.56, 0.18, 0.34, mat_idx=0, bevel=0.01)
    add_box(bm_sch_base, -0.35, -1.94, 2.58, 0.22, 0.14, 0.42, mat_idx=1, bevel=0.01)  # Ampelgehaeuse
    add_cyl(bm_sch_base, -0.35, -2.02, 2.68, 0.06, 0.06, 0.04, segs=12, axis='Y', mat_idx=3)  # Rotlicht
    for py in (-0.65, +0.65):
        add_cyl(bm_sch_base, -0.55, py, 0.48, 0.08, 0.08, 0.96, segs=14, axis='Z', mat_idx=2, bevel=0.01)
    make_mesh_obj(
        "werk_aussen_schranke_sockel", bm_sch_base, col,
        mats=[mats["blau"], mats["anthrazit"], mats["warn_streifen"], mats["warn_rot"]],
        parent=g_schranke
    )

    bm_arm = bmesh.new()
    add_box(bm_arm, +2.35, 0.0, 0.0, 4.70, 0.07, 0.11, mat_idx=0, bevel=0.01)
    add_box(bm_arm, +2.35, 0.0, -0.26, 4.20, 0.02, 0.04, mat_idx=1)
    for px in (0.6, 1.3, 2.0, 2.7, 3.4, 4.1):
        add_box(bm_arm, px, 0.0, -0.14, 0.025, 0.02, 0.28, mat_idx=1)
    make_mesh_obj(
        "schranke_arm_einfahrt", bm_arm, col,
        mats=[mats["schranke_streifen"], mats["alu_eloxal"]],
        loc=(0.0, 0.0, 0.96), rot=(0.0, -0.08, 0.0), parent=g_schranke
    )

    # --- 8.2 3 Fahnenmasten mit leicht wehenden weissen Fahnen & blauem SCHAEFER-Zeichen ---
    g_fahnen = make_empty("fahnenmasten", col, loc=(-11.5, -5.5, 0.0))
    bm_mast = bmesh.new()
    add_cyl(bm_mast, 0.0, 0.0, 0.08, 0.24, 0.22, 0.16, segs=18, axis='Z', mat_idx=1, bevel=0.01)
    add_cyl(bm_mast, 0.0, 0.0, 4.55, 0.085, 0.045, 8.95, segs=18, axis='Z', mat_idx=0)
    add_cyl(bm_mast, 0.0, 0.0, 9.08, 0.09, 0.04, 0.14, segs=16, axis='Z', mat_idx=0)
    add_cyl(bm_mast, +0.78, 0.0, 8.85, 0.024, 0.024, 1.56, segs=10, axis='X', mat_idx=0)
    mesh_mast = finalize_bm("werk_aussen_fahnenmast_mesh", bm_mast, mats=[mats["alu_eloxal"], mats["beton_hell"]])

    def build_waving_flag_mesh(name: str, phase: float):
        bm_f = bmesh.new()
        nx, nz = 20, 30
        fw, fh = 1.48, 3.70
        verts = []
        for iz in range(nz + 1):
            row = []
            v_norm = iz / nz
            z_pos = 8.83 - (1.0 - v_norm) * fh
            for ix in range(nx + 1):
                u_norm = ix / nx
                x_pos = 0.07 + u_norm * fw
                amp = 0.16 * (0.30 + 0.70 * u_norm) * (1.0 - 0.85 * (v_norm ** 2))
                y_wave = amp * math.sin(u_norm * 4.5 + (1.0 - v_norm) * 3.0 + phase)
                y_drift = 0.14 * (1.0 - v_norm) * u_norm
                row.append(bm_f.verts.new((x_pos, y_wave + y_drift, z_pos)))
            verts.append(row)

        uv = bm_f.loops.layers.uv.verify()
        for iz in range(nz):
            for ix in range(nx):
                f = bm_f.faces.new([verts[iz][ix], verts[iz][ix + 1], verts[iz + 1][ix + 1], verts[iz + 1][ix]])
                f.smooth = True
                f.material_index = 0
                for lp, c in zip(f.loops, [
                    (ix / nx, iz / nz), ((ix + 1) / nx, iz / nz),
                    ((ix + 1) / nx, (iz + 1) / nz), (ix / nx, (iz + 1) / nz)
                ]):
                    lp[uv].uv = c

        bm_f.normal_update()
        mesh = bpy.data.meshes.new(name)
        bm_f.to_mesh(mesh)
        bm_f.free()
        mesh.materials.append(mats["fahne"])
        mesh.update()
        return mesh

    mesh_flag = build_waving_flag_mesh("werk_aussen_fahne_mesh", phase=0.0)
    for i, (fx, rot_z) in enumerate([(-3.2, 0.08), (0.0, 0.16), (+3.2, 0.04)], 1):
        make_instance(f"werk_aussen_fahnenmast_{i:02d}", mesh_mast, col, loc=(fx, 0.0, 0.0), parent=g_fahnen)
        make_instance(f"werk_aussen_fahne_{i:02d}", mesh_flag, col, loc=(fx, 0.0, 0.0),
                      rot=(0.0, 0.0, rot_z), parent=g_fahnen)

    # --- 8.3 Stabgitterzaun-Segment (exakt 10,0 m, 4 Felder a 2,50 m) ---
    g_zaun = make_empty("zaun_segment_10m", col, loc=(-11.0, +6.5, 0.0))
    bm_zp = bmesh.new()
    pan_w, pan_h, z_bot = 2.44, 2.02, 0.10
    for k in range(11):
        zz = z_bot + k * (pan_h / 10.0)
        add_box(bm_zp, 0.0, -0.014, zz, pan_w, 0.011, 0.011, mat_idx=0)
        add_box(bm_zp, 0.0, +0.014, zz, pan_w, 0.011, 0.011, mat_idx=0)
    for k in range(21):
        xx = -pan_w * 0.5 + k * (pan_w / 20.0)
        add_box(bm_zp, xx, 0.0, z_bot + pan_h * 0.5, 0.011, 0.011, pan_h + 0.05, mat_idx=0)
    mesh_zpanel = finalize_bm("werk_aussen_zaun_matte_mesh", bm_zp, mats=[mats["anthrazit"]])

    bm_zpost = bmesh.new()
    add_box(bm_zpost, 0.0, 0.0, 1.10, 0.070, 0.055, 2.20, mat_idx=0, bevel=0.005)
    add_box(bm_zpost, 0.0, 0.0, 2.215, 0.084, 0.068, 0.03, mat_idx=0)
    add_box(bm_zpost, 0.0, 0.0, 0.04, 0.24, 0.24, 0.08, mat_idx=1, bevel=0.01)
    # Klemmplaettchen entlang des Pfostens
    for kz in (0.35, 0.85, 1.35, 1.85):
        add_box(bm_zpost, 0.0, -0.032, kz, 0.082, 0.016, 0.045, mat_idx=2)
    mesh_zpost = finalize_bm("werk_aussen_zaun_pfosten_mesh", bm_zpost,
                             mats=[mats["anthrazit"], mats["beton_hell"], mats["alu_eloxal"]])

    for i in range(4):
        make_instance(f"werk_aussen_zaun_matte_{i + 1:02d}", mesh_zpanel, col,
                      loc=(-3.75 + i * 2.50, 0.0, 0.0), parent=g_zaun)
    for i in range(5):
        make_instance(f"werk_aussen_zaun_pfosten_{i + 1:02d}", mesh_zpost, col,
                      loc=(-5.0 + i * 2.50, 0.0, 0.0), parent=g_zaun)

    # --- 8.4 Lkw-Parkplaetze (Markierung: 3 Stellplaetze 3,6 x 16,5 m + Nummern + Schild) ---
    g_park = make_empty("lkw_parkplaetze", col, loc=(+12.2, 0.0, 0.0))
    bm_pk = bmesh.new()
    add_box(bm_pk, 0.0, 0.0, 0.015, 12.4, 18.0, 0.03, mat_idx=0, bevel=0.008)
    # Beton-Bordsteine links, rechts, hinten
    add_box(bm_pk, 0.0, +9.05, 0.06, 12.6, 0.16, 0.12, mat_idx=2, bevel=0.015)
    add_box(bm_pk, +6.25, 0.0, 0.06, 0.16, 18.2, 0.12, mat_idx=2, bevel=0.015)
    z_l = 0.034
    for sx in (-5.40, -1.80, +1.80, +5.40):
        add_box(bm_pk, sx, 0.0, z_l, 0.15, 16.50, 0.008, mat_idx=1)
    add_box(bm_pk, 0.0, +8.25, z_l, 10.95, 0.15, 0.008, mat_idx=1)
    for cx in (-3.60, 0.0, +3.60):
        add_box(bm_pk, cx, -6.2, z_l, 0.24, 2.20, 0.008, mat_idx=1)
        add_box(bm_pk, cx - 0.28, -5.1, z_l, 0.22, 0.90, 0.008, mat_idx=1, rot_euler=(0, 0, -0.65))
        add_box(bm_pk, cx + 0.28, -5.1, z_l, 0.22, 0.90, 0.008, mat_idx=1, rot_euler=(0, 0, +0.65))
        add_box(bm_pk, cx, +7.25, 0.11, 2.60, 0.28, 0.18, mat_idx=2, bevel=0.03)
    # Lkw-Parkplatz-Schild vorne
    add_cyl(bm_pk, -5.85, -8.35, 1.45, 0.04, 0.04, 2.90, segs=12, axis='Z', mat_idx=4)
    add_box(bm_pk, -5.85, -8.35, 2.60, 1.05, 0.06, 1.00, mat_idx=3, bevel=0.015)

    make_mesh_obj(
        "werk_aussen_lkw_parkplaetze_flaeche", bm_pk, col,
        mats=[mats["asphalt"], mats["mark_weiss"], mats["beton_hell"], mats["blau"], mats["verzinkt_bau"]],
        parent=g_park
    )
    make_text_mesh_obj(
        "werk_aussen_lkw_schild_text", "P LKW",
        size=0.30, extrude=0.02, col=col, mat=mats["weiss_arch"],
        loc=(-5.85, -8.39, 2.48), rot=(math.pi / 2, 0.0, 0.0),
        bevel=0.003, align_x='CENTER', font=font, parent=g_park
    )
    for idx_b, cx in enumerate((-3.60, 0.0, +3.60), 1):
        make_text_mesh_obj(
            f"werk_aussen_lkw_nr_{idx_b:02d}", f"LKW {idx_b}",
            size=0.72, extrude=0.008, col=col, mat=mats["mark_weiss"],
            loc=(cx, +4.2, 0.035), rot=(0.0, 0.0, 0.0),
            bevel=0.0, align_x='CENTER', font=font, parent=g_park
        )

    return col


# ------------------------------------------------------------------------------
# 9. RENDERING & SPEICHERN
# ------------------------------------------------------------------------------

def setup_cycles_metal(samples=RENDER_SAMPLES):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    if hasattr(prefs, 'kernel_optimization_level'):
        prefs.kernel_optimization_level = 'OFF'
    prefs.get_devices()
    has_gpu = False
    for d in prefs.devices:
        if d.type == 'METAL':
            d.use = True
            has_gpu = True
        else:
            d.use = False
    scene.cycles.device = 'GPU' if has_gpu else 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.018
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 8
    scene.cycles.transparent_max_bounces = 16
    scene.render.resolution_x = RENDER_W
    scene.render.resolution_y = RENDER_H
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    # Ausgewogene ArchViz-Belichtung fuer physischen Nishita-Himmel (keine ausgefressenen Lichter!)
    scene.view_settings.exposure = -2.75


def setup_preview_world_nishita():
    world = bpy.context.scene.world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.75
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = 'NISHITA'
    sky.sun_disc = True
    sky.sun_size = math.radians(0.65)
    sky.sun_intensity = 0.95
    sky.sun_elevation = math.radians(33.0)
    sky.sun_rotation = math.radians(140.0)  # Sued-West/Sued-Ost Sonne fuer plastische Fassadenschatten
    sky.altitude = 320.0
    sky.air_density = 1.25
    sky.dust_density = 1.05
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def point_camera_at(cam_obj, loc, target, lens=42.0):
    cam_obj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    rot_quat = direction.to_track_quat('-Z', 'Y')
    cam_obj.rotation_euler = rot_quat.to_euler()
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 0.2
    cam_obj.data.clip_end = 2500.0


def set_collection_visibility(target_cols, all_asset_cols):
    for name, col in all_asset_cols.items():
        hide = name not in target_cols
        col.hide_render = hide
        col.hide_viewport = hide


def set_roof_hidden(roof_empty_name: str, hide: bool):
    root = bpy.data.objects.get(roof_empty_name)
    if root is None:
        return
    stack = [root]
    while stack:
        o = stack.pop()
        o.hide_render = hide
        o.hide_viewport = hide
        stack.extend(o.children)


def render_previews(all_asset_cols, hilfe_col, only_filter=None):
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    setup_cycles_metal(RENDER_SAMPLES)
    setup_preview_world_nishita()

    # Realistischer neutral-dunkler Werksgelaende-Asphaltboden in _hilfe (fuer klaren Kontrast zu hellen Fassaden & Fahnen!)
    bm_g = bmesh.new()
    add_box(bm_g, 0.0, 0.0, -0.10, 600.0, 600.0, 0.20, mat_idx=0)
    m_ground = bpy.data.materials.new("_hilfe_boden")
    m_ground.use_nodes = True
    nt = m_ground.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 0.45
    n.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    mix_g = nt.nodes.new("ShaderNodeMix")
    mix_g.data_type = 'RGBA'
    mix_g.inputs["A"].default_value = hex_col("#4E555C")
    mix_g.inputs["B"].default_value = hex_col("#626A72")
    nt.links.new(n.outputs["Fac"], mix_g.inputs["Factor"])
    nt.links.new(mix_g.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.84
    ground_obj = make_mesh_obj("_hilfe_boden", bm_g, hilfe_col, mats=[m_ground])

    cam_data = bpy.data.cameras.new("_hilfe_kamera")
    cam_obj = bpy.data.objects.new("_hilfe_kamera", cam_data)
    link_obj(cam_obj, hilfe_col)
    bpy.context.scene.camera = cam_obj

    shots = [
        # werk_halle: Luftbild 45 deg mit Dach (komplette Halle inkl. +X Rampen & -Y Logo) + Nahbild 55 deg ohne Dach + Innendetail
        ("werk_halle_luft_mit_dach.png", ["werk_halle"], None,
         (78.0, -92.0, 74.0), (2.0, 0.0, 5.5), 40.0),
        ("werk_halle_nah_ohne_dach.png", ["werk_halle"], "dach_werk_halle",
         (36.0, -52.0, 58.0), (1.0, -1.0, 3.0), 34.0),
        ("werk_halle_innen_detail.png", ["werk_halle"], "dach_werk_halle",
         (-20.0, -34.0, 29.0), (-5.0, 2.0, 2.0), 35.0),

        # stahl_service: Luftbild 45 deg mit Dach (inkl. ueberdachte Coil-Verladung!) + Nahbild 55 deg ohne Dach
        ("stahl_service_luft_mit_dach.png", ["stahl_service"], None,
         (72.0, -82.0, 66.0), (1.0, 0.0, 6.0), 40.0),
        ("stahl_service_nah_ohne_dach.png", ["stahl_service"], "dach_stahl_service",
         (36.0, -50.0, 56.0), (-3.0, 0.0, 3.0), 34.0),

        # verwaltung_lochblech: Luftbild 45 deg + architektonische ~30 m Nahansicht (Lochbild + Eingang + Dachschriftzug!)
        ("verwaltung_lochblech_luft.png", ["verwaltung_lochblech"], None,
         (36.0, -44.0, 35.0), (0.0, 0.0, 8.0), 44.0),
        ("verwaltung_lochblech_nah.png", ["verwaltung_lochblech"], None,
         (13.5, -34.0, 9.5), (0.0, -8.0, 8.8), 44.0),

        # Einzelteile mit sauberem Rand & Bodenschatten
        ("coil.png", ["coil"], None,
         (3.1, -3.3, 2.15), (0.0, 0.0, 0.78), 52.0),
        ("blechpaket.png", ["blechpaket"], None,
         (3.3, -3.2, 1.80), (0.0, 0.0, 0.20), 52.0),

        # werk_aussen: alle 4 Gruppen (Fahnen, Zaun 10 m, Pfoertnerhaus+Schranke, 3 Lkw-Parkplaetze) voll im Bild
        ("werk_aussen.png", ["werk_aussen"], None,
         (24.0, -36.0, 22.0), (0.5, 0.0, 2.5), 38.0),
    ]

    for fname, cols, hide_roof, cloc, ctgt, lens in shots:
        if only_filter and not any(tok in fname for tok in only_filter):
            continue
        set_collection_visibility(cols, all_asset_cols)
        set_roof_hidden("dach_werk_halle", hide_roof == "dach_werk_halle")
        set_roof_hidden("dach_stahl_service", hide_roof == "dach_stahl_service")
        point_camera_at(cam_obj, cloc, ctgt, lens=lens)
        out_path = VORSCHAU_DIR / fname
        bpy.context.scene.render.filepath = str(out_path)
        print(f"[RENDER] {fname} ...")
        bpy.ops.render.render(write_still=True)

    set_collection_visibility(list(all_asset_cols.keys()), all_asset_cols)
    set_roof_hidden("dach_werk_halle", False)
    set_roof_hidden("dach_stahl_service", False)
    bpy.data.objects.remove(ground_obj, do_unlink=True)


def main():
    args = []
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
    skip_renders = "--skip-renders" in args
    only_filter = [a.split("=", 1)[1] for a in args if a.startswith("--only=")]

    random.seed(SEED)
    clear_scene()

    if not FONT_OPENSANS_PATH.exists():
        raise FileNotFoundError(f"Schriftart nicht gefunden: {FONT_OPENSANS_PATH}")
    font = bpy.data.fonts.load(str(FONT_OPENSANS_PATH))

    mats = build_materials()

    col_coil, mesh_coil_ref = build_collection_coil(mats)
    col_bp, mesh_bp_ref = build_collection_blechpaket(mats)
    mesh_gitterbox = build_gitterbox_mesh("shared_gitterbox_mesh", mats)
    mesh_stapler = build_gabelstapler_mesh("shared_gabelstapler_mesh", mats)

    col_halle = build_collection_werk_halle(mats, font, mesh_gitterbox, mesh_stapler, mesh_bp_ref)
    col_emw = build_collection_stahl_service(mats, font, mesh_coil_ref, mesh_bp_ref)
    col_verw = build_collection_verwaltung_lochblech(mats, font)
    col_aussen = build_collection_werk_aussen(mats, font)

    hilfe_col = make_collection("_hilfe")

    all_asset_cols = {
        "werk_halle": col_halle,
        "stahl_service": col_emw,
        "coil": col_coil,
        "blechpaket": col_bp,
        "verwaltung_lochblech": col_verw,
        "werk_aussen": col_aussen,
    }

    for fnt in list(bpy.data.fonts):
        if fnt.users == 0:
            bpy.data.fonts.remove(fnt)

    bpy.ops.file.pack_all()

    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
    print(f"[SAVED] {OUT_BLEND}")

    if not skip_renders:
        render_previews(all_asset_cols, hilfe_col, only_filter=only_filter or None)


if __name__ == "__main__":
    main()
