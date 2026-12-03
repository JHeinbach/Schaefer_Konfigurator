"""python linien.py OBJ achse wert [u0 u1 v0 v1] -> achsparallele Linien (zusammengefasst) eines Schnitts"""
import sys, bpy, bmesh
from collections import defaultdict
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath="cad_mm.blend")
nm, ax, val = sys.argv[1], sys.argv[2], float(sys.argv[3])
box = list(map(float, sys.argv[4:8])) if len(sys.argv) > 4 else None
k = "xyz".index(ax); oth = [j for j in range(3) if j != k]; n = Vector([1 if j == k else 0 for j in range(3)])
o = bpy.data.objects["C_" + nm]; bm = bmesh.new(); bm.from_mesh(o.data)
r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=n*val, plane_no=n, dist=1e-6)
H, V = defaultdict(list), defaultdict(list)
for e in r["geom_cut"]:
    if not isinstance(e, bmesh.types.BMEdge): continue
    (u1, v1), (u2, v2) = [(p.co[oth[0]], p.co[oth[1]]) for p in e.verts]
    if box and not (box[0] <= min(u1,u2) and max(u1,u2) <= box[1] and box[2] <= min(v1,v2) and max(v1,v2) <= box[3]): continue
    if abs(v1-v2) < 0.02 and abs(u1-u2) > 0.05: H[round((v1+v2)/2, 2)].append((min(u1,u2), max(u1,u2)))
    elif abs(u1-u2) < 0.02 and abs(v1-v2) > 0.05: V[round((u1+u2)/2, 2)].append((min(v1,v2), max(v1,v2)))
def merge(iv):
    iv.sort(); out = []
    for a, b in iv:
        if out and a <= out[-1][1] + 0.05: out[-1][1] = max(out[-1][1], b)
        else: out.append([a, b])
    return [(round(a,2), round(b,2)) for a, b in out]
print("waagerecht (", "xyz"[oth[1]], "= …):")
for v in sorted(H): print(f"  {v:9.2f}:", merge(H[v])[:12])
print("senkrecht (", "xyz"[oth[0]], "= …):")
for u in sorted(V): print(f"  {u:9.2f}:", merge(V[u])[:12])
