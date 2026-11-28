"""
SCHÄFER Produktwelt – Baustein „ampel“: Animierte Ampelanlagen, moderne LED-Straßenlaternen & Zebrastreifen

Sammlungen (Boden Z = 0, Front -Y):
  - ampel_mast              (Deutscher Auslegermast mit Haupt- & Mast-Signalgebern, Fußgängersignal;
                             Child-Meshes ampel_rot / ampel_gelb / ampel_gruen lesen Objekt-Attribut 'ampel_an')
  - strassenlaterne_modern  (7,8 m Anthrazit-Mastleuchte mit warmweißem LED-Kopf)
  - zebrastreifen_kreuzung  (Crisp-weiße Zebrastreifen + Haltelinie für Kreuzungen)

Aufruf:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/ampel/ampel.py
"""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
BLEND_OUT = HERE / "ampel.blend"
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


def make_mat(name, hex_col, metallic=0.0, roughness=0.4, emission=None, emit_str=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(hex_col)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission and emit_str > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def make_signal_mat(name, on_hex, off_hex="#181b1e", strength=30.0):
    """Ampel-Linsenmaterial, das über das Objekt-Attribut 'ampel_an' (0..1) umschaltet."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(off_hex)
    bsdf.inputs["Roughness"].default_value = 0.08
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.8

    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_type = "OBJECT"
    attr.attribute_name = "ampel_an"
    attr.location = (-500, -200)

    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.location = (-250, -200)
    mul.inputs[1].default_value = strength
    nt.links.new(attr.outputs["Fac"], mul.inputs[0])

    bsdf.inputs["Emission Color"].default_value = srgb(on_hex)
    nt.links.new(mul.outputs["Value"], bsdf.inputs["Emission Strength"])
    return m


def add_box(bm, c, s, mi=0, rot_x=0.0, rot_y=0.0, rot_z=0.0):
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


def add_cyl(bm, c, r1, r2, depth, seg=12, mi=0, rot_x=0.0, rot_y=0.0):
    m = Matrix.Translation(Vector(c))
    if rot_y:
        m = m @ Matrix.Rotation(rot_y, 4, "Y")
    if rot_x:
        m = m @ Matrix.Rotation(rot_x, 4, "X")
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=depth, matrix=m)
    vs = set(res["verts"])
    for f in bm.faces:
        if all(v in vs for v in f.verts):
            f.material_index = mi


def build_ampel_mast():
    """Deutscher Ausleger-Ampelmast (Front -Y) mit getrennten Leucht-Meshes ampel_rot / ampel_gelb / ampel_gruen."""
    col = make_col("ampel_mast")
    mat_mast = make_mat("ampel_mast_stahl", "#82888E", metallic=0.80, roughness=0.35)
    mat_geh = make_mat("ampel_gehaeuse_dunkel", "#1D2126", roughness=0.42)
    mat_rand = make_mat("ampel_kontrast_weiss", "#ECEEEB", roughness=0.45)

    bm_m = bmesh.new()
    # Vertikaler Hauptmast + geschwungener Auslegerarm nach +X über die Fahrbahn (6.2 m hoch, 3.8 m Ausleger)
    add_cyl(bm_m, (0, 0, 0.25), 0.16, 0.14, 0.50, seg=14, mi=0)
    add_cyl(bm_m, (0, 0, 3.20), 0.11, 0.08, 6.00, seg=14, mi=0)
    add_cyl(bm_m, (1.85, 0, 5.95), 0.075, 0.055, 3.80, seg=12, mi=0, rot_y=math.pi / 2)

    # Signalgehäuse + weiße deutsche Kontrastblende + Schirmchen
    # 1) Am Mast (Z=2.85)  2) Über Fahrbahn (X=2.85, Z=5.35)
    positions = [(0.0, 2.85, 1.0), (2.85, 5.35, 1.2)]
    for sx, sz, sc in positions:
        add_box(bm_m, (sx, -0.08, sz), (0.44 * sc, 0.04, 1.10 * sc), 2)  # weiße Kontrastblende
        add_box(bm_m, (sx, -0.18, sz), (0.34 * sc, 0.22, 0.98 * sc), 1)  # Gehäuse
        for dz in (0.31 * sc, 0.0, -0.31 * sc):
            add_box(bm_m, (sx, -0.34, sz + dz + 0.11 * sc), (0.28 * sc, 0.18, 0.04 * sc), 1)  # Schirmchen

    # Fußgänger-Drucktaster-Kasten gelb am Mast
    add_box(bm_m, (-0.13, -0.05, 1.10), (0.10, 0.12, 0.20), 2)

    me_m = bpy.data.meshes.new("ampel_mast_mesh")
    bm_m.to_mesh(me_m)
    bm_m.free()
    for m in (mat_mast, mat_geh, mat_rand):
        me_m.materials.append(m)
    mast_obj = bpy.data.objects.new("ampel_mast_gestell", me_m)
    col.objects.link(mast_obj)

    # 3 getrennte Signal-Objekte (ampel_rot, ampel_gelb, ampel_gruen)
    specs = [
        ("ampel_rot", 0.31, make_signal_mat("ampel_rot_mat", "#FF1810"), 0.0),
        ("ampel_gelb", 0.00, make_signal_mat("ampel_gelb_mat", "#FFAA00"), 0.0),
        ("ampel_gruen", -0.31, make_signal_mat("ampel_gruen_mat", "#00E860"), 1.0),
    ]
    for s_name, dz_rel, s_mat, init_val in specs:
        bm_l = bmesh.new()
        for sx, sz, sc in positions:
            add_cyl(bm_l, (sx, -0.30, sz + dz_rel * sc), 0.11 * sc, 0.11 * sc, 0.05, seg=18, mi=0, rot_x=math.pi / 2)
        me_l = bpy.data.meshes.new(s_name + "_mesh")
        bm_l.to_mesh(me_l)
        bm_l.free()
        me_l.materials.append(s_mat)
        so = bpy.data.objects.new(s_name, me_l)
        so["ampel_an"] = init_val
        so.parent = mast_obj
        col.objects.link(so)
    return col


def build_laterne():
    """Elegante 7,8 m Anthrazit-LED-Straßenlaterne mit warmweißer Leuchtfläche."""
    col = make_col("strassenlaterne_modern")
    mat_mast = make_mat("lat_anthrazit", "#262B30", metallic=0.65, roughness=0.36)
    mat_led = make_mat("lat_led_warm", "#FFE2B0", emission="#FFE0A3", emit_str=8.0)

    bm = bmesh.new()
    add_cyl(bm, (0, 0, 0.25), 0.12, 0.10, 0.50, seg=12, mi=0)
    add_cyl(bm, (0, 0, 3.90), 0.09, 0.055, 7.60, seg=12, mi=0)
    add_cyl(bm, (0, -0.75, 7.72), 0.045, 0.038, 1.55, seg=10, mi=0, rot_x=math.radians(82))
    add_box(bm, (0, -1.62, 7.82), (0.32, 0.72, 0.09), 0)
    add_box(bm, (0, -1.62, 7.765), (0.24, 0.58, 0.02), 1)
    me = bpy.data.meshes.new("strassenlaterne_modern_mesh")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat_mast)
    me.materials.append(mat_led)
    col.objects.link(bpy.data.objects.new("strassenlaterne_modern", me))
    return col


def build_zebrastreifen():
    """Zebrastreifen + Haltelinie (9,0 m breit, z=0.025 über Straße)."""
    col = make_col("zebrastreifen_kreuzung")
    mat_w = make_mat("zebra_weiss", "#ECEEEB", roughness=0.55)
    bm = bmesh.new()
    for i in range(-4, 5):
        add_box(bm, (i * 1.0, 0.0, 0.02), (0.50, 3.20, 0.02), 0)
    add_box(bm, (-2.2, -2.5, 0.02), (4.2, 0.35, 0.02), 0)
    add_box(bm, (2.2, 2.5, 0.02), (4.2, 0.35, 0.02), 0)
    me = bpy.data.meshes.new("zebrastreifen_kreuzung_mesh")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat_w)
    col.objects.link(bpy.data.objects.new("zebrastreifen_kreuzung", me))
    return col


def build_all():
    clear_scene()
    build_ampel_mast()
    build_laterne()
    build_zebrastreifen()

    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT), compress=True)

    print("=== AMPEL SUMMARY ===")
    for col in bpy.data.collections:
        tris = sum(len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
        print(f"  {col.name}: objs={len(col.all_objects)} polys={tris}")

    render_preview()


def render_preview():
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    hilfe = make_col("_hilfe")
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30.0)
    me = bpy.data.meshes.new("_boden")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(make_mat("_b", "#3a3d42", roughness=0.8))
    hilfe.objects.link(bpy.data.objects.new("_boden", me))

    sun = bpy.data.lights.new("_sun", "SUN")
    sun.energy = 2.5
    so = bpy.data.objects.new("_sun", sun)
    so.rotation_euler = (math.radians(40), 0.0, math.radians(35))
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
    cam.location = (-3.5, -10.5, 4.2)
    cam.rotation_euler = (Vector((1.2, 0.0, 3.2)) - cam.location).to_track_quat("-Z", "Y").to_euler()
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
    sc.render.filepath = str(VORSCHAU_DIR / "ampel.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_all()
