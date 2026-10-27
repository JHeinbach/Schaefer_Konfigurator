"""Read saved native library again; independently measure interfaces and envelopes."""
import bpy,bmesh,json,math
from pathlib import Path
from mathutils import Vector,Matrix
ROOT=Path(__file__).resolve().parents[1]
specs={x['id']:x for x in json.loads((ROOT/'data/modules.json').read_text())}
lib={c['module_id']:c for c in bpy.data.collections if 'module_id' in c};checks=[]
def check(name,passed,detail=None):checks.append({'name':name,'pass':bool(passed),'detail':detail})
def world(o):return world(o.parent)@o.matrix_basis if o.parent else o.matrix_basis
def bbox(objects):
 pts=[world(o)@Vector(p) for o in objects if o.type=='MESH' for p in o.bound_box]
 mn=[min(p[i] for p in pts)*1000 for i in range(3)];mx=[max(p[i] for p in pts)*1000 for i in range(3)]
 return mn,mx,[mx[i]-mn[i] for i in range(3)]
check('asset collections complete',set(lib)==set(specs),{'expected':len(specs),'actual':len(lib)})
measured=[]
for id,c in lib.items():
 s=specs[id];p=s['parameters'];k=s['kind'];mn,mx,size=bbox(c.objects)
 measured.append({'id':id,'min_mm':mn,'max_mm':mx,'size_mm':size})
 if k=='rail':
  check(id+' rail height',abs(size[2]-p['he']*44.45)<.001,{'measured':size[2],'target':p['he']*44.45})
  web=next(o for o in c.objects if o.type=='MESH' and 'Rail_front_9p5' in o.name)
  bm=bmesh.new();bm.from_mesh(web.data);volume=abs(bm.calc_volume())*1e9;bm.free();expected=(25*p['he']*44.45-3*p['he']*9.5**2)*p['t']
  check(id+' exact square-hole removed volume',abs(volume-expected)<.05,{'measured_mm3':volume,'expected_mm3':expected})
 if k=='foot':check('Foot60mm',abs(size[0]-60)<.001 and abs(size[1]-60)<.001,size)
 if k in ['backcooler','ivu','slotin','outdoor','chiller','nt']:
  targets=[p['w'],p['d'],p['h']]
  # Pins/skins include manufacturing clearances not specified in source. Measure
  # and report those instead of silently certifying nominal envelope conformity.
  tolerance=0.51 if k in ['backcooler','ivu','outdoor','chiller'] else 8 if k=='slotin' else 35
  check(id+' envelope',all(abs(size[i]-targets[i])<=tolerance for i in range(3)),{'measured_mm':size,'nominal_mm':targets,'tolerance_mm':tolerance})
 missing=[o.name for o in c.objects if o.type=='MESH' and not all(k in o for k in ['component_id','source_reference','verification_level','material','part_group'])]
 check(id+' mesh provenance',not missing,missing)
# Geometry topology once per shared mesh, not once per instance.
topology=[]
for me in {o.data for c in lib.values() for o in c.objects if o.type=='MESH'}:
 bm=bmesh.new();bm.from_mesh(me)
 nonmanifold=sum(not e.is_manifold for e in bm.edges);degenerate=sum(f.calc_area()<1e-15 for f in bm.faces);negative=bm.calc_volume()< -1e-15
 topology.append({'mesh':me.name,'vertices':len(bm.verts),'faces':len(bm.faces),'nonmanifold_edges':nonmanifold,'degenerate_faces':degenerate,'negative_volume':negative});bm.free()
check('closed mesh boundaries',not any(x['nonmanifold_edges'] for x in topology),[x for x in topology if x['nonmanifold_edges']][:15])
check('no zero-area faces',not any(x['degenerate_faces'] for x in topology),[x for x in topology if x['degenerate_faces']][:15])
check('outward volume winding',not any(x['negative_volume'] for x in topology),[x for x in topology if x['negative_volume']][:15])
check('native unit scale metres',all(sc.unit_settings.scale_length==1 for sc in bpy.data.scenes))
check('RAL variants available',bpy.data.materials.get('ZONE_FRAME') and bpy.data.materials.get('ZONE_FRAME_RAL7035'))
for matname,hexcode in [('ZONE_FRAME','0e0e10'),('ZONE_FRAME_RAL7035','cdcfcc')]:
 rgb=[int(hexcode[i:i+2],16)/255 for i in [0,2,4]];expected=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
 actual=bpy.data.materials[matname].node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value
 check(matname+' matches platform RAL palette',all(abs(actual[i]-expected[i])<1e-6 for i in range(3)),list(actual))
sc=bpy.data.scenes['02 - SideCooler Enterprise'];bpy.context.window.scene=sc;bpy.context.view_layer.update()
fans=[o for o in sc.objects if o.type=='EMPTY' and 'ROOT__EC_FAN_' in o.name]
check('Enterprise6 fan modules',len(fans)==6,len(fans))
for o in fans:
 mn,mx,size=bbox(o.children_recursive);check(o.name+' fits 2200 height',mn[2]>=0 and mx[2]<=2217,{'min':mn,'max':mx})
report={'checks':checks,'failed':sum(not c['pass'] for c in checks),'passed':sum(c['pass'] for c in checks),'measurements':measured,'mesh_topology':topology,'limitations':'Envelope tolerances above reflect visible fittings, not manufacturer approval; no general collision certification.'}
(ROOT/'qa/blender-measurements.json').write_text(json.dumps(report,indent=2));print('NATIVE_QA',report['passed'],'passed',report['failed'],'failed')
for c in checks:
 if not c['pass']:print('FAIL',c['name'],str(c['detail'])[:700])
if report['failed']:raise RuntimeError('Native library quality checks failed; see qa/blender-measurements.json')
