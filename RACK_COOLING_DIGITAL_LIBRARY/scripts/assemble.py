"""Open saved library in Blender, then assemble a JSON configuration offline.
Blender -b blender/SCHAEFER_Rack_Cooling_Library.blend -P scripts/assemble.py -- data/examples/rack.json
"""
import bpy,sys,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
import build_blender as b
from configuration import validate_geometric_config
args=sys.argv[sys.argv.index('--')+1:];file=Path(args[0]).resolve();cfg=json.loads(file.read_text());v=validate_geometric_config(cfg)
b.LIB={c['module_id']:c for c in bpy.data.collections if 'module_id' in c};b.MATS={m.name:m for m in bpy.data.materials}
sc=b.scene_new('CONFIG - '+file.stem)
if cfg['family']=='rack':root=b.assemble_rack(v,'CONFIG_'+v['article'])
elif cfg['family']=='nt':root=b.scene_root('CONFIG_'+v['article']);b.clone_module(v['module'],root,ral='7035')
elif cfg['family']=='component':root=b.scene_root('CONFIG_'+v['article']);b.clone_module(v['module'],root,ral=v.get('ral',v.get('details',{}).get('ral','9005')))
else:root=b.assemble_sidecooler(h=v['height_mm'],d=v['depth_mm'],gen=v['generation'],form=v['form'],fans=v['fans'],connection=v['connection'],ral=v['ral'])
b.studio(sc,(0,0,1),4.8);b.export_assembly(root,'CONFIG_'+file.stem+'.glb')
for other in list(bpy.data.scenes):
 if other!=sc:bpy.data.scenes.remove(other)
for col in list(bpy.data.collections):
 if 'module_id' in col:col.use_fake_user=False;bpy.data.collections.remove(col)
bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/('CONFIG_'+file.stem+'.blend')),compress=True)
print('ASSEMBLED',file.stem)
