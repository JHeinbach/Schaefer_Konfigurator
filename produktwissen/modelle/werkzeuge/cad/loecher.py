"""python loecher.py OBJ achse wert [u0 u1 v0 v1] -> geschlossene kleine Schleifen (Löcher): Mitte, Breite, Höhe"""
import sys, bpy, bmesh
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath="cad_mm.blend")
nm, ax, val = sys.argv[1], sys.argv[2], float(sys.argv[3])
box = list(map(float, sys.argv[4:8])) if len(sys.argv) > 4 else None
k = "xyz".index(ax); oth = [j for j in range(3) if j != k]; n = Vector([1 if j == k else 0 for j in range(3)])
o = bpy.data.objects["C_" + nm]; bm = bmesh.new(); bm.from_mesh(o.data)
r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=n*val, plane_no=n, dist=1e-6)
es = [e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
# Komponenten über gemeinsame Ecken (Positionen gerundet)
key = lambda v: (round(v.co[oth[0]], 3), round(v.co[oth[1]], 3))
par = {}
def f(a):
    while par.setdefault(a, a) != a: a = par[a]
    return a
for e in es:
    a, b = key(e.verts[0]), key(e.verts[1]); par[f(a)] = f(b)
comp = {}
for p in list(par): comp.setdefault(f(p), []).append(p)
res = []
for pts in comp.values():
    us = [p[0] for p in pts]; vs = [p[1] for p in pts]
    b_, h_ = max(us)-min(us), max(vs)-min(vs)
    if b_ > 60 or h_ > 60: continue
    cu, cv = (max(us)+min(us))/2, (max(vs)+min(vs))/2
    if box and not (box[0] <= cu <= box[1] and box[2] <= cv <= box[3]): continue
    res.append((round(cv, 2), round(cu, 2), round(b_, 2), round(h_, 2), len(pts)))
res.sort()
print(f"{len(res)} kleine Schleifen ({'xyz'[oth[0]]}=u, {'xyz'[oth[1]]}=v): v, u, breite, hoehe, punkte")
for r_ in res[:400]: print(r_)
