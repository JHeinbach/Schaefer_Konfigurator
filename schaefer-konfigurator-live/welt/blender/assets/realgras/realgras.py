"""
SCHÄFER Produktwelt – Baustein „realgras“: echtes 3D-Gras, Wildblumen, Ziersträucher & Topfpflanzen (Poly Haven CC0)

Sammlungen (Boden Z = 0, Ursprung Mitte, keine Lampen/Kameras außerhalb _hilfe):
  - gras_bueschel_1, gras_bueschel_2, gras_bueschel_3  (mehrteilige 3D-Graspolster für dichte Rasen & Wiesen)
  - wiese_blumen_1                                     (Graspolster mit Blüten für Gärten & Wiesen)
  - zierstrauch_1, zierstrauch_2                       (echte Garten-Ziersträucher)
  - topfpflanze_design                                 (moderne Terrassen-/Balkon-Pflanze im Anthrazit-Kübel)

Aufruf:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python welt/blender/assets/realgras/realgras.py
"""
import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
PH_DIR = HERE.parent / "polyhaven"
BLEND_OUT = HERE / "realgras.blend"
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


def center_and_ground(obj):
    """Wendet Transform an und setzt die Objekt-Unterkante exakt auf Z=0 sowie XY-Mitte auf (0,0)."""
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    verts = obj.data.vertices
    if not verts:
        return
    xs = [v.co.x for v in verts]
    ys = [v.co.y for v in verts]
    zs = [v.co.z for v in verts]
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    mz = min(zs)
    for v in verts:
        v.co.x -= cx
        v.co.y -= cy
        v.co.z -= mz


def add_random_grass_tint(mat, shift=0.14):
    """Subtile Variation pro Instanz über Object Info -> Random, damit Rasenflächen lebendig wirken."""
    if not mat or not mat.use_nodes:
        return
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf:
        return
    bc = bsdf.inputs["Base Color"]
    if not bc.is_linked or any(n.name == "rg_inst_var" for n in nt.nodes):
        return
    src_sock = bc.links[0].from_socket
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    oi.name = "rg_inst_var"
    oi.location = (-700, 350)
    mp = nt.nodes.new("ShaderNodeMapRange")
    mp.location = (-500, 350)
    mp.inputs["To Min"].default_value = 1.0 - shift
    mp.inputs["To Max"].default_value = 1.0 + shift
    nt.links.new(oi.outputs["Random"], mp.inputs["Value"])
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.location = (-300, 350)
    nt.links.new(mp.outputs["Result"], hsv.inputs["Value"])
    nt.links.new(src_sock, hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], bc)


def load_ph_objects(kennung, col_name):
    bp = PH_DIR / kennung / "1k" / f"{kennung}_1k.blend"
    if not bp.exists():
        return None
    with bpy.data.libraries.load(str(bp), link=False) as (src, dst):
        if col_name in src.collections:
            dst.collections = [col_name]
        else:
            return None
    tmp = dst.collections[0]
    bpy.context.scene.collection.children.link(tmp)
    bpy.context.view_layer.update()
    return [o for o in tmp.objects if o.type == "MESH"], tmp


def make_cluster_from_meshes(col_name, src_meshes, count, radius, seed, scale_xy=1.0, scale_z=1.0, extra_meshes=None):
    rng = random.Random(seed)
    col = make_col(col_name)
    created = []
    for i in range(count):
        src = src_meshes[i % len(src_meshes)]
        o = src.copy()
        o.data = src.data.copy()
        o.parent = None
        col.objects.link(o)
        center_and_ground(o)
        a = rng.uniform(0, math.tau)
        r = radius * math.sqrt(rng.uniform(0.05, 1.0)) if i > 0 else 0.0
        sx = scale_xy * rng.uniform(0.85, 1.25)
        sz = scale_z * rng.uniform(0.82, 1.28)
        o.location = (math.cos(a) * r, math.sin(a) * r, 0.0)
        o.rotation_euler = (rng.uniform(-0.07, 0.07), rng.uniform(-0.07, 0.07), rng.uniform(0, math.tau))
        o.scale = (sx, sx, sz)
        created.append(o)
    if extra_meshes:
        for esrc in extra_meshes:
            eo = esrc.copy()
            eo.data = esrc.data.copy()
            eo.parent = None
            col.objects.link(eo)
            center_and_ground(eo)
            a = rng.uniform(0, math.tau)
            r = radius * rng.uniform(0.15, 0.85)
            eo.location = (math.cos(a) * r, math.sin(a) * r, 0.02)
            eo.rotation_euler = (0.0, 0.0, rng.uniform(0, math.tau))
            eo.scale = (scale_xy * 0.9, scale_xy * 0.9, scale_z * 1.15)
            created.append(eo)

    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    for o in created:
        o.select_set(True)
    bpy.context.view_layer.objects.active = created[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = col_name
    joined.data.name = col_name + "_mesh"
    min_z = min(v.co.z for v in joined.data.vertices)
    for v in joined.data.vertices:
        v.co.z -= min_z
    for m in joined.data.materials:
        add_random_grass_tint(m, shift=0.14)
    return col, joined


def build_potted_plant(col_name="topfpflanze_design"):
    """Architektur-Pflanzkübel Anthrazit + echte Poly-Haven-Topfpflanze (ausgerichtet auf (0,0,0))."""
    col = make_col(col_name)
    res = load_ph_objects("potted_plant_01", "potted_plant_01")
    plant_parts = []
    if res:
        meshes, tmp = res
        kept = [o for o in meshes if not o.name.lower().endswith("_pebbles") and not o.name.lower().endswith("_pot")]
        for o in kept:
            no = o.copy()
            no.data = o.data.copy()
            no.parent = None
            col.objects.link(no)
            plant_parts.append(no)
        for o in list(tmp.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(tmp)

    if plant_parts:
        bpy.ops.object.select_all(action="DESELECT")
        for o in plant_parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = plant_parts[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.join()
        plant = bpy.context.active_object
        plant.name = "topfpflanze_gruen"
        if len(plant.data.polygons) > 4500:
            mod = plant.modifiers.new("dec", "DECIMATE")
            mod.ratio = 4500.0 / len(plant.data.polygons)
            bpy.ops.object.modifier_apply(modifier="dec")
        center_and_ground(plant)
        # In den Topf (Z = 0.25) setzen
        plant.location = (0.0, 0.0, 0.24)
        plant.scale = (1.15, 1.15, 1.15)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Moderner Anthrazit-Architekturkübel + dunkle Erde
    bm_pot = bmesh.new()
    bmesh.ops.create_cone(
        bm_pot, cap_ends=True, segments=24, radius1=0.25, radius2=0.31, depth=0.52,
        matrix=Matrix.Translation((0.0, 0.0, 0.26)),
    )
    me_pot = bpy.data.meshes.new("topf_mesh")
    bm_pot.to_mesh(me_pot)
    bm_pot.free()
    mat_pot = bpy.data.materials.new("topf_anthrazit")
    mat_pot.use_nodes = True
    bsdf = mat_pot.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb("#282c30")
    bsdf.inputs["Roughness"].default_value = 0.45
    me_pot.materials.append(mat_pot)
    col.objects.link(bpy.data.objects.new("topf", me_pot))

    bm_soil = bmesh.new()
    bmesh.ops.create_cone(
        bm_soil, cap_ends=True, segments=18, radius1=0.28, radius2=0.28, depth=0.04,
        matrix=Matrix.Translation((0.0, 0.0, 0.48)),
    )
    me_soil = bpy.data.meshes.new("erde_mesh")
    bm_soil.to_mesh(me_soil)
    bm_soil.free()
    mat_soil = bpy.data.materials.new("topf_erde")
    mat_soil.use_nodes = True
    mat_soil.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = srgb("#2b2119")
    me_soil.materials.append(mat_soil)
    col.objects.link(bpy.data.objects.new("erde", me_soil))
    return col


def build_all():
    clear_scene()
    tmps = []
    g1 = load_ph_objects("grass_medium_01", "grass_medium_01_LOD2")
    fl = load_ph_objects("flower_gazania", "flower_gazania_LOD3")
    sh2 = load_ph_objects("shrub_02", "shrub_02_LOD2")

    g1_m = [o for o in g1[0] if "large" in o.name or "mid" in o.name] if g1 else []
    fl_m = [o for o in fl[0] if "flower_gazania_" in o.name][:4] if fl else []
    if g1:
        tmps.append(g1[1])
    if fl:
        tmps.append(fl[1])

    # Drei dichte Gras-Varianten aus echten gescannten Grashalmen (Poly Haven grass_medium_01)
    make_cluster_from_meshes("gras_bueschel_1", g1_m, count=6, radius=0.40, seed=101, scale_xy=1.6, scale_z=1.55)
    make_cluster_from_meshes("gras_bueschel_2", g1_m[::-1], count=5, radius=0.35, seed=102, scale_xy=1.45, scale_z=1.35)
    make_cluster_from_meshes("gras_bueschel_3", g1_m[1:], count=5, radius=0.38, seed=103, scale_xy=1.55, scale_z=1.80)
    make_cluster_from_meshes("wiese_blumen_1", g1_m, count=5, radius=0.40, seed=104, scale_xy=1.55, scale_z=1.50, extra_meshes=fl_m[:3])

    # Ziersträucher sauber zentriert auf Z=0 (3 verdrehte Kopien → voller, üppiger Gartenstrauch)
    if sh2:
        sh_meshes, tmp_sh = sh2
        tmps.append(tmp_sh)
        for idx, cname in enumerate(("zierstrauch_1", "zierstrauch_2")):
            make_cluster_from_meshes(
                cname, sh_meshes[idx:] + sh_meshes[:idx],
                count=3, radius=0.18, seed=210 + idx, scale_xy=0.95, scale_z=0.85,
            )

    build_potted_plant("topfpflanze_design")

    for t in tmps:
        for o in list(t.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(t)

    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT), compress=True)

    print("=== REALGRAS SUMMARY ===")
    for col in bpy.data.collections:
        tris = sum(len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
        print(f"  {col.name}: objs={len(col.all_objects)} polys={tris}")

    render_preview()


def render_preview():
    VORSCHAU_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    hilfe = make_col("_hilfe")

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=24.0)
    me = bpy.data.meshes.new("_boden")
    bm.to_mesh(me)
    bm.free()
    mat_b = bpy.data.materials.new("_boden_mat")
    mat_b.use_nodes = True
    mat_b.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = srgb("#78756e")
    me.materials.append(mat_b)
    hilfe.objects.link(bpy.data.objects.new("_boden", me))

    names = ["gras_bueschel_1", "gras_bueschel_2", "gras_bueschel_3", "wiese_blumen_1", "zierstrauch_1", "zierstrauch_2", "topfpflanze_design"]
    xs = [-3.6, -2.5, -1.4, -0.3, 1.1, 2.5, 3.8]
    orig_cols = [bpy.data.collections[n] for n in names]
    for n, x in zip(names, xs):
        inst = bpy.data.objects.new("prev_" + n, None)
        inst.instance_type = "COLLECTION"
        inst.instance_collection = bpy.data.collections[n]
        inst.location = (x, 0.0, 0.0)
        hilfe.objects.link(inst)

    vl_children = bpy.context.view_layer.layer_collection.children
    for c in orig_cols:
        if c.name in vl_children:
            vl_children[c.name].exclude = True

    sun = bpy.data.lights.new("_sun", "SUN")
    sun.energy = 3.2
    so = bpy.data.objects.new("_sun", sun)
    so.rotation_euler = (math.radians(48), 0.0, math.radians(35))
    hilfe.objects.link(so)

    world = bpy.data.worlds.new("_w")
    world.use_nodes = True
    sky = world.node_tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    world.node_tree.links.new(sky.outputs["Color"], world.node_tree.nodes["Background"].inputs["Color"])
    sc.world = world

    cam_d = bpy.data.cameras.new("_cam")
    cam_d.lens = 45
    cam = bpy.data.objects.new("_cam", cam_d)
    cam.location = (0.1, -6.4, 2.1)
    cam.rotation_euler = (Vector((0.1, 0.0, 0.45)) - cam.location).to_track_quat("-Z", "Y").to_euler()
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
    sc.render.filepath = str(VORSCHAU_DIR / "realgras_galerie.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_all()
