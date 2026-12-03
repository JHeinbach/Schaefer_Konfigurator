import bpy, sys, os, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; quelle, ziel = a[0], a[1]
for name in ['umkleide', 'werkstatt', 'buero', 'beton']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(quelle, f'raum-{name}-roh.glb'))
    # Platzhalter Spind 900 × 1750 × 500 (Rückseite bei y = 0.25 in Blender), grau
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.0, 0.925)); s = bpy.context.object; s.scale = (0.9, 0.5, 1.75)
    m = bpy.data.materials.new('spind'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.25, 0.35, 0.6, 1); s.data.materials.append(m)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.scene.collection.objects.link(cam); bpy.context.scene.camera = cam
    cam.data.lens = 24; cam.location = (1.4, -5.2, 1.55); d = Vector((0, 0, 1.15)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    w = bpy.context.scene.world or bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(25)); bpy.context.scene.collection.objects.link(sun)
    area = bpy.data.objects.new('area', bpy.data.lights.new('area', 'AREA')); area.data.energy = 900; area.data.size = 4; area.location = (0, -3, 2.8); area.rotation_euler = (math.radians(60), 0, 0); bpy.context.scene.collection.objects.link(area)
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in sc.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.render.filepath = os.path.join(ziel, f'vorschau-{name}.png'); sc.view_settings.view_transform = 'AgX'
    bpy.ops.render.render(write_still=True); print('gerendert', name)
