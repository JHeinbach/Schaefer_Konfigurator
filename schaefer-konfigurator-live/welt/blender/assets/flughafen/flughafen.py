"""Regionalflughafen für die SCHÄFER Produktwelt. Blender 4.5 LTS, Maße in Metern.

Headless mit --python flughafen.py starten. Für die Bildabstimmung optional
-- --entwurf (kleine Vorschauen), --ansichten NAME ... oder --nur-blend.
Die Assetdatei enthält nur die vier einsetzbaren Sammlungen.
"""
import argparse
import math
import os
import random
import sys
import uuid
from contextlib import contextmanager
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
RAD = math.radians
TAU = math.tau
MATERIALS = {}
SHAPES = {}
COL = PARENT = None


def linear(hexcode):
    rgb = [int(hexcode[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb) + (1,)


def material(key, color, rough=.45, metal=0, glass=0, glow=0):
    mat = bpy.data.materials.new("airport_" + key)
    mat.diffuse_color = linear(color)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    for prop, val in [("Base Color", linear(color)), ("Metallic", metal), ("Roughness", rough),
                      ("Transmission Weight", glass), ("Emission Strength", glow),
                      ("Emission Color", linear(color))]:
        shader.inputs[prop].default_value = val
    MATERIALS[key] = mat
    return mat


def mineral(key, color, dark, light, scale):
    mat = material(key, color, .84)
    tree = mat.node_tree
    coord = tree.nodes.new("ShaderNodeTexCoord")
    noise = tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 3.5
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = linear(dark)
    ramp.color_ramp.elements[1].color = linear(light)
    tree.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    tree.links.new(noise.outputs["Fac"], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], tree.nodes.get("Principled BSDF").inputs["Base Color"])


def palette():
    mineral("asphalt", "4C5154", "34383C", "606467", 1.6)
    mineral("beton", "B0B3AD", "93978F", "C0C0B6", 2.4)
    mineral("terrazzo", "DBD9CD", "B4B5AC", "E5E2D9", 11)
    mineral("holz", "AD825D", "9B704B", "C7A27A", 3)
    for key, color, rough, metal in [
        ("bauch", "BEC9CB", .38, .23), ("gravur", "74888D", .47, .38),
        ("hinweis", "EEE3A6", .49, .04),
        ("lack", "FAFAF7", .33, .12), ("weiss", "E9E7DF", .58, 0),
        ("kreide", "F5EFE1", .8, 0), ("fuge", "5A5F60", .86, 0),
        ("bitumen", "353B3E", .88, 0), ("zink", "BBC4C3", .36, .92),
        ("alu", "E0E4E1", .31, 1), ("blech", "A7B3B1", .44, .65),
        ("rahmen", "35464A", .39, .58), ("gummi", "252B2D", .79, 0),
        ("blau", "009FE3", .39, .16), ("petrol", "21555D", .43, .14),
        ("polster", "437780", .82, 0), ("navy", "183D51", .37, .18),
        ("gelb", "F5C24B", .67, 0), ("rot", "CB493B", .48, .10),
        ("orange", "EB793B", .55, 0), ("spind", "CED4D0", .42, .38),
        ("rack", "262B2D", .44, .42), ("display", "20343C", .22, .28),
        ("fenster", "263F4C", .17, .44), ("laub", "587146", .89, 0),
    ]:
        material(key, color, rough, metal)
    material("glas", "B9DAE1", .12, .08, .83)
    material("kanzel", "8BAEB2", .16, .12, .65)
    material("led", "A8EBEC", .36, .08, glow=.6)
    material("lampe", "FFF3CB", .32, .12, glow=1.5)


def collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


@contextmanager
def using(col, parent=None):
    global COL, PARENT
    previous = COL, PARENT
    COL, PARENT = col, parent
    try:
        yield
    finally:
        COL, PARENT = previous


def object_at(name, data, pos, rot=(0, 0, 0)):
    obj = bpy.data.objects.new(name, data)
    COL.objects.link(obj)
    obj.parent = PARENT
    obj.location = pos
    obj.rotation_euler = rot
    return obj


def mesh_data(name, verts, faces, materials, indices=None, smooth=False, bevel=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    for key in materials:
        mesh.materials.append(MATERIALS[key])
    if indices:
        for poly, idx in zip(mesh.polygons, indices):
            poly.material_index = idx
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=3, affect="EDGES")
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return mesh


def box(name, pos, dim, mat, bevel=0, rot=(0, 0, 0)):
    key = ("box", tuple(dim), mat, bevel)
    if key not in SHAPES:
        x, y, z = (a * .5 for a in dim)
        vs = [(i*x, j*y, k*z) for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
        fs = [(0,1,3,2), (4,5,7,6), (0,1,5,4), (2,3,7,6), (0,2,6,4), (1,3,7,5)]
        SHAPES[key] = mesh_data(name, vs, fs, [mat], bevel=min(bevel, min(dim)*.42))
    return object_at(name, SHAPES[key], pos, rot)


def cylinder(name, pos, r, depth, mat, n=24, top=None, rot=(0,0,0)):
    rt = r if top is None else top
    key = ("cyl", r, rt, depth, mat, n)
    if key not in SHAPES:
        vs = [(rr*math.cos(TAU*i/n), rr*math.sin(TAU*i/n), z)
              for rr,z in [(r,-depth/2), (rt,depth/2)] for i in range(n)]
        fs = [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        fs.extend([tuple(range(n)), tuple(range(n,2*n))])
        data = mesh_data(name, vs, fs, [mat])
        if n >= 16:
            for poly in data.polygons:
                poly.use_smooth = len(poly.vertices) == 4
        SHAPES[key] = data
    return object_at(name, SHAPES[key], pos, rot)


def strut(name, a, b, r, mat, n=12):
    a, b = Vector(a), Vector(b)
    return cylinder(name, (a+b)*.5, r, (b-a).length, mat, n,
                    rot=(b-a).to_track_quat("Z","Y").to_euler())


def plate(name, verts, mat):
    origin=Vector(verts[0])
    local=tuple(tuple(round(v,5) for v in Vector(p)-origin) for p in verts)
    key=("flaeche",local,mat)
    if key not in SHAPES:
        SHAPES[key]=mesh_data(name,local,[tuple(range(len(verts)))],[mat])
    return object_at(name,SHAPES[key],origin)


def ribbon(name, xy, width, z, mat):
    # Querschnitte auf der Winkelhalbierenden halten auch die Kurven geschlossen.
    pts = [Vector(p) for p in xy]
    vs = []
    for i,p in enumerate(pts):
        before = (p - pts[max(0,i-1)]).normalized()
        after = (pts[min(i+1,len(pts)-1)] - p).normalized()
        tangent = (before+after).normalized()
        side = Vector((-tangent.y, tangent.x)) * width*.5 / max(.6,tangent.dot(after if after.length else before))
        vs.extend([(*tuple(p-side),z), (*tuple(p+side),z)])
    fs = [(i,i+1,i+3,i+2) for i in range(0,len(vs)-2,2)]
    return object_at(name,mesh_data(name,vs,fs,[mat]),(0,0,0))


def line(name, a, b, width, z, mat):
    return ribbon(name,[a,b],width,z,mat)


def text_sign(name, value, pos, size, mat, rot=(0,0,0), stretch=(1,1,1)):
    key = ("text",value,size,mat)
    if key not in SHAPES:
        curve = bpy.data.curves.new(name, "FONT")
        curve.body = value
        curve.size = size
        curve.align_x = "CENTER"
        curve.align_y = "CENTER"
        curve.materials.append(MATERIALS[mat])
        SHAPES[key] = curve
    obj = object_at(name,SHAPES[key],pos,rot)
    obj.scale = stretch
    return obj


def instance(name, col, pos, angle=0):
    obj = object_at(name, None, pos, (0,0,RAD(angle)))
    obj.instance_type = "COLLECTION"
    obj.instance_collection = col
    return obj


def arc(cx, cy, radius, start, end, steps=12):
    return [(cx+radius*math.cos(RAD(start+(end-start)*i/steps)),
             cy+radius*math.sin(RAD(start+(end-start)*i/steps))) for i in range(steps+1)]


def airfield():
    box("start_landebahn",(0,0,.06),(1400,45,.12),"asphalt",.035)
    for y in (-21.5,21.5):
        box("pistenrand",(0,y,.128),(1392,.30,.012),"kreide")
    for x in range(-675,676,25):
        box("pistenfuge",(x,0,.123),(.045,45,.004),"bitumen")
    for y in (-7.5,7.5):
        box("laengsfuge",(0,y,.124),(1400,.046,.004),"bitumen")
    for x in range(-552,553,46):
        box("pistenmittellinie",(x,0,.139),(23,.74,.012),"kreide")
    for end,number in [(-1,"09"),(1,"27")]:
        for side in (-1,1):
            for i in range(6):
                box("schwelle",(end*681,side*(2.8+i*2.85),.142),(28,1.55,.015),"kreide")
            box("zielpunkt",(end*453,side*10,.14),(36,5.1,.014),"kreide")
            for distance,count in [(150,3),(315,2),(410,1)]:
                for i in range(count):
                    box("aufsetzzone",(end*(700-distance),side*(8+i*2.2),.14),
                        (20,1.35,.014),"kreide")
        text_sign("bahnnummer_"+number,number,(end*631,0,.15),17,"kreide",
                  (0,0,end*RAD(90)),(1,1.75,1))
    box("rollweg_parallel",(0,-71,.025),(1290,17,.05),"asphalt")
    line("taxi_mitte",(-630,-71),(630,-71),.35,.12,"gelb")
    for side in (-1,1):
        path = [(side*x,y) for x,y in ([(614,-71)] + arc(623,-51,20,-90,0)+[(643,0)])]
        ribbon("rollweg_kurve",path,17,.077,"asphalt")
        ribbon("rollweg_leitlinie",path[:-1]+[(643*side,-4)],.36,.153,"gelb")
    for x in (-260,260):
        path = [(x,-71),(x+9,-69),(x+16,-63),(x+52,-23),(x+58,-19),(x+69,-16)]
        ribbon("schnellabrollweg",path,16,.079,"asphalt")
        ribbon("abroll_leitlinie",path,.34,.154,"gelb")
    box("vorfeld",(0,-125,.04),(250,90,.08),"beton",.035)
    for x in range(-120,121,10):
        box("vorfeld_dehnfuge",(x,-125,.086),(.038,90,.006),"fuge")
    for y in range(-165,-80,10):
        box("vorfeld_dehnfuge",(0,y,.087),(250,.038,.006),"fuge")
    for i,x in enumerate((-78,-39,0,39,78),1):
        path = arc(x-12,-83,12,90,0) + [(x,-148)]
        ribbon("stand_einrolllinie",path,.29,.116,"gelb")
        line("stand_halt",(x-3,-148),(x+3,-148),.35,.12,"gelb")
        for dx in (-16,16):
            line("stand_freiraum",(x+dx,-119),(x+dx,-156),.18,.105,"rot")
        text_sign("standkennung","A"+str(i),(x,-155,.122),3.2,"gelb")
    # Geometrische Niederflurleuchten entlang der Bahn und des Rollwegs.
    for x in range(-690,691,30):
        for y in (-23.5,23.5):
            cylinder("randfeuer_sockel",(x,y,.14),.26,.28,"gelb",12)
            cylinder("randfeuer_optik",(x,y,.36),.17,.18,"lampe",12,.12)
    for x in range(-600,601,40):
        cylinder("rollwegfeuer",(x,-60.9,.25),.16,.48,"blau",12,.10)
    for side in (-1,1):
        for i in range(10):
            cylinder("schwellenfeuer",(side*698,-19+i*4.2,.25),.21,.24,"led",12)


# Rumpfschnitte: Station Y, Halbachsen X/Z und Höhe der Achse.
BODY = [(-15,.035,.045,2.62),(-14.8,.42,.34,2.63),(-14.2,.85,.60,2.72),
        (-13.4,1.14,.94,2.89),(-12.4,1.33,1.28,3.04),(-11.1,1.44,1.50,3.12),
        (-9.5,1.49,1.56,3.15),(5.5,1.49,1.56,3.15),(8,1.45,1.51,3.20),
        (10.2,1.27,1.30,3.36),(12.3,.93,.92,3.59),(14.35,.36,.37,3.87),(15,.055,.07,3.98)]


def skin(y, angle, side=1, offset=0):
    a,b = next((a,b) for a,b in zip(BODY,BODY[1:]) if a[0] <= y <= b[0])
    t = (y-a[0])/(b[0]-a[0])
    rx,rz,z = [a[i]+t*(b[i]-a[i]) for i in (1,2,3)]
    return (side*(rx+offset)*math.cos(RAD(angle)),y,z+(rz+offset)*math.sin(RAD(angle)))


def rings_mesh(name, rings, mats, indices=None, smooth=True, caps=True):
    n = len(rings[0])
    vs = [v for ring in rings for v in ring]
    faces = [(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i)
             for k in range(len(rings)-1) for i in range(n)]
    if caps:
        faces += [tuple(range(n)),tuple(range(len(vs)-n,len(vs)))]
    return mesh_data(name,vs,faces,mats,indices,smooth)


def foil(name, stations, side, vertical=False):
    # Nasenradius, gewölbte Oberseite, dünne Hinterkante; aufeinanderfolgende Flügelprofile.
    section = [(0,0),(.025,.58),(.12,.96),(.34,1),(.68,.54),(1,.04),
               (1,-.04),(.6,-.23),(.16,-.37),(.025,-.24)]
    rings = []
    for span,leading,chord,height,thick in stations:
        if vertical:
            rings.append([(height+h*thick,leading+u*chord,span) for u,h in section])
        else:
            rings.append([(side*span,leading+u*chord,height+h*thick) for u,h in section])
    indices = [1 if i==0 else 0 for _ in stations[:-1] for i in range(len(section))]
    obj = object_at(name,rings_mesh(name,rings,["lack","alu"],indices), (0,0,0))
    return obj


def aircraft_wheel(name, x,y,r):
    cylinder("rad_"+name,(x,y,r),r,.24,"gummi",32,rot=(0,RAD(90),0))
    for s in (-1,1):
        cylinder("felge_"+name,(x+s*.122,y,r),r*.60,.025,"zink",24,rot=(0,RAD(90),0))


def nacelle(x,y,z,r):
    profile = [(-1.57,.87),(-1.51,.98),(-1.30,1),(.45,.94),(1.53,.66),
               (1.54,.51),(.70,.49),(-1.05,.73),(-1.51,.77)]
    rings = [[(r*rr*math.cos(TAU*i/40),dy,r*rr*math.sin(TAU*i/40)) for i in range(40)]
             for dy,rr in profile]
    rings.append(rings[0])
    indices = [idx for idx in (1,0,0,0,1,2,2,2,1) for i in range(40)]
    key = ("gondel",r)
    if key not in SHAPES:
        SHAPES[key] = rings_mesh("gondel",rings,["lack","alu","rahmen"],indices,caps=False)
    object_at("triebwerk_gondel",SHAPES[key],(x,y,z))
    cylinder("fan_scheibe",(x,y-1.0,z),r*.72,.10,"gummi",32,rot=(RAD(90),0,0))
    cylinder("fan_nabe",(x,y-1.18,z),r*.22,.35,"alu",32,r*.10,(RAD(90),0,0))
    for i in range(16):
        a = TAU*i/16
        pts = [(x+r*rr*math.cos(a+dt),y-1.095,z+r*rr*math.sin(a+dt))
               for rr,dt in [(.18,0),(.67,.24),(.71,.42),(.24,.28)]]
        plate("fan_schaufel",pts,"zink")


def aircraft(col, business):
    with using(col):
        fus = object_at("zelle_business" if business else "zelle_regional",None,(0,0,0))
        if business:
            fus.scale = (.665,2/3,.73)
    with using(col,fus):
        angles = sorted(set(range(-180,180,4))|{-31,-5,-2,2})
        rings = [[skin(row[0],a) for a in angles] for row in BODY]
        idx = [1 if -5<=a<-2 else 2 if -2<=a<2 else 3 if -149<=a<-31 else 0 for _ in BODY[:-1] for a in angles]
        data = rings_mesh("rumpfschale",rings,["lack","navy","blau","bauch"],idx)
        object_at("rumpf",data,(0,0,0))
        for s in (-1,1):
            # Geteilte Windschutzscheibe laufen um die gerundete Cockpitnase.
            for lo,hi in [(13,36),(37.4,61),(62.3,89.3)]:
                # Kleine Vierecke folgen exakt der Nase. Ein einziges planares
                # Viereck würde unter die gekrümmte Rumpfhaut schneiden.
                vs, faces = [], []
                for row in range(5):
                    for j in range(9):
                        angle=lo+(hi-lo)*j/8
                        t=(angle-13)/77
                        lower=-12.00-2.21*t
                        upper=-10.67-2.38*t
                        y=lower+(upper-lower)*row/4
                        vs.append(skin(y,angle,s,.025))
                for row in range(4):
                    for j in range(8):
                        k=row*9+j
                        faces.append((k,k+1,k+10,k+9))
                object_at("cockpit_verglasung",mesh_data("cockpitscheibe",vs,faces,["fenster"],smooth=True),(0,0,0))
            windows = [-8.55+i*.86 for i in range(21)] if not business else [-7.5+i*2.25 for i in range(7)]
            for wy in windows:
                outline = [skin(wy+(.235 if not business else .43)*math.cos(TAU*i/20),
                                16+8*math.sin(TAU*i/20),s,.014) for i in range(20)]
                plate("kabinenfenster",outline,"fenster")
            for door_y in (-9.65,9.66):
                pts = [skin(door_y+dy,a,s,.022) for dy,a in
                       [(-.40,-35),(.4,-35),(.44,-30),(.44,30),(.36,34),(-.36,34),(-.44,30),(-.44,-30),(-.4,-35)]]
                for a,b in zip(pts,pts[1:]):
                    strut("tuerfuge",a,b,.014,"fuge",6)
            wing = [(1.0,-3.72,6.75,2.07,.54),(4.4,-2.37,5.53,2.28,.37),
                    (10.7,1.28,2.55,2.84,.21),(14,3.38,1.22,3.38,.095)]
            foil("tragflaeche",wing,s)
            # Klappenspalte, Querruder und zwei stromlinienförmige Verkleidungen.
            for st, en in zip(wing,wing[1:]):
                points=[]
                for span,lead,chord,h,thick in (st,en):
                    points.append((s*span,lead+.71*chord,h+thick*.50+.014))
                strut("klappenspalt",*points,.017,"gravur",8)
            for span,lead,chord,h,thick in wing[1:3]:
                strut("querruder_fuge",(s*span,lead+.71*chord,h+thick*.5+.014),
                      (s*span,lead+chord,h+.03),.019,"gravur",8)
            for sx,yy,zz in [(4.9,2.59,2.28),(8.3,3.21,2.58)]:
                cylinder("klappenverkleidung",(s*sx,yy,zz-.13),.13,1.88,"blech",16,.04,(RAD(-90),0,0))
            cylinder("positionslicht",(s*14.12,4.19,4.49),.082,.12,"rot" if s<0 else "led",12)
            foil("winglet",[(13.68,3.22,1.43,3.34,.08),(14.01,3.58,1.06,3.63,.06),
                            (14.18,4.17,.51,4.53,.04)],s)
            tail_z=4.45 if business else 0
            foil("hoehenleitwerk",[(.08 if business else .45,10.94 if business else 9.7,3.6,3.95+tail_z,.24),
                                    (4.9,12.05,1.6,4.45+tail_z,.13),
                                    (5.65,12.75,.84,4.58+tail_z,.06)],s)
            # Einziehfahrwerk: Standhöhe über Radien, Radachsen entlang X.
            for offset in (-.20,.20):
                aircraft_wheel("haupt",s*2.65+offset,1.95,.52)
            strut("federbein_haupt",(s*2.65,1.95,.54),(s*2.15,1.5,2.32),.13,"alu")
            strut("fahrwerksstrebe",(s*2.64,1.94,.7),(s*1.5,.7,2.17),.076,"rahmen")
            if business:
                box("heckpylon",(s*1.72,8.48,3.5),(1.9,1.8,.30),"alu",.10)
                nacelle(s*2.36,8.6,3.75,.68)
            else:
                box("triebwerkspylon",(s*4.57,-1.6,2.01),(.33,2.55,1.18),"blech",.13)
                nacelle(s*4.57,-2.69,1.42,.91)
            aircraft_wheel("bug",s*.15,-9.45,.36)
        strut("bugfahrwerk",(0,-9.45,.37),(0,-9.02,1.94),.106,"alu")
        foil("seitenleitwerk",[(3.83,7.49,7.07,0,.22),(5.02,9.42,4.75,0,.17),
                               (8.56,12.04,1.94,0,.10),(8.92,12.41,1.35,0,.06)],1,True)


def vehicle_wheels(x,y,track,axles,r):
    for axle in axles:
        for s in (-1,1):
            cylinder("rad_service",(x+s*track/2,y+axle,r),r,.30,"gummi",24,rot=(0,RAD(90),0))
            cylinder("felge_service",(x+s*(track/2+.156),y+axle,r),r*.54,.035,"zink",20,rot=(0,RAD(90),0))


def cab(x,y,width,base,height,mat):
    box("fahrerkabine",(x,y,base+height*.5),(width,1.67,height),mat,.12)
    box("windschutzscheibe",(x,y-.84,base+height*.66),(width*.88,.04,height*.44),"fenster",.014)
    for s in (-1,1):
        box("seitenscheibe",(x+s*width*.502,y-.06,base+height*.66),(.035,1.22,height*.44),"fenster",.012)
        box("scheinwerfer",(x+s*width*.35,y-.85,base+.20),(.29,.05,.14),"lampe",.016)


def ground_vehicles(col):
    with using(col):
        x,y=-6.5,0
        box("tankwagen_chassis",(x,y,.86),(2.45,8.8,.54),"rahmen",.12)
        cab(x,y-3.32,2.44,1.03,1.83,"weiss")
        tank = cylinder("tankwagen_behaelter",(x,y+.97,2.04),1.10,5.95,"lack",40,rot=(RAD(90),0,0))
        tank.scale.y=.88
        for dy in (-1.63,1.1,3.68):
            band = cylinder("tankband",(x,y+dy,2.04),1.116,.115,"zink",40,rot=(RAD(90),0,0))
            band.scale.y=.88
        for s in (-1,1):
            box("tankwagen_farbband",(x+s*1.08,y+.97,2.06),(.05,5.61,.21),"blau",.02)
        cylinder("tankdeckel",(x,y+.9,3.05),.34,.13,"alu")
        vehicle_wheels(x,y,2.13,[-3.02,1.99,3.25],.56)
        x,y=-1.9,-4.1
        box("gepaeckschlepper",(x,y,.76),(1.55,2.85,.67),"gelb",.10)
        cab(x,y-.07,1.25,1.00,1.14,"rahmen")
        vehicle_wheels(x,y,1.41,[-.91,.90],.33)
        for i in range(2):
            cy=y+3.50+i*3.20
            box("gepaeckwagen",(x,cy,.52),(1.53,2.4,.22),"zink",.06)
            for s in (-1,1):
                box("wagenbord",(x+s*.73,cy,.81),(.07,2.36,.40),"rahmen",.025)
            for j in range(3):
                box("koffer",(x+(j%2-.5)*.55,cy-.68+j*.58,.88),(.65,.52,.50),
                    ("navy","orange","petrol")[j],.09)
            strut("deichsel",(x,cy-1.20,.38),(x,cy-2.05,.38),.065,"rahmen")
            vehicle_wheels(x,cy,1.37,[-.72,.72],.25)
        x=2.65
        box("fluggasttreppe_chassis",(x,0,.51),(2.18,5.8,.43),"rahmen",.09)
        vehicle_wheels(x,0,1.95,[-2,1.95],.39)
        for i in range(13):
            box("treppenstufe",(x,-2.45+i*.35,.44+i*.197),(1.76,.37,.12),"blech",.025)
        box("treppenpodest",(x,2.27,2.80),(1.86,1.13,.14),"weiss",.03)
        for s in (-1,1):
            xx=x+s*.91
            for i in (0,4,8,12):
                z=.45+i*.197
                strut("gelaenderpfosten",(xx,-2.45+i*.35,z),(xx,-2.45+i*.35,z+.83),.045,"alu")
            strut("handlauf",(xx,-2.5,1.27),(xx,1.8,3.64),.06,"alu")
            strut("treppenwange",(xx,-2.46,.43),(xx,1.8,2.83),.11,"blau")
        x,y=6.45,-.40
        box("follow_me",(x,y,.69),(1.85,4.24,.71),"gelb",.20)
        box("follow_me_kabine",(x,y+.10,1.17),(1.65,2.38,.75),"fenster",.25)
        box("follow_me_dach",(x,y+.13,1.55),(1.56,1.84,.08),"gelb",.03)
        for i in range(4):
            for j in range(2):
                if (i+j)%2==0:
                    box("follow_me_karo",(x+(j-.5)*.4,y-1.32+(i-1.5)*.26,1.05),(.4,.26,.02),"rack")
        box("rundumleuchte",(x,y,1.69),(.90,.26,.19),"orange",.075)
        vehicle_wheels(x,y,1.71,[-1.27,1.32],.33)


def perforated_panel():
    # Jede Öffnung hat acht Kanten und tatsächlich freie Sicht durch das Metall.
    # Ein Feld ist ein wiederverwendbares Mesh, die Stege sind beidseitig sichtbar.
    key = ("lochblech",)
    if key in SHAPES:
        return SHAPES[key]
    vs, fs = [], []
    step=.25
    square=[(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]
    for ix in range(10):
        for iz in range(12):
            x=(ix-4.5)*step
            z=(iz-5.5)*step
            radius=.084+.018*math.sin((ix+iz*.5)*.68)
            start=len(vs)
            vs.extend([(x+dx*step/2,0,z+dz*step/2) for dx,dz in square])
            vs.extend([(x+radius*math.cos(TAU*i/8),0,z+radius*math.sin(TAU*i/8)) for i in range(8)])
            for i in range(8):
                fs.append((start+i,start+(i+1)%8,start+8+(i+1)%8,start+8+i))
    SHAPES[key]=mesh_data("lochblech_rundloch",vs,fs,["alu"])
    return SHAPES[key]


def seating(x,y,z,angle=0):
    root=object_at("sitzgruppe",None,(x,y,z),(0,0,RAD(angle)))
    with using(COL,root):
        for dx in (-.90,.90):
            box("sitzbank_fuss",(dx,0,.22),(.12,.65,.40),"alu",.03)
        box("sitzbank_traverse",(0,.04,.38),(3.05,.14,.14),"rahmen",.03)
        for i in range(5):
            sx=(i-2)*.64
            box("wartesitz",(sx,0,.49),(.59,.52,.12),"polster",.055)
            box("sitzlehne",(sx,.24,.81),(.59,.09,.62),"polster",.04,(RAD(-8),0,0))


def terminal_interior():
    box("terminal_boden",(0,0,.16),(90,35,.32),"terrazzo",.06)
    # Galerie auf der Luftseite, seitliche Technikräume lassen das Foyer zweigeschossig.
    gallery_z=4.40
    box("galerie_decke",(0,10.75,4.20),(89.4,13.15,.40),"holz",.055)
    for left,right in [(-44.4,-23.47),(-20.53,20.53),(23.47,44.4)]:
        count=math.ceil((right-left)/4)
        width=(right-left)/count
        for i in range(count):
            x=left+(i+.5)*width
            box("galerie_glas",(x,4.15,5.00),(width-.08,.08,1.19),"glas",.025)
            cylinder("galerie_pfosten",(x-width/2,4.15,4.98),.074,1.18,"rahmen")
        box("galerie_handlauf",((left+right)/2,4.15,5.61),(right-left,.10,.10),"alu",.035)
    for stair_x in (-22,22):
        for i in range(24):
            h=(i+1)*(gallery_z-.32)/24
            box("galerietreppe",(stair_x,-3.8+i*.345,.32+h/2),(2.78,.35,h),"blech",.022)
        for s in (-1,1):
            strut("treppenhandlauf",(stair_x+s*1.39,-3.85,1.36),(stair_x+s*1.39,4.25,5.43),.065,"alu")
            for i in (0,8,16,23):
                z=.32+(i+1)*(gallery_z-.32)/24
                strut("treppensprosse",(stair_x+s*1.39,-3.8+i*.345,z),
                      (stair_x+s*1.39,-3.8+i*.345,z+1),.045,"rahmen")
    for i in range(6):
        x=-10+i*4
        box("check_in_schalter",(x,-6.1,.93),(2.48,1.12,1.17),"holz",.085)
        box("check_in_steinplatte",(x,-6.1,1.55),(2.63,1.24,.17),"weiss",.055)
        box("check_in_band",(x+1.47,-6.1,.71),(.61,2.59,.77),"rahmen",.05)
        box("check_in_monitor",(x,-6.1,1.86),(.63,.11,.39),"display",.025)
        box("schalteranzeige",(x,-4.98,2.64),(1.22,.14,.58),"navy",.025)
        text_sign("schalternummer",f"{i+1:02}",(x,-5.06,2.64),.40,"weiss",(RAD(90),0,0))
    box("check_in_fries",(0,-3.7,3.68),(26.2,.26,.94),"navy",.065)
    for x in (-12.2,12.2):
        box("check_in_traeger",(x,-3.7,1.95),(.16,.25,3.29),"rahmen",.035)
    text_sign("wegweiser_checkin","ABFLUG   /   CHECK-IN",(0,-3.845,3.70),.68,"weiss",(RAD(90),0,0))
    # Gepäckausgabe auf der Westseite und Selbstbedienungsterminals im Osten.
    for dx,length,width,h,mat in [(0,9.8,2.55,.50,"rahmen"),(0,9.26,2.18,.57,"gummi"),(0,8.36,1.10,.64,"alu")]:
        box("gepaeckausgabe",(-34.7+dx,.2,h),(length,width,.35),mat,.145)
    for i in range(5):
        x=33+i*1.55
        box("self_checkin_sockel",(x,1,.96),(.69,.70,1.30),"petrol",.09)
        box("self_checkin_touch",(x,.87,1.73),(.69,.21,.58),"display",.055,(RAD(-12),0,0))
    for x in (-17,17):
        for y in (-9.2,-1.2):
            box("foyer_pflanztrog",(x,y,.66),(2.58,1.26,.66),"weiss",.12)
            for dx in (-.74,0,.74):
                ob=object_at("foyer_gruen",tree_data("laub"),(x+dx,y,1.27))
                ob.scale=(.62,.49,.57)
    # Einbaute Kaffeebar unter der Galerie und zwei Gates auf dem Obergeschoss.
    box("kaffeebar_front",(11.5,1.4,1.00),(7.4,1.25,1.36),"holz",.085)
    box("kaffeebar_theke",(11.5,1.4,1.71),(7.65,1.42,.15),"weiss",.05)
    for xx in (9.1,11,13.4):
        cylinder("hocker_sitz",(xx,-.05,1.05),.34,.14,"polster")
        cylinder("hocker_fuss",(xx,-.05,.68),.075,.65,"alu")
    for xx,gate in [(-16,"A1"),(16,"A2")]:
        box("gatesaeule",(xx,6.30,5.82),(1.32,.44,2.84),"petrol",.06)
        text_sign("gateschild",gate,(xx,6.065,6.52),.58,"weiss",(RAD(90),0,0))
        for dx in (-2.15,2.15):
            box("gate_leser",(xx+dx,6.30,4.98),(.31,.94,1.14),"rahmen",.08)
    for x in (-40,40):
        box("flugtafel_fuss",(x,-10.3,1.67),(.25,.25,2.65),"rahmen",.05)
        box("flugtafel",(x,-10.3,3.50),(4.3,.40,2.35),"navy",.07)
        for row,dest in enumerate(("DEPARTURES","09:10  BERLIN","10:20  HAMBURG","11:05  WIEN")):
            text_sign("flugtafel_zeile",dest,(x,-10.52,4.23-row*.44),.31,"hinweis" if row==0 else "weiss",(RAD(90),0,0))
    for x in range(-12,13,4):
        for y in (-9.0,-11.75):
            cylinder("gurtpfosten",(x,y,.86),.055,1.06,"alu",12)
            cylinder("gurtfuss",(x,y,.355),.18,.07,"rahmen",16)
            if x<12:
                box("leitgurt",(x+2,y,1.25),(3.95,.035,.09),"navy")
    for x in (-31,-25,25,31):
        for y in (-10,-6,-2):
            seating(x,y,.32,90)
    for x in (-18,-12,-6,0,6,12,18):
        for y in (8.6,13.1):
            seating(x,y,gallery_z,180)
    for side,room in [(-1,"personalumkleide"),(1,"serverraum")]:
        x=side*35
        box(room+"_boden",(x,10.88,4.44),(17.3,12.31,.08),"petrol" if side<0 else "fuge")
        box(room+"_trennwand",(side*25.9,11,5.65),(.22,11.82,2.5),"weiss",.025)
        box(room+"_bruestung",(x,5.15,5.00),(12.8,.17,1.17),"holz",.035)
    for y in (8.0,11.75,15.3):
        for i in range(13):
            x=-42.8+i*.60
            box("spind_korpus",(x,y,5.425),(.585,.65,1.89),"spind",.025)
            box("spind_tuer",(x,y-.333,5.43),(.53,.045,1.78),"spind",.013)
            box("spind_griff",(x+.17,y-.368,5.47),(.052,.035,.14),"rahmen",.009)
            for dz in (0,.065):
                box("spind_lueftung",(x,y-.36,6.06+dz),(.24,.014,.022),"fuge")
        box("umkleide_bank",(-31.2,y,4.92),(3.7,.52,.16),"holz",.055)
        for dx in (-1.3,1.3):
            box("bankfuss",(-31.2+dx,y,4.68),(.12,.43,.38),"rahmen",.025)
    for i in range(10):
        box("doppelbodenfuge",(27.2+i*1.8,10.9,4.483),(.014,12.2,.004),"zink")
    for i in range(7):
        box("doppelbodenfuge",(35,5.5+i*1.8,4.484),(17.3,.014,.004),"zink")
    for x in (30.2,39.8):
        box("raumkuehlung",(x,16.38,5.13),(2.8,.73,1.30),"spind",.065)
        for i in range(7):
            box("kuehlgitter",(x,15.997,4.77+i*.116),(2.4,.032,.051),"rahmen")
    for i in range(4):
        x=31+i*1.48
        box("rack_schrank",(x,10.8,5.52),(.80,1.20,2.08),"rack",.035)
        for j in range(10):
            box("servereinschub",(x,10.185,4.68+j*.169),(.70,.033,.135),"rahmen",.012)
            box("server_statusled",(x+.24,10.165,4.68+j*.169),(.07,.01,.024),"led")
        box("datenkabel_trasse",(x,11.55,6.17),(.25,.40,.16),"zink",.02)
    for x in (29.1,40.9):
        box("technikarbeitsplatz",(x,14.9,5.31),(2.8,1.14,.14),"holz",.04)
        for side in (-1,1):
            box("tischbein",(x+side*1.07,14.9,4.88),(.12,.80,.82),"rahmen",.03)
        box("diagnose_monitor",(x,15.18,5.80),(1.00,.14,.70),"display",.035)
        box("monitorstand",(x,15.18,5.42),(.16,.13,.17),"rahmen",.025)
        box("tastatur",(x,14.63,5.40),(.59,.22,.055),"rack",.021)
        cylinder("technik_hocker",(x,13.76,5.04),.34,.14,"polster")
        cylinder("technik_hockerfuss",(x,13.76,4.76),.09,.48,"alu")


def terminal(col):
    with using(col):
        building=object_at("terminal",None,(0,-189,0))
    with using(col,building):
        terminal_interior()
        for side in (-1,1):
            y=side*17.43
            for i in range(30):
                x=-43.5+3*i
                for level in (0,1):
                    if side==-1 and abs(x)<6 and level==0:
                        continue
                    box("terminal_fassadenglas",(x,y,2.38+4.33*level),(2.93,.071,4.21),"glas",.015)
                box("fassadenpfosten",(x-1.49,y,4.56),(.115,.23,8.60),"rahmen",.025)
            for h in (.33,2.83,4.54,7.2,8.88):
                box("fassadenriegel",(0,y,h),(90,.17,.105),"rahmen",.023)
            for x in range(-42,43,6):
                box("stahlstuetze",(x,y-side*.65,4.52),(.26,.32,8.4),"blech",.045)
        for s in (-1,1):
            for i in range(7):
                y=-15+i*5
                box("giebelverglasung",(s*44.87,y,4.55),(.09,4.87,8.39),"kanzel",.026)
                box("giebelpfosten",(s*44.87,y-2.49,4.52),(.28,.15,8.6),"rahmen",.016)
        for x in (-3.1,3.1):
            for s in (-1,1):
                box("eingang_glastuer",(x+s*1.4,-17.5,1.69),(2.70,.103,2.66),"glas",.023)
                box("eingang_tuerprofil",(x+s*.07,-17.55,1.69),(.085,.12,2.7),"alu",.022)
        box("eingang_vordach",(0,-20.35,4.02),(92,6.15,.42),"holz",.09)
        box("eingang_vordach_belag",(0,-20.35,4.25),(91.8,6.05,.07),"blech",.018)
        box("eingang_oberlicht",(0,-17.49,3.72),(11.92,.08,1.06),"glas",.025)
        for x in (-7,7):
            box("eingangsportal",(x,-17.8,2.17),(.37,.63,3.92),"blau",.045)
        for x,code in [(-28,"A   /   ANKUNFT"),(28,"B   /   ABFLUG")]:
            box("terminal_leitschild",(x,-23.57,3.59),(7.2,.18,1.18),"navy",.04)
            text_sign("terminal_leitschrift",code,(x,-23.675,3.60),.65,"weiss",(RAD(90),0,0))
        box("eingang_stirnblende",(0,-23.39,4.08),(92,.23,.73),"navy",.045)
        for x in range(-40,41,10):
            for dx in (-1.66,1.66):
                strut("v_stuetze",(x,-22.53,.15),(x+dx,-22.53,3.89),.135,"alu")
        text_sign("terminal_schrift","R E G I O N A L F L U G H A F E N",(0,-23.53,4.10),.57,"weiss",(RAD(90),0,0))
        box("eingang_schrifttraeger",(0,-17.77,6.47),(18.6,.32,2.10),"navy",.095)
        text_sign("eingang_terminal","T E R M I N A L",(0,-17.95,6.48),1.52,"weiss",(RAD(90),0,0))
        for x in (-10.65,10.65):
            for i in range(7):
                box("portal_holzlamelle",(x-.9+i*.30,-17.83,6.65),(.135,.34,3.32),"holz",.033)
        screen=perforated_panel()
        for side in (-1,1):
            for i in range(10):
                x=side*(15.6+i*3.03)
                object_at("lochblech_sonnenschutz",screen,(x,-18.0,6.93),(0,0,side*RAD(12)))
                box("sonnenschutz_rahmen",(x,-18.0,8.45),(2.56,.10,.10),"alu",.02,(0,0,side*RAD(12)))
        roof=object_at("dach_terminal",None,(0,0,8.92))
        roof["abnehmbar"]=True
    with using(col,roof):
        # Fünf flach ansteigende Shedfelder mit senkrechtem Lichtband und Stehfalzen.
        for bay in range(5):
            x=-36+bay*18
            slope=math.atan2(1.95,18)
            box("dachhaut_terminal",(x,0,1.27),(math.hypot(18,1.95),36.4,.32),"blech",.065,(0,-slope,0))
            box("sheddach_lichtband",(x+8.96,0,1.22),(.095,36.38,1.91),"kanzel",.025)
            for y in range(-17,18,2):
                box("stehfalz",(x,y,1.45),(math.hypot(18,1.95),.075,.10),"alu",.022,(0,-slope,0))
                box("lichtband_sprosse",(x+9.01,y,1.23),(.10,.085,1.97),"rahmen",.014)
            for s in (-1,1):
                plate("shed_stirn",[(x-9,s*18.19,.12),(x+9,s*18.19,.12),
                                    (x+9,s*18.19,2.27),(x-9,s*18.19,.33)],"zink")
        for y in (-18.22,18.22):
            box("dach_gesims",(0,y,.13),(90.6,.32,.38),"alu",.065)
    return roof


def tower(x,y):
    def drum(name,z,depth,r1,r2,mat):
        return cylinder(name,(x,y,z),r1,depth,mat,8,r2,(0,0,RAD(22.5)))
    box("tower_betriebsgebaeude",(x,y,2.2),(16,13,4.4),"weiss",.20)
    box("tower_sockelgesims",(x,y,4.44),(16.5,13.5,.26),"blech",.05)
    box("tower_sockelblende",(x,y-6.56,2.64),(15.62,.16,1.73),"rahmen",.035)
    for i in range(6):
        box("tower_dienstfenster",(x-6.25+i*2.5,y-6.66,2.65),(2.27,.07,1.43),"kanzel",.025)
    for i in range(4):
        box("tower_fenster_ost",(x+8.06,y-4.4+i*2.75,2.65),(.12,2.48,1.44),"kanzel",.025)
    drum("tower_schaft",13.3,23.8,3.5,2.7,"weiss")
    for s in (-1,1):
        box("tower_vertikalband",(x+s*1.37,y-2.62,13.5),(.54,.50,18.8),"petrol",.045)
    for i in range(8):
        box("tower_treppenfenster",(x,y-2.9,5+i*2.26),(1.65,.18,.68),"fenster",.045)
    drum("tower_kanzelkonsole",24.2,2.4,2.84,5.35,"rahmen")
    drum("tower_umlauf",25.47,.32,5.7,5.7,"alu")
    drum("tower_kanzelglas",27.18,3.10,4.65,5.35,"kanzel")
    for i in range(8):
        a=TAU*i/8+RAD(22.5)
        c,s=math.cos(a),math.sin(a)
        strut("kanzelprofil",(x+c*4.65,y+s*4.65,25.65),(x+c*5.35,y+s*5.35,28.74),.104,"rahmen")
        b=a+TAU/8
        strut("tower_gelaender",(x+5.65*c,y+5.65*s,26.55),(x+5.65*math.cos(b),y+5.65*math.sin(b),26.55),.06,"alu")
        strut("tower_gelaenderpfosten",(x+5.65*c,y+5.65*s,25.56),(x+5.65*c,y+5.65*s,26.55),.06,"alu")
    drum("tower_kanzeldach",28.98,.56,5.93,5.5,"rahmen")
    drum("tower_dachhaube",29.41,.33,5.13,3.86,"zink")
    cylinder("tower_antenne",(x,y,30.65),.09,2.20,"rahmen",12,.04)
    cylinder("tower_hindernislicht",(x,y,31.83),.12,.18,"rot",12)


def hangar(x,y,business):
    box("hangar_boden",(x,y,.09),(60,45,.18),"beton",.06)
    box("hangar_rueckwand",(x-29.85,y,5.38),(.30,44.9,10.65),"blech",.06)
    for side in (-1,1):
        yy=y+side*22.35
        box("hangar_langwand",(x,yy,5.28),(60,.30,10.53),"blech",.06)
        for i in range(30):
            box("hangar_stehfalz",(x-29+i*2,yy+side*.17,5.16),(.075,.08,10.25),"zink",.018)
        box("hangar_fensterband",(x,yy+side*.20,7.25),(53,.095,1.72),"kanzel",.025)
        for i in range(14):
            box("hangar_fensterpfosten",(x-26+i*4,yy+side*.27,7.25),(.12,.15,1.76),"rahmen",.03)
    # Segmentbogendach mit drei durchlaufenden Oberlichtstreifen.
    def arch(dy):
        return 10.45+3.55*(1-(dy/22.8)**2)
    for i in range(18):
        ya=-22.8+i*45.6/18
        yb=ya+45.6/18
        for j,(xa,xb) in enumerate([(-30.3,-17),(-17,-15),(-15,2),(2,4),(4,19),(19,21),(21,30.3)]):
            plate("hangar_bogendach",[(x+xa,y+ya,arch(ya)),(x+xb,y+ya,arch(ya)),
                  (x+xb,y+yb,arch(yb)),(x+xa,y+yb,arch(yb))],"kanzel" if j%2 else "zink")
        for xx in (-30,30):
            strut("hangar_stirnbogen",(x+xx,y+ya,arch(ya)),(x+xx,y+yb,arch(yb)),.16,"rahmen")
        plate("hangar_torsturz",[(x+30,y+ya,10.15),(x+30,y+yb,10.15),
                                 (x+30,y+yb,arch(yb)),(x+30,y+ya,arch(ya))],"blech")
    for side in (-1,1):
        for i in range(4):
            box("hangar_schiebetor_offen",(x+30.1+i*.18,y+side*(19.7+i*.30),5.15),
                (.15,4.75,10.15),"petrol",.045)
    text_sign("hangar_kennung","H  0 1",(x,y-22.60,4.8),3.7,"weiss",(RAD(90),0,0))
    instance("hangar_businessjet",business,(x+15.0,y,.19),90)


def fire_and_fuel():
    x,y=154,-143
    box("feuerwache",(x,y,3.78),(36,22,7.56),"weiss",.12)
    box("feuerwache_sheddach",(x,y,7.69),(36.8,22.8,.39),"rahmen",.09)
    box("feuerwache_blende",(x,y-11.13,6.17),(36.1,.22,1.23),"rot",.04)
    for i in range(3):
        xx=x-10+i*7.3
        box("feuerwache_rolltor",(xx,y-11.13,2.57),(5.99,.18,4.98),"rahmen",.09)
        for j in range(6):
            box("tor_lamelle",(xx,y-11.24,.54+j*.81),(5.77,.08,.72),
                "kanzel" if j in (3,4) else "rot",.025)
    text_sign("feuerwache_schild","FEUERWACHE",(x+7,y-11.27,6.20),.90,"weiss",(RAD(90),0,0))
    for i in range(3):
        box("wache_fenster",(x+11.8+i*1.88,y-11.12,2.9),(1.64,.16,1.82),"kanzel",.05)
    box("feuerwache_hof",(x,-163,.041),(55,19,.082),"asphalt",.035)
    x,y=208,-135
    box("tanklager_auffangwanne",(x,y,.16),(37,32,.32),"beton",.06)
    for s in (-1,1):
        box("wanne_rand",(x+s*18.35,y,.49),(.3,31.9,.74),"beton",.045)
        box("wanne_rand",(x,y+s*15.85,.49),(36.9,.3,.74),"beton",.045)
    for dx,dy in ((-8,-4),(6,3)):
        xx,yy=x+dx,y+dy
        cylinder("lagertank",(xx,yy,4.09),5.3,7.54,"weiss",56)
        cylinder("tank_kegeldach",(xx,yy,8.16),5.48,.60,"alu",56,.44)
        for z in (.52,4.1,7.77):
            cylinder("tank_ring",(xx,yy,z),5.34,.115,"zink",56)
        for s in (-1,1):
            strut("tankleiter",(xx+s*.30,yy-5.48,.4),(xx+s*.30,yy-5.48,8.14),.07,"alu")
        for i in range(23):
            strut("leitersprosse",(xx-.30,yy-5.49,.6+i*.33),(xx+.30,yy-5.49,.6+i*.33),.04,"alu")
        strut("tankleitung",(xx,yy-5.3,1.3),(xx,y-14.0,1.3),.19,"blech")


def tree_data(mat):
    key=("baumkrone",mat)
    if key not in SHAPES:
        bm=bmesh.new()
        # Einzelne Kronenlappen brechen die Kontur auch in der Fernansicht.
        rng=random.Random(11+sum(ord(c) for c in mat))
        for i in range(7):
            angle=TAU*i/6
            center=Vector((.46*math.cos(angle),.44*math.sin(angle),rng.uniform(-.18,.21))) if i<6 else Vector((0,0,.39))
            verts=bmesh.ops.create_icosphere(bm,subdivisions=2,radius=rng.uniform(.52,.69))["verts"]
            for vert in verts:
                vert.co*=rng.uniform(.92,1.10)
                vert.co.z*=1.13
                vert.co+=center
        mesh=bpy.data.meshes.new("laubkrone")
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(MATERIALS[mat])
        for p in mesh.polygons:
            p.use_smooth=True
        SHAPES[key]=mesh
    return SHAPES[key]


def parking():
    box("terminal_gebaeudeplatz",(0,-189,.041),(103,39.5,.082),"beton",.036)
    box("ankunft_gehweg",(0,-212,.088),(106,9,.176),"beton",.07)
    box("vorfahrt",(0,-221,.061),(202,9,.122),"asphalt",.04)
    for x in range(-96,97,10):
        box("strassenmitte",(x,-221,.13),(4.6,.15,.012),"kreide")
    for x in (-33,32):
        for i in range(9):
            box("zebrastreifen",(x+(i-4)*.86,-221,.14),(.45,6.8,.012),"kreide")
    box("parkplatz",(0,-241,.038),(100,30,.076),"asphalt",.025)
    for x in (-46,46):
        box("parkeinfahrt",(x,-225,.038),(7,9,.076),"asphalt",.025)
    rng=random.Random(41)
    for s in (-1,1):
        y=-241+s*7.25
        for i in range(29):
            x=-40.6+i*2.9
            box("parkmarkierung",(x-1.36,y,.085),(.11,5.26,.012),"kreide")
            if rng.random()<.55:
                body=rng.choice(["weiss","petrol","navy","blech","rot"])
                box("parker_karosserie",(x,y,.65),(1.83,4.27,.88),body,.22)
                box("parker_kabine",(x,y+.13,1.23),(1.51,2.48,.72),"fenster",.24)
                box("parker_dach",(x,y+.12,1.58),(1.39,1.56,.065),body,.025)
    for x in range(-39,40,13):
        for y in (-255,-215):
            box("bauminsel",(x,y,.16),(4.8,2.4,.32),"beton",.13)
            cylinder("baumstamm",(x,y,1.7),.20,3.1,"holz",12)
            for i,(dx,dy,dz,r) in enumerate([(-.86,.29,-.11,1.51),(.77,.31,0,1.60),(.14,-.71,-.18,1.65),(0,0,.97,1.34)]):
                ob=object_at("terminal_linde",tree_data("laub"),(x+dx,y+dy,4.07+dz))
                ob.scale=(r,r*1.04,r*1.18)
                ob.rotation_euler.z=x*.23+i


def fence():
    # Gleiches Schweißgitterfeld an geraden Grenzen. Im Süden bleibt die Einfahrt offen.
    vs,fs=[],[]
    def bar(x1,z1,x2,z2,w):
        i=len(vs)
        dx,dz=x2-x1,z2-z1
        length=math.hypot(dx,dz)
        u,v=-dz/length*w/2,dx/length*w/2
        vs.extend([(x1-u,0,z1-v),(x2-u,0,z2-v),(x2+u,0,z2+v),(x1+u,0,z1+v)])
        fs.append((i,i+1,i+2,i+3))
    for i in range(31):
        bar(i/6,.12,i/6,2.1,.014)
    for i in range(10):
        bar(0,.19+i*.207,5,.19+i*.207,.018)
    bar(0,0,0,2.25,.09)
    data=mesh_data("zaunfeld",vs,fs,["rahmen"])
    corners=[(-105,-220),(-235,-220),(-235,-90),(-710,-90),(-710,45),(710,45),
             (710,-90),(245,-90),(245,-220),(105,-220)]
    for a,b in zip(corners,corners[1:]):
        v=Vector(b)-Vector(a)
        steps=math.ceil(v.length/5)
        for i in range(steps):
            p=Vector(a)+v*(i/steps)
            ob=object_at("sicherheitszaun",data,(*p,0),(0,0,math.atan2(v.y,v.x)))
            ob.scale.x=v.length/(5*steps)


def service_roads():
    # Betriebsstraße verbindet die getrennten Fachbereiche mit dem Vorfeld.
    ribbon("betriebsstrasse",[(110,-164),(142,-164),(156,-164),(173,-167),(191,-167),(210,-155)],
           7.2,.093,"asphalt")
    ribbon("zufahrt_tanklager",[(210,-155),(211,-149)],6.4,.091,"beton")
    ribbon("zufahrt_tower",[(68,-216),(68,-209),(65,-202)],6.6,.093,"beton")
    ribbon("zufahrt_hangar",[(-92,-220),(-128,-220),(-144,-209),(-148,-196),(-148,-161)],7.7,.092,"asphalt")
    ribbon("zufahrt_ost",[(95,-221),(144,-221),(160,-213),(167,-200),(167,-166)],7.7,.093,"asphalt")
    box("wartungsplatte",(-154,-166,.052),(66,6.5,.104),"beton")
    for y in (-164.4,-158.7):
        line("vorfeld_fahrbahnrand",(-124,y),(124,y),.14,.125,"kreide")
    for x in range(-118,120,7):
        line("vorfeld_fahrbahnmitte",(x,-161.55),(x+2.8,-161.55),.12,.128,"kreide")
    for x in (-643,643,-225,293):
        y=-39
        for dy in (-.8,0):
            line("rollhalt",(x-6.8,y+dy),(x+6.8,y+dy),.24,.166,"gelb")
        for i in range(5):
            line("rollhalt_unterbrochen",(x-6.8+i*2.8,y+.72),(x-5.2+i*2.8,y+.72),.25,.166,"gelb")
        box("rollhaltschild",(x-11.6,y,.67),(3.34,.27,1.21),"rot",.06)
        text_sign("pistenhinweis","09–27",(x-11.6,y-.146,.68),.71,"weiss",(RAD(90),0,0))
    for x in (-102,-18,96):
        cylinder("vorfeld_lichtmast",(x,-165.9,8.18),.22,16.35,"zink",16,.12)
        box("lichtmast_joche",(x,-165.9,16.30),(4.52,.25,.17),"rahmen",.06)
        for dx in (-1.65,-.64,.64,1.65):
            box("vorfeld_strahler",(x+dx,-165.69,16.25),(.71,.47,.28),"rahmen",.08,(RAD(-24),0,0))
            box("strahler_glas",(x+dx,-165.48,16.19),(.56,.03,.18),"lampe",.009,(RAD(-24),0,0))


def windsock(x,y):
    cylinder("windsackmast",(x,y,3.4),.135,6.8,"alu",20,.065)
    strut("windsackgalgen",(x,y,6.7),(x+.65,y,6.93),.05,"alu")
    rings=[]
    for i in range(6):
        r=.51-i*.072
        rings.append([(x+.50+i*.71,y+r*math.cos(TAU*j/20),6.9-.13*i-.015*i*i+r*math.sin(TAU*j/20))
                      for j in range(20)])
    obj=object_at("windsack",rings_mesh("windsack",rings,["orange","weiss"],
                  [i%2 for i in range(5) for _ in range(20)],caps=False),(0,0,0))
    return obj


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene.unit_settings.scale_length=1
    palette()
    airport=collection("flughafen")
    regional=collection("flugzeug_regional")
    business=collection("flugzeug_business")
    vehicles=collection("vorfeldfahrzeuge")
    aircraft(regional,False)
    aircraft(business,True)
    ground_vehicles(vehicles)
    bpy.context.view_layer.update()
    corners=[o.matrix_world @ Vector(p) for o in vehicles.objects if o.type=="MESH" for p in o.bound_box]
    center=Vector([(min(p[i] for p in corners)+max(p[i] for p in corners))/2 for i in (0,1)]+[0])
    for obj in vehicles.objects:
        obj.location-=center
    with using(airport):
        airfield()
        roof=terminal(airport)
        tower(64,-193)
        hangar(-155,-141,business)
        fire_and_fuel()
        parking()
        service_roads()
        fence()
        windsock(-295,-41)
        windsock(360,32)
        instance("position_a02_regional",regional,(-39,-133,.087))
        instance("position_a04_regional",regional,(39,-133,.087))
        instance("position_a05_business",business,(78,-136,.087),-9)
        instance("abfertigung_a02",vehicles,(-58,-137,.087),-9)
    # Quellsammlungen bleiben zum Append verfügbar. Ihre Originale erscheinen
    # nicht zusätzlich (ineinander geschoben) auf der Pistenmitte.
    for col in (regional,business,vehicles):
        bpy.context.view_layer.layer_collection.children[col.name].exclude=True
    scene.world=None
    bpy.context.view_layer.update()
    return airport,regional,business,vehicles,roof


VIEWS = {
    # (Sammlung, Zielpunkt, Richtung zur Kamera, orthografische Bildbreite)
    "luftbild": ("flughafen",(0,-42,0),(-.72,-1.0,.84),1350),
    "vorfeld": ("flughafen",(-5,-153,2),(.49,-1,.63),447),
    "terminal": ("flughafen",(0,-189,5),(.68,-1,.42),139),
    "terminal_ohne_dach": ("flughafen",(0,-189,3.2),(.14,-.72,1.03),112),
    "terminal_galerie": ("flughafen",(-34.4,-178.3,5.1),(-.14,-.75,.79),23),
    "terminal_serverraum": ("flughafen",(34.2,-178.0,5.1),(.22,-.89,.79),18.8),
    "flugzeug_regional": ("flugzeug_regional",(0,-.8,3.0),(.85,-1,.52),39),
    "flugzeug_business": ("flugzeug_business",(0,-.4,2.1),(.9,-1,.48),26),
    "vorfeldfahrzeuge": ("vorfeldfahrzeuge",(0,0,1.0),(.62,-1,.72),21),
}


def elevation(x,y):
    # Der ebene Integrationsbereich endet außerhalb des Flughafenzauns.
    distance=max(abs(x)-762,y-95,-y-278,0)
    t=min(1,distance/245)
    return -.045+t*t*(3-2*t)*(-17+17*math.sin(.005*x+.002*y)+11*math.sin(.008*y-.003*x))


def pasture():
    # Die Schläge bekommen individuelle Ackerfarben und eine feine Furchenstruktur.
    mat=material("flur","899269",.92)
    nt=mat.node_tree
    node=nt.nodes.new
    link=nt.links.new
    coord=node("ShaderNodeTexCoord").outputs["Object"]
    axes=node("ShaderNodeVectorMath")
    axes.operation="MULTIPLY"
    axes.inputs[1].default_value=(.0039,.007,0)
    geo_noise=node("ShaderNodeTexNoise")
    geo_noise.inputs["Scale"].default_value=.003
    geo_noise.inputs["Detail"].default_value=2
    link(coord,geo_noise.inputs["Vector"])
    jitter=node("ShaderNodeVectorMath")
    jitter.operation="SCALE"
    jitter.inputs["Scale"].default_value=24
    link(geo_noise.outputs["Color"],jitter.inputs[0])
    bend=node("ShaderNodeVectorMath")
    bend.operation="ADD"
    link(coord,bend.inputs[0])
    link(jitter.outputs[0],bend.inputs[1])
    link(bend.outputs[0],axes.inputs[0])
    cells=node("ShaderNodeTexVoronoi")
    cells.voronoi_dimensions="2D"
    cells.distance="MANHATTAN"
    cells.inputs["Scale"].default_value=1
    link(axes.outputs[0],cells.inputs["Vector"])
    color=node("ShaderNodeValToRGB")
    color.color_ramp.interpolation="LINEAR"
    for stop,h in [(0,"728255"),(.30,"879562"),(.48,"A4A579"),(.57,"85945F"),(.68,"B5AA83"),(1,"929459")]:
        el=color.color_ramp.elements[0] if stop==0 else color.color_ramp.elements[-1] if stop==1 else color.color_ramp.elements.new(stop)
        el.color=linear(h)
    link(cells.outputs["Color"],color.inputs[0])
    wave=node("ShaderNodeTexWave")
    wave.bands_direction="X"
    wave.inputs["Scale"].default_value=.32
    wave.inputs["Distortion"].default_value=.55
    link(coord,wave.inputs["Vector"])
    mix=node("ShaderNodeMixRGB")
    mix.blend_type="MULTIPLY"
    mix.inputs[0].default_value=.13
    link(color.outputs[0],mix.inputs[1])
    link(wave.outputs["Color"],mix.inputs[2])
    mottling=node("ShaderNodeTexNoise")
    mottling.inputs["Scale"].default_value=.069
    link(coord,mottling.inputs["Vector"])
    tint=node("ShaderNodeMixRGB")
    tint.blend_type="MULTIPLY"
    tint.inputs[0].default_value=.32
    link(mix.outputs[0],tint.inputs[1])
    link(mottling.outputs["Fac"],tint.inputs[2])
    link(tint.outputs[0],nt.nodes.get("Principled BSDF").inputs["Base Color"])


def surroundings():
    mineral("wiese","859268","6D8056","9AA57A",.055)
    pasture()
    for i,color in enumerate(["536847","435D42","688054","537456"]):
        material("forst"+str(i),color,.88)
    # Das Vorschaugelände ist nur Kulisse. Die Flughafensammlung selbst bleibt eben.
    vs,fs,idx=[],[],[]
    n=89
    for j in range(n):
        for i in range(n):
            x=(i-n//2)*40
            y=(j-n//2)*40
            vs.append((x,y,elevation(x,y)))
    for j in range(n-1):
        for i in range(n-1):
            k=j*n+i
            fs.append((k,k+1,k+n+1,k+n))
            x,y=vs[k][:2]
            field=(y>100+35*math.sin(x*.009) or y< -340 or abs(x)>770)
            idx.append(1 if field else 0)
    landscape=object_at("vorschau_hochflaeche",mesh_data("gruenland",vs,fs,["wiese","flur"],idx,True),(0,0,0))
    rng=random.Random(4109)
    woods=[(-820,325,400,115),(-170,334,310,150),(470,310,230,91),
           (780,185,110,70),(-830,-365,251,108),(420,-557,290,92)]
    for cx,cy,rx,ry in woods:
        for _ in range(int(rx*ry/67)):
            a=rng.random()*TAU
            r=math.sqrt(rng.random())*(1+.11*math.sin(3*a)+.08*math.cos(5*a))
            x=cx+rx*r*math.cos(a)
            y=cy+ry*r*math.sin(a)
            h=rng.uniform(6.9,16)
            ob=object_at("vorschau_gehoelz",tree_data("forst"+str(rng.randrange(4))),(x,y,elevation(x,y)+h*.45))
            ob.scale=(h*rng.uniform(.46,.72),h*.57,h*.60)
            ob.rotation_euler.z=rng.random()*TAU
    return landscape


def preview(colset, roof, options):
    scene=bpy.context.scene
    help_col=collection("_hilfe")
    with using(help_col):
        cam=object_at("vorschaukamera",bpy.data.cameras.new("vorschaukamera"),(0,0,0))
        cam.data.type="ORTHO"
        cam.data.clip_end=5000
        scene.camera=cam
        sun=object_at("nachmittagssonne",bpy.data.lights.new("nachmittagssonne","SUN"),(0,0,0))
        sun.rotation_euler=Vector((.48,.62,-.91)).to_track_quat("-Z","Y").to_euler()
        sun.data.energy=3.2
        sun.data.angle=RAD(3.2)
        sun.data.color=(1.0,.92,.80)
        surroundings()
        mineral("studio","B3BEBC","A8B5B3","B7C3C1",.65)
        studio=box("studioboden",(0,0,-.018),(200,200,.03),"studio")
    world=bpy.data.worlds.new("Vorschauhimmel")
    scene.world=world
    world.use_nodes=True
    nt=world.node_tree
    sky=nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type="NISHITA"
    sky.sun_disc=False
    sky.sun_elevation=RAD(42)
    sky.sun_rotation=RAD(-122)
    nt.links.new(sky.outputs[0],nt.nodes.get("Background").inputs[0])
    nt.nodes.get("Background").inputs["Strength"].default_value=.20
    scene.render.engine="CYCLES"
    scene.cycles.samples=5 if options.entwurf else 40
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=6
    scene.cycles.transparent_max_bounces=6
    prefs=bpy.context.preferences.addons["cycles"].preferences
    for backend in ("METAL","OPTIX","CUDA","HIP"):
        try:
            prefs.compute_device_type=backend
            prefs.refresh_devices()
        except (TypeError,RuntimeError):
            continue
        if any(d.type==backend for d in prefs.devices):
            for d in prefs.devices:
                d.use=d.type==backend
            scene.cycles.device="GPU"
            break
    scene.render.resolution_x=1600
    scene.render.resolution_y=1000
    scene.render.resolution_percentage=40 if options.entwurf else 100
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGB"
    scene.view_settings.view_transform="AgX"
    scene.view_settings.look="AgX - Medium High Contrast"
    folder=HERE/"vorschau"
    folder.mkdir(exist_ok=True)
    for name in options.ansichten or VIEWS:
        col,target,toward,width=VIEWS[name]
        for source in colset:
            bpy.context.view_layer.layer_collection.children[source.name].exclude=source.name!=col
        studio.hide_render=col=="flughafen"
        for obj in [roof,*roof.children_recursive]:
            obj.hide_render=name in ("terminal_ohne_dach","terminal_galerie","terminal_serverraum")
        distance=width*(.80 if col=="flughafen" else 1.7)
        cam.location=Vector(target)+Vector(toward).normalized()*distance
        cam.rotation_euler=(Vector(target)-cam.location).to_track_quat("-Z","Y").to_euler()
        cam.data.ortho_scale=width
        scene.render.filepath=str(folder/(name+".png"))
        bpy.ops.render.render(write_still=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--nur-blend",action="store_true")
    parser.add_argument("--entwurf",action="store_true")
    parser.add_argument("--ansichten",nargs="+",choices=VIEWS)
    options=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    airport,regional,business,vehicles,roof=build()
    # Derselbe Datenträger garantiert atomaren Austausch; bei einem abgebrochenen
    # Speichervorgang bleibt die vorherige Bibliothek lesbar.
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version=0
    tmp=HERE/(".flughafen-"+uuid.uuid4().hex+".blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(tmp),compress=True,copy=True)
    os.replace(tmp,HERE/"flughafen.blend")
    if not options.nur_blend:
        preview((airport,regional,business,vehicles),roof,options)


if __name__=="__main__":
    main()

