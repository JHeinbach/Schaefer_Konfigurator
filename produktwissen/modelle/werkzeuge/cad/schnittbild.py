"""python schnittbild.py OBJ[,OBJ2..] achse wert u0 u1 v0 v1 px_je_mm datei.png
Zeichnet die Schnittsegmente (Modellsystem mm) mit 1-mm/10-mm-Raster."""
import sys, json, bpy, bmesh
from mathutils import Vector
from PIL import Image, ImageDraw
bpy.ops.wm.open_mainfile(filepath="cad_mm.blend")
names, ax, val = sys.argv[1].split(","), sys.argv[2], float(sys.argv[3])
u0, u1, v0, v1, s = map(float, sys.argv[4:9]); out = sys.argv[9]
k = "xyz".index(ax); oth = [j for j in range(3) if j != k]
n = Vector([1 if j == k else 0 for j in range(3)])
segs = []
for nm in names:
    o = bpy.data.objects["C_" + nm]
    bm = bmesh.new(); bm.from_mesh(o.data)
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=n*val, plane_no=n, dist=1e-6)
    for e in r["geom_cut"]:
        if isinstance(e, bmesh.types.BMEdge):
            a, b = e.verts
            segs.append(((a.co[oth[0]], a.co[oth[1]]), (b.co[oth[0]], b.co[oth[1]])))
W, H = int((u1-u0)*s), int((v1-v0)*s)
im = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(im)
def P(u, v): return ((u-u0)*s, (v1-v)*s)
step = 1 if s >= 8 else (10 if s >= 0.8 else 100)
import math
for g in range(math.floor(u0/step)*step, int(u1)+1, step):
    c = (200,200,255) if g % (step*10) else (120,120,255); d.line([P(g, v0), P(g, v1)], fill=c)
    if g % (step*10) == 0: d.text((P(g, v1)[0]+2, 2), str(g), fill=(0,0,200))
for g in range(math.floor(v0/step)*step, int(v1)+1, step):
    c = (200,200,255) if g % (step*10) else (120,120,255); d.line([P(u0, g), P(u1, g)], fill=c)
    if g % (step*10) == 0: d.text((2, P(u0, g)[1]+2), str(g), fill=(0,0,200))
for a, b in segs:
    d.line([P(*a), P(*b)], fill="black", width=2)
im.save(out)
json.dump([[list(map(lambda x: round(x,3), a)), list(map(lambda x: round(x,3), b))] for a,b in segs], open(out+".json","w"))
print(len(segs), "Segmente", "xyz"[oth[0]], "nach rechts,", "xyz"[oth[1]], "nach oben")
