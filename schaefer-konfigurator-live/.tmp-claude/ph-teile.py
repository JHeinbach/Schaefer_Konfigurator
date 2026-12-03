import bpy, glob, os, sys
from mathutils import Vector
ph = sys.argv[sys.argv.index('--') + 1]
for name in ['pachira_aquatica_01', 'rubber_boots', 'round_wooden_table_01', 'bench_vice_01', 'potted_plant_02', 'steel_frame_shelves_03']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(ph, name, '*_1k.gltf'))[0])
    bpy.context.view_layer.update()
    print('==', name)
    for o in bpy.data.objects:
        if o.type != 'MESH': print('  ', o.type, o.name); continue
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        mn = [min(p[i] for p in pts) for i in range(3)]; mx = [max(p[i] for p in pts) for i in range(3)]
        print(f'   {o.name:34s} x {mn[0]:.2f}..{mx[0]:.2f} y {mn[1]:.2f}..{mx[1]:.2f} z {mn[2]:.2f}..{mx[2]:.2f} tris {sum(len(p.vertices)-2 for p in o.data.polygons)}')
