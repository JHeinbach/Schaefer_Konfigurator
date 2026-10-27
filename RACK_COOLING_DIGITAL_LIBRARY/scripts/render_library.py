import bpy, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
scenes=[('03 - Rack and SideCooler','01_Rack_SideCooler'),('02 - SideCooler Enterprise','02_SideCooler_Open'),('04 - BackCooler and IVU','03_BackCooler_IVU'),('08 - InRack DLC and Manifolds','04_DLC_Manifold'),('09 - Accessories','05_Accessories'),('06 - NT Box Family','06_NT_Family'),('07 - Aisle enclosure','07_Aisle'),('10 - Cooling outdoor equipment','08_Outdoor'),('11 - Colocation Rack','09_Colocation'),('12 - PX Rack','10_PX')]
if args:scenes=[s for s in scenes if s[1] in args]
for name,file in scenes:
 sc=bpy.data.scenes[name];bpy.context.window.scene=sc
 sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=True
 sc.render.resolution_x=1600;sc.render.resolution_y=1400;sc.render.resolution_percentage=100
 try:
  prefs=bpy.context.preferences.addons['cycles'].preferences;prefs.compute_device_type='METAL';prefs.get_devices()
  for dev in prefs.devices:dev.use=dev.type=='METAL'
  if any(dev.type=='METAL' for dev in prefs.devices):sc.cycles.device='GPU'
 except Exception:pass
 sc.render.filepath=str(ROOT/'renders'/(file+'.png'));bpy.ops.render.render(write_still=True);print('RENDERED',file,flush=True)
