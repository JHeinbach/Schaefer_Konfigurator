"""Alle Löcher je Fläche (Mittelebene des Blechs) -> lochbild.json"""
import sys, json, bpy, bmesh
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath="cad_mm.blend")
FL = {
 "seite_l": ("Volumenkörper2.002", [("x", -431.27), ("x", -449.72), ("y", -222.27), ("y", 249.72), ("y", 241.27), ("y", -249.72)]),
 "mittelwand_1": ("Volumenkörper2.006", [("x", -150.0), ("y", -222.22), ("y", 239.27), ("x", -168.72), ("x", -131.27), ("y", -248.17)]),
 "grundboden": ("Volumenkörper2", [("y", -249.07), ("z", 428.57), ("z", 442.57), ("z", 373.32), ("y", -221.07), ("y", 239.17), ("y", -224.82)]),
 "deckel": ("Volumenkörper2.001", [("z", 2123.57), ("y", -249.07), ("z", 2084.32), ("y", -221.07), ("y", 244.9), ("y", 241.9), ("y", 239.67)]),
 "tuer_1": ("Volumenkörper3", [("y", -249.17), ("z", 432.22), ("z", 2080.67), ("x", -427.72), ("x", -172.27), ("y", -230.72), ("x", -206.72), ("y", -248.52)]),
 "hutboden_1": ("Volumenkörper1.001", [("z", 1823.57), ("y", -220.17), ("y", 239.07), ("x", -448.3), ("x", -151.1)]),
 "rueckwand": ("Volumenkörper1", [("y", 240.7)]),
}
out = {}
for teil, (nm, flaechen) in FL.items():
    o = bpy.data.objects["C_" + nm]
    for ax, val in flaechen:
        bm = bmesh.new(); bm.from_mesh(o.data)
        k = "xyz".index(ax); oth = [j for j in range(3) if j != k]; n = Vector([1 if j == k else 0 for j in range(3)])
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=n*val, plane_no=n, dist=1e-6)
        es = [e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        key = lambda v: (round(v.co[oth[0]], 3), round(v.co[oth[1]], 3))
        par = {}
        def f(a):
            while par.setdefault(a, a) != a: a = par[a]
            return a
        for e in es:
            par[f(key(e.verts[0]))] = f(key(e.verts[1]))
        comp = {}
        for p in list(par): comp.setdefault(f(p), []).append(p)
        res = []
        for pts in comp.values():
            us = [p[0] for p in pts]; vs = [p[1] for p in pts]
            b_, h_ = max(us)-min(us), max(vs)-min(vs)
            if b_ > 80 or h_ > 80: continue
            res.append([round((max(us)+min(us))/2, 2), round((max(vs)+min(vs))/2, 2), round(b_, 2), round(h_, 2), len(pts)])
        res.sort(key=lambda r_: (r_[1], r_[0]))
        out.setdefault(teil, {})[f"{ax}={val}"] = {"u": "xyz"[oth[0]], "v": "xyz"[oth[1]], "loecher": res}
        bm.free()
json.dump(out, open("lochbild.json", "w"), indent=0)
for t, d in out.items():
    for fl, e in d.items():
        from collections import Counter
        c = Counter((round(r[2], 1), round(r[3], 1), r[4]) for r in e["loecher"])
        print(t, fl, len(e["loecher"]), dict(c))
