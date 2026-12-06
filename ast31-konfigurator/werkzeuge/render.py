"""Prüf-Renderings der exportierten GLB mit Blender (bpy, Cycles CPU): Studiolicht, heller Boden, Kamera eingepasst.
Aufruf: python werkzeuge/render.py modell.glb ausgabe.png [azimut] [hoehe] [breite] [proben]   (bpy als Modul)
   oder: Blender -b -P werkzeuge/render.py -- modell.glb ausgabe.png [azimut] …                (Blender.app)
Azimut 0 = von vorn (+Y in Blender), negativ = von links.
"""
import math, sys
import bpy
from mathutils import Vector

arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
glb, ziel = arg[0], arg[1]
az = float(arg[2]) if len(arg) > 2 else -32
el = float(arg[3]) if len(arg) > 3 else 16
breite = int(arg[4]) if len(arg) > 4 else 900
proben = int(arg[5]) if len(arg) > 5 else 24
nur = arg[6] if len(arg) > 6 else None   # Nahaufnahme: Objektname (Anfang), z. B. Bedienteil

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == 'LIGHT': bpy.data.objects.remove(o)   # LightBar-Licht beim Prüfen aus
pts = [o.matrix_world @ Vector(c) for o in sc.objects if o.type == 'MESH' and (not nur or any(p.name.startswith(nur) for p in [o, *([o.parent] if o.parent else []), *([o.parent.parent] if o.parent and o.parent.parent else [])])) for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
mitte, gr = (lo + hi) / 2, (hi - lo).length

sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = proben; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = breite, int(breite * 0.75)
sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = -0.9
w = bpy.data.worlds.new('W'); w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.93, 0.93, 0.93, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
sc.world = w
def licht(n, ort, e, s):
    li = bpy.data.lights.new(n, 'AREA'); li.energy = e; li.size = s
    ob = bpy.data.objects.new(n, li); sc.collection.objects.link(ob); ob.location = ort
    d = mitte - ort; ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
licht('key', mitte + Vector((-1.4, 2.2, 2.4)), 700, 2.0)
licht('fill', mitte + Vector((2.2, 1.6, 0.8)), 200, 2.5)
licht('rim', mitte + Vector((0.5, -2.5, 2.0)), 300, 1.5)
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
b = bpy.context.active_object; m = bpy.data.materials.new('Boden'); m.use_nodes = True
m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.85, 0.85, 0.85, 1); b.data.materials.append(m)
cam = bpy.data.cameras.new('K'); cam.lens = 50; co = bpy.data.objects.new('K', cam); sc.collection.objects.link(co); sc.camera = co
a, e = math.radians(az), math.radians(el)
r = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))   # glTF +Z (vorn) = Blender +Y? import dreht: glTF -Z → Blender +Y
r.y = -r.y   # glTF-Vorderseite +Z liegt nach dem Import bei Blender −Y
co.location = mitte + r * gr * 1.55
co.rotation_euler = (mitte - co.location).to_track_quat('-Z', 'Y').to_euler()
bpy.context.view_layer.update()
# einpassen: zurückziehen bis alle Ecken im Bild sind
from bpy_extras.object_utils import world_to_camera_view
ecken = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
for _ in range(40):
    v = [world_to_camera_view(sc, co, p) for p in ecken]
    if all(0.04 < p.x < 0.96 and 0.04 < p.y < 0.96 for p in v): 
        co.location -= r * gr * 0.03; bpy.context.view_layer.update(); continue
    co.location += r * gr * 0.05; bpy.context.view_layer.update(); break
sc.render.filepath = ziel
bpy.ops.render.render(write_still=True)
print('fertig', ziel)
