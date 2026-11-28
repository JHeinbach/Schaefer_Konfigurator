# =====================================================================
# SCHÄFER Produktwelt – 3D-Bausteine Branchen (Brauerei & Chemiepark)
# ---------------------------------------------------------------------
# Inhalt
#   1. Pfade, Konstanten, Farben und Zufalls-Seed
#   2. Geometrie-, Bevel- und Instanz-Helfer (Blender 4.5 LTS)
#   3. Physikalisch plausible Materialien (Edelstahl, Klinker, Kupfer, ...)
#   4. Produkt 1 & 2: Edelstahl-KEG 50 l (`keg`) & Palette (`keg_palette`)
#   5. Produkt 3 & 4: Edelstahl-IBC 1000 l (`ibc`) & Stapel (`ibc_stapel`)
#   6. Bezirk Brauerei (`brauerei`) mit Sudhaus, ZKG-Tanks, KEG-Halle (`dach_keghalle`)
#   7. Baustein Biergarten (`biergarten`) mit Ausschank, Bierbänken, Schirmen
#   8. Bezirk Chemiepark (`chemiepark`) mit Stahlgerüst, Tanklager, Abfüllhalle (`dach_abfuellhalle`)
#   9. Vorschaubilder (Cycles 1600 × 1000, Studio & Luftbild/Aufschnitt) und Speichern
#
# Aufruf headless:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
#       --python welt/blender/assets/branchen/branchen.py
# =====================================================================

import math
import os
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# ---------- 1. Pfade, Konstanten & Seed ----------

SCRIPT_PATH = Path(__file__).resolve()
OUT_DIR = SCRIPT_PATH.parent
BLEND_OUT = OUT_DIR / "branchen.blend"
PREVIEW_DIR = OUT_DIR / "vorschau"
REPO_LIVE_DIR = SCRIPT_PATH.parents[4]  # schaefer-konfigurator-live/
IMG_DIR = REPO_LIVE_DIR / "public" / "assets" / "img"
LOGO_ZEICHEN = IMG_DIR / "schaefer-zeichen-180.png"

SEED = 20261127
RNG = random.Random(SEED)

COLLECTIONS_EXPECTED = [
    "keg",
    "keg_palette",
    "ibc",
    "ibc_stapel",
    "brauerei",
    "biergarten",
    "chemiepark",
]


def srgb_to_linear(c):
    """Wandelt eine sRGB-Komponente [0..1] in lineares RGB um."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str, alpha=1.0):
    """Wandelt #RRGGBB (sRGB) in lineares Blender-RGBA um."""
    s = hex_str.lstrip("#")
    r = srgb_to_linear(int(s[0:2], 16) / 255.0)
    g = srgb_to_linear(int(s[2:4], 16) / 255.0)
    b = srgb_to_linear(int(s[4:6], 16) / 255.0)
    return (r, g, b, alpha)


# ---------- 2. Szene, Sammlungen & Geometrie-Helfer ----------


def clear_scene():
    """Leert die Factory-Startup-Szene vollständig."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_collection(name, parent=None):
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(mesh, smooth=True):
    if mesh.polygons:
        mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))


def assign_materials(mesh, mats):
    if not isinstance(mats, (list, tuple)):
        mats = [mats]
    for m in mats:
        if m is not None:
            mesh.materials.append(m)


def add_bevel_and_normals(obj, width=0.015, segments=2, angle_deg=30.0, weighted=True):
    """Fügt sauberen Kanten-Bevel und gewichtete Normalen für Architektur-Glanzkanten hinzu."""
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.affect = "EDGES"
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(angle_deg)
    bev.width = width
    bev.segments = segments
    bev.use_clamp_overlap = True
    bev.miter_outer = "MITER_ARC"
    if weighted:
        wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        wn.mode = "FACE_AREA"
        wn.weight = 50
        wn.keep_sharp = False
    set_smooth(obj.data, True)


def bm_to_obj(bm, name, col, mats=None, smooth=True, bevel=None, bevel_seg=2,
              location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), parent=None,
              weighted=True):
    """Konvertiert ein BMesh sauber in ein Objekt, weist Materialien und Bevel zu."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh, smooth)
    if mats is not None:
        assign_materials(mesh, mats)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    link_obj(obj, col)
    if parent is not None:
        obj.parent = parent
    if bevel is not None and bevel > 0.0:
        add_bevel_and_normals(obj, width=bevel, segments=bevel_seg, weighted=weighted)
    return obj


def bm_add_box(bm, center, size, mat_idx=0, rot_euler=None):
    """Fügt einen Quader mit Mittelpunkt `center` und Maßen `size=(sx,sy,sz)` ins BMesh ein."""
    sx, sy, sz = size
    mat = Matrix.Translation(Vector(center))
    if rot_euler is not None:
        mat = mat @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    mat = mat @ Matrix.Diagonal((sx, sy, sz, 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = set(res["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return res["verts"]


def bm_add_box_bounds(bm, x0, x1, y0, y1, z0, z1, mat_idx=0):
    """Quader aus exakten Achs-Grenzen (x0..x1, y0..y1, z0..z1)."""
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y0 + y1)
    cz = 0.5 * (z0 + z1)
    return bm_add_box(bm, (cx, cy, cz), (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), mat_idx=mat_idx)


def bm_add_cyl(bm, center, radius, height, segments=24, mat_idx=0, rot_euler=None,
               cap_ends=True, radius_top=None):
    """Fügt einen Zylinder (oder Kegelstumpf) mit Mittelpunkt `center` ins BMesh ein."""
    r1 = radius
    r2 = radius if radius_top is None else radius_top
    mat = Matrix.Translation(Vector(center))
    if rot_euler is not None:
        mat = mat @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segments,
        radius1=r1,
        radius2=r2,
        depth=height,
        matrix=mat,
    )
    verts = set(res["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return res["verts"]


def bm_add_pipe(bm, p0, p1, radius, segments=16, mat_idx=0, cap_ends=True):
    """Erzeugt ein gerades Rohrstück exakt zwischen p0 und p1."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-6:
        return []
    mid = 0.5 * (v0 + v1)
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    mat = Matrix.Translation(mid) @ quat.to_matrix().to_4x4()
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=length,
        matrix=mat,
    )
    verts = set(res["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return res["verts"]


def bm_add_pipe_run(bm, points, radius, segments=14, mat_idx=0, add_elbows=True, flange_every=0):
    """Erzeugt eine zusammenhängende Rohrleitung mit glatten Bogenkugeln/Flanschen."""
    pts = [Vector(p) for p in points]
    for i in range(len(pts) - 1):
        bm_add_pipe(bm, pts[i], pts[i + 1], radius, segments=segments, mat_idx=mat_idx, cap_ends=True)
        if flange_every > 0:
            seg_len = (pts[i + 1] - pts[i]).length
            if seg_len > flange_every:
                n_fl = int(seg_len // flange_every)
                d = (pts[i + 1] - pts[i]).normalized()
                for k in range(1, n_fl + 1):
                    fp = pts[i] + d * (k * flange_every)
                    if (pts[i + 1] - fp).length > radius * 2.5:
                        bm_add_pipe(bm, fp - d * 0.03, fp + d * 0.03, radius * 1.42,
                                    segments=segments, mat_idx=mat_idx, cap_ends=True)
    if add_elbows:
        for p in pts[1:-1]:
            res = bmesh.ops.create_uvsphere(
                bm, u_segments=segments, v_segments=max(6, segments // 2),
                radius=radius * 1.03, matrix=Matrix.Translation(p)
            )
            verts = set(res["verts"])
            for f in bm.faces:
                if all(v in verts for v in f.verts):
                    f.material_index = mat_idx


def bm_add_lathe(bm, profile_rz, segments=64, mat_idx=0, cap_bottom=False, cap_top=False,
                 z_offset=0.0, center_xy=(0.0, 0.0)):
    """Drehkörper (Lathe) um die Z-Achse aus einer Liste von (radius, z)-Punkten."""
    cx, cy = center_xy
    rings = []
    for r, z in profile_rz:
        if r <= 1e-6:
            v = bm.verts.new((cx, cy, z + z_offset))
            rings.append([v])
        else:
            ring = []
            for i in range(segments):
                ang = 2.0 * math.pi * i / segments
                x = cx + r * math.cos(ang)
                y = cy + r * math.sin(ang)
                ring.append(bm.verts.new((x, y, z + z_offset)))
            rings.append(ring)

    for k in range(len(rings) - 1):
        r0 = rings[k]
        r1 = rings[k + 1]
        if len(r0) == 1 and len(r1) > 1:
            v0 = r0[0]
            for i in range(segments):
                ni = (i + 1) % segments
                try:
                    f = bm.faces.new((v0, r1[ni], r1[i]))
                    f.material_index = mat_idx
                except ValueError:
                    pass
        elif len(r0) > 1 and len(r1) == 1:
            v1 = r1[0]
            for i in range(segments):
                ni = (i + 1) % segments
                try:
                    f = bm.faces.new((r0[i], r0[ni], v1))
                    f.material_index = mat_idx
                except ValueError:
                    pass
        elif len(r0) > 1 and len(r1) > 1:
            for i in range(segments):
                ni = (i + 1) % segments
                try:
                    f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
                    f.material_index = mat_idx
                except ValueError:
                    pass

    if cap_bottom and len(rings[0]) > 2:
        try:
            f = bm.faces.new(list(reversed(rings[0])))
            f.material_index = mat_idx
        except ValueError:
            pass
    if cap_top and len(rings[-1]) > 2:
        try:
            f = bm.faces.new(rings[-1])
            f.material_index = mat_idx
        except ValueError:
            pass
    return rings


def make_empty(name, col, location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0),
               parent=None, abnehmbar=False):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "PLAIN_AXES"
    empty.empty_display_size = 1.0
    empty.location = location
    empty.rotation_euler = rotation
    link_obj(empty, col)
    if parent is not None:
        empty.parent = parent
    if abnehmbar:
        empty["abnehmbar"] = True
    return empty


def add_collection_instance(name, src_col, dst_col, location=(0.0, 0.0, 0.0),
                            rotation=(0.0, 0.0, 0.0), parent=None):
    """Instanziiert eine ganze Sammlung als Collection Instance (null extra Dreiecke)."""
    inst = bpy.data.objects.new(name, None)
    inst.instance_type = "COLLECTION"
    inst.instance_collection = src_col
    inst.empty_display_size = 0.2
    inst.location = location
    inst.rotation_euler = rotation
    link_obj(inst, dst_col)
    if parent is not None:
        inst.parent = parent
    return inst


def add_mesh_instance(name, mesh_data, dst_col, location=(0.0, 0.0, 0.0),
                      rotation=(0.0, 0.0, 0.0), parent=None, bevel_from=None):
    """Erzeugt ein verknüpftes Mesh-Duplikat (object.data geteilt)."""
    obj = bpy.data.objects.new(name, mesh_data)
    obj.location = location
    obj.rotation_euler = rotation
    link_obj(obj, dst_col)
    if parent is not None:
        obj.parent = parent
    if bevel_from is not None:
        for mod in bevel_from.modifiers:
            m = obj.modifiers.new(mod.name, mod.type)
            for prop in ("affect", "limit_method", "angle_limit", "width",
                         "segments", "use_clamp_overlap", "miter_outer",
                         "mode", "weight", "keep_sharp"):
                if hasattr(mod, prop) and hasattr(m, prop):
                    setattr(m, prop, getattr(mod, prop))
    return obj


def add_logo_plaque(name, col, center, width, height, normal_axis="-Y",
                    mat_plate=None, mat_logo=None, parent=None, thickness=0.025):
    """Erzeugt ein sauberes SCHÄFER-Markenschild mit aufgelegtem Emblem (korrekte UV)."""
    bm = bmesh.new()
    if normal_axis == "-Y":
        sx, sy, sz = width, thickness, height
    elif normal_axis == "+Y":
        sx, sy, sz = width, thickness, height
    elif normal_axis == "+X":
        sx, sy, sz = thickness, width, height
    else:
        sx, sy, sz = thickness, width, height

    bm_add_box(bm, (0, 0, 0), (sx, sy, sz), mat_idx=0)
    obj = bm_to_obj(bm, name + "_traeger", col, mats=[mat_plate],
                    bevel=min(0.008, thickness * 0.25), bevel_seg=2,
                    location=center, parent=parent)

    # Quadratisches Emblem auf der Vorderseite des Schilds (sauber zentriert links/mittig)
    emblem_size = min(height * 0.80, width * 0.80)
    hs = emblem_size * 0.5
    off = thickness * 0.5 + 0.003
    bm2 = bmesh.new()
    uv_layer = bm2.loops.layers.uv.new("UVMap")
    if normal_axis == "-Y":
        coords = [(-hs, -off, -hs), (hs, -off, -hs), (hs, -off, hs), (-hs, -off, hs)]
    elif normal_axis == "+Y":
        coords = [(hs, off, -hs), (-hs, off, -hs), (-hs, off, hs), (hs, off, hs)]
    elif normal_axis == "+X":
        coords = [(off, -hs, -hs), (off, hs, -hs), (off, hs, hs), (off, -hs, hs)]
    else:
        coords = [(-off, hs, -hs), (-off, -hs, -hs), (-off, -hs, hs), (-off, hs, hs)]

    vs = [bm2.verts.new(c) for c in coords]
    f = bm2.faces.new(vs)
    f.material_index = 0
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    bm_to_obj(bm2, name + "_emblem", col, mats=[mat_logo], smooth=False,
              location=center, parent=parent)
    return obj


def bm_add_gable_roof(bm, x0, x1, y0, y1, z_eave, z_ridge, overhang_x=0.5, overhang_y=0.6,
                      thickness=0.22, mat_roof=0, mat_gable=None, gable_thick=0.50,
                      seam_step=1.1, mat_seam=None):
    """
    Erzeugt ein echtes, glatt geneigtes Satteldach (First entlang X, Traufen bei y0/y1)
    inkl. Dreiecksgiebeln, Dachüberstand, Stehfalz-Rippen und Firstblech (kein Treppen-Look!).
    """
    cy = 0.5 * (y0 + y1)
    half_y = 0.5 * (y1 - y0)
    slope = (z_ridge - z_eave) / max(half_y, 1e-4)

    # 1. Optionale Dreiecksgiebel (z. B. Klinker am Sudhaus)
    if mat_gable is not None:
        for gx, gdir in [(x0, 1.0), (x1, -1.0)]:
            gx_in = gx + gdir * gable_thick
            va = bm.verts.new((gx, y0, z_eave))
            vb = bm.verts.new((gx, y1, z_eave))
            vc = bm.verts.new((gx, cy, z_ridge))
            va2 = bm.verts.new((gx_in, y0, z_eave))
            vb2 = bm.verts.new((gx_in, y1, z_eave))
            vc2 = bm.verts.new((gx_in, cy, z_ridge))
            faces = [
                (va, vb, vc),
                (vb2, va2, vc2),
                (va, va2, vc2, vc),
                (vb, vc, vc2, vb2),
                (va, vb, vb2, va2),
            ]
            for fvs in faces:
                try:
                    f = bm.faces.new(fvs)
                    f.material_index = mat_gable
                except ValueError:
                    pass

    # 2. Zwei glatte geneigte Dachflächen mit Dachüberstand und realer Dachdicke
    rx0, rx1 = x0 - overhang_x, x1 + overhang_x
    ry_s = y0 - overhang_y
    ry_n = y1 + overhang_y
    z_eave_out = z_eave - slope * overhang_y

    def add_slope_slab(ya, za, yb, zb):
        # Normale nach oben-außen
        dy = yb - ya
        dz = zb - za
        L = math.hypot(dy, dz) or 1.0
        ny, nz = -dz / L, dy / L
        if nz < 0:
            ny, nz = -ny, -nz
        ty, tz = ny * thickness, nz * thickness

        b0 = bm.verts.new((rx0, ya, za))
        b1 = bm.verts.new((rx1, ya, za))
        b2 = bm.verts.new((rx1, yb, zb))
        b3 = bm.verts.new((rx0, yb, zb))
        t0 = bm.verts.new((rx0, ya + ty, za + tz))
        t1 = bm.verts.new((rx1, ya + ty, za + tz))
        t2 = bm.verts.new((rx1, yb + ty, zb + tz))
        t3 = bm.verts.new((rx0, yb + ty, zb + tz))
        for fvs in [
            (t0, t1, t2, t3),
            (b3, b2, b1, b0),
            (b0, b1, t1, t0),
            (b2, b3, t3, t2),
            (b1, b2, t2, t1),
            (b3, b0, t0, t3),
        ]:
            f = bm.faces.new(fvs)
            f.material_index = mat_roof

    add_slope_slab(ry_s, z_eave_out, cy, z_ridge)
    add_slope_slab(cy, z_ridge, ry_n, z_eave_out)

    # 3. Stehfalz-Rippen (architektonische Zink-Dachgliederung) + Firstkappe + Dachrinnen
    smat = mat_roof if mat_seam is None else mat_seam
    if seam_step > 0:
        n_s = max(2, int((rx1 - rx0) / seam_step))
        for i in range(n_s + 1):
            sx = rx0 + (rx1 - rx0) * (i / n_s)
            bm_add_pipe(bm, (sx, ry_s, z_eave_out + thickness + 0.02), (sx, cy, z_ridge + thickness + 0.02),
                        0.028, segments=6, mat_idx=smat)
            bm_add_pipe(bm, (sx, cy, z_ridge + thickness + 0.02), (sx, ry_n, z_eave_out + thickness + 0.02),
                        0.028, segments=6, mat_idx=smat)
    # Firstkappe
    bm_add_box(bm, (0.5 * (rx0 + rx1), cy, z_ridge + thickness + 0.05), (rx1 - rx0 + 0.06, 0.34, 0.14), mat_idx=smat)
    # Dachrinnen an beiden Traufen
    for gy in (ry_s - 0.08, ry_n + 0.08):
        bm_add_pipe(bm, (rx0, gy, z_eave_out + 0.04), (rx1, gy, z_eave_out + 0.04), 0.085, segments=10, mat_idx=smat)


# ---------- 3. Materialien (Principled BSDF, prozedural + Logo) ----------


def build_materials():
    """Erstellt alle physikalisch plausiblen Materialien für Brauerei, Chemiepark, KEG & IBC."""
    M = {}

    def new_mat(name):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (500, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (180, 0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat, nt, bsdf, out

    # --- 3.1 Gebürsteter Edelstahl KEG (radial anisotrop, feiner Ringschliff) ---
    mat, nt, bsdf, _ = new_mat("mat_edelstahl_keg")
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Anisotropic"].default_value = 0.68
    bsdf.inputs["Anisotropic Rotation"].default_value = 0.25
    bsdf.inputs["Coat Weight"].default_value = 0.08
    bsdf.inputs["Coat Roughness"].default_value = 0.18

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (14.0, 14.0, 320.0)  # horizontaler Ringschliff
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    noise_fine = nt.nodes.new("ShaderNodeTexNoise")
    noise_fine.inputs["Scale"].default_value = 18.0
    noise_fine.inputs["Detail"].default_value = 10.0
    noise_fine.inputs["Roughness"].default_value = 0.65
    nt.links.new(mp.outputs["Vector"], noise_fine.inputs["Vector"])

    # Großflächige ganz dezente Tonwertvariation (echtes gebürstetes Blech)
    noise_macro = nt.nodes.new("ShaderNodeTexNoise")
    noise_macro.inputs["Scale"].default_value = 3.2
    noise_macro.inputs["Detail"].default_value = 4.0
    nt.links.new(tc.outputs["Object"], noise_macro.inputs["Vector"])

    ramp_col = nt.nodes.new("ShaderNodeValToRGB")
    ramp_col.color_ramp.elements[0].position = 0.25
    ramp_col.color_ramp.elements[0].color = (0.71, 0.725, 0.745, 1.0)
    ramp_col.color_ramp.elements[1].position = 0.80
    ramp_col.color_ramp.elements[1].color = (0.83, 0.84, 0.855, 1.0)
    nt.links.new(noise_fine.outputs["Fac"], ramp_col.inputs["Fac"])

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.06
    nt.links.new(ramp_col.outputs["Color"], ao.inputs["Color"])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Factor"].default_value = 0.28
    nt.links.new(ramp_col.outputs["Color"], mix_ao.inputs["A"])
    nt.links.new(ao.outputs["AO"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    ramp_r = nt.nodes.new("ShaderNodeValToRGB")
    ramp_r.color_ramp.elements[0].position = 0.2
    ramp_r.color_ramp.elements[0].color = (0.21, 0.21, 0.21, 1.0)
    ramp_r.color_ramp.elements[1].position = 0.85
    ramp_r.color_ramp.elements[1].color = (0.33, 0.33, 0.33, 1.0)
    nt.links.new(noise_fine.outputs["Fac"], ramp_r.inputs["Fac"])
    nt.links.new(ramp_r.outputs["Color"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.022
    bump.inputs["Distance"].default_value = 0.001
    nt.links.new(noise_fine.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Radiale Tangente um Z für realistische kreisförmige KEG-Anisotropie
    tan = nt.nodes.new("ShaderNodeTangent")
    tan.direction_type = "RADIAL"
    tan.axis = "Z"
    nt.links.new(tan.outputs["Tangent"], bsdf.inputs["Tangent"])
    M["edelstahl_keg"] = mat

    # --- 3.2 Gebürsteter Edelstahl IBC (flächig fein gebürstet) ---
    mat, nt, bsdf, _ = new_mat("mat_edelstahl_ibc")
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Anisotropic"].default_value = 0.55
    bsdf.inputs["Coat Weight"].default_value = 0.05
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (12.0, 12.0, 180.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nf = nt.nodes.new("ShaderNodeTexNoise")
    nf.inputs["Scale"].default_value = 14.0
    nf.inputs["Detail"].default_value = 9.0
    nf.inputs["Roughness"].default_value = 0.6
    nt.links.new(mp.outputs["Vector"], nf.inputs["Vector"])

    rc = nt.nodes.new("ShaderNodeValToRGB")
    rc.color_ramp.elements[0].position = 0.25
    rc.color_ramp.elements[0].color = (0.68, 0.70, 0.72, 1.0)
    rc.color_ramp.elements[1].position = 0.80
    rc.color_ramp.elements[1].color = (0.81, 0.825, 0.84, 1.0)
    nt.links.new(nf.outputs["Fac"], rc.inputs["Fac"])
    ao2 = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao2.inputs["Distance"].default_value = 0.12
    mix2 = nt.nodes.new("ShaderNodeMix")
    mix2.data_type = "RGBA"
    mix2.blend_type = "MULTIPLY"
    mix2.inputs["Factor"].default_value = 0.30
    nt.links.new(rc.outputs["Color"], mix2.inputs["A"])
    nt.links.new(ao2.outputs["AO"], mix2.inputs["B"])
    nt.links.new(mix2.outputs["Result"], bsdf.inputs["Base Color"])

    rr = nt.nodes.new("ShaderNodeValToRGB")
    rr.color_ramp.elements[0].position = 0.2
    rr.color_ramp.elements[0].color = (0.24, 0.24, 0.24, 1.0)
    rr.color_ramp.elements[1].position = 0.85
    rr.color_ramp.elements[1].color = (0.37, 0.37, 0.37, 1.0)
    nt.links.new(nf.outputs["Fac"], rr.inputs["Fac"])
    nt.links.new(rr.outputs["Color"], bsdf.inputs["Roughness"])

    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.025
    bp.inputs["Distance"].default_value = 0.0015
    nt.links.new(nf.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
    M["edelstahl_ibc"] = mat

    # --- 3.3 Gedrehter Edelstahl (Fitting, Kugelhahn, Flansche, Domdeckel-Klemme) ---
    mat, nt, bsdf, _ = new_mat("mat_edelstahl_gedreht")
    bsdf.inputs["Base Color"].default_value = (0.84, 0.85, 0.87, 1.0)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.19
    bsdf.inputs["Anisotropic"].default_value = 0.65
    M["edelstahl_gedreht"] = mat

    # --- 3.4 Matterer Edelstahl (Rahmen, Schweißnaht, Silos, große Tanks) ---
    mat, nt, bsdf, _ = new_mat("mat_edelstahl_matt")
    bsdf.inputs["Metallic"].default_value = 0.96
    tc = nt.nodes.new("ShaderNodeTexCoord")
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 6.0
    ns.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    rc = nt.nodes.new("ShaderNodeValToRGB")
    rc.color_ramp.elements[0].color = (0.58, 0.60, 0.62, 1.0)
    rc.color_ramp.elements[1].color = (0.72, 0.74, 0.76, 1.0)
    nt.links.new(ns.outputs["Fac"], rc.inputs["Fac"])
    nt.links.new(rc.outputs["Color"], bsdf.inputs["Base Color"])
    rr = nt.nodes.new("ShaderNodeValToRGB")
    rr.color_ramp.elements[0].color = (0.30, 0.30, 0.30, 1.0)
    rr.color_ramp.elements[1].color = (0.42, 0.42, 0.42, 1.0)
    nt.links.new(ns.outputs["Fac"], rr.inputs["Fac"])
    nt.links.new(rr.outputs["Color"], bsdf.inputs["Roughness"])
    M["edelstahl_matt"] = mat

    # --- 3.5 Groß-Tank Edelstahl (ZKG Brauerei & Chemie-Lagertanks) ---
    mat, nt, bsdf, _ = new_mat("mat_edelstahl_tank")
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Anisotropic"].default_value = 0.45
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 1.0, 4.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = "Z"
    wv.inputs["Scale"].default_value = 1.4
    wv.inputs["Distortion"].default_value = 0.2
    nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
    rc = nt.nodes.new("ShaderNodeValToRGB")
    rc.color_ramp.elements[0].position = 0.05
    rc.color_ramp.elements[0].color = (0.64, 0.66, 0.68, 1.0)
    rc.color_ramp.elements[1].position = 0.25
    rc.color_ramp.elements[1].color = (0.79, 0.81, 0.83, 1.0)
    nt.links.new(wv.outputs["Fac"], rc.inputs["Fac"])
    nt.links.new(rc.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.27
    M["edelstahl_tank"] = mat

    # --- 3.6 Poliertes Kupfer (Sudpfannen im Sudhaus) ---
    mat, nt, bsdf, _ = new_mat("mat_kupfer")
    bsdf.inputs["Base Color"].default_value = (0.90, 0.43, 0.22, 1.0)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.18
    bsdf.inputs["Anisotropic"].default_value = 0.40
    bsdf.inputs["Coat Weight"].default_value = 0.15
    M["kupfer"] = mat

    # --- 3.7 Messing (Zapfsäule Biergarten) ---
    mat, nt, bsdf, _ = new_mat("mat_messing")
    bsdf.inputs["Base Color"].default_value = (0.85, 0.64, 0.22, 1.0)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.20
    M["messing"] = mat

    # --- 3.8 SCHÄFER-Blau (#009FE3 sRGB) ---
    mat, nt, bsdf, _ = new_mat("mat_schaefer_blau")
    bsdf.inputs["Base Color"].default_value = hex_rgba("#009FE3")
    bsdf.inputs["Metallic"].default_value = 0.08
    bsdf.inputs["Roughness"].default_value = 0.34
    bsdf.inputs["Coat Weight"].default_value = 0.25
    bsdf.inputs["Coat Roughness"].default_value = 0.22
    M["schaefer_blau"] = mat

    # --- 3.9 SCHÄFER-Zeichen (PNG relativ geladen & gepackt, absolut sauberer Alpha-Ausschnitt) ---
    mat, nt, bsdf, out = new_mat("mat_schaefer_zeichen")
    img_node = nt.nodes.new("ShaderNodeTexImage")
    if LOGO_ZEICHEN.exists():
        img = bpy.data.images.load(str(LOGO_ZEICHEN), check_existing=True)
        img.colorspace_settings.name = "sRGB"
        img_node.image = img
    img_node.extension = "CLIP"
    nt.links.new(img_node.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.28
    bsdf.inputs["Metallic"].default_value = 0.08
    # Transparent BSDF für Alpha == 0 -> null Reflexion, null Schattenrechteck!
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    trans.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    mix_sh = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(img_node.outputs["Alpha"], mix_sh.inputs["Fac"])
    nt.links.new(trans.outputs["BSDF"], mix_sh.inputs[1])
    nt.links.new(bsdf.outputs["BSDF"], mix_sh.inputs[2])
    nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    M["schaefer_zeichen"] = mat

    # --- 3.9b Dezente Edelstahl-Lasergravur (für KEG – kein Aufkleber, reine metallische Gravur!) ---
    mat_gr, nt_gr, bsdf_gr, out_gr = new_mat("mat_edelstahl_gravur")
    img_gr = nt_gr.nodes.new("ShaderNodeTexImage")
    if LOGO_ZEICHEN.exists():
        img = bpy.data.images.load(str(LOGO_ZEICHEN), check_existing=True)
        img.colorspace_settings.name = "sRGB"
        img_gr.image = img
    img_gr.extension = "CLIP"
    bsdf_gr.inputs["Base Color"].default_value = (0.42, 0.44, 0.46, 1.0)
    bsdf_gr.inputs["Metallic"].default_value = 1.0
    bsdf_gr.inputs["Roughness"].default_value = 0.48
    bsdf_gr.inputs["Anisotropic"].default_value = 0.45
    tr_gr = nt_gr.nodes.new("ShaderNodeBsdfTransparent")
    tr_gr.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    # Dezente Deckkraft (0.55 × Alpha) -> wirkt exakt wie feine Laser-Anlassgravur auf gebürstetem Edelstahl!
    mul_a = nt_gr.nodes.new("ShaderNodeMath")
    mul_a.operation = "MULTIPLY"
    mul_a.inputs[1].default_value = 0.55
    nt_gr.links.new(img_gr.outputs["Alpha"], mul_a.inputs[0])
    mix_gr = nt_gr.nodes.new("ShaderNodeMixShader")
    nt_gr.links.new(mul_a.outputs["Value"], mix_gr.inputs["Fac"])
    nt_gr.links.new(tr_gr.outputs["BSDF"], mix_gr.inputs[1])
    nt_gr.links.new(bsdf_gr.outputs["BSDF"], mix_gr.inputs[2])
    nt_gr.links.new(mix_gr.outputs["Shader"], out_gr.inputs["Surface"])
    M["edelstahl_gravur"] = mat_gr

    # --- 3.10 Klinker / Rote Ziegel (Sudhaus – sattes deutsches Industrieklinker-Rotbraun) ---
    mat, nt, bsdf, _ = new_mat("mat_klinker")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.2, 1.2, 1.2)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Color1"].default_value = hex_rgba("#8A2E1E")
    brick.inputs["Color2"].default_value = hex_rgba("#541D15")
    brick.inputs["Mortar"].default_value = hex_rgba("#A29A8E")
    brick.inputs["Scale"].default_value = 2.6
    brick.inputs["Mortar Size"].default_value = 0.022
    brick.inputs["Mortar Smooth"].default_value = 0.12
    brick.inputs["Bias"].default_value = -0.15
    brick.inputs["Brick Width"].default_value = 0.54
    brick.inputs["Row Height"].default_value = 0.17

    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(mp.outputs["Vector"], sep.inputs["Vector"])
    add_xy = nt.nodes.new("ShaderNodeMath")
    add_xy.operation = "ADD"
    nt.links.new(sep.outputs["X"], add_xy.inputs[0])
    nt.links.new(sep.outputs["Y"], add_xy.inputs[1])
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(add_xy.outputs["Value"], comb.inputs["X"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    nt.links.new(comb.outputs["Vector"], brick.inputs["Vector"])

    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.80
    bump_br = nt.nodes.new("ShaderNodeBump")
    bump_br.inputs["Strength"].default_value = 0.28
    bump_br.inputs["Distance"].default_value = 0.018
    nt.links.new(brick.outputs["Fac"], bump_br.inputs["Height"])
    nt.links.new(bump_br.outputs["Normal"], bsdf.inputs["Normal"])
    M["klinker"] = mat

    # --- 3.11 Helle Metallfassade (Hallen & Chemie-Produktionsgebäude) ---
    mat, nt, bsdf, _ = new_mat("mat_fassade_hell")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = "Z"
    wv.inputs["Scale"].default_value = 1.6
    wv.inputs["Distortion"].default_value = 0.0
    nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
    rc = nt.nodes.new("ShaderNodeValToRGB")
    rc.color_ramp.elements[0].position = 0.04
    rc.color_ramp.elements[0].color = hex_rgba("#BCC3CB")
    rc.color_ramp.elements[1].position = 0.14
    rc.color_ramp.elements[1].color = hex_rgba("#E5E9EE")
    nt.links.new(wv.outputs["Fac"], rc.inputs["Fac"])
    nt.links.new(rc.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 0.38
    bsdf.inputs["Roughness"].default_value = 0.40
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.06
    bp.inputs["Distance"].default_value = 0.008
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
    M["fassade_hell"] = mat

    # --- 3.12 Stahlträger / Anthrazit-Stahl (Träger, Fensterrahmen, Torrahmen) ---
    def simple_paint(name, hex_col, metallic=0.15, roughness=0.42, coat=0.0):
        m, _, b, _ = new_mat(name)
        b.inputs["Base Color"].default_value = hex_rgba(hex_col)
        b.inputs["Metallic"].default_value = metallic
        b.inputs["Roughness"].default_value = roughness
        b.inputs["Coat Weight"].default_value = coat
        return m

    M["stahl_anthrazit"] = simple_paint("mat_stahl_anthrazit", "#2E343B", metallic=0.72, roughness=0.38)
    M["stahl_grau"] = simple_paint("mat_stahl_grau", "#6E7782", metallic=0.78, roughness=0.36)
    M["stahl_verzinkt"] = simple_paint("mat_stahl_verzinkt", "#A7B0B9", metallic=0.90, roughness=0.34)
    M["dach_schiefer"] = simple_paint("mat_dach_schiefer", "#3C424A", metallic=0.25, roughness=0.52)
    M["dach_membran"] = simple_paint("mat_dach_membran", "#B9C0C7", metallic=0.05, roughness=0.68)
    M["weiss_putz"] = simple_paint("mat_weiss_putz", "#ECEFF2", metallic=0.0, roughness=0.62)
    M["lichtgrau_7035"] = simple_paint("mat_lichtgrau_7035", "#D7DBD8", metallic=0.14, roughness=0.38, coat=0.12)
    M["reinraum_wand"] = simple_paint("mat_reinraum_wand", "#F2F5F8", metallic=0.05, roughness=0.28, coat=0.25)
    M["gelb_sicherheit"] = simple_paint("mat_gelb_sicherheit", "#F2B705", metallic=0.06, roughness=0.38, coat=0.15)
    M["regal_orange"] = simple_paint("mat_regal_orange", "#E85D1A", metallic=0.10, roughness=0.38)
    M["regal_blau"] = simple_paint("mat_regal_blau", "#13528A", metallic=0.15, roughness=0.38)
    M["gummi_dunkel"] = simple_paint("mat_gummi_dunkel", "#1A1D20", metallic=0.0, roughness=0.72)
    M["zwischenlage_hdpe"] = simple_paint("mat_zwischenlage_hdpe", "#27384C", metallic=0.0, roughness=0.48)
    M["schirm_weiss"] = simple_paint("mat_schirm_weiss", "#F6F3EB", metallic=0.0, roughness=0.74)
    M["bier_gruen"] = simple_paint("mat_bier_gruen", "#1F4F38", metallic=0.35, roughness=0.42)
    M["naturstein_hell"] = simple_paint("mat_naturstein_hell", "#CFC8BC", metallic=0.0, roughness=0.76)

    # Farbcodierte Chemierohre nach DIN 2403
    M["rohr_blau"] = simple_paint("mat_rohr_blau", "#0082C8", metallic=0.20, roughness=0.32, coat=0.20)
    M["rohr_gruen"] = simple_paint("mat_rohr_gruen", "#2B8A4E", metallic=0.20, roughness=0.34, coat=0.15)
    M["rohr_gelb"] = simple_paint("mat_rohr_gelb", "#E6B212", metallic=0.20, roughness=0.34, coat=0.15)
    M["rohr_rot"] = simple_paint("mat_rohr_rot", "#C9332B", metallic=0.20, roughness=0.34, coat=0.15)
    M["rohr_silber"] = simple_paint("mat_rohr_silber", "#C9D0D7", metallic=0.92, roughness=0.26)

    # --- 3.13 Beton, Asphalt, Hallenboden & Kies (prozedural fein strukturiert) ---
    def textured_ground(name, col_a, col_b, scale, rough_a, rough_b, bump_str):
        m, nt, b, _ = new_mat(name)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = scale
        ns.inputs["Detail"].default_value = 8.0
        ns.inputs["Roughness"].default_value = 0.65
        nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
        rc = nt.nodes.new("ShaderNodeValToRGB")
        rc.color_ramp.elements[0].position = 0.25
        rc.color_ramp.elements[0].color = hex_rgba(col_a)
        rc.color_ramp.elements[1].position = 0.78
        rc.color_ramp.elements[1].color = hex_rgba(col_b)
        nt.links.new(ns.outputs["Fac"], rc.inputs["Fac"])
        nt.links.new(rc.outputs["Color"], b.inputs["Base Color"])
        rr = nt.nodes.new("ShaderNodeValToRGB")
        rr.color_ramp.elements[0].color = (rough_a, rough_a, rough_a, 1.0)
        rr.color_ramp.elements[1].color = (rough_b, rough_b, rough_b, 1.0)
        nt.links.new(ns.outputs["Fac"], rr.inputs["Fac"])
        nt.links.new(rr.outputs["Color"], b.inputs["Roughness"])
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump_str
        bp.inputs["Distance"].default_value = 0.02
        nt.links.new(ns.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
        return m

    M["beton"] = textured_ground("mat_beton", "#8E949A", "#A9B0B6", 0.35, 0.72, 0.86, 0.08)
    M["beton_hell"] = textured_ground("mat_beton_hell", "#AEB4BA", "#C3C8CE", 0.40, 0.68, 0.80, 0.06)
    M["asphalt"] = textured_ground("mat_asphalt", "#33373D", "#454A52", 0.60, 0.76, 0.90, 0.12)
    M["pflaster"] = textured_ground("mat_pflaster", "#948A7C", "#B5ACA0", 1.80, 0.74, 0.88, 0.14)
    M["kies_biergarten"] = textured_ground("mat_kies_biergarten", "#BCA986", "#D2C3A5", 3.50, 0.82, 0.94, 0.18)
    M["hallenboden"] = textured_ground("mat_hallenboden", "#7C8792", "#8E99A4", 0.50, 0.34, 0.46, 0.025)
    M["hallenboden_pharma"] = textured_ground("mat_hallenboden_pharma", "#A8B6C4", "#BBC8D4", 0.50, 0.26, 0.36, 0.015)
    M["boden_reinraum"] = textured_ground("mat_boden_reinraum", "#7CB3D1", "#91C3DE", 0.60, 0.22, 0.30, 0.012)
    M["gitterrost"] = textured_ground("mat_gitterrost", "#4E555E", "#666E78", 8.0, 0.42, 0.56, 0.22)
    M["gitterrost"].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.82
    M["waage_dunkel"] = simple_paint("mat_waage_dunkel", "#3A424C", metallic=0.85, roughness=0.34)

    # --- 3.14 Holz (Europalette & Bierbänke) ---
    def wood_mat(name, col_a, col_b, rough=0.62, coat=0.0):
        m, nt, b, _ = new_mat(name)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1.5, 14.0, 14.0)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        wv = nt.nodes.new("ShaderNodeTexWave")
        wv.inputs["Scale"].default_value = 3.0
        wv.inputs["Distortion"].default_value = 4.5
        wv.inputs["Detail"].default_value = 5.0
        nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
        rc = nt.nodes.new("ShaderNodeValToRGB")
        rc.color_ramp.elements[0].color = hex_rgba(col_a)
        rc.color_ramp.elements[1].color = hex_rgba(col_b)
        nt.links.new(wv.outputs["Fac"], rc.inputs["Fac"])
        nt.links.new(rc.outputs["Color"], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = rough
        b.inputs["Coat Weight"].default_value = coat
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = 0.06
        bp.inputs["Distance"].default_value = 0.005
        nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
        return m

    M["holz_palette"] = wood_mat("mat_holz_palette", "#9A7449", "#C8A473", rough=0.72, coat=0.0)
    M["holz_bierbank"] = wood_mat("mat_holz_bierbank", "#A66A2C", "#D49B54", rough=0.38, coat=0.25)
    M["holz_dunkel"] = wood_mat("mat_holz_dunkel", "#4F341E", "#6F4B2D", rough=0.58, coat=0.08)

    # --- 3.15 Glas (Architekturglas mit Shadow-Transparency für klare Einsicht ins Sudhaus!) ---
    def arch_glass(name, tint_hex, rough=0.03, trans=0.92, ior=1.45, shadow_clear=True):
        m, nt, b, out = new_mat(name)
        b.inputs["Base Color"].default_value = hex_rgba(tint_hex)
        b.inputs["Roughness"].default_value = rough
        b.inputs["IOR"].default_value = ior
        b.inputs["Transmission Weight"].default_value = trans
        if shadow_clear:
            lp = nt.nodes.new("ShaderNodeLightPath")
            tr = nt.nodes.new("ShaderNodeBsdfTransparent")
            tr.inputs["Color"].default_value = (0.96, 0.98, 1.0, 1.0)
            mx = nt.nodes.new("ShaderNodeMixShader")
            nt.links.new(lp.outputs["Is Shadow Ray"], mx.inputs["Fac"])
            nt.links.new(b.outputs["BSDF"], mx.inputs[1])
            nt.links.new(tr.outputs["BSDF"], mx.inputs[2])
            nt.links.new(mx.outputs["Shader"], out.inputs["Surface"])
        return m

    M["glas_sudhaus"] = arch_glass("mat_glas_sudhaus", "#EBF5FA", rough=0.02, trans=0.95, ior=1.32)
    M["glas_industrie"] = arch_glass("mat_glas_industrie", "#C8DEE8", rough=0.04, trans=0.88, ior=1.45)
    M["glas_lichtband"] = arch_glass("mat_glas_lichtband", "#DDEBF2", rough=0.26, trans=0.80, ior=1.45)
    M["glas_schutz_blau"] = arch_glass("mat_glas_schutz_blau", "#9AD4F0", rough=0.05, trans=0.85, ior=1.45)

    # --- 3.16 Sparsame Emission (Sudhaus-Innenlicht, Reinraum-Lichtband, Display) ---
    def emit_mat(name, hex_col, strength):
        m, _, b, _ = new_mat(name)
        c = hex_rgba(hex_col)
        b.inputs["Base Color"].default_value = c
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = strength
        b.inputs["Roughness"].default_value = 0.25
        return m

    M["licht_warm"] = emit_mat("mat_licht_warm", "#FFE2B0", 4.5)
    M["licht_reinraum"] = emit_mat("mat_licht_reinraum", "#E6F6FF", 3.2)
    M["display_blau"] = emit_mat("mat_display_blau", "#00B4FF", 2.8)
    M["status_gruen"] = emit_mat("mat_status_gruen", "#28E070", 3.5)
    M["bier_bernstein"] = simple_paint("mat_bier_bernstein", "#D98A1C", metallic=0.0, roughness=0.12, coat=0.6)

    return M


# ---------- 4. Sammlung 1: `keg` (Edelstahl-KEG 50 l DIN/Euro-Norm) ----------


def build_chime_with_cutouts(bm, r_outer, thickness, z_bot, z_top, n_seg,
                             cutout_angles, cut_w_rad, cut_z0, cut_z1,
                             roll_top=False, roll_bot=False, mat_idx=0, n_z=14):
    """
    Erzeugt einen 100 % kreisrunden KEG-Ober- oder Unterring (Chime) mit
    analytisch glatten Stadion-Griff-/Ablaufausschnitten:
    - Schmale Ausschnitt-Patches (±half_patch um jeden Ausschnitt) mit konzentrischen Quad-Ringen
    - Kreisförmig fein unterteilte Zylinder-Bögen (Schritt ~4°) exakt zwischen den Patches -> null Sehnen-Artefakte!
    """
    n_k = len(cutout_angles)
    half_sec = math.pi / n_k
    zc = 0.5 * (cut_z0 + cut_z1)
    hz = 0.5 * (cut_z1 - cut_z0)
    r_u = hz / r_outer
    u_str = max(0.0, cut_w_rad - r_u)
    r_in = r_outer - thickness

    # Schmale Patch-Halbbreite um jeden Ausschnitt (bleibt eng am Ausschnitt -> keine langen Sehnen!)
    half_patch = min(half_sec * 0.92, cut_w_rad + 0.14)

    # Geschlossene 2D-Schleife (u, z) entlang der Stadion-Kontur mit feiner Winkelauflösung
    n_arc = 10   # 10 Segmente je Halbkreis -> seidenweiche Rundung
    n_str = 10   # 10 Segmente entlang oberer/unterer Gerade -> kreisrunde Ober-/Unterkante!
    inner_pts = []
    # 1. Unteres gerades Stück (-u_str -> +u_str)
    for i in range(n_str):
        t = i / n_str
        inner_pts.append((-u_str + 2.0 * u_str * t, zc - hz))
    # 2. Rechter Halbkreis (-pi/2 -> +pi/2)
    for i in range(n_arc):
        a = -0.5 * math.pi + math.pi * (i / n_arc)
        inner_pts.append((u_str + r_u * math.cos(a), zc + hz * math.sin(a)))
    # 3. Oberes gerades Stück (+u_str -> -u_str)
    for i in range(n_str):
        t = i / n_str
        inner_pts.append((u_str - 2.0 * u_str * t, zc + hz))
    # 4. Linker Halbkreis (+pi/2 -> +3pi/2)
    for i in range(n_arc):
        a = 0.5 * math.pi + math.pi * (i / n_arc)
        inner_pts.append((-u_str + r_u * math.cos(a), zc + hz * math.sin(a)))

    # Äußere Patch-Grenze (u in [-half_patch, +half_patch], z in [z_bot, z_top])
    # Jeder Stadion-Punkt wird sauber auf die Patch-Umrandung abgebildet:
    # - Geraden-Punkte + steile Bogen-Punkte laufen auf z_bot / z_top mit feinem u-Raster!
    # - Flache Seiten-Bogen-Punkte laufen auf ±half_patch mit sauberem z-Raster!
    outer_pts = []
    for u, z in inner_pts:
        du = u
        dz = z - zc
        tx = (half_patch / abs(du)) if abs(du) > 1e-8 else 1e9
        tz = ((z_top - zc) / dz) if dz > 1e-8 else (((zc - z_bot) / (-dz)) if dz < -1e-8 else 1e9)
        t = min(tx, tz)
        outer_pts.append((du * t, zc + dz * t))

    # Z-Knoten der rechten/linken Patch-Seitenkante einsammeln (für nahtlosen Anschluss der Voll-Bögen!)
    side_zs_raw = sorted({round(z, 6) for (u, z) in outer_pts if abs(abs(u) - half_patch) < 1e-4})
    side_zs = [z_bot] + [z for z in side_zs_raw if z_bot + 1e-4 < z < z_top - 1e-4] + [z_top]

    ring_fracs = [0.0, 0.35, 0.70, 1.0]
    m_pts = len(inner_pts)
    sorted_angles = sorted(cutout_angles)

    # A. Ausschnitt-Patches bauen
    for ca in sorted_angles:
        out_rings = []
        in_rings = []
        for frac in ring_fracs:
            ro_row = []
            ri_row = []
            for idx in range(m_pts):
                u = inner_pts[idx][0] * (1.0 - frac) + outer_pts[idx][0] * frac
                z = inner_pts[idx][1] * (1.0 - frac) + outer_pts[idx][1] * frac
                ang = ca + u
                cs, sn = math.cos(ang), math.sin(ang)
                ro_row.append(bm.verts.new((r_outer * cs, r_outer * sn, z)))
                ri_row.append(bm.verts.new((r_in * cs, r_in * sn, z)))
            out_rings.append(ro_row)
            in_rings.append(ri_row)

        for r_i in range(len(ring_fracs) - 1):
            for i in range(m_pts):
                ni = (i + 1) % m_pts
                f1 = bm.faces.new((out_rings[r_i][i], out_rings[r_i + 1][i], out_rings[r_i + 1][ni], out_rings[r_i][ni]))
                f1.material_index = mat_idx
                f2 = bm.faces.new((in_rings[r_i][ni], in_rings[r_i + 1][ni], in_rings[r_i + 1][i], in_rings[r_i][i]))
                f2.material_index = mat_idx

        # Stadion-Ausschnitt-Laibung
        for i in range(m_pts):
            ni = (i + 1) % m_pts
            f = bm.faces.new((out_rings[0][i], out_rings[0][ni], in_rings[0][ni], in_rings[0][i]))
            f.material_index = mat_idx

        # Obere & untere Kante des Patches
        last_o, last_i = out_rings[-1], in_rings[-1]
        for i in range(m_pts):
            ni = (i + 1) % m_pts
            z0_e, z1_e = outer_pts[i][1], outer_pts[ni][1]
            if (abs(z0_e - z_top) < 1e-4 and abs(z1_e - z_top) < 1e-4) or (
                abs(z0_e - z_bot) < 1e-4 and abs(z1_e - z_bot) < 1e-4
            ):
                f = bm.faces.new((last_o[ni], last_o[i], last_i[i], last_i[ni]))
                f.material_index = mat_idx

    # B. Kreisförmige Voll-Zylinderbögen exakt zwischen benachbarten Patches (alle ~4° -> 100 % rund!)
    for k in range(n_k):
        a_start = sorted_angles[k] + half_patch
        a_end = (sorted_angles[(k + 1) % n_k] + (2.0 * math.pi if k == n_k - 1 else 0.0)) - half_patch
        arc_span = a_end - a_start
        if arc_span < 1e-4:
            continue
        n_steps = max(4, int(round(arc_span / math.radians(4.5))))
        cols_o = []
        cols_i = []
        for si in range(n_steps + 1):
            ang = a_start + arc_span * (si / n_steps)
            cs, sn = math.cos(ang), math.sin(ang)
            co = [bm.verts.new((r_outer * cs, r_outer * sn, z)) for z in side_zs]
            ci = [bm.verts.new((r_in * cs, r_in * sn, z)) for z in side_zs]
            cols_o.append(co)
            cols_i.append(ci)
        nz_s = len(side_zs) - 1
        for si in range(n_steps):
            for zi in range(nz_s):
                f1 = bm.faces.new((cols_o[si][zi], cols_o[si + 1][zi], cols_o[si + 1][zi + 1], cols_o[si][zi + 1]))
                f1.material_index = mat_idx
                f2 = bm.faces.new((cols_i[si + 1][zi], cols_i[si][zi], cols_i[si][zi + 1], cols_i[si + 1][zi + 1]))
                f2.material_index = mat_idx
            # Untere & obere Stirnkante schließen
            f_bot = bm.faces.new((cols_i[si][0], cols_i[si + 1][0], cols_o[si + 1][0], cols_o[si][0]))
            f_bot.material_index = mat_idx
            f_top = bm.faces.new((cols_o[si][nz_s], cols_o[si + 1][nz_s], cols_i[si + 1][nz_s], cols_i[si][nz_s]))
            f_top.material_index = mat_idx

    # Alle Übergänge zwischen Patches und Voll-Bögen wasserdicht verschweißen
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)


def build_keg(col, M):
    """
    Sammlung `keg`: Edelstahl-KEG 50 l nach DIN/Euro-Norm.
    Maße: Ø 408 mm (R = 0.204 m), Höhe 600 mm (Z = 0.000 .. 0.600 m).
    """
    R_MAX = 0.204   # Ø 408 mm exakt
    R_BODY = 0.1955 # zylindrischer Bauch (Rollsicken ragen bis R_MAX)
    H = 0.600

    # 1. Hauptbehälter: gewölbter Boden + Bauch + zwei umlaufende Rollsicken + Äquator-Schweißnaht + gewölbter Deckel
    profile = []

    # Gewölbter Boden (konvex nach unten gewölbt im Unterring geschützt: Mitte Z=0.024 -> Knick Z=0.072)
    n_dome = 12
    for i in range(n_dome + 1):
        t = i / n_dome  # 0 (Mitte) -> 1 (Rand)
        r = R_BODY * math.sin(t * math.pi * 0.5)
        z = 0.024 + 0.048 * (1.0 - math.cos(t * math.pi * 0.5)) ** 1.35
        profile.append((r, z))

    # Übergang untere Wand -> Rollsicke 1 (Z=0.195) -> Mitte (Schweißnaht Z=0.300) -> Rollsicke 2 (Z=0.405) -> Oberboden
    z_steps = 88
    z_start, z_end = 0.076, 0.506
    for i in range(z_steps + 1):
        z = z_start + (z_end - z_start) * (i / z_steps)
        r = R_BODY
        # Rollsicke 1 bei Z = 0.195 m (sanfte, kräftige, abgerundete Sicke bis R_MAX)
        for zs in (0.195, 0.405):
            dz = abs(z - zs)
            if dz < 0.022:
                u = dz / 0.022
                # Glatte Glockenform
                bead = 0.5 * (1.0 + math.cos(u * math.pi))
                r += (R_MAX - R_BODY) * (bead ** 0.85)
        # Feine Äquator-TIG-Schweißnaht bei Z = 0.300 m
        dz_w = abs(z - 0.300)
        if dz_w < 0.004:
            r += 0.0009 * math.cos((dz_w / 0.004) * math.pi * 0.5)
        profile.append((r, z))

    # Gewölbter Oberboden (Torisphärischer Druckboden bis Fitting-Hals R=0.045, Z=0.556)
    for i in range(1, n_dome + 1):
        t = i / n_dome
        ang = t * math.pi * 0.5
        r = 0.043 + (R_BODY - 0.043) * math.cos(ang)
        z = 0.506 + 0.050 * (math.sin(ang) ** 0.85)
        profile.append((r, z))

    # Halskragen innen schließen
    profile.append((0.036, 0.556))
    profile.append((0.036, 0.542))
    profile.append((0.0, 0.542))

    bm = bmesh.new()
    bm_add_lathe(bm, profile, segments=72, mat_idx=0)
    bm_to_obj(bm, "keg_behaelter", col, mats=[M["edelstahl_keg"]], smooth=True)

    # 2. Oberring (Ober-Chime) mit 2 echten durchgestanzten Griffausschnitten (links/rechts ±X)
    bm_up = bmesh.new()
    build_chime_with_cutouts(
        bm_up,
        r_outer=0.2025,
        thickness=0.0032,
        z_bot=0.498,
        z_top=H,
        n_seg=96,
        cutout_angles=[0.0, math.pi],  # ±X -> aus schräger Frontansicht beide Griffausschnitte top sichtbar!
        cut_w_rad=0.285,               # ~116 mm Griffbreite
        cut_z0=0.538,
        cut_z1=0.576,                  # 38 mm Griffhöhe
        roll_top=True,
        roll_bot=False,
        mat_idx=0,
        n_z=14,
    )
    # Gerollter oberer Randwulst (glänzender Torus exakt auf Z = 0.596..0.600)
    torus_prof = []
    r_lip_c = 0.2010
    r_lip_t = 0.0030
    z_lip_c = H - r_lip_t
    for i in range(13):
        a = 2.0 * math.pi * i / 12
        torus_prof.append((r_lip_c + r_lip_t * math.cos(a), z_lip_c + r_lip_t * math.sin(a)))
    bm_add_lathe(bm_up, torus_prof, segments=64, mat_idx=0)
    bm_to_obj(bm_up, "keg_oberring", col, mats=[M["edelstahl_keg"]], smooth=True,
              bevel=0.0010, bevel_seg=1, weighted=True)

    # 3. Unterring (Stand-Chime, Z = 0.000 .. 0.076) mit 4 gestanzten Wasserablauf-Öffnungen
    bm_lo = bmesh.new()
    build_chime_with_cutouts(
        bm_lo,
        r_outer=0.2025,
        thickness=0.0032,
        z_bot=0.003,
        z_top=0.078,
        n_seg=72,
        cutout_angles=[0.0, math.pi * 0.5, math.pi, math.pi * 1.5],
        cut_w_rad=0.11,
        cut_z0=0.013,
        cut_z1=0.032,
        roll_top=False,
        roll_bot=True,
        mat_idx=0,
        n_z=10,
    )
    # Gerollter Standring unten (exakt tangential auf Z = 0.000!)
    torus_bot = []
    r_bot_t = 0.0030
    for i in range(13):
        a = 2.0 * math.pi * i / 12
        torus_bot.append((0.2010 + r_bot_t * math.cos(a), r_bot_t + r_bot_t * math.sin(a)))
    bm_add_lathe(bm_lo, torus_bot, segments=64, mat_idx=0)
    bm_to_obj(bm_lo, "keg_unterring", col, mats=[M["edelstahl_keg"]], smooth=True,
              bevel=0.0010, bevel_seg=1, weighted=True)

    # 4. Korbfitting (Typ S, mittig oben, Z = 0.550 .. 0.592 m)
    bm_fit = bmesh.new()
    # 4a. Einschweißstutzen (Halsmuffe) mit Schweißkehlnaht
    neck_prof = [
        (0.050, 0.551),
        (0.045, 0.555),
        (0.043, 0.562),
        (0.043, 0.570),
        (0.040, 0.573),
        (0.036, 0.573),
        (0.036, 0.585),
        (0.033, 0.588),
        (0.025, 0.588),
        (0.025, 0.582),
        (0.022, 0.582),
        (0.022, 0.589),
        (0.016, 0.589),
        (0.016, 0.585),
        (0.012, 0.585),
        (0.012, 0.589),
        (0.0, 0.589),
    ]
    bm_add_lathe(bm_fit, neck_prof, segments=48, mat_idx=0)
    # 4b. Schwarze EPDM-Ventildichtung (Ring in der Nut des Korbfittings)
    seal_prof = [
        (0.0218, 0.583),
        (0.0248, 0.583),
        (0.0248, 0.5895),
        (0.0238, 0.5905),
        (0.0225, 0.5905),
        (0.0218, 0.5895),
        (0.0218, 0.583),
    ]
    bm_add_lathe(bm_fit, seal_prof, segments=48, mat_idx=1)
    # 4c. 2 Bajonett-/Verriegelungsnocken seitlich am Fitting-Kragen
    for ang in (0.0, math.pi):
        cx = 0.037 * math.cos(ang)
        cy = 0.037 * math.sin(ang)
        bm_add_box(bm_fit, (cx, cy, 0.579), (0.008, 0.012, 0.007), mat_idx=0, rot_euler=(0, 0, ang))
    # 4d. Feiner blauer SCHÄFER-Sicherheitsring am Halskragen (markanter Markenakzent)
    ring_prof = [
        (0.0432, 0.5625),
        (0.0445, 0.5632),
        (0.0445, 0.5678),
        (0.0432, 0.5685),
    ]
    bm_add_lathe(bm_fit, ring_prof, segments=48, mat_idx=2)
    bm_to_obj(
        bm_fit,
        "keg_korbfitting",
        col,
        mats=[M["edelstahl_gedreht"], M["gummi_dunkel"], M["schaefer_blau"]],
        smooth=True,
    )

    # 5. Dezente metallische Lasergravur (kein Aufkleber!) auf der Front (−Y) zwischen den Rollsicken
    bm_dec = bmesh.new()
    uv_l = bm_dec.loops.layers.uv.new("UVMap")
    r_dec = R_BODY + 0.0005
    z0_d, z1_d = 0.262, 0.338
    arc_half = 0.19  # ca. 75 mm breit, dezent graviert
    n_arc = 14
    prev_pair = None
    for i in range(n_arc + 1):
        u = i / n_arc
        ang = -math.pi * 0.5 - arc_half + u * (2.0 * arc_half)
        x = r_dec * math.cos(ang)
        y = r_dec * math.sin(ang)
        vb = bm_dec.verts.new((x, y, z0_d))
        vt = bm_dec.verts.new((x, y, z1_d))
        if prev_pair is not None:
            f = bm_dec.faces.new((prev_pair[0], vb, vt, prev_pair[1]))
            f.material_index = 0
            u0 = (i - 1) / n_arc
            u1 = u
            for loop, uv in zip(f.loops, [(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)]):
                loop[uv_l].uv = uv
        prev_pair = (vb, vt)
    dec_obj = bm_to_obj(bm_dec, "keg_gravur_front", col, mats=[M["edelstahl_gravur"]], smooth=True)
    dec_obj.visible_shadow = False


# ---------- 5. Sammlung 2: `keg_palette` (Europalette + 2×2×2 KEGs + Zwischenlage) ----------


def build_europalette_mesh(bm, mat_idx=0):
    """Fügt eine maßhaltige EPAL-Europalette (1.20 × 0.80 × 0.144 m, Boden Z=0) ins BMesh ein."""
    # 3 Kufenbretter unten (Z = 0.000 .. 0.022)
    for y, w in [(-0.350, 0.100), (0.0, 0.145), (0.350, 0.100)]:
        bm_add_box(bm, (0.0, y, 0.011), (1.200, w, 0.022), mat_idx=mat_idx)
    # 9 Klötze (Z = 0.022 .. 0.100)
    for x in (-0.5275, 0.0, 0.5275):
        for y, w in [(-0.350, 0.100), (0.0, 0.145), (0.350, 0.100)]:
            bm_add_box(bm, (x, y, 0.061), (0.145, w, 0.078), mat_idx=mat_idx)
    # 3 Querbretter (Z = 0.100 .. 0.122)
    for x in (-0.5275, 0.0, 0.5275):
        bm_add_box(bm, (x, 0.0, 0.111), (0.145, 0.800, 0.022), mat_idx=mat_idx)
    # 5 Deckbretter oben (Z = 0.122 .. 0.144)
    deck_spec = [
        (-0.3275, 0.145),
        (-0.1650, 0.100),
        (0.0000, 0.145),
        (0.1650, 0.100),
        (0.3275, 0.145),
    ]
    for y, w in deck_spec:
        bm_add_box(bm, (0.0, y, 0.133), (1.200, w, 0.022), mat_idx=mat_idx)


def build_keg_palette(col, col_keg, M):
    """
    Sammlung `keg_palette`: EPAL-Europalette (Holz) mit 2 × 2 × 2 KEGs (Instanzen),
    HDPE-Zwischenlage mit Randaufkantung und 2 blauen Umreifungsbändern.
    """
    # 1. Europalette
    bm_pal = bmesh.new()
    build_europalette_mesh(bm_pal, mat_idx=0)
    bm_to_obj(bm_pal, "keg_europalette", col, mats=[M["holz_palette"]],
              bevel=0.004, bevel_seg=2)

    # 2. 2×2 KEGs – Lage 1 (Z = 0.144 m, leicht gedreht sodass Emblem sauber neben dem Umreifungsband steht)
    keg_xs = (-0.215, 0.215)
    keg_ys = (-0.206, 0.206)
    idx = 1
    for x in keg_xs:
        for y in keg_ys:
            rot_z = -0.42 if x < 0 else 0.42
            add_collection_instance(f"keg_lage1_{idx:02d}", col_keg, col, location=(x, y, 0.144), rotation=(0, 0, rot_z))
            idx += 1

    # 3. Zwischenlage (HDPE-Kunststoff-Zwischenlage bei Z = 0.744 .. 0.764 m mit leichtem Rand)
    bm_zw = bmesh.new()
    z_zw = 0.744
    bm_add_box(bm_zw, (0.0, 0.0, z_zw + 0.009), (1.16, 0.84, 0.018), mat_idx=0)
    # Randaufkantung (verhindert Verrutschen der oberen KEGs)
    for sy in (-0.412, 0.412):
        bm_add_box(bm_zw, (0.0, sy, z_zw + 0.024), (1.16, 0.016, 0.014), mat_idx=0)
    for sx in (-0.572, 0.572):
        bm_add_box(bm_zw, (sx, 0.0, z_zw + 0.024), (0.016, 0.84, 0.014), mat_idx=0)
    bm_to_obj(bm_zw, "keg_zwischenlage", col, mats=[M["zwischenlage_hdpe"]],
              bevel=0.003, bevel_seg=2)

    # 4. 2×2 KEGs – Lage 2 (Z = 0.762 m)
    idx = 1
    for x in keg_xs:
        for y in keg_ys:
            rot_z = -0.42 if x < 0 else 0.42
            add_collection_instance(f"keg_lage2_{idx:02d}", col_keg, col, location=(x, y, 0.762), rotation=(0, 0, rot_z))
            idx += 1

    # 5. Zwei blaue PET-Umreifungsbänder über die beiden Lagen (schlank & realistisch)
    bm_band = bmesh.new()
    z_top = 1.364
    for x in keg_xs:
        # Oben über die KEGs
        bm_add_box(bm_band, (x, 0.0, z_top + 0.003), (0.016, 0.835, 0.004), mat_idx=0)
        # Vertikale Bänder vorn/hinten bis unter das Palettendeck
        for sy in (-0.416, 0.416):
            bm_add_box(bm_band, (x, sy, 0.742), (0.016, 0.004, 1.246), mat_idx=0)
    bm_to_obj(bm_band, "keg_umreifung", col, mats=[M["schaefer_blau"]], bevel=0.001, bevel_seg=1)


# ---------- 6. Sammlung 3 & 4: `ibc` (Edelstahl-IBC 1000 l) & `ibc_stapel` ----------


def build_rounded_tank_bmesh(bm, half_x, half_y, z_bot, z_top, corner_r=0.11,
                             crown_h=0.032, sump_drop=0.025, n_corner=7, mat_idx=0):
    """
    Erzeugt den tiefgezogenen Edelstahl-IBC-Behälter mit großzügigen runden Ecken,
    leicht ablaufendem Boden (Sumpf nach −Y) und leicht gewölbtem Oberdeck.
    """
    # 2D-Grundriss-Schleife mit 4 Viertelkreis-Ecken
    ring_xy = []
    corners = [
        (half_x - corner_r, half_y - corner_r, 0.0),
        (-(half_x - corner_r), half_y - corner_r, math.pi * 0.5),
        (-(half_x - corner_r), -(half_y - corner_r), math.pi),
        (half_x - corner_r, -(half_y - corner_r), math.pi * 1.5),
    ]
    for cx, cy, a0 in corners:
        for k in range(n_corner + 1):
            a = a0 + (math.pi * 0.5) * (k / n_corner)
            ring_xy.append((cx + corner_r * math.cos(a), cy + corner_r * math.sin(a)))

    n_p = len(ring_xy)

    # Vertikale Schnitte: Boden-Radius -> Seitenwand mit 2 dezenten Sicken -> Oberkanten-Radius
    levels = []
    # Unterer Abrundungsbogen
    rb = 0.065
    for k in range(6):
        t = k / 5.0
        ang = t * math.pi * 0.5
        inset = rb * (1.0 - math.sin(ang))
        z = z_bot + rb * (1.0 - math.cos(ang))
        levels.append((inset, z))
    # Seitenwand mit zwei sanften horizontalen Aussteifungssicken
    for z in [0.36, 0.48, 0.505, 0.53, 0.78, 0.805, 0.83, 1.00, z_top - 0.065]:
        inset = -0.005 if z in (0.505, 0.805) else 0.0
        levels.append((inset, z))
    # Oberer Abrundungsbogen
    rt = 0.065
    for k in range(1, 6):
        t = k / 5.0
        ang = t * math.pi * 0.5
        inset = rt * (1.0 - math.cos(ang))
        z = (z_top - rt) + rt * math.sin(ang)
        levels.append((inset, z))

    rings = []
    for inset, z in levels:
        sx = (half_x - inset) / half_x
        sy = (half_y - inset) / half_y
        row = []
        for x, y in ring_xy:
            row.append(bm.verts.new((x * sx, y * sy, z)))
        rings.append(row)

    # Mantel verbinden
    for r_idx in range(len(rings) - 1):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for i in range(n_p):
            ni = (i + 1) % n_p
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f.material_index = mat_idx

    # Leicht gewölbtes Oberdeck schließen (mit Zwischenring für weiche Wölbung)
    top_outer = rings[-1]
    top_mid = []
    for x, y in ring_xy:
        top_mid.append(bm.verts.new((x * 0.48, y * 0.48, z_top + crown_h * 0.72)))
    v_top_c = bm.verts.new((0.0, 0.0, z_top + crown_h))
    for i in range(n_p):
        ni = (i + 1) % n_p
        f1 = bm.faces.new((top_outer[i], top_outer[ni], top_mid[ni], top_mid[i]))
        f1.material_index = mat_idx
        f2 = bm.faces.new((top_mid[i], top_mid[ni], v_top_c))
        f2.material_index = mat_idx

    # Ablaufender Sumpfboden unten (tiefster Punkt leicht nach vorn −Y)
    bot_outer = rings[0]
    v_bot_c = bm.verts.new((0.0, -0.18, z_bot - sump_drop))
    for i in range(n_p):
        ni = (i + 1) % n_p
        f = bm.faces.new((bot_outer[ni], bot_outer[i], v_bot_c))
        f.material_index = mat_idx


def build_ibc(col, M):
    """
    Sammlung `ibc`: SCHÄFER Edelstahl-IBC ca. 1000 l, Würfelform 1,20 × 1,00 × 1,35 m.
    Front (Auslaufarmatur mit Kugelhahn + Typenschild) nach −Y, Boden auf Z = 0.
    """
    WX, WY = 1.20, 1.00
    HX, HY = WX * 0.5, WY * 0.5  # 0.60, 0.50

    # 1. Edelstahlbehälter (1,08 × 0,88 m innen im Rahmen, Z = 0.18 .. 1.18 m)
    bm_tank = bmesh.new()
    build_rounded_tank_bmesh(
        bm_tank, half_x=0.545, half_y=0.445,
        z_bot=0.195, z_top=1.185,
        corner_r=0.115, crown_h=0.028, sump_drop=0.028,
        n_corner=7, mat_idx=0,
    )
    bm_to_obj(bm_tank, "ibc_behaelter", col, mats=[M["edelstahl_ibc"]], smooth=True)

    # 2. Unterrahmen mit stapelbaren Eckfüßen & 4-Wege-Staplertaschen (Z = 0.000 .. 0.185 m)
    bm_base = bmesh.new()
    # 4 massive stapelbare Eckfüße (unten auf Z = 0.000, leicht trapezförmig/abgesetzt)
    foot_pos = [
        (-HX + 0.075, -HY + 0.075),
        (HX - 0.075, -HY + 0.075),
        (-HX + 0.075, HY - 0.075),
        (HX - 0.075, HY - 0.075),
    ]
    for fx, fy in foot_pos:
        # Bodenplatte des Eckfußes (exakt auf Z = 0)
        bm_add_box_bounds(bm_base, fx - 0.075, fx + 0.075, fy - 0.075, fy + 0.075, 0.000, 0.026, mat_idx=0)
        # Kräftiger Eckfuß-Körper mit Aussparung für Stapelzentrierung
        bm_add_box_bounds(bm_base, fx - 0.068, fx + 0.068, fy - 0.068, fy + 0.068, 0.026, 0.185, mat_idx=0)

    # Obere Rahmenplattform (Tragrahmen für Tank, Z = 0.145 .. 0.185)
    # 4 Außenholme des Unterrahmens
    bm_add_box_bounds(bm_base, -HX, HX, HY - 0.085, HY, 0.142, 0.188, mat_idx=0)     # Rückholm +Y
    bm_add_box_bounds(bm_base, -HX, -0.17, -HY, -HY + 0.085, 0.142, 0.188, mat_idx=0) # Front links (Auslauf frei!)
    bm_add_box_bounds(bm_base, 0.17, HX, -HY, -HY + 0.085, 0.142, 0.188, mat_idx=0)   # Front rechts
    bm_add_box_bounds(bm_base, -HX, -HX + 0.085, -HY, HY, 0.142, 0.188, mat_idx=0)    # Links −X
    bm_add_box_bounds(bm_base, HX - 0.085, HX, -HY, HY, 0.142, 0.188, mat_idx=0)      # Rechts +X

    # Zwei durchgehende geschlossene Staplertaschen (Einfahrt von −Y und +Y, seitlich bei X = ±0.31)
    for tx in (-0.31, 0.31):
        # Bodenblech der Staplertasche (Z = 0.016..0.028)
        bm_add_box_bounds(bm_base, tx - 0.105, tx + 0.105, -HY + 0.01, HY - 0.01, 0.016, 0.028, mat_idx=0)
        # Deckenblech der Staplertasche (Z = 0.130..0.144)
        bm_add_box_bounds(bm_base, tx - 0.105, tx + 0.105, -HY + 0.01, HY - 0.01, 0.130, 0.144, mat_idx=0)
        # Seitenwangen der Staplertasche (offener Tunnel in der Mitte!)
        bm_add_box_bounds(bm_base, tx - 0.105, tx - 0.091, -HY + 0.01, HY - 0.01, 0.028, 0.130, mat_idx=0)
        bm_add_box_bounds(bm_base, tx + 0.091, tx + 0.105, -HY + 0.01, HY - 0.01, 0.028, 0.130, mat_idx=0)

    # Quer-Einfahrbügel für 4-Wege-Aufnahme von ±X (Boden-Kufen zwischen den Eckfüßen)
    for sx in (-HX + 0.045, HX - 0.045):
        bm_add_box_bounds(bm_base, sx - 0.040, sx + 0.040, -HY + 0.15, HY - 0.15, 0.000, 0.024, mat_idx=0)
    # Querverbindung vorn unter dem Auslaufventil (Rammschutzleiste Z = 0.016..0.065)
    bm_add_box_bounds(bm_base, -0.22, 0.22, -HY + 0.005, -HY + 0.050, 0.016, 0.072, mat_idx=0)
    # Schutzblech-Wangen links & rechts neben dem Auslaufventil (offener, sodass Kugelhahn & blauer Hebel frei sichtbar!)
    for sx in (-0.185, 0.185):
        bm_add_box_bounds(bm_base, sx - 0.014, sx + 0.014, -HY + 0.008, -HY + 0.14, 0.072, 0.365, mat_idx=0)
    # Oberer Schutzbügel über dem Auslaufventil (mit lichtem Abstand über dem blauen Hebelgriff!)
    bm_add_box_bounds(bm_base, -0.199, 0.199, -HY + 0.008, -HY + 0.060, 0.342, 0.368, mat_idx=0)

    bm_to_obj(bm_base, "ibc_unterrahmen", col, mats=[M["edelstahl_matt"]],
              bevel=0.004, bevel_seg=2)

    # 3. Schutzrahmen oben: 4 Eckpfosten, oberer umlaufender Schutzrahmen, Stapelzapfen/Kranösen (Z = 0.18..1.35 m)
    bm_frame = bmesh.new()
    # 4 L-förmige / gekantete Eckpfosten (enden sauber unter der oberen Eck-Auflageplatte bei Z=1.265 -> null Z-Fighting!)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx = sx * HX
            cy = sy * HY
            # Äußerer Winkelschenkel X
            bm_add_box_bounds(
                bm_frame,
                min(cx, cx - sx * 0.088), max(cx, cx - sx * 0.088),
                min(cy, cy - sy * 0.022), max(cy, cy - sy * 0.022),
                0.185, 1.265, mat_idx=0,
            )
            # Äußerer Winkelschenkel Y (stößt sauber an Schenkel X an)
            bm_add_box_bounds(
                bm_frame,
                min(cx, cx - sx * 0.022), max(cx, cx - sx * 0.022),
                min(cy - sy * 0.022, cy - sy * 0.088), max(cy - sy * 0.022, cy - sy * 0.088),
                0.185, 1.265, mat_idx=0,
            )
            # Oberes Eck-Knotenblech + Stapelauflagefläche (Z = 1.265..1.300)
            bm_add_box_bounds(
                bm_frame,
                min(cx, cx - sx * 0.155), max(cx, cx - sx * 0.155),
                min(cy, cy - sy * 0.155), max(cy, cy - sy * 0.155),
                1.265, 1.300, mat_idx=0,
            )
            # Stapelzapfen / Kranöse an jeder Ecke (Z = 1.300 .. 1.350 m exakt!)
            zx = cx - sx * 0.068
            zy = cy - sy * 0.068
            bm_add_cyl(bm_frame, (zx, zy, 1.325), radius=0.036, height=0.050,
                       radius_top=0.020, segments=20, mat_idx=0)
            # Kranöse (Flachstahl-Lasche neben Stapelzapfen)
            lx = cx - sx * 0.125
            ly = cy - sy * 0.055
            bm_add_box(bm_frame, (lx, ly, 1.320), (0.014, 0.065, 0.044), mat_idx=0)

    # Oberer Schutzrahmen (4 umlaufende Vierkantrohre bündig ZWISCHEN den Eckplatten -> null Überlappung!)
    bm_add_box_bounds(bm_frame, -HX + 0.155, HX - 0.155, -HY, -HY + 0.045, 1.255, 1.300, mat_idx=0)
    bm_add_box_bounds(bm_frame, -HX + 0.155, HX - 0.155, HY - 0.045, HY, 1.255, 1.300, mat_idx=0)
    bm_add_box_bounds(bm_frame, -HX, -HX + 0.045, -HY + 0.155, HY - 0.155, 1.255, 1.300, mat_idx=0)
    bm_add_box_bounds(bm_frame, HX - 0.045, HX, -HY + 0.155, HY - 0.155, 1.255, 1.300, mat_idx=0)

    # Seitliche mittlere Schutzstreben (±X und +Y)
    for sx in (-HX + 0.018, HX - 0.018):
        bm_add_box(bm_frame, (sx, 0.0, 0.72), (0.024, WY - 0.12, 0.042), mat_idx=0)
    bm_add_box(bm_frame, (0.0, HY - 0.018, 0.72), (WX - 0.12, 0.024, 0.042), mat_idx=0)
    # Diagonal-Versteifungsknoten oben an den Eckpfosten
    for sx in (-1, 1):
        for sy in (-1, 1):
            bm_add_box(bm_frame, (sx * (HX - 0.042), sy * (HY - 0.042), 1.225),
                       (0.065, 0.065, 0.055), mat_idx=0)

    bm_to_obj(bm_frame, "ibc_schutzrahmen", col, mats=[M["edelstahl_matt"]],
              bevel=0.004, bevel_seg=2)

    # 4. Großer Domdeckel / Mannloch oben (DN 400 / Ø 460 mm, Z = 1.195 .. 1.292 m) + Nebenarmaturen
    bm_dom = bmesh.new()
    # Dom-Stutzen + Flansch + Dichtung + gewölbter Deckel
    dom_prof = [
        (0.242, 1.198),
        (0.228, 1.206),
        (0.228, 1.248),
        (0.246, 1.250),
        (0.246, 1.258),
        (0.236, 1.258),
        (0.236, 1.264),
        (0.242, 1.268),
        (0.220, 1.278),
        (0.160, 1.286),
        (0.080, 1.291),
        (0.0, 1.293),
    ]
    bm_add_lathe(bm_dom, dom_prof, segments=56, mat_idx=0)

    # Schwarze EPDM-Dichtung sichtbar unter dem Deckelrand
    gasket_prof = [
        (0.232, 1.257),
        (0.248, 1.257),
        (0.248, 1.264),
        (0.232, 1.264),
        (0.232, 1.257),
    ]
    bm_add_lathe(bm_dom, gasket_prof, segments=56, mat_idx=1)

    # Massiver Spannring (Clamping Ring) um den Domflansch
    clamp_prof = [
        (0.246, 1.249),
        (0.261, 1.251),
        (0.263, 1.261),
        (0.261, 1.270),
        (0.244, 1.272),
        (0.244, 1.266),
        (0.252, 1.264),
        (0.252, 1.256),
        (0.246, 1.254),
        (0.246, 1.249),
    ]
    bm_add_lathe(bm_dom, clamp_prof, segments=56, mat_idx=2)

    # Spannhebel / Klappschraube vorn-rechts am Spannring
    bm_add_box(bm_dom, (0.195, -0.195, 1.261), (0.045, 0.065, 0.032), mat_idx=2, rot_euler=(0, 0, -0.78))
    bm_add_pipe(bm_dom, (0.215, -0.175, 1.261), (0.285, -0.255, 1.268), 0.009, segments=12, mat_idx=2)
    bm_add_box(bm_dom, (0.290, -0.260, 1.268), (0.028, 0.055, 0.020), mat_idx=3, rot_euler=(0, 0, -0.78))

    # Versteifungskreuz / Griffbügel oben auf dem Domdeckel
    bm_add_pipe(bm_dom, (-0.11, 0.0, 1.296), (0.11, 0.0, 1.296), 0.008, segments=12, mat_idx=2)
    bm_add_pipe(bm_dom, (-0.11, 0.0, 1.286), (-0.11, 0.0, 1.296), 0.008, segments=12, mat_idx=2)
    bm_add_pipe(bm_dom, (0.11, 0.0, 1.286), (0.11, 0.0, 1.296), 0.008, segments=12, mat_idx=2)

    # Nebenstutzen 1: 2" Überdruck-/Belüftungsventil (links hinten auf dem Oberdeck)
    bm_add_cyl(bm_dom, (-0.34, 0.19, 1.215), 0.036, 0.060, segments=24, mat_idx=2)
    bm_add_cyl(bm_dom, (-0.34, 0.19, 1.258), 0.044, 0.030, segments=24, mat_idx=2)
    bm_add_cyl(bm_dom, (-0.34, 0.19, 1.280), 0.022, 0.024, segments=20, mat_idx=3)

    # Nebenstutzen 2: 2" Tri-Clamp-Blindstutzen (rechts hinten auf dem Oberdeck)
    bm_add_cyl(bm_dom, (0.34, 0.19, 1.215), 0.034, 0.055, segments=24, mat_idx=2)
    bm_add_cyl(bm_dom, (0.34, 0.19, 1.248), 0.046, 0.016, segments=24, mat_idx=2)

    bm_to_obj(
        bm_dom,
        "ibc_domdeckel",
        col,
        mats=[M["edelstahl_ibc"], M["gummi_dunkel"], M["edelstahl_gedreht"], M["schaefer_blau"]],
        smooth=True,
    )

    # 5. Auslaufarmatur unten mit DN50-Flansch, Kugelhahn, blauem Hebelgriff & Blindkappe (vorn −Y)
    bm_v = bmesh.new()
    zv = 0.215
    # Einschweißstutzen vom Tank-Sumpf nach vorn −Y
    bm_add_pipe(bm_v, (0.0, -0.25, zv), (0.0, -0.39, zv), 0.038, segments=24, mat_idx=0)
    # DN50-Anschlussflansch (2 Flanschscheiben + 4 Sechskantschrauben)
    bm_add_pipe(bm_v, (0.0, -0.378, zv), (0.0, -0.396, zv), 0.068, segments=28, mat_idx=0)
    bm_add_pipe(bm_v, (0.0, -0.396, zv), (0.0, -0.402, zv), 0.066, segments=28, mat_idx=1)  # Dichtung
    bm_add_pipe(bm_v, (0.0, -0.402, zv), (0.0, -0.418, zv), 0.068, segments=28, mat_idx=0)
    for b_ang in (0.785, 2.356, 3.927, 5.498):
        bx = 0.054 * math.cos(b_ang)
        bz = zv + 0.054 * math.sin(b_ang)
        bm_add_pipe(bm_v, (bx, -0.370, bz), (bx, -0.428, bz), 0.0085, segments=6, mat_idx=0)

    # Kugelhahn-Gehäuse (Kugelmitte + Sechskant-Enden)
    bm_add_pipe(bm_v, (0.0, -0.418, zv), (0.0, -0.472, zv), 0.044, segments=24, mat_idx=0)
    res_sph = bmesh.ops.create_uvsphere(
        bm_v, u_segments=24, v_segments=14, radius=0.048,
        matrix=Matrix.Translation((0.0, -0.445, zv)),
    )
    for f in bm_v.faces:
        if all(v in set(res_sph["verts"]) for v in f.verts):
            f.material_index = 0

    # Gewinde-Auslaufstutzen + Camlock-Blindkappe (schließt sauber innerhalb Y = -0.50 m ab!)
    bm_add_pipe(bm_v, (0.0, -0.470, zv), (0.0, -0.492, zv), 0.036, segments=24, mat_idx=0)
    bm_add_pipe(bm_v, (0.0, -0.486, zv), (0.0, -0.498, zv), 0.041, segments=8, mat_idx=0)

    # Spindel + Stopfbuchse + SCHÄFER-blauer Vierteldrehungs-Hebelgriff (quer + gut sichtbar!)
    bm_add_cyl(bm_v, (0.0, -0.445, zv + 0.055), 0.015, 0.040, segments=16, mat_idx=0)
    bm_add_cyl(bm_v, (0.0, -0.445, zv + 0.078), 0.019, 0.014, segments=6, mat_idx=0)
    # Hebelarm nach rechts (+X) abgewinkelt, damit man ihn in der 3/4-Frontansicht sofort erkennt
    bm_add_box(bm_v, (0.068, -0.445, zv + 0.088), (0.145, 0.018, 0.010), mat_idx=0)
    # Blauer ergonomischer Griffüberzug
    bm_add_box(bm_v, (0.105, -0.445, zv + 0.088), (0.095, 0.025, 0.019), mat_idx=2)
    # Schwarze Verschlusskappe am Hebelende
    bm_add_box(bm_v, (0.152, -0.445, zv + 0.088), (0.012, 0.026, 0.020), mat_idx=1)

    bm_to_obj(
        bm_v,
        "ibc_auslauf_armatur",
        col,
        mats=[M["edelstahl_gedreht"], M["gummi_dunkel"], M["schaefer_blau"]],
        smooth=True,
    )

    # 6. Typenschild & SCHÄFER-Markenplakette auf der Frontwand (−Y)
    # Blaues Akzentband am oberen Rahmen vorn
    bm_acc = bmesh.new()
    bm_add_box(bm_acc, (0.0, -HY - 0.001, 1.278), (0.86, 0.008, 0.028), mat_idx=0)
    bm_to_obj(bm_acc, "ibc_markenstreifen", col, mats=[M["schaefer_blau"]], bevel=0.002, bevel_seg=1)

    # SCHÄFER-Emblem-Plakette rechts oben an der Frontwand des Behälters
    add_logo_plaque(
        "ibc_markenschild", col,
        center=(0.24, -0.452, 0.94), width=0.22, height=0.22,
        normal_axis="-Y", mat_plate=M["weiss_putz"], mat_logo=M["schaefer_zeichen"],
        thickness=0.010,
    )
    # Metall-Typenschild (UN-Zulassung / Datenfeld) links oben an der Frontwand
    bm_tp = bmesh.new()
    bm_add_box(bm_tp, (-0.25, -0.451, 0.95), (0.24, 0.008, 0.14), mat_idx=0)
    bm_add_box(bm_tp, (-0.25, -0.456, 0.985), (0.20, 0.004, 0.022), mat_idx=1)
    for rz in (0.95, 0.925, 0.90):
        bm_add_box(bm_tp, (-0.25, -0.456, rz), (0.19, 0.003, 0.008), mat_idx=2)
    bm_to_obj(bm_tp, "ibc_typenschild", col,
              mats=[M["edelstahl_gedreht"], M["schaefer_blau"], M["stahl_anthrazit"]],
              bevel=0.002, bevel_seg=1)


def build_ibc_stapel(col, col_ibc):
    """
    Sammlung `ibc_stapel`: 2er-Stapel IBCs (Collection-Instanzen).
    Oberer IBC sitzt exakt mit seinen Eckfüßen auf dem Schutzrahmen des unteren (Z = 1.300 m).
    """
    add_collection_instance("ibc_unten", col_ibc, col, location=(0.0, 0.0, 0.0))
    add_collection_instance("ibc_oben", col_ibc, col, location=(0.0, 0.0, 1.300))


# ---------- Gemeinsame Industrie-Bausteine (Gabelstapler, Treppen, Geländer, Regale) ----------


def create_forklift_mesh(name, M):
    """Erzeugt einen detaillierten Industrie-Gabelstapler als wiederverwendbares Mesh."""
    bm = bmesh.new()
    # Fahrwerk / Gegengewicht (X = Breite 1.15 m, Y = Länge -1.25..+1.15 m, Gabeln nach −Y)
    # Gegengewicht hinten (+Y) in SCHÄFER-Blau (mat 0)
    bm_add_box_bounds(bm, -0.56, 0.56, 0.05, 1.15, 0.28, 1.05, mat_idx=0)
    bm_add_box_bounds(bm, -0.52, 0.52, 1.15, 1.32, 0.34, 0.95, mat_idx=0)
    # Fußraum / Rahmen vorn (Anthrazit, mat 1)
    bm_add_box_bounds(bm, -0.54, 0.54, -0.95, 0.15, 0.24, 0.42, mat_idx=1)
    bm_add_box_bounds(bm, -0.54, 0.54, -0.95, -0.45, 0.42, 0.92, mat_idx=1)
    # Fahrersitz + Lenkrad
    bm_add_box(bm, (0.0, 0.22, 1.12), (0.46, 0.44, 0.12), mat_idx=2)
    bm_add_box(bm, (0.0, 0.40, 1.38), (0.44, 0.10, 0.46), mat_idx=2)
    bm_add_pipe(bm, (0.0, -0.48, 0.88), (0.0, -0.22, 1.24), 0.025, segments=10, mat_idx=1)
    bm_add_cyl(bm, (0.0, -0.20, 1.26), 0.16, 0.03, segments=16, mat_idx=2, rot_euler=(0.6, 0, 0))
    # Überrollbügel / Schutzdach (4 Pfosten + Dachrahmen)
    for sx in (-0.48, 0.48):
        bm_add_pipe(bm, (sx, -0.50, 0.90), (sx, -0.25, 2.08), 0.032, segments=10, mat_idx=1)
        bm_add_pipe(bm, (sx, 0.72, 1.02), (sx, 0.65, 2.08), 0.032, segments=10, mat_idx=1)
        bm_add_pipe(bm, (sx, -0.25, 2.08), (sx, 0.65, 2.08), 0.032, segments=10, mat_idx=1)
    for sy in (-0.25, 0.05, 0.35, 0.65):
        bm_add_box(bm, (0.0, sy, 2.08), (0.98, 0.06, 0.04), mat_idx=1)
    # Warnleuchte gelb auf dem Dach (mat 3)
    bm_add_cyl(bm, (0.0, 0.55, 2.18), 0.065, 0.12, segments=14, mat_idx=3)
    # 4 Räder (Gummi, mat 2) exakt auf Z = 0
    for sx in (-0.52, 0.52):
        bm_add_cyl(bm, (sx, -0.68, 0.30), 0.30, 0.20, segments=20, mat_idx=2, rot_euler=(0, math.pi * 0.5, 0))
        bm_add_cyl(bm, (sx, 0.78, 0.24), 0.24, 0.16, segments=20, mat_idx=2, rot_euler=(0, math.pi * 0.5, 0))
    # Hubmast (vorn bei Y = -1.04) + Gabelträger + 2 Gabelzinken
    for sx in (-0.34, 0.34):
        bm_add_box_bounds(bm, sx - 0.06, sx + 0.06, -1.12, -0.96, 0.18, 2.45, mat_idx=1)
    bm_add_box_bounds(bm, -0.44, 0.44, -1.18, -1.06, 0.22, 0.62, mat_idx=1)
    for sx in (-0.26, 0.26):
        bm_add_box_bounds(bm, sx - 0.055, sx + 0.055, -1.22, -1.16, 0.08, 0.55, mat_idx=1)
        bm_add_box_bounds(bm, sx - 0.055, sx + 0.055, -2.28, -1.16, 0.06, 0.11, mat_idx=1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh, True)
    assign_materials(mesh, [M["schaefer_blau"], M["stahl_anthrazit"], M["gummi_dunkel"], M["gelb_sicherheit"]])
    return mesh


def bm_add_railing(bm, p0, p1, height=1.10, post_step=1.6, mat_idx=0):
    """Fügt ein sauberes Industriegeländer (Pfosten, Handlauf, Knieleiste, Fußleiste) ein."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    length = (v1 - v0).length
    if length < 0.05:
        return
    n = max(1, int(round(length / post_step)))
    for i in range(n + 1):
        p = v0.lerp(v1, i / n)
        bm_add_pipe(bm, p, p + Vector((0, 0, height)), 0.022, segments=8, mat_idx=mat_idx)
    # Handlauf & Knieleiste
    for hz in (height, height * 0.52):
        bm_add_pipe(bm, v0 + Vector((0, 0, hz)), v1 + Vector((0, 0, hz)), 0.024, segments=8, mat_idx=mat_idx)
    # Fußleiste (Kickplate)
    d = (v1 - v0).normalized()
    ang = math.atan2(d.y, d.x)
    mid = 0.5 * (v0 + v1) + Vector((0, 0, 0.075))
    bm_add_box(bm, mid, (length, 0.018, 0.14), mat_idx=mat_idx, rot_euler=(0, 0, ang))


def bm_add_stairs(bm, p_bot, p_top, width=1.10, mat_step=0, mat_rail=1, rails=True):
    """Erzeugt eine gerade Industrietreppe mit Wangen, Stufen und beidseitigen Geländern."""
    v0 = Vector(p_bot)
    v1 = Vector(p_top)
    dv = v1 - v0
    horiz = Vector((dv.x, dv.y, 0.0))
    hl = horiz.length
    if hl < 0.1:
        return
    ang = math.atan2(horiz.y, horiz.x)
    side = Vector((-math.sin(ang), math.cos(ang), 0.0)) * (width * 0.5)

    # Treppenwangen
    for s in (-1.0, 1.0):
        bm_add_pipe(bm, v0 + side * s, v1 + side * s, 0.075, segments=8, mat_idx=mat_step)

    # Stufen
    n_steps = max(4, int(round(abs(dv.z) / 0.21)))
    tread_d = hl / n_steps
    for i in range(n_steps):
        t = (i + 0.5) / n_steps
        p = v0.lerp(v1, t)
        bm_add_box(bm, p, (tread_d * 0.92, width - 0.04, 0.035), mat_idx=mat_step, rot_euler=(0, 0, ang))

    # Geländer
    if rails:
        for s in (-1.0, 1.0):
            bm_add_railing(bm, v0 + side * s, v1 + side * s, height=1.05, post_step=1.4, mat_idx=mat_rail)


def bm_add_rack_bay(bm, cx, cy, length_x, depth_y, levels_z, height_z, mat_upright=0, mat_beam=1):
    """Schwerlastregal-Feld (blaue Ständerrahmen + orange Traversen)."""
    hx = length_x * 0.5
    hy = depth_y * 0.5
    # 4 Eckständer
    for sx in (-hx, hx):
        for sy in (-hy, hy):
            bm_add_box(bm, (cx + sx, cy + sy, height_z * 0.5), (0.09, 0.09, height_z), mat_idx=mat_upright)
        # Seitenverstrebung
        for z in [0.5, height_z * 0.5, height_z - 0.3]:
            bm_add_box(bm, (cx + sx, cy, z), (0.04, depth_y, 0.05), mat_idx=mat_upright)
    # Traversen je Ebene
    for lz in levels_z:
        for sy in (-hy, hy):
            bm_add_box(bm, (cx, cy + sy, lz - 0.06), (length_x, 0.06, 0.12), mat_idx=mat_beam)


def build_hall_shell_and_roof(
    prefix, col, x0, x1, y0, y1, z_floor, z_eave, z_ridge,
    M, doors_spec, windows_spec, roof_name, add_hepa_units=False,
    sign_side="-Y", sign_x=None, sign_z=None,
):
    """
    Erzeugt eine saubere Industriehalle mit:
    - Wänden, Betonsockel, Fenstern, Sektionaltoren und SCHÄFER-Markenauftritt
    - Separater abnehmbarer Dach-Hierarchie (`roof_name`, `obj["abnehmbar"]=True`, Ursprung auf Traufhöhe Mitte)
    """
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y0 + y1)
    wx = x1 - x0
    wy = y1 - y0
    wt = 0.32  # Wandstärke

    # 1. Hallenboden (leicht erhöht im Inneren)
    bm_fl = bmesh.new()
    bm_add_box_bounds(bm_fl, x0 + 0.15, x1 - 0.15, y0 + 0.15, y1 - 0.15, 0.02, z_floor, mat_idx=0)
    bm_to_obj(bm_fl, f"{prefix}_boden", col, mats=[M["hallenboden"]], smooth=False)

    # 2. Außenwände mit Betonsockel (Z = 0.06 .. 1.25) und heller Fassade (1.25 .. z_eave)
    bm_w = bmesh.new()
    # 4 Wände als solide Mauern (Tore & Fenster werden sauber davor/eingelassen)
    # Süd (−Y), Nord (+Y), West (−X), Ost (+X)
    walls = [
        (x0, x1, y0, y0 + wt),
        (x0, x1, y1 - wt, y1),
        (x0, x0 + wt, y0 + wt, y1 - wt),
        (x1 - wt, x1, y0 + wt, y1 - wt),
    ]
    for wx0, wx1, wy0, wy1 in walls:
        bm_add_box_bounds(bm_w, wx0, wx1, wy0, wy1, 0.04, 1.20, mat_idx=0)      # Betonsockel
        bm_add_box_bounds(bm_w, wx0, wx1, wy0, wy1, 1.20, z_eave, mat_idx=1)    # Helle Metallfassade

    # Außen-Stahlstützen-Rhythmus (Architekturgliederung an den Fassaden)
    n_px = max(4, int(round(wx / 6.0)))
    for i in range(n_px + 1):
        px = x0 + (wx * i / n_px)
        bm_add_box(bm_w, (px, y0 - 0.04, z_eave * 0.5), (0.28, 0.14, z_eave), mat_idx=2)
        bm_add_box(bm_w, (px, y1 + 0.04, z_eave * 0.5), (0.28, 0.14, z_eave), mat_idx=2)
    n_py = max(3, int(round(wy / 6.0)))
    for i in range(n_py + 1):
        py = y0 + (wy * i / n_py)
        bm_add_box(bm_w, (x0 - 0.04, py, z_eave * 0.5), (0.14, 0.28, z_eave), mat_idx=2)
        bm_add_box(bm_w, (x1 + 0.04, py, z_eave * 0.5), (0.14, 0.28, z_eave), mat_idx=2)

    # SCHÄFER-Blaues Fassaden-Akzentband unterhalb der Traufe (rundum!)
    band_z0, band_z1 = z_eave - 0.55, z_eave - 0.10
    bm_add_box_bounds(bm_w, x0 - 0.06, x1 + 0.06, y0 - 0.06, y0 + 0.02, band_z0, band_z1, mat_idx=3)
    bm_add_box_bounds(bm_w, x0 - 0.06, x1 + 0.06, y1 - 0.02, y1 + 0.06, band_z0, band_z1, mat_idx=3)
    bm_add_box_bounds(bm_w, x0 - 0.06, x0 + 0.02, y0 - 0.06, y1 + 0.06, band_z0, band_z1, mat_idx=3)
    bm_add_box_bounds(bm_w, x1 - 0.02, x1 + 0.06, y0 - 0.06, y1 + 0.06, band_z0, band_z1, mat_idx=3)

    # Sektionaltore (eingerahmt mit Lamellenstruktur & gelben Anfahrschutzpollern)
    for side, pos, dw, dh in doors_spec:
        if side == "-Y":
            bm_add_box_bounds(bm_w, pos - dw * 0.5 - 0.13, pos + dw * 0.5 + 0.13, y0 - 0.14, y0 + 0.04, 0.06, dh + 0.24, mat_idx=2)
            bm_add_box_bounds(bm_w, pos - dw * 0.5, pos + dw * 0.5, y0 - 0.08, y0 + 0.04, 0.06, dh + 0.06, mat_idx=4)
            # Lamellen + Sichtfenster
            for lz in [0.9, 1.6, 2.3, 3.0, 3.7]:
                if lz < dh:
                    bm_add_box(bm_w, (pos, y0 - 0.09, lz), (dw - 0.08, 0.03, 0.05), mat_idx=2)
            for s in (-1, 1):
                bm_add_cyl(bm_w, (pos + s * (dw * 0.5 + 0.28), y0 - 0.45, 0.56), 0.08, 1.0, segments=12, mat_idx=5)
        elif side == "+X":
            bm_add_box_bounds(bm_w, x1 - 0.04, x1 + 0.14, pos - dw * 0.5 - 0.13, pos + dw * 0.5 + 0.13, 0.06, dh + 0.24, mat_idx=2)
            bm_add_box_bounds(bm_w, x1 - 0.04, x1 + 0.08, pos - dw * 0.5, pos + dw * 0.5, 0.06, dh + 0.06, mat_idx=4)
            for lz in [1.4, 2.1, 2.8, 3.5]:
                if lz < dh:
                    bm_add_box(bm_w, (x1 + 0.09, pos, lz), (0.03, dw - 0.08, 0.05), mat_idx=2)
        elif side == "+Y":
            bm_add_box_bounds(bm_w, pos - dw * 0.5 - 0.13, pos + dw * 0.5 + 0.13, y1 - 0.04, y1 + 0.14, 0.06, dh + 0.24, mat_idx=2)
            bm_add_box_bounds(bm_w, pos - dw * 0.5, pos + dw * 0.5, y1 - 0.04, y1 + 0.08, 0.06, dh + 0.06, mat_idx=4)
            for s in (-1, 1):
                bm_add_cyl(bm_w, (pos + s * (dw * 0.5 + 0.28), y1 + 0.45, 0.56), 0.08, 1.0, segments=12, mat_idx=5)

    # Oberlicht-Fensterbänder an den Wänden
    for side, p0, p1, wz0, wz1 in windows_spec:
        if side in ("-Y", "+Y"):
            wy_f = y0 - 0.05 if side == "-Y" else y1 + 0.05
            bm_add_box_bounds(bm_w, p0, p1, wy_f - 0.06, wy_f + 0.06, wz0, wz1, mat_idx=2)
            bm_add_box_bounds(bm_w, p0 + 0.10, p1 - 0.10, wy_f - 0.08, wy_f + 0.08, wz0 + 0.10, wz1 - 0.10, mat_idx=6)
            # Vertikale Sprossen
            n_m = max(2, int((p1 - p0) / 2.2))
            for k in range(1, n_m):
                mx = p0 + (p1 - p0) * (k / n_m)
                bm_add_box(bm_w, (mx, wy_f, 0.5 * (wz0 + wz1)), (0.08, 0.18, wz1 - wz0), mat_idx=2)
        else:
            wx_f = x0 - 0.05 if side == "-X" else x1 + 0.05
            bm_add_box_bounds(bm_w, wx_f - 0.06, wx_f + 0.06, p0, p1, wz0, wz1, mat_idx=2)
            bm_add_box_bounds(bm_w, wx_f - 0.08, wx_f + 0.08, p0 + 0.10, p1 - 0.10, wz0 + 0.10, wz1 - 0.10, mat_idx=6)
            n_m = max(2, int((p1 - p0) / 2.2))
            for k in range(1, n_m):
                my = p0 + (p1 - p0) * (k / n_m)
                bm_add_box(bm_w, (wx_f, my, 0.5 * (wz0 + wz1)), (0.18, 0.08, wz1 - wz0), mat_idx=2)

    # Innen-Wandstützen-Rhythmus (lässt Innenwände beim Aufschnitt hochwertig architektonisch wirken!)
    for i in range(1, n_px):
        px = x0 + (wx * i / n_px)
        bm_add_box(bm_w, (px, y1 - wt - 0.12, z_eave * 0.5), (0.24, 0.22, z_eave - 0.2), mat_idx=2)
        bm_add_box(bm_w, (px, y0 + wt + 0.12, z_eave * 0.5), (0.24, 0.22, z_eave - 0.2), mat_idx=2)

    bm_to_obj(
        bm_w,
        f"{prefix}_waende",
        col,
        mats=[
            M["beton"], M["fassade_hell"], M["stahl_anthrazit"],
            M["schaefer_blau"], M["stahl_grau"], M["gelb_sicherheit"], M["glas_industrie"],
        ],
        bevel=0.015,
        bevel_seg=2,
    )

    # SCHÄFER-Markenschild über der Front (−Y), kollisionsfrei positioniert
    if sign_side == "-Y":
        sx_sign = cx if sign_x is None else sign_x
        sz_sign = (z_eave - 1.55) if sign_z is None else sign_z
        add_logo_plaque(
            f"{prefix}_schild", col,
            center=(sx_sign, y0 - 0.16, sz_sign),
            width=2.0, height=2.0, normal_axis="-Y",
            mat_plate=M["weiss_putz"], mat_logo=M["schaefer_zeichen"],
            thickness=0.08,
        )

    # 3. Abnehmbares Dach (Empty `roof_name`, Ursprung auf Traufhöhe Mitte, abnehmbar=True!)
    dach_empty = make_empty(roof_name, col, location=(cx, cy, z_eave), abnehmbar=True)

    # 3a. Dachkonstruktion (Attika + leicht geneigte Dachhaut + Lichtbänder + Stahlbinder)
    bm_r = bmesh.new()
    dh = z_ridge - z_eave
    hx, hy = wx * 0.5 + 0.25, wy * 0.5 + 0.25

    # Stahl-Dachbinder innen (alle Kinder von dach_empty → verschwinden komplett beim Abheben!)
    n_truss = max(4, int(round(wx / 5.5)))
    for i in range(1, n_truss):
        tx = -wx * 0.5 + wx * (i / n_truss)
        bm_add_box(bm_r, (tx, 0.0, -0.25), (0.20, wy - 0.6, 0.36), mat_idx=2)

    # Dach-Attika (umlaufender Dachrand in Anthrazit + SCHÄFER-Blau-Abschluss)
    bm_add_box_bounds(bm_r, -hx, hx, -hy, hy, 0.0, 0.35, mat_idx=0)  # Haupt-Dachdecke
    for sy0, sy1 in [(-hy, -hy + 0.35), (hy - 0.35, hy)]:
        bm_add_box_bounds(bm_r, -hx, hx, sy0, sy1, 0.35, 0.85, mat_idx=2)
    for sx0, sx1 in [(-hx, -hx + 0.35), (hx - 0.35, hx)]:
        bm_add_box_bounds(bm_r, sx0, sx1, -hy, hy, 0.35, 0.85, mat_idx=2)

    # 3 parallele Dach-Lichtbänder (gewölbte/gesattelte Oberlichter)
    for ly in (-hy * 0.52, 0.0, hy * 0.52):
        bm_add_box(bm_r, (0.0, ly, 0.55), (wx * 0.78, 1.9, 0.42), mat_idx=2)
        bm_add_box(bm_r, (0.0, ly, 0.82), (wx * 0.76, 1.65, 0.32), mat_idx=3)

    # Dachaufbauten (Lüftungsgeräte / RLT-Zentrale / Abgas-Kamine)
    bm_add_box(bm_r, (-hx * 0.55, hy * 0.30, 0.95), (4.2, 2.4, 1.25), mat_idx=1)
    bm_add_box(bm_r, (-hx * 0.55, hy * 0.30, 1.60), (4.3, 2.5, 0.08), mat_idx=2)
    bm_add_cyl(bm_r, (-hx * 0.28, hy * 0.32, 1.25), 0.38, 1.7, segments=18, mat_idx=1)
    bm_add_cyl(bm_r, (-hx * 0.20, hy * 0.32, 1.15), 0.30, 1.5, segments=18, mat_idx=1)

    if add_hepa_units:
        # Zusätzliche Reinraum-HEPA-Lüftungszentrale & Kältemaschinen auf der Chemie-Abfüllhalle
        bm_add_box(bm_r, (-hx * 0.58, -hy * 0.28, 1.05), (5.2, 3.0, 1.45), mat_idx=1)
        bm_add_box(bm_r, (-hx * 0.58, -hy * 0.28, 1.80), (5.3, 3.1, 0.10), mat_idx=4)
        for rx in (-hx * 0.72, -hx * 0.56, -hx * 0.40):
            bm_add_cyl(bm_r, (rx, -hy * 0.28, 1.95), 0.48, 0.28, segments=18, mat_idx=2)

    bm_to_obj(
        bm_r,
        f"{roof_name}_konstruktion",
        col,
        mats=[M["dach_membran"], M["edelstahl_matt"], M["stahl_anthrazit"], M["glas_lichtband"], M["schaefer_blau"]],
        bevel=0.02,
        bevel_seg=2,
        parent=dach_empty,
    )
    return dach_empty


# ---------- 7. Sammlung 5: `brauerei` (Brauerei-Gelände ca. 70 × 50 m) ----------


def build_brauerei(col, col_keg, col_keg_pal, col_ibc, col_ibc_stapel, M, forklift_mesh):
    """
    Sammlung `brauerei` (70 × 50 m, X: -35..+35, Y: -25..+25, Boden Z = 0, Front −Y):
    - Sudhaus (Klinker + große Glasfront nach −Y + 3 sichtbare Kupfer-Sudpfannen)
    - Gär- & Lagertank-Batterie draußen (10 ZKG-Tanks, Ø 3,5 m, H 14 m, Laufsteg oben)
    - 3 schlanke Malzsilos mit Treppe & Förderbrücke
    - Abfüll-/KEG-Halle mit abnehmbarem `dach_keghalle` (Förderstrecke, KEGs, IBCs, Palettenlager, Stapler)
    - Lkw-Rampe & großes KEG- & SCHÄFER-IBC-Leergutlager im Hof
    """
    # 1. Geländeplatte & Hofzonen (70 × 50 m, exakt auf Z = 0.000)
    bm_g = bmesh.new()
    bm_add_box_bounds(bm_g, -35.0, 35.0, -25.0, 25.0, 0.00, 0.06, mat_idx=0)     # Haupt-Hofbeton
    bm_add_box_bounds(bm_g, -34.5, -9.5, -24.5, -16.5, 0.06, 0.085, mat_idx=1)   # Pflaster-Vorplatz Sudhaus
    bm_add_box_bounds(bm_g, 25.0, 34.8, -24.5, 24.5, 0.06, 0.08, mat_idx=2)      # Asphalt-Lkw-Spur Ost
    bm_add_box_bounds(bm_g, -34.5, 34.5, -24.8, -23.0, 0.06, 0.08, mat_idx=2)    # Zufahrtsstreifen Süd
    # Beton-Fundamentplatte unter den 10 Gärtanks
    bm_add_box_bounds(bm_g, -33.2, -10.5, 6.2, 22.2, 0.06, 0.24, mat_idx=3)
    # Randsteine um das Gelände
    bm_add_box_bounds(bm_g, -35.0, 35.0, 24.75, 25.0, 0.06, 0.22, mat_idx=3)
    bm_add_box_bounds(bm_g, -35.0, -34.75, -25.0, 25.0, 0.06, 0.22, mat_idx=3)
    bm_add_box_bounds(bm_g, 34.75, 35.0, -25.0, 25.0, 0.06, 0.22, mat_idx=3)
    # Gelbe Bodenmarkierungen (Leergutlager-Felder & Fahrbahnlinien)
    for my in (-22.6, -13.8):
        bm_add_box_bounds(bm_g, -4.5, 24.0, my - 0.08, my + 0.08, 0.06, 0.072, mat_idx=4)
    for mx in (-4.5, 5.0, 14.5, 24.0):
        bm_add_box_bounds(bm_g, mx - 0.08, mx + 0.08, -22.6, -13.8, 0.06, 0.072, mat_idx=4)
    bm_to_obj(
        bm_g, "brauerei_gelaende", col,
        mats=[M["beton"], M["pflaster"], M["asphalt"], M["beton_hell"], M["gelb_sicherheit"]],
        bevel=0.015, bevel_seg=1,
    )

    # 2. SUDHAUS (X: -33..-11, Y: -17..+3, 22 × 20 m, Klinker + Glasfront nach −Y + 3 Kupfer-Sudpfannen!)
    sx0, sx1, sy0, sy1 = -33.0, -11.0, -17.0, 3.0
    sh = 12.2
    bm_sh = bmesh.new()
    # Heller Naturstein-Sockel
    bm_add_box_bounds(bm_sh, sx0 - 0.10, sx1 + 0.10, sy0 - 0.10, sy1 + 0.10, 0.06, 1.15, mat_idx=1)
    # Klinker-Seitenwände & Rückwand (West, Ost, Nord)
    bm_add_box_bounds(bm_sh, sx0, sx0 + 0.55, sy0, sy1, 1.15, sh, mat_idx=0)
    bm_add_box_bounds(bm_sh, sx1 - 0.55, sx1, sy0, sy1, 1.15, sh, mat_idx=0)
    bm_add_box_bounds(bm_sh, sx0, sx1, sy1 - 0.55, sy1, 1.15, sh, mat_idx=0)
    # Südfront (−Y): Klinker-Eckpfeiler & Sturz oben, dazwischen riesige freie Glasöffnung (X=-31..-13, Z=1.15..10.4)!
    bm_add_box_bounds(bm_sh, sx0, -30.8, sy0, sy0 + 0.55, 1.15, sh, mat_idx=0)
    bm_add_box_bounds(bm_sh, -13.2, sx1, sy0, sy0 + 0.55, 1.15, sh, mat_idx=0)
    bm_add_box_bounds(bm_sh, sx0, sx1, sy0, sy0 + 0.55, 10.45, sh, mat_idx=0)
    # Klinker-Lisenen (architektonische Pfeiler) an West- und Ostwand
    for ly in (-13.0, -7.0, -1.0):
        bm_add_box(bm_sh, (sx0 - 0.14, ly, 6.6), (0.32, 0.75, 11.2), mat_idx=0)
        bm_add_box(bm_sh, (sx1 + 0.14, ly, 6.6), (0.32, 0.75, 11.2), mat_idx=0)
    # Gesimsband aus hellem Naturstein auf Traufhöhe
    bm_add_box_bounds(bm_sh, sx0 - 0.25, sx1 + 0.25, sy0 - 0.25, sy1 + 0.25, sh, sh + 0.45, mat_idx=1)
    # Echtes glattes Satteldach mit Klinker-Giebeln, Stehfalz-Zinkdach & Firstlaterne!
    cy_s = 0.5 * (sy0 + sy1)
    cx_s = 0.5 * (sx0 + sx1)
    bm_add_gable_roof(
        bm_sh, sx0, sx1, sy0, sy1,
        z_eave=sh + 0.45, z_ridge=15.35,
        overhang_x=0.45, overhang_y=0.65, thickness=0.26,
        mat_roof=2, mat_gable=0, gable_thick=0.55,
        seam_step=1.25, mat_seam=3,
    )
    # Dachlaterne (Oberlicht-Aufbau am First mit Seitenverglasung)
    bm_add_box_bounds(bm_sh, sx0 + 2.5, sx1 - 2.5, cy_s - 1.5, cy_s + 1.5, 15.1, 16.05, mat_idx=3)
    bm_add_box_bounds(bm_sh, sx0 + 2.8, sx1 - 2.8, cy_s - 1.56, cy_s + 1.56, 15.25, 15.88, mat_idx=4)
    bm_add_box_bounds(bm_sh, sx0 + 2.2, sx1 - 2.2, cy_s - 1.85, cy_s + 1.85, 16.05, 16.38, mat_idx=2)

    # Große Glasfront nach −Y mit filigranen Anthrazit-Sprossen (Pfosten-Riegel-Fassade)
    for mx in (-30.8, -27.3, -23.8, -20.2, -16.7, -13.2):
        bm_add_box(bm_sh, (mx, sy0 + 0.22, 5.80), (0.14, 0.28, 9.35), mat_idx=3)
    for mz in (1.18, 4.10, 7.20, 10.42):
        bm_add_box(bm_sh, (cx_s, sy0 + 0.22, mz), (17.7, 0.28, 0.14), mat_idx=3)
    # Seitenfenster im Klinker (Westwand)
    for wy_w in (-10.0, -4.0):
        bm_add_box(bm_sh, (sx0 - 0.04, wy_w, 6.2), (0.20, 3.4, 5.2), mat_idx=3)
        bm_add_box(bm_sh, (sx0 - 0.06, wy_w, 6.2), (0.16, 3.1, 4.9), mat_idx=4)

    # Sudhaus-Innenboden + erhöhte Bedienbühne (Mezzanin bei Z = 3.2 m) + dunkle Kontrast-Rückwand
    bm_add_box_bounds(bm_sh, sx0 + 0.55, sx1 - 0.55, sy0 + 0.55, sy1 - 0.55, 0.08, 0.30, mat_idx=1)
    bm_add_box_bounds(bm_sh, sx0 + 0.55, sx1 - 0.55, sy0 + 0.65, -13.6, 3.05, 3.25, mat_idx=5)  # vordere Galerie
    bm_add_box_bounds(bm_sh, sx0 + 0.55, sx1 - 0.55, -7.2, sy1 - 0.65, 3.05, 3.25, mat_idx=5)   # hintere Galerie
    bm_add_box_bounds(bm_sh, sx0 + 0.60, sx1 - 0.60, sy1 - 0.70, sy1 - 0.55, 1.0, 11.2, mat_idx=6)
    # Warm leuchtende Decken-Lichtbänder direkt über den Kupfer-Sudpfannen!
    for lx in (-27.8, -22.0, -16.2):
        bm_add_box(bm_sh, (lx, -11.2, 10.6), (3.8, 2.2, 0.18), mat_idx=7)

    bm_to_obj(
        bm_sh, "sudhaus_gebaeude", col,
        mats=[
            M["klinker"], M["naturstein_hell"], M["dach_schiefer"], M["stahl_anthrazit"],
            M["glas_sudhaus"], M["edelstahl_matt"], M["weiss_putz"], M["licht_warm"],
        ],
        bevel=0.02, bevel_seg=2,
    )

    # Separate hauchdünne Glasscheibe an der Sudhaus-Südfront (kristallklar mit Shadow-Transparency!)
    bm_gl = bmesh.new()
    bm_add_box_bounds(bm_gl, -30.72, -13.28, sy0 + 0.20, sy0 + 0.24, 1.24, 10.36, mat_idx=0)
    bm_to_obj(bm_gl, "sudhaus_glasfront", col, mats=[M["glas_sudhaus"]], smooth=False)

    # 3 glänzende Kupfer-/Edelstahl-Sudpfannen im Sudhaus (direkt hinter der Glasfront bei Y = -10.8 -> brillant sichtbar!)
    bm_pf = bmesh.new()
    for kx in (-27.8, -22.0, -16.2):
        ky = -10.8
        # Edelstahl-Unterbau (Z = 0.30 .. 3.55)
        bm_add_cyl(bm_pf, (kx, ky, 1.92), 1.92, 3.25, segments=36, mat_idx=1)
        # Mächtige Kupfer-Sudpfanne & Haube (Z = 3.55 .. 8.80)
        kettle_prof = []
        for i in range(18):
            t = i / 17.0
            ang = t * math.pi * 0.5
            r = 0.46 + 1.84 * math.cos(ang) ** 0.72
            z = 3.55 + 4.95 * math.sin(ang) ** 0.85
            kettle_prof.append((r, z))
        # Brüdenabzug (Kupfer-Schornstein ragt bis durchs Dach auf Z = 17.6 m!)
        kettle_prof.extend([(0.46, 8.60), (0.46, 17.4), (0.55, 17.45), (0.55, 17.65), (0.40, 17.65)])
        bm_add_lathe(bm_pf, kettle_prof, segments=40, mat_idx=0, center_xy=(kx, ky))
        # Edelstahl-Schauglas / Mannloch-Klappe schräg vorn (−Y) an jeder Sudpfanne
        bm_add_box(bm_pf, (kx, ky - 1.95, 5.45), (0.92, 0.28, 0.78), mat_idx=1, rot_euler=(0.35, 0, 0))
        # Verbindungsrohre zwischen den Sudpfannen
        bm_add_pipe(bm_pf, (kx, ky + 1.6, 4.6), (kx, 2.2, 4.6), 0.16, segments=14, mat_idx=1)
    # Querrohr + Bedienpult auf der Sudhaus-Galerie
    bm_add_pipe(bm_pf, (-28.5, -8.0, 4.8), (-15.5, -8.0, 4.8), 0.18, segments=14, mat_idx=0)
    bm_add_box(bm_pf, (-22.0, -14.5, 3.85), (2.4, 0.75, 1.15), mat_idx=1)
    bm_add_box(bm_pf, (-22.0, -14.5, 4.46), (1.8, 0.52, 0.08), mat_idx=2, rot_euler=(0.25, 0, 0))
    bm_add_railing(bm_pf, (-31.5, -13.7, 3.25), (-12.5, -13.7, 3.25), height=1.05, post_step=2.0, mat_idx=1)
    bm_to_obj(
        bm_pf, "sudhaus_sudpfannen", col,
        mats=[M["kupfer"], M["edelstahl_gedreht"], M["display_blau"]],
        smooth=True,
    )

    # 3. GÄR- & LAGERTANK-BATTERIE DRAUSSEN (10 ZKG-Edelstahltanks, Ø 3,5 m, H 14,0 m, Instanzen!)
    # ZKG-Tank-Mesh einmal erzeugen, 10× verknüpft platzieren
    bm_zkg = bmesh.new()
    # 4 Edelstahl-Rohrfüße (auf Fundamenthöhe Z=0.24 -> Übergang Z=4.4)
    for ang in (0.785, 2.356, 3.927, 5.498):
        lx, ly = 1.48 * math.cos(ang), 1.48 * math.sin(ang)
        bm_add_cyl(bm_zkg, (lx, ly, 2.35), 0.12, 4.70, segments=12, mat_idx=1)
        bm_add_cyl(bm_zkg, (lx, ly, 0.06), 0.22, 0.12, segments=12, mat_idx=1)
    # Zylindrokonischer Behälter (Spitze Z=1.35 -> Konus bis Z=4.35 -> Zylinder Ø 3,5 m bis Z=12.1 -> Dom bis 13.45 -> CIP-Bogen 14.0)
    zkg_prof = [
        (0.0, 1.15),
        (0.14, 1.15),
        (0.18, 1.45),
        (1.75, 4.35),
        (1.75, 6.20),
        (1.77, 6.25),
        (1.75, 6.32),
        (1.75, 9.20),
        (1.77, 9.25),
        (1.75, 9.32),
        (1.75, 12.15),
    ]
    for k in range(1, 10):
        t = k / 9.0
        a = t * math.pi * 0.5
        zkg_prof.append((1.75 * math.cos(a), 12.15 + 1.25 * math.sin(a)))
    bm_add_lathe(bm_zkg, zkg_prof, segments=36, mat_idx=0)
    # Oberer CIP-/Sicherheitsdom & seitliches Steigrohr (Z bis 14.0 m!)
    bm_add_cyl(bm_zkg, (0.0, 0.0, 13.68), 0.28, 0.56, segments=18, mat_idx=1)
    bm_add_pipe_run(
        bm_zkg,
        [(0.0, 0.0, 13.92), (0.0, 1.88, 13.92), (0.0, 1.88, 1.50), (0.0, 0.20, 1.35)],
        radius=0.065, segments=10, mat_idx=1,
    )
    bmesh.ops.recalc_face_normals(bm_zkg, faces=bm_zkg.faces)
    zkg_mesh = bpy.data.meshes.new("zkg_tank_mesh")
    bm_zkg.to_mesh(zkg_mesh)
    bm_zkg.free()
    set_smooth(zkg_mesh, True)
    assign_materials(zkg_mesh, [M["edelstahl_tank"], M["edelstahl_matt"]])

    tank_xs = [-30.6, -26.3, -22.0, -17.7, -13.4]
    tank_ys = [9.8, 18.2]
    t_idx = 1
    for ty in tank_ys:
        for tx in tank_xs:
            add_mesh_instance(f"brauerei_zkg_{t_idx:02d}", zkg_mesh, col, location=(tx, ty, 0.24))
            t_idx += 1

    # Laufsteg oben zwischen & über den ZKG-Tanks (Z = 12.6 m) + Zugangstreppe + Verbindungs-Rohrbrücke zum Sudhaus
    bm_cat = bmesh.new()
    # Haupt-Laufsteg zwischen den 2 Reihen (Y = 12.5 .. 15.5, X = -32.2 .. -11.2, Z = 12.65)
    bm_add_box_bounds(bm_cat, -32.2, -10.8, 12.6, 15.4, 12.55, 12.72, mat_idx=0)
    # Stützen für Laufsteg
    for px in (-31.8, -24.2, -16.6, -11.2):
        for py in (12.8, 15.2):
            bm_add_box(bm_cat, (px, py, 6.4), (0.20, 0.20, 12.4), mat_idx=0)
    # Stichstege zu jedem Tank-Dom
    for tx in tank_xs:
        bm_add_box(bm_cat, (tx, 11.4, 12.64), (1.1, 2.2, 0.14), mat_idx=0)
        bm_add_box(bm_cat, (tx, 16.6, 12.64), (1.1, 2.2, 0.14), mat_idx=0)
    # Sicherheitsgeländer oben (Gelb/Edelstahl)
    bm_add_railing(bm_cat, (-32.2, 12.65, 12.72), (-10.8, 12.65, 12.72), mat_idx=1)
    bm_add_railing(bm_cat, (-32.2, 15.35, 12.72), (-10.8, 15.35, 12.72), mat_idx=1)
    bm_add_railing(bm_cat, (-32.2, 12.65, 12.72), (-32.2, 15.35, 12.72), mat_idx=1)
    # Treppenturm am Ostende der Tanks (X = -10.8 .. -8.2, 3 Läufe hoch auf 12.65 m)
    bm_add_box_bounds(bm_cat, -10.8, -8.2, 12.6, 15.4, 4.2, 4.35, mat_idx=0)
    bm_add_box_bounds(bm_cat, -10.8, -8.2, 12.6, 15.4, 8.4, 8.55, mat_idx=0)
    bm_add_stairs(bm_cat, (-9.5, 8.0, 0.24), (-9.5, 12.6, 4.35), width=1.1, mat_step=0, mat_rail=1)
    bm_add_stairs(bm_cat, (-9.5, 15.4, 4.35), (-9.5, 19.6, 8.55), width=1.1, mat_step=0, mat_rail=1)
    bm_add_stairs(bm_cat, (-9.5, 19.6, 8.55), (-9.5, 15.4, 12.72), width=1.1, mat_step=0, mat_rail=1)
    # Oberirdische Edelstahl-Produktleitungen vom Sudhaus (Y=3) zur Tankbatterie (Y=9.8) und in die KEG-Halle
    for ox in (-24.5, -23.5, -22.5):
        bm_add_pipe_run(bm_cat, [(ox, 2.6, 6.2), (ox, 13.8, 6.2)], 0.14, segments=12, mat_idx=2)
    bm_add_pipe_run(bm_cat, [(-13.4, 13.8, 6.2), (-5.2, 13.8, 6.2), (-5.2, 6.0, 6.2)], 0.15, segments=12, mat_idx=2)
    bm_to_obj(
        bm_cat, "brauerei_tank_laufsteg", col,
        mats=[M["stahl_verzinkt"], M["gelb_sicherheit"], M["edelstahl_gedreht"]],
        bevel=0.01, bevel_seg=1,
    )

    # 4. DREI MALZ-SILOS (schlank, Ø 3,0 m, H 16,8 m, mit Treppe & Förderbrücke zum Sudhaus)
    bm_silo = bmesh.new()
    silo_xs = [-5.0, -1.2, 2.6]
    silo_y = 18.2
    for sx in silo_xs:
        # 4 Stahlstützen auf Fundament
        for a in (0.785, 2.356, 3.927, 5.498):
            bm_add_box(bm_silo, (sx + 1.25 * math.cos(a), silo_y + 1.25 * math.sin(a), 1.85), (0.18, 0.18, 3.6), mat_idx=1)
        # Silokörper (Konus unten Z=1.2..3.6, Zylinder Ø 3,0 m bis 14.8, Kegeldach bis 16.8 m)
        s_prof = [
            (0.0, 1.05),
            (0.22, 1.05),
            (1.50, 3.55),
            (1.50, 14.85),
            (1.62, 14.85),
            (1.58, 14.95),
            (0.28, 16.75),
            (0.28, 17.05),
            (0.0, 17.05),
        ]
        bm_add_lathe(bm_silo, s_prof, segments=32, mat_idx=0, center_xy=(sx, silo_y))
        # Horizontale Versteifungsringe am Silo
        for rz in (5.5, 8.5, 11.5, 14.5):
            bm_add_cyl(bm_silo, (sx, silo_y, rz), 1.54, 0.10, segments=32, mat_idx=1, cap_ends=False)

    # Oberer Wartungssteg über allen 3 Silos + Förderbrücke rüber zum Sudhaus
    bm_add_box_bounds(bm_silo, -6.5, 5.8, silo_y - 0.85, silo_y + 0.85, 15.0, 15.18, mat_idx=1)
    bm_add_railing(bm_silo, (-6.5, silo_y - 0.80, 15.18), (5.8, silo_y - 0.80, 15.18), mat_idx=2)
    bm_add_railing(bm_silo, (-6.5, silo_y + 0.80, 15.18), (5.8, silo_y + 0.80, 15.18), mat_idx=2)
    # Eingehauste Malz-Förderbrücke von den Silos zum Sudhaus-Dach
    bm_add_pipe_run(bm_silo, [(2.6, silo_y, 16.0), (-14.0, silo_y, 16.0), (-14.0, 2.5, 13.5)], 0.34, segments=14, mat_idx=0)
    # Mehrstöckige Außentreppe neben den Silos (X = 4.6 .. 6.8)
    for lvl_z in (0.06, 3.8, 7.6, 11.4, 15.1):
        if lvl_z > 0.2:
            bm_add_box_bounds(bm_silo, 4.4, 6.8, silo_y - 1.2, silo_y + 1.2, lvl_z - 0.14, lvl_z, mat_idx=1)
    bm_add_stairs(bm_silo, (5.0, silo_y - 4.5, 0.06), (5.0, silo_y - 1.2, 3.8), width=1.0, mat_step=1, mat_rail=2)
    bm_add_stairs(bm_silo, (6.2, silo_y - 1.2, 3.8), (6.2, silo_y + 2.5, 7.6), width=1.0, mat_step=1, mat_rail=2)
    bm_add_stairs(bm_silo, (5.0, silo_y + 2.5, 7.6), (5.0, silo_y - 1.2, 11.4), width=1.0, mat_step=1, mat_rail=2)
    bm_add_stairs(bm_silo, (6.2, silo_y - 1.2, 11.4), (6.2, silo_y + 2.5, 15.1), width=1.0, mat_step=1, mat_rail=2)
    for px in (4.5, 6.7):
        for py in (silo_y - 1.1, silo_y + 1.1):
            bm_add_box(bm_silo, (px, py, 7.6), (0.16, 0.16, 15.1), mat_idx=1)

    bm_to_obj(
        bm_silo, "brauerei_malzsilos", col,
        mats=[M["edelstahl_tank"], M["stahl_verzinkt"], M["gelb_sicherheit"]],
        bevel=0.015, bevel_seg=1,
    )

    # 5. ABFÜLL- & KEG-HALLE (X: -5..+25, Y: -12..+10, 30 × 22 m) mit abnehmbarem `dach_keghalle`!
    build_hall_shell_and_roof(
        prefix="keghalle",
        col=col,
        x0=-5.0, x1=25.0, y0=-12.0, y1=10.0,
        z_floor=0.14, z_eave=7.5, z_ridge=8.6,
        M=M,
        doors_spec=[
            ("-Y", 2.0, 4.2, 4.4),
            ("-Y", 15.0, 4.2, 4.4),
            ("+X", -6.5, 3.2, 3.4),
            ("+X", -1.0, 3.2, 3.4),
            ("+X", 4.5, 3.2, 3.4),
            ("+Y", 15.0, 4.2, 4.4),
        ],
        windows_spec=[
            ("-Y", -3.8, -0.5, 4.8, 6.4),
            ("-Y", 4.8, 7.2, 4.8, 6.4),
            ("-Y", 18.5, 23.8, 4.8, 6.4),
            ("+Y", -3.5, 11.5, 4.8, 6.4),
            ("-X", -9.5, 7.5, 4.8, 6.4),
        ],
        roof_name="dach_keghalle",
        add_hepa_units=False,
        sign_side="-Y",
        sign_x=10.0,
        sign_z=5.4,
    )

    # 5b. INNENLEBEN DER KEG-HALLE (aufgeräumt, gut lesbar von 45° oben ohne Dach!)
    bm_in = bmesh.new()
    zf = 0.14
    # Bodenmarkierungen (Fahrwege & Lagerzonen)
    bm_add_box_bounds(bm_in, -4.2, 24.0, -1.6, 0.8, zf, zf + 0.012, mat_idx=5)   # Gelb gerahmter Haupt-Staplerweg
    bm_add_box_bounds(bm_in, -4.0, 23.8, -1.45, 0.65, zf, zf + 0.015, mat_idx=6) # Innenbereich grau

    # KEG-Reinigungs- und Füllanlage (Nordseite der Halle: X = -3.2 .. +21.0, Y = +2.2 .. +8.4)
    # Förderstrecke (U-Schleife aus Edelstahl-Rollenbahn bei Z = 0.82 m)
    conv_z = zf + 0.72
    # Haupt-Förderbandlinie 1 (Einlauf & Reinigung, Y = 6.2)
    bm_add_box_bounds(bm_in, -2.8, 20.5, 5.88, 6.52, conv_z - 0.10, conv_z, mat_idx=0)
    # Rücklauf / Abfüllstrecke (Y = 3.2)
    bm_add_box_bounds(bm_in, -2.8, 20.5, 2.88, 3.52, conv_z - 0.10, conv_z, mat_idx=0)
    # Querübergabe West (X = -2.8) & Ost (X = 20.2)
    bm_add_box_bounds(bm_in, -3.12, -2.48, 2.88, 6.52, conv_z - 0.10, conv_z, mat_idx=0)
    # Stützfüße der Förderstrecke
    for fx in range(-2, 22, 2):
        for fy in (3.2, 6.2):
            bm_add_box(bm_in, (fx, fy - 0.26, conv_z * 0.5), (0.07, 0.07, conv_z), mat_idx=1)
            bm_add_box(bm_in, (fx, fy + 0.26, conv_z * 0.5), (0.07, 0.07, conv_z), mat_idx=1)
    # Seitenführungen (Edelstahl-Geländerleisten entlang des Bands)
    for fy in (2.86, 3.54, 5.86, 6.54):
        bm_add_box(bm_in, (8.8, fy, conv_z + 0.14), (23.2, 0.03, 0.05), mat_idx=0)

    # 3 markante Edelstahl-Prozessstationen über der Förderstrecke (Außenwascher, CIP-Reiniger, Rundum-Füller)
    stations = [
        (1.5, 6.2, 4.6, 2.2, 2.5, "wascher"),
        (8.5, 6.2, 5.6, 2.4, 2.8, "cip"),
        (8.5, 3.2, 5.8, 2.5, 2.9, "fueller"),
    ]
    for sx, sy, sw, sd, sh_st, _ in stations:
        # Grundrahmen Edelstahl + SCHÄFER-blaue Kopfblende
        bm_add_box(bm_in, (sx, sy, zf + sh_st - 0.25), (sw, sd, 0.50), mat_idx=2)
        bm_add_box(bm_in, (sx, sy, zf + 0.45), (sw, sd, 0.90), mat_idx=0)
        # 4 Eckpfosten + transparente blaue Makrolon-Schutzverkleidung
        for dx in (-sw * 0.48, sw * 0.48):
            for dy in (-sd * 0.48, sd * 0.48):
                bm_add_box(bm_in, (sx + dx, sy + dy, zf + sh_st * 0.5), (0.10, 0.10, sh_st), mat_idx=1)
        bm_add_box(bm_in, (sx, sy - sd * 0.47, zf + 1.55), (sw - 0.3, 0.04, 1.35), mat_idx=4)
        bm_add_box(bm_in, (sx, sy + sd * 0.47, zf + 1.55), (sw - 0.3, 0.04, 1.35), mat_idx=4)
        # Grüne Status-Signalleuchte oben auf jeder Maschine
        bm_add_cyl(bm_in, (sx + sw * 0.42, sy - sd * 0.42, zf + sh_st + 0.30), 0.07, 0.55, segments=12, mat_idx=7)

    # CIP-Puffertanks (3 stehende Edelstahl-Puffertanks an der Nordwand hinter den Maschinen)
    for tx in (3.0, 5.4, 7.8):
        bm_add_cyl(bm_in, (tx, 8.6, zf + 2.0), 0.85, 3.6, segments=24, mat_idx=0)
        bm_add_pipe_run(bm_in, [(tx, 8.6, zf + 3.9), (tx, 6.2, zf + 3.9), (tx, 6.2, zf + 2.8)], 0.09, segments=10, mat_idx=0)

    # Bedienpult (HMI) zwischen Wasch- und Fülllinie
    bm_add_box(bm_in, (13.8, 4.7, zf + 0.75), (1.3, 0.7, 1.5), mat_idx=0)
    bm_add_box(bm_in, (13.8, 4.34, zf + 1.25), (0.95, 0.05, 0.55), mat_idx=8)

    # Palettier-Roboterzelle am Ostende der Förderstrecke (X = 18.2..22.8, Y = 2.0..7.5)
    # Schutzzaun in Sicherheitsgelb
    bm_add_railing(bm_in, (17.8, 1.8, zf), (23.2, 1.8, zf), height=1.8, post_step=1.8, mat_idx=5)
    bm_add_railing(bm_in, (23.2, 1.8, zf), (23.2, 7.6, zf), height=1.8, post_step=1.8, mat_idx=5)
    # Roboter-Sockel + Knickarm (Orange + Anthrazit)
    bm_add_cyl(bm_in, (20.4, 4.7, zf + 0.35), 0.55, 0.70, segments=20, mat_idx=1)
    bm_add_cyl(bm_in, (20.4, 4.7, zf + 0.95), 0.36, 0.55, segments=18, mat_idx=3)
    bm_add_pipe(bm_in, (20.4, 4.7, zf + 1.15), (19.6, 4.7, zf + 2.45), 0.16, segments=14, mat_idx=3)
    bm_add_pipe(bm_in, (19.6, 4.7, zf + 2.45), (21.1, 4.2, zf + 2.15), 0.13, segments=14, mat_idx=3)
    bm_add_box(bm_in, (21.2, 4.1, zf + 1.85), (0.55, 0.55, 0.35), mat_idx=1)  # KEG-Greifkopf

    # Schwerlastregale für das KEG-Palettenlager (Südwest der Halle: X = -3.8..+12.2, Y = -10.8..-3.2)
    for ry in (-9.6, -5.2):
        for rx in (-2.0, 1.2, 4.4, 7.6, 10.8):
            bm_add_rack_bay(
                bm_in, rx, ry, length_x=3.1, depth_y=1.15,
                levels_z=[zf + 1.75, zf + 3.45], height_z=4.2,
                mat_upright=9, mat_beam=3,
            )

    bm_to_obj(
        bm_in, "keghalle_einrichtung", col,
        mats=[
            M["edelstahl_gedreht"], M["stahl_anthrazit"], M["schaefer_blau"],
            M["regal_orange"], M["glas_schutz_blau"], M["gelb_sicherheit"],
            M["hallenboden"], M["status_gruen"], M["display_blau"], M["regal_blau"],
        ],
        bevel=0.012, bevel_seg=1,
    )

    # 28 KEG-Instanzen ordentlich auf der Förderstrecke + 8 animierte KEGs + drehender Füllerkopf!
    keg_i = 1
    for kx in [-2.2, -1.3, -0.4, 0.5, 4.5, 5.4, 12.2, 13.1, 14.0, 14.9, 15.8, 16.7, 17.6, 18.5]:
        add_collection_instance(f"keghalle_band_keg_{keg_i:02d}", col_keg, col, location=(kx, 6.2, conv_z))
        keg_i += 1
    for kx in [-2.2, -1.3, -0.4, 0.5, 1.4, 2.3, 3.2, 4.1, 12.2, 13.1, 14.0, 14.9, 15.8, 16.7]:
        add_collection_instance(f"keghalle_band_keg_{keg_i:02d}", col_keg, col, location=(kx, 3.2, conv_z))
        keg_i += 1
    # Animierte Durchlauf-KEGs (`brauerei_keg_band_x_*`) & Füllkarussell (`brauerei_fueller_dreh_z`)
    for idx_ak, akx in enumerate((-2.8, 0.0, 2.8, 5.2, 11.6, 13.8, 16.0, 18.2), start=1):
        add_collection_instance(f"brauerei_keg_band_x_{idx_ak:02d}", col_keg, col, location=(akx, 3.2, conv_z))
    bm_fl = bmesh.new()
    bm_add_cyl(bm_fl, (0.0, 0.0, 0.0), 0.72, 0.14, segments=20, mat_idx=0)
    for k_f in range(6):
        ang_f = k_f * math.tau / 6.0
        bm_add_cyl(bm_fl, (math.cos(ang_f) * 0.55, math.sin(ang_f) * 0.55, -0.24), 0.06, 0.42, segments=10, mat_idx=1)
    fill_o = bm_to_obj(bm_fl, "brauerei_fueller_dreh_z", col, mats=[M["edelstahl_gedreht"], M["schaefer_blau"]])
    fill_o.location = (8.5, 3.2, conv_z + 1.05)

    # SCHÄFER Edelstahl-IBC-Container in der KEG-Halle (Hefetanks / Grundstoffe bei X=-3..+3, Y=0.2)
    for idx_ibc, ix_h in enumerate((-2.5, -0.9, 0.7, 2.3), start=1):
        add_collection_instance(f"brauerei_ibc_halle_{idx_ibc:02d}", col_ibc, col, location=(ix_h, 0.2, zf))

    # KEG-Paletten im Hallenlager (Regale + Boden-Bereitstellungsflächen, alles Instanzen!)
    pal_i = 1
    for ry in (-9.6, -5.2):
        for rx in (-2.7, -1.3, 0.5, 1.9, 3.7, 5.1, 6.9, 8.3, 10.1, 11.5):
            # Untere Ebene & 1. Regalebene bestücken
            add_collection_instance(f"keghalle_pal_{pal_i:02d}", col_keg_pal, col, location=(rx, ry, zf))
            pal_i += 1
            if (pal_i % 3) != 0:
                add_collection_instance(f"keghalle_pal_{pal_i:02d}", col_keg_pal, col, location=(rx, ry, zf + 1.75))
                pal_i += 1
    # Bereitstellungs-Paletten vor der Lkw-Rampe (Ostseite der Halle)
    for py in (-9.4, -7.8, -6.2, -4.6):
        add_collection_instance(f"keghalle_pal_{pal_i:02d}", col_keg_pal, col, location=(19.8, py, zf))
        pal_i += 1

    # 2 Gabelstapler in der KEG-Halle (Gabeln exakt IN der KEG-Palette! +pi/2 dreht −Y nach +X)
    add_mesh_instance("keghalle_stapler_01", forklift_mesh, col, location=(15.4, -0.4, zf), rotation=(0, 0, math.pi * 0.5))
    add_collection_instance(f"keghalle_pal_{pal_i:02d}", col_keg_pal, col, location=(17.15, -0.4, zf + 0.08), rotation=(0, 0, math.pi * 0.5))
    pal_i += 1
    add_mesh_instance("keghalle_stapler_02", forklift_mesh, col, location=(21.8, -5.8, zf), rotation=(0, 0, math.pi * 0.75))

    # 6. LKW-RAMPE (Ostseite der KEG-Halle: X = 25.0..28.8, Y = -10.5..+7.5)
    bm_rmp = bmesh.new()
    bm_add_box_bounds(bm_rmp, 25.0, 28.4, -10.2, 7.2, 0.06, 1.22, mat_idx=0)  # Betonrampe
    # 3 Lkw-Andockbuchten mit Torabdichtungen, Überladebrücken & Gummipuffern
    for dy in (-6.5, -1.0, 4.5):
        bm_add_box(bm_rmp, (28.48, dy, 1.18), (0.20, 2.2, 0.10), mat_idx=1)          # Überladebrücke
        bm_add_box(bm_rmp, (28.50, dy - 1.35, 1.05), (0.22, 0.22, 0.48), mat_idx=2)  # Gummipuffer
        bm_add_box(bm_rmp, (28.50, dy + 1.35, 1.05), (0.22, 0.22, 0.48), mat_idx=2)
        # Schwarze Torabdichtung an der Hallenwand
        bm_add_box(bm_rmp, (25.25, dy - 1.65, 2.95), (0.55, 0.28, 3.5), mat_idx=2)
        bm_add_box(bm_rmp, (25.25, dy + 1.65, 2.95), (0.55, 0.28, 3.5), mat_idx=2)
        bm_add_box(bm_rmp, (25.25, dy, 4.65), (0.55, 3.58, 0.45), mat_idx=2)
        # Gelbe Lkw-Einfahrhilfen auf dem Hof
        for sy in (-1.55, 1.55):
            bm_add_pipe(bm_rmp, (28.7, dy + sy, 0.24), (33.6, dy + sy, 0.24), 0.09, segments=10, mat_idx=3)
    # Vordach über der Rampe mit SCHÄFER-Blau-Blende
    bm_add_box_bounds(bm_rmp, 25.0, 29.5, -10.4, 7.4, 5.15, 5.45, mat_idx=1)
    bm_add_box_bounds(bm_rmp, 29.42, 29.56, -10.4, 7.4, 5.15, 5.45, mat_idx=4)
    # Rampentreppe + Geländer am Südende
    bm_add_stairs(bm_rmp, (26.8, -12.6, 0.06), (26.8, -10.2, 1.22), width=1.1, mat_step=1, mat_rail=3)
    bm_add_railing(bm_rmp, (28.3, -10.1, 1.22), (28.3, -8.3, 1.22), mat_idx=3)
    bm_to_obj(
        bm_rmp, "brauerei_lkw_rampe", col,
        mats=[M["beton_hell"], M["stahl_anthrazit"], M["gummi_dunkel"], M["gelb_sicherheit"], M["schaefer_blau"]],
        bevel=0.015, bevel_seg=1,
    )

    # 7. GROSSES KEG-LEERGUTLAGER IM HOF (viele Paletten-Instanzen, 1- und 2-fach gestapelt!)
    hof_i = 1
    # Süd-Hofblock (X: -3.5..+23.0, Y: -21.8..-14.8) – 3 Blöcke mit sauberen Staplergassen
    for block_x in (-2.5, 6.8, 16.1):
        for col_k in range(4):
            for row_k in range(3):
                px = block_x + col_k * 1.48
                py = -21.0 + row_k * 1.15
                add_collection_instance(f"hof_leergut_{hof_i:02d}", col_keg_pal, col, location=(px, py, 0.06))
                hof_i += 1
                # Hintere Reihen 2-hoch gestapelt!
                if row_k >= 1 and (col_k + row_k) % 2 == 0:
                    add_collection_instance(f"hof_leergut_{hof_i:02d}", col_keg_pal, col, location=(px, py, 0.06 + 1.362))
                    hof_i += 1

    # Nord-Ost-Hofblock (X: 9.5..24.5, Y: 13.5..21.5)
    for col_k in range(7):
        for row_k in range(3):
            px = 10.5 + col_k * 1.55
            py = 14.2 + row_k * 1.20
            add_collection_instance(f"hof_leergut_{hof_i:02d}", col_keg_pal, col, location=(px, py, 0.06))
            hof_i += 1
            if row_k == 2:
                add_collection_instance(f"hof_leergut_{hof_i:02d}", col_keg_pal, col, location=(px, py, 0.06 + 1.362))
                hof_i += 1

    # SCHÄFER Edelstahl-IBC-Lager im Hof-Südwest (X: -9.5..-5.0, Y: -22.2..-14.5)
    ibc_y_i = 1
    for bx_i in (-9.0, -7.2, -5.6):
        for by_i in (-21.0, -19.2):
            add_collection_instance(f"brauerei_ibc_stapel_{ibc_y_i:02d}", col_ibc_stapel, col, location=(bx_i, by_i, 0.06))
            ibc_y_i += 1
        add_collection_instance(f"brauerei_ibc_hof_{ibc_y_i:02d}", col_ibc, col, location=(bx_i, -16.8, 0.06))
        ibc_y_i += 1


# ---------- 8. Sammlung 6: `biergarten` (Ausschank vor dem Sudhaus) ----------


def build_biergarten(col, col_keg, M):
    """
    Sammlung `biergarten` (18 × 12 m, X: -9..+9, Y: -6..+6, Boden Z = 0, Front −Y):
    - Kies-/Pflasterterrasse mit Randsteinen
    - Ausschank-Pavillon / Zapfstelle mit Zapfsäule und 8 sichtbaren SCHÄFER-KEGs dahinter
    - 8 Bierbank-Garnituren (Tisch + 2 Bänke, Instanzen) mit kleinen Biergläsern
    - 5 weiße Gastro-Sonnenschirme (Instanzen)
    """
    # 1. Kiesterrasse + Steinumrandung + zentraler Plattenweg (18 × 12 m, Z = 0..0.06)
    bm_bg = bmesh.new()
    bm_add_box_bounds(bm_bg, -9.0, 9.0, -6.0, 6.0, 0.00, 0.055, mat_idx=0)
    # Gepflasterter Mittelweg & Ausschank-Vorplatz
    bm_add_box_bounds(bm_bg, -1.2, 1.2, -5.9, 2.2, 0.055, 0.072, mat_idx=1)
    bm_add_box_bounds(bm_bg, -4.6, 4.6, 1.6, 5.6, 0.055, 0.075, mat_idx=1)
    # Randsteine umlaufend (mit Eingangslücke vorn −Y)
    bm_add_box_bounds(bm_bg, -9.0, -1.25, -6.0, -5.78, 0.055, 0.24, mat_idx=2)
    bm_add_box_bounds(bm_bg, 1.25, 9.0, -6.0, -5.78, 0.055, 0.24, mat_idx=2)
    bm_add_box_bounds(bm_bg, -9.0, 9.0, 5.78, 6.0, 0.055, 0.24, mat_idx=2)
    bm_add_box_bounds(bm_bg, -9.0, -8.78, -6.0, 6.0, 0.055, 0.24, mat_idx=2)
    bm_add_box_bounds(bm_bg, 8.78, 9.0, -6.0, 6.0, 0.055, 0.24, mat_idx=2)
    # Niedriger Holzzaun / Lichterketten-Pfosten an den Ecken
    for px in (-8.7, -4.3, 4.3, 8.7):
        for py in (-5.7, 5.7):
            bm_add_box(bm_bg, (px, py, 1.35), (0.11, 0.11, 2.60), mat_idx=3)
    bm_to_obj(
        bm_bg, "biergarten_terrasse", col,
        mats=[M["kies_biergarten"], M["pflaster"], M["naturstein_hell"], M["holz_dunkel"]],
        bevel=0.012, bevel_seg=1,
    )

    # 2. Zapfstelle / Ausschank-Pavillon (X: -4.2..+4.2, Y: +2.0..+5.4) mit sichtbarem KEG-Lager dahinter!
    bm_zapf = bmesh.new()
    # Klinker-Sockeltheke vorn (Y = 2.0..2.75) & seitlich
    bm_add_box_bounds(bm_zapf, -3.4, 3.4, 2.05, 2.68, 0.075, 1.02, mat_idx=0)
    # Massive Holz-Thekenplatte
    bm_add_box_bounds(bm_zapf, -3.55, 3.55, 1.92, 2.82, 1.02, 1.10, mat_idx=1)
    # Edelstahl-Tropfblech & 3-hahnige Messing-Zapfsäule auf der Theke
    bm_add_box(bm_zapf, (0.0, 2.38, 1.115), (1.35, 0.36, 0.03), mat_idx=3)
    bm_add_cyl(bm_zapf, (0.0, 2.48, 1.38), 0.075, 0.52, segments=20, mat_idx=4)
    bm_add_box(bm_zapf, (0.0, 2.48, 1.62), (0.68, 0.14, 0.14), mat_idx=4)
    for tx in (-0.22, 0.0, 0.22):
        bm_add_pipe(bm_zapf, (tx, 2.42, 1.60), (tx, 2.26, 1.56), 0.018, segments=10, mat_idx=4)
        bm_add_pipe(bm_zapf, (tx, 2.32, 1.64), (tx, 2.28, 1.78), 0.012, segments=8, mat_idx=5)

    # Holz-Ständerwerk (6 kräftige Holzpfosten, hinten/seitlich offen damit man die KEGs dahinter klar sieht!)
    for px in (-3.6, 0.0, 3.6):
        for py in (2.20, 5.15):
            bm_add_box(bm_zapf, (px, py, 1.55), (0.16, 0.16, 2.96), mat_idx=2)
    # Offene Rückwand-Lattung nur halbhoch / luftig + KEG-Podest hinten (Y = 3.5..5.1)
    bm_add_box_bounds(bm_zapf, -3.5, 3.5, 3.65, 5.10, 0.075, 0.18, mat_idx=2)  # Holz-KEG-Podest
    # Warmes Unter-Dach-Lichtband über der Theke
    bm_add_box(bm_zapf, (0.0, 2.55, 2.88), (5.8, 0.25, 0.08), mat_idx=7)

    # Überstehendes glattes Satteldach des Ausschank-Pavillons (Z = 2.95 .. 4.05 m, kein Treppen-Look!)
    bm_add_gable_roof(
        bm_zapf, -3.75, 3.75, 2.05, 5.25,
        z_eave=2.98, z_ridge=4.05,
        overhang_x=0.65, overhang_y=0.60, thickness=0.14,
        mat_roof=6, mat_gable=2, gable_thick=0.18,
        seam_step=0.95, mat_seam=5,
    )
    # Lichterkette zwischen den Eckpfosten (dezente warme Glühlampen über dem Biergarten!)
    for py in (-5.7, 5.7):
        bm_add_pipe(bm_zapf, (-8.7, py, 2.55), (8.7, py, 2.55), 0.012, segments=6, mat_idx=5)
        for lx in (-7.2, -5.4, -3.6, -1.8, 0.0, 1.8, 3.6, 5.4, 7.2):
            bm_add_cyl(bm_zapf, (lx, py, 2.46), 0.045, 0.09, segments=10, mat_idx=7)

    # Bierschläuche von den KEGs zur Zapfsäule (schwarze Leitungen)
    for kx in (-1.2, -0.4, 0.4, 1.2):
        bm_add_pipe_run(bm_zapf, [(kx, 4.15, 0.77), (kx, 3.40, 0.92), (0.0, 2.55, 0.95)], 0.016, segments=8, mat_idx=5)

    bm_to_obj(
        bm_zapf, "biergarten_zapfstelle", col,
        mats=[
            M["klinker"], M["holz_bierbank"], M["holz_dunkel"], M["edelstahl_gedreht"],
            M["messing"], M["gummi_dunkel"], M["dach_schiefer"], M["licht_warm"],
        ],
        bevel=0.008, bevel_seg=2,
    )
    # SCHÄFER-Emblem-Schild mittig oben an der Ausschank-Traufe (Front −Y)
    add_logo_plaque(
        "biergarten_schild", col,
        center=(0.0, 1.98, 2.72), width=0.62, height=0.62,
        normal_axis="-Y", mat_plate=M["weiss_putz"], mat_logo=M["schaefer_zeichen"],
        thickness=0.03,
    )

    # 8 SCHÄFER 50L Edelstahl-KEGs direkt sichtbar hinter & neben der Zapfstelle (Instanzen!)
    keg_spots = [
        (-2.6, 4.15, 0.18), (-1.9, 4.15, 0.18), (-1.2, 4.15, 0.18), (-0.4, 4.15, 0.18),
        (0.4, 4.15, 0.18), (1.2, 4.15, 0.18), (1.9, 4.15, 0.18), (2.6, 4.15, 0.18),
        # 2 stehend gut sichtbar als Ersatz-KEGs neben der Theke rechts & links!
        (-4.05, 3.10, 0.075), (-4.05, 3.65, 0.075), (4.05, 3.10, 0.075), (4.05, 3.65, 0.075),
    ]
    for i, loc in enumerate(keg_spots, 1):
        add_collection_instance(f"biergarten_keg_{i:02d}", col_keg, col, location=loc)

    # 3. Bierbank-Garnitur als verknüpftes Mesh (8 Garnituren = Tisch + 2 Bänke + Biergläser)
    bm_gar = bmesh.new()
    # Tischplatte (2.20 × 0.70 m, Z = 0.75 m)
    bm_add_box(bm_gar, (0.0, 0.0, 0.755), (2.20, 0.70, 0.032), mat_idx=0)
    # 2 Tisch-Klappgestelle (grün lackierter Stahl)
    for tx in (-0.82, 0.82):
        bm_add_box(bm_gar, (tx, -0.26, 0.37), (0.035, 0.035, 0.74), mat_idx=1)
        bm_add_box(bm_gar, (tx, 0.26, 0.37), (0.035, 0.035, 0.74), mat_idx=1)
        bm_add_box(bm_gar, (tx, 0.0, 0.03), (0.035, 0.56, 0.035), mat_idx=1)
        bm_add_box(bm_gar, (tx, 0.0, 0.68), (0.035, 0.56, 0.035), mat_idx=1)
    # 2 Bierbänke (je 2.20 × 0.26 m, Z = 0.47 m)
    for sy in (-0.64, 0.64):
        bm_add_box(bm_gar, (0.0, sy, 0.475), (2.20, 0.26, 0.028), mat_idx=0)
        for bx in (-0.82, 0.82):
            bm_add_box(bm_gar, (bx, sy - 0.09, 0.23), (0.03, 0.03, 0.46), mat_idx=1)
            bm_add_box(bm_gar, (bx, sy + 0.09, 0.23), (0.03, 0.03, 0.46), mat_idx=1)
            bm_add_box(bm_gar, (bx, sy, 0.025), (0.03, 0.21, 0.03), mat_idx=1)
    # Kleine Biergläser auf dem Tisch (charmanter Detailakzent!)
    for gx, gy in [(-0.55, -0.14), (0.42, 0.12)]:
        bm_add_cyl(bm_gar, (gx, gy, 0.84), 0.042, 0.14, segments=14, mat_idx=2)
        bm_add_cyl(bm_gar, (gx, gy, 0.925), 0.043, 0.032, segments=14, mat_idx=3)

    bmesh.ops.recalc_face_normals(bm_gar, faces=bm_gar.faces)
    gar_mesh = bpy.data.meshes.new("bierbank_garnitur_mesh")
    bm_gar.to_mesh(gar_mesh)
    bm_gar.free()
    set_smooth(gar_mesh, True)
    assign_materials(gar_mesh, [M["holz_bierbank"], M["bier_gruen"], M["bier_bernstein"], M["schirm_weiss"]])

    gar_positions = [
        (-6.2, -3.8), (-3.2, -3.8), (-6.2, -1.2), (-3.2, -1.2),
        (3.2, -3.8), (6.2, -3.8), (3.2, -1.2), (6.2, -1.2),
    ]
    for i, (gx, gy) in enumerate(gar_positions, 1):
        add_mesh_instance(f"bierbank_garnitur_{i:02d}", gar_mesh, col, location=(gx, gy, 0.055))

    # 4. Weiße Gastro-Sonnenschirme (5 Stück, verknüpftes Mesh, aus 300 m sofort lesbar!)
    bm_sch = bmesh.new()
    # Schwerer Betonsockel (Z = 0..0.14)
    bm_add_box(bm_sch, (0.0, 0.0, 0.07), (0.68, 0.68, 0.14), mat_idx=2)
    # Schirmmast (Aluminium/Edelstahl)
    bm_add_cyl(bm_sch, (0.0, 0.0, 1.48), 0.042, 2.75, segments=16, mat_idx=1)
    # Quadratischer weißer Schirm-Baldachin (3.30 × 3.30 m, flache Pyramide mit Volant-Rand)
    v_top = bm_sch.verts.new((0.0, 0.0, 2.98))
    hs = 1.68
    z_e = 2.38
    ring_c = [
        bm_sch.verts.new((-hs, -hs, z_e)),
        bm_sch.verts.new((hs, -hs, z_e)),
        bm_sch.verts.new((hs, hs, z_e)),
        bm_sch.verts.new((-hs, hs, z_e)),
    ]
    ring_v = [
        bm_sch.verts.new((-hs, -hs, z_e - 0.16)),
        bm_sch.verts.new((hs, -hs, z_e - 0.16)),
        bm_sch.verts.new((hs, hs, z_e - 0.16)),
        bm_sch.verts.new((-hs, hs, z_e - 0.16)),
    ]
    for i in range(4):
        ni = (i + 1) % 4
        f1 = bm_sch.faces.new((ring_c[i], ring_c[ni], v_top))
        f1.material_index = 0
        f2 = bm_sch.faces.new((ring_v[i], ring_v[ni], ring_c[ni], ring_c[i]))
        f2.material_index = 0
        # Streben unter dem Schirm
        bm_add_pipe(bm_sch, (0.0, 0.0, 2.15), (ring_c[i].co.x * 0.95, ring_c[i].co.y * 0.95, z_e), 0.015, segments=6, mat_idx=1)
    # Windhaube ganz oben
    bm_add_cyl(bm_sch, (0.0, 0.0, 3.04), 0.14, 0.10, radius_top=0.02, segments=12, mat_idx=0)

    bmesh.ops.recalc_face_normals(bm_sch, faces=bm_sch.faces)
    sch_mesh = bpy.data.meshes.new("sonnenschirm_weiss_mesh")
    bm_sch.to_mesh(sch_mesh)
    bm_sch.free()
    set_smooth(sch_mesh, False)
    assign_materials(sch_mesh, [M["schirm_weiss"], M["edelstahl_matt"], M["beton_hell"]])

    schirm_positions = [
        (-6.2, -3.0), (-6.2, 0.6), (6.2, -3.0), (6.2, 0.6), (-3.5, -3.8), (3.5, -3.8),
    ]
    for i, (sx, sy) in enumerate(schirm_positions, 1):
        add_mesh_instance(f"biergarten_schirm_{i:02d}", sch_mesh, col, location=(sx, sy, 0.055))


# ---------- 9. Sammlung 7: `chemiepark` (Chemie-/Pharma-Anlage ca. 80 × 60 m) ----------


def build_chemiepark(col, col_ibc, col_ibc_stapel, M, forklift_mesh):
    """
    Sammlung `chemiepark` (80 × 60 m, X: -40..+40, Y: -30..+30, Boden Z = 0, Front −Y):
    - Mehrstöckiges Produktionsgebäude (helles Metall) + offenes Stahlgerüst-Anlagenteil
      (Reaktoren, Kolonnen, bunte Rohrleitungen, Treppen, gelbe Geländer)
    - Tanklager in Beton-Auffangwanne (3 stehende + 3 liegende Tanks)
    - Erhöhte Rohrbrücke zwischen Produktion, Tanklager & Abfüllhalle
    - Abfüllhalle mit abnehmbarem `dach_abfuellhalle` (IBC-Abfüllstation mit Waage,
      IBC-Regallager & Stapel, Reinraum-Schleuse, Stapler)
    - IBC-Freilager mit Stahl-Überdachung (viele `ibc_stapel`-Instanzen)
    - Lkw-Andockstelle an der Südfront (−Y)
    """
    # 1. Geländeplatte, Werksstraßen, Betonflächen & Sicherheitsmarkierungen (80 × 60 m, Z = 0)
    bm_g = bmesh.new()
    bm_add_box_bounds(bm_g, -40.0, 40.0, -30.0, 30.0, 0.00, 0.06, mat_idx=0)      # Beton-Basisplatte
    # Werksstraßen (Asphalt): Süd-Hauptstraße (−Y), Mittelstraße zwischen West/Ost, Ost-Umfahrung
    bm_add_box_bounds(bm_g, -39.5, 39.5, -29.6, -21.2, 0.06, 0.08, mat_idx=1)     # Süd-Zufahrt & Lkw-Hof
    bm_add_box_bounds(bm_g, -4.5, 5.2, -21.2, 29.2, 0.06, 0.08, mat_idx=1)        # Mittelstraße unter Rohrbrücke
    bm_add_box_bounds(bm_g, -39.5, 39.5, -1.8, 3.8, 0.06, 0.08, mat_idx=1)        # Querstraße Nord/Süd
    # Gelbe Leitlinien & Sperrzonen
    for mx in (-4.4, 5.1):
        bm_add_box_bounds(bm_g, mx - 0.08, mx + 0.08, -21.0, 28.5, 0.08, 0.09, mat_idx=3)
    bm_add_box_bounds(bm_g, -38.5, 38.5, -21.3, -21.1, 0.08, 0.09, mat_idx=3)
    # Randsteine
    bm_add_box_bounds(bm_g, -40.0, 40.0, 29.7, 30.0, 0.06, 0.22, mat_idx=2)
    bm_add_box_bounds(bm_g, -40.0, -39.7, -30.0, 30.0, 0.06, 0.22, mat_idx=2)
    bm_add_box_bounds(bm_g, 39.7, 40.0, -30.0, 30.0, 0.06, 0.22, mat_idx=2)
    bm_to_obj(
        bm_g, "chemiepark_gelaende", col,
        mats=[M["beton"], M["asphalt"], M["beton_hell"], M["gelb_sicherheit"]],
        bevel=0.015, bevel_seg=1,
    )

    # 2. PRODUKTIONSGEBÄUDE (West-Nord: X = -38..-22, Y = +4.5..+27.5, 4 Stockwerke = 16,4 m, helles Metall)
    bm_pr = bmesh.new()
    px0, px1, py0, py1, ph = -38.0, -22.0, 4.5, 27.5, 16.4
    bm_add_box_bounds(bm_pr, px0, px1, py0, py1, 0.06, 1.2, mat_idx=0)      # Betonsockel
    bm_add_box_bounds(bm_pr, px0, px1, py0, py1, 1.2, ph, mat_idx=1)        # Helle Metallfassade
    # Attika + SCHÄFER-Blaues Dachband
    bm_add_box_bounds(bm_pr, px0 - 0.15, px1 + 0.15, py0 - 0.15, py1 + 0.15, ph, ph + 0.55, mat_idx=2)
    bm_add_box_bounds(bm_pr, px0 - 0.20, px1 + 0.20, py0 - 0.20, py1 + 0.20, ph - 0.55, ph - 0.08, mat_idx=4)
    # 4 Etagen umlaufende Fensterbänder (Süd −Y, West −X, Nord +Y)
    for fz in (2.5, 6.2, 9.9, 13.4):
        # Südfront (−Y)
        bm_add_box_bounds(bm_pr, px0 + 1.2, px1 - 4.2, py0 - 0.08, py0 + 0.08, fz, fz + 1.85, mat_idx=2)
        bm_add_box_bounds(bm_pr, px0 + 1.35, px1 - 4.35, py0 - 0.11, py0 + 0.06, fz + 0.12, fz + 1.73, mat_idx=3)
        # Westfront (−X)
        bm_add_box_bounds(bm_pr, px0 - 0.08, px0 + 0.08, py0 + 1.5, py1 - 1.5, fz, fz + 1.85, mat_idx=2)
        bm_add_box_bounds(bm_pr, px0 - 0.11, px0 + 0.06, py0 + 1.65, py1 - 1.65, fz + 0.12, fz + 1.73, mat_idx=3)
        # Sprossen
        for mx in range(-36, -26, 2):
            bm_add_box(bm_pr, (mx, py0 - 0.09, fz + 0.92), (0.08, 0.18, 1.85), mat_idx=2)
    # Verglaster Treppenhaus-Risalit an der Süd-Ost-Ecke des Produktionsgebäudes
    bm_add_box_bounds(bm_pr, -25.4, -22.2, py0 - 0.45, py0 + 0.2, 1.2, ph + 0.8, mat_idx=2)
    bm_add_box_bounds(bm_pr, -25.1, -22.5, py0 - 0.50, py0 + 0.1, 1.5, ph + 0.4, mat_idx=3)
    # Dach-Technik (Abluftwäscher, Kältemaschinen, Kamine)
    bm_add_box(bm_pr, (-33.0, 21.0, ph + 1.6), (5.5, 4.0, 2.2), mat_idx=5)
    bm_add_cyl(bm_pr, (-26.5, 22.0, ph + 2.8), 0.75, 4.6, segments=22, mat_idx=5)
    bm_add_cyl(bm_pr, (-28.5, 22.0, ph + 2.2), 0.55, 3.4, segments=20, mat_idx=5)
    bm_to_obj(
        bm_pr, "chemie_produktionsgebaeude", col,
        mats=[M["beton"], M["fassade_hell"], M["stahl_anthrazit"], M["glas_industrie"], M["schaefer_blau"], M["edelstahl_matt"]],
        bevel=0.02, bevel_seg=2,
    )

    # 3. OFFENES STAHLGERÜST-ANLAGENTEIL (X: -22..-5.5, Y: +5.0..+26.5, 4 Ebenen, Reaktoren, Kolonnen, bunte Rohre, gelbe Geländer!)
    bm_st = bmesh.new()
    gx_cols = [-21.6, -16.4, -11.2, -6.0]
    gy_cols = [5.4, 12.2, 19.0, 25.8]
    decks_z = [4.0, 8.0, 12.0, 16.0]

    # Haupt-Stahlstützen (H-Stahl-Stützen, 0.06..16.2 m)
    for cx in gx_cols:
        for cy in gy_cols:
            bm_add_box(bm_st, (cx, cy, 8.1), (0.34, 0.34, 16.2), mat_idx=0)
            bm_add_box(bm_st, (cx, cy, 0.18), (0.58, 0.58, 0.24), mat_idx=2)

    # Geschoss-Stahlträger, Gitterrost-Decken, Diagonal-Kreuzverbände & Sicherheitsgeländer gelb
    for dz in decks_z:
        # Quer- und Längsträger
        for cy in gy_cols:
            bm_add_box(bm_st, (-13.8, cy, dz - 0.18), (16.0, 0.26, 0.34), mat_idx=0)
        for cx in gx_cols:
            bm_add_box(bm_st, (cx, 15.6, dz - 0.18), (0.26, 20.8, 0.34), mat_idx=0)
        # Gitterrost-Bühnenfläche (leicht ausgespart für Kolonnen)
        bm_add_box_bounds(bm_st, -21.5, -6.1, 5.5, 25.7, dz - 0.04, dz + 0.04, mat_idx=2)
        # Gelbe Sicherheitsgeländer rund um jede offene Ebene!
        bm_add_railing(bm_st, (-21.5, 5.5, dz + 0.04), (-6.1, 5.5, dz + 0.04), mat_idx=1)
        bm_add_railing(bm_st, (-21.5, 25.7, dz + 0.04), (-6.1, 25.7, dz + 0.04), mat_idx=1)
        bm_add_railing(bm_st, (-6.1, 5.5, dz + 0.04), (-6.1, 25.7, dz + 0.04), mat_idx=1)

    # Markante Stahl-Diagonalverstrebungen (X-Verbände an Süd- und Ostseite des Gerüsts)
    for k in range(len(decks_z)):
        z_a = 0.2 if k == 0 else decks_z[k - 1]
        z_b = decks_z[k]
        bm_add_pipe(bm_st, (-21.6, 5.4, z_a), (-16.4, 5.4, z_b), 0.075, segments=8, mat_idx=0)
        bm_add_pipe(bm_st, (-16.4, 5.4, z_a), (-21.6, 5.4, z_b), 0.075, segments=8, mat_idx=0)
        bm_add_pipe(bm_st, (-6.0, 19.0, z_a), (-6.0, 25.8, z_b), 0.075, segments=8, mat_idx=0)
        bm_add_pipe(bm_st, (-6.0, 25.8, z_a), (-6.0, 19.0, z_b), 0.075, segments=8, mat_idx=0)

    # Außenliegende Industrietreppe an der Ostseite (X = -5.4..-4.4) mit gelben Geländern über alle 4 Ebenen!
    bm_add_stairs(bm_st, (-5.2, 6.2, 0.08), (-5.2, 11.8, 4.04), width=1.15, mat_step=2, mat_rail=1)
    bm_add_stairs(bm_st, (-5.2, 12.6, 4.04), (-5.2, 18.2, 8.04), width=1.15, mat_step=2, mat_rail=1)
    bm_add_stairs(bm_st, (-5.2, 18.2, 8.04), (-5.2, 12.6, 12.04), width=1.15, mat_step=2, mat_rail=1)
    bm_add_stairs(bm_st, (-5.2, 11.8, 12.04), (-5.2, 6.2, 16.04), width=1.15, mat_step=2, mat_rail=1)

    bm_to_obj(
        bm_st, "chemie_stahlgeruest", col,
        mats=[M["stahl_grau"], M["gelb_sicherheit"], M["gitterrost"]],
        bevel=0.012, bevel_seg=1,
    )

    # 3b. PROZESSAPPARATE IM STAHLGERÜST (2 hohe Destillationskolonnen, 3 Rührkesselreaktoren, Wärmetauscher, bunte Rohre!)
    bm_app = bmesh.new()
    # 2 hohe Destillations-Kolonnen (ragen markant bis 25,5 m & 22,5 m über das Gerüst!)
    kolonnen = [
        (-13.8, 15.6, 1.05, 25.8, [17.8, 21.6, 24.4]),
        (-18.6, 22.0, 0.85, 22.4, [17.6, 20.8]),
    ]
    for kx, ky, kr, kh, plats in kolonnen:
        k_prof = [
            (kr * 1.15, 0.06), (kr * 1.15, 1.4), (kr, 1.6),
            (kr, kh - 1.4),
        ]
        for j in range(1, 9):
            a = (j / 8.0) * math.pi * 0.5
            k_prof.append((kr * math.cos(a), (kh - 1.4) + (kr * 1.1) * math.sin(a)))
        bm_add_lathe(bm_app, k_prof, segments=32, mat_idx=0, center_xy=(kx, ky))
        # Runde Wartungsbühnen mit gelben Geländern um die Kolonnen!
        for pz in plats:
            bm_add_cyl(bm_app, (kx, ky, pz), kr + 0.85, 0.10, segments=24, mat_idx=1)
            n_g = 16
            for gi in range(n_g):
                a0 = 2.0 * math.pi * gi / n_g
                a1 = 2.0 * math.pi * (gi + 1) / n_g
                rg = kr + 0.80
                p0 = (kx + rg * math.cos(a0), ky + rg * math.sin(a0), pz + 0.05)
                p1 = (kx + rg * math.cos(a1), ky + rg * math.sin(a1), pz + 0.05)
                bm_add_pipe(bm_app, p0, (p0[0], p0[1], p0[2] + 1.05), 0.022, segments=6, mat_idx=2)
                bm_add_pipe(bm_app, (p0[0], p0[1], p0[2] + 1.05), (p1[0], p1[1], p1[2] + 1.05), 0.022, segments=6, mat_idx=2)
                bm_add_pipe(bm_app, (p0[0], p0[1], p0[2] + 0.55), (p1[0], p1[1], p1[2] + 0.55), 0.020, segments=6, mat_idx=2)
        # Dampf-Überkopfrohr (Brüdenrohr) an der Kolonne entlang
        bm_add_pipe_run(bm_app, [(kx, ky, kh - 0.1), (kx + kr + 0.55, ky, kh - 0.1), (kx + kr + 0.55, ky, 4.2)], 0.18, segments=12, mat_idx=0)

    # 3 Rührkessel-Reaktoren auf Ebene 2 & 3 (glänzender Edelstahl + blauer Rührwerksantrieb oben!)
    reactors = [(-18.8, 8.8, 4.2), (-13.8, 8.8, 4.2), (-8.8, 8.8, 8.2)]
    for rx, ry, rz in reactors:
        r_prof = [
            (0.0, rz), (0.3, rz + 0.15), (1.28, rz + 1.1), (1.28, rz + 4.4),
            (1.15, rz + 4.8), (0.55, rz + 5.15), (0.0, rz + 5.25),
        ]
        bm_add_lathe(bm_app, r_prof, segments=28, mat_idx=0, center_xy=(rx, ry))
        # Rührwerksmotor oben (SCHÄFER-Blau + Anthrazit)
        bm_add_cyl(bm_app, (rx, ry, rz + 5.75), 0.34, 0.95, segments=16, mat_idx=3)
        bm_add_cyl(bm_app, (rx, ry, rz + 5.28), 0.45, 0.16, segments=16, mat_idx=1)

    # 2 liegende Rohrbündel-Wärmetauscher (Ebene 1) + 2 Dach-Kondensatoren auf Ebene 4 (Z=16.0 -> industrielle Dichte!)
    for wy in (14.2, 17.0):
        bm_add_cyl(bm_app, (-8.8, wy, 1.85), 0.62, 4.2, segments=24, mat_idx=3, rot_euler=(0, math.pi * 0.5, 0))
        bm_add_box(bm_app, (-10.1, wy, 0.90), (0.35, 1.1, 1.55), mat_idx=1)
        bm_add_box(bm_app, (-7.5, wy, 0.90), (0.35, 1.1, 1.55), mat_idx=1)
    # Dach-Kondensator-Batterie auf oberster Stahlgerüst-Ebene (Z = 16.04)
    for cy_k in (8.6, 11.4):
        bm_add_cyl(bm_app, (-10.5, cy_k, 17.35), 0.72, 4.4, segments=24, mat_idx=0, rot_euler=(0, math.pi * 0.5, 0))
        bm_add_box(bm_app, (-12.0, cy_k, 16.55), (0.35, 1.2, 1.0), mat_idx=1)
        bm_add_box(bm_app, (-9.0, cy_k, 16.55), (0.35, 1.2, 1.0), mat_idx=1)
    bm_add_cyl(bm_app, (-18.6, 11.5, 17.8), 1.05, 3.4, segments=26, mat_idx=0)
    bm_add_cyl(bm_app, (-18.6, 11.5, 19.8), 0.35, 0.85, segments=16, mat_idx=3)

    # Farbcodierte Prozess-Rohrleitungen (Blau, Grün, Gelb, Rot, Edelstahl) im Stahlgerüst!
    pipe_specs = [
        # (Punkte, Radius, mat_idx) -> 3=Blau, 4=Grün, 5=Gelb, 6=Rot, 0=Edelstahl
        ([(-18.8, 8.8, 9.2), (-18.8, 14.5, 9.2), (-6.2, 14.5, 9.2), (-6.2, 14.5, 6.4)], 0.15, 3),
        ([(-13.8, 8.8, 9.5), (-13.8, 15.0, 9.5), (-6.2, 15.0, 9.5), (-6.2, 15.0, 6.4)], 0.15, 4),
        ([(-8.8, 8.8, 13.5), (-8.8, 14.0, 13.5), (-6.2, 14.0, 13.5), (-6.2, 14.0, 6.4)], 0.14, 5),
        ([(-18.6, 22.0, 11.2), (-11.0, 22.0, 11.2), (-11.0, 13.5, 11.2), (-6.2, 13.5, 6.4)], 0.14, 6),
        ([(-22.0, 11.0, 7.2), (-13.8, 11.0, 7.2), (-13.8, 15.6, 7.2)], 0.16, 0),
        ([(-22.0, 18.0, 11.0), (-18.6, 18.0, 11.0), (-18.6, 22.0, 11.0)], 0.14, 3),
        ([(-21.6, 6.2, 15.0), (-6.4, 6.2, 15.0), (-6.4, 14.0, 15.0)], 0.13, 4),
    ]
    for pts, rad, mi in pipe_specs:
        bm_add_pipe_run(bm_app, pts, rad, segments=12, mat_idx=mi, flange_every=3.5)

    bm_to_obj(
        bm_app, "chemie_prozessapparate", col,
        mats=[
            M["edelstahl_tank"], M["stahl_anthrazit"], M["gelb_sicherheit"],
            M["rohr_blau"], M["rohr_gruen"], M["rohr_gelb"], M["rohr_rot"],
        ],
        smooth=True,
    )

    # 4. TANKLAGER IN BETON-AUFFANGWANNE (Nord-Ost: X = +6.5..+37.5, Y = +6.0..+27.5, 6 Tanks!)
    bm_tl = bmesh.new()
    tx0, tx1, ty0, ty1 = 6.5, 37.5, 6.0, 27.5
    # Beton-Auffangwanne (Boden + 1,25 m hohe umlaufende Schutzwand)
    bm_add_box_bounds(bm_tl, tx0, tx1, ty0, ty1, 0.06, 0.24, mat_idx=0)
    bm_add_box_bounds(bm_tl, tx0, tx1, ty0, ty0 + 0.42, 0.24, 1.32, mat_idx=0)
    bm_add_box_bounds(bm_tl, tx0, tx1, ty1 - 0.42, ty1, 0.24, 1.32, mat_idx=0)
    bm_add_box_bounds(bm_tl, tx0, tx0 + 0.42, ty0, ty1, 0.24, 1.32, mat_idx=0)
    bm_add_box_bounds(bm_tl, tx1 - 0.42, tx1, ty0, ty1, 0.24, 1.32, mat_idx=0)
    # Überstiegs-Treppe über die Auffangwanne (vorn −Y)
    bm_add_stairs(bm_tl, (14.0, 4.4, 0.08), (14.0, 6.0, 1.35), width=1.0, mat_step=2, mat_rail=3)
    bm_add_box(bm_tl, (14.0, 6.22, 1.34), (1.1, 0.58, 0.08), mat_idx=2)
    bm_add_stairs(bm_tl, (14.0, 8.0, 0.24), (14.0, 6.45, 1.35), width=1.0, mat_step=2, mat_rail=3)

    # 3 STEHENDE LAGERTANKS (Nordreihe: Ø 5,0 m, Höhe 10,2 m, Edelstahl/helles Metall + gelbe Dachgeländer!)
    for vx in (12.2, 22.0, 31.8):
        vy = 21.5
        v_prof = [(2.55, 0.24), (2.55, 0.48), (2.48, 0.52), (2.48, 9.10)]
        for k in range(1, 9):
            a = (k / 8.0) * math.pi * 0.5
            v_prof.append((2.48 * math.cos(a), 9.10 + 1.15 * math.sin(a)))
        bm_add_lathe(bm_tl, v_prof, segments=36, mat_idx=1, center_xy=(vx, vy))
        # Gelbes Dachgeländer um jeden stehenden Tank
        n_g = 18
        for gi in range(n_g):
            a0 = 2.0 * math.pi * gi / n_g
            a1 = 2.0 * math.pi * (gi + 1) / n_g
            rg = 2.38
            p0 = (vx + rg * math.cos(a0), vy + rg * math.sin(a0), 9.18)
            p1 = (vx + rg * math.cos(a1), vy + rg * math.sin(a1), 9.18)
            bm_add_pipe(bm_tl, p0, (p0[0], p0[1], p0[2] + 1.05), 0.024, segments=6, mat_idx=3)
            bm_add_pipe(bm_tl, (p0[0], p0[1], p0[2] + 1.05), (p1[0], p1[1], p1[2] + 1.05), 0.024, segments=6, mat_idx=3)
    # Verbindungs-Laufsteg oben zwischen den 3 stehenden Tanks
    bm_add_box_bounds(bm_tl, 12.2, 31.8, 20.9, 22.1, 10.25, 10.38, mat_idx=2)
    bm_add_railing(bm_tl, (12.2, 20.95, 10.38), (31.8, 20.95, 10.38), mat_idx=3)
    bm_add_railing(bm_tl, (12.2, 22.05, 10.38), (31.8, 22.05, 10.38), mat_idx=3)

    # 3 LIEGENDE DRUCKTANKS (Südreihe der Wanne: Ø 3,0 m, Länge 9,4 m, auf Beton-Sätteln!)
    for hy in (8.8, 12.6, 16.4):
        hx = 22.0
        # 2 Beton-Sattelfundamente je liegendem Tank
        for sx in (hx - 3.1, hx + 3.1):
            bm_add_box(bm_tl, (sx, hy, 1.15), (0.65, 2.55, 1.82), mat_idx=0)
        # Liegender Zylinder + Halbkugel-Klöpperböden an beiden Enden
        bm_add_cyl(bm_tl, (hx, hy, 2.75), 1.48, 8.2, segments=32, mat_idx=4, rot_euler=(0, math.pi * 0.5, 0))
        for ex in (hx - 4.1, hx + 4.1):
            res = bmesh.ops.create_uvsphere(
                bm_tl, u_segments=28, v_segments=14, radius=1.48,
                matrix=Matrix.Translation((ex, hy, 2.75)) @ Matrix.Diagonal((0.55, 1.0, 1.0, 1.0)),
            )
            for f in bm_tl.faces:
                if all(v in set(res["verts"]) for v in f.verts):
                    f.material_index = 4
        # Dom + Sicherheitsventil oben mittig
        bm_add_cyl(bm_tl, (hx, hy, 4.35), 0.36, 0.35, segments=18, mat_idx=1)

    # Pumpenstation & Anschlussleitungen vom Tanklager zur Rohrbrücke (Westrand der Wanne)
    for py, pmat in [(9.0, 5), (10.5, 6), (12.0, 7), (13.5, 8)]:
        bm_add_box(bm_tl, (9.2, py, 0.65), (1.1, 0.65, 0.75), mat_idx=pmat)
        bm_add_pipe_run(bm_tl, [(16.5, py, 1.5), (9.2, py, 1.5), (8.2, py, 6.4), (6.5, 14.0, 6.4)], 0.14, segments=12, mat_idx=pmat)

    bm_to_obj(
        bm_tl, "chemie_tanklager", col,
        mats=[
            M["beton_hell"], M["edelstahl_tank"], M["stahl_verzinkt"], M["gelb_sicherheit"],
            M["fassade_hell"], M["rohr_blau"], M["rohr_gruen"], M["rohr_gelb"], M["rohr_rot"],
        ],
        smooth=True,
    )

    # 5. ROHRBRÜCKE (Stahl-Portalbrücke mit 6 farbigen Rohrleitungen zwischen Produktion, Tanklager & Abfüllhalle!)
    bm_rb = bmesh.new()
    z_rb = 6.0  # lichte Durchfahrtshöhe für Lkw!
    # Ost-West-Brücke von X = -6.2 bis X = +8.5 bei Y = 13.0 .. 15.6
    for px in (-5.6, -1.2, 3.2, 7.6):
        bm_add_box_bounds(bm_rb, px - 0.14, px + 0.14, 12.76, 13.04, 0.06, z_rb + 1.2, mat_idx=0)
        bm_add_box_bounds(bm_rb, px - 0.14, px + 0.14, 15.56, 15.84, 0.06, z_rb + 1.2, mat_idx=0)
        bm_add_box(bm_rb, (px, 14.3, z_rb), (0.24, 3.0, 0.26), mat_idx=0)
        bm_add_box(bm_rb, (px, 14.3, z_rb + 1.15), (0.20, 3.0, 0.20), mat_idx=0)
    # Fachwerk-Längsträger Ost-West
    for py in (12.9, 15.7):
        bm_add_box(bm_rb, (1.0, py, z_rb), (14.4, 0.18, 0.22), mat_idx=0)
        bm_add_box(bm_rb, (1.0, py, z_rb + 1.15), (14.4, 0.18, 0.18), mat_idx=0)

    # Nord-Süd-Abzweig der Rohrbrücke von Y = 14.3 bis Y = -5.0 (hinein in die Abfüllhalle!) bei X = -2.2 .. +0.6
    for py in (9.5, 4.8, 0.2, -4.5):
        bm_add_box_bounds(bm_rb, -2.43, -2.17, py - 0.13, py + 0.13, 0.06, z_rb + 1.1, mat_idx=0)
        bm_add_box_bounds(bm_rb, 0.37, 0.63, py - 0.13, py + 0.13, 0.06, z_rb + 1.1, mat_idx=0)
        bm_add_box(bm_rb, (-0.9, py, z_rb), (3.0, 0.24, 0.26), mat_idx=0)
        bm_add_box(bm_rb, (-0.9, py, z_rb + 1.05), (3.0, 0.18, 0.18), mat_idx=0)
    for px in (-2.3, 0.5):
        bm_add_box(bm_rb, (px, 4.2, z_rb), (0.18, 19.2, 0.22), mat_idx=0)
        bm_add_box(bm_rb, (px, 4.2, z_rb + 1.05), (0.18, 19.2, 0.18), mat_idx=0)

    # 6 parallele farbige Prozess-Rohrleitungen auf der Rohrbrücke!
    rb_pipes = [
        (13.25, -1.95, 1),  # Silber / Edelstahl
        (13.68, -1.52, 2),  # Blau
        (14.11, -1.09, 3),  # Grün
        (14.54, -0.66, 4),  # Gelb
        (14.97, -0.23, 5),  # Rot
        (15.38, 0.18, 1),   # Silber / Dampf
    ]
    for py, px_s, mi in rb_pipes:
        bm_add_pipe_run(bm_rb, [(-6.2, py, z_rb + 0.34), (8.4, py, z_rb + 0.34)], 0.145, segments=12, mat_idx=mi, flange_every=4.5)
        bm_add_pipe_run(bm_rb, [(px_s, py, z_rb + 0.34), (px_s, -5.2, z_rb + 0.34), (-5.2, -5.2, z_rb + 0.34)], 0.13, segments=12, mat_idx=mi, flange_every=4.5)

    bm_to_obj(
        bm_rb, "chemie_rohrbruecke", col,
        mats=[
            M["stahl_grau"], M["rohr_silber"], M["rohr_blau"],
            M["rohr_gruen"], M["rohr_gelb"], M["rohr_rot"],
        ],
        bevel=0.012, bevel_seg=1,
    )

    # 6. ABFÜLLHALLE MIT ABNEHMBAREM DACH (`dach_abfuellhalle`, X: -37..-5, Y: -20.5..-2.5, 32 × 18 m)
    build_hall_shell_and_roof(
        prefix="abfuellhalle",
        col=col,
        x0=-37.0, x1=-5.0, y0=-20.5, y1=-2.5,
        z_floor=0.14, z_eave=7.5, z_ridge=8.6,
        M=M,
        doors_spec=[
            ("-Y", -19.0, 3.4, 3.6),   # Lkw-Dock 1
            ("-Y", -13.0, 3.4, 3.6),   # Lkw-Dock 2
            ("+X", -11.5, 4.4, 4.4),   # Ausfahrt zum IBC-Freilager
        ],
        windows_spec=[
            ("-Y", -35.5, -28.0, 4.6, 6.4),
            ("-Y", -9.2, -6.2, 4.6, 6.4),
            ("+Y", -35.0, -7.0, 4.8, 6.4),
            ("-X", -18.5, -4.5, 4.6, 6.4),
        ],
        roof_name="dach_abfuellhalle",
        add_hepa_units=True,
        sign_side="-Y",
        sign_x=-25.2,
        sign_z=5.4,
    )

    # 6b. INNENLEBEN DER CHEMIE-/PHARMA-ABFÜLLHALLE (klar strukturiert & detailreich ohne Dach!)
    bm_ch = bmesh.new()
    zf = 0.14
    # Heller Pharma-Epoxidboden über der Halle + deutlich abgesetzter Reinraum-ESD-Boden (blassblau) im Westteil!
    bm_add_box_bounds(bm_ch, -27.2, -5.35, -20.15, -2.85, zf, zf + 0.02, mat_idx=0)
    bm_add_box_bounds(bm_ch, -36.65, -27.2, -20.15, -2.85, zf, zf + 0.024, mat_idx=13)
    # Markierter Stapler-Hauptgang (Gelb gerahmt)
    bm_add_box_bounds(bm_ch, -26.5, -5.8, -14.0, -10.8, zf + 0.02, zf + 0.03, mat_idx=6)
    bm_add_box_bounds(bm_ch, -26.3, -6.0, -13.85, -10.95, zf + 0.025, zf + 0.036, mat_idx=0)

    # REINRAUM-SCHLEUSE (Westteil der Halle: X = -36.6..-27.2, Y = -20.0..-3.0, weiß verglast + ESD-Boden!)
    # Weiße Trennwand mit großen Sichtfenstern bei X = -27.2
    bm_add_box_bounds(bm_ch, -27.45, -27.15, -20.0, -14.8, zf, zf + 4.4, mat_idx=1)
    bm_add_box_bounds(bm_ch, -27.45, -27.15, -10.2, -3.0, zf, zf + 4.4, mat_idx=1)
    bm_add_box_bounds(bm_ch, -27.45, -27.15, -14.8, -10.2, zf + 3.0, zf + 4.4, mat_idx=1)  # Schleusen-Sturz
    # Große Reinraum-Sichtfenster mit Anthrazit-Rahmen in der Trennwand
    bm_add_box_bounds(bm_ch, -27.50, -27.10, -19.2, -15.4, zf + 1.1, zf + 2.7, mat_idx=5)
    bm_add_box_bounds(bm_ch, -27.52, -27.08, -19.05, -15.55, zf + 1.22, zf + 2.58, mat_idx=4)
    bm_add_box_bounds(bm_ch, -27.50, -27.10, -9.4, -3.8, zf + 1.1, zf + 2.7, mat_idx=5)
    bm_add_box_bounds(bm_ch, -27.52, -27.08, -9.25, -3.95, zf + 1.22, zf + 2.58, mat_idx=4)
    # Materialschleuse (Zwischenkammer X = -30.5..-27.2, Y = -14.8..-10.2) + Personenschleuse + Umkleidebank
    bm_add_box_bounds(bm_ch, -30.5, -27.2, -14.95, -14.75, zf, zf + 4.4, mat_idx=1)
    bm_add_box_bounds(bm_ch, -30.5, -27.2, -10.25, -10.05, zf, zf + 4.4, mat_idx=1)
    bm_add_box(bm_ch, (-27.1, -12.5, zf + 3.35), (0.14, 4.2, 0.30), mat_idx=3)  # SCHÄFER-Blau-Leiste „Reinraum-Schleuse“
    # Edelstahl-Umkleide-Trennwand (Sit-Over-Bench) + Laminar-Flow-Werkbank + Reinraum-Schränke innen
    bm_add_box(bm_ch, (-33.8, -12.5, zf + 0.52), (0.55, 4.4, 0.48), mat_idx=2)  # Sit-over-Umkleidebank
    bm_add_box(bm_ch, (-35.5, -12.5, zf + 1.05), (0.65, 3.8, 2.05), mat_idx=3)  # Reinraum-Garderobenschränke blau
    # Laminar-Flow-Probenahmekabine + Edelstahl-Arbeitstische
    bm_add_box(bm_ch, (-32.2, -6.4, zf + 1.25), (3.8, 1.45, 2.45), mat_idx=2)
    bm_add_box(bm_ch, (-32.2, -7.12, zf + 1.45), (3.4, 0.06, 1.10), mat_idx=4)
    bm_add_box(bm_ch, (-32.2, -6.4, zf + 2.45), (3.85, 1.50, 0.22), mat_idx=3)
    bm_add_box(bm_ch, (-32.8, -17.4, zf + 0.92), (4.2, 1.2, 0.08), mat_idx=2)
    for dx in (-1.9, 1.9):
        for dy in (-0.52, 0.52):
            bm_add_box(bm_ch, (-32.8 + dx, -17.4 + dy, zf + 0.46), (0.06, 0.06, 0.90), mat_idx=2)
    # Leuchtende Reinraum-Laminar-Flow-Lichtbänder
    bm_add_box(bm_ch, (-32.0, -7.0, zf + 4.2), (6.5, 0.45, 0.14), mat_idx=8)
    bm_add_box(bm_ch, (-32.0, -16.8, zf + 4.2), (6.5, 0.45, 0.14), mat_idx=8)

    # IBC-ABFÜLLSTATION MIT WAAGE (Nord-Mitte: X = -25.5..-14.0, Y = -9.6..-3.2)
    # 2 dunkle kontrastreiche Edelstahl-Bodenwaagen (1,9 × 1,9 m) mit gelbem Rahmen + Digital-Wägeterminals
    for wx in (-22.8, -18.2):
        # Dunkle Edelstahl-Bodenwaage + Auffangwanne (klar sichtbar!)
        bm_add_box(bm_ch, (wx, -5.6, zf + 0.07), (1.90, 1.90, 0.10), mat_idx=14)
        bm_add_box(bm_ch, (wx, -5.6, zf + 0.025), (2.25, 2.25, 0.05), mat_idx=6)  # gelber Warnrahmen
        # Edelstahl-Portalrahmen mit Fülllanze & Absaughaube über jeder Waage
        for sx in (-1.18, 1.18):
            bm_add_box(bm_ch, (wx + sx, -5.6, zf + 1.85), (0.14, 0.14, 3.65), mat_idx=5)
        bm_add_box(bm_ch, (wx, -5.6, zf + 3.62), (2.60, 0.42, 0.28), mat_idx=3)  # SCHÄFER-blauer Portalkopf
        # Vertikale Fülllanze + Absaugglocke (genau über dem IBC-Domdeckel!)
        bm_add_cyl(bm_ch, (wx, -5.6, zf + 2.65), 0.11, 1.85, segments=16, mat_idx=2)
        bm_add_cyl(bm_ch, (wx, -5.6, zf + 1.82), 0.36, 0.30, radius_top=0.14, segments=20, mat_idx=2)
        # Wägeterminal-Säule rechts neben der Waage mit blauem Display
        bm_add_box(bm_ch, (wx + 1.55, -7.2, zf + 0.78), (0.12, 0.12, 1.55), mat_idx=2)
        bm_add_box(bm_ch, (wx + 1.55, -7.2, zf + 1.52), (0.52, 0.24, 0.42), mat_idx=5)
        bm_add_box(bm_ch, (wx + 1.55, -7.35, zf + 1.54), (0.42, 0.04, 0.28), mat_idx=9)
        # Gelbe Anfahrschutzpoller
        for sx in (-1.35, 1.35):
            bm_add_cyl(bm_ch, (wx + sx, -7.1, zf + 0.50), 0.08, 1.0, segments=12, mat_idx=6)
    # Rollenbahn zur Übergabe befüllter IBCs (kontrastreicher Stahlrahmen + Edelstahl-Rollen)
    bm_add_box_bounds(bm_ch, -25.2, -14.4, -9.2, -7.7, zf + 0.10, zf + 0.26, mat_idx=14)
    # Decken-Zuleitungsrohre von der Ostwand (Rohrbrücke) direkt zu den Füllstationen!
    bm_add_pipe_run(bm_ch, [(-5.4, -5.2, 5.2), (-22.8, -5.2, 5.2), (-22.8, -5.6, zf + 3.6)], 0.14, segments=12, mat_idx=10)
    bm_add_pipe_run(bm_ch, [(-5.4, -4.6, 5.2), (-18.2, -4.6, 5.2), (-18.2, -5.6, zf + 3.6)], 0.14, segments=12, mat_idx=11)

    # IBC-SCHWERLASTREGALE IM OSTTEIL DER ABFÜLLHALLE (X: -12.8..-6.2, Y: -9.5..-3.5 & -19.5..-15.2)
    for ry in (-4.4, -8.2, -18.6):
        for rx in (-11.6, -8.2):
            bm_add_rack_bay(
                bm_ch, rx, ry, length_x=3.2, depth_y=1.18,
                levels_z=[zf + 1.65, zf + 3.30], height_z=4.2,
                mat_upright=7, mat_beam=12,
            )

    bm_to_obj(
        bm_ch, "abfuellhalle_einrichtung", col,
        mats=[
            M["hallenboden_pharma"], M["reinraum_wand"], M["edelstahl_gedreht"], M["schaefer_blau"],
            M["glas_industrie"], M["stahl_anthrazit"], M["gelb_sicherheit"], M["regal_blau"],
            M["licht_reinraum"], M["display_blau"], M["rohr_blau"], M["rohr_gruen"], M["regal_orange"],
            M["boden_reinraum"], M["waage_dunkel"],
        ],
        bevel=0.012, bevel_seg=1,
    )

    # IBCs & IBC-Stapel in der Abfüllhalle (Instanzen!)
    ibc_i = 1
    # 2 IBCs direkt auf den Waagen unter den Fülllanzen + 2 auf der Abförder-Rollenbahn + 1 in der Reinraum-Materialschleuse!
    for loc in [
        (-22.8, -5.6, zf + 0.12),
        (-18.2, -5.6, zf + 0.12),
        (-21.2, -8.45, zf + 0.26),
        (-16.2, -8.45, zf + 0.26),
        (-28.9, -12.5, zf + 0.02),
    ]:
        add_collection_instance(f"abfuellhalle_ibc_{ibc_i:02d}", col_ibc, col, location=loc)
        ibc_i += 1

    # IBCs in den Schwerlastregalen (2 Ebenen)
    for ry in (-4.4, -8.2, -18.6):
        for rx in (-12.3, -10.9, -8.9, -7.5):
            add_collection_instance(f"abfuellhalle_ibc_{ibc_i:02d}", col_ibc, col, location=(rx, ry, zf + 0.02))
            ibc_i += 1
            add_collection_instance(f"abfuellhalle_ibc_{ibc_i:02d}", col_ibc, col, location=(rx, ry, zf + 1.65))
            ibc_i += 1

    # IBC-Stapel (2-hoch) auf den Boden-Bereitstellungsflächen im Süden der Halle
    st_i = 1
    for sx in (-24.5, -22.8, -21.1, -17.0, -15.3):
        add_collection_instance(f"abfuellhalle_stapel_{st_i:02d}", col_ibc_stapel, col, location=(sx, -17.6, zf + 0.02))
        st_i += 1

    # Gabelstapler in der Abfüllhalle mit Gabeln exakt IN den Staplertaschen des IBC!
    add_mesh_instance("abfuellhalle_stapler_01", forklift_mesh, col, location=(-15.1, -12.4, zf + 0.02), rotation=(0, 0, math.pi * 0.5))
    add_collection_instance(f"abfuellhalle_ibc_{ibc_i:02d}", col_ibc, col, location=(-13.3, -12.4, zf + 0.08), rotation=(0, 0, math.pi * 0.5))

    # 7. LKW-ANDOCKSTELLE AN DER SÜDFRONT (−Y der Abfüllhalle: X = -22.5..-9.5, Y = -28.0..-20.5)
    bm_dk = bmesh.new()
    bm_add_box_bounds(bm_dk, -22.2, -9.8, -22.5, -20.5, 0.06, 1.20, mat_idx=0)  # Beton-Andockrampe
    for dx in (-19.0, -13.0):
        bm_add_box(bm_dk, (dx, -22.55, 1.16), (2.2, 0.22, 0.10), mat_idx=1)         # Überladebrücke
        bm_add_box(bm_dk, (dx - 1.35, -22.58, 1.02), (0.24, 0.24, 0.48), mat_idx=2) # Gummipuffer
        bm_add_box(bm_dk, (dx + 1.35, -22.58, 1.02), (0.24, 0.24, 0.48), mat_idx=2)
        # Torabdichtung
        bm_add_box(bm_dk, (dx - 1.72, -20.72, 2.95), (0.28, 0.55, 3.5), mat_idx=2)
        bm_add_box(bm_dk, (dx + 1.72, -20.72, 2.95), (0.28, 0.55, 3.5), mat_idx=2)
        bm_add_box(bm_dk, (dx, -20.72, 4.65), (3.72, 0.55, 0.45), mat_idx=2)
        # Gelbe Lkw-Einfahrhilfen auf der Vorfläche
        for sx in (-1.55, 1.55):
            bm_add_pipe(bm_dk, (dx + sx, -22.8, 0.24), (dx + sx, -27.8, 0.24), 0.09, segments=10, mat_idx=3)
    # Vordach über den Andockbuchten mit SCHÄFER-Blau-Kante
    bm_add_box_bounds(bm_dk, -22.5, -9.5, -23.6, -20.5, 5.15, 5.45, mat_idx=1)
    bm_add_box_bounds(bm_dk, -22.5, -9.5, -23.68, -23.54, 5.15, 5.45, mat_idx=4)
    bm_add_stairs(bm_dk, (-9.0, -24.5, 0.08), (-9.0, -22.5, 1.20), width=1.1, mat_step=1, mat_rail=3)
    bm_to_obj(
        bm_dk, "chemie_lkw_andockstelle", col,
        mats=[M["beton_hell"], M["stahl_anthrazit"], M["gummi_dunkel"], M["gelb_sicherheit"], M["schaefer_blau"]],
        bevel=0.015, bevel_seg=1,
    )

    # 8. IBC-FREILAGER MIT ÜBERDACHUNG (Süd-Ost: X = +7.0..+37.0, Y = -20.0..-3.0, 30 × 17 m, viele `ibc_stapel`!)
    bm_fl = bmesh.new()
    fx0, fx1, fy0, fy1 = 7.5, 36.5, -19.5, -3.5
    fh = 5.45
    # Erhöhte Beton-Lagerfläche mit umlaufender gelber Markierung
    bm_add_box_bounds(bm_fl, fx0 - 0.5, fx1 + 0.5, fy0 - 0.5, fy1 + 0.5, 0.06, 0.12, mat_idx=0)
    # Stahl-Portalstützen (2 Reihen × 5 Stützen, offen auf allen Seiten -> IBCs darunter super sichtbar!)
    for sx in (8.2, 15.1, 22.0, 28.9, 35.8):
        for sy in (fy0 + 0.8, fy1 - 0.8):
            bm_add_box(bm_fl, (sx, sy, 0.35), (0.55, 0.55, 0.55), mat_idx=0)  # Beton-Anfahrsockel
            bm_add_box(bm_fl, (sx, sy, fh * 0.5), (0.28, 0.28, fh), mat_idx=1)
        # Dach-Querträger (Binder)
        bm_add_box(bm_fl, (sx, 0.5 * (fy0 + fy1), fh), (0.22, fy1 - fy0 + 0.6, 0.42), mat_idx=1)
    # Schlankes leichtes Schutzdach mit 2 Lichtbändern & SCHÄFER-Blau-Traufblende
    bm_add_box_bounds(bm_fl, fx0 - 0.6, fx1 + 0.6, fy0 - 0.6, fy1 + 0.6, fh + 0.20, fh + 0.42, mat_idx=2)
    for ly in (-14.5, -8.5):
        bm_add_box(bm_fl, (0.5 * (fx0 + fx1), ly, fh + 0.48), (26.0, 2.2, 0.16), mat_idx=4)
    # SCHÄFER-Blau-Blende rund um das Freilager-Dach
    bm_add_box_bounds(bm_fl, fx0 - 0.65, fx1 + 0.65, fy0 - 0.68, fy0 - 0.56, fh + 0.16, fh + 0.52, mat_idx=3)
    bm_add_box_bounds(bm_fl, fx0 - 0.65, fx1 + 0.65, fy1 + 0.56, fy1 + 0.68, fh + 0.16, fh + 0.52, mat_idx=3)
    bm_add_box_bounds(bm_fl, fx0 - 0.68, fx0 - 0.56, fy0 - 0.65, fy1 + 0.65, fh + 0.16, fh + 0.52, mat_idx=3)
    bm_add_box_bounds(bm_fl, fx1 + 0.56, fx1 + 0.68, fy0 - 0.65, fy1 + 0.65, fh + 0.16, fh + 0.52, mat_idx=3)

    bm_to_obj(
        bm_fl, "chemie_ibc_freilager_dach", col,
        mats=[M["beton_hell"], M["stahl_anthrazit"], M["dach_membran"], M["schaefer_blau"], M["glas_lichtband"]],
        bevel=0.015, bevel_seg=1,
    )

    # Viele `ibc_stapel`-Instanzen unter dem Freilager-Dach + gut beleuchtete Bereitstellungsreihe davor!
    fl_i = 1
    # 3 geordnete Blöcke unter dem Dach (mit Staplergasse in der Mitte bei Y = -11.5)
    for block_x in (9.5, 16.4, 23.3, 30.2):
        for dx_k in (0.0, 1.48, 2.96):
            for py in (-17.2, -15.6, -7.4, -5.8):
                add_collection_instance(
                    f"freilager_ibc_stapel_{fl_i:02d}",
                    col_ibc_stapel,
                    col,
                    location=(block_x + dx_k, py, 0.12),
                )
                fl_i += 1
    # Zusätzliche sonnenbeschienene IBC-Bereitstellungsreihe direkt südlich/westlich am Rand (glänzt aus der Luft!)
    for sx in (9.5, 11.2, 12.9, 14.6, 16.3, 18.0):
        add_collection_instance(f"freilager_ibc_stapel_{fl_i:02d}", col_ibc_stapel, col, location=(sx, -20.8, 0.06))
        fl_i += 1

    # Außen-Gabelstapler vor dem Freilager
    add_mesh_instance("chemie_stapler_hof", forklift_mesh, col, location=(2.2, -11.5, 0.08), rotation=(0, 0, -math.pi * 0.5))


# ---------- 10. Vorschau-Rendering (Cycles Metal GPU, 1600 × 1000) ----------


def configure_cycles(samples=64):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    use_gpu = False
    for d in prefs.devices:
        if d.type == "METAL":
            d.use = True
            use_gpu = True
        else:
            d.use = False
    scene.cycles.device = "GPU" if use_gpu else "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8

    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        try:
            scene.view_settings.look = "AgX - Medium High Contrast"
        except Exception:
            scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0


def set_nishita_world(sun_elevation_deg=29.0, sun_rotation_deg=226.0, strength=0.16):
    """Tageslicht-Himmel (Nishita) wie in welt.py – kalibrierte Image-Broschüren-Belichtung."""
    scene = bpy.context.scene
    w = bpy.data.worlds.new("tmp_world_nishita")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = strength
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_size = math.radians(1.0)
    sky.sun_intensity = 1.0
    sky.sun_elevation = math.radians(sun_elevation_deg)
    sky.sun_rotation = math.radians(sun_rotation_deg)
    sky.altitude = 300.0
    sky.air_density = 1.15
    sky.dust_density = 1.05
    sky.ozone_density = 1.4
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    scene.world = w
    return w


def set_studio_world():
    """Helle, neutrale Studio-Umgebung mit weichem Verlauf für glänzende Edelstahl-Produktbilder."""
    scene = bpy.context.scene
    w = bpy.data.worlds.new("tmp_world_studio")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.72
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.28, 0.30, 0.34, 1.0)
    el_mid = ramp.color_ramp.elements.new(0.48)
    el_mid.color = (0.86, 0.88, 0.91, 1.0)
    ramp.color_ramp.elements[2].position = 1.0
    ramp.color_ramp.elements[2].color = (0.62, 0.66, 0.72, 1.0)
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    scene.world = w
    return w


def clear_collection(col):
    for obj in list(col.objects):
        data = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if data is not None and data.users == 0:
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
            elif isinstance(data, bpy.types.Light):
                bpy.data.lights.remove(data)
            elif isinstance(data, bpy.types.Camera):
                bpy.data.cameras.remove(data)


def aim_camera(cam_obj, location, target, lens=50.0):
    cam_obj.location = Vector(location)
    direction = Vector(target) - Vector(location)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 0.05
    cam_obj.data.clip_end = 2000.0


def setup_studio_rig(col_hilfe, scale=1.0):
    """Richtet Studio-Hohlkehle & 3-Punkt-Softboxen (nur in `_hilfe`!) für Produktfotos ein."""
    clear_collection(col_hilfe)

    # Studio-Boden + breite nahtlose Hohlkehle
    mat_bg = bpy.data.materials.new("_hilfe_studio_boden")
    mat_bg.use_nodes = True
    bsdf = mat_bg.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hex_rgba("#C8D0DA")
    bsdf.inputs["Roughness"].default_value = 0.56

    bm = bmesh.new()
    s = 7.5 * scale
    # Extra breite Hohlkehle, damit keine Ecken ins Bild ragen
    ys = [-s * 1.4, -0.5 * s, 0.45 * s, 0.90 * s, 1.35 * s, 1.80 * s, 2.25 * s]
    zs = [0.0, 0.0, 0.0, 0.10 * s, 0.42 * s, 1.05 * s, 2.6 * s]
    prev = None
    for y, z in zip(ys, zs):
        vl = bm.verts.new((-s * 2.6, y, z))
        vr = bm.verts.new((s * 2.6, y, z))
        if prev is not None:
            bm.faces.new((prev[0], prev[1], vr, vl))
        prev = (vl, vr)
    bm_to_obj(bm, "_hilfe_hohlkehle", col_hilfe, mats=[mat_bg], smooth=True)

    # 3 große Studio-Softboxen für knackige Edelstahl-Glanzbänder!
    lights = [
        ("_hilfe_key", (-2.2 * scale, -2.4 * scale, 2.5 * scale), (0, 0, 0.5 * scale), 180.0 * (scale ** 2), (1.0, 0.98, 0.95), 1.8 * scale, 2.4 * scale),
        ("_hilfe_fill", (2.6 * scale, -1.6 * scale, 1.6 * scale), (0, 0, 0.4 * scale), 95.0 * (scale ** 2), (0.90, 0.95, 1.0), 2.2 * scale, 2.2 * scale),
        ("_hilfe_rim", (0.6 * scale, 2.4 * scale, 2.4 * scale), (0, 0, 0.5 * scale), 140.0 * (scale ** 2), (0.96, 0.98, 1.0), 2.6 * scale, 1.2 * scale),
    ]
    for lname, loc, tgt, energy, col_rgb, sx, sy in lights:
        ld = bpy.data.lights.new(lname, type="AREA")
        ld.shape = "RECTANGLE"
        ld.size = sx
        ld.size_y = sy
        ld.energy = energy
        ld.color = col_rgb
        lo = bpy.data.objects.new(lname, ld)
        lo.location = loc
        lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        link_obj(lo, col_hilfe)

    cam_d = bpy.data.cameras.new("_hilfe_cam")
    cam_o = bpy.data.objects.new("_hilfe_cam", cam_d)
    link_obj(cam_o, col_hilfe)
    bpy.context.scene.camera = cam_o
    return cam_o


def setup_outdoor_rig(col_hilfe, ground_size=400.0):
    """Richtet Außen-Kamera & neutralen Umgebungsboden (nur in `_hilfe`!) für Luftbilder ein."""
    clear_collection(col_hilfe)
    mat_env = bpy.data.materials.new("_hilfe_umgebung")
    mat_env.use_nodes = True
    bsdf = mat_env.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hex_rgba("#768A5C")  # dezentes Siegerländer Grün
    bsdf.inputs["Roughness"].default_value = 0.92

    bm = bmesh.new()
    bm_add_box(bm, (0, 0, -0.06), (ground_size, ground_size, 0.10), mat_idx=0)
    bm_to_obj(bm, "_hilfe_umgebung_boden", col_hilfe, mats=[mat_env], smooth=False)

    cam_d = bpy.data.cameras.new("_hilfe_cam")
    cam_o = bpy.data.objects.new("_hilfe_cam", cam_d)
    link_obj(cam_o, col_hilfe)
    bpy.context.scene.camera = cam_o
    return cam_o


def set_only_collection_visible(target_name):
    """Schaltet per ViewLayer-Exclude nur die Zielsammlung + `_hilfe` sichtbar (Instanzen bleiben aktiv!)."""
    vl_children = bpy.context.view_layer.layer_collection.children
    for name in COLLECTIONS_EXPECTED:
        if name in vl_children:
            vl_children[name].exclude = (name != target_name)
    if "_hilfe" in vl_children:
        vl_children["_hilfe"].exclude = False


def set_roof_hidden(roof_empty_name, hidden=True):
    """Blendet ein abnehmbares Dach (`dach_*`) samt allen Kindern ein/aus."""
    obj = bpy.data.objects.get(roof_empty_name)
    if obj is None:
        return
    def _walk(o):
        o.hide_render = hidden
        o.hide_viewport = hidden
        for ch in o.children:
            _walk(ch)
    _walk(obj)


def render_previews(col_hilfe, samples=64, only_shots=None):
    """Rendert alle geforderten Vorschaubilder (1600 × 1000, Cycles)."""
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    configure_cycles(samples=samples)

    shots = [
        # Produkt-Studiobilder (KEG & IBC komplett im Bild + groß & schräg + Detail + Palette/Stapel)
        ("keg_studio.png", "keg", "studio", 0.95, (-1.15, -1.48, 0.88), (0.0, 0.0, 0.295), 62.0, None),
        ("keg_detail_oben.png", "keg", "studio", 0.90, (-0.48, -0.58, 0.92), (0.0, 0.0, 0.53), 72.0, None),
        ("keg_palette.png", "keg_palette", "studio", 2.00, (-2.85, -3.55, 2.15), (0.0, 0.0, 0.67), 56.0, None),
        ("ibc_studio.png", "ibc", "studio", 2.00, (-2.55, -3.35, 1.98), (0.0, 0.0, 0.66), 56.0, None),
        ("ibc_detail.png", "ibc", "studio", 1.80, (1.02, -1.45, 1.95), (0.0, -0.05, 1.16), 60.0, None),
        ("ibc_stapel.png", "ibc_stapel", "studio", 3.20, (-4.70, -6.20, 3.65), (0.0, 0.0, 1.32), 56.0, None),
        # Brauerei: Luftbild mit Dach + Nahbild ohne Dach der KEG-Halle
        ("brauerei_luftbild.png", "brauerei", "outdoor", 450.0, (-38.0, -82.0, 56.0), (0.0, 2.0, 4.0), 42.0, None),
        ("brauerei_innen_ohne_dach.png", "brauerei", "outdoor", 450.0, (10.0, -34.0, 31.0), (9.5, -1.0, 1.8), 40.0, "dach_keghalle"),
        # Biergarten (freier Blick entlang Mittelweg auf Zapfsäule & KEGs dahinter!)
        ("biergarten.png", "biergarten", "outdoor", 220.0, (-7.8, -14.8, 6.2), (0.0, 0.8, 1.2), 44.0, None),
        # Chemiepark: Luftbild mit Dach + Nahbild ohne Dach der Abfüllhalle
        ("chemiepark_luftbild.png", "chemiepark", "outdoor", 480.0, (-42.0, -96.0, 64.0), (0.0, 2.0, 5.0), 42.0, None),
        ("chemiepark_innen_ohne_dach.png", "chemiepark", "outdoor", 480.0, (-15.0, -40.0, 33.5), (-20.0, -11.2, 1.8), 40.0, "dach_abfuellhalle"),
    ]

    for fname, col_name, mode, rig_scale, cam_loc, cam_tgt, lens, hide_roof in shots:
        if only_shots and fname not in only_shots and col_name not in only_shots:
            continue
        set_only_collection_visible(col_name)
        set_roof_hidden("dach_keghalle", False)
        set_roof_hidden("dach_abfuellhalle", False)
        if hide_roof:
            set_roof_hidden(hide_roof, True)

        old_w = bpy.context.scene.world
        if mode == "studio":
            set_studio_world()
            cam = setup_studio_rig(col_hilfe, scale=rig_scale)
        else:
            set_nishita_world(sun_elevation_deg=29.0, sun_rotation_deg=226.0, strength=0.16)
            cam = setup_outdoor_rig(col_hilfe, ground_size=rig_scale)
        if old_w is not None and old_w.users == 0:
            bpy.data.worlds.remove(old_w)

        aim_camera(cam, cam_loc, cam_tgt, lens=lens)
        out_path = PREVIEW_DIR / fname
        bpy.context.scene.render.filepath = str(out_path)
        print(f"[render] {fname} ({col_name}, hide_roof={hide_roof})")
        bpy.ops.render.render(write_still=True)

        if hide_roof:
            set_roof_hidden(hide_roof, False)

    # Nach allen Vorschaubildern wieder sauber zurücksetzen
    for name in COLLECTIONS_EXPECTED:
        if name in bpy.context.view_layer.layer_collection.children:
            bpy.context.view_layer.layer_collection.children[name].exclude = False
    set_roof_hidden("dach_keghalle", False)
    set_roof_hidden("dach_abfuellhalle", False)
    # `_hilfe` auf eine neutrale Standardkamera zurücksetzen & World entfernen (keine Welteinstellung im Baustein!)
    clear_collection(col_hilfe)
    old_w = bpy.context.scene.world
    bpy.context.scene.world = None
    if old_w is not None and old_w.users == 0:
        bpy.data.worlds.remove(old_w)


# ---------- Hauptablauf ----------


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    samples = 64
    only = None
    no_render = False
    i = 0
    while i < len(argv):
        if argv[i] == "--samples" and i + 1 < len(argv):
            samples = int(argv[i + 1])
            i += 2
        elif argv[i] == "--only" and i + 1 < len(argv):
            only = set(argv[i + 1].split(","))
            i += 2
        elif argv[i] == "--no-render":
            no_render = True
            i += 1
        else:
            i += 1
    return samples, only, no_render


def main():
    samples, only, no_render = parse_args()
    clear_scene()
    M = build_materials()

    # Alle 7 Sammlungen + `_hilfe` anlegen
    col_keg = make_collection("keg")
    col_keg_pal = make_collection("keg_palette")
    col_ibc = make_collection("ibc")
    col_ibc_stapel = make_collection("ibc_stapel")
    col_brauerei = make_collection("brauerei")
    col_biergarten = make_collection("biergarten")
    col_chemiepark = make_collection("chemiepark")
    col_hilfe = make_collection("_hilfe")

    # Gemeinsames Gabelstapler-Mesh (verknüpft genutzt in Brauerei & Chemiepark)
    forklift_mesh = create_forklift_mesh("gabelstapler", M)

    # 1..7 aufbauen (jede Sammlung am eigenen Ursprung (0, 0, 0), Boden Z = 0, Front −Y)
    build_keg(col_keg, M)
    build_keg_palette(col_keg_pal, col_keg, M)
    build_ibc(col_ibc, M)
    build_ibc_stapel(col_ibc_stapel, col_ibc)
    build_brauerei(col_brauerei, col_keg, col_keg_pal, col_ibc, col_ibc_stapel, M, forklift_mesh)
    build_biergarten(col_biergarten, col_keg, M)
    build_chemiepark(col_chemiepark, col_ibc, col_ibc_stapel, M, forklift_mesh)

    # Alle externen Bilder (SCHÄFER-Zeichen) in die .blend packen
    bpy.ops.file.pack_all()

    # Vorschaubilder rendern (sofern nicht --no-render)
    if not no_render:
        render_previews(col_hilfe, samples=samples, only_shots=only)

    # Sauberes Speichern der .blend (keine World, alle Sammlungen sichtbar, alle Bilder gepackt)
    bpy.ops.file.pack_all()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"[ok] Gespeichert: {BLEND_OUT}")


if __name__ == "__main__":
    main()
