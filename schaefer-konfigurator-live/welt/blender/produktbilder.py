# =====================================================================
# SCHÄFER Produktwelt – Produktbilder für die Infotafeln (Studio, heller Grund)
# ---------------------------------------------------------------------
# Aufruf:  Blender -b --factory-startup --python welt/blender/produktbilder.py
# Ergebnis: welt/.render/produkte/<id>.png (1600 × 1000) – danach node welt/werkzeuge/produktbilder.mjs
#
# Inhalt
#   1. Auftrag: Produkt-ID → (Baustein-Sammlung, Blickwinkel, Brennweite)
#   2. Studio: Hohlkehle in Hellgrau (#F5F5F5 wie die Tafel), weiches Licht
#   3. Kamera auf die Begrenzung des Produkts ausrichten und rendern
# =====================================================================
import bpy
import math
import os
import sys
from mathutils import Vector

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
ZIEL = os.path.abspath(os.path.join(HIER, '..', '.render', 'produkte'))

# ---------- 1. Auftrag ----------
BILDER = {
    'keg': ('keg_palette', 32, 18, 70),
    'ibc': ('ibc', 35, 16, 70),
    'coil': ('coil', 40, 20, 70),
    'blechpaket': ('blechpaket', 35, 28, 70),
    'lkw': ('lkw_sattelzug_it', 38, 12, 85),
}


def lade(name):
    ordner = os.path.join(HIER, 'assets')
    for d in sorted(os.listdir(ordner)):
        pfad = os.path.join(ordner, d, d + '.blend')
        if not os.path.exists(pfad):
            continue
        with bpy.data.libraries.load(pfad, link=False) as (src, dst):
            if name in src.collections:
                dst.collections = [name]
        if dst.collections:
            return dst.collections[0]
    return None


# ---------- 2. Studio ----------
def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'GPU'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
    except Exception:  # noqa: BLE001
        pass
    sc.cycles.samples = 256
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass
    sc.view_settings.exposure = 0.35
    welt = bpy.data.worlds.new('studio')
    sc.world = welt
    welt.use_nodes = True
    bg = next(n for n in welt.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (0.92, 0.92, 0.92, 1)
    bg.inputs['Strength'].default_value = 0.55
    # Hohlkehle
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 30, 0))
    boden = bpy.context.active_object
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.subdivide(number_cuts=40)
    bpy.ops.object.mode_set(mode='OBJECT')
    for v in boden.data.vertices:
        if v.co.y > 10:
            t = (v.co.y - 10) / 90
            v.co.z = (t ** 2) * 60
    boden.data.polygons.foreach_set('use_smooth', [True] * len(boden.data.polygons))
    m = bpy.data.materials.new('kehle')
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (0.913, 0.913, 0.913, 1)
    p.inputs['Roughness'].default_value = 0.9
    boden.data.materials.append(m)
    for name, ort, energie, groesse in (('haupt', (-6, -8, 10), 2200, 9), ('fuell', (9, -6, 5), 700, 12), ('kante', (4, 10, 9), 900, 6)):
        lamp = bpy.data.lights.new(name, 'AREA')
        lamp.energy, lamp.size = energie, groesse
        o = bpy.data.objects.new(name, lamp)
        sc.collection.objects.link(o)
        o.location = ort
        o.rotation_euler = (Vector((0, 0, 1)) - Vector(ort)).to_track_quat('-Z', 'Y').to_euler()
    return sc


# ---------- 3. Rendern ----------
def bild(pid, sammlung, azimut, neigung, lens):
    sc = studio()
    c = lade(sammlung)
    if not c:
        print(f'  {pid}: Sammlung {sammlung} fehlt – übersprungen')
        return
    inst = bpy.data.objects.new('produkt', None)
    inst.instance_type = 'COLLECTION'
    inst.instance_collection = c
    sc.collection.objects.link(inst)
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)

    def punkte(coll, m):
        for o in coll.all_objects:
            if o.type == 'MESH':
                for co in o.bound_box:
                    yield m @ o.matrix_world @ Vector(co)
            elif o.type == 'EMPTY' and o.instance_type == 'COLLECTION' and o.instance_collection:
                yield from punkte(o.instance_collection, m @ o.matrix_world)
    from mathutils import Matrix
    for w in punkte(c, Matrix.Identity(4)):
        lo = Vector(map(min, lo, w))
        hi = Vector(map(max, hi, w))
    mitte = (lo + hi) / 2
    radius = (hi - lo).length / 2
    cam = bpy.data.objects.new('kam', bpy.data.cameras.new('kam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = lens
    abstand = radius / math.tan(math.atan(18 / lens)) * 1.25
    az, ne = math.radians(azimut), math.radians(neigung)
    cam.location = mitte + Vector((-math.sin(az) * math.cos(ne), -math.cos(az) * math.cos(ne), math.sin(ne))) * abstand
    cam.rotation_euler = (mitte - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_end = abstand * 10
    # Licht mitskalieren (Produkte von 0,4 m bis 16 m)
    for o in sc.objects:
        if o.type == 'LIGHT':
            o.location = mitte + (o.location - Vector((0, 0, 0))) * max(1.0, radius / 2.5)
            o.data.energy *= max(1.0, radius / 2.5) ** 2
            o.data.size *= max(1.0, radius / 2.5)
            o.rotation_euler = (mitte - o.location).to_track_quat('-Z', 'Y').to_euler()
    os.makedirs(ZIEL, exist_ok=True)
    sc.render.filepath = os.path.join(ZIEL, pid + '.png')
    bpy.ops.render.render(write_still=True)
    print(f'  {pid} → {sc.render.filepath}')


nur = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for pid, (sammlung, az, ne, lens) in BILDER.items():
    if not nur or pid in nur:
        bild(pid, sammlung, az, ne, lens)
