import bpy, glob, os, sys
from mathutils import Vector
ph = sys.argv[sys.argv.index('--') + 1]
for d in sorted(glob.glob(os.path.join(ph, '*', '*_1k.gltf'))):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=d)
    bpy.context.view_layer.update()
    ms = [o for o in bpy.data.objects if o.type == 'MESH']
    pts = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]
    mn = [min(p[i] for p in pts) for i in range(3)]; mx = [max(p[i] for p in pts) for i in range(3)]
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in ms)
    print(f'{os.path.basename(os.path.dirname(d)):28s} B {mx[0]-mn[0]:.2f} T {mx[1]-mn[1]:.2f} H {mx[2]-mn[2]:.2f}  zmin {mn[2]:.2f}  Dreiecke {tris}')
