"""Inhalt: Geometrievergleich Modell <-> Hersteller-CAD. Für jedes Teil werden Oberflächenpunkte (Ecken + Flächenmitten)
gegen die Vereinigung der Gegenseite gemessen (BVH, kürzester Abstand). Ergebnis je Teil: Median, 95-%-Wert, Maximum (mm)
und Anteil der Punkte innerhalb der Toleranz – in beide Richtungen (Modell->CAD: Zusatzgeometrie, CAD->Modell: Fehlendes).
"""
import bmesh
import bpy
import numpy as np
from mathutils import Matrix
from mathutils.bvhtree import BVHTree

from . import geo

S = geo.S


def _bm_welt(ob, massstab=1.0):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.transform(Matrix.Scale(massstab, 4) @ ob.matrix_world)
    return bm


def bvh_aus(objekte, massstab=1.0):
    gesamt = bmesh.new()
    for ob in objekte:
        tmp = _bm_welt(ob, massstab)
        geo.einfuegen(gesamt, tmp, normalen=False)
    return BVHTree.FromBMesh(gesamt)


def punkte(ob, massstab=1.0, max_punkte=6000):
    bm = _bm_welt(ob, massstab)
    p = [v.co.copy() for v in bm.verts] + [f.calc_center_median() for f in bm.faces]
    bm.free()
    if len(p) > max_punkte:
        idx = np.linspace(0, len(p) - 1, max_punkte).astype(int)
        p = [p[i] for i in idx]
    return p


def abweichung(teile, bvh, massstab=1.0, toleranz_mm=0.5):
    """teile: {name: [obj, …]} -> {name: {median, p95, max, anteil_in_toleranz}} (mm)."""
    erg = {}
    for name, obs in teile.items():
        d = []
        for ob in obs:
            for p in punkte(ob, massstab):
                treffer = bvh.find_nearest(p)
                if treffer[0] is not None:
                    d.append(treffer[3] / S)
        if not d:
            continue
        a = np.asarray(d)
        erg[name] = {"punkte": int(a.size), "median": round(float(np.median(a)), 3),
                     "p95": round(float(np.percentile(a, 95)), 3), "max": round(float(a.max()), 3),
                     "in_toleranz": round(float((a <= toleranz_mm).mean()), 4)}
    return erg
