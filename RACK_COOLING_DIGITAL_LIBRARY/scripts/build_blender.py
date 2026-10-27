"""Blender4.5: source-indexed modular rack/cooling library in real metres.
Run: Blender -b --python scripts/build_blender.py -- [--limit N] [--no-render]
Repeated perforation bands share ordinary meshes (no runtime shader holes).
"""
import bpy, bmesh, math, json, sys, hashlib, time
from pathlib import Path
from mathutils import Vector, Euler
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
DATA=json.loads((ROOT/'data/modules.json').read_text())
REG={m['id']:m for m in DATA};CACHE={};MATS={};CURRENT=None;COL=None;PARENT=None;COUNTS=Counter()
MM=.001
def lin(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def mat(name,hexcolor,metal=0,rough=.45,trans=0):
 if name in MATS:return MATS[name]
 m=bpy.data.materials.new(name);m.use_nodes=True
 rgb=tuple(lin(int(hexcolor[i:i+2],16)/255) for i in (0,2,4));n=m.node_tree.nodes.get('Principled BSDF')
 n.inputs['Base Color'].default_value=(*rgb,1);n.inputs['Metallic'].default_value=metal;n.inputs['Roughness'].default_value=rough
 n.inputs['Transmission Weight'].default_value=trans;n.inputs['IOR'].default_value=1.5
 m.diffuse_color=(*rgb,1)
 if trans:m.diffuse_color=(*rgb,.22)
 if name.startswith('ZONE_'):
  noise=m.node_tree.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=1800
  bump=m.node_tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.12;bump.inputs['Distance'].default_value=.00006
  m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height']);m.node_tree.links.new(bump.outputs['Normal'],n.inputs['Normal'])
 MATS[name]=m;return m
def materials():
 for name,color,met,rough in [('ZONE_FRAME','0e0e10',0,.4),('ZONE_DOOR','0e0e10',0,.4),('ZONE_SIDE_PANEL','0e0e10',0,.42),('ZONE_PLINTH','0e0e10',0,.42),('ZONE_ACCESSORY','0e0e10',0,.42),('MAT_ZINC','b4bec5',.78,.32),('MAT_ALUMINIUM','aab7bf',.86,.27),('MAT_COPPER','b87543',.88,.27),('MAT_BRASS','ba9d55',.8,.26),('MAT_RUBBER','14191e',0,.76),('MAT_PLASTIC','252a30',0,.4),('MAT_FILTER','b1b6ad',0,.9),('MAT_COIL','708b99',.7,.4),('MAT_WHITE','e3e6e7',0,.45),('MAT_BLUE','198fcc',.15,.34),('MAT_RED','d94b3d',0,.38),('MAT_YELLOW','eac223',0,.38),('MAT_GREEN','59aa69',0,.4),('MAT_DISPLAY','093442',.1,.23)]:mat(name,color,met,rough)
 mat('MAT_GLASS','abc6cf',0,.08,1);mat('MAT_PC','b4d5dc',0,.12,.85)
def name(s):
 COUNTS[s]+=1
 ident=CURRENT['kind'].upper()+'_'+hashlib.sha1(CURRENT['id'].encode()).hexdigest()[:8].upper()
 return s+'__'+ident+(f'_{COUNTS[s]:03d}' if COUNTS[s]>1 else '')
def meta(o,grade=None,source=None):
 o['component_id']=o.name;o['component_name']=CURRENT['label'];o['verification_level']=grade or CURRENT['verification']
 o['source_reference']=json.dumps(source or CURRENT['source'],ensure_ascii=False);o['part_group']=CURRENT['kind']
 o['material']=o.data.materials[0].name if o.type=='MESH' and o.data.materials else 'assembly'
 o['provisional']=True
 return o
def meshob(label,verts,faces,material='MAT_ZINC',pos=(0,0,0),rot=(0,0,0),parent=None,cachekey=None,bevel=0):
 key=(cachekey or hashlib.sha1(repr((verts,faces,material)).encode()).hexdigest(),bevel)
 if key in CACHE:me=CACHE[key]
 else:
  me=bpy.data.meshes.new('GEO_'+str(key)[:60]);me.from_pydata([tuple(v*MM for v in p) for p in verts],[],faces);me.update();me.materials.append(MATS[material])
  if bevel:
   bm=bmesh.new();bm.from_mesh(me);bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel*MM,segments=3,affect='EDGES',clamp_overlap=True);bm.to_mesh(me);bm.free();me.update()
  CACHE[key]=me
 o=bpy.data.objects.new(name(label),me);COL.objects.link(o);o.parent=parent if parent is not None else PARENT
 o.location=Vector(pos)*MM;o.rotation_euler=[math.radians(x) for x in rot];meta(o)
 return o
def empty(label,pos=(0,0,0),parent=None):
 o=bpy.data.objects.new(name(label),None);COL.objects.link(o);o.parent=PARENT if parent is None else parent;o.location=Vector(pos)*MM;o.empty_display_size=.025;meta(o);return o
def anchor(label,pos,source=None,provisional=True):
 o=empty('ANCHOR_'+label,pos);o['provisional']=provisional
 if source:o['source_reference']=json.dumps(source,ensure_ascii=False)
 return o
def box(label,size,pos=(0,0,0),material='MAT_ZINC',bevel=.4,parent=None,rot=(0,0,0)):
 if min(size)<=1e-8:raise ValueError(f'Zero/negative sized box {label}: {size}')
 x,y,z=[a/2 for a in size]
 vs=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
 fs=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
 return meshob(label,vs,fs,material,pos,rot,parent,('box',tuple(size),material),min(bevel,min(size)/4))
def cyl(label,r,depth,pos=(0,0,0),material='MAT_ZINC',rot=(0,0,0),segments=32,parent=None):
 vs=[(r*math.cos(2*math.pi*i/segments),r*math.sin(2*math.pi*i/segments),z) for z in [-depth/2,depth/2] for i in range(segments)]
 fs=[tuple(range(segments-1,-1,-1)),tuple(range(segments,2*segments))]+[(i,(i+1)%segments,(i+1)%segments+segments,i+segments) for i in range(segments)]
 return meshob(label,vs,fs,material,pos,rot,parent,('cyl',r,depth,segments,material))
def tube(label,points,r,material='MAT_COPPER',parent=None,sides=12):
 vs=[];fs=[]
 for i,p in enumerate(points):
  t=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(i-1,0)]);t.normalize();u=t.cross(Vector((0,0,1)))
  if u.length<.01:u=t.cross(Vector((0,1,0)))
  u.normalize();v=t.cross(u)
  for j in range(sides):vs.append(tuple(Vector(p)+r*(math.cos(j*math.tau/sides)*u+math.sin(j*math.tau/sides)*v)))
 for i in range(len(points)-1):
  for j in range(sides):fs.append((i*sides+j,i*sides+(j+1)%sides,(i+1)*sides+(j+1)%sides,(i+1)*sides+j))
 fs.extend([tuple(range(sides-1,-1,-1)),tuple((len(points)-1)*sides+j for j in range(sides))])
 return meshob(label,vs,fs,material,parent=parent)
def ring(label,outer,inner,depth,pos=(0,0,0),material='MAT_ZINC',rot=(0,0,0),segments=48,parent=None):
 vs=[(r*math.cos(j*math.tau/segments),r*math.sin(j*math.tau/segments),z) for z in [-depth/2,depth/2] for r in [outer,inner] for j in range(segments)]
 fs=[]
 for j in range(segments):
  k=(j+1)%segments
  fs.extend([(j,k,k+2*segments,j+2*segments),(j+segments,j+3*segments,k+3*segments,k+segments),(j,j+segments,k+segments,k),(j+2*segments,k+2*segments,k+3*segments,j+3*segments)])
 return meshob(label,vs,fs,material,pos,rot,parent,('ring',outer,inner,depth,material,segments))
def screw(pos,parent=None):
 cyl('Fastener_M6_head',5,3,pos,'MAT_ZINC',rot=(90,0,0),segments=12,parent=parent)
def clip(poly,x0,x1,y0,y1):
 for axis,bound,sign in [(0,x0,1),(0,x1,-1),(1,y0,1),(1,y1,-1)]:
  out=[]
  for i,p in enumerate(poly):
   q=poly[i-1];ip=(p[axis]-bound)*sign>=-1e-7;iq=(q[axis]-bound)*sign>=-1e-7
   if ip!=iq:
    t=(bound-q[axis])/(p[axis]-q[axis]);out.append((q[0]+t*(p[0]-q[0]),q[1]+t*(p[1]-q[1])))
   if ip:out.append(p)
  poly=out
  if len(poly)<3:return []
 return poly
def perforation_mesh(w,h,t,pattern,material):
 """True-through perforations, tiled strip with shared mesh between repeats."""
 key=('perf',round(w,6),round(h,6),t,pattern,material)
 if key in CACHE:return CACHE[key]
 verts2=[];indices={};faces2=[]
 def ix(p):
  k=(round(p[0],6),round(p[1],6))
  if k not in indices:indices[k]=len(verts2);verts2.append(k)
  return indices[k]
 def polygon(poly):
  p=clip(poly,-w/2,w/2,0,h)
  ids=[]
  for v in p:
   n=ix(v)
   if not ids or n!=ids[-1]:ids.append(n)
  if len(ids)>1 and ids[0]==ids[-1]:ids.pop()
  if len(set(ids))>=3:
   area=sum(verts2[ids[i]][0]*verts2[ids[(i+1)%len(ids)]][1]-verts2[ids[(i+1)%len(ids)]][0]*verts2[ids[i]][1] for i in range(len(ids)))
   if abs(area)>1e-8:faces2.append(tuple(ids if area>0 else ids[::-1]))
 if pattern=='hex':
  ir=6.7/math.sqrt(3);r=ir/.9;dy=math.sqrt(3)*r
  for i in range(math.floor((-w/2-r)/(1.5*r)),math.ceil((w/2+r)/(1.5*r))+1):
   for j in range(-2,math.ceil(h/dy)+2):
    cx=i*1.5*r;cy=(j+(i%2)*.5)*dy
    outer=[(cx+r*math.cos(k*math.tau/6),cy+r*math.sin(k*math.tau/6)) for k in range(6)]
    inner=[(cx+ir*math.cos(k*math.tau/6),cy+ir*math.sin(k*math.tau/6)) for k in range(6)]
    for k in range(6):polygon([outer[k],outer[(k+1)%6],inner[(k+1)%6],inner[k]])
 elif pattern=='round':
  pitch=4.5;r=1.9;n=24
  for i in range(math.floor(-w/2/pitch)-1,math.ceil(w/2/pitch)+2):
   for j in range(-1,math.ceil(h/(pitch*math.sqrt(3)/2))+2):
    # Triangular (Rv) pattern: alternating rows with hexagonal Voronoi cells.
    cx=(i+(j%2)*.5)*pitch;cy=j*pitch*math.sqrt(3)/2
    ro=pitch/math.sqrt(3)
    outer=[];inner=[]
    for k in range(n):
     a=k*math.tau/n
     # regular hex with horizontal sides; ray intersection to cell boundary
     radius=(pitch/2)/max(math.cos(a-k2*math.pi/3) for k2 in range(6))
     outer.append((cx+radius*math.cos(a),cy+radius*math.sin(a)));inner.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    for k in range(n):polygon([outer[k],outer[(k+1)%n],inner[(k+1)%n],inner[k]])
 edges=Counter(tuple(sorted((a,b))) for f in faces2 for a,b in zip(f,f[1:]+f[:1]))
 # Remove unused vertices generated by clipped zero-area cells.
 used=sorted({i for f in faces2 for i in f});remap={v:i for i,v in enumerate(used)};pts=[verts2[i] for i in used];N=len(pts)
 vs=[(x,y,z) for z in [-t/2,t/2] for x,y in pts]
 fs=[tuple(remap[i] for i in reversed(f)) for f in faces2]+[tuple(remap[i]+N for i in f) for f in faces2]
 for f in faces2:
  for a,b in zip(f,f[1:]+f[:1]):
   if edges[tuple(sorted((a,b)))]==1:fs.append((remap[a],remap[b],remap[b]+N,remap[a]+N))
 me=bpy.data.meshes.new('PERF_'+str(len(CACHE)));me.from_pydata([tuple(v*MM for v in p) for p in vs],[],fs);me.materials.append(MATS[material]);me.update();CACHE[key]=me
 return me
def perf(label,w,h,t,pattern,pos=(0,0,0),material='ZONE_DOOR',parent=None):
 period=(math.sqrt(3)*(6.7/math.sqrt(3)/.9) if pattern=='hex' else 4.5*math.sqrt(3)/2)*16
 n=math.floor(h/period);sizes=[period]*n+([h-n*period] if h-n*period>1e-5 else [])
 z=pos[2]-h/2
 for band,size in enumerate(sizes):
  me=perforation_mesh(w,size,t,pattern,material);o=bpy.data.objects.new(name(label+'_band'),me);COL.objects.link(o);o.parent=parent or PARENT;o.location=Vector((pos[0],pos[1],z))*MM;o.rotation_euler=(math.pi/2,0,0);meta(o);o['pattern_sw_or_diameter_mm']=6.7 if pattern=='hex' else 3.8;o['pattern_pitch_verification']='A_range6to6.7' if pattern=='hex' else 'A_Rv3.8_4.5';z+=size
def plate_rect_holes(label,w,h,t,holes,pos=(0,0,0),material='MAT_ZINC',parent=None,rot=(0,0,0)):
 # One-column slots. Rows have no T junctions: all bands use identical x splits.
 xs=sorted({-w/2,w/2,*[x-s/2 for x,y,s in holes],*[x+s/2 for x,y,s in holes]})
 ys=sorted({0,h,*[y-s/2 for x,y,s in holes],*[y+s/2 for x,y,s in holes]})
 vs=[];fs=[];ids={};edge=Counter();top=[]
 def vi(x,y,z):
  k=(round(x,6),round(y,6),z)
  if k not in ids:ids[k]=len(vs);vs.append((x,y,z))
  return ids[k]
 for j in range(len(ys)-1):
  ya,yb=ys[j:j+2];cy=(ya+yb)/2
  active=[(x,s) for x,y,s in holes if abs(cy-y)<s/2]
  for i in range(len(xs)-1):
   xa,xb=xs[i:i+2];cx=(xa+xb)/2
   if any(abs(cx-x)<s/2 for x,s in active):continue
   p=[(xa,ya),(xb,ya),(xb,yb),(xa,yb)]
   low=[vi(x,y,-t/2) for x,y in p];high=[vi(x,y,t/2) for x,y in p];fs.extend([tuple(low[::-1]),tuple(high)]);top.append(high)
 for f in top:
  for a,b in zip(f,f[1:]+f[:1]):edge[tuple(sorted((a,b)))]+=1
 for f in top:
  for a,b in zip(f,f[1:]+f[:1]):
   if edge[tuple(sorted((a,b)))]==1:
    aa=vi(vs[a][0],vs[a][1],-t/2);bb=vi(vs[b][0],vs[b][1],-t/2);fs.append((a,aa,bb,b))
 return meshob(label,vs,fs,material,pos,rot,parent,('slots',w,h,t,tuple(holes),material))

def circle_panel(label,w,h,t,r,cx=0,cy=None,pos=(0,0,0),rot=(0,0,0),material='MAT_WHITE'):
 """A rectangular, thin sheet with one real circular aperture; arbitrary centre."""
 cy=h/2 if cy is None else cy
 angles=sorted({i*math.tau/128 for i in range(128)}|{math.atan2(y-cy,x-cx)%math.tau for x in [-w/2,w/2] for y in [0,h]})
 outer=[];inner=[]
 for a in angles:
  vx,vy=math.cos(a),math.sin(a);dist=[]
  if abs(vx)>1e-8:dist.append(((w/2 if vx>0 else -w/2)-cx)/vx)
  if abs(vy)>1e-8:dist.append(((h if vy>0 else 0)-cy)/vy)
  rr=min(dist);outer.append((cx+rr*vx,cy+rr*vy));inner.append((cx+r*vx,cy+r*vy))
 n=len(angles);vs=[(x,y,z) for z in [-t/2,t/2] for ringpts in [outer,inner] for x,y in ringpts];fs=[]
 for i in range(n):
  j=(i+1)%n
  fs.extend([(i,n+i,n+j,j),(2*n+i,2*n+j,3*n+j,3*n+i),(i,j,2*n+j,2*n+i),(n+i,3*n+i,3*n+j,n+j)])
 return meshob(label,vs,fs,material,pos,rot,cachekey=('circular_sheet',w,h,t,r,cx,cy,material))

def ec_plate(w,h):
 """Photo-derived four rounded kidney apertures, real sheet geometry (class D dimensions)."""
 rmid=84;half=24;span=math.radians(22);end=span+math.asin(half/rmid)
 angles={i*math.tau/256 for i in range(256)}
 for quadrant in range(4):
  centre=math.pi/4+quadrant*math.pi/2
  for off in [-end,-span,span,end]:angles.add((centre+off)%math.tau)
 angles.update(math.atan2(y,x)%math.tau for x in [-w/2,w/2] for y in [-h/2,h/2]);angles=sorted({round(a,11) for a in angles})
 verts=[];ids={};faces=[]
 def vi(x,y,z):
  key=(round(x,7),round(y,7),z)
  if key not in ids:ids[key]=len(verts);verts.append((x,y,z))
  return ids[key]
 rings=[]
 for a in angles:
  delta=((a-math.pi/4+math.pi/4)%(math.pi/2))-math.pi/4
  ad=abs(delta)
  if ad<=span:r0,r1=rmid-half,rmid+half
  elif ad<end:
   off=ad-span;root=math.sqrt(max(0,half**2-(rmid*math.sin(off))**2));r0=rmid*math.cos(off)-root;r1=rmid*math.cos(off)+root
  else:r0=r1=rmid
  co,si=math.cos(a),math.sin(a);outer=min((w/2)/abs(co) if abs(co)>1e-8 else 1e8,(h/2)/abs(si) if abs(si)>1e-8 else 1e8)
  rings.append([(r*co,r*si+h/2) for r in [46,r0,r1,outer]])
 top=[]
 for i in range(len(angles)):
  j=(i+1)%len(angles)
  for lo,hi in [(0,1),(2,3)]:
   pts=[rings[i][lo],rings[j][lo],rings[j][hi],rings[i][hi]]
   area=sum(pts[k][0]*pts[(k+1)%4][1]-pts[(k+1)%4][0]*pts[k][1] for k in range(4))
   if area<0:pts.reverse()
   for z in [-.75,.75]:
    face=[vi(x,y,z) for x,y in pts]
    if z<0:faces.append(tuple(reversed(face)))
    else:faces.append(tuple(face));top.append(face)
 edge=Counter(tuple(sorted((a,b))) for f in top for a,b in zip(f,f[1:]+f[:1]))
 for face in top:
  for a,b in zip(face,face[1:]+face[:1]):
   if edge[tuple(sorted((a,b)))]==1:
    aa=vi(verts[a][0],verts[a][1],-.75);bb=vi(verts[b][0],verts[b][1],-.75);faces.append((a,aa,bb,b))
 return meshob('EC_sheet_four_kidney_openings',verts,faces,'MAT_ZINC',rot=(90,0,0),cachekey=('ec_plate',w,h))

def faceframe(label,w,h,depth,pos=(0,0,0),border=40,material='ZONE_DOOR',parent=None):
 x,y,z=pos
 t=min(1.5,depth)
 for side in [-1,1]:
  box(label+'_vertical_face',(border,t,h),(x+side*(w/2-border/2),y-depth/2+t/2,z+h/2),material,parent=parent)
  if depth>t+1e-8:
   for edge in [0,border-t]:box(label+'_vertical_return',(t,depth-t,h),(x+side*(w/2-t/2-edge),y+t/2,z+h/2),material,parent=parent)
 for zz in [z+border/2,z+h-border/2]:
  box(label+'_horizontal_face',(w-2*border,t,border),(x,y-depth/2+t/2,zz),material,parent=parent)
  if depth>t+1e-8:
   for delta in [-border/2+t/2,border/2-t/2]:box(label+'_horizontal_return',(w-2*border,depth-t,t),(x,y+t/2,zz+delta),material,parent=parent)
def handle_simple(x,y,z,parent=None,h=210,w=34):
 box('Handle_recess',(w,8,h),(x,y,z),'MAT_PLASTIC',bevel=7,parent=parent)
 box('Handle_lever',(w*.52,7,h*.68),(x,y-6,z+7),'MAT_ALUMINIUM',bevel=5,parent=parent)
 cyl('Handle_key_cylinder',6.5,3,(x,y-10,z-h*.35),'MAT_ZINC',(90,0,0),parent=parent)
 box('Handle_keyslot',(1,1.5,6),(x,y-12,z-h*.35),'MAT_PLASTIC',bevel=.1,parent=parent)
def fan(label,r,depth,pos=(0,0,0),parent=None,grill=True,radial=False):
 p=empty(label,pos,parent);ring('Fan_shroud',r+6,r,depth,material='MAT_PLASTIC',rot=(90,0,0),parent=p)
 cyl('Fan_motor',r*.25,depth*.85,material='MAT_ALUMINIUM',rot=(90,0,0),parent=p)
 for k in range(9 if radial else 7):
  a=k*math.tau/(9 if radial else 7);R=r*.61
  blade=box('Fan_blade',(r*.5,depth*.27,r*.73),(math.sin(a)*R,0,math.cos(a)*R),'MAT_PLASTIC',bevel=1.2,parent=p)
  blade.rotation_euler=(math.radians(8),a,0)
 if grill:
  for rr in [.4,.62,.82,1]:ring('Fan_guard_wire',r*rr+1.1,r*rr-1.1,1.8,(0,-depth/2-2,0),'MAT_ZINC',(90,0,0),segments=48,parent=p)
  for a in [0,90]:box('Fan_guard_cross',(r*2,2.2,2.2),(0,-depth/2-2,0),'MAT_ZINC',parent=p,rot=(0,a,0))
 return p

def build(m):
 global CURRENT,COL,PARENT,COUNTS
 CURRENT=m;COUNTS=Counter();COL=bpy.data.collections.new(m['id']);COL.use_fake_user=True;PARENT=None
 PARENT=empty('ROOT');PARENT['product']='schaefer-rack-cooling';PARENT['kit_version']='0.1.0';PARENT['units']='m';PARENT['parameters_mm']=json.dumps(m['parameters']);PARENT['release']='RECONSTRUCTION_NOT_MANUFACTURING_CAD'
 COL.asset_mark();COL.asset_data.description=m['label']+' | '+m['verification']+' | '+str(m['source'])
 for tag in [m['kind'],'SCHAEFER',m['verification']]:COL.asset_data.tags.new(tag)
 p=m['parameters'];k=m['kind'];w=p.get('w',300);h=p.get('h',2000);d=p.get('d',1000)
 if k=='frame':
  fw=w-3 if p['family']=='is1' else w;fd=d-3 if p['family']=='is1' else d;section=43.5 if p['family']=='is1' else 54.5;t=1.5
  for x in [-1,1]:
   for y in [-1,1]:
    xc=x*(fw-section)/2;yc=y*(fd-section)/2
    # Two bent webs and return flange; true 25-mm holes in inner web.
    holes=[(0,z,9.5) for z in range(25,int(h)-12,25)]
    plate_rect_holes('Upright_web',section,h,t,holes,(xc,yc,0),'ZONE_FRAME',rot=(90,0,0))
    box('Upright_side',(t,section,h),(xc+x*(section-t)/2,yc,h/2),'ZONE_FRAME')
    box('Upright_return',(12,t,h),(xc-x*(section-12)/2,yc+y*(section-t)/2,h/2),'ZONE_FRAME')
  for z in [section/2,h-section/2]:
   for y in [-1,1]:
    box('Width_rail_web',(fw-2*section,t,section),(0,y*(fd-t)/2,z),'ZONE_FRAME')
    box('Width_rail_flange',(fw-2*section,section,t),(0,y*(fd-section)/2,z-section/2+t/2),'ZONE_FRAME')
   for x in [-1,1]:
    box('Depth_rail_web',(t,fd-2*section,section),(x*(fw-t)/2,0,z),'ZONE_FRAME')
    box('Depth_rail_flange',(section,fd-2*section,t),(x*(fw-section)/2,0,z-section/2+t/2),'ZONE_FRAME')
  for side in [-1,1]:anchor('SIDE_'+('LEFT' if side<0 else 'RIGHT'),(side*fw/2,0,0))
  anchor('FRONT',(0,-fd/2,0));anchor('REAR',(0,fd/2,0));anchor('ROOF',(0,0,h));anchor('FLOOR',(0,0,0))
 elif k=='rail':
  length=p['he']*44.45;holes=[(0,u*44.45+a,9.5) for u in range(p['he']) for a in [6.35,22.225,38.1]]
  plate_rect_holes('Rail_front_9p5',25,length,p['t'],holes,material='MAT_ZINC',rot=(90,0,0))
  box('Rail_return',(p['t'],34,length),(-11.5,17,length/2),'MAT_ZINC')
  for u in range(p['he']):
   if u%5==0:box('U_index_tick',(4,.2,.5),(7,-1.1,u*44.45+2),'MAT_PLASTIC',bevel=0)
  anchor('U_ORIGIN',(0,0,0));anchor('U_LAST',(0,0,length))
 elif k=='door':
  style=p['style'];split=style.endswith('_split');dw=(w-3-6)/ (2 if split else 1);dh=h-8
  for i in range(2 if split else 1):
   px=(-w/2+4 if i==0 else w/2-4);hinge=empty('DOOR_LEFT' if i==0 else 'DOOR_RIGHT',(px,0,4));sign=1 if i==0 else -1;cx=sign*dw/2
   faceframe('Door_folded_frame',dw,dh,17,(cx,0,0),border=38,parent=hinge)
   innerw=dw-76;innerh=dh-76
   if style.startswith('glass'):box('ESG3mm',(innerw,3,innerh),(cx,0,dh/2),'MAT_GLASS',.1,hinge)
   elif style.startswith(('hex','round')):perf('Perforated_infill',innerw,innerh,1.5,'hex' if style.startswith('hex') else 'round',(cx,0,dh/2),parent=hinge)
   else:box('Door_steel_1p5',(innerw,1.5,innerh),(cx,0,dh/2),'ZONE_DOOR',parent=hinge)
   handle_simple(cx+sign*(dw/2-28),-15,dh/2,hinge,h=170 if h<1600 else 210,w=30)
   for zz in [85,dh-85]+([dh/2] if h>=1800 else []):
    cyl('Hinge_pin',4,32,(0,-1,zz),'MAT_ZINC',parent=hinge)
    box('Hinge_leaf',(15,4,30),(sign*7.5,0,zz),'ZONE_DOOR',parent=hinge)
   tube('Locking_rod',[(cx+sign*(dw/2-28),12,25),(cx+sign*(dw/2-28),12,dh-25)],3,'MAT_ZINC',hinge)
   hinge['movement_type']='rotate';hinge['movement_axis_gltf']='y';hinge['movement_from_deg']=0;hinge['movement_to_deg']=-180 if i==0 else 180;hinge['provisional']=True
 elif k=='side':
  count=2 if h>=1800 and d>=1000 else 1;pw=(d-8)/count
  for i in range(count):
   cy=-d/2+4+pw*(i+.5)
   box('Side_sheet_0p75',(.75,pw-2,h-8),(3.75,cy,h/2),'ZONE_SIDE_PANEL',.15)
   for yy in [cy-pw/2+2,cy+pw/2-2]:box('Side_return',(12,.75,h-8),(-2,yy,h/2),'ZONE_SIDE_PANEL',.1)
   for zz in [4,h-4]:box('Side_return',(12,pw-2,.75),(-2,cy,zz),'ZONE_SIDE_PANEL',.1)
 elif k in ['roof','floor','partition']:
  t=p.get('t',1.5);ww=w-3 if k!='partition' else w;dd=d-3 if k!='partition' else d;brush=k=='floor' and p['brush'] or k=='roof' and not p['closed']
  material='ZONE_FRAME' if k=='roof' else 'MAT_ZINC'
  if brush:
   opening=50;box('Sheet_main',(ww,dd-opening-25,t),(0,-(opening+25)/2,t/2),material)
   box('Cable_entry_back_strip',(ww,25,t),(0,dd/2-12.5,t/2),material)
   for xx in [-ww/2+13,ww/2-13]:box('Cable_entry_end',(26,opening,t),(xx,dd/2-25-opening/2,t/2),material)
   for i in range(int((ww-52)/3)):
    box('Brush_fiber',(1.2,opening,3),(-ww/2+26+i*3,dd/2-25-opening/2,-.3),'MAT_PLASTIC',.05)
  else:box('Sheet',(ww,dd,t),(0,0,t/2),material,.15)
  if k=='roof':
   for x in [-1,1]:
    for y in [-1,1]:cyl('Roof_screw',4,6,(x*(ww/2-13),y*(dd/2-13),4),'MAT_ZINC',segments=12)
 elif k=='plinth':
  for x in [-1,1]:
   for y in [-1,1]:
    box('Plinth_corner',(40,40,h),(x*(w/2-20),y*(d/2-20),h/2),'ZONE_PLINTH')
  for y in [-1,1]:
   if p['vent']:
    # Open slots are geometry. Dimensions/pitch inferred from catalog photo.
    for z in [9,h-9]:box('Vent_frame',(w-80,1.5,12),(0,y*(d/2-.75),z),'ZONE_PLINTH')
    for z in range(20,int(h)-15,13):
     box('Vent_louver',(w-80,1.5,6),(0,y*(d/2-.75),z),'ZONE_PLINTH')
   else:box('Plinth_front',(w-80,1.5,h),(0,y*(d/2-.75),h/2),'ZONE_PLINTH')
  for x in [-1,1]:box('Plinth_side',(1.5,d-80,h),(x*(w/2-.75),0,h/2),'ZONE_PLINTH')
 elif k=='foot':
  cyl('PA_cap',30,3,(0,0,1.5),'MAT_RUBBER',segments=48);cyl('Foot_plate',28,6,(0,0,6),'MAT_ZINC',segments=48)
  cyl('M12_shaft',5.4,25,(0,0,21.5),'MAT_ZINC');cyl('Hex_adjuster',10.4,5,(0,0,13.5),'MAT_ZINC',segments=6)
  # Actual helical thread crest, 1.75-mm coarse pitch (display reconstruction).
  points=[(6*math.cos(i*math.tau/24),6*math.sin(i*math.tau/24),10+i*1.75/24) for i in range(24*13)]
  tube('M12_thread',points,.45,'MAT_ZINC',sides=6)
 elif k=='nt':build_nt(p)
 elif k in ['sidecooler_core','cooler_door','coil_v','ec_fan','pipe_set','slotin','backcooler','ivu','dlc','manifold','outdoor','chiller']:build_cooling(k,p)
 else:build_accessory(k,p)
 anchor('MOUNT',(0,0,0));COL['module_id']=m['id'];COL['verification']=m['verification'];return COL

def build_nt(p):
 w,h,d=p['w'],p['h'],p['d'];rear=150 if p['variant']=='nt_threepart' else 0
 body=empty('BODY_HINGE')
 for z in [.625,h-.625]:box('NT_folded_top_bottom',(w,d-rear,1.25),(0,-rear/2,z),'ZONE_FRAME',parent=body)
 box('NT_back',(w,1.25,h),(0,d/2-.625,h/2),'ZONE_FRAME')
 for x in [-1,1]:
  box('NT_front_upright',(20,20,h),(x*(w/2-10),-d/2+10,h/2),'ZONE_FRAME',parent=body)
  for z in range(32,int(h)-25,18):box('NT_side_louver',(.75,d-rear-60,9),(x*(w/2-.375),-rear/2,z),'ZONE_SIDE_PANEL',.1,body)
 for x in [-1,1]:
  length=p['he']*44.45
  # Slimline has a different rotated 19-inch mounting arrangement; not a scaled rack.
  if p['variant']=='nt_slimline':
   box('Slimline_19_rail',(2,25,482.6),(x*(w/2-30),-d/2+60,h/2),'MAT_ZINC');continue
  holes=[(0,u*44.45+a,9.5) for u in range(p['he']) for a in [6.35,22.225,38.1]]
  plate_rect_holes('NT19rail',23,length,1.5,holes,(x*232.55,-d/2+30,(h-length)/2),'MAT_ZINC',body,(90,0,0))
 hinge=empty('DOOR_LEFT',(-w/2+8,-d/2-2,6),body);dw=w-16;dh=h-12
 if p['style']=='glass':box('NT_ESG4mm',(dw,4,dh),(dw/2,0,dh/2),'MAT_GLASS',.1,hinge)
 else:
  faceframe('MiniRack_door',dw,dh,12,(dw/2,0,0),25,parent=hinge);perf('MiniRack_perf',dw-50,dh-50,.75,'round',(dw/2,0,dh/2),parent=hinge)
 cyl('Cam_lock',10,8,(dw-20,-6,dh/2),'MAT_ZINC',(90,0,0),parent=hinge)
 hinge['movement_type']='rotate';hinge['movement_axis_gltf']='y';hinge['movement_to_deg']=-110
 if rear:
  for x in [-1,1]:box('NT_wall_section_side',(1.25,rear,h),(x*(w/2-.625),d/2-rear/2,h/2),'ZONE_FRAME')
  for z in [.625,h-.625]:box('NT_wall_section_top_bottom',(w-2.5,rear,1.25),(0,d/2-rear/2,z),'ZONE_FRAME')
  pivot=Vector((-w/2,d/2-rear,0))*MM
  for child in body.children:child.location-=pivot
  body.location=pivot;body['movement_type']='rotate';body['movement_axis_gltf']='y';body['movement_to_deg']=90;body['pivot_verification']='D'

def build_accessory(k,p):
 w,h,d=p.get('w',300),p.get('h',100),p.get('d',100)
 if k in ['c_channel','strut','slide_rail']:
  L=p['length']-90 if k in ['c_channel','strut'] else p['length'];width=75 if k=='strut' else 36 if k=='c_channel' else 28
  t=1.5;holes=[(0,z,9.5) for z in range(25,int(L)-10,25)]
  plate_rect_holes('Profile_punched_web',width,L,t,holes,rot=(0,0,0))
  for x in [-1,1]:box('Profile_flange',(t,L,18),(x*(width/2-.75),L/2,9),'MAT_ZINC')
 elif k=='baffle':
  for x in [-1,1]:box('Air_baffle_vertical',((w-482.6)/2,1.5,h-90),(x*(482.6/2+(w-482.6)/4),0,h/2),'ZONE_ACCESSORY')
  for z in [20,h-20]:box('Air_baffle_horizontal',(w-90,400,1.5),(0,200,z),'ZONE_ACCESSORY')
 elif k in ['cable_tray','cable_manager']:
  hh=h-90 if k=='cable_tray' else h;dd=60 if k=='cable_tray' else d
  plate_rect_holes('Cable_tray_back',w,hh,1.5,[(0,z,12) for z in range(25,int(hh)-10,25)],rot=(90,0,0),material='ZONE_ACCESSORY')
  for x in [-1,1]:
   box('Cable_channel_side',(1.25,dd,hh),(x*(w/2-.625),-dd/2,hh/2),'ZONE_ACCESSORY')
   for z in range(20,int(hh)-15,44):
    box('Cable_finger',(7,78,5),(x*(w/2+4),-39,z),'MAT_PLASTIC');box('Cable_finger_return',(7,6,20),(x*(w/2+4),-75,z+8),'MAT_PLASTIC')
  if k=='cable_manager':
   for z in [hh/4,3*hh/4]:box('Split_channel_cover',(w,1.25,hh/2-3),(0,-dd,z),'ZONE_ACCESSORY')
 elif k=='earth_bus':
  L=p['length'];box('Copper10x5',(10,5,L),(0,0,L/2),'MAT_COPPER')
  for z in [20,L-20]+([L/2] if L>1000 else []):box('Bus_standoff',(25,18,24),(0,9,z),'MAT_PLASTIC');cyl('Bus_screw',3,15,(0,-6,z),'MAT_ZINC',(90,0,0),segments=12)
  for n in range(5):box('Conductor_clamp',(22,17,16),(0,-7,L*(n+1)/6),'MAT_ZINC');cyl('Clamp_screw',3,10,(0,-18,L*(n+1)/6),'MAT_ZINC',(90,0,0),segments=12)
 elif k=='blank':
  hh=p['he']*44.45-.8
  if p['brush']:
   faceframe('Brush_panel_frame',482.6,hh,1.5,(0,0,0),8,material='ZONE_ACCESSORY')
   for i in range(225):box('Brush_fiber',(1.1,3,hh-16),(-224+i*2,0,hh/2),'MAT_PLASTIC',.05)
  else:box('Blank_sheet',(482.6,1.25,hh),(0,0,hh/2),'ZONE_ACCESSORY',.2)
  for x in [-232.55,232.55]:cyl('SnapIn_quarter_turn',5.5,5,(x,-3,hh/2),'MAT_PLASTIC',(90,0,0),segments=24)
 elif k=='shelf':
  t=p['t'];tray=empty('SLIDE_TRAY')
  if w==445:box('Shelf_bottom',(w,d,t),(0,d/2,t/2),'ZONE_ACCESSORY',.2,tray)
  else:
   floor=empty('Perforated_tableau',(0,d/2,t/2),tray);floor.rotation_euler.x=-math.pi/2
   perf('Shelf_perforations',w,d,t,'round',(0,0,0),'ZONE_ACCESSORY',floor)
  for x in [-1,1]:box('Shelf_side',(t,d,15),(x*(w/2-t/2),d/2,7.5),'ZONE_ACCESSORY',.2,tray)
  for x in [-1,1]:box('Rack_front_ear',((482.6-w)/2+15,1.5,h),(x*(w/2+(482.6-w)/4-7.5),0,h/2),'ZONE_ACCESSORY')
  if p['slide']:
   for x in [-1,1]:box('Telescopic_fixed_rail',(12,d,15),(x*(w/2+7),d/2,10),'MAT_ZINC');box('Telescopic_moving_rail',(8,d-12,10),(x*(w/2+7),d/2,10),'MAT_ZINC',parent=tray)
   tray['movement_type']='translate';tray['movement_axis_gltf']='z';tray['movement_to_mm']=d;tray['provisional']=True
 elif k=='drawer':
  he=p['he'];hh=he*44.45;dd=p['d'];iw=p['iw'];idepth=p['id'];ih=p['ih'];t=1.25 if he==1 else 1.5
  box('Drawer_case_top',(iw+5,dd,t),(0,dd/2,hh-t/2),'ZONE_ACCESSORY');box('Drawer_case_back',(iw+5,t,hh),(0,dd,hh/2),'ZONE_ACCESSORY')
  tray=empty('DRAWER_1')
  box('Drawer_front',(482.6,t,hh-.8),(0,0,hh/2),'ZONE_ACCESSORY',.5,tray);box('Drawer_bottom',(iw,idepth,t),(0,idepth/2,2),'ZONE_ACCESSORY',.2,tray)
  for x in [-1,1]:box('Drawer_side',(t,idepth,ih),(x*(iw/2+t/2),idepth/2,ih/2+2),'ZONE_ACCESSORY',.2,tray)
  box('Drawer_back',(iw,t,ih),(0,idepth,ih/2+2),'ZONE_ACCESSORY',.2,tray)
  handle_simple(0,-8,hh/2,tray,h=22,w=85);tray['movement_type']='translate';tray['movement_axis_gltf']='z';tray['movement_to_mm']=idepth*(.75 if he==1 else 1);tray['provisional']=True
 elif k=='filter_fan':
  box('Filter_housing',(w,d,w),(0,d/2,w/2),'MAT_WHITE',3);faceframe('Filter_front',w,w,8,(0,-3,0),10,material='MAT_WHITE')
  for z in range(17,int(w)-10,10):box('Filter_louver',(w-20,8,3),(0,-9,z),'MAT_WHITE',.5,rot=(25,0,0))
  fan('Filter_axial_fan',w*.32,d*.6,(0,d*.65,w/2))
 elif k=='handle':
  handle_simple(0,-d/2,h/2,h=h,w=w)
  if p['variant']!='1150':box('RFID_field',(w*.7,2,h*.2),(0,-d/2-5,h*.8),'MAT_PLASTIC');cyl('RFID_LED',1.5,1,(0,-d/2-7,h*.81),'MAT_BLUE',(90,0,0),segments=16)
 elif k=='electronics':
  box('Electronic_enclosure',(w,d,h),(0,d/2,h/2),'MAT_PLASTIC' if p['variant'] in ['keypad','rfid'] else 'MAT_WHITE',min(2,h/4))
  if p['variant']=='keypad':
   for x in range(3):
    for z in range(4):box('Keypad_button',(13,2,14),((x-1)*17,-1,20+z*21),'MAT_WHITE',1)
  elif p['variant'] not in ['doorcontact','rfid']:
   for x in range(4):box('RJ45_port',(13,2,11),(-w/2+15+x*25,-1,h/2),'MAT_PLASTIC',.5)
 elif k in ['led_rack','aisle_led']:
  box('LED_body',(w,d,h),(0,0,h/2),'MAT_WHITE',1);box('LED_diffuser',(w-12,d-8,2),(0,0,1),'MAT_WHITE',1)
 elif k=='pocket':
  box('Document_pocket_back',(w,2,h),(0,d,h/2),'MAT_WHITE');box('Document_pocket_bottom',(w,d,2),(0,d/2,1),'MAT_WHITE');box('Document_pocket_front',(w,2,h*.5),(0,0,h*.25),'MAT_WHITE')
  for x in [-1,1]:box('Pocket_side',(2,d,h),(x*(w/2-1),d/2,h/2),'MAT_WHITE')
 elif k=='cable_panel':
  hh=p['he']*44.45;box('19_panel',(482.6,1.25,hh),(0,0,hh/2),'ZONE_ACCESSORY')
  for i in range(20):box('L_finger',(5,78,6),(-220+i*23,-39,hh/2),'MAT_PLASTIC');box('Finger_tip',(5,5,hh*.6),(-220+i*23,-75,hh*.7),'MAT_PLASTIC')
 elif k=='roof_fans':
  box('Two_fan_chassis',(w,d,.75),(0,0,h-.375),'MAT_ZINC')
  for x in [-w/4,w/4]:f=fan('Roof_fan',55,h*.8,(x,0,h/2));f.rotation_euler=(math.pi/2,0,0)
 elif k=='caster':
  cyl('Swivel_race',20,12,(0,0,h-6),'MAT_ZINC');box('Caster_yoke',(45,36,28),(0,0,h-27),'MAT_ZINC')
  for x in [-18,18]:cyl('Double_wheel',29,14,(x,4,29),'MAT_RUBBER',(0,90,0),segments=48);cyl('Wheel_hub',11,15,(x,4,29),'MAT_ZINC',(0,90,0),segments=32)
  box('Brake_pedal',(30,30,3),(0,-23,55),'MAT_ZINC',1)
 elif k=='sensor':cyl('Sensor_probe',p['diameter']/2,p['length'],(0,0,p['length']/2),'MAT_ZINC');tube('Sensor_cable',[(0,0,p['length']),(0,0,p['length']+30),(20,0,p['length']+45)],1.7,'MAT_PLASTIC')
 elif k=='leak_sensor':box('Leak_sensor_body',(w,d,h),(0,0,h/2),'MAT_WHITE');cyl('Electrode',1.5,4,(-w/4,0,1),'MAT_ZINC');cyl('Electrode',1.5,4,(w/4,0,1),'MAT_ZINC')
 elif k=='rack_controller':
  box('1HE_enclosure',(w,d,40),(0,d/2,20),'MAT_ZINC');box('19_front',(482.6,2,44.45),(0,0,22.225),'ZONE_ACCESSORY');box('LCD',(52,3,18),(0,-2,22),'MAT_DISPLAY')
  for i in range(p['fans']):
   f=fan('1HE_fan',49,25,((i%3-1)*125,90+(i//3)*150,22));f.rotation_euler=(math.pi/2,0,0)
 elif k in ['aisle_roof','aisle_door','aisle_riser','aisle_end']:build_aisle(k,p)
 else:raise ValueError('Unimplemented kind '+k)

def build_aisle(k,p):
 if k=='aisle_roof':
  a,L=p['aisle'],p['length'];box('PC_6mm',(a-4,L-4,6),(0,L/2,3),'MAT_PC',.2)
  box('Al_T_vertical',(2,L,50),(-a/2,L/2,0),'MAT_ALUMINIUM');box('Al_T_flange',(50,L,2),(-a/2,L/2,24),'MAT_ALUMINIUM')
 elif k in ['aisle_riser','aisle_end']:
  w,h,d=p['w'],p['h'],p['d'];box('Sandwich_foam',(w,d-2,h),(0,0,h/2),'MAT_WHITE')
  for y in [-1,1]:box('Sandwich_steel1mm',(w,1,h),(0,y*(d/2-.5),h/2),'ZONE_ACCESSORY',.1)
 else:
  a,h=p['aisle'],p['h'];style=p['style'];count=1 if style=='slide_single' else 2;dw=(a-150)/count;dh=2000;depth=32 if style.startswith('slide') else 40
  for i in range(count):
   pivot=(-a/2+75 if i==0 else a/2-75);joint=empty('SLIDE_LEFT' if i==0 and style.startswith('slide') else 'SLIDE_RIGHT' if style.startswith('slide') else 'DOOR_LEFT' if i==0 else 'DOOR_RIGHT',(pivot,0,0));cx=dw/2 if i==0 else -dw/2
   faceframe('Aisle_door_frame',dw,dh,depth,(cx,0,0),55,parent=joint);box('Aisle_window',(dw-110,3 if style.startswith('slide') else 4,dh-110),(cx,0,dh/2),'MAT_GLASS' if style.startswith('slide') else 'MAT_PC',.2,joint)
   for y in [-1,1]:box('Recessed_pull',(24,5,100),(cx+(dw/2-35)*(1 if i==0 else -1),y*(depth/2+2),1000),'MAT_PLASTIC',5,joint)
   joint['movement_type']='translate' if style.startswith('slide') else 'rotate';joint['movement_axis_gltf']='x' if style.startswith('slide') else 'y';joint['movement_to_mm' if style.startswith('slide') else 'movement_to_deg']=(-dw if i==0 else dw) if style.startswith('slide') else (-120 if i==0 else 120)
  if style.startswith('slide'):box('Track_carrier',(a*2-150,55,80),(0,0,dh+40),'ZONE_FRAME')
  else:faceframe('Al_40_support_frame',a,h,40,(0,20,0),40,'MAT_ALUMINIUM')

def build_cooling(k,p):
 w,h,d=p.get('w',300),p.get('h',2000),p.get('d',1200);gen=p.get('generation','enterprise2026')
 if k=='sidecooler_core':
  fw=w if gen=='cw2022' else w-3;fd=d-3;section=24
  for x in [-1,1]:
   for y in [-1,1]:
    xc=x*(fw-section)/2;yc=y*(fd-section)/2
    holes=[(0,z,7) for z in range(25,int(h)-15,25)]
    plate_rect_holes('Cooler_upright',section,h,1.5,holes,(xc,yc,0),'ZONE_FRAME',rot=(90,0,0));box('Cooler_upright_flange',(1.5,section,h),(xc+x*11.25,yc,h/2),'ZONE_FRAME')
  for zz in [12,h-12]:
   for xx in [-1,1]:box('Cooler_depth_rail',(24,fd-48,1.5),(xx*(fw-24)/2,0,zz),'ZONE_FRAME')
   for yy in [-1,1]:box('Cooler_width_rail',(fw,24,1.5),(0,yy*(fd-24)/2,zz),'ZONE_FRAME')
  cw=298 if gen=='cw2022' else fw
  box('Cooler_roof',(cw,fd,1.5),(0,0,h+1),'ZONE_FRAME',.2);box('Condensate_pan',(fw-10,fd-10,1.5),(0,0,2),'MAT_ZINC')
  for x in [-1,1]:box('Pan_upstand',(1.5,fd-10,35),(x*(fw/2-5),0,18),'MAT_ZINC',.2)
  box('Electronics_chassis',(fw-46,170,155),(0,-fd/2+105,h-112),'MAT_ZINC')
  box('Touch_display_frame',(110,7,75),(0,-fd/2+15,h-115),'MAT_PLASTIC',3);box('Touch_display',(90,1,54),(0,-fd/2+10,h-115),'MAT_DISPLAY',1)
  for i in range(10):box('Electronics_vent',(3,1,25),(-65+i*14,-fd/2+18,h-50),'MAT_PLASTIC',.2)
  for side in [-1,1]:anchor('RACK_'+('LEFT' if side<0 else 'RIGHT'),(side*150,0,0))
  anchor('FAN_BANK',(0,-fd/2+130,150));anchor('HEAT_EXCHANGERS',(0,0,0));anchor('FRONT',(0,-fd/2,0));anchor('REAR',(0,fd/2,0))
  if gen=='cw2022':
   anchor('PIPE_BOTTOM',(0,-fd/2+656.1,0),{'file':'manual-sidecooler_cw-20220909.pdf','pdf_page':20},False)
   anchor('CONDENSATE',(0,-fd/2+237.5,0),{'file':'manual-sidecooler_cw-20220909.pdf','pdf_page':20},False)
   cyl('Condensate_stub_OD16p5',8.25,30,(0,-fd/2+237.5,0),'MAT_ZINC')
  else:anchor('PIPE_BOTTOM',(0,d*.05,0))
 elif k=='cooler_door':
  hinge=empty('DOOR_LEFT',(-w/2+5,0,4));ww=w-10;hh=h-8;faceframe('Cooler_door_frame',ww,hh,16,(ww/2,0,0),24,parent=hinge)
  if p['closed']:box('Cooler_closed_sheet',(ww-48,1.5,hh-48),(ww/2,0,hh/2),'ZONE_DOOR',parent=hinge)
  else:perf('Cooler_vented_door',ww-48,hh-48,1.5,'hex',(ww/2,0,hh/2),parent=hinge)
  handle_simple(ww-22,-13,hh/2,hinge,h=170,w=25)
  if p['closed']:
   box('External_touch_panel',(110,8,75),(ww/2,-13,hh-120),'MAT_PLASTIC',3,hinge)
   box('External_LCD',(90,1,55),(ww/2,-18,hh-120),'MAT_DISPLAY',1,hinge)
  hinge['movement_type']='rotate';hinge['movement_axis_gltf']='y';hinge['movement_to_deg']=-180
 elif k=='ec_fan':
  # Shape visible in manufacturer photos; proprietary impeller/blade count D.
  fw,fh,fd=p['w'],p['h'],p['d'];ec_plate(fw,fh)
  for x in [-1,1]:box('EC_cartridge_return',(1.5,25,fh),(x*(fw/2-.75),12.5,fh/2),'MAT_ZINC')
  cyl('EC_front_motor',33,12,(0,-8,fh/2),'MAT_ALUMINIUM',(90,0,0),segments=48)
  fan('EC_radial_impeller',fw*.30,fd*.62,(0,fd*.45,fh/2),grill=False,radial=True)
  for xx in [-fw/2+12,fw/2-12]:
   for zz in [12,fh-12]:screw((xx,-3,zz))
  tube('EC_motor_cable',[(0,-5,fh/2),(55,-8,fh/2),(80,15,fh-15)],2,'MAT_PLASTIC')
 elif k=='coil_v':
  hh=h-260;length=d-350;angle=math.atan2(122,length);slant=math.hypot(length,122)
  for side in [-1,1]:
   group=empty('COIL_LEFT' if side<0 else 'COIL_RIGHT',(side*63,115,130));group.rotation_euler[2]=side*angle
   box('Coil_lamella_core',(36,slant,hh),(0,0,hh/2),'MAT_COIL',parent=group)
   for z in range(0,int(hh),4):box('Aluminium_fin_edge',(39,slant,.22),(0,0,z),'MAT_ALUMINIUM',bevel=0,parent=group)
   for yy in [-slant/2,slant/2]:box('Coil_endplate',(45,2,hh),(0,yy,hh/2),'MAT_ZINC',parent=group)
   for zz in [3,hh-3]:box('Coil_top_bottom',(45,slant,6),(0,0,zz),'MAT_ZINC',parent=group)
   # Copper return bends along exposed header; routing photo based.
   for zz in range(35,int(hh)-20,65):
    pts=[(22+12*math.sin(a*math.pi/12),slant/2+10,zz+15*math.cos(a*math.pi/12)) for a in range(13)];tube('Copper_return_bend',pts,3.5,parent=group)
 elif k=='pipe_set':
  if p['top']:PARENT.rotation_euler.x=math.pi
  dia=42.2 if gen=='hpc2026' else 35 if gen=='dx2026' else 42.0
  for x in [-30,30]:
   tube('Supply_return_riser',[(x,0,0),(x,0,120),(x,70,145),(x,70,260)],dia/2,'MAT_COPPER')
   cyl('Union_hex',dia*.67,28,(x,0,30),'MAT_BRASS',segments=6)
   cyl('Valve_body',dia*.6,70,(x,70,190),'MAT_BRASS')
   box('Valve_actuator',(45,70,43),(x,70,240),'MAT_YELLOW',2)
   ring('Port_bore',dia/2+2,dia/2-3,3,(x,0,-1),'MAT_ZINC',segments=32)
  tube('Bypass_bridge',[(-30,70,165),(30,70,165)],13,'MAT_COPPER')
  for x,c in [(-30,'MAT_BLUE'),(30,'MAT_RED')]:ring('Flow_identification',dia/2+.8,dia/2-.5,8,(x,0,65),c)
  anchor('SUPPLY',(-30,0,0));anchor('RETURN',(30,0,0))
 elif k=='backcooler':
  side=-1 if p['side']=='left' else 1;door=empty('BACKCOOLER_DOOR',(side*w/2,0,0));cx=-side*w/2
  faceframe('BackCooler_frame',w,h,d,(cx,d/2,0),45,parent=door)
  for z in [h/4,3*h/4]:
   box('BackCooler_coil',(w-90,d-35,h/2-55),(cx,d/2,z),'MAT_COIL',parent=door)
   box('G3_filter_mat',(w-96,8,h/2-64),(cx,6,z),'MAT_FILTER',.2,door)
   # Fine physical grille wires, not an opaque front plate.
   for xx in range(int(-w/2+54),int(w/2-54),12):box('Filter_retainer_wire',(1,2,h/2-65),(cx+xx,1,z),'MAT_ZINC',.1,door)
  box('Silver_crossbar',(w-90,6,18),(cx,3,h/2),'MAT_ALUMINIUM',.2,door)
  for zz in ([h-80,h-230] if p['top'] else [80,230]):cyl('Water_swivel',25.25,45,(-side*25.25,d/2,zz),'MAT_ZINC',parent=door)
  door['movement_type']='rotate';door['movement_axis_gltf']='y';door['movement_to_deg']=-side*180
  anchor('RACK_REAR',(0,0,0))
 elif k=='ivu':
  faceframe('IVU_chassis',w,h,d,(0,d/2,0),25,'ZONE_FRAME')
  for i in range(4):fan('IVU_EC_axial',min(155,w/2-35),d*.8,(0,d/2,h*(i+.5)/4))
  box('IVU_control',(100,16,65),(0,18,h/2),'MAT_ZINC');cyl('Main_switch_yellow',15,8,(-22,7,h/2),'MAT_YELLOW',(90,0,0));box('Main_switch_red',(6,12,26),(-22,6,h/2),'MAT_RED');box('IVU_display',(40,2,23),(23,2,h/2),'MAT_DISPLAY')
 elif k=='slotin':
  sign=-1 if p['side']=='left' else 1
  for yy in [-d/2+45,d/2-45]:box('SlotIn_end_column',(w,90,h),(0,yy,h/2),'ZONE_FRAME')
  box('SlotIn_heat_exchanger',(70,d-180,h-180),(0,0,h/2),'MAT_COIL')
  for xx in [-1,1]:box('SlotIn_zinc_sheet',(1,d-180,h-160),(xx*(w/2-8),0,h/2),'MAT_ZINC')
  for i in range(4):
   f=fan('SlotIn_fan',42,35,(0,d/2-30,h*(i+.5)/4));f.rotation_euler.z=math.pi
  box('SlotIn_electronics',(90,55,160),(0,-d/2+30,h-150),'MAT_ZINC');box('SlotIn_display',(45,2,35),(0,-d/2+1,h-150),'MAT_DISPLAY')
  for x,c in [(-25,'MAT_BLUE'),(25,'MAT_RED')]:
   portz=h if p['top'] else 0;innerz=h-120 if p['top'] else 120
   tube('SlotIn_water',[(x,-d/2+20,portz),(x,-d/2+20,innerz),(x,0,innerz)],12.5,'MAT_COPPER');ring('SlotIn_port',16,10,6,(x,-d/2+20,portz),c)
  PARENT['mount_side']=p['side'];PARENT['connection_top']=p['top'];anchor('RACK_SIDE',(sign*w/2,0,0))
 elif k=='dlc':
  box('DLC_base',(437,d,2),(0,d/2,1),'MAT_ZINC');box('DLC_cover',(437,d,2),(0,d/2,h-1),'MAT_ZINC')
  for x in [-1,1]:box('DLC_side',(2,d,h),(x*217.5,d/2,h/2),'MAT_ZINC')
  box('DLC_front',(482.6,2,h),(0,0,h/2),'ZONE_FRAME');box('DLC_display',(95,4,65),(0,-4,h/2),'MAT_DISPLAY',2)
  for i in range(2):
   cyl('Pump',65,120,((-1 if i==0 else 1)*105,d*.35,h/2),'MAT_ZINC',(90,0,0))
   for yy in [d*.55,d*.85]:tube('DLC_internal_pipe',[((-1 if i==0 else 1)*105,yy,h*.5),((-1 if i==0 else 1)*105,yy,h+30)],16,'MAT_COPPER')
 elif k=='manifold':
  box('Stainless_manifold_50x50',(50,50,h),(0,0,h/2),'MAT_ZINC',1)
  pitch=(h-150)/(p['ports']-1)
  for i in range(p['ports']):
   z=75+i*pitch;cyl('UNF_port_boss',8,12,(0,-31,z),'MAT_ZINC',(90,0,0),segments=24);ring('UQD_coupler',10,4.5,22,(0,-48,z),'MAT_ZINC',(90,0,0),segments=24)
  for z in [0,h]:ring('TriClamp_50p5',25.25,21.1,5,(0,0,z),'MAT_ZINC');cyl('Triclamp_neck',21.1,35,(0,0,z),'MAT_ZINC')
 elif k in ['outdoor','chiller']:
  for x in [-1,1]:box('Outdoor_side_sheet',(2,d,h-65),(x*(w/2-1),0,(h+65)/2),'MAT_WHITE',.3)
  box('Outdoor_back_sheet',(w-4,2,h-65),(0,d/2-1,(h+65)/2),'MAT_WHITE',.3)
  box('Outdoor_bottom_sheet',(w-4,d-4,2),(0,0,66),'MAT_ZINC',.3)
  for x in [-1,1]:box('Outdoor_foot',(50,d,65),(x*(w/2-85),0,32.5),'MAT_ZINC')
  if k=='outdoor':
   box('Outdoor_top_sheet',(w,d,2),(0,0,h-1),'MAT_WHITE',.3)
   for i in range(p['fans']):
    radius=min(w*.31,(h-90)/p['fans']*.42);band=(h-65)/p['fans'];z=65+band*(i+.5)
    circle_panel('Outdoor_front_fan_aperture',w,band,2,radius+4,cx=-w*.13,pos=(0,-d/2+1,65+i*band),rot=(90,0,0))
    fan('Outdoor_axial_fan',radius,55,(-w*.13,-d/2+35,z))
   for z in range(100,int(h)-40,25):box('Condenser_louver',(w*.2,12,7),(w*.36,-d/2+6,z),'MAT_ZINC',1)
  else:
   box('Chiller_front_sheet',(w-4,2,h-65),(0,-d/2+1,(h+65)/2),'MAT_WHITE',.3)
   for i,yy in enumerate([-d*.25,d*.25]):
    circle_panel('Chiller_roof_aperture',w,d/2,2,w*.34+4,pos=(0,-d/2+i*d/2,h-1))
    f=fan('Chiller_roof_fan',w*.34,60,(0,yy,h-35));f.rotation_euler=(-math.pi/2,0,0)
   for z in range(100,int(h)-200,22):box('Chiller_intake',(w*.85,5,8),(0,-d/2+2.5,z),'MAT_ZINC',.5)
  box('Outdoor_control',(70,6,100),(w*.36,-d/2+3,h*.6),'MAT_PLASTIC',2)

def export_collection(col,path):
 scene=bpy.context.scene;scene.collection.children.link(col)
 bpy.ops.object.select_all(action='DESELECT')
 for o in col.all_objects:o.select_set(True)
 bpy.context.view_layer.objects.active=next(iter(col.objects))
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_extras=True,export_yup=True,export_apply=False,export_animations=False,export_tangents=False,export_texcoords=False,export_normals=True,export_materials='EXPORT',export_cameras=False,export_lights=False)
 scene.collection.children.unlink(col)

def clone_module(mid,parent,pos=(0,0,0),rot=(0,0,0),ral='9005'):
 col=LIB[mid];mapping={};originalroot=[o for o in col.objects if o.parent is None][0]
 for o in col.objects:
  cp=o.copy();cp.name=parent.name+'__'+o.name;mapping[o]=cp;bpy.context.scene.collection.objects.link(cp)
 for o,cp in mapping.items():
  cp.parent=mapping.get(o.parent,parent)
  if o==originalroot:
   cp.location=Vector(pos)*MM;cp.rotation_euler=(Euler([math.radians(x) for x in rot],'XYZ').to_quaternion() @ o.rotation_euler.to_quaternion()).to_euler()
  if cp.type=='MESH' and ral=='7035':
   for i,slot in enumerate(cp.material_slots):
    if slot.material and slot.material.name.startswith('ZONE_'):
     grayname=slot.material.name+'_RAL7035';graymat=mat(grayname,'cdcfcc',0,.42);slot.link='OBJECT';slot.material=graymat
 return mapping[originalroot]
def scene_root(label):
 o=bpy.data.objects.new(label,None);bpy.context.scene.collection.objects.link(o);o['units']='m';o['release']='Reconstructed visualization; see data/conflicts.json';return o
def assemble_rack(v,label,pos=(0,0,0)):
 root=scene_root(label);root.location=Vector(pos)*MM;root['article']=v['article'];root['source_reference']=json.dumps(v['source']);root['conflicts']=json.dumps(v['issues'])
 for part in v['parts']:clone_module(part['module'],root,part['position_mm_blender'],part['rotation_deg_blender'],v['ral'])
 return root
def find(kind,**params):
 return next(m['id'] for m in DATA if m['kind']==kind and all(m['parameters'].get(k)==v for k,v in params.items()))
def assemble_sidecooler(h=2200,d=1200,gen='enterprise2026',form='C',fans=6,pos=(0,0,0),connection='bottom',ral='9005'):
 root=scene_root('SIDECOOLER_'+gen+'_'+form);root.location=Vector(pos)*MM
 core=clone_module(find('sidecooler_core',h=h,d=d,generation=gen),root,(0,0,16),ral=ral)
 clone_module(find('coil_v',h=h,d=d,generation=gen),root,(0,0,16))
 slots=5 if h==2000 or gen=='hpc2026' else 6;fanheight=350 if gen=='hpc2026' else 300
 for i in range(slots):
  z=150+i*(h-350-fanheight)/(slots-1)
  if i<fans:clone_module(find('ec_fan',generation=gen),root,(0,-d/2+140,z))
  else:
   # Explicit blanking plates prevent an invented airflow opening.
   global CURRENT,COL,PARENT
   CURRENT=REG[find('ec_fan',generation=gen)];COL=bpy.context.scene.collection;PARENT=root
   box('Fan_slot_blanking',(260,1.5,300),(0,-d/2+140,z+150),'MAT_ZINC')
 for face in ['front','rear']:
  closed=(form=='C' or form=='H' and face=='rear' or form=='Y' and face=='front')
  clone_module(find('cooler_door',h=h,generation='cw2022' if gen=='cw2022' else 'enterprise2026',closed=int(closed)),root,(0,(-1 if face=='front' else 1)*(d-3)/2,16),(0,0,0 if face=='front' else 180),ral=ral)
 clone_module(find('pipe_set',generation=gen,top=int(connection=='top')),root,(0,d*.05,16+(h if connection=='top' else 0)))
 for x in [-117.25,117.25]:
  for y in [-(d-65.5)/2,(d-65.5)/2]:clone_module('foot_m12',root,(x,y,0))
 return root
def scene_new(name):
 sc=bpy.data.scenes.new(name);bpy.context.window.scene=sc;sc.unit_settings.system='METRIC';sc.unit_settings.length_unit='MILLIMETERS';sc.render.engine='CYCLES';sc.cycles.samples=40
 sc.world=bpy.data.worlds.new(name+'_World');sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.16,.19,.23,1);sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.45
 sc.render.resolution_x=1800;sc.render.resolution_y=1400;sc.render.resolution_percentage=100
 sc.view_settings.view_transform='AgX';return sc
def studio(sc,center=(0,0,1),distance=7):
 target=Vector(center)
 for label,loc,power,size in [('Key',(-3,-4,6),1900,4),('Fill',(4,-1,3.8),1400,3),('Rim',(1,4,5),2300,3)]:
  light=bpy.data.lights.new(label,'AREA');light.energy=power;light.shape='DISK';light.size=size;o=bpy.data.objects.new(label,light);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(target-o.location).to_track_quat('-Z','Y').to_euler()
 camera=bpy.data.cameras.new('InspectionCamera');o=bpy.data.objects.new('InspectionCamera',camera);sc.collection.objects.link(o);o.location=target+Vector((distance*.63,-distance*.9,distance*.48));o.rotation_euler=(target-o.location).to_track_quat('-Z','Y').to_euler();camera.type='ORTHO';camera.ortho_scale=distance*.70;sc.camera=o
 # Studio floor excluded from GLB exports by using explicit root selection.
 me=bpy.data.meshes.new('StudioFloor');me.from_pydata([(-30,-30,-.002),(30,-30,-.002),(30,30,-.002),(-30,30,-.002)],[],[(0,1,2,3)]);me.materials.append(mat('MAT_STUDIO','808b96',0,.65));floor=bpy.data.objects.new('STUDIO_FLOOR',me);sc.collection.objects.link(floor)
 for screen in bpy.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':
    area.spaces.active.region_3d.view_perspective='CAMERA';area.spaces.active.clip_end=1000
def export_assembly(root,filename):
 bpy.ops.object.select_all(action='DESELECT');root.select_set(True)
 for o in root.children_recursive:o.select_set(True)
 bpy.context.view_layer.objects.active=root
 bpy.ops.export_scene.gltf(filepath=str(ROOT/'exports/assemblies'/filename),export_format='GLB',use_selection=True,export_extras=True,export_yup=True,export_apply=False,export_animations=False,export_tangents=False,export_texcoords=False,export_cameras=False,export_lights=False)

if __name__=='__main__':
 start=time.time();bpy.ops.wm.read_factory_settings(use_empty=True);materials();LIB={};stats=[]
 args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [];limit=int(args[args.index('--limit')+1]) if '--limit' in args else None
 for n,m in enumerate(DATA[:limit],1):
  col=build(m);LIB[m['id']]=col;path=ROOT/m['glb'];export_collection(col,path)
  stats.append({'id':m['id'],'objects':len(col.objects),'unique_meshes':len({o.data for o in col.objects if o.type=='MESH'}),'file_bytes':path.stat().st_size})
  print(f'MODULE {n}/{len(DATA)} {m["id"]} {path.stat().st_size/1e6:.2f}MB',flush=True)
  if n%40==0:(ROOT/'qa/build-progress.json').write_text(json.dumps({'completed':n,'total':len(DATA),'seconds':time.time()-start}))
 (ROOT/'qa/module-build.json').write_text(json.dumps(stats,indent=2))
 if limit:sys.exit(0)
 racks=json.loads((ROOT/'data/rack_configurations.json').read_text());nt=json.loads((ROOT/'data/nt_configurations.json').read_text())
 # One native library, several deliberately separate inspection scenes.
 sc=scene_new('01 - IS1 Serverrack 800x2200x1200');v=next(x for x in racks if x['article']=='B50822123325');root=assemble_rack(v,'IS1_SERVER_800_2200_1200');studio(sc,(0,0,1.1),4.7);export_assembly(root,'IS1_Server_800_2200_1200.glb')
 sc=scene_new('02 - SideCooler Enterprise');cool=assemble_sidecooler();studio(sc,(0,0,1.1),4.3);export_assembly(cool,'SideCooler_Enterprise_2200_1200.glb')
 # Open doors and remove one side for inspection, using actual parent pivots.
 bpy.context.view_layer.update()
 for o in sc.objects:
  if 'DOOR_LEFT' in o.name and o.type=='EMPTY':o.rotation_euler.z=math.radians(-100 if o.matrix_world.translation.y<0 else 100)
 sc=scene_new('03 - Rack and SideCooler')
 system_v=dict(next(x for x in racks if x['article']=='B50822123305'));system_v['parts']=[dict(x) for x in system_v['parts']]
 for part in system_v['parts']:
  if part['role']=='front_door':part['module']=find('door',family='is1',w=800,h=2200,style='glass')
  if part['role']=='rear_door':part['module']=find('door',family='is1',w=800,h=2200,style='solid')
 left=assemble_rack(system_v,'RACK_LEFT',(-550,0,0));assemble_sidecooler(pos=(0,0,0));right=assemble_rack(system_v,'RACK_RIGHT',(550,0,0))
 for root,side in [(left,-1),(right,1)]:
  root['article_basis']=root['article'];del root['article'];root['configuration_note']='Custom closed-loop visualization:glass front,solid rear,no inner side panels;not a catalog complete-rack SKU.'
  clone_module(find('side',family='is1',h=2200,d=1200),root,(side*398.5,0,16),(0,0,0 if side==1 else 180))
 studio(sc,(0,0,1.15),6.3)
 sc=scene_new('04 - BackCooler and IVU');r=scene_root('BACKCOOLER_AND_IVU');clone_module(find('backcooler',w=800,h=2200,side='left',top=0),r);clone_module(find('ivu',w=603,h=1902),r,(0,300,149));studio(sc,(0,.1,1.1),4.5)
 sc=scene_new('05 - Slot-InCooler');r=scene_root('SLOT_IN');clone_module(find('slotin',d=1134,side='left',top=0),r);studio(sc,(0,0,.86),3.8)
 sc=scene_new('06 - NT Box Family');r=scene_root('NT_FAMILY')
 for i,variant in enumerate(['nt_box','nt_flatpack','nt_threepart','nt_mini','nt_slimline']):
  m=next(m for m in DATA if m['kind']=='nt' and m['parameters']['variant']==variant and (m['parameters']['he']==12 if variant in ['nt_box','nt_flatpack','nt_threepart'] else True));clone_module(m['id'],r,((i-2)*850,0,0),ral='7035')
 studio(sc,(0,0,.4),8)
 sc=scene_new('07 - Aisle enclosure');r=scene_root('COLD_AISLE')
 for y in [0,800]:clone_module(find('aisle_roof',aisle=1200,length=800),r,(0,y,2200))
 clone_module(find('aisle_door',aisle=1200,h=2200,style='slide_double'),r,(0,0,0));studio(sc,(0,.7,1.1),6)
 sc=scene_new('08 - InRack DLC and Manifolds');r=scene_root('DLC_SYSTEM');clone_module(find('dlc',extreme=1),r,(0,0,0))
 for x in [-340,340]:clone_module(find('manifold',h=1906,coupling='uqd04'),r,(x,700,300))
 studio(sc,(0,.5,1.1),4.7);export_assembly(r,'DLC_Extreme_and_Manifolds.glb')
 sc=scene_new('09 - Accessories');r=scene_root('ACCESSORY_INSPECTION')
 selections=[('rail',{'he':43,'family':'is1'}),('cable_manager',{'h':41*44.45}),('earth_bus',{'length':1880}),('drawer',{'he':2}),('shelf',{'w':445,'h':44.45}),('filter_fan',{'w':250}),('handle',{'variant':'wired'}),('roof_fans',{}),('caster',{})]
 for i,(kind,params) in enumerate(selections):clone_module(find(kind,**params),r,((i%5-2)*650,(i//5)*900,0))
 studio(sc,(0,.3,.9),7)
 sc=scene_new('10 - Cooling outdoor equipment');r=scene_root('OUTDOOR_COOLING');clone_module(find('chiller',kw=26.9),r,(-1300,0,0));clone_module(find('outdoor',kw=26),r,(1100,0,0));studio(sc,(0,0,1.1),8)
 sc=scene_new('11 - Colocation Rack');vv=next(x for x in racks if x['article']=='B53822123325');r=assemble_rack(vv,'IS1_COLOCATION3');studio(sc,(0,0,1.1),4.7);export_assembly(r,'IS1_Colocation3_800_2200_1200.glb')
 sc=scene_new('12 - PX Rack');vv=next(x for x in racks if x['article']=='B75820081222');r=assemble_rack(vv,'PX_NETWORK');studio(sc,(0,0,1),4.5);export_assembly(r,'PX_Network_800_2000_800.glb')
 sc=scene_new('13 - CW2022 construction reference');assemble_sidecooler(gen='cw2022',h=2000,d=1200,fans=5);studio(sc,(0,0,1),4.3)
 # Default opening view is a useful assembly; individual collections are assets.
 bpy.context.window.scene=bpy.data.scenes['03 - Rack and SideCooler']
 for scene in bpy.data.scenes:
  if scene.name=='Scene':continue
  scene['readme']='READ README_DE.md and data/conflicts.json; object properties contain source and A/B/C/D. Modules are Asset Browser collections. No manufacturer production CAD.'
 bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender/SCHAEFER_Rack_Cooling_Library.blend'),compress=True)
 if '--no-render' not in args:
  for scenename,filename in [('03 - Rack and SideCooler','01_Rack_SideCooler'),('02 - SideCooler Enterprise','02_SideCooler_Open'),('04 - BackCooler and IVU','03_BackCooler_IVU'),('08 - InRack DLC and Manifolds','04_DLC_Manifold'),('09 - Accessories','05_Accessories')]:
   sc=bpy.data.scenes[scenename];bpy.context.window.scene=sc;sc.render.filepath=str(ROOT/'renders'/(filename+'.png'));bpy.ops.render.render(write_still=True)
 (ROOT/'qa/build-complete.json').write_text(json.dumps({'modules':len(LIB),'scenes':len(bpy.data.scenes)-1,'seconds':time.time()-start,'blender':bpy.app.version_string,'blend':str(ROOT/'blender/SCHAEFER_Rack_Cooling_Library.blend')},indent=2))
 print('BUILD COMPLETE',time.time()-start,flush=True)
