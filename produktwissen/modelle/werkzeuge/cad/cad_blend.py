import sys, bpy
from mathutils import Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[1])
bpy.context.view_layer.update()
# Import (m) -> Modell (mm): x=X-950, y=Z+247.8, z=368.2-Y
M = Matrix(((1000,0,0,-950),(0,0,1000,247.8),(0,-1000,0,368.2),(0,0,0,1)))
for o in list(bpy.data.objects):
    if o.type!="MESH":
        continue
    me=o.data.copy(); me.transform(M @ o.matrix_world); 
    n=bpy.data.objects.new("C_"+o.name, me); bpy.context.scene.collection.objects.link(n)
for o in list(bpy.data.objects):
    if not o.name.startswith("C_"): bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
